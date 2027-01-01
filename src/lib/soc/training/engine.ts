// ============================================================
// CyberRange SOC — Training engine (v13)
// Scenario instances, alert generation from the template library,
// decision flow, skill-based assessment, readiness assessment,
// recommendations and Prisma persistence. Server-only.
// ============================================================

import { db } from '@/lib/db'
import type { PlatformAlert } from '@/lib/soc/store'
import { ingestAlert, getAlertRaw, getAlertsByChain } from '@/lib/soc/store'
import { ALERT_TEMPLATES, CHAINS, buildAlert, TEMPLATE_VERSION, type AlertTemplate } from '@/lib/soc/shared/templates'
import { metaForKey } from '@/lib/soc/shared/evidence'
import {
  pick, rr, hex, setSeed, clearSeed, EXTERNAL_IPS, INTERNAL_IPS, WORKSTATIONS, USERNAMES, MALICIOUS_DOMAINS,
  type ChainContext,
} from '@/lib/soc/shared/ids'
import type {
  AnalystLevel, DecisionDef, DecisionDTO, LearningMode, NextRecommendation,
  ScenarioInstance, ScenarioReport, ScenarioLength, ScenarioSpecDTO, SkillId,
  SkillScore, TrainingSelection, LevelReadiness, ReadinessLine, AttemptSummary,
} from './types'
import { LEVELS, TRAINING_CATEGORIES, difficultySpec, skillName } from './types'
import { compileScript, gradeDecision, toDecisionDTO, calibrationOf, type CompiledSet } from './decisions'
import { grantTrainingRewards, completeLab } from '@/lib/soc/store'
import { dayNumberOf, recordTechnique, recordCalibration } from '@/lib/soc/insights'
import { coverageForTechnique } from '@/lib/soc/ioa'

/* ---------------- catalog ---------------- */

// single source of truth for level suitability lives in shared/level-fit.ts
// (also used by buildAlert to stamp `levels` on every generated alert)
import { LEVEL_FIT as LEVEL_FIT_MAP, levelsForKey } from '@/lib/soc/shared/level-fit'
const LEVEL_FIT = LEVEL_FIT_MAP as Record<string, AnalystLevel[]>

// v214: the chain tier map + template→category mapping moved to the
// DB-FREE catalog-summary module (the training route serves the cached
// catalogue summary without importing this engine — cold-start diet);
// re-exported here so existing consumers (daily.ts, engine internals)
// keep their import surface.
import { CHAIN_FIT, categoriesForTemplate } from './catalog-summary'
export { CHAIN_FIT }

/* ---------------- synthetic correlation peers (v15) ----------------
 * The tier complaint this fixes: practicing an ISOLATED alert at L2/L3
 * used to compile correlation/scoping decisions with nothing to correlate
 * — related-select was skipped, scope collapsed to the primary's own
 * entities, and L2 felt like "L1 with extra steps". Now L2/L3 practice on
 * a single alert synthesizes a small correlated activity cluster that
 * shares the primary's host / user / attacker infrastructure, so the
 * correlation tier always has REAL correlation targets. L3 additionally
 * gets one BENIGN lookalike that shares the assets but NOT the
 * infrastructure (no chainId) — selecting it as campaign-related costs
 * points, which is exactly the precision lesson L3 must learn.        */

// attack-story adjacency: templates that plausibly continue or accompany
// the same intrusion on the same assets (values must be TEMPLATE keys;
// chain keys are filtered out automatically by templateByKey)
const PEER_ADJACENCY: Record<string, string[]> = {
  'malware-dropper': ['suspicious-powershell', 'c2-beacon', 'persistence-sched-task'],
  'suspicious-powershell': ['c2-beacon', 'registry-autorun', 'lateral-wmi'],
  'c2-beacon': ['dns-tunneling', 'lateral-psexec', 'data-exfil'],
  'dns-tunneling': ['c2-beacon', 'data-exfil', 'dga-callback'],
  'lateral-psexec': ['kerberoasting', 'data-exfil', 'priv-esc'],
  'lateral-wmi': ['kerberoasting', 'c2-beacon', 'priv-esc'],
  'priv-esc': ['lateral-psexec', 'c2-beacon'],
  'container-escape': ['priv-esc', 'c2-beacon'],
  'phishing-attachment': ['malware-dropper', 'c2-beacon'],
  'phishing-url-click': ['malware-dropper', 'oauth-abuse'],
  'phish-campaign': ['phishing-url-click', 'malware-dropper'],
  'email-spoofing': ['phishing-url-click', 'bec'],
  'bec': ['email-spoofing', 'oauth-abuse'],
  'password-spray': ['mfa-fatigue', 'vpn-takeover', 'impossible-travel'],
  'mfa-fatigue': ['impossible-travel', 'oauth-abuse'],
  'impossible-travel': ['mfa-fatigue', 'cloud-suspicious-login', 'oauth-abuse'],
  'vpn-takeover': ['impossible-travel', 'lateral-psexec'],
  'vpn-geo-change': ['impossible-travel', 'mfa-fatigue'],
  'data-exfil': ['dns-tunneling', 'fw-exfil-volume', 'public-storage'],
  'fw-exfil-volume': ['data-exfil', 'dns-tunneling'],
  'public-storage': ['data-exfil', 'insider-usb'],
  'insider-usb': ['public-storage', 'mass-download'],
  'mass-download': ['insider-usb', 'public-storage'],
  'backup-exfil-lookalike': ['mass-download', 'data-exfil'],
  'oauth-abuse': ['cloud-suspicious-login', 'cloud-key'],
  'cloud-suspicious-login': ['oauth-abuse', 'cloud-key'],
  'cloud-key': ['public-storage', 'data-exfil'],
  'kerberoasting': ['lateral-psexec', 'priv-esc', 'rogue-account'],
  'rogue-account': ['insider-privilege', 'kerberoasting'],
  'insider-privilege': ['rogue-account', 'mass-download'],
  'registry-autorun': ['persistence-sched-task', 'c2-beacon'],
  'persistence-sched-task': ['c2-beacon', 'lateral-wmi'],
  'service-install': ['lateral-psexec', 'persistence-sched-task'],
  'smb-worm': ['malware-outbreak', 'lateral-psexec'],
  'malware-outbreak': ['smb-worm', 'c2-beacon'],
  'ransomware': ['lateral-psexec', 'data-exfil', 'log-cleared'],
  'log-cleared': ['ransomware', 'log-gap'],
  'log-gap': ['log-cleared', 'smb-worm'],
  'dga-callback': ['c2-beacon', 'dns-tunneling'],
  'nonstd-port': ['c2-beacon', 'dns-tunneling'],
  'rdp-unusual-source': ['lateral-psexec', 'kerberoasting'],
  'supply-chain': ['suspicious-powershell', 'c2-beacon'],
  'sqli': ['nonstd-port', 'data-exfil'],
  'xss': ['sqli', 'nonstd-port'],
  'api-abuse': ['sqli', 'data-exfil'],
  'ssh-bruteforce': ['nonstd-port', 'lateral-psexec'],
  'port-scan': ['ssh-bruteforce', 'sqli'],
  'cryptojacking': ['nonstd-port', 'c2-beacon'],
  'av-disabled': ['malware-dropper', 'registry-autorun'],
  'ti-domain-hit': ['c2-beacon', 'dga-callback'],
  'ti-ip-match': ['c2-beacon', 'nonstd-port'],
  'ddos': ['nonstd-port', 'port-scan'],
  'pentest': ['port-scan', 'password-spray'],
  'batch-logins': ['password-spray', 'impossible-travel'],
  'new-hire-anomaly': ['mass-download', 'insider-usb'],
  'admin-psexec-legit': ['software-update-powershell', 'lateral-wmi'],
  'software-update-powershell': ['admin-psexec-legit', 'suspicious-powershell'],
  'authorized-scan': ['port-scan', 'sqli'],
  'marketing-blast': ['email-spoofing', 'phishing-url-click'],
  'saas-oauth-approved': ['oauth-abuse', 'cloud-suspicious-login'],
  'devtools-api-testing': ['api-abuse', 'sqli'],
  // v16 playbook-completion peers (adjacent activity in the same intrusion)
  'fw-block-flood': ['port-scan', 'ssh-bruteforce', 'nonstd-port'],
  'file-download-execute': ['malware-dropper', 'c2-beacon', 'registry-autorun'],
  'scheduled-egress-lookalike': ['c2-beacon', 'nonstd-port'],
  'offhours-admin-session': ['impossible-travel', 'lateral-wmi', 'rdp-unusual-source'],
  'av-quarantine': ['malware-dropper', 'phishing-attachment', 'file-download-execute'],
}

// authorized-activity templates that make credible "same assets, benign
// story" lookalikes for the L3 precision trap (never chained)
const BENIGN_LOOKALIKE_KEYS = [
  'admin-psexec-legit', 'software-update-powershell', 'authorized-scan', 'batch-logins',
  'backup-exfil-lookalike', 'marketing-blast', 'saas-oauth-approved', 'devtools-api-testing',
  'pentest', 'new-hire-anomaly', 'scheduled-egress-lookalike', 'offhours-admin-session',
]

const PRIVATE_IP = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|127\.|169\.254\.)/

/** Rebuild a ChainContext from a live alert so synthesized peers share its
 *  victim (host/user) and attacker infrastructure (extIP/domain). */
function ctxFromAlert(a: PlatformAlert): ChainContext {
  const ext = a.srcIP && !PRIVATE_IP.test(a.srcIP) ? a.srcIP
    : a.dstIP && !PRIVATE_IP.test(a.dstIP) ? a.dstIP : pick(EXTERNAL_IPS)
  const int = a.dstIP && PRIVATE_IP.test(a.dstIP) ? a.dstIP
    : a.srcIP && PRIVATE_IP.test(a.srcIP) ? a.srcIP : pick(INTERNAL_IPS)
  const domain = a.rawLog.match(/(?:hxxp:\/\/|https?:\/\/|qname="|ssl_cn:")([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/i)?.[1] ?? pick(MALICIOUS_DOMAINS)
  const user = a.username && !/^\d+ accounts/.test(a.username) ? a.username : pick(USERNAMES)
  return { extIP: ext, intIP: int, host: a.hostname || pick(WORKSTATIONS), user, domain }
}

function synthesizePeers(primary: PlatformAlert, level: 'L2' | 'L3', tplKey: string | undefined): { chain: PlatformAlert[]; benignDecoy?: PlatformAlert } {
  const ctx = ctxFromAlert(primary)
  const chainId = `TRAIN-S${hex(4).toUpperCase()}`
  const label = 'Correlated activity cluster'
  const wanted = level === 'L2' ? 2 : 3
  const adj = (tplKey ? PEER_ADJACENCY[tplKey] : undefined) ?? []
  const fitsTier = (k: string) => level === 'L3' || (LEVEL_FIT[k] ?? ['L1', 'L2', 'L3']).includes('L2')
  const pool = adj.filter((k) => k !== tplKey && templateByKey(k) && fitsTier(k))
  const peerKeys: string[] = []
  for (const k of pool) { if (peerKeys.length < wanted) peerKeys.push(k) }
  // adjacency too thin → fall back to same-category templates
  if (peerKeys.length < wanted) {
    const cat = tplKey ? metaForKey(tplKey)?.category : undefined
    const catPool = ALERT_TEMPLATES
      .filter((t) => t.key !== tplKey && !peerKeys.includes(t.key) && fitsTier(t.key)
        && (cat ? metaForKey(t.key)?.category === cat : false))
      .map((t) => t.key)
    for (const k of catPool) { if (peerKeys.length >= wanted) break; peerKeys.push(k) }
  }
  const chain = peerKeys.map((k) =>
    ingestAlert(buildAlert(templateByKey(k)!, ctx, chainId, label)).alert as PlatformAlert,
  )
  // L3 precision trap: one benign lookalike sharing host/user but isolated
  let benignDecoy: PlatformAlert | undefined
  if (level === 'L3') {
    const benignPool = BENIGN_LOOKALIKE_KEYS.filter((k) => k !== tplKey && !peerKeys.includes(k) && templateByKey(k))
    const bk = benignPool.length ? pick(benignPool) : undefined
    if (bk) benignDecoy = ingestAlert(buildAlert(templateByKey(bk)!, ctx)).alert as PlatformAlert
  }
  return { chain, benignDecoy }
}

function objectivesFor(key: string, level: AnalystLevel): string[] {
  const meta = metaForKey(key)
  const cat = meta?.category ?? 'Network Security'
  const byCat: Record<string, string[]> = {
    'Email Security': ['Analyze sender authentication and payload artifacts', 'Determine delivery blast radius', 'Disposition phishing vs bulk-mail lookalikes'],
    'Identity Security': ['Read authentication patterns for attack signatures', 'Separate spray/brute-force/fatigue from automation', 'Judge account compromise scope'],
    'Endpoint Security': ['Read the process tree for execution lineage', 'Identify persistence and escalation behavior', 'Choose proportionate endpoint containment'],
    'Network Security': ['Interpret connection timing and destination patterns', 'Recognize C2 / scanning / tunneling signatures', 'Disposition authorized scanner traffic correctly'],
    'Cloud Security': ['Review control-plane API activity', 'Validate identity and key abuse', 'Scope cloud asset exposure'],
    'Data Security': ['Weigh volume against destination and job context', 'Distinguish exfiltration from backup activity', 'Scope data access'],
    'Insider Threat': ['Detect out-of-role behavior', 'Correlate staging and egress', 'Balance privacy and evidence'],
    'Web Security': ['Parse WAF telemetry for attack toolkits', 'Separate authorized testing from attacks', 'Assess application exposure'],
    'Vulnerability': ['Triage dependency/supply-chain findings', 'Prioritize by exploitability', 'Drive remediation'],
    'Persistence': ['Enumerate persistence mechanisms', 'Attribute to hands-on-keyboard activity', 'Plan eradication'],
  }
  const base = byCat[cat] ?? ['Investigate the detection end-to-end']
  if (level === 'L1') return [base[0], 'Classify the alert with evidence', 'Document a triage summary']
  if (level === 'L2') return [base[0], base[1] ?? 'Correlate related activity', 'Scope the incident and recommend containment']
  return [base[2] ?? base[0], 'Validate the detection and identify tuning gaps', 'Produce a senior-level assessment with residual risk']
}

function skillsForTemplate(key: string): SkillId[] {
  const meta = metaForKey(key)
  switch (meta?.category) {
    case 'Email Security': return ['classification', 'evidence', 'intel', 'reporting']
    case 'Identity Security': return ['classification', 'logs', 'pivoting', 'fp-analysis']
    case 'Endpoint Security': return ['process-tree', 'evidence', 'containment', 'timeline']
    case 'Network Security': return ['queries', 'evidence', 'intel', 'fp-analysis']
    case 'Cloud Security': return ['logs', 'pivoting', 'scoping']
    case 'Data Security': return ['evidence', 'fp-analysis', 'scoping']
    case 'Insider Threat': return ['evidence', 'scoping', 'fp-analysis']
    case 'Web Security': return ['logs', 'fp-analysis', 'intel']
    case 'Vulnerability': return ['intel', 'detection-tuning']
    case 'Persistence': return ['process-tree', 'timeline', 'containment']
    default: return ['classification', 'evidence']
  }
}

export function scenarioCatalog(): ScenarioSpecDTO[] {
  const out: ScenarioSpecDTO[] = []
  for (const t of ALERT_TEMPLATES) {
    const meta = metaForKey(t.key)
    const sample = t.gen()
    out.push({
      key: t.key, kind: 'single', title: sample.title,
      brief: sample.description.split('. ').slice(0, 2).join('. ') + '.',
      categories: categoriesForTemplate(t.key),
      severity: t.severity,
      levels: LEVEL_FIT[t.key] ?? ['L1', 'L2', 'L3'],
      modes: ['guided', 'independent', 'shift', 'hunt', 'detection'],
      lengths: (sample.severity === 'Critical' ? ['standard', 'full', 'extended'] : ['quick', 'standard', 'full']) as ScenarioLength[],
      // tier-tagged so the Scenario Library shows visibly different objectives
      // per level (was: always the L1 list — one more way tiers looked identical)
      objectives: (() => {
        const l1 = objectivesFor(t.key, 'L1')
        const l2 = objectivesFor(t.key, 'L2')
        const l3 = objectivesFor(t.key, 'L3')
        return [
          `L1 — ${l1[0]}, then classify with evidence and document the triage summary`,
          `L2 — ${l2[1] ?? l2[0]}: correlate, scope the incident, recommend containment`,
          `L3 — ${l3[2] ?? l3[0]}: validate the detection, hunt the lookalikes, state residual risk`,
        ]
      })(),
      skills: skillsForTemplate(t.key),
    })
    void meta
  }
  for (const c of CHAINS) {
    const first = ALERT_TEMPLATES.find((t) => t.key === c.steps[0].template)
    out.push({
      key: c.key, kind: 'chain', title: `Campaign: ${c.label}`,
      brief: `Multi-stage campaign (${c.steps.length} correlated detections): ${c.steps.map((s) => s.template.replace(/-/g, ' ')).join(' → ')}.`,
      categories: ['multi-stage', ...categoriesForTemplate(c.steps[0].template)],
      severity: 'Critical',
      levels: CHAIN_FIT[c.key] ?? ['L2', 'L3'],
      modes: ['ir', 'guided', 'independent', 'hunt'],
      lengths: ['standard', 'full', 'extended'],
      objectives: ['Correlate the campaign across telemetry', 'Reconstruct the attack timeline', 'Scope affected assets and recommend containment'],
      skills: ['pivoting', 'timeline', 'scoping', 'containment', 'reporting'],
    })
    void first
  }
  return out
}

function templateByKey(key: string): AlertTemplate | undefined {
  return ALERT_TEMPLATES.find((t) => t.key === key)
}

function pickScenarioKey(sel: TrainingSelection): { key: string; kind: 'single' | 'chain' } {
  const catalog = scenarioCatalog()
  // v30: pinned scenario (ATT&CK drill / Daily Challenge) — exact key, exact
  // kind, no category lottery. Unknown pins fall through to normal picking.
  if (sel.templateKey) {
    const pinned = catalog.find((s) => s.key === sel.templateKey)
    if (pinned) return { key: pinned.key, kind: pinned.kind }
  }
  const catSet = new Set(sel.categories)
  const matches = catalog.filter((s) =>
    s.levels.includes(sel.level)
    && s.modes.includes(sel.mode)
    && s.lengths.includes(sel.length)
    && (sel.categories.length === 0 || s.categories.some((c) => catSet.has(c))),
  )
  const pool = matches.length ? matches : catalog.filter((s) => s.levels.includes(sel.level) && s.modes.includes(sel.mode))
  // Tier-signature weighting: ~2/3 of the time prefer scenarios whose level
  // fit is SPECIFIC to this tier, so an L1 run draws from a noticeably
  // different library than an L3 run (the fits overlap by design, but the
  // FELT experience must differ per level).
  const isSignature = (key: string): boolean => {
    const fit = LEVEL_FIT[key]
    if (!fit || !fit.length) return false
    if (sel.level === 'L1') return fit[0] === 'L1' && !fit.includes('L3')
    if (sel.level === 'L2') return fit.length === 1 && fit[0] === 'L2'
    return fit.includes('L3')
  }
  const sig = pool.filter((s) => s.kind === 'single' && isSignature(s.key))
  if (sig.length && Math.random() < 0.65) {
    const chosen = pick(sig)
    return { key: chosen.key, kind: chosen.kind }
  }
  const chosen = pick(pool.length ? pool : catalog)
  return { key: chosen.key, kind: chosen.kind }
}

function makeCtx(): ChainContext {
  return {
    extIP: pick(EXTERNAL_IPS), intIP: pick(INTERNAL_IPS),
    host: pick(WORKSTATIONS), user: pick(USERNAMES), domain: pick(MALICIOUS_DOMAINS),
  }
}

function generateNoise(n: number, avoidKey: string, level?: AnalystLevel): PlatformAlert[] {
  const out: PlatformAlert[] = []
  // v25: noise respects the tier — an L1 queue must not contain L3-only
  // templates (container escape, token theft, kernel exploits) or the tier
  // boundary is cosmetic. Falls back to all levels when unspecified.
  const fits = (k: string) => !level || (LEVEL_FIT[k] ?? ['L1', 'L2', 'L3']).includes(level)
  // bias noise toward benign/FP templates ~50% — realistic queue, FP practice
  const benignPool = ALERT_TEMPLATES.filter((t) => {
    const gt = t.gen().groundTruth
    return gt !== 'True Positive' && t.key !== avoidKey && fits(t.key)
  })
  const all = ALERT_TEMPLATES.filter((t) => t.key !== avoidKey && fits(t.key))
  for (let i = 0; i < n; i++) {
    const t = Math.random() < 0.5 && benignPool.length ? pick(benignPool) : pick(all.length ? all : ALERT_TEMPLATES.filter((x) => x.key !== avoidKey))
    out.push(ingestAlert(buildAlert(t, makeCtx())).alert as PlatformAlert)
  }
  return out
}

/* ---------------- instance store ---------------- */

interface TrainingStore {
  instance: ScenarioInstance | null
  report: ScenarioReport | null
  touchedAt: number
}
const DEFAULT_SCOPE = '__default__'
const MAX_TRAINING_SCOPES = 200
const g = globalThis as unknown as { __socTrainingByUser?: Map<string, TrainingStore> }
function trainingScope(userId?: string): string {
  const clean = typeof userId === 'string' ? userId.trim() : ''
  return clean || DEFAULT_SCOPE
}
function tstore(userId?: string): TrainingStore {
  if (!g.__socTrainingByUser) g.__socTrainingByUser = new Map()
  const key = trainingScope(userId)
  let st = g.__socTrainingByUser.get(key)
  if (!st) {
    if (g.__socTrainingByUser.size >= MAX_TRAINING_SCOPES) {
      const oldest = [...g.__socTrainingByUser.entries()].sort((a, b) => a[1].touchedAt - b[1].touchedAt)[0]
      if (oldest) g.__socTrainingByUser.delete(oldest[0])
    }
    st = { instance: null, report: null, touchedAt: Date.now() }
    g.__socTrainingByUser.set(key, st)
  } else {
    st.touchedAt = Date.now()
  }
  return st
}

// DTO projection lives in decisions.ts (single source of truth for leak protection)
const toDTO = toDecisionDTO

/* ---------------- start ---------------- */

/** Client-safe projection of a scenario instance: `decisions` ship as DTOs
 *  (correct/grading/alertGroundTruth/hintPenalty stripped). The STORED instance
 *  keeps grading material for server-side grading — ONLY this projection and
 *  getScenarioState() may ever cross the API boundary. */
export type ClientScenarioInstance = Omit<ScenarioInstance, 'decisions'> & { decisions: DecisionDTO[] }
export function sanitizeInstance(inst: ScenarioInstance): ClientScenarioInstance {
  return { ...inst, decisions: inst.decisions.map(toDTO) }
}

export interface StartResult {
  instance: ClientScenarioInstance
  decisions: DecisionDTO[]
}

export interface CampaignBuild {
  chainId: string
  chainLabel: string
  ctx: ChainContext
  primary: PlatformAlert
  chain: PlatformAlert[]
}

/** Build one complete multi-stage campaign with a SHARED story: one victim
 *  (host/user), one attacker infrastructure (extIP/domain), one payload
 *  binary (dropperSha) and a coherent campaign clock — each stage's
 *  stageEventTs derives from the chain's step delays, ending before the
 *  detection instant. Exported so tests exercise the exact same code path. */
export function buildCampaign(chainKey: string): CampaignBuild {
  const chainDef = CHAINS.find((c) => c.key === chainKey)
  if (!chainDef) throw new Error(`unknown chain: ${chainKey}`)
  const chainId = `TRAIN-${hex(4).toUpperCase()}`
  const baseCtx: ChainContext = { ...makeCtx(), dropperSha: hex(64) }
  const stageOffsets: number[] = [0]
  let cum = 0
  for (const step of chainDef.steps.slice(1)) {
    cum += (step.delaySec[0] + step.delaySec[1]) / 2
    stageOffsets.push(cum)
  }
  const campaignBaseTs = new Date(Date.now() - Math.max(cum + 2, 3) * 60000).toISOString()
  const stepCtx = (i: number): ChainContext => ({
    ...baseCtx,
    campaignStep: i + 1,
    campaignSteps: chainDef.steps.length,
    campaignBaseTs,
    stageEventTs: new Date(Date.parse(campaignBaseTs) + stageOffsets[i] * 60000).toISOString(),
  })
  const first = templateByKey(chainDef.steps[0].template)
  if (!first) throw new Error(`scenario template missing: ${chainDef.steps[0].template}`)
  const primary = ingestAlert(buildAlert(first, stepCtx(0), chainId, chainDef.label)).alert as PlatformAlert
  const chain: PlatformAlert[] = []
  for (let i = 1; i < chainDef.steps.length; i++) {
    const st = templateByKey(chainDef.steps[i].template)
    if (st) chain.push(ingestAlert(buildAlert(st, stepCtx(i), chainId, chainDef.label)).alert as PlatformAlert)
  }
  return { chainId, chainLabel: chainDef.label, ctx: baseCtx, primary, chain }
}

/** v48 R12: run a generation step under an optional seed. When the selection
 *  carries `seed`, the whole synchronous generation (picking, campaign ctx,
 *  noise) draws from the deterministic stream; the seed is cleared afterwards
 *  so unrelated generation stays random. */
function withSeed<T>(seed: number | undefined, fn: () => T): T {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) return fn()
  setSeed(Math.floor(seed))
  try {
    return fn()
  } finally {
    clearSeed()
  }
}

export function startScenario(sel: TrainingSelection, userId?: string): StartResult {
  return withSeed(sel.seed, () => startScenarioUnseeded(sel, userId))
}

function startScenarioUnseeded(selRaw: TrainingSelection, userId?: string): StartResult {
  // v77: contract hardening — clients may omit categories/skills (pinned
  // starts, external API callers); normalize before anything reads them so
  // neither the picker, the compiler nor the workspace header can crash.
  const sel: TrainingSelection = {
    ...selRaw,
    categories: selRaw.categories ?? [],
    skills: selRaw.skills ?? [],
  }
  const { key, kind } = pickScenarioKey(sel)
  const chainDef = kind === 'chain' ? CHAINS.find((c) => c.key === key) : undefined

  const t = templateByKey(kind === 'chain' ? chainDef!.steps[0].template : key)
  if (!t) throw new Error(`scenario template missing: ${key}`)

  // chains: one shared story per campaign (gold-standard coherence); singles:
  // plain ctx, exactly as before
  const camp = chainDef ? buildCampaign(key) : undefined
  const primary = camp ? camp.primary : ingestAlert(buildAlert(t, makeCtx())).alert as PlatformAlert
  let chain = camp ? [...camp.chain] : []
  // v25: peer synthesis used to exist only on the "practice this alert" path —
  // Lab SINGLES at L2/L3 correlated with nothing, so correlation and scope
  // decisions collapsed onto the primary's own entities and L2 felt like L1
  // with extra steps. Every non-chain L2/L3 Lab run now gets a correlated
  // activity cluster, and L3 additionally gets the benign-lookalike precision
  // trap — the senior tier finally practices FP discipline in the Lab too.
  const synth = !camp && sel.level !== 'L1' && chain.length < 2 ? synthesizePeers(primary, sel.level, t.key) : null
  if (synth) chain = [...chain, ...synth.chain]
  const [nMin, nMax] = difficultySpec(sel.difficulty).noiseAlerts
  const noise = generateNoise(rr(nMin, nMax), t.key, sel.level)
  if (synth?.benignDecoy) noise.push(synth.benignDecoy)

  const instance: ScenarioInstance = {
    id: `SCN-${Date.now()}-${hex(3)}`,
    ...(userId ? { userId } : {}),
    scenarioKey: key,
    templateVersion: TEMPLATE_VERSION,
    selection: sel,
    startedAt: new Date().toISOString(),
    queue: [
      { alertId: primary.id, role: 'primary' as const },
      ...chain.map((a) => ({ alertId: a.id, role: 'chain' as const })),
      ...noise.map((a) => ({ alertId: a.id, role: 'noise' as const })),
    ],
    primaryAlertId: primary.id,
    decisions: [],
    hintsUsed: 0,
    status: 'active',
  }

  const compiled = compileScript({ alerts: { primary, chain, noise }, selection: sel })
  instance.decisions = compiled
  // abandon any prior scenario for THIS user only
  const st = tstore(userId)
  st.report = null
  st.instance = instance
  // NOTE: the raw instance (with grading material) stays server-side only;
  // the response carries the sanitized projection.
  const clientInstance = sanitizeInstance(instance)
  return { instance: clientInstance, decisions: clientInstance.decisions }
}

/** Start a decision-script practice run on an alert the analyst already has
 *  open in triage (the "Practice this alert at L1/L2/L3" entry point).
 *  Each tier gets its own graded experience: L2/L3 default to the difficulty
 *  of the tier (decoy rate, hint cost, report bar, queue noise), so the same
 *  alert practices differently at every level. */
export function startFromAlert(alertId: string, level: AnalystLevel, mode: LearningMode = 'guided', difficulty?: TrainingSelection['difficulty'], length: ScenarioLength = 'standard', userId?: string): StartResult {
  const a = getAlertRaw(alertId)
  if (!a) throw new Error('alert not found')
  const tplKey = guessTemplateKey(a) ?? ''
  // existing campaign peers first (chainId linkage); v15: L2/L3 practice on
  // an ISOLATED alert synthesizes a correlated activity cluster sharing the
  // primary's host/user/infrastructure so correlation + scoping decisions
  // always have real targets (L3 adds a benign lookalike precision trap)
  const ownChain = (a.chainId ? getAlertsByChain(a.chainId).filter((x) => x.id !== a.id) : []).slice(0, 4)
  const synth = level !== 'L1' && ownChain.length < 2 ? synthesizePeers(a, level, tplKey) : null
  const chain = [...ownChain, ...(synth?.chain ?? [])]
  // v25: categories resolve from the alert's OWN template key now — the
  // TRAINING_CATEGORIES registry covers all 90 templates, so the old
  // hard-coded 'c2-beacon' crutch for chain alerts is gone.
  const cats = categoriesForTemplate(tplKey || 'c2-beacon')
  const diff: TrainingSelection['difficulty'] = difficulty
    ?? (level === 'L3' ? 'advanced' : level === 'L2' ? 'intermediate' : 'standard')
  const sel: TrainingSelection = {
    level, mode, categories: cats.slice(0, 1), difficulty: diff, length,
    skills: skillsForTemplate(tplKey), pathId: undefined,
  }
  const instance: ScenarioInstance = {
    id: `SCN-${Date.now()}-${hex(3)}`,
    ...(userId ? { userId } : {}),
    scenarioKey: tplKey || 'adhoc',
    templateVersion: TEMPLATE_VERSION,
    selection: sel,
    startedAt: new Date().toISOString(),
    queue: [
      { alertId: a.id, role: 'primary' as const },
      ...chain.map((x) => ({ alertId: x.id, role: 'chain' as const })),
    ],
    primaryAlertId: a.id,
    decisions: [],
    hintsUsed: 0,
    status: 'active',
  }
  const [nMin, nMax] = difficultySpec(diff).noiseAlerts
  const noise = nMax > 0 ? generateNoise(rr(nMin, nMax), tplKey) : []
  if (synth?.benignDecoy) noise.push(synth.benignDecoy)
  const compiled = compileScript({
    alerts: { primary: a as PlatformAlert, chain: chain as PlatformAlert[], noise },
    selection: sel,
  })
  instance.decisions = compiled
  const st = tstore(userId)
  st.report = null
  st.instance = instance
  const clientInstance = sanitizeInstance(instance)
  return { instance: clientInstance, decisions: clientInstance.decisions }
}

function guessTemplateKey(a: PlatformAlert): string | undefined {
  return a.templateKey ?? ALERT_TEMPLATES.find((t) => t.type === a.type && t.source === a.source)?.key
}

/* ---------------- runtime ---------------- */

export function getScenarioState(userId?: string): { instance: Omit<ScenarioInstance, 'decisions'> & { decisions: DecisionDTO[] }; report: ScenarioReport | null } | null {
  const st = tstore(userId)
  if (!st.instance) return null
  const { decisions, ...rest } = st.instance
  return { instance: { ...rest, decisions: decisions.map(toDTO) }, report: st.report }
}

export function decide(decisionId: string, answer: unknown, userId?: string): { ok: boolean; message: string; decision?: DecisionDTO; completed?: boolean } {
  const st = tstore(userId)
  const inst = st.instance
  if (!inst || inst.status !== 'active') return { ok: false, message: 'No active scenario' }
  const d = inst.decisions.find((x) => x.id === decisionId)
  if (!d) return { ok: false, message: 'Decision not found' }
  if (d.answered) return { ok: false, message: 'Decision already answered' }
  const alert = inst.queue.find((q) => q.alertId === d.alertId)
  const alertObj = (alert ? getAlertRaw(alert.alertId) : undefined) ?? undefined
  const result = gradeDecision(d, answer, alertObj)
  d.answered = true
  d.answeredAt = new Date().toISOString()
  d.lastAnswer = answer
  d.verdict = result.feedback.verdict
  d.earned = result.earned
  d.feedback = result.feedback
  // v76: calibration readout for confidence-graded classify decisions
  const cal = calibrationOf(d)
  if (cal) d.calibration = cal
  return { ok: true, message: result.feedback.headline, decision: toDTO(d) }
}

export function requestHint(decisionId: string, userId?: string): { ok: boolean; hint?: string; used: number; message?: string } {
  const st = tstore(userId)
  const inst = st.instance
  if (!inst || inst.status !== 'active') return { ok: false, used: 0, message: 'No active scenario' }
  const d = inst.decisions.find((x) => x.id === decisionId)
  if (!d) return { ok: false, used: 0, message: 'Decision not found' }
  d.hintsRevealed ??= 0
  if (d.hintsRevealed >= d.hints.length) return { ok: true, used: d.hintsRevealed, message: 'No more hints for this decision.' }
  const hint = d.hints[d.hintsRevealed]
  d.hintsRevealed += 1
  inst.hintsUsed += 1
  return { ok: true, hint, used: d.hintsRevealed }
}

/* ---------------- completion & assessment ---------------- */

function scoreInstance(inst: ScenarioInstance): { score: number; maxScore: number; skillScores: Partial<Record<SkillId, SkillScore>> } {
  let score = 0, maxScore = 0
  const skillAgg: Partial<Record<SkillId, { got: number; max: number }>> = {}
  for (const d of inst.decisions) {
    const max = d.points
    let got = 0
    if (d.answered && d.earned != null) {
      got = d.earned
      // hint penalty applied proportionally to hints revealed
      const penalty = d.hintPenalty ?? 0
      got = Math.round(got * Math.max(0.5, 1 - penalty * (d.hintsRevealed ?? 0)))
    }
    score += got
    maxScore += max
    for (const s of d.skills) {
      const agg = (skillAgg[s] ??= { got: 0, max: 0 })
      agg.got += got
      agg.max += max
    }
  }
  const skillScores: Partial<Record<SkillId, SkillScore>> = {}
  for (const [k, v] of Object.entries(skillAgg)) skillScores[k as SkillId] = v
  return { score, maxScore, skillScores }
}

export function scenarioTitle(key: string): string {
  const cat = scenarioCatalog().find((s) => s.key === key)
  return cat?.title ?? key
}

export async function completeScenario(userId?: string): Promise<{ ok: boolean; report?: ScenarioReport; message?: string }> {
  const st = tstore(userId)
  const inst = st.instance
  if (!inst) return { ok: false, message: 'No active scenario' }
  if (inst.status !== 'active') return { ok: false, message: 'Scenario already completed' }
  if (userId && inst.userId && inst.userId !== userId) return { ok: false, message: 'Scenario belongs to another user' }
  inst.status = 'completed'
  inst.completedAt = new Date().toISOString()

  const { score, maxScore, skillScores } = scoreInstance(inst)
  const pct = maxScore ? Math.round((score / maxScore) * 100) : 0

  // v76: judgment-calibration aggregate — every classify answered with a
  // confidence band, split into overconfident / underconfident / calibrated.
  const calDecisions = inst.decisions.filter((d) => d.kind === 'classify' && d.confidenceScale != null && d.answered)
  const calibration = calDecisions.length ? (() => {
    const confs = calDecisions
      .map((d) => ((d.lastAnswer ?? {}) as { confidence?: number }).confidence)
      .filter((c): c is number => typeof c === 'number')
    return {
      answered: calDecisions.length,
      correctVerdicts: calDecisions.filter((d) => d.verdict === 'correct').length,
      meanConfidence: confs.length ? Math.round(confs.reduce((a, b) => a + b, 0) / confs.length) : null,
      overconfident: calDecisions.filter((d) => calibrationOf(d) === 'overconfident').length,
      underconfident: calDecisions.filter((d) => calibrationOf(d) === 'underconfident').length,
      wellCalibrated: calDecisions.filter((d) => calibrationOf(d) === 'well-calibrated').length,
    }
  })() : undefined

  // v76: decision pace — median seconds per answered decision, the slowest
  // kind, and the fastest-wrong anti-pattern (answered <60s AND incorrect).
  const answeredAll = inst.decisions.filter((d) => d.answered && d.answeredAt)
  const durations = answeredAll.map((d) => Math.max(1, (Date.parse(d.answeredAt!) - Date.parse(inst.startedAt)) / 1000))
  const pace = answeredAll.length ? (() => {
    const sorted = [...durations].sort((a, b) => a - b)
    const median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    const kindDur = new Map<string, number>()
    answeredAll.forEach((d, i) => kindDur.set(d.kind.replace(/-/g, ' '), Math.max(kindDur.get(d.kind.replace(/-/g, ' ')) ?? 0, durations[i])))
    const slowest = [...kindDur.entries()].sort((a, b) => b[1] - a[1])[0]
    const fastWrong = answeredAll
      .map((d, i) => ({ kind: d.kind.replace(/-/g, ' '), sec: durations[i], bad: d.verdict === 'incorrect' }))
      .filter((x) => x.bad && x.sec < 60)
      .sort((a, b) => a.sec - b.sec)[0]
    const summary = inst.decisions.find((d) => d.kind === 'summary')
    return {
      medianSecPerDecision: Math.round(median),
      totalSec: Math.round(sorted[sorted.length - 1] ?? 0),
      writtenMinLen: summary?.minLength ?? 0,
      slowestKind: slowest?.[0],
      fastestWrong: fastWrong?.kind,
    }
  })() : undefined

  // feedback aggregates
  const correctEvidence: string[] = []
  const missedEvidence: string[] = []
  const unsupported: string[] = []
  const mistakes: string[] = []
  const strengths: string[] = []
  for (const d of inst.decisions) {
    if (!d.feedback) continue
    if (d.feedback.verdict === 'correct') {
      correctEvidence.push(...d.feedback.evidenceRefs.slice(0, 2))
      if (d.feedback.evidenceRefs.length) strengths.push(`${d.kind}: ${d.feedback.evidenceRefs[0]}`)
    }
    missedEvidence.push(...d.feedback.missed.slice(0, 2))
    if (d.feedback.verdict === 'incorrect') mistakes.push(`${d.kind.replace(/-/g, ' ')}: ${d.feedback.headline}`)
    if (d.feedback.verdict === 'partial') unsupported.push(`${d.kind.replace(/-/g, ' ')} — ${d.feedback.headline}`)
  }

  // rewards: XP scaled by level multiplier; achievements via the main store
  const mult = inst.selection.level === 'L3' ? 1.5 : inst.selection.level === 'L2' ? 1.25 : 1
  const xp = Math.round((pct / 100) * 25 * mult)
  const achievements = await grantTrainingRewards(xp, pct, inst.selection.level)

  // Academy 2.0: record hands-on lab completion when this scenario was
  // launched from an Academy module / capstone preset (pathId 'academy-lab:<id>').
  const labSource = inst.selection.pathId
  if (labSource?.startsWith('academy-lab:')) {
    await completeLab(labSource.slice('academy-lab:'.length), pct)
  }

  const durationSec = Math.max(1, Math.round((new Date(inst.completedAt).getTime() - new Date(inst.startedAt).getTime()) / 1000))
  const recs = await recommendNext(skillScores, inst.selection, userId)

  // v48 R16: the detection-gap loop — for detection-mode runs, name which
  // benign/FP noise templates the CURRENT IOA rule pack would miss (no rule
  // watches their technique), each with the covering rule when one exists.
  // This is the report section that teaches detection engineering: the gap
  // narrative, not just a graded tuning choice.
  const detectionGaps = inst.selection.mode === 'detection'
    ? inst.queue
      .filter((q) => q.role === 'noise')
      .map((q) => getAlertRaw(q.alertId))
      .filter((x): x is PlatformAlert => Boolean(x) && x!.groundTruth !== 'True Positive')
      .map((x) => {
        const cov = coverageForTechnique(x.mitreId)
        return { title: x.title, mitreId: x.mitreId, covered: cov.length > 0, ruleName: cov[0]?.name }
      })
      .sort((a, b) => Number(a.covered) - Number(b.covered))
      .slice(0, 6)
    : undefined

  const report: ScenarioReport = {
    scenarioKey: inst.scenarioKey,
    title: scenarioTitle(inst.scenarioKey),
    templateVersion: inst.templateVersion,
    selection: inst.selection,
    score, maxScore, pct, durationSec,
    skillScores,
    correctEvidence: Array.from(new Set(correctEvidence)).slice(0, 8),
    missedEvidence: Array.from(new Set(missedEvidence)).slice(0, 8),
    unsupportedConclusions: unsupported.slice(0, 5),
    mistakes: mistakes.slice(0, 5),
    strengths: strengths.slice(0, 4),
    nextUp: recs,
    detectionGaps,
    calibration,
    pace,
    // v25: tier-calibrated verdict lines — the bar rises with the tier, so an
    // 85% at L1 and an 85% at L3 no longer read as the same achievement.
    verdictLine: pct >= (inst.selection.level === 'L1' ? 85 : inst.selection.level === 'L2' ? 80 : 75)
      ? (inst.selection.level === 'L3'
        ? 'Senior-grade work — hypotheses tested, lookalikes ruled out, residual risk stated.'
        : inst.selection.level === 'L2'
          ? 'Investigator-grade work — correlated, scoped and documented with proportionate response.'
          : 'Investigator-grade work — evidence-driven, proportionate and well documented.')
      : pct >= (inst.selection.level === 'L1' ? 65 : inst.selection.level === 'L2' ? 60 : 55)
        ? 'Solid investigation. Tighten evidence selection and scoping to reach investigator grade.'
        : pct >= 40
          ? 'The method is forming — work the evidence tabs before deciding, and document as you go.'
          : 'Slow down: read the raw evidence first, then decide. Accuracy beats speed at every tier.',
  }
  st.report = report

  // persist attempt
  try {
    await db.trainingAttempt.create({
      data: {
        id: inst.id,
        userId: userId ?? inst.userId ?? '',
        scenarioKey: inst.scenarioKey,
        templateVersion: inst.templateVersion,
        level: inst.selection.level,
        mode: inst.selection.mode,
        difficulty: inst.selection.difficulty,
        length: inst.selection.length,
        categories: JSON.stringify(inst.selection.categories),
        skills: JSON.stringify(inst.selection.skills),
        pathId: inst.selection.pathId && !inst.selection.pathId.startsWith('academy-lab:') ? inst.selection.pathId : null,
        score, maxScore,
        skillScores: JSON.stringify(skillScores),
        decisions: JSON.stringify(inst.decisions.map((d) => ({ id: d.id, kind: d.kind, verdict: d.verdict, earned: d.earned, max: d.points, skills: d.skills, hintsUsed: d.hintsRevealed ?? 0 }))),
        hintsUsed: inst.hintsUsed,
        durationSec,
      },
    })
  } catch (e) {
    console.error('[training] attempt persist failed', e)
  }

  // v30 #5 — Daily Challenge bookkeeping: a run launched with selection.daily
  // records exactly one DailyRun row for that date (idempotent upsert — the
  // route can safely be re-completed... which completeScenario itself already
  // prevents; the upsert guards double-starts racing).
  if (inst.selection.daily) {
    try {
      const dayNumber = dayNumberOf(inst.selection.daily)
      await db.dailyRun.upsert({
        where: { date: inst.selection.daily },
        create: {
          date: inst.selection.daily, dayNumber,
          scenarioKey: inst.scenarioKey, level: inst.selection.level, mode: inst.selection.mode,
          score, maxScore, hintsUsed: inst.hintsUsed, durationSec,
        },
        update: {
          scenarioKey: inst.scenarioKey, level: inst.selection.level, mode: inst.selection.mode,
          score, maxScore, hintsUsed: inst.hintsUsed, durationSec,
        },
      })
    } catch (e) {
      console.error('[training] daily run persist failed', e)
    }
  }

  // v30 #12 — ATT&CK coverage: a completed scenario counts toward its primary
  // technique (best-effort, never blocks completion).
  try {
    const t = templateByKey(chainTemplateKey(inst.scenarioKey) ?? inst.scenarioKey)
    const mitre = t?.gen().mitreId
    if (mitre) await recordTechnique(mitre)
  } catch { /* coverage logging is best-effort */ }

  // v76 — calibration joins the live insight log: every confidence-graded
  // classify feeds the same rolling window the triage queue uses, so Lab
  // judgment and live-queue judgment land in one calibration report.
  for (const d of calDecisions) {
    const ans = (d.lastAnswer ?? {}) as { confidence?: number }
    if (typeof ans.confidence !== 'number') continue
    try {
      const alert = d.alertId ? getAlertRaw(d.alertId) : undefined
      void recordCalibration({
        t: d.answeredAt ?? inst.completedAt ?? new Date().toISOString(),
        category: alert?.category ?? 'Uncategorized',
        technique: alert?.mitreId ?? 'unknown',
        correct: d.verdict === 'correct',
        confidence: Math.max(50, Math.min(100, Math.round(ans.confidence))),
      })
    } catch { /* best-effort */ }
  }

  void achievements
  return { ok: true, report }
}

/** For a chain key, the first stage's template key (the campaign's entry
 *  technique); singles pass through unchanged. */
function chainTemplateKey(key: string): string | null {
  const c = CHAINS.find((x) => x.key === key)
  return c ? c.steps[0].template : null
}

export function abandonScenario(userId?: string): { ok: boolean; message: string } {
  const st = tstore(userId)
  if (!st.instance || st.instance.status !== 'active') return { ok: false, message: 'No active scenario' }
  st.instance.status = 'abandoned'
  st.instance = null
  return { ok: true, message: 'Scenario abandoned — nothing was graded.' }
}

/* ---------------- profile, readiness, recommendations ---------------- */

export interface SkillProfile { skills: Partial<Record<SkillId, SkillScore & { pct: number }>>; attempts: number; avgPct: number }

export async function skillProfile(userId?: string): Promise<SkillProfile> {
  const rows = await db.trainingAttempt.findMany({
    ...(userId ? { where: { userId } } : {}),
    orderBy: { completedAt: 'asc' },
  }).catch(() => [])
  const agg: Partial<Record<SkillId, { got: number; max: number }>> = {}
  let totalGot = 0, totalMax = 0
  rows.forEach((r, i) => {
    const w = 1 + (i / Math.max(1, rows.length)) * 0.5 // recency weighting
    try {
      const ss = JSON.parse(r.skillScores) as Partial<Record<SkillId, SkillScore>>
      for (const [k, v] of Object.entries(ss)) {
        const a = (agg[k as SkillId] ??= { got: 0, max: 0 })
        a.got += v.got * w
        a.max += v.max * w
      }
      totalGot += r.score * w; totalMax += r.maxScore * w
    } catch { /* corrupt row — skip */ }
  })
  const skills: Partial<Record<SkillId, SkillScore & { pct: number }>> = {}
  for (const [k, v] of Object.entries(agg)) {
    skills[k as SkillId] = { got: Math.round(v.got), max: Math.round(v.max), pct: v.max ? Math.round((v.got / v.max) * 100) : 0 }
  }
  return { skills, attempts: rows.length, avgPct: totalMax ? Math.round((totalGot / totalMax) * 100) : 0 }
}

export async function history(limit = 20, userId?: string): Promise<AttemptSummary[]> {
  const rows = await db.trainingAttempt.findMany({
    ...(userId ? { where: { userId } } : {}),
    orderBy: { completedAt: 'desc' },
    take: limit,
  }).catch(() => [])
  return rows.map((r) => {
    let weakest: SkillId[] = [], strongest: SkillId[] = []
    try {
      const ss = Object.entries(JSON.parse(r.skillScores) as Record<string, SkillScore>)
        .map(([k, v]) => ({ id: k as SkillId, pct: v.max ? v.got / v.max : 0 }))
        .sort((a, b) => a.pct - b.pct)
      weakest = ss.slice(0, 2).map((x) => x.id)
      strongest = ss.slice(-2).reverse().map((x) => x.id)
    } catch { /* ignore */ }
    return {
      id: r.id, scenarioKey: r.scenarioKey, title: scenarioTitle(r.scenarioKey),
      templateVersion: r.templateVersion ?? undefined,
      level: r.level as AnalystLevel, mode: r.mode as LearningMode, difficulty: r.difficulty as TrainingSelection['difficulty'],
      score: r.score, maxScore: r.maxScore, pct: r.maxScore ? Math.round((r.score / r.maxScore) * 100) : 0,
      durationSec: r.durationSec, hintsUsed: r.hintsUsed, completedAt: r.completedAt.toISOString(),
      weakestSkills: weakest, strongestSkills: strongest,
      pathId: r.pathId ?? undefined,
    }
  })
}

const READINESS_SKILLS: Record<AnalystLevel, SkillId[]> = {
  L1: ['classification', 'evidence', 'fp-analysis', 'containment', 'reporting'],
  L2: ['pivoting', 'timeline', 'scoping', 'containment', 'reporting'],
  L3: ['queries', 'detection-tuning', 'intel', 'timeline', 'reporting'],
}
const READINESS_THRESHOLD: Record<AnalystLevel, { pct: number; attempts: number; levelAttempts: number }> = {
  L1: { pct: 65, attempts: 3, levelAttempts: 2 },
  L2: { pct: 60, attempts: 5, levelAttempts: 2 },
  L3: { pct: 55, attempts: 7, levelAttempts: 2 },
}

export async function readiness(userId?: string): Promise<LevelReadiness[]> {
  const profile = await skillProfile(userId)
  const rows = await db.trainingAttempt.findMany({
    ...(userId ? { where: { userId } } : {}),
    select: { level: true },
  }).catch(() => [])
  const levelCounts: Record<string, number> = {}
  for (const r of rows) levelCounts[r.level] = (levelCounts[r.level] ?? 0) + 1

  const out: LevelReadiness[] = []
  let prerequisiteMet = true
  for (const lvl of LEVELS) {
    const th = READINESS_THRESHOLD[lvl.id]
    const lines: ReadinessLine[] = []
    let allSkillsMet = true
    for (const s of READINESS_SKILLS[lvl.id]) {
      const v = profile.skills[s]
      const pct = v?.pct ?? 0
      const met = pct >= th.pct
      if (!met) allSkillsMet = false
      lines.push({
        label: skillName(s),
        current: v ? `${pct}%` : 'no data',
        threshold: `${th.pct}%`,
        met,
        detail: v ? `${v.got}/${v.max} points across attempts` : 'Complete scenarios that grade this skill',
      })
    }
    const attemptsMet = profile.attempts >= th.attempts
    const levelAttemptsMet = (levelCounts[lvl.id] ?? 0) >= th.levelAttempts
    lines.unshift(
      { label: 'Scenarios completed', current: String(profile.attempts), threshold: String(th.attempts), met: attemptsMet, detail: 'Graded decision points build the evidence base' },
      { label: `${lvl.id} scenarios`, current: String(levelCounts[lvl.id] ?? 0), threshold: String(th.levelAttempts), met: levelAttemptsMet, detail: 'Practice at the level itself' },
    )
    const ready = prerequisiteMet && allSkillsMet && attemptsMet && levelAttemptsMet
    out.push({ level: lvl.id, ready, lines, unlockedBy: lvl.id === 'L2' ? 'L1' : lvl.id === 'L3' ? 'L2' : undefined })
    // chain: the next level only evaluates as ready when this one is ready too
    if (!ready) prerequisiteMet = false
  }
  return out
}

const SKILL_RECOMMENDATIONS: Partial<Record<SkillId, NextRecommendation>> = {
  'process-tree': { label: 'Endpoint deep-dive: process-tree investigation', reason: 'Process-tree analysis is below target — read lineage on a dropper case.', selection: { level: 'L2', mode: 'guided', categories: ['malware'], difficulty: 'standard', length: 'standard', skills: ['process-tree'] } },
  logs: { label: 'Log investigation drill: authentication forensics', reason: 'Log interpretation needs reps — work a brute-force case end-to-end.', selection: { level: 'L1', mode: 'guided', categories: ['bruteforce'], difficulty: 'standard', length: 'standard', skills: ['logs'] } },
  queries: { label: 'Threat hunting lab: query writing', reason: 'Query quality is the L3 gate — hunt C2 with self-chosen queries.', selection: { level: 'L3', mode: 'hunt', categories: ['c2'], difficulty: 'intermediate', length: 'full', skills: ['queries'] } },
  scoping: { label: 'Incident response: campaign scoping', reason: 'Incident scoping missed entities — scope a multi-stage campaign.', selection: { level: 'L2', mode: 'ir', categories: ['multi-stage'], difficulty: 'intermediate', length: 'full', skills: ['scoping'] } },
  timeline: { label: 'IR exercise: timeline reconstruction', reason: 'Timeline ordering broke down — rebuild a kill-chain sequence.', selection: { level: 'L2', mode: 'ir', categories: ['multi-stage'], difficulty: 'standard', length: 'standard', skills: ['timeline'] } },
  'fp-analysis': { label: 'FP judgment drill: lookalike dispositions', reason: 'FP analysis needs sharper authorization checks — practice on lookalikes.', selection: { level: 'L1', mode: 'shift', categories: ['bruteforce', 'exfil'], difficulty: 'intermediate', length: 'standard', skills: ['fp-analysis'] } },
  'detection-tuning': { label: 'Detection engineering lab: rule tuning', reason: 'Tuning choices lost coverage or precision — tune a noisy rule.', selection: { level: 'L3', mode: 'detection', categories: ['dns-network'], difficulty: 'intermediate', length: 'standard', skills: ['detection-tuning'] } },
  containment: { label: 'Containment proportionality drill', reason: 'Containment overreach/paralysis — practice proportionate response.', selection: { level: 'L1', mode: 'guided', categories: ['ransomware'], difficulty: 'standard', length: 'standard', skills: ['containment'] } },
  pivoting: { label: 'Entity-pivot drill: identity attack chain', reason: 'Pivot choices missed connectors — follow the identity chain.', selection: { level: 'L2', mode: 'guided', categories: ['auth-anomalies'], difficulty: 'intermediate', length: 'standard', skills: ['pivoting'] } },
  reporting: { label: 'Reporting drill: evidence-based triage summary', reason: 'Reports lacked artifacts/verdict — practice structured documentation.', selection: { level: 'L1', mode: 'guided', categories: ['phishing'], difficulty: 'standard', length: 'quick', skills: ['reporting'] } },
  intel: { label: 'Intel-weighting drill: C2 infrastructure', reason: 'Threat-intel evaluation needs calibration — weigh reputation correctly.', selection: { level: 'L3', mode: 'hunt', categories: ['c2'], difficulty: 'standard', length: 'standard', skills: ['intel'] } },
  classification: { label: 'Shift simulation: mixed queue triage', reason: 'Classification accuracy builds fastest on a mixed queue.', selection: { level: 'L1', mode: 'shift', categories: [], difficulty: 'standard', length: 'standard', skills: ['classification'] } },
  evidence: { label: 'Evidence-selection drill: decisive artifacts', reason: 'Evidence picks included non-decisive items — practice discrimination.', selection: { level: 'L1', mode: 'guided', categories: ['phishing'], difficulty: 'standard', length: 'quick', skills: ['evidence'] } },
}

export async function recommendNext(currentSkills?: Partial<Record<SkillId, SkillScore>>, lastSelection?: TrainingSelection, userId?: string): Promise<NextRecommendation[]> {
  let profile: SkillProfile | null = null
  if (!currentSkills) profile = await skillProfile(userId)
  const source = currentSkills ?? profile?.skills ?? {}
  const ranked = Object.entries(source)
    .map(([k, v]) => ({ id: k as SkillId, pct: v && v.max ? v.got / v.max : 0 }))
    .filter((x) => x.pct < 0.85)
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 2)
  const out: NextRecommendation[] = []
  for (const w of ranked) {
    const rec = SKILL_RECOMMENDATIONS[w.id]
    if (rec) out.push({ ...rec, reason: `${rec.reason} (current skill level: ${Math.round(w.pct * 100)}%)` })
  }
  if (out.length < 2) {
    const level = lastSelection?.level ?? 'L1'
    const fallback: NextRecommendation = level === 'L3'
      ? { label: 'Extended hunt: multi-stage intrusion', reason: 'Keep sharpening hunting at full length.', selection: { level: 'L3', mode: 'hunt', categories: ['multi-stage'], difficulty: 'advanced', length: 'extended', skills: ['queries', 'timeline'] } }
      : level === 'L2'
        ? { label: 'Full incident: kill-chain investigation', reason: 'Build correlation and scoping depth.', selection: { level: 'L2', mode: 'ir', categories: ['multi-stage'], difficulty: 'intermediate', length: 'full', skills: ['scoping', 'timeline'] } }
        : { label: 'Guided triage: phishing case', reason: 'Bank reps on the core L1 workflow.', selection: { level: 'L1', mode: 'guided', categories: ['phishing'], difficulty: 'standard', length: 'standard', skills: ['classification', 'evidence'] } }
    out.push(fallback)
  }
  return out.slice(0, 3)
}
