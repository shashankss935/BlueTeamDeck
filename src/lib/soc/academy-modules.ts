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
// NET-401  9 teaching modules + NET-401 certification exam (the exam is the capstone)
// CLOUD/DET/CTI-401  teaching modules + lab capstone + certification exam
//
// Each module closes with a hands-on lab that launches the
// Training Lab with a preset selection (deterministic, honestly
// labeled simulation) and a server-graded module assessment
// (the rewind-quiz bank keyed by module id).
// ============================================================

import type { TrainingSelection } from './training/types'
import { UPGRADE_MODULES } from './academy-upgrade'
import { DEPTH_MODULES } from './academy-depth'
import { sequenceModules } from './academy-lesson-sequence'

export interface AcademyModule {
  /** also the module-assessment (rewind-quiz) id, e.g. 'soc101-m1' */
  id: string
  title: string
  blurb: string
  lessonIds: string[]
  /** hands-on lab preset — launches the Training Lab with this selection */
  lab: TrainingSelection
  labTitle: string
  /** v193: cert-course milestone label (the course-map renders it; core
   *  modules leave it unset). */
  milestone?: string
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
        // v93 M0 integration: the absolute-beginner on-ramp — 8 plain-
        // language lessons (m0-01..m0-08) that carry a total novice to the
        // SOC-101 entry bar. START_HERE_LESSON (m0-01) lands in pillar 1.
        id: 'soc101-m0', title: 'IT and Computing Foundations',
        blurb: 'The absolute-beginner on-ramp: how a machine actually works, what an operating system does, how the Internet and DNS work, users and permissions, and the command line — in plain language, before any SOC concept appears.',
        lessonIds: ['m0-01', 'm0-02', 'm0-03', 'm0-04', 'm0-05', 'm0-06', 'm0-07', 'm0-08'],
        lab: lab('L1', 'guided', ['foundations'], 'foundation', 'quick', 'academy-lab:soc101-m0'),
        labTitle: 'First guided contact: read a machine like an analyst',
        milestone: 'Reads a machine: hardware, OS, Internet, accounts, command line',
      },
      {
        id: 'soc101-m1', title: 'Introduction to Security Operations',
        milestone: 'Completes introduction to security operations — ready for shift use',
        blurb: 'What a SOC does and how it operates, the L1→L2→L3 responsibility ladder, SOC workflows, shifts, escalation and handover, severity versus priority, the operational metrics a SOC is judged on — and the daily queue craft that orders the work.',
        lessonIds: ['l1-01', 'l1-02', 'l1q-01'],
        lab: lab('L1', 'guided', ['phishing'], 'standard', 'quick', 'academy-lab:soc101-m1'),
        labTitle: 'Handle your first real phishing alert in the Training Lab',
      },
      {
        id: 'soc101-m9', title: 'Security Foundations: Risk, Controls and the Defender Mindset',
        milestone: 'Completes security foundations: risk, controls and the defender mindset — ready for shift use',
        blurb: 'The vocabulary every ticket is written in: the CIA triad as a triage frame, AAA mapped to the log events you actually read, defense in depth, control types, risk as threat × vulnerability × impact, least privilege, and the threat-actor landscape that decides how urgent your queue really is.',
        lessonIds: ['l1-16', 'l1-17'],
        lab: lab('L1', 'guided', ['foundations'], 'standard', 'quick', 'academy-lab:soc101-m9'),
        labTitle: 'Classify a live alert using CIA, risk and control language',
      },
      {
        id: 'soc101-m2', title: 'Networking Fundamentals',
        milestone: 'Completes networking fundamentals — ready for shift use',
        blurb: 'IPv4 and IPv6 essentials, private/public/loopback/link-local/unspecified addresses, RFC 1918 and the 172.16.0.0/12 range, TCP versus UDP, DNS and the core protocols, the ports every analyst knows on sight (22, 53, 80, 443, 445, 3389, 389, 636, 88) — and how these concepts explain security alerts.',
        lessonIds: ['l1-03', 'l1-04'],
        lab: lab('L1', 'guided', ['dns-network'], 'standard', 'quick', 'academy-lab:soc101-m2'),
        labTitle: 'Investigate suspicious DNS activity on a live endpoint',
      },
      {
        id: 'soc101-m10', title: 'Identity and Directory Basics',
        milestone: 'Completes identity and directory basics — ready for shift use',
        blurb: 'Identity is the perimeter an L1 actually defends: account types and groups, Active Directory structure, Kerberos vs NTLM at triage depth, the privileged groups to know on sight, and the identity event IDs — 4624/4625, 4768/4769, 4720 — that anchor almost every alert you will touch.',
        lessonIds: ['l1-18'],
        lab: lab('L1', 'guided', ['auth-anomalies'], 'standard', 'quick', 'academy-lab:soc101-m10'),
        labTitle: 'Triage a suspicious new-account creation in the directory',
      },
      {
        id: 'soc101-m3', title: 'Operating Systems and Security Logs',
        milestone: 'Completes operating systems and security logs — ready for shift use',
        blurb: 'Windows and Linux fundamentals, Windows Event Logs and Sysmon basics, Linux authentication and system logs, process creation and parent-child relationships, authentication successes and failures — and how to read timestamps, users, hosts, process names and event IDs.',
        lessonIds: ['l1-05', 'l1-06'],
        lab: lab('L1', 'guided', ['bruteforce'], 'standard', 'standard', 'academy-lab:soc101-m3'),
        labTitle: 'Decode authentication evidence on a compromised workstation',
      },
      {
        id: 'soc101-m4', title: 'SIEM, EDR, and Security Telemetry',
        milestone: 'Completes siem, edr, and security telemetry — ready for shift use',
        blurb: 'How security telemetry is collected and normalized, how a SIEM searches and generates alerts, EDR process and endpoint visibility, telemetry gaps and missing evidence — and the scripting basics that automate the analyst middle.',
        lessonIds: ['l1-07', 'l1-08', 'l1x-script'],
        lab: lab('L1', 'guided', ['auth-anomalies'], 'standard', 'standard', 'academy-lab:soc101-m4'),
        labTitle: 'Run SIEM queries to corroborate an alert across log sources',
      },
      {
        id: 'soc101-m11', title: 'Practical SIEM Craft',
        milestone: 'Completes practical siem craft — ready for shift use',
        blurb: 'From knowing what a SIEM is to working one: search anatomy, field filters and wildcards, UTC time-range discipline, the four L1 query patterns (by host, user, indicator and behavior), the pivot chain every investigation walks, and the honest ways a SIEM lies to you.',
        lessonIds: ['l1-19'],
        lab: lab('L1', 'guided', ['bruteforce'], 'standard', 'standard', 'academy-lab:soc101-m11'),
        labTitle: 'Pivot a suspicious sign-on through the full SIEM search chain',
      },
      {
        id: 'soc101-m5', title: 'Alert Triage and Investigation',
        milestone: 'Completes alert triage and investigation — ready for shift use',
        blurb: 'A repeatable triage workflow: validate the alert and its context, identify affected hosts and accounts, collect supporting evidence, distinguish true positives, false positives, benign true positives and inconclusive findings, determine severity and escalation — and document every decision in the incident ticket.',
        lessonIds: ['l1-09', 'l1-10'],
        lab: lab('L1', 'guided', ['bruteforce'], 'standard', 'standard', 'academy-lab:soc101-m5'),
        labTitle: 'Triage a password-spray alert through the full workflow',
      },
      {
        id: 'soc101-m6', title: 'Phishing and Common Attack Indicators',
        milestone: 'Completes phishing and common attack indicators — ready for shift use',
        blurb: 'Phishing email analysis from sender to attachment, header and URL indicators, suspicious process execution, brute-force and password-spray indicators, unusual network connections — and the common benign explanations behind most false positives.',
        lessonIds: ['l1-11', 'l1-12'],
        lab: lab('L1', 'guided', ['phishing'], 'standard', 'standard', 'academy-lab:soc101-m6'),
        labTitle: 'Dissect a phishing campaign end to end',
      },
      {
        id: 'soc101-m12', title: 'Email Authentication and Web Threats',
        milestone: 'Completes email authentication and web threats — ready for shift use',
        blurb: 'The two attack surfaces behind half your queue: SPF, DKIM and DMARC read as evidence (and the BEC pattern where everything passes and it is still fraud), plus the OWASP essentials an L1 triages daily — SQLi, XSS, IDOR, SSRF, open redirects and what WAFs actually stop.',
        lessonIds: ['l1-20', 'l1-21'],
        lab: lab('L1', 'guided', ['phishing'], 'standard', 'standard', 'academy-lab:soc101-m12'),
        labTitle: 'Verdict a spoofed payment-request email from its headers',
      },
      {
        id: 'soc101-m7', title: 'Incident Response and Shift Handover',
        milestone: 'Completes incident response and shift handover — ready for shift use',
        blurb: 'The incident response lifecycle, escalation criteria, evidence preservation and basic containment principles, writing clear incident tickets, and communicating scope, timestamps, affected entities, findings and next actions across a shift handover.',
        lessonIds: ['l1-13', 'l1-14'],
        lab: lab('L1', 'shift', ['bruteforce'], 'standard', 'quick', 'academy-lab:soc101-m7'),
        labTitle: 'Work a short SOC shift and write the handover',
      },
      {
        id: 'soc101-m13', title: 'Malware, Vulnerabilities and Human Attacks',
        milestone: 'Completes malware, vulnerabilities and human attacks — ready for shift use',
        blurb: 'The threats behind the alerts: malware categories and infection chains, ransomware behavior and the first five minutes, CVEs and CVSS read like an analyst (KEV over raw score), and the social engineering that walks past every technical control — vishing, smishing and pretexting.',
        lessonIds: ['l1-22', 'l1-23', 'l1-24'],
        lab: lab('L1', 'guided', ['ransomware'], 'standard', 'standard', 'academy-lab:soc101-m13'),
        labTitle: 'Recognize a ransomware pattern and work the first five minutes',
      },
      {
        id: 'soc101-m8', title: 'Cyber Kill Chain Fundamentals',
        milestone: 'Completes cyber kill chain fundamentals — ready for shift use',
        blurb: 'All seven Cyber Kill Chain stages — attacker objectives, technical behaviors, the logs each stage leaves, detection opportunities, benign lookalikes, investigation questions and response options — plus MITRE ATT&CK as the complementary framework, evidence limitations, and reconstructing a basic attack timeline with the interactive explorer.',
        lessonIds: ['l1-15'],
        lab: lab('L1', 'guided', ['multi-stage'], 'standard', 'standard', 'academy-lab:soc101-m8'),
        labTitle: 'Walk the CRIMSON TOLL campaign stage by stage and classify the evidence',
      },
      {
        id: 'soc101-m14', title: 'The Analyst Toolkit',
        milestone: 'Completes the analyst toolkit — ready for shift use',
        blurb: 'The enrichment craft that separates a classifier from an investigator: OSINT sources and pivot moves with the OPSEC rules that keep you safe, sandbox detonation and multi-engine lookups read with the right skepticism — clean is not benign, and 1-of-71 is junk.',
        lessonIds: ['l1-25', 'l1-26'],
        lab: lab('L1', 'guided', ['dns-network'], 'standard', 'standard', 'academy-lab:soc101-m14'),
        labTitle: 'Enrich a suspicious domain with OSINT before writing the ticket',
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
        milestone: 'Completes investigation methodology — ready for shift use',
        blurb: 'Investigation planning, evidence collection and preservation, timeline construction, observed facts versus hypotheses, scoping and documenting an incident, chain-of-custody fundamentals — with MITRE ATT&CK as the shared language for describing what happened.',
        lessonIds: ['l2-12', 'l2-04'],
        lab: lab('L2', 'independent', ['multi-stage'], 'intermediate', 'standard', 'academy-lab:soc201-m1'),
        labTitle: 'Scope an escalated incident using the full investigation method',
      },
      {
        id: 'soc201-m2', title: 'Advanced Windows Investigation',
        milestone: 'Completes advanced windows investigation — ready for shift use',
        blurb: 'Windows Event Logs and Sysmon in depth, process trees and command-line analysis, parent-child relationships, logon activity and user context, Windows service installation events, scheduled tasks and registry persistence — and how to interpret event sources and fields correctly.',
        lessonIds: ['l2-01'],
        lab: lab('L2', 'independent', ['malware'], 'intermediate', 'standard', 'academy-lab:soc201-m2'),
        labTitle: 'Investigate a malware execution with no step guidance',
      },
      {
        id: 'soc201-m11', title: 'Advanced Host Forensics',
        milestone: 'Completes advanced host forensics — ready for shift use',
        blurb: 'The artifact layer beneath the alerts: prefetch, Amcache, Shimcache and SRUM as evidence, the anti-forensics that erases logs and the record-number math that catches it, and memory triage — acquisition decisions, injected code, and the payload that exists nowhere on disk.',
        lessonIds: ['l2-15', 'l2-16', 'l2-17'],
        lab: lab('L2', 'independent', ['malware'], 'intermediate', 'standard', 'academy-lab:soc201-m11'),
        labTitle: 'Rebuild an execution timeline EDR missed from host artifacts',
      },
      {
        id: 'soc201-m3', title: 'Persistence and Suspicious Execution',
        milestone: 'Completes persistence and suspicious execution — ready for shift use',
        blurb: 'Registry Run keys, services and scheduled tasks, suspicious PowerShell and scripting behavior, living-off-the-land binaries, benign administrative automation that mimics all of it — and building a defensible timeline of suspicious execution.',
        lessonIds: ['l2-13'],
        lab: lab('L2', 'independent', ['lotl'], 'intermediate', 'standard', 'academy-lab:soc201-m3'),
        labTitle: 'Hunt persistence mechanisms across a suspect endpoint',
      },
      {
        id: 'soc201-m4', title: 'Linux Investigations',
        milestone: 'Completes linux investigations — ready for shift use',
        blurb: 'Authentication logs and audit records, sudo and privilege-related events, suspicious processes and scheduled jobs, SSH activity and persistence — and correlating user, process and network evidence on Linux systems.',
        lessonIds: ['l2-02'],
        lab: lab('L2', 'independent', ['bruteforce'], 'intermediate', 'standard', 'academy-lab:soc201-m4'),
        labTitle: 'Reconstruct an SSH intrusion from Linux audit evidence',
      },
      {
        id: 'soc201-m5', title: 'Identity and Authentication Attacks',
        milestone: 'Completes identity and authentication attacks — ready for shift use',
        blurb: 'Brute force and password spraying, Kerberoasting fundamentals, suspicious authentication patterns, privilege escalation indicators, identity event correlation — and distinguishing attack indicators from normal administrative behavior.',
        lessonIds: ['l2-07'],
        lab: lab('L2', 'independent', ['auth-anomalies'], 'intermediate', 'standard', 'academy-lab:soc201-m5'),
        labTitle: 'Scope an identity attack across the authentication plane',
      },
      {
        id: 'soc201-m6', title: 'Endpoint and Network Correlation',
        milestone: 'Completes endpoint and network correlation — ready for shift use',
        blurb: 'Correlating process execution with network connections, DNS and outbound-connection investigations, Zeek connection records, beaconing indicators, lateral movement evidence — and understanding incomplete or conflicting telemetry.',
        lessonIds: ['l2-03'],
        lab: lab('L2', 'independent', ['dns-network'], 'intermediate', 'standard', 'academy-lab:soc201-m6'),
        labTitle: 'Correlate C2 traffic with endpoint evidence in an open investigation',
      },
      {
        id: 'soc201-m12', title: 'Investigation Query Craft',
        milestone: 'Completes investigation query craft — ready for shift use',
        blurb: 'Query fluency as investigation speed: KQL and SPL side by side, the five case patterns every investigation runs (by host, by user, by indicator, by behavior, timeline), joins, UTC window discipline, and the ingestion-gap ritual that keeps you from trusting empty results.',
        lessonIds: ['l2-24'],
        lab: lab('L2', 'independent', ['dns-network'], 'intermediate', 'standard', 'academy-lab:soc201-m12'),
        labTitle: 'Scope a case with the five query patterns end to end',
      },
      {
        id: 'soc201-m7', title: 'Malware Triage',
        milestone: 'Completes malware triage — ready for shift use',
        blurb: 'Hashes and file metadata, execution behavior and process lineage, persistence and network activity, safe malware triage principles — and why a hash alone never establishes the full nature or impact of an incident.',
        lessonIds: ['l2-06', 'l2-05'],
        lab: lab('L2', 'independent', ['malware'], 'intermediate', 'standard', 'academy-lab:soc201-m7'),
        labTitle: 'Triage a malware family from detonation evidence and intelligence',
      },
      {
        id: 'soc201-m13', title: 'Attacker Tooling and Infrastructure',
        milestone: 'Completes attacker tooling and infrastructure — ready for shift use',
        blurb: 'Recognize the adversary from their kit: Cobalt Strike, Sliver and post-exploitation frameworks read from beacon configs and traffic shape, and the infrastructure layer — domain traits, hosting chains, the ASN view, fronting and redirectors — that turns one indicator into a campaign cluster.',
        lessonIds: ['l2-22', 'l2-23'],
        lab: lab('L2', 'independent', ['c2'], 'intermediate', 'standard', 'academy-lab:soc201-m13'),
        labTitle: 'Extract the C2 story from beacon traffic and its infrastructure',
      },
      {
        id: 'soc201-m8', title: 'Cloud Security Investigations',
        milestone: 'Completes cloud security investigations — ready for shift use',
        blurb: 'Exposed credentials and access keys, public storage and access misconfiguration, suspicious cloud authentication, the cloud audit evidence that matters — and initial containment and credential revocation decisions.',
        lessonIds: ['l2-08'],
        lab: lab('L2', 'independent', ['exfil'], 'intermediate', 'standard', 'academy-lab:soc201-m8'),
        labTitle: 'Investigate a leaked cloud access key from audit logs',
      },
      {
        id: 'soc201-m14', title: 'Fraud and BEC Investigations',
        milestone: 'Completes fraud and bec investigations — ready for shift use',
        blurb: 'The fraud casebook beyond intrusion: BEC taxonomy and the weeks of silent mailbox access that precede it, hidden inbox rules and reply-chain hijack as evidence, and the response playbook — session revocation, rule purge, bank recall windows and working with finance.',
        lessonIds: ['l2-18'],
        lab: lab('L2', 'independent', ['phishing'], 'intermediate', 'standard', 'academy-lab:soc201-m14'),
        labTitle: 'Run a BEC case from the finance report to the mailbox verdict',
      },
      {
        id: 'soc201-m9', title: 'Incident Scope and Response',
        milestone: 'Completes incident scope and response — ready for shift use',
        blurb: 'Determine affected hosts, users and systems; establish a defensible incident timeline; identify likely attacker behaviors; recommend containment, eradication and recovery actions; preserve evidence and document uncertainty — and produce an actionable incident report stakeholders can execute.',
        lessonIds: ['l2-09', 'l2-10', 'l2-11'],
        lab: lab('L2', 'ir', ['ransomware'], 'intermediate', 'standard', 'academy-lab:soc201-m9'),
        labTitle: 'Drive a ransomware incident through containment and recovery',
      },
      {
        id: 'soc201-m15', title: 'Ransomware and Extortion Response',
        milestone: 'Completes ransomware and extortion response — ready for shift use',
        blurb: 'The full playbook from first alert to recovery: the modern ransomware kill chain, double extortion and leak sites, the first thirty minutes (isolate at scale, preserve, identify strain, find the entry point), backup integrity, and the clean-restore decision tree.',
        lessonIds: ['l2-19'],
        lab: lab('L2', 'ir', ['ransomware'], 'advanced', 'standard', 'academy-lab:soc201-m15'),
        labTitle: 'Drive a live encryption event through the first critical hour',
      },
      {
        id: 'soc201-m16', title: 'Insider Threat and Data Theft',
        milestone: 'Completes insider threat and data theft — ready for shift use',
        blurb: 'The cases that run through HR, not just the SOC: insider typology and the compromise-first rule, the case-team charter and no-tipping-off discipline, indicators versus proof of intent, the departure-risk window, and exfiltration analysis that quantifies what actually left.',
        lessonIds: ['l2-20', 'l2-21'],
        lab: lab('L2', 'independent', ['insider'], 'advanced', 'standard', 'academy-lab:soc201-m16'),
        labTitle: 'Investigate a departure-window staging case with the case team',
      },
      {
        id: 'soc201-m10', title: 'Analysis Frameworks: Diamond Model & Pyramid of Pain',
        milestone: 'Completes analysis frameworks: diamond model & pyramid of pain — ready for shift use',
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
        milestone: 'Completes advanced incident analysis — ready for shift use',
        blurb: 'Complex multi-host, multi-account intrusion timelines, working with conflicting evidence, investigation prioritization under pressure — and communicating findings and uncertainty to stakeholders who need decisions, not hedging.',
        lessonIds: ['l3-11', 'l3-08'],
        lab: lab('L3', 'ir', ['multi-stage'], 'advanced', 'standard', 'academy-lab:soc301-m1'),
        labTitle: 'Lead the analysis of a multi-host intrusion with conflicting evidence',
      },
      {
        id: 'soc301-m2', title: 'Threat Intelligence and Hypotheses',
        milestone: 'Completes threat intelligence and hypotheses — ready for shift use',
        blurb: 'Evaluating threat intelligence quality, forming testable hypotheses, selecting the right data sources for each question, mapping evidence to ATT&CK — and understanding the limitations of indicators and intelligence reports.',
        lessonIds: ['l3-12', 'l3-05'],
        lab: lab('L3', 'hunt', ['c2'], 'advanced', 'standard', 'academy-lab:soc301-m2'),
        labTitle: 'Turn an intelligence report into a testable hunt hypothesis',
      },
      {
        id: 'soc301-m3', title: 'Threat Hunting Methodology',
        milestone: 'Completes threat hunting methodology — ready for shift use',
        blurb: 'Hypothesis-driven hunting, behavioral rarity, entity-specific baselines, time-bounded investigations, identifying telemetry gaps — and documenting negative findings so the next hunt starts further ahead.',
        lessonIds: ['l3-01', 'l3-02'],
        lab: lab('L3', 'hunt', ['c2', 'lotl'], 'advanced', 'standard', 'academy-lab:soc301-m3'),
        labTitle: 'Hunt for C2 beaconing no alert ever caught',
      },
      {
        id: 'soc301-m10', title: 'Coverage Mapping and Hunt Mathematics',
        milestone: 'Completes coverage mapping and hunt mathematics — ready for shift use',
        blurb: 'The quantitative layer of hunting: ATT&CK Navigator as a working artifact with honest coverage scoring, gap analysis prioritized by threat data, and the statistics every hunter needs — per-entity baselines, rarity and prevalence, seasonality, and a false-discovery budget you set before the hunt.',
        lessonIds: ['l3-17', 'l3-18'],
        lab: lab('L3', 'hunt', ['discovery'], 'advanced', 'standard', 'academy-lab:soc301-m10'),
        labTitle: 'Score ATT&CK coverage and hunt the gap you find',
      },
      {
        id: 'soc301-m4', title: 'Advanced Endpoint Hunting and Forensics',
        milestone: 'Completes advanced endpoint hunting and forensics — ready for shift use',
        blurb: 'Suspicious process chains, persistence mechanisms, script execution, credential-access indicators and evasion behaviors, then advanced malware analysis and disk-and-memory forensics — with benign-versus-malicious comparisons at every step.',
        lessonIds: ['l3-13', 'l3-04', 'l3-03'],
        lab: lab('L3', 'hunt', ['lotl', 'malware'], 'advanced', 'standard', 'academy-lab:soc301-m4'),
        labTitle: 'Hunt credential access and evasion on a suspect fleet',
      },
      {
        id: 'soc301-m11', title: 'Deep Malware and Forensics Craft',
        milestone: 'Completes deep malware and forensics craft — ready for shift use',
        blurb: 'The senior craft layer: malware config extraction and cluster tracking from sample to campaign, and advanced evtx forensics — record-number math that proves deletion, carving slack space, tamper-resistant forwarding architecture, and timeline gaps as documented findings.',
        lessonIds: ['l3-19', 'l3-20'],
        lab: lab('L3', 'hunt', ['malware'], 'advanced', 'standard', 'academy-lab:soc301-m11'),
        labTitle: 'Cluster a fresh sample against an old campaign and close the loop',
      },
      {
        id: 'soc301-m5', title: 'Identity Abuse and Lateral Movement',
        milestone: 'Completes identity abuse and lateral movement — ready for shift use',
        blurb: 'Suspicious authentication sequences, privilege abuse, lateral movement patterns, identity and endpoint correlation — and the investigation and detection hypotheses each pattern suggests.',
        lessonIds: ['l3-14'],
        lab: lab('L3', 'hunt', ['auth-anomalies', 'lateral'], 'advanced', 'standard', 'academy-lab:soc301-m5'),
        labTitle: 'Hunt identity abuse across the authentication plane',
      },
      {
        id: 'soc301-m6', title: 'Network and C2 Hunting',
        milestone: 'Completes network and c2 hunting — ready for shift use',
        blurb: 'DNS anomalies, beaconing and periodic connections, rare outbound communication, suspicious data transfer — and correlating network evidence with endpoint events to confirm or kill a hypothesis.',
        lessonIds: ['l3-15', 'l3-09'],
        lab: lab('L3', 'hunt', ['c2', 'exfil'], 'expert', 'extended', 'academy-lab:soc301-m6'),
        labTitle: 'Hunt insider data exfiltration over an extended engagement',
      },
      {
        id: 'soc301-m12', title: 'Cloud and Container Hunting',
        milestone: 'Completes cloud and container hunting — ready for shift use',
        blurb: 'Hunting where the control plane replaces the endpoint: Entra ID consent grants and service-principal credential adds, AWS role-assumption chains and unused-region activity, Kubernetes exec and secret enumeration — identity-first hunts that become scheduled detections.',
        lessonIds: ['l3-21'],
        lab: lab('L3', 'hunt', ['cloud'], 'advanced', 'standard', 'academy-lab:soc301-m12'),
        labTitle: 'Hunt identity-first across the Entra and AWS control planes',
      },
      {
        id: 'soc301-m7', title: 'SPL, KQL and Hunt Scripting',
        milestone: 'Completes spl and kql — ready for shift use',
        blurb: 'Query structure and syntax, filtering and time windows, grouping, aggregation and correlation, behavioral hunting queries, query interpretation and optimization — with working, explained examples in both Splunk SPL and Microsoft KQL, and the limitations each language imposes.',
        lessonIds: ['l3-16', 'l3x-script'],
        lab: lab('L3', 'hunt', ['c2'], 'advanced', 'standard', 'academy-lab:soc301-m7'),
        labTitle: 'Write behavioral hunt queries against live simulated telemetry',
      },
      {
        id: 'soc301-m8', title: 'Detection Engineering',
        milestone: 'Completes detection engineering — ready for shift use',
        blurb: 'Translating hypotheses into detection logic, selecting appropriate telemetry, defining detection conditions, severity and alert context, exceptions and expected noise, detection testing and validation — and documenting detection limitations honestly.',
        lessonIds: ['l3-06'],
        lab: lab('L3', 'detection', ['bruteforce'], 'advanced', 'standard', 'academy-lab:soc301-m8'),
        labTitle: 'Engineer a detection from hypothesis to tested rule',
      },
      {
        id: 'soc301-m13', title: 'Detection Analytics Engineering',
        milestone: 'Completes detection analytics engineering — ready for shift use',
        blurb: 'The data engineering that makes hunting possible — pipelines, enrichment, data-quality tests, entity resolution — plus the statistical detection patterns that survive production: stacking, bursts, ratios and baselines with an FP forecast and a canary plan before deploy.',
        lessonIds: ['l3-22', 'l3-23'],
        lab: lab('L3', 'detection', ['lotl'], 'advanced', 'standard', 'academy-lab:soc301-m13'),
        labTitle: 'Ship a statistical detection with an FP forecast and canary week',
      },
      {
        id: 'soc301-m9', title: 'Detection Tuning and Coverage',
        milestone: 'Completes detection tuning and coverage — ready for shift use',
        blurb: 'False-positive investigation, legitimate software deployment and administration noise, rule tuning without hiding malicious behavior, coverage gaps and data-source limitations, purple-team validation principles — and detection maintenance and reporting.',
        lessonIds: ['l3-07', 'l3-10'],
        lab: lab('L3', 'detection', ['dns-network'], 'advanced', 'standard', 'academy-lab:soc301-m9'),
        labTitle: 'Tune a noisy detection rule without losing coverage',
      },
      {
        id: 'soc301-m14', title: 'AI and the Modern Hunt Team',
        milestone: 'Completes ai and the modern hunt team — ready for shift use',
        blurb: 'The honest capability map for LLMs in the SOC: where they genuinely accelerate (queries, summaries, report polish), where they fail (hallucinated event IDs, confident wrong verdicts, prompt-injected logs), the verification pass that catches it, and the governance that keeps a human on every action.',
        lessonIds: ['l3-24'],
        lab: lab('L3', 'hunt', ['multi-stage'], 'advanced', 'quick', 'academy-lab:soc301-m14'),
        labTitle: 'Run an AI-assisted investigation and pass the verification gate',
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
        milestone: 'Completes network architecture and packet fundamentals — ready for shift use',
        blurb: 'Network devices and traffic flow, Ethernet and encapsulation, routing and segmentation, packet headers and network visibility — plus capture points and the evidence limitations every packet analysis inherits.',
        lessonIds: ['net-01'],
        lab: lab('L1', 'guided', ['dns-network'], 'standard', 'quick', 'academy-lab:net401-m1'),
        labTitle: 'Read live network traffic and classify internal vs external connections',
      },
      {
        id: 'net401-m2', title: 'IP Addressing and Routing',
        milestone: 'Completes ip addressing and routing — ready for shift use',
        blurb: 'IPv4 and IPv6, subnetting and CIDR, routing and gateways, private and special-use address ranges — and sequential scanning plus the suspicious connection patterns that break the normal addressing model.',
        lessonIds: ['net-02', 'net-03', 'net-17', 'net-18'],
        lab: lab('L1', 'guided', ['dns-network', 'bruteforce'], 'standard', 'standard', 'academy-lab:net401-m2'),
        labTitle: 'Investigate a scanning pattern using addressing and routing evidence',
      },
      {
        id: 'net401-m3', title: 'Protocol Analysis',
        milestone: 'Completes protocol analysis — ready for shift use',
        blurb: 'TCP and UDP in depth, DNS, HTTP and HTTPS, TLS fundamentals and the limits of encrypted-traffic analysis, SMB and Kerberos on the wire — and the protocol-specific evidence plus common misconceptions that mislead analysts.',
        lessonIds: ['net-04', 'net-05', 'net-06', 'net-13', 'net-14'],
        lab: lab('L2', 'independent', ['dns-network', 'bruteforce'], 'standard', 'standard', 'academy-lab:net401-m3'),
        labTitle: 'Read protocol evidence across DNS, TLS and auth traffic',
      },
      {
        id: 'net401-m10', title: 'Wireless and Remote Edge Monitoring',
        milestone: 'Completes wireless and remote edge monitoring — ready for shift use',
        blurb: 'The edge most SOCs ignore: 802.11 essentials for analysts, rogue AP and evil-twin detection from controller logs, deauth floods, association anomalies, employee hotspots bridging the corporate SSID, and the physical-localization reality of wireless response.',
        lessonIds: ['net-26'],
        lab: lab('L2', 'independent', ['dns-network', 'recon'], 'intermediate', 'standard', 'academy-lab:net401-m10'),
        labTitle: 'Investigate an evil-twin event from wireless controller evidence',
      },
      {
        id: 'net401-m4', title: 'Wireshark and Packet Analysis',
        milestone: 'Completes wireshark and packet analysis — ready for shift use',
        blurb: 'Capture and display filters, packet-by-packet analysis, DNS query and response interpretation, TCP connection behavior, the relevant packet fields and timestamps — and building a defensible sequence of events from a capture.',
        lessonIds: ['net-09'],
        lab: lab('L2', 'independent', ['dns-network'], 'intermediate', 'standard', 'academy-lab:net401-m4'),
        labTitle: 'Work a simulated capture through the full Wireshark workflow',
      },
      {
        id: 'net401-m11', title: 'Active Validation and Packet Craft',
        milestone: 'Completes active validation and packet craft — ready for shift use',
        blurb: 'The purple loop for network content: scapy and hping for crafting test traffic, replicating attack patterns to prove detections fire, validation etiquette (change control, isolated ranges, never production), and the test-pcap assets that become rule CI.',
        lessonIds: ['net-27'],
        lab: lab('L2', 'independent', ['recon'], 'intermediate', 'standard', 'academy-lab:net401-m11'),
        labTitle: 'Craft validation traffic and prove your sensor chain sees it',
      },
      {
        id: 'net401-m5', title: 'DNS and Outbound Traffic Investigations',
        milestone: 'Completes dns and outbound traffic investigations — ready for shift use',
        blurb: 'Suspicious DNS behavior, unusual domains and query patterns, outbound connections and data-transfer indicators — and the false positives plus legitimate application behavior that mimic all of it.',
        lessonIds: ['dnet-02'],
        lab: lab('L2', 'independent', ['dns-network'], 'intermediate', 'standard', 'academy-lab:net401-m5'),
        labTitle: 'Investigate DNS tunneling patterns in outbound traffic',
      },
      {
        id: 'net401-m12', title: 'DNS Visibility and Network Deception',
        milestone: 'Completes dns visibility and network deception — ready for shift use',
        blurb: 'Two sides of modern network defense: the DoH/DoT visibility trade-off and the policy middle path that keeps it honest, and the deception layer — canaries, honeytokens, decoy shares and tripwire subnets — where any touch is signal and false positives are near zero by design.',
        lessonIds: ['net-24', 'net-25'],
        lab: lab('L2', 'independent', ['dns-network'], 'intermediate', 'standard', 'academy-lab:net401-m12'),
        labTitle: 'Hunt a DoH blind spot and tune deception tripwires',
      },
      {
        id: 'net401-m6', title: 'Beaconing and Command-and-Control Traffic',
        milestone: 'Completes beaconing and command-and-control traffic — ready for shift use',
        blurb: 'Periodic connections and jitter, connection duration and byte patterns, C2 investigation hypotheses, network indicators and encrypted traffic — and correlating network evidence with endpoint proof.',
        lessonIds: ['net-11', 'net-10'],
        lab: lab('L2', 'independent', ['c2'], 'intermediate', 'standard', 'academy-lab:net401-m6'),
        labTitle: 'Correlate beaconing traffic with the implant that generated it',
      },
      {
        id: 'net401-m7', title: 'Lateral Movement and Enterprise Protocols',
        milestone: 'Completes lateral movement and enterprise protocols — ready for shift use',
        blurb: 'SMB connections and administrative shares, Kerberos-related traffic, remote administration protocols, lateral movement indicators — and distinguishing legitimate administration from suspicious behavior.',
        lessonIds: ['net-15', 'net-12'],
        lab: lab('L2', 'independent', ['lateral'], 'intermediate', 'standard', 'academy-lab:net401-m7'),
        labTitle: 'Separate admin traffic from lateral movement on the wire',
      },
      {
        id: 'net401-m8', title: 'Network Detection and Visibility',
        milestone: 'Completes network detection and visibility — ready for shift use',
        blurb: 'Network-based detection logic, flow and packet telemetry, capture loss and incomplete evidence, encryption and visibility gaps, zero trust and cloud/container networking — and how to validate network detections.',
        lessonIds: ['net-07', 'net-08', 'net-16', 'net-19'],
        lab: lab('L2', 'independent', ['c2'], 'intermediate', 'standard', 'academy-lab:net401-m8'),
        labTitle: 'Map telemetry coverage and find the blind spots in an investigation',
      },
      {
        id: 'net401-m13', title: 'IDS Rule Craft and Encrypted Traffic Analysis',
        milestone: 'Completes ids rule craft and encrypted traffic analysis — ready for shift use',
        blurb: 'Author the network layer yourself: Suricata rule anatomy, performance and testing discipline, then encrypted traffic analysis — SNI and certificate evidence, JA3/JA4 fingerprints for classifying clients and implants, TLS anomalies worth alerting on, and the ECH visibility cliff.',
        lessonIds: ['net-21', 'net-22'],
        lab: lab('L3', 'hunt', ['c2', 'dns-network'], 'advanced', 'standard', 'academy-lab:net401-m13'),
        labTitle: 'Write an IDS rule and read the encrypted traffic it misses',
      },
      {
        id: 'net401-m14', title: 'Flow Analytics and NDR Operations',
        milestone: 'Completes flow analytics and ndr operations — ready for shift use',
        blurb: 'Run the network detection program at scale: Zeek log families and beacon scoring, long-tail flow hunts over 90 days, and the operational layer — sensor health metrics, drop counters, NTP drift, suppression hygiene, and alert silence treated as a health alarm.',
        lessonIds: ['net-23', 'net-28'],
        lab: lab('L3', 'hunt', ['c2', 'exfil'], 'advanced', 'standard', 'academy-lab:net401-m14'),
        labTitle: 'Run a flow-scale hunt and keep the sensor healthy doing it',
      },
      {
        id: 'net401-m9', title: 'Network Incident Reconstruction',
        milestone: 'Completes network incident reconstruction — ready for shift use',
        blurb: 'Correlating packet and flow records with endpoint and identity logs, reconstructing communication timelines, identifying suspicious stages in an incident — and explaining precisely what the evidence establishes and what remains unknown.',
        lessonIds: ['net-20'],
        lab: lab('L3', 'hunt', ['c2', 'exfil'], 'advanced', 'standard', 'academy-lab:net401-m9'),
        labTitle: 'Reconstruct the CRIMSON TOLL intrusion from the wire outward',
      },
    ],
    capstone: {
      title: 'NET-401 Network Security Certification',
      blurb: 'The NET-401 final: 220 questions (210 knowledge + 10 wire-investigation cases) covering the actual curriculum — packet analysis, protocol behavior, DNS and C2 traffic, lateral movement, detection and visibility, and incident reconstruction. Score at least 70% to pass and earn the Network Security Monitoring Certificate. Grading is enforced on the server — answers are never sent to the browser before you submit.',
      examId: 'wire',
    },
  },

  // ================= CLOUD-401 — Cloud & Identity Security Operations =================
  'CLOUD-401': {
    modules: [
      {
        id: 'cloud401-m1', title: 'The Cloud SOC Model and Identity Evidence',
        milestone: 'Completes the cloud soc model and identity evidence — ready for shift use',
        blurb: 'Shared responsibility and its blind spots, the identity/control/data plane split, why identity replaced the network perimeter — then Entra ID sign-in logs in depth: interactive vs non-interactive vs service-principal flows, the error codes that tell attack from misconfiguration, failure-to-success correlation and the six-field disposition method.',
        lessonIds: ['cloud-01', 'cloud-02'],
        lab: lab('L2', 'guided', ['cloud', 'auth-anomalies'], 'standard', 'standard', 'academy-lab:cloud401-m1'),
        labTitle: 'Triage a cloud sign-in alert through the six-field method',
      },
      {
        id: 'cloud401-m5', title: 'Identity Protection and the Defender Stack',
        milestone: 'Completes identity protection and the defender stack — ready for shift use',
        blurb: 'The deep identity layer: Conditional Access as evidence, Identity Protection risk detections and what each really measures, PIM activation trails, CA policy changes as the silent kill-switch, plus the Defender family map and KQL across the XDR tables.',
        lessonIds: ['cloud-09', 'cloud-10'],
        lab: lab('L2', 'independent', ['cloud', 'auth-anomalies'], 'intermediate', 'standard', 'academy-lab:cloud401-m5'),
        labTitle: 'Investigate a token that outlived its Conditional Access block',
      },
      {
        id: 'cloud401-m2', title: 'OAuth Abuse and Stolen Sessions',
        milestone: 'Completes oauth abuse and stolen sessions — ready for shift use',
        blurb: 'OAuth delegated vs application permissions, illicit consent grants, app registrations as persistence, device-code phishing — then MFA fatigue, AiTM session relays, token replay tells and the containment order that actually kills a stolen session.',
        lessonIds: ['cloud-03', 'cloud-04'],
        lab: lab('L2', 'independent', ['auth-anomalies', 'phishing'], 'intermediate', 'standard', 'academy-lab:cloud401-m2'),
        labTitle: 'Hunt the identity persistence behind a consent-grant incident',
      },
      {
        id: 'cloud401-m3', title: 'M365 Forensics and BEC Investigations',
        milestone: 'Completes m365 forensics and bec investigations — ready for shift use',
        blurb: 'The M365 unified audit log as forensic record: MailItemsAccessed scoping, the BEC persistence set, Purview audit/eDiscovery, and the full BEC playbook.',
        lessonIds: ['cloud-05'],
        lab: lab('L2', 'ir', ['phishing', 'exfil'], 'intermediate', 'full', 'academy-lab:cloud401-m3'),
        labTitle: 'Run a mailbox-compromise case end to end',
      },
      {
        id: 'cloud401-m6', title: 'Azure Control Plane Defense',
        milestone: 'Completes azure control plane defense — ready for shift use',
        blurb: 'The Azure side of the house: Activity Log and ARM operations as forensic records, RBAC role changes and privilege escalation patterns, policy and lock tampering, Defender for Cloud posture versus runtime alerting, and the KQL hunts that watch it all.',
        lessonIds: ['cloud-11', 'cloud-12'],
        lab: lab('L3', 'independent', ['cloud'], 'advanced', 'standard', 'academy-lab:cloud401-m6'),
        labTitle: 'Trace a 03:00 deployment back to a leaked credential',
      },
      {
        id: 'cloud401-m7', title: 'AWS Control Plane and Beyond CloudTrail',
        milestone: 'Completes aws beyond cloudtrail — ready for shift use',
        blurb: 'Where AWS intrusions actually live: data events versus management events (the GetObject blind spot), GuardDuty finding families and honest suppression, assumed-role chains and temporary-credential stealth, the confused deputy problem, and role-jacking containment.',
        lessonIds: ['cloud-06', 'cloud-13', 'cloud-14'],
        lab: lab('L3', 'independent', ['cloud'], 'advanced', 'standard', 'academy-lab:cloud401-m7'),
        labTitle: 'Reconstruct an assumed-role chain from CloudTrail and GuardDuty',
      },
      {
        id: 'cloud401-m8', title: 'Kubernetes and Container Security',
        milestone: 'Completes kubernetes and container security — ready for shift use',
        blurb: 'The container estate as evidence: audit-log verbs and objects, exec spikes, privileged pods and token theft, registry push/pull forensics, image drift and poisoned digests, admission control, SBOM as the response inventory, and capture-fast container forensics.',
        lessonIds: ['cloud-15', 'cloud-16'],
        lab: lab('L3', 'hunt', ['cloud'], 'advanced', 'standard', 'academy-lab:cloud401-m8'),
        labTitle: 'Investigate a poisoned image digest across registry and runtime',
      },
      {
        id: 'cloud401-m9', title: 'CI/CD and Secrets Compromise',
        milestone: 'Completes ci/cd and secrets compromise — ready for shift use',
        blurb: 'The pipeline as crown jewel: workflow injection and pull_request_target traps, secrets in CI and OIDC versus long-lived keys, the evidence sources that reconstruct a pipeline attack, and secrets sprawl — usage anomalies, rotation debt, and the emergency rotation runbook.',
        lessonIds: ['cloud-17', 'cloud-18'],
        lab: lab('L3', 'ir', ['cloud', 'exfil'], 'advanced', 'standard', 'academy-lab:cloud401-m9'),
        labTitle: 'Respond to a pipeline compromise and rotate what it touched',
      },
      {
        id: 'cloud401-m4', title: 'Data Exposure and Hybrid Attack Paths',
        milestone: 'Completes data exposure and hybrid attack paths — ready for shift use',
        blurb: 'Exposure versus exfiltration on cloud storage, the access-log story, shadow-IT SaaS risk and fixes that survive review — then the hybrid bridges: sync-account abuse, Golden SAML forgery signatures, federation-trust audit events and tier-0 hardening of the path between forests.',
        lessonIds: ['cloud-07', 'cloud-08'],
        lab: lab('L3', 'ir', ['cloud', 'exfil'], 'advanced', 'full', 'academy-lab:cloud401-m4'),
        labTitle: 'Scope a hybrid identity compromise across both forests',
      },
    ],
    capstone: {
      title: 'CLOUD-401 Cloud Compromise Capstone',
      blurb: 'A full cloud-incident exercise in the Training Lab: identity-plane compromise, control-plane persistence, data-plane impact and hybrid pivot — investigated end to end with the containment ordering the course taught. Capped by the 220-question CLOUD-401 certification exam (210 knowledge + 10 investigation cases, 70% to pass) for the Cloud and Identity Security Operations Certificate.',
      lab: lab('L3', 'ir', ['cloud', 'auth-anomalies', 'exfil'], 'advanced', 'full', 'academy-lab:cloud401-capstone'),
      examId: 'cloud',
    },
  },

  // ================= DET-401 — Detection Engineering & Threat Content =================
  'DET-401': {
    modules: [
      {
        // v134: the SOC-201→DET-401 bridge module (foundation-difficulty lab)
        id: 'det401-m0', title: 'Bridge into Detection Engineering',
        milestone: 'Completes bridge into detection engineering — ready for shift use',
        blurb: 'The SOC-301 background a detection author needs in one guided pass: behavioural analytics, query shaping and detection fundamentals — the bridge that lets SOC-201 graduates specialise without the full L3 course first.',
        lessonIds: ['det-bridge-01'],
        lab: lab('L2', 'guided', ['scripting'], 'foundation', 'standard', 'academy-lab:det401-m0'),
        labTitle: 'Shape a first detection query through the bridge discipline',
      },
      {
        id: 'det401-m1', title: 'Lifecycle and Telemetry Foundations',
        milestone: 'Completes lifecycle and telemetry foundations — ready for shift use',
        blurb: 'The detection lifecycle as product discipline — specs with named false positives, peer review, shadow weeks, retirement memos — then telemetry first: logging levels, the honest ATT&CK coverage map, data-quality failures and threat-model-driven collection decisions.',
        lessonIds: ['det-01', 'det-02'],
        lab: lab('L2', 'detection', ['scripting', 'persistence'], 'standard', 'standard', 'academy-lab:det401-m1'),
        labTitle: 'Tune a noisy rule through the full lifecycle discipline',
      },
      {
        id: 'det401-m5', title: 'Query Detections and Telemetry Internals',
        milestone: 'Completes query detections and telemetry internals — ready for shift use',
        blurb: 'The two foundations of authored content: SPL and KQL detections with scheduling, entity mapping and two-sided test corpora — and the sensor layer beneath, ETW, Sysmon and eBPF internals, why events go missing, sensor tamper surface, and coverage testing that proves what actually arrives.',
        lessonIds: ['det-09', 'det-10'],
        lab: lab('L2', 'detection', ['scripting', 'persistence'], 'intermediate', 'standard', 'academy-lab:det401-m5'),
        labTitle: 'Author a query detection and prove it with both test corpora',
      },
      {
        id: 'det401-m2', title: 'Sigma Authoring and Detection-as-Code',
        milestone: 'Completes sigma authoring and detection-as-code — ready for shift use',
        blurb: 'Sigma in depth: anatomy, modifiers and their traps, selection logic as behavior modeling, what the format cannot express, and per-backend portability verification — then rules in git: CI tests with positive and negative events, drift control, rollback and scaling the pipeline.',
        lessonIds: ['det-03', 'det-04'],
        lab: lab('L2', 'detection', ['scripting', 'lotl'], 'intermediate', 'standard', 'academy-lab:det401-m2'),
        labTitle: 'Fix a detection rule that silently no-ops in production',
      },
      {
        id: 'det401-m6', title: 'Network and Statistical Content',
        milestone: 'Completes network and statistical content — ready for shift use',
        blurb: 'Two content families every DE owns: Suricata rules and Zeek notices with metadata, pcap-tested CI and honest allowlists — and the four statistical patterns (stacking, bursts, ratios, baselines) with FP forecasting, cold-start handling and intent documented in the rule header.',
        lessonIds: ['det-11', 'det-12'],
        lab: lab('L3', 'detection', ['c2', 'dns-network'], 'advanced', 'standard', 'academy-lab:det401-m6'),
        labTitle: 'Ship a network rule and a statistical rule through the same gates',
      },
      {
        id: 'det401-m7', title: 'Data Engineering for Detections',
        milestone: 'Completes data engineering for detections — ready for shift use',
        blurb: 'The substrate beneath every rule: CIM and ECS normalization and the schema tax, ingest-versus-query enrichment trade-offs, null-rate and coverage monitors as content, and the cost engineering — query efficiency, scheduling math, summary acceleration and the zombie-search kill list.',
        lessonIds: ['det-13', 'det-14'],
        lab: lab('L3', 'detection', ['scripting'], 'advanced', 'standard', 'academy-lab:det401-m7'),
        labTitle: 'Map a new source and cut a costly rule down to size',
      },
      {
        id: 'det401-m3', title: 'YARA and Efficacy Testing',
        milestone: 'Completes yara and efficacy testing — ready for shift use',
        blurb: 'YARA for SOC analysts: structural family rules, module performance gates, benign-corpus testing and maintenance across tooling drift — then proving coverage: atomic technique validation, purple drills that test the whole pipeline, efficacy metrics and canary deception as pipeline health checks.',
        lessonIds: ['det-05', 'det-06'],
        lab: lab('L3', 'detection', ['malware', 'scripting'], 'advanced', 'standard', 'academy-lab:det401-m3'),
        labTitle: 'Validate a detection family against purple-team replays',
      },
      {
        id: 'det401-m4', title: 'Tuning Discipline and Intel-Driven Content',
        milestone: 'Completes tuning discipline and intel-driven content — ready for shift use',
        blurb: 'False positives by root cause, exclusions at the right layer with evidence bars, the exclusion budget and recall-risk protection — then converting intelligence reports into behavioral detections: extraction, prioritization, provenance-labeled generalization and the aging review that keeps intel content alive.',
        lessonIds: ['det-07', 'det-08'],
        lab: lab('L3', 'detection', ['c2', 'exfil'], 'advanced', 'full', 'academy-lab:det401-m4'),
        labTitle: 'Turn a threat report into a tuned, tested detection',
      },
      {
        id: 'det401-m8', title: 'Content Governance at Scale',
        milestone: 'Completes content governance at scale — ready for shift use',
        blurb: 'The program layer: verb_noun naming as automation infrastructure, required metadata and honest ATT&CK tagging, UUIDs and registries as the single source of truth, PR-reviewed versioning, staged rollouts with rollback criteria, and deprecation with evidence — the metrics that prove a detection program.',
        lessonIds: ['det-15', 'det-16'],
        lab: lab('L3', 'detection', ['persistence'], 'advanced', 'quick', 'academy-lab:det401-m8'),
        labTitle: 'Run the registry: deprecate zombie rules with evidence',
      },
    ],
    capstone: {
      title: 'DET-401 Detection Engineering Capstone',
      blurb: 'A detection-engineering exercise in the Training Lab: take a noisy production rule family through the full discipline — spec, exclusions with tests, efficacy measurement and intel-driven extension. Capped by the 220-question DET-401 certification exam (210 knowledge + 10 investigation cases, 70% to pass) for the Detection Engineering Certificate.',
      lab: lab('L3', 'detection', ['scripting', 'persistence', 'c2'], 'advanced', 'full', 'academy-lab:det401-capstone'),
      examId: 'det',
    },
  },

  // ================= CTI-401 — Cyber Threat Intelligence Analyst =================
  'CTI-401': {
    modules: [
      {
        id: 'cti401-m1', title: 'Requirements, Collection and Analysis',
        milestone: 'Completes requirements, collection and analysis — ready for shift use',
        blurb: 'The intelligence lifecycle directed by PIRs, source evaluation on four axes, indicator aging, internal telemetry as the best source — then the analysis craft: F3EAD translated for SOC, Analysis of Competing Hypotheses, estimative language and the bias catalog with named counters.',
        lessonIds: ['cti-01', 'cti-02', 'cti-03'],
        lab: lab('L2', 'guided', ['phishing', 'auth-anomalies'], 'standard', 'standard', 'academy-lab:cti401-m1'),
        labTitle: 'Enrich and assess an alert against competing hypotheses',
      },
      {
        id: 'cti401-m2', title: 'Actors, Attribution and Platforms',
        milestone: 'Completes actors, attribution and platforms — ready for shift use',
        blurb: 'Actor tracking through the vendor-naming maze: cluster merging logic, living profiles with per-field confidence, the activity/tooling/actor label discipline — then attribution\'s evidence classes and forgery mechanics, and the platforms that carry it all: STIX graphs, TAXII transport, MISP sharing and OpenCTI memory.',
        lessonIds: ['cti-04', 'cti-05', 'cti-06'],
        lab: lab('L2', 'independent', ['phishing', 'malware'], 'intermediate', 'standard', 'academy-lab:cti401-m2'),
        labTitle: 'Build an actor-profile-driven enrichment package',
      },
      {
        id: 'cti401-m4', title: 'Technical Intelligence Craft',
        milestone: 'Completes technical intelligence craft — ready for shift use',
        blurb: 'The two engines of technical CTI: malware intelligence — config extraction, cluster hierarchies, family evolution, the naming maze corrected with evidence — and infrastructure intelligence, clustering domains, certs and hosting chains into campaign records that power hunts and blocklists.',
        lessonIds: ['cti-09', 'cti-10'],
        lab: lab('L2', 'independent', ['phishing', 'malware'], 'intermediate', 'standard', 'academy-lab:cti401-m4'),
        labTitle: 'Extract a config and pivot it into a cluster record',
      },
      {
        id: 'cti401-m5', title: 'Criminal Ecosystems and Markets',
        milestone: 'Completes criminal ecosystems and markets — ready for shift use',
        blurb: 'The economy behind the intrusions: RaaS operators, affiliates and initial access brokers; leak sites and extortion trends; the fraud economy of BEC lead lists, stealer-log markets and access sales — collected passively, legally, and turned into defenses and leadership readouts.',
        lessonIds: ['cti-11', 'cti-12'],
        lab: lab('L2', 'independent', ['phishing', 'insider'], 'intermediate', 'standard', 'academy-lab:cti401-m5'),
        labTitle: 'Turn market chatter into defenses and a leadership readout',
      },
      {
        id: 'cti401-m6', title: 'Strategic and Statecraft Intelligence',
        milestone: 'Completes strategic and statecraft intelligence — ready for shift use',
        blurb: 'The layer leadership buys: nation-state actor categories and what doctrine predicts about targeting, sanctions and indictments as free primary source OSINT, strategic warning indicators, attribution evidence classes with confidence language, and products that stay apolitical.',
        lessonIds: ['cti-13'],
        lab: lab('L3', 'hunt', ['recon'], 'advanced', 'quick', 'academy-lab:cti401-m6'),
        labTitle: 'Write a strategic warning with calibrated confidence',
      },
      {
        id: 'cti401-m7', title: 'Collection Operations',
        milestone: 'Completes collection operations — ready for shift use',
        blurb: 'The tradecraft of getting the data: OSINT that stays passive-first, legal and attribute-safe, sock-puppet risk and safe browsing architecture, capture provenance that survives scrutiny — and dark web monitoring with verification discipline, access economics and honest measurement.',
        lessonIds: ['cti-14', 'cti-15'],
        lab: lab('L3', 'hunt', ['phishing', 'c2'], 'advanced', 'standard', 'academy-lab:cti401-m7'),
        labTitle: 'Stand up a safe collection operation on a hostile source',
      },
      {
        id: 'cti401-m3', title: 'Operationalization and Products',
        milestone: 'Completes operationalization and products — ready for shift use',
        blurb: 'Turning intelligence into outcomes: the TaHiTI-style path from report to hunt hypothesis, the three destinations (hunt, detection, watch), the cradle-to-grave artifact chain and the KPIs that prove value — then writing what each audience acts on: tactical bulletins, operational reports, strategic briefs, flash discipline and product retirement.',
        lessonIds: ['cti-07', 'cti-08'],
        lab: lab('L3', 'hunt', ['phishing', 'c2'], 'advanced', 'extended', 'academy-lab:cti401-m3'),
        labTitle: 'Run an intel-driven hunt from hypothesis to disposition',
      },
      {
        id: 'cti401-m8', title: 'Sharing Communities and CTI Value',
        milestone: 'Completes sharing communities and cti value — ready for shift use',
        blurb: 'The relationships and receipts that make CTI sustainable: ISACs and national CERTs, what to share and how to sanitize it, TLP 2.0 routing discipline, reciprocity culture — and the honest value metrics (actioned intel, time saved, decisions changed) that fund the program.',
        lessonIds: ['cti-16'],
        lab: lab('L3', 'independent', ['multi-stage'], 'advanced', 'quick', 'academy-lab:cti401-m8'),
        labTitle: 'Assemble the quarterly value review leadership believes',
      },
    ],
    capstone: {
      title: 'CTI-401 Intelligence Operations Capstone',
      blurb: 'An intelligence-operations exercise in the Training Lab: convert a threat report into routed hypotheses, run the hunt, ship the detection and write the audience-fit products. Capped by the 220-question CTI-401 certification exam (210 knowledge + 10 investigation cases, 70% to pass) for the Cyber Threat Intelligence Analyst Certificate.',
      lab: lab('L3', 'hunt', ['phishing', 'auth-anomalies', 'c2'], 'advanced', 'extended', 'academy-lab:cti401-capstone'),
      examId: 'cti',
    },
  },
}

export function trackExtras(trackCode: string): TrackExtras | undefined {
  return ACADEMY_MODULES[trackCode]
}

// v56 — the 2026 currency modules authored by the upgrade layer slot in last.
// Mutating the record at module-init time keeps every trackExtras() consumer
// (navigator, career deep-links, PDF export) seeing the same complete list.
for (const [code, mod] of Object.entries(UPGRADE_MODULES)) {
  const tx = ACADEMY_MODULES[code]
  if (tx && !tx.modules.some((m) => m.id === mod.id)) {
    // v93: the upgrade-authored modules carry a milestone label too —
    // derived from the module title when the payload did not set one.
    tx.modules = [...tx.modules, { ...mod, milestone: mod.milestone ?? `Completes ${mod.title.toLowerCase()} — ready for shift use` }]
  }
}

// Batch B: content-depth modules append after upgrade modules; the
// sequence layer below then moves every module to its topical
// position so flattened module order equals lesson order.
for (const [code, mods] of Object.entries(DEPTH_MODULES)) {
  const tx = ACADEMY_MODULES[code]
  if (tx) {
    for (const mod of mods) {
      if (!tx.modules.some((m) => m.id === mod.id)) tx.modules = [...tx.modules, mod]
    }
  }
}

/** All module ids across every track (module-assessment quiz ids). */
export function allModuleIds(): string[] {
  return Object.values(ACADEMY_MODULES).flatMap((t) => t.modules.map((m) => m.id))
}

// 2027-01-02 sequence fix: topical module order (depth modules in
// sequence, NET-401 capstone module last, CLOUD-401 grouped by
// provider). Throws at load if module order ever drifts from the
// canonical lesson order in academy-lesson-sequence.ts.
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) {
  tx.modules = sequenceModules(code, tx.modules)
}
