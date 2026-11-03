// ============================================================
// CyberRange SOC — Training Lab / Investigation School (v18)
//
// Structured lessons that teach HOW to investigate with each of
// the platform's 9 operational modules — written so a fresher
// with ZERO security knowledge can follow: every lesson carries
// a plain-language beginner box (story + analogy + first look),
// and a Day-0 primer track explains SOC, alerts, attackers and
// the shared vocabulary before any module is touched.
//
// Pure data + localStorage progress — zero payload impact, same
// pattern as the IOA verdict store. Deep-links use the same view
// ids the navigation already knows, so every workflow step can
// drop the learner straight into the real tool.
// ============================================================

import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard, ShieldAlert, Flame, Radar, Crosshair, ScanSearch, Bug, ClipboardList, Terminal,
} from 'lucide-react'

/* ============================================================
   Types
   ============================================================ */

/** Views a lesson can deep-link into — mirrors SocView in the store. */
export type LessonViewId =
  | 'dashboard' | 'triage' | 'incidents' | 'network' | 'intel'
  | 'detections' | 'vulns' | 'playbooks' | 'terminal'

export interface LessonConcept {
  term: string
  /** Plain-language explanation — no jargon walls. */
  plain: string
  /** Why the analyst cares, in one sentence. */
  why: string
}

export interface LessonStep {
  title: string
  /** The concrete action, imperative voice. */
  action: string
  /** What this step proves or rules out. */
  detail: string
  /** Optional module to jump to for this step. */
  linkTo?: LessonViewId
}

export interface LessonMission {
  id: string
  title: string
  /** How to complete it on the live platform. */
  howto: string
  xp: number
}

export interface LessonQuiz {
  q: string
  options: string[]
  answer: number
  explain: string
}

/** Fresher-first context — assume the reader has never heard of a SOC. */
export interface LessonBeginner {
  /** What this module is, in plain story form a non-technical person gets. */
  story: string
  /** A everyday-life analogy that carries the whole concept. */
  analogy: string
  /** The safest possible first action inside the module — read-only, no wrong clicks. */
  firstLook: string
}

/** Day-0 primer card — pre-module, zero-knowledge orientation. */
export interface PrimerCard {
  id: string
  title: string
  /** 3-5 plain sentences. No jargon, or jargon explained the moment it appears. */
  plain: string
  /** One everyday analogy that does the heavy lifting. */
  analogy: string
  /** Tiny check — pass it to move on. */
  check: { q: string; options: string[]; answer: number; explain: string }
}

export interface ModuleLesson {
  id: string
  viewId: LessonViewId
  icon: LucideIcon
  name: string
  group: 'Operations' | 'Intelligence' | 'Process'
  tagline: string
  beginner: LessonBeginner
  /** Why the module exists in the SOC workflow. */
  mission: string
  concepts: LessonConcept[]
  steps: LessonStep[]
  missions: LessonMission[]
  quiz: LessonQuiz[]
  pitfalls: string[]
  proTips: string[]
  related: string[]
}

/* ============================================================
   Day-0 primer — for readers who have never touched security
   ============================================================ */

export const START_HERE: PrimerCard[] = [
  {
    id: 'p1-soc',
    title: 'What is a SOC — and why does it exist?',
    plain: 'Companies are attacked digitally every single day: thieves stealing data, vandals locking files for ransom, spies copying secrets. A SOC (Security Operations Center) is the team of people whose whole job is to notice those attacks fast, decide whether each one is real, stop it, and write down what happened. You are joining that team as an analyst.',
    analogy: 'Think hospital emergency room, but for a company\'s digital health. Patients arrive (alerts), a nurse triages severity (that is you, day one), doctors operate on the serious cases (incident responders).',
    check: {
      q: 'A SOC\'s main job is…',
      options: ['Building and repairing the company\'s laptops', 'Noticing attacks early, deciding if they are real, and stopping them', 'Writing and hosting the company website'],
      answer: 1,
      explain: 'The SOC watches, decides and responds. Laptop repair is IT support; the website is marketing/engineering — different rooms, different jobs.',
    },
  },
  {
    id: 'p2-alert',
    title: 'What is an alert?',
    plain: 'Security tools watch everything all the time: who logs in, which emails arrive, what files get opened, what data crosses the network. When something LOOKS suspicious, the tool rings a bell — that bell is an alert. Here is the secret nobody tells you: most bells are false alarms. Your entire job is telling the real fires from the burnt toast.',
    analogy: 'A smoke detector. It cannot tell a real fire from burnt toast or birthday candles — it just shouts when it smells smoke. Deciding which shout matters is exactly what an analyst does.',
    check: {
      q: 'Most alerts turn out to be…',
      options: ['Confirmed attacks', 'False alarms or harmless activity', 'Spam email'],
      answer: 1,
      explain: 'In a real SOC the overwhelming majority of alerts are noise or authorized activity — which is why skillful triage (telling them apart) is so valuable.',
    },
  },
  {
    id: 'p3-attacker',
    title: 'What attackers actually do (the recipe)',
    plain: 'Nearly every attack follows the same recipe: GET IN (a fake email, a weak password, an unlocked door) → LOOK AROUND (pretend to belong, find valuable files) → SPREAD (steal keys to open more doors) → TAKE SOMETHING (copy out data, or lock everything and demand ransom). Each step can trip a detector — that is where your alerts come from.',
    analogy: 'A burglar: walks around the house, tries windows, picks one lock, and grabs the valuables. They almost never teleport straight to the safe — the journey leaves traces at every step.',
    check: {
      q: 'Which is the attacker\'s recipe in order?',
      options: ['Steal data → get in → look around', 'Get in → look around → spread → steal or lock', 'Look around → write a report → leave politely'],
      answer: 1,
      explain: 'Entry first, then discovery, then spread, then the payload. Knowing the order lets you guess what the attacker will do NEXT — and watch that door.',
    },
  },
  {
    id: 'p4-words',
    title: 'The words you will see on day one',
    plain: 'Alert — one bell from a security tool. Severity — how bad it would be if real: Critical, High, Medium, Low, Info. True Positive — a real attack. False Positive — a false alarm. IP address — a device\'s phone number on the network, like 10.0.2.55. Port — which door on that device, like 22 for the SSH door. SIEM — the big dashboard that collects all these bells in one place. MITRE ATT&CK — the encyclopedia that numbers every attacker trick, like T1566 = phishing.',
    analogy: 'These are the kitchen words of a restaurant — mise en place, sauté, order up. You will hear them every hour, so learn them once and everything else gets easier.',
    check: {
      q: '10.0.2.55 is…',
      options: ['An IP address — a device\'s address on the network', 'A port — a door number on one device', 'A password hash'],
      answer: 0,
      explain: 'Four numbers separated by dots = an IP address. A port would be a single number after a colon, like 10.0.2.55:22.',
    },
  },
  {
    id: 'p5-map',
    title: 'How the 9 modules fit together',
    plain: 'Read this platform left to right, like one shift: Command Center (what is burning?) → Alert Triage (look at each bell, decide) → Incidents (the case file when bells connect) → Network Monitor (the CCTV of the wire) → Threat Intel (who is behind it) → IOA Detections (alarms that fire on behavior) → Vulnerabilities (our own unlocked doors) → Playbooks (the wall plan for each emergency) → SIEM Terminal (ask any question by typing).',
    analogy: 'A hospital tour: reception board (Command Center), triage nurse (Alert Triage), patient file (Incidents), X-ray (Network Monitor), records lookup (Threat Intel), symptoms-not-yet-diagnosable monitor (IOA), health inspection (Vulnerabilities), treatment protocol binder (Playbooks), and the phone that reaches every department (Terminal).',
    check: {
      q: 'You start your shift by…',
      options: ['Exporting data from the SIEM Terminal', 'Reading the Command Center to see what is burning', 'Patching vulnerabilities yourself'],
      answer: 1,
      explain: 'Orient before acting: the Command Center tells you where you are needed. Patching is the vulnerability management team\'s process, not your first action.',
    },
  },
  {
    id: 'p6-loop',
    title: 'What you do all day: the analyst loop',
    plain: 'The whole job is one loop: LOOK (new alerts arrive) → READ (the evidence inside the alert — never judge by the title) → DECIDE (real attack, false alarm, or real-but-authorized) → ACT (contain it if real, escalate it if too big) → WRITE (notes so the next shift inherits your thinking). Speed comes with months; correctness comes first — this platform grades your accuracy against what really happened.',
    analogy: 'A chef\'s rhythm: check the orders (LOOK), read the ticket fully (READ), trust the recipe (DECIDE), cook it (ACT), and wipe the station for the next cook (WRITE). Rushing the ticket ruins the dish.',
    check: {
      q: 'You classify an alert based on…',
      options: ['Its title — titles are written to summarize', 'Its evidence — what the data actually shows', 'How many other alerts are waiting'],
      answer: 1,
      explain: 'Evidence is the ground truth. Titles are machine-written summaries and queue pressure is never a reason to guess.',
    },
  },
]

export const PRIMER_XP = 10

/* ============================================================
   Lesson pack — one per operational module
   ============================================================ */

export const MODULE_LESSONS: ModuleLesson[] = [
  // ----------------------------------------------------------
  {
    id: 'command-center',
    viewId: 'dashboard',
    icon: LayoutDashboard,
    name: 'Command Center',
    group: 'Operations',
    tagline: 'Your 30-second situational picture before you touch anything.',
    beginner: {
      story: 'A SOC analyst\'s day starts by looking at a wall of numbers, not by clicking on alarms. Those numbers answer: is anything on fire right now, and where should I look first?',
      analogy: 'You are the night guard of a big castle. Before walking the walls, you climb the tallest tower for 30 seconds: which beacon is lit, where is the smoke, what changed since yesterday? That tower is the Command Center.',
      firstLook: 'Start the shift, then read the four big number cards and nothing else. On your first visit every other panel can wait — numbers first, panic never.',
    },
    mission:
      'Every shift starts here. The Command Center answers three questions in under a minute: what is burning right now, what changed since you last looked, and where is your attention needed first. Junior analysts who skip this step chase whichever alert shouted loudest instead of the one that matters most.',
    concepts: [
      { term: 'Open alerts', plain: 'Alerts that still need an analyst decision — nothing more.', why: 'The queue only shrinks when you classify; growth here is your workload.' },
      { term: 'Critical open', plain: 'Unattended Critical-severity alerts.', why: 'These are your SLA clock — every minute unattended is breach risk.' },
      { term: 'Severity mix', plain: 'The proportion of Critical/High/Medium/Low in the current window.', why: 'A sudden shift toward Critical usually means a real campaign, not noise.' },
      { term: 'Top attack types', plain: 'Which detection categories dominate the stream.', why: 'One type spiking above its baseline is the fastest campaign tell.' },
      { term: 'Analyst standing', plain: 'Your accuracy score and XP on this platform.', why: 'Accuracy measures how often your classifications match ground truth.' },
      { term: 'Shift state', plain: 'Whether the sensor stream is armed and for how long.', why: 'No shift, no fresh telemetry — start the shift before judging volume.' },
    ],
    steps: [
      { title: 'Arm the sensors', action: 'Press START SHIFT so the engine streams live telemetry.', detail: 'Metrics and the alert stream stay frozen until a shift is running.', linkTo: 'dashboard' },
      { title: 'Read the KPI row left to right', action: 'Note open alerts, Critical open, active incidents and accuracy.', detail: 'You are comparing against a mental baseline — any number moving fast is a flag.' },
      { title: 'Check the time-sensitive panel', action: 'Identify the Critical/High alert that has waited the longest.', detail: 'Age is the triage priority: oldest Critical first, newest noise last.' },
      { title: 'Scan severity mix and top attack types', action: 'Look for a category or severity spiking above its normal share.', detail: 'A phishing spike at 09:00 on a Monday is campaign-shaped, not random.' },
      { title: 'Correlate with the wire', action: 'Glance at live network throughput for a matching surge.', detail: 'Alert spike + bandwidth spike = something is actually happening.' },
      { title: 'Commit to a starting point', action: 'Jump into Alert Triage with the oldest Critical.', detail: 'The Command Center is for orientation — never classify from it.', linkTo: 'triage' },
    ],
    missions: [
      { id: 'cc-shift', title: 'Start a shift', howto: 'Press START SHIFT in the top bar and watch the alert stream go live.', xp: 10 },
      { id: 'cc-kpis', title: 'Read the KPI row', howto: 'Note how many alerts are open and how many are Critical right now.', xp: 10 },
      { id: 'cc-attack', title: 'Name the top attack type', howto: 'Find the Top attack types panel and identify the current leader.', xp: 10 },
      { id: 'cc-standing', title: 'Check your analyst standing', howto: 'Find your accuracy percentage and XP on the dashboard.', xp: 10 },
    ],
    quiz: [
      {
        q: 'Critical open is climbing while your accuracy is dropping. What is the most disciplined next move?',
        options: [
          'Clear the queue fast — bulk-classify the Low alerts',
          'Stop and re-orient: open the oldest Critical and investigate it properly',
          'Wait for more alerts so the pattern becomes obvious',
          'Start a new shift to reset the metrics',
        ],
        answer: 1,
        explain: 'Accuracy drops when you guess. Re-orienting on the single most important alert — oldest Critical — rebuilds both the queue and your accuracy.',
      },
      {
        q: 'What is the Command Center NOT designed for?',
        options: [
          'Spotting a spike in one attack category',
          'Making the final classification decision on an alert',
          'Seeing live network throughput',
          'Checking how many incidents are active',
        ],
        answer: 1,
        explain: 'Classification needs evidence, which lives in Alert Triage. The Command Center orients you; it never replaces the investigation itself.',
      },
    ],
    pitfalls: [
      'Chasing the newest alert instead of the oldest Critical — recency is not priority.',
      'Judging alert volume before starting the shift — the stream was frozen.',
      'Treating a phishing spike as routine: check whether the same lure recurs across identities first.',
    ],
    proTips: [
      'Build a fixed scan order — KPI row, time-sensitive, severity mix, wire — and run it the same way every time.',
      'A healthy baseline is the best detector: you can only spot "weird" if you know "normal".',
      'Use the Command Center after big escalations too — incidents move the KPIs instantly.',
    ],
    related: ['alert-triage', 'network-monitor'],
  },

  // ----------------------------------------------------------
  {
    id: 'alert-triage',
    viewId: 'triage',
    icon: ShieldAlert,
    name: 'Alert Triage',
    group: 'Operations',
    tagline: 'The assembly line: investigate → classify → contain → escalate.',
    beginner: {
      story: 'Machines watch everything in a company and ring a bell when something looks suspicious. Those bells are alerts. Someone has to look at each bell and decide: real problem or false alarm? That someone is you, and Alert Triage is where you do it.',
      analogy: 'A smoke detector went off. Was it a real fire, burnt toast, or birthday candles? You would check the kitchen (evidence) before calling the fire brigade (escalation) — never the other way around.',
      firstLook: 'Open the oldest Critical alert and simply READ its evidence block from top to bottom. Do not press any verdict button yet — today you are only learning to read.',
    },
    mission:
      'Triage is where alerts become decisions. Every alert gets read, judged on evidence, classified true positive / false positive / benign, contained if it is real, and escalated when it is beyond your tier. This is the single skill that defines a SOC analyst — and the platform grades you on matching ground truth, so method beats speed.',
    concepts: [
      { term: 'Alert anatomy', plain: 'Every alert carries evidence, a MITRE technique tag, sensor source and a risk score.', why: 'You classify from the evidence, never from the title.' },
      { term: 'Risk score (RBA)', plain: 'Splunk-style Risk-Based Alerting: severity + intel verdict + asset criticality + detection confidence.', why: 'A High on a domain controller outranks a Critical on a kiosk.' },
      { term: 'Classification', plain: 'True positive, false positive, or benign true positive.', why: 'Benign TP = real behavior, authorized purpose (a pentest, a admin script). Getting this right is the accuracy metric.' },
      { term: 'Escalation tiers', plain: 'L2 investigation, IR team, CSIRT — chosen when escalating.', why: 'Escalating a Critical TP earns bonus XP; escalating noise burns emergency capacity.' },
      { term: 'Guided mode', plain: 'A toggle that walks you through the investigate steps in order.', why: 'Keep it on until the workflow is muscle memory.' },
      { term: 'Notes', plain: 'Free-text documentation attached to the alert.', why: 'Your notes are what the next analyst — and the auditor — reads.' },
    ],
    steps: [
      { title: 'Filter the queue', action: 'Sort by severity and open the oldest Critical or High.', detail: 'Status tabs (including Escalated) let you find alerts mid-lifecycle.', linkTo: 'triage' },
      { title: 'Read the evidence first', action: 'Study the evidence block and the MITRE technique before forming any opinion.', detail: 'The title is a summary written by a machine — evidence is the ground truth.' },
      { title: 'Interrogate the risk score', action: 'Open the RBA components: what makes this alert score what it scores?', detail: 'High score on a critical asset + intel hit = drop everything else.' },
      { title: 'Follow the investigation steps', action: 'Work through the guided investigation checklist on the alert.', detail: 'Each step rules something in or out — that is the whole method.' },
      { title: 'Classify with justification', action: 'Choose TP / FP / benign TP once the evidence supports it.', detail: 'Ground truth grading compares your call against what really happened.' },
      { title: 'Contain if it is real', action: 'Apply the containment action the alert suggests (isolate, block, disable).', detail: 'Containment without classification is guessing with extra steps.' },
      { title: 'Escalate what is beyond you', action: 'Escalate Critical TPs with your evidence attached, choosing the right tier.', detail: 'A good escalation opens a real incident downstream — see the Incidents lesson.' },
    ],
    missions: [
      { id: 'at-open', title: 'Open an alert and read its technique', howto: 'Pick any alert in the queue and find its MITRE ATT&CK technique tag in the detail pane.', xp: 10 },
      { id: 'at-risk', title: 'Decompose a risk score', howto: 'Find the RBA risk score panel and identify its components for one alert.', xp: 10 },
      { id: 'at-classify', title: 'Classify an alert', howto: 'Take one alert through evidence → classification and see the ground truth verdict.', xp: 15 },
      { id: 'at-escalate', title: 'Escalate a true positive', howto: 'Escalate a Critical TP to the IR team with your evidence attached.', xp: 20 },
      { id: 'at-guided', title: 'Run one alert in guided mode', howto: 'Toggle guided mode on and complete the full investigation flow for one alert.', xp: 10 },
    ],
    quiz: [
      {
        q: 'An alert shows real malware activity, but the endpoint belongs to the red team and runs an authorized exercise. How do you classify?',
        options: ['True positive', 'False positive', 'Benign true positive', 'Escalate instead of classifying'],
        answer: 2,
        explain: 'The detection correctly fired (real behavior) but the activity is authorized — the textbook benign true positive. Calling it a FP would mark the detection logic wrong.',
      },
      {
        q: 'Which alert do you work first?',
        options: [
          'Critical on a guest Wi-Fi tablet, 2 minutes old',
          'High on a domain controller, 40 minutes old, 2 intel hits',
          'Medium on a print server, 10 minutes old',
          'Whichever is at the top of the queue',
        ],
        answer: 1,
        explain: 'RBA thinking: intel hits + crown-jewel asset + age. Severity alone is not priority — context multiplies it.',
      },
      {
        q: 'What does escalating an alert do downstream?',
        options: [
          'Closes the alert permanently',
          'Nothing — it just marks it as read',
          'Opens a real incident for the IR/CSIRT workflow',
          'Re-runs the detection with more sensors',
        ],
        answer: 2,
        explain: 'A justified escalation of a Critical/High TP opens an incident — which is why escalation quality shows up in the Incidents module.',
      },
    ],
    pitfalls: [
      'Classifying from the alert title — the title is bait; the evidence is the truth.',
      'Escalating everything Critical: over-escalation burns IR capacity and shows up in your standing.',
      'Skipping the notes. Undocumented classifications are lost knowledge for the next shift.',
    ],
    proTips: [
      'Say the classification out loud before clicking: "the evidence shows X, therefore Y" — it catches gut-feel mistakes.',
      'Use the pivot/related-alerts view: one alert is an event, five similar alerts are a campaign.',
      'Escalation evidence is a gift to the next tier — write it as if you will be off shift in five minutes.',
    ],
    related: ['incidents', 'command-center', 'playbooks'],
  },

  // ----------------------------------------------------------
  {
    id: 'incidents',
    viewId: 'incidents',
    icon: Flame,
    name: 'Incidents',
    group: 'Operations',
    tagline: 'When one alert becomes a story — scope, timeline, handoff.',
    beginner: {
      story: 'One alarm is a moment. Five alarms in the same hallway within ten minutes is a story: someone is in the building. An incident is that story written down properly — what happened first, what got touched, what is still unknown.',
      analogy: 'One broken window is a note to the landlord. A broken window, an open back door and missing laptops is a police report. Incidents are the police report of the digital world.',
      firstLook: 'Open any incident and read its timeline from the top like a short story. Your only goal: be able to say out loud what the attacker did first.',
    },
    mission:
      'An incident is what happens when multiple alerts stop being coincidences. This module holds the case file: the correlated attack story, the scope of what was touched, and the timeline the IR team will work from. Analysts do not create incidents directly — a well-justified triage escalation opens one — but reading incident files teaches what a complete investigation looks like.',
    concepts: [
      { term: 'Incident', plain: 'A confirmed, ongoing or completed attack tracked as one case.', why: 'Incidents outlive individual alerts and drive the response.' },
      { term: 'Attack story', plain: 'The ordered timeline of attacker activity built from linked alerts.', why: 'Sequence matters: initial access → execution → exfil reads differently than the reverse.' },
      { term: 'Scope', plain: 'Every host, account and data set the attacker touched.', why: 'Under-scoping is how "cleaned" machines get reinfected in a week.' },
      { term: 'Linked alerts', plain: 'The individual detections that feed the incident.', why: 'Each link is a piece of evidence you may need to re-examine.' },
      { term: 'Handoff', plain: 'Passing the case to IR/CSIRT with timeline and evidence.', why: 'L1 hands off; L2 investigates; knowing what IR needs makes you promotable.' },
    ],
    steps: [
      { title: 'Get yourself an incident', action: 'Escalate a Critical true positive in Alert Triage to open one.', detail: 'Incidents are earned, not declared — the justification quality shows here.', linkTo: 'triage' },
      { title: 'Open the case file', action: 'Select the incident and read its summary header first.', detail: 'Severity, status and ownership tell you how hot this case is.', linkTo: 'incidents' },
      { title: 'Read the attack story in order', action: 'Walk the timeline oldest to newest — what happened first, then what?', detail: 'The first event is patient zero; the last event shows where the attacker is now.' },
      { title: 'Build the scope mentally', action: 'List every host and account that appears in the timeline.', detail: 'Every name on that list needs containment or a clean bill of health.' },
      { title: 'Check the linked alerts', action: 'Open each linked alert and verify the evidence supports the story.', detail: 'One weak link in the chain can change the whole incident narrative.' },
      { title: 'Draft the handoff', action: 'Summarize: what happened, what is affected, what was contained, what is unknown.', detail: '"Unknowns" are legitimate — IR prefers honest gaps over confident guesses.' },
    ],
    missions: [
      { id: 'in-open', title: 'Open an incident case file', howto: 'Select an incident (escalate one in Triage if none exist yet) and read its header.', xp: 10 },
      { id: 'in-story', title: 'Reconstruct the attack story', howto: 'Walk the timeline oldest → newest and name the first attacker action you find.', xp: 15 },
      { id: 'in-scope', title: 'List the scope', howto: 'Count how many distinct hosts and accounts appear in the incident timeline.', xp: 15 },
      { id: 'in-links', title: 'Inspect a linked alert', howto: 'Open one alert linked inside the incident and check its evidence against the story.', xp: 10 },
    ],
    quiz: [
      {
        q: 'Three Critical alerts fire on different hosts within 10 minutes. What does that pattern suggest?',
        options: [
          'Three unrelated coincidences — classify each independently',
          'A possible coordinated campaign — look for a shared source, lure or technique',
          'A sensor malfunction',
          'An automatic incident — no analysis needed',
        ],
        answer: 1,
        explain: 'Correlation is the analyst instinct: shared infrastructure, technique or timing turns three alerts into one incident with one root cause.',
      },
      {
        q: 'Why does the attack timeline order matter so much?',
        options: [
          'It is only for report formatting',
          'Sequence reveals the attacker path: entry point, spread direction and current position',
          'Older alerts are automatically less severe',
          'It does not — scope matters, not order',
        ],
        answer: 1,
        explain: 'The order tells you where patient zero is, which way the attacker moved, and therefore where containment must start.',
      },
    ],
    pitfalls: [
      'Reading only the newest event — attackers cover tracks; the story starts at the first anomaly.',
      'Scoping only the "noisy" host: the quiet host that received the second-stage payload is the real one.',
      'Handing off without unknowns — IR trusts a case file that admits gaps more than one that pretends certainty.',
    ],
    proTips: [
      'Think in attacker objectives, not alert types: "they wanted credentials" explains phishing + kerberoasting + brute force at once.',
      'The incident timeline is also your detection-gap map: every step the attacker took undetected is a rule you should propose.',
      'Re-read closed incidents a week later — it is the cheapest training data you will ever get.',
    ],
    related: ['alert-triage', 'ioa-detections'],
  },

  // ----------------------------------------------------------
  {
    id: 'network-monitor',
    viewId: 'network',
    icon: Radar,
    name: 'Network Monitor',
    group: 'Operations',
    tagline: 'The wire does not lie — flows, ports, DNS and IDS on one pane.',
    beginner: {
      story: 'Attackers can delete files and fake logs on a computer, but they cannot delete the road they drove on. Every attack travels across the network and leaves tire tracks. This module is the highway CCTV room.',
      analogy: 'Think of the company network as streets and every device as a house with a house number (IP address) and doors (ports). This module shows who is walking down which street, at what speed, entering which doors.',
      firstLook: 'Just WATCH the live throughput numbers for 30 seconds without touching anything. That is what "normal" feels like — every future judgement is measured against this feeling.',
    },
    mission:
      'Endpoint telemetry can be tampered with; the network cannot. The Network Monitor shows who is actually talking to whom: throughput, top talkers, port activity, DNS queries, IDS signatures and — critically — IOC sightings where live traffic matches the threat-intel database. When endpoint evidence is missing or contradictory, the wire is your second witness.',
    concepts: [
      { term: 'Flow', plain: 'A conversation between two IPs/ports with bytes, packets and a count.', why: 'Flows show direction and volume — the anatomy of any C2 or exfil channel.' },
      { term: 'Top talker', plain: 'The source/destination pair moving the most traffic.', why: 'Exfiltration loves to hide inside the top talkers list.' },
      { term: 'Beaconing', plain: 'Regular, low-jitter periodic outbound connections.', why: 'Malware phones home on a schedule; humans do not.' },
      { term: 'DNS as a channel', plain: 'Abnormal DNS query volume or long subdomains.', why: 'DNS crosses firewalls by design — attackers hide data inside it.' },
      { term: 'IDS event', plain: 'A signature-based network detection (Suricata/Snort style).', why: 'Known attack patterns get caught here before endpoint agents notice.' },
      { term: 'IOC sighting', plain: 'Live traffic matching a known-bad indicator from the intel DB.', why: 'This is the network vouching for — or accusing — an IP in real time.' },
    ],
    steps: [
      { title: 'Establish the baseline', action: 'Read throughput (in/out Mbps, packets/sec, conns) for 30 seconds.', detail: '"Normal" here is your reference for every anomaly that follows.', linkTo: 'network' },
      { title: 'Rank the talkers', action: 'Check top talkers external → internal and internal → external.', detail: 'One internal host dominating outbound traffic is a classic beacon or exfil shape.' },
      { title: 'Audit the ports', action: 'Scan destination port activity for services that should not exist (23/telnet, 4444, 8443 on workstations).', detail: 'Port context is asset context: 3389 on a server is Tuesday, on a printer it is an incident.' },
      { title: 'Inspect the DNS sensor', action: 'Look for query bursts, NXDOMAIN floods or absurdly long labels.', detail: 'DNS tunneling shoves exfiltrated data into subdomains — length and volume give it away.' },
      { title: 'Read IDS events', action: 'Open the IDS buffer and note which signatures fired and from where.', detail: 'IDS events give you exact packet-level evidence to pivot on.' },
      { title: 'Cross-match IOCs', action: 'Check IOC sightings — which live traffic hits known-bad indicators?', detail: 'Each sighting names the campaign; pivot that IP into Threat Intel next.' },
    ],
    missions: [
      { id: 'nw-baseline', title: 'Read the wire baseline', howto: 'Watch the live throughput panel and note the normal Mbps and conns range.', xp: 10 },
      { id: 'nw-talker', title: 'Identify the top external talker', howto: 'Find who the platform flags as the top external → internal source right now.', xp: 10 },
      { id: 'nw-port', title: 'Spot an unusual port', howto: 'Find a destination port in the activity list that does not belong on typical workstations.', xp: 15 },
      { id: 'nw-sighting', title: 'Catch an IOC sighting', howto: 'Wait for or find an IOC sighting card and read which campaign it belongs to.', xp: 20 },
    ],
    quiz: [
      {
        q: 'An internal workstation makes a connection to the same external IP every 60 seconds, ±2 seconds jitter, small payloads. What is this?',
        options: ['Normal NTP sync', 'C2 beaconing', 'A backup job', 'DNS caching'],
        answer: 1,
        explain: 'Periodic + low jitter + small payloads = machine-timed check-ins. Human traffic is bursty; backup jobs are huge and scheduled by the hour.',
      },
      {
        q: 'Why is DNS such a common exfiltration channel?',
        options: [
          'It is the fastest protocol',
          'It is almost always allowed through firewalls, and data fits inside query names',
          'It encrypts the payload automatically',
          'Only DNS servers can see it',
        ],
        answer: 1,
        explain: 'DNS must work for the network to function, so it is rarely blocked — attackers encode stolen data into subdomains and let recursive resolvers carry it out.',
      },
    ],
    pitfalls: [
      'Reading network evidence without asset context — a weird port on a legitimate service host may be its actual job.',
      'Stopping at the first IOC sighting: one sighting is a lead, a pattern of sightings is a case.',
      'Ignoring outbound direction — inbound attacks make noise, outbound exfil makes money for the attacker.',
    ],
    proTips: [
      'Correlate timing: an alert spike at 11:47 and a throughput spike at 11:47 are the same event seen twice.',
      'Sort talkers by sessions, not bytes — beacons are small but relentless.',
      'When endpoint and network disagree, trust the network and re-image the endpoint.',
    ],
    related: ['threat-intel', 'command-center', 'siem-terminal'],
  },

  // ----------------------------------------------------------
  {
    id: 'threat-intel',
    viewId: 'intel',
    icon: Crosshair,
    name: 'Threat Intel',
    group: 'Intelligence',
    tagline: 'From artifact to adversary: who, what, how confident.',
    beginner: {
      story: 'You just found a stranger\'s footprint. Is it the postman, a burglar, or nobody important? Threat Intel is the "known troublemakers" album: does this footprint match someone we know, what have they done before, and how sure are we?',
      analogy: 'A suspicious car parked on your street means little. Learning it was seen outside three burgled houses last week means everything. Same car — added context changes the whole decision.',
      firstLook: 'Take one IP address from any alert, type it into the intel search, and read the verdict stack from top to bottom. Reading results is 100% safe — you cannot break anything by looking.',
    },
    mission:
      'Threat Intel turns a bare IP or hash into a story with a name on it: tracked campaigns, actor infrastructure, verdicts from multiple providers and the ATT&CK techniques that campaign favors. Enrichment is how you decide whether an indicator deserves a block, a hunt or a shrug — and the intel-matched alert view shows exactly where your telemetry already crossed known-bad infrastructure.',
    concepts: [
      { term: 'IOC', plain: 'Indicator of Compromise — a specific artifact: IP, domain, URL, hash.', why: 'IOCs answer "have I seen this exact bad thing?" — fast but perishable.' },
      { term: 'Campaign', plain: 'A tracked cluster of activity with shared infrastructure and goals.', why: 'Campaign context predicts what the attacker will try next.' },
      { term: 'Enrichment', plain: 'GeoIP, WHOIS, VirusTotal-style verdicts layered onto an indicator.', why: 'A raw IP is a fact; enrichment is judgement.' },
      { term: 'Live providers', plain: 'Real-time lookups vs the static local database.', why: 'Freshness matters: infrastructure older than ~90 days is often burned or repurposed.' },
      { term: 'Intel-matched alerts', plain: 'Alerts whose artifacts already hit the indicator database.', why: 'This is where intel becomes actionable in YOUR environment, not the world\'s.' },
      { term: 'Verdict confidence', plain: 'How sure the sources are that an indicator is malicious.', why: 'Blocking on low confidence breaks business; blocking on high confidence stops attacks.' },
    ],
    steps: [
      { title: 'Start from what you have', action: 'Take a suspicious IP from Network Monitor or an alert and run intel on it.', detail: 'Every investigation question starts as an artifact question.', linkTo: 'intel' },
      { title: 'Read the verdict stack', action: 'Review each provider verdict, its age and its confidence.', detail: 'One paranoid source is a lead; five agreeing sources are a verdict.' },
      { title: 'Pull the campaign context', action: 'Identify the tracked campaign behind the indicator and its preferred techniques.', detail: 'Campaign pages tell you what comes next in the kill chain.' },
      { title: 'Check your own exposure', action: 'Open intel-matched alerts: where did YOUR telemetry touch this infrastructure?', detail: 'Global intel is trivia; matched alerts are your incident.' },
      { title: 'Note ATT&CK coverage', action: 'See which techniques the intel database maps to this adversary.', detail: 'Technique knowledge turns a block into a hunt.' },
      { title: 'Decide and document', action: 'Choose: block, hunt, monitor — and record the reasoning.', detail: 'Enrichment without a decision is just bookmarking.' },
    ],
    missions: [
      { id: 'ti-query', title: 'Enrich an indicator', howto: 'Query any IP or domain in the intel search and read its verdict stack.', xp: 10 },
      { id: 'ti-campaign', title: 'Open a tracked campaign', howto: 'Find the campaigns panel and read one campaign\'s preferred techniques.', xp: 10 },
      { id: 'ti-matched', title: 'Trace an intel-matched alert', howto: 'Open an intel-matched alert and identify which indicator it hit.', xp: 15 },
      { id: 'ti-terminal', title: 'Query intel from the terminal', howto: 'In the SIEM Terminal run: intel <ip> and compare with the UI result.', xp: 15 },
    ],
    quiz: [
      {
        q: 'An indicator was last seen active 8 months ago and one source flags it malicious. What do you do?',
        options: [
          'Block it immediately — better safe',
          'Treat it as low-confidence/stale: monitor and hunt, verify with more sources before blocking',
          'Ignore it completely — old IOCs are worthless',
          'Escalate to IR',
        ],
        answer: 1,
        explain: 'Old infrastructure gets recycled into legit services. Stale + single-source = hunt, not block. Blocking it may break a business service that now owns the IP.',
      },
      {
        q: 'What makes intel-matched alerts more valuable than the raw indicator database?',
        options: [
          'They are newer indicators',
          'They show where YOUR environment actually touched known-bad infrastructure',
          'They come from paid providers only',
          'They are automatically blocked',
        ],
        answer: 1,
        explain: 'The database describes the world; matched alerts describe your network. That intersection is where investigations start.',
      },
    ],
    pitfalls: [
      'Treating every malicious verdict as equally urgent — confidence and freshness are part of the verdict.',
      'Blocking without enrichment: the shared hosting IP you block today might host a business service tomorrow.',
      'Reading intel without checking your own telemetry — knowing a campaign exists changes nothing until you find it in YOUR logs.',
    ],
    proTips: [
      'Pivot in chains: sighting → indicator → campaign → techniques → hunt for the NEXT technique in that chain.',
      'The best IOC age question: "could this IP have changed owners since the verdict?" If yes, re-verify.',
      'Use intel to explain, not to decide: intel says who, evidence says what actually happened here.',
    ],
    related: ['network-monitor', 'ioa-detections', 'siem-terminal'],
  },

  // ----------------------------------------------------------
  {
    id: 'ioa-detections',
    viewId: 'detections',
    icon: ScanSearch,
    name: 'IOA Detections',
    group: 'Intelligence',
    tagline: 'Catch behavior in progress, not just artifacts after the fact.',
    beginner: {
      story: 'Catching a thief by their face fails when they wear a new mask every day. Catching them by their BEHAVIOR — checking windows, testing doors, moving at 3 a.m. — works even with a brand-new face. That is what this module does for computers.',
      analogy: 'A shoplifter you have never met still behaves like every shoplifter: enters, watches the staff, pockets, walks fast. Behavior gives them away when their face (the malware file) is unknown.',
      firstLook: 'Open the detection with the highest SCORE and read its event chain like a story, oldest line first. Each line is one thing the attacker did, in order.',
    },
    mission:
      'IOCs answer "have I seen this bad artifact before?" — IOAs answer "is something BEHAVING like an attack right now, even if every artifact is brand new?". The correlation engine sequences and thresholds live telemetry the way a SIEM analytics pack does: authentication failure storms that eventually succeed, phishing that becomes execution, staging that becomes exfil. Your confirm/dismiss verdicts tune the pack — that is detection engineering, done live.',
    concepts: [
      { term: 'IOC vs IOA', plain: 'IOC = static artifact (bad IP/hash). IOA = behavioral pattern (what the attacker does).', why: 'New malware beats IOC lists every time; behavior is much harder to disguise.' },
      { term: 'Correlation rule', plain: 'A rule that sequences or thresholds events: A then B within N minutes.', why: 'Single alerts are noisy; chains are signals — that is why SIEMs exist.' },
      { term: 'Confidence score', plain: 'Severity + intel hits + chain depth rolled into 0–100.', why: 'Score decides what you open first, exactly like RBA in triage.' },
      { term: 'Event chain', plain: 'The correlated events, oldest → newest, behind one detection.', why: 'The chain IS the investigation — read it like a story.' },
      { term: 'Analyst verdict', plain: 'Confirm (real behavior) or dismiss (noise) on each detection.', why: 'Verdicts are ground truth for tuning — the feedback loop of detection engineering.' },
      { term: 'Rule tuning', plain: 'Enable/disable rules and set sensitivity (quiet/balanced/aggressive).', why: 'A detection pack that cries wolf is worth less than a smaller accurate one.' },
    ],
    steps: [
      { title: 'Scan the feed by score', action: 'Open IOA Detections and read the highest-confidence detections first.', detail: 'Peak score tells you whether anything deserves immediate attention.', linkTo: 'detections' },
      { title: 'Read the event chain', action: 'Expand the top detection and walk its correlated events oldest → newest.', detail: 'Each event shows time, severity, technique and what it contributed to the story.' },
      { title: 'Use the how-to-confirm guidance', action: 'Read the rule\'s MITRE-backed confirmation checklist.', detail: 'Each rule ships the exact verification steps a senior would run.' },
      { title: 'Deep-link to evidence', action: 'Open the contributing alert in Alert Triage for full evidence.', detail: 'Detections point; triage proves.', linkTo: 'triage' },
      { title: 'Give a verdict', action: 'Confirm real behavior or dismiss noise — with the rationale in mind.', detail: 'Your verdicts are the labeled training data for the whole pack.' },
      { title: 'Tune the pack', action: 'Adjust one rule\'s sensitivity or disable a rule that fires pure noise.', detail: 'Watch how the feed changes — that is detection engineering in miniature.' },
    ],
    missions: [
      { id: 'ioa-expand', title: 'Expand a detection', howto: 'Open the top-scored detection and read its full correlated event chain.', xp: 10 },
      { id: 'ioa-verdict', title: 'Give a verdict', howto: 'Confirm one real detection or dismiss one noisy detection.', xp: 15 },
      { id: 'ioa-link', title: 'Pivot to evidence', howto: 'Use Open in Alert Triage from a detection and verify one contributing alert.', xp: 10 },
      { id: 'ioa-tune', title: 'Tune a rule', howto: 'Change one rule\'s sensitivity or toggle a rule and observe the feed difference.', xp: 15 },
      { id: 'ioa-export', title: 'Export the feed', howto: 'Export the current detections as CSV — this is your shift report raw material.', xp: 10 },
    ],
    quiz: [
      {
        q: 'Why does a behavioral (IOA) rule catch attacks that IOC matching misses?',
        options: [
          'It runs on faster hardware',
          'It matches the sequence/threshold of actions, which stays similar even when every artifact is new',
          'It blocks the attacker automatically',
          'It only uses vendor feeds',
        ],
        answer: 1,
        explain: 'Attackers rotate infrastructure and binaries constantly, but the BEHAVIOR (burst of failures → success, stage → upload) is constrained by their goal. Behavior ages well; artifacts do not.',
      },
      {
        q: 'What is the detection-engineering value of your confirm/dismiss verdicts?',
        options: [
          'They delete the alert from the database',
          'They label matches as true/false positive — the ground truth used to tune rule thresholds',
          'They change the alert severity',
          'They send the detection to the vendor',
        ],
        answer: 1,
        explain: 'Detection engineering is a feedback loop: unlabeled detections are noise; labeled ones become the tuning signal that separates signal from noise.',
      },
    ],
    pitfalls: [
      'Reading only the score — a 60-score chain on a domain controller can beat a 90 on a kiosk.',
      'Dismissing a chain because ONE event looks benign; chains are guilty as a sequence, not per event.',
      'Tuning rules until the feed is empty — silence feels like success until the breach report.',
    ],
    proTips: [
      'Read chains as sentences: subject (entity) + verb (technique) + object (target) — they read remarkably like the attacker\'s intent.',
      'Export the CSV at end of shift: it is the skeleton of your shift report and your evidence of coverage.',
      'When a rule fires constantly, tune sensitivity before disabling — you keep the coverage and lose the noise.',
    ],
    related: ['alert-triage', 'threat-intel', 'siem-terminal'],
  },

  // ----------------------------------------------------------
  {
    id: 'vulnerabilities',
    viewId: 'vulns',
    icon: Bug,
    name: 'Vulnerabilities',
    group: 'Intelligence',
    tagline: 'Know where they will get in before they try.',
    beginner: {
      story: 'Everything so far reacts to attacks that already happened. This module is the opposite: walk your own castle and count the unlocked windows BEFORE the thief arrives.',
      analogy: 'A fire brigade reacts to fires; a safety inspector walks the building and writes down which exits are blocked. This module is the safety inspector for computers — it lists every unlocked door, ranked by which one a thief would actually use.',
      firstLook: 'Open the KEV panel. "KEV" is the official list of doors thieves are using on OTHER castles right now — if such a door exists on yours, it goes to the top of your list.',
    },
    mission:
      'Alerts tell you about attacks that already happened; vulnerability management tells you where the next one will land. This module prioritizes exposure: KEV-listed flaws that are exploited in the wild, VPR risk scores per asset, SLA clocks that are already breached, and the scanner fleet that finds all of it. SOC analysts who understand exposure stop being reactive — they can predict which alerts they will see next week.',
    concepts: [
      { term: 'Finding', plain: 'A confirmed weakness on a specific asset from a scan.', why: 'Findings are the raw material — unverified findings are rumors.' },
      { term: 'VPR', plain: 'Vulnerability Priority Rating — exploit-likelihood-weighted severity per finding.', why: 'CVSS says "how bad if exploited"; VPR says "how likely exploited soon".' },
      { term: 'CISA KEV', plain: 'Known Exploited Vulnerabilities — flaws with confirmed in-the-wild exploitation.', why: 'KEV + present in your estate = work it today, not this quarter.' },
      { term: 'SLA clock', plain: 'The remediation deadline per severity.', why: 'Breached SLAs are the audit findings that get CISOs fired.' },
      { term: 'Scan types', plain: 'Discovery (fast, surface) vs credentialed (slow, deep, authenticated).', why: 'Credentialed scans see inside the OS; discovery only sees the door.' },
      { term: 'MTTR', plain: 'Mean time to remediate verified fixes.', why: 'The one number that shows whether the program actually works.' },
    ],
    steps: [
      { title: 'Work KEV first', action: 'Open the KEV exploited-in-the-wild panel — anything present in your estate is top priority.', detail: 'KEV means someone, somewhere is exploiting it RIGHT NOW.', linkTo: 'vulns' },
      { title: 'Rank by VPR', action: 'Check top risky assets by aggregated VPR.', detail: 'One asset concentrating risk is a better story than a thousand scattered lows.' },
      { title: 'Respect the clock', action: 'Filter findings by SLA breached — those are already incidents of process.', detail: 'A breached SLA needs escalation even if the flaw never gets exploited.' },
      { title: 'Launch a scan', action: 'Start a credentialed scan on your riskiest zone.', detail: 'Discovery finds doors; credentialed scans see which keys are missing.', },
      { title: 'Verify and track the fix', action: 'Follow a finding through verification to closure and watch MTTR move.', detail: 'Unverified patches are wishes; verified ones are controls.' },
      { title: 'Connect exposure to detection', action: 'Pick one open KEV finding and predict which alert it will produce when exploited.', detail: 'This is the L3 skill: exposure today is tomorrow\'s alert queue.' },
    ],
    missions: [
      { id: 'vl-kev', title: 'Hunt the KEV list', howto: 'Open the KEV panel and identify whether any exploited-in-the-wild finding is open in your estate.', xp: 15 },
      { id: 'vl-risky', title: 'Name the riskiest asset', howto: 'Find the top asset by aggregated VPR in the top risky assets panel.', xp: 10 },
      { id: 'vl-scan', title: 'Launch a scan', howto: 'Start a discovery scan on one zone and watch it progress in scan history.', xp: 10 },
      { id: 'vl-cred', title: 'Compare scan depth', howto: 'Start (or read about) a credentialed scan and note what it sees that discovery cannot.', xp: 15 },
    ],
    quiz: [
      {
        q: 'Two findings, same CVSS 9.8: one is CISA KEV-listed, one is not. Which first and why?',
        options: [
          'Either — same severity score',
          'The KEV one: confirmed in-the-wild exploitation multiplies urgency regardless of score',
          'The non-KEV one: KEV entries are usually outdated',
          'Whichever has the older scan date',
        ],
        answer: 1,
        explain: 'CVSS measures theoretical impact; KEV measures demonstrated exploitation. "Being exploited now" beats "could be exploited someday" every time.',
      },
      {
        q: 'What does a credentialed scan see that a discovery scan cannot?',
        options: [
          'More network ports',
          'Inside-the-OS detail: missing patches, local config, installed software',
          'Wireless networks',
          'Nothing — they are the same depth',
        ],
        answer: 1,
        explain: 'Discovery maps the surface from outside. Credentialed scans authenticate and read the system\'s actual state — that is where the real exposures live.',
      },
    ],
    pitfalls: [
      'Working the queue by CVE count instead of VPR/KEV — 200 low findings on kiosks lose to 1 KEV on a jump host.',
      'Treating "patched" as "fixed" without verification — the patch that failed silently is the classic audit surprise.',
      'Ignoring SLA clocks because "nothing happened" — the breach of process IS the incident.',
    ],
    proTips: [
      'Read the vulnerability module like an attacker: which three findings would you chain? Defend exactly that chain.',
      'Every alert you triage has a root cause — trace it back: was the exploited weakness already a finding you could have visited?',
      'Scan coverage gaps are findings too: the zone you never scan is the zone you never defend.',
    ],
    related: ['alert-triage', 'command-center', 'playbooks'],
  },

  // ----------------------------------------------------------
  {
    id: 'playbooks',
    viewId: 'playbooks',
    icon: ClipboardList,
    name: 'Playbooks',
    group: 'Process',
    tagline: 'Don\'t improvise at 3 a.m. — follow the pre-approved script.',
    beginner: {
      story: 'When a fire alarm rings, you do not invent an evacuation plan on the spot — you follow the one on the wall. Playbooks are those wall plans for cyber attacks, written calmly by people who thought it through.',
      analogy: 'A recipe. A new cook follows it step by step; a head chef still follows it but knows why each step exists. Nobody cooking for guests improvises the oven temperature.',
      firstLook: 'Search the library for "phishing" and read any runbook\'s first three steps. Notice how specific they are — that specificity is decades of other people\'s mistakes.',
    },
    mission:
      'A playbook is an organization\'s best thinking about an attack type, written when everyone was calm and reviewed by everyone who matters. Under pressure, the runbook is what stands between a controlled response and an improvised mess. This module teaches you to find the right runbook fast, follow containment in the approved order, and document deviations instead of hiding them.',
    concepts: [
      { term: 'Runbook', plain: 'A step-by-step pre-approved response procedure for one attack type.', why: 'It encodes legal, business and technical constraints you cannot see at 3 a.m.' },
      { term: 'Containment order', plain: 'The sequence: e.g. isolate BEFORE wiping, preserve evidence BEFORE rebooting.', why: 'Wrong order destroys evidence or tips off the attacker — order is the value.' },
      { term: 'Decision points', plain: 'Places where the runbook says "if X then branch A, else branch B".', why: 'Analysts still think — the runbook constrains, not replaces, judgement.' },
      { term: 'Custom steps', plain: 'Organization-specific additions to a base runbook.', why: 'Generic runbooks assume generic companies; yours is not generic.' },
      { term: 'Library coverage', plain: 'Which attack types have a runbook and which do not.', why: 'An uncovered attack type is a documented gap — report it, do not wing it.' },
    ],
    steps: [
      { title: 'Match the alert type', action: 'Search the runbook library for the attack type of the alert you are working.', detail: 'Match on technique, not on product name — T1566 is phishing whatever sensor saw it.', linkTo: 'playbooks' },
      { title: 'Read BEFORE acting', action: 'Read the whole runbook once before executing step one.', detail: 'Step 7 usually changes how you should have done step 2 — evidence preservation especially.' },
      { title: 'Follow the containment order exactly', action: 'Execute steps in order; note each completed step.', detail: 'The order is reviewed by IR, legal and the business — deviation is a decision, not a shortcut.' },
      { title: 'Honor the decision points', action: 'At each branch, check the condition honestly and pick the stated path.', detail: 'Decision points exist because both branches are real — the runbook already considered them.' },
      { title: 'Document deviations', action: 'If reality forces a deviation, write down what and why.', detail: 'An undocumented deviation is indistinguishable from a mistake.' },
      { title: 'Flag coverage gaps', action: 'When no runbook matches your case, say so — gaps are improvement backlog.', detail: 'The library coverage panel shows exactly where the organization is unprepared.' },
    ],
    missions: [
      { id: 'pb-find', title: 'Find the right runbook', howto: 'Search the library for a runbook matching an alert type you recently triaged.', xp: 10 },
      { id: 'pb-read', title: 'Read containment order', howto: 'Open a runbook and identify the first three steps of its containment sequence.', xp: 10 },
      { id: 'pb-gap', title: 'Audit library coverage', howto: 'Check the library coverage panel and name one attack type with no runbook.', xp: 15 },
      { id: 'pb-custom', title: 'Understand custom steps', howto: 'Find where custom steps attach to a runbook and what they are for.', xp: 10 },
    ],
    quiz: [
      {
        q: 'The runbook says isolate-then-preserve-then-wipe. A colleague reboots the machine first "to clear the malware". What got lost?',
        options: [
          'Nothing — rebooting is always safe',
          'Volatile memory evidence and possibly the attacker\'s current session state',
          'Only time',
          'The network configuration',
        ],
        answer: 1,
        explain: 'Memory holds the live malware, injected code and active connections. Reboot first = destroy the richest evidence source and let the attacker restart clean.',
      },
      {
        q: 'No runbook exists for the attack you are handling. Best practice?',
        options: [
          'Improvise confidently — you are the analyst on duty',
          'Follow the nearest related runbook where it is safe, document every deviation, and report the coverage gap',
          'Do nothing until a runbook is written',
          'Close the alert as unhandled',
        ],
        answer: 1,
        explain: 'Related runbooks still encode safe defaults (isolate, preserve, escalate). Improvisation is sometimes necessary — undocumented improvisation is never okay.',
      },
    ],
    pitfalls: [
      'Skimming only the first steps — evidence-preservation steps deeper in the runbook change the whole approach.',
      'Treating decision points as suggestions; they are the reviewed judgement of people who thought about this longer.',
      'Never reporting coverage gaps — the next analyst will hit the same hole at a worse hour.',
    ],
    proTips: [
      'Read the runbook for an attack type BEFORE it fires — 15 minutes of calm reading is worth more than an hour of panic.',
      'Copy the runbook\'s step names into your triage notes; your documentation instantly aligns with the org\'s language.',
      'When you deviate, write the deviation as a proposal: "deviated because X; suggest the runbook add branch Y".',
    ],
    related: ['alert-triage', 'incidents', 'vulnerabilities'],
  },

  // ----------------------------------------------------------
  {
    id: 'siem-terminal',
    viewId: 'terminal',
    icon: Terminal,
    name: 'SIEM Terminal',
    group: 'Process',
    tagline: 'The power tool: query, pivot and export at keyboard speed.',
    beginner: {
      story: 'Everything you learn in the other eight modules can also be asked as a typed question. Type "what alerts are open", press enter, get the answer instantly. The terminal is that simple — just questions and answers.',
      analogy: 'Point-and-click menus are a bicycle; the terminal is a motorcycle. Same road, much faster — and like riding, you start with training wheels: one command at a time.',
      firstLook: 'Type help and press Enter. Read the list that appears. That list is the entire syllabus — every command is one of the modules you already met.',
    },
    mission:
      'The UI is optimized for reading one thing at a time; the terminal is optimized for asking many questions fast. Every module above is reachable as a command here — alerts, search, intel, ioc, ioa, mitre, vulns, net, incidents, plus enrichment like geoip, whois and vt, and export for reporting. L2/L3 analysts live here because keyboard-speed pivoting is what turns a hunch into a conclusion before the attacker finishes lunch.',
    concepts: [
      { term: 'Query mindset', plain: 'One question per command; chains of commands = an investigation.', why: 'Small composable queries beat one giant dashboard hunt.' },
      { term: 'Pivot', plain: 'Taking an artifact from one result into the next command (alert → IP → intel → geoip).', why: 'Pivoting IS the L2 investigation loop.' },
      { term: 'Export', plain: 'Dumping current results for reports or offline analysis.', why: 'Shift reports and escalations need artifacts, not screenshots.' },
      { term: 'help', plain: 'The built-in command list — always current.', why: 'Nobody memorizes everything; seniors just know help exists.' },
      { term: 'Enrichment commands', plain: 'geoip, whois, vt — context without leaving the keyboard.', why: 'Every context switch costs focus; the terminal keeps you in the flow.' },
      { term: 'MITRE lookup', plain: 'mitre T1566-style queries resolve technique IDs to explanations.', why: 'Technique IDs are the shared language of every tool in this platform.' },
    ],
    steps: [
      { title: 'Learn the lay of the land', action: 'Run: help', detail: 'Skim the command list — everything else in this lesson is one of these.', linkTo: 'terminal' },
      { title: 'Query the queue', action: 'Run: alerts — then narrow with the severity flag it suggests.', detail: 'Notice how much faster filtering is than clicking through the UI.' },
      { title: 'Search across telemetry', action: 'Run: search <a term from a recent alert, e.g. a username or IP>.', detail: 'Search crosses sources — the UI shows one alert; search shows every trace.' },
      { title: 'Enrich without switching apps', action: 'Run: intel <ip>, then geoip <ip>, then whois <domain>.', detail: 'Three context answers in ten seconds — that is the terminal advantage.' },
      { title: 'Check behavior and technique', action: 'Run: ioa, then mitre <technique id from an alert>.', detail: 'The terminal reaches the IOA engine and the ATT&CK knowledge base directly.' },
      { title: 'Export your work', action: 'Run: export and read what it produces.', detail: 'End-of-shift reports start with a clean export, not a notepad screenshot.' },
    ],
    missions: [
      { id: 'st-help', title: 'Get oriented', howto: 'Run help and read the full command list once.', xp: 10 },
      { id: 'st-alerts', title: 'Filter alerts from the CLI', howto: 'Run alerts and then a filtered variant to narrow by severity.', xp: 10 },
      { id: 'st-intel', title: 'Enrich at keyboard speed', howto: 'Run intel on one IP, then geoip on the same IP — compare the answers.', xp: 15 },
      { id: 'st-ioa', title: 'Query the IOA engine', howto: 'Run ioa and read the current behavioral detections from the CLI.', xp: 10 },
      { id: 'st-mitre', title: 'Resolve a technique', howto: 'Run mitre with a technique ID taken from any alert in triage.', xp: 15 },
      { id: 'st-export', title: 'Export results', howto: 'Run export and confirm you can produce a report artifact from the terminal.', xp: 10 },
    ],
    quiz: [
      {
        q: 'What is "pivoting" in terminal-driven investigation?',
        options: [
          'Rotating between dark and light UI theme',
          'Taking an artifact from one result (an IP from an alert) as the input of the next command (intel/geoip)',
          'Switching from one SOC module to another in the navigation',
          'Exporting data to CSV',
        ],
        answer: 1,
        explain: 'Each command\'s output feeds the next command\'s input. Alert → IP → intel → campaign → search for the campaign\'s other IOCs — that chain is a pivot path.',
      },
      {
        q: 'When is the terminal the better tool than the module UIs?',
        options: [
          'Never — UIs are always superior',
          'When you need many small, chained questions answered fast across sources',
          'Only when the UI is broken',
          'When you want to avoid reading evidence',
        ],
        answer: 1,
        explain: 'UIs excel at reading one case deeply; the terminal excels at breadth and speed — many small queries chained into a conclusion.',
      },
    ],
    pitfalls: [
      'Copy-pasting command output into reports without reading it — the terminal prints ground truth, including things that contradict your theory.',
      'Forgetting help exists and guessing command syntax until frustration wins.',
      'Using one-off queries without writing down the command — your query history is your investigation log.',
    ],
    proTips: [
      'Build a personal pivot chain and rehearse it: alert → search → intel → geoip → ioa → export takes under a minute when smooth.',
      'The terminal reaches every module — when a UI feels slow, ask "what would this be as a command?"',
      'Keep one terminal open while working triage; the moment you wonder "where else did this IP appear", you are one keystroke from the answer.',
    ],
    related: ['threat-intel', 'network-monitor', 'alert-triage'],
  },
]

/* ============================================================
   Progress store (localStorage — payload-free, like IOA verdicts)
   ============================================================ */

const LAB_KEY = 'soc-lab-lesson-progress-v1'

export interface LabProgress {
  /** Day-0 primer cards marked read, key = primer id */
  primer: Record<string, boolean>
  /** Day-0 primer checks passed once, key = primer id */
  primerQuiz: Record<string, boolean>
  /** mission completions, key `${lessonId}:${missionId}` */
  missions: Record<string, boolean>
  /** quiz questions answered correctly once, key `${lessonId}:${quizIndex}` */
  quiz: Record<string, boolean>
  /** one-time certification bonuses */
  certified: Record<string, boolean>
  /** investigation-method guided-case stages solved, key = stage id */
  methodStages: Record<string, boolean>
  xp: number
}

export function emptyLabProgress(): LabProgress {
  return { primer: {}, primerQuiz: {}, missions: {}, quiz: {}, certified: {}, methodStages: {}, xp: 0 }
}

export function loadLabProgress(): LabProgress {
  if (typeof window === 'undefined') return emptyLabProgress()
  try {
    return { ...emptyLabProgress(), ...(JSON.parse(window.localStorage.getItem(LAB_KEY) ?? '{}') as Partial<LabProgress>) }
  } catch {
    return emptyLabProgress()
  }
}

export function saveLabProgress(p: LabProgress): void {
  try { window.localStorage.setItem(LAB_KEY, JSON.stringify(p)) } catch { /* private mode */ }
}

/** True the first time a mission is checked (guards double XP awards). */
export function firstMission(p: LabProgress, lessonId: string, missionId: string): boolean {
  return !p.missions[`${lessonId}:${missionId}`]
}

export function totalMissionCount(): number {
  return MODULE_LESSONS.reduce((n, l) => n + l.missions.length, 0)
}

export function totalQuizCount(): number {
  return MODULE_LESSONS.reduce((n, l) => n + l.quiz.length, 0)
}

/** A lesson is certified when every mission is done and every quiz answer was correct. */
export function lessonCertified(p: LabProgress, lesson: ModuleLesson): boolean {
  const missionsOk = lesson.missions.every((m) => p.missions[`${lesson.id}:${m.id}`])
  const quizOk = lesson.quiz.every((_, i) => p.quiz[`${lesson.id}:${i}`])
  return missionsOk && quizOk
}

export function lessonMissionsDone(p: LabProgress, lesson: ModuleLesson): number {
  return lesson.missions.filter((m) => p.missions[`${lesson.id}:${m.id}`]).length
}

export function labCertifiedCount(p: LabProgress): number {
  return MODULE_LESSONS.filter((l) => lessonCertified(p, l)).length
}

/** Day-0 graduation: every primer check passed. */
export function primerGraduated(p: LabProgress): boolean {
  return START_HERE.every((c) => p.primerQuiz[c.id])
}

export function primerChecksPassed(p: LabProgress): number {
  return START_HERE.filter((c) => p.primerQuiz[c.id]).length
}
