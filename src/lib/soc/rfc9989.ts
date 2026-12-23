// ============================================================
// SOC Simulator — RFC 9989 (DMARCbis) email authentication evaluator
// ------------------------------------------------------------
// A PURE evaluation module (no store, no network): it takes the message
// identities a SEG would actually see — RFC5321.MailFrom (the envelope
// sender / Return-Path), RFC5322.From (the visible header), the SPF
// outcome for the MailFrom identity, and the DKIM d= domains — and
// produces the authentication story the mailbox renders.
//
// What replaced the old behavior (v164):
//   • OLD: spf strings were pre-baked literals ('pass (aligned: …)')
//     classified by a /^pass/ prefix test in the view — no evaluation at
//     all, and 'pass (aligned)' rendered on mismatched relay domains.
//   • NEW: alignment is COMPUTED per RFC 9989 against the
//     SPF-authenticated RFC5321.MailFrom identity, with relaxed/strict
//     aspf + adkim modes and organizational-domain discovery.
//
// RFC 9989 essentials implemented here:
//   1. DMARC alignment is evaluated against RFC5321.MailFrom (for SPF)
//      and the DKIM d= domain (for DKIM) — never merely against the
//      visible RFC5322.From string.
//   2. Relaxed (r) alignment: org domains equal. Strict (s): exact match.
//   3. Organizational domain: the PSL-style tree walk — a small built-in
//      public-suffix list covers the teaching ranges (com/net/org/io/co/
//      example and multi-label suffixes like co.uk/com.au); unknown TLDs
//      fall back to the last two labels.
//   4. DMARC passes when at least one mechanism is BOTH passing AND
//      aligned. SPF pass with an unaligned relay domain renders
//      'pass (unaligned)' — it can never satisfy DMARC by itself.
//
// Inputs stay the existing seed intent fields (auth: {spf, dkim, dmarc}
// outcomes + envelopeFrom when a story needs one), so the 42-test mail
// suite and every catalogue row keep rendering unchanged unless the row
// opts into evaluation.
// ============================================================

/** Small teaching PSL: enough to exercise org-domain discovery correctly. */
const PUBLIC_SUFFIXES = new Set([
  'com', 'net', 'org', 'io', 'co', 'example', 'gov', 'edu', 'mil', 'int', 'dev', 'me',
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'org.au', 'co.nz',
  'co.in', 'co.jp', 'co.kr', 'com.br', 'com.mx', 'com.cn', 'co.za',
])

/** Number of labels in the public suffix ending at `domain` (1 or 2). */
function suffixLabelCount(domain: string): number {
  const labels = domain.split('.')
  if (labels.length >= 3 && PUBLIC_SUFFIXES.has(labels.slice(-2).join('.'))) return 2
  if (labels.length >= 2 && PUBLIC_SUFFIXES.has(labels.slice(-1).join('.'))) return 1
  // unknown TLD: treat the last label as the suffix (best-effort teaching mode)
  return 1
}

/** RFC 9989 organizational domain — tree walk to the boundary, then one label up. */
export function organizationalDomain(domain: string): string {
  const d = domain.toLowerCase().trim().replace(/\.$/, '')
  if (!d) return ''
  const labels = d.split('.')
  const n = suffixLabelCount(d)
  // org domain = public suffix + one label (e.g. news.example.com → example.com)
  const take = Math.min(labels.length, n + 1)
  return labels.slice(-take).join('.')
}

export type AlignmentMode = 'r' | 's'

export interface DmarcEvalInput {
  /** RFC5321.MailFrom — the envelope sender the SPF check actually ran on. */
  envelopeFrom: string
  /** RFC5322.From — the visible header domain the receiver compares against. */
  headerFrom: string
  /** SPF mechanism outcome for the MailFrom identity. */
  spf: 'pass' | 'fail' | 'softfail' | 'none' | 'temperror' | 'permerror'
  /** DKIM mechanism outcomes, one per signature (d= domains alongside). */
  dkim: Array<{ d: string; result: 'pass' | 'fail' | 'none' | 'temperror' | 'permerror' }>
  /** DMARC policy alignment modes; RFC 9989 defaults are relaxed/relaxed. */
  aspf?: AlignmentMode
  adkim?: AlignmentMode
}

export interface AlignmentResult {
  domain: string
  aligned: boolean
  /** why — one-line human explanation shown in the auth panel. */
  reason: string
}

export interface DmarcEvalResult {
  /** Overall DMARC mechanism outcome (pass requires one aligned pass). */
  dmarc: 'pass' | 'fail'
  /** The mechanism(s) that carried the pass. */
  passedBy: ('spf' | 'dkim')[]
  spfAlignment: AlignmentResult
  dkimAlignment: AlignmentResult
  /** Ready-to-render auth strings for the mailbox (replaces baked literals). */
  spfLabel: string
  dkimLabel: string
  dmarcLabel: string
}

function aligns(mode: AlignmentMode, a: string, b: string): boolean {
  if (!a || !b) return false
  const x = mode === 'r' ? organizationalDomain(a) : a.toLowerCase()
  const y = mode === 'r' ? organizationalDomain(b) : b.toLowerCase()
  return x === y
}

export function evaluateDmarc(input: DmarcEvalInput): DmarcEvalResult {
  const aspf: AlignmentMode = input.aspf ?? 'r'
  const adkim: AlignmentMode = input.adkim ?? 'r'
  const header = asDomain(input.headerFrom)
  const env = asDomain(input.envelopeFrom)

  // --- SPF alignment: RFC5321.MailFrom (envelope) vs RFC5322.From ---
  const spfAligned = aligns(aspf, env, header)
  const spfPass = input.spf === 'pass'
  const spfAlignment: AlignmentResult = {
    domain: env,
    aligned: spfAligned,
    reason: spfAligned
      ? `SPF evaluated ${env} (RFC5321.MailFrom) — ${aspf === 'r' ? 'relaxed' : 'strict'} alignment with ${organizationalDomain(header)}`
      : `SPF evaluated ${env} (RFC5321.MailFrom) — NOT aligned with ${header} under ${aspf === 'r' ? 'relaxed' : 'strict'} mode`,
  }

  // --- DKIM alignment: best signature (passing d= aligned to From) ---
  let dkimAligned = false
  let dkimDomain = ''
  let dkimReason = 'no DKIM signature evaluated'
  for (const sig of input.dkim) {
    if (sig.result !== 'pass') continue
    if (aligns(adkim, sig.d, header)) {
      dkimAligned = true
      dkimDomain = sig.d
      dkimReason = `DKIM d=${sig.d} — ${adkim === 'r' ? 'relaxed' : 'strict'} alignment with ${organizationalDomain(header)}`
      break
    }
    dkimDomain = dkimDomain || sig.d
    dkimReason = `DKIM d=${sig.d} — NOT aligned with ${header} under ${adkim === 'r' ? 'relaxed' : 'strict'} mode`
  }
  const dkimAlignment: AlignmentResult = { domain: dkimDomain, aligned: dkimAligned, reason: dkimReason }

  // --- DMARC: at least one mechanism passing AND aligned ---
  const bySpf = spfPass && spfAligned
  const byDkim = dkimAligned
  const dmarc: 'pass' | 'fail' = bySpf || byDkim ? 'pass' : 'fail'
  const passedBy: ('spf' | 'dkim')[] = []
  if (bySpf) passedBy.push('spf')
  if (byDkim) passedBy.push('dkim')

  // --- render labels: the third-party relay case now reads
  //     'pass (unaligned)' — NEVER 'pass (aligned)' ---
  const spfLabel = input.spf === 'pass'
    ? spfAligned
      ? `pass (aligned: ${env})`
      : `pass (unaligned: ${env} ≠ ${organizationalDomain(header)})`
    : input.spf
  const dkimLabel = dkimAligned
    ? `pass (d=${dkimDomain})`
    : input.dkim.length
      ? `fail/none — no aligned signature (d=${input.dkim.map((s) => s.d).join(', ')})`
      : 'none — no signature present'
  const dmarcLabel = dmarc === 'pass'
    ? `pass${passedBy.length === 2 ? ' (spf + dkim aligned)' : passedBy[0] === 'dkim' ? ' (aligned via DKIM)' : ' (aligned via SPF)'}`
    : `fail — ${spfPass ? 'SPF passed but unaligned' : 'SPF ' + input.spf}; ${dkimAligned ? 'DKIM aligned' : 'DKIM not aligned'}`

  return { dmarc, passedBy, spfAlignment, dkimAlignment, spfLabel, dkimLabel, dmarcLabel }
}

/** Extract the domain from an address ('Display Name <a@b>' → 'b'). */
export function domainOfAddress(addr: string): string {
  const angle = /<([^>]+)>/.exec(addr)?.[1] ?? addr
  return (angle.split('@')[1] ?? '').trim().toLowerCase()
}

/** Domains only: tolerate being handed a bare address (strip the local part). */
function asDomain(value: string): string {
  const v = value.toLowerCase().trim()
  return v.includes('@') ? (v.split('@')[1] ?? '') : v
}
