// ============================================================
// v165 (P2) — Academy ↔ Simulator bridges.
// ------------------------------------------------------------
// The Academy already flows Learn → Demonstrate → Practice → Assess,
// and modules already deep-link to the Training Lab via LabCard
// (pathId academy-lab:<moduleId>). What was missing is the
// LESSON-level bridge: a specific lesson pointing straight into the
// matching simulator view so a fresher can jump from "here is what
// impossible-travel looks like" to the live Alert Triage queue.
//
// This is a pure mapping: lesson id prefixes → simulator view + the
// module lab remains the deeper hands-on path. No new courses, no
// duplicated curriculum.
// ============================================================

export interface SimulatorBridge {
  /** Target SOC view id (SocView). */
  view: string
  /** Where the landing copy points the learner. */
  label: string
  /** One-line why this lesson's concepts live in that module. */
  why: string
}

/** Lesson-id prefix → simulator module. Longest-prefix match wins. */
const BRIDGES: Array<{ prefix: string; bridge: SimulatorBridge }> = [
  // SOC-101 fundamentals → the floor every lesson names
  { prefix: 'm0-', bridge: { view: 'triage', label: 'Alert Triage', why: 'The onboarding lessons describe this queue — see a live alert and the 7-step coach in action.' } },
  { prefix: 'soc101-m1', bridge: { view: 'dashboard', label: 'Command Center', why: 'SOC org, metrics and shift rhythm — the floor the first module describes.' } },
  { prefix: 'soc101-m2', bridge: { view: 'network', label: 'Network Monitor', why: 'Packets, flows and talkers — the telemetry the networking module teaches.' } },
  { prefix: 'soc101-m3', bridge: { view: 'triage', label: 'Alert Triage', why: 'Windows log detections land here — read one with the coach stepper.' } },
  { prefix: 'soc101-m4', bridge: { view: 'terminal', label: 'SIEM Terminal', why: 'The query console: run an index=edr search and pivot the result set.' } },
  { prefix: 'soc101-m6', bridge: { view: 'mail', label: 'Mail & Malware', why: 'Phishing triage — SPF/DKIM/DMARC alignment reads exactly like the lesson taught (RFC 9989).' } },
  { prefix: 'soc101-m7', bridge: { view: 'incidents', label: 'Incidents', why: 'The IR lifecycle board — the phases the incident-response module walks.' } },
  { prefix: 'soc101-m11', bridge: { view: 'terminal', label: 'SIEM Terminal', why: 'SPL/KQL basics: run stats count by severity and read the table.' } },
  { prefix: 'soc101-m12', bridge: { view: 'mail', label: 'Mail & Malware', why: 'Email attacks and headers — the mailbox + sandbox bench.' } },
  // SOC-201 L2 skills
  { prefix: 'soc201-m2', bridge: { view: 'triage', label: 'Alert Triage', why: 'Windows forensics pivots — Entities tab + raw logs on a real detection.' } },
  { prefix: 'soc201-m4', bridge: { view: 'terminal', label: 'SIEM Terminal', why: 'Linux log queries — index=auth, failed sudo, pipe to stats.' } },
  { prefix: 'soc201-m9', bridge: { view: 'incidents', label: 'Incidents', why: 'Containment authority and scoping — the L2 board is the practice floor.' } },
  { prefix: 'soc201-m10', bridge: { view: 'intel', label: 'Threat Intel', why: 'IOC enrichment and campaigns — the TIP the lesson describes (SIM/LIVE partitioned).' } },
  { prefix: 'soc201-m12', bridge: { view: 'terminal', label: 'SIEM Terminal', why: 'KQL/SPL fluency — translate the lesson drill into a live query.' } },
  { prefix: 'soc201-m14', bridge: { view: 'mail', label: 'Mail & Malware', why: 'Email security deep-dive — alignment evaluation is live in the auth panel.' } },
  // SOC-301 L3 hunting
  { prefix: 'soc301-m2', bridge: { view: 'intel', label: 'Threat Intel', why: 'CTI tradecraft — campaign cards, ATT&CK coverage, live lookups.' } },
  { prefix: 'soc301-m3', bridge: { view: 'hunt', label: 'Threat Hunt', why: 'Hypothesis hunting — the workbench the module teaches on.' } },
  { prefix: 'soc301-m6', bridge: { view: 'hunt', label: 'Threat Hunt', why: 'Hunt data engineering — run a hypothesis against the live dataset.' } },
  { prefix: 'soc301-m7', bridge: { view: 'terminal', label: 'SIEM Terminal', why: 'Detection queries — SPL over the live pool.' } },
  { prefix: 'soc301-m10', bridge: { view: 'hunt', label: 'Threat Hunt', why: 'Threat hunting practicum — hypothesis → query → verdict.' } },
  // NET-401
  { prefix: 'net401-m1', bridge: { view: 'network', label: 'Network Monitor', why: 'Traffic, flows and top talkers — the telemetry math is now scenario-consistent.' } },
  { prefix: 'net401-m2', bridge: { view: 'network', label: 'Network Monitor', why: 'DNS and proxy paths — watch the DNS pane and IOC sightings.' } },
  // CLOUD/DET/CTI
  { prefix: 'cloud401-', bridge: { view: 'triage', label: 'Alert Triage', why: 'Cloud identity detections land in the queue — scope one with the coach.' } },
  { prefix: 'det401-', bridge: { view: 'detections', label: 'IOA Detections', why: 'Behavioral rules and telemetry — the detection-engineering bench.' } },
  { prefix: 'cti401-', bridge: { view: 'intel', label: 'Threat Intel', why: 'Intelligence lifecycle — the TIP, feeds and campaign tracking.' } },
]

/** Resolve the bridge for a lesson id (longest prefix match; undefined = no bridge). */
export function bridgeForLesson(lessonId: string): SimulatorBridge | undefined {
  let best: { prefix: string; bridge: SimulatorBridge } | undefined
  for (const b of BRIDGES) {
    if (lessonId.startsWith(b.prefix)) {
      if (!best || b.prefix.length > best.prefix.length) best = b
    }
  }
  return best?.bridge
}
