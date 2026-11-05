// ============================================================
// CyberRange SOC — Academy learning-path modules (Academy 2.0)
//
// Master curriculum structure — Course → Modules → Lessons →
// Knowledge checks → Practical labs → Module assessments →
// Final capstone/assessment → Certificate.
//
// SOC-101  8 teaching modules + L1 Practical Capstone
// SOC-201  10 teaching modules + L2 Investigation Capstone
// SOC-301  9 teaching modules + L3 Hunting & Detection Capstone
// NET-401  9 teaching modules + 40-question Wire Assessment
//
// Each module closes with a hands-on lab that launches the
// Training Lab with a preset selection (deterministic, honestly
// labeled simulation) and a server-graded module assessment
// (the rewind-quiz bank keyed by module id).
// ============================================================

import type { TrainingSelection } from './training/types'

export interface AcademyModule {
  /** also the module-assessment (rewind-quiz) id, e.g. 'soc101-m1' */
  id: string
  title: string
  blurb: string
  lessonIds: string[]
  /** hands-on lab preset — launches the Training Lab with this selection */
  lab: TrainingSelection
  labTitle: string
}

export interface TrackExtras {
  modules: AcademyModule[]
  capstone: { title: string; blurb: string; lab?: TrainingSelection; examId?: 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti' }
}

const lab = (
  level: TrainingSelection['level'],
  mode: TrainingSelection['mode'],
  categories: string[],
  difficulty: TrainingSelection['difficulty'],
  length: TrainingSelection['length'],
  pathId?: string,
): TrainingSelection => ({ level, mode, categories, difficulty, length, skills: [], pathId })

export const ACADEMY_MODULES: Record<string, TrackExtras> = {
  // ================= SOC-101 — Security Operations Fundamentals =================
  'SOC-101': {
    modules: [
      {
        id: 'soc101-m1', title: 'Introduction to Security Operations',
        blurb: 'What a SOC does and how it operates, the L1→L2→L3 responsibility ladder, SOC workflows, shifts, escalation and handover, the SIEM/EDR/log-management telemetry stack, severity versus priority, the operational metrics a SOC is judged on — and what an alert can and cannot prove.',
        lessonIds: ['l1-01', 'l1-02'],
        lab: lab('L1', 'guided', ['phishing'], 'standard', 'quick', 'academy-lab:soc101-m1'),
        labTitle: 'Handle your first real phishing alert in the Training Lab',
      },
      {
        id: 'soc101-m2', title: 'Networking Fundamentals',
        blurb: 'IPv4 and IPv6 essentials, private/public/loopback/link-local/unspecified addresses, RFC 1918 and the 172.16.0.0/12 range, TCP versus UDP, DNS and the core protocols, the ports every analyst knows on sight (22, 53, 80, 443, 445, 3389, 389, 636, 88) — and how these concepts explain security alerts.',
        lessonIds: ['l1-03', 'l1-04'],
        lab: lab('L1', 'guided', ['dns-network'], 'standard', 'quick', 'academy-lab:soc101-m2'),
        labTitle: 'Investigate suspicious DNS activity on a live endpoint',
      },
      {
        id: 'soc101-m3', title: 'Operating Systems and Security Logs',
        blurb: 'Windows and Linux fundamentals, Windows Event Logs and Sysmon basics, Linux authentication and system logs, process creation and parent-child relationships, authentication successes and failures — and how to read timestamps, users, hosts, process names and event IDs.',
        lessonIds: ['l1-05', 'l1-06'],
        lab: lab('L1', 'guided', ['bruteforce'], 'standard', 'standard', 'academy-lab:soc101-m3'),
        labTitle: 'Decode authentication evidence on a compromised workstation',
      },
      {
        id: 'soc101-m4', title: 'SIEM, EDR, and Security Telemetry',
        blurb: 'How security telemetry is collected and normalized, how a SIEM searches and generates alerts, EDR process and endpoint visibility, basic queries, filters and time ranges, telemetry gaps and missing evidence — and how to correlate alerts with supporting logs.',
        lessonIds: ['l1-07', 'l1-08'],
        lab: lab('L1', 'guided', ['auth-anomalies'], 'standard', 'standard', 'academy-lab:soc101-m4'),
        labTitle: 'Run SIEM queries to corroborate an alert across log sources',
      },
      {
        id: 'soc101-m5', title: 'Alert Triage and Investigation',
        blurb: 'A repeatable triage workflow: validate the alert and its context, identify affected hosts and accounts, collect supporting evidence, distinguish true positives, false positives, benign true positives and inconclusive findings, determine severity and escalation — and document every decision in the incident ticket.',
        lessonIds: ['l1-09', 'l1-10'],
        lab: lab('L1', 'guided', ['bruteforce'], 'standard', 'standard', 'academy-lab:soc101-m5'),
        labTitle: 'Triage a password-spray alert through the full workflow',
      },
      {
        id: 'soc101-m6', title: 'Phishing and Common Attack Indicators',
        blurb: 'Phishing email analysis from sender to attachment, header and URL indicators, suspicious process execution, brute-force and password-spray indicators, unusual network connections — and the common benign explanations behind most false positives.',
        lessonIds: ['l1-11', 'l1-12'],
        lab: lab('L1', 'guided', ['phishing'], 'standard', 'standard', 'academy-lab:soc101-m6'),
        labTitle: 'Dissect a phishing campaign end to end',
      },
      {
        id: 'soc101-m7', title: 'Incident Response and Shift Handover',
        blurb: 'The incident response lifecycle, escalation criteria, evidence preservation and basic containment principles, writing clear incident tickets, and communicating scope, timestamps, affected entities, findings and next actions across a shift handover.',
        lessonIds: ['l1-13', 'l1-14'],
        lab: lab('L1', 'shift', ['bruteforce'], 'standard', 'quick', 'academy-lab:soc101-m7'),
        labTitle: 'Work a short SOC shift and write the handover',
      },
      {
        id: 'soc101-m8', title: 'Cyber Kill Chain Fundamentals',
        blurb: 'All seven Cyber Kill Chain stages — attacker objectives, technical behaviors, the logs each stage leaves, detection opportunities, benign lookalikes, investigation questions and response options — plus MITRE ATT&CK as the complementary framework, evidence limitations, and reconstructing a basic attack timeline with the interactive explorer.',
        lessonIds: ['l1-15'],
        lab: lab('L1', 'guided', ['multi-stage'], 'standard', 'standard', 'academy-lab:soc101-m8'),
        labTitle: 'Walk the CRIMSON TOLL campaign stage by stage and classify the evidence',
      },
    ],
    capstone: {
      title: 'SOC-101 Capstone — Run the Queue',
      blurb: 'A simulated SOC alert queue: multiple alerts with supporting evidence, benign and suspicious cases mixed together. Classify true positives, false positives and benign lookalikes, escalate what deserves escalation, and produce a final handover report. You must demonstrate you can triage alerts and support every decision with evidence.',
      lab: lab('L1', 'shift', ['phishing', 'bruteforce', 'dns-network', 'auth-anomalies'], 'intermediate', 'full', 'academy-lab:soc101-capstone'),
    },
  },

  // ================= SOC-201 — Incident Investigation and Analysis =================
  'SOC-201': {
    modules: [
      {
        id: 'soc201-m1', title: 'Investigation Methodology',
        blurb: 'Investigation planning, evidence collection and preservation, timeline construction, observed facts versus hypotheses, scoping and documenting an incident, chain-of-custody fundamentals — with MITRE ATT&CK as the shared language for describing what happened.',
        lessonIds: ['l2-12', 'l2-04'],
        lab: lab('L2', 'independent', ['multi-stage'], 'intermediate', 'standard', 'academy-lab:soc201-m1'),
        labTitle: 'Scope an escalated incident using the full investigation method',
      },
      {
        id: 'soc201-m2', title: 'Advanced Windows Investigation',
        blurb: 'Windows Event Logs and Sysmon in depth, process trees and command-line analysis, parent-child relationships, logon activity and user context, Windows service installation events, scheduled tasks and registry persistence — and how to interpret event sources and fields correctly.',
        lessonIds: ['l2-01'],
        lab: lab('L2', 'independent', ['malware'], 'intermediate', 'standard', 'academy-lab:soc201-m2'),
        labTitle: 'Investigate a malware execution with no step guidance',
      },
      {
        id: 'soc201-m3', title: 'Persistence and Suspicious Execution',
        blurb: 'Registry Run keys, services and scheduled tasks, suspicious PowerShell and scripting behavior, living-off-the-land binaries, benign administrative automation that mimics all of it — and building a defensible timeline of suspicious execution.',
        lessonIds: ['l2-13'],
        lab: lab('L2', 'independent', ['lotl'], 'intermediate', 'standard', 'academy-lab:soc201-m3'),
        labTitle: 'Hunt persistence mechanisms across a suspect endpoint',
      },
      {
        id: 'soc201-m4', title: 'Linux Investigations',
        blurb: 'Authentication logs and audit records, sudo and privilege-related events, suspicious processes and scheduled jobs, SSH activity and persistence — and correlating user, process and network evidence on Linux systems.',
        lessonIds: ['l2-02'],
        lab: lab('L2', 'independent', ['bruteforce'], 'intermediate', 'standard', 'academy-lab:soc201-m4'),
        labTitle: 'Reconstruct an SSH intrusion from Linux audit evidence',
      },
      {
        id: 'soc201-m5', title: 'Identity and Authentication Attacks',
        blurb: 'Brute force and password spraying, Kerberoasting fundamentals, suspicious authentication patterns, privilege escalation indicators, identity event correlation — and distinguishing attack indicators from normal administrative behavior.',
        lessonIds: ['l2-07'],
        lab: lab('L2', 'independent', ['auth-anomalies'], 'intermediate', 'standard', 'academy-lab:soc201-m5'),
        labTitle: 'Scope an identity attack across the authentication plane',
      },
      {
        id: 'soc201-m6', title: 'Endpoint and Network Correlation',
        blurb: 'Correlating process execution with network connections, DNS and outbound-connection investigations, Zeek connection records, beaconing indicators, lateral movement evidence — and understanding incomplete or conflicting telemetry.',
        lessonIds: ['l2-03'],
        lab: lab('L2', 'independent', ['dns-network'], 'intermediate', 'standard', 'academy-lab:soc201-m6'),
        labTitle: 'Correlate C2 traffic with endpoint evidence in an open investigation',
      },
      {
        id: 'soc201-m7', title: 'Malware Triage',
        blurb: 'Hashes and file metadata, execution behavior and process lineage, persistence and network activity, safe malware triage principles — and why a hash alone never establishes the full nature or impact of an incident.',
        lessonIds: ['l2-06', 'l2-05'],
        lab: lab('L2', 'independent', ['malware'], 'intermediate', 'standard', 'academy-lab:soc201-m7'),
        labTitle: 'Triage a malware family from detonation evidence and intelligence',
      },
      {
        id: 'soc201-m8', title: 'Cloud Security Investigations',
        blurb: 'Exposed credentials and access keys, public storage and access misconfiguration, suspicious cloud authentication, the cloud audit evidence that matters — and initial containment and credential revocation decisions.',
        lessonIds: ['l2-08'],
        lab: lab('L2', 'independent', ['exfil'], 'intermediate', 'standard', 'academy-lab:soc201-m8'),
        labTitle: 'Investigate a leaked cloud access key from audit logs',
      },
      {
        id: 'soc201-m9', title: 'Incident Scope and Response',
        blurb: 'Determine affected hosts, users and systems; establish a defensible incident timeline; identify likely attacker behaviors; recommend containment, eradication and recovery actions; preserve evidence and document uncertainty — and produce an actionable incident report stakeholders can execute.',
        lessonIds: ['l2-09', 'l2-10', 'l2-11'],
        lab: lab('L2', 'ir', ['ransomware'], 'intermediate', 'standard', 'academy-lab:soc201-m9'),
        labTitle: 'Drive a ransomware incident through containment and recovery',
      },
      {
        id: 'soc201-m10', title: 'Analysis Frameworks: Diamond Model & Pyramid of Pain',
        blurb: 'The Diamond Model as the correlation method — four vertices per event, pivots between them as scoping checklists, adversary-as-inference labeled honestly — plus the Pyramid of Pain as indicator strategy (what blocking each indicator actually costs), climbing indicators from hashes to artifacts, and rating and sharing findings with the Admiralty Code and TLP 2.0.',
        lessonIds: ['l2-14'],
        lab: lab('L2', 'independent', ['c2'], 'intermediate', 'standard', 'academy-lab:soc201-m10'),
        labTitle: 'Scope a beaconing case by walking the Diamond pivots',
      },
    ],
    capstone: {
      title: 'SOC-201 Capstone — Full Intrusion Investigation',
      blurb: 'One connected simulated incident involving phishing, suspicious execution, persistence, network communication and potential credential abuse. Correlate multiple evidence sources, determine which conclusions the evidence supports, establish the scope, recommend proportionate containment, and write a professional incident report.',
      lab: lab('L2', 'ir', ['multi-stage', 'ransomware'], 'advanced', 'full', 'academy-lab:soc201-capstone'),
    },
  },

  // ================= SOC-301 — Threat Hunting and Detection Engineering =================
  'SOC-301': {
    modules: [
      {
        id: 'soc301-m1', title: 'Advanced Incident Analysis',
        blurb: 'Complex multi-host, multi-account intrusion timelines, working with conflicting evidence, investigation prioritization under pressure — and communicating findings and uncertainty to stakeholders who need decisions, not hedging.',
        lessonIds: ['l3-11', 'l3-08'],
        lab: lab('L3', 'ir', ['multi-stage'], 'advanced', 'standard', 'academy-lab:soc301-m1'),
        labTitle: 'Lead the analysis of a multi-host intrusion with conflicting evidence',
      },
      {
        id: 'soc301-m2', title: 'Threat Intelligence and Hypotheses',
        blurb: 'Evaluating threat intelligence quality, forming testable hypotheses, selecting the right data sources for each question, mapping evidence to ATT&CK — and understanding the limitations of indicators and intelligence reports.',
        lessonIds: ['l3-12', 'l3-05'],
        lab: lab('L3', 'hunt', ['c2'], 'advanced', 'standard', 'academy-lab:soc301-m2'),
        labTitle: 'Turn an intelligence report into a testable hunt hypothesis',
      },
      {
        id: 'soc301-m3', title: 'Threat Hunting Methodology',
        blurb: 'Hypothesis-driven hunting, behavioral rarity, entity-specific baselines, time-bounded investigations, identifying telemetry gaps — and documenting negative findings so the next hunt starts further ahead.',
        lessonIds: ['l3-01', 'l3-02'],
        lab: lab('L3', 'hunt', ['c2', 'lotl'], 'advanced', 'standard', 'academy-lab:soc301-m3'),
        labTitle: 'Hunt for C2 beaconing no alert ever caught',
      },
      {
        id: 'soc301-m4', title: 'Advanced Endpoint Hunting and Forensics',
        blurb: 'Suspicious process chains, persistence mechanisms, script execution, credential-access indicators and evasion behaviors, then advanced malware analysis and disk-and-memory forensics — with benign-versus-malicious comparisons at every step.',
        lessonIds: ['l3-13', 'l3-04', 'l3-03'],
        lab: lab('L3', 'hunt', ['lotl', 'malware'], 'advanced', 'standard', 'academy-lab:soc301-m4'),
        labTitle: 'Hunt credential access and evasion on a suspect fleet',
      },
      {
        id: 'soc301-m5', title: 'Identity Abuse and Lateral Movement',
        blurb: 'Suspicious authentication sequences, privilege abuse, lateral movement patterns, identity and endpoint correlation — and the investigation and detection hypotheses each pattern suggests.',
        lessonIds: ['l3-14'],
        lab: lab('L3', 'hunt', ['auth-anomalies', 'lateral'], 'advanced', 'standard', 'academy-lab:soc301-m5'),
        labTitle: 'Hunt identity abuse across the authentication plane',
      },
      {
        id: 'soc301-m6', title: 'Network and C2 Hunting',
        blurb: 'DNS anomalies, beaconing and periodic connections, rare outbound communication, suspicious data transfer — and correlating network evidence with endpoint events to confirm or kill a hypothesis.',
        lessonIds: ['l3-15', 'l3-09'],
        lab: lab('L3', 'hunt', ['c2', 'exfil'], 'expert', 'extended', 'academy-lab:soc301-m6'),
        labTitle: 'Hunt insider data exfiltration over an extended engagement',
      },
      {
        id: 'soc301-m7', title: 'SPL and KQL',
        blurb: 'Query structure and syntax, filtering and time windows, grouping, aggregation and correlation, behavioral hunting queries, query interpretation and optimization — with working, explained examples in both Splunk SPL and Microsoft KQL, and the limitations each language imposes.',
        lessonIds: ['l3-16'],
        lab: lab('L3', 'hunt', ['c2'], 'advanced', 'standard', 'academy-lab:soc301-m7'),
        labTitle: 'Write behavioral hunt queries against live simulated telemetry',
      },
      {
        id: 'soc301-m8', title: 'Detection Engineering',
        blurb: 'Translating hypotheses into detection logic, selecting appropriate telemetry, defining detection conditions, severity and alert context, exceptions and expected noise, detection testing and validation — and documenting detection limitations honestly.',
        lessonIds: ['l3-06'],
        lab: lab('L3', 'detection', ['bruteforce'], 'advanced', 'standard', 'academy-lab:soc301-m8'),
        labTitle: 'Engineer a detection from hypothesis to tested rule',
      },
      {
        id: 'soc301-m9', title: 'Detection Tuning and Coverage',
        blurb: 'False-positive investigation, legitimate software deployment and administration noise, rule tuning without hiding malicious behavior, coverage gaps and data-source limitations, purple-team validation principles — and detection maintenance and reporting.',
        lessonIds: ['l3-07', 'l3-10'],
        lab: lab('L3', 'detection', ['dns-network'], 'advanced', 'standard', 'academy-lab:soc301-m9'),
        labTitle: 'Tune a noisy detection rule without losing coverage',
      },
    ],
    capstone: {
      title: 'SOC-301 Capstone — Hunt, Detect, Validate',
      blurb: 'Investigate a threat hypothesis, analyze malicious and benign evidence, produce a hunt report, develop or improve a detection, test its behavior, and document false positives and limitations. Everything a senior analyst owns, end to end.',
      lab: lab('L3', 'ir', ['multi-stage'], 'expert', 'extended', 'academy-lab:soc301-capstone'),
    },
  },

  // ================= NET-401 — Network Security and Traffic Analysis =================
  'NET-401': {
    modules: [
      {
        id: 'net401-m1', title: 'Network Architecture and Packet Fundamentals',
        blurb: 'Network devices and traffic flow, Ethernet and encapsulation, routing and segmentation, packet headers and network visibility — plus capture points and the evidence limitations every packet analysis inherits.',
        lessonIds: ['net-01'],
        lab: lab('L1', 'guided', ['dns-network'], 'standard', 'quick', 'academy-lab:net401-m1'),
        labTitle: 'Read live network traffic and classify internal vs external connections',
      },
      {
        id: 'net401-m2', title: 'IP Addressing and Routing',
        blurb: 'IPv4 and IPv6, subnetting and CIDR, routing and gateways, private and special-use address ranges — and sequential scanning plus the suspicious connection patterns that break the normal addressing model.',
        lessonIds: ['net-02', 'net-03', 'net-17', 'net-18'],
        lab: lab('L1', 'guided', ['dns-network', 'bruteforce'], 'standard', 'standard', 'academy-lab:net401-m2'),
        labTitle: 'Investigate a scanning pattern using addressing and routing evidence',
      },
      {
        id: 'net401-m3', title: 'Protocol Analysis',
        blurb: 'TCP and UDP in depth, DNS, HTTP and HTTPS, TLS fundamentals and the limits of encrypted-traffic analysis, SMB and Kerberos on the wire — and the protocol-specific evidence plus common misconceptions that mislead analysts.',
        lessonIds: ['net-04', 'net-06', 'net-13', 'net-14'],
        lab: lab('L2', 'independent', ['dns-network', 'bruteforce'], 'standard', 'standard', 'academy-lab:net401-m3'),
        labTitle: 'Read protocol evidence across DNS, TLS and auth traffic',
      },
      {
        id: 'net401-m4', title: 'Wireshark and Packet Analysis',
        blurb: 'Capture and display filters, packet-by-packet analysis, DNS query and response interpretation, TCP connection behavior, the relevant packet fields and timestamps — and building a defensible sequence of events from a capture.',
        lessonIds: ['net-09'],
        lab: lab('L2', 'independent', ['dns-network'], 'intermediate', 'standard', 'academy-lab:net401-m4'),
        labTitle: 'Work a simulated capture through the full Wireshark workflow',
      },
      {
        id: 'net401-m5', title: 'DNS and Outbound Traffic Investigations',
        blurb: 'Suspicious DNS behavior, unusual domains and query patterns, outbound connections and data-transfer indicators — and the false positives plus legitimate application behavior that mimic all of it.',
        lessonIds: ['net-05'],
        lab: lab('L2', 'independent', ['dns-network'], 'intermediate', 'standard', 'academy-lab:net401-m5'),
        labTitle: 'Investigate DNS tunneling patterns in outbound traffic',
      },
      {
        id: 'net401-m6', title: 'Beaconing and Command-and-Control Traffic',
        blurb: 'Periodic connections and jitter, connection duration and byte patterns, C2 investigation hypotheses, network indicators and encrypted traffic — and correlating network evidence with endpoint proof.',
        lessonIds: ['net-11', 'net-10'],
        lab: lab('L2', 'independent', ['c2'], 'intermediate', 'standard', 'academy-lab:net401-m6'),
        labTitle: 'Correlate beaconing traffic with the implant that generated it',
      },
      {
        id: 'net401-m7', title: 'Lateral Movement and Enterprise Protocols',
        blurb: 'SMB connections and administrative shares, Kerberos-related traffic, remote administration protocols, lateral movement indicators — and distinguishing legitimate administration from suspicious behavior.',
        lessonIds: ['net-15', 'net-12'],
        lab: lab('L2', 'independent', ['lateral'], 'intermediate', 'standard', 'academy-lab:net401-m7'),
        labTitle: 'Separate admin traffic from lateral movement on the wire',
      },
      {
        id: 'net401-m8', title: 'Network Detection and Visibility',
        blurb: 'Network-based detection logic, flow and packet telemetry, capture loss and incomplete evidence, encryption and visibility gaps, zero trust and cloud/container networking — and how to validate network detections.',
        lessonIds: ['net-07', 'net-08', 'net-16', 'net-19'],
        lab: lab('L2', 'independent', ['c2'], 'intermediate', 'standard', 'academy-lab:net401-m8'),
        labTitle: 'Map telemetry coverage and find the blind spots in an investigation',
      },
      {
        id: 'net401-m9', title: 'Network Incident Reconstruction',
        blurb: 'Correlating packet and flow records with endpoint and identity logs, reconstructing communication timelines, identifying suspicious stages in an incident — and explaining precisely what the evidence establishes and what remains unknown.',
        lessonIds: ['net-20'],
        lab: lab('L3', 'hunt', ['c2', 'exfil'], 'advanced', 'standard', 'academy-lab:net401-m9'),
        labTitle: 'Reconstruct the CRIMSON TOLL intrusion from the wire outward',
      },
    ],
    capstone: {
      title: 'NET-401 Wire Assessment',
      blurb: 'A 40-question assessment covering the actual curriculum: packet analysis, protocol behavior, DNS and C2 traffic, lateral movement, detection and visibility, and incident reconstruction. Score at least 70% to pass and earn the NET-401 Wire Assessment Certificate. Grading is enforced on the server — answers are never sent to the browser before you submit.',
      examId: 'wire',
    },
  },

  // ================= CLOUD-401 — Cloud & Identity Security Operations =================
  'CLOUD-401': {
    modules: [
      {
        id: 'cloud401-m1', title: 'The Cloud SOC Model and Identity Evidence',
        blurb: 'Shared responsibility and its blind spots, the identity/control/data plane split, why identity replaced the network perimeter — then Entra ID sign-in logs in depth: interactive vs non-interactive vs service-principal flows, the error codes that tell attack from misconfiguration, failure-to-success correlation and the six-field disposition method.',
        lessonIds: ['cloud-01', 'cloud-02'],
        lab: lab('L2', 'guided', ['cloud', 'auth-anomalies'], 'standard', 'standard', 'academy-lab:cloud401-m1'),
        labTitle: 'Triage a cloud sign-in alert through the six-field method',
      },
      {
        id: 'cloud401-m2', title: 'OAuth Abuse and Stolen Sessions',
        blurb: 'OAuth delegated vs application permissions, illicit consent grants, app registrations as persistence, device-code phishing — then MFA fatigue, AiTM session relays, token replay tells and the containment order that actually kills a stolen session.',
        lessonIds: ['cloud-03', 'cloud-04'],
        lab: lab('L2', 'independent', ['auth-anomalies', 'phishing'], 'intermediate', 'standard', 'academy-lab:cloud401-m2'),
        labTitle: 'Hunt the identity persistence behind a consent-grant incident',
      },
      {
        id: 'cloud401-m3', title: 'M365 Forensics and AWS Control-Plane Intrusions',
        blurb: 'The M365 unified audit log as forensic record: MailItemsAccessed scoping, the BEC persistence set and the full BEC playbook — then AWS CloudTrail structure, the intrusion eventNames, GuardDuty findings as leads, the anti-forensics set and principal-timeline scoping.',
        lessonIds: ['cloud-05', 'cloud-06'],
        lab: lab('L2', 'ir', ['phishing', 'exfil'], 'intermediate', 'full', 'academy-lab:cloud401-m3'),
        labTitle: 'Run a mailbox-compromise case end to end',
      },
      {
        id: 'cloud401-m4', title: 'Data Exposure and Hybrid Attack Paths',
        blurb: 'Exposure versus exfiltration on cloud storage, the access-log story, shadow-IT SaaS risk and fixes that survive review — then the hybrid bridges: sync-account abuse, Golden SAML forgery signatures, federation-trust audit events and tier-0 hardening of the path between forests.',
        lessonIds: ['cloud-07', 'cloud-08'],
        lab: lab('L3', 'ir', ['cloud', 'exfil'], 'advanced', 'full', 'academy-lab:cloud401-m4'),
        labTitle: 'Scope a hybrid identity compromise across both forests',
      },
    ],
    capstone: {
      title: 'CLOUD-401 Cloud Compromise Capstone',
      blurb: 'A full cloud-incident exercise in the Training Lab: identity-plane compromise, control-plane persistence, data-plane impact and hybrid pivot — investigated end to end with the containment ordering the course taught. Capped by the 40-question Cloud & Identity assessment (70% to pass) for the Cloud and Identity Security Operations Certificate.',
      lab: lab('L3', 'ir', ['cloud', 'auth-anomalies', 'exfil'], 'advanced', 'full', 'academy-lab:cloud401-capstone'),
      examId: 'cloud',
    },
  },

  // ================= DET-401 — Detection Engineering & Threat Content =================
  'DET-401': {
    modules: [
      {
        id: 'det401-m1', title: 'Lifecycle and Telemetry Foundations',
        blurb: 'The detection lifecycle as product discipline — specs with named false positives, peer review, shadow weeks, retirement memos — then telemetry first: logging levels, the honest ATT&CK coverage map, data-quality failures and threat-model-driven collection decisions.',
        lessonIds: ['det-01', 'det-02'],
        lab: lab('L2', 'detection', ['scripting', 'persistence'], 'standard', 'standard', 'academy-lab:det401-m1'),
        labTitle: 'Tune a noisy rule through the full lifecycle discipline',
      },
      {
        id: 'det401-m2', title: 'Sigma Authoring and Detection-as-Code',
        blurb: 'Sigma in depth: anatomy, modifiers and their traps, selection logic as behavior modeling, what the format cannot express, and per-backend portability verification — then rules in git: CI tests with positive and negative events, drift control, rollback and scaling the pipeline.',
        lessonIds: ['det-03', 'det-04'],
        lab: lab('L2', 'detection', ['scripting', 'lotl'], 'intermediate', 'standard', 'academy-lab:det401-m2'),
        labTitle: 'Fix a detection rule that silently no-ops in production',
      },
      {
        id: 'det401-m3', title: 'YARA and Efficacy Testing',
        blurb: 'YARA for SOC analysts: structural family rules, module performance gates, benign-corpus testing and maintenance across tooling drift — then proving coverage: atomic technique validation, purple drills that test the whole pipeline, efficacy metrics and canary deception as pipeline health checks.',
        lessonIds: ['det-05', 'det-06'],
        lab: lab('L3', 'detection', ['malware', 'scripting'], 'advanced', 'standard', 'academy-lab:det401-m3'),
        labTitle: 'Validate a detection family against purple-team replays',
      },
      {
        id: 'det401-m4', title: 'Tuning Discipline and Intel-Driven Content',
        blurb: 'False positives by root cause, exclusions at the right layer with evidence bars, the exclusion budget and recall-risk protection — then converting intelligence reports into behavioral detections: extraction, prioritization, provenance-labeled generalization and the aging review that keeps intel content alive.',
        lessonIds: ['det-07', 'det-08'],
        lab: lab('L3', 'detection', ['c2', 'exfil'], 'advanced', 'full', 'academy-lab:det401-m4'),
        labTitle: 'Turn a threat report into a tuned, tested detection',
      },
    ],
    capstone: {
      title: 'DET-401 Detection Engineering Capstone',
      blurb: 'A detection-engineering exercise in the Training Lab: take a noisy production rule family through the full discipline — spec, exclusions with tests, efficacy measurement and intel-driven extension. Capped by the 40-question Detection Engineering assessment (70% to pass) for the Detection Engineering Certificate.',
      lab: lab('L3', 'detection', ['scripting', 'persistence', 'c2'], 'advanced', 'full', 'academy-lab:det401-capstone'),
      examId: 'det',
    },
  },

  // ================= CTI-401 — Cyber Threat Intelligence Analyst =================
  'CTI-401': {
    modules: [
      {
        id: 'cti401-m1', title: 'Requirements, Collection and Analysis',
        blurb: 'The intelligence lifecycle directed by PIRs, source evaluation on four axes, indicator aging, internal telemetry as the best source — then the analysis craft: F3EAD translated for SOC, Analysis of Competing Hypotheses, estimative language and the bias catalog with named counters.',
        lessonIds: ['cti-01', 'cti-02', 'cti-03'],
        lab: lab('L2', 'guided', ['phishing', 'auth-anomalies'], 'standard', 'standard', 'academy-lab:cti401-m1'),
        labTitle: 'Enrich and assess an alert against competing hypotheses',
      },
      {
        id: 'cti401-m2', title: 'Actors, Attribution and Platforms',
        blurb: 'Actor tracking through the vendor-naming maze: cluster merging logic, living profiles with per-field confidence, the activity/tooling/actor label discipline — then attribution\'s evidence classes and forgery mechanics, and the platforms that carry it all: STIX graphs, TAXII transport, MISP sharing and OpenCTI memory.',
        lessonIds: ['cti-04', 'cti-05', 'cti-06'],
        lab: lab('L2', 'independent', ['phishing', 'malware'], 'intermediate', 'standard', 'academy-lab:cti401-m2'),
        labTitle: 'Build an actor-profile-driven enrichment package',
      },
      {
        id: 'cti401-m3', title: 'Operationalization and Products',
        blurb: 'Turning intelligence into outcomes: the TaHiTI-style path from report to hunt hypothesis, the three destinations (hunt, detection, watch), the cradle-to-grave artifact chain and the KPIs that prove value — then writing what each audience acts on: tactical bulletins, operational reports, strategic briefs, flash discipline and product retirement.',
        lessonIds: ['cti-07', 'cti-08'],
        lab: lab('L3', 'hunt', ['phishing', 'c2'], 'advanced', 'extended', 'academy-lab:cti401-m3'),
        labTitle: 'Run an intel-driven hunt from hypothesis to disposition',
      },
    ],
    capstone: {
      title: 'CTI-401 Intelligence Operations Capstone',
      blurb: 'An intelligence-operations exercise in the Training Lab: convert a threat report into routed hypotheses, run the hunt, ship the detection and write the audience-fit products. Capped by the 40-question Cyber Threat Intelligence assessment (70% to pass) for the Cyber Threat Intelligence Analyst Certificate.',
      lab: lab('L3', 'hunt', ['phishing', 'auth-anomalies', 'c2'], 'advanced', 'extended', 'academy-lab:cti401-capstone'),
      examId: 'cti',
    },
  },
}

export function trackExtras(trackCode: string): TrackExtras | undefined {
  return ACADEMY_MODULES[trackCode]
}

/** All module ids across every track (module-assessment quiz ids). */
export function allModuleIds(): string[] {
  return Object.values(ACADEMY_MODULES).flatMap((t) => t.modules.map((m) => m.id))
}
