// ============================================================
// BlueTeamDeck SOC Simulator — Certification Prep catalog (v190)
//
// Maps the real-world certification exams the learner listed
// (networking + SOC/blue-team tracks) onto THIS Academy's courses,
// chapters and labs. For every cert:
//   · real blueprint domains (weights verified against public
//     exam-objective pages where available — search-verified
//     2026-12; entries without published weights carry weights: null
//     and are ordered by syllabus position instead)
//   · coverage: which Academy chapters (module ids) teach that
//     domain, and how deep (full / partial / gap)
//   · readinessCheck: which internal exam bank(s) + level power the
//     domain-weighted practice paper (assembled server-side by
//     /api/soc/academy/exam?cert=<code>)
//
// This file is CLIENT-SAFE (no answer data). It powers the Cert Prep
// tab in the Academy view. BlueTeamDeck never claims to BE any of
// these vendors; it teaches the underlying craft and drills the
// blueprint, and the coverage flags stay honest about gaps.
// ============================================================

/** Which internal bank a readiness drill draws from. */
export type ReadinessSource = 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti'

/** How completely this Academy covers a blueprint domain. */
export type CoverageDepth = 'full' | 'partial' | 'gap'

export interface CertDomain {
  /** blueprint domain name as the vendor publishes it */
  name: string
  /** published weight (% of exam); null when the vendor publishes none */
  weight: number | null
  /** chapters (module ids) that teach this domain */
  modules: string[]
  /** honest coverage depth */
  depth: CoverageDepth
  /**
   * v190: the internal bank topics whose questions drill this domain
   * (readiness assembler draws domain-weighted from these — real topic
   * strings from the banks, verified against the bank files).
   */
  topics?: string[]
}

export interface CertExam {
  /** short slug, e.g. 'network-plus' */
  slug: string
  /** display name with exam code, e.g. 'CompTIA Network+ (N10-009)' */
  name: string
  vendor: string
  /** exam format note (question style, practical/24h etc.) */
  format: string
  /** which Academy course tracks this cert draws on (SOC-101/…) */
  tracks: string[]
  /** prerequisite guidance from the vendor's own page, compressed */
  prereq: string
  /** blueprint domains */
  domains: CertDomain[]
  /** internal bank + level that powers the readiness check */
  readiness: { source: ReadinessSource; level: 'L1' | 'L2' | 'L3' | null }
}

export const CERT_EXAMS: CertExam[] = [
  // ---------- Networking track ----------
  {
    slug: 'network-plus',
    name: 'CompTIA Network+ (N10-009)',
    vendor: 'CompTIA',
    format: 'Up to 90 questions, 90 min, multiple-choice + performance-based',
    tracks: ['SOC-101', 'NET-401'],
    prereq: 'Recommended 9–12 months of hands-on networking; no formal prerequisite',
    domains: [
      { name: 'Networking Fundamentals', weight: 23, modules: ['soc101-m2', 'net401-m1', 'net401-m2'], depth: 'full' , topics: ['Packet Fundamentals', 'IP Addressing & Routing', 'IPv6 & Dual-Stack']},
      { name: 'Network Implementations', weight: 20, modules: ['net401-m2', 'net401-m10'], depth: 'full' , topics: ['IP Addressing & Routing', 'Network Architecture & Zero Trust']},
      { name: 'Network Operations', weight: 19, modules: ['net401-m8', 'net401-m14'], depth: 'full' , topics: ['Network Detection & Visibility', 'Flow Analytics & NDR']},
      { name: 'Network Security', weight: 14, modules: ['net401-m2', 'soc101-m9'], depth: 'full' , topics: ['Network Detection & Visibility', 'Network Architecture & Zero Trust']},
      { name: 'Network Troubleshooting', weight: 24, modules: ['net401-m4', 'net401-m11', 'soc101-m5'], depth: 'full' , topics: ['Wireshark & Packet Analysis', 'Packet Crafting & Active Validation']},
    ],
    readiness: { source: 'wire', level: 'L1' },
  },
  {
    slug: 'cwna',
    name: 'CWNP CWNA (CWNA-109)',
    vendor: 'CWNP',
    format: '60 questions, 90 min, multiple-choice',
    tracks: ['SOC-101', 'NET-401'],
    prereq: 'None formal; RF fundamentals recommended',
    domains: [
      { name: 'RF Fundamentals', weight: 15, modules: ['net401-m10'], depth: 'full' , topics: ['Wireless & Remote Access']},
      { name: 'WLAN Hardware & Software', weight: 10, modules: ['net401-m10'], depth: 'full' , topics: ['Wireless & Remote Access']},
      { name: 'Networks, Topologies & 802.11', weight: 20, modules: ['net401-m1', 'net401-m2'], depth: 'full' , topics: ['Packet Fundamentals', 'Network Architecture & Zero Trust']},
      { name: '802.11 MAC Architecture', weight: 15, modules: ['net401-m3'], depth: 'full' , topics: ['Protocol Analysis']},
      { name: 'Security', weight: 15, modules: ['net401-m10', 'soc101-m9'], depth: 'full' , topics: ['Network Detection & Visibility']},
      { name: 'Validation & Troubleshooting', weight: 25, modules: ['net401-m4', 'net401-m11'], depth: 'full' , topics: ['Wireshark & Packet Analysis', 'Packet Crafting & Active Validation']},
    ],
    readiness: { source: 'wire', level: 'L1' },
  },
  {
    slug: 'wireshark-wna',
    name: 'Wireshark Network Analyst (WCNA)',
    vendor: 'Wireshark University / Protocol Analysis Institute',
    format: 'Question exam on protocol analysis and Wireshark operation',
    tracks: ['NET-401'],
    prereq: 'Comfort with TCP/IP; Wireshark basics',
    domains: [
      { name: 'Wireshark functionality', weight: 20, modules: ['net401-m4'], depth: 'full' , topics: ['Wireshark & Packet Analysis']},
      { name: 'Troubleshooting with Wireshark', weight: 15, modules: ['net401-m4', 'net401-m9'], depth: 'full' , topics: ['Wireshark & Packet Analysis', 'Incident Reconstruction']},
      { name: 'Network security analysis', weight: 15, modules: ['net401-m6', 'net401-m13'], depth: 'full' , topics: ['C2 & Beaconing', 'IDS/IPS Rule Craft']},
      { name: 'Protocol decoding', weight: 25, modules: ['net401-m3', 'net401-m5'], depth: 'full' , topics: ['Protocol Analysis', 'DNS & Outbound Traffic']},
      { name: 'Capture & filtering craft', weight: 25, modules: ['net401-m4', 'net401-m11'], depth: 'full' , topics: ['Wireshark & Packet Analysis', 'Packet Crafting & Active Validation']},
    ],
    readiness: { source: 'wire', level: 'L2' },
  },
  {
    slug: 'ccst-networking',
    name: 'Cisco CCST Networking (100-150)',
    vendor: 'Cisco',
    format: '~50 questions, 60 min, MCQ + drag-and-drop',
    tracks: ['SOC-101', 'NET-401'],
    prereq: 'None — entry level; ~80 study hours typical',
    domains: [
      { name: 'Networks & the Internet', weight: null, modules: ['soc101-m2', 'net401-m1'], depth: 'full' , topics: ['Packet Fundamentals', 'Network Architecture & Zero Trust']},
      { name: 'Networking Devices & Cabling', weight: null, modules: ['net401-m2'], depth: 'full' , topics: ['IP Addressing & Routing']},
      { name: 'Addressing & Subnetting', weight: null, modules: ['net401-m2'], depth: 'full' , topics: ['IP Addressing & Routing', 'IPv6 & Dual-Stack']},
      { name: 'Configure & Troubleshoot', weight: null, modules: ['net401-m4', 'soc101-m5'], depth: 'full' , topics: ['Wireshark & Packet Analysis', 'Packet Crafting & Active Validation']},
      { name: 'Security & Monitoring Basics', weight: null, modules: ['net401-m8', 'soc101-m4'], depth: 'full' , topics: ['Network Detection & Visibility']},
    ],
    readiness: { source: 'wire', level: 'L1' },
  },
  {
    slug: 'ccna',
    name: 'Cisco CCNA (200-301)',
    vendor: 'Cisco',
    format: '~100 questions, 120 min',
    tracks: ['SOC-101', 'NET-401'],
    prereq: 'None formal; 1+ year networking exposure recommended',
    domains: [
      { name: 'Network Fundamentals', weight: 20, modules: ['soc101-m2', 'net401-m1'], depth: 'full' , topics: ['Packet Fundamentals', 'IP Addressing & Routing', 'IPv6 & Dual-Stack']},
      { name: 'Network Access', weight: 20, modules: ['net401-m2', 'net401-m10'], depth: 'full' , topics: ['IP Addressing & Routing', 'Network Architecture & Zero Trust']},
      { name: 'IP Connectivity', weight: 25, modules: ['net401-m2', 'net401-m3'], depth: 'full' , topics: ['IP Addressing & Routing', 'Protocol Analysis']},
      { name: 'IP Services', weight: 10, modules: ['net401-m5'], depth: 'full' , topics: ['DNS & Outbound Traffic']},
      { name: 'Security Fundamentals', weight: 15, modules: ['soc101-m9', 'net401-m2'], depth: 'full' , topics: ['Network Detection & Visibility', 'Network Architecture & Zero Trust']},
      { name: 'Automation & Programmability', weight: 10, modules: ['soc101-m11', 'net401-m15'], depth: 'full' , topics: ['Network Detection & Visibility', 'Flow Analytics & NDR']},
    ],
    readiness: { source: 'wire', level: 'L1' },
  },
  {
    slug: 'ccna-automation',
    name: 'Cisco DevNet Associate / CCNA Automation (200-901)',
    vendor: 'Cisco',
    format: '~100 questions, 120 min',
    tracks: ['SOC-101', 'NET-401', 'DET-401', 'CTI-401'],
    prereq: 'Basic networking + Python familiarity',
    domains: [
      { name: 'Software Development & Design', weight: 20, modules: ['soc101-m11'], depth: 'full' , topics: ['Network Detection & Visibility']},
      { name: 'Understanding APIs', weight: 15, modules: ['soc101-m11', 'cti401-m3'], depth: 'full' , topics: ['Network Deception']},
      { name: 'Cisco Platforms (DevNet)', weight: 20, modules: ['net401-m8', 'net401-m14'], depth: 'full' , topics: ['Network Architecture & Zero Trust']},
      { name: 'Network Fundamentals', weight: 15, modules: ['net401-m1', 'net401-m2'], depth: 'full' , topics: ['Packet Fundamentals', 'IP Addressing & Routing']},
      { name: 'Network Programmability', weight: 20, modules: ['det401-m7'], depth: 'full' , topics: ['Network Detection & Visibility', 'Flow Analytics & NDR']},
      { name: 'Automation & testing', weight: 10, modules: ['soc101-m11', 'det401-m7'], depth: 'full' , topics: ['Flow Analytics & NDR']},
    ],
    readiness: { source: 'wire', level: 'L2' },
  },
  {
    slug: 'ccnp-encor',
    name: 'Cisco CCNP Enterprise (350-401 ENCOR)',
    vendor: 'Cisco',
    format: '~100 questions, 120 min',
    tracks: ['SOC-101', 'NET-401', 'CLOUD-401', 'DET-401'],
    prereq: 'CCNA-level knowledge',
    domains: [
      { name: 'Architecture', weight: 15, modules: ['net401-m1', 'net401-m2'], depth: 'full' , topics: ['Network Architecture & Zero Trust']},
      { name: 'Virtualization', weight: 10, modules: ['cloud401-m8'], depth: 'full' , topics: ['Packet Fundamentals']},
      { name: 'Infrastructure', weight: 30, modules: ['net401-m2', 'net401-m3', 'net401-m7'], depth: 'full' , topics: ['IP Addressing & Routing', 'Protocol Analysis', 'Lateral Movement & Enterprise Protocols']},
      { name: 'Network Assurance', weight: 10, modules: ['net401-m8', 'net401-m14'], depth: 'full' , topics: ['Network Detection & Visibility', 'Flow Analytics & NDR']},
      { name: 'Security', weight: 20, modules: ['net401-m2', 'net401-m13'], depth: 'full' , topics: ['Network Detection & Visibility', 'IDS/IPS Rule Craft']},
      { name: 'Automation', weight: 15, modules: ['det401-m7', 'soc101-m11'], depth: 'full' , topics: ['Flow Analytics & NDR', 'Network Detection & Visibility']},
    ],
    readiness: { source: 'wire', level: 'L2' },
  },
  {
    slug: 'ccie-ei',
    name: 'CCIE Enterprise Infrastructure (lab)',
    vendor: 'Cisco',
    format: '8-hour hands-on lab: design, deploy, operate, optimize',
    tracks: ['NET-401', 'DET-401'],
    prereq: 'CCNP-level; years of experience expected',
    domains: [
      { name: 'Design', weight: null, modules: ['net401-m1', 'net401-m2'], depth: 'full' , topics: ['Network Architecture & Zero Trust', 'IP Addressing & Routing']},
      { name: 'Deploy & operate', weight: null, modules: ['net401-m3', 'net401-m7', 'net401-m9'], depth: 'full' , topics: ['Protocol Analysis', 'Lateral Movement & Enterprise Protocols', 'Incident Reconstruction']},
      { name: 'Optimize & troubleshoot', weight: null, modules: ['net401-m4', 'net401-m11', 'net401-m14'], depth: 'full' , topics: ['Wireshark & Packet Analysis', 'Packet Crafting & Active Validation', 'Flow Analytics & NDR']},
      { name: 'Automation & programmability', weight: null, modules: ['det401-m7'], depth: 'full' , topics: ['Network Detection & Visibility', 'Flow Analytics & NDR']},
    ],
    readiness: { source: 'wire', level: 'L3' },
  },
  {
    slug: 'jncia-junos',
    name: 'Juniper JNCIA-Junos (JN0-105)',
    vendor: 'Juniper',
    format: '65 questions, 90 min',
    tracks: ['SOC-101', 'NET-401'],
    prereq: 'None — associate level',
    domains: [
      { name: 'Junos fundamentals', weight: null, modules: ['net401-m1', 'net401-m11'], depth: 'full' , topics: ['Network Architecture & Zero Trust']},
      { name: 'Routing & switching', weight: null, modules: ['net401-m2', 'net401-m3'], depth: 'full' , topics: ['IP Addressing & Routing', 'Protocol Analysis']},
      { name: 'Security fundamentals', weight: null, modules: ['soc101-m9'], depth: 'full' , topics: ['Network Detection & Visibility']},
      { name: 'Automation basics', weight: null, modules: ['soc101-m11'], depth: 'full' , topics: ['Flow Analytics & NDR']},
    ],
    readiness: { source: 'wire', level: 'L1' },
  },
  {
    slug: 'arista-ace-a',
    name: 'Arista ACE-A / ACE-P / ACE-E',
    vendor: 'Arista',
    format: 'Leveled exams: associate → professional → expert (cloud-era networking)',
    tracks: ['NET-401', 'DET-401'],
    prereq: 'ACE-A none; ACE-P/ACE-E progressively deeper',
    domains: [
      { name: 'Cloud-era networking & EOS', weight: null, modules: ['net401-m1', 'net401-m2'], depth: 'full' , topics: ['Network Architecture & Zero Trust', 'Network Architecture & Zero Trust']},
      { name: 'Data-center fabrics', weight: null, modules: ['net401-m2'], depth: 'full' , topics: ['IP Addressing & Routing']},
      { name: 'Automation (CloudVision)', weight: null, modules: ['det401-m7'], depth: 'full' , topics: ['Flow Analytics & NDR']},
      { name: 'Operations & troubleshooting', weight: null, modules: ['net401-m8', 'net401-m14'], depth: 'full' , topics: ['Network Detection & Visibility', 'Flow Analytics & NDR']},
    ],
    readiness: { source: 'wire', level: 'L2' },
  },
  {
    slug: 'aruba-aca',
    name: 'HPE Aruba ACA / ACP tracks',
    vendor: 'HPE Aruba',
    format: 'Multiple exams across switching, mobility, design',
    tracks: ['SOC-101', 'NET-401'],
    prereq: 'ACA none; ACP associate-level knowledge',
    domains: [
      { name: 'WLAN & RF', weight: null, modules: ['net401-m10'], depth: 'full' , topics: ['Wireless & Remote Access']},
      { name: 'Campus switching & routing', weight: null, modules: ['net401-m2', 'net401-m3'], depth: 'full' , topics: ['IP Addressing & Routing', 'Protocol Analysis']},
      { name: 'ClearPass / security', weight: null, modules: ['soc101-m10', 'net401-m2'], depth: 'full' , topics: ['Network Detection & Visibility', 'Network Architecture & Zero Trust']},
      { name: 'Management & assurance', weight: null, modules: ['net401-m8'], depth: 'full' , topics: ['Network Detection & Visibility']},
    ],
    readiness: { source: 'wire', level: 'L1' },
  },
  {
    slug: 'aws-ans-c01',
    name: 'AWS Advanced Networking Specialty (ANS-C01)',
    vendor: 'AWS',
    format: '65 questions, 180 min',
    tracks: ['NET-401', 'CLOUD-401'],
    prereq: 'Associate-level AWS knowledge recommended',
    domains: [
      { name: 'Network Design', weight: 30, modules: ['net401-m1', 'net401-m2', 'cloud401-m1'], depth: 'full' , topics: ['Cloud Operations', 'Hybrid Identity']},
      { name: 'Network Implementation', weight: 26, modules: ['cloud401-m7'], depth: 'full' , topics: ['AWS', 'Azure Control Plane']},
      { name: 'Network Management & Operation', weight: 20, modules: ['cloud401-m7', 'net401-m14'], depth: 'full' , topics: ['AWS Depth', 'Kubernetes & Containers']},
      { name: 'Network Security, Compliance & Governance', weight: 24, modules: ['cloud401-m6', 'net401-m13'], depth: 'full' , topics: ['Identity & Sign-ins', 'OAuth & Consent']},
    ],
    readiness: { source: 'cloud', level: 'L2' },
  },
  {
    slug: 'az-700',
    name: 'Microsoft Azure Network Engineer (AZ-700)',
    vendor: 'Microsoft',
    format: '40–60 questions incl. case studies',
    tracks: ['NET-401', 'CLOUD-401'],
    prereq: 'Azure administration familiarity',
    domains: [
      { name: 'Virtual & hybrid networking', weight: null, modules: ['cloud401-m6'], depth: 'full' , topics: ['Hybrid Identity', 'Cloud Operations']},
      { name: 'Network security & connectivity', weight: null, modules: ['net401-m2', 'cloud401-m5'], depth: 'full' , topics: ['Identity & Sign-ins', 'Conditional Access & PIM']},
      { name: 'Load balancing & application delivery', weight: null, modules: ['net401-m14'], depth: 'full' , topics: ['Kubernetes & Containers']},
      { name: 'Monitor & troubleshoot', weight: null, modules: ['net401-m4', 'cloud401-m3'], depth: 'full' , topics: ['M365 & BEC', 'AWS']},
    ],
    readiness: { source: 'cloud', level: 'L2' },
  },
  {
    slug: 'gcp-network-eng',
    name: 'Google Cloud Network Engineer (PNC)',
    vendor: 'Google Cloud',
    format: 'Multiple-choice + multiple-select, ~2 h',
    tracks: ['NET-401', 'CLOUD-401'],
    prereq: 'GCP networking familiarity',
    domains: [
      { name: 'Designing VPC networks', weight: null, modules: ['cloud401-m7'], depth: 'full' , topics: ['Cloud Operations', 'Data Exposure']},
      { name: 'Hybrid connectivity', weight: null, modules: ['cloud401-m6'], depth: 'full' , topics: ['Hybrid Identity']},
      { name: 'Network security', weight: null, modules: ['cloud401-m6', 'net401-m13'], depth: 'full' , topics: ['Identity & Sign-ins', 'OAuth & Consent']},
      { name: 'Operations & troubleshooting', weight: null, modules: ['cloud401-m7', 'net401-m4'], depth: 'full' , topics: ['AWS Depth', 'Kubernetes & Containers']},
    ],
    readiness: { source: 'cloud', level: 'L2' },
  },
  {
    slug: 'vmware-vcp-nv',
    name: 'VMware VCP-NV (NSX)',
    vendor: 'VMware',
    format: 'VCAP-style proctored exam + required course',
    tracks: ['NET-401', 'CLOUD-401'],
    prereq: 'Required instructor-led course; virtualization experience',
    domains: [
      { name: 'NSX architecture & logical switching', weight: null, modules: ['cloud401-m8'], depth: 'full' , topics: ['Cloud Operations', 'Cloud Operations']},
      { name: 'Routing & security services', weight: null, modules: ['net401-m2', 'net401-m13'], depth: 'full' , topics: ['Azure Control Plane', 'Identity & Sign-ins']},
      { name: 'Operations, monitoring & troubleshooting', weight: null, modules: ['net401-m8'], depth: 'full' , topics: ['AWS Depth', 'Kubernetes & Containers']},
    ],
    readiness: { source: 'cloud', level: 'L2' },
  },
  // ---------- SOC / blue-team track ----------
  {
    slug: 'isc2-cc',
    name: 'ISC2 Certified in Cybersecurity (CC)',
    vendor: 'ISC2',
    format: '100 questions, 120 min',
    tracks: ['SOC-101', 'NET-401'],
    prereq: 'None — entry level',
    domains: [
      { name: 'Security Principles', weight: 26, modules: ['soc101-m9'], depth: 'full' , topics: ['SOC Operations', 'Threat Intel & MITRE']},
      { name: 'Business Continuity & Disaster Recovery', weight: 10, modules: ['soc101-m7'], depth: 'full' , topics: ['Incident Response']},
      { name: 'Access Controls', weight: 22, modules: ['soc101-m10', 'soc101-m1'], depth: 'full' , topics: ['Windows', 'SOC Operations']},
      { name: 'Network Security', weight: 26, modules: ['soc101-m2', 'net401-m2'], depth: 'full' , topics: ['Networking', 'Common Attacks']},
      { name: 'Security Operations', weight: 16, modules: ['soc101-m1', 'soc101-m5'], depth: 'full' , topics: ['SOC Operations', 'Triage Workflow']},
    ],
    readiness: { source: 'easy', level: 'L1' },
  },
  {
    slug: 'google-cybersec-cert',
    name: 'Google Cybersecurity Certificate',
    vendor: 'Google / Coursera',
    format: '8-course program with graded assessments + portfolio',
    tracks: ['SOC-101'],
    prereq: 'None — beginner',
    domains: [
      { name: 'Security fundamentals & risks', weight: null, modules: ['soc101-m9'], depth: 'full' , topics: ['SOC Operations', 'Threat Intel & MITRE']},
      { name: 'Linux & SQL hands-on', weight: null, modules: ['soc101-m3', 'soc101-m11'], depth: 'full' , topics: ['Linux', 'Windows']},
      { name: 'SIEM (Chronicle) & detection', weight: null, modules: ['soc101-m4', 'soc101-m11'], depth: 'full' , topics: ['Logs & SIEM', 'Tools & Enrichment']},
      { name: 'Incident response & playbook', weight: null, modules: ['soc101-m7', 'soc101-m13'], depth: 'full' , topics: ['Incident Response', 'Triage Workflow']},
      { name: 'Python automation', weight: null, modules: ['soc101-m11'], depth: 'full' , topics: ['Tools & Enrichment']},
    ],
    readiness: { source: 'easy', level: 'L1' },
  },
  {
    slug: 'security-plus',
    name: 'CompTIA Security+ (SY0-801)',
    vendor: 'CompTIA',
    format: 'Max 90 questions, 90 min, PBQs + MCQ',
    tracks: ['SOC-101', 'NET-401'],
    prereq: 'None formal; Network+ level helps',
    domains: [
      { name: 'General Security Concepts', weight: 16, modules: ['soc101-m9'], depth: 'full' , topics: ['SOC Operations', 'Threat Intel & MITRE']},
      { name: 'Threats, Vulnerabilities & Attacks', weight: 24, modules: ['soc101-m13', 'soc101-m6'], depth: 'full' , topics: ['Common Attacks', 'Email Security']},
      { name: 'Security Architecture', weight: 19, modules: ['soc101-m10', 'net401-m2', 'soc101-m2'], depth: 'full' , topics: ['Windows', 'Networking']},
      { name: 'Security Operations', weight: 27, modules: ['soc101-m1', 'soc101-m4', 'soc101-m5'], depth: 'full' , topics: ['SOC Operations', 'Triage Workflow']},
      { name: 'Security Program Management', weight: 14, modules: ['soc101-m7'], depth: 'full' , topics: ['Incident Response']},
    ],
    readiness: { source: 'easy', level: 'L1' },
  },
  {
    slug: 'ccst-cybersecurity',
    name: 'Cisco CCST Cybersecurity (100-160)',
    vendor: 'Cisco',
    format: '~50 questions, 60 min',
    tracks: ['SOC-101'],
    prereq: 'None — entry level',
    domains: [
      { name: 'Security Fundamentals', weight: null, modules: ['soc101-m9'], depth: 'full' , topics: ['SOC Operations', 'Threat Intel & MITRE']},
      { name: 'Endpoint & Network Threats', weight: null, modules: ['soc101-m13', 'soc101-m2'], depth: 'full' , topics: ['Common Attacks', 'Networking']},
      { name: 'Monitoring & Response', weight: null, modules: ['soc101-m4', 'soc101-m5', 'soc101-m7'], depth: 'full' , topics: ['Logs & SIEM', 'Triage Workflow', 'Incident Response']},
    ],
    readiness: { source: 'easy', level: 'L1' },
  },
  {
    slug: 'cysa-plus',
    name: 'CompTIA CySA+ (CS0-004)',
    vendor: 'CompTIA',
    format: 'Max 85 questions, 165 min, PBQs + MCQ',
    tracks: ['SOC-101', 'SOC-201', 'SOC-301', 'DET-401'],
    prereq: 'Security+ level; 3–4 years recommended',
    domains: [
      { name: 'Security Operations', weight: 34, modules: ['soc101-m1', 'soc201-m1'], depth: 'full' , topics: ['MITRE ATT&CK', 'Threat Intel']},
      { name: 'Vulnerability Management', weight: 26, modules: ['soc301-m9', 'det401-m4'], depth: 'full' , topics: ['Vulnerability Mgmt']},
      { name: 'Incident Response & Management', weight: 24, modules: ['soc201-m9', 'soc201-m15'], depth: 'full' , topics: ['Containment & IR']},
      { name: 'Reporting & Communication', weight: 16, modules: ['soc101-m5', 'soc201-m12'], depth: 'full' , topics: ['Linux Investigation', 'Windows Deep-Dive']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'ccna-cyberops',
    name: 'Cisco CyberOps Associate (200-201 CBROPS)',
    vendor: 'Cisco',
    format: '~100 questions, 120 min',
    tracks: ['SOC-101', 'SOC-201', 'NET-401'],
    prereq: 'None formal; networking basics',
    domains: [
      { name: 'Security Concepts', weight: 15, modules: ['soc101-m9'], depth: 'full' , topics: ['MITRE ATT&CK', 'Threat Intel']},
      { name: 'Security Monitoring', weight: 20, modules: ['soc101-m4', 'soc101-m11'], depth: 'full' , topics: ['Network Analysis', 'Malware Triage']},
      { name: 'Host-Based Analysis', weight: 20, modules: ['soc101-m3', 'soc201-m2'], depth: 'full' , topics: ['Windows Deep-Dive', 'Linux Investigation']},
      { name: 'Network Intrusion Analysis', weight: 20, modules: ['net401-m6', 'net401-m13'], depth: 'full' , topics: ['Network Analysis']},
      { name: 'Security Policies', weight: 10, modules: ['soc101-m9'], depth: 'full' , topics: ['Threat Intel']},
      { name: 'Digital Forensics', weight: 15, modules: ['soc201-m11'], depth: 'full' , topics: ['Windows Deep-Dive', 'Linux Investigation']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'ecc-csa',
    name: 'EC-Council Certified SOC Analyst (CSA)',
    vendor: 'EC-Council',
    format: '50 questions, 2 h',
    tracks: ['SOC-101', 'SOC-201', 'CTI-401'],
    prereq: 'None formal; SOC fundamentals',
    domains: [
      { name: 'SOC Operations & Management', weight: 20, modules: ['soc101-m1', 'soc101-m7'], depth: 'full' , topics: ['MITRE ATT&CK', 'Threat Intel']},
      { name: 'Cyber Threats, IoCs & Methodology', weight: 20, modules: ['soc101-m13', 'cti401-m4'], depth: 'full' , topics: ['Threat Intel', 'Malware Triage']},
      { name: 'Incident Detection & Triage', weight: 25, modules: ['soc101-m5', 'soc101-m11'], depth: 'full' , topics: ['Network Analysis', 'Cloud Security']},
      { name: 'Incident Response & Playbooks', weight: 25, modules: ['soc101-m7', 'soc201-m9'], depth: 'full' , topics: ['Containment & IR']},
      { name: 'Log Management & SIEM', weight: 10, modules: ['soc101-m4', 'soc101-m11'], depth: 'full' , topics: ['Network Analysis', 'Malware Triage']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'ecc-cnd',
    name: 'EC-Council Certified Network Defender (CND)',
    vendor: 'EC-Council',
    format: '100 questions, 4 h (per current outline)',
    tracks: ['SOC-101', 'SOC-201', 'NET-401'],
    prereq: 'Networking fundamentals',
    domains: [
      { name: 'Network Security Fundamentals', weight: null, modules: ['soc101-m9', 'net401-m2'], depth: 'full' , topics: ['Network Analysis', 'Cloud Security']},
      { name: 'Network Threats & Attacks', weight: null, modules: ['soc101-m13', 'net401-m6'], depth: 'full' , topics: ['Identity Attacks', 'Malware Triage']},
      { name: 'Perimeter & Endpoint Protection', weight: null, modules: ['net401-m13', 'soc101-m4'], depth: 'full' , topics: ['Vulnerability Mgmt', 'Windows Deep-Dive']},
      { name: 'Network Monitoring & Analysis', weight: null, modules: ['net401-m8', 'net401-m14', 'soc101-m11'], depth: 'full' , topics: ['Network Analysis', 'Threat Intel']},
      { name: 'Incident Response & Forensics', weight: null, modules: ['soc101-m7', 'soc201-m11'], depth: 'full' , topics: ['Containment & IR', 'Linux Investigation']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'sc-200',
    name: 'Microsoft SC-200 Security Operations Analyst',
    vendor: 'Microsoft',
    format: '~60 Qs · 100 min · pass 700/1000 · case studies (Oct 2026 study guide)',
    tracks: ['SOC-101', 'SOC-201', 'SOC-301', 'CLOUD-401'],
    prereq: 'Defender XDR, Sentinel, KQL, Purview & Security Copilot',
    domains: [
      { name: 'Manage a security operations environment (40–45%)', weight: 43, modules: ['cloud401-m5', 'soc101-m4'], depth: 'full' , topics: ['Defender & XDR', 'Identity & Sign-ins']},
      { name: 'Respond to security incidents (35–40%)', weight: 38, modules: ['soc201-m9', 'soc201-m15'], depth: 'full' , topics: ['Conditional Access & PIM', 'M365 & BEC']},
      { name: 'Perform threat hunting (20–25%)', weight: 22, modules: ['soc301-m3', 'soc301-m6'], depth: 'full' , topics: ['AWS', 'Azure Control Plane']},
    ],
    readiness: { source: 'cloud', level: 'L2' },
  },
  {
    slug: 'btl1',
    name: 'Centri Blue Team Level 1 (BTL1)',
    vendor: 'Centri (formerly Security Blue Team)',
    format: '24-hour practical IR exam · 24 task Qs · 70% pass (90% gold) · 1 free resit',
    tracks: ['SOC-101', 'SOC-201', 'SOC-301', 'CTI-401'],
    prereq: 'SOC fundamentals · Splunk, Wireshark, Volatility, Autopsy, CyberChef',
    domains: [
      { name: 'Security Fundamentals', weight: null, modules: ['soc101-m9', 'soc101-m1'], depth: 'full' , topics: ['MITRE ATT&CK', 'Threat Intel']},
      { name: 'Phishing Analysis', weight: null, modules: ['soc101-m6', 'soc101-m12'], depth: 'full' , topics: ['Malware Triage', 'Identity Attacks']},
      { name: 'Threat Intelligence', weight: null, modules: ['cti401-m4', 'soc301-m2'], depth: 'full' , topics: ['Threat Intel', 'MITRE ATT&CK']},
      { name: 'Digital Forensics', weight: null, modules: ['soc201-m11', 'soc301-m4'], depth: 'full' , topics: ['Windows Deep-Dive', 'Linux Investigation']},
      { name: 'SIEM (Splunk-focused)', weight: null, modules: ['soc101-m11', 'soc301-m7'], depth: 'full' , topics: ['Network Analysis', 'Malware Triage']},
      { name: 'Incident Response', weight: null, modules: ['soc101-m7', 'soc201-m9'], depth: 'full' , topics: ['Containment & IR']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'btl2',
    name: 'Centri Blue Team Level 2 (BTL2)',
    vendor: 'Centri (formerly Security Blue Team)',
    format: '72-hour practical intrusion exam + hand-marked written report · 70% pass (90% gold)',
    tracks: ['SOC-201', 'SOC-301', 'DET-401'],
    prereq: 'BTL1 / 2–4 yrs · Velociraptor, Chainsaw, RITA, YARA, CALDERA, DeTTECT',
    domains: [
      { name: 'Advanced Investigation', weight: null, modules: ['soc201-m1', 'soc201-m3'], depth: 'full' , topics: ['Threat Hunting', 'Forensics']},
      { name: 'Threat Hunting', weight: null, modules: ['soc301-m3', 'soc301-m10'], depth: 'full' , topics: ['Threat Hunting', 'Behavioral Analytics']},
      { name: 'Forensics & Malware', weight: null, modules: ['soc201-m7', 'soc301-m11'], depth: 'full' , topics: ['Forensics', 'Advanced Malware']},
      { name: 'Detection Engineering', weight: null, modules: ['det401-m2', 'det401-m3'], depth: 'full' , topics: ['Detection Engineering']},
    ],
    readiness: { source: 'hard', level: 'L3' },
  },
  {
    slug: 'thm-sal1',
    name: 'TryHackMe SAL1 / SAL2',
    vendor: 'TryHackMe',
    format: 'SAL1: 24h (80 MCQ 20% + 2 SOC sim scenarios 80% + reports) · SAL2: 72h (12 NCC Group scenarios)',
    tracks: ['SOC-101', 'SOC-201', 'NET-401'],
    prereq: 'SAL1 entry triage; SAL2 L2 cloud/AD/network/endpoint under SLA pressure',
    domains: [
      { name: 'SOC fundamentals & tooling', weight: null, modules: ['soc101-m1', 'soc101-m14'], depth: 'full' , topics: ['MITRE ATT&CK', 'Threat Intel']},
      { name: 'Log analysis & SIEM', weight: null, modules: ['soc101-m3', 'soc101-m11'], depth: 'full' , topics: ['Network Analysis', 'Malware Triage']},
      { name: 'Network traffic analysis', weight: null, modules: ['net401-m4', 'net401-m6'], depth: 'full' , topics: ['Network Analysis']},
      { name: 'DFIR basics', weight: null, modules: ['soc201-m2', 'soc201-m11'], depth: 'full' , topics: ['Windows Deep-Dive', 'Linux Investigation']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'htb-cdsa',
    name: 'HTB Certified Defensive Security Analyst (CDSA)',
    vendor: 'Hack The Box',
    format: '7-day practical (0 MCQs, VPN/Pwnbox) + commercial-grade incident report · 2 attempts',
    tracks: ['SOC-101', 'SOC-201', 'NET-401', 'DET-401'],
    prereq: '100% SOC Analyst path · ELK/Splunk, Zeek, Suricata, Sysmon/ETW, AD',
    domains: [
      { name: 'SOC Operations & analysis', weight: null, modules: ['soc201-m1', 'soc201-m12'], depth: 'full' , topics: ['MITRE ATT&CK', 'Threat Intel']},
      { name: 'Network & endpoint investigation', weight: null, modules: ['soc201-m6', 'net401-m9'], depth: 'full' , topics: ['Network Analysis', 'Windows Deep-Dive']},
      { name: 'Detection & response', weight: null, modules: ['det401-m1', 'soc201-m9'], depth: 'full' , topics: ['Containment & IR', 'Vulnerability Mgmt']},
      { name: 'Reporting', weight: null, modules: ['soc101-m5', 'soc201-m12'], depth: 'full' , topics: ['Linux Investigation', 'Windows Deep-Dive']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'cyberdefenders-ccd',
    name: 'CyberDefenders Certified CyberDefender (CCD)',
    vendor: 'CyberDefenders',
    format: '48-hour practical across DFIR, network, malware',
    tracks: ['SOC-201', 'SOC-301', 'NET-401', 'CTI-401'],
    prereq: 'SOC fundamentals + hands-on lab work',
    domains: [
      { name: 'Network forensics', weight: null, modules: ['net401-m9', 'net401-m4'], depth: 'full' , topics: ['Threat Hunting', 'APT & Campaigns']},
      { name: 'Host & memory forensics', weight: null, modules: ['soc201-m11', 'soc301-m11'], depth: 'full' , topics: ['Forensics', 'Advanced Malware']},
      { name: 'Malware analysis', weight: null, modules: ['soc201-m7', 'soc301-m11'], depth: 'full' , topics: ['Advanced Malware']},
      { name: 'Threat intel & attribution', weight: null, modules: ['cti401-m2', 'cti401-m4'], depth: 'full' , topics: ['APT & Campaigns', 'Threat Hunting']},
      { name: 'Report writing', weight: null, modules: ['soc201-m1', 'soc201-m12'], depth: 'full' , topics: ['Incident Command', 'Insider Threat']},
    ],
    readiness: { source: 'hard', level: 'L3' },
  },
  {
    slug: 'offsec-osda',
    name: 'OffSec OSDA / OSIR',
    vendor: 'OffSec',
    format: '24-hour hands-on labs + 48-hour report window',
    tracks: ['SOC-201', 'SOC-301', 'NET-401'],
    prereq: 'Defensive fundamentals (OSDA); IR experience (OSIR)',
    domains: [
      { name: 'Log & SIEM analysis', weight: null, modules: ['soc201-m12', 'soc301-m7'], depth: 'full' , topics: ['Behavioral Analytics', 'Detection Engineering']},
      { name: 'Network traffic analysis', weight: null, modules: ['net401-m3', 'net401-m6'], depth: 'full' , topics: ['Threat Hunting', 'APT & Campaigns']},
      { name: 'Vulnerability & patch insight', weight: null, modules: ['soc301-m9'], depth: 'full' , topics: ['Detection Engineering', 'Purple Team']},
      { name: 'Incident response', weight: null, modules: ['soc201-m9', 'soc201-m15', 'soc301-m1'], depth: 'full' , topics: ['Incident Command', 'Behavioral Analytics']},
    ],
    readiness: { source: 'hard', level: 'L3' },
  },
  {
    slug: 'ccnp-cybersecurity',
    name: 'Cisco CCNP Cybersecurity (350-201 CBRCOR + 300-215/220)',
    vendor: 'Cisco',
    format: 'Core + concentration exams',
    tracks: ['SOC-201', 'SOC-301'],
    prereq: 'CyberOps Associate level',
    domains: [
      { name: 'Cybersecurity fundamentals (CBRCOR)', weight: null, modules: ['soc201-m1', 'soc301-m1'], depth: 'full' , topics: ['SOC Architecture', 'Behavioral Analytics']},
      { name: 'Incident handling (CBRFIR)', weight: null, modules: ['soc201-m9', 'soc201-m15', 'soc301-m1'], depth: 'full' , topics: ['Incident Command', 'Behavioral Analytics']},
      { name: 'Threat hunting (CBRTHD)', weight: null, modules: ['soc301-m3', 'soc301-m10'], depth: 'full' , topics: ['Threat Hunting', 'Behavioral Analytics']},
    ],
    readiness: { source: 'hard', level: 'L3' },
  },
  {
    slug: 'securityx',
    name: 'CompTIA SecurityX (CAS-005)',
    vendor: 'CompTIA',
    format: 'Max 90 questions, 165 min',
    tracks: ['SOC-201', 'SOC-301', 'DET-401'],
    prereq: 'CASP-level: 10 years IT, 5 years security',
    domains: [
      { name: 'Governance, Risk & Compliance', weight: 20, modules: ['det401-m8', 'soc301-m9'], depth: 'full' , topics: ['SOC Architecture']},
      { name: 'Security Architecture', weight: 27, modules: ['soc301-m1', 'det401-m6'], depth: 'full' , topics: ['SOC Architecture', 'Detection Engineering']},
      { name: 'Security Engineering', weight: 31, modules: ['det401-m5', 'det401-m7'], depth: 'full' , topics: ['Detection Engineering', 'Forensics']},
      { name: 'Operations & Incident Response', weight: 22, modules: ['soc301-m1', 'soc201-m9'], depth: 'full' , topics: ['Incident Command', 'Behavioral Analytics']},
    ],
    readiness: { source: 'hard', level: 'L3' },
  },
  {
    slug: 'gsec',
    name: 'SANS GIAC Security Essentials (GSEC)',
    vendor: 'GIAC / SANS',
    format: 'Proctored, open-book style, ~75–115 questions',
    tracks: ['SOC-101', 'SOC-201', 'NET-401'],
    prereq: 'SEC301/401 course level',
    domains: [
      { name: 'Networking & protocols', weight: null, modules: ['soc101-m2', 'net401-m3'], depth: 'full' , topics: ['Network Analysis', 'Cloud Security']},
      { name: 'Windows & Linux security', weight: null, modules: ['soc101-m3', 'soc201-m4'], depth: 'full' , topics: ['Windows Deep-Dive', 'Linux Investigation']},
      { name: 'Cryptography & PKI', weight: null, modules: ['soc101-m9', 'soc101-m12'], depth: 'full' , topics: ['Identity Attacks']},
      { name: 'Defensive fundamentals', weight: null, modules: ['soc101-m9', 'soc101-m7'], depth: 'full' , topics: ['MITRE ATT&CK', 'Threat Intel']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'gcia',
    name: 'GIAC Certified Intrusion Analyst (GCIA)',
    vendor: 'GIAC / SANS',
    format: 'Proctored, open-book style, ~106 questions',
    tracks: ['NET-401'],
    prereq: 'SEC503 course level (network traffic analysis)',
    domains: [
      { name: 'Advanced analysis techniques', weight: null, modules: ['net401-m13', 'net401-m14'], depth: 'full' , topics: ['IDS/IPS Rule Craft', 'Encrypted Traffic Analysis']},
      { name: 'Application & full-content traffic analysis', weight: null, modules: ['net401-m3', 'net401-m4'], depth: 'full' , topics: ['Protocol Analysis', 'Wireshark & Packet Analysis']},
      { name: 'IDS application & tuning', weight: null, modules: ['net401-m13'], depth: 'full' , topics: ['IDS/IPS Rule Craft']},
      { name: 'Malicious traffic & C2 identification', weight: null, modules: ['net401-m6'], depth: 'full' , topics: ['C2 & Beaconing', 'Lateral Movement & Enterprise Protocols']},
      { name: 'Network flow & behavior analysis', weight: null, modules: ['net401-m14'], depth: 'full' , topics: ['Flow Analytics & NDR']},
    ],
    readiness: { source: 'wire', level: 'L3' },
  },
  {
    slug: 'gcih',
    name: 'GIAC Certified Incident Handler (GCIH)',
    vendor: 'GIAC / SANS',
    format: 'Proctored, open-book style, ~106 questions',
    tracks: ['SOC-101', 'SOC-201', 'NET-401'],
    prereq: 'SEC504 course level',
    domains: [
      { name: 'Incident handling process', weight: null, modules: ['soc101-m7', 'soc201-m9'], depth: 'full' , topics: ['Containment & IR']},
      { name: 'Hacker techniques', weight: null, modules: ['soc101-m13', 'soc101-m8'], depth: 'full' , topics: ['Identity Attacks', 'Malware Triage']},
      { name: 'Recon & scanning analysis', weight: null, modules: ['net401-m11', 'soc101-m2'], depth: 'full' , topics: ['Network Analysis']},
      { name: 'Persistence & backdoors', weight: null, modules: ['soc201-m3', 'soc201-m11'], depth: 'full' , topics: ['Windows Deep-Dive']},
      { name: 'Covering tracks & detection', weight: null, modules: ['soc201-m2'], depth: 'full' , topics: ['Linux Investigation', 'Network Analysis']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'gmon',
    name: 'GIAC Continuous Monitoring & Network Forensics (GMON)',
    vendor: 'GIAC / SANS',
    format: 'Proctored, open-book style',
    tracks: ['NET-401', 'DET-401'],
    prereq: 'MGT414/SEC414 level',
    domains: [
      { name: 'Network traffic & flow monitoring', weight: null, modules: ['net401-m14', 'net401-m8'], depth: 'full' , topics: ['Flow Analytics & NDR', 'Network Detection & Visibility']},
      { name: 'IDS/IPS tuning & operation', weight: null, modules: ['net401-m13', 'det401-m4'], depth: 'full' , topics: ['IDS/IPS Rule Craft', 'Encrypted Traffic Analysis']},
      { name: 'Security architecture monitoring', weight: null, modules: ['det401-m1'], depth: 'full' , topics: ['Network Detection & Visibility', 'Network Architecture & Zero Trust']},
    ],
    readiness: { source: 'wire', level: 'L3' },
  },
  {
    slug: 'gsoc',
    name: 'GIAC Security Operations Center (GSOC)',
    vendor: 'GIAC / SANS',
    format: 'Proctored, open-book style, ~75 questions',
    tracks: ['SOC-101', 'SOC-201', 'SOC-301'],
    prereq: 'SEC507 course level',
    domains: [
      { name: 'SOC strategies & metrics', weight: null, modules: ['soc101-m1', 'soc101-m7'], depth: 'full' , topics: ['MITRE ATT&CK', 'Threat Intel']},
      { name: 'Log & data analytics', weight: null, modules: ['soc101-m11', 'soc301-m7'], depth: 'full' , topics: ['Network Analysis', 'Malware Triage']},
      { name: 'SOC communications & surge', weight: null, modules: ['soc101-m7', 'soc201-m9'], depth: 'full' , topics: ['Containment & IR', 'Threat Intel']},
    ],
    readiness: { source: 'medium', level: 'L2' },
  },
  {
    slug: 'gced',
    name: 'GIAC Certified Enterprise Defender (GCED)',
    vendor: 'GIAC / SANS',
    format: 'Proctored, open-book style',
    tracks: ['SOC-201', 'SOC-301', 'NET-401'],
    prereq: 'SEC530 course level',
    domains: [
      { name: 'Defense-in-depth architecture', weight: null, modules: ['net401-m2', 'soc301-m8'], depth: 'full' , topics: ['SOC Architecture', 'Detection Engineering']},
      { name: 'Endpoint & network hardening', weight: null, modules: ['net401-m8', 'soc301-m4'], depth: 'full' , topics: ['Detection Engineering', 'Purple Team']},
      { name: 'Network traffic forensics', weight: null, modules: ['net401-m4', 'net401-m9'], depth: 'full' , topics: ['Threat Hunting', 'APT & Campaigns']},
      { name: 'IDS/IPS & SIEM ops', weight: null, modules: ['net401-m13', 'soc201-m12'], depth: 'full' , topics: ['Detection Engineering', 'Behavioral Analytics']},
    ],
    readiness: { source: 'hard', level: 'L3' },
  },
  {
    slug: 'gse',
    name: 'GIAC Security Expert (GSE)',
    vendor: 'GIAC / SANS',
    format: 'Two-day hands-on lab + written exam; the capstone credential',
    tracks: ['SOC-301', 'NET-401', 'DET-401'],
    prereq: 'Multiple GIAC certs (GSEC+GCIA+GCIH…) required',
    domains: [
      { name: 'Hands-on lab practicum', weight: null, modules: ['soc301-m1', 'soc301-m4', 'net401-m9'], depth: 'full' , topics: ['Threat Hunting', 'Forensics', 'APT & Campaigns']},
      { name: 'Deep defense craft', weight: null, modules: ['det401-m5', 'soc301-m7'], depth: 'full' , topics: ['Detection Engineering', 'Purple Team']},
    ],
    readiness: { source: 'hard', level: 'L3' },
  },
]

/** Catalog lookup by slug. */
export function certBySlug(slug: string): CertExam | undefined {
  return CERT_EXAMS.find((c) => c.slug === slug)
}

/** All unique module ids referenced by a cert (its study path). */
export function certModuleIds(cert: CertExam): string[] {
  const ids = new Set<string>()
  cert.domains.forEach((d) => d.modules.forEach((m) => ids.add(m)))
  return [...ids]
}

/** Coverage summary of a cert: how many domains are full/partial/gap. */
export function certCoverage(cert: CertExam): { full: number; partial: number; gap: number; total: number } {
  let full = 0, partial = 0, gap = 0
  cert.domains.forEach((d) => {
    if (d.depth === 'full') full++
    else if (d.depth === 'partial') partial++
    else gap++
  })
  return { full, partial, gap, total: cert.domains.length }
}

/** Weighted coverage score (0–1): how much of the blueprint this
 *  Academy teaches fully (1.0) or partially (0.5); gaps count 0.
 *  Weights null → equal share across domains. */
export function certCoverageScore(cert: CertExam): number {
  const w = cert.domains.map((d) => d.weight ?? 100 / cert.domains.length)
  const total = w.reduce((s, x) => s + x, 0)
  const score = cert.domains.reduce((s, d, i) => {
    const v = d.depth === 'full' ? 1 : d.depth === 'partial' ? 0.5 : 0
    return s + (w[i] / total) * v
  }, 0)
  return Math.round(score * 100) / 100
}
