// ============================================================
// BlueTeamDeck SOC Simulator — v137 GUIDED WALKTHROUGH ground truth (pure).
//
// The user's ask: "teach me how to investigate an alert / a phishing
// mail / malware / threat intel — SHOW me how, with a live example,
// automatically" — the assistant becomes a teacher that drives the
// platform: it opens the real evidence on screen and speaks the
// method over it, step by step.
//
// This module is the PURE half (unit-testable, no React/fetch):
//   • WALKTHROUGH_TOPICS — the teachable investigations, each mapped
//     to the lesson that teaches the method and the view + selector
//     that opens the live evidence;
//   • matchWalkthroughTopic() — utterance → topic (word overlap);
//   • walkthroughSteps() — the method spoken over a live example:
//     the SAME field-by-field read the professor teaches, applied to
//     the learner's own queue item.
// The React half (voice-hub) drives the store: setView + selectAlert
// + setIntelSeed, then pipes the steps through the professor lecture.
// ============================================================

/* ---------------- teachable topics ---------------- */

export interface WalkthroughTopic {
  /** stable id */
  id: string
  /** spoken topic label */
  label: string
  /** words that route an utterance here */
  words: string[]
  /** the view whose live evidence the walkthrough opens */
  view: 'triage' | 'mail' | 'hunt' | 'intel' | 'network' | 'terminal' | 'coldcase' | 'vulns' | 'detections' | 'playbooks' | 'incidents'
}
// (malware walkthroughs land on 'mail' — the sandbox cases tab is
//  in the mail workbench; alert triage on 'triage'; hunting on
//  'hunt'; intel on 'intel'. v160 adds: network telemetry on
//  'network', SIEM query craft on 'terminal', cold-case method on
//  'coldcase', vulnerability triage on 'vulns', IOA detections on
//  'detections', response playbooks on 'playbooks', incident
//  correlation on 'incidents' — each teaches over the module's own
//  live screen so the method lands where the learner will use it.)

export const WALKTHROUGH_TOPICS: WalkthroughTopic[] = [
  { id: 'alert-triage', label: 'investigating an alert', view: 'triage', words: ['alert', 'triage', 'queue', 'investigate an alert', 'alert in depth', 'true positive', 'false positive'] },
  { id: 'phishing', label: 'phishing email analysis', view: 'mail', words: ['phishing', 'phish', 'phishing mail', 'email', 'mail', 'suspicious email', 'business email compromise', 'bec'] },
  { id: 'malware', label: 'malware analysis', view: 'mail', words: ['malware', 'malicious file', 'detonation', 'sandbox', 'virus', 'implant', 'ransomware'] },
  { id: 'threat-intel', label: 'threat intelligence enrichment', view: 'intel', words: ['threat intel', 'intelligence', 'ioc', 'indicator', 'enrichment', 'reputation', 'lookup'] },
  // v160 — the module-coverage expansion (the user's Priority 4 ask):
  // every remaining SOC module gets a teachable guided walkthrough.
  { id: 'network', label: 'network traffic investigation', view: 'network', words: ['network', 'traffic', 'packet', 'beacon', 'beaconing', 'port scan', 'flow', 'wire', 'netflow', 'outbound connection'] },
  { id: 'siem', label: 'SIEM query craft', view: 'terminal', words: ['siem', 'query', 'queries', 'spl', 'kql', 'search language', 'terminal', 'log search', 'filtering events', 'log query'] },
  { id: 'telemetry', label: 'security telemetry sources', view: 'network', words: ['telemetry', 'log source', 'log sources', 'windows event log', 'sysmon', 'edr telemetry', 'firewall log', 'proxy log', 'dns log', 'email security log', 'endpoint log', 'authentication log'] },
  { id: 'coldcase', label: 'cold case investigation', view: 'coldcase', words: ['cold case', 'coldcase', 'unsolved', 'old case', 'archive', 'reopen', 'reopening'] },
  { id: 'vulns', label: 'vulnerability triage', view: 'vulns', words: ['vulnerability', 'vulnerabilities', 'cve', 'cvss', 'patch', 'exposure', 'kev', 'vuln'] },
  { id: 'ioa', label: 'IOA detection analysis', view: 'detections', words: ['ioa', 'indicator of attack', 'behavioral detection', 'ioa rule', 'indicators of attack'] },
  { id: 'playbooks', label: 'response playbook method', view: 'playbooks', words: ['playbook', 'playbooks', 'runbook', 'response plan', 'containment', 'soar'] },
  { id: 'incidents', label: 'incident correlation', view: 'incidents', words: ['incident', 'incidents', 'correlate alerts', 'one incident', 'case management', 'hundred incidents'] },
]

/** Match an utterance to a teachable topic — significant-word overlap.
 *  Pure; returns the best topic when ≥1 significant word matches. */
export function matchWalkthroughTopic(utterance: string): WalkthroughTopic | null {
  const u = utterance.toLowerCase()
  let best: { t: WalkthroughTopic; n: number } | null = null
  for (const t of WALKTHROUGH_TOPICS) {
    let n = 0
    for (const w of t.words) if (u.includes(w)) n += w.includes(' ') ? 2 : 1 // phrases weigh double
    if (n > 0 && (!best || n > best.n)) best = { t, n }
  }
  return best?.t ?? null
}

/* ---------------- the method, spoken over live evidence ---------------- */

/** One field-by-field read of a live alert — the steps the professor
 *  speaks while the alert is open on screen. Verdict-safe: reads the
 *  evidence and names the method, never the ground-truth answer. */
export function alertWalkthroughSteps(a: {
  id: string; title: string; severity: string; type: string
  hostname?: string; username?: string; srcIP?: string; dstIP?: string
  protocol?: string; srcGeo?: string; mitreId?: string; mitreName?: string; mitreTactic?: string
}): string[] {
  const steps: string[] = []
  steps.push(`We are looking at live alert ${a.id}, titled "${a.title}". Before touching any tool, read what the detection claims: severity ${a.severity}, type ${a.type}. The title tells you what fired — the next steps test whether the claim holds.`)
  steps.push(`Second, the five W's from the alert row itself: which host — ${a.hostname ?? 'unknown'}, which user — ${a.username ?? 'unknown'}, source address ${a.srcIP ?? 'unknown'} talking to destination ${a.dstIP ?? 'unknown'} over ${a.protocol ?? 'unknown'}. Say them out loud; an analyst who cannot read the row cannot triage it.`)
  steps.push(`Third, place it on the attack map: ${a.mitreId ?? 'unmapped'} — ${a.mitreName ?? 'the behavior class'} in the ${a.mitreTactic ?? 'relevant'} tactic. The technique tells you what evidence would confirm it, and what would make it benign.`)
  steps.push(`Fourth, the enrichment column: ${a.srcGeo ?? 'geo unknown'} — run the destination through threat intel and ask: does any reputation source flag it? A clean destination weakens the story; a flagged one strengthens it.`)
  steps.push(`Fifth, the decision: from the evidence you now see on screen, ask the two questions out loud — what would make this a true positive, and what benign process could explain the same telemetry? Your triage verdict is that judgment, written down.`)
  return steps
}

/** A suspicious email read field-by-field — while the message is open
 *  in the mail workbench. */
export function mailWalkthroughSteps(m: {
  alertId: string; subject: string; from: string; spf?: string; dkim?: string; dmarc?: string; senderIp?: string; attachments: Array<{ filename: string; hash?: string }>; urls: string[]
}): string[] {
  const steps: string[] = []
  steps.push(`We are reading a live message from your queue: "${m.subject}", from ${m.from}. Phishing analysis is a read of five headers and one human question — we do them in order, on screen.`)
  steps.push(`First, authentication: SPF ${m.spf ?? 'unknown'}, DKIM ${m.dkim ?? 'unknown'}, DMARC ${m.dmarc ?? 'unknown'}. A DMARC fail means the sender is not who they claim — that is your first strong signal, and it is on screen now.`)
  steps.push(`Second, the sender itself: ${m.from}, sending from IP ${m.senderIp ?? 'unknown'}. Read the visible name against the real domain — display-name tricks live in that gap.`)
  steps.push(`Third, the payload inventory: ${m.attachments.length ? `${m.attachments.length} attachment${m.attachments.length > 1 ? 's' : ''} — ${m.attachments.map((x) => x.filename).join(', ')}` : 'no attachments'} and ${m.urls.length ? `${m.urls.length} link${m.urls.length > 1 ? 's' : ''} — ${m.urls.slice(0, 2).join(', ')}` : 'no links'}. Attachments and links are where the crime happens; the subject line is only the bait. If a URL looks defanged, that is a queue convention — the real host is in the underlying indicator.`)
  steps.push(`Fourth, the human question: does this message create urgency, fear, or secrecy — the three levers phishing always pulls? If yes plus any header failure above, you are looking at the verdict writing itself.`)
  steps.push(`Finally, the disposition: report it to the gateway, warn the recipient, and — if others got the same message — treat it as a campaign, not a one-off. That is the full method, end to end, on a real message.`)
  return steps
}

/** A sandbox malware case — the process tree is the story. */
export function malwareWalkthroughSteps(c: {
  alertId: string; title: string; hostname?: string; loggedInUser?: string; os?: string; verdict?: string; processTree: Array<{ pid: number; name?: string; cmd?: string; verdict?: string }>
}): string[] {
  const steps: string[] = []
  steps.push(`Now a live detonation case: ${c.title}, on host ${c.hostname ?? 'unknown'} (${c.os ?? 'unknown OS'}), user ${c.loggedInUser ?? 'unknown'}. Malware analysis on the SOC floor means reading the process tree like a sentence — subject, verb, object.`)
  const tree = c.processTree.slice(0, 6)
  if (tree.length) {
    steps.push(`The story the tree tells: ${tree.map((p) => `${p.name ?? `pid ${p.pid}`} ran ${p.cmd ? `"${p.cmd.slice(0, 80)}"` : 'an unnamed command'}`).join('; then ')}. Every link in that chain is a decision — is this parent-child relationship normal for this host?`)
    steps.push(`Read it for the three classics: office software spawning script interpreters, script engines reaching the network, and anything writing to startup locations. If you see any of those shapes in the tree on screen, the file's business is persistence or execution.`)
  } else {
    steps.push(`The process tree is still building — read it when the detonation completes; the parent-child chain is where execution stories show themselves.`)
  }
  steps.push(`Then the sandbox verdict — ${c.verdict ?? 'pending'} — is the machine's read, not the end of your analysis: correlate it with the host telemetry. A malicious verdict plus an endpoint alert on the same host is a confirmed incident, and you know exactly what to look for now.`)
  steps.push(`Finally: hash the sample, sweep the fleet for the same file, and isolate the host if the tree shows network or persistence behavior. That is the method — detection, tree read, verdict correlation, sweep, contain.`)
  return steps
}

/** An intel lookup taught on a live indicator. */
export function intelWalkthroughSteps(seed: { value: string; kind?: string }): string[] {
  const steps: string[] = []
  steps.push(`Threat intelligence on the floor is a lookup discipline: take the indicator you can see in front of you — ${seed.value}${seed.kind ? ` (a ${seed.kind})` : ''} — and interrogate it, source by source.`)
  steps.push(`First, reputation: what do the aggregate feeds say about this value? One source flagging it is a lead; several agreeing is a signal; all silent means your verdict must come from context, not from intel.`)
  steps.push(`Second, attribution: which campaign or actor tooling uses this indicator? This moves you from "bad IP" to "who is operating against us", which changes both urgency and the countermeasures.`)
  steps.push(`Third, actionability: does the intel give you something to DO — a domain to block, a hash to sweep, a rule to write? Intelligence you cannot act on is a news feed; on the SOC floor, intel exists to change what happens next.`)
  steps.push(`That is the loop: lookup, corroborate, attribute, act. You just ran it on a live indicator from your own queue.`)
  return steps
}

/* ================= v138 ADVANCED TEACHING ================= */

/**
 * v138 STEP CONTROLS — voice commands that drive a live walkthrough.
 * The learner can pace the teacher: next / previous / repeat / pause,
 * at any time, including while a step is being spoken.
 */
export type WalkStepCommand = 'next' | 'prev' | 'repeat' | 'pause' | 'resume'

const STEP_CONTROL_PATTERNS: Array<{ cmd: WalkStepCommand; re: RegExp }> = [
  { cmd: 'next', re: /^(next|go on|continue|keep going|forward|skip( this)?( one| step)?|proceed|onward)\b/i },
  { cmd: 'prev', re: /^(prev(ious)?|back( one| a step)?|go back|rewind|last step)\b/i },
  { cmd: 'repeat', re: /^(repeat|say (that )?again|again|once more|rephrase)\b/i },
  { cmd: 'pause', re: /^(pause|wait|hold on|stop for a second|give me a moment)\b/i },
  { cmd: 'resume', re: /^(resume|carry on|keep teaching|back to( the)? (lesson|walkthrough|steps)?|continue teaching)\b/i },
]

/** Parse a step-control utterance. Returns null for anything that is
 *  not a step command (so question-shaped utterances fall through to
 *  the interrupt path, and 'stop' stays global). */
export function parseStepCommand(utterance: string): WalkStepCommand | null {
  const u = utterance.trim()
  if (!u || u.length > 60) return null // long utterances are explanations/questions
  for (const { cmd, re } of STEP_CONTROL_PATTERNS) if (re.test(u)) return cmd
  return null
}

/** v138 ECHO FILTER — the barge-in guard. While TTS plays, the mic hears
 *  the ASSISTANT'S OWN SPEECH. Two defenses, both pure:
 *   1. length: tutor sentences are long; a real interjection is short;
 *   2. signature: the last spoken sentence's distinctive words appear
 *      verbatim in an echo (ASR hears what was said).
 *  midSpeechInterject() decides: does this final result look like a
 *  REAL user interjection (→ barge in) or an echo (→ ignore)? */
export function midSpeechInterject(utterance: string, lastSpoken: string | null): boolean {
  const u = utterance.trim()
  if (!u) return false
  if (u.length < 2) return false
  // a genuine interjection while listening-to-speech is short — a
  // sentence being *read back* by ASR from the speaker is usually ≥ 25 chars
  if (u.length >= 42) return false
  // signature test: ≥3 distinctive words of the last spoken sentence
  // present verbatim in the utterance = echo, not a person
  if (lastSpoken) {
    const stop = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'and', 'or', 'of', 'to', 'in', 'on', 'it', 'that', 'this', 'we', 'you', 'i', 'for', 'with', 'as', 'at', 'be', 'not', 'step'])
    const spoken = lastSpoken.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !stop.has(w))
    const said = u.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3)
    let hits = 0
    for (const w of said) if (spoken.includes(w)) hits++
    // 0.4, not 0.6: ASR mishears echo words ("intake" → "in take"),
    // so a verbatim echo can score well under 60% verbatim hits.
    // Two-plus matching distinctive words at ≥40% is still echo —
    // a real short interjection brings fresh vocabulary instead.
    if (said.length > 0 && hits >= 2 && hits / said.length >= 0.4) return false // echo
  }
  // question-shaped or command-shaped short bursts interject
  return true
}

/** v138 RESUME VARIETY — a human teacher does not robotically repeat
 *  "resuming". These rotate per interrupt so the third interruption in
 *  one session still sounds like a person picking the thread back up. */
export const RESUME_FILLERS = [
  'Picking up where we were —',
  'Right, back to it —',
  'Okay, where was I — ah, yes —',
  'Now, as I was saying —',
  'So — back to the walkthrough —',
]

export function resumeFiller(seed: number): string {
  return RESUME_FILLERS[Math.abs(seed) % RESUME_FILLERS.length]!
}

/* ================= v160 MODULE-COVERAGE STEP GENERATORS ================= */
//
// One generator per NEW walkthrough topic (the Priority-4 ask: every
// SOC module teachable by guided voice walkthrough). Same contract
// as the original four: ground every step in the LIVE data the
// caller passes from the store/API — never invent hosts, ports,
// CVE ids or rule names. Steps are spoken one by one over the open
// module; the hub's step tracker paces them (next / repeat / prev).

/** The wire read — teach beaconing, scans, top talkers and the
 *  layer model on the Network Monitor's live flows/DNS/IDS data. */
export function networkWalkthroughSteps(n: {
  topTalker?: string; topTalkerHits?: number; topTalkerPorts?: string
  iocSightings?: number; anomaly?: boolean; dnsHot?: string
}): string[] {
  const steps: string[] = []
  steps.push(`We are in the Network Monitor — the wire as the sensor sees it, not as any single host sees it. The discipline is the layer model: addresses and ports are layer three and four; DNS names and URLs are layer seven. Know which layer you are standing on before you interpret anything.`
    + (n.anomaly === true ? ` The engine has flagged an anomaly in current traffic — that is why we are here.` : ``))
  steps.push(`Start with the top talkers table${n.topTalker ? ` — the loudest external source right now is ${n.topTalker}${n.topTalkerHits ? `, with ${n.topTalkerHits} flow hits${n.topTalkerPorts ? ` across ports ${n.topTalkerPorts}` : ``}` : ``}` : ``}. One external address hammering many ports is a scan; the same address returning on a schedule is beaconing — both are shapes you read off this table, not tools you run.`)
  steps.push(`Next, the IOC sightings strip${n.iocSightings ? ` — ${n.iocSightings} curated indicator${n.iocSightings === 1 ? ' is' : 's are'} live on the wire right now` : ``}. This is where network telemetry meets threat intelligence: a flow matching a known-bad address is evidence, and every hit here should tie back to an alert in your queue or become one.`)
  steps.push(`Then DNS${n.dnsHot ? ` — the hottest resolver query on screen is for ${n.dnsHot}` : ``}. Suspicious DNS is about SHAPE: long random-looking subdomains, domains that look like legitimate ones spelled slightly wrong, and lookup patterns that repeat at fixed intervals. The DNS tab is where command-and-control hiding in "normal" browsing usually gives itself away.`)
  steps.push(`Finally, correlate: take whatever the wire gave you — a talker, an IOC hit, a DNS shape — and pivot it back into the queue. The search bar accepts an address; see which alerts mention it. Network investigation is not a separate discipline from alert triage; it is alert triage with the wire as your evidence source.`)
  return steps
}

/** The SIEM terminal — query craft on the ACTUAL command surface this
 *  simulator implements (help/search/query/stats — verified against
 *  terminal-view.tsx, so nothing taught here assumes a field or
 *  command that does not exist). */
export function siemWalkthroughSteps(): string[] {
  const steps: string[] = []
  steps.push(`We are at the SIEM query terminal — the box an analyst actually lives in. First the ground rules of THIS terminal: type "help" for the command surface, "spl" for the query syntax. Queries are built from field equals value terms — like host equals hr-wks-12 — and they are joined with AND. Every query is bounded: a few pipeline stages, a few hundred rows. Bound first, then widen.`)
  steps.push(`Second, the searching basics. "search" followed by an indicator searches alerts by address, user, host or hash — that is your pivot tool when the wire hands you an address. And "query" runs the pipeline language: query index equals star, pipe, stats count by severity — reads exactly as it sounds: search everything, count it, group by severity. Say the pipeline out loud; every stage is a verb.`)
  steps.push(`Third, time discipline: the best query in the world is noise without a time window. Correlating failed logins? Window it to the hour around the alert, or you will be counting yesterday's noise as today's attack. The stage verbs — where, sort, head, dedup, table — shape the result AFTER the search; the search itself decides what exists.`)
  steps.push(`Fourth, correlation across sources: the index term selects the log source — index equals edr, or dns, or proxy. A suspicious process on an endpoint plus an outbound connection to the same address in the proxy index is a story two sources tell together. One source is an anecdote; two agreeing is evidence.`)
  steps.push(`Finally, read results like an analyst, not a search engine: matched, scanned, and the stage list tell you what the query actually did. Zero results is a FINDING — it means that thing did not happen in that window — not a failure. Type "syntax" on any query to see the same search in Splunk SPL, Sentinel KQL and Elastic — the skill here transfers to every SIEM you will sit at.`
  )
  return steps
}

/** Telemetry Bench orientation — what each log source is FOR, taught
 *  while the learner watches the live log stream in the Network view. */
export function telemetryWalkthroughSteps(): string[] {
  const steps: string[] = []
  steps.push(`This is the Telemetry Bench — the stream of log lines the sensors actually ship. Every log source on this screen answers a different investigation question, and the skill is knowing WHICH source to stand on. Let me walk you through the families. Filter tabs are up top: firewall, DNS, proxy, Windows, EDR, IDS.`)
  steps.push(`Network-family sources first. The firewall tells you who talked to whom and whether it was allowed — that is where scans and beaconing show up. DNS tells you what names were asked for — the domain-generation-game and exfiltration-over-DNS stories live there. The proxy sees the web specifically: URLs, user agents, destinations. Same wire, three different altitudes.`)
  steps.push(`Endpoint-family sources next. Windows event logs are the operating system's own diary — authentication events, service starts, account changes. Sysmon is the detailed cousin: process creation with command lines, hashes, parents. EDR is the curated behavioral view on top. When you need "what ran on that host", you stand here.`)
  steps.push(`How they correlate — the real craft: an authentication failure in Windows logs, the same source address in the firewall flow, and a successful login AFTER the failures — each source saw one piece; only together do they say brute force that WORKED. Correlation is not a tool, it is the habit of asking what the other sources saw at the same minute.`)
  steps.push(`Your practical rule: before you investigate ANY alert, ask which log sources would carry its evidence — then go stand on those. An alert about a process belongs to EDR and Sysmon; an alert about traffic belongs to firewall and proxy; an alert about an account belongs to the Windows security log. Right source, right question — that is telemetry discipline.`)
  return steps
}

/** Cold case method — revisiting an unresolved incident WITHOUT
 *  inventing the missing evidence (the module's whole ethic). */
export function coldcaseWalkthroughSteps(c: { id?: string; title?: string; ageDays?: number }): string[] {
  const steps: string[] = []
  steps.push(`A cold case${c.id ? ` — ${c.id}${c.title ? `, "${c.title}"` : ``}` : ``}${c.ageDays ? `, about ${c.ageDays} days old` : ``} — is an intrusion that outlasted the queue: unresolved when the shift ended, waiting for what time reveals. The method changes: fresh eyes, new intel, old evidence.`)
  steps.push(`First, re-read what the LAST analyst concluded — and treat it as a hypothesis, not a verdict. The case file tells you where they stopped looking. Your job is not to redo their work; it is to find what they could not have seen: intel that arrived after they closed their browser.`)
  steps.push(`Second, the retro intel pass: every indicator in the case — addresses, domains, hashes — gets looked up AGAIN. Reputation databases age like milk, and an address that was clean thirty days ago may be flagged today. That one refreshed lookup is often the whole break in a cold case.`)
  steps.push(`Third, timeline reconstruction: lay the evidence back out in order and look for the GAPS — missing telemetry is itself evidence of what the sensors did not cover. You cannot invent what a missing log would have said — that discipline is the difference between analysis and fiction. You CAN bound it: state what you would expect to see, and note its absence.`)
  steps.push(`Finally, the ask: cold cases reward analytical patience over tooling. Think about what NEW question this case has not been asked — a second recipient of the same phishing mail, a later login from the same source, the same hash on a different host. Then reopen it with that one question, and let the platform's retro evidence answer it.`)
  return steps
}

/** Vulnerability triage — CVE/CVSS/priority on the real findings list. */
export function vulnWalkthroughSteps(v: { count?: number; critical?: number; kev?: number; topCve?: string; topScore?: number | string }): string[] {
  const steps: string[] = []
  steps.push(`The vulnerability board${v.count ? ` — ${v.count} findings` : ``}${v.critical ? `, including ${v.critical} critical-severity` : ``}${v.kev ? ` and ${v.kev} on the known-exploited list` : ``} — this is where patching becomes prioritization. Severity is a property of the BUG; priority is a property of the CONTEXT. This screen teaches both.`)
  steps.push(`First, read a finding the CVSS way${v.topCve ? ` — take ${v.topCve}${v.topScore ? `, scored ${v.topScore}` : ``} on screen` : ``}: the base score comes from how it is exploited, what it affects, and how much damage follows. But CVSS is computed BEFORE context: an internet-facing print server with a medium bug may outrank an internal database with a critical one. Exposure beats score when they disagree.`)
  steps.push(`Second, the KEV list — known exploited vulnerabilities. If a bug is on KEV, attackers are using it TODAY; that single fact overrides almost every other calculation. A medium-scored KEV is a fire; a critical-scored obscurity is usually not on anyone's keyboard yet. This board flags KEV findings directly.`
  )
  steps.push(`Third, exploitability chain-thinking: a vulnerability becomes an INCIDENT when something chains through it — initial access, then execution, then persistence. Ask what an attacker reaching this bug could DO next on THAT asset. That is how vulnerabilities connect to the alerts you triage: the alert is the attack; the vulnerability is often the door it came through.`)
  steps.push(`Finally, the practice loop on this board: filter by severity, then by KEV, and make yourself say WHY a given finding sits where it does — attack surface, exposure, business weight. Then take one finding and write its remediation line: patch, mitigate, or accept with a compensating control and an owner. That write-up is the actual deliverable of vulnerability management.`)
  return steps
}

/** IOA detections — the behavioral half of the detection picture. */
export function ioaWalkthroughSteps(ioa: { ruleFires?: number; topRule?: string; mode?: string }): string[] {
  const steps: string[] = []
  steps.push(`IOA — indicators of ATTACK — is the behavioral side of detection. An IOC says "this address is known-bad"; an IOA says "this SEQUENCE of behavior is what an attack looks like regardless of who runs it". One watches fingerprints, the other watches moves. This detections board is where the behavioral rules and their fires live${ioa.ruleFires ? ` — ${ioa.ruleFires} fires in the current window` : ``}.`)
  steps.push(`Read a rule as a story: office software spawning a script interpreter, then that interpreter reaching the network — each rule on this board describes a parent-child or behavior pattern that legitimate software does not normally produce${ioa.topRule ? `. The loudest rule right now is ${ioa.topRule}` : ``}. When you read its fires, you are asking "which of these stories actually happened on a real host?"`)
  steps.push(`Tuning is the analyst's job here${ioa.mode ? ` — the pack currently runs in ${ioa.mode} mode` : ``}: quiet, balanced or aggressive. The evidence discipline: fires versus confirm rate. A rule firing forty times with zero confirms is noise wearing a detection's clothes — it needs quieting or better conditions; a rule with a real confirm rate is doing its job. Tune from the telemetry, never from the fear of missing things.`)
  steps.push(`Then the IOC-versus-IOA contrast, made practical: the same intrusion often trips BOTH — a known-bad address (IOC) and a credential-dumping behavior (IOA). IOC hits let you react fast; IOA catches the attacker who brought fresh infrastructure. Attribution starts with IOCs; detection engineering advances through IOAs.`)
  steps.push(`Finally, connect it back to the queue: any alert you triage that fired on a BEHAVIOR — suspicious PowerShell, unusual parent-child, lateral movement — has its cousin on this board. After triaging one such alert, come read the rule that caught it: understanding why it fired tells you what would make it fire FALSELY, and that is exactly how you learn to spot false positives in the queue.`)
  return steps
}

/** Playbooks — the response method, taught over the real catalog. */
export function playbookWalkthroughSteps(p: { total?: number; topMatch?: string; openAlerts?: number }): string[] {
  const steps: string[] = []
  steps.push(`The playbooks board${p.total ? ` — ${p.total} response runbooks` : ``} — is the difference between responding and improvising. A playbook is the rehearsed sequence: detect, triage, investigate, collect evidence, scope it, contain, eradicate, recover, document, learn. Every runbook here walks that spine with steps specific to the attack class.`)
  steps.push(`Read one playbook the way you would read a recipe for a dish you have never cooked${p.topMatch ? ` — start with ${p.topMatch}, which matches live queue items` : ``}: what triggers it (detection), what you check first (triage), what you must capture BEFORE you change anything (evidence collection — volatile things vanish when you contain), and only then the containment moves. The order matters: evidence before containment, every time.`)
  steps.push(`Scope is the step juniors skip: one phishing mail is rarely one phishing mail. Who else received it? Same sender before? Same URL clicked elsewhere? The playbook's scope step is the difference between closing a ticket and closing an incident${p.openAlerts ? ` — with ${p.openAlerts} items in the live queue, the matching is live on this board` : ``}.`)
  steps.push(`Containment decisions are the confirmation-gated ones — that discipline is built into how the assistant here works too: isolate a host, disable an account, block an address, close an incident. All are actions you ASK for and confirm, not things that happen silently. Rehearse saying the full sentence: "to contain this, I am isolating host X because Y".`)
  steps.push(`Finally, the debrief loop: after the run, the playbook's lessons-learned step is where detection rules get tuned and playbooks get amended. A SOC that runs playbooks and never revises them is just doing improvisation with more steps. Pick one playbook after this walkthrough and read it end to end — the phishing response one is the classic starter.`)
  return steps
}

/** Incident correlation — how many alerts become ONE incident. */
export function incidentWalkthroughSteps(i: { open?: number; topIncident?: string; alertCount?: number }): string[] {
  const steps: string[] = []
  steps.push(`The incidents board${i.open ? ` — ${i.open} open incidents` : ``} is where the queue grows up: ten alerts about one intrusion are ONE incident. The correlation instinct is the skill: what makes two alerts the same story?`)
  steps.push(`The strong link is shared attacker infrastructure${i.topIncident ? ` — look at ${i.topIncident} on screen` : ``}: the same external address, domain or account appearing across alerts is one actor's footprint. Shared internal hosts are weaker evidence — a popular mail server will appear in half the queue benignly. Read the entities, weight them by whether they are attacker-controlled or victim-owned.`)
  steps.push(`Then timeline: alerts minutes apart involving the same user are one attack in motion — the phishing mail, then the login from a new country, then the suspicious PowerShell. Spread over weeks, the same pair is probably coincidence. Time compression is the correlation signal juniors miss most.`)
  steps.push(`Working an incident is still per-alert investigation — you triage each piece — but the decisions become incident-wide: containing one host does not close the story if the same attacker holds three accounts. Scope from the correlation, respond to the incident, not the alert.`)
  steps.push(`And the documentation habit: incident notes are the version of your investigation that survives you. What you found, what you ruled out, what you contained, what you escalated. The AAR module here turns that into the shift's after-action review. That chain — correlate, contain, document, review — is the full loop of this job.`)
  return steps
}
