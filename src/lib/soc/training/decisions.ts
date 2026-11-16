// ============================================================
// CyberRange SOC — Training decision compiler & graders (v13)
// Compiles the per-level investigation decision script from the
// scenario's alert set and grades every answer SERVER-SIDE with
// partial credit and teaching feedback. Correct answers, rubrics
// and ground truth never leave this module.
// ============================================================

import type { PlatformAlert } from '@/lib/soc/store'
import type { DecisionDef, DecisionDTO, DecisionFeedback } from './types'
import type {
  AnalystLevel, LearningMode, ScenarioLength, Difficulty,
  SkillId, TrainingSelection,
} from './types'
import { difficultySpec, lengthSpec, DECISION_POINTS_MAX } from './types'
import type { AlertEntity, GroundTruth, Severity } from '@/lib/soc/shared/ids'
import { pick, rr } from '@/lib/soc/shared/ids'
import { coverageForTechnique } from '@/lib/soc/ioa'

/* ============================================================
   Option / decoy building blocks
   ============================================================ */

let optSeq = 0
function opt(label: string, detail?: string | { detail: string }): { id: string; label: string; detail?: string } {
  optSeq += 1
  return { id: `o${optSeq}`, label, detail: typeof detail === 'string' ? detail : detail?.detail }
}

function shuffleWith<T>(items: T[], decoys: T[]): T[] {
  const all = [...items, ...decoys]
  for (let i = all.length - 1; i > 0; i--) {
    const j = rr(0, i)
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  return all
}

const DECOY_EVIDENCE = [
  'The alert color coding in the queue view',
  'The antivirus vendor name in the alert header',
  'The number of alerts the queue received today',
  'The job title of the user in the HR directory',
  'The alert ID sequence number',
  'The detection engine version string',
]

/** Tier-gated tooling — mirrors the UI exactly: L1 has no Timeline / Hunt
 *  tabs, L2 has no Hunt tab. Hints compiled for a tier must never point at
 *  a tab that tier cannot open. */
const LOCKED_TABS_BY_LEVEL: Record<AnalystLevel, Set<string>> = {
  L1: new Set(['Timeline', 'Hunt (SPL/KQL)']),
  L2: new Set(['Hunt (SPL/KQL)']),
  L3: new Set([]),
}

/* ============================================================
   Evidence artifact extraction (real options from the alert)
   ============================================================ */

interface Artifact { key: string; label: string; detail?: string; tab: string }

function artifactsFor(a: PlatformAlert): Artifact[] {
  const out: Artifact[] = []
  const ev = a.evidence
  const hash = a.rawLog.match(/[a-f0-9]{64}/)?.[0]
  const domain = a.rawLog.match(/(?:hxxp:\/\/|https?:\/\/|qname="|ssl_cn:")([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/i)?.[1]
  if (hash) out.push({ key: 'hash', label: `File hash ${hash.slice(0, 16)}…`, detail: 'sha256 — pivot to sandbox verdict + estate-wide hunt', tab: 'Hunt (SPL/KQL)' })
  if (domain) out.push({ key: 'domain', label: `Domain ${domain}`, detail: 'attacker infrastructure — intel + DNS + proxy pivots', tab: 'Threat Intel' })
  if (a.srcIP && !a.srcIP.startsWith('10.') && !a.srcIP.startsWith('192.168.') && !a.srcIP.startsWith('172.16')) {
    out.push({ key: 'srcip', label: `External source IP ${a.srcIP}`, detail: 'intel reputation + any successful auth from it', tab: 'Entities' })
  }
  if (a.username && !/^\d+ accounts/.test(a.username)) out.push({ key: 'user', label: `Account ${a.username}`, detail: 'auth history, sessions, MFA events', tab: 'Identity' })
  if (a.hostname && !/internal-scan/.test(a.hostname)) out.push({ key: 'host', label: `Host ${a.hostname}`, detail: 'endpoint telemetry, process tree, network', tab: 'Endpoint' })
  if (ev?.endpoint?.processTree?.length) out.push({ key: 'procs', label: 'Process tree lineage', detail: `${ev.endpoint.processTree.length} processes — parent/child anomalies`, tab: 'Endpoint' })
  if (ev?.email) out.push({ key: 'email', label: 'Email headers & authentication (SPF/DKIM/DMARC)', detail: `${ev.email.attachments.length} attachment(s), ${ev.email.urls.length} URL(s)`, tab: 'Email' })
  if (ev?.identity?.authHistory?.length) out.push({ key: 'auth', label: 'Authentication history for the account', detail: `${ev.identity.authHistory.length} recent sign-ins with geo + result`, tab: 'Identity' })
  if (ev?.network?.connections?.length) out.push({ key: 'conns', label: 'Network connection records', detail: `${ev.network.connections.length} flows${ev.network.beacon ? ' + beacon statistics' : ''}`, tab: 'Network' })
  if (ev?.network?.dns?.length) out.push({ key: 'dns', label: 'DNS query log', detail: `${ev.network.dns.length} resolutions from this host`, tab: 'Network' })
  if (ev?.cloud?.apiCalls?.length) out.push({ key: 'cloud', label: 'Cloud API call log', detail: `${ev.cloud.apiCalls.length} control-plane calls`, tab: 'Cloud' })
  if (ev?.attackTimeline?.length) out.push({ key: 'atk-tl', label: 'Pre-detection attack timeline', detail: `${ev.attackTimeline.length} reconstructed events`, tab: 'Timeline' })
  if (a.enrichment.intelHits.length) out.push({ key: 'intel', label: `Threat-intel hits (${a.enrichment.intelHits.map((h) => h.source).join(', ')})`, detail: 'reputation context for the indicator', tab: 'Threat Intel' })
  if (ev?.mitre?.length) out.push({ key: 'mitre', label: `MITRE ATT&CK mapping (${a.mitreId})`, detail: `${a.mitreTactic} — technique context`, tab: 'MITRE' })
  if (ev?.events?.length) out.push({ key: 'events', label: 'Related OS/directory events', detail: `${ev.events.length} events (${ev.events.slice(0, 2).map((e) => e.name).join(', ')})`, tab: 'Logs' })
  // v77 — corporate records are decisive evidence: a covering change ticket
  // or an HR travel record settles authorization; prior activity on the same
  // infra settles "returning actor". Graded evidence-select now includes them.
  const corp = ev?.corp
  if (corp) {
    const covering = corp.changes.find((c) => c.covers)
    if (covering) out.push({ key: 'change-ticket', label: `Change ticket ${covering.id} — covers this activity`, detail: `${covering.title} (${covering.window}) — authorization confirmed`, tab: 'Context (HR/CMDB)' })
    if (corp.hr.travelNote) out.push({ key: 'hr-travel', label: `HR travel record — ${/NO approved travel/i.test(corp.hr.travelNote) ? 'no travel on file' : 'approved travel on file'}`, detail: 'the authorization pivot for foreign-geo sign-ins', tab: 'Context (HR/CMDB)' })
    if (corp.priors.some((p) => /attacker infra|campaign family/i.test(p.sameEntity))) out.push({ key: 'prior-infra', label: 'Prior SOC activity on the same attacker infrastructure', detail: 'returning-actor context from the priors list', tab: 'Context (HR/CMDB)' })
  }
  return out
}

/* ============================================================
   Script compiler
   ============================================================ */

export interface CompiledSet {
  alerts: { primary: PlatformAlert; chain: PlatformAlert[]; noise: PlatformAlert[] }
  selection: TrainingSelection
}

const T = DECISION_POINTS_MAX

/* ---- v29 · R10: level-aware hints --------------------------------
 * The same facts at every tier, a different coaching posture:
 *   L1 → one extra DIRECTIVE first hint — a navigational scaffold that
 *        names the strongest evidence tab this tier can actually open.
 *        It carries no verdict information.
 *   L2 → the compiled hints, unchanged (the baseline).
 *   L3 → the same hints with directive openers reframed as questions
 *        (Socratic): seniors get prompts to defend, not procedures to run.
 * The reframes are bounded pattern rewrites of the known directive openers;
 * an unmatched hint passes through untouched, so the pass can only soften
 * phrasing — it can never introduce or leak answer material. */
const SOCRATIC_REFRAMES: Array<[RegExp, (m: RegExpExecArray) => string]> = [
  [/^Work the checklist: (.+)$/, (m) => `Which checklist items actually decide the verdict — and what does each tell you? (${m[1]})`],
  [/^Start from the (.+?) tab: (.+)$/, (m) => `What does the ${m[1]} tab prove here? ${m[2]}`],
  [/^Check the Entities tab — (.+)$/, (m) => `What does the Entities tab add beyond the raw log? ${m[1]}`],
  [/^Compare entities across alerts: (.+)$/, (m) => `What would entity overlap across these alerts mean? ${m[1]}`],
  [/^Walk each correlated alert and list (.+)$/, (m) => `For each correlated alert, can you enumerate ${m[1]}`],
  [/^Anchor on the timestamp column — (.+)$/, (m) => `Does your ordering survive the clock? ${m[1]}`],
  [/^Look for the artifacts tied to the technique: (.+)$/, (m) => `Which artifacts must this technique leave behind? ${m[1]}`],
  [/^Eliminate queries that search nothing discriminating — (.+)$/, (m) => `Is a query that searches nothing discriminating still a hunt? ${m[1]}`],
  [/^Distinguish carefully: (.+)$/, (m) => `Is the detection wrong — or is the activity authorized? ${m[1]}`],
]

function socratize(hint: string): string {
  for (const [re, rewrite] of SOCRATIC_REFRAMES) {
    const m = re.exec(hint)
    if (m) return rewrite(m)
  }
  return hint
}

/** Server DTO projection — strips all grading material before anything leaves
 *  the process. This is the ONLY sanctioned way to ship a decision to the UI. */
export function toDecisionDTO(d: DecisionDef): DecisionDTO {
  const { correct, grading, alertGroundTruth, hintPenalty, ...dto } = d as unknown as Record<string, unknown>
  void correct; void grading; void alertGroundTruth; void hintPenalty
  return JSON.parse(JSON.stringify(dto)) as DecisionDTO
}

/* ---- v76: calibration readout for a graded classify decision ----
 * Mirrors the grader's bands: overconfident = ≥75% on a wrong/partial call,
 * underconfident = <75% on a correct one, well-calibrated = the rest.
 * Exported for the engine's report aggregation. */
export function calibrationOf(d: DecisionDef): 'well-calibrated' | 'overconfident' | 'underconfident' | null {
  if (d.kind !== 'classify' || d.confidenceScale == null || !d.answered) return null
  const obj = (d.lastAnswer ?? {}) as { confidence?: number }
  const conf = typeof obj.confidence === 'number' ? obj.confidence : null
  if (conf == null) return null
  const correct = d.verdict === 'correct'
  if (!correct && conf >= 75) return 'overconfident'
  if (correct && conf < 75) return 'underconfident'
  return 'well-calibrated'
}

/** Trim a compiled script to the selection's decision cap WITHOUT dropping
 *  core decisions (classify / summary / scoping / tuning). Optional decisions
 *  (evidence-select, pivots, escalations, extra queries) are dropped first,
 *  preserving the original pedagogical order of whatever remains. */
const CORE_KINDS = new Set<string>([
  'classify', 'summary', 'prioritize', 'related-select', 'scope-select',
  'containment-select', 'tune', 'rule-review', 'hypothesis',
])
function trimToCap(list: DecisionDef[], cap: number): DecisionDef[] {
  if (list.length <= cap) return list
  const kept: DecisionDef[] = []
  let n = 0
  for (const d of list) if (CORE_KINDS.has(d.kind)) { kept.push(d); n += 1 }
  for (const d of list) {
    if (n >= cap) break
    if (!CORE_KINDS.has(d.kind)) { kept.push(d); n += 1 }
  }
  // renumber steps 1..N so the UI progress never shows gaps
  return kept.sort((a, b) => a.step - b.step).map((d, i) => ({ ...d, step: i + 1 }))
}

export function compileScript(set: CompiledSet): DecisionDef[] {
  const { alerts, selection } = set
  const { level } = selection
  // v25: mode/level compatibility is enforced server-side, not just dimmed in
  // the UI — hunt/ir/detection compile senior tooling whose hints and decisions
  // assume tabs L1 cannot open. An L1 request for those modes falls back to
  // the L1 discipline instead of compiling decisions that point at locked tools.
  let mode = selection.mode
  if (level === 'L1' && (mode === 'ir' || mode === 'hunt' || mode === 'detection')) mode = 'guided'
  const diff = difficultySpec(selection.difficulty)
  const len = lengthSpec(selection.length)
  const primary = alerts.primary
  const chain = alerts.chain
  const isChain = chain.length > 0
  const out: DecisionDef[] = []
  let step = 0
  const push = (d: Omit<DecisionDef, 'step'>) => {
    step += 1
    out.push({ ...d, step, hints: levelizeHints(d) })
  }

  /* ---- helpers bound to this scenario ---- */

  // strongest evidence tab this tier can actually OPEN (never a locked one)
  const lockedTabs = LOCKED_TABS_BY_LEVEL[level]
  const firstOpenTab = (arts: Artifact[]): string =>
    arts.find((x) => !lockedTabs.has(x.tab))?.tab ?? 'Logs'

  // v29 · R10: resolve a decision's alert for the L1 starter hint
  const alertById = (id: string): PlatformAlert | undefined =>
    [alerts.primary, ...alerts.chain, ...alerts.noise].find((a) => a.id === id)

  function levelizeHints(d: Omit<DecisionDef, 'step'>): string[] {
    const base = d.hints ?? []
    if (!base.length) return base
    if (level === 'L1') {
      const owner = (d.alertId ? alertById(d.alertId) : undefined) ?? alerts.primary
      const tab = firstOpenTab(artifactsFor(owner))
      return [`Start here: open the ${tab} tab and read the raw evidence end-to-end before you answer.`, ...base]
    }
    if (level === 'L3') return base.map(socratize)
    return base
  }

  const classifyDecision = (a: PlatformAlert, opts?: { points?: number; skills?: SkillId[]; promptPrefix?: string; withConfidence?: boolean }): Omit<DecisionDef, 'step'> => {
    const arts = artifactsFor(a)
    // v76: calibrated classification — the verdict answer carries a confidence
    // band (midpoints 50–95) graded for calibration alongside correctness.
    // The script assembly decides per mode where it applies: shift queues keep
    // queue items as fast single-clicks and ask for confidence on the primary
    // only; guided/independent/ir/hunt/detection ask on the primary classify.
    const withConf = opts?.withConfidence ?? false
    return {
      id: `${a.id}-classify`, kind: 'classify', alertId: a.id,
      prompt: `${opts?.promptPrefix ?? ''}You have examined the evidence for this alert. What is your disposition?`,
      context: 'True Positive = malicious activity. False Positive = the detection logic is wrong. Benign True Positive = real activity, but authorized.',
      confidenceScale: withConf ? [50, 60, 70, 80, 90, 95] : undefined,
      skills: opts?.skills ?? (level === 'L1' ? ['classification', 'fp-analysis'] : ['classification']),
      points: opts?.points ?? T.classify,
      grading: 'classify',
      correct: a.groundTruth,
      alertGroundTruth: a.groundTruth,
      hints: [
        `Work the checklist: ${a.evidence?.checklist.slice(0, 2).join('; ') ?? 'raw log, enrichment, related events'}.`,
        `Ask: does the evidence show REAL malicious behavior, authorized activity, or a detection-logic error? The ${firstOpenTab(arts)} tab holds the strongest tell.`,
        `Distinguish carefully: a correct detection on authorized activity is NOT a false positive — it is a benign true positive.`,
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const evidenceDecision = (a: PlatformAlert): Omit<DecisionDef, 'step'> => {
    const arts = artifactsFor(a)
    // decisive artifacts: hash/domain/intel/attack timeline + the category-specific ones
    // v77: corporate records (covering change ticket, HR travel record, prior
    // attacker-infra activity) count as decisive — authorization evidence is
    // what separates TP from BTP, and returning-actor priors settle intent.
    const decisive = arts.filter((x) => ['hash', 'domain', 'srcip', 'auth', 'procs', 'email', 'conns', 'dns', 'cloud', 'intel', 'change-ticket', 'hr-travel', 'prior-infra'].includes(x.key)).slice(0, 6)
    const decoyCount = Math.max(1, Math.round(diff.decoyRate * 3))
    const decoys = Array.from({ length: decoyCount }, () => DECOY_EVIDENCE[rr(0, DECOY_EVIDENCE.length - 1)]).filter((v, i, arr) => arr.indexOf(v) === i).map((v) => opt(v))
    return {
      id: `${a.id}-evidence`, kind: 'evidence-select', alertId: a.id,
      prompt: 'Before you disposition: which pieces of evidence are DECISIVE for the verdict on this alert?',
      context: 'Select every artifact that materially changes your judgment. Non-evidence items earn nothing.',
      options: shuffleWith(decisive.map((x) => ({ id: x.key, label: x.label, detail: x.detail })), decoys),
      minSelections: 1, maxSelections: decisive.length + decoys.length,
      skills: ['evidence', 'logs'],
      points: T['evidence-select'],
      grading: 'set',
      correct: { ids: decisive.map((x) => x.key) },
      hints: [
        'Decisive evidence answers "is this real activity and is it authorized?" — generic metadata never does.',
        `Start from the ${firstOpenTab(arts)} tab: the artifact that carries the attacker's action (hash, domain, auth pattern) is always decisive.`,
        `Strong answers here cite ${decisive.slice(0, 3).map((x) => x.key).join(', ')}.`,
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const pivotDecision = (a: PlatformAlert, peers: PlatformAlert[]): Omit<DecisionDef, 'step'> => {
    const ents: AlertEntity[] = a.entities ?? []
    const links = (e: AlertEntity) => peers.some((p) => p.entities?.some((x) => x.type === e.type && x.value === e.value))
      || (e.value && a.rawLog.includes(e.value) && /domain|file|ip/.test(e.type))
    const good = ents.filter(links).slice(0, 4)
    const neutral = ents.filter((e) => !good.includes(e)).slice(0, 2)
    const decoys = [
      opt(`workstation ${pick(['hr-wks-99', 'it-wks-77', 'dev-wks-31'])} (no relation to this alert)`),
      opt(`account ${pick(['guest', 'temp-intern', 'printer_svc'])} (appears nowhere in the evidence)`),
    ]
    return {
      id: `${a.id}-pivot`, kind: 'entity-pivot', alertId: a.id,
      prompt: 'Which entity should you pivot on NEXT to expand or rule out the investigation?',
      context: 'The best pivot follows the artifact that connects this alert to other activity — infrastructure and file artifacts beat generic account context.',
      options: shuffleWith(
        good.map((e) => ({ id: e.value, label: `${e.type}: ${e.value}`, detail: e.role })),
        [...neutral.map((e) => ({ id: `n-${e.value}`, label: `${e.type}: ${e.value}`, detail: 'present in the alert, weaker pivot' })), ...decoys.slice(0, diff.decoyRate > 0.4 ? 2 : 1)],
      ),
      skills: ['pivoting', 'intel'],
      points: T['entity-pivot'],
      grading: 'exact',
      correct: good[0]?.value,
      hints: [
        'Pivot on what the attacker TOUCHED, not on context: domains, hashes, external IPs.',
        'Check the Entities tab — the entity whose value also appears in the raw log infrastructure is the connector.',
        good[0] ? `The strongest connector here is the ${good[0].type} ${good[0].value}.` : 'Any entity repeated across sources is the connector.',
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const relatedDecision = (queue: PlatformAlert[], chainIds: string[]): Omit<DecisionDef, 'step'> => {
    return {
      id: 'related-select', kind: 'related-select',
      prompt: 'Which alerts in the queue belong to the SAME campaign as your primary alert?',
      context: 'Shared infrastructure (IP/domain/hash), same host/user, and tight timing are correlation signals. Timing alone is NOT proof.',
      options: shuffleWith(
        queue.map((x) => ({ id: x.id, label: `${x.severity} · ${x.type} — ${x.title.slice(0, 72)}`, detail: `${x.source} · ${x.createdAt.slice(11, 19)} UTC` })),
        [],
      ),
      minSelections: 1, maxSelections: queue.length,
      skills: ['pivoting', 'timeline', 'intel'],
      points: T['related-select'],
      grading: 'set',
      correct: { ids: chainIds },
      hints: [
        'Compare entities across alerts: the same external IP, attacker domain or file hash is CONFIRMED infrastructure sharing — that is the campaign signal.',
        'A shared host or account alone is NOT campaign membership: authorized activity hits the same assets all the time. Infrastructure is what links attackers.',
        `${chainIds.length} of the ${queue.length} queue alerts share confirmed attacker infrastructure with the primary; the rest merely touch the same assets or are unrelated noise.`,
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const timelineDecision = (a: PlatformAlert): Omit<DecisionDef, 'step'> => {
    const tl = a.evidence?.attackTimeline ?? []
    const items = tl.slice(0, 5)
    return {
      id: `${a.id}-timeline`, kind: 'timeline-order', alertId: a.id,
      prompt: 'Reconstruct the attack story: order these pre-detection events chronologically (earliest first).',
      context: 'Use the Timeline tab and event timestamps. A defensible timeline is the backbone of every incident report.',
      options: shuffleWith(
        items.map((e) => ({ id: e.ts, label: e.event, detail: e.actor })),
        [],
      ),
      skills: ['timeline', 'logs'],
      points: T['timeline-order'],
      grading: 'order',
      correct: { order: items.map((e) => e.ts) },
      hints: [
        'Anchor on the timestamp column — the story must agree with the clock.',
        'Reconnaissance and delivery always precede execution; C2 follows execution.',
        'The Timeline tab lists these same events in true order — reconstruct before you peek.',
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const scopeDecision = (peers: PlatformAlert[], primary: PlatformAlert): Omit<DecisionDef, 'step'> => {
    const all = [primary, ...peers]
    const hosts = new Set(all.map((x) => x.hostname).filter((h) => h && !/internal-scan/.test(h)))
    const users = new Set(all.map((x) => x.username).filter((u) => u && !/\d+ accounts/.test(u) && u !== 'red-team' && u !== 'marketing'))
    const ips = new Set(all.flatMap((x) => {
      const out: string[] = []
      if (x.dstIP && !x.dstIP.startsWith('10.') && !x.dstIP.startsWith('192.168.')) out.push(x.dstIP)
      return out
    }))
    const correct: string[] = [...hosts, ...users, ...ips].slice(0, 8)
    const decoys = [opt(`domain-controller-99 (never appears in the evidence)`), opt(`fin-wks-77 (unrelated asset)`), opt('svc_print (no relation)')]
    return {
      id: 'scope-select', kind: 'scope-select',
      prompt: 'Scope the incident: which assets, accounts and external infrastructure are AFFECTED or INVOLVED?',
      context: 'Scope = everything the campaign touched across all correlated alerts. Include attacker infrastructure; exclude assets with no evidence.',
      options: shuffleWith(correct.map((v) => ({ id: v, label: v })), decoys),
      minSelections: 1, maxSelections: correct.length + decoys.length,
      skills: ['scoping', 'pivoting'],
      points: T['scope-select'],
      grading: 'set',
      correct: { ids: correct },
      hints: [
        'Walk each correlated alert and list its host, account and external IP — the union is your scope.',
        'The Campaign tab of each alert lists shared entities; every confirmed one belongs in scope.',
        `A complete scope here names ~${correct.length} entities including attacker infrastructure.`,
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const containmentDecision = (a: PlatformAlert): Omit<DecisionDef, 'step'> => {
    const recommended = a.actions.slice(0, 4)
    const overreach = [
      'Power off the affected host immediately (destroys volatile memory evidence)',
      'Reimage every endpoint in the subnet as a precaution',
      'Disable the domain admin account organization-wide',
      'Delete the alert and wait 24h to see if it recurs',
    ]
    const gt = a.groundTruth
    const correctIds = gt === 'False Positive'
      ? ['Document the false positive with a reason code for detection tuning']
      : gt === 'Benign True Positive'
        ? ['Document the authorization reference and notify the asset owner']
        : recommended
    const options = gt === 'True Positive'
      ? shuffleWith(recommended.map((x) => ({ id: x, label: x })), overreach.slice(0, 1 + Math.round(diff.decoyRate * 2)).map((x) => ({ id: x, label: x })))
      : shuffleWith(
          [...recommended.slice(0, 2).map((x) => ({ id: `doc-${x}`, label: x })), { id: correctIds[0], label: correctIds[0] }],
          [...overreach.map((x) => ({ id: x, label: x }))],
        )
    return {
      id: `${a.id}-contain`, kind: 'containment-select', alertId: a.id,
      prompt: gt === 'False Positive'
        ? 'This activity looks authorized/misfired. Which containment posture is PROPORTIONATE?'
        : gt === 'Benign True Positive'
          ? 'The activity is real but authorized. Which actions are justified?'
          : 'Confirmed malicious. Which containment actions do you execute — and in what spirit?',
      context: 'Containment must match the verdict: real attacks get containment; authorized activity gets documentation; overreach has operational cost.',
      options,
      minSelections: 1, maxSelections: options.length,
      skills: ['containment', 'fp-analysis'],
      points: T['containment-select'],
      grading: 'set',
      correct: { ids: correctIds },
      hints: [
        'Ask what an attacker still has if you execute ONLY this list — and what the business loses if the verdict is wrong.',
        'For authorized activity: document + notify. For real attacks: isolate, block, preserve evidence — never power off first.',
        gt === 'True Positive' ? 'All four recommended actions apply; the destructive overreach options cost evidence or availability.' : 'Documentation is the action; anything disruptive is overreach.',
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const escalateDecision = (a: PlatformAlert): Omit<DecisionDef, 'step'> => {
    const gt = a.groundTruth
    let correctTier = 0
    if (gt === 'True Positive') correctTier = a.severity === 'Critical' ? 2 : a.severity === 'High' ? 1 : 0
    return {
      id: `${a.id}-escalate`, kind: 'escalate', alertId: a.id,
      prompt: 'Escalation decision: where does this alert go after your triage?',
      context: 'Tier 2 investigates and contains. Tier 3/IR handles multi-host or critical impact. CSIRT emergency is for organization-threatening, ongoing incidents. FP/benign closes at L1 with documentation.',
      options: [
        { id: '0', label: 'Close at L1 — resolve with documentation', detail: 'no escalation needed' },
        { id: '1', label: 'Escalate to Tier 2 (Senior Analyst)', detail: 'investigation + containment handoff' },
        { id: '2', label: 'Escalate to Tier 3 / IR team', detail: 'critical or multi-host impact' },
      ],
      skills: ['containment', 'classification'],
      points: T.escalate,
      grading: 'escalate',
      correct: correctTier,
      hints: [
        'Escalation follows severity AND verdict: malicious Critical → IR; malicious High → Tier 2; everything non-malicious closes at L1.',
        'Over-escalation burns emergency capacity; under-escalation leaves the attacker a window. Match the tier to impact.',
        `Given the evidence you documented, this is ${a.severity} severity — let that drive the tier.`,
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const summaryDecision = (a: PlatformAlert, label: string): Omit<DecisionDef, 'step'> => {
    const rubric: string[] = []
    const hash = a.rawLog.match(/[a-f0-9]{64}/)?.[0]
    const domain = a.rawLog.match(/([a-z0-9][a-z0-9.-]*\.(?:com|net|org|xyz|info|top))/i)?.[1]
    if (a.hostname) rubric.push(a.hostname)
    if (a.username && !/\d+ accounts/.test(a.username)) rubric.push(a.username)
    if (a.srcIP) rubric.push(a.srcIP)
    if (hash) rubric.push(hash.slice(0, 12))
    if (domain) rubric.push(domain)
    rubric.push(a.mitreId)
    if (a.detectionRule) rubric.push(a.detectionRule)
    const verdictTerms: Record<GroundTruth, string[]> = {
      'True Positive': ['true positive', 'malicious', 'compromis', 'attack', 'contain', 'isolate', 'escalat'],
      'False Positive': ['false positive', 'legitimate', 'authorized activity', 'tune', 'benign', 'not malicious', 'no attack'],
      'Benign True Positive': ['benign true positive', 'authorized', 'approved', 'legitimate', 'document'],
    }
    return {
      id: `${a.id}-summary`, kind: 'summary', alertId: a.id,
      prompt: label,
      context: 'Write it so another analyst can act on it: what happened (with artifacts), what it means (verdict), what you recommend. Cite concrete values — host, account, IP/domain/hash, technique.',
      minLength: diff.summaryMinLen,
      placeholder: 'At <time UTC>, <host/user> … The evidence shows … Verdict: … Recommended action: …',
      skills: ['reporting'],
      points: T.summary,
      grading: 'text',
      correct: { rubric, minLen: diff.summaryMinLen, verdictTerms: verdictTerms[a.groundTruth] },
      hints: [
        'Structure: WHAT happened → WHICH artifacts prove it → VERDICT → RECOMMENDED action.',
        'Reference at least: ' + rubric.slice(0, 3).join(', ') + '.',
        'A report without the verdict or without artifacts is not actionable — graders and auditors both reject it.',
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  /* ---- L3 lab decisions ---- */

  const hypothesisDecision = (a: PlatformAlert): Omit<DecisionDef, 'step'> => {
    const strong = opt(
      `${a.mitreTactic} hypothesis: ${a.type} activity leaves ${/DNS/i.test(a.mitreName) ? 'high-entropy DNS queries' : /Beacon|C2/i.test(a.mitreName) ? 'periodic egress with low jitter' : /Credential/i.test(a.mitreName) ? 'failure bursts against valid accounts' : 'host artifacts (process, file, registry) consistent with the technique'} — test across all telemetry for ${a.hostname}/${a.username}.`,
      { detail: 'specific, testable, tied to observable artifacts' },
    )
    const vague = opt('Someone may be doing something suspicious on the network — search everything for bad activity.', { detail: 'too broad to test' })
    const wrong = opt('Assume the EDR already caught everything — hunt only the hash from the alert and close the hypothesis.', { detail: 'not a hypothesis; closes the investigation' })
    return {
      id: 'hypothesis', kind: 'hypothesis',
      prompt: 'State your hunting hypothesis before touching the data. Which hypothesis is WORTH testing?',
      context: 'A good hunt hypothesis is specific (technique + assets + expected artifact), testable with available telemetry, and falsifiable.',
      options: shuffleWith([strong, vague, wrong], []),
      skills: ['queries', 'intel'],
      points: T.hypothesis,
      grading: 'exact',
      correct: strong.id,
      hints: [
        'If you cannot picture the query that would prove it wrong, it is not a hypothesis.',
        'Strong hypotheses name the technique, the expected artifact and the scope (host/user/window).',
        'Hunting the alert\'s own hash is a triage pivot, not a hunt — the hypothesis must generalize.',
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const queryDecision = (a: PlatformAlert, which: number): Omit<DecisionDef, 'step'> => {
    const hq = a.huntQueries ?? []
    if (!hq.length) {
      // no preset queries on this alert — fall back to a distinct-id classify
      const fallback = classifyDecision(a)
      return { ...fallback, id: `query-${which}-fallback` }
    }
    const good = hq[which % hq.length]
    const wrongs: Array<{ id: string; label: string; detail?: string }> = [
      opt(`index=main "error" | stats count\n| where count > 0`, { detail: 'searches nothing relevant to the hypothesis' }),
      opt(`index=* "${a.username}" earliest=-90d\n| head 100000`, { detail: 'unscoped keyword dump — no fields, no window discipline' }),
      opt(`index=edr hash=* action=allowed\n| stats count by host`, { detail: 'counts everything allowed — no discriminator' }),
    ]
    return {
      id: `query-${which}`, kind: 'query-select',
      prompt: which === 0
        ? 'Which query BEST tests the hypothesis across the estate?'
        : 'Which follow-up query best EXPANDS the finding to other hosts?',
      context: 'A good hunting query: right tables for the artifact, tight time window, discriminating aggregation — not a keyword flood.',
      options: shuffleWith([{ id: good.label, label: `${good.engine}: ${good.label}`, detail: good.query.split('\n')[0] }], wrongs),
      skills: ['queries'],
      points: T['query-select'],
      grading: 'exact',
      correct: good.label,
      hints: [
        'Eliminate queries that search nothing discriminating — "count everything" is not a hunt.',
        `The right query pivots on the ${/domain/i.test(good.label) ? 'domain' : /hash/i.test(good.label) ? 'hash' : 'entity'} across SOURCES, with an aggregation.`,
        // v25: never point a tier at a tab it cannot open (L2 has the Hunt tab locked)
        level === 'L3'
          ? 'The Hunt (SPL/KQL) tab ships the real candidate queries — read what each one finds.'
          : 'Judge each candidate on the same three axes: right tables for the artifact, tight window, discriminating aggregation.',
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const findingsDecision = (a: PlatformAlert): Omit<DecisionDef, 'step'> => {
    const tl = a.evidence?.attackTimeline ?? []
    const rows = tl.slice(0, 6).map((e) => ({
      id: e.ts, label: `${e.ts.slice(11, 19)} UTC — ${e.event}`, detail: `${e.actor}${e.details ? ` · ${e.details}` : ''}`,
    }))
    const benignRows = [
      { id: 'b1', label: '02:14:11 UTC — scheduled backup job completed (svc_backup)', detail: 'matches nightly ETL window' },
      { id: 'b2', label: '03:02:40 UTC — antivirus definition update from vendor CDN', detail: 'known-good publisher, expected cadence' },
    ]
    return {
      id: 'findings', kind: 'findings',
      prompt: 'The hunt queries returned these rows. Mark every row that is SUSPICIOUS (hunt-worthy).',
      context: 'Separate signal from baseline noise: attacker artifacts vs scheduled jobs and vendor updates.',
      options: shuffleWith(rows, benignRows),
      minSelections: 1, maxSelections: rows.length + benignRows.length,
      skills: ['evidence', 'timeline', 'fp-analysis'],
      points: T.findings,
      grading: 'set',
      correct: { ids: rows.map((r) => r.id) },
      hints: [
        'Look for the artifacts tied to the technique: unusual parents, new persistence, external infra.',
        'Scheduled jobs with expected windows and vendor CDNs are baseline — even at odd hours.',
        `${rows.length} rows carry the attack story; the other two are the benign baseline.`,
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  /** v48 R16: the detection-gap decision — which benign/FP queue items would
   *  the CURRENT rule pack MISS? Correct = queue items whose technique no
   *  IOA rule watches (a real gap); distractors = benign items an existing
   *  rule family already covers. Skipped when the noise happens to be fully
   *  covered or nothing is covered — the decision must stay answerable. */
  const detectionGapDecision = (noise: PlatformAlert[]): Omit<DecisionDef, 'step'> | null => {
    const benign = noise.filter((x) => {
      const gt = x.groundTruth
      return gt !== 'True Positive'
    })
    const uncovered = benign.filter((x) => coverageForTechnique(x.mitreId).length === 0)
    const covered = benign.filter((x) => coverageForTechnique(x.mitreId).length > 0)
    if (!uncovered.length || !covered.length) return null
    const opt = (x: PlatformAlert, coveredHere: boolean) => ({
      id: x.id,
      label: `${x.severity} · ${x.type} — ${x.title.slice(0, 70)}`,
      detail: coveredHere
        ? `MITRE ${x.mitreId} — ${coverageForTechnique(x.mitreId)[0]?.name ?? 'covered'} watches this family`
        : `MITRE ${x.mitreId} — no rule in the pack watches this technique`,
      _covered: coveredHere,
    })
    const gaps = uncovered.slice(0, 4).map((x) => opt(x, false))
    const watched = covered.slice(0, 3).map((x) => opt(x, true))
    const all = shuffleWith(gaps, watched)
    return {
      id: 'detection-gap', kind: 'detection-gap',
      prompt: 'Detection gap analysis: which of these benign queue items would your CURRENT rule pack MISS entirely?',
      context: 'A rule pack covers techniques, not severities. A benign template carrying an unwatched technique is the gap a real attacker would drive through — cover it, or accept and document the risk.',
      options: all.map(({ _covered, ...o }) => o),
      minSelections: 1, maxSelections: 4,
      skills: ['detection-tuning', 'fp-analysis'],
      points: T['rule-review'],
      grading: 'set',
      correct: { ids: gaps.map((g) => g.id) },
      hints: [
        'Check each item\'s MITRE id against what the IOA pack actually watches — not how noisy the alert is.',
        'An item sharing a technique family with an existing rule is covered, even if it fires annoyingly.',
        `${gaps.length} item${gaps.length === 1 ? '' : 's'} sit outside every rule's technique family — those are the gaps.`,
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const tuneDecision = (a: PlatformAlert): Omit<DecisionDef, 'step'> => {
    const rule = a.detectionRule ?? 'DETECTION-RULE'
    const good = opt(`Tune ${rule}: require the malicious precondition (e.g. failures>threshold AND external source AND no matching scheduled job) and allowlist the verified benign pattern`, { detail: 'raises precision, keeps TP coverage' })
    const disable = opt(`Disable ${rule} — it produces false positives`, { detail: 'destroys coverage: real attacks of this type go blind' })
    const lower = opt(`Lower the threshold of ${rule} to catch more`, { detail: 'increases noise — the opposite of tuning' })
    const widen = opt(`Widen the time window of ${rule} to 24h and keep everything else`, { detail: 'more matching events, same precision problem' })
    return {
      id: 'tune', kind: 'tune',
      prompt: `Detection engineering: ${rule} fired on activity you judged non-malicious. What is the RIGHT tuning?`,
      context: 'Tuning must raise precision WITHOUT losing true-positive coverage. Every change needs a documented reason.',
      options: shuffleWith([good, disable, lower, widen], []),
      skills: ['detection-tuning', 'fp-analysis'],
      points: T.tune,
      grading: 'exact',
      correct: good.id,
      hints: [
        'The rule logic must still catch the real attack — any tuning that blinds it is a coverage loss.',
        'Add the benign condition you verified (allowlist / precondition), never the rule itself.',
        'Lowering thresholds multiplies noise; widening windows multiplies review time. Neither raises precision.',
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const ruleReviewDecision = (a: PlatformAlert): Omit<DecisionDef, 'step'> => {
    const rule = a.detectionRule ?? 'RULE'
    const fire = [
      opt(`${rule} fires: ${rr(120, 400)} failed SSH logins from one external IP against valid users in 10m`, { detail: 'matches the attack pattern the rule was built for' }),
      opt(`${rule} fires: encoded PowerShell -enc download cradle from a user-writable path`, { detail: 'matches the malicious precondition' }),
    ]
    const noFire = [
      opt(`${rule} fires: ${rr(500, 2000)} LDAP binds from the batch server, ALL succeeded, matches nightly ETL window`, { detail: 'volume without the failure signature — should NOT alert once tuned' }),
      opt(`${rule} fires: approved Nessus scanner sweeping 40 ports from the vuln-management subnet`, { detail: 'authorized source — allowlist candidate' }),
    ]
    return {
      id: 'rule-review', kind: 'rule-review',
      prompt: `Rule review: which of these events SHOULD ${rule} fire on (true positives of its intent)?`,
      context: 'A detection rule exists to catch a specific malicious pattern. Test it mentally against benign lookalikes before tuning.',
      options: shuffleWith(fire, noFire),
      minSelections: 1, maxSelections: 4,
      skills: ['detection-tuning', 'logs'],
      points: T['rule-review'],
      grading: 'set',
      correct: { ids: fire.map((f) => f.id) },
      hints: [
        'The rule\'s intent is the malicious pattern in its description — not "anything that looks vaguely like it".',
        'Volume without the failure signature and authorized scanner sources are the classic benign lookalikes.',
        'The two events matching the attack preconditions are the true positives of intent.',
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  const prioritizeDecision = (queue: PlatformAlert[]): Omit<DecisionDef, 'step'> => {
    const ranked = [...queue].sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))
    const best = ranked[0]
    return {
      id: 'prioritize', kind: 'prioritize',
      prompt: 'Your shift queue: which alert do you work FIRST?',
      context: 'Priority = severity × confidence × business impact, with "ongoing and uncontained" beating everything. Risk scores help, but read what the alert claims is happening.',
      options: shuffleWith(
        queue.map((x) => ({ id: x.id, label: `${x.severity} · ${x.type} — ${x.title.slice(0, 60)}`, detail: `risk ${x.riskScore ?? '?'} · ${x.source}` })),
        [],
      ),
      skills: ['classification', 'evidence'],
      points: T.prioritize,
      grading: 'exact',
      correct: best.id,
      hints: [
        'Ongoing malicious activity on a critical asset outranks everything — check asset role and whether impact is still spreading.',
        `The ${best.severity} alert carries risk score ${best.riskScore} — highest in the queue.`,
        'Low-severity noise can wait; a Critical alert ages badly. Queue order is a judgment call, not FIFO.',
      ],
      hintPenalty: diff.hintPenalty,
    }
  }

  /* ---- assemble per mode + level ---- */

  const cap = len.decisionCap
  const addOptional = (): number => len.extraDecisions

  if (mode === 'shift') {
    const queueAlerts = [primary, ...chain, ...alerts.noise]
    push(prioritizeDecision(queueAlerts))
    for (const qa of queueAlerts.slice(0, Math.max(2, cap - 1))) {
      push(classifyDecision(qa, { points: 12, promptPrefix: `Queue item ${qa.id}: ` }))
    }
    push(summaryDecision(primary, 'Shift debrief: write your shift summary — what you worked, what you escalated and why, what remains open.'))
    return out.slice(0, cap + 1)
  }

  if (mode === 'ir') {
    const queueAlerts = [primary, ...chain, ...alerts.noise]
    push(relatedDecision(queueAlerts, chain.map((x) => x.id)))
    push(timelineDecision(primary))
    push(pivotDecision(primary, chain))
    push(classifyDecision(primary, { promptPrefix: 'For the campaign as a whole: ', withConfidence: true }))
    if (isChain) push(scopeDecision(chain, primary))
    push(containmentDecision(primary))
    push(escalateDecision(primary))
    push(summaryDecision(primary, 'Incident assessment: write the incident report — timeline, scope, verdict, containment and recommendations.'))
    return trimToCap(out, cap + addOptional())
  }

  if (mode === 'hunt') {
    push(hypothesisDecision(primary))
    push(queryDecision(primary, 0))
    // v25: findings needs a reconstructed timeline to discriminate — skip on
    // alerts without one instead of compiling an unanswerable empty set.
    if ((level === 'L3' || len.extraDecisions > 0) && (primary.evidence?.attackTimeline?.length ?? 0) >= 2) push(findingsDecision(primary))
    push(queryDecision(primary, 1))
    push(pivotDecision(primary, chain))
    push(classifyDecision(primary, { withConfidence: true }))
    push(summaryDecision(primary, 'Hunt report: document the hypothesis, queries run, findings with evidence, and your conclusion.'))
    return trimToCap(out, cap + addOptional())
  }

  if (mode === 'detection') {
    const gapDecision = detectionGapDecision(alerts.noise)
    if (gapDecision) push(gapDecision)
    push(ruleReviewDecision(primary))
    push(findingsDecision(primary))
    push(tuneDecision(primary))
    push(classifyDecision(primary, { promptPrefix: 'After reviewing the rule against the evidence: ', withConfidence: true }))
    push(summaryDecision(primary, 'Tuning report: document the rule, the benign lookalikes, the tuning you recommend and the coverage rationale.'))
    return trimToCap(out, cap + addOptional())
  }

  // guided / independent — each level runs its OWN discipline, not the same
  // script with one step swapped:
  //   L1  triage            evidence → disposition → containment → escalation → report
  //   L2  investigation     correlation → pivot → timeline → disposition → scoping → response
  //   L3  hunt & detection  hypothesis → query → findings → disposition → tuning → report
  if (level === 'L1') {
    if (mode === 'independent') {
      push(classifyDecision(primary, { withConfidence: true }))
      push(evidenceDecision(primary))
      push(containmentDecision(primary))
      push(summaryDecision(primary, 'Triage summary: document your evidence-based conclusion.'))
    } else {
      push(evidenceDecision(primary))
      push(classifyDecision(primary, { withConfidence: true }))
      push(containmentDecision(primary))
      push(escalateDecision(primary))
      push(summaryDecision(primary, 'Triage summary: document what happened, your verdict and the recommended action.'))
    }
  } else if (level === 'L2') {
    // L2 is the investigator tier: correlation, timeline and scoping are the
    // CORE of the script — also on single alerts (scoped from the primary's
    // own entities), not only on chains.
    if (isChain) push(relatedDecision([primary, ...chain, ...alerts.noise], chain.map((x) => x.id)))
    if ((primary.evidence?.attackTimeline?.length ?? 0) >= 3) push(timelineDecision(primary))
    push(pivotDecision(primary, chain))
    push(classifyDecision(primary, { withConfidence: true }))
    push(isChain ? scopeDecision(chain, primary) : scopeDecision([primary], primary))
    push(containmentDecision(primary))
    if (mode === 'guided') push(escalateDecision(primary))
    push(summaryDecision(primary, isChain ? 'Incident assessment: document the campaign story, scope and recommended response.' : 'Investigation assessment: document your findings, the scoped impact and recommended response.'))
  } else {
    // L3 guided/independent — hunt + detection engineering; the tuning decision
    // is the L3 signature and always compiles (it is not an optional extra).
    if (mode === 'guided') push(hypothesisDecision(primary))
    push(queryDecision(primary, 0))
    push(findingsDecision(primary))
    push(classifyDecision(primary, { withConfidence: true }))
    push(tuneDecision(primary))
    if (mode === 'independent') push(queryDecision(primary, 1))
    push(summaryDecision(primary, 'Senior assessment: document the activity, your validated conclusion, detection implications and residual risk.'))
  }
  return trimToCap(out, cap + addOptional())
}

/* ============================================================
   Graders — server-only
   ============================================================ */

export interface GradeResult {
  earned: number
  max: number
  verdict: 'correct' | 'partial' | 'incorrect'
  feedback: DecisionFeedback
}

function setGrade(selected: string[], correct: string[], max: number): { ratio: number; missed: string[]; wrong: string[] } {
  const cs = new Set(correct)
  const ss = new Set(selected)
  const hits = selected.filter((x) => cs.has(x)).length
  const missed = correct.filter((x) => !ss.has(x))
  const wrong = selected.filter((x) => !cs.has(x))
  const recall = correct.length ? hits / correct.length : 1
  const precision = selected.length ? hits / selected.length : 0
  const ratio = correct.length ? Math.max(0, recall * 0.6 + precision * 0.4) : 1
  return { ratio, missed, wrong }
}

export function gradeDecision(d: DecisionDef, answer: unknown, alert: PlatformAlert | undefined): GradeResult {
  const max = d.points
  const fail = (headline: string, explanation: string, missed: string[] = [], refs: string[] = []): GradeResult => ({
    earned: 0, max, verdict: 'incorrect',
    feedback: { verdict: 'incorrect', headline, explanation, evidenceRefs: refs, missed, skillNotes: d.skills.map((s) => ({ skill: s, note: 'Review this skill in your next scenario.' })) },
  })

  switch (d.grading) {
    case 'classify': {
      const gt = d.correct as GroundTruth
      // v76: the answer is either the legacy bare verdict string or
      // { verdict, confidence } when the decision carried a confidenceScale.
      // Calibration grades the CONFIDENCE against the OUTCOME; it can adjust
      // earned points by at most ±20% of max and never flips the verdict.
      const obj = (typeof answer === 'object' && answer !== null ? answer : {}) as { verdict?: GroundTruth; confidence?: number }
      const sel: GroundTruth = obj.verdict ?? (answer as GroundTruth)
      const hasConf = d.confidenceScale != null && typeof obj.confidence === 'number'
      const conf = hasConf ? Math.max(50, Math.min(100, Math.round(obj.confidence!))) : null

      // ---- calibration readout (confidence vs outcome) ----
      const calibrationNote = (correct: boolean): string | undefined => {
        if (conf == null) return undefined
        if (correct && conf >= 75) return `Calibrated — you were right and you knew it (${conf}%).`
        if (correct && conf < 75) return `Underconfident — right answer, but you hedged at ${conf}%. Bank the evidence next time: say what you know.`
        if (!correct && conf >= 75) return `Overconfident — ${conf}% certainty on a wrong call. High confidence belongs to verified evidence, not to a strong first impression.`
        return `Right instinct to hedge (${conf}%) — but the verdict still needs the evidence work: wrong at any confidence is wrong.`
      }
      const calibrationDelta = (correct: boolean): number => {
        if (conf == null) return 0
        if (correct && conf < 75) return -0.1   // correct but hedged: small penalty
        if (!correct && conf >= 75) return -0.2 // confident and wrong: the real lesson
        if (correct && conf >= 95) return 0     // 95% + correct: fine — earned
        return 0.05                              // hedged when unsure: honest uncertainty
      }

      if (sel === gt) {
        const ratio = Math.max(0, Math.min(1, 1 + calibrationDelta(true)))
        return {
          earned: Math.round(max * ratio), max, verdict: 'correct',
          feedback: {
            verdict: 'correct', headline: `Correct — ${gt}.`,
            explanation: alert?.why ?? 'Your evidence reading matches the ground truth.',
            evidenceRefs: ['Logs tab raw detection record', 'Entities: primary artifacts', alert?.evidence ? 'Timeline tab' : ''], missed: [],
            skillNotes: d.skills.map((s) => ({ skill: s, note: 'Solid disposition with the right reasoning.' })),
            calibrationNote: calibrationNote(true),
          },
        }
      }
      const nonMalicious: GroundTruth[] = ['False Positive', 'Benign True Positive']
      const bothNon = nonMalicious.includes(sel) && nonMalicious.includes(gt)
      const bothReal = (sel === 'True Positive' && gt === 'Benign True Positive') || (sel === 'Benign True Positive' && gt === 'True Positive')
      const baseRatio = bothNon ? 0.4 : bothReal ? 0.6 : 0
      const ratio = Math.max(0, Math.min(1, baseRatio + (conf != null ? calibrationDelta(false) * 0.5 : 0)))
      const distinction = bothReal
        ? 'The detection FIRED CORRECTLY in both cases — the difference is authorization: real malicious activity (TP) vs real but authorized activity (BTP). Authorization evidence (change tickets, allowlists, schedules) is what separates them.'
        : bothNon
          ? 'False Positive = the detection logic is WRONG (nothing real happened). Benign True Positive = the detection is RIGHT but the activity is authorized. They are documented differently and feed tuning differently.'
          : 'Re-read the raw evidence: malicious activity shows attacker-controlled artifacts (external infra, hostile payloads, failure bursts); benign patterns resolve to scheduled jobs and verified owners.'
      return {
        earned: Math.round(max * ratio), max, verdict: ratio >= 0.6 ? 'partial' : 'incorrect',
        feedback: {
          verdict: ratio >= 0.6 ? 'partial' : 'incorrect',
          headline: `The ground truth is ${gt}.`,
          explanation: `${distinction} ${alert?.why ?? ''}`,
          evidenceRefs: ['Logs tab', 'Threat Intel tab', 'Timeline tab'], missed: [],
          skillNotes: [{ skill: 'classification', note: 'Sharpen the TP/FP/BTP distinctions — authorization evidence decides BTP.' }],
          calibrationNote: calibrationNote(false),
        },
      }
    }
    case 'set': {
      const { ids } = d.correct as { ids: string[] }
      const sel = Array.isArray(answer) ? (answer as string[]) : []
      const { ratio, missed, wrong } = setGrade(sel, ids, max)
      const verdict = ratio >= 0.8 ? 'correct' : ratio >= 0.4 ? 'partial' : 'incorrect'
      const optLabel = (id: string) => d.options?.find((o) => o.id === id)?.label ?? id
      return {
        earned: Math.round(max * ratio), max, verdict,
        feedback: {
          verdict, headline: ratio >= 0.8 ? 'Complete — you identified the right items.' : ratio >= 0.4 ? 'Partially right — key items missed or extras selected.' : 'Selection missed the decisive items.',
          explanation: wrong.length
            ? `Selected but NOT correct: ${wrong.slice(0, 3).map(optLabel).join('; ')}. ${missed.length ? `You missed: ${missed.slice(0, 3).map(optLabel).join('; ')}.` : ''}`
            : missed.length
              ? `You missed: ${missed.slice(0, 3).map(optLabel).join('; ')}.`
              : 'Every selection was justified by the evidence.',
          evidenceRefs: ids.slice(0, 4).map(optLabel), missed: missed.map(optLabel),
          skillNotes: d.skills.map((s) => ({ skill: s, note: ratio >= 0.8 ? 'Discriminating evidence well.' : 'Practice separating signal from baseline noise.' })),
        },
      }
    }
    case 'exact': {
      const sel = typeof answer === 'string' ? answer : ''
      const correctId = d.correct as string
      const ratio = sel === correctId ? 1 : d.options?.some((o) => o.id === sel && !o.id.startsWith('o')) ? 0.3 : 0
      const correctLabel = d.options?.find((o) => o.id === correctId)?.label ?? 'the best option'
      const selLabel = d.options?.find((o) => o.id === sel)?.label
      return {
        earned: Math.round(max * ratio), max, verdict: ratio === 1 ? 'correct' : ratio > 0 ? 'partial' : 'incorrect',
        feedback: {
          verdict: ratio === 1 ? 'correct' : ratio > 0 ? 'partial' : 'incorrect',
          headline: ratio === 1 ? 'Best choice.' : ratio > 0 ? 'Reasonable, but not the strongest pivot.' : 'This choice would send the investigation the wrong way.',
          explanation: ratio === 1 ? `${correctLabel} — this is where the evidence connects.` : `The strongest choice was: ${correctLabel}. ${selLabel ? 'Your pick was real data but a weaker connector.' : ''}`,
          evidenceRefs: [correctLabel], missed: [],
          skillNotes: d.skills.map((s) => ({ skill: s, note: ratio === 1 ? 'Good investigative instinct.' : 'Follow attacker-touched artifacts, not context.' })),
        },
      }
    }
    case 'order': {
      const { order } = d.correct as { order: string[] }
      const sel = Array.isArray(answer) ? (answer as string[]) : []
      let tau = 0
      const n = order.length
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const ai = sel.indexOf(order[i]); const aj = sel.indexOf(order[j])
        if (ai !== -1 && aj !== -1 && ai < aj) tau += 1
      }
      const pairs = (n * (n - 1)) / 2
      const ratio = pairs ? tau / pairs : 1
      const verdict = ratio >= 0.9 ? 'correct' : ratio >= 0.5 ? 'partial' : 'incorrect'
      return {
        earned: Math.round(max * ratio), max, verdict,
        feedback: {
          verdict,
          headline: ratio >= 0.9 ? 'Timeline reconstructed correctly.' : ratio >= 0.5 ? 'Mostly right — the story is nearly in order.' : 'The sequence does not hold together yet.',
          explanation: `Correct order: ${(d.options ?? []).filter((o) => order.includes(o.id)).map((o) => o.label).join(' → ')}. Anchor every timeline on timestamps, then verify the causality (recon → access → execution → C2 → impact).`,
          evidenceRefs: ['Timeline tab'], missed: [],
          skillNotes: [{ skill: 'timeline', note: ratio >= 0.9 ? 'Clean reconstruction.' : 'Practice anchoring events on the clock before storytelling.' }],
        },
      }
    }
    case 'escalate': {
      const correctTier = d.correct as number
      const sel = parseInt(String(answer), 10)
      const tierName = ['Close at L1 with documentation', 'Tier 2 (Senior Analyst)', 'Tier 3 / IR team']
      const ratio = sel === correctTier ? 1 : Math.abs(sel - correctTier) === 1 ? 0.5 : 0
      return {
        earned: Math.round(max * ratio), max, verdict: ratio === 1 ? 'correct' : ratio > 0 ? 'partial' : 'incorrect',
        feedback: {
          verdict: ratio === 1 ? 'correct' : ratio > 0 ? 'partial' : 'incorrect',
          headline: ratio === 1 ? `Right routing — ${tierName[correctTier]}.` : `Correct routing: ${tierName[correctTier]}.`,
          explanation: ratio === 1
            ? 'Escalation matches verdict and impact — this is how SOC queues stay trustworthy.'
            : 'Escalation matches severity AND verdict: malicious Critical → IR, malicious High → Tier 2, non-malicious closes at L1 with a reason code. Over-escalation burns CSIRT capacity; under-escalation leaves attackers a window.',
          evidenceRefs: ['Escalation matrix in the Overview tab'], missed: [],
          skillNotes: [{ skill: 'containment', note: ratio === 1 ? 'Proportionate escalation.' : 'Review the escalation matrix.' }],
        },
      }
    }
    case 'text': {
      const { rubric, minLen, verdictTerms } = d.correct as { rubric: string[]; minLen: number; verdictTerms: string[] }
      const text = String(answer ?? '').toLowerCase()
      const lenOk = text.length >= minLen
      const hits = rubric.filter((r) => text.includes(r.toLowerCase()))
      const verdictHit = verdictTerms.some((t) => text.includes(t))
      const base = lenOk ? 0.35 : 0.1
      const rubricScore = Math.min(0.45, (hits.length / Math.max(3, rubric.length)) * 0.45)
      const verdictScore = verdictHit ? 0.2 : 0
      const ratio = Math.min(1, base + rubricScore + verdictScore)
      const verdict = ratio >= 0.75 ? 'correct' : ratio >= 0.4 ? 'partial' : 'incorrect'
      const missed = rubric.filter((r) => !hits.includes(r)).slice(0, 4)
      return {
        earned: Math.round(max * ratio), max, verdict,
        feedback: {
          verdict,
          headline: verdict === 'correct' ? 'Actionable, evidence-based report.' : verdict === 'partial' ? 'Decent draft — add the missing artifacts.' : 'Not yet an actionable report.',
          explanation: `${lenOk ? 'Good length and structure.' : `Too short — a usable report runs ${minLen}+ characters.`} ${verdictHit ? 'Verdict stated clearly.' : 'State the VERDICT explicitly (what happened + is it malicious).'} Cite concrete artifacts so another analyst can act without redoing your work.`,
          evidenceRefs: hits.slice(0, 4).map((h) => `cited: ${h}`),
          missed: missed.map((m) => `reference the artifact: ${m}`),
          skillNotes: [{ skill: 'reporting', note: verdict === 'correct' ? 'Reports are your product — well done.' : 'Structure: what → artifacts → verdict → recommendation.' }],
        },
      }
    }
    default: {
      // classify without stored ground truth fallback
      return fail('Grading unavailable for this decision.', 'The scenario state was lost — restart the scenario.')
    }
  }
}
