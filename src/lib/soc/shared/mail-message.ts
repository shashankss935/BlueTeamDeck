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
  if (has('credential-lure link') || has('phishing-style url clicks') || has('look-alike invoice link')) return 'payroll-link-cluster'
  if (has('newsletter') || has('tech weekly') || has('digest')) return /go\.corp\.example/.test(inp.urls[0]?.url ?? '') ? 'marketing-blast' : 'noise-newsletter-trackers'
  // BEC family — wire thread first (most specific), then the CEO pressure mail
  if (has('wire') || has('urgent: process this wire') || (has('confidential') && /ceo|frasier/.test(from))) return 'bec'
  // v602: the LLM-polished reply-chain hijack — a RE: reply that asks for a
  // remittance change with zero links/attachments (before the generic bank rule)
  if ((has('re: vendor onboarding') && has('remittance')) || (has('re:') && has('remittance account update'))) return 'llm-thread-hijack'
  if (has('bank') || has('remittance') || has('invoice_q4')) return 'bec-bank-detail'
  // exec impersonation: executive display name + settlement/urgency, no links
  if (/(ceo|cfo|frasier|director)/.test(from) && /settle|urgent|today|supplier|payment|confidential|board|time-sensitive/.test(subj)) return 'exec-impersonation'
  if (has('security training') || has('re-enrollment') || has('meeting') || has('invite')) return 'calendar-invite-phish'
  if (has('password reset') || att('passwordreset')) return 'phishing-attachment'
  if (has('verify your mailbox') || has('mailbox') || has('quota')) return inp.urls.some((u) => /login|verify/.test(u.url)) ? 'phish-campaign' : 'email-spoofing'
  if (has('renewal') || has('license') || has('subscription')) return 'vendor-impersonation'
  if (has('out of office') || has('town-hall') || has('town hall') || att('calendar.ics')) return 'mail-autoresponder-links'
  if (has('tracking') || has('shipment') || has('dhl')) return 'html-smuggling'
  // ---------- v72 merge: the v104 tiered-corpus stories ----------
  // order still matters; these are checked after the classics so the
  // original fingerprints keep priority for their own stories.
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
  // Wave 8 email stories (templateKey-stripped stored alerts)
  if (has('x-mailer') || has('mailer header anomaly')) return 'email-spoofing'
  if (has('rss subscriptions') || has('subtle mail rule')) return 'mailbox-rule'
  if (has('punycode') || has('accented-name invoice') || has('lookalike domain mail')) return 'bec-bank-detail'
  if (has('extortion email') || has('high-priority ticket pending')) return 'p1-extortion-scam-email'
  if (has('periodic baseline observation')) return 'email-spoofing'
  if (has('routine configuration event')) return 'mailbox-rule'
  if (has('reply-all') || has('townhall') || has('town hall')) return 'p1-mailflood-reply-all'
  if (has('undelivered mail') || has('returned to sender')) return 'p1-bounce-backscatter'
  if (has('open-relay') || has('relay probe')) return 'p1-smtp-open-relay-test'
  // ---------- v603 wave 6: the mail-flow lane + the DL-abuse pair ----------
  // order still matters; these live on their own subjects/attachments and
  // are checked before the generic relay/volume rules.
  if (has('unpaid invoice') && att('remittance')) return 'p2-mtx-relay-connector-abuse'
  if (has('outstanding invoice') && att('statement')) return 'p2-egw-dl-abuse'
  if (has('product update') && has('release is live')) return 'p1-egw-dl-planned-announce'
  if (has('product digest')) return 'p1-mtx-relay-campaign-registered'
  if (has('settlement file')) return 'p2-mtx-transport-bcc-exfil'
  if (has('treasury summary')) return 'p1-mtx-transport-journal-rule'
  if (has('relay volume') || has('internal relay')) return 'p1-mail-relay-internal-open'
  if (has('quota warning') || has('monitoring digest')) return 'p1-newsletter-rss-overquota'
  if (has('backlog') || has('deferred')) return 'p1-mail-delayed-backlog'
  if (has('forwarding discovered') || has('personal-mail')) return 'p1-gmail-staff-personal'
  if (has('gift card') && !has('survey')) return 'p2-bec-tenant-email-spoof'
  if (has('bank change') || has('vendor-14')) return 'p2-bec-vendor-bank-change'
  if (has('callback verification') || has('approved by phone')) return 'p2-bec-deepfake-call'
  if (has('clickchain') || has('c2') || /correlated/.test(inp.deliveryStatus)) return 'p2-mail-endpoint-clickchain'
  // ---------- 2025-2026 modern mail/malware lure classifiers ----------
  if (has('verify you are human') || has('browser check') || has('captcha') || has('press win')) return 'clickfix-captcha-lure'
  if (has('device code') || has('one-time device') || has('devicelogin')) return 'aitm-device-code-lure'
  if (att('.svg') || (has('statement') && att('.htm'))) return 'svg-html-smuggling-lure'
  if (att('.one') || att('.iso') || att('.img')) return 'onenote-iso-lure'
  if ((has('teams') || has('zoom') || has('recording')) && /call|dial|\+1-|support/.test(subj + ' ' + inp.deliveryStatus)) return 'teams-callback-lure'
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
    case 'clickfix-captcha-lure':
      return { blocks: [
        P(`Hi ${first}, — automated browser verification paused access to the shared quarterly file until your session is confirmed.`),
        P('Open the verification prompt, press Win+R, paste the confirmation command copied by the check box, and press Enter to finish browser verification.'),
        L('Complete browser check', `https://${d}/human-check`),
        NOTE('This check expires in 15 minutes. Keep the browser window open until confirmation finishes.'),
        S('Document Access Desk — automated security gate'),
      ] }
    case 'aitm-device-code-lure':
      return { blocks: [
        P(`Hi ${first}, — your organization SSO sign-in requires a one-time device code before viewing the shared board folder.`),
        L('Enter code Q7M4-K9P2 at the sign-in page to continue.', `https://${d}/devicelogin`),
        NOTE('If you did not open the board folder on another device, wait for the code to expire in 10 minutes.'),
        S('Identity & Access Notifications'),
      ] }
    case 'svg-html-smuggling-lure':
      return { blocks: [
        P('Please review the attached billing statement rendered in portable vector format for browser viewing.'),
        P('If your preview pane stays blank, download the attached file and open it directly in Edge or Chrome to display the embedded invoice table.'),
        S('Accounts Payable Notifications'),
      ] }
    case 'onenote-iso-lure':
      return { blocks: [
        P(`Hi ${first}, — the updated vendor remittance package is bundled in the attached archive for offline review.`),
        P('Double-click the attached file to mount or view the contents, then open the included launch item to display the full worksheet.'),
        S('Vendor Operations — document delivery'),
      ] }
    case 'teams-callback-lure':
      return { blocks: [
        P('A recorded Teams meeting summary and annual seat adjustment receipt are ready for review.'),
        P(`If this seat adjustment looks unexpected, dial the conference billing desk at +1-555-01${n(10, 99)} with reference TM-${n(1000, 9999)}.`),
        S('Collaboration Billing Support'),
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
    case 'llm-thread-hijack':
      return { blocks: [
        Q('From: Dana Whitfield — Vendor Management <dana.whitfield@yourco.example>\nSent: Monday, 16:42\nSubject: Vendor onboarding — Meridian Logistics (W-9 and banking forms attached)'),
        P('Thanks for circling back on the onboarding — everything on our side is in order for Friday\'s payment run.'),
        P('One last item: our treasury team moved the remittance account for new vendors at quarter close. Before Friday, please route Meridian\'s payment to the updated account details below and confirm once the change is in the system, so the first run does not bounce.'),
        P('Account: 4421-88XX-9012 · Beneficiary: Meridian Logistics (Updated) · Reference: VND-ONB-2026'),
        NOTE('Confidentiality: banking changes should be confirmed by phone with the vendor\'s registered contact before any payment run — standard AP control.'),
        S('Dana Whitfield — Vendor Management · internal extension 4410'),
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
    case 'payroll-link-cluster':
      return { blocks: [
        P(`Hi ${first}, — payroll records for the upcoming pay cycle require a quick detail confirmation before Friday 17:00.`),
        L('Review payroll update', `https://${d}/payroll-check`),
        NOTE('Please confirm your direct-deposit summary and mailing address using the portal link above.'),
        S('Payroll Operations — automated employee reminder'),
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
    // ---------- v72 merge: the v104 tiered-corpus stories ----------
    // Bodies are the LURE the recipient read — urgency, pretext, CTA —
    // never the analyst verdict language from the alert description.
    case 'p1-phish-o365-lookalike':
      return { blocks: [
        P(`Microsoft 365 protected your account — we detected a sign-in attempt from an unrecognized device. To keep your secure message pending in the queue, confirm your identity.`),
        L('Review secure message', `https://${d}/login`),
        NOTE('Messages pending verification are deleted after 24 hours.'),
        S('Microsoft 365 — Security Team (do not reply)'),
      ] }
    case 'p1-phish-invoice-scam':
      return { blocks: [
        P(`Our records show invoice #13 remains unpaid past the agreed terms. The accounting copy is attached (the archive is password-protected per our security policy; the password follows in a separate message).`),
        NOTE('Remittance must reach our account before month-end close. Late settlement may suspend the supply arrangement.'),
        S('Billing Department — accounts receivable'),
      ] }
    case 'p1-phish-report-hr-benefits':
      return { blocks: [
        P('Open enrollment for the 2027 plan year closes TONIGHT at midnight. Any staff member who does not confirm elections will be rolled over to the default plan — this may change your premiums and dependent coverage.'),
        L('Confirm your elections now', `https://${d}/enroll`),
        NOTE('This is the final reminder. Elections cannot be changed after the window closes.'),
        S('HR Benefits Team'),
      ] }
    case 'p1-bec-ceo-fraud':
      return { blocks: [
        P('Are you at your desk? I need something handled quietly before the board call.'),
        P('Keep your phone on you — I\'ll follow up with the details shortly. Do not loop anyone else in yet.'),
        S('Sent from my iPhone'),
      ] }
    case 'p1-extortion-scam-email':
      return { blocks: [
        P(`I have access to your account and I have been watching you. I know one of your passwords: it appears at the bottom of this message — change your password NOW if you want me to lose access.`),
        P('Send the equivalent of $1,200 in Bitcoin to the wallet address in the subject line within 48 hours, or everything I recorded gets sent to your contacts.'),
        NOTE(`Your old password: •••• (shown in full in the original message)`),
        S('(no signature — anonymous sender)'),
      ] }
    case 'p1-phish-qr-code':
      return { blocks: [
        P('Your multi-factor authentication enrollment expires today. Scan the QR code in the attachment with your phone camera to re-enroll and avoid being locked out of all corporate services.'),
        NOTE('Do not forward this message — the enrollment code is bound to your account.'),
        S('IT Support — Identity Team'),
      ] }
    case 'p1-phish-shared-doc-lure':
      return { blocks: [
        P('mike.o shared a document with you: "Q4_Board_Pack_v3 (FINAL).pdf".'),
        L('REVIEW DOCUMENT', `https://${d}/review`),
        NOTE('Documents not opened within 14 days are returned to the sender.'),
        S('D0cUSign — document notification service'),
      ] }
    case 'p1-phish-voicemail':
      return { blocks: [
        P('You have 1 new voicemail message (0:42) from an external caller.'),
        P('Open the attached Voicemail.html file in your browser to play the message. If the player does not load, use the alternate playback link.'),
        S('Corporate Voicemail — automated notification'),
      ] }
    case 'p1-phish-postal':
      return { blocks: [
        P('We attempted delivery of your parcel today but no one was available to sign. The package is held at the local depot and will be returned to the sender after 3 business days.'),
        L('Reschedule delivery or arrange redelivery', `https://${d}/track`),
        NOTE('Tracking reference and driver instructions are included in the reschedule portal.'),
        S('Delivery Notifications — do not reply'),
      ] }
    case 'p1-phish-hr-payroll':
      return { blocks: [
        P('Before Friday\'s payroll run, all staff must confirm their direct-deposit details in the payroll portal. Unconfirmed accounts will be paid by paper check and may miss the run.'),
        L('Confirm direct-deposit details', `https://${d}/payroll`),
        NOTE('Bank detail changes submitted after Thursday 5 PM take effect the FOLLOWING pay period.'),
        S('Payroll Services'),
      ] }
    case 'p1-phish-survey-giftcard':
      return { blocks: [
        P('Complete the 5-minute benefits survey and receive a $50 gift card. The survey closes Friday and cards are limited to the first 500 responses.'),
        L('Start the survey', `https://${d}/survey`),
        NOTE('Your corporate sign-in is required so the gift card can be issued to you.'),
        S('People Team — Employee Experience'),
      ] }
    case 'p1-phish-exec-whaling':
      return { blocks: [
        P('The signing package for Project Falcon is ready. Legal has cleared the final redline; review and countersign today so we stay ahead of the announcement window.'),
        L('Open the signing package', `https://${d}/sign`),
        P('This message is confidential and intended for the named recipient only — do not forward inside or outside the firm.'),
        S('Legal — Deal Team'),
      ] }
    case 'p1-phish-calendar-invite':
      return { blocks: [
        P('The People Team invited you to: "Q3 bonus review".'),
        NOTE('When: Thursday 3:00 PM – 3:30 PM · Where: https://' + d + '/review (join link in the LOCATION field)'),
        P('Accept the invite so the review can be prepared on time. Attendance is recorded.'),
        S('People Team — via calendar'),
      ] }
    case 'p1-phish-ita-lookalike':
      return { blocks: [
        P('A critical security update is pending on your workstation. Our remote support session is required to apply it — the patch cannot be delivered automatically.'),
        L('Download the support agent to start the session', `https://${d}/support/agent_setup.exe`),
        NOTE('Sessions not completed within 24 hours will result in the device being quarantined from the network.'),
        S('IT Helpdesk — Endpoint Operations'),
      ] }
    case 'p1-phish-legacy-fax':
      return { blocks: [
        P('FAX received from an external party — 4 pages, transmitted to the branch relay this morning.'),
        NOTE('The TIFF attachment is the scanned original. Retransmission requests: reply with "RESEND" in the subject.'),
        S('Branch fax gateway — legacy relay (automated)'),
      ] }
    case 'p1-phish-sms-registry':
      return { blocks: [
        P('Your verification code is 448172. It expires in 10 minutes.'),
        NOTE('Delivery via email-to-SMS relay. Do not reply to this message — codes are generated automatically.'),
        S('Corporate SMS Gateway'),
      ] }
    case 'p1-dmarc-fail-vendor':
      return { blocks: [
        P('Your monthly partner bulletin is ready: platform updates, co-marketing credits, and the Q1 campaign calendar.'),
        L('Read the bulletin in the partner portal', `https://${d}/bulletin/2027-01`),
        NOTE('You are receiving this because your account is an active partner. Manage preferences in the portal.'),
        S('Partner Web — Monthly Bulletin'),
      ] }
    case 'p1-holiday-card-vendor':
      return { blocks: [
        P('Season\'s greetings from all of us at Meridian! Thank you for another year of partnership.'),
        L('Open your card', `https://${d}/card`),
        P('We look forward to working with you in the new year. — The Meridian team'),
        S('Meridian — partner relations'),
      ] }
    case 'p1-mailflood-reply-all':
      return { blocks: [
        P('RE: All-staff town hall — logistics'),
        Q('What time is the town hall? Will it be recorded?'),
        P('Please stop replying to all — check the calendar invite. (sent to everyone, again)'),
        S('various — 49 senders, 216 replies in 15 minutes'),
      ] }
    case 'p1-bounce-backscatter':
      return { blocks: [
        NOTE('Undelivered Mail Returned to Sender\n\nThis message was created automatically by mail delivery software.\n\nA message that you sent could not be delivered to one or more of its recipients. The following address(es) failed:\n\n  <' + first + '@corp.example>\n    host said: 550 unknown user (70 of 70 similar notices this 30 min)'),
        S('MAILER-DAEMON — mail system automated response'),
      ] }
    case 'p1-smtp-open-relay-test':
      return { blocks: [
        NOTE('Gateway probe log — 160 relay attempts rejected from 203.0.113.88'),
        P('RCPT TO attempts for external domains (gmail.com, yahoo.com, outlook.com …) were all rejected: relay access denied. The gateway is NOT an open relay. Source address added to the blocklist.'),
        S('postmaster — gateway probe log (automated)'),
      ] }
    case 'p1-newsletter-rss-overquota':
      return { blocks: [
        NOTE('Monitoring digest #36 this hour — mailbox quota at 97%'),
        P('The ops-shared monitoring bridge delivered 36 digest messages in the last hour. The mailbox-quota alarm on the same inbox generates an additional alert per digest (alert → mail → alert loop).'),
        S('Monitoring bridge — automated'),
      ] }
    case 'p1-mail-delayed-backlog':
      return { blocks: [
        NOTE('Queue notice — deferred backlog flushing'),
        P('An upstream outage (44 minutes) deferred 222 messages. The queue is now flushing; messages arrive in a burst but their original timestamps predate the flush. No action is required from recipients.'),
        S('postmaster — mail queue (automated)'),
      ] }
    case 'p1-gmail-staff-personal':
      return { blocks: [
        NOTE('Policy finding — personal-mail forwarding discovered (22 mailboxes)'),
        P('22 staff accounts forward inbound mail to personal addresses (gmail.com / hotmail.com). Sampled messages carry no sensitive labels; pattern is consistent with self-file-transfer and job search.'),
        S('mail-policy — gateway policy engine (automated)'),
      ] }
    case 'p1-mail-relay-internal-open':
      return { blocks: [
        NOTE('Internal relay volume alert — build-fleet-11 (service credential)'),
        P('The build service sent 190 messages this hour with marketing-shaped content (product newsletters, campaign drafts). The credential is valid and mail authenticates correctly — the sending SCOPE is wrong for a build server.'),
        S('mail-policy — relay scope monitor (automated)'),
      ] }
    case 'p2-bec-tenant-email-spoof':
      return { blocks: [
        P('I\'m in a day of back-to-back meetings. I need you to pick up Apple gift cards for the client thank-you packets — 10 cards at $200 each.'),
        P('Buy them from any store and send me the codes scratched off; expenses will be covered. Keep this between us for now — the client list is not final.'),
        S('Sent from my mobile — apologies for brevity'),
      ] }
    case 'p2-bec-vendor-bank-change':
      return { blocks: [
        P('As discussed on our call, we have moved our banking to a new institution. Please update your records so future remittances go to the new account:'),
        NOTE('Account name: Meridian Professional Services\nIBAN: •••• •••• •••• 4471 (full details in the attachment)\nEffective: this month\'s statement'),
        P('Please confirm once the change is applied so we can reconcile.'),
        S('Accounts Receivable — Meridian (from the 7-month payment thread)'),
      ] }
    case 'p2-bec-deepfake-call':
      return { blocks: [
        NOTE('Payment workflow record — wire #15 approval'),
        P('Approval was taken by phone. The caller presented as the CFO and authorized the wire verbally; the mandatory callback verification FAILED (known number not in service / number mismatch). Payment is HELD pending out-of-band verification.'),
        S('finance-approvals — payment workflow (automated record)'),
      ] }
    case 'p2-mail-endpoint-clickchain':
      return { blocks: [
        NOTE('Correlated incident — phish → click → payload → callback (blocked at stage 3)'),
        P('The original phish was delivered 31 minutes before the click. The user clicked the link from fin-ws-14; the EDR behavior-blocked the payload execution and the firewall dropped the follow-up callback. Credential reset and host persistence sweep are pending.'),
        S('soc — mail+EDR correlation (automated)'),
      ] }
    // ---------- v603 wave 6: the mail-flow lane + the DL-abuse pair ----------
    case 'p2-mtx-relay-connector-abuse':
      return { blocks: [
        P('Our records show invoice INV-8821 remains unpaid past its agreed window. To avoid late charges and escalation to our collections partner, settle the outstanding balance within 24 hours.'),
        P('The remittance advice workbook is attached (open and enable content to view the account details). Payment confirmation can be sent by replying to this message.'),
        NOTE('This message left through the corporate relay connector with valid authentication — the transport record, not the headers, carries the volume and spamtrap evidence.'),
        S('Billing Team — accounts receivable'),
      ] }
    case 'p1-mtx-relay-campaign-registered':
      return { blocks: [
        P('What shipped this quarter: the new bulk-export guard for analytics, the partner API v3 health routes, and the redesigned alert triage board.'),
        P('Read the two-minute digest, then tell us what you want covered next quarter — the survey link is at the end.'),
        S('Product Digest — you are receiving this because you subscribed to the quarterly product newsletter. Unsubscribe | Preferences'),
      ] }
    case 'p2-mtx-transport-bcc-exfil':
      return { blocks: [
        P('Please find attached the Q4 settlement statement covering the December account position. Kindly confirm receipt and flag any discrepancy before the books close on the 5th.'),
        P('The statement is also available in the supplier portal if the attachment does not come through.'),
        NOTE('An ordinary supplier mail — the blind copy riding it to an external archive domain is the alert, and that fact lives in the transport rule record, not in this message.'),
        S('Meridian Supplier AP — ap@supplier-meridian.example'),
      ] }
    case 'p1-mtx-transport-journal-rule':
      return { blocks: [
        P('Weekly treasury summary attached: cash position, forward commitments, FX exposure by currency, and the funding ladder for the next 30 days.'),
        P('No action required — this summary is journaled to the compliance archive under the retention program.'),
        S('Finance Operations — internal distribution'),
      ] }
    case 'p2-egw-dl-abuse':
      return { blocks: [
        P('Our records show a balance remains outstanding on your account with us. To avoid service interruption, kindly review the attached statement and arrange settlement at your earliest convenience.'),
        P('Open the attached statement (enable editing if prompted by your security settings) and follow the remittance instructions on the final page.'),
        NOTE('This copy went to the customer-announcements list — the shared mailbox, the 03:xx send hour and the DL policy change are in the mail flow record, not in this message.'),
        S('Billing Team — accounts receivable'),
      ] }
    case 'p1-egw-dl-planned-announce':
      return { blocks: [
        P('The March release is now live for all customers: the redesigned dashboard, faster exports, and two new integrations.'),
        P('The full release notes are in the customer portal — no action needed, and your existing settings carry over unchanged.'),
        S('Product Team — you are receiving this because you subscribed to product announcements. Unsubscribe | Preferences'),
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

  const envFrom = e.envelopeFrom ? e.envelopeFrom.replace(/^.*</, '').replace(/>.*$/, '') : msg.from.replace(/^.*</, '').replace(/>.*$/, '')
  const mailFromDom = /@([a-z0-9.-]+)/i.exec(envFrom)?.[1] ?? fromDom
  const head = [
    `Return-Path: <${envFrom}>`,
    `Delivered-To: ${msg.to[0] ?? 'user@corp.example'}`,
    `Received: from mx-relay-2.corp.example (mx-relay-2.corp.example [10.0.1.5])`,
    `\tby seg01.corp.example with ESMTP id ${qid}A;`,
    `\t${date}`,
    `Received: from mail-out.${mailFromDom} (mail-out.${mailFromDom} [${srcIP ?? '203.0.113.' + (10 + Math.floor(rand() * 200))}])`,
    `\tby mx-relay-2.corp.example with ESMTPS id ${qid};`,
    `\t${dateMinus(1)}`,
    `Authentication-Results: seg01.corp.example;`,
    `\tspf=${authTok(e.spf)} smtp.mailfrom=${mailFromDom};`,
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
    `X-SEG-Disposition: ${e.deliveryStatus}`,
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
