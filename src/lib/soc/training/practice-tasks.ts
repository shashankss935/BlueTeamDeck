// v118 — Interactive practice tasks: the engine behind the Practice
// walker upgrade.
//
// WHY: v114's Practice tab was read-and-tick — the learner read the
// 7 step cards and ticked them off. That trains recognition, not
// recall. v118 turns every step into a TASK the learner must actually
// perform (pick the real entities, order the investigation, write the
// malicious story, choose proportionate containment, pick the
// must-have report fields), then checks the answer against the
// playbook’s method and scores it.
//
// Pure and deterministic: same alert → same tasks (seeded shuffle on
// the alert id), no store, no API — unit-testable end to end.
//
// v120: the task follows the TRACK the alert is walked on (`track`
// argument — an L3 type triaged on L1 gets the L1 routing call), the
// two program types (detection engineering, threat hunting) get tasks
// whose object is a rule or a hypothesis instead of a host, and
// progress is stored per alert AND per track.

import type { PracticeAlertLike, PracticeStep } from './methodology'
import type { TrackLevel } from './practice-tracks'

// ---------------------------------------------------------------
// Types
// ---------------------------------------------------------------
export interface TaskOption {
  id: string
  label: string
  truthy: boolean
  /** one-line why this option is right or wrong — shown after check */
  note: string
}

export interface OrderItem { id: string; label: string }

export type TaskKind = 'select' | 'choice' | 'order' | 'text'

export interface PracticeTask {
  kind: TaskKind
  stepId: string
  n: number
  prompt: string
  /** select + choice */
  options?: TaskOption[]
  /** order — presented shuffled; the canonical order is CANON_ORDER */
  orderItems?: OrderItem[]
  /** text */
  textMinWords?: number
  textKeywords?: string[]
  textKeywordHint?: string
  /** the coach’s takeaway, shown after check */
  coachNote: string
}

export interface TaskAnswer {
  picked?: string[]
  choice?: string
  order?: string[]
  text?: string
}

export interface TaskResult {
  passed: boolean
  /** 0..1, before any hint penalty */
  score: number
  headline: string
  good: string[]
  missed: string[]
  wrong: string[]
}

/** the learner’s per-step record kept by the walker */
export interface StepRecord {
  answer: TaskAnswer
  checked: boolean
  result: TaskResult | null
  hintUsed: boolean
  attempts: number
}

// ---------------------------------------------------------------
// Deterministic shuffle — same alert, same task presentation.
// ---------------------------------------------------------------
function hash32(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffled<T>(arr: T[], seed: string): T[] {
  const rnd = mulberry32(hash32(seed))
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    const tmp = a[i]
    a[i] = a[j]
    a[j] = tmp
  }
  return a
}

// ---------------------------------------------------------------
// Alert helpers
// ---------------------------------------------------------------
export interface TaskAlert extends PracticeAlertLike {
  description?: string
}

/** the entities the alert actually names (incl. top-level user/host/ip) */
export function namedEntities(alert: TaskAlert): Array<{ value: string; type?: string }> {
  const out: Array<{ value: string; type?: string }> = []
  const seen = new Set<string>()
  const push = (value: string | undefined, type?: string) => {
    if (!value || seen.has(value.toLowerCase())) return
    seen.add(value.toLowerCase())
    out.push({ value, type })
  }
  if (alert.username) push(alert.username, 'account')
  if (alert.hostname) push(alert.hostname, 'host')
  if (alert.srcIP) push(alert.srcIP, 'ip')
  if (alert.dstIP) push(alert.dstIP, 'ip')
  for (const e of alert.entities ?? []) push(e.value, e.type)
  return out
}

// ---------------------------------------------------------------
// The canonical investigation order (the ordering task’s answer)
// ---------------------------------------------------------------
export const CANON_ORDER: OrderItem[] = [
  { id: 'fire', label: 'The detection fires — this alert lands in the queue' },
  { id: 'read', label: 'Read the alert; name the claim and the entities' },
  { id: 'enrich', label: 'Enrich entities — intel verdicts, account role' },
  { id: 'scope', label: 'Scope by pivoting — one alert or a campaign?' },
  { id: 'timeline', label: 'Order the events into a timeline; find first suspicious' },
  { id: 'decide', label: 'Decide the disposition, with reasoning attached' },
  { id: 'contain', label: 'Contain proportionately, then document & hand over' },
]

// ---------------------------------------------------------------
// Task builders — one per playbook step, in playbook order.
// Every task interpolates the alert’s real fields.
// ---------------------------------------------------------------

/** distractor entities that are NOT in this alert (deterministic pool) */
const FAKE_ENTITY_POOL: TaskOption[] = [
  { id: 'fake-reg', label: 'registry run-key: HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', truthy: false, note: 'Not named by this alert — never invent entities the source did not report.' },
  { id: 'fake-hash', label: 'hash: 3f2a91c0bb44d19a8f9e2d6…', truthy: false, note: 'No file hash in this alert — checking one is guessing, not reading.' },
  { id: 'fake-domain', label: 'domain: cdn-metrics-internal.io', truthy: false, note: 'Not named here — a fabricated domain pollutes the scope.' },
  { id: 'fake-proc', label: 'process: svchost.exe -k netsvcs', truthy: false, note: 'No process entity in this alert — the source product did not report one.' },
]

function stepRead(alert: TaskAlert): PracticeTask {
  const ents = namedEntities(alert)
  const truthy: TaskOption[] = ents.map((e) => ({
    id: `ent-${e.value}`,
    label: `${e.type ? `${e.type}: ` : ''}${e.value}`,
    truthy: true,
    note: 'Named by the alert — this is who the case is about.',
  }))
  // distractors: the first fakes not present in the alert (up to 3)
  const present = new Set(ents.map((e) => e.value.toLowerCase()))
  const fakes = FAKE_ENTITY_POOL.filter((f) => !present.has(f.label.toLowerCase())).slice(0, 3)
  return {
    kind: 'select',
    stepId: 'read', n: 1,
    prompt: 'Which entities does THIS alert actually name? Pick every one — and only those.',
    options: shuffled([...truthy, ...fakes], `${alert.id}:read`),
    coachNote: 'The entities named by the detection are the case’s scope — everything else is invented. Reading the header is Step 1 because the source product decides what evidence can exist at all.',
  }
}

function stepEnrich(alert: TaskAlert, lens: { id: string; signals: string[] }): PracticeTask {
  const ip = alert.srcIP ?? alert.dstIP ?? alert.entities?.find((e) => e.type === 'ip')?.value
  const user = alert.username ?? alert.entities?.find((e) => e.type === 'account')?.value
  const truthy: TaskOption[] = [
    { id: 'en-intel', label: ip ? `Pivot ${ip} into the Intel view — verdict, confidence, source` : 'Pivot the external addresses into the Intel view — verdict, confidence, source', truthy: true, note: 'Sourced fact beats suspicion — enrichment converts the alert’s claim into evidence.' },
    { id: 'en-role', label: user ? `Check what kind of account ${user} is — user, service, or VIP` : 'Check the account’s role — user, service, or VIP', truthy: true, note: 'Privilege changes the stakes: a service account acting oddly is a different case than a laptop user.' },
    { id: 'en-missing', label: 'Ask what evidence you do NOT have (process tree? auth log?)', truthy: true, note: 'Missing evidence is itself a finding — name it before the verdict, not after.' },
    { id: 'en-type', label: `Check the ${lens.id} signals that actually decide this type`, truthy: true, note: `For ${lens.id} the deciding signals are: ${lens.signals[0]}.` },
  ]
  const fakes: TaskOption[] = [
    { id: 'en-wipe', label: 'Re-image the host right away — clean is safe', truthy: false, note: 'Containment before enrichment destroys the evidence you would grade the verdict on.' },
    { id: 'en-scan', label: 'Run an AV scan and move on if it comes back clean', truthy: false, note: 'A clean signature scan proves nothing about behavior — sequence beats signature.' },
    { id: 'en-ask', label: 'Email the whole department asking who clicked something', truthy: false, note: 'Alerts the (possible) attacker and teaches the org to ignore your mail — scope by pivoting, not by broadcast.' },
  ]
  return {
    kind: 'select',
    stepId: 'enrich', n: 2,
    prompt: 'Time-boxed to minutes: which lookups do you run FIRST for this alert?',
    options: shuffled([...truthy, ...fakes], `${alert.id}:enrich`),
    coachNote: 'Enrichment is triage, not exhaustion: the entities the detection named, the account’s role, and the missing evidence. Everything else is stalling.',
  }
}

function stepCorrelate(): PracticeTask {
  const truthy: TaskOption[] = [
    { id: 'co-pivot', label: 'The same entity value appears in other alerts or incidents (pivot drawer)', truthy: true, note: 'One IP in five alerts is a campaign, not an event — the pivot drawer is the scope test.' },
    { id: 'co-peers', label: 'Peer hosts/accounts show the same pattern in the same window', truthy: true, note: 'Blast radius: the pattern repeating across peers means the response is department-wide, not single-host.' },
    { id: 'co-infra', label: 'Intel ties the infrastructure to a known campaign', truthy: true, note: 'Shared infrastructure with prior campaigns is the strongest scope signal you can source.' },
  ]
  const fakes: TaskOption[] = [
    { id: 'co-title', label: 'The alert title contains the word "campaign"', truthy: false, note: 'Wording is not evidence — titles describe detections, not scope.' },
    { id: 'co-sev', label: 'Severity is High, so it must be wide', truthy: false, note: 'Severity rates impact, not breadth — a single high-impact host is still one host.' },
    { id: 'co-empty', label: 'The queue looks otherwise empty, so this is isolated', truthy: false, note: 'The trap: the queue shows what was DETECTED. The pivot drawer, not the queue, decides scope.' },
  ]
  return {
    kind: 'select',
    stepId: 'correlate', n: 3,
    prompt: 'What actually tells you this is a campaign rather than one isolated event?',
    options: shuffled([...truthy, ...fakes], 'fixed:correlate'),
    coachNote: 'Scope is measured, never assumed: pivot the entity, check the peers, weigh the intel. Severity and titles describe the alert — not its reach.',
  }
}

function stepTimeline(alert: TaskAlert): PracticeTask {
  return {
    kind: 'order',
    stepId: 'timeline', n: 4,
    prompt: 'Put the investigation itself in working order — first action to last.',
    orderItems: shuffled(CANON_ORDER, `${alert.id}:timeline`),
    coachNote: 'The loop order is the method: read before enrich, scope before timeline, decide before contain. Out of order, each step answers a question you have not asked yet.',
  }
}

function stepHypotheses(alert: TaskAlert, lens: { id: string; pitfall: string }): PracticeTask {
  const kw = namedEntities(alert).map((e) => e.value)
  return {
    kind: 'text',
    stepId: 'hypotheses', n: 5,
    prompt: 'Write the MALICIOUS story in one sentence: what the attacker did, and to whom. It must name at least one real entity from this alert.',
    textMinWords: 10,
    textKeywords: kw.length ? kw : [alert.id],
    textKeywordHint: kw.length ? `name a real entity (${kw.slice(0, 3).join(' · ')}…)` : 'name a real entity',
    coachNote: `Now write the benign twin before deciding — the one-sided case is the classic ${lens.id} failure: ${lens.pitfall} For each story, name the single artifact that would prove or refute it, then go look at exactly that.`,
  }
}

function stepDecide(alert: TaskAlert, level: TrackLevel): PracticeTask {
  const host = alert.hostname ?? alert.entities?.find((e) => e.type === 'host')?.value ?? 'the host'
  if (level === 'L1') {
    // L1 owns the routing call, not containment
    const options: TaskOption[] = [
      { id: 'esc', label: 'Escalate to L2 with the pivot findings and intel verdict attached', truthy: true, note: 'The L1 deliverable: a routing call the next tier can act on — evidence attached, not just the alert id.' },
      { id: 'close', label: 'Close it — the evidence is ambiguous and the queue is long', truthy: false, note: 'Ambiguous evidence on a privileged entity is an escalation, never a close.' },
      { id: 'selfcontain', label: 'Contain it yourself: disable the account fleet-wide, no note', truthy: false, note: 'Acting beyond the tier with no record: the next shift inherits an action with no reasoning.' },
      { id: 'hold', label: 'Hold it until the end of your shift, then let the next tier see it', truthy: false, note: 'SLA does not pause for shift boundaries — the alert ages while the actor works.' },
    ]
    return {
      kind: 'choice',
      stepId: 'decide', n: 6,
      prompt: 'Ambiguous evidence, and the entity is a service account with broad rights. What does an L1 triager do with this alert?',
      options: shuffled(options, `${alert.id}:decide-l1`),
      coachNote: 'L1 decides close-or-escalate, nothing more: close benign with a one-line why, or escalate with the findings attached. Containment and deep investigation belong to the tiers that own the case.',
    }
  }
  const options: TaskOption[] = [
    { id: 'iso', label: `Isolate ${host} — reversible, evidence preserved`, truthy: true, note: 'Proportionate and reversible: containment stops the bleeding without destroying the forensics.' },
    { id: 'wipe', label: `Wipe and re-image ${host} immediately`, truthy: false, note: 'Irreversible and premature — you destroy the artifacts the disposition (and any escalation) must cite.' },
    { id: 'dept', label: 'Disable every account in the affected department', truthy: false, note: 'Overreach: blast radius is measured by scoping, not fear. One compromised host does not justify department-wide lockout.' },
    { id: 'wait', label: 'Take no action until the root-cause write-up is finished', truthy: false, note: 'Paralysis: an active compromise keeps moving. Decide with the evidence you have, contain reversibly, then investigate deeper.' },
  ]
  return {
    kind: 'choice',
    stepId: 'decide', n: 6,
    prompt: 'Evidence so far points to a real compromise on one host, one user. What is the PROPORTIONATE first containment?',
    options: shuffled(options, `${alert.id}:decide`),
    coachNote: 'Containment is sized by the scoped blast radius and prefers reversible action: isolate, disable the one account, sinkhole the domain. Escalate with evidence, not worry.',
  }
}

function stepHunt(alert: TaskAlert): PracticeTask {
  const truthy: TaskOption[] = [
    { id: 'hu-hist', label: 'Sweep historic logs/NDR/EDR for the same IOC and TTP pattern across the whole estate', truthy: true, note: 'Retro-hunting reveals dwell time: the same behavior yesterday, last week, on other hosts — every hit joins the scope.' },
    { id: 'hu-adj', label: 'Check the accounts and infrastructure adjacent to the sighting (same C2, shared credentials)', truthy: true, note: 'The sighting is a sample: the actor touches more than the alert names — adjacency is where the campaign hides.' },
    { id: 'hu-dorm', label: 'Check dormant accounts and persistence paths for quiet activity', truthy: true, note: 'Quiet paths are the L3 blind spot: dormant credentials and staged persistence generate no alerts until used.' },
  ]
  const fakes: TaskOption[] = [
    { id: 'hu-fwd', label: 'Only watch forward from the alert time — history is expensive', truthy: false, note: 'Dwell time lives in the past: forward-only watching finds the NEXT alert, not the ongoing campaign.' },
    { id: 'hu-reimage', label: 'Re-image every endpoint preemptively — fastest to clean', truthy: false, note: 'Destroys the evidence of the campaign boundary and wastes the estate: the hunt tells you WHO to rebuild, not everyone.' },
    { id: 'hu-wait', label: 'Wait for more alerts to accumulate so the pattern is clearer', truthy: false, note: 'Waiting is free dwell time for the actor — the retro sweep is how you find what already happened.' },
  ]
  return {
    kind: 'select',
    stepId: 'hunt', n: 7,
    prompt: 'You confirmed the TTP on one host. What does a full-estate retro-hunt include?',
    options: shuffled([...truthy, ...fakes], `${alert.id}:hunt`),
    coachNote: 'Assume the sighting is not the first: sweep history for the same behavior, check adjacency and dormant paths. The hunt output — not the queue — defines the campaign boundary.',
  }
}

function stepEradicate(alert: TaskAlert): PracticeTask {
  const truthy: TaskOption[] = [
    { id: 'er-img', label: 'Forensic image FIRST, then remove persistence (run keys, tasks, services)', truthy: true, note: 'Image before wiping: the evidence is the lesson, and eradication that destroys it is a blind do-over.' },
    { id: 'er-cred', label: 'Rotate every credential the adversary could have touched', truthy: true, note: 'Assume credential theft from process memory: rotation closes the re-entry door the actor keeps a copy of.' },
    { id: 'er-vec', label: 'Close the entry vector (patch, rule, gateway change) and verify by re-scan + watch', truthy: true, note: 'Without closing the hole, re-infection is a schedule, not a risk. Verification proves recovery, it does not assume it.' },
  ]
  const fakes: TaskOption[] = [
    { id: 'er-scan', label: 'One clean AV scan means eradicated', truthy: false, note: 'A clean signature scan does not remove persistence, rotate credentials, or close the entry vector.' },
    { id: 'er-dismiss', label: 'Delete the alerts to tidy the queue — case closed', truthy: false, note: 'Destroying the record closes nothing: the actor returns and the org loses the timeline it needs to see it.' },
    { id: 'er-nextshift', label: 'Leave persistence for the next shift to find — it is their turn', truthy: false, note: 'Known-persistence handover is not delegation, it is negligence: the foothold you leave is the breach you caused.' },
  ]
  return {
    kind: 'select',
    stepId: 'eradicate', n: 8,
    prompt: 'Containment done. What does real ERADICATION include for this incident?',
    options: shuffled([...truthy, ...fakes], `${alert.id}:eradicate`),
    coachNote: 'Containment stops the bleeding; eradication removes the adversary: image first, pull persistence, rotate touched credentials, close the entry vector, then VERIFY. Declaring victory at containment is how the same actor returns.',
  }
}

function stepDocument(): PracticeTask {
  const truthy: TaskOption[] = [
    { id: 'do-time', label: 'The ordered timeline of events', truthy: true, note: 'Facts before interpretation — the timeline is the spine a fresh analyst reads first.' },
    { id: 'do-art', label: 'Every artifact ID, entity and IOC you used', truthy: true, note: 'Named artifacts make the record reproducible — an auditor can re-walk your steps.' },
    { id: 'do-why', label: 'The disposition WITH the reasoning attached', truthy: true, note: 'A verdict without the why is unlearnable for the next analyst and ungradeable for QA.' },
    { id: 'do-risk', label: 'Residual risk — what you could NOT verify', truthy: true, note: 'What you could not verify is the next shift’s first task. Honesty here is a skill, not a confession.' },
  ]
  const fakes: TaskOption[] = [
    { id: 'do-count', label: 'The number of queries you ran', truthy: false, note: 'Effort is not a finding — "I checked many things" is noise, not a record.' },
    { id: 'do-vibe', label: 'Your gut feeling about the attacker', truthy: false, note: 'A hunch without artifacts does not survive handover — attribute what you can source, mark the rest as unknown.' },
  ]
  return {
    kind: 'select',
    stepId: 'document', n: 7,
    prompt: 'Your handover note must contain which of these? Pick every must-have.',
    options: shuffled([...truthy, ...fakes], 'fixed:document'),
    coachNote: 'The test of a handover: could a fresh analyst take the case tomorrow and know exactly what happened — timeline, artifacts, disposition-with-why, and the honest gaps.',
  }
}

// ---------------------------------------------------------------
// v120 — tasks for the two program types. A detection-engineering
// finding or a hunt finding is not investigated like a host: the
// object is a rule or a hypothesis, so the first lookups, the scope
// question, the call, the retro-hunt and the closing work all change.
// ---------------------------------------------------------------
const PROGRAM_TYPES = new Set(['detection-engineering', 'hunt-finding'])

/** true for the types whose subject is the SOC's own detection or hunt */
export function isProgramType(typeId: string): boolean {
  return PROGRAM_TYPES.has(typeId)
}

const STALL_FAKES: TaskOption[] = [
  { id: 'en-wipe', label: 'Re-image the host right away — clean is safe', truthy: false, note: 'Containment before enrichment destroys the evidence you would grade the verdict on.' },
  { id: 'en-scan', label: 'Run an AV scan and move on if it comes back clean', truthy: false, note: 'A clean signature scan proves nothing about behavior — sequence beats signature.' },
  { id: 'en-ask', label: 'Email the whole department asking who clicked something', truthy: false, note: 'Alerts the (possible) attacker and teaches the org to ignore your mail — scope by pivoting, not by broadcast.' },
]

function stepEnrichProgram(alert: TaskAlert, lens: { id: string; signals: string[] }): PracticeTask {
  const de = lens.id === 'detection-engineering'
  const truthy: TaskOption[] = [
    ...(de ? [
      { id: 'en-rule', label: 'Open the rule’s record: its id, its logic, when it last changed and who changed it', truthy: true, note: 'The rule is the subject — its logic and history are the evidence, not an afterthought.' },
      { id: 'en-pop', label: 'Pull every fire in the window and group it by host, account and parent process — who trips it?', truthy: true, note: 'One population tripping a rule means tuning; many unrelated hosts mean the logic is wrong.' },
      { id: 'en-feed', label: 'Check the log source, parser and schema version feeding the rule', truthy: true, note: 'Upstream health decides whether the rule can see anything at all.' },
    ] : [
      { id: 'en-hyp', label: 'Read the hypothesis and the datasets searched, with their time ranges', truthy: true, note: 'A hunt result is only as strong as the question and the data behind it.' },
      { id: 'en-cov', label: 'Check coverage: which hosts, accounts and datasets were NOT searched', truthy: true, note: 'What was not searched bounds the conclusion — a negative result is never estate-wide by default.' },
      { id: 'en-ret', label: 'Check retention — how far back the telemetry actually reaches', truthy: true, note: 'Dwell time lives in old logs: a 7-day retention cannot refute a 3-week hypothesis.' },
    ]),
    { id: 'en-missing', label: de ? 'Ask what evidence you do NOT have (rule version history? the raw event?)' : 'Ask what evidence you do NOT have (process logs? full session data?)', truthy: true, note: 'Missing evidence is itself a finding — name it before the verdict, not after.' },
    { id: 'en-type', label: `Check the ${lens.id} signals that actually decide this type`, truthy: true, note: `For ${lens.id} the deciding signals are: ${lens.signals[0]}.` },
  ]
  return {
    kind: 'select',
    stepId: 'enrich', n: 2,
    prompt: de ? 'Time-boxed to minutes: which lookups do you run FIRST on this detection finding?' : 'Time-boxed to minutes: which checks do you run FIRST on this hunt finding?',
    options: shuffled([...truthy, ...STALL_FAKES], `${alert.id}:enrich`),
    coachNote: de
      ? 'A rule finding is enriched from its own record: the logic, the population that trips it, the feed that powers it. Re-imaging a host answers a question nobody asked.'
      : 'A hunt finding is enriched from its own evidence: the hypothesis, the coverage, the retention. What was NOT searched is the first thing to write down.',
  }
}

function stepCorrelateProgram(lens: { id: string }): PracticeTask {
  const de = lens.id === 'detection-engineering'
  const truthy: TaskOption[] = de ? [
    { id: 'co-pop', label: 'One population trips the rule — a fleet, a service account, a schedule — and the benign fires share one parent', truthy: true, note: 'The population is the scope of a detection finding: one shared class means tuning.' },
    { id: 'co-change', label: 'The anomaly begins at a dated change: a rule edit, an agent or schema rollout, a feed interruption', truthy: true, note: 'A storm that starts the morning something changed is a change problem — date it.' },
    { id: 'co-buried', label: 'The true positives are still in there — different parents, unrelated hosts — buried in the storm', truthy: true, note: 'Noise is not only annoying, it hides: the buried true positives are the finding that matters.' },
  ] : [
    { id: 'hu-cov', label: 'Coverage: which assets and datasets were searched, and which were not', truthy: true, note: 'A conclusion cannot exceed its coverage — name what the hunt never looked at.' },
    { id: 'hu-ret', label: 'Retention: how far back the telemetry reaches against the window of the hypothesis', truthy: true, note: 'A hunt over a shorter window than the hypothesis can never confirm dwell time.' },
    { id: 'hu-twin', label: 'The sanctioned-activity twin — red team, scanner or approved tooling active in the same window', truthy: true, note: 'Attribution risk is a scope question: sanctioned activity fits the pattern until a calendar says otherwise.' },
  ]
  const fakes: TaskOption[] = de ? [
    { id: 'co-title', label: 'The title says “tuning required”, so nobody needs to read the individual alerts', truthy: false, note: 'Titles describe detections, not findings — the buried true positives are found by reading.' },
    { id: 'co-sev', label: 'Severity is Low, so nothing real can be hiding in the fire volume', truthy: false, note: 'Severity rates the finding, not what it hides — a low-severity FP storm can bury a critical alert.' },
    { id: 'co-closed', label: 'Analysts closed them all as benign, so they were', truthy: false, note: 'Alert fatigue closes tickets, not cases — re-read a sample by hand before trusting the close rate.' },
  ] : [
    { id: 'co-negative', label: 'A negative result means the estate is clean', truthy: false, note: 'A negative result means “not found where I looked” — the gaps are part of the conclusion.' },
    { id: 'co-one', label: 'One matching host is the whole scope — the hunt already searched everything', truthy: false, note: 'The hunt searched what it searched; one match says nothing about the datasets it never touched.' },
    { id: 'co-sev', label: 'The severity of the finding decides how much to trust it', truthy: false, note: 'Severity rates impact, not confidence — coverage and retention decide trust.' },
  ]
  return {
    kind: 'select',
    stepId: 'correlate', n: 3,
    prompt: de
      ? 'What actually shows this is a defective detection rather than an attack — or an attack hiding behind the noise?'
      : 'What bounds this hunt’s conclusion — what makes it strong, and what makes it weak?',
    options: shuffled([...truthy, ...fakes], de ? 'fixed:correlate-de' : 'fixed:correlate-hunt'),
    coachNote: de
      ? 'A detection finding is scoped by its population and its change history: who trips it, what changed, and what the noise is burying.'
      : 'A hunt conclusion is only as strong as its coverage, its retention and its attribution check. Name the gaps before trusting a positive — or a negative.',
  }
}

function stepHypothesesProgram(alert: TaskAlert, lens: { id: string; pitfall: string }): PracticeTask {
  const kw = namedEntities(alert).map((e) => e.value)
  return {
    kind: 'text',
    stepId: 'hypotheses', n: 5,
    prompt: 'Write the story in which this finding MATTERS, in one sentence: what is hiding behind it, and where. It must name at least one real entity from this finding.',
    textMinWords: 10,
    textKeywords: kw.length ? kw : [alert.id],
    textKeywordHint: kw.length ? `name a real entity (${kw.slice(0, 3).join(' · ')}…)` : 'name a real entity',
    coachNote: `Now write the story that closes it as an artefact — the one-sided case is the classic ${lens.id} failure: ${lens.pitfall} Name the single artifact that separates the two — for this type usually the population, the parent process, or the content of what matched — then go look at exactly that.`,
  }
}

function stepHuntProgram(alert: TaskAlert, lens: { id: string }): PracticeTask {
  const de = lens.id === 'detection-engineering'
  const truthy: TaskOption[] = de ? [
    { id: 'hu-buried', label: 'Re-read the true positives buried in the FP storm — each one becomes its own case', truthy: true, note: 'The storm did not remove the real fires: it filed them under noise. Read them by hand.' },
    { id: 'hu-window', label: 'Search the blind window for the technique the rule should have caught', truthy: true, note: 'A rule that was silent left a hole in history — the hole is where the unseen activity lives.' },
    { id: 'hu-peers', label: 'Check sibling rules that share the same logic, log source or exclusion', truthy: true, note: 'One stale exclusion is rarely alone: the same rename, parser or schema change breaks every rule keyed on it.' },
  ] : [
    { id: 'hu-uncovered', label: 'Extend to the hosts, accounts and datasets the hunt did not cover', truthy: true, note: 'The first match is a sample: extend to everything the hunt skipped before drawing the scope.' },
    { id: 'hu-adj', label: 'Check what the matching host can reach — shared credentials, service accounts, repositories', truthy: true, note: 'Adjacency is where a confirmed hunt grows: the account, not the host, is usually the real boundary.' },
    { id: 'hu-attr', label: 'Check attribution against the red-team and change calendars before calling it an attack', truthy: true, note: 'Sanctioned activity fits the pattern until a calendar says otherwise — check before the incident opens.' },
  ]
  const fakes: TaskOption[] = [
    { id: 'hu-fwd', label: 'Only watch forward from the fix or the match — history is expensive', truthy: false, note: 'Dwell time lives in the past: forward-only watching finds the NEXT alert, not what already happened.' },
    { id: 'hu-reimage', label: 'Re-image every endpoint preemptively — fastest to clean', truthy: false, note: 'Destroys the evidence and wastes the estate: the hunt tells you WHO to rebuild, not everyone.' },
    { id: 'hu-wait', label: de ? 'Wait for the rule to fire again to see whether the fix worked' : 'Wait for more alerts to accumulate so the pattern is clearer', truthy: false, note: 'Waiting is free dwell time — verify a fix with a canary test, and bound a hunt by searching, not by waiting.' },
  ]
  return {
    kind: 'select',
    stepId: 'hunt', n: 7,
    prompt: de
      ? 'The rule fired blind — or buried its true positives in noise. What does the retro-hunt cover?'
      : 'The hunt matched on one host. What does EXTENDING the hunt include?',
    options: shuffled([...truthy, ...fakes], `${alert.id}:hunt`),
    coachNote: de
      ? 'A defective detection does not just make noise — it hides. The retro-hunt reads what the storm buried and searches the window the rule was blind in.'
      : 'A hunt match is a sample, not the scope: extend to what was not searched, check what the host can reach, and rule out sanctioned activity before the incident opens.',
  }
}

function stepDecideProgram(alert: TaskAlert, lens: { id: string }, level: TrackLevel): PracticeTask {
  const de = lens.id === 'detection-engineering'
  if (level === 'L1') {
    const options: TaskOption[] = [
      { id: 'esc', label: de ? 'Escalate to L2 with the findings attached — the rule id, the fire count, the window' : 'Escalate to L2 with the evidence attached — host, account, the datasets that were searched', truthy: true, note: 'The L1 deliverable: a routing call the next tier can act on — findings attached, not just the alert id.' },
      { id: 'close', label: 'Close it — the evidence is ambiguous and the queue is long', truthy: false, note: 'Ambiguous evidence about what the SOC can see is an escalation, never a close.' },
      { id: 'selfcontain', label: de ? 'Disable the rule yourself, no note' : 'Disable the account fleet-wide, no note', truthy: false, note: 'Acting beyond the tier with no record: the next shift inherits an action with no reasoning.' },
      { id: 'hold', label: 'Hold it until the end of your shift, then let the next tier see it', truthy: false, note: 'SLA does not pause for shift boundaries — the rule stays broken while the alert ages.' },
    ]
    return {
      kind: 'choice',
      stepId: 'decide', n: 6,
      prompt: de ? 'A telemetry finding with ambiguous evidence. What does an L1 triager do with this alert?' : 'A hunt finding on one host, with gaps in the evidence. What does an L1 triager do with this alert?',
      options: shuffled(options, `${alert.id}:decide-l1`),
      coachNote: 'L1 decides close-or-escalate, nothing more: close benign with a one-line why, or escalate with the findings attached. Fixing a rule or running a hunt belongs to the tiers that own them.',
    }
  }
  const options: TaskOption[] = de ? [
    { id: 'iso', label: 'Tune, never silence: exclusion keyed on the signed parent, behind a canary test — the rule stays live', truthy: true, note: 'The smallest change that restores precision without losing coverage — and it is verified.' },
    { id: 'wipe', label: 'Disable the rule until the fleet is re-imaged', truthy: false, note: 'A silenced rule is a blind spot with a ticket: everything it used to catch is now invisible.' },
    { id: 'dept', label: 'Leave it firing — analysts can close the alerts by hand', truthy: false, note: 'Alert fatigue closes tickets, not cases: a storm left in place buries the next true positive.' },
    { id: 'wait', label: 'Take no action until the next detection-engineering review cycle', truthy: false, note: 'Paralysis: the rule keeps hiding real activity for as long as the review is deferred.' },
  ] : [
    { id: 'iso', label: 'Open an incident with the evidence attached; isolate the host reversibly; sinkhole the infrastructure', truthy: true, note: 'A confirmed hunt is an incident: contain reversibly, cut the channel, and keep the gaps in the record.' },
    { id: 'wipe', label: 'Close as benign — the volume was too small to matter', truthy: false, note: 'Small and slow is the point of the channel: size is not a verdict, the content is.' },
    { id: 'dept', label: 'Wipe and re-image the host immediately, before the evidence is captured', truthy: false, note: 'Irreversible and premature — you destroy the artifacts the incident (and the attribution) must cite.' },
    { id: 'wait', label: 'Disable every account in the affected department', truthy: false, note: 'Overreach: scope is what the hunt covered, not the org chart. Contain the host and the one account.' },
  ]
  return {
    kind: 'choice',
    stepId: 'decide', n: 6,
    prompt: de
      ? 'Confirmed: a stale exclusion makes the rule fire on the backup fleet. What is the RIGHT call?'
      : 'The hunt confirmed exfiltration on one host; the telemetry gaps are noted. What is the PROPORTIONATE first move?',
    options: shuffled(options, `${alert.id}:decide`),
    coachNote: de
      ? 'The proportionate fix is the smallest change that restores precision without losing coverage, verified by a canary test. A silenced rule is a blind spot with a ticket.'
      : 'A confirmed hunt is an incident: contain the host reversibly, cut the channel, open the case with the evidence — and keep the gaps in the record.',
  }
}

function stepEradicateProgram(lens: { id: string }): PracticeTask {
  const de = lens.id === 'detection-engineering'
  const truthy: TaskOption[] = de ? [
    { id: 'er-canary', label: 'A canary test proving the benign population stops firing and the malicious shape keeps firing', truthy: true, note: 'A tune nobody verified is a guess: the canary is the proof that precision came back without coverage leaving.' },
    { id: 'er-owner', label: 'An owner and a review date for the exclusion — and a rename-review step in the runbook', truthy: true, note: 'Every exclusion rots: the owner and the review date are what catch the next rename.' },
    { id: 'er-cases', label: 'Every buried true positive pulled out of the storm and opened as its own case', truthy: true, note: 'The storm hid them; closing the finding without opening them leaves the incident inside the noise.' },
  ] : [
    { id: 'er-gap', label: 'Fix the telemetry gap that bounded the conclusion — retention, coverage — and file the rule request', truthy: true, note: 'The gap is the finding behind the finding: the next hunt inherits whatever you leave unfixed.' },
    { id: 'er-verify', label: 'Re-run the hunt over the extended window to prove the scope holds', truthy: true, note: 'Verification proves the scope, it does not assume it: the re-run is the evidence.' },
    { id: 'er-incident', label: 'Where confirmed, run the incident path: rebuild the host, rotate every credential it could reach', truthy: true, note: 'A hunt that confirms does not replace the incident path — it starts it.' },
  ]
  const fakes: TaskOption[] = [
    { id: 'er-scan', label: 'One clean AV scan means eradicated', truthy: false, note: 'A clean signature scan does not fix a rule, close a telemetry gap, or rotate a credential.' },
    { id: 'er-dismiss', label: de ? 'Delete the old alerts to tidy the queue — finding closed' : 'Close the finding — the incident team owns it now, nothing to feed back', truthy: false, note: 'Destroying or detaching the record closes nothing: the defect or the gap stays for the next hunt.' },
    { id: 'er-nextshift', label: de ? 'Disable the rule — the cleanest fix' : 'Leave the telemetry gap for the next hunt — it is their turn', truthy: false, note: 'Known-gap handover is not delegation, it is negligence: the blind spot you leave is the breach you cause.' },
  ]
  return {
    kind: 'select',
    stepId: 'eradicate', n: 8,
    prompt: de ? 'The rule is tuned. What does CLOSING the finding include?' : 'The finding is confirmed and contained. What does acting on the hunt include?',
    options: shuffled([...truthy, ...fakes], 'fixed:eradicate-program'),
    coachNote: de
      ? 'Closing a detection finding means closing the CAUSE: a verified change, an owner, and the true positives the noise was hiding. A rule switched off is not a fix — it is a blind spot.'
      : 'A hunt pays off twice: the incident it opens, and the detection it leaves behind. Fix the gap that bounded it, verify by re-running, and file the rule request.',
  }
}

function stepDocumentProgram(lens: { id: string }): PracticeTask {
  const de = lens.id === 'detection-engineering'
  const truthy: TaskOption[] = de ? [
    { id: 'do-rule', label: 'The rule id and the population that trips it', truthy: true, note: 'The next engineer needs the rule and who trips it — without both, the note cannot be re-checked.' },
    { id: 'do-cause', label: 'The root cause and the change made', truthy: true, note: 'Cause and change are the record: “tuned” alone is unauditable.' },
    { id: 'do-verify', label: 'How the change will be verified — canary test, review date', truthy: true, note: 'An unverified tune is a guess with a ticket number.' },
    { id: 'do-risk', label: 'Residual risk — what the fix does NOT cover', truthy: true, note: 'What the fix does not cover is the next finding — say it while you still know it.' },
  ] : [
    { id: 'do-hyp', label: 'The hypothesis, the datasets searched and the window', truthy: true, note: 'Without the question and the data, the result cannot be weighed.' },
    { id: 'do-result', label: 'The result — confirmed, refuted or blocked — with the evidence', truthy: true, note: 'The verdict with its evidence is what makes a hunt reproducible.' },
    { id: 'do-gaps', label: 'The telemetry gaps that bound the conclusion', truthy: true, note: 'The gaps are part of the result: a refuted hypothesis is only as strong as the data behind it.' },
    { id: 'do-next', label: 'The next hunt this one suggests', truthy: true, note: 'Every hunt ends in a better question — write it down while it is sharp.' },
  ]
  const fakes: TaskOption[] = [
    { id: 'do-count', label: 'The number of queries you ran', truthy: false, note: 'Effort is not a finding — “I checked many things” is noise, not a record.' },
    { id: 'do-vibe', label: de ? 'Your opinion of the analyst who wrote the exclusion' : 'A clean bill of health for everything that was not searched', truthy: false, note: 'Blame and blind reassurance both help nobody: state what you can source, mark the rest unknown.' },
  ]
  return {
    kind: 'select',
    stepId: 'document', n: 7,
    prompt: de ? 'Your detection-engineering note must contain which of these? Pick every must-have.' : 'Your hunt report must contain which of these? Pick every must-have.',
    options: shuffled([...truthy, ...fakes], de ? 'fixed:document-de' : 'fixed:document-hunt'),
    coachNote: de
      ? 'The test of a DE note: could an engineer who has never seen this rule re-check the finding tomorrow — rule, population, cause, change, verification, and the honest gaps.'
      : 'The test of a hunt report: could another analyst re-run the hunt and know exactly why it ended the way it did — hypothesis, data, result, gaps, and the next question.',
  }
}

/** Build the interactive task for one plan step. Pure + deterministic.
 *  Level-aware: the decide task is the L1 routing call on the L1 track,
 *  and the L3-only steps (hunt, eradicate) get their own tasks.
 *  `track` is the level the alert is being WALKED on (v120: the lens
 *  level and the track are independent — an L3 type can be triaged on
 *  the L1 track); it defaults to the lens level. */
export function practiceTaskFor(alert: TaskAlert, step: PracticeStep, lens: { id: string; level: TrackLevel; signals: string[]; pitfall: string }, track?: TrackLevel): PracticeTask {
  const level = track ?? lens.level
  const n = (t: PracticeTask): PracticeTask => ({ ...t, n: step.n })
  if (isProgramType(lens.id)) {
    switch (step.stepId) {
      case 'read': return n(stepRead(alert))
      case 'enrich': return n(stepEnrichProgram(alert, lens))
      case 'correlate': return n(stepCorrelateProgram(lens))
      case 'timeline': return n(stepTimeline(alert))
      case 'hypotheses': return n(stepHypothesesProgram(answerable(alert), lens))
      case 'decide': return n(stepDecideProgram(answerable(alert), lens, level))
      case 'hunt': return n(stepHuntProgram(alert, lens))
      case 'eradicate': return n(stepEradicateProgram(lens))
      default: return n(stepDocumentProgram(lens))
    }
  }
  switch (step.stepId) {
    case 'read': return n(stepRead(alert))
    case 'enrich': return n(stepEnrich(alert, lens))
    case 'correlate': return n(stepCorrelate())
    case 'timeline': return n(stepTimeline(alert))
    case 'hypotheses': return n(stepHypotheses(answerable(alert), lens))
    case 'decide': return n(stepDecide(answerable(alert), level))
    case 'hunt': return n(stepHunt(alert))
    case 'eradicate': return n(stepEradicate(alert))
    case 'document': return n(stepDocument())
    default: return n(stepDocument())
  }
}

function answerable(alert: TaskAlert): TaskAlert { return alert }

// ---------------------------------------------------------------
// The checker
// ---------------------------------------------------------------
const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

export function checkTask(task: PracticeTask, answer: TaskAnswer): TaskResult {
  if (task.kind === 'select' || task.kind === 'choice') {
    const options = task.options ?? []
    const truthy = options.filter((o) => o.truthy)
    const label = (id: string) => options.find((o) => o.id === id)?.label ?? id
    if (task.kind === 'choice') {
      const picked = answer.choice ?? ''
      const hit = options.find((o) => o.id === picked && o.truthy)
      return {
        passed: Boolean(hit),
        score: hit ? 1 : 0,
        headline: hit ? 'Proportionate call.' : 'Not the proportionate first move.',
        good: hit ? [hit.label] : [],
        missed: hit ? [] : truthy.map((t) => t.label),
        wrong: hit ? [] : (picked ? [label(picked)] : ['no answer given']),
      }
    }
    const picked = new Set(answer.picked ?? [])
    const good: string[] = []
    const missed: string[] = []
    const wrong: string[] = []
    for (const o of truthy) (picked.has(o.id) ? good : missed).push(o.label)
    for (const o of options.filter((o) => !o.truthy)) if (picked.has(o.id)) wrong.push(o.label)
    const score = clamp01((good.length - 0.5 * wrong.length) / truthy.length)
    const passed = good.length === truthy.length && wrong.length === 0
    const headline = passed
      ? 'Every real signal, zero noise — clean read.'
      : wrong.length
        ? `${missed.length} missed, ${wrong.length} invented — re-read the alert.`
        : `${missed.length} of ${truthy.length} real signals missed.`
    return { passed, score, headline, good, missed, wrong }
  }

  if (task.kind === 'order') {
    const canon = task.orderItems ? CANON_ORDER.map((c) => c.id) : []
    const given = answer.order ?? []
    const label = (id: string) => CANON_ORDER.find((c) => c.id === id)?.label ?? id
    let inPlace = 0
    for (let i = 0; i < canon.length; i++) if (given[i] === canon[i]) inPlace++
    const passed = inPlace === canon.length
    return {
      passed,
      score: clamp01(inPlace / canon.length),
      headline: passed
        ? 'The working order — exactly the loop.'
        : `${inPlace} of ${canon.length} in the right position.`,
      good: given.filter((id, i) => id === canon[i]).map(label),
      missed: [],
      wrong: given.filter((id, i) => id !== canon[i]).map(label),
    }
  }

  // text
  const text = (answer.text ?? '').trim()
  const words = text ? text.split(/\s+/).filter((w) => w.length > 1).length : 0
  const min = task.textMinWords ?? 10
  const kw = task.textKeywords ?? []
  const hit = kw.find((k) => text.toLowerCase().includes(k.toLowerCase()))
  const wordScore = words >= min ? 0.5 : (words / min) * 0.5
  const kwScore = hit ? 0.5 : 0
  const passed = words >= min && Boolean(hit)
  return {
    passed,
    score: clamp01(wordScore + kwScore),
    headline: passed
      ? 'A checkable story — entity named, action stated.'
      : !hit
        ? words >= min ? 'No real entity named — the story is not checkable.' : 'Too thin: name an entity and say what the attacker does.'
        : 'Entity named, but too short to be a story.',
    good: hit ? [`names ${hit}`] : [],
    missed: hit ? (words >= min ? [] : [`${words}/${min} words`]) : [`name a real entity: ${kw.slice(0, 2).join(' or ')}`],
    wrong: [],
  }
}

// ---------------------------------------------------------------
// Session summary — persisted per alert (localStorage v2)
// ---------------------------------------------------------------
export interface PracticeSummary {
  steps: string[]
  score: number
  at: number
  /** v120: the track this was walked on (absent on entries written before v120) */
  level?: TrackLevel
}

export type ProgressMap = Record<string, PracticeSummary | string[]>

export function loadProgress(): ProgressMap {
  if (typeof window === 'undefined') return {}
  try {
    return JSON.parse(localStorage.getItem('soc-practice-progress') ?? '{}') as ProgressMap
  } catch { return {} }
}

/** v120: progress is kept per alert AND per track (`alert|L2`), so
 *  walking an alert on L1 and then on L2 keeps both records. */
export function progressKey(alertId: string, level: TrackLevel): string {
  return `${alertId}|${level}`
}

export function saveSummary(alertId: string, summary: PracticeSummary, level?: TrackLevel) {
  try {
    const all = loadProgress()
    const key = level ? progressKey(alertId, level) : alertId
    localStorage.setItem('soc-practice-progress', JSON.stringify({ ...all, [key]: summary }))
  } catch { /* private mode */ }
}

/** walked-count for either storage shape (v1 string[] / v2 summary) */
export function walkedOf(entry: PracticeSummary | string[] | undefined): number {
  if (!entry) return 0
  return Array.isArray(entry) ? entry.length : entry.steps.length
}

/** best score 0..100 for either shape — undefined for v1 entries */
export function scoreOf(entry: PracticeSummary | string[] | undefined): number | undefined {
  if (!entry || Array.isArray(entry)) return undefined
  return Math.round(entry.score * 100)
}

/** The track a stored entry was walked on: the recorded level, else
 *  inferred from its step ids — only the L3 track carries `hunt`, only
 *  L2 and L3 carry `hypotheses`. */
export function trackOfSummary(entry: PracticeSummary | string[] | undefined): TrackLevel | undefined {
  if (!entry) return undefined
  if (!Array.isArray(entry) && entry.level) return entry.level
  const ids = new Set(Array.isArray(entry) ? entry : entry.steps)
  if (!ids.size) return undefined
  if (ids.has('hunt') || ids.has('eradicate')) return 'L3'
  if (ids.has('hypotheses') || ids.has('timeline')) return 'L2'
  return 'L1'
}

/** The stored entry for one alert on one track. Entries written before
 *  v120 sit under the bare alert id: they count for the track they were
 *  walked on — or, when that track is not one the alert suits (the pre-v120
 *  walker used a generic L2 lens for every live alert), for the alert's
 *  default track so the learner's finished work stays visible. */
export function entryFor(all: ProgressMap, alertId: string, level: TrackLevel, levels: TrackLevel[]): PracticeSummary | string[] | undefined {
  const keyed = all[progressKey(alertId, level)]
  if (keyed) return keyed
  const legacy = all[alertId]
  if (!legacy) return undefined
  const walked = trackOfSummary(legacy)
  if (walked === level) return legacy
  if (level === levels[0] && walked && !levels.includes(walked)) return legacy
  return undefined
}
