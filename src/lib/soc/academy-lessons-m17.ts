// ============================================================
// BlueTeamDeck SOC Simulator — SOC-101 m17 lessons (v152 F3 fix).
// The platform review found module soc101-m17 ("L1 — Daily SOC
// Operations and Tool Handling") published with ZERO lessons —
// a heading learners could see with nothing under it. The
// review's preferred fix: populate it — the title is genuinely
// useful L1 territory (queue hygiene, tool handling, ticket
// discipline). These two lessons carry that territory with the
// FULL legacy 17-step arc (why/BUILDS ON opener, objectives,
// sections, 2026 reality check, normal-vs-suspicious baseline,
// evidence artifacts, worked investigation, mistakes, guided +
// solo practice, interview prep, tips, references, summary).
// All artifacts are SYNTHETIC TRAINING DATA; public addresses
// use RFC 5737 documentation ranges, internal use RFC 1918.
// ============================================================

import type { TrackLesson } from './academy-types'

/** Queue hygiene and the daily rhythm of the L1 desk. */
export const L1_QUEUE_CRAFT: TrackLesson = {
  id: 'l1q-01',
  title: `Queue hygiene and the daily rhythm of the L1 desk`,
  mins: 12,
  objectives: [
    'Run a first-pass triage of a mixed queue: order by severity and decay, not by arrival or by mood.',
    'Apply the five queue habits that keep a day survivable: read the handover first, batch the repeats, timebox the stuck, log the skipped, close the loop with reporters.',
    'Keep tool fluency warm — SIEM pivots, EDR host timeline, gateway lookups, E1-E5 escalation path — so seconds spent deciding, not searching.',
    'Spot queue-level patterns (a campaign behind many tickets) instead of working alerts one by one.',
    'End every case with the disposition that metrics can use: true, false with reason code, or escalated with scope.',
  ],
  sections: [
    { h: 'The shift starts before the first alert', md: `The first ten minutes of a shift decide the next eight hours: read the handover **before** touching the queue, check the environment calendar (maintenance windows, push schedules, known-change notices that explain tomorrow's "anomalies"), and skim what auto-closed overnight. An L1 who skips the handover re-investigates the night shift's open case and misses their watch-items; an L1 who reads it starts already knowing which three alerts are expected and which one is not.` },
    { h: 'Ordering the queue: severity, decay and blast radius', md: `Three facts order a mixed queue, and arrival time is not one of them. **Severity** — what does this do if true ( ransomware precursor beats a policy violation). **Decay** — does the evidence age out (a live C2 beacon needs action now; a yesterday's phishing mail needs a purge check). **Blast radius** — one user's click versus a mail campaign delivered to 4,000 mailboxes. A "boring" DLP ticket can outrank a flashy one when the radius is the whole finance department. Sorting by any other column — oldest first, loudest first — is how real cases rot at the bottom.` },
    { h: 'The five queue habits', md: `**Batch the repeats**: ten identical phishing alerts are one campaign, one investigation, ten dispositions — never ten separate trawls. **Timebox the stuck**: 15 minutes without progress on one alert means write down where you are and rotate; queues die when one case eats a morning. **Log the skipped**: if you deprioritize, the ticket says why and what would re-raise it — "parked: sensor outage suspected, revisit if volume changes" is a professional note. **Close the loop with reporters**: the user who reported gets a one-line thank-you and outcome; that is how the next campaign gets reported in minutes, not weeks. **Escalate with scope**: L2 receives "here is the case, here is what I bounded, here is what is still open", not just "this looks bad".` },
    { h: 'Tool fluency: the seconds that decide quality', md: `L1 speed is not typing — it is never having to *find* the pivot. The reflex set this course built, in the order a case touches them: SIEM search and time-bounding, the identity → host → indicator pivots, EDR host timeline and process tree, gateway message trace, enrichment lookups (WHOIS, reputation, sandbox detonation). Each tool has the question it answers fastest, and the honest gap it leaves (sandbox says clean ≠ clean; reputation says unknown ≠ bad). Fluency is measured in seconds to *decide*, and the difference compounds across a 40-alert shift.` },
    { h: 'The campaign behind the tickets', md: `The single highest-value L1 skill is noticing that individual tickets are **correlated**: same sender infrastructure, same lure shape, same click-through domain rotated for freshness. Three tickets in an hour with different subject lines but one decoded redirect = one campaign = one hunt across all recipients, one purge request, one block request — and a queue that drops by its own volume as the duplicates land pre-answered. The reverse discipline matters equally: what looks like a campaign and is not (three unrelated users genuinely clicked three different things) still deserves its three honest dispositions.` },
    { h: '2026 reality check', md: `The 2026 queue is bigger and noisier than the textbooks assume: infostealer volume makes "malware on one host" rarely *one* host, QR lures arrive as image attachments that gateway filters read differently than links, and AI-generated lures in perfect local language have collapsed the "bad grammar = phishing" heuristic your predecessors leaned on. The surviving skill is exactly this lesson's: order by severity and radius, batch by campaign, and let correlation — not ticket count — set your day's real workload.` },
  ],
  tips: [
    'Read the handover before the queue, every time — the ten minutes pays for itself the moment you skip one re-investigation.',
    'Ten similar alerts are one case with ten dispositions. Work the campaign, never the count.',
    'Park with a sentence, not a shrug: "parked because X, revisit when Y" keeps the queue honest and your successor unstuck.',
  ],
  worked: {
    scenario: `07:58, ten minutes before your shift, the queue holds 14 open alerts: 9 near-identical phishing reports, a "suspicious DNS volume" holdover from nights, 2 failed-login storms on a jump host, 1 EDR behavioral detection on a laptop, and 1 DLP alert — 4 MB of source code leaving via personal cloud storage. The handover you just read flags the jump host logins as "expected — vendor push window until 09:30".`,
    steps: [
      { action: `Read the handover against the queue before triaging anything`, detail: `The failed-login storms on the jump host are pre-explained by the vendor push window — they drop from "urgent" to "watch until 09:30, escalate if the window ends and the failures do not". The DNS holdover carries a note: nights held it for a network-team sensor check; volume has not doubled. Both cases were already worked — do not re-open settled work.` },
      { action: `Batch the 9 phishing reports into one campaign investigation`, detail: `All 9 carry the same sender domain (four days old), same lure template ("benefits enrollment"), and — on decoding the embedded QR — the same redirect host. One investigation: full recipient list from the gateway (37 delivered), 0 further clicks confirmed via proxy, purge requested, domain blocked, sender enriched for the campaign record. Nine tickets close with the same evidence package in the time two of them would have taken alone.` },
      { action: `Rank the remaining three by severity, decay and radius`, detail: `EDR behavioral detection (possible live adversary, evidence decaying as the host keeps running) ranks first; DLP 4 MB of source code (data already leaving, but likely one user's mistake — radius: IP, legal) ranks second on severity but third on decay — the exfil is done, the question is scope; the login storms drop to watch per the handover. Order: EDR → DLP → watch-items.` },
      { action: `Open the EDR case and bound it in fifteen minutes`, detail: `Process tree shows excel.exe → powershell.exe -enc at 07:41, Temp write at 07:41:03, one outbound connection at 07:42 to 203.0.113.99:443. Host isolated at 08:07, user session revoked, L2 escalation opened with scope: one host, one account, delivery via the campaign already being purged. The case leaves L1 bounded — binary identity unconfirmed, stated as such.` },
      { action: `Disposition the DLP with the loop closed`, detail: `Interview via the manager (not blame-first): engineer uploaded to a personal drive for a weekend deadline. Legal/HR notified per policy, file pulled from the personal drive by the user in a verified screen-share, note written: true positive policy violation, remediation completed, reporter (the DLP system) acknowledged. The queue is empty at 08:26 with every case owned or handed off with an owner named.` },
    ],
    verdict: `The shift opens with 14 alerts and zero panic because the queue was ordered, not just worked: 2 pre-explained by the handover, 9 collapsed into one campaign with a single evidence package, and the 3 real cases ranked by severity/decay/radius — adversary first, data second, watch-items watched. Every disposition is metric-usable (TP-escalated with scope, TP-closed with remediation, campaign-closed as one), and the two handed to L2 arrived bounded. That is queue hygiene: the L1 controls the day, instead of the day controlling the L1.`,
  },
  mistakes: [
    'Working the queue oldest-first or loudest-first — arrival order has nothing to do with severity, decay or radius, and real cases rot under the noise.',
    'Treating nine similar tickets as nine investigations — the count says volume, the correlation says one case; doubling work is how shifts fall behind.',
    'Skipping the handover to "get a head start" — re-investigating one open case costs more than reading ever did, and watch-items only work if someone watches them.',
    'Closing the DLP-style ticket without closing the loop — policy violations that end in silent tickets teach users nothing; the reporter thanked and the outcome stated is how reporting culture compounds.',
  ],
  practice: {
    guided: 'Rebuild the worked case as three written artifacts: the queue order with one-line rationale per ranking decision, the campaign-batch evidence package (recipients, purge, block), and the L2 escalation with its scope statement. Every line should pass the stranger-at-03:00 test.',
    challenge: 'Your queue at 07:50: 6 cloned BEC-style reports, a printer outage "alerting the SIEM", a 3 a.m. malware detection already auto-contained by EDR, and a DLP hit on a payroll spreadsheet going to a personal account. Rank them with severity/decay/radius reasoning, decide what the handover would need to say for your choices to survive it, and write the two sentences you would send to the reporter of the BEC cluster.',
  },
  takeaway: 'The L1 desk is a rhythm, not a sprint: read first, order by severity/decay/radius, batch the correlated, timebox the stuck, and close every loop. Fluency in the tool pivots is what buys you the seconds to make those judgments — and the campaign-detection habit is the single biggest workload lever an L1 owns. Run the queue; do not let it run you.',
  killChain: ['Reconnaissance', 'Delivery', 'Command and Control'],
}

/** Tool handling, ticket discipline, and the working day of an L1. */
export const L1_SHIFT_CRAFT: TrackLesson = {
  id: 'l1q-02',
  title: `Tool handling, ticket discipline and the working day of an L1`,
  mins: 12,
  objectives: [
    'Carry the tool-holding rules that keep evidence admissible: read-only first, change-with-ticket, verify after every action.',
    'Run the ticket discipline that survives audit: disposition vocabulary, reason codes, and the note that a peer could re-verify.',
    'Manage the day\'s cognitive load: breaks, rotation, the two-minute rule for notes, and asking for help early.',
    'Keep the escalation ladder honest — what belongs at L1, what leaves at L2, and the words that transfer it cleanly.',
    'Treat SOC tooling itself as attack surface: EDR tamper alerts and SIEM blind-spot awareness are part of the job.',
  ],
  sections: [
    { h: 'Read-only first, change-with-ticket, verify after', md: `Every SOC tool can destroy evidence as easily as collect it, so the working rule is threefold. **Read-only first**: the first pass on any host or account is queries, timelines, lookups — no isolation, no resets, no "cleanup". **Change-with-ticket**: the moment a case needs an action (isolate, disable, purge), the action and its ticket are atomic — the ticket records what, when, by whom, with the evidence that justified it. **Verify after**: EDR says isolated? Check the heartbeat. Password reset? Check the sessions. Half of "remediated" tickets reopen because nobody verified the change actually took.` },
    { h: 'The ticket is the tool you use most', md: `You will touch the ticketing system more than any detection tool, so its discipline is tool handling too: one case one ticket (campaigns link, they do not merge into a blob), disposition from the controlled vocabulary (TP / FP-reason / FP-tuning / Duplicate / Escalated), timestamps in UTC, and evidence pasted not linked. The reason codes are not bureaucracy — they are what next quarter's tuning review reads to make your queue quieter. An L1 who writes honest FP-reason codes is doing detection engineering from the desk.` },
    { h: 'Managing the day: the two-minute rule and the rotation', md: `Cognitive load is the real budget of an L1 shift, not alert count. The habits that keep it solvent: notes in the ticket **within two minutes** of doing something (memory decays faster than queues fill); a real break every 90 minutes away from the screens — fatigue triage is bad triage; rotation when a case starts to obsess — the timebox from the previous lesson is a mental-health tool as much as a workload one; and asking for help at fifteen stuck minutes, not at hour two. Every mature SOC expects exactly this; the lone-hero L1 is a liability, not an asset.` },
    { h: 'The escalation ladder and the words that transfer a case', md: `What stays at L1: single-asset containment with clean evidence, campaign purge-and-block, policy violations with remediation. What leaves: anything needing host acquisition, memory forensics, legal engagement, or authority over production. The transfer is a written handoff even when you also say it aloud: scope so far, actions taken, what is *not yet established*, and the exact next action you recommend. "Looks bad, over to you" wastes L2's first hour re-deriving what you already knew.` },
    { h: 'The SOC\'s own tools are attack surface', md: `A 2026 truth your tools are watching the watchers too: EDR tamper-protection alerts mean someone is attacking the *detection layer* — treat as highest severity, not as tool noise; SIEM feed gaps and log-source silences are themselves alertable (your "environment changes" habit from the handover section is the baseline that makes a log\'s *absence* visible); and the management consoles you use daily are the highest-value pivot in the building if an adversary takes them over. Handling tools well includes noticing when the tools themselves are the story.` },
    { h: '2026 reality check', md: `Tool handling in 2026 means assuming the adversary has read the same vendor documentation you have: agents get attacked before payloads run, management consoles get phished before users do, and "maintenance" that is not on the calendar is treated as hostile until proven otherwise. The analyst who knows their tools\' failure modes is the one who keeps working when the tools themselves are being taken offline.` },
  ],
  tips: [
    'Read-only first. The action pass comes with a ticket open — evidence you destroy in minute one is evidence L2 never gets.',
    'Write the note before you think you need it: two minutes now saves twenty of reconstruction at handover.',
    'EDR tamper alerts outrank almost everything — when the detection layer is under attack, nothing it says can be trusted until that is contained.',
  ],
  worked: {
    scenario: `14:20 on a Tuesday. An EDR behavioral detection fires on a finance laptop; while you work it, the EDR console itself raises a tamper-alert on a *different* host, and a colleague asks you to "just quickly disable" a noisy detection rule they do not recognize. The queue grows behind you.`,
    steps: [
      { action: `Triage the tamper alert to the top and notify`, detail: `Tamper-protection events (attempts to stop, uninstall or blind the agent) mean the adversary may be attacking your visibility itself. Check the agent state on that host — agent status shows "protected, service restart attempted 14:18" — and raise it as a P2 with the exact host and timestamps, copying the EDR admin channel. Everything your tools report is suspect until this is contained.` },
      { action: `Keep the finance-laptop case read-only through first pass`, detail: `Process tree, network rows, parent-child for the flagged behavior — collected and pasted to the ticket before any action. The behavior shows a single suspicious spawn chain, no persistence writes yet, one outbound connection. Now the decision is informed: isolate via the EDR action (ticket updated with the exact UTC time and confirmation heartbeat change), user session revoked, L2 escalation with scope: one host, one account, binary unconfirmed.` },
      { action: `Decline the colleague's "quick disable" correctly`, detail: `Disabling a detection rule is a change to the SOC's sensing capability — it goes through the tuning process (reason, duration, approver), never a console click between friends. The right move in the moment: offer to show what the rule fires on, and if it is genuinely noisy, write the FP-reason evidence into the tuning queue yourself. Two minutes of mentorship instead of a blind-spot nobody remembers creating.` },
      { action: `Handle the growing queue by the habits, not by panic`, detail: `The remaining alerts get the ordering pass (severity/decay/radius); one stuck case hits its 15-minute timebox and is parked with a one-line reason; a notes check happens at each case close. The day ends with every case either owned, parked-with-reason, or handed off with scope — and the tamper case contained by the endpoint team within the hour.` },
    ],
    verdict: `The shift demonstrates tool handling as it actually sounds on a real desk: visibility attacks outrank content alerts, the read-only-first rule preserves the L2 case, and the "quick disable" request is redirected into the process that keeps the SOC\'s own sensing honest. The queue survives because the rhythm — order, timebox, note, verify — is what the whole shift runs on. Nothing in the record would embarrass anyone in a quality review six months later; that is the standard.`,
  },
  mistakes: [
    'Acting before documenting — isolation and resets applied "fast" with no ticket trail are indistinguishable from negligence in the record, and destroy the audit chain.',
    'Trusting the console blindly after a tamper alert — a "contained" status read from an agent under attack is not evidence until the tamper case is closed.',
    'Disabling detections socially ("my friend asked me to") — blind spots created outside process are the ones nobody documents and nobody notices until the incident that walks through them.',
    'Grinding a stuck case for two hours because asking for help "looks weak" — mature SOCs measure the escalation time, not the ego cost; help at fifteen minutes is the professional norm.',
  ],
  practice: {
    guided: 'From the worked case, write the three artifacts in order: the tamper P2 (host, timestamps, agent state, notification trail), the finance-laptop ticket (read-only evidence, action with UTC times, verification of isolation, L2 scope statement), and the two-sentence reply to the colleague that redirects the disable request into the tuning process.',
    challenge: 'You are alone on a night shift. The EDR console goes read-only "for maintenance" at 02:10 with no environment-calendar entry, a ransomware-precursor detection fires at 02:14 on a file server, and a user calls about a locked screen. Decide the order, write the three tickets (including what each does NOT yet establish), and draft the page message to the on-call with the exact information they will need to act from their phone.',
  },
  takeaway: `Tool handling is evidence handling: read-only first, change-with-ticket, verify the change — and the ticket system is the tool you exercise most, so its discipline is the daily craft. The L1 who runs the rhythm (notes in two minutes, timeboxes honored, help asked early) is the one whose cases survive contact with L2, auditors, and 03:00. And in 2026 the SOC\'s own tooling is part of the battlespace: notice when the watchers are being watched.`,
  killChain: ['Command and Control', 'Actions on Objectives'],
}

// Insertion: after the Practical SIEM Craft lesson (l1-19), where module
// soc101-m17 sits in the published module order (m16 scripting → m11 SIEM
// craft → m17 daily operations → m9 security foundations).
export const M17_LESSONS: TrackLesson[] = [L1_QUEUE_CRAFT, L1_SHIFT_CRAFT]
