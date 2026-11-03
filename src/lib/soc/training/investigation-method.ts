// ============================================================
// CyberRange SOC — Training Lab / Investigation School (v18)
//
// THE INVESTIGATION METHOD — how a real investigation works from
// the moment an alert lands to the moment the case is closed,
// modeled on how the industry actually teaches it:
//
//   · the 7-step SOC investigation workflow (validate → scope →
//     collect → reconstruct the timeline → map to ATT&CK →
//     document → report & respond) as run by real security teams
//   · the SANS PICERL incident-response lifecycle that wraps
//     around every investigation
//   · the LetsDefend-style guided case: you play the analyst,
//     make every call, get corrected on the spot
//   · the TryHackMe-style learning loop: watch → do → explain →
//     repeat, in small steps with a check after each one
//
// Pure data — rendered by investigation-method.tsx. Progress is
// stored in the same localStorage blob as the rest of the school
// (LabProgress.methodStages), so the main payload stays flat.
// ============================================================

import type { LabProgress, LessonViewId } from './module-lessons'

/* ============================================================
   Types
   ============================================================ */

export interface MethodStep {
  id: string
  name: string
  /** The one question this step answers. */
  question: string
  /** Plain-words explanation — fresher readable. */
  plain: string
  /** Everyday analogy that carries the step. */
  analogy: string
  /** The concrete moves, imperative voice. */
  actions: string[]
  /** The named pro technique this step uses. */
  technique: string
  /** Where on this platform you practice the step. */
  practice: { viewId: LessonViewId; label: string }
}

export interface CaseChoice {
  text: string
  /** Exactly one correct choice per stage. */
  ok?: boolean
  /** Shown inline when picked — wrong picks teach too. */
  feedback: string
}

export interface CaseStage {
  id: string
  /** Method step this stage exercises. */
  step: string
  /** Step badge shown in the wizard, e.g. VALIDATE. */
  badge: string
  title: string
  /** What just landed on your desk. */
  story: string
  /** The screen the learner 'sees' — log lines, tool output. */
  evidence: string[]
  prompt: string
  choices: CaseChoice[]
  /** What a real analyst would add — shown after solving. */
  teach: string
}

export interface StudyCard {
  id: string
  title: string
  plain: string
  /** The concrete practice habit. */
  drill: string
}

/* ============================================================
   The 7-step investigation method
   ============================================================ */

export const METHOD_STEPS: MethodStep[] = [
  {
    id: 'validate',
    name: 'Validate the alert',
    question: 'Is this real?',
    plain: 'An alert is a rumor, not a fact. Before spending anyone\'s time, enrich it: what is this destination, who owns this account, has this host acted strangely before, did other tools fire on the same moment? Only then do you judge. Skipping this step is how analysts either dismiss real attacks or panic over nothing.',
    analogy: 'A smoke detector went off. You don\'t call the fire brigade yet and you don\'t rip the battery out — you walk over, look at the kitchen, smell the air, and check whether dinner is just burning. That walk-over is validation.',
    actions: [
      'Read the full alert body — never the title alone.',
      'Enrich the key fact (IP, domain, hash, user) against threat intel and reputation.',
      'Check the asset and account for unusual recent behavior.',
      'Search for other alerts that fired around the same host or user.',
    ],
    technique: 'The first-15-minutes loop: enrich → check behavior → search for related alerts. Run it the same way every time so it becomes reflex.',
    practice: { viewId: 'triage', label: 'Alert Triage' },
  },
  {
    id: 'scope',
    name: 'Determine the scope',
    question: 'How big is this?',
    plain: 'One confirmed fact is a thread; scope is pulling it to see what it is attached to. Which accounts logged into this host? Which other hosts did those accounts touch? What data lives on all of it? Scope keeps growing and shrinking as evidence accumulates — you revisit it constantly, not once.',
    analogy: 'You found one ant in the kitchen. Before spraying anything, you follow the trail: where is the nest, how many entry points, which rooms are touched. One ant tells you almost nothing by itself.',
    actions: [
      'Start from the one confirmed artifact (host, account, file, IP).',
      'Ask which accounts touched it, then where else those accounts went.',
      'Identify what data the affected systems can reach.',
      'Update the scope every time new evidence arrives.',
    ],
    technique: 'The pivot recipe: from each confirmed fact, ask "which / what / where else?" — every answer becomes the next query.',
    practice: { viewId: 'terminal', label: 'SIEM Terminal' },
  },
  {
    id: 'collect',
    name: 'Collect the evidence',
    question: 'What proof do I have?',
    plain: 'Evidence disappears — some of it in seconds. Collect it in order of volatility: the things that vanish on reboot or logout first (memory, live connections), the logs that survive longer next, and durable artifacts last. Preserve before you analyze; analyze a copy, never the only copy.',
    analogy: 'Crime-scene tape goes up before the detectives start theorizing. Footprints in snow melt, so they are photographed first; the locked safe isn\'t going anywhere.',
    actions: [
      'Grab the most volatile evidence first: memory, running processes, live connections.',
      'Then network flows, VPN and identity logs, then disk and file artifacts.',
      'Record where each piece came from and when you took it.',
      'Never investigate on the original — work from copies.',
    ],
    technique: 'Order of volatility: things that vanish fastest get collected first, no exceptions.',
    practice: { viewId: 'network', label: 'Network Monitor' },
  },
  {
    id: 'timeline',
    name: 'Reconstruct the timeline',
    question: 'What happened, and in what order?',
    plain: 'Stitch every relevant event from every source into one chronological story, all on one clock. This is the core skill of investigation: single events look harmless — a PDF opened, a script ran, a connection made — but in sequence they form an attack chain that no single alert shows.',
    analogy: 'CCTV from three different cameras with the wrong clocks. Line the timestamps up and suddenly the footage tells one clear story of how the thief moved through the building.',
    actions: [
      'Normalize all timestamps to one timezone (UTC is the convention).',
      'Order events: initial access → execution → persistence → C2 → spread → objective.',
      'Mark each event with its source (EDR, firewall, identity log…).',
      'Look for gaps — missing minutes usually mean logging blind spots, not quiet attackers.',
    ],
    technique: 'Single chronology: one story, one clock, every source — entries that look benign alone reveal the chain together.',
    practice: { viewId: 'detections', label: 'IOA Detections' },
  },
  {
    id: 'map',
    name: 'Map it and find the root cause',
    question: 'How did they do it — and why did it work?',
    plain: 'Translate each behavior into the shared attacker vocabulary (MITRE ATT&CK tactics and techniques) so everyone from your teammate to the CISO understands instantly. Then chase the root cause with the 5 Whys — the malware is rarely the real problem; the policy gap that let it in usually is.',
    analogy: 'A burglar came in through a window. Naming the burglar\'s moves is the mapping; asking why the window was open, then why it was never fixed, then why nobody checks the windows — that is the 5 Whys.',
    actions: [
      'Tag each timeline event with its ATT&CK tactic (Initial Access, Execution, Persistence, C2…).',
      'Ask "why?" up to five times until the answer is systemic, not an incident.',
      'Separate what the attacker did from why they could.',
      'Feed both into the report — the fix must address the root cause.',
    ],
    technique: 'The 5 Whys: "why" five times turns a symptom (malware on a laptop) into a cause (no attachment sandboxing policy).',
    practice: { viewId: 'intel', label: 'Threat Intel' },
  },
  {
    id: 'document',
    name: 'Document as you go',
    question: 'What did I find?',
    plain: 'Write while you work, not after. Contemporaneous notes with timestamps and file hashes make your findings defensible — to your lead, to auditors, to regulators, sometimes to courts. Notes written days later are the first thing torn apart in review.',
    analogy: 'A pilot\'s logbook is filled in flight, not reconstructed a week later. Nobody trusts a memory, everybody trusts a logbook.',
    actions: [
      'Timestamp every observation in UTC as you observe it.',
      'Record exact values: hashes, IPs, ports, account names, rule ids.',
      'Write your reasoning, not just your conclusion — why you ruled things out matters.',
      'Keep the notes where the next shift can find them, not in your head.',
    ],
    technique: 'Contemporaneous notes: if it isn\'t written down with a timestamp, it didn\'t happen.',
    practice: { viewId: 'incidents', label: 'Incidents' },
  },
  {
    id: 'respond',
    name: 'Report and respond',
    question: 'What happens now?',
    plain: 'The investigation hands a story to the response: what was detected, the confirmed scope, the timeline, the root cause, and the corrective actions. Response then follows the lifecycle — contain first, eradicate second, recover third — and the whole loop ends in lessons learned that make the next investigation faster.',
    analogy: 'The detective\'s report closes the case file and hands it to the prosecutor. Containment is the arrest, eradication is removing every accomplice, recovery is repairing the damage, lessons learned is the debrief that upgrades security for next time.',
    actions: [
      'Report: detection method, scope, timeline, root cause, corrective actions.',
      'Contain first — isolate hosts, disable sessions — before anything destructive.',
      'Eradicate (remove persistence, patch the entry point), then recover on evidence, not impatience.',
      'Close with lessons learned: what slowed detection, what gets fixed, who owns it.',
    ],
    technique: 'SANS PICERL: Prepare → Identify → Contain → Eradicate → Recover → Lessons Learned — investigation feeds Identification; response runs the rest.',
    practice: { viewId: 'playbooks', label: 'Playbooks' },
  },
]

/* ============================================================
   Guided practice case — play the analyst, make every call
   ============================================================ */

export const CASE_ID = 'case-001'
export const CASE_TITLE = 'The Sunday-Night Beacon'
export const CASE_STAGE_XP = 10
export const CASE_BONUS_XP = 50

export const CASE_SIM: CaseStage[] = [
  {
    id: 's1-validate',
    step: 'validate',
    badge: 'VALIDATE',
    title: 'Sunday, 23:15 — the alert lands',
    story: 'You are the on-call analyst. The queue pops one new alert. Nothing else is burning. What is your first move?',
    evidence: [
      'ALERT  #4471 · severity HIGH · host FIN-WS-07',
      'rule: "Possible periodic beacon — outbound TLS every 60s"',
      'dest:  185.234.219.14:443  (first seen tonight, 23:12 UTC)',
      'user:  sarah.k (Finance) · process: unknown parent',
      '—',
      'Your options as written on the queue:',
      '  A. Close it as noise — periodic connections happen all the time',
      '  B. Enrich the destination and check the host\'s recent history first',
      '  C. Wipe FIN-WS-07 immediately — better safe than sorry',
      '  D. Forward the alert to IT support and move on',
    ],
    prompt: 'First move?',
    choices: [
      { text: 'A — Close it as noise; periodic connections are normal', feedback: 'That is judging by the title. You have enriched nothing, checked no history — and "first seen tonight" plus an unknown parent process are exactly the details noise does not have. Re-open the alert and look.' },
      { text: 'B — Enrich the destination and the host\'s history, then decide', ok: true, feedback: 'Correct. A 60-second rhythm to an IP never seen before tonight is worth one enrichment pass before any verdict — and it costs you two minutes, not an incident.' },
      { text: 'C — Wipe the machine immediately', feedback: 'Too destructive, too early — and you would vaporize every volatile clue: memory, connections, scheduled tasks. You also do not yet know it is malicious. Wiping before validating destroys the evidence you will wish you had.' },
      { text: 'D — Forward it to IT support', feedback: 'That is not triage, that is avoidance. Nobody enriched it, nobody scoped it — you just moved the rumor to another desk. IT support has no SIEM access; you do.' },
    ],
    teach: 'This is step 1 of the real-world workflow: validate before judging. The first-15-minutes loop — enrich the key fact, check the asset\'s recent behavior, search for related alerts — decides whether the next hour is a five-minute close-out or an incident call.',
  },
  {
    id: 's2-scope',
    step: 'scope',
    badge: 'SCOPE',
    title: 'Enrichment comes back ugly',
    story: 'The destination resolves to a known command-and-control (C2) node tagged by threat intel, and FIN-WS-07 turns out to be a finance workstation — a high-value asset. The alert is now a confirmed true positive. What is the scoping question?',
    evidence: [
      'ENRICH  185.234.219.14',
      '  intel: C2 node · tagged by 3 feeds · confidence 92',
      '  first seen by our sensors: tonight 23:12 UTC',
      'ASSET  FIN-WS-07',
      '  role: Finance workstation · data: payment files',
      '  last clean baseline: 6 days ago',
      '—',
      'Pick the next query:',
      '  A. Which accounts logged into FIN-WS-07 in the last 24h — and where else did they go?',
      '  B. Who wrote this detection rule?',
      '  C. Nothing — one alert equals one host, case closed',
      '  D. Reboot FIN-WS-07 to interrupt the beacon',
    ],
    prompt: 'The alert is confirmed. How do you scope it?',
    choices: [
      { text: 'A — Pivot: which accounts touched this host, and where else did they go?', ok: true, feedback: 'Exactly. Accounts are the attacker\'s keys — from one confirmed host you pull the accounts, then follow those accounts to every other door they opened. That is the whole scope spiral.' },
      { text: 'B — Find who wrote the detection rule', feedback: 'Rule tuning matters — later. It does not answer "how big is this?", which is the only question that matters right now.' },
      { text: 'C — One alert, one host, done', feedback: 'The most expensive mistake in investigation. Beacons are the attacker\'s phone-home; the entry may be hours or days old and other systems may already be touched. Assuming small is how breaches get missed.' },
      { text: 'D — Reboot to break the beacon', feedback: 'Rebooting erases memory and live connections — the two most valuable evidence types you have — and tells the attacker (if a human is watching) that they are detected. Never reboot before collection.' },
    ],
    teach: 'Step 2 — scope. The pivot recipe: start from the one confirmed artifact, ask "which accounts touched it?", then "where else did those accounts go?", then "what data can all of it reach?". Scope is revisited constantly as evidence accumulates — never declared done once.',
  },
  {
    id: 's3-collect',
    step: 'collect',
    badge: 'COLLECT',
    title: 'IR approves preservation — you are on the clock',
    story: 'The incident commander approves evidence collection on FIN-WS-07. Live response is connected. Everything you can name gets grabbed — but the ORDER matters, because the attacker may reboot or the machine may crash at any moment.',
    evidence: [
      'LIVE RESPONSE · FIN-WS-07 · connected',
      'available to collect:',
      '  1. memory capture + current network connections',
      '  2. running processes + scheduled tasks',
      '  3. EDR event history (30 days retained)',
      '  4. firewall & VPN logs (90 days retained)',
      '  5. disk image (persists for months)',
      '—',
      'What do you grab FIRST?',
    ],
    prompt: 'What gets collected first?',
    choices: [
      { text: 'Memory capture and live network connections', ok: true, feedback: 'Correct — volatile first. The moment that machine reboots, memory and live connections are gone forever. Disk images can wait hours; memory cannot wait minutes.' },
      { text: 'The disk image — it persists for months anyway', feedback: 'Wrong order, right instinct. Yes the disk survives — that is exactly why it can wait. Collecting the durable thing while the perishable thing dies is the classic fresher error.' },
      { text: 'The user\'s browser history', feedback: 'Interesting for the entry story, but it is durable and small compared to what is evaporating in RAM right now. Volatility decides the order, not curiosity.' },
      { text: 'Nothing — EDR retains everything anyway', feedback: 'EDR history is real but it is not everything: full memory contents, unlogged connections and in-memory-only malware exist only right now. "The tool keeps it" is how evidence gaps are born.' },
    ],
    teach: 'Step 3 — collect, in the order of volatility: memory and live state first (seconds), then network and identity logs (days–months), then disk (months). Preserve before you analyze, and analyze copies — never the originals.',
  },
  {
    id: 's4-timeline',
    step: 'timeline',
    badge: 'TIMELINE',
    title: 'Five events, one story',
    story: 'Collection is done. From EDR, email and identity logs you pull five events on FIN-WS-07. Individually each one looks survivable. Put them in order and the story writes itself.',
    evidence: [
      'E1  22:41:12  sarah.k opens "invoice_2026.pdf" from mail attachment',
      'E2  22:43:38  powershell.exe spawned by WINWORD.EXE, fetches payload',
      'E3  22:46:05  scheduled task "SysUpdate" created (survives reboot)',
      'E4  23:12:44  first outbound TLS to 185.234.219.14:443 — beacon starts',
      'E5  23:59:02  sarah.k session authenticates to file server FS-01',
      '—',
      'Which sequence is the true story?',
    ],
    prompt: 'Reconstruct the chain — which order is correct?',
    choices: [
      { text: 'E1 → E2 → E3 → E4 → E5', ok: true, feedback: 'Correct: mail opened → script spawned by the document reader → persistence planted → beacon phone-home → lateral movement to the file server. A complete attack chain, and every link is now on your timeline.' },
      { text: 'E4 → E1 → E2 → E3 → E5', feedback: 'The beacon cannot start at 23:12:44… before the document was even opened at 22:41:12. Effects never precede causes. Check each timestamp against the chain logic.' },
      { text: 'E1 → E4 → E2 → E3 → E5', feedback: 'Close, but the beacon fires before the payload is fetched — nothing has been installed yet, so there is nothing to beacon. E2 (the fetch) must precede E4.' },
      { text: 'E2 → E1 → E3 → E4 → E5', feedback: 'PowerShell spawning from WINWORD.EXE at 22:43:38 requires the document to be open first — a document cannot spawn a script before it is opened. E1 leads.' },
    ],
    teach: 'Step 4 — timeline. One chronology, one clock (UTC), every source. Notice how nothing here is alarming alone: opening a PDF is normal, a script is normal, a connection is normal. The CHAIN is the crime — which is why timeline reconstruction is called the core skill of investigation.',
  },
  {
    id: 's5-map',
    step: 'map',
    badge: 'MAP',
    title: 'Your lead asks for the ATT&CK mapping',
    story: 'The incident commander wants the behaviors translated into the shared vocabulary before the response call. Your timeline reads: document opened → script spawned → persistence task → C2 beacon → new authentication to FS-01.',
    evidence: [
      'MITRE ATT&CK — pick the tactic sequence for the chain:',
      '  Initial Access · Execution · Persistence ·',
      '  Command and Control · Lateral Movement ·',
      '  Discovery · Collection · Exfiltration · Impact',
      '—',
      '  A. Persistence → Command and Control → Lateral Movement',
      '  B. Initial Access → Exfiltration → Impact',
      '  C. Discovery → Collection → Exfiltration',
      '  D. Skip mapping — it is paperwork for auditors',
    ],
    prompt: 'Which tactic sequence matches the chain?',
    choices: [
      { text: 'A — Persistence → C2 → Lateral Movement', ok: true, feedback: 'Correct: the scheduled task is Persistence, the beacon is Command and Control, the FS-01 authentication is Lateral Movement. Three tactics, instantly understood by any analyst in the world.' },
      { text: 'B — Initial Access → Exfiltration → Impact', feedback: 'Initial Access did happen (the phishing mail), but nothing here shows data leaving (Exfiltration) or damage/encryption (Impact). Mapping must follow the evidence, not the fear.' },
      { text: 'C — Discovery → Collection → Exfiltration', feedback: 'No enumeration commands, no file staging, no outbound data. This sequence would describe an attacker doing recon before stealing — not what your timeline shows.' },
      { text: 'D — Skip the mapping', feedback: 'The mapping is not paperwork — it is the translation layer that makes your findings actionable: playbooks, blocking decisions and the response call all key off tactic names. It takes three minutes and saves thirty.' },
    ],
    teach: 'Step 5 — map, then root-cause. ATT&CK tags make findings universally readable. Then the 5 Whys: why did the attachment reach the user? (no attachment sandboxing) → why not? (policy gap) → that policy gap, not the malware, is the root cause your report must carry.',
  },
  {
    id: 's6-document',
    step: 'document',
    badge: 'DOCUMENT',
    title: 'Write the note that survives review',
    story: 'The case is heading for escalation. Your lead will paste your notes into the incident record, where auditors — and possibly regulators — will read them months from now. Four candidate notes are on your screen.',
    evidence: [
      '  A. "Looks like malware on FIN-WS-07. Escalated."',
      '  B. "22:41 UTC sarah.k opened invoice_2026.pdf (hash 9f2c…) ·',
      '      22:43 powershell spawned by WINWORD.EXE · 22:46 task SysUpdate',
      '      created · 23:12 C2 185.234.219.14:443 · verdict: true positive."',
      '  C. "I\'ll remember the details, I\'ll write everything up on Friday."',
      '  D. One screenshot of the alert card.',
    ],
    prompt: 'Which note is defensible?',
    choices: [
      { text: 'B — Timestamped events with exact values and a verdict', ok: true, feedback: 'Correct. UTC timestamps, exact indicators, the reasoning trail — a stranger can reconstruct your investigation from this note alone. That is the standard.' },
      { text: 'A — "Looks like malware. Escalated."', feedback: 'No timestamps, no indicators, no evidence — nothing verifiable. "Looks like" is an opinion; the record needs observations. This note would be torn apart in any review.' },
      { text: 'C — Write it all up on Friday', feedback: 'Memory decays within hours and Friday-you has three more incidents in between. Contemporaneous means written while it happens — days-later notes are where details die.' },
      { text: 'D — Just a screenshot of the alert', feedback: 'A screenshot captures the alert\'s claim, not your investigation. No timeline, no values you verified, no scope. It is a starting point masquerading as documentation.' },
    ],
    teach: 'Step 6 — document as you go. Contemporaneous notes with timestamps and hashes make findings defensible to leads, auditors, regulators and courts. The habit costs seconds per observation and saves the entire case when memory fails — which it always does.',
  },
  {
    id: 's7-respond',
    step: 'respond',
    badge: 'RESPOND',
    title: 'The verdict call',
    story: 'Scope is confirmed: FIN-WS-07 only, one user account, no other host beacons, FS-01 authentication was read-only access. The incident commander asks for your verdict and recommended next move.',
    evidence: [
      'CASE SUMMARY — CASE-001',
      '  verdict input: confirmed C2 · persistence task · 1 account · 1 host',
      '  playbook available: "C2 Beacon — contain, eradicate, recover"',
      '—',
      '  A. True positive — isolate FIN-WS-07, disable sarah.k\'s sessions,',
      '     follow the C2 playbook, hand the timeline to IR',
      '  B. False positive — close it and move on',
      '  C. Write to management and wait for instructions before acting',
      '  D. Delete the scheduled task yourself and call it resolved',
    ],
    prompt: 'Your verdict and next move?',
    choices: [
      { text: 'A — True positive: contain, follow the playbook, hand off', ok: true, feedback: 'Correct on every axis: verdict matches evidence, containment comes first, the playbook governs the response, and the timeline hands IR everything they need. This is what a complete investigation closing looks like.' },
      { text: 'B — False positive', feedback: 'The evidence says the opposite: confirmed C2 infrastructure, a persistence mechanism, lateral authentication. Closing it invites the attacker to keep the keys they planted. The evidence decides, not the hope.' },
      { text: 'C — Report and wait', feedback: 'Reporting is part of it, but every minute of waiting is attacker time on a finance workstation with payment files. Containment decisions are pre-authorized in playbooks precisely so analysts never have to wait.' },
      { text: 'D — Delete the task and declare victory', feedback: 'Two failures in one: containment never happened (the beacon and the account are still live), and eradication without containment is bailing water while the hole is open. Solo-hero fixes also skip the record — response is a playbook, not improvisation.' },
    ],
    teach: 'Step 7 — report and respond. SANS PICERL runs from here: Contain (isolate host, kill sessions) → Eradicate (remove persistence, close the mail entry point, rotate credentials) → Recover (rebuild from clean, monitor) → Lessons Learned (why did detection take 4 hours? fix that). The loop closes; next investigation starts faster.',
  },
]

/* ============================================================
   How to learn investigation properly — the practice system
   ============================================================ */

export const STUDY_CARDS: StudyCard[] = [
  {
    id: 'loop',
    title: 'Learn in loops, not lines',
    plain: 'Reading about investigation builds vocabulary, not skill. Every guided course worth taking — TryHackMe rooms, LetsDefend alerts, CyberDefenders cases — follows the same loop: watch a small step, DO it yourself immediately, explain it back in your own words, repeat on a new alert. Skill lives in the reps, not the reading.',
    drill: 'After each lesson here, redo its workflow on a DIFFERENT alert without re-reading anything. If you stall, that is the gap — reread only that part.',
  },
  {
    id: 'five-ws',
    title: 'Ask the 5Ws + H of every alert',
    plain: 'Reporters and investigators share one habit: before any conclusion, answer Who (which account?), What (exactly which process, file, connection?), When (UTC timestamp?), Where (which hosts, which networks?), Why (why did this trigger — what behavior?) and How (how did it get there?). If you cannot answer all six, you are not ready for a verdict.',
    drill: 'Before every verdict, write the six answers in one line each. Any line you cannot fill becomes your next query.',
  },
  {
    id: 'hypothesis',
    title: 'Investigate like a scientist',
    plain: 'Strong analysts work hypothesis-driven: "I believe FIN-WS-07 is beaconing to C2, because the destination is tagged and the timing is periodic. What would prove me WRONG?" — then they hunt for the disproof. Trying to break your own theory is what separates investigation from confirmation bias.',
    drill: 'Before opening any alert, write your guess and one thing that would falsify it. Then go look for that thing first.',
  },
  {
    id: 'reps',
    title: 'Daily reps beat marathons',
    plain: 'One alert triaged end-to-end every day builds more skill than a twelve-hour weekend binge — pattern recognition is a compound-interest asset. Working analysts who read published case write-ups weekly absorb hundreds of "attack stories" they later recognize instantly in live alerts.',
    drill: 'One full alert triage daily on this platform; one real incident write-up read weekly; one timeline rebuilt from scratch weekly.',
  },
  {
    id: 'handoff',
    title: 'Master the handoff story',
    plain: 'L1 analysts do not work alone — every serious case ends in a handoff to L2, IR or engineering, and the quality of that handoff is your reputation. The professional format never changes: VERDICT (what I concluded) → EVIDENCE (the facts) → TIMELINE (the story) → CONFIDENCE (how sure, and why) → NEXT STEP (what I recommend).',
    drill: 'Say every case close-out out loud in that exact order — even to yourself. It becomes automatic, and your escalations become the ones leads trust.',
  },
  {
    id: 'traps',
    title: 'The three fresher traps',
    plain: 'Trap one: tutorial-hopping — collecting courses, finishing none, building no reps. Trap two: verdict-first — deciding "this is malware" in the first ten seconds, then only collecting proof that agrees. Trap three: skipping documentation because it "slows you down" — undocumented work is unusable work, which means it might as well not have happened.',
    drill: 'Catch yourself once per shift: "am I in a loop, am I proving a verdict, is it written down?" All three noes is a bad shift.',
  },
]

/* ============================================================
   Case progress helpers
   ============================================================ */

/** Stages of the guided case solved so far. */
export function caseStagesSolved(p: LabProgress): number {
  return CASE_SIM.filter((s) => p.methodStages[s.id]).length
}

/** True when every case stage was solved at least once. */
export function caseClosed(p: LabProgress): boolean {
  return CASE_SIM.every((s) => p.methodStages[s.id])
}

/** Index of the first unsolved stage (for resuming the wizard). */
export function firstUnsolvedStage(p: LabProgress): number {
  const i = CASE_SIM.findIndex((s) => !p.methodStages[s.id])
  return i === -1 ? CASE_SIM.length - 1 : i
}
