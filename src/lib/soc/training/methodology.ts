// v114 — Investigation methodology data layer.
//
// WHY: the Training Lab was scenario-first (configure → run → grade), but a
// beginner's mental model is question-first: "WHAT do I investigate, and
// HOW?" This module is the teaching spine for the redesigned lab:
//   • INVESTIGATION_PLAYBOOK — the 7-step loop every alert follows, the
//     order real analysts work in, with per-step question / what to look
//     at / how / pitfalls.
//   • INVESTIGATION_TYPES — the investigation lens over the existing
//     TRAINING_CATEGORIES catalog (23 types): plain-language "what it is",
//     the concrete signals that decide it, which playbook steps carry the
//     weight, and the classic pitfall.
//   • lensForAlert(alert) / trackLevelFor(alert) — v120: resolve a LIVE
//     alert to its investigation type and to the levels it can be walked
//     at. A live alert's `category` is the source system's ("Email
//     Security"), not a type id — before v120 every live alert fell into
//     the generic fallback lens, so L1/L3 tracks and type filters never
//     matched. The server stamps `investigationType` when the alert is
//     built; anything without the stamp resolves through type-map.ts.
//   • practiceStepsFor(alert) — a deterministic, per-alert step-by-step
//     investigation plan: the same 7-step loop, but every step names THIS
//     alert's real fields (user, host, IP, source product) so the Practice
//     tab can coach a live alert inside the Training Lab with zero
//     redirects. Pure function, no store, no API — fully testable.
import { typeIdFor } from './type-map'
import { TRAINING_CATEGORIES, type AnalystLevel } from './types'

// ---------------------------------------------------------------
// The playbook — 7 steps, in working order.
// ---------------------------------------------------------------
export interface PlaybookStep {
  id: string
  n: number
  name: string
  /** the question this step answers — the beginner's anchor */
  question: string
  /** where the answer lives (tabs / views in this platform) */
  lookAt: string[]
  /** concrete actions, one line each */
  how: string[]
  /** the classic beginner mistake at this step */
  pitfall: string
  /** rough time-box so a 30-min alert budget adds up */
  minutes: number
}

export const INVESTIGATION_PLAYBOOK: PlaybookStep[] = [
  {
    id: 'read', n: 1, name: 'Read & Context',
    question: 'What is this alert claiming, and who is it about?',
    lookAt: ['Alert header (title, severity, source product)', 'Entities row (user · host · IP · hash)', 'Alert description'],
    how: [
      'Say out loud what the detection claims in one sentence — "a process tree that looks like dropper execution on WS-14".',
      'Note the source product (EDR vs SIEM vs email gateway vs NDR): it tells you what evidence exists and what does not.',
      'Identify the affected entities BEFORE forming any opinion: which user, which host, which addresses.',
    ],
    pitfall: 'Reading the title and jumping to a verdict — the description and entities decide, not the headline.',
    minutes: 3,
  },
  {
    id: 'enrich', n: 2, name: 'Enrich & Verify',
    question: 'Is the evidence real, complete, and what do the entities tell me?',
    lookAt: ['Entities tab (pivot chips)', 'Intel / TI lookup for IPs, domains, hashes', 'Asset criticality if shown'],
    how: [
      'Pivot each external IP/domain/hash into the intel view and read the verdict and confidence — never assume "known bad" without a source.',
      'Check the user: is this a normal account, a service account, or a VIP? Privilege changes the stakes.',
      'Ask what you do NOT have: no process tree? no auth log? Say so — missing evidence is itself a finding.',
    ],
    pitfall: 'Enriching everything and nothing — pick the entities the detection actually named.',
    minutes: 6,
  },
  {
    id: 'correlate', n: 3, name: 'Correlate & Scope',
    question: 'Is this one alert, or one visible piece of a campaign?',
    lookAt: ['Entity pivot drawer (alerts · incidents · wire frames)', 'Queue search on the entity value', 'Related-alerts / campaign grouping'],
    how: [
      'Pivot the primary entity and read every other alert carrying it — one IP in five alerts is a campaign, not an event.',
      'Establish blast radius: which hosts/accounts share the pattern; what else talked to the same infrastructure.',
      'Decide scope early: single host vs department vs perimeter — it drives severity and who you wake up.',
    ],
    pitfall: 'Treating the alert as isolated because the queue showed it alone — the pivot drawer is the scope test.',
    minutes: 6,
  },
  {
    id: 'timeline', n: 4, name: 'Build the Timeline',
    question: 'What happened, in what order, and what came first?',
    lookAt: ['Process tree (endpoint alerts)', 'Auth / sign-in history (identity alerts)', 'Wire packets / Zeek sessions (network alerts)', 'Alert timeline entries'],
    how: [
      'Order events by time, then read CAUSALITY: which parent spawned which child, which logon preceded which action.',
      'Mark the first suspicious event — everything before it is context, everything after it is impact.',
      'Watch for anti-forensics in the sequence: cleared logs, stopped services, "log-cleared" alerts near the start.',
    ],
    pitfall: 'Collecting events without ordering them — an unordered pile cannot separate cause from consequence.',
    minutes: 8,
  },
  {
    id: 'hypotheses', n: 5, name: 'Test Hypotheses',
    question: 'True positive, false positive, or benign-but-true? What would change my mind?',
    lookAt: ['Evidence tabs named by the detection', 'Benign-lookalike knowledge (scheduled tasks, admin scripts, marketing mail)'],
    how: [
      'Write BOTH stories down: "malicious C2 beacon" AND "IT backup check-in" — a one-sided case is not a case.',
      'For each story, name the one artifact that would prove or refute it, then go look at exactly that.',
      'Score confidence, not certainty: high/medium/low with the reason attached survives handover.',
    ],
    pitfall: 'Confirmation bias — only collecting the evidence that supports the first story that felt right.',
    minutes: 6,
  },
  {
    id: 'decide', n: 6, name: 'Decide & Act',
    question: 'What is the disposition, and what containment does it require right now?',
    lookAt: ['Classification controls (TP / FP / benign-TP)', 'Containment actions (isolate, disable, block, sinkhole)', 'SOAR case tasks and SLA clock'],
    how: [
      'Classify with the reasoning attached — the disposition without the why is unlearnable for the next analyst.',
      'Contain proportionate to blast radius: isolate the host, disable the account, sinkhole the domain — reversible first.',
      'Escalate on impact and confidence, not on fear: an L2 escalation carries your evidence, not your worry.',
    ],
    pitfall: 'Acting before deciding — containment without a disposition muddies the record and the grading.',
    minutes: 5,
  },
  {
    id: 'document', n: 7, name: 'Document & Handover',
    question: 'Could a fresh analyst take this case tomorrow and know exactly what happened?',
    lookAt: ['Triage notes / case record', 'Timeline reconstruction', 'Incident lessons-learned (for real cases)'],
    how: [
      'Write the timeline first, the conclusion second — facts before interpretation, always.',
      'Name every artifact you used (alert IDs, IPs, hashes) so the record is reproducible.',
      'State residual risk honestly: what you could NOT verify is the next shift\'s first task.',
    ],
    pitfall: 'Notes that narrate effort ("I checked many things") instead of findings ("word.exe spawned powershell at 09:14").',
    minutes: 4,
  },
]

// ---------------------------------------------------------------
// The investigation types — a methodology lens over the real catalog.
// ---------------------------------------------------------------
export interface InvestigationTypeLens {
  /** category id in TRAINING_CATEGORIES — the join key */
  id: string
  level: 'L1' | 'L2' | 'L3'
  /** plain language: what kind of incident this is */
  what: string
  /** the concrete signals that actually decide the verdict */
  signals: string[]
  /** playbook step ids that carry the most weight for this type */
  keySteps: string[]
  /** the trap specific to this type */
  pitfall: string
}

export const INVESTIGATION_TYPE_COUNT = TRAINING_CATEGORIES.length

export const TYPE_LENS: Record<string, InvestigationTypeLens> = {
  phishing: {
    id: 'phishing', level: 'L1',
    what: 'An email is the weapon: malicious attachment, credential-harvest link, or a Business Email Compromise impersonation.',
    signals: ['mismatched From / return-path domains', 'first-time sender + urgency language', 'URL redirects or lookalike domains (amaz0n-secure.org)', 'attachment type + user click event'],
    keySteps: ['read', 'enrich', 'hypotheses'],
    pitfall: 'Judging the wording instead of the headers — spoofing lives in the envelope, not the prose.',
  },
  malware: {
    id: 'malware', level: 'L1',
    what: 'Endpoint execution: droppers, injected processes, AV detections — behavior the EDR can see on disk and in memory.',
    signals: ['unusual parent→child process chain (winword.exe → powershell.exe)', 'binary written then executed from a temp path', 'AV quarantine events repeating across hosts'],
    keySteps: ['timeline', 'correlate', 'decide'],
    pitfall: 'Trusting a single clean AV scan — behavioral detections are about the sequence, not the signature.',
  },
  scripting: {
    id: 'scripting', level: 'L2',
    what: 'Suspicious PowerShell and LOLBins: encoded commands, living-off-the-land execution that looks like admin tooling.',
    signals: ['base64/encoded command lines', '-nop -w hidden execution flags', 'signed binaries doing unusual jobs (rundll32, mshta)'],
    keySteps: ['timeline', 'hypotheses', 'enrich'],
    pitfall: 'Calling every encoded command malware — IT scripts encode too; the parent and context decide.',
  },
  ransomware: {
    id: 'ransomware', level: 'L2',
    what: 'Destructive activity: canary-file triggers, shadow-copy deletion, mass encryption — the highest-stakes endpoint case.',
    signals: ['canary files modified en masse', 'vssadmin delete shadows', 'mass file-write bursts with extension changes'],
    keySteps: ['timeline', 'decide', 'document'],
    pitfall: 'Investigating slowly — isolate first, forensically, then: ransomware minutes are measured in encrypted shares.',
  },
  'auth-anomalies': {
    id: 'auth-anomalies', level: 'L1',
    what: 'Sign-in behavior that breaks the user\'s baseline: impossible travel, off-hours access, MFA fatigue patterns.',
    signals: ['sign-in geo/IP far from the user baseline', 'MFA push-bombing followed by ONE approval', 'new device + risky sign-in in the same window'],
    keySteps: ['read', 'enrich', 'correlate'],
    pitfall: 'Reading one sign-in event — the anomaly is the DELTA against the account\'s own history.',
  },
  bruteforce: {
    id: 'bruteforce', level: 'L1',
    what: 'Password spraying and brute force: many attempts, one or a few successes, usually from one source range.',
    signals: ['high failure counts across many accounts from one IP', 'a single success buried in the failures', 'account lockout storms'],
    keySteps: ['correlate', 'decide', 'document'],
    pitfall: 'Blocking the source and forgetting the account — the successful logon is the incident, the spray is the noise.',
  },
  'priv-esc': {
    id: 'priv-esc', level: 'L2',
    what: 'Privilege escalation: a user or process gaining rights it should not have, often just before persistence appears.',
    signals: ['admin group membership changes', 'service/DLL hijack patterns', 'token manipulation or UAC bypass chains'],
    keySteps: ['timeline', 'hypotheses', 'document'],
    pitfall: 'Treating the escalation as the end — escalation is the midpoint; hunt for what the new rights were USED for.',
  },
  persistence: {
    id: 'persistence', level: 'L2',
    what: 'The attacker\'s return ticket: scheduled tasks, run keys, services, startup items that survive reboots.',
    signals: ['new scheduled task or run-key entry referencing a temp-path binary', 'service binaries in user-writable paths', 'WMI subscription creation'],
    keySteps: ['timeline', 'correlate', 'decide'],
    pitfall: 'Deleting the artifact and closing the case — persistence is installed in batches; find the other tickets.',
  },
  lateral: {
    id: 'lateral', level: 'L2',
    what: 'Movement between internal hosts: SMB/WMI/PSExec/WinRM usage that spreads reach from the first foothold.',
    signals: ['internal SMB or WinRM from a workstation (not a jump host)', 'admin share mounts (ADMIN$, C$) at odd hours', 'remote service creation on peer hosts'],
    keySteps: ['correlate', 'timeline', 'decide'],
    pitfall: 'Scoping one destination — lateral movement is a graph; pivot BOTH directions from every node.',
  },
  'dns-network': {
    id: 'dns-network', level: 'L1',
    what: 'Suspicious DNS and network patterns: tunneling, DGA resolution, long subdomains that smuggle data or C2.',
    signals: ['TXT records or >48-char subdomains', 'high-entropy / DGA-style query bursts', 'one resolver client generating unusual query volume'],
    keySteps: ['enrich', 'correlate', 'hypotheses'],
    pitfall: 'Volume alone — tunnels are long and quiet; look at label length and record type, not just counts.',
  },
  c2: {
    id: 'c2', level: 'L2',
    what: 'Command-and-control check-ins: the compromised host calling home at a rhythm — beacons, fronting, fast-flux.',
    signals: ['near-regular intervals to one external responder (low jitter)', 'TLS to a domain with cert CN ≠ SNI', 'domain fronting (SNI big-brand, HTTP elsewhere)'],
    keySteps: ['enrich', 'timeline', 'decide'],
    pitfall: 'Calling any repeated traffic C2 — software updaters beacon too; jitter and destination reputation separate them.',
  },
  exfil: {
    id: 'exfil', level: 'L2',
    what: 'Data leaving the perimeter: upload-dominant sessions, archive-then-send patterns, unusual transfer timing.',
    signals: ['outbound bytes ≫ inbound bytes on one session', 'archive files (zip/7z) created just before outbound bursts', 'transfers aligned with business lows (nights/weekends)'],
    keySteps: ['timeline', 'correlate', 'document'],
    pitfall: 'Measuring bytes without naming data — an exfil case must say WHAT left, not just how much.',
  },
  cloud: {
    id: 'cloud', level: 'L2',
    what: 'Cloud identity and configuration abuse: impossible-console logins, role changes, key creation in the tenant.',
    signals: ['console sign-ins from unfamiliar regions', 'new access keys or role assumptions outside change windows', 'org-mail forwarding rules added silently'],
    keySteps: ['read', 'enrich', 'correlate'],
    pitfall: 'Reading cloud logs like on-prem — in the cloud the ACCOUNT is the perimeter; trace key and role usage.',
  },
  admin: {
    id: 'admin', level: 'L2',
    what: 'Administrative abuse or compromise: admin actions at odd times, mass changes, or protective features turned off.',
    signals: ['AV or logging disabled by an admin context', 'mass password resets or group changes', 'admin sessions from user workstations'],
    keySteps: ['timeline', 'hypotheses', 'document'],
    pitfall: 'Assuming admin means authorized — verify the admin SESSION (host, hour, MFA) before excusing the action.',
  },
  insider: {
    id: 'insider', level: 'L2',
    what: 'Authorized users misusing access: data staging, policy evasion, access creep — no external attacker needed.',
    signals: ['access to systems outside the user\'s role', 'staging archives in personal spaces', 'access-pattern creep over weeks'],
    keySteps: ['correlate', 'hypotheses', 'document'],
    pitfall: 'Judging intent early — insider cases are built on access records and timelines, not feelings.',
  },
  'vuln-exploit': {
    id: 'vuln-exploit', level: 'L2',
    what: 'Exploitation of a known weakness: KEV-listed CVEs, web-shell drops, exploit traffic against exposed services.',
    signals: ['exploit-shaped requests (long URIs, known payloads) to an exposed service', 'web shells written under web roots', 'KEV-listed CVE with internet exposure'],
    keySteps: ['enrich', 'timeline', 'decide'],
    pitfall: 'Stopping at CVE presence — the question is whether it was EXPLOITED, not whether it exists.',
  },
  recon: {
    id: 'recon', level: 'L1',
    what: 'Attacker mapping: port scans, host enumeration, service probing that precedes targeted attacks.',
    signals: ['SYN scans (many S0 states, one source)', 'failed connections spread across ports/hosts', 'DNS/service enumeration bursts'],
    keySteps: ['correlate', 'hypotheses', 'document'],
    pitfall: 'Every scan is noise — the ones that matter are FOLLOWED by successful connections to the scanned port.',
  },
  discovery: {
    id: 'discovery', level: 'L2',
    what: 'Post-access enumeration: the attacker learning YOUR network from inside — who has rights, where shares live.',
    signals: ['net group / net user / dir-tree command bursts', 'AD queries unusual for the host\'s role', 'share and session enumeration from workstations'],
    keySteps: ['timeline', 'correlate', 'hypotheses'],
    pitfall: 'Mistaking it for admin curiosity — discovery spikes right BEFORE lateral movement; treat as its leading indicator.',
  },
  impact: {
    id: 'impact', level: 'L3',
    what: 'Destruction and disruption beyond encryption: log wiping, service kills, data destruction for its own sake.',
    signals: ['security/event logs cleared or truncated', 'service stop storms', 'mass deletions without archive patterns'],
    keySteps: ['timeline', 'document', 'decide'],
    pitfall: 'Restoring before preserving — impact evidence is volatile; capture state before remediation rewrites it.',
  },
  lotl: {
    id: 'lotl', level: 'L3',
    what: 'Living-off-the-land at scale: the attack built entirely from your own signed tools — no malware to find.',
    signals: ['native binaries used out of role (certutil for downloads)', 'WMI subscriptions and scheduled tasks as the only persistence', 'signed-tool chains that pass AV cleanly'],
    keySteps: ['hypotheses', 'timeline', 'document'],
    pitfall: 'Hunting a file hash that does not exist — LOTL cases are decided by sequence and context alone.',
  },
  'multi-stage': {
    id: 'multi-stage', level: 'L3',
    what: 'Chained campaigns end-to-end: phish → C2 → lateral → exfil — the full kill chain in one investigation.',
    signals: ['alerts sharing entities across different products', 'a timeline that only makes sense read as a chain', 'containment on stage 1 while stage 3 is still running'],
    keySteps: ['correlate', 'timeline', 'decide'],
    pitfall: 'Closing each alert separately — the chain is the incident; the individual alerts are its echoes.',
  },
  // v120 — the two L3 program types (26 queue templates had no lens before)
  'detection-engineering': {
    id: 'detection-engineering', level: 'L3',
    what: 'The detection is the subject: a rule firing wrongly, going silent, or never covering a technique — the SOC investigating what it can and cannot see.',
    signals: ['the rule id and the exact logic that fired, or failed to', 'the population that matches the rule — one benign class, or many unrelated hosts', 'fire volume and FP rate against the rule\'s own baseline', 'upstream health: log source, parser, schema version, clock'],
    keySteps: ['read', 'correlate', 'hypotheses'],
    pitfall: 'Tuning on instinct — name the population that trips the rule before widening an exclusion; a silenced rule is a blind spot with a ticket.',
  },
  'hunt-finding': {
    id: 'hunt-finding', level: 'L3',
    what: 'Hunt output in the queue: a hypothesis confirmed or refuted, a telemetry gap that blocked a hunt, an attribution risk — evidence that arrived by asking, not by alerting.',
    signals: ['the hypothesis and the datasets searched, with their time ranges', 'what matched, and what was searched and came back empty', 'telemetry gaps that bound the conclusion', 'attribution risk — sanctioned red-team, scanner or tooling activity that fits the pattern'],
    keySteps: ['hypotheses', 'correlate', 'document'],
    pitfall: 'Reading a negative result as clean — an unconfirmed hypothesis is only as strong as the telemetry it searched; name the gaps.',
  },
}

/** Lens for a category id, with a safe generic fallback (types without a
 *  bespoke entry still render a valid teaching card). */
export function lensFor(categoryId: string): InvestigationTypeLens {
  return TYPE_LENS[categoryId.toLowerCase()] ?? {
    id: categoryId, level: 'L2',
    what: `Investigation type ${categoryId}: judge the evidence chain, scope the affected entities, and decide with reasoning attached.`,
    signals: ['the entities named in the detection', 'the source product\'s raw evidence', 'related alerts carrying the same entities'],
    keySteps: ['read', 'enrich', 'hypotheses'],
    pitfall: 'Deciding before the pivot drawer says whether this is one alert or a campaign.',
  }
}

/** Investigation type id for any alert-shaped object. Order: the server's
 *  stamp (`investigationType`, set in buildAlert) → a worked example, whose
 *  category IS the type id → the template key → the label tables. */
export function typeIdForAlert(alert: PracticeAlertLike): string {
  if (alert.investigationType && TYPE_LENS[alert.investigationType]) return alert.investigationType
  const cat = alert.category ?? ''
  if (TYPE_LENS[cat.toLowerCase()]) return cat.toLowerCase()
  return typeIdFor(alert.templateKey, alert.type, alert.category)
}

/** The investigation lens for a live alert, worked example or raw template
 *  alert — never the generic fallback unless nothing at all is known. */
export function lensForAlert(alert: PracticeAlertLike): InvestigationTypeLens {
  return lensFor(typeIdForAlert(alert))
}

function isLevel(v: string | undefined): v is AnalystLevel {
  return v === 'L1' || v === 'L2' || v === 'L3'
}

/** The levels an alert can be walked at, low → high: the suitability the
 *  server assigned (`levels`), else the type's own teaching level. */
export function trackLevelsFor(alert: PracticeAlertLike): AnalystLevel[] {
  const fit = (alert.levels ?? []).filter(isLevel)
  if (fit.length) return [...new Set(fit)].sort()
  return [lensForAlert(alert).level]
}

/** The track to walk an alert on: the level the learner asked for when the
 *  alert suits it, otherwise the lowest level it suits. */
export function trackLevelFor(alert: PracticeAlertLike, requested?: AnalystLevel | 'all'): AnalystLevel {
  if (requested && requested !== 'all' && trackLevelsFor(alert).includes(requested)) return requested
  return trackLevelsFor(alert)[0]
}

// ---------------------------------------------------------------
// The per-alert step-by-step plan — the Practice tab's engine.
// ---------------------------------------------------------------
export interface PracticeStep {
  stepId: string
  n: number
  title: string
  /** what to investigate at this step, concretely for THIS alert */
  what: string
  /** how to investigate it — the action, in this platform */
  how: string
  /** the coach's why — revealed on demand */
  why: string
  /** where this happens without leaving the Training Lab */
  where: string
}

/** A minimal structural view of an alert — any AlertView satisfies it. */
export interface PracticeAlertLike {
  id: string
  title: string
  /** source-system category ("Email Security"); a WORKED EXAMPLE puts the
   *  investigation type id here instead */
  category?: string
  /** the template's type label ("Phishing", "C2 Communication") */
  type?: string
  /** v120: investigation type id, stamped by the server in buildAlert */
  investigationType?: string
  /** only present server-side / on raw alerts — never required */
  templateKey?: string
  /** suitability, low → high (["L1","L2"]) */
  levels?: string[]
  source?: string
  severity?: string
  username?: string
  hostname?: string
  srcIP?: string
  dstIP?: string
  entities?: Array<{ value: string; type?: string }>
}

/** Build the step-by-step investigation plan for one alert. Pure and
 *  deterministic: same alert → same plan. Steps follow the playbook
 *  order; every step interpolates the alert's real fields so the coach
 *  is concrete, never generic. */
export function practiceStepsFor(alert: PracticeAlertLike): PracticeStep[] {
  const lens = lensForAlert(alert)
  const user = alert.username ?? alert.entities?.find((e) => e.type === 'account')?.value
  const host = alert.hostname ?? alert.entities?.find((e) => e.type === 'host')?.value
  const ip = alert.srcIP ?? alert.dstIP ?? alert.entities?.find((e) => e.type === 'ip')?.value
  const who = [user && `user ${user}`, host, ip].filter(Boolean).join(' · ') || 'the named entities'
  const product = alert.source ?? 'the source product'
  const keyIdx = new Set(lens.keySteps)
  const emphasis = (id: string) => keyIdx.has(id) ? ' KEY for this type' : ''

  return [
    {
      stepId: 'read', n: 1,
      title: 'Read the alert for what it claims',
      what: `"${alert.title}" — say the claim in one sentence and name who it is about: ${who}.`,
      how: `Check the header block: severity, source (${product}), and the description. List the entities BEFORE any verdict.`,
      why: `The source product decides what evidence exists — ${product} saw something specific, and the claim is only as good as that sighting.`,
      where: 'Alert card (left)',
    },
    {
      stepId: 'enrich', n: 2,
      title: `Enrich the entities${emphasis('enrich')}`,
      what: `Verify the entities in this alert: ${who}.`,
      how: 'Pivot each external address/domain/hash into the Intel view; read verdict + confidence and the source behind it.',
      why: `${lens.id.toUpperCase()} cases turn on entity evidence: ${lens.signals[0]}. Enrichment converts suspicion into sourced fact.`,
      where: 'Entities row → Intel',
    },
    {
      stepId: 'correlate', n: 3,
      title: `Correlate and scope${emphasis('correlate')}`,
      what: `Is this one alert, or a campaign with this alert as its visible piece? Scope by ${who}.`,
      how: 'Open the entity pivot drawer and read every alert, incident and wire frame carrying the same value; check the queue for peers.',
      why: 'Scope drives severity and containment. A single-host event and a department-wide campaign get different responses.',
      where: 'Pivot drawer / Queue search',
    },
    {
      stepId: 'timeline', n: 4,
      title: `Build the timeline${emphasis('timeline')}`,
      what: 'Order the events by time, then by causality: what came first, what followed.',
      how: 'Use the process tree (endpoint), sign-in history (identity) or Zeek sessions (network) for this alert; mark the first suspicious event.',
      why: `${lens.id.toUpperCase()} verdicts live in the sequence: ${lens.signals[Math.min(1, lens.signals.length - 1)]}. Unordered evidence cannot separate cause from consequence.`,
      where: 'Evidence tabs (bottom)',
    },
    {
      stepId: 'hypotheses', n: 5,
      title: `Test both hypotheses${emphasis('hypotheses')}`,
      what: 'Write the malicious story AND the benign story, then name the one artifact that separates them.',
      how: 'For this type, the separator is usually: ' + lens.signals.join('; ') + '.',
      why: `One-sided cases are the classic ${lens.id} failure: ${lens.pitfall}`,
      where: 'Coach card — write it down',
    },
    {
      stepId: 'decide', n: 6,
      title: `Decide the disposition${emphasis('decide')}`,
      what: 'TP, FP, or benign-true-positive — with the reasoning attached, not just the label.',
      how: 'Pick the classification that your strongest artifact supports; if containment is warranted, prefer reversible actions (isolate > wipe).',
      why: 'The disposition is what the next analyst learns from; the label without the why is unlearnable.',
      where: 'Decision controls (graded in a full scenario run)',
    },
    {
      stepId: 'document', n: 7,
      title: 'Document for handover',
      what: 'Timeline first, conclusion second — could a fresh analyst take this tomorrow?',
      how: 'Name every artifact (alert IDs, IPs, hashes) and state what you could NOT verify as residual risk.',
      why: 'Facts before interpretation: the record must survive the shift boundary.',
      where: 'Case record (full runs)',
    },
  ]
}
