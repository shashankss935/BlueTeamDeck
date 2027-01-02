// ============================================================
// Batch B — Academy content-depth layer (2027-01-02)
// Original lessons closing rating-report gaps: DFIR/malware,
// SC-200 Sentinel/Defender, vuln management, Security+
// foundations, phishing artifacts, AD attack sequence, CTI
// product labs, PCAP depth. Lessons append after the upgrade
// layer; modules append after upgrade modules, so module order
// matches curriculum order exactly (audit invariant).
// Answer-free: knowledge checks live in ./quizzes (server-only).
// 2027-01-02: 8 thin duplicate depth lessons retired (merged into
// core via academy-lesson-sequence.ts); 31 depth lessons remain,
// sequenced topically by that layer instead of appended.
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

/** Append depth lessons to their tracks (the sequence layer then
 *  reorders them topically). Throws on id collision. */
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
   "title": "Security+ Foundations: Crypto and Architecture",
   "blurb": "Cryptography and PKI read as evidence, and Zero Trust architecture and blast radius — placed with the security foundations they extend.",
   "lessonIds": [
    "d101-01",
    "d101-02"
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
   "milestone": "Completes security+ foundations: crypto and architecture \u2014 ready for shift use"
  }
 },
 {
  "track": "SOC-101",
  "module": {
   "id": "soc101-m17",
   "title": "Phishing Artifact Pack: Dissection and Campaign Response",
   "blurb": "Dissect complete phishing artifacts, cluster campaigns and run response — immediately after the email-authentication lessons.",
   "lessonIds": [
    "d101-04",
    "d101-05"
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
   "milestone": "Completes phishing artifact pack: dissection and campaign response \u2014 ready for shift use"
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
   "blurb": "Memory, disk MFT/USN, malware static triage, dynamic config extraction and a combined artifact exercise.",
   "lessonIds": [
    "d301-01",
    "d301-02",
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
   "title": "PCAP Depth: tshark Reconstruction and Flow Timelines",
   "blurb": "tshark session reconstruction and beacon quantification in capture and flow data, right after the Wireshark workflow.",
   "lessonIds": [
    "dnet-01"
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
   "milestone": "Completes pcap depth: tshark reconstruction and flow timelines \u2014 ready for shift use"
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
  "title": "GCP Security Operations: Audit Planes and Service-Account Abuse",
  "blurb": "GCP Admin Activity versus Data Access logging, service-account and IAM-binding abuse, and operations-depth audit of the GCP estate.",
  "lessonIds": [
   "gcpu-01",
   "gcpu-02",
   "cloud-19707"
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
  "labTitle": "Audit the GCP planes: service accounts, bindings and Data Access enrolment",
  "milestone": "Completes gcp security operations \u2014 ready for shift use"
 }
},
{
 "track": "DET-401",
 "module": {
  "id": "det401-m10",
  "title": "Detection Engineering Depth: Code, Telemetry, Efficacy",
  "blurb": "Ship tested detections as code, engineer the data pipeline under them, and prove efficacy with telemetry evidence.",
  "lessonIds": [
   "ddet-01",
   "det-19702",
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
  "title": "Pivoting, Ecosystem and Deception Depth",
  "blurb": "Pivot infrastructure, translate ecosystem intel to controls, and run deception tripwires that prove themselves.",
  "lessonIds": [
   "dcti-04",
   "dcti-05",
   "cti-19701"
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
  "labTitle": "Pivot infrastructure, translate ecosystem intel, grade the deception layer",
  "milestone": "Completes pivoting, ecosystem and deception depth \u2014 ready for shift use"
 }
}
]

/** New navigator modules keyed by track — consumed by academy-modules. */
export const DEPTH_MODULES: Record<string, AcademyModule[]> = {}
for (const { track, module: mod } of DEPTH_MODULE_LIST) {
  ;(DEPTH_MODULES[track] ??= []).push(mod)
}
