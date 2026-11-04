// ============================================================
// CyberRange SOC — Academy learning-path modules
// TryHackMe-style structure: path → modules → lessons, each
// module closing with a Topic Rewind + rewind quiz and a
// hands-on lab that launches the Training Lab with a preset
// selection (LetsDefend-style theory → simulated investigation).
// Each track ends with a capstone exercise.
// ============================================================

import type { TrainingSelection } from './training/types'

export interface AcademyModule {
  /** also the rewind-quiz id, e.g. 'l1-m1' */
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
  capstone: { title: string; blurb: string; lab: TrainingSelection }
}

const lab = (
  level: TrainingSelection['level'],
  mode: TrainingSelection['mode'],
  categories: string[],
  difficulty: TrainingSelection['difficulty'],
  length: TrainingSelection['length'],
): TrainingSelection => ({ level, mode, categories, difficulty, length, skills: [] })

export const ACADEMY_MODULES: Record<string, TrackExtras> = {
  // ---------------- L1 — SOC-101 Foundations (5 modules) ----------------
  'SOC-101': {
    modules: [
      {
        id: 'l1-m1', title: 'SOC Fundamentals & the Analyst Role',
        blurb: 'What a SOC exists to do, the metrics it is judged on, and how the L1→L2→L3 tier ladder divides the work.',
        lessonIds: ['l1-01', 'l1-02'],
        lab: lab('L1', 'guided', ['phishing'], 'standard', 'quick'),
        labTitle: 'Handle your first real phishing alert in the Training Lab',
      },
      {
        id: 'l1-m2', title: 'Network & Operating System Fundamentals',
        blurb: 'IP addressing, core protocols, what normal traffic looks like, plus the Windows and Linux internals every alert touches.',
        lessonIds: ['l1-03', 'l1-04', 'l1-05', 'l1-06'],
        lab: lab('L1', 'guided', ['dns-network'], 'standard', 'quick'),
        labTitle: 'Investigate suspicious DNS activity on a live endpoint',
      },
      {
        id: 'l1-m3', title: 'Telemetry, SIEM & the Triage Workflow',
        blurb: 'Where logs come from, how the SIEM turns them into detections, and the end-to-end alert triage workflow you will run every shift.',
        lessonIds: ['l1-07', 'l1-08', 'l1-09'],
        lab: lab('L1', 'guided', ['bruteforce'], 'standard', 'standard'),
        labTitle: 'Triage a password-spray alert through the full workflow',
      },
      {
        id: 'l1-m4', title: 'Common Attacks, Email & Enrichment',
        blurb: 'The attacks an L1 sees every week, how to dissect a phishing email, and the lookup toolkit for enriching indicators.',
        lessonIds: ['l1-10', 'l1-11', 'l1-12'],
        lab: lab('L1', 'guided', ['phishing'], 'standard', 'standard'),
        labTitle: 'Dissect a phishing campaign end to end',
      },
      {
        id: 'l1-m5', title: 'Incident Response & Shift Communication',
        blurb: 'The NIST 800-61 lifecycle, writing tickets that L2 can act on, and communicating during a shift handover.',
        lessonIds: ['l1-13', 'l1-14'],
        lab: lab('L1', 'shift', ['bruteforce'], 'standard', 'quick'),
        labTitle: 'Work a short SOC shift and write the handover',
      },
    ],
    capstone: {
      title: 'SOC-101 Capstone — Run the Queue',
      blurb: 'A mixed shift queue of true positives, false positives and benign lookalikes. Prioritize, triage, escalate and document — everything from this path, under exam conditions.',
      lab: lab('L1', 'shift', ['phishing', 'bruteforce', 'dns-network', 'auth-anomalies'], 'intermediate', 'full'),
    },
  },

  // ---------------- L2 — SOC-201 Investigation (4 modules) ----------------
  'SOC-201': {
    modules: [
      {
        id: 'l2-m1', title: 'Endpoint & Network Investigation',
        blurb: 'Sysmon, registry and LOLBins on Windows, Linux/macOS evidence, and full packet / Zeek network analysis — the investigator\u2019s core sources.',
        lessonIds: ['l2-01', 'l2-02', 'l2-03'],
        lab: lab('L2', 'independent', ['malware'], 'intermediate', 'standard'),
        labTitle: 'Investigate a malware execution with no step guidance',
      },
      {
        id: 'l2-m2', title: 'ATT&CK, Threat Intel & Malware Analysis',
        blurb: 'Map behavior to MITRE ATT&CK, run intelligence-driven investigations, and triage malware families from detonation evidence.',
        lessonIds: ['l2-04', 'l2-05', 'l2-06'],
        lab: lab('L2', 'independent', ['dns-network'], 'intermediate', 'standard'),
        labTitle: 'Correlate C2 traffic with intelligence in an open investigation',
      },
      {
        id: 'l2-m3', title: 'Identity, Cloud & Vulnerability Frontiers',
        blurb: 'Kerberos abuse, token and MFA attacks, cloud control-plane monitoring, and how responders consume vulnerability data.',
        lessonIds: ['l2-07', 'l2-08', 'l2-09'],
        lab: lab('L2', 'independent', ['auth-anomalies'], 'intermediate', 'standard'),
        labTitle: 'Scope an identity attack across the authentication plane',
      },
      {
        id: 'l2-m4', title: 'Containment, Eradication & Reporting',
        blurb: 'Choose proportionate containment, drive eradication and recovery, and write incident documentation stakeholders can act on.',
        lessonIds: ['l2-10', 'l2-11'],
        lab: lab('L2', 'ir', ['ransomware'], 'intermediate', 'standard'),
        labTitle: 'Drive a ransomware incident through containment and recovery',
      },
    ],
    capstone: {
      title: 'SOC-201 Capstone — Full Intrusion Investigation',
      blurb: 'A multi-stage intrusion with no step guidance. Correlate alerts across sources, reconstruct the attack chain, scope the compromise and justify every response decision.',
      lab: lab('L2', 'ir', ['multi-stage', 'ransomware'], 'advanced', 'full'),
    },
  },

  // ---------------- L3 — SOC-301 Hunting & Detection Engineering (4 modules) ----------------
  'SOC-301': {
    modules: [
      {
        id: 'l3-m1', title: 'Hunting Methodology & Query Craft',
        blurb: 'The hypothesis → query → triage → feed-forward hunt loop, and the behavioral analytics / advanced queries that power it.',
        lessonIds: ['l3-01', 'l3-02'],
        lab: lab('L3', 'hunt', ['c2', 'lotl'], 'advanced', 'standard'),
        labTitle: 'Hunt for C2 beaconing no alert ever caught',
      },
      {
        id: 'l3-m2', title: 'Forensics & Advanced Malware',
        blurb: 'Disk and memory forensics on compromised hosts, plus advanced malware analysis: packing, injection, and rootkit behavior.',
        lessonIds: ['l3-03', 'l3-04'],
        lab: lab('L3', 'independent', ['malware'], 'advanced', 'standard'),
        labTitle: 'Reconstruct a compromise from forensic artifacts alone',
      },
      {
        id: 'l3-m3', title: 'Adversaries & Detection Engineering',
        blurb: 'Track APT campaigns, engineer precise detections, and validate coverage through adversary emulation and purple teaming.',
        lessonIds: ['l3-05', 'l3-06', 'l3-07'],
        lab: lab('L3', 'detection', ['bruteforce'], 'advanced', 'standard'),
        labTitle: 'Tune a noisy detection rule without losing coverage',
      },
      {
        id: 'l3-m4', title: 'Command, Insider Risk & Architecture',
        blurb: 'Run major incidents as IC, hunt insider data exfiltration, and shape SOC architecture, SOAR and automation strategy.',
        lessonIds: ['l3-08', 'l3-09', 'l3-10'],
        lab: lab('L3', 'hunt', ['exfil'], 'expert', 'extended'),
        labTitle: 'Hunt insider exfiltration over an extended engagement',
      },
    ],
    capstone: {
      title: 'SOC-301 Capstone — Major Incident Command',
      blurb: 'Command a major incident at expert difficulty: incomplete evidence, ambiguous signals, competing priorities. Form hypotheses, direct the investigation, and own the response.',
      lab: lab('L3', 'ir', ['multi-stage'], 'expert', 'extended'),
    },
  },
  // ---------------- NET — Networking Mastery elective (6 modules, mirrors the 6-level curriculum) ----------------
  'NET-401': {
    modules: [
      {
        id: 'net-m1', title: 'Level 1 — Networking Fundamentals',
        blurb: 'How networks carry data at all: packets, the OSI/TCP-IP layer maps, encapsulation, IPv4 addressing, RFC 1918 and the subnetting math every alert silently assumes.',
        lessonIds: ['net-01', 'net-02'],
        lab: lab('L1', 'guided', ['dns-network'], 'standard', 'quick'),
        labTitle: 'Read live network traffic and classify internal vs external connections',
      },
      {
        id: 'net-m2', title: 'Level 2 — Core Networking',
        blurb: 'How packets actually cross networks: switches, ARP and ARP poisoning, VLANs, routing and the default gateway, NAT/PAT join-keys, DHCP leases, and TCP/UDP with the full port landscape.',
        lessonIds: ['net-03', 'net-04'],
        lab: lab('L1', 'guided', ['dns-network', 'bruteforce'], 'standard', 'standard'),
        labTitle: 'Investigate a DNS-linked intrusion using protocol evidence',
      },
      {
        id: 'net-m3', title: 'Level 3 — Protocols & Traffic Analysis',
        blurb: 'The protocols you read as evidence: DNS forensics (tunneling, DGA, DoH), HTTP/TLS metadata, email on the wire (SMTP, SPF/DKIM/DMARC), VPNs and Wi-Fi, and the full Wireshark/pcap workflow.',
        lessonIds: ['net-05', 'net-06', 'net-13', 'net-14', 'net-09'],
        lab: lab('L2', 'independent', ['dns-network', 'bruteforce'], 'standard', 'standard'),
        labTitle: 'Read protocol evidence across DNS, TLS and auth traffic',
      },
      {
        id: 'net-m4', title: 'Level 4 — Enterprise Network Security',
        blurb: 'The defended estate: zones and DMZs, three generations of firewalls, proxies, IDS/IPS/NDR, the full telemetry map, Active Directory on the wire (Kerberos, LDAP, SMB), and zero trust with NAC.',
        lessonIds: ['net-07', 'net-08', 'net-15', 'net-16'],
        lab: lab('L2', 'independent', ['c2'], 'intermediate', 'standard'),
        labTitle: 'Correlate C2 traffic across sources with no step guidance',
      },
      {
        id: 'net-m5', title: 'Level 5 — Advanced & Modern Networking',
        blurb: 'Where networks went next: IPv6 and its dual-stack blind spots, dynamic routing (OSPF/BGP), asymmetric paths and MTU black holes, and cloud/container networking — VPCs, security groups, flow logs, Kubernetes.',
        lessonIds: ['net-17', 'net-18', 'net-19'],
        lab: lab('L2', 'independent', ['exfil', 'dns-network'], 'intermediate', 'standard'),
        labTitle: 'Investigate modern-egress patterns: encrypted DNS and data leaving the estate',
      },
      {
        id: 'net-m6', title: 'Level 6 — Network Attacks & Threat Hunting',
        blurb: 'The analyst endgame: reconnaissance and scanning signatures, C2 beaconing math, exfiltration shapes, lateral movement, tunneling — and the hypothesis-driven hunting workflow with baselines.',
        lessonIds: ['net-10', 'net-11', 'net-12'],
        lab: lab('L3', 'hunt', ['c2', 'exfil'], 'advanced', 'standard'),
        labTitle: 'Hunt beaconing and exfiltration no alert ever caught',
      },
    ],
    capstone: {
      title: 'NET-401 Capstone — Full Wire-Side Investigation',
      blurb: 'A multi-stage intrusion investigated from the network outward: recon, C2 and exfiltration patterns across multiple sources. Form hypotheses, query the evidence, reconstruct the attack chain and defend every conclusion.',
      lab: lab('L3', 'hunt', ['c2', 'exfil', 'dns-network', 'lateral'], 'expert', 'full'),
    },
  },
}

export function trackExtras(trackCode: string): TrackExtras | undefined {
  return ACADEMY_MODULES[trackCode]
}

/** All module ids across every track (rewind-quiz ids). */
export function allModuleIds(): string[] {
  return Object.values(ACADEMY_MODULES).flatMap((t) => t.modules.map((m) => m.id))
}
