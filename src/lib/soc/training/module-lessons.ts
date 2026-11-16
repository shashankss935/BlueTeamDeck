// ============================================================
// CyberRange SOC — Training Lab / Investigation School (v23)
//
// Structured lessons that teach HOW to investigate with the
// platform's 9 operational modules plus the 4-lesson Networking
// School (foundations → protocols → attack hunting → identity &
// cloud traffic) — written
// so a fresher with ZERO security knowledge can follow: every
// lesson carries a plain-language beginner box (story + analogy
// + first look), and a Day-0 primer track explains SOC, alerts,
// attackers and the shared vocabulary before any module is
// touched.
//
// Pure data + localStorage progress — zero payload impact, same
// pattern as the IOA verdict store. Deep-links use the same view
// ids the navigation already knows, so every workflow step can
// drop the learner straight into the real tool.
// ============================================================

import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard, ShieldAlert, Flame, Radar, Crosshair, ScanSearch, Bug, ClipboardList, Terminal, Network, Cable, Waypoints, Cloud, Mail, Telescope,
} from 'lucide-react'

/* ============================================================
   Types
   ============================================================ */

/** Views a lesson can deep-link into — mirrors SocView in the store. */
export type LessonViewId =
  | 'dashboard' | 'triage' | 'incidents' | 'network' | 'intel'
  | 'detections' | 'vulns' | 'playbooks' | 'terminal'
  | 'hunt' | 'mail' | 'frameworks' | 'aar'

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
  group: 'Operations' | 'Intelligence' | 'Process' | 'Networking'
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
    title: 'How the 12 modules fit together',
    plain: 'Read this platform left to right, like one shift: Command Center (what is burning?) → Alert Triage (look at each bell, decide) → Incidents (the case file when bells connect) → Network Monitor (the CCTV of the wire) → Threat Intel (who is behind it) → IOA Detections (alarms that fire on behavior) → Vulnerabilities (our own unlocked doors) → Playbooks (the wall plan for each emergency) → SIEM Terminal (ask any question by typing). The Networking School adds four more: how the wire works (Foundations), how to read protocols as evidence (Protocol Investigation), how to hunt attacks in raw traffic (Network Attack Hunting), and how identity and cloud evidence finish cases (Identity & Cloud Traffic).',
    analogy: 'A hospital tour: reception board (Command Center), triage nurse (Alert Triage), patient file (Incidents), X-ray (Network Monitor), records lookup (Threat Intel), symptoms-not-yet-diagnosable monitor (IOA), health inspection (Vulnerabilities), treatment protocol binder (Playbooks), and the phone that reaches every department (Terminal) — plus anatomy class (Networking), where you learn how the whole body actually works.',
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
      { term: 'Work window', plain: 'The reporting window that arms itself while you work.', why: 'Everything you triage logs itself into the handover and After-Action Report automatically — nothing to start, nothing to press.' },
    ],
    steps: [
      { title: 'Watch the live stream', action: 'Open the Command Center and watch the alert ticker and KPI tiles refresh as the engine streams live telemetry.', detail: 'Telemetry runs continuously — metrics and the alert stream are always live.', linkTo: 'dashboard' },
      { title: 'Read the KPI row left to right', action: 'Note open alerts, Critical open, active incidents and accuracy.', detail: 'You are comparing against a mental baseline — any number moving fast is a flag.' },
      { title: 'Check the time-sensitive panel', action: 'Identify the Critical/High alert that has waited the longest.', detail: 'Age is the triage priority: oldest Critical first, newest noise last.' },
      { title: 'Scan severity mix and top attack types', action: 'Look for a category or severity spiking above its normal share.', detail: 'A phishing spike at 09:00 on a Monday is campaign-shaped, not random.' },
      { title: 'Correlate with the wire', action: 'Glance at live network throughput for a matching surge.', detail: 'Alert spike + bandwidth spike = something is actually happening.' },
      { title: 'Commit to a starting point', action: 'Jump into Alert Triage with the oldest Critical.', detail: 'The Command Center is for orientation — never classify from it.', linkTo: 'triage' },
    ],
    missions: [
      { id: 'cc-stream', title: 'Watch the live stream', howto: 'Open the Command Center and confirm the engine badge reads live, with the ticker moving and KPI tiles refreshing.', xp: 10 },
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
    id: 'mail-malware',
    viewId: 'mail',
    icon: Mail,
    name: 'Mail & Malware',
    group: 'Operations',
    tagline: 'The phishing-to-payload path: headers, detonation, blast radius — then the malware bench.',
    beginner: {
      story: 'Most attacks do not "hack" their way in — they walk in through an email inbox. This module is the X-ray machine for email: it shows whether a message really came from who it claims (SPF/DKIM/DMARC), what its attachments do when opened in a safe sandbox, whether its links point to bad neighborhoods, and how many people got the same message. When a payload does execute, the malware bench shows what it did on the endpoint: process tree, dropped files, persistence, and the servers it talks to.',
      analogy: 'Airport customs for parcels: the X-ray (header authentication), the bomb-sniffer dog (sandbox detonation), the watchlist of known criminal addresses (URL reputation), and the manifest of how many parcels went to how many people (blast radius). Nothing is judged by the wrapping paper alone.',
      firstLook: 'Open Mail & Malware Triage and click any message in the queue — just read the header authentication panel. Nothing you click here sends, deletes or triggers anything; it is all read-only evidence.',
    },
    mission: 'Decide whether a reported message is phishing with evidence, not vibes: authentication alone is not a verdict (forwarded mail fails SPF legitimately) — let the payload detonation, URL reputation and recipient scope decide, then trace executed malware through the bench to its C2 and extracted IOCs.',
    concepts: [
      { term: 'SPF', plain: 'Sender Policy Framework — a DNS list of servers allowed to send mail for a domain. The receiving gateway checks the sending IP against it.', why: 'SPF fail is a smell, not a verdict: forwarded mail fails it legitimately, and lookalike domains pass it perfectly.' },
      { term: 'DKIM', plain: 'A cryptographic signature on the message that proves it was not tampered with and really came from the signing domain.', why: 'A missing DKIM on a business mail is unusual; a valid DKIM from a lookalike domain still means the attacker signed it themselves.' },
      { term: 'DMARC', plain: 'The policy that tells the receiving server what to do when SPF or DKIM fail — none, quarantine or reject — and who gets reports.', why: 'DMARC fail plus p=quarantine/reject is the gateway\'s strongest signal, yet the payload evidence still outranks it.' },
      { term: 'Sandbox detonation', plain: 'Opening the attachment inside an isolated virtual machine and recording everything it does — verdict, process tree, files dropped.', why: 'It converts "looks like an invoice" into "drops a loader that phones home" — the difference between suspicion and proof.' },
      { term: 'URL reputation', plain: 'Each link is checked against blocklists, age, category and known-phishing databases.', why: 'A day-old domain in a "password reset" link is the classic phishing footprint.' },
      { term: 'Blast radius', plain: 'How many mailboxes received the same campaign message — the recipient list and delivery results.', why: 'One recipient is a targeted spear-phish; 400 recipients is a spray needing gateway-wide purge, not a single delete.' },
      { term: 'Process tree', plain: 'The parent→child chain of programs the payload spawned: outlook.exe → winword.exe → cmd.exe → powershell.exe.', why: 'Office apps spawning script interpreters is the single most recognizable malware execution pattern.' },
      { term: 'C2 (command & control)', plain: 'The server the malware talks to for instructions — visible in the sandbox network traffic as beacon destinations.', why: 'C2 addresses are your highest-value IOCs: block them and every infected machine reveals itself by trying to reach them.' },
      { term: 'Persistence', plain: 'The tricks malware uses to survive a reboot: scheduled tasks, run keys, services, startup folders.', why: 'Removing the payload without removing persistence means it comes back on the next boot — the classic re-infection trap.' },
    ],
    steps: [
      { title: 'Scan the queue with intent', action: 'Open Mail & Malware Triage and use the filters (All / DMARC fail / Attachments / Campaign / Detonated / Untriaged) to find what matters first.', detail: 'The Untriaged filter is your worklist; DMARC fail and Detonated are the fast lanes to malicious evidence.', linkTo: 'mail' },
      { title: 'Read the envelope first', action: 'Select a message and read subject, sender and recipient — do not open anything yet.', detail: 'Display-name spoofing ("IT Helpdesk" with a strange reply-to) is visible in the envelope before any technical check.' },
      { title: 'Judge authentication in context', action: 'Read the SPF / DKIM / DMARC panel and the raw RFC 5322 headers — the Received chain reveals forwarders and the true origin.', detail: 'Authentication failures need a reason; alignment (From domain vs return-path) is where the truth hides.' },
      { title: 'Weigh the payload', action: 'Open the attachment section and read the sandbox verdict, hash and type — then follow the detonation cross-link to the endpoint case.', detail: 'A malicious verdict is close to conclusive; "no verdict" on a macro document means you detonate or escalate.' },
      { title: 'Check every link', action: 'Read the URL reputation rows for each link in the body.', detail: 'Redirect chains, fresh domains and credential-portal lookalikes turn a "harmless link" into a confirmed phish.' },
      { title: 'Size the blast radius', action: 'Read the recipients & campaign panel — who else got this exact message.', detail: 'Scope decides response: one mailbox vs a gateway purge with sender-block plus proxy burn of the URLs.' },
      { title: 'Work the malware bench', action: 'Open a sandbox case and read the process tree, C2 indicators, dropped files and persistence in order.', detail: 'This is the autopsy: what executed, where it phones home, what it left behind to survive reboot.' },
      { title: 'Pivot the IOCs', action: 'Click an extracted IOC (C2 domain, file hash) — it jumps into Threat Intel for live reputation.', detail: 'IOC reputation decides containment order: known-bad C2 means isolate first, analyze second.' },
      { title: 'Submit the verdict', action: 'Record your call with the evidence that decided it; use Report Phish to pull matching messages from every mailbox and burn the URLs at the proxy.', detail: 'The gateway action is the real fix — analyst verdict plus automated purge is the complete loop.' },
    ],
    missions: [
      { id: 'mm-envelope', title: 'Read headers like a detective', howto: 'Filter to DMARC fail, pick a message, and identify from the raw headers whether it was forwarded, spoofed, or sent by a lookalike domain.', xp: 15 },
      { id: 'mm-detonation', title: 'Follow a payload to verdict', howto: 'Find a message with a detonated attachment, follow the cross-link to the endpoint case, and write down the two process-tree lines that prove execution.', xp: 20 },
      { id: 'mm-bench', title: 'Autopsy one malware case', howto: 'In the malware bench, open one case and name its C2 destination, one dropped file and the persistence mechanism it installed.', xp: 20 },
      { id: 'mm-pivot', title: 'IOC to Threat Intel pivot', howto: 'Click an extracted IOC from a malware case so it lands in Threat Intel, and read what the providers say about it.', xp: 15 },
      { id: 'mm-report', title: 'Purge a campaign', howto: 'Report one confirmed phish to the gateway — matching messages pulled from every mailbox, URLs burned at the proxy.', xp: 15 },
    ],
    quiz: [
      {
        q: 'A message fails SPF but passes DKIM, and it was auto-forwarded from a partner\'s mail system. Most likely?',
        options: [
          'Definitely phishing — SPF fail is proof',
          'Likely benign — legitimate forwarding breaks SPF; alignment and payload decide',
          'Definitely benign — DKIM pass clears everything',
          'Impossible to say without asking the sender',
        ],
        answer: 1,
        explain: 'Forwarding is the classic legitimate SPF failure. Authentication signals must be weighed together with alignment, payload detonation and URL reputation — exactly why the view grades evidence-first.',
      },
      {
        q: 'The sandbox shows winword.exe → cmd.exe → powershell.exe -enc <base64> and a beacon to a fresh domain. The attachment verdict should drive which action first?',
        options: [
          'Delete the email from the one recipient and move on',
          'Isolate the endpoint, block the C2 domain, then purge the campaign from all mailboxes',
          'Reboot the machine to clear the malware',
          'Wait for more alerts to confirm',
        ],
        answer: 1,
        explain: 'A confirmed loader execution with C2 means the endpoint is compromised — containment beats cleanup, and the campaign purge stops the next victim. Rebooting does nothing about persistence; waiting spreads the blast radius.',
      },
      {
        q: 'What makes the recipient & campaign panel decisive for the response?',
        options: [
          'It tells you which antivirus product is installed',
          'It converts a single-user problem into an estate-wide purge decision — scope drives the playbook',
          'It proves the sender\'s identity',
          'It rates the malware family',
        ],
        answer: 1,
        explain: 'Blast radius is the difference between "delete one mail" and "purge 400 mailboxes, burn URLs at the proxy, block the sender" — the same evidence, an entirely different response.',
      },
    ],
    pitfalls: [
      'Verdicting on authentication alone — forwarded mail fails SPF honestly, and lookalike domains pass everything.',
      'Treating "no detonation verdict" as "clean" — undetonated macros are unknown, not safe.',
      'Deleting the message without checking who else received it — the campaign lives on in 399 other mailboxes.',
      'Cleaning the payload but not the persistence — the machine re-infects on next reboot.',
    ],
    proTips: [
      'Read the Received chain bottom-up: every hop is a mail server that touched the message, and lies stop where the chain starts.',
      'The process tree answers "what executed"; the C2 panel answers "is it still talking" — contain the conversation first.',
      'Extracted IOCs are one click from Threat Intel — always check whether the C2 is a known campaign before writing new intel.',
    ],
    related: ['alert-triage', 'threat-intel', 'threat-hunt'],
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
    id: 'threat-hunt',
    viewId: 'hunt',
    icon: Telescope,
    name: 'Threat Hunt',
    group: 'Intelligence',
    tagline: 'Hunt what no rule caught — hypothesis, query, pivot, triage, close.',
    beginner: {
      story: 'Every alert you have seen so far started with a RULE: software noticed something and rang a bell. But clever attackers behave in ways rules miss. Threat hunting flips the direction: instead of waiting for a bell, YOU invent a theory about how an attacker might be hiding ("what if someone is running encoded commands at odd hours?") and then actively search the data for it. This module walks you through the whole loop — pick a target, state a hypothesis, run its queries, pivot on entities, triage every lead, and close with a documented outcome.',
      analogy: 'Rules are security cameras pointed at known blind spots; a hunt is the guard leaving the monitor room to patrol on foot with a theory ("I bet they come through the loading dock"). The patrol finds what the cameras never will.',
      firstLook: 'Open Threat Hunt and just read the hypothesis cards — each one is a ready-made theory about how attackers hide. Do not start a hunt yet; notice how every hypothesis names a technique and lists the queries that would prove it.',
    },
    mission: 'Learn the TaHiTI loop that separates Tier 3 from Tier 2: target an attack behavior, state a testable hypothesis, interrogate the live pool with its query plan, pivot on entities to expand the story, call every lead suspicious / benign / uncertain with a reason, and close the hunt with an outcome (true positive, benign proven, or detection gap) that feeds the rule pack.',
    concepts: [
      { term: 'Hypothesis', plain: 'A specific, testable guess about how an attacker might be operating — not "look for bad stuff" but "encoded/LOLBin execution beyond the change window".', why: 'A sharp hypothesis tells you exactly what to query; a vague one wastes the hunt.' },
      { term: 'TaHiTI', plain: 'The hunting method this module is built on: Target → Hypothesis → Investigate → Triage → (documented) Improvement.', why: 'It keeps hunts from becoming random scrolling — every phase has an exit criterion.' },
      { term: 'PEAK', plain: 'Prepare, Execute, Act, Iterate — hunt framing where you plan queries before touching data and always weigh alternative explanations.', why: 'The "consider alternative" move is what stops you proving your first theory right and ignoring the real one.' },
      { term: 'Query plan', plain: 'The sequence of pre-built queries each hypothesis carries — each aggregates the live alert pool one way (by host, user, source…).', why: 'Reading the aggregates tells you where the concentration is — that is where you dig.' },
      { term: 'Entity pivot', plain: 'Taking one value (host, user, IP, domain) and pulling every alert sharing it — the hunt\'s power move.', why: 'One weird alert is noise; the same host in five alerts is a story. Pivots reveal campaigns hiding inside unrelated-looking rows.' },
      { term: 'Triage call', plain: 'For every candidate: suspicious, benign, or uncertain — with a written reason.', why: 'Undocumented hunches die with the shift; calls with reasons become findings that survive.' },
      { term: 'Outcome', plain: 'How the hunt closes: TP (attack found), BP (benign proven — now a baseline), or GAP (no coverage — a detection engineering ticket).', why: 'The outcome is the only part of the hunt the program remembers — it feeds rules, baselines and the next hypothesis.' },
      { term: 'Hypothesis lifecycle', plain: 'Each hypothesis card tracks its closed hunts: untested → validated (TP found) / baselined (benign proven) / gap-found.', why: 'It shows which attacker behaviors have been actively searched and which are still blind spots.' },
    ],
    steps: [
      { title: 'Pick a target behavior', action: 'Open the hypothesis board and read the cards — pick the one whose technique you want to interrogate.', detail: 'Good targets come from intel, IOA gaps, or a technique that has never been hunted here.', linkTo: 'hunt' },
      { title: 'Read the hypothesis before starting', action: 'Expand the card: read the statement, the technique mapping and the query plan — understand what "found" would look like.', detail: 'If you cannot say what evidence would prove it, the hunt is not ready to run.' },
      { title: 'Start the hunt', action: 'Launch the hypothesis — the platform scans the live pool and surfaces candidates.', detail: 'Candidates are matched by the hypothesis\'s logic, not by rules — this is what the cameras missed.' },
      { title: 'Run the query plan', action: 'Execute each query step and read the aggregate rows — where do entities concentrate?', detail: 'Concentration is the trail: one host appearing across rows is your next move.' },
      { title: 'Pivot on an entity', action: 'From a candidate, pivot on host / user / IP / domain to pull every alert sharing it.', detail: 'This is how isolated alerts reveal themselves as one campaign.' },
      { title: 'Triage every lead', action: 'For each candidate: inspect its evidence, then call it suspicious, benign or uncertain — with a note saying why.', detail: 'The note is the finding; "looked weird" is not a reason, "base64 -enc payload at 02:14 with no change ticket" is.' },
      { title: 'Write your own query', action: 'Use the custom query box to test a narrower slice of the pool (field:value tokens).', detail: 'Pre-built plans get you started; your own queries are where hunting skill actually grows.' },
      { title: 'Weigh the alternative', action: 'Consider the alternative-hypothesis card — could a benign explanation account for the same evidence?', detail: 'PEAK\'s discipline: the patch window, the backup job, the pen test — rule them out, not around.' },
      { title: 'Close with an outcome', action: 'Close the hunt: outcome (TP / BP / GAP) plus a written conclusion the next analyst can act on.', detail: 'The close-out checks (triaged count, findings consistency, conclusion length) mirror real hunt report standards.' },
      { title: 'Feed the loop', action: 'After closing, check the hypothesis lifecycle state and the IOA rule coverage link — a gap outcome is a ticket for detection engineering.', detail: 'Hunt → rule → (rule misses) → next hunt: this loop is the entire point of the module.' },
    ],
    missions: [
      { id: 'th-start', title: 'Run your first hunt', howto: 'Start any hypothesis and read its candidates from the live pool — note which one looks most suspicious and why.', xp: 15 },
      { id: 'th-queries', title: 'Execute a full query plan', howto: 'Run every query step of an active hunt and say which aggregate row concentrates the most entities.', xp: 15 },
      { id: 'th-pivot', title: 'Pivot like a hunter', howto: 'From one candidate, pivot on a host or user and read the related alerts — write what story they tell together.', xp: 20 },
      { id: 'th-triage', title: 'Triage three leads', howto: 'Call at least three candidates suspicious / benign / uncertain, each with a written reason a reviewer could follow.', xp: 20 },
      { id: 'th-close', title: 'Close with an outcome', howto: 'Close a hunt with a documented outcome and conclusion — then check the hypothesis lifecycle state it produced.', xp: 25 },
    ],
    quiz: [
      {
        q: 'Why are hunts hypothesis-driven instead of "looking for suspicious stuff"?',
        options: [
          'To use fewer system resources',
          'A specific, testable hypothesis defines exactly what evidence proves or disproves it — vague browsing finds nothing defensible',
          'Because tools cannot query without one',
          'To comply with email retention law',
        ],
        answer: 1,
        explain: 'The hypothesis is the contract: it names the attacker behavior and the queries that would expose it. Without it a hunt is just scrolling — no exit criterion, no documentable outcome.',
      },
      {
        q: 'You triage every candidate and find zero suspicious leads — the behavior simply is not in the estate. Best close-out?',
        options: [
          'Abandon the hunt — nothing happened',
          'Close as GAP if no rule covers the behavior either, or BP if you proved it benign — either way document what you searched',
          'Close as TP because the hunt ran',
          'Keep the hunt open forever',
        ],
        answer: 1,
        explain: 'A clean hunt still produces value: proven-benign becomes a baseline, and no-coverage becomes a detection gap ticket. The documented negative is what separates a program from a fishing trip.',
      },
      {
        q: 'What does pivoting on an entity give you that the candidate list does not?',
        options: [
          'Faster queries',
          'Every alert sharing that host / user / IP / domain — revealing campaigns that look like unrelated rows',
          'A list of all alerts in the SIEM',
          'Automatic containment',
        ],
        answer: 1,
        explain: 'The candidate list answers "does my hypothesis match?" — the pivot answers "what else is this entity doing?" That second question is where most real campaigns are found.',
      },
    ],
    pitfalls: [
      'Starting a hunt without being able to say what evidence would prove the hypothesis — the plan must precede the patrol.',
      'Confirming your first theory and ignoring alternatives — the backup job did it, again.',
      'Skipping triage notes: a suspicious call without a reason is worthless to the next shift and to the report.',
      'Closing without an outcome — an undocumented hunt teaches the program nothing and will be re-run from scratch by someone else.',
    ],
    proTips: [
      'Mine the IOA Detections view for hunt targets: rules with weak coverage on a technique are ready-made hypotheses.',
      'Hunt where the logs are quiet — attackers avoid the sources that page you.',
      'The best hunt outcomes are GAPs: every detection you use tomorrow was a gap someone hunted today.',
    ],
    related: ['ioa-detections', 'mail-malware', 'siem-terminal'],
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

  // ============================================================
  // NETWORKING SCHOOL — from zero knowledge to wire-level hunting
  // (companion to the Academy's NET-401 specialist track)
  // ============================================================

  // ----------------------------------------------------------
  {
    id: 'net-foundations',
    viewId: 'network',
    icon: Network,
    name: 'Networking Foundations',
    group: 'Networking',
    tagline: 'IPs, ports, protocols and DNS — the street map every alert is drawn on.',
    beginner: {
      story: 'Every attack is a conversation between two computers. Before you can judge whether a conversation is suspicious, you need to know how computers talk: addresses (IPs), doors (ports), languages (protocols) and the phone book that finds everyone (DNS). This lesson teaches the map — no security knowledge needed.',
      analogy: 'Think postal system: an IP address is the street address, a port is the apartment number, a protocol is the language of the letter, and DNS is the directory that turns a name into an address. Every alert you will ever triage quotes at least one of these.',
      firstLook: 'Open Network Monitor and just read the top talkers list for two minutes. Notice each line has an internal address (10.x or 192.168.x) and an external one. That internal/external split is the first reflex this lesson builds.',
    },
    mission:
      'Networking is not an optional extra for a SOC analyst — it is the ground the alerts stand on. This lesson gives you the five facts that appear in nearly every alert: who is talking (IPs, public vs private), which door (port), in what language (protocol), what name they used (DNS), and in which direction the conversation flows. Everything else in the Networking School builds on this map.',
    concepts: [
      { term: 'IP address', plain: 'The number that identifies a device on a network, like a street address.', why: 'Every alert names at least one — knowing who owns it is step one of triage.' },
      { term: 'Private vs public IP', plain: 'Private ranges (10.x, 172.16–31.x, 192.168.x) are internal-only; anything else is on the open internet.', why: 'The internal/external reflex decides whether an alert is about our stuff or somebody else\'s.' },
      { term: 'Port', plain: 'A numbered door on a computer where a specific service listens — 443 for secure web, 53 for DNS, 445 for file sharing.', why: 'The destination port tells you what service was targeted; some doors should never be open to strangers.' },
      { term: 'TCP vs UDP', plain: 'TCP is a phone call (handshake first, then ordered, error-checked delivery while the connection stays healthy — not an unconditional guarantee, since connections can be refused, reset or time out); UDP is shouting into the wind (no setup, no delivery check).', why: 'Half-made phone calls (SYN without completion) have three readings — scanning, filtering, or an outage — and volume plus context decides which; odd shouting on port 53 is DNS abuse.' },
      { term: 'DNS query', plain: 'Asking "what is the address of evil-site.com?" — the phone-book lookup every connection starts with.', why: 'Attackers must use DNS, so resolver logs are the highest-signal telemetry a SOC owns.' },
      { term: 'Flow', plain: 'One conversation record: who, where, which door, how many bytes, how long.', why: 'Flows are what the Network Monitor shows you — reading their shape is the core skill.' },
    ],
    steps: [
      { title: 'See the shape of traffic', action: 'Open Network Monitor and watch the live throughput for 30 seconds.', detail: 'This is what "normal" feels like — every anomaly later is measured against it.', linkTo: 'network' },
      { title: 'Classify the talkers', action: 'For each top talker, decide: internal-to-internal, internal-to-external, or external-to-internal?', detail: 'Internal→external is where data leaves the company — always worth a second look.' },
      { title: 'Read one flow like a sentence', action: 'Pick any flow and read it aloud: "WORKSTATION-7 (10.20.30.5) opened port 443 to 203.0.113.9 and sent 4KB".', detail: 'Who, from where, to where, which door, how much — that sentence IS the evidence.' },
      { title: 'Name the service by its port', action: 'Find a flow on port 443, then one on 53, then 445 — name the service each door belongs to.', detail: '443=HTTPS, 53=DNS, 445=SMB file sharing. Port fluency is what makes weird ports jump out at you.' },
      { title: 'Follow the phone book', action: 'Check the DNS sensor panel: which names were just looked up, and do any look machine-generated?', detail: 'Random-looking strings and absurdly long subdomains are how malware and tunnels spell.' },
      { title: 'Do your first network verdict', action: 'Pick one external talker and decide: normal service, suspicious-but-unproven, or obviously wrong?', detail: 'A workstation chatting to a fresh domain on 443 every minute is NOT browsing. You just did beacon spotting.' },
    ],
    missions: [
      { id: 'nf-baseline', title: 'Feel the baseline', howto: 'Watch the Network Monitor throughput for 30 seconds and note the normal ranges.', xp: 10 },
      { id: 'nf-classify', title: 'Split internal from external', howto: 'Classify three different flows as internal-to-internal, outbound, or inbound.', xp: 10 },
      { id: 'nf-ports', title: 'Speak fluent ports', howto: 'Identify flows on 443, 53 and 445 and name each service.', xp: 10 },
      { id: 'nf-dns', title: 'Read the phone book', howto: 'Find one DNS lookup in the sensor panel and judge whether the name looks human or machine-made.', xp: 15 },
    ],
    quiz: [
      {
        q: 'An alert shows a connection from 10.20.30.5 to 8.8.8.8. Which part of that sentence is the internal machine?',
        options: ['8.8.8.8', '10.20.30.5', 'Both are internal', 'Neither — IPs carry no side information'],
        answer: 1,
        explain: '10.x.x.x is RFC 1918 private space — internal by definition. 8.8.8.8 is Google\'s public DNS. Reading the ranges instantly tells you who is talking and in which direction.',
      },
      {
        q: 'Why does the destination port matter so much in a flow record?',
        options: [
          'It is just a random number',
          'It names the service being contacted — 443 web, 53 DNS, 445 file sharing — which tells you whether that door makes sense for this machine',
          'It encrypts the traffic',
          'It shows the user\'s identity',
        ],
        answer: 1,
        explain: 'Ports are the service directory. A workstation opening 445 (file sharing) to the internet has no legitimate story — the port is what turns a plain connection into a verdict.',
      },
    ],
    pitfalls: [
      'Treating every 443 connection as safe "because it is encrypted web" — implants love 443 precisely because it is always allowed.',
      'Memorizing ports as trivia instead of pairing each with its story (who uses this door, from where, to where).',
      'Forgetting that 172.16–172.31.x.x is ALSO private — the /12 range traps more analysts than any other addressing fact.',
    ],
    proTips: [
      'Say every flow as a sentence before judging it — the discipline catches copy-paste mistakes in your own notes.',
      'When the platform shows an unusual port, look up which service owns it before reacting: 8443 might be the dev team\'s dashboard.',
      'Watch the DNS panel for names you cannot pronounce — humans choose readable names, generators do not.',
    ],
    related: ['network-monitor', 'net-protocols', 'siem-terminal'],
  },

  // ----------------------------------------------------------
  {
    id: 'net-protocols',
    viewId: 'network',
    icon: Cable,
    name: 'Protocol Investigation',
    group: 'Networking',
    tagline: 'Subnets, NAT, DHCP and TLS — reading the protocol layer like a witness statement.',
    beginner: {
      story: 'Lesson one gave you the map; this one teaches you to read the fine print. Real investigations die on small details: which machine HELD an IP yesterday, what a NAT did to an address, what TLS still shows even when encrypted. Protocols are not trivia — they are the rulebook that attackers must also follow, and rulebooks leak.',
      analogy: 'If flows are sentences, protocols are grammar. You can spot a forged letter without reading the content: wrong stamp, wrong handwriting, wrong envelope. Protocol anomalies work the same way — the shape is wrong even when the words look fine.',
      firstLook: 'In Network Monitor, find one flow and trace BOTH its addresses through the internal/external lens, then ask: did this conversation cross a router? That single question decides what logs it left behind.',
    },
    mission:
      'Intermediate networking is where L1 becomes L2: understanding WHY evidence exists where it does. This lesson covers the four protocol facts that decide real cases — subnet boundaries (what got logged), NAT (whose address is whose), DHCP leases (who held an IP when), and TLS metadata (what encryption does not hide). Miss these and you investigate the wrong machine; master them and half your pivots become automatic.',
    concepts: [
      { term: 'Subnet boundary', plain: 'Two addresses in the same /24 talk directly; different subnets must cross a router.', why: 'Crossing a boundary means policy was applied AND logs were written — it predicts your evidence.' },
      { term: 'NAT', plain: 'The border rewrites your private IP to the company\'s public one and keeps a translation table.', why: 'External logs only see the public side; the NAT table joins it back to the guilty workstation.' },
      { term: 'DHCP lease', plain: 'IPs are rented, and the lease book records who held which address when.', why: '"The same IP" next week is often a different machine — the #1 false accusation in SOC work.' },
      { term: 'SNI', plain: 'The hostname a browser announces in cleartext when starting an HTTPS connection.', why: 'Encryption hides the page, not the destination name — SNI survives and so does your lead.' },
      { term: 'JA3/JA4 fingerprint', plain: 'A hash of HOW a client speaks TLS, not what it says — like recognizing a voice, not the words.', why: 'Chrome and malware have different voices; a non-browser fingerprint on 443 is a case.' },
      { term: 'Protocol personality', plain: 'Every protocol has normal habits: sizes, timing, direction.', why: 'Detections are usually not "bad strings" but personality violations — SSH that uploads, DNS that never resolves.' },
    ],
    steps: [
      { title: 'Subnet-check a pair', action: 'Take an internal-to-internal flow and decide whether both addresses share a /24.', detail: 'Same subnet = direct, maybe unlogged. Different = routed, firewalled, logged. You just predicted where the evidence lives.', linkTo: 'network' },
      { title: 'Think in pre-NAT terms', action: 'For an external-facing flow, state which address the far side would have seen.', detail: 'The public egress IP — which is why external abuse reports need your NAT table, not guesses.' },
      { title: 'Respect the lease', action: 'When an alert references an internal IP more than an hour old, mentally ask: who held that lease at THAT time?', detail: 'The platform\'s alerts carry hostnames for this reason — verify the hostname, never trust a stale IP.' },
      { title: 'Read TLS without decrypting', action: 'Find an HTTPS flow and note what you still know: destination IP, timing, volume, duration.', detail: 'That list is what encryption leaves on the table — and what beacon detections are built from.' },
      { title: 'Spot a personality violation', action: 'Compare a browsing-shaped flow (bursty, download-heavy) with a beacon-shaped one (punctual, tiny).', detail: 'The shapes are different even when both are "HTTPS". Shape beats content in the encrypted era.' },
      { title: 'Pivot protocol to protocol', action: 'Pick one suspicious domain from DNS, find its resolution, then find the session that followed it.', detail: 'DNS answer → session start, seconds apart, same destination: that chain is the core L2 pivot.' },
    ],
    missions: [
      { id: 'np-subnet', title: 'Predict the logs', howto: 'Find one same-subnet and one cross-subnet internal flow and state which left router/firewall evidence.', xp: 10 },
      { id: 'np-nat', title: 'Explain the NAT gap', howto: 'Pick an outbound flow and explain why the destination server cannot know the workstation\'s real IP.', xp: 10 },
      { id: 'np-lease', title: 'Age-check an IP', howto: 'Find an alert referencing an internal IP and confirm the alert carries the hostname/lease context.', xp: 10 },
      { id: 'np-tls', title: 'List what TLS hides — and does not', howto: 'For one HTTPS flow, write down every fact you still know despite encryption.', xp: 15 },
      { id: 'np-pivot', title: 'Run the DNS→session pivot', howto: 'From a DNS lookup, locate the connection that followed it and note the seconds between them.', xp: 15 },
    ],
    quiz: [
      {
        q: 'A partner company reports abuse from your public egress IP at 03:14:07 from source port 40012. What identifies the guilty workstation?',
        options: [
          'The public IP alone — it maps to one machine',
          'The NAT translation table, correlated on timestamp and public source port',
          'A guess based on who was working late',
          'The partner\'s own DHCP records',
        ],
        answer: 1,
        explain: 'PAT rewrites every session to publicIP:publicPort. The far side only sees the public pair; your translation table maps (timestamp, public port) back to the internal address. Without pre-NAT context you would accuse the whole company.',
      },
      {
        q: 'An alert blames 192.168.4.51 for activity last Tuesday. What must you establish FIRST?',
        options: [
          'Whether 192.168.4.51 is currently reachable',
          'Nothing — the alert already names the machine',
          'Who held the DHCP lease for 192.168.4.51 at that specific time — the IP may belong to a different device today',
          'Whether the firewall was upgraded since',
        ],
        answer: 2,
        explain: 'DHCP recycles addresses; today\'s holder is probably innocent. Resolving IP → MAC + hostname for the exact window is the step that keeps incident reports accurate — and keeps you from interviewing the wrong employee.',
      },
    ],
    pitfalls: [
      'Assuming "encrypted" means "invisible" — SNI, timing, volume, duration and JA3 all survive, and they are enough to hang a case on.',
      'Pivoting on IPs across days without checking lease history — the fastest way to an innocent victim.',
      'Expecting same-subnet traffic to appear in firewall logs — intra-VLAN conversations often never cross a logging boundary.',
    ],
    proTips: [
      'Keep the port table as muscle memory: 22 SSH, 53 DNS, 80/443 web, 88 Kerberos, 445 SMB, 3389 RDP — the big six cover most alerts.',
      'When evidence conflicts, trust the source closest to the wire: endpoint logs can be edited, packets cannot.',
      'Protocol "wrongness" you can name is worth more than a signature hit: state the violation ("SSH session uploading 200MB") in the ticket.',
    ],
    related: ['net-foundations', 'network-monitor', 'siem-terminal'],
  },

  // ----------------------------------------------------------
  {
    id: 'net-attack-traffic',
    viewId: 'terminal',
    icon: Waypoints,
    name: 'Network Attack Hunting',
    group: 'Networking',
    tagline: 'Scans, beacons, tunnels and exfil — finding the intrusion in the traffic, no alert required.',
    beginner: {
      story: 'Alerts catch what rules anticipated. The scariest attacks are the ones nobody wrote a rule for — but they still travel the same roads you learned in the first two lessons: they scan before entering, they call home on a schedule, and stolen data leaves in bulk. This lesson teaches you to see those three shapes in raw traffic, using the SIEM terminal as your flashlight.',
      analogy: 'A detector dog smells specific drugs; a hunter reads the whole forest — broken twigs, wrong silences, birds gone quiet. Rules are the dog; hunting is reading the forest. Both matter, and this lesson makes you the second one.',
      firstLook: 'Open the SIEM terminal and run: query index=* | stats count by severity. You just asked the whole estate a question in one line. That is the hunting tool you will sharpen in this lesson.',
    },
    mission:
      'This is the advanced wire-side skill set: recognizing reconnaissance (one source, many doors), command-and-control (punctual, tiny, regular), exfiltration (heavy outbound, strange destination), and the tunnels that hide all three. You will practice each as a hypothesis, a query, and a verdict — the complete hunt loop that L3 hunters run daily.',
    concepts: [
      { term: 'Scan shape', plain: 'Many connection attempts from one source to many ports or hosts, few completed.', why: 'Recon precedes every intrusion — catching the knock beats catching the burglar.' },
      { term: 'Beacon shape', plain: 'Regular, low-jitter, small sessions from inside to one external destination.', why: 'Implants are punctual because programs are punctual — regularity is the tell.' },
      { term: 'Exfil shape', plain: 'Massive outbound bytes, minimal inbound, to a destination that has no business receiving files.', why: 'Encryption hides content, not volume — direction of bytes is the giveaway.' },
      { term: 'DNS tunneling', plain: 'Smuggling data out inside DNS query names — long unique subdomains to one domain.', why: 'DNS is always allowed, so attackers abuse it; length + entropy exposes it.' },
      { term: 'Lateral shape', plain: 'Admin protocols (SMB 445, RDP 3389, WinRM 5985) between machines that never normally talk.', why: 'The port is normal, the PAIR is not — topology turns plain logs into detections.' },
      { term: 'Hunt loop', plain: 'Hypothesis → query → triage → feed-forward (rule or baseline).', why: 'It is how discoveries become permanent detections instead of one-off luck.' },
    ],
    steps: [
      { title: 'Form the first hypothesis', action: 'Write one sentence: "if this network had an implanted host, its C2 would look like ___".', detail: 'Every hunt starts as a sentence, not a query. Example: punctual small HTTPS to a domain registered this month.', linkTo: 'terminal' },
      { title: 'Count destinations', action: 'Run: query index=* | stats dc(dst_ip) as dests by src_ip | sort -dests', detail: 'The top internal source touching many destinations is your scan/spread candidate list.' },
      { title: 'Hunt the punctual', action: 'Pick your top talker and check whether its sessions repeat on a steady interval.', detail: 'Steady interval + tiny payloads = beacon candidate. Browsers are bursty; machines are metronomes.' },
      { title: 'Audit the DNS street', action: 'Run: query index=dns | stats count by src_ip, then eyeball any source with abnormal volume for long labels.', detail: 'One host, hundreds of unique long subdomains — that is tunneling, not lookups.' },
      { title: 'Weigh the outbound', action: 'Run: query index=* | stats sum(bytes) as out by src_ip | sort -out — then ask whether the leader\'s story makes sense.', detail: 'Backups are big and scheduled to servers. A workstation leading outbound volume is a case.' },
      { title: 'Close the loop', action: 'For your strongest candidate, write the verdict sentence: hypothesis, query used, evidence found, disposition.', detail: 'That sentence — even when the answer is "clean" — IS the hunt record. Repeatability is the craft.' },
    ],
    missions: [
      { id: 'na-hypo', title: 'Think before querying', howto: 'Write a one-sentence C2 hypothesis for this network before running any query.', xp: 10 },
      { id: 'na-dc', title: 'Run the spread detector', howto: 'Execute the dc(dst_ip) query and name the top source.', xp: 10 },
      { id: 'na-beacon', title: 'Judge regularity', howto: 'Examine your top talker\'s session timing and declare: human-bursty or machine-punctual?', xp: 15 },
      { id: 'na-dns', title: 'Street-check DNS', howto: 'Run the DNS volume query and inspect the busiest source for tunneling signatures.', xp: 15 },
      { id: 'na-out', title: 'Rank the outbound', howto: 'Run the outbound-volume query and explain why the leader is or is not suspicious.', xp: 15 },
      { id: 'na-verdict', title: 'Write the hunt record', howto: 'Produce one complete verdict sentence: hypothesis, query, evidence, disposition.', xp: 20 },
    ],
    quiz: [
      {
        q: 'Which traffic shape is the strongest beaconing indicator?',
        options: [
          'Large downloads from a CDN during lunch hour',
          'A 40-second connection to one external IP every 60 seconds, ±2 seconds, ~2KB each time',
          'A user watching four video streams',
          'A backup job moving 500GB at 02:00 to the backup server',
        ],
        answer: 1,
        explain: 'Punctual interval, low jitter, tiny payloads, internal→external — four signs of machine-timed check-ins. Backups are huge and scheduled to KNOWN servers; CDN traffic is bursty and human-paced.',
      },
      {
        q: 'Why does "workstation → workstation on port 445" belong on the lateral-movement watchlist?',
        options: [
          'Port 445 is always malicious',
          'Workstations rarely have a legitimate reason to run file-sharing against each other — the pair breaks the topology baseline even though the port is normal',
          '445 is only used by servers, so the log is an error',
          'It means the workstation is being formatted',
        ],
        answer: 1,
        explain: 'Legitimate SMB is workstation→server. Peer-to-peer 445 is the shape of PsExec-style execution, worm spread or staged data collection — which is why topology awareness turns ordinary firewall logs into lateral detections.',
      },
    ],
    pitfalls: [
      'Hunting without a written hypothesis — you end up doom-scrolling logs and calling curiosities findings.',
      'Treating one beacon-like session as proof — one sighting is a lead; N sightings with steady intervals is a case.',
      'Forgetting the false-positive catalog: uptime monitors, asset scanners, marketing pixels and update checks all look machine-punctual. Name the benign owner before escalating.',
    ],
    proTips: [
      'Run the same three hunts weekly — spread, punctual, outbound-heavy — rotating subnets. Repetition is what builds the baseline that makes anomalies obvious.',
      'When you confirm anything, immediately ask the scoping question: which OTHER hosts touched that domain, that IP range, or that JA3?',
      'Feed every confirmed hunt forward as a detection rule — that is how one lucky catch becomes permanent coverage.',
    ],
    related: ['siem-terminal', 'net-foundations', 'net-protocols'],
  },

  // ----------------------------------------------------------
  {
    id: 'net-identity-cloud',
    viewId: 'terminal',
    icon: Cloud,
    name: 'Identity & Cloud Traffic',
    group: 'Networking',
    tagline: 'Kerberos, VPN pools, VPC flow logs and the metadata service — investigating who, not just what.',
    beginner: {
      story: 'The last two lessons taught you to read conversations between MACHINES. Real cases end with names of PEOPLE and accounts: who logged on (Kerberos), who is behind that internal IP (the VPN session log), and where the network is no longer yours to inspect (cloud and containers). This lesson closes the gap between wire evidence and identity evidence — the join that finishes investigations.',
      analogy: 'Camera footage shows a car; the registration database names its owner. Wire logs are the camera; identity logs (Kerberos, VPN, cloud sign-ins) are the registration database. Neither half solves a case alone — this lesson teaches the join.',
      firstLook: 'In the SIEM terminal run: query index=* | stats count by user | sort -count. You are no longer ranking machines — you are ranking identities. That pivot is the whole lesson.',
    },
    mission:
      'Enterprise identity rides three protocols (Kerberos, LDAP, SMB) and the modern perimeter is made of VPN pools and cloud VPCs. You will learn the abuse shapes of each — Kerberoasting bursts, LDAP enumeration, workstation-to-workstation SMB — plus the two joins that finish cases: internal IP to user via VPN/DHCP, and cloud anomaly to account via control-plane audit logs.',
    concepts: [
      { term: 'Kerberos exchange', plain: 'TGT from the DC (event 4768), service ticket per resource (4769), then use. Precise, timestamped, cipher-tagged.', why: 'Bulk 4769 requests for many services = Kerberoasting; RC4 tickets in a modern estate = tooling.' },
      { term: 'LDAP enumeration', plain: 'Directory queries (389/636) listing users, groups, computers.', why: 'One authenticated session can map the whole domain — bursts from a workstation are recon.' },
      { term: 'VPN pool', plain: 'A reserved internal IP range handed to remote-access sessions.', why: 'Pool addresses are PEOPLE, not hosts: the VPN log names the user and the session window.' },
      { term: 'VPC Flow Logs', plain: 'Cloud flow records with ACCEPT/REJECT verdicts and subnet/SG metadata.', why: 'The cloud twin of NetFlow — and the REJECT lines are a free denied-connection feed.' },
      { term: 'Security group diff', plain: 'Audit-trailed changes to cloud instance firewalls.', why: 'The API call that opened the firewall plus the flow that used it is the whole cloud-intrusion story.' },
      { term: 'Metadata service', plain: 'The link-local address (169.254.169.254) where cloud instances fetch their credentials and config.', why: 'Agents query it constantly; an ODD workload querying it is credential theft (SSRF\'s favorite prize).' },
    ],
    steps: [
      { title: 'Rank identities instead of hosts', action: 'Run: query index=* | stats count by user | sort -count and read the top five.', detail: 'Identity ranking is the fastest pivot from machine evidence to human attribution.', linkTo: 'terminal' },
      { title: 'Spot the ticket burst', action: 'Hunt authentication logs for one account requesting tickets for many distinct services in minutes.', detail: 'That is the Kerberoasting shape — and any RC4-era cipher next to it strengthens the read.' },
      { title: 'Find directory recon', action: 'Look for LDAP query bursts or unusual directory queries from non-admin workstations.', detail: 'Legitimate tools (SCCM, scanners) query in bulk on schedule; everything else is someone mapping the estate.' },
      { title: 'Catch peer-to-peer admin traffic', action: 'Run: query index=* dst_port=445 | stats count by src_ip, dst_ip and look for workstation-to-workstation pairs.', detail: 'The port is normal, the PAIR is not — topology is what makes SMB evidence.' },
      { title: 'Practice the IP-to-user join', action: 'Take one internal alert IP and walk it: VPN pool? session window? user? DHCP lease? hostname?', detail: 'This join is the difference between "a machine did X" and "jsmith did X" — the sentence every report ends with.' },
      { title: 'Ask the cloud questions', action: 'For one anomaly, name which cloud telemetry would exist: flow logs? SG changes? sign-in logs? metadata-service hits?', detail: 'In the VPC era the first question is "is logging even enabled there?" — the gap itself is a finding.' },
    ],
    missions: [
      { id: 'ni-rank', title: 'Think in identities', howto: 'Run the per-user ranking query and name the most active account.', xp: 10 },
      { id: 'ni-kerberos', title: 'Catch a ticket burst', howto: 'Find evidence of one account requesting tickets for many distinct services.', xp: 15 },
      { id: 'ni-smb', title: 'Break the topology rule', howto: 'Identify a workstation-to-workstation SMB pair from the flows.', xp: 15 },
      { id: 'ni-join', title: 'Do the attribution join', howto: 'Take one internal IP from an alert and resolve it to a user or hostname through VPN/DHCP context.', xp: 20 },
      { id: 'ni-cloud', title: 'Name the cloud gap', howto: 'For one external-facing service, state which cloud telemetry exists for it and which does not.', xp: 15 },
    ],
    quiz: [
      {
        q: 'An alert fires on 10.44.9.23, which you identify as part of the VPN pool. What is the correct interpretation?',
        options: [
          'A workstation is compromised — start containment',
          'The address maps to a remote-access session: resolve user and session window from the VPN log before attributing anything',
          'VPN addresses are unattributable — close the alert',
          'The DNS server is misbehaving',
        ],
        answer: 1,
        explain: 'VPN pool addresses are assigned to authenticated sessions, not machines. The VPN session log gives user, window and source geo — the attribution join that DHCP provides for offices. Only after naming the user do you judge the behavior.',
      },
      {
        q: 'Why does a hit on 169.254.169.254 from an unusual workload deserve immediate attention?',
        options: [
          'It is a broadcast address and should never appear',
          'It is the cloud metadata service — queries there fetch instance credentials, so an odd requester is likely harvesting credentials (SSRF)',
          'It means the instance is shutting down',
          'It is only used by Kubernetes',
        ],
        answer: 1,
        explain: 'Cloud agents query the metadata service constantly and benignly — which is exactly why it is gold for attackers: one HTTP request there can hand over instance-role credentials. Alert on unusual requesters, not on the address itself.',
      },
    ],
    pitfalls: [
      'Attributing an IP without the lease/session window — recycled addresses implicate innocent machines, both on-prem (DHCP) and in VPN pools.',
      'Reading Kerberos noise as attacks — baselined service tickets are everywhere; the signal is BURSTS plus legacy ciphers, not single events.',
      'Assuming cloud telemetry exists — "is flow logging even enabled for this VPC?" is a real question, and the no is itself a finding.',
    ],
    proTips: [
      'Keep a map of your IP space: DHCP scopes, VPN pools, static ranges, cluster CIDRs. Every future alert triages faster with that one page.',
      'Learn five DC event IDs (4768, 4769, 4776, 4624 type 3, 4625) — they cover most identity triage you will ever do.',
      'In cloud accounts, correlate control-plane audit logs with flow logs: the API call that opened the door plus the traffic that walked through it.',
    ],
    related: ['siem-terminal', 'net-attack-traffic', 'net-protocols'],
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
  /** level-track steps completed, key `${trackId}:${stepIdx}` */
  tracks: Record<string, boolean>
  /** level-track completion bonuses, key = track id */
  trackDone: Record<string, boolean>
  xp: number
}

export function emptyLabProgress(): LabProgress {
  return { primer: {}, primerQuiz: {}, missions: {}, quiz: {}, certified: {}, methodStages: {}, tracks: {}, trackDone: {}, xp: 0 }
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

/* ============================================================
   Level-track progress helpers (tracks live in level-tracks.ts;
   progress state lives here so it persists with everything else)
   ============================================================ */

/** How many steps of a track the learner has completed. */
export function trackStepsDone(p: LabProgress, trackId: string, stepCount: number): number {
  let n = 0
  for (let i = 0; i < stepCount; i++) if (p.tracks[`${trackId}:${i}`]) n++
  return n
}

/** True the first time a track step is completed (guards double XP). */
export function firstTrackStep(p: LabProgress, trackId: string, stepIdx: number): boolean {
  return !p.tracks[`${trackId}:${stepIdx}`]
}
