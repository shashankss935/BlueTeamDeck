// v234+ — Module conclusion labs (Batches 5-11): proof-board-mounted,
// server-graded exercises for every module whose conclusion was previously
// ungated. CLIENT-SAFE by construction: public briefs + simulated evidence
// only. Answer keys and debriefs live in module-labs-server.ts and are
// revealed only after a proof-gated submission (12-rule Learning Doctrine:
// search for proof yourself, falsify, state confidence, Guide OFF = no help).
import { MODULE_PROOF_STANDARDS } from './proof-board'

export type LabModule =
  | 'network' | 'training' | 'intel' | 'detections' | 'sigma' | 'hunt'
  | 'vulns' | 'playbooks' | 'terminal' | 'academy' | 'frameworks'
  | 'interview' | 'career' | 'aar' | 'admin' | 'incidents'

export interface ModuleLab {
  id: string
  module: LabModule
  batch: number
  seat: 'L1' | 'L2' | 'L3'
  estate: string
  severity: 'Low' | 'Medium' | 'High' | 'Critical'
  title: string
  brief: string
  /** Guide-ON only teaching line; never rendered when Guide is OFF. */
  teach: string
  choices: string[]
  /** Public simulated record shaped like an alert so the shared proof
   *  board pivots (identity/network/change/baseline/scope/...) work. */
  record: Record<string, unknown>
}

type Rec = Record<string, any>
function rec(p: Rec): Rec {
  return {
    id: p.id, severity: p.severity ?? 'Medium', username: p.username ?? 'a.learner',
    hostname: p.hostname ?? 'wks-01', srcIP: p.srcIP ?? '10.0.2.14', dstIP: p.dstIP ?? '203.0.113.60',
    dstPort: p.dstPort ?? 443, protocol: 'tcp', eventTime: '2026-12-24T09:00:00Z',
    createdAt: '2026-12-24T09:05:00Z', repeatCount: p.repeatCount ?? 1,
    entities: p.entities ?? [], enrichment: p.enrichment ?? {},
    relatedUsers: p.relatedUsers ?? [], relatedAssets: p.relatedAssets ?? [],
    packet: {
      intake: { estate: p.estate ?? 'enterprise', assetRole: p.assetRole ?? 'workstation', criticality: p.criticality ?? 'Tier-2', zone: p.zone ?? 'corp' },
      baseline: { role: p.role ?? 'analyst', normal30d: p.normal30d ?? 'weekday business hours, known SaaS destinations', changeCheck: p.changeCheck ?? 'no matching change ticket in window' },
    },
    evidence: {
      logs: p.logs ?? [],
      network: p.network ?? { connections: [], dns: [] },
      corp: {
        hr: { employee: p.employee ?? 'A Learner', title: p.role ?? 'Analyst', department: p.dept ?? 'Operations', manager: 'Team Lead', site: 'HQ', status: 'active — on site', flags: [] },
        changes: p.changes ?? [],
        asset: { name: p.hostname ?? 'wks-01', role: p.assetRole ?? 'workstation', criticality: p.criticality ?? 'Tier-2', businessOwner: 'Ops', itOwner: 'IT', dataClassification: 'Internal', environment: 'Production', exposure: p.exposure ?? 'internal', patchedWithin: p.patchedWithin ?? '14d', notes: p.assetNotes ?? [] },
        priors: p.priors ?? [],
        peerBaseline: p.peerBaseline ?? 'peers show the same pattern weekly inside approved windows',
      },
      identity: p.identity ?? { accountType: 'user', privilegeLevel: 'standard', authHistory: [], sessions: [], mfa: { method: 'authenticator', registered: '2025-01-01', events: [] }, riskSignals: [] },
      ...(p.extraEvidence ?? {}),
    },
  }
}

export const MODULE_LABS: ModuleLab[] = [
  // ---- Batch 5: Network Monitor (beacon / DNS-DGA / top-talker) ----
  {
    id: 'net-beacon-1', module: 'network', batch: 5, seat: 'L2', estate: 'finance/banking', severity: 'High',
    title: 'Beacon or updater? Interval series proof',
    brief: 'A teller workstation contacts 203.0.113.60 every ~300s (±4s jitter) for 6 hours, 380-420 bytes out each time, including lunch lock. Destination domain registered 9 days ago. No change ticket. Prove malicious vs benign-explained — volume alone never proves.',
    teach: 'Beacon proof = interval regularity (low jitter) + small fixed payload + destination purpose + baseline deviation. Software updaters are periodic too — check signer, destination age, and whether peers do it.',
    choices: ['Malicious — escalate as likely C2 beacon', 'Benign-explained — known updater pattern', 'Needs more data — cannot conclude yet'],
    record: rec({ id: 'LAB-NET-1', severity: 'High', hostname: 'teller-wks-14', role: 'teller', estate: 'bfsi', assetRole: 'teller workstation', criticality: 'Tier-1',
      entities: [{ type: 'ip', value: '203.0.113.60', role: 'destination' }, { type: 'domain', value: 'cdn-sync-example.net', role: 'beacon domain' }],
      enrichment: { indicator: 'cdn-sync-example.net', indicatorType: 'domain', registrar: 'Example Registrar', whoisAge: '9 days', domainReputation: 'unknown — no history', intelHits: [{ source: 'FeedA (SIM)', verdict: 'no listing', confidence: 'low', lastSeen: '2026-12-24' }] },
      network: { connections: [{ ts: '2026-12-24T03:00:00Z', proto: 'tcp', src: '10.0.2.14', dst: '203.0.113.60', dstPort: 443, info: '412 bytes out, 180 in' }, { ts: '2026-12-24T03:05:02Z', proto: 'tcp', src: '10.0.2.14', dst: '203.0.113.60', dstPort: 443, info: '398 bytes out, 176 in' }, { ts: '2026-12-24T03:10:01Z', proto: 'tcp', src: '10.0.2.14', dst: '203.0.113.60', dstPort: 443, info: '405 bytes out, 181 in' }],
        dns: [{ ts: '2026-12-24T03:00:00Z', query: 'cdn-sync-example.net', qtype: 'A', answer: '203.0.113.60' }],
        beacon: { intervalSec: 300, jitterPct: 1.3, count: 72 }, bytesIn: 12960, bytesOut: 29160 },
      logs: [{ source: 'Proxy', ts: '2026-12-24T03:00:00Z', text: 'CONNECT cdn-sync-example.net:443 user-agent absent, category uncategorised' }, { source: 'EDR', ts: '2026-12-24T03:00:00Z', text: 'process svchost-helper.exe (unsigned, %APPDATA%) owns the socket' }],
      normal30d: 'teller workstations contact core-banking + vendor update domains only; this destination never seen in 30d',
      peerBaseline: 'no other teller workstation contacts this destination',
      priors: [{ when: '2 weeks ago', what: 'vendor updater beacon to known domain', outcome: 'closed benign — signed updater, known destination', sameEntity: 'teller-wks-14' }] }),
  },
  {
    id: 'net-dns-1', module: 'network', batch: 5, seat: 'L1', estate: 'enterprise', severity: 'Medium',
    title: 'DNS entropy: DGA or CDN?',
    brief: 'Queries: xq7zvk2m9p.example-dga.net, a91kd03mzq.example-dga.net (NXDOMAIN x14), plus normal queries to updates.vendor.example. Score entropy/length/NXDOMAIN pattern yourself, then conclude.',
    teach: 'DGA signals: high entropy labels, many unique subdomains, NXDOMAIN bursts, young parent domain. CDNs use structured labels and resolve successfully.',
    choices: ['Malicious — likely DGA / DNS tunnelling, escalate', 'Benign-explained — CDN naming pattern', 'Needs more data — cannot conclude yet'],
    record: rec({ id: 'LAB-NET-2', hostname: 'wks-22',
      entities: [{ type: 'domain', value: 'example-dga.net', role: 'parent domain' }],
      enrichment: { indicator: 'example-dga.net', indicatorType: 'domain', registrar: 'Example Registrar', whoisAge: '3 days', domainReputation: 'unknown' },
      network: { connections: [], dns: [{ ts: '2026-12-24T08:01:00Z', query: 'xq7zvk2m9p.example-dga.net', qtype: 'A', answer: 'NXDOMAIN' }, { ts: '2026-12-24T08:02:00Z', query: 'a91kd03mzq.example-dga.net', qtype: 'A', answer: 'NXDOMAIN' }, { ts: '2026-12-24T08:03:00Z', query: 'updates.vendor.example', qtype: 'A', answer: '203.0.113.10' }], bytesIn: 0, bytesOut: 4200 },
      logs: [{ source: 'DNS', ts: '2026-12-24T08:05:00Z', text: '14 NXDOMAIN for *.example-dga.net in 5 min from wks-22; zero for vendor domain' }],
      normal30d: 'wks-22 normally queries vendor + SaaS domains, NXDOMAIN rate <1/day',
      peerBaseline: 'peers do not query example-dga.net' }),
  },
  {
    id: 'net-talker-1', module: 'network', batch: 5, seat: 'L1', estate: 'enterprise', severity: 'Medium',
    title: 'Top talker: exfil or backup?',
    brief: 'backup-srv-01 sent 48 GB overnight to the DR site — top talker by 20x. Change window 22:00-04:00 approved, destination is the known DR replication endpoint, 30d baseline 44-52 GB/night. Conclude with proof, not volume.',
    teach: 'Top-talker triage: destination purpose + window + baseline deviation. Restraint is a skill — closing proven-benign with evidence is correct SOC work.',
    choices: ['Malicious — contain backup-srv-01 now', 'Benign-explained — proven backup replication, close with note', 'Needs more data — cannot conclude yet'],
    record: rec({ id: 'LAB-NET-3', hostname: 'backup-srv-01', assetRole: 'backup server', role: 'backup service account',
      entities: [{ type: 'ip', value: '10.9.0.5', role: 'DR replication endpoint' }],
      changes: [{ id: 'CHG-441', title: 'Nightly DR replication', window: '22:00-04:00 daily', requester: 'infra', approver: 'cab', note: 'covers backup-srv-01 to 10.9.0.5' }],
      network: { connections: [{ ts: '2026-12-24T23:10:00Z', proto: 'tcp', src: '10.0.2.50', dst: '10.9.0.5', dstPort: 8443, info: 'replication stream, 48 GB total' }], dns: [], bytesIn: 1200000000, bytesOut: 48000000000 },
      logs: [{ source: 'NetFlow', ts: '2026-12-24T23:10:00Z', text: 'backup-srv-01 -> 10.9.0.5:8443 sustained replication profile' }],
      normal30d: '44-52 GB/night to the same DR endpoint for 30 days',
      peerBaseline: 'only backup-srv-01 replicates; pattern matches its own baseline' }),
  },
  // ---- Batch 7: Intel / IOA / Sigma / Hunt ----
  {
    id: 'intel-ioc-1', module: 'intel', batch: 7, seat: 'L2', estate: 'application/API security', severity: 'High',
    title: 'IOC decision: block, monitor, or allowlist?',
    brief: 'IP 203.0.113.77: FeedA lists it malicious (confidence medium, last seen 41 days ago), FeedB says shared CDN egress (fresh, yesterday). It also fronts your payment vendor API. Decide block / monitor / allowlist-with-expiry / needs-more-data with freshness + shared-infra proof.',
    teach: 'Intel judgement: source reliability, freshness, shared infrastructure, business impact. Stale single-source listing on shared infra never justifies a hard block of a payment path.',
    choices: ['Block at perimeter now', 'Monitor + alert on use, re-check freshness in 7 days', 'Allowlist permanently', 'Needs more data before any decision'],
    record: rec({ id: 'LAB-INTEL-1', severity: 'High', dstIP: '203.0.113.77', assetRole: 'payment API egress', estate: 'bfsi',
      entities: [{ type: 'ip', value: '203.0.113.77', role: 'shared CDN / vendor API' }],
      enrichment: { indicator: '203.0.113.77', indicatorType: 'ip', intelHits: [
        { source: 'FeedA (SIM)', verdict: 'listed malicious', confidence: 'medium', firstSeen: '2026-11-01', lastSeen: '2026-11-13' },
        { source: 'FeedB (SIM)', verdict: 'shared CDN egress, no current abuse', confidence: 'high', lastSeen: '2026-12-23' }] },
      logs: [{ source: 'Proxy', ts: '2026-12-24T08:00:00Z', text: 'payment vendor API calls via 203.0.113.77 succeeding, business-critical path' }],
      normal30d: 'vendor API has used this egress for 30d without incident',
      peerBaseline: 'all payment hosts use the same vendor egress' }),
  },
  {
    id: 'ioa-behaviour-1', module: 'detections', batch: 7, seat: 'L2', estate: 'identity', severity: 'High',
    title: 'IOA: attacker-like or authorised-tool-like?',
    brief: 'Behaviour chain: LSASS memory access + token impersonation + lateral SMB, all from a jump host, inside a red-team exercise window approved by CISO office, source account is the exercise account. Tune, escalate, or close as authorised?',
    teach: 'IOA = behaviour, not hash. Authorised-tool proof needs window + account + scope match. Tuning a rule to silence red-team noise creates a false-negative hole.',
    choices: ['Attacker-like — declare incident', 'Authorised-tool-like — close, keep rule, note exercise scope', 'Tune rule to suppress jump-host LSASS alerts permanently'],
    record: rec({ id: 'LAB-IOA-1', severity: 'High', hostname: 'jump-01', username: 'svc-redteam', role: 'red team exercise account',
      entities: [{ type: 'account', value: 'svc-redteam', role: 'exercise account' }, { type: 'host', value: 'jump-01', role: 'source' }],
      changes: [{ id: 'EX-2026-12', title: 'Authorised red-team exercise', window: '2026-12-24 08:00-16:00', requester: 'ciso-office', approver: 'CISO', note: 'scope: jump-01, svc-redteam, LSASS + lateral movement techniques' }],
      logs: [{ source: 'EDR', ts: '2026-12-24T10:00:00Z', text: 'LSASS access by exercise tooling on jump-01' }, { source: 'SIEM', ts: '2026-12-24T10:20:00Z', text: 'SMB lateral movement jump-01 -> wks-31 as svc-redteam' }],
      normal30d: 'svc-redteam dormant outside exercise windows',
      peerBaseline: 'no production account shows this chain' }),
  },
  {
    id: 'sigma-rule-1', module: 'sigma', batch: 7, seat: 'L2', estate: 'endpoint', severity: 'Medium',
    title: 'Sigma rule: keep, tune, or retire?',
    brief: 'Rule "powershell -enc" fired 120 times in 30d: 118 from the software-deployment service (known parent, signed), 2 from user shells with download cradles. Field ParentImage is present in your logs. Decide keep / tune / retire with precision proof.',
    teach: 'Rule health = precision + recall + field availability. Tune with a narrow, evidence-backed exclusion (parent+signer), never retire a rule that caught real cradles.',
    choices: ['Retire the rule — too noisy', 'Tune: exclude deployment service parent+signer, keep user-shell coverage', 'Keep as-is — noise is fine'],
    record: rec({ id: 'LAB-SIGMA-1',
      entities: [{ type: 'host', value: 'fleet', role: '120 firings / 30d' }],
      logs: [{ source: 'SIEM', ts: '2026-12-24T08:00:00Z', text: '118 firings parent=deploy-svc.exe signer=Vendor; 2 firings parent=explorer.exe with DownloadString cradle' },
             { source: 'Sigma console', ts: '2026-12-24T08:00:00Z', text: 'ParentImage + Signed fields populated on 100% of sampled events' }],
      normal30d: 'deployment service uses -enc for package scripts weekly',
      peerBaseline: 'user-shell -enc is rare (2/30d) and both were malicious-pattern' }),
  },
  {
    id: 'hunt-hypothesis-1', module: 'hunt', batch: 7, seat: 'L3', estate: 'AI workload', severity: 'High',
    title: 'Hunt conclusion: confirmed, refuted, or inconclusive?',
    brief: 'Hypothesis: "AI agent tool-calls pulled restricted tickets for unauthorised users." Query returned zero rows — but tool-call audit logging was disabled for 9 of the 14 hunt days. State hypothesis + falsifier, then conclude honestly.',
    teach: 'An empty result with broken logging refutes nothing. Log-health is part of hunt proof; inconclusive-with-gaps is the honest, professional conclusion.',
    choices: ['Confirmed — compromise proven', 'Refuted — no abuse occurred', 'Inconclusive — logging gap prevents conclusion; fix logging and re-hunt'],
    record: rec({ id: 'LAB-HUNT-1', severity: 'High', assetRole: 'internal AI agent', estate: 'ai',
      entities: [{ type: 'host', value: 'ai-agent-01', role: 'agent service' }],
      logs: [{ source: 'Hunt query', ts: '2026-12-24T08:00:00Z', text: 'tool-call audit search 14d: 0 rows returned' },
             { source: 'Log health', ts: '2026-12-24T08:00:00Z', text: 'tool-call audit logging DISABLED 2026-12-10 to 2026-12-19 (9 of 14 hunt days); ticket ACL logs healthy' }],
      normal30d: 'agent normally summarises only tickets the requester can access',
      peerBaseline: 'no baseline possible for the logging-gap window' }),
  },
  // ---- Batch 8 (vuln part) + Incidents proof mount ----
  {
    id: 'vuln-kev-1', module: 'vulns', batch: 8, seat: 'L2', estate: 'finance/banking', severity: 'Critical',
    title: 'Patch priority: CVSS 9.8 isolated vs CVSS 7.5 KEV exposed',
    brief: 'A: CVSS 9.8 on an isolated lab host, no network path, not in KEV. B: CVSS 7.5 on internet-facing VPN gateway, in CISA KEV, EPSS 0.62, exploit chatter. Which patches first, with exposure proof?',
    teach: 'Risk = exposure + exploitation evidence (KEV/EPSS) + asset criticality, not CVSS alone. The trap is patching the scary number instead of the reachable, exploited hole.',
    choices: ['Patch A first — CVSS 9.8 wins', 'Patch B first — KEV + internet exposure + EPSS proof', 'Risk-accept both for 90 days'],
    record: rec({ id: 'LAB-VULN-1', severity: 'Critical', hostname: 'vpn-gw-01', assetRole: 'VPN gateway', exposure: 'internet-facing', criticality: 'Tier-1', estate: 'bfsi', patchedWithin: '31d',
      entities: [{ type: 'host', value: 'vpn-gw-01', role: 'internet-facing, KEV CVE' }, { type: 'host', value: 'lab-iso-01', role: 'isolated, CVSS 9.8' }],
      logs: [{ source: 'Vuln scan', ts: '2026-12-24T08:00:00Z', text: 'vpn-gw-01: CVE in KEV catalogue, EPSS 0.62, banner confirms vulnerable version, reachable from internet' },
             { source: 'Vuln scan', ts: '2026-12-24T08:00:00Z', text: 'lab-iso-01: CVSS 9.8, no network path from corp or internet, not in KEV' }],
      normal30d: 'vpn-gw-01 is the sole remote-access path for branch staff',
      peerBaseline: 'peer gateways patched last cycle' }),
  },
  {
    id: 'inc-reopen-1', module: 'incidents', batch: 11, seat: 'L2', estate: 'identity', severity: 'High',
    title: 'Closed incident: reopen, keep closed, or escalate?',
    brief: 'Incident closed 6 days ago as "password spray, no success". New evidence: one success + MFA fatigue approval from an unusual ASN 40 minutes after closure, same account, timeline gap 02:00-03:30 with no logs. Conclude from the new-evidence board.',
    teach: 'Reopen decisions need new evidence pinned against the original closure story, with timeline gaps marked UNKNOWN — not vibes, not pride.',
    choices: ['Keep closed — original story stands', 'Reopen and escalate — success + MFA fatigue contradicts closure', 'Close again with a note'],
    record: rec({ id: 'LAB-INC-1', severity: 'High', username: 'k.mehta', role: 'finance analyst', dept: 'Finance',
      entities: [{ type: 'account', value: 'k.mehta', role: 'targeted account' }, { type: 'ip', value: '198.51.100.23', role: 'unusual ASN source' }],
      identity: { accountType: 'user', privilegeLevel: 'standard', authHistory: [
        { ts: '2026-12-18T01:20:00Z', user: 'k.mehta', result: 'failure x38', method: 'password', src: '198.51.100.23', geo: 'unusual ASN' },
        { ts: '2026-12-18T02:40:00Z', user: 'k.mehta', result: 'success', method: 'password+MFA push approved after 6 prompts', src: '198.51.100.23', geo: 'unusual ASN' }],
        sessions: [{ id: 'sess-9', status: 'active 02:40-03:30, logs missing', src: '198.51.100.23', geo: 'unusual ASN', device: 'unknown', trust: 'untrusted', startedAt: '2026-12-18T02:40:00Z' }],
        mfa: { method: 'push', registered: '2025-03-01', events: [{ ts: '2026-12-18T02:38:00Z', method: 'push x6', result: 'approved on 6th' }] }, riskSignals: ['MFA fatigue pattern'] },
      logs: [{ source: 'IdP', ts: '2026-12-18T02:40:00Z', text: 'sign-in success k.mehta from 198.51.100.23 after spray; session logs missing 02:00-03:30' }],
      normal30d: 'k.mehta signs in from HQ ASN, business hours, MFA first-prompt',
      peerBaseline: 'finance peers: no night sign-ins from this ASN' }),
  },
]

export function labsForModule(module: string): ModuleLab[] {
  return MODULE_LABS.filter((l) => l.module === module)
}
export const LAB_MODULES: LabModule[] = [...new Set(MODULE_LABS.map((l) => l.module))]
export function labStandard(module: string): { conclusion: string; standard: string } {
  const key = module === 'detections' ? 'ioa' : module === 'vulns' ? 'vuln' : module
  return MODULE_PROOF_STANDARDS[key] ?? { conclusion: 'evidence-backed conclusion', standard: 'severity-scaled proof gate' }
}

// ---- teaching calculators (pure, client-safe, unit-tested) ----
/** Beacon regularity: 1 = perfectly periodic. Jitter kills the score. */
export function beaconRegularity(intervalsSec: number[]): { mean: number; jitterPct: number; score: number } {
  if (intervalsSec.length < 2) return { mean: intervalsSec[0] ?? 0, jitterPct: 100, score: 0 }
  const mean = intervalsSec.reduce((a, b) => a + b, 0) / intervalsSec.length
  const sd = Math.sqrt(intervalsSec.reduce((a, b) => a + (b - mean) ** 2, 0) / intervalsSec.length)
  const jitterPct = mean === 0 ? 100 : (sd / mean) * 100
  return { mean: Math.round(mean * 10) / 10, jitterPct: Math.round(jitterPct * 10) / 10, score: Math.max(0, Math.min(1, 1 - jitterPct / 50)) }
}
export function shannonEntropy(s: string): number {
  if (!s) return 0
  const freq = new Map<string, number>()
  for (const ch of s) freq.set(ch, (freq.get(ch) ?? 0) + 1)
  let h = 0
  for (const n of freq.values()) { const p = n / s.length; h -= p * Math.log2(p) }
  return Math.round(h * 100) / 100
}
/** DGA-ish label score 0-1 from entropy + length + digit mix. Teaching aid, not a detector. */
export function dnsLabelRisk(label: string): number {
  const clean = label.split('.')[0] ?? ''
  const ent = shannonEntropy(clean)
  const digits = (clean.match(/\d/g) ?? []).length / Math.max(1, clean.length)
  const score = Math.min(1, Math.max(0, (ent - 2.5) / 2) * 0.6 + Math.min(1, clean.length / 16) * 0.25 + digits * 0.15)
  return Math.round(score * 100) / 100
}
/** Honest percent: 0/0 is "no data", never a fake 0%. */
export function honestPercent(done: number, total: number): number | null {
  if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0) return null
  return Math.round((done / total) * 100)
}
export function sigmaMetrics(tp: number, fp: number, fn: number): { precision: number | null; recall: number | null } {
  return { precision: honestPercent(tp, tp + fp), recall: honestPercent(tp, tp + fn) }
}
/** Vuln priority teaching score: KEV + exposure + EPSS beat raw CVSS. */
export function vulnPriority(v: { cvss: number; kev: boolean; epss: number; internetFacing: boolean; criticalityTier: 1 | 2 | 3 }): number {
  const s = v.cvss * 4 + (v.kev ? 30 : 0) + Math.min(1, Math.max(0, v.epss)) * 20 + (v.internetFacing ? 15 : 0) + (4 - v.criticalityTier) * 3
  return Math.round(s * 10) / 10
}
