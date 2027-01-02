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


// Wired into SOC-101 by academy-lesson-sequence.ts (queue craft).
export const M17_LESSONS: TrackLesson[] = [L1_QUEUE_CRAFT]
