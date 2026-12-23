// ============================================================
// BlueTeamDeck SOC Simulator — v112 Enterprise SOC stack data layer
// Pure, deterministic models that lift each workspace to the
// standard the platform teaches:
//   NDR   — Zeek-style session logs (conn/dns/http/tls), JA3-style
//           fingerprints and per-session network verdicts, derived
//           from the SAME frame bytes the capture renders.
//   SOAR  — response-action catalog (blast radius, reversibility,
//           approval gates), action audit trail, case tasks + SLA.
//   EDR/XDR — process tree rollup, cross-domain correlation, a
//           KQL-lite telemetry filter for the bench.
//   TIP   — IoC registry records (TLP, confidence, sightings,
//           expiry), bulk import, feed health.
//   UEBA  — entity baselines, deviation-scored anomaly events,
//           entity-risk rollup.
//   MDR   — structured debrief sections, containment-efficacy
//           metrics, playbook run tracking.
// Everything here is synthetic-teaching data built on RFC 5737
// ranges; no real-world attribution.
// ============================================================

import type { WirePacket } from '@/lib/soc/wire'

// ---------------- NDR — Zeek-style sessionization ----------------

export interface ZeekSession {
  uid: string
  ts: string                    // ISO of first packet
  durationSec: number
  proto: string                 // tcp/udp/icmp
  service: string               // http/tls/dns/ssh/smb/other
  orig: string                  // originator ip
  resp: string                  // responder ip
  origPort: number
  respPort: number
  origPkts: number
  respPkts: number
  origBytes: number
  respBytes: number
  connState: string             // Zeek conn_state heuristic (SF/S0/REJ/RSTO)
  sni?: string                  // TLS server name (client hello)
  certCn?: string               // TLS server certificate CN
  certIssuer?: string
  ja3?: string                  // JA3-style client fingerprint (teaching sim)
  dnsQuery?: string
  dnsQtype?: string
  dnsAnswers?: string[]
  httpMethod?: string
  httpUri?: string
  httpHost?: string
}

const SERVICE_BY_PORT: Record<number, string> = {
  80: 'http', 443: 'tls', 53: 'dns', 22: 'ssh', 445: 'smb', 25: 'smtp',
  993: 'imaps', 587: 'submission', 3389: 'rdp', 5985: 'winrm', 123: 'ntp',
}

function sessionKey(p: WirePacket): string {
  // bidirectional 5-tuple: sort endpoints so A→B and B→A collapse
  const a = `${p.src}:${p.sport}`
  const b = `${p.dst}:${p.dport}`
  return a < b ? `tcp-${a}|${b}` : `tcp-${b}|${a}`
}

function serviceFor(p: WirePacket): string {
  const byPort = SERVICE_BY_PORT[p.dport] ?? SERVICE_BY_PORT[p.sport]
  if (byPort) return byPort
  if (p.proto === 'DNS') return 'dns'
  if (p.proto === 'TLS') return 'tls'
  if (p.proto === 'HTTP') return 'http'
  return p.proto === 'UDP' ? 'udp' : p.proto === 'ICMP' ? 'icmp' : 'tcp'
}

/** FNV-1a — stable client-side hash for the JA3-style fingerprint. */
function fnv1a(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = (h * 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

function connState(packets: WirePacket[]): string {
  const sawSyn = packets.some((p) => p.flags.includes('S'))
  const sawFin = packets.some((p) => p.flags.includes('F'))
  const sawRst = packets.some((p) => p.flags.includes('R'))
  if (sawSyn && !sawFin && !sawRst) return 'S0'          // connect attempt, no close
  if (sawRst && !sawFin) return sawSyn ? 'REJ' : 'RSTO'  // refused / reset
  return sawFin ? 'SF' : 'S1'                             // normal exchange
}

const SNI_RE = /SNI=([\w.-]+)/
const CN_RE = /CN=([\w.-]+)/
const ISSUER_RE = /issuer=([^,]+),/
const HTTP_RE = /^(GET|POST|PUT|DELETE|HEAD|OPTIONS) (\S+) → (\S+)$/
const DNS_RE = /Standard query (response )?([A-Z0-9]+) (\S+)/

/** Flow idle timeout: a same-tuple exchange after this gap is a NEW
 *  session (L4 standard) — that's what makes beacon check-ins appear
 *  as repeated connections instead of one 4-minute stream. */
const FLOW_IDLE_MS = 60_000

/** Zeek-style sessionization of the wire capture — the same frames the
 *  packet list renders, folded into the conn/dns/http/tls logs an NDR
 *  platform (Corelight/Zeek) actually speaks. Deterministic. */
export function zeekSessions(packets: WirePacket[]): ZeekSession[] {
  const groups = new Map<string, WirePacket[]>()
  for (const p of packets) {
    const k = sessionKey(p)
    const arr = groups.get(k)
    if (arr) arr.push(p)
    else groups.set(k, [p])
  }
  const sessions: ZeekSession[] = []
  for (const [, pkts] of groups) {
    // split on the flow-idle timeout — each burst becomes its own conn
    const bursts: WirePacket[][] = []
    for (const p of pkts) {
      const cur = bursts[bursts.length - 1]
      if (cur && p.t - cur[cur.length - 1].t < FLOW_IDLE_MS) cur.push(p)
      else bursts.push([p])
    }
    for (const bp of bursts) {
      sessions.push(buildSession(bp))
    }
  }
  return sessions.sort((x, y) => x.ts.localeCompare(y.ts))
}

function buildSession(pkts: WirePacket[]): ZeekSession {
    const first = pkts[0]
    const last = pkts[pkts.length - 1]
    const orig = first.src
    let origPkts = 0, respPkts = 0, origBytes = 0, respBytes = 0
    for (const p of pkts) {
      if (p.src === orig) { origPkts += 1; origBytes += p.len }
      else { respPkts += 1; respBytes += p.len }
    }
    const s: ZeekSession = {
      uid: `C${fnv1a(sessionKey(first) + first.t)}`,
      ts: new Date(first.t).toISOString(),
      durationSec: Math.max(0, (last.t - first.t) / 1000),
      proto: first.proto === 'ICMP' ? 'icmp' : first.proto === 'UDP' || first.proto === 'DNS' ? 'udp' : 'tcp',
      service: serviceFor(first),
      orig,
      resp: first.dst,
      origPort: first.sport,
      respPort: first.dport,
      origPkts,
      respPkts,
      origBytes,
      respBytes,
      connState: first.proto === 'TCP' || first.proto === 'TLS' || first.proto === 'HTTP' ? connState(pkts) : '—',
    }
    for (const p of pkts) {
      if (p.proto === 'TLS') {
        const sni = p.info.match(SNI_RE)?.[1]
        const cn = p.info.match(CN_RE)?.[1]
        const issuer = p.info.match(ISSUER_RE)?.[1]
        if (sni && !s.sni) s.sni = sni
        if (cn && !s.certCn) s.certCn = cn
        if (issuer && !s.certIssuer) s.certIssuer = issuer
        if (sni && !s.ja3) s.ja3 = fnv1a(`ja3:${p.dport}:${p.flags}:${sni}`) + fnv1a(`ja3s:${p.sport}:${cn ?? ''}`)
      }
      if (p.proto === 'DNS') {
        const m = p.info.match(DNS_RE)
        if (m) {
          s.dnsQuery = m[3]
          s.dnsQtype = m[2]
          if (m[1]) { // response — the answer is the responder's follow-on peer
            const answers = [...new Set(pkts.filter((q) => q.src === p.dst && q.dst === p.src && q.proto !== 'DNS').map((q) => q.src === first.src ? q.dst : q.src))]
            s.dnsAnswers = answers.length ? answers : undefined
          }
        }
      }
      if (p.proto === 'HTTP') {
        const m = p.info.match(HTTP_RE)
        if (m) { s.httpMethod = m[1]; s.httpUri = m[2]; s.httpHost = m[3] }
      }
    }
  return s
}

// ---------------- NDR — per-session verdicts ----------------

export interface NdrVerdict {
  uid: string
  orig: string                 // session originator — one-click pivot to its frames
  kind: 'beacon' | 'dns-tunnel' | 'exfil' | 'lateral' | 'cleartext-creds' | 'suspicious-cert'
  severity: 'low' | 'medium' | 'high'
  rationale: string
  suggestedAction: string
}

const INTERNAL_RE = /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/

/** NDR verdict engine over the session table — the machine judgment a
 *  Corelight/Darktrace-class sensor would raise, with the evidence. */
export function ndrVerdicts(sessions: ZeekSession[]): NdrVerdict[] {
  const out: NdrVerdict[] = []
  // beacon: ≥4 check-ins to one responder with near-regular intervals
  const byDst = new Map<string, ZeekSession[]>()
  for (const s of sessions) {
    if (s.service === 'http' || s.service === 'tls') {
      const k = `${s.orig}→${s.resp}:${s.respPort}`
      const arr = byDst.get(k)
      if (arr) arr.push(s)
      else byDst.set(k, [s])
    }
  }
  for (const [k, arr] of byDst) {
    if (arr.length < 4) continue
    const times = arr.map((s) => new Date(s.ts).getTime()).sort((a, b) => a - b)
    const gaps = times.slice(1).map((t, i) => t - times[i])
    const avg = gaps.reduce((x, y) => x + y, 0) / gaps.length
    const jitter = Math.max(...gaps.map((g) => Math.abs(g - avg))) / avg
    if (avg > 5000 && jitter < 0.35) {
      out.push({ uid: arr[0].uid, orig: arr[0].orig, kind: 'beacon', severity: jitter < 0.12 ? 'high' : 'medium', rationale: `${arr.length} check-ins to ${k} at ~${Math.round(avg / 1000)}s intervals (jitter ${(jitter * 100).toFixed(0)}%)`, suggestedAction: 'Block the pair at the perimeter and isolate the checking-in host' })
    }
  }
  for (const s of sessions) {
    if (s.dnsQuery && (s.dnsQtype === 'TXT' || s.dnsQuery.length > 48) && s.dnsQuery.split('.').some((l) => l.length > 32)) {
      out.push({ uid: s.uid, orig: s.orig, kind: 'dns-tunnel', severity: 'high', rationale: `long/${s.dnsQtype} qname ${s.dnsQuery.slice(0, 52)}… — subdomain-length entropy consistent with tunneling`, suggestedAction: 'Sinkhole the zone and inspect the querying host' })
    }
    const outbound = !INTERNAL_RE.test(s.resp) && INTERNAL_RE.test(s.orig)
    if (outbound && s.service === 'http' && s.origBytes > 40_000 && s.origBytes / Math.max(1, s.respBytes) > 8) {
      out.push({ uid: s.uid, orig: s.orig, kind: 'exfil', severity: 'high', rationale: `${Math.round(s.origBytes / 1024)} KiB upstream vs ${Math.round(s.respBytes / 1024)} KiB downstream — upload-dominant cleartext session`, suggestedAction: 'Throttle/audit the destination and scope what was sent' })
    }
    if (s.service === 'smb' && INTERNAL_RE.test(s.orig) && INTERNAL_RE.test(s.resp)) {
      out.push({ uid: s.uid, orig: s.orig, kind: 'lateral', severity: 'medium', rationale: `SMB ${s.orig} → ${s.resp} inside the perimeter — lateral movement path`, suggestedAction: 'Scope both hosts; check for remote-execution parents' })
    }
    if (s.service === 'http' && s.httpMethod === 'POST' && !s.sni) {
      out.push({ uid: s.uid, orig: s.orig, kind: 'cleartext-creds', severity: 'medium', rationale: `cleartext POST ${s.httpUri ?? '/'} to ${s.httpHost ?? s.resp} — credentials recoverable on the wire`, suggestedAction: 'Notify identity team; force reset if a form submit matched' })
    }
    if (s.certCn && s.sni && s.certCn !== s.sni) {
      out.push({ uid: s.uid, orig: s.orig, kind: 'suspicious-cert', severity: 'low', rationale: `cert CN ${s.certCn} ≠ SNI ${s.sni} — mismatched or re-purposed certificate`, suggestedAction: 'Add SNI to watchlist; pivot passive DNS for the pair' })
    }
  }
  return out
}

// ---------------- SOAR — actions, audit, case tasks, SLA ----------------

export interface ResponseActionDef {
  id: string
  label: string
  target: 'host' | 'account' | 'network-indicator' | 'message' | 'process'
  reversible: boolean
  approvalRequired: boolean
  execution: 'auto' | 'manual'
  blastRadius: 'narrow' | 'moderate' | 'wide'
  mitreEffect: string
}

export const RESPONSE_ACTION_CATALOG: ResponseActionDef[] = [
  { id: 'isolate-host', label: 'Isolate host (EDR)', target: 'host', reversible: true, approvalRequired: false, execution: 'auto', blastRadius: 'narrow', mitreEffect: 'cuts C2/exec-lateral channels for the endpoint' },
  { id: 'kill-process', label: 'Kill process (EDR)', target: 'process', reversible: false, approvalRequired: false, execution: 'auto', blastRadius: 'narrow', mitreEffect: 'stops the running technique, not persistence' },
  { id: 'quarantine-files', label: 'Quarantine dropped files (EDR)', target: 'host', reversible: true, approvalRequired: false, execution: 'auto', blastRadius: 'narrow', mitreEffect: 'removes payloads while preserving forensics' },
  { id: 'block-ip-firewall', label: 'Block IP at perimeter firewall', target: 'network-indicator', reversible: true, approvalRequired: false, execution: 'auto', blastRadius: 'moderate', mitreEffect: 'severs the network channel tenant-wide' },
  { id: 'block-domain-proxy', label: 'Block domain at web proxy', target: 'network-indicator', reversible: true, approvalRequired: false, execution: 'auto', blastRadius: 'moderate', mitreEffect: 'breaks URL/callback delivery paths' },
  { id: 'sinkhole-dns', label: 'Sinkhole DNS zone', target: 'network-indicator', reversible: true, approvalRequired: true, execution: 'manual', blastRadius: 'moderate', mitreEffect: 'redirects C2 name resolution for collection' },
  { id: 'disable-account', label: 'Disable account (IdP)', target: 'account', reversible: true, approvalRequired: true, execution: 'manual', blastRadius: 'wide', mitreEffect: 'removes the identity foothold; business impact' },
  { id: 'force-mfa-reset', label: 'Force credential + MFA reset', target: 'account', reversible: true, approvalRequired: false, execution: 'manual', blastRadius: 'moderate', mitreEffect: 'invalidates stolen session/credential material' },
  { id: 'quarantine-mail', label: 'Quarantine message (mail gw)', target: 'message', reversible: true, approvalRequired: false, execution: 'auto', blastRadius: 'narrow', mitreEffect: 'pulls the phish before further clicks' },
]

export interface SoarAuditEntry {
  id: string
  ts: string
  analyst: string
  action: string
  target: string
  execution: 'auto' | 'manual'
  approval: boolean
  reversible: boolean
  blastRadius: string
  status: 'executed' | 'awaiting-approval' | 'failed' | 'denied'
  rollback: string
}

/** Approval workflow transition — approve an awaiting-approval entry to
 *  executed, or deny it (recorded, never silently dropped). */
export function setAuditStatus(entries: SoarAuditEntry[], id: string, status: SoarAuditEntry['status']): SoarAuditEntry[] {
  return entries.map((e) => (e.id === id ? { ...e, status } : e))
}

/** Build the audit entry a SOAR platform writes for every action. */
export function soarAudit(def: ResponseActionDef, target: string, analyst: string, ts: string): SoarAuditEntry {
  return {
    id: `SA-${fnv1a(def.id + target + ts).toUpperCase()}`,
    ts,
    analyst,
    action: def.label,
    target,
    execution: def.execution,
    approval: def.approvalRequired,
    reversible: def.reversible,
    blastRadius: def.blastRadius,
    status: def.approvalRequired ? 'awaiting-approval' : 'executed',
    rollback: def.reversible ? `Reversible — un-apply ${def.id} from the action ledger` : 'Not reversible — preserve forensics before executing',
  }
}

export interface CaseTask { id: string; label: string; owner: string; slaMin: number; phase: 'triage' | 'contain' | 'eradicate' | 'report' }

/** The SOAR case tasks a severity P1/P2 incident spawns. */
export function caseTasks(severity: 'P1' | 'P2' | 'P3'): CaseTask[] {
  const scale = severity === 'P1' ? 1 : severity === 'P2' ? 4 : 16
  return [
    { id: 'validate', label: 'Validate the alert against evidence', owner: 'SOC L1', slaMin: 10 * scale, phase: 'triage' },
    { id: 'contain', label: 'Contain the foothold (host/identity/network)', owner: 'SOC L2', slaMin: 30 * scale, phase: 'contain' },
    { id: 'eradicate', label: 'Eradicate persistence + rotate exposed credentials', owner: 'SOC L2', slaMin: 120 * scale, phase: 'eradicate' },
    { id: 'report', label: 'Debrief with timeline + detection gaps', owner: 'SOC lead', slaMin: 240 * scale, phase: 'report' },
  ]
}

export function slaState(startedAt: string, slaMin: number, now = Date.now()): { remainingMin: number; breached: boolean } {
  const elapsed = (now - new Date(startedAt).getTime()) / 60_000
  return { remainingMin: Math.round(slaMin - elapsed), breached: elapsed > slaMin }
}

// ---------------- EDR — process tree + XDR correlation ----------------

export interface ProcessEvent {
  pid: number
  ppid: number
  user: string
  host: string
  cmdline: string
  integrity?: 'system' | 'high' | 'medium' | 'low'
  hash?: string
  t: string
}

export interface ProcessNode extends ProcessEvent {
  children: ProcessNode[]
  depth: number
  suspiciousSubtree: boolean
}

const SUSPICIOUS_RE = /-enc |certutil .*urlcache|psexec|mimikatz|whoami|secedit|vssadmin delete|bitsadmin \/transfer|invoke-mimikatz|frombase64string/i

/** EDR process tree — parent/child fold with suspicious-subtree rollup
 *  (the Sysmon/EDR view every IR starts from). */
export function processTree(events: ProcessEvent[]): ProcessNode[] {
  const byPid = new Map<number, ProcessNode>()
  const roots: ProcessNode[] = []
  for (const e of [...events].sort((a, b) => a.t.localeCompare(b.t))) {
    byPid.set(e.pid, { ...e, children: [], depth: 0, suspiciousSubtree: SUSPICIOUS_RE.test(e.cmdline) })
  }
  for (const node of byPid.values()) {
    const parent = byPid.get(node.ppid)
    if (parent && parent.pid !== node.pid) parent.children.push(node)
    else roots.push(node)
  }
  const walk = (n: ProcessNode, depth: number): boolean => {
    n.depth = depth
    n.suspiciousSubtree = n.suspiciousSubtree || n.children.some((c) => walk(c, depth + 1))
    return n.suspiciousSubtree
  }
  for (const r of roots) walk(r, 0)
  return roots
}

export interface XdrHit { domain: string; t: string; detail: string }
export interface XdrTimelineRow { t: string; domain: string; detail: string }

/** XDR correlation — one entity, every domain's sightings, merged into
 *  a single time-ordered narrative. */
export function xdrCorrelate(entity: string, domains: Record<string, XdrHit[]>): { coverage: string[]; timeline: XdrTimelineRow[] } {
  const timeline: XdrTimelineRow[] = []
  for (const [domain, hits] of Object.entries(domains)) {
    for (const h of hits) {
      if (h.detail.toLowerCase().includes(entity.toLowerCase()) || domain === 'all') {
        timeline.push({ t: h.t, domain, detail: h.detail })
      }
    }
  }
  return {
    coverage: Object.keys(domains),
    timeline: timeline.sort((a, b) => a.t.localeCompare(b.t)),
  }
}

/** KQL-lite telemetry filter for the bench: `field:value` terms ANDed. */
export function kqlLite<T extends Record<string, unknown>>(rows: T[], q: string): T[] {
  const terms = q.trim().split(/\s+/).filter(Boolean).map((t) => {
    const m = t.match(/^([\w.]+):(.+)$/)
    return m ? { field: m[1], val: m[2] } : null
  })
  if (!terms.length || terms.some((t) => t === null)) return q.trim() ? [] : rows
  return rows.filter((r) => terms.every((t) => {
    const v = t!.field.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], r)
    return String(v ?? '').toLowerCase().includes(t!.val.toLowerCase())
  }))
}

// ---------------- TIP — IoC registry, import, feed health ----------------

export type IocType = 'ipv4' | 'domain' | 'url' | 'sha256'
export type Tlp = 'red' | 'amber' | 'green' | 'clear'

export interface IocRecord {
  type: IocType
  value: string
  confidence: number      // 0-100
  tlp: Tlp
  tags: string[]
  sightings: number
  firstSeen: string
  lastSeen: string
  expiresAt?: string
  sources: string[]
  campaign?: string
}

const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}$/
const SHA256_RE = /^[a-f0-9]{64}$/i
const URL_RE = /^https?:\/\//

function classifyIoc(v: string): IocType | null {
  if (IPV4_RE.test(v)) return 'ipv4'
  if (SHA256_RE.test(v)) return 'sha256'
  if (URL_RE.test(v)) return 'url'
  if (/^[\w.-]+\.[a-z]{2,}$/i.test(v)) return 'domain'
  return null
}

/** Bulk IoC import — one indicator per line, optional trailing
 *  `#tag1,tag2 tlp:amber conf:80 campaign:梯度`. Non-indicator lines
 *  (comments, blanks) are skipped; duplicates collapse into one record. */
export function tipImport(text: string, source: string, now = new Date().toISOString()): IocRecord[] {
  const out = new Map<string, IocRecord>()
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const [valuePart, metaPart] = line.split(/\s+#\s?/)
    const value = valuePart.trim()
    const type = classifyIoc(value)
    if (!type) continue
    const tags: string[] = []
    let tlp: Tlp = 'amber'
    let confidence = 60
    let campaign: string | undefined
    for (const tok of (metaPart ?? '').split(/\s+/).filter(Boolean)) {
      const kv = tok.match(/^(tlp|conf|campaign):(.+)$/i)
      if (!kv) {
        for (const t of tok.replace(/^#/, '').split(',')) if (t) tags.push(t)
        continue
      }
      if (kv[1].toLowerCase() === 'tlp' && ['red', 'amber', 'green', 'clear'].includes(kv[2].toLowerCase())) tlp = kv[2].toLowerCase() as Tlp
      if (kv[1].toLowerCase() === 'conf') confidence = Math.min(100, Math.max(0, Number(kv[2]) || 60))
      if (kv[1].toLowerCase() === 'campaign') campaign = kv[2]
    }
    const prev = out.get(value)
    if (prev) { prev.sightings += 1; if (!prev.sources.includes(source)) prev.sources.push(source); continue }
    out.set(value, {
      type, value, confidence, tlp, tags,
      sightings: 1,
      firstSeen: now,
      lastSeen: now,
      expiresAt: undefined,
      sources: [source],
      campaign,
    })
  }
  return [...out.values()]
}

export function iocExpired(rec: IocRecord, now = Date.now()): boolean {
  return !!rec.expiresAt && new Date(rec.expiresAt).getTime() < now
}

export interface FeedHealth {
  feed: string
  lastSync: string
  freshnessHours: number
  iocs: number
  status: 'ok' | 'stale' | 'failing'
}

export function feedHealth(feeds: Array<{ feed: string; lastSync: string; iocs: number }>, now = Date.now()): FeedHealth[] {
  return feeds.map((f) => {
    const freshnessHours = Math.round((now - new Date(f.lastSync).getTime()) / 3_600_000)
    return {
      ...f,
      freshnessHours,
      status: freshnessHours > 72 ? 'stale' : freshnessHours > 168 ? 'failing' : 'ok',
    }
  })
}

// ---------------- UEBA — baselines, anomalies, entity risk ----------------

export interface UebaProfile {
  user: string
  peerGroup: string            // e.g. 'finance-team'
  activeHours: number[]        // 24 logon counts, engine-clock baseline
  typicalSources: string[]
  avgSessionMin: number
  filesPerDay: number
  countries: string[]
}

export interface UebaAnomaly {
  kind: 'off-hours' | 'impossible-travel' | 'mass-file-access' | 'new-country' | 'privilege-spike' | 'data-staging'
  score: number                // 0-100
  deviationSigma: number       // how far outside the peer/own baseline
  evidence: string
  why: string                  // the UEBA rationale line
}

const hourCount = (hours: number[], h: number) => hours[h] ?? 0

/** Deviation-scored anomalies — UEBA scores distance from the baseline
 *  (own history + peer group), not signature matches. */
export function detectAnomalies(profile: UebaProfile, events: Array<{ kind: string; hour?: number; source?: string; country?: string; files?: number; t: string }>): UebaAnomaly[] {
  const out: UebaAnomaly[] = []
  const busyHours = profile.activeHours.filter((c) => c > 0)
  const busyMean = busyHours.length ? busyHours.reduce((a, b) => a + b, 0) / busyHours.length : 0
  for (const e of events) {
    if (e.hour !== undefined) {
      const base = hourCount(profile.activeHours, e.hour)
      if (base === 0 && busyMean > 0) {
        out.push({ kind: 'off-hours', score: 72, deviationSigma: 4, evidence: `logon at ${String(e.hour).padStart(2, '0')}:00 — hour never observed in own baseline`, why: 'activity outside the learned active-hour envelope' })
      }
    }
    if (e.source && !profile.typicalSources.some((s) => e.source!.endsWith(s)) && !e.source.startsWith('10.')) {
      out.push({ kind: 'new-country', score: 64, deviationSigma: 3.5, evidence: `auth from ${e.source} — source ASN/country not in baseline (${profile.typicalSources.join(', ')})`, why: 'first-seen source network for this entity' })
    }
    if (e.country && !profile.countries.includes(e.country)) {
      out.push({ kind: 'impossible-travel', score: 88, deviationSigma: 6, evidence: `successive auths ${profile.countries[0] ?? 'home'} → ${e.country} too close in time`, why: 'physically impossible relocation between logons' })
    }
    if (e.files !== undefined && e.files > profile.filesPerDay * 4) {
      out.push({ kind: 'mass-file-access', score: 81, deviationSigma: Number((e.files / Math.max(1, profile.filesPerDay)).toFixed(1)), evidence: `${e.files} files touched vs ${profile.filesPerDay}/day baseline and peer group`, why: 'bulk access consistent with staging or collection' })
      out.push({ kind: 'data-staging', score: 76, deviationSigma: 4.5, evidence: 'write burst to a single directory preceding archive behavior', why: 'collection pattern precedes exfil in the kill chain' })
    }
    if (e.kind === 'privilege-change') {
      out.push({ kind: 'privilege-spike', score: 70, deviationSigma: 5, evidence: `${e.source ?? 'account'} added to privileged group outside change window`, why: 'role change without a change ticket' })
    }
  }
  return out
}

/** Entity-risk rollup: the worst anomaly carries, corroboration adds. */
export function entityRisk(anomalies: UebaAnomaly[]): { score: number; band: 'calm' | 'watch' | 'alert'; driver: string } {
  if (!anomalies.length) return { score: 0, band: 'calm', driver: 'no anomalies above threshold' }
  const top = anomalies.reduce((m, a) => (a.score > m.score ? a : m), anomalies[0])
  const corroboration = anomalies.length >= 3 ? 6 : anomalies.length === 2 ? 3 : 0
  const score = Math.min(100, top.score + corroboration)
  return { score, band: score >= 70 ? 'alert' : score >= 40 ? 'watch' : 'calm', driver: `${top.kind} — ${top.evidence}` }
}

// ---------------- MDR — debrief structure + run tracking ----------------

export interface DebriefSection { id: string; title: string; prompt: string; required: boolean }

export const DEBRIEF_SECTIONS: DebriefSection[] = [
  { id: 'timeline', title: 'Incident timeline', prompt: 'UTC-stamped chain: first signal → foothold → escalation → containment.', required: true },
  { id: 'root-cause', title: 'Root cause', prompt: 'The control that failed and how the adversary used it.', required: true },
  { id: 'scope', title: 'Scope of impact', prompt: 'Hosts, identities and data touched — proven, not assumed.', required: true },
  { id: 'containment', title: 'Containment efficacy', prompt: 'What was done, when it took effect, and whether it held.', required: true },
  { id: 'detection-gap', title: 'Detection gaps', prompt: 'Which steps had no alert, and the rule/tune to close each.', required: true },
  { id: 'lessons', title: 'Lessons learned', prompt: 'What the team does differently from the next shift.', required: false },
  { id: 'actions', title: 'Improvement actions', prompt: 'Owner + due date for every follow-up; nothing without a name.', required: true },
]

export interface ContainmentMetrics { alertsPerDayBefore: number; alertsPerDayAfter: number; dwellHoursBefore: number; dwellHoursAfter: number; hostsIsolated: number; credsRotated: number }

export function containmentEfficacy(m: ContainmentMetrics): Array<{ label: string; delta: string; good: boolean }> {
  const alertDelta = m.alertsPerDayBefore ? Math.round(((m.alertsPerDayAfter - m.alertsPerDayBefore) / m.alertsPerDayBefore) * 100) : 0
  const dwellDelta = Math.round(m.dwellHoursBefore - m.dwellHoursAfter)
  return [
    { label: 'Alert volume / day', delta: `${alertDelta >= 0 ? '+' : ''}${alertDelta}%`, good: alertDelta <= 0 },
    { label: 'Dwell time', delta: `${dwellDelta >= 0 ? '−' : '+'}${Math.abs(dwellDelta)}h`, good: dwellDelta >= 0 },
    { label: 'Hosts isolated', delta: String(m.hostsIsolated), good: true },
    { label: 'Credentials rotated', delta: String(m.credsRotated), good: true },
  ]
}

export interface PlaybookRunStep { id: string; label: string; owner: string; status: 'queued' | 'in-progress' | 'done' | 'blocked'; slaMin: number; auto: boolean; approval: boolean }
export interface PlaybookRun { id: string; playbookId: string; startedAt: string; steps: PlaybookRunStep[]; progressPct: number; overdue: number }

/** SOAR run tracking — steps with owners, automation flags, SLA and a
 *  progress rollup (the run history every SOAR keeps). */
export function buildPlaybookRun(playbookId: string, steps: Array<{ label: string; owner: string; slaMin: number; auto?: boolean; approval?: boolean }>, startedAt: string, now = Date.now()): PlaybookRun {
  const elapsedMin = (now - new Date(startedAt).getTime()) / 60_000
  const runSteps: PlaybookRunStep[] = steps.map((s, i) => ({
    id: `s${i + 1}`,
    label: s.label,
    owner: s.owner,
    status: elapsedMin > (i + 1) * s.slaMin ? 'blocked' : elapsedMin > i * s.slaMin ? 'in-progress' : 'queued',
    slaMin: s.slaMin,
    auto: s.auto ?? false,
    approval: s.approval ?? false,
  }))
  const done = runSteps.filter((s) => s.status !== 'queued' && s.status !== 'blocked').length
  return {
    id: `RUN-${fnv1a(playbookId + startedAt).toUpperCase().slice(0, 6)}`,
    playbookId,
    startedAt,
    steps: runSteps,
    progressPct: steps.length ? Math.round((done / steps.length) * 100) : 0,
    overdue: runSteps.filter((s) => s.status === 'blocked').length,
  }
}
