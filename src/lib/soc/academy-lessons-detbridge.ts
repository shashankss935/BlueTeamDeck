// ============================================================
// BlueTeamDeck SOC Simulator — Academy v134 · DET-401 bridging lesson
//
// det-bridge-01: the SOC-201→DET-401 bridge the blueprint asks
// for: instead of requiring SOC-301 before DET-401, this lesson
// carries the SOC-301 background a detection engineer needs —
// behavioural analytics, query shaping, detection fundamentals —
// in condensed form. Students who completed SOC-301 will find
// it a refresher; SOC-201 graduates can specialise early.
//
// Inserted BEFORE det-01 via the DET_BRIDGE insertion block in
// the DET track (anchored on the array head, so it leads).
// ============================================================
import type { TrackLesson } from './academy-types'
import type { LessonInsertion } from './academy-lesson-insert'

export const DET_BRIDGE_01: TrackLesson = {
  id: 'det-bridge-01', title: 'Bridge into detection engineering: behavioural analytics, query shaping and detection fundamentals', mins: 12,
  objectives: [
    'Translate an adversary behaviour into a detection hypothesis: what the attacker does, what telemetry it touches, and what benign activity looks identical.',
    'Shape a query from broad to narrow — index restriction, early filters, projection, aggregation — and know why filter order is the budget lever.',
    'Explain the core detection logic families (threshold, rarity, sequence, correlation) and pick one from the behaviour, not from habit.',
    'Read a detection as an analyst: what it catches, what it cannot catch, and which false positives the logic guarantees.',
    'Judge evidence-quality thinking (coverage, retention, blind spots) as the foundation detection engineering is built on.',
  ],
  sections: [
    { h: 'Why this bridge exists', md: `DET-401 assumes you can already think like a senior analyst: given an attacker behaviour, know which telemetry would carry it, know what "rare" means, and know which benign activity will mimic it. SOC-201 taught you to investigate across two or three sources; SOC-301 teaches hunting and detection strategy as a full course. This bridge compresses the SOC-301 background a detection author actually needs into one pass, so you can specialise after SOC-201 without the full L3 course first — and if you HAVE completed SOC-301, treat this as a refresher with sharper vocabulary.` },
    { h: 'Behaviour to hypothesis: the four-line spec', md: `A detection hypothesis is four sentences a SOC-201 investigator can already write from a case: **the behaviour** (e.g. "a signed Office application spawning a script interpreter"), **the telemetry** (which log, which fields — here Sysmon Event 1 parent/child, or Windows 4688 without command line), **the benign twins** (software installers, document automation, monitoring agents — name them or you do not understand the rule), and **the logic family** (threshold, rarity, sequence or correlation — the next section). SOC-301 formalises this into coverage matrices; DET-401 turns the four lines into a specification. The investigator's instinct — "what would this look like in the logs, and what else looks like that?" — IS detection engineering's raw material. You already have it; this course is where it becomes a product with tests and a lifecycle.` },
    { h: 'Query shaping: order is the budget', md: `Whether the dialect is SPL or KQL, the same shaping discipline applies: restrict the **index/sourcetype and time window first** (metadata reads, not event scans — \`index=edr\` before \`host=web*\` before any \`where\`), filter with the **cheapest selective fields next**, **project** only the columns you need, and let the **aggregation** (stats / summarize) do the detection work in one pass. Push expensive logic late: a regex applied after \`| stats count by user\` runs on thousands of grouped rows instead of millions of raw events. The 02:00 query you wrote as an investigator probably worked; the production version of it survives because the first pipe already removed 99.9% of the data. That difference — worked once versus runnable every five minutes for years — is what this course teaches you to engineer.` },
    { h: 'The four logic families', md: `**Threshold** — N events in M minutes (failed logons, scanning): the easiest to write, the noisiest to live with; always ask what scheduled work trips it. **Rarity** — the entity seen on fewer than K hosts / accounts / days (new parent-child pair, first-seen user): powerful against tradecraft that buys age or ubiquity; needs a prevalence baseline or it fires on every new employee. **Sequence** — A then B in order (Office → script host → network connection): the precise family for staged tradecraft; needs a time window or it slows the pipeline and both misses reordering and fires on coincidence. **Correlation / join** — the same actor across sources (identity event + endpoint event + network event): the strongest evidence and the most expensive query; join on stable keys (user, host, session) or it silently drops unmatched events. The families are composable — a rarity filter inside a correlation is how you hunt AiTM without drowning — but every added layer must pay for its complexity in precision or coverage.` },
    { h: 'Reading detections critically', md: `Flip sides with the author: for any rule you inherit, ask **what it catches** (the behaviours in scope), **what it cannot catch** (variations outside the filter — encoded PowerShell with a different parent, the same tradecraft on a host without Sysmon Event 1), **what it guarantees will be false-positive** (the benign twins the author enumerated), and **what its absence proves** (nothing — a rule that does not fire plus a telemetry gap is a hole, not a clearance). SOC-201 taught you "absence of evidence is not evidence of absence" for hunts; here it becomes "coverage must be proven, not assumed" — the sentence at the heart of detection strategy and the coverage matrices you will build with ATT&CK in det-02.` },
    { h: 'From here', md: `With the bridge crossed: the lifecycle (det-01) formalises the four-line spec into a product; telemetry coverage (det-02) maps what you can actually detect; Sigma (det-03) makes logic portable; detection-as-code (det-04) gives it a pipeline; testing (det-06) proves it works; tuning (det-07) keeps it alive; intelligence-driven content (det-08) closes the loop back to the cases you investigated in SOC-201. Everything in between assumes only what this lesson just established — behaviour-first thinking, query discipline, and the habit of naming the benign twin before shipping anything.` },
  ],
  tips: [
    'Write the four-line spec (behaviour / telemetry / benign twins / logic family) before ANY query — it is the cheapest bug catcher in the craft.',
    'Push expensive logic late in the pipe: aggregate first, regex last; the aggregation is where detection logic should live.',
    'For every inherited rule, ask what it cannot catch and what absence proves — those two answers are the start of every coverage conversation.',
  ],
  worked: {
    scenario: 'SOC-201 hands you a case learning: a compromised laptop ran an unsigned binary from %TEMP% that later beaconed. Nothing detected it. You have three weeks of SIEM experience from SOC-201 and no SOC-301 background — write the first-cut detection hypothesis and the query shape, before DET-401 formalises it.',
    steps: [
      { action: 'Four-line spec', detail: 'Behaviour: unsigned binary executed from a user-writable path, later followed by periodic network connection from the same host. Telemetry: Sysmon Event 1 (Image, Hash, ParentImage) + Event 3 network; fallback 4688 gives process names without hashes. Benign twins: installer staging directories (software centres), dev builds, monitoring agents that self-update from %TEMP% — named in advance. Logic family: rarity (first-seen hash on the host) rather than threshold (execution events are constant volume).' },
      { action: 'Query shape, broad-to-narrow', detail: 'index=edr sourcetype=sysmon EventID=1 → where path startswith %TEMP% → project host, user, hash, parent → rarity: first-seen (hash, host) over 30 days. The regex-if-any comes after the aggregation; the first two pipes remove the event ocean so the rarity join runs on grouped rows.' },
      { action: 'Name what it cannot catch', detail: 'The rule as shaped misses: LOLBins executed from System32 (the sibling tradecraft), signed malware from %TEMP%, hosts without Sysmon Event 1 (coverage gap — a telemetry ticket, not a rule edit), and it fires on every new installer hash — the enumerated benign twin that tuning will carve out with change-ticket correlation in det-07.' },
      { action: 'Honest scope statement', detail: 'Covered today: first-seen unsigned execution on covered hosts. Not covered: hosts outside the Sysmon fleet, signed tradecraft, other paths. This one-paragraph statement is what "coverage" means before the ATT&CK matrix formalises it — and it already answers the question the SOC lead will ask first.' },
    ],
    verdict: 'A first-cut hypothesis: rarity-based first-seen detection, query shaped broad-to-narrow, benign twins enumerated with their eventual tuning path, and an honest scope statement separating rule limits from telemetry gaps. That is the SOC-201 investigator\'s instinct, formalised exactly to the point DET-401 can take it and build the product around it.',
  },
  mistakes: [
    'Starting from the query instead of the four-line spec — the rule then optimises for syntax, not for the behaviour you were asked to detect.',
    'Choosing threshold logic for constant-volume activity (process execution): the alert rate is the noise budget dying by default.',
    'Shipping the first-seen rule without naming installer staging as the benign twin — the queue finds your unenumerated FPs at 2 a.m.',
    'Reading silence as coverage: a host where the rule never fired because Sysmon Event 1 is absent is a coverage gap, not a clean estate.',
  ],
  practice: {
    guided: 'Take the worked spec and stress the benign-twin column: name two more benign populations that would fire a first-seen execution rule on a managed fleet, and for each state which evidence source would later justify its exclusion.',
    challenge: 'Pick a behaviour you actually investigated in SOC-201 (any case). Write the four-line spec, the broad-to-narrow query shape, and the what-it-cannot-catch paragraph — then check: which logic family did you pick and did the benign twins drive that choice?',
  },
  takeaway: 'Detection engineering is your SOC-201 investigative instinct with engineering discipline added: behaviour-first specs, query order as budget, logic families chosen from the tradecraft, and coverage claims you can defend. This bridge is the condensation of SOC-301 you need; DET-401 builds the product on top of it.',
    killChain: ['Command and Control'],
}

/** Insertion block: the bridge leads the course, before det-01. */
export const DET_BRIDGE_EXPANSION: LessonInsertion[] = [
  { after: '__head__', lessons: [DET_BRIDGE_01] },
]
