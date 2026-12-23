// ============================================================
// BlueTeamDeck SOC Simulator — v152 F3: soc101-m17 daily-operations payload.
// Module soc101-m17 ("L1 — Daily SOC Operations and Tool Handling")
// was published with zero lessons (platform review Finding 3). The
// lessons themselves live in academy-lessons-m17.ts; this file
// carries the parts the upgrade layer requires for them — the 2026
// currency blocks and the 5-question knowledge checks — authored
// separately so soc-101.ts stays a clean splice of imports.
// All content is SYNTHETIC TRAINING DATA; public addresses use
// RFC 5737 documentation ranges, internal use RFC 1918.
// ============================================================

import type { UpgradeCurrencyBlock } from './types'
import type { QuizBankEntry } from '../academy-quiz-types'

export const M17_CURRENCY: Record<string, UpgradeCurrencyBlock> = {
  'l1q-01': {
    h: '2026 reality check',
    md: `Queue volume is the 2026 pressure point: Microsoft's 2025-2026 reporting counts 145M+ quishing attempts and 46M+ business-email-impersonation messages, which makes the campaign-batching habit no longer optional — the arithmetic of one 37-recipient campaign turning into nine tickets is exactly how modern queues stay survivable. The ordering discipline also carries the AI era: AI-written lures arrive in perfect local language, so the "bad grammar" heuristic no longer pre-filters anything, and severity/decay/radius reasoning carries the load the grammar check used to.`,
  },
  'l1q-02': {
    h: '2026 reality check',
    md: `The tool-is-attack-surface reality sharpened in 2025-2026: Lumma's infrastructure hop after its May 2025 takedown showed adversaries rebuilding faster than visibility layers get restored, and tamper-with-the-agent behavior is a first-move technique rather than an anomaly. The consoles you work from daily are also the adversary's highest-value pivot — the kill-chain module's crown-jewel logic applies to the desk itself.`,
  },
}

export const M17_QUIZ: QuizBankEntry[] = [
  {
    id: 'l1q-01',
    questions: [
      {
        q: `It is 07:55 and the queue holds 14 alerts: two pre-explained by the handover, nine near-identical phishing reports, an EDR behavioral detection, a DLP exfil alert and a watch-item. What is the correct first move?`,
        options: [
          `Start with the oldest ticket to guarantee nothing ages out unworked`,
          `Read the handover against the queue, then order the remainder by severity, decay and blast radius`,
          `Work the EDR detection first because EDR outranks every other tool's alerts`,
          `Assign each of the 14 alerts an equal 10-minute slot so none is starved`,
        ],
        answer: 1,
        explain: `The handover pre-explains two of the fourteen (the vendor-window logins and the held DNS item) and flags the watch-item trigger — re-opening settled work is wasted triage. The remainder orders by severity (what if true), decay (does the evidence age out) and blast radius (how many assets), which is exactly the discipline that keeps a real shift survivable.`,
        hint: `Two of those fourteen are already explained by a document you should have read first.`,
      },
      {
        q: `Nine near-identical phishing reports arrive within an hour. What is the correct handling shape?`,
        options: [
          `Nine separate investigations so each disposition is independently evidenced`,
          `One campaign investigation — recipient list from the gateway, purge, block, one evidence package — with nine linked dispositions`,
          `Close eight as duplicates of the ninth with no additional evidence`,
          `Escalate all nine to L2 because volume above five reports is an escalation criterion`,
        ],
        answer: 1,
        explain: `Correlated tickets are one case: same sender infrastructure, same lure, same decoded destination. One investigation produces the recipient list, purge request, block request and campaign record; the nine tickets close linked to that single evidence package — in roughly the time two of them would have taken worked separately.`,
        hint: `The count says volume; the correlation says how many cases that really is.`,
      },
      {
        q: `Which ranking correctly orders these three: a live EDR behavioral detection on one laptop, a completed 4 MB DLP exfil of source code, and failed-logins during an announced vendor push window?`,
        options: [
          `DLP first because data leaving is always the most severe outcome`,
          `Failed-logins first because authentication alerts are the loudest evidence`,
          `EDR detection first (live adversary, decaying evidence), DLP second (severity high, decay low — the exfil is already done), vendor-window logins to watch`,
          `All three in arrival order because queue position is the only neutral ranking`,
        ],
        answer: 2,
        explain: `Severity, decay and radius: the behavioral detection may be a live adversary whose evidence ages as the host runs (isolate, then bound); the DLP event is severe but already complete — the question is scope; and the vendor-window logins are pre-explained by the environment calendar, so they drop to watch unless the window ends and the failures do not.`,
        hint: `One of these is decaying by the minute, one is already complete, and one is already explained.`,
      },
      {
        q: `A case has consumed 15 minutes with no progress. The professional next action is:`,
        options: [
          `Keep grinding — visible persistence on one case is how L1s prove diligence`,
          `Close it as "looks fine" so the queue statistic survives the shift`,
          `Write down exactly where you are, park it with the reason and the re-trigger condition, and rotate to the next case`,
          `Escalate immediately to L2 because 15 minutes is the L2 threshold`,
        ],
        answer: 2,
        explain: `Timeboxing the stuck is a queue-hygiene habit, not a defeat: the parked note ("where I am, what would re-raise it") keeps the case honest and lets a later shift or a quieter hour resume it. Closing without evidence inflates metrics dishonestly; escalating at 15 minutes of no-progress is not the L2 contract — bounding and scoping is still L1 work.`,
        hint: `The sentence you leave behind is the artifact that makes parking professional.`,
      },
      {
        q: `What does closing the loop with a reporter actually buy the SOC?`,
        options: [
          `Nothing measurable — it is a courtesy that costs a minute per ticket`,
          `It guarantees the user will never click a phishing lure again`,
          `It keeps reporting culture alive — users who get outcomes and thanks report the next campaign in minutes instead of weeks`,
          `It transfers triage responsibility to the reporting user for follow-up cases`,
        ],
        answer: 2,
        explain: `The reporting culture loop is a detection multiplier: Microsoft's 2025-2026 numbers (145M+ quishing attempts, 46M+ impersonation messages) only convert into early catches when users report and reporters get outcomes. The one-line thank-you with the disposition is the cheapest control the SOC owns — and it is exactly what collapses when users fear judgment.`,
        hint: `The next campaign's detection time is decided by how this one's reporter was treated.`,
      },
    ],
  },
  {
    id: 'l1q-02',
    questions: [
      {
        q: `You are first on a case that likely needs host isolation. The correct sequence is:`,
        options: [
          `Isolate immediately — speed always outranks documentation in a live intrusion`,
          `Query, timeline and lookup first (read-only), then isolate with the ticket recording what, when, by whom and the evidence justifying it`,
          `Hand off to L2 without touching the host — any action on a suspect host destroys evidence`,
          `Reset credentials first because identity always precedes host actions in the containment order`,
        ],
        answer: 1,
        explain: `Read-only first preserves the evidence L2 will need; change-with-ticket makes the action auditable; verify-after closes the loop (heartbeat changed, sessions revoked). The three-part rule is the whole of tool discipline — an isolation with no ticket trail is indistinguishable from negligence in the record, however correct the instinct.`,
        hint: `The rule has three parts, and the middle one is a document.`,
      },
      {
        q: `A colleague asks you to "quickly disable" a detection rule they do not recognize because it is noisy. The professional response is:`,
        options: [
          `Disable it — SOC peers are trusted users of the console and speed matters`,
          `Disable it for one hour only and re-enable it yourself`,
          `Offer to walk what the rule fires on, and if genuinely noisy, write the FP-reason evidence into the tuning queue — the change goes through process, never a console click`,
          `Escalate the request to management as a suspected insider attempt to blind the SOC`,
        ],
        answer: 2,
        explain: `Disabling a detection is a change to the SOC's sensing capability: reason, duration, approver — the tuning process exists so blind spots are documented and reversible. Two minutes of mentoring (showing what the rule does, capturing the FP evidence) protects the queue and the colleague both; the social disable is how undocumented blind spots get walked through later.`,
        hint: `The console is not the process; the tuning queue is.`,
      },
      {
        q: `An EDR tamper-protection alert fires on one host while the queue also holds a ransomware-precursor detection on another. Which outranks which, and why?`,
        options: [
          `The ransomware precursor — encryption is always more severe than console noise`,
          `The tamper alert — the adversary may be attacking the visibility layer itself, so nothing the tools report can be trusted until it is contained`,
          `Neither outranks the other — run them in parallel as two separate P3 tickets`,
          `The tamper alert only if the EDR agent actually stopped; a restart attempt is routine noise`,
        ],
        answer: 1,
        explain: `Tamper alerts attack the detection layer: while uncontained, every "clean" or "contained" status is unreliable — the sensing itself is in question. That is why the lesson ranks them highest-severity and pairs them with a notification copy to the EDR admin channel. The ransomware-precursor case still gets worked, but under a visibility that may be compromised.`,
        hint: `If the watchers are being attacked, what the watchers say is provisional.`,
      },
      {
        q: `What is the two-minute rule on the L1 desk?`,
        options: [
          `Every alert must be fully triaged within two minutes or escalated`,
          `Notes go into the ticket within two minutes of doing something — memory decays faster than queues fill`,
          `Two minutes of screens-off every hour as the mandated eye-rest cadence`,
          `Ask for help only after two minutes of being stuck, to preserve independence`,
        ],
        answer: 1,
        explain: `The two-minute rule is a notes discipline: actions, times and observations written into the ticket immediately, because the reconstruction cost at handover is enormous compared to the cost of the note now. The other rhythms — breaks every 90 minutes, help at fifteen stuck minutes — are the rotation and escalation habits the lesson pairs it with.`,
        hint: `It is about where your working memory lives.`,
      },
      {
        q: `Which handoff is the professionally correct L1 → L2 transfer of a case?`,
        options: [
          `"Looks bad, over to you" — L2 re-derives everything fresh, which is their job`,
          `A written handoff even when also said aloud: scope so far, actions taken with times, what is NOT yet established, and the exact next action recommended`,
          `A verbal briefing only — tickets are for closures, not transfers`,
          `The full raw log export with no narrative so L2 can draw their own conclusions`,
        ],
        answer: 1,
        explain: `The transfer that respects both sides states the boundary honestly: what is known with evidence, what was done and when, what is explicitly not established (binary unconfirmed, second process not ruled out) and the recommended next action. It is written because the 03:00-reading L2 parses faster than they listen — and it wastes none of the first hour re-deriving what L1 already knew.`,
        hint: `The best transfer names the boundary as clearly as the finding.`,
      },
    ],
  },
]
