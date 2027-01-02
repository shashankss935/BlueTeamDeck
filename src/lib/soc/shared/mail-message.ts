// ============================================================
// v80+ — Realistic SOC Email & RFC 5322 Message Generator.
// Renders the MESSAGE ITSELF the way a recipient actually saw it
// in Outlook/webmail (greeting, pretext, thread quotes, links,
// attachments, corporate signature) plus a full multi-hop RFC 5322
// + MIME raw source ("Show Original") with Received hops,
// Authentication-Results (SPF/DKIM/DMARC/compauth/ARC),
// DKIM-Signature, X-Mailer, In-Reply-To, List-Unsubscribe,
// Auto-Submitted, and accurate per-extension MIME parts.
//
// Design rules:
//   • faithful to each template's own story — the body is what a
//     recipient or mailbox audit actually contains, never analyst
//     verdict language or simulator meta-notes;
//   • deterministic per alert: FNV-1a seed of alert id so opening
//     the same message twice yields identical headers and body;
//   • content-fingerprinted without templateKey so stored alerts
//     (grading-key contract) still render story-faithful messages.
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
  returnPath?: string
  to: string[]
  cc?: string[]
  subject: string
  date: string
  body: MailBodyBlock[]
  attachments: Array<{ name: string; type: string; size: string; mimeType?: string }>
  xMailer?: string
  inReplyTo?: string
  listUnsubscribe?: string
  autoSubmitted?: string
  simCampaign?: string
  externalSender?: boolean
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

const extractAddr = (s: string): string => {
  const m = /<([^>]+)>/.exec(s)
  return (m ? m[1] : s).trim()
}

/** readable greeting name from corporate local-part (e.g. r.sharma.blr -> Sharma) */
function greetingName(addr: string): string {
  const local = (addr.split('@')[0] ?? 'there').toLowerCase()
  if (/^(user\d*|admin|info|all|team|finance|ap|hr|ops|billing|shared|security|soc|customer)/.test(local)) return 'Team'
  const parts = local.replace(/^(svc|ext|vendor|teller|aml)[._-]?/, '').split(/[._-]/).filter((x) => x.length >= 2 && !/^\d+$/.test(x) && !/^(blr|nj|fra|eu|us|uk|in)$/.test(x))
  const chosen = parts[0] ?? local.split(/[._-]/)[0] ?? 'there'
  return chosen.charAt(0).toUpperCase() + chosen.slice(1)
}

function mimeTypeFor(filename: string): string {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.docm')) return 'application/vnd.ms-word.document.macroEnabled.12'
  if (lower.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  if (lower.endsWith('.xlsm')) return 'application/vnd.ms-excel.sheet.macroEnabled.12'
  if (lower.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  if (lower.endsWith('.pdf')) return 'application/pdf'
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'text/html; charset=utf-8'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  if (lower.endsWith('.tiff') || lower.endsWith('.tif')) return 'image/tiff'
  if (lower.endsWith('.zip')) return 'application/zip'
  if (lower.endsWith('.xml.gz') || lower.endsWith('.gz')) return 'application/gzip'
  if (lower.endsWith('.ics')) return 'text/calendar; charset=utf-8'
  if (lower.endsWith('.msix')) return 'application/msix'
  if (lower.endsWith('.exe')) return 'application/vnd.microsoft.portable-executable'
  if (lower.endsWith('.iso') || lower.endsWith('.img')) return 'application/octet-stream'
  if (lower.endsWith('.one')) return 'application/onenote'
  return 'application/octet-stream'
}

// ---------------- body profiles ----------------
// Matched by CONTENT FINGERPRINT (sender, subject, attachments, URLs,
// deliveryStatus) — NOT by templateKey (stored alerts strip templateKey).

interface BodyProfile {
  blocks: Array<{ kind: MailBodyBlock['kind']; text: string; url?: string }>
  xMailer?: string
  inReplyTo?: string
  listUnsubscribe?: string
  autoSubmitted?: string
}

/** content fingerprint → profile key. Order matters: most specific first. */
function profileKeyOf(inp: {
  from: string
  subject: string
  attachments: Array<{ name: string }>
  urls: Array<{ url: string }>
  deliveryStatus: string
  rawLog?: string
}): string {
  const from = inp.from.toLowerCase(), subj = inp.subject.toLowerCase()
  const raw = (inp.rawLog ?? '').toLowerCase()
  const has = (s: string) => subj.includes(s)
  const att = (n: string) => inp.attachments.some((a) => a.name.toLowerCase().includes(n))
  const urlHas = (s: string) => inp.urls.some((u) => u.url.toLowerCase().includes(s))

  // Wave 10 benign mail lookalikes (specific fingerprints first)
  if (has('board schedule')) return 'p2-w10-bec-lookalike-exec-assistant'
  if (has('forwarding rule created (calendar only')) return 'p2-w10-mail-forwarding-ooo'
  if (has('q3 reconciliation workbook')) return 'p2-w10-attachment-macro-finance'
  if (has('threat-sharing digest')) return 'p2-w10-dmarc-fail-forwarder'
  if (has('enrol your security key')) return 'p2-w10-qr-code-mail-it'
  if (has('open enrolment is live')) return 'p2-w10-bulk-mail-hr-benefits'
  if (has('countersigned copy')) return 'p2-w10-thread-hijack-lookalike'
  if (has('case documents — encrypted archive')) return 'p2-w10-attachment-password-zip-legal'

  // Wave 8 & Wave 9 email stories (specific content fingerprints first)
  if (has('invoice #ns-4419') || (has('ns-4419') && has('remittance'))) return 'w8a-xmailer-tp'
  if (has('invoice #ns-4420') || has('automated billing ticket created')) return 'w8a-xmailer-btp'
  if (has('sync-rss-updates') || raw.includes('folder=rss_subscriptions')) return 'w8b-rss-rule-tp'
  if (has('jira digest archive') || raw.includes('folder=archive/jira')) return 'w8b-jira-rule-btp'
  if (has('rechnung #2027-0184') || att('rechnung_2027-0184')) return 'w8b-german-vendor-fp'
  if (has('urgent supplier settlement before close') || from.includes('xn--payrll')) return 'w8b-homoglyph-tp'
  if (has('q3 board materials') || att('q3_ma_board_pack_draft')) return 'w8c-extortion-tp'
  if (has('final warning: your internal data') || att('company_release_proof')) return 'w8c-extortion-btp'
  if (has('verify direct deposit details before friday payroll') || urlHas('digest.techweekly.example/payroll-check')) return 'payroll-link-cluster'

  // Classic & tiered email fingerprints
  if (att('mfa-verify') || (has('mfa') && att('.png') && !att('mfa-reset'))) return 'qr-phishing'
  if (att('shipment.html')) return 'html-smuggling'
  if (has('mailbox full') || has('undeliverable') || has('could not be delivered')) return 'noise-mailbox-full-autoresponder'
  if (has('report domain') || att('.xml.gz') || att('!')) return 'noise-dmarc-report'
  if (has('exchange audit alert:') || has('inbox rule') || has('inboxrule') || has('forwarding rule') || has('forward to')) return 'mailbox-rule'
  if (/geeksquad|best buy/.test(from) || (has('renew') && /call|cancel|charge/.test(subj + ' ' + inp.deliveryStatus))) return 'callback-phishing'
  if (has('docusign') || has('please sign') || has('e-sign') || has('master services agreement')) return 'noise-esign-service'
  if (has('inv-4821') || has('simulation') || has('awareness')) return 'noise-phish-sim-click'
  if (has('invoice') && /pay\./.test(inp.urls[0]?.url ?? '')) return 'noise-vendor-invoice-link'
  if (has('credential-lure link') || has('phishing-style url clicks') || has('look-alike invoice link')) return 'payroll-link-cluster'
  if (has('newsletter') || has('tech weekly') || has('digest')) {
    if (has('quota at 97%') || has('quota warning') || has('monitoring digest')) return 'p1-newsletter-rss-overquota'
    return /go\.corp\.example/.test(inp.urls[0]?.url ?? '') ? 'marketing-blast' : 'noise-newsletter-trackers'
  }
  if (has('wire authorization #w-15428') || has('callback verification') || has('approved by phone')) return 'p2-bec-deepfake-call'
  if (has('wire') || has('urgent: process this wire') || (has('confidential') && /ceo|frasier/.test(from))) return 'bec'
  if ((has('re: vendor onboarding') && has('remittance')) || (has('re:') && has('remittance account update'))) return 'llm-thread-hijack'
  if (has('statement #1482') || (has('updated remittance banking details') && from.includes('meridian-services'))) return 'p2-bec-vendor-bank-change'
  if (has('bank') || has('remittance') || has('invoice_q4')) return 'bec-bank-detail'
  if (/(ceo|cfo|frasier|director)/.test(from) && /settle|urgent|today|supplier|payment|confidential|board|time-sensitive|private/.test(subj)) return 'exec-impersonation'
  if (has('security training') || has('re-enrollment') || has('meeting') || (has('invite') && !has('town-hall') && !has('town hall'))) return 'calendar-invite-phish'
  if (has('password reset') || att('passwordreset')) return 'phishing-attachment'
  if (has('pending payroll notice')) return 'p2-mail-endpoint-clickchain'
  if (has('verify your mailbox') || has('mailbox') || has('quota')) {
    if (has('quota at 97%')) return 'p1-newsletter-rss-overquota'
    return inp.urls.some((u) => /login|verify/.test(u.url)) ? 'phish-campaign' : 'email-spoofing'
  }
  if (has('renewal') || has('license') || has('subscription')) return 'vendor-impersonation'
  if (has('out of office') || has('town-hall') || (has('town hall') && has('auto-response')) || att('calendar.ics')) return 'mail-autoresponder-links'
  if (has('tracking') || has('shipment') || has('dhl')) return 'html-smuggling'

  // Tiered-corpus stories
  if (att('mfa-reset.png') || (has('mfa') && /scan|qr|re-enroll/.test(subj))) return 'p1-phish-qr-code'
  if (has('voicemail')) return 'p1-phish-voicemail'
  if (has('shared a document') || /d0cusign/.test(from)) return 'p1-phish-shared-doc-lure'
  if (has('secure message') || has('action required')) return 'p1-phish-o365-lookalike'
  if (has('enrollment') || has('benefits survey') || has('open enrollment')) return /gift/.test(subj) ? 'p1-phish-survey-giftcard' : 'p1-phish-report-hr-benefits'
  if (has('direct-deposit') || has('direct deposit')) return 'p1-phish-hr-payroll'
  if (has('are you at your desk')) return 'p1-bec-ceo-fraud'
  if (has('signing package') || has('project falcon')) return 'p1-phish-exec-whaling'
  if (has('account was accessed') || has('webcam') || has('change your password now')) return 'p1-extortion-scam-email'
  if (has('invoice #')) return 'p1-phish-invoice-scam'
  if (has('reschedule delivery') || has('we missed you')) return 'p1-phish-postal'
  if (has('bonus review') || (has('invitation') && /location|bonus|review/.test(subj + ' ' + inp.deliveryStatus))) return 'p1-phish-calendar-invite'
  if (has('support session') || /helpdesk|it support|it helpdesk/.test(from)) return 'p1-phish-ita-lookalike'
  if (has('partner bulletin')) return 'p1-dmarc-fail-vendor'
  if (has('verification code')) return 'p1-phish-sms-registry'
  if (has('fax')) return 'p1-phish-legacy-fax'
  if (has('season') || has('greetings')) return 'p1-holiday-card-vendor'
  if (has('reply-all') || has('townhall') || has('town hall')) return 'p1-mailflood-reply-all'
  if (has('undelivered mail') || has('returned to sender')) return 'p1-bounce-backscatter'
  if (has('relay access denied summary') || has('open-relay') || has('relay probe')) return 'p1-smtp-open-relay-test'
  if (has('unpaid invoice') && att('remittance')) return 'p2-mtx-relay-connector-abuse'
  if (has('outstanding invoice') && att('statement')) return 'p2-egw-dl-abuse'
  if (has('product update') && has('release is live')) return 'p1-egw-dl-planned-announce'
  if (has('product digest')) return 'p1-mtx-relay-campaign-registered'
  if (has('settlement file')) return 'p2-mtx-transport-bcc-exfil'
  if (has('treasury summary')) return 'p1-mtx-transport-journal-rule'
  if (has('q1 product updates') || has('relay volume') || has('internal relay')) return 'p1-mail-relay-internal-open'
  if (has('mail delivery status notification (delay)') || has('backlog') || has('deferred')) return 'p1-mail-delayed-backlog'
  if (has('dlp policy digest') || has('external auto-forwarding') || has('personal-mail')) return 'p1-gmail-staff-personal'
  if (has('gift card') && !has('survey')) return 'p2-bec-tenant-email-spoof'
  if (has('bank change') || has('vendor-14')) return 'p2-bec-vendor-bank-change'
  if (has('clickchain')) return 'p2-mail-endpoint-clickchain'

  // Modern lure classifiers
  if (has('verify you are human') || has('browser check') || has('captcha') || has('press win')) return 'clickfix-captcha-lure'
  if (has('device code') || has('one-time device') || has('devicelogin')) return 'aitm-device-code-lure'
  if (att('.svg') || (has('statement') && att('.htm'))) return 'svg-html-smuggling-lure'
  if (att('.one') || att('.iso') || att('.img')) return 'onenote-iso-lure'
  if ((has('teams') || has('zoom') || has('recording')) && /call|dial|\+1-|support/.test(subj + ' ' + inp.deliveryStatus)) return 'teams-callback-lure'
  return 'generic'
}

function profileFor(key: string, d: string, first: string, rand: () => number, ctx: { subject: string; from: string; to: string; srcIP?: string }): BodyProfile {
  const n = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))
  const amount = ['$48,000', '€37,000', '£31,500'][n(0, 2)]
  const P = (text: string): MailBodyBlock => ({ kind: 'p', text })
  const L = (text: string, url: string): MailBodyBlock => ({ kind: 'link', text, url })
  const NOTE = (text: string): MailBodyBlock => ({ kind: 'note', text })
  const Q = (text: string): MailBodyBlock => ({ kind: 'quote', text })
  const S = (text: string): MailBodyBlock => ({ kind: 'signature', text })

  switch (key) {
    case 'w8a-xmailer-tp':
      return {
        xMailer: 'Python-smtplib/3.11',
        inReplyTo: `<NS-4418.${n(1000, 9999)}@northstar-industrial.example>`,
        blocks: [
          P(`Hi ${first},\n\nApologies for circling back on this thread — our accounts team rotated payment processors for Q1 invoices, so please submit remittance for Invoice #NS-4419 through the updated billing link below instead of the prior ACH instructions.`),
          L('Confirm updated remittance details for Invoice #NS-4419', `hxxps://${d}/invoice/ns-4419`),
          P('Please send confirmation once the payment is scheduled so our credit desk can release Friday’s dispatch.'),
          S('Accounts Receivable | Northstar Industrial Supply\nBilling Desk · +1 (312) 555-0148'),
          Q(`From: Accounts Receivable <billing@northstar-industrial.example>\nSent: Monday, 10:12 AM\nTo: ${ctx.to}\nSubject: Invoice #NS-4418 — Payment Received\n\nThank you for your payment on NS-4418. Please find the receipt attached for your AP records.`),
        ],
      }
    case 'w8a-xmailer-btp':
      return {
        xMailer: 'Zendesk Mailer',
        inReplyTo: `<NS-4420.${n(1000, 9999)}@northstar-industrial.example>`,
        blocks: [
          P(`Hi ${first},\n\nYour billing inquiry for Invoice #NS-4420 has been logged as ticket #ZD-${n(10000, 99999)}. Starting this month, Northstar Industrial handles all invoice queries through our unified ticketing desk — reply directly to this message to keep the thread linked.`),
          L('View invoice ticket #4420 in our customer portal', 'https://northstar-industrial.example/tickets/4420'),
          S('Northstar Billing Support · powered by Zendesk\nbilling@northstar-industrial.example · Ticket reference: [NS-4420]'),
        ],
      }
    case 'w8b-rss-rule-tp':
      return {
        xMailer: 'Microsoft Office 365 Exchange Online',
        blocks: [
          P(`Exchange Online recorded a mailbox rule modification on ${ctx.to}. Review the rule details below to confirm this activity was expected.`),
          NOTE(`Rule Name: Sync-RSS-Updates\nMailbox: ${ctx.to}\nEnabled: True\nCondition: Subject or body includes "password", "MFA", or "wire"\nAction: Move message to "RSS Subscriptions" folder; MarkAsRead = True\nClient IP: ${ctx.srcIP ?? '198.51.100.91'}\nInterface: Exchange Web Services (EWS)`),
          P('If the mailbox owner did not create this rule, remove it in Exchange Admin Center, revoke active refresh tokens, and review recent sign-in activity.'),
          S('Microsoft 365 Security & Compliance\nAutomated Exchange Online Audit Notification'),
        ],
      }
    case 'w8b-jira-rule-btp':
      return {
        xMailer: 'Microsoft Office 365 Exchange Online',
        blocks: [
          P(`Exchange Online recorded a new inbox rule on ${ctx.to}. Details from the unified audit log are summarized below.`),
          NOTE(`Rule Name: Jira Digest Archive\nMailbox: ${ctx.to}\nEnabled: True\nCondition: Sender contains "jira-digest" or Subject contains "[JIRA]"\nAction: Move message to "Archive/Jira"\nClient IP: ${ctx.srcIP ?? '10.30.3.12'}\nDevice Compliance: Intune-Compliant`),
          P('No action is required if this rule aligns with the mailbox owner’s filing preferences.'),
          S('Microsoft 365 Security & Compliance\nAutomated Exchange Online Audit Notification'),
        ],
      }
    case 'w8b-homoglyph-tp':
      return {
        xMailer: 'PHPMailer 6.8.1',
        blocks: [
          P(`Hi ${first},\n\nI am stepping into our executive committee session and need one quick sign-off before the wire window closes at 4:00 PM. Our supplier escalated a past-due retainer balance — please confirm you can approve priority settlement for €29,400 today and reply directly with the reference number.`),
          P('Please keep this direct between us until I wrap up the call.'),
          S('H. Müller\nOffice of the Chief Operating Officer\nSent from mobile'),
        ],
      }
    case 'w8b-german-vendor-fp':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        blocks: [
          P(`Dear ${first},\n\nPlease find attached our invoice Rechnung #2027-0184 covering December maintenance and preventative calibration services per our annual MSA. Payment terms remain Net 30 using the banking details on file in your ERP vendor master.`),
          NOTE('Invoice Total: EUR 14,820.00 (incl. 19% VAT where applicable)\nDue Date: January 31, 2027\nPO Reference: PO-DE-44109'),
          P('Kind regards and thank you for the continued partnership.'),
          S('Jürgen Müller\nDebitorenbuchhaltung | Müller Industrietechnik GmbH\nMünchen · Tel: +49 89 5550 1824 · HRB 194822'),
        ],
      }
    case 'w8c-extortion-tp':
      return {
        xMailer: 'Proton Mail Bridge 3.12',
        blocks: [
          P('We are writing directly to executive leadership regarding documents obtained from your internal corporate share earlier this quarter.'),
          P('As verification, we attached Q3_MA_Board_Pack_Draft.pdf — a draft strategy deck not released outside your executive team. To prevent publication and notification of regulators, partners, and press outlets, reply to this address within 48 hours for settlement instructions.'),
          NOTE('Deadline: 48 hours from receipt of this message\nReference Case: EXT-9941\nDo not alter or disconnect external DNS records before contacting our desk.'),
          S('Disclosure Desk'),
        ],
      }
    case 'w8c-extortion-btp':
      return {
        xMailer: 'Exim 4.96',
        blocks: [
          P('We downloaded your entire company network and customer archive. If you do not contact us within 48 hours and pay 2.5 BTC, every single file attached and indexed will be leaked publicly on our portal.'),
          P('Open the attached sample file Company_Release_Proof.pdf to see that we are serious. Do not contact law enforcement.'),
          NOTE('Bitcoin Address: bc1q9x7v5k8p2m4n6r0s3t8w1y5z7a2c4e6g8j0k2m\nDeadline: 48 hours'),
          S('— Anonymous'),
        ],
      }
    case 'phishing-attachment':
      return {
        xMailer: 'PHPMailer 6.6.4',
        blocks: [
          P(`Hi ${first},\n\nUnder our updated quarterly access policy, your corporate password is due for mandatory reset. Accounts that are not updated within 24 hours will be locked automatically until a ticket is cleared by Service Desk.`),
          P('Open the attached password reset form (PasswordReset.docm) and follow the on-screen prompts. If Word displays a security bar, click "Enable Editing" and then "Enable Content" so the reset form wizard can connect.'),
          NOTE('Please do not reply to this message — resets are handled through the attached form.'),
          S('IT Helpdesk · Corporate Service Desk · ext. 4471\nThis notice was issued to active directory users due for credential rotation.'),
        ],
      }
    case 'phish-campaign':
      return {
        xMailer: 'Postfix (Bulk Sender)',
        blocks: [
          P(`Dear ${first},\n\nYour corporate mailbox has reached 99.4% of its storage quota. Incoming messages will begin bouncing back to senders within 24 hours unless you verify and expand your active account allocation.`),
          L('Verify your mailbox now to keep receiving mail', `https://${d}/login`),
          NOTE('Accounts not verified before the cutoff window are placed into automatic archive hold.'),
          S('Mailbox Support Team\nAutomated Quota Notification Service'),
        ],
      }
    case 'bec':
      return {
        xMailer: 'Apple Mail (iOS 19.2)',
        blocks: [
          P(`I am tied up in the board session all afternoon and cannot take phone calls right now.`),
          P(`I need you to process an urgent wire transfer today to settle the supplier matter — ${amount}. Reply as soon as you confirm you can initiate it before 3PM and I will send over the beneficiary bank details.`),
          P('Keep this strictly between us until the closing announcement goes out.'),
          S('Jonathan Frasier\nChief Executive Officer\nSent from my iPhone'),
        ],
      }
    case 'email-spoofing':
      return {
        xMailer: 'Roundcube Webmail 1.6',
        blocks: [
          P(`Hello ${first},\n\nYour mailbox has reached 9.8 GB of its 10 GB storage limit. New incoming emails will be deferred once the quota is full.`),
          L('Request complimentary 25 GB quota upgrade', `https://${d}/quota-extend`),
          NOTE('Upgrades requested after mailbox suspension require manager sign-off and up to 3 business days.'),
          S('IT Support — Service Desk'),
        ],
      }
    case 'marketing-blast':
      return {
        xMailer: 'HubSpot Mailer',
        listUnsubscribe: '<https://go.corp.example/unsubscribe>',
        blocks: [
          P(`Hi ${first},\n\nHere is your Q3 internal engineering & company digest — what shipped this quarter, security highlights, and the town-hall Q&A recap.`),
          P('• Platform 2.4 release notes and rollout timeline\n• Annual security training refresher highlights\n• Town-hall recap: top 5 questions answered'),
          L('Read the full Q3 newsletter', 'https://go.corp.example/q3-news'),
          S('Corporate Marketing & Internal Communications · corp.example\nYou received this digest as a corp.example subscriber. Unsubscribe | Preferences'),
        ],
      }
    case 'qr-phishing':
      return {
        xMailer: 'SendGrid Mailer',
        blocks: [
          P(`Hi ${first},\n\nFollowing this week’s conditional-access upgrade, your multi-factor authentication device token requires quick re-verification.`),
          P('Open the attached image (mfa-verify.png) and scan the QR code with your phone camera to renew your Authenticator registration. The link expires in 2 hours.'),
          NOTE('Accounts without a confirmed token before 6:00 PM will require temporary lockout clearance from IT.'),
          S('IT Security · Identity Operations\nAutomated Account Security Notice'),
        ],
      }
    case 'html-smuggling':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        blocks: [
          P(`Dear ${first},\n\nYour scheduled shipment DHL-${n(700000, 999999)} is held at the regional sorting hub awaiting delivery address confirmation.`),
          P('Open the attached shipment summary (shipment.html) in your desktop browser to confirm the drop-off window and view the signed waybill copy.'),
          NOTE('Unconfirmed parcels are returned to shipper after 3 business days.'),
          S('DHL Express Customer Delivery Notifications\nDo not reply directly to this automated message.'),
        ],
      }
    case 'clickfix-captcha-lure':
      return {
        xMailer: 'Mailgun API',
        blocks: [
          P(`Hi ${first},\n\nAutomated browser protection paused access to your shared quarterly workbook pending a quick human-verification check.`),
          P('Open the check page, press Win+R, paste the confirmation command copied to your clipboard, and press Enter to restore document access.'),
          L('Complete browser verification check', `https://${d}/human-check`),
          NOTE('This verification token expires in 15 minutes.'),
          S('Document Access Portal · Automated Security Gate'),
        ],
      }
    case 'aitm-device-code-lure':
      return {
        xMailer: 'Microsoft Office 365 Exchange Online',
        blocks: [
          P(`Hi ${first},\n\nTo open the shared board folder from your browser session, enter the one-time device authentication code shown below on the sign-in screen.`),
          L('Enter code Q7M4-K9P2 at the device sign-in page', `https://${d}/devicelogin`),
          NOTE('Codes expire automatically after 10 minutes.'),
          S('Identity & Access Notifications'),
        ],
      }
    case 'svg-html-smuggling-lure':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        blocks: [
          P(`Hi ${first},\n\nPlease review the attached billing statement exported in scalable vector format so the line-item table renders cleanly without Excel.`),
          P('If your email preview pane appears blank, save the attachment locally and open it directly in Microsoft Edge or Google Chrome.'),
          S('Accounts Payable Notifications'),
        ],
      }
    case 'onenote-iso-lure':
      return {
        xMailer: 'Mozilla Thunderbird 128.0',
        blocks: [
          P(`Hi ${first},\n\nThe updated vendor remittance package is bundled inside the attached archive for offline review prior to Friday’s payment run.`),
          P('Double-click the attachment to mount the package and open the enclosed summary file to review the remittance schedule.'),
          S('Vendor Operations · Document Delivery Desk'),
        ],
      }
    case 'teams-callback-lure':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        blocks: [
          P(`Hi ${first},\n\nYour annual Teams collaboration add-on invoice and recorded seat-adjustment notice are ready for review ($489.00 renewal scheduled).`),
          P(`If you did not approve this seat adjustment, call our conference billing desk immediately at +1-555-01${n(10, 99)} with reference TM-${n(1000, 9999)}.`),
          S('Collaboration Billing Support Desk'),
        ],
      }
    case 'callback-phishing':
      return {
        xMailer: 'Sendinblue Transactional',
        blocks: [
          P(`Dear ${first},\n\nThank you for renewing your GeekSquad Total Protection membership ($399.99). The annual charge has been queued for billing on your card on file and will post within 24 hours.`),
          P(`If you did not authorize this renewal or want to cancel for a full refund, call our 24/7 cancellation line right away at +1-555-01${n(10, 99)}. Reference ID: GS-${n(100000, 999999)}.`),
          NOTE('Cancellation requests must be lodged by phone within 48 hours of this notice.'),
          S('GeekSquad Billing & Subscriptions · 24/7 Support Desk'),
        ],
      }
    case 'bec-bank-detail':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        inReplyTo: `<INV-4471.${n(100, 999)}@meridian-logistics.com>`,
        blocks: [
          P(`Hi ${first},\n\nFollowing up on the invoice thread below — our corporate treasury moved receiving accounts effective this week. Please update the beneficiary routing details before clearing INV-4471 and confirm by reply once updated so the transfer does not bounce.`),
          P('Our signed bank-change letter (Remittance_Update_Q4.pdf) is attached. Please keep this confidential within AP.'),
          S('Anna Kowalski\nAccounts Receivable · Meridian Logistics\n+1 (646) 555-0192'),
          Q('From: Meridian Logistics AP <remittance@meridian-logistics.com>\nSent: Tuesday, 09:14 AM\nSubject: Invoice INV-4471 — Payment Reminder\n\nHi team, friendly reminder that INV-4471 ($42,850.00) is due at end of week. Please reach out if you need a duplicate copy.'),
        ],
      }
    case 'llm-thread-hijack':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        inReplyTo: `<VND-ONB.${n(100, 999)}@corp.example>`,
        blocks: [
          P(`Hi ${first},\n\nThanks for wrapping up the Meridian onboarding paperwork — everything is lined up for Friday’s payment run.`),
          P('One quick follow-up: treasury rotated our settlement account for newly onboarded suppliers at quarter close. Please update Meridian’s remittance record to the account below before the batch closes so the initial payment clears cleanly.'),
          NOTE('Beneficiary: Meridian Logistics (Updated Settlement)\nAccount: 4421-88XX-9012\nReference: VND-ONB-2026'),
          S('Dana Whitfield\nVendor Management · ext. 4410'),
          Q('From: Dana Whitfield <dana.whitfield@corp.example>\nSent: Monday, 4:42 PM\nSubject: Vendor onboarding — Meridian Logistics (W-9 attached)\n\nAttached are the completed W-9 and vendor profile forms. Ready for AP review ahead of Friday’s run.'),
        ],
      }
    case 'vendor-impersonation':
      return {
        xMailer: 'SendGrid Mailer',
        blocks: [
          P(`Dear ${first},\n\nYour organization’s annual MDM endpoint management license expires in 72 hours. Unrenewed tenants will lose device policy enforcement and remote wipe coverage upon expiration.`),
          L('Complete license renewal via the billing portal', `hxxps://${d}/portal`),
          NOTE('A $1,250 reinstatement fee applies after license lapse.'),
          S('MDM Licensing & Renewals Department'),
        ],
      }
    case 'calendar-invite-phish':
      return {
        xMailer: 'Microsoft Office 365 Calendar',
        blocks: [
          P(`Hi ${first},\n\nYou have been added to a mandatory compliance briefing starting in ${n(5, 15)} minutes.`),
          NOTE(`Event: Mandatory Security Training Re-Enrollment\nDuration: 20 minutes\nAttendance: Required (recorded)`),
          L('Join meeting session from any browser', `hxxps://${d}/join`),
          S('Corporate Learning & Compliance Calendar'),
        ],
      }
    case 'exec-impersonation':
      return {
        xMailer: 'Apple Mail (iOS 19.2)',
        blocks: [
          P(`Are you available right now? I need ${amount} cleared today to settle a confidential supplier agreement before end of business.`),
          P('I am in board meetings back-to-back so please reply by email only and keep this out of the wider distribution list for now.'),
          P('Confirm once you are ready and I will share the transfer details.'),
          S('Jon\nSent from my mobile'),
        ],
      }
    case 'mail-autoresponder-links':
      return {
        xMailer: 'Microsoft Office 365 Exchange Online',
        autoSubmitted: 'auto-replied',
        blocks: [
          P('Thank you for your email. I am currently out of the office returning Monday with intermittent access to messages.'),
          P('For urgent production issues, please check the on-call schedule on the internal SSO portal. All non-urgent notes regarding the all-staff town hall will be reviewed when I return.'),
          L('Internal SSO / On-Call Calendar', 'https://sso.corp.example/owa'),
          S('Automatic Reply · corp.example Mail System'),
        ],
      }
    case 'noise-newsletter-trackers':
      return {
        xMailer: 'Mailchimp Mailer',
        listUnsubscribe: `<https://click.${d}/unsubscribe>`,
        blocks: [
          P(`Hi ${first},\n\nThis week’s top reads from Tech Weekly:`),
          P('• Why zero-trust migrations stall at legacy SaaS apps\n• Practical cloud FinOps wins for engineering teams\n• Field notes: consolidating SIEM & XDR alert pipelines'),
          L('Read this week’s issue online', `https://click.${d}/track?utm=weekly`),
          S(`Tech Weekly · Sent to ${ctx.to} because you subscribed.\nManage preferences | Unsubscribe`),
        ],
      }
    case 'noise-phish-sim-click':
      return {
        xMailer: 'SendGrid Mailer',
        blocks: [
          P(`Hi ${first},\n\nInvoice #INV-4821 has been routed to your queue for final manager approval before Friday’s AP cutoff. Please review the line items and sign off so we avoid a late-payment hold.`),
          L('Review and approve Invoice #INV-4821', `https://${d}/invoice/sim`),
          S('Accounts Payable Approvals\nAutomated Invoice Routing Reminder'),
        ],
      }
    case 'payroll-link-cluster':
      return {
        xMailer: 'SendGrid Mailer',
        blocks: [
          P(`Hi ${first},\n\nPayroll operations requires all employees to confirm their direct-deposit bank summary before Friday at 5:00 PM so this cycle’s disbursements process without delay.`),
          L('Review payroll direct-deposit summary', `https://${d}/payroll-check`),
          NOTE('Unconfirmed accounts may revert to paper check delivery for the upcoming pay run.'),
          S('Payroll Operations · Employee Self-Service'),
        ],
      }
    case 'noise-vendor-invoice-link':
      return {
        xMailer: 'NetSuite Billing Mailer',
        blocks: [
          P(`Dear Accounts Payable,\n\nInvoice NW-${n(80000, 99999)} covering October freight and warehousing services is now available in the Nordwind Logistics customer billing portal.`),
          L('View and pay Invoice NW-88231', `hxxps://pay.${d}/NW-88231`),
          NOTE('Payment terms: Net 30 · Reference customer ID: CORP-1042'),
          S('Nordwind Logistics · Accounts Receivable\nar@nordwind-logistics.example · +1 (206) 555-0134'),
        ],
      }
    case 'noise-dmarc-report':
      return {
        xMailer: 'Google DMARC Processor',
        autoSubmitted: 'auto-generated',
        blocks: [
          P(`Attached is a DMARC aggregate report generated by ${d} for domain corp.example.`),
          NOTE(`<report_metadata>\n  <org_name>${d}</org_name>\n  <date_range>2026-12-30T00:00:00Z → 2026-12-31T00:00:00Z</date_range>\n</report_metadata>\n<policy_published>\n  <domain>corp.example</domain>\n  <adkim>r</adkim><aspf>r</aspf><p>none</p>\n</policy_published>\n<record><count>${n(1200, 98000)}</count><result><dkim>pass</dkim><spf>pass</spf></result></record>`),
          S('Automated RFC 7489 Aggregate Report — do not reply'),
        ],
      }
    case 'noise-esign-service':
      return {
        xMailer: 'DocuSign Envelope Service',
        blocks: [
          P(`Hello ${first},\n\nLegal Operations sent you "Master Services Agreement — 2027 Renewal" via DocuSign for review and electronic signature.`),
          L('Review Documents', 'https://na3.docusign.net/Signing/ViewDocument'),
          NOTE('This envelope link is unique to your email address. Do not forward this message.'),
          S('DocuSign · Electronic Signature Service\nSent on behalf of Legal Operations (corp.example)'),
        ],
      }
    case 'noise-mailbox-full-autoresponder':
      return {
        xMailer: 'Postfix Mail Delivery System',
        autoSubmitted: 'auto-generated',
        blocks: [
          P('Your message could not be delivered because the recipient’s mailbox has exceeded its assigned storage quota.'),
          NOTE(`Reporting-MTA: dns; mail.corp.example\nFinal-Recipient: rfc822; newsletter@${d}\nAction: failed\nStatus: 5.2.2 (Mailbox full — 5.0 GB / 5.0 GB)\nDiagnostic-Code: smtp; 552 5.2.2 Over quota`),
          S('Mail Delivery System <MAILER-DAEMON@corp.example>'),
        ],
      }
    case 'mailbox-rule':
      return {
        xMailer: 'Microsoft Office 365 Exchange Online',
        blocks: [
          P(`Exchange Online logged an inbox forwarding rule update on ${ctx.to}.`),
          NOTE(`Action: New-InboxRule\nMailbox: ${ctx.to}\nRule Name: ${/shared mailbox|customer-invoices/i.test(ctx.subject) ? 'AP Invoice Copy to Assistant' : 'OneDrive Sync'}\nStatus: Enabled\nClient IP: ${ctx.srcIP ?? '198.51.100.44'}`),
          P('Please confirm with the mailbox owner whether this rule was intended. If unexpected, disable the rule, revoke active sessions, and review recent sign-in logs.'),
          S('Microsoft 365 Security & Compliance\nAutomated Exchange Online Audit Notification'),
        ],
      }
    case 'p1-phish-o365-lookalike':
      return {
        xMailer: 'Postfix',
        blocks: [
          P(`Hi ${first},\n\nMicrosoft 365 placed one encrypted message in your pending delivery queue after an unrecognized device sign-in. Verify your account to release the secure message.`),
          L('Review secure message', `https://${d}/login`),
          NOTE('Unverified secure messages are purged automatically after 24 hours.'),
          S('Microsoft 365 · Account Security Center'),
        ],
      }
    case 'p1-phish-invoice-scam':
      return {
        xMailer: 'Mozilla Thunderbird 128.0',
        blocks: [
          P(`Dear Accounts Payable,\n\nOur ledger shows Invoice #13 remains past due past agreed terms. The encrypted statement package (Invoice_13.zip) is attached — use password "INV2027" to extract the accounting copy.`),
          NOTE('Please confirm remittance prior to month-end close to prevent account suspension.'),
          S('Accounts Receivable · Billing Department'),
        ],
      }
    case 'p1-phish-report-hr-benefits':
      return {
        xMailer: 'SendGrid Mailer',
        blocks: [
          P(`Hi ${first},\n\n2027 Open Enrollment closes TONIGHT at 11:59 PM. Employees who fail to confirm medical and dental elections will automatically revert to the default high-deductible tier.`),
          L('Confirm your 2027 benefits elections', `https://${d}/enroll`),
          NOTE('Final notice — elections cannot be modified after tonight’s cutoff.'),
          S('Human Resources · Benefits Administration'),
        ],
      }
    case 'p1-bec-ceo-fraud':
      return {
        xMailer: 'Apple Mail (iOS 19.2)',
        blocks: [
          P('Are you at your desk? I need something taken care of quickly before the board call starts.'),
          P('Reply by email as soon as you see this — I am unable to take phone calls right now.'),
          S('Sent from my iPhone'),
        ],
      }
    case 'p1-extortion-scam-email':
      return {
        xMailer: 'Exim 4.96',
        blocks: [
          P('I gained access to your mailbox and workstation several weeks ago. Below is an older password associated with your email account: Winter2017! — you should change it immediately.'),
          P('Transfer $1,200 equivalent in Bitcoin to bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh within 48 hours and all collected recordings will be wiped permanently. Do not share this message.'),
          S('— Anonymous'),
        ],
      }
    case 'p1-phish-qr-code':
      return {
        xMailer: 'SendGrid Mailer',
        blocks: [
          P(`Hi ${first},\n\nYour corporate MFA enrollment certificate expires today. Scan the QR code inside the attached image (mfa-reset.png) with your mobile camera to complete re-enrollment and avoid access interruption.`),
          NOTE('Do not forward this enrollment image — the token is bound to your user account.'),
          S('IT Support · Identity Operations'),
        ],
      }
    case 'p1-phish-shared-doc-lure':
      return {
        xMailer: 'Postfix',
        blocks: [
          P('mike.o shared a document with you via D0cUSign: "Q4_Board_Pack_v3 (FINAL).pdf".'),
          L('REVIEW DOCUMENT', `https://${d}/review`),
          NOTE('Shared envelopes expire after 14 days.'),
          S('D0cUSign · Electronic Document Service'),
        ],
      }
    case 'p1-phish-voicemail':
      return {
        xMailer: 'Postfix',
        blocks: [
          P(`Hi ${first},\n\nYou received 1 new voicemail message (00:42) from an external caller.`),
          P('Open the attached Voicemail.html file in your web browser to play the audio recording.'),
          NOTE('Caller ID: +1 (646) 555-0197 · Received: Today, 09:38 AM'),
          S('Corporate Voicemail System · Automated Notice'),
        ],
      }
    case 'p1-phish-postal':
      return {
        xMailer: 'Mailgun API',
        blocks: [
          P(`Hello ${first},\n\nOur courier attempted delivery today but no signature was available. Your parcel is held at the regional depot and will be returned to sender after 3 business days.`),
          L('Reschedule delivery or view tracking notice', `https://${d}/track`),
          NOTE('Ref: PKG-994182-US'),
          S('Delivery Notifications · Automated Dispatch'),
        ],
      }
    case 'p1-phish-hr-payroll':
      return {
        xMailer: 'SendGrid Mailer',
        blocks: [
          P(`Hi ${first},\n\nAll employees must verify direct-deposit banking details before Friday’s payroll run. Accounts that are not confirmed will be issued a paper check instead.`),
          L('Confirm direct-deposit details', `https://${d}/payroll`),
          NOTE('Updates submitted after Thursday 5:00 PM apply to the next pay period.'),
          S('Payroll Services · Human Resources'),
        ],
      }
    case 'p1-phish-survey-giftcard':
      return {
        xMailer: 'Mailgun API',
        blocks: [
          P(`Hi ${first},\n\nShare 5 minutes of feedback in our annual benefits survey and receive a $50 digital gift card (limited to the first 500 responses).`),
          L('Start benefits survey', `https://${d}/survey`),
          NOTE('Corporate SSO sign-in is required to issue your gift card.'),
          S('People Team · Employee Experience'),
        ],
      }
    case 'p1-phish-exec-whaling':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        inReplyTo: `<FALCON-2027.${n(100, 999)}@corp.example>`,
        blocks: [
          P('The final execution copy for Project Falcon is ready for countersignature. Outside counsel cleared the last redline this morning — please sign today before the announcement embargo lifts.'),
          L('Open confidential signing package', `https://${d}/sign`),
          P('Strictly confidential — do not forward or discuss outside the deal team.'),
          S('Legal · M&A Deal Team'),
        ],
      }
    case 'p1-phish-calendar-invite':
      return {
        xMailer: 'Microsoft Office 365 Calendar',
        blocks: [
          P(`The People Team invited you to: "Q3 Bonus Review & Compensation Briefing".`),
          NOTE(`When: Thursday 3:00 PM – 3:30 PM\nLocation: https://${d}/review`),
          P('Please accept the invitation promptly so your review slot is confirmed.'),
          S('People Team · Calendar Service'),
        ],
      }
    case 'p1-phish-ita-lookalike':
      return {
        xMailer: 'Roundcube Webmail 1.6',
        blocks: [
          P(`Hi ${first},\n\nA mandatory endpoint security patch could not be deployed automatically to your laptop. Please launch a brief remote support session so our engineer can apply it manually.`),
          L('Download remote support agent (agent_setup.exe)', `https://${d}/support/agent_setup.exe`),
          NOTE('Devices missing this update after 24 hours will be restricted from corporate VPN access.'),
          S('IT Helpdesk · Endpoint Operations'),
        ],
      }
    case 'p1-phish-legacy-fax':
      return {
        xMailer: 'HylaFAX Enterprise Relay',
        autoSubmitted: 'auto-generated',
        blocks: [
          P('A 4-page facsimile transmission has been received on the branch fax gateway and attached as a TIFF image (fax_0044.tiff).'),
          NOTE('Reference: FX-44109\nPages: 4\nSending Station: +1 (212) 555-0102\nFormat: CCITT Group 4 TIFF (1.2 MB)'),
          S('Branch Fax Gateway · Automated Delivery Service'),
        ],
      }
    case 'p1-phish-sms-registry':
      return {
        xMailer: 'Corporate SMS Relay 3.2',
        autoSubmitted: 'auto-generated',
        blocks: [
          P('Your one-time verification code is 448172. This code expires in 10 minutes.'),
          NOTE('If you did not request a sign-in code, notify IT Security or ignore this notice.'),
          S('Corporate SMS Gateway · Do not reply'),
        ],
      }
    case 'p1-dmarc-fail-vendor':
      return {
        xMailer: 'Salesforce Marketing Cloud',
        listUnsubscribe: `<https://${d}/unsubscribe>`,
        blocks: [
          P(`Hi ${first},\n\nYour monthly partner bulletin is live — featuring Q1 roadmap releases, co-marketing credits, and upcoming enablement webinars.`),
          L('Read the partner bulletin', `https://${d}/bulletin/2027-01`),
          S('Partner Web · Monthly Bulletin\nManage preferences | Unsubscribe'),
        ],
      }
    case 'p1-holiday-card-vendor':
      return {
        xMailer: 'Campaign Monitor',
        listUnsubscribe: `<https://${d}/unsubscribe>`,
        blocks: [
          P(`Season’s greetings from all of us at Meridian!\n\nThank you for another wonderful year of partnership. Wishing you and your team a safe and bright 2027.`),
          L('Open your seasonal e-card', `https://${d}/card`),
          S('Meridian Partner Relations\nUnsubscribe from seasonal greetings'),
        ],
      }
    case 'p1-mailflood-reply-all':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        inReplyTo: '<TOWNHALL-2027@corp.example>',
        blocks: [
          P('Please remove me from this thread — everyone is hitting Reply All!'),
          Q('From: Townhall Planning <townhall-planning@corp.example>\nTo: All Staff <all-staff@corp.example>\nSubject: All-staff town hall — logistics\n\nHi everyone, reminder that the quarterly town hall kicks off Thursday at 2:00 PM UTC. The recording will be posted on the intranet afterwards.'),
          S('Thanks — sent from Outlook Mobile'),
        ],
      }
    case 'p1-bounce-backscatter':
      return {
        xMailer: 'Postfix Mail Delivery System',
        autoSubmitted: 'auto-generated',
        blocks: [
          P('This is the mail system at mx-relay.partner-host.example. A message claiming to originate from your domain could not be delivered to one or more recipients.'),
          NOTE(`Final-Recipient: rfc822; ${ctx.to}\nAction: failed\nStatus: 5.1.1\nDiagnostic-Code: smtp; 550 5.1.1 User unknown\nRemote-IP: ${ctx.srcIP ?? '203.0.113.55'}`),
          S('Mail Delivery System <MAILER-DAEMON@corp.example>'),
        ],
      }
    case 'p1-smtp-open-relay-test':
      return {
        xMailer: 'Postfix Postmaster Notifier',
        autoSubmitted: 'auto-generated',
        blocks: [
          P(`Automated postmaster summary: inbound SMTP relay policy rejected 160 unauthorized external RCPT TO commands from ${ctx.srcIP ?? '203.0.113.88'} over the last 30 minutes.`),
          NOTE(`Source IP: ${ctx.srcIP ?? '203.0.113.88'}\nRejected Recipients: gmail.com, yahoo.com, outlook.com (160 total)\nResponse: 554 5.7.1 Relay access denied\nGateway Status: Relay closed — IP added to rate-limit table`),
          S('Postmaster <postmaster@corp.example>'),
        ],
      }
    case 'p1-newsletter-rss-overquota':
      return {
        xMailer: 'Microsoft Office 365 Exchange Online',
        autoSubmitted: 'auto-generated',
        blocks: [
          P('Your shared mailbox (ops-shared@corp.example) has reached 97% of its 10 GB storage limit (9.71 GB used).'),
          NOTE('Recent top sender: ops-monitor@corp.example (automated RSS digest)\nAction needed: Archive older digest messages or expand mailbox quota to prevent delivery failures.'),
          S('Exchange Online Storage Alerts · Automated Notice'),
        ],
      }
    case 'p1-mail-delayed-backlog':
      return {
        xMailer: 'Postfix Mail Delivery System',
        autoSubmitted: 'auto-generated',
        blocks: [
          P('This is a delivery status notification confirming that queued mail deferred during a 44-minute upstream MX outage is now being retried and delivered.'),
          NOTE(`Status: 4.4.1 (Connection timed out — recovered)\nQueue flush window: active\nOriginal message timestamps precede delivery flush`),
          S('Mail Postmaster <postmaster@corp.example>'),
        ],
      }
    case 'p1-gmail-staff-personal':
      return {
        xMailer: 'Microsoft Purview Notification Service',
        autoSubmitted: 'auto-generated',
        blocks: [
          P('Microsoft Purview DLP identified external auto-forwarding rules routing corporate mail to personal webmail domains (gmail.com, hotmail.com).'),
          NOTE(`Policy: CORP-EXT-AUTOFORWARD\nAffected Mailboxes: 22\nConfidentiality Labels Triggered: 0 in sampled batch\nAction: Alert & Notify Compliance`),
          L('Review affected mailboxes in Purview portal', 'https://compliance.microsoft.com/alerts'),
          S('Microsoft Purview DLP · Automated Policy Digest'),
        ],
      }
    case 'p1-mail-relay-internal-open':
      return {
        xMailer: 'Nodemailer 6.9 (Relay)',
        listUnsubscribe: '<https://corp.example/email-prefs>',
        blocks: [
          P(`Hi ${first},\n\nWe are excited to share early previews of Q1 platform updates — faster dashboard exports, redesigned RBAC workflows, and updated partner webhook docs.`),
          L('Explore the Q1 roadmap preview', 'https://corp.example/roadmap'),
          NOTE('Sent via internal SMTP relay host build-fleet-11.corp.example.'),
          S('Product Launch Team · corp.example\nManage email preferences | Unsubscribe'),
        ],
      }
    case 'p2-bec-tenant-email-spoof':
      return {
        xMailer: 'Apple Mail (iOS 19.2)',
        blocks: [
          P('I am tied up in leadership reviews all day and need a quick favor for client thank-you packets.'),
          P('Could you pick up 10 Apple gift cards at $200 each and email me photos of the redeemed codes? Submit it on your next expense report — I will approve it tonight.'),
          P('Please handle quietly so the surprise is not spoiled.'),
          S('Sent from my mobile'),
        ],
      }
    case 'p2-bec-vendor-bank-change':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        inReplyTo: '<STMT-1482@meridian-services.example>',
        blocks: [
          P(`Hi ${first},\n\nAs mentioned briefly last week, we transitioned our operating bank account ahead of the Q1 audit. Please update our vendor master record before issuing payment on Statement #1482.`),
          NOTE('Beneficiary: Meridian Professional Services\nIBAN: •••• •••• •••• 4471\nEffective: Immediate'),
          P('Please confirm once your AP team applies the update so we can reconcile on our side.'),
          S('Anna Kowalski\nAccounts Receivable · Meridian Services'),
          Q('From: Accounts Payable <ap@corp.example>\nSent: 2 weeks ago\nSubject: RE: Statement #1482\n\nReceived — scheduled for next month’s payment run as normal.'),
        ],
      }
    case 'p2-bec-deepfake-call':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        inReplyTo: '<WIRE-15428@corp.example>',
        blocks: [
          P('Logging authorization details for Wire #W-15428 ($245,000 — urgent supplier acquisition deposit).'),
          NOTE('Initiator: Treasury Desk\nApproval Channel: Inbound phone call claiming to be CFO\nCallback Verification: Pending — number mismatch on directory record\nDisbursement Status: HELD pending secondary verification'),
          P('Do NOT release the wire until out-of-band confirmation is completed via the registered executive desk number.'),
          S('Treasury Approvals · Payment Control Desk'),
        ],
      }
    case 'p2-mail-endpoint-clickchain':
      return {
        xMailer: 'PHPMailer 6.8.1',
        blocks: [
          P(`Hi ${first},\n\nAn updated compensation and tax withholding document is waiting for your review inside the employee payroll portal. Please review and confirm before 5:00 PM today.`),
          L('Open pending payroll notice', `hxxps://${d}/login`),
          NOTE('Documents remaining unread past the deadline will delay payroll reconciliation.'),
          S('IT Service Desk · Payroll Support Notifications'),
        ],
      }
    case 'p2-mtx-relay-connector-abuse':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        blocks: [
          P('Our records show Invoice INV-8821 remains unpaid past its agreed window. To avoid late charges and escalation to collections, please arrange settlement within 24 hours.'),
          P('Open the attached remittance advice workbook (INV-8821_remittance.xlsm) and click "Enable Content" to display the account schedule and payment breakdown.'),
          S('Billing Team · Accounts Receivable\nfinance@corp.example'),
        ],
      }
    case 'p1-mtx-relay-campaign-registered':
      return {
        xMailer: 'SendGrid Mailer',
        listUnsubscribe: '<https://corp.example/digest/unsubscribe>',
        blocks: [
          P(`Hi ${first},\n\nHere is what shipped this quarter: bulk-export safeguards for analytics, partner API v3 health routes, and the redesigned alert triage workspace.`),
          L('Read the Q4 Product Digest', 'https://corp.example/blog/q4-digest'),
          S('Product Digest Team · corp.example\nYou received this email because you opted into quarterly updates. Unsubscribe | Preferences'),
        ],
      }
    case 'p2-mtx-transport-bcc-exfil':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        blocks: [
          P(`Dear CFO Office,\n\nPlease find the Q4 settlement statement covering the December account position linked below. Kindly confirm receipt and flag any discrepancy prior to close on the 5th.`),
          L('Download Q4 Settlement Statement', 'https://files.supplier-meridian.example/settlement-q4.xlsx'),
          S('Meridian Supplier AP · ap@supplier-meridian.example\n+1 (415) 555-0188'),
        ],
      }
    case 'p1-mtx-transport-journal-rule':
      return {
        xMailer: 'Microsoft Office 365 Exchange Online',
        blocks: [
          P('Attached is the weekly internal treasury summary covering cash position, forward commitments, FX exposure by currency, and the 30-day funding ladder.'),
          NOTE('Classification: Internal — Finance Operations\nRetention: Standard 7-Year Corporate Archive'),
          S('Finance Operations · Internal Distribution'),
        ],
      }
    case 'p2-egw-dl-abuse':
      return {
        xMailer: 'Microsoft Outlook 16.0',
        blocks: [
          P('Dear Valued Customer,\n\nOur billing system indicates an outstanding balance on your account. To prevent service interruption, please open the attached statement (Statement_8821.docm) and follow the remittance steps on page 2.'),
          P('Enable editing and content if prompted by your Office security settings to load the live balance summary.'),
          S('Billing Team · Accounts Receivable'),
        ],
      }
    case 'p1-egw-dl-planned-announce':
      return {
        xMailer: 'Customer Communications Service',
        listUnsubscribe: '<https://corp.example/releases/unsubscribe>',
        blocks: [
          P('The March release is now live for all customers — featuring the redesigned dashboard, faster CSV exports, and two new SIEM integrations.'),
          L('Read full release notes in the customer portal', 'https://corp.example/releases/march'),
          S('Product Team · corp.example\nSubscribed to product announcements. Unsubscribe | Preferences'),
        ],
      }
    // Wave 10 benign mail lookalikes — authentic expected mail bodies.
    case 'p2-w10-bec-lookalike-exec-assistant':
      return { xMailer: 'Microsoft Outlook 16.0', blocks: [
        P(`Hi ${first},\n\nUpdated timings for Thursday's board session: pre-read moves to 9:30 AM, main session starts 10:00 AM in the usual room. Dial-in details are unchanged.`),
        S('Executive Assistant · Office of the CEO'),
      ] }
    case 'p2-w10-mail-forwarding-ooo':
      return { xMailer: 'Microsoft Office 365 Exchange Online', autoSubmitted: 'auto-generated', blocks: [
        P('A mailbox forwarding rule was created on your account. Scope: calendar invitations only. Expiry: 14 days from creation.'),
        NOTE('If you did not create this rule, contact the IT Service Desk immediately.'),
        S('Mailbox Audit · IT Service Desk'),
      ] }
    case 'p2-w10-attachment-macro-finance':
      return { xMailer: 'Microsoft Outlook 16.0', blocks: [
        P(`Hi ${first},\n\nAttached is the Q3 reconciliation workbook (Q3_Reconciliation.xlsm) with figures for review ahead of Friday's close meeting. Macros recalculate the summary tabs locally.`),
        S('External Audit Team · Meridian Audit'),
      ] }
    case 'p2-w10-dmarc-fail-forwarder':
      return { xMailer: 'Mailman 3.3', listUnsubscribe: '<https://sector-forum.example/list/unsubscribe>', blocks: [
        P('Weekly threat-sharing digest: three new intrusion sets tracked, updated detection guidance for identity attacks, and the quarterly exercise schedule.'),
        S('Industry Working Group · Sector Forum'),
      ] }
    case 'p2-w10-qr-code-mail-it':
      return { xMailer: 'Microsoft Outlook 16.0', blocks: [
        P(`Hi ${first},\n\nYour security key is ready to enrol. Scan the QR code in this message with your phone to open the corporate enrolment portal, or visit the portal from your managed laptop.`),
        L('Open the enrolment portal', 'https://enrol.corp.example/mfa'),
        S('IT Service Desk'),
      ] }
    case 'p2-w10-bulk-mail-hr-benefits':
      return { xMailer: 'Benefits Platform Mailer', listUnsubscribe: '<https://meridian-payroll.example/unsubscribe>', blocks: [
        P(`Hi ${first},\n\nOpen enrolment is live until the end of the month. Review your benefits choices and dependants in the provider portal; HR announced this send in last week's all-staff note.`),
        L('Review your benefits choices', 'https://portal.meridian-payroll.example/enrol'),
        S('Benefits Provider · Enrolment Team'),
      ] }
    case 'p2-w10-thread-hijack-lookalike':
      return { xMailer: 'Microsoft Outlook 16.0', blocks: [
        P('Following the contract renewal, attached is the countersigned copy for your records. Commercial terms are unchanged from the agreed draft in this thread.'),
        S('Vendor Account Team · Northstar Logistics'),
      ] }
    case 'p2-w10-attachment-password-zip-legal':
      return { xMailer: 'Microsoft Outlook 16.0', blocks: [
        P('Attached are the case documents in an encrypted archive (case-documents.zip). As agreed, the password will be provided by phone — please call when you are ready to open it.'),
        S('External Counsel'),
      ] }
    default:
      return {
        xMailer: 'Microsoft Outlook 16.0',
        blocks: [
          P(`Hi ${first},\n\nPlease see the message details below and confirm receipt at your convenience.`),
          S('Automated message'),
        ],
      }
  }
}

// ---------------- raw source (RFC 5322 + MIME) ----------------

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

function rawSource(
  msg: Omit<MailMessage, 'rawSource'> & { messageId?: string },
  e: EmailMeta,
  profile: BodyProfile,
  srcIP: string | undefined,
  rand: () => number,
): string {
  const fromAddr = extractAddr(msg.from)
  const fromDom = /@([a-z0-9.-]+)/i.exec(fromAddr)?.[1] ?? lureDomain(msg.from, msg.from)
  const envFrom = extractAddr(e.envelopeFrom ?? msg.from)
  const mailFromDom = /@([a-z0-9.-]+)/i.exec(envFrom)?.[1] ?? fromDom
  const boundary = `----=_Part_${Math.floor(rand() * 1e9).toString(16)}.${Math.floor(rand() * 1e9).toString(16)}`
  const date = new Date(msg.date).toUTCString()
  const dateMinus = (min: number) => new Date(Date.parse(msg.date) - min * 60_000).toUTCString()
  const qid = Math.floor(rand() * 1e10).toString(16).toUpperCase()
  const hopIp = srcIP ?? `203.0.113.${10 + Math.floor(rand() * 200)}`
  const spfT = authTok(e.spf)
  const dkimT = authTok(e.dkim)
  const dmarcT = authTok(e.dmarc)
  const dmarcPol = /p=(reject|quarantine|none)/i.exec(e.dmarc)?.[1] ?? 'none'
  const compAuth = dmarcT === 'pass' ? 'pass reason=100' : dmarcT === 'softfail' ? 'softfail reason=201' : 'fail reason=001'
  const isInternal = /(^|\.)corp\.example$/i.test(fromDom)
  const scl = dmarcT === 'fail' ? '5' : dmarcT === 'softfail' ? '3' : isInternal ? '-1' : '1'
  const bodyText = msg.body.map((b) => (b.kind === 'link' ? `${b.text}\n${b.url}` : b.text)).join('\n\n')

  const head = [
    `Return-Path: <${envFrom}>`,
    `Delivered-To: ${msg.to[0] ?? 'user@corp.example'}`,
    `Received: from seg01.corp.example (seg01.corp.example [10.0.1.8])`,
    `\tby mbx04.corp.example with ESMTPS id ${qid}B;`,
    `\t${date}`,
    `Received: from mx-relay-2.corp.example (mx-relay-2.corp.example [10.0.1.5])`,
    `\tby seg01.corp.example with ESMTPS id ${qid}A;`,
    `\t${dateMinus(1)}`,
    `Received: from mail-out.${mailFromDom} (mail-out.${mailFromDom} [${hopIp}])`,
    `\tby mx-relay-2.corp.example with ESMTPS id ${qid};`,
    `\t${dateMinus(2)}`,
    `ARC-Message-Signature: i=1; a=rsa-sha256; d=corp.example; s=arcselector1; h=from:to:subject:date:message-id;`,
    `Authentication-Results: seg01.corp.example;`,
    `\tspf=${spfT} smtp.mailfrom=${mailFromDom};`,
    `\tdkim=${dkimT}${dkimT === 'pass' ? ` header.d=${fromDom}` : ''};`,
    `\tdmarc=${dmarcT} header.from=${fromDom} policy.dmarc=${dmarcPol};`,
    `\tcompauth=${compAuth}`,
    dkimT === 'pass'
      ? `DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=${fromDom}; s=s2026; h=from:to:subject:date:message-id; bh=${fakeBase64(rand, 1).slice(0, 44)}=;`
      : null,
    `X-Originating-IP: [${hopIp}]`,
    `From: ${msg.from}`,
    msg.replyTo ? `Reply-To: ${msg.replyTo}` : null,
    `To: ${msg.to.slice(0, 3).join(', ')}${msg.to.length > 3 ? `, +${msg.to.length - 3} more` : ''}`,
    msg.cc?.length ? `Cc: ${msg.cc.join(', ')}` : null,
    `Subject: ${msg.subject}`,
    `Thread-Topic: ${msg.subject.replace(/^(RE|FWD?):\s*/i, '')}`,
    profile.inReplyTo ? `In-Reply-To: ${profile.inReplyTo}` : null,
    profile.inReplyTo ? `References: ${profile.inReplyTo}` : null,
    `Date: ${dateMinus(2)}`,
    `Message-ID: ${msg.messageId ?? `<${qid}.${qid}@${fromDom}>`}`,
    `MIME-Version: 1.0`,
    profile.xMailer ? `X-Mailer: ${profile.xMailer}` : null,
    profile.listUnsubscribe ? `Precedence: bulk\nList-Unsubscribe: ${profile.listUnsubscribe}` : null,
    profile.autoSubmitted ? `Auto-Submitted: ${profile.autoSubmitted}` : null,
    msg.simCampaign ? `X-Sim-Campaign: ${msg.simCampaign}` : null,
    `X-MS-Exchange-Organization-AuthAs: ${isInternal ? 'Internal' : 'Anonymous'}`,
    `X-MS-Exchange-Organization-SCL: ${scl}`,
    `X-SEG-Disposition: ${e.deliveryStatus}`,
    msg.attachments.length ? `X-Attachments: ${msg.attachments.map((a) => a.name).join(', ')}` : null,
  ].filter(Boolean).join('\n')

  const textPart = [
    `Content-Type: text/plain; charset=utf-8`,
    `Content-Transfer-Encoding: 8bit`,
    ``,
    bodyText,
  ].join('\n')

  const attachParts = msg.attachments.map((a) => ([
    `Content-Type: ${a.mimeType ?? mimeTypeFor(a.name)}; name="${a.name}"`,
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
  const firstTo = e.recipients[0] ?? 'user@corp.example'
  const first = greetingName(firstTo)
  const pkey = profileKeyOf({ from: e.from, subject: e.subject, attachments: e.attachments, urls: e.urls, deliveryStatus: e.deliveryStatus, rawLog: a.rawLog })
  const profile = profileFor(pkey, d, first, rand, { subject: e.subject, from: e.from, to: firstTo, srcIP: a.srcIP })
  const fromAddr = extractAddr(e.from)
  const fromDom = /@([a-z0-9.-]+)/i.exec(fromAddr)?.[1] ?? ''
  const simMatch = /X-Sim-Campaign:\s*([A-Z0-9-]+)/i.exec(a.rawLog ?? '')?.[1]

  const msg: Omit<MailMessage, 'rawSource'> & { messageId?: string } = {
    alertId: a.id,
    from: e.from,
    fromName: FROM_NAME(e.from),
    replyTo: e.replyTo,
    returnPath: extractAddr(e.envelopeFrom ?? e.from),
    to: e.recipients,
    cc: e.cc,
    subject: e.subject,
    date: a.createdAt,
    body: profile.blocks,
    attachments: e.attachments.map((at) => ({ name: at.name, type: at.type, size: at.size, mimeType: mimeTypeFor(at.name) })),
    xMailer: profile.xMailer,
    inReplyTo: profile.inReplyTo,
    listUnsubscribe: profile.listUnsubscribe,
    autoSubmitted: profile.autoSubmitted,
    simCampaign: simMatch,
    externalSender: !/(^|\.)corp\.example$/i.test(fromDom),
    messageId: e.messageId,
  }
  return { ...msg, rawSource: rawSource(msg, e, profile, a.srcIP, rand) }
}
