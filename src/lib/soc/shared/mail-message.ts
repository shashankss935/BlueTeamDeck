// ============================================================
// v80 — the mail message generator.
// The Mailbox queue lists SEG detections; this module renders the
// MESSAGE ITSELF the way a user received it: greeting, lure text,
// links, attachment names, signature — plus the full RFC 5322 raw
// source (Received chain, Authentication-Results, MIME parts) a
// mail client shows under "show original".
//
// Design rules:
//   • faithful to each template's own story — the body is the lure
//     a recipient actually read (urgency, pretext, CTA), never the
//     analyst verdict language from the alert description;
//   • deterministic per alert: the seed is a hash of the alert id,
//     so opening the same message twice renders the same body and
//     the fake base64 attachment blobs never shift;
//   • the RAW SOURCE carries the authentication truth (that is
//     where real mail carries it) — the webmail-style body view
//     deliberately shows none of it.
// ============================================================
import type { EmailMeta } from './ids'

export interface MailBodyBlock {
  kind: 'p' | 'link' | 'note' | 'quote' | 'signature'
  text: string
  url?: string
}

export interface MailMessage {
  alertId: string
  from: string
  fromName: string
  replyTo?: string
  to: string[]
  cc?: string[]
  subject: string
  date: string
  body: MailBodyBlock[]
  attachments: Array<{ name: string; type: string; size: string }>
  rawSource: string
}

/** structural input — the route passes the full stored alert */
export interface MailMessageInput {
  id: string
  templateKey?: string
  createdAt: string
  srcIP?: string
  rawLog?: string
  evidence?: { email?: EmailMeta }
}

// ---------------- deterministic helpers ----------------

/** FNV-1a string hash → 32-bit seed (same alert id → same message) */
function seedOf(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function mulberry32(seed: number): () => number {
  let a = (seed >>> 0) || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** domain of the first URL/sender in the raw log — the lure infrastructure */
function lureDomain(rawLog: string | undefined, from: string): string {
  const m = /(?:h?xxps?:\/\/)([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/i.exec(rawLog ?? '')
  if (m) return m[1]
  const f = /@([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/i.exec(from)
  return f?.[1] ?? 'external.example'
}

const FROM_NAME = (from: string): string => {
  const q = /^"([^"]+)"/.exec(from)
  if (q) return q[1]
  const lt = /^(.*?)\s*</.exec(from)
  if (lt && lt[1].trim()) return lt[1].trim()
  return from.split('@')[0]
}

// ---------------- body profiles ----------------
// The message a recipient saw. Profiles are matched by CONTENT
// FINGERPRINT (sender, subject, attachments, URLs) — NOT by template
// key: the stored alert strips templateKey (grading-key contract), and
// the fingerprint is what a real mailbox reader would judge by anyway.
// {d} = lure domain, {first} = first recipient's local part.

interface BodyProfile {
  blocks: Array<{ kind: MailBodyBlock['kind']; text: string; url?: string }>
}

/** content fingerprint → profile key. Order matters: most specific first. */
function profileKeyOf(inp: {
  from: string
  subject: string
  attachments: Array<{ name: string }>
  urls: Array<{ url: string }>
  deliveryStatus: string
}): string {
  const from = inp.from.toLowerCase(), subj = inp.subject.toLowerCase()
  const has = (s: string) => subj.includes(s)
  const att = (n: string) => inp.attachments.some((a) => a.name.toLowerCase().includes(n))
  if (att('mfa-verify') || (has('mfa') && att('.png'))) return 'qr-phishing'
  if (att('shipment.html')) return 'html-smuggling'
  if (has('mailbox full') || has('undeliverable')) return 'noise-mailbox-full-autoresponder'
  if (has('report domain') || att('.xml.gz') || att('!')) return 'noise-dmarc-report'
  if (has('inbox rule') || has('inboxrule') || has('forwarding rule') || has('forward to')) return 'mailbox-rule'
  // callback phishing: renewal/charge pretext + call-to-cancel pressure
  if (/geeksquad|best buy|renewals@/.test(from) || (has('renew') && /call|cancel|charge/.test(subj + ' ' + inp.deliveryStatus))) return 'callback-phishing'
  if (has('docusign') || has('please sign') || has('e-sign')) return 'noise-esign-service'
  // vendor invoice: invoice subject + portal-style pay. URL
  if (has('invoice') && /pay\./.test(inp.urls[0]?.url ?? '')) return 'noise-vendor-invoice-link'
  if (has('simulation') || has('awareness')) return 'noise-phish-sim-click'
  if (has('newsletter') || has('tech weekly') || has('digest')) return /go\.corp\.example/.test(inp.urls[0]?.url ?? '') ? 'marketing-blast' : 'noise-newsletter-trackers'
  // BEC family — wire thread first (most specific), then the CEO pressure mail
  if (has('wire') || has('urgent: process this wire') || (has('confidential') && /ceo|frasier/.test(from))) return 'bec'
  if (has('bank') || has('remittance') || has('invoice_q4')) return 'bec-bank-detail'
  // exec impersonation: executive display name + settlement/urgency, no links
  if (/(ceo|cfo|frasier|director)/.test(from) && /settle|urgent|today|supplier|payment|confidential|board|time-sensitive/.test(subj)) return 'exec-impersonation'
  if (has('security training') || has('re-enrollment') || has('meeting') || has('invite')) return 'calendar-invite-phish'
  if (has('password reset') || att('passwordreset')) return 'phishing-attachment'
  if (has('verify your mailbox') || has('mailbox') || has('quota')) return inp.urls.some((u) => /login|verify/.test(u.url)) ? 'phish-campaign' : 'email-spoofing'
  if (has('renewal') || has('license') || has('subscription')) return 'vendor-impersonation'
  if (has('out of office') || has('town-hall') || has('town hall') || att('calendar.ics')) return 'mail-autoresponder-links'
  if (has('tracking') || has('shipment') || has('dhl')) return 'html-smuggling'
  return 'generic'
}

function profileFor(key: string, d: string, first: string, rand: () => number, ctx: { subject: string; from: string }): BodyProfile {
  const n = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))
  const amount = ['$48,000', '€37,000', '£31,500'][n(0, 2)]
  const P = (text: string): MailBodyBlock => ({ kind: 'p', text })
  const L = (text: string, url: string): MailBodyBlock => ({ kind: 'link', text, url })
  const NOTE = (text: string): MailBodyBlock => ({ kind: 'note', text })
  const Q = (text: string): MailBodyBlock => ({ kind: 'quote', text })
  const S = (text: string): MailBodyBlock => ({ kind: 'signature', text })

  switch (key) {
    case 'phishing-attachment':
      return { blocks: [
        P(`Hi ${first}, — our records show your password is due for reset under the new security policy (effective this quarter). Accounts that are not reset within 24 hours will be suspended automatically.`),
        P('Open the attached password reset form (PasswordReset.docm) and follow the on-screen instructions. If prompted, choose "Enable Editing" and then "Enable Content" so the secure reset wizard can load.'),
        NOTE('Do not reply to this message — resets are processed by the automated system and replies are not monitored.'),
        S('IT Helpdesk · Service Desk Portal · ext. 4471'),
      ] }
    case 'phish-campaign':
      return { blocks: [
        P('Dear User, — your mailbox will be deactivated in the next 24 hours because the storage quota was exceeded. All incoming messages will be returned to their senders.'),
        L('Verify your mailbox now to keep the account active (takes 30 seconds).', `https://${d}/login`),
        NOTE('Accounts that are not verified before the deadline cannot be restored. Personal folders and archived mail will be lost.'),
        S('Mailbox Support Team — this message was sent automatically'),
      ] }
    case 'bec':
      return { blocks: [
        P("I'm tied up in the board meeting for the rest of the afternoon and can't take calls."),
        P(`I need you to process a wire today to close out the supplier issue — ${amount}. I'll send the beneficiary details as soon as you confirm you can handle it before 3PM.`),
        P('Keep this between us until the announcement — the board has not been briefed yet.'),
        S('Jon Frasier — sent from my mobile'),
      ] }
    case 'email-spoofing':
      return { blocks: [
        P('Your mailbox has exceeded its storage quota (10 GB). You are currently at 9.8 GB and will stop receiving mail when the limit is reached.'),
        L('Extend your quota by 25 GB free of charge under the service improvement program.', `https://${d}/quota-extend`),
        NOTE('Quota extensions requested after suspension require a support ticket and may take up to 3 business days.'),
        S('IT Support — Service Desk'),
      ] }
    case 'marketing-blast':
      return { blocks: [
        P('Your Q3 newsletter: what shipped this quarter, what is coming next, and the town-hall recap in two minutes of reading.'),
        P('· Platform 2.4 release notes — what changed for you\n· Security training roundup and the new phishing module\n· Town-hall Q&A: the questions you sent in, answered'),
        L('Read the full newsletter', 'https://go.corp.example/q3-news'),
        S('The corp.example Marketing Team — you are receiving this because you subscribed to the quarterly digest. Unsubscribe | Preferences'),
      ] }
    case 'qr-phishing':
      return { blocks: [
        P(`Hi ${first}, — our records show multi-factor authentication on your account needs re-verification after this week's security update.`),
        P('Open the attached image with your phone camera and follow the prompts. Verification takes under a minute and expires in 2 hours.'),
        NOTE('Accounts without a verified second factor will be locked for their protection at end of day.'),
        S('IT Security — automated notification system'),
      ] }
    case 'html-smuggling':
      return { blocks: [
        P(`Your shipment DHL-${n(700000, 999999)} is on its way and scheduled for delivery within 2 business days.`),
        P('Track your parcel and confirm delivery preferences by opening the attached shipment details (shipment.html). Opening the file is enough — tracking opens automatically in your browser.'),
        S('DHL Express — do not reply to this automated message'),
      ] }
    case 'callback-phishing':
      return { blocks: [
        P('Thank you for your GeekSquad membership. Your annual renewal has been processed and the charge will appear on your next statement.'),
        P(`If you did not authorize this charge or wish to cancel, call our support line immediately: +1-555-01${n(10, 99)}. Have your membership ID ready — the cancellation window closes in 48 hours.`),
        NOTE('This message was sent to the billing contact on file and cannot be delivered to other addresses.'),
        S('GeekSquad Billing — 24/7 support line'),
      ] }
    case 'bec-bank-detail':
      return { blocks: [
        Q('From: Meridian Logistics AP <remittance@meridian-logistics.com>\nSent: Tuesday, 09:14\nSubject: Invoice INV-4471 — payment reminder'),
        P('Hi — following up on the thread below: our bank details have changed as of this month. Please update remittance details before processing INV-4471 (attached) and confirm once done — the old account is being decommissioned this week.'),
        P('The new account letter is attached. Kindly treat the details as confidential and do not circulate the PDF outside AP.'),
        S('Anna K. — Accounts Receivable, Meridian Logistics'),
      ] }
    case 'vendor-impersonation':
      return { blocks: [
        P('Your annual MDM license renewal is now due. Licenses that are not renewed before the end of the month will lapse and enrolled devices will fall out of management.'),
        L('Settle the renewal via our secure payment portal', `hxxps://${d}/portal`),
        NOTE('A late-renewal reinstatement fee applies once a license has lapsed.'),
        S('MDM Licensing Team — Renewals Department'),
      ] }
    case 'calendar-invite-phish':
      return { blocks: [
        P('You have been invited to a mandatory meeting.'),
        P(`Mandatory: Security training re-enrollment — starts in ${n(5, 15)} minutes.`),
        L(`Location (click Join from any device)`, `hxxps://${d}/join`),
        NOTE('This invitation was auto-accepted by your calendar policy. Attendance will be recorded.'),
        S('Corporate Training'),
      ] }
    case 'exec-impersonation':
      return { blocks: [
        P(`I need this handled today — ${amount} to close the supplier issue. I'm in back-to-back board sessions, so email is best.`),
        P('Keep this between us for now; the board has not been briefed and I do not want it in the wider chain.'),
        P('Confirm you can action it before end of day and I will send the beneficiary details across.'),
        S('Jon'),
      ] }
    case 'mail-autoresponder-links':
      return { blocks: [
        P("I'm out of office until Monday with limited access to mail."),
        P('For urgent production issues please contact the on-call rota (see the team calendar); everything else will be answered when I am back.'),
        NOTE('Calendar invite: Town-hall all-staff — Thursday 15:00 (calendar.ics attached)'),
        S('— sent by the corporate mail system on behalf of the user'),
      ] }
    case 'noise-newsletter-trackers':
      return { blocks: [
        P('This week in tech: the stories that mattered.'),
        P('· Why zero-trust keeps failing at the last mile\n· Cloud cost horror stories (and the fixes)\n· One tool, three workflows: a field guide'),
        L('Read this issue online', `https://click.${d}/track?utm=weekly`),
        S(`You subscribed to Tech Weekly as ${first}@corp.example. Unsubscribe anytime — one click, no forms.`),
      ] }
    case 'noise-phish-sim-click':
      return { blocks: [
        P('The attached invoice needs your approval before end of week — open to review and sign off.'),
        L('Review invoice', `https://${d}/invoice/sim`),
        S('Accounts Payable — automated approval reminder'),
      ] }
    case 'noise-vendor-invoice-link':
      return { blocks: [
        P(`Invoice NW-${n(80000, 99999)} for October services is ready for payment.`),
        L('As per our agreement, payment is processed through our portal', `hxxps://pay.${d}/NW-88231`),
        S('Nordwind Logistics — Accounts Receivable'),
      ] }
    case 'noise-dmarc-report':
      return { blocks: [
        P(`This is a DMARC aggregate report from ${d}.`),
        NOTE('<report_metadata>\n  <org_name>google.com</org_name>\n  <date_range>2026-11-09 → 2026-11-15</date_range>\n</report_metadata>\n<policy_published>\n  <domain>corp.example</domain>\n  <adkim>r</adkim> <aspf>r</aspf>\n  <p>none</p>\n</policy_published>\n<record><count>' + n(1200, 98000) + '</count>\n  <result><type>pass</type></result> …'),
        S('Generated by the receiver\'s DMARC processor — do not reply'),
      ] }
    case 'noise-esign-service':
      return { blocks: [
        P('Master Services Agreement — 2026 renewal has been sent to you for review and signature.'),
        L('Review Documents', 'https://na3.docusign.net/Signing/ViewDocument'),
        P('If you do not have an account, you can still sign the document without creating one.'),
        S('DocuSign — sent by the e-signature service on behalf of the sender'),
      ] }
    case 'noise-mailbox-full-autoresponder':
      return { blocks: [
        NOTE('Delivery to the following recipient failed permanently:\n  <newsletter@' + d + '>\n  reason: mailbox quota exceeded (5 GB / 5 GB)'),
        P('The user\'s mailbox is full and cannot accept messages. Please try again later or contact the sender by other means.'),
        S('Mail system automated response — do not reply'),
      ] }
    case 'mailbox-rule':
      return { blocks: [
        P(`A new inbox rule was created on mailbox ${first}@corp.example.`),
        P('Rule details:\n  name: OneDrive Sync\n  condition: all incoming messages\n  action: forward to an external address (see mailbox settings)'),
        NOTE('If you did not create this rule, contact IT Security immediately and do not use the mailbox for sensitive correspondence.'),
        S('Mail System — automated notification'),
      ] }
    default:
      // unknown template: a generic but neutral message — subject + a line
      return { blocks: [
        P(`Hi ${first}, — please see the message details below and take the requested action.`),
        S('Automated message'),
      ] }
  }
}

// ---------------- raw source (RFC 5322 + MIME) ----------------

/** short auth token for the Authentication-Results header */
const authTok = (v: string) => (/^pass/i.test(v.trim()) ? 'pass' : /^softfail/i.test(v.trim()) ? 'softfail' : /^none/i.test(v.trim()) ? 'none' : 'fail')

function fakeBase64(rand: () => number, lines = 3): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/='
  const out: string[] = []
  for (let l = 0; l < lines; l++) {
    let s = ''
    for (let i = 0; i < 64; i++) s += chars[Math.floor(rand() * chars.length)]
    out.push(s)
  }
  return out.join('\n')
}

function rawSource(msg: Omit<MailMessage, 'rawSource'> & { messageId?: string }, e: EmailMeta, srcIP: string | undefined, rand: () => number): string {
  const dom = lureDomain(msg.from.startsWith('"') ? '' : msg.from, msg.from)
  const fromDom = /@([a-z0-9.-]+)/i.exec(msg.from)?.[1] ?? dom
  const boundary = `----=_Part_${Math.floor(rand() * 1e9).toString(16)}.${Math.floor(rand() * 1e9).toString(16)}`
  const date = new Date(msg.date).toUTCString()
  const dateMinus = (min: number) => new Date(Date.parse(msg.date) - min * 60_000).toUTCString()
  const qid = Math.floor(rand() * 1e10).toString(16).toUpperCase()
  const bodyText = msg.body.map((b) => {
    if (b.kind === 'link') return `${b.text}\n${b.url}`
    return b.text
  }).join('\n\n')

  const head = [
    `Return-Path: <${msg.from.replace(/^.*</, '').replace(/>.*$/, '')}>`,
    `Delivered-To: ${msg.to[0] ?? 'user@corp.example'}`,
    `Received: from mail-out.${fromDom} (mail-out.${fromDom} [${srcIP ?? '203.0.113.' + (10 + Math.floor(rand() * 200))}])`,
    `\tby mx-relay-2.corp.example with ESMTPS id ${qid};`,
    `\t${date}`,
    `Received: from mx-relay-2.corp.example (mx-relay-2.corp.example [10.0.1.5])`,
    `\tby seg01.corp.example with ESMTP id ${qid}A;`,
    `\t${dateMinus(1)}`,
    `Authentication-Results: seg01.corp.example;`,
    `\tspf=${authTok(e.spf)} smtp.mailfrom=${fromDom};`,
    `\tdkim=${authTok(e.dkim)}${/^pass/i.test(e.dkim.trim()) ? ` header.d=${fromDom}` : ''};`,
    `\tdmarc=${authTok(e.dmarc)} header.from=${fromDom} policy.dmarc=${/p=(reject|quarantine|none)/i.exec(e.dmarc)?.[1] ?? 'none'}`,
    `X-Originating-IP: [${srcIP ?? 'unresolved'}]`,
    `From: ${msg.from}`,
    msg.replyTo ? `Reply-To: ${msg.replyTo}` : null,
    `To: ${msg.to.slice(0, 3).join(', ')}${msg.to.length > 3 ? `, +${msg.to.length - 3} more` : ''}`,
    msg.cc?.length ? `Cc: ${msg.cc.join(', ')}` : null,
    `Subject: ${msg.subject}`,
    `Date: ${dateMinus(2)}`,
    `Message-ID: ${msg.messageId ?? `<${qid}.${qid}@${fromDom}>`}`,
    `MIME-Version: 1.0`,
    `X-SEG-Verdict: ${e.deliveryStatus}`,
    msg.attachments.length ? `X-Attachments: ${msg.attachments.map((a) => a.name).join(', ')}` : null,
  ].filter(Boolean).join('\n')

  const textPart = [
    `Content-Type: text/plain; charset=utf-8`,
    ``,
    bodyText,
  ].join('\n')

  const attachParts = msg.attachments.map((a) => ([
    `Content-Type: application/octet-stream; name="${a.name}"`,
    `Content-Transfer-Encoding: base64`,
    `Content-Disposition: attachment; filename="${a.name}"`,
    ``,
    fakeBase64(rand, 3),
  ].join('\n')))

  return [head, `Content-Type: multipart/mixed; boundary="${boundary}"`, ``, `--${boundary}`, textPart, ...attachParts.map((p) => `--${boundary}\n${p}`), `--${boundary}--`].join('\n')
}

// ---------------- main ----------------

export function renderMailMessage(a: MailMessageInput): MailMessage | null {
  const e = a.evidence?.email
  if (!e) return null
  const rand = mulberry32(seedOf(a.id))
  const d = lureDomain(a.rawLog, e.from)
  const first = (e.recipients[0] ?? 'user').split('@')[0]
  const pkey = profileKeyOf({ from: e.from, subject: e.subject, attachments: e.attachments, urls: e.urls, deliveryStatus: e.deliveryStatus })
  const profile = profileFor(pkey, d, first, rand, { subject: e.subject, from: e.from })

  const msg: Omit<MailMessage, 'rawSource'> & { messageId?: string } = {
    alertId: a.id,
    from: e.from,
    fromName: FROM_NAME(e.from),
    replyTo: e.replyTo,
    to: e.recipients,
    cc: e.cc,
    subject: e.subject,
    date: a.createdAt,
    body: profile.blocks,
    attachments: e.attachments.map((at) => ({ name: at.name, type: at.type, size: at.size })),
    messageId: e.messageId,
  }
  return { ...msg, rawSource: rawSource(msg, e, a.srcIP, rand) }
}
