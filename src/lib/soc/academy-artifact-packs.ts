// ============================================================
// Batch B — graded artifact packs for VM-like terminal/labs.
// Client-safe datasets + tasks ONLY: no answers, no hints.
// Guide OFF contract: guideOff=true means terminal/lab UI must
// offer zero hints, suggested commands or coaching while a
// pack is being graded; debrief only after submission.
// Batch A terminal/labs mount vm.files as a virtual filesystem
// (list/cat/grep) and submit answers to the server grader in
// academy-artifact-packs-server.ts. All data synthetic:
// .example domains, RFC 5737 IPs, invented hashes/users.
// ============================================================

export interface ArtifactPackFile { path: string; content: string }
export interface ArtifactPackTask {
  id: string
  prompt: string
  answerKind: 'text' | 'number'
  points: number
}
export interface ArtifactPack {
  id: string
  title: string
  trackCode: string
  lessonIds: string[]
  /** Guide OFF: no hints/coaching during graded attempt. */
  guideOff: true
  simulated: true
  vm: { imageLabel: string; tools: string[]; files: ArtifactPackFile[] }
  tasks: ArtifactPackTask[]
}

export const ARTIFACT_PACKS: ArtifactPack[] = [
 {
  "id": "pack-dfir-host",
  "title": "DFIR Host Artefacts: Memory, MFT, USN, EVTX",
  "trackCode": "SOC-301",
  "lessonIds": [
   "d301-01",
   "d301-02",
   "d301-03",
   "d301-06"
  ],
  "guideOff": true,
  "simulated": true,
  "vm": {
   "imageLabel": "BlueTeamDeck artifact VM (simulated filesystem, synthetic data)",
   "tools": [
    "cat",
    "grep",
    "sort",
    "awk"
   ],
   "files": [
    {
     "path": "memory/pslist.txt",
     "content": "PID PPID NAME PATH\n3310 1180 explorer.exe C:\\Windows\\explorer.exe\n4212 1180 svchost.exe C:\\Users\\Public\\svchost.exe\n980 720 svchost.exe C:\\Windows\\System32\\svchost.exe\nregion PID=4212 addr=0x1F0000 protect=RWX backing=none thread_start=0x1F0140\nconn PID=4212 203.0.113.66:443 ESTABLISHED mutex=Global\\Mtx_8841"
    },
    {
     "path": "disk/mft_usn.txt",
     "content": "MFT rec=88412 name=update.exe parent=Downloads deleted=YES size=412KB\nSI_created=2024-03-01T09:00:00Z FN_created=2027-01-01T23:14:02Z\nUSN 23:14:02 FILE_CREATE update.tmp\nUSN 23:14:05 RENAME update.tmp->update.exe\nUSN 23:21:40 FILE_DELETE update.exe"
    },
    {
     "path": "logs/security_gaps.txt",
     "content": "channel=Security last_record=881204 at=23:12:44Z next_record=881261 at=23:31:09Z\nEventID=1102 user=svc-backup2 at=23:30:51Z\nchannel=Sysmon continuous records=412"
    }
   ]
  },
  "tasks": [
   {
    "id": "t1",
    "prompt": "Which PID is the masquerading/injected process? Answer with the PID only.",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t2",
    "prompt": "How many Security records are missing in the gap? Answer with the number only.",
    "answerKind": "number",
    "points": 20
   },
   {
    "id": "t3",
    "prompt": "What mutex name is associated with the injected process?",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t4",
    "prompt": "At what UTC time was update.exe created according to FN timestamps? Use HH:MM:SS.",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t5",
    "prompt": "Which event ID proves the audit log was cleared?",
    "answerKind": "number",
    "points": 20
   }
  ]
 },
 {
  "id": "pack-malware-sample",
  "title": "Malware Sample: Static Traits and Sandbox Config",
  "trackCode": "SOC-301",
  "lessonIds": [
   "d301-04",
   "d301-05"
  ],
  "guideOff": true,
  "simulated": true,
  "vm": {
   "imageLabel": "BlueTeamDeck artifact VM (simulated filesystem, synthetic data)",
   "tools": [
    "cat",
    "grep",
    "strings"
   ],
   "files": [
    {
     "path": "sample/pe_summary.txt",
     "content": "file=invoice_viewer.exe sha256=9f2c41ba size=412KB signer=none\nsections .text entropy=6.1 .rsrc entropy=7.92 entry=.rsrc\nimports LoadLibraryA GetProcAddress VirtualAlloc\nstrings hxxp://cdn-files.example/a Global\\Mtx_8841 %APPDATA%\\upd\\svc.exe"
    },
    {
     "path": "sample/sandbox.txt",
     "content": "process invoice_viewer.exe injects explorer.exe PID=3310\npersistence HKCU\\Run\\UpdSvc=%APPDATA%\\upd\\svc.exe\nnetwork DNS cdn-files.example POST /api/v2/beacon interval=60s jitter=20%\nconfig campaign=FIN-8841 mutex=Global\\Mtx_8841 sleep=60 version=2.4"
    }
   ]
  },
  "tasks": [
   {
    "id": "t1",
    "prompt": "What is the extracted campaign ID?",
    "answerKind": "text",
    "points": 25
   },
   {
    "id": "t2",
    "prompt": "Which process does the sample inject into? Answer with the executable name.",
    "answerKind": "text",
    "points": 25
   },
   {
    "id": "t3",
    "prompt": "What is the beacon interval in seconds? Number only.",
    "answerKind": "number",
    "points": 25
   },
   {
    "id": "t4",
    "prompt": "Which section has entropy 7.92?",
    "answerKind": "text",
    "points": 25
   }
  ]
 },
 {
  "id": "pack-phishing",
  "title": "Phishing Pack: Headers, URL, Attachment, Campaign",
  "trackCode": "SOC-101",
  "lessonIds": [
   "d101-04",
   "d101-05"
  ],
  "guideOff": true,
  "simulated": true,
  "vm": {
   "imageLabel": "BlueTeamDeck artifact VM (simulated filesystem, synthetic data)",
   "tools": [
    "cat",
    "grep"
   ],
   "files": [
    {
     "path": "mail/message.eml",
     "content": "From: \"Payroll Team\" <payroll@corp-payroll.example>\nReply-To: helpdesk@secure-mail.example\nReturn-Path: <bounce@mailer-7.example>\nAuthentication-Results: spf=pass smtp.mailfrom=mailer-7.example; dkim=pass header.d=mailer-7.example; dmarc=fail header.from=corp-payroll.example\nSubject: Action required: verify bank details\nAttachment: Bank_Update.pdf.html type=text/html"
    },
    {
     "path": "mail/campaign.txt",
     "content": "cluster=PH-2027-014 sent=312 delivered=41 clicked=2 submitted=0\nurl=hxxps://payroll-verify.example/login kit=html-form-v3"
    }
   ]
  },
  "tasks": [
   {
    "id": "t1",
    "prompt": "Which authentication check failed alignment? Answer spf, dkim or dmarc.",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t2",
    "prompt": "What is the look-alike From domain?",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t3",
    "prompt": "How many recipients clicked? Number only.",
    "answerKind": "number",
    "points": 20
   },
   {
    "id": "t4",
    "prompt": "What is the true attachment type? Answer with the MIME type.",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t5",
    "prompt": "What is the campaign cluster ID?",
    "answerKind": "text",
    "points": 20
   }
  ]
 },
 {
  "id": "pack-ad-attacks",
  "title": "AD Attack Sequence: Kerberoast, DCSync, ADCS",
  "trackCode": "SOC-201",
  "lessonIds": [
   "d201-01",
   "d201-02",
   "d201-03"
  ],
  "guideOff": true,
  "simulated": true,
  "vm": {
   "imageLabel": "BlueTeamDeck artifact VM (simulated filesystem, synthetic data)",
   "tools": [
    "cat",
    "grep",
    "awk"
   ],
   "files": [
    {
     "path": "ad/events_4769.txt",
     "content": "EventID=4769 Account=j.mensah Service=MSSQLSvc/db-04 TicketEncryptionType=0x17\nsummary distinct_spns=43 window_minutes=4 baseline_encryption=0x12 source=WS-4417"
    },
    {
     "path": "ad/replication.txt",
     "content": "EventID=4662 Account=svc-backup2 Properties=1131f6aa-9c07-11d1-f79f-00c04fc2dcd2 source=WS-9021\nbaseline_replicators=DC-01,DC-02,sync-svc"
    },
    {
     "path": "ad/adcs.txt",
     "content": "EventID=4887 Requester=CORP\\j.mensah Template=UserSmartcardLogon Serial=2A419C07\nSAN=UPN=administrator@corp.example enrollee_supplies_subject=YES approval=NO"
    }
   ]
  },
  "tasks": [
   {
    "id": "t1",
    "prompt": "How many distinct SPNs were requested in the burst? Number only.",
    "answerKind": "number",
    "points": 20
   },
   {
    "id": "t2",
    "prompt": "Which account exercised replication rights?",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t3",
    "prompt": "What serial number must be revoked?",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t4",
    "prompt": "Which account was impersonated by the certificate SAN? Answer with the username.",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t5",
    "prompt": "What ticket encryption type value indicates RC4? Include 0x prefix.",
    "answerKind": "text",
    "points": 20
   }
  ]
 },
 {
  "id": "pack-sc200",
  "title": "SC-200 Case: Sentinel, Defender, Identity Tables",
  "trackCode": "CLOUD-401",
  "lessonIds": [
   "dcloud-01",
   "dcloud-02",
   "dcloud-03",
   "dcloud-04",
   "dcloud-05",
   "dcloud-06"
  ],
  "guideOff": true,
  "simulated": true,
  "vm": {
   "imageLabel": "BlueTeamDeck artifact VM (simulated filesystem, synthetic data)",
   "tools": [
    "cat",
    "grep",
    "awk"
   ],
   "files": [
    {
     "path": "sentinel/ingestion.txt",
     "content": "table=SecurityEvent lag_p95=4m volume_24h=18.4GB\ntable=CommonSecurityLog lag_p95=52m volume_24h=61GB connector=CEF-forwarder status=degraded\ntable=SigninLogs lag_p95=6m volume_24h=0.9GB"
    },
    {
     "path": "xdr/case.txt",
     "content": "incident=XDR-8812 user=j.mensah device=WS-4417\n08:02 EmailEvents delivered=41 08:07 UrlClick action=ClickAllowed threatTypes=Phishing\n08:19 SigninLogs risk=high ip=198.51.100.23 08:26 New-InboxRule forward\n09:12 SecurityEvent 4769 rc4_spns=43 09:16 beacon 203.0.113.66"
    }
   ]
  },
  "tasks": [
   {
    "id": "t1",
    "prompt": "Which table has 52 minute ingestion lag?",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t2",
    "prompt": "How many recipients were delivered the phish? Number only.",
    "answerKind": "number",
    "points": 20
   },
   {
    "id": "t3",
    "prompt": "What device must be isolated?",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t4",
    "prompt": "How many RC4 SPNs were requested? Number only.",
    "answerKind": "number",
    "points": 20
   },
   {
    "id": "t5",
    "prompt": "What is the incident ID?",
    "answerKind": "text",
    "points": 20
   }
  ]
 },
 {
  "id": "pack-cti-products",
  "title": "CTI Products: MISP Event and OpenCTI Graph",
  "trackCode": "CTI-401",
  "lessonIds": [
   "dcti-01",
   "dcti-02"
  ],
  "guideOff": true,
  "simulated": true,
  "vm": {
   "imageLabel": "BlueTeamDeck artifact VM (simulated filesystem, synthetic data)",
   "tools": [
    "cat",
    "grep"
   ],
   "files": [
    {
     "path": "cti/case.txt",
     "content": "campaign=FIN-8841 domains=cdn-files.example,payroll-verify.example ip=203.0.113.66\nsha256=9f2c41ba mutex=Global\\Mtx_8841 sharing=sector-isac tlp=AMBER\nvictim_identifiers_present=hostnames-in-notes"
    },
    {
     "path": "cti/graph.txt",
     "content": "intrusion-set=FIN-8841 uses malware=LoaderX version=2.4\ncampaign targets sector=Finance attack-pattern=T1566.001 confidence=75 marking=TLP:AMBER"
    }
   ]
  },
  "tasks": [
   {
    "id": "t1",
    "prompt": "What TLP marking applies to sharing? Answer like TLP:AMBER.",
    "answerKind": "text",
    "points": 25
   },
   {
    "id": "t2",
    "prompt": "What malware family/version is linked? Answer name and version.",
    "answerKind": "text",
    "points": 25
   },
   {
    "id": "t3",
    "prompt": "What must be removed before sharing? Answer: victim identifiers or indicators.",
    "answerKind": "text",
    "points": 25
   },
   {
    "id": "t4",
    "prompt": "What sector is targeted?",
    "answerKind": "text",
    "points": 25
   }
  ]
 },
 {
  "id": "pack-pcap",
  "title": "PCAP Pack: Beacon, DNS Tunnelling, Exfiltration",
  "trackCode": "NET-401",
  "lessonIds": [
   "dnet-01",
   "dnet-02"
  ],
  "guideOff": true,
  "simulated": true,
  "vm": {
   "imageLabel": "BlueTeamDeck artifact VM (simulated filesystem, synthetic data)",
   "tools": [
    "cat",
    "grep",
    "awk"
   ],
   "files": [
    {
     "path": "pcap/streams.txt",
     "content": "stream=4417 src=10.24.8.51 dst=203.0.113.66:443 sni=cdn-files.example intervals=60,61,59,60,62 payload_bytes=412-438\nstream=4418 dst=10.10.2.10:445 syn=14 synack=0 rst=14"
    },
    {
     "path": "pcap/dns_flow.txt",
     "content": "host=WS-9021 parent=sync-data.example queries_1h=4210 unique_subdomains=4188 avg_label_len=58 txt_pct=92\nflow bytes_out=48MB bytes_in=1.2MB dst=203.0.113.90:443"
    }
   ]
  },
  "tasks": [
   {
    "id": "t1",
    "prompt": "What SNI does the beacon stream use?",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t2",
    "prompt": "How many unique subdomains in one hour? Number only.",
    "answerKind": "number",
    "points": 20
   },
   {
    "id": "t3",
    "prompt": "What parent domain is used for tunnelling?",
    "answerKind": "text",
    "points": 20
   },
   {
    "id": "t4",
    "prompt": "How many MB were uploaded in the flow? Number only.",
    "answerKind": "number",
    "points": 20
   },
   {
    "id": "t5",
    "prompt": "How many SYN-ACKs returned for SMB attempts? Number only.",
    "answerKind": "number",
    "points": 20
   }
  ]
 }
]

export function artifactPackById(id: string): ArtifactPack | undefined {
  return ARTIFACT_PACKS.find((p) => p.id === id)
}

export function artifactPacksForLesson(lessonId: string): ArtifactPack[] {
  return ARTIFACT_PACKS.filter((p) => p.lessonIds.includes(lessonId))
}
