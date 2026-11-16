// ============================================================
// v61 Phase 2 — INVESTIGATION ENGINE
// Blueprint-from-seed: the shared pure library derives BOTH the public
// alert and the private blueprint (verdict per alert, event graph,
// decoys, coverage map, expected findings) deterministically from
// (scenarioKey, seed). Immutable once persisted. Variants are DATA
// (v60.1), so blueprints generate from the same definitions.
//
// Scope of this module (working core):
//   - SCENARIOS: 5 migrated high-value scenarios (phish→PS→C2,
//     brute-force→success, impossible travel, VPN-geo FP,
//     backup look-alike FP); legacy bundles remain as fallback.
//   - deriveBlueprint(): pure, seed-deterministic, returns the
//     blueprint + the SimEvent world (ground-truth events + decoys).
//   - Query layer over SimEvent: time range, field filters, count-by,
//     head, bounded results, query errors, REAL empty results.
//   - Coverage states: available | partial | delayed | retention
//     expired | not configured | source down — an empty result never
//     explains why; `coverage()` reports truthfully.
//   - Evidence repository: collect() turns query results into evidence
//     with integrity hash + custody log; escalations cite collected
//     ids only.
//   - Tier RBAC: per-tier tool permissions; handoff gates (L1 ticket,
//     L2 brief) validated, never auto-filled.
//   - Evidence-gated grading: verdict credit requires relevant
//     evidence; lucky guesses score "unsupported"; confidence
//     calibration scored.
//   - Copilot hint ladder: what to ask → which source → method outline.
// ============================================================
import { createHash } from 'crypto'
import { mulberry32 } from '../shared/ids'

export type Tier = 'L1' | 'L2' | 'L3'
export type CoverageState = 'available' | 'partial' | 'delayed' | 'retention-expired' | 'not-configured' | 'source-down'

// ------------------------------------------------------------
// Scenarios — 5 migrated high-value blueprints
// ------------------------------------------------------------

export interface ScenarioStage {
  key: string
  label: string
  /** the alert the analyst sees at this stage (template key) */
  templateKey: string
  /** verdict: what really happened at this stage */
  verdict: 'attack' | 'benign' | 'false-positive'
  /** event sources that carry the stage's ground-truth events */
  sources: string[]
  /** the defensible indicator a correct investigation must find */
  expectedFinding: string
}

export interface ScenarioDef {
  key: string
  label: string
  difficulty: 'Training' | 'Standard' | 'Realistic' | 'Interview'
  stages: ScenarioStage[]
  /** decoy streams: plausible-but-unrelated activity seeded per scenario */
  decoyStreams: Array<{ source: string; why: string }>
  /** coverage map: which sources are available/partial/etc for THIS scenario */
  coverage: Partial<Record<string, CoverageState>>
  /** canonical verdict of the whole case */
  finalVerdict: 'escalate-incident' | 'close-benign' | 'close-false-positive'
}

export const SCENARIOS: ScenarioDef[] = [
  {
    key: 'phish-to-c2', label: 'Phishing → PowerShell → C2', difficulty: 'Standard',
    stages: [
      { key: 'phish', label: 'Phishing email delivered', templateKey: 'phishing-attachment', verdict: 'attack', sources: ['email'], expectedFinding: 'sandbox verdict: macro downloads payload from external host' },
      { key: 'click', label: 'User clicked / macro ran', templateKey: 'edr-office-script-child', verdict: 'attack', sources: ['edr', 'proxy'], expectedFinding: 'WINWORD.EXE → wscript/powershell child + egress to payload URL' },
      { key: 'exec', label: 'Loader executed on endpoint', templateKey: 'edr-encoded-powershell', verdict: 'attack', sources: ['edr'], expectedFinding: 'encoded command decodes to IEX DownloadString; beacon egress' },
      { key: 'c2', label: 'C2 beacon established', templateKey: 'c2-beacon', verdict: 'attack', sources: ['ndr', 'dns'], expectedFinding: 'periodic beacon with jitter to one external IP; DGA DNS lookups' },
    ],
    decoyStreams: [
      { source: 'iam', why: 'unrelated VPN reconnect storm (real-looking noise)' },
      { source: 'proxy', why: 'marketing newsletter clicks from other users' },
    ],
    coverage: { email: 'available', edr: 'available', proxy: 'available', ndr: 'available', dns: 'partial', badge: 'not-configured' },
    finalVerdict: 'escalate-incident',
  },
  {
    key: 'brute-success', label: 'Brute force → successful compromise', difficulty: 'Standard',
    stages: [
      { key: 'brute', label: 'SSH brute force begins', templateKey: 'ssh-bruteforce', verdict: 'attack', sources: ['siem'], expectedFinding: '500+ failed auths, then ONE success — the pivot moment' },
      { key: 'foothold', label: 'First successful login', templateKey: 'impossible-travel', verdict: 'attack', sources: ['iam', 'siem'], expectedFinding: 'success event from the brute source IP minutes later' },
      { key: 'persist', label: 'Attacker establishes persistence', templateKey: 'edr-runkey-persistence', verdict: 'attack', sources: ['edr'], expectedFinding: 'new authorized_keys entry + cron job on the host' },
    ],
    decoyStreams: [
      { source: 'siem', why: 'a separate port-scan alert against a different host' },
      { source: 'dns', why: 'printer firmware check-in noise' },
    ],
    coverage: { siem: 'available', iam: 'delayed', edr: 'available', ndr: 'not-configured', dns: 'available' },
    finalVerdict: 'escalate-incident',
  },
  {
    key: 'impossible-travel', label: 'Impossible travel sign-in', difficulty: 'Training',
    stages: [
      { key: 'signin', label: 'Sign-in from new country', templateKey: 'impossible-travel', verdict: 'attack', sources: ['iam'], expectedFinding: 'two sign-ins 40 minutes apart from countries 8000km away' },
      { key: 'follow', label: 'Follow-on mailbox activity', templateKey: 'mailbox-forward-rule', verdict: 'attack', sources: ['email'], expectedFinding: 'inbox rule forwarding payment-keyword mail externally' },
    ],
    decoyStreams: [
      { source: 'iam', why: 'executive travel sign-in (calendar-matched benign twin)' },
    ],
    coverage: { iam: 'available', email: 'available', edr: 'not-configured', proxy: 'available' },
    finalVerdict: 'escalate-incident',
  },
  {
    key: 'vpn-geo-fp', label: 'VPN geo change (benign)', difficulty: 'Training',
    stages: [
      { key: 'geo', label: 'VPN sign-in from unexpected country', templateKey: 'vpn-geo-change', verdict: 'benign', sources: ['iam'], expectedFinding: 'ISP of the egress matches the user known home ISP; helpdesk ticket predates' },
    ],
    decoyStreams: [
      { source: 'iam', why: 'an actual impossible-travel pattern for a DIFFERENT user (the contrast pair)' },
    ],
    coverage: { iam: 'available', email: 'available', edr: 'not-configured' },
    finalVerdict: 'close-benign',
  },
  {
    key: 'backup-lookalike-fp', label: 'Backup job look-alike (false positive)', difficulty: 'Standard',
    stages: [
      { key: 'bulk', label: 'Mass file access looks like exfiltration', templateKey: 'insider-usb', verdict: 'false-positive', sources: ['edr', 'siem'], expectedFinding: 'the acting process is the signed backup agent; job id matches console history' },
    ],
    decoyStreams: [
      { source: 'edr', why: 'a genuine USB copy event on another host (the malicious twin)' },
    ],
    coverage: { edr: 'available', siem: 'available', dlp: 'retention-expired', proxy: 'available' },
    finalVerdict: 'close-false-positive',
  },
  // v70 — the advanced tiers. Realistic: multi-source, degraded coverage,
  // attack stages AND a benign twin stage — the analyst must separate a
  // real intrusion from look-alike noise and still escalate with evidence.
  {
    key: 'aad-oauth-abuse', label: 'OAuth consent phishing → mailbox raid', difficulty: 'Realistic',
    stages: [
      { key: 'phish', label: 'Consent phishing email delivered', templateKey: 'phishing-attachment', verdict: 'attack', sources: ['email'], expectedFinding: 'OAuth app consent link to an unverified publisher domain in the mail body' },
      { key: 'consent', label: 'User granted OAuth app consent', templateKey: 'impossible-travel', verdict: 'attack', sources: ['iam'], expectedFinding: 'admin consent event for app "MailReader Pro" with Mail.ReadWrite + lateral-scope grant' },
      { key: 'sweep', label: 'App swept mailboxes for payment keywords', templateKey: 'mailbox-forward-rule', verdict: 'attack', sources: ['email', 'proxy'], expectedFinding: 'Mail.Read API volume spike from the app; searches for invoice/payment keywords' },
      { key: 'exfil', label: 'Data exfiltration via app webhook', templateKey: 'net-data-staging', verdict: 'attack', sources: ['proxy', 'ndr'], expectedFinding: 'outbound POSTs to the app publisher webhook carrying message bodies' },
      { key: 'decoy-bulk', label: 'Legit bulk mailing looks like the exfil', templateKey: 'insider-usb', verdict: 'benign', sources: ['siem'], expectedFinding: 'the bulk sender is the verified corporate newsletter service (benign twin)' },
    ],
    decoyStreams: [
      { source: 'iam', why: 'unrelated MFA rollout causing consent-prompt noise for OTHER users' },
      { source: 'proxy', why: 'marketing SaaS making similar POST volume (looks like exfil at a glance)' },
      { source: 'dns', why: 'a sanctioned migration tool generating look-alike admin events' },
    ],
    coverage: { email: 'available', iam: 'partial', proxy: 'available', edr: 'not-configured', ndr: 'delayed', dns: 'available', siem: 'available' },
    finalVerdict: 'escalate-incident',
  },
  // Interview: one benign core with a malicious decoy — the defensible
  // answer is to CLOSE, not escalate. Tiered pressure: no hints, graded
  // calibration. Modeled on senior-analyst screening questions.
  {
    key: 'cloud-key-fp', label: 'Cloud API key rotation look-alike (benign)', difficulty: 'Interview',
    stages: [
      { key: 'rotate', label: 'New cloud API key created at 02:14', templateKey: 'net-data-staging', verdict: 'benign', sources: ['siem', 'iam'], expectedFinding: 'key creation by the sanctioned rotation pipeline; ticket references the change record' },
      { key: 'use', label: 'Key used from a build runner minutes later', templateKey: 'c2-beacon', verdict: 'benign', sources: ['siem'], expectedFinding: 'usage from the CI runner subnet matches the rotation playbook; no egress outside sanctioned ranges' },
      { key: 'trap', label: 'Look-alike key activity from a developer laptop', templateKey: 'impossible-travel', verdict: 'benign', sources: ['iam'], expectedFinding: 'the laptop event is a read-only API probe under the same change ticket — benign twin' },
    ],
    decoyStreams: [
      { source: 'iam', why: 'a REAL compromised-key pattern for a different account (the contrast pair)' },
      { source: 'proxy', why: 'late-night data-pull alerts from an unrelated analytics export' },
    ],
    coverage: { siem: 'available', iam: 'available', proxy: 'available', edr: 'not-configured', ndr: 'not-configured' },
    finalVerdict: 'close-benign',
  },
]

export function scenarioFor(key: string): ScenarioDef | undefined {
  return SCENARIOS.find((s) => s.key === key)
}

// ------------------------------------------------------------
// Blueprint — deterministic from (scenarioKey, seed)
// ------------------------------------------------------------

export interface BlueprintDecoy {
  id: string
  source: string
  why: string
  /** the tempting-but-wrong conclusion the decoy invites */
  trap: string
}

export interface Blueprint {
  scenarioKey: string
  seed: number
  /** verdict per stage — the private truth */
  stageVerdicts: Array<{ stage: string; verdict: string; finding: string; sources: string[] }>
  /** event graph: which world-events belong to which stage */
  eventGraph: Array<{ stage: string; source: string; eventKeys: string[] }>
  decoys: BlueprintDecoy[]
  coverage: Record<string, CoverageState>
  expectedFindings: Array<{ stage: string; finding: string; sources: string[] }>
  finalVerdict: string
  /** entities pinned by the seed (consistent across the world) */
  entities: { host: string; user: string; extIP: string; domain: string }
}

/** Deterministic entity pool (fixed, fictional) — the rng picks by seed. */
const ENTITY_POOL = {
  hosts: ['fin-ws-14', 'hr-ws-03', 'eng-ws-22', 'sales-ws-08', 'exec-ws-01'],
  users: ['j.chen', 'm.patel', 's.okafor', 'l.novak', 'a.garcia'],
  extIPs: ['203.0.113.66', '198.51.100.23', '203.0.113.140', '192.0.2.77'],
  domains: ['cdn-metrics.example', 'update-svc.example', 'mail-relay.example'],
}

/** Derive the blueprint (private truth) purely from (scenarioKey, seed). */
export function deriveBlueprint(scenarioKey: string, seed: number): Blueprint | null {
  const sc = scenarioFor(scenarioKey)
  if (!sc) return null
  const rng = mulberry32(seed >>> 0 || 1)
  const pick = <T>(arr: T[]): T => arr[Math.floor(rng.next() * arr.length)] ?? arr[0]
  const entities = {
    host: pick(ENTITY_POOL.hosts),
    user: pick(ENTITY_POOL.users),
    extIP: pick(ENTITY_POOL.extIPs),
    domain: pick(ENTITY_POOL.domains),
  }
  const stageVerdicts = sc.stages.map((st) => ({
    stage: st.key, verdict: st.verdict, finding: st.expectedFinding, sources: st.sources,
  }))
  const eventGraph = sc.stages.map((st) => ({
    stage: st.key,
    source: st.sources[0] ?? 'siem',
    eventKeys: [`${st.key}:main`, `${st.key}:support`],
  }))
  const decoys = sc.decoyStreams.map((d, i) => ({
    id: `decoy-${i + 1}`, source: d.source, why: d.why,
    trap: d.source === 'iam' ? 'an unrelated sign-in anomaly reads as the incident' : 'unrelated bulk/mass activity reads as the attack',
  }))
  return {
    scenarioKey, seed,
    stageVerdicts, eventGraph, decoys,
    coverage: sc.coverage as Record<string, CoverageState>,
    expectedFindings: stageVerdicts.map(({ stage, finding, sources }) => ({ stage, finding, sources })),
    finalVerdict: sc.finalVerdict,
    entities,
  }
}

// ------------------------------------------------------------
// SimEvent world generation (ground truth + decoys) from the blueprint
// ------------------------------------------------------------

export interface SimWorldEvent {
  key: string
  tsOffsetSec: number // relative to case open (T0)
  source: string
  host?: string
  user?: string
  ip?: string
  fields: Record<string, string | number | boolean>
  isDecoy: boolean
  /** which stage this event proves (ground-truth events only) */
  stage?: string
}

const DECOY_TEMPLATES: Record<string, Array<(e: Blueprint['entities'], ts: number) => SimWorldEvent>> = {
  iam: [(e, ts) => ({
    key: 'decoy-iam-1', tsOffsetSec: ts, source: 'iam', user: e.user, ip: '198.51.100.200',
    fields: { event: 'vpn_reconnect', country: 'DE', device: 'known (corporate MDM)' }, isDecoy: true,
  })],
  siem: [(e, ts) => ({
    key: 'decoy-siem-1', tsOffsetSec: ts, source: 'siem', host: 'web-prod-02', ip: '203.0.113.9',
    fields: { event: 'port_scan', ports: 44, target: 'unrelated host' }, isDecoy: true,
  })],
  proxy: [(e, ts) => ({
    key: 'decoy-proxy-1', tsOffsetSec: ts, source: 'proxy', user: 'm.patel',
    fields: { url: 'newsletter.example/click', category: 'marketing' }, isDecoy: true,
  })],
  dns: [(e, ts) => ({
    key: 'decoy-dns-1', tsOffsetSec: ts, source: 'dns', host: 'printer-2f',
    fields: { qname: 'firmware.vendor-printers.example', answer: '203.0.113.50' }, isDecoy: true,
  })],
  edr: [(e, ts) => ({
    key: 'decoy-edr-1', tsOffsetSec: ts, source: 'edr', host: 'hr-ws-03',
    fields: { event: 'usb_copy', files: 214, device: 'USB mass storage' }, isDecoy: true,
  })],
  email: [(e, ts) => ({
    key: 'decoy-email-1', tsOffsetSec: ts, source: 'email', user: 's.okafor',
    fields: { from: 'newsletter@tech-weekly.example', subject: 'This week in tech' }, isDecoy: true,
  })],
}

/** The ground-truth event bodies per (stage, source) — the evidence a
 *  correct investigation must surface. Data-only, per scenario stage. */
function stageEvents(sc: ScenarioDef, bp: Blueprint): SimWorldEvent[] {
  const out: SimWorldEvent[] = []
  let t = -3600 // T0 minus an hour: the story predates detection
  for (const st of sc.stages) {
    t += 300 + Math.floor((bp.seed % 7) * 60)
    for (const src of st.sources) {
      out.push({
        key: `${st.key}:main`, tsOffsetSec: t, source: src,
        host: bp.entities.host, user: bp.entities.user, ip: bp.entities.extIP,
        // v67: `__`-prefixed — the public query/KQL projections strip fields
        // by that prefix. Plain-named grading keys (expectedFinding) reached
        // the client pre-verdict and made the one-shot reveal meaningless.
        fields: {
          __stage: st.key, __finding: st.expectedFinding,
          event: `${st.key}-main-event`,
        },
        isDecoy: false, stage: st.key,
      })
      out.push({
        key: `${st.key}:support`, tsOffsetSec: t + 60, source: src,
        host: bp.entities.host, user: bp.entities.user, ip: bp.entities.extIP,
        fields: { __stage: st.key, event: `${st.key}-supporting-detail`, __detail: st.expectedFinding },
        isDecoy: false, stage: st.key,
      })
    }
  }
  return out
}

/** Build the full simulated world (ground truth + decoys) from a blueprint. */
export function deriveWorld(scenarioKey: string, seed: number): SimWorldEvent[] | null {
  const sc = scenarioFor(scenarioKey)
  const bp = deriveBlueprint(scenarioKey, seed)
  if (!sc || !bp) return null
  const rng = mulberry32((seed ^ 0x5eed) >>> 0 || 2)
  const world = stageEvents(sc, bp)
  for (const d of sc.decoyStreams) {
    const mk = (DECOY_TEMPLATES[d.source] ?? [])[0]
    if (mk) world.push(mk(bp.entities, -1800 - Math.floor(rng.next() * 3600)))
  }
  world.sort((a, b) => a.tsOffsetSec - b.tsOffsetSec)
  return world
}

// ------------------------------------------------------------
// Query layer — bounded, honest about errors and empties
// ------------------------------------------------------------

export interface QueryOptions {
  source?: string
  fromSec?: number // relative window start
  toSec?: number
  where?: Record<string, string> // field equality filters
  countBy?: string // group-by field
  head?: number
  limit?: number
}

export interface QueryResult {
  ok: true
  rows: Array<SimWorldEvent & { id: string }>
  total: number
  truncated: boolean
  countBy?: Array<{ value: string; count: number }>
  /** TRUE emptiness is honest: a hint never explains why it is empty */
  emptyReason?: 'none-matched' | 'coverage'
}

export interface QueryError {
  ok: false
  error: string // human-readable; never leaks the blueprint
}

export const QUERY_MAX_ROWS = 200

/** Run a bounded query over the world. Pure. */
export function queryWorld(world: SimWorldEvent[], opts: QueryOptions, coverage: Record<string, CoverageState>): QueryResult | QueryError {
  const limit = Math.min(Math.max(1, opts.limit ?? 50), QUERY_MAX_ROWS)
  if (opts.source && coverage[opts.source] === 'not-configured') {
    return { ok: false, error: `source "${opts.source}" is not configured for this environment` }
  }
  let rows = world
  if (opts.source) rows = rows.filter((e) => e.source === opts.source)
  if (typeof opts.fromSec === 'number') rows = rows.filter((e) => e.tsOffsetSec >= opts.fromSec!)
  if (typeof opts.toSec === 'number') rows = rows.filter((e) => e.tsOffsetSec <= opts.toSec!)
  if (opts.where) {
    for (const [k, v] of Object.entries(opts.where)) {
      rows = rows.filter((e) => String(e.fields[k] ?? ((e as unknown as Record<string, unknown>)[k]) ?? '') === v)
    }
  }
  const total = rows.length
  if (opts.countBy) {
    const groups = new Map<string, number>()
    for (const r of rows) {
      const val = String(r.fields[opts.countBy] ?? ((r as unknown as Record<string, unknown>)[opts.countBy]) ?? '—')
      groups.set(val, (groups.get(val) ?? 0) + 1)
    }
    return {
      ok: true, rows: [], total,
      truncated: false,
      countBy: [...groups.entries()].map(([value, count]) => ({ value, count })),
    }
  }
  const ordered = opts.head ? rows.slice(0, opts.head) : rows
  const shown = ordered.slice(0, limit)
  return {
    ok: true,
    rows: shown.map((r, i) => ({ ...r, id: `ev-${r.key}-${i}` })),
    total,
    truncated: total > shown.length,
    emptyReason: total === 0 ? (opts.source && coverage[opts.source] === 'source-down' ? 'coverage' : 'none-matched') : undefined,
  }
}

/** Report the coverage state of a source — truthfully. */
export function coverageOf(coverage: Record<string, CoverageState>, source: string): CoverageState {
  return coverage[source] ?? 'not-configured'
}

// ------------------------------------------------------------
// Evidence repository
// ------------------------------------------------------------

export interface CollectedEvidence {
  id: string
  caseId: string
  label: string
  source: string
  query: string
  eventIds: string[]
  collectedBy: Tier
  integrityHash: string
  classification: string
  confidence: string
  custody: Array<{ at: string; by: string; action: string }>
}

export function integrityHashFor(eventIds: string[], payloadSig: string): string {
  return createHash('sha256').update(eventIds.join('|') + '::' + payloadSig).digest('hex').slice(0, 32)
}

/** collect(): query rows become evidence ONLY through this call. */
export function collectEvidence(input: {
  caseId: string
  label: string
  source: string
  query: string
  rows: Array<{ id: string }>
  tier: Tier
  classification?: string
  confidence?: string
}): CollectedEvidence {
  const eventIds = input.rows.map((r) => r.id)
  const now = new Date().toISOString()
  return {
    id: `evd-${createHash('sha1').update(input.caseId + input.label + now + eventIds.join(',')).digest('hex').slice(0, 12)}`,
    caseId: input.caseId,
    label: input.label,
    source: input.source,
    query: input.query,
    eventIds,
    collectedBy: input.tier,
    integrityHash: integrityHashFor(eventIds, input.query),
    classification: input.classification ?? 'internal',
    confidence: input.confidence ?? 'medium',
    custody: [{ at: now, by: input.tier, action: 'collected' }],
  }
}

// ------------------------------------------------------------
// Tier RBAC + handoff gates
// ------------------------------------------------------------

export type Tool = 'query' | 'evidence-collect' | 'isolate-host' | 'block-ip' | 'reset-account' | 'handoff-l2' | 'handoff-l3' | 'close-case'

const TIER_TOOLS: Record<Tier, Tool[]> = {
  L1: ['query', 'evidence-collect', 'block-ip', 'handoff-l2'],
  L2: ['query', 'evidence-collect', 'block-ip', 'isolate-host', 'reset-account', 'handoff-l2', 'handoff-l3', 'close-case'],
  L3: ['query', 'evidence-collect', 'isolate-host', 'reset-account', 'block-ip', 'close-case'],
}

export function tierCan(tier: Tier, tool: Tool): boolean {
  return TIER_TOOLS[tier]?.includes(tool) ?? false
}

export interface HandoffInput {
  fromTier: Tier
  toTier: Tier
  ticket?: string
  brief?: string
}

export interface HandoffValidation {
  ok: boolean
  errors: string[] // missing/inconsistent fields — reported, never filled
}

/** Handoff gates: L1→L2 requires a ticket; →L3 requires a brief with
 *  evidence citations. Validates without writing anything for the analyst. */
export function validateHandoff(h: HandoffInput, evidenceIds: string[]): HandoffValidation {
  const errors: string[] = []
  if (h.fromTier === 'L1' && h.toTier === 'L2') {
    if (!h.ticket || h.ticket.trim().length < 3) errors.push('L1 → L2 handoff requires a ticket reference')
  }
  if (h.toTier === 'L3') {
    if (!h.brief || h.brief.trim().length < 30) errors.push('L3 handoff requires an investigation brief (30+ chars)')
    if (evidenceIds.length === 0) errors.push('L3 handoff must cite collected evidence ids')
  }
  const order: Tier[] = ['L1', 'L2', 'L3']
  if (order.indexOf(h.toTier) <= order.indexOf(h.fromTier)) errors.push('handoff must move to a higher tier')
  return { ok: errors.length === 0, errors }
}

// ------------------------------------------------------------
// Correlation + timeline (analyst-authored, graded vs hidden canonical)
// ------------------------------------------------------------

export interface AnalystLink {
  fromStage: string // alert id or evidence id
  toStage: string
  rationale: string
}

export type LinkVerdict = 'supported' | 'unsupported' | 'contradicted'

/** Grade an analyst's correlation link against the blueprint graph. */
export function gradeLink(link: AnalystLink, bp: Blueprint): { verdict: LinkVerdict; note: string } {
  const graphKeys = new Set(bp.eventGraph.flatMap((g) => g.eventKeys))
  const fromOk = graphKeys.has(link.fromStage)
  const toOk = graphKeys.has(link.toStage)
  if (fromOk && toOk) return { verdict: 'supported', note: 'both endpoints exist in the scenario event graph' }
  if (fromOk || toOk) return { verdict: 'unsupported', note: 'one endpoint is not part of this scenario — the link cannot be defended' }
  return { verdict: 'contradicted', note: 'neither endpoint belongs to the scenario graph' }
}

// ------------------------------------------------------------
// Evidence-gated grading
// ------------------------------------------------------------

export interface VerdictSubmission {
  verdict: string // analyst final call
  confidence: number // 0-100
  citedEvidenceIds: string[]
  rationale: string
}

export interface GradeResult {
  kind: 'verdict' | 'confidence-calibration'
  earned: number
  max: number
  detail: string
  /** verdict credit requires RELEVANT evidence; lucky guesses are marked */
  supported: boolean
}

/** Does the case's collected evidence contain a ground-truth stage event? */
function evidenceSupports(evidence: CollectedEvidence[], bp: Blueprint): boolean {
  const truthStages = new Set(bp.stageVerdicts.map((s) => s.stage))
  for (const e of evidence) {
    if (e.eventIds.some((id) => [...truthStages].some((st) => id.includes(`${st}:`)))) return true
  }
  return false
}

/** Grade a verdict submission against the blueprint. */
export function gradeVerdict(sub: VerdictSubmission, bp: Blueprint, evidence: CollectedEvidence[]): GradeResult[] {
  const out: GradeResult[] = []
  const correct = sub.verdict === bp.finalVerdict
  const supported = evidenceSupports(evidence, bp)
  if (correct && supported) {
    out.push({ kind: 'verdict', earned: 60, max: 60, detail: 'correct verdict, backed by scenario evidence', supported: true })
  } else if (correct && !supported) {
    out.push({ kind: 'verdict', earned: 25, max: 60, detail: 'correct verdict but UNSUPPORTED — no collected evidence grounds it (lucky guess)', supported: false })
  } else {
    out.push({ kind: 'verdict', earned: 0, max: 60, detail: `verdict does not match the scenario outcome (${sub.verdict})`, supported: false })
  }
  // confidence calibration: right & sure or wrong & unsure score; wrong & sure penalized
  const conf = Math.max(0, Math.min(100, sub.confidence))
  if (correct) {
    const earned = Math.round(30 * (conf / 100))
    out.push({ kind: 'confidence-calibration', earned, max: 30, detail: `correct call at ${conf}% confidence`, supported: true })
  } else {
    const earned = Math.round(30 * (1 - conf / 100))
    out.push({ kind: 'confidence-calibration', earned, max: 30, detail: `wrong call — hedged confidence ${conf}% limited the loss`, supported: false })
  }
  return out
}

// ------------------------------------------------------------
// Copilot hint ladder — server-side, authorized view only
// ------------------------------------------------------------

export interface HintStep {
  level: 1 | 2 | 3
  hint: string // 1: what to ask; 2: which source; 3: method outline
}

export function hintLadder(scenarioKey: string, stageKey: string, level: 1 | 2 | 3): HintStep | null {
  const sc = scenarioFor(scenarioKey)
  const st = sc?.stages.find((s) => s.key === stageKey)
  if (!sc || !st) return null
  if (level === 1) return { level, hint: `Ask: what happened on the affected asset in the window BEFORE the alert fired?` }
  if (level === 2) return { level, hint: `Source: query the ${st.sources.join(' and ')} log for the entities named in the alert.` }
  return { level, hint: `Method: run a time-boxed query over ${st.sources[0]} filtered to the alert's host/user, then collect the rows that show the ${st.label.toLowerCase()} — the ${st.expectedFinding.split(';')[0]} is the defensible indicator.` }
}
