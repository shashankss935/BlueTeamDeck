// Analyst Workbench utilities: original BlueTeamDeck reimplementation of core SOC analyst ideas.
// Pure, offline, no network, no spoilers: decoders, IOC handling,
// log search, campaign linkage, escalation-note grading, Scenario Studio CSV.

export type WorkbenchLog = {
  id: string; ts: string; source: string; level: string; host: string; user: string;
  src: string; dst: string; eventId: string; message: string; raw: string; noise?: boolean
}

export function defang(text: string): string {
  return text.replace(/https?:\/\//gi, (m) => m.toLowerCase().startsWith('https') ? 'hxxps://' : 'hxxp://')
    .replace(/\b(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/g, '$1[.]$2[.]$3[.]$4')
    .replace(/([a-z0-9-])\.([a-z]{2,})\b/gi, '$1[.]$2')
}
export function refang(text: string): string {
  return text.replace(/hxxps:\/\//gi, 'https://').replace(/hxxp:\/\//gi, 'http://').replace(/\[\.\]/g, '.').replace(/\(\.\)/g, '.')
}

export function extractIocs(text: string): { ips: string[]; domains: string[]; urls: string[]; hashes: string[]; emails: string[] } {
  const t = refang(text)
  const uniq = (a: string[]) => [...new Set(a)]
  return {
    ips: uniq(t.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) ?? []),
    urls: uniq(t.match(/https?:\/\/[^\s"'<>]+/gi) ?? []),
    domains: uniq((t.match(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\.[a-z]{2,}\b/gi) ?? []).filter((d) => !/^\d+\./.test(d))),
    hashes: uniq(t.match(/\b[a-f0-9]{64}\b|\b[a-f0-9]{40}\b|\b[a-f0-9]{32}\b/gi) ?? []),
    emails: uniq(t.match(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi) ?? []),
  }
}

function b64ToBytes(s: string): Uint8Array {
  const clean = s.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = clean + '='.repeat((4 - clean.length % 4) % 4)
  const bin = atob(padded); const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}
export function decodeBase64(input: string): { utf8: string; utf16le: string; looksPowerShell: boolean } {
  const m = input.match(/(?:-EncodedCommand|-enc|-e)\s+([A-Za-z0-9+/=_-]{16,})/i)
  const payload = (m?.[1] ?? input.trim()).replace(/^['"]|['"]$/g, '')
  const bytes = b64ToBytes(payload)
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  const utf16le = new TextDecoder('utf-16le', { fatal: false }).decode(bytes).replace(/\0/g, '')
  const printable = (s: string) => s.replace(/[^\x20-\x7e\r\n\t]/g, '').length / Math.max(1, s.length)
  const looksPowerShell = Boolean(m) || printable(utf16le) > printable(utf8)
  return { utf8, utf16le, looksPowerShell }
}

export function analyzeEmailHeaders(raw: string) {
  const get = (name: string) => raw.match(new RegExp(`^${name}:\\s*(.+)$`, 'im'))?.[1]?.trim() ?? ''
  const auth = get('Authentication-Results').toLowerCase()
  const from = get('From'); const replyTo = get('Reply-To'); const returnPath = get('Return-Path')
  const domainOf = (v: string) => v.match(/@([a-z0-9.-]+)/i)?.[1]?.toLowerCase() ?? ''
  const checks = [
    { name: 'SPF', result: auth.includes('spf=pass') ? 'pass' : auth.includes('spf=fail') ? 'fail' : 'unknown' },
    { name: 'DKIM', result: auth.includes('dkim=pass') ? 'pass' : auth.includes('dkim=fail') ? 'fail' : 'unknown' },
    { name: 'DMARC', result: auth.includes('dmarc=pass') ? 'pass' : auth.includes('dmarc=fail') ? 'fail' : 'unknown' },
    { name: 'From / Return-Path alignment', result: domainOf(from) && domainOf(from) === domainOf(returnPath) ? 'aligned' : 'check' },
    { name: 'Reply-To differs from From', result: replyTo && domainOf(replyTo) !== domainOf(from) ? 'yes — verify out of band' : 'no' },
  ]
  return { from, replyTo, returnPath, subject: get('Subject'), checks, iocs: extractIocs(raw) }
}

export function searchLogs(logs: WorkbenchLog[], query: string): WorkbenchLog[] {
  const q = query.trim().toLowerCase(); if (!q) return logs
  const terms = q.split(/\s+/)
  return logs.filter((log) => terms.every((term) => {
    const m = term.match(/^(host|user|ip|src|dst|source|event_id|level):(.+)$/)
    if (!m) return JSON.stringify(log).toLowerCase().includes(term)
    const [, field, value] = m
    if (field === 'ip') return log.src.includes(value) || log.dst.includes(value)
    if (field === 'event_id') return log.eventId.toLowerCase().includes(value)
    return String(log[field as keyof WorkbenchLog] ?? '').toLowerCase().includes(value)
  }))
}

export const CAMPAIGNS = [
  { id: 'CAMP-01', name: 'Invoice Chain Exercise', stages: ['Invoice-themed email', 'Encoded command execution', 'Credential-access signal', 'Internal remote-service movement', 'Outbound transfer review'] },
  { id: 'CAMP-02', name: 'Perimeter Scan Validation', stages: ['External scan signal', 'Approved scanner window check', 'Exposure finding', 'Verify change record before escalation'] },
] as const

export function gradeEscalationNote(note: string, elapsedMinutes = 0) {
  const n = note.toLowerCase()
  const parts = [
    { name: 'Asset / host', ok: /(host|asset|workstation|server|ws-|srv-|dc-)/.test(n), points: 20 },
    { name: 'Key IOC', ok: extractIocs(note).ips.length + extractIocs(note).domains.length + extractIocs(note).hashes.length > 0, points: 20 },
    { name: 'Supporting evidence', ok: /(evidence|log|event|process|sign-in|signin|header|hash|timeline)/.test(n) && note.length > 120, points: 25 },
    { name: 'Next step / containment', ok: /(contain|isolate|disable|reset|block|escalate|hunt|verify|next)/.test(n), points: 20 },
    { name: 'Enrichment depth', ok: /(baseline|change|owner|manager|intel|prevalence|scope|blast|peer)/.test(n), points: 15 },
  ]
  const score = parts.reduce((s, p) => s + (p.ok ? p.points : 0), 0)
  return { score, parts, elapsedMinutes, tips: parts.filter((p) => !p.ok).map((p) => `Add: ${p.name}`),
    example: 'Asset fin-ws-14, user m.patel. IOC 203.0.113.44 / invoice-secure[.]example. Evidence: encoded PowerShell after invoice email, LSASS access event, SMB to srv-file-02. Baseline: no prior external PowerShell. Next: isolate host, disable sessions, hunt same hash, L2 validate.' }
}

export const SCENARIO_SAMPLE_CSV = `timestamp,source_ip,destination_ip,username,event_type,severity,description,asset,location,detection_tool,raw_log,mitre_id,mitre_tactic,campaign_id,campaign_name,campaign_stage
2026-12-25T10:00:00Z,203.0.113.44,10.0.4.21,m.patel,Encoded PowerShell,High,Neutral SIEM summary: encoded command observed after invoice email,fin-ws-14,Finance,EDR,"powershell -EncodedCommand aQBmAA==",T1059.001,Execution,CAMP-01,Invoice Chain Exercise,2`

const ALIASES: Record<string, string> = { src_ip: 'source_ip', dst_ip: 'destination_ip', user: 'username', host: 'asset', hostname: 'asset', log: 'raw_log' }
export function parseScenarioCsv(csv: string): Array<Record<string, string | string[]> & { id: string; correlatedLogs: string[] }> {
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false
  for (let i = 0; i < csv.length; i++) { const c = csv[i]
    if (quoted) { if (c === '"' && csv[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') quoted = false; else cell += c }
    else if (c === '"') quoted = true; else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' } else if (c !== '\r') cell += c }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const headers = (rows[0] ?? []).map((h) => { const k = h.trim().toLowerCase().replace(/\s+/g, '_'); return ALIASES[k] ?? k })
  return rows.slice(1).filter((r) => r.some((c) => c.trim())).map((r, idx) => {
    const o: Record<string, string> = {}; headers.forEach((h, i) => { o[h] = (r[i] ?? '').trim() })
    return { id: `SCN-${idx + 1}`, ...o, correlatedLogs: [
      `${o.timestamp || 'now'} ${o.detection_tool || 'SIEM'} host=${o.asset || 'unknown'} user=${o.username || 'unknown'} src=${o.source_ip || '-'} dst=${o.destination_ip || '-'}`,
      `raw: ${o.raw_log || o.description || ''}`,
      `campaign=${o.campaign_id || 'none'} stage=${o.campaign_stage || '-'}`,
    ] }
  })
}
