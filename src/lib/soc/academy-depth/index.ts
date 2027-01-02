// ============================================================
// Batch B — Academy content-depth layer (2027-01-02)
// Original lessons closing rating-report gaps: DFIR/malware,
// SC-200 Sentinel/Defender, vuln management, Security+
// foundations, phishing artifacts, AD attack sequence, CTI
// product labs, PCAP depth. Lessons append after the upgrade
// layer; modules append after upgrade modules, so module order
// matches curriculum order exactly (audit invariant).
// Answer-free: knowledge checks live in ./quizzes (server-only).
// ============================================================
import type { AcademyModule } from '../academy-modules'
import type { AcademyTrack, TrackLesson } from '../academy-types'
import { DEPTH_SOC101_LESSONS } from './soc-101'
import { DEPTH_SOC201_LESSONS } from './soc-201'
import { DEPTH_SOC301_LESSONS } from './soc-301'
import { DEPTH_NET401_LESSONS } from './net-401'
import { DEPTH_CLOUD401_LESSONS } from './cloud-401'
import { DEPTH_CTI401_LESSONS } from './cti-401'
import {
  DEPTH2_CLOUD401_LESSONS, DEPTH2_CTI401_LESSONS, DEPTH2_DET401_LESSONS, DEPTH2_SOC301_LESSONS,
} from './depth2'

export const DEPTH_LESSONS: Record<string, TrackLesson[]> = {
  'SOC-101': DEPTH_SOC101_LESSONS,
  'SOC-201': DEPTH_SOC201_LESSONS,
  'SOC-301': [...DEPTH_SOC301_LESSONS, ...DEPTH2_SOC301_LESSONS],
  'NET-401': DEPTH_NET401_LESSONS,
  'CLOUD-401': [...DEPTH_CLOUD401_LESSONS, ...DEPTH2_CLOUD401_LESSONS],
  'DET-401': DEPTH2_DET401_LESSONS,
  'CTI-401': [...DEPTH_CTI401_LESSONS, ...DEPTH2_CTI401_LESSONS],
}

export const DEPTH_LESSON_IDS: string[] = Object.values(DEPTH_LESSONS).flatMap((ls) => ls.map((l) => l.id))

/** Append depth lessons to their tracks. Throws on id collision. */
export function applyDepthLessons(tracks: AcademyTrack[]): AcademyTrack[] {
  return tracks.map((t) => {
    const extra = DEPTH_LESSONS[t.code]
    if (!extra) return t
    const known = new Set(t.lessons.map((l) => l.id))
    for (const l of extra) {
      if (known.has(l.id)) throw new Error(`applyDepthLessons(${t.code}): lesson id collision ${l.id}`)
    }
    return { ...t, lessons: [...t.lessons, ...extra] }
  })
}

const DEPTH_MODULE_LIST: Array<{ track: string; module: AcademyModule }> = [
 {
  "track": "SOC-101",
  "module": {
   "id": "soc101-m16",
   "title": "Security+ Foundations: Crypto, Architecture and Governance",
   "blurb": "Cryptography and PKI read as evidence, Zero Trust architecture and blast radius, and the governance/risk/compliance duties behind every ticket.",
   "lessonIds": [
    "d101-01",
    "d101-02",
    "d101-03"
   ],
   "lab": {
    "level": "L1",
    "mode": "guided",
    "categories": [
     "foundations"
    ],
    "difficulty": "standard",
    "length": "standard",
    "skills": [],
    "pathId": "academy-lab:soc101-m16"
   },
   "labTitle": "Classify crypto and architecture evidence like an analyst",
   "milestone": "Completes security+ foundations: crypto, architecture and governance \u2014 ready for shift use"
  }
 },
 {
  "track": "SOC-101",
  "module": {
   "id": "soc101-m17",
   "title": "Phishing Artifact Pack and Vulnerability Language",
   "blurb": "Dissect complete phishing artifacts, cluster campaigns and run response, then read CVE/CVSS/exposure language for prioritisation.",
   "lessonIds": [
    "d101-04",
    "d101-05",
    "d101-06"
   ],
   "lab": {
    "level": "L1",
    "mode": "guided",
    "categories": [
     "phishing"
    ],
    "difficulty": "standard",
    "length": "standard",
    "skills": [],
    "pathId": "academy-lab:soc101-m17"
   },
   "labTitle": "Dissect the phishing artifact pack and scope the campaign",
   "milestone": "Completes phishing artifact pack and vulnerability language \u2014 ready for shift use"
  }
 },
 {
  "track": "SOC-201",
  "module": {
   "id": "soc201-m18",
   "title": "Active Directory Attack Detection Sequence",
   "blurb": "Kerberoasting, DCSync and delegation abuse, and ADCS ESC paths \u2014 detection evidence, scoping and recovery in sequence.",
   "lessonIds": [
    "d201-01",
    "d201-02",
    "d201-03"
   ],
   "lab": {
    "level": "L2",
    "mode": "independent",
    "categories": [
     "auth-anomalies"
    ],
    "difficulty": "advanced",
    "length": "standard",
    "skills": [],
    "pathId": "academy-lab:soc201-m18"
   },
   "labTitle": "Hunt the AD attack sequence from ticket burst to certificate abuse",
   "milestone": "Completes active directory attack detection sequence \u2014 ready for shift use"
  }
 },
 {
  "track": "SOC-201",
  "module": {
   "id": "soc201-m19",
   "title": "Vulnerability Management: Prioritisation and SBOM",
   "blurb": "CVSS plus EPSS plus known-exploited plus exposure tiering, scanner operations, SBOM and dependency/container scanning.",
   "lessonIds": [
    "d201-04",
    "d201-05"
   ],
   "lab": {
    "level": "L2",
    "mode": "independent",
    "categories": [
     "exfil"
    ],
    "difficulty": "intermediate",
    "length": "standard",
    "skills": [],
    "pathId": "academy-lab:soc201-m19"
   },
   "labTitle": "Tier a vulnerability queue and trace a component through SBOM",
   "milestone": "Completes vulnerability management: prioritisation and sbom \u2014 ready for shift use"
  }
 },
 {
  "track": "SOC-301",
  "module": {
   "id": "soc301-m16",
   "title": "DFIR and Malware Analysis Depth",
   "blurb": "Memory, disk MFT/USN, evtx forensics, malware static triage, dynamic config extraction and a combined artifact exercise.",
   "lessonIds": [
    "d301-01",
    "d301-02",
    "d301-03",
    "d301-04",
    "d301-05",
    "d301-06"
   ],
   "lab": {
    "level": "L3",
    "mode": "hunt",
    "categories": [
     "malware"
    ],
    "difficulty": "advanced",
    "length": "extended",
    "skills": [],
    "pathId": "academy-lab:soc301-m16"
   },
   "labTitle": "Work one host across memory, disk, logs and malware config",
   "milestone": "Completes dfir and malware analysis depth \u2014 ready for shift use"
  }
 },
 {
  "track": "CLOUD-401",
  "module": {
   "id": "cloud401-m11",
   "title": "SC-200 Track: Sentinel and Defender Operations",
   "blurb": "Sentinel ingestion and tiers, analytics/automation/workbooks, Defender XDR/Endpoint/Office/Identity, KQL table hunting and a case exercise.",
   "lessonIds": [
    "dcloud-01",
    "dcloud-02",
    "dcloud-03",
    "dcloud-04",
    "dcloud-05",
    "dcloud-06"
   ],
   "lab": {
    "level": "L3",
    "mode": "independent",
    "categories": [
     "cloud",
     "auth-anomalies"
    ],
    "difficulty": "advanced",
    "length": "extended",
    "skills": [],
    "pathId": "academy-lab:cloud401-m11"
   },
   "labTitle": "Run the SC-200 case across Sentinel and Defender planes",
   "milestone": "Completes sc-200 track: sentinel and defender operations \u2014 ready for shift use"
  }
 },
 {
  "track": "NET-401",
  "module": {
   "id": "net401-m16",
   "title": "PCAP Depth: Reconstruction, Tunnelling and Exfiltration",
   "blurb": "tshark session reconstruction, beacon quantification, DNS tunnelling and TLS exfiltration patterns in capture and flow data.",
   "lessonIds": [
    "dnet-01",
    "dnet-02"
   ],
   "lab": {
    "level": "L2",
    "mode": "independent",
    "categories": [
     "dns-network",
     "c2"
    ],
    "difficulty": "advanced",
    "length": "standard",
    "skills": [],
    "pathId": "academy-lab:net401-m16"
   },
   "labTitle": "Reconstruct beacon and tunnelling evidence from capture summaries",
   "milestone": "Completes pcap depth: reconstruction, tunnelling and exfiltration \u2014 ready for shift use"
  }
 },
 {
  "track": "CTI-401",
  "module": {
   "id": "cti401-m10",
   "title": "CTI Product Labs: MISP and OpenCTI",
   "blurb": "Hands-on product workflows: MISP events/sharing and OpenCTI knowledge graph, confidence, decay and audience-fit products.",
   "lessonIds": [
    "dcti-01",
    "dcti-02"
   ],
   "lab": {
    "level": "L2",
    "mode": "independent",
    "categories": [
     "phishing",
     "malware"
    ],
    "difficulty": "intermediate",
    "length": "standard",
    "skills": [],
    "pathId": "academy-lab:cti401-m10"
   },
   "labTitle": "Build the MISP event and OpenCTI graph for one campaign",
   "milestone": "Completes cti product labs: misp and opencti \u2014 ready for shift use"
  }
 },
{
 "track": "SOC-301",
 "module": {
  "id": "soc301-m17",
  "title": "Hunt, Ransomware and Linux DFIR Depth",
  "blurb": "Engineer a hunt, timeline ransomware, enumerate Linux persistence.",
  "lessonIds": [
   "d301-07",
   "d301-08",
   "d301-09"
  ],
  "lab": {
   "level": "L3",
   "mode": "hunt",
   "categories": [
    "malware"
   ],
   "difficulty": "advanced",
   "length": "extended",
   "skills": [],
   "pathId": "academy-lab:soc301-m17"
  },
  "labTitle": "Engineer a hunt, timeline ransomware, enumerate Linux persistence",
  "milestone": "Completes hunt, ransomware and linux dfir depth \u2014 ready for shift use"
 }
},
{
 "track": "CLOUD-401",
 "module": {
  "id": "cloud401-m12",
  "title": "Identity, AWS and Container IR Depth",
  "blurb": "Revoke replayed sessions, sweep IAM persistence, contain container escape.",
  "lessonIds": [
   "dcloud-07",
   "dcloud-08",
   "dcloud-09"
  ],
  "lab": {
   "level": "L3",
   "mode": "independent",
   "categories": [
    "cloud",
    "auth-anomalies"
   ],
   "difficulty": "advanced",
   "length": "extended",
   "skills": [],
   "pathId": "academy-lab:cloud401-m12"
  },
  "labTitle": "Revoke replayed sessions, sweep IAM persistence, contain container escape",
  "milestone": "Completes identity, aws and container ir depth \u2014 ready for shift use"
 }
},
{
 "track": "DET-401",
 "module": {
  "id": "det401-m10",
  "title": "Detection Engineering Depth: Code, Telemetry, Efficacy",
  "blurb": "Ship tested detections with telemetry and efficacy evidence.",
  "lessonIds": [
   "ddet-01",
   "ddet-02",
   "ddet-03"
  ],
  "lab": {
   "level": "L3",
   "mode": "independent",
   "categories": [
    "malware"
   ],
   "difficulty": "advanced",
   "length": "extended",
   "skills": [],
   "pathId": "academy-lab:det401-m10"
  },
  "labTitle": "Ship tested detections with telemetry and efficacy evidence",
  "milestone": "Completes detection engineering depth \u2014 ready for shift use"
 }
},
{
 "track": "CTI-401",
 "module": {
  "id": "cti401-m11",
  "title": "Analysis, Pivoting and Ecosystem Depth",
  "blurb": "Run ACH, pivot infrastructure, translate ecosystem intel to controls.",
  "lessonIds": [
   "dcti-03",
   "dcti-04",
   "dcti-05"
  ],
  "lab": {
   "level": "L2",
   "mode": "independent",
   "categories": [
    "phishing",
    "malware"
   ],
   "difficulty": "advanced",
   "length": "standard",
   "skills": [],
   "pathId": "academy-lab:cti401-m11"
  },
  "labTitle": "Run ACH, pivot infrastructure, translate ecosystem intel to controls",
  "milestone": "Completes analysis, pivoting and ecosystem depth \u2014 ready for shift use"
 }
}
]

/** New navigator modules keyed by track — consumed by academy-modules. */
export const DEPTH_MODULES: Record<string, AcademyModule[]> = {}
for (const { track, module: mod } of DEPTH_MODULE_LIST) {
  ;(DEPTH_MODULES[track] ??= []).push(mod)
}
