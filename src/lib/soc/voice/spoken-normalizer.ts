// ============================================================
// BlueTeamDeck SOC Simulator — v161 SPOKEN-TEXT NORMALIZER (V4 §5F, Test 1).
//
// Pre-TTS normalization: whatever text is ABOUT to be synthesized
// gets normalized here FIRST. The production stack already has two
// siblings this composes with (never replaces):
//   • narrationText() (tutor-voice.ts) — strips course markdown
//   • speakable()     (interview-speech.ts) — technical-token fixes
// This module owns the V4 additions the spec names explicitly:
//   • IP addresses spoken at a readable pace (dot pauses)
//   • Event IDs (4624, 4625, 4688…) pronounced clearly
//   • Acronym table: SOC, SIEM, KQL, SPL, SPF, DKIM, DMARC, CVE,
//     Sysmon, EDR, NDR, WAF, IOC, IOA, C2, MFA…
//   • Long SHA-256 hashes referenced verbally, never read out
//   • SIEM queries / code fences NEVER reach TTS
//   • Markdown, code blocks, table rows stripped from speech
//
// Pure. Client-safe + test-safe.
// ============================================================

/** Acronyms that must be spelled/uppercase consistently in speech.
 *  Value = the spoken form fed to TTS. */
const ACRONYMS: Record<string, string> = {
  soc: 'SOC',
  siem: 'SIEM',
  kql: 'KQL',
  spl: 'SPL',
  spf: 'SPF',
  dkim: 'DKIM',
  dmarc: 'DMARC',
  cve: 'CVE',
  sysmon: 'Sysmon',
  edr: 'EDR',
  ndr: 'NDR',
  waf: 'WAF',
  ioc: 'IOC',
  ioa: 'IOA',
  c2: 'C2',
  c3: 'C3',
  mfa: 'MFA',
  cvss: 'CVSS',
  epss: 'EPSS',
  kev: 'KEV',
  dns: 'DNS',
  tcp: 'TCP',
  udp: 'UDP',
  http: 'HTTP',
  https: 'HTTPS',
  icmp: 'ICMP',
  smb: 'SMB',
  rdp: 'RDP',
  winrm: 'WinRM',
  ps1: 'PS1',
  bec: 'BEC',
  ids: 'IDS',
  ips: 'IPS',
  xdr: 'XDR',
  soar: 'SOAR',
  ttp: 'TTP',
  stix: 'STIX',
  nta: 'NTA',
  utm: 'UTM',
  iam: 'IAM',
  hash: 'hash',
}

/** Normalize an acronym token when it appears as a standalone word
 *  (case-insensitive). "cis mon" style mis-hearings are handled on
 *  the STT side (stt-normalizer.ts), not here. */
export function normalizeAcronyms(text: string): string {
  return text
    .split(/(\s+)/)
    .map((tok) => {
      if (/^\s+$/.test(tok)) return tok
      const bare = tok.replace(/[^A-Za-z0-9&-]/g, '')
      if (!bare) return tok
      const mapped = ACRONYMS[bare.toLowerCase()]
      if (mapped && mapped !== tok) {
        // preserve leading/trailing punctuation around the swapped core
        return tok.replace(bare, mapped)
      }
      return tok
    })
    .join('')
}

/** Event IDs: "4624" and "4688" must read clearly. Pure digits ≥4
 *  in an event-id context get spaced digits ("four six two four"
 *  is TTS's own spelling; the spacing here guarantees a slow,
 *  deliberate read and prevents "forty-six twenty-four" mangling). */
export function speakEventId(id: string): string {
  return id.split('').join(' ')
}

/** Event-ID context: match 4-6 digit ids near event words, or an
 *  explicit "event 4624" / "eventid 4688" pattern. */
export function normalizeEventIds(text: string): string {
  return text
    .replace(/\b(?:event|eventid|event id|event-id)\s*(?:no\.?\s*)?(\d{4,6})\b/gi, (_m, id: string) => `event ${speakEventId(id)}`)
    .replace(/\b(?<!\d)(4624|4625|4628|4634|4647|4648|4672|4688|4702|4100|4104|5140|5145|7045|7046|1102|4720|4726)(?!\d)\b/g, (m) => m.split('').join(' '))
}

/** IPv4: speak at readable pace — dot-separated octets each spoken
 *  whole ("ten dot zero dot three dot one hundred"). The commas
 *  give the TTS engine natural micro-pauses at every octet. */
export function speakIp(ip: string): string {
  return ip.split('.').join(', ')
}

const IPV4_RE = /\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/g

/** IPs inside prose (word "port"/"address" contexts included — every
 *  dotted quad in spoken text is an IP in this platform). */
export function normalizeIps(text: string): string {
  return text.replace(IPV4_RE, (m) => speakIp(m))
}

/** Long hashes: referenced verbally, never character-read. "The hash
 *  sha256 a3f…e9" replaces the full digest; the panel shows the real
 *  value. MD5 (32 hex) and SHA-1 (40 hex) also shortened. */
export function shortenHashes(text: string): string {
  return text
    .replace(/\b[0-9a-f]{40,64}\b/gi, (m) => `${m.slice(0, 4)}…${m.slice(-3)}`)
    .replace(/\b[0-9a-f]{32}\b/gi, (m) => `${m.slice(0, 4)}…${m.slice(-3)}`)
}

/** Code fences and inline code NEVER reach TTS: replaced by a spoken
 *  reference to the panel. */
export function stripCodeBlocks(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' (the full code is on your screen) ')
    .replace(/`([^`\n]{1,120})`/g, '$1')
}

/** Markdown residue the narration pass may leave at boundaries. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_{2}([^_]+)_{2}/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*[-*•]\s+/gm, ' ')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*\|.*\|\s*$/gm, ' ')
    .replace(/`{2,}/g, ' ')
}

/** URLs never read aloud — referenced verbally. */
export function stripUrls(text: string): string {
  return text
    .replace(/\bhttps?:\/\/[^\s)>"]+/gi, ' (the link is on your screen) ')
    .replace(/\bwww\.[^\s)>"]+/gi, ' (the link is on your screen) ')
}

/** The full pre-TTS pass, in order. Composable with the existing
 *  narrationText/speakable: spokenForTts is the LAST stop before
 *  the TTS route body. */
export function spokenForTts(raw: string): string {
  let t = String(raw ?? '')
  t = stripCodeBlocks(t)
  t = stripMarkdown(t)
  t = stripUrls(t)
  t = shortenHashes(t)
  t = normalizeIps(t)
  t = normalizeCves(t)
  t = normalizeEventIds(t)
  t = normalizeAcronyms(t)
  return t.replace(/\s+/g, ' ').trim()
}

/** CVE ids read as "C V E, twenty twenty four, one two three four". */
export function speakCve(cve: string): string {
  const m = /^CVE-(\d{4})-(\d+)$/i.exec(cve)
  if (!m) return cve
  return `CVE ${m[1]}, ${m[2].split('').join(' ')}`
}

export function normalizeCves(text: string): string {
  return text.replace(/\bCVE[- ](\d{4})[- ](\d{3,7})\b/gi, (_m, y: string, n: string) => `CVE ${y}, ${n.split('').join(' ')}`)
}
