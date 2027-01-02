// Batch B content-depth lessons for SOC-301 — original synthetic training content.
import type { TrackLesson } from '../academy-types'

export const DEPTH_SOC301_LESSONS: TrackLesson[] = [
 {
  "id": "d301-01",
  "title": "Memory Forensics: Processes, Injection and Hidden Code",
  "mins": 26,
  "sections": [
   {
    "h": "Order of volatility",
    "md": "Capture memory before shutdown or reboot destroys it, when legal and operational constraints allow: live connections, encryption keys, fileless payloads and injected code exist only there. Record capture tool, time, operator, hash of the image, and system clock offset. A memory image without provenance is an anecdote; with hash and notes it is evidence."
   },
   {
    "h": "Process triage",
    "md": "List processes with PID, parent, path, command line, start time and signer where available. Hunt anomalies: system process names in user paths, Office spawning script interpreters, services with no binary on disk, duplicate critical processes with wrong parents (a second lsass or svchost outside the expected tree). Cross-check against EDR process history; memory may reveal processes already exited or hidden from live listing via rootkit techniques."
   },
   {
    "h": "Injection evidence",
    "md": "Injected code shows as executable memory regions not backed by a file on disk, threads starting in unbacked regions, and hollowed processes whose image section was replaced. Analyst workflow: flag process, dump suspect regions, hash and scan extracted code, extract strings and config, and correlate with network connections owned by that PID. Benign packers and JIT runtimes also create unbacked executable memory \u2014 context and extracted content decide."
   },
   {
    "h": "Network and artefact extraction",
    "md": "Memory retains connection tables, DNS cache remnants, command lines, environment variables, clipboard and sometimes credential material. Extract connection-to-process mapping to attribute C2 to the injected host process rather than the benign name it hides inside. Handle credential material under strict evidence rules: note presence, protect the image, rotate affected secrets."
   },
   {
    "h": "Reporting memory findings",
    "md": "State tool and plugin versions, image hash, findings with PID and offsets, and what memory cannot prove (full timeline, deleted files, pre-capture activity). Pair memory with disk and log evidence before attribution claims. In the artifact exercise you will triage a synthetic process/memory listing and defend each flag."
   }
  ],
  "tips": [
   "Hash the image immediately",
   "Compare process trees to baseline",
   "Dump regions, do not just list them",
   "Rotate secrets memory may expose"
  ],
  "objectives": [
   "Decide when memory capture precedes disk imaging",
   "Triage process lists against parentage, path and signer baselines",
   "Recognise injection indicators: hollowed, unbacked executable regions",
   "Extract network and command-line evidence from memory artifacts",
   "Document capture integrity and tool provenance"
  ],
  "worked": {
   "scenario": "EDR sees beaconing from a process named svchost; disk scan is clean.",
   "steps": [
    {
     "action": "Memory capture",
     "detail": "Image taken before isolation reboot; hash and clock offset recorded."
    },
    {
     "action": "Process triage",
     "detail": "PID 4212 runs from Public folder with unbacked RWX region and the C2 connection."
    },
    {
     "action": "Extraction",
     "detail": "Region dumped, strings reveal config and mutex; hash shared for fleet hunt."
    }
   ],
   "verdict": "Fileless injected payload confirmed; response expands to credential rotation and fleet memory hunt for the mutex."
  },
  "mistakes": [
   "Rebooting before capture and losing fileless evidence",
   "Flagging every unbacked region without content context",
   "Reporting PID findings without image hash or tool provenance"
  ],
  "practice": {
   "guided": "Triage the artifact-pack process listing: flag, justify, and list next extraction steps.",
   "challenge": "Decide capture order for an encrypted, powered-on laptop with live C2."
  },
  "takeaway": "Memory answers what was running and hiding; capture it before it evaporates. That habit is what separates a defensible verdict from a guess.",
  "intro": "Memory holds what disk never wrote: injected code, decrypted payloads, live connections and credentials in use. This lesson builds a repeatable memory-triage workflow and the artifact exercise that tests it.",
  "prereqs": [],
  "baseline": [
   {
    "context": "svchost parent/path",
    "normal": "System32, services parent, signed",
    "suspicious": "User-writable path, Office parent",
    "note": "Check signer and command line"
   },
   {
    "context": "Executable regions",
    "normal": "Backed by image files",
    "suspicious": "RWX unbacked region with thread start",
    "note": "JIT/packers need content review"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Listing alone does not identify the payload family; dump and analyse regions."
   }
  ],
  "evidence": [
   {
    "label": "Synthetic memory process listing (artifact pack)",
    "source": "Memory triage export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "forensic",
    "content": "PID=4212 PPID=1180 Name=svchost.exe Path=C:\\Users\\Public\\svchost.exe Cmd=\"svchost.exe -k netsvcs\"\nPID=4212 region=0x1F0000 size=64KB protect=PAGE_EXECUTE_READWRITE backing=none thread_start=0x1F0140\nPID=4212 conn=203.0.113.66:443 state=ESTABLISHED\nPID=980 PPID=720 Name=svchost.exe Path=C:\\Windows\\System32\\svchost.exe signer=Microsoft",
    "proves": "Wrong-path svchost with unbacked executable memory and external connection indicates injection or masquerading.",
    "doesNotProve": "Listing alone does not identify the payload family; dump and analyse regions."
   }
  ],
  "interview": [
   "What evidence exists only in memory?",
   "How do you separate JIT noise from injection?",
   "What provenance does a memory image need?"
  ],
  "refs": [
   {
    "label": "NIST SP 800-86 \u2014 Forensic techniques",
    "note": "Collection order and handling"
   },
   {
    "label": "Volatility 3 documentation",
    "note": "Plugin workflow concepts"
   }
  ],
  "summary": {
   "keyPoints": [
    "Volatility order: memory before reboot",
    "Wrong path plus wrong parent plus unbacked RWX is a flag stack",
    "Attribute connections to PID, not process name",
    "Hash and provenance make memory evidence"
   ],
   "next": "Next, disk artifacts: MFT, USN journal and timeline reconstruction."
  }
 },
 {
  "id": "d301-02",
  "title": "Disk Forensics: MFT, USN Journal and Deleted Files",
  "mins": 26,
  "sections": [
   {
    "h": "MFT essentials",
    "md": "Every NTFS file has an MFT record: name, parent reference, size, and two timestamp sets \u2014 $STANDARD_INFORMATION (shown by Explorer, easily altered) and $FILE_NAME (updated by the filesystem, harder to fake consistently). Small files may be resident inside the record itself. Deleted files keep records until reused, preserving names, sizes and times for timeline work."
   },
   {
    "h": "USN journal as sequence",
    "md": "The Update Sequence Number journal logs file changes with reason codes: file create, data overwrite, rename old/new name, delete, security change. It is a rolling journal, so retention is bounded, but within its window it sequences operations precisely: download, rename to executable, execute-adjacent writes, delete \u2014 the classic dropper story told by the filesystem itself."
   },
   {
    "h": "Timestomping detection",
    "md": "Attackers backdate $STANDARD_INFORMATION to blend with system files. Tells: $FILE_NAME timestamps newer than $STANDARD_INFORMATION, creation time after modification, timestamps with zeroed sub-second precision unlike neighbours, or MFT record sequence inconsistent with claimed age. Compare against USN entries and neighbouring records before accusing; some installers preserve old timestamps legitimately."
   },
   {
    "h": "Deleted and carved evidence",
    "md": "Deletion marks records free and clusters unallocated; content survives until overwritten. Carving recovers file fragments by signature without names or times \u2014 useful content, weak attribution. State recovery method honestly: MFT-resident, unallocated carve, shadow copy, or journal-only metadata each carry different confidence."
   },
   {
    "h": "Timeline construction",
    "md": "Merge MFT, USN, prefetch, Amcache, event logs and browser history into one UTC timeline with source per row. Gaps are findings too: journal wrap, cleared logs, or clock changes. The artifact exercise gives you MFT/USN rows to sequence and a timestomp to catch."
   }
  ],
  "tips": [
   "Always compare $SI and $FN",
   "Sequence with USN reasons",
   "State recovery method and confidence",
   "Merge sources into one UTC timeline"
  ],
  "objectives": [
   "Read MFT records: timestamps, resident data, deleted flags",
   "Use USN journal reasons to sequence file operations",
   "Detect timestomping via timestamp inconsistencies",
   "Recover deleted-file metadata and carve expectations",
   "Build a defensible file-activity timeline"
  ],
  "worked": {
   "scenario": "A deleted update.exe is suspected in a night-time intrusion.",
   "steps": [
    {
     "action": "MFT read",
     "detail": "Record survives deletion; $FN times place creation at 23:14, $SI claims 2024."
    },
    {
     "action": "USN sequence",
     "detail": "Create as .tmp, rename to .exe, delete seven minutes later."
    },
    {
     "action": "Execution corroboration",
     "detail": "Prefetch and Amcache confirm run at 23:15 with matching hash."
    }
   ],
   "verdict": "Timestomped dropper executed and self-deleted; timeline stands on three independent artifacts."
  },
  "mistakes": [
   "Trusting Explorer timestamps without $FN comparison",
   "Claiming execution from MFT presence alone",
   "Ignoring USN retention limits when stating gaps"
  ],
  "practice": {
   "guided": "Sequence the artifact-pack MFT/USN rows and identify the timestomp evidence.",
   "challenge": "Explain confidence differences: resident, carved, journal-only."
  },
  "takeaway": "Filesystem receipts outlive the files; read both timestamp sets and the journal. That habit is what separates a defensible verdict from a guess.",
  "intro": "NTFS keeps receipts. The Master File Table and USN change journal reconstruct file creation, renaming, deletion and timestomping long after the files themselves are gone.",
  "prereqs": [
   "d301-01"
  ],
  "baseline": [
   {
    "context": "Timestamp sets",
    "normal": "$SI and $FN broadly agree",
    "suspicious": "$SI years older than $FN",
    "note": "Check installer timestamp preservation"
   },
   {
    "context": "USN sequence",
    "normal": "Create, write, close",
    "suspicious": "Create, rename to exe, delete in minutes",
    "note": "Correlate download source"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Metadata does not prove execution; correlate prefetch/Amcache/EDR."
   }
  ],
  "evidence": [
   {
    "label": "MFT and USN extract for a dropped executable",
    "source": "Disk forensic export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "forensic",
    "content": "MFT rec=88412 name=update.exe parent=Downloads deleted=YES size=412KB\n$SI created=2024-03-01T09:00:00Z modified=2024-03-01T09:00:00Z\n$FN created=2027-01-01T23:14:02Z modified=2027-01-01T23:14:02Z\nUSN 23:14:02 FILE_CREATE update.tmp; 23:14:05 RENAME update.tmp->update.exe; 23:21:40 FILE_DELETE update.exe",
    "proves": "Backdated standard timestamps contradict filename timestamps and USN sequence: timestomping after a drop-rename-delete cycle.",
    "doesNotProve": "Metadata does not prove execution; correlate prefetch/Amcache/EDR."
   }
  ],
  "interview": [
   "$SI versus $FN: which is easier to forge?",
   "What USN reason sequence tells a dropper story?",
   "Why is carved content weak attribution?"
  ],
  "refs": [
   {
    "label": "NTFS documentation and forensic references",
    "note": "MFT and USN structures"
   },
   {
    "label": "SANS DFIR artifact references",
    "note": "Timeline source selection"
   }
  ],
  "summary": {
   "keyPoints": [
    "MFT remembers deleted files until records reuse",
    "USN reasons sequence operations precisely",
    "Timestamp-set disagreement exposes timestomping",
    "Execution needs corroboration beyond presence"
   ],
   "next": "Next, event-log forensics: evtx structure, gaps and carving."
  }
 },
 {
  "id": "d301-03",
  "title": "Event Log Forensics: EVTX Gaps, Clearing and Carving",
  "mins": 24,
  "sections": [
   {
    "h": "EVTX structure",
    "md": "Each channel (Security, System, Sysmon/Operational) is an evtx file of chunks containing records with sequential record IDs, timestamps, provider and event ID. Forwarding to a SIEM creates the second copy attackers cannot reach from the host. Local-only logging means host compromise can rewrite history; forwarded logging turns clearing into a detectable event instead of an erasure."
   },
   {
    "h": "Gap arithmetic",
    "md": "Record IDs increment per channel. A jump from 881204 to 881260 with a time gap means missing records \u2014 deletion, rollover, service stop or forwarding loss. Distinguish causes: check log size/rollover policy, Event Log service events, forwarding health, and clock changes. Arithmetic proves absence; context assigns cause. Document expected versus observed ranges in the report."
   },
   {
    "h": "Clearing events",
    "md": "Security 1102 (audit log cleared) and System 104 (log cleared) record who cleared which channel \u2014 when the clearing itself is logged and forwarded. Attackers clear after actions, so hunt the window before the clear in forwarded data and other channels they forgot (Sysmon, PowerShell, Task Scheduler, Defender). A cleared log on a suspect host is evidence of intent, not a dead end."
   },
   {
    "h": "Carving and slack",
    "md": "Deleted evtx chunks linger in unallocated space and file slack until overwritten. Carving tools recover records by signature and validate CRCs, often restoring the exact pre-clear window. Recovered records need integrity notes: source offset, CRC validity, and whether timestamps align with forwarded copies. Partial recovery still beats speculation."
   },
   {
    "h": "Architecture answer",
    "md": "Forward everything security-relevant off-host in near-real time, alert on clearing and forwarding stoppage, protect the collector, and monitor record-ID continuity at ingestion. The best evtx forensics is boring: the copy the attacker never touched. Exercise: given record ranges and a clear event, bound the missing window."
   }
  ],
  "tips": [
   "Monitor record continuity at ingestion",
   "Hunt surviving channels first",
   "Carve before concluding loss",
   "Alert on 1102 and forwarding stops"
  ],
  "objectives": [
   "Explain evtx channels, record IDs and provider structure",
   "Prove log gaps from record-ID discontinuities",
   "Interpret 1102/104 clearing events in context",
   "Carve evtx records from unallocated space and slack",
   "Design forwarding so local clearing cannot erase history"
  ],
  "worked": {
   "scenario": "An intruder clears Security logs after credential theft. Evidence is synthetic training data.",
   "steps": [
    {
     "action": "Gap proof",
     "detail": "Record jump bounds 56 missing records between 23:12 and 23:31."
    },
    {
     "action": "Surviving channels",
     "detail": "Sysmon process and network records cover the window; PowerShell logs add commands."
    },
    {
     "action": "Carving",
     "detail": "Unallocated evtx chunks recover 41 of 56 records with valid CRCs."
    }
   ],
   "verdict": "Clearing failed as erasure: forwarded Sysmon plus carved records reconstruct the window, and 1102 attributes the act."
  },
  "mistakes": [
   "Treating cleared logs as end of investigation",
   "Calling every record gap attacker deletion without rollover checks",
   "Relying on local logs with no forwarding"
  ],
  "practice": {
   "guided": "Bound the missing window from the artifact-pack record ranges and list surviving sources.",
   "challenge": "Design forwarding and gap alerting for a 500-host estate. Defend the verdict with evidence."
  },
  "takeaway": "Logs attackers clear locally should already exist somewhere they cannot reach. That habit is what separates a defensible verdict from a guess.",
  "intro": "Event logs are both evidence and target. This lesson reads evtx structure, proves deletion from record arithmetic, and recovers what clearing tried to erase.",
  "prereqs": [
   "d301-02"
  ],
  "baseline": [
   {
    "context": "Record continuity",
    "normal": "Sequential IDs, steady forwarding",
    "suspicious": "ID jump plus 1102 clear event",
    "note": "Check rollover and service health first"
   },
   {
    "context": "Channel coverage",
    "normal": "Security plus Sysmon forwarded",
    "suspicious": "Security only, local retention",
    "note": "Forward before incident, not after"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Gap arithmetic does not reveal missing record contents; carve or use other channels."
   }
  ],
  "evidence": [
   {
    "label": "Security channel record discontinuity",
    "source": "SIEM ingestion audit (SIMULATED training data) \u2014 synthetic training data",
    "kind": "winevent",
    "content": "host=WS-9021 channel=Security last_forwarded_record=881204 at 23:12:44Z\nnext_forwarded_record=881261 at 23:31:09Z gap=56 records\nEventID=1102 user=svc-backup2 channel=Security at 23:30:51Z (forwarded)\nSysmon channel continuous through window, 412 records",
    "proves": "Fifty-six Security records missing around a logged clear, while Sysmon survived.",
    "doesNotProve": "Gap arithmetic does not reveal missing record contents; carve or use other channels."
   }
  ],
  "interview": [
   "What does record-ID arithmetic prove and not prove?",
   "1102 versus 104: which channels?",
   "Why does forwarding change clearing from erasure to evidence?"
  ],
  "refs": [
   {
    "label": "Microsoft Windows Event Log documentation",
    "note": "Channels and clearing events"
   },
   {
    "label": "DFIR evtx carving references",
    "note": "Chunk structure and recovery"
   }
  ],
  "summary": {
   "keyPoints": [
    "Sequential record IDs make deletion measurable",
    "Clearing events attribute the erasure attempt",
    "Other channels and carving recover windows",
    "Forwarding is the architectural fix"
   ],
   "next": "Next, malware analysis workflow: static triage first."
  }
 },
 {
  "id": "d301-04",
  "title": "Malware Static Triage: PE Structure, Strings and Imports",
  "mins": 24,
  "sections": [
   {
    "h": "PE anatomy",
    "md": "A Windows PE declares sections (.text code, .rdata constants, .data, .rsrc resources), entry point, subsystem and compile timestamp (forgeable). Anomalies: entry point in a writable section, tiny .text with huge overlay, section names mimicking system binaries, mismatched claimed versus actual type. Structure alone rarely convicts, but it directs every next question."
   },
   {
    "h": "Imports as capability",
    "md": "The import address table lists DLL functions the sample expects to call: VirtualAllocEx plus WriteProcessMemory plus CreateRemoteThread suggests injection; WinINet/WinHTTP suggests network; CryptEncrypt suggests ransomware or protected config. Packed samples import almost nothing beyond LoadLibrary/GetProcAddress, resolving the rest at runtime \u2014 sparse imports plus high entropy is itself the finding."
   },
   {
    "h": "Strings discipline",
    "md": "Extract ASCII and UTF-16 strings, then filter noise: URLs, domains, IP literals, file paths, registry keys, mutex names, user-agent strings, error messages and PDB paths revealing build environment. Strings can be planted or encrypted; absence in a packed sample means little. Record strings as leads for hunting, defanged, with offsets where tooling provides them."
   },
   {
    "h": "Entropy and packing",
    "md": "Shannon entropy near 8.0 in a section suggests compression or encryption; legitimate installers and protectors also pack. Combine entropy with section permissions (RWX), sparse imports and signer status. Unpacking belongs in dynamic analysis; static triage labels the sample packed, preserves hash and metadata, and routes it correctly instead of guessing family from a filename."
   },
   {
    "h": "Static verdict limits",
    "md": "Static analysis cannot prove runtime behaviour, config values encrypted with environment keys, or server-side payloads. State confidence: capability indicated, not observed. Pair with sandbox/dynamic results and fleet prevalence before family attribution. Exercise: triage the artifact-pack PE summary and defend routing."
   }
  ],
  "tips": [
   "Hash and preserve before analysis",
   "Read sections with entropy together",
   "Defang extracted indicators",
   "State indicated versus observed"
  ],
  "objectives": [
   "Read PE headers, sections and entry point anomalies",
   "Interpret import tables as capability claims",
   "Mine strings for URLs, paths, mutexes and config clues",
   "Use entropy and section sizes to spot packing",
   "Decide detonation, escalation or benign closure from static evidence"
  ],
  "worked": {
   "scenario": "A finance user receives invoice_viewer.exe; gateway held it for analysis.",
   "steps": [
    {
     "action": "Structure",
     "detail": "Entry point in high-entropy resource section, unsigned, fresh compile time."
    },
    {
     "action": "Capability",
     "detail": "Resolver-only imports plus VirtualAlloc fit an unpacking loader."
    },
    {
     "action": "Leads",
     "detail": "Mutex, staging path and URL extracted for fleet hunt before detonation."
    }
   ],
   "verdict": "Routed as probable loader: sandbox detonation ordered, indicators hunted fleet-wide same hour."
  },
  "mistakes": [
   "Attributing family from filename or one string",
   "Calling high entropy proof of malice in installers",
   "Opening samples outside isolated analysis"
  ],
  "practice": {
   "guided": "Triage the artifact-pack PE summary into capability claims and routing decision.",
   "challenge": "Separate planted-string risk from corroborated indicators. Defend the verdict with evidence."
  },
  "takeaway": "Static triage routes samples intelligently and harvests hunt leads before anything runs. That habit is what separates a defensible verdict from a guess.",
  "intro": "Static triage answers what a sample claims to be before it runs: structure, imports, strings, entropy and signer. Done well, it routes samples and often convicts without detonation.",
  "prereqs": [
   "d301-03"
  ],
  "baseline": [
   {
    "context": "Imports",
    "normal": "Rich capability-matching import table",
    "suspicious": "Three resolver imports only",
    "note": "Packed samples hide capabilities"
   },
   {
    "context": "Entropy",
    "normal": "Code sections mid-range",
    "suspicious": "Resource section near 8.0",
    "note": "Installers also compress; use context"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Static traits do not prove payload behaviour; detonate safely."
   }
  ],
  "evidence": [
   {
    "label": "PE static summary for a suspect sample",
    "source": "Static triage tool output (SIMULATED training data) \u2014 synthetic training data",
    "kind": "forensic",
    "content": "file=invoice_viewer.exe sha256=9f2c\u2026a41b size=412KB signer=none compile=2027-01-01\nsections: .text 18KB entropy=6.1, .rsrc 380KB entropy=7.92, entry in .rsrc\nimports: LoadLibraryA, GetProcAddress, VirtualAlloc (only 3)\nstrings: hxxp://cdn-files.example/a, Global\\Mtx_8841, %APPDATA%\\upd\\svc.exe",
    "proves": "Packed resource section, sparse imports and entry in resources indicate a loader.",
    "doesNotProve": "Static traits do not prove payload behaviour; detonate safely."
   }
  ],
  "interview": [
   "Which import trio suggests injection?",
   "Why do packed samples import almost nothing?",
   "What can static triage never prove?"
  ],
  "refs": [
   {
    "label": "Microsoft PE format documentation",
    "note": "Headers, sections and imports"
   },
   {
    "label": "MITRE ATT&CK T1027 \u2014 Obfuscated Files",
    "note": "Packing and encoding techniques"
   }
  ],
  "summary": {
   "keyPoints": [
    "Structure directs questions; imports claim capability",
    "Sparse imports plus high entropy signals packing",
    "Strings are leads needing corroboration",
    "Static confidence is indicated, not observed"
   ],
   "next": "Next, dynamic analysis and config extraction."
  }
 },
 {
  "id": "d301-05",
  "title": "Dynamic Analysis and Malware Config Extraction",
  "mins": 26,
  "sections": [
   {
    "h": "Safe detonation design",
    "md": "Isolated VM, no production credentials or shares, snapshot before run, simulated internet services (DNS, HTTP) to elicit C2 without real contact, and monitoring of process, file, registry and network. Decide run duration and triggers: some samples sleep, check mouse movement, or require reboot persistence to activate. Record environment because behaviour is environment-dependent evidence."
   },
   {
    "h": "Reading behaviour",
    "md": "Follow the process tree first: initial sample, injected hosts, child interpreters. Then persistence (Run keys, services, tasks), defence impairment, credential access attempts, and network: DNS queries, HTTP paths, TLS SNI, beacon interval and jitter. Compare against static claims \u2014 imports promised injection, dynamic shows target process and timing."
   },
   {
    "h": "Config extraction",
    "md": "Modern malware carries config: C2 domains/IPs, ports, campaign or botnet ID, mutex, sleep interval, encryption keys, version. Extraction routes: strings after unpacking, memory dump of the injected process, debugger breakpoints on decryption routines, or known family config parsers. Config is the highest-value output: it clusters samples, enables C2 blocking and decryption of captured traffic."
   },
   {
    "h": "Clustering beyond hash",
    "md": "Hashes change per build; config, mutex patterns, protocol quirks, PDB paths and infrastructure persist. Cluster records link samples to campaigns and actor tooling with confidence labels. A new sample sharing campaign ID and C2 path template with last quarter intrusion is the same operation until proven otherwise."
   },
   {
    "h": "From sandbox to SOC",
    "md": "Convert findings into: indicators with expiry, behavioural detections (process plus persistence plus network pattern), YARA rules on extracted payloads, and hunt queries for mutex/config artefacts. Feed config C2 into blocking and retrospective search \u2014 who talked to this infrastructure before detonation day is the real scope question."
   }
  ],
  "tips": [
   "Snapshot before every run",
   "Dump memory of injected hosts",
   "Expire indicators, keep behaviour rules",
   "Cluster by config, not hash"
  ],
  "objectives": [
   "Design a safe detonation: isolation, snapshots, fake services",
   "Read behaviour reports: process tree, file, registry, network",
   "Extract config: C2, campaign ID, mutex, sleep and keys",
   "Cluster samples by config and infrastructure, not hash alone",
   "Convert dynamic findings into detections and hunts"
  ],
  "worked": {
   "scenario": "The packed loader from static triage is detonated in isolation.",
   "steps": [
    {
     "action": "Behaviour",
     "detail": "Injects explorer, writes Run-key persistence, beacons every 60 seconds."
    },
    {
     "action": "Config",
     "detail": "Memory dump yields campaign FIN-8841, mutex and C2 path template."
    },
    {
     "action": "Retro-hunt",
     "detail": "Proxy search finds two hosts beaconing to the C2 pattern last week."
    }
   ],
   "verdict": "Campaign scope expands beyond the reported sample; config-driven detection and blocking deployed."
  },
  "mistakes": [
   "Detonating with real network or credentials reachable",
   "Reporting hash only, ignoring config clustering value",
   "Forgetting retrospective hunt for C2 contact"
  ],
  "practice": {
   "guided": "Extract config fields from the artifact-pack report and design cluster keys.",
   "challenge": "Write behavioural detection from process, persistence and beacon pattern."
  },
  "takeaway": "Detonate for config and behaviour, then hunt backwards with both. That habit is what separates a defensible verdict from a guess.",
  "intro": "Running a sample safely reveals what static triage only suspects: dropped files, persistence, C2 protocol and the config that clusters a campaign. This lesson runs the sandbox workflow like an analyst, not a spectator.",
  "prereqs": [
   "d301-04"
  ],
  "baseline": [
   {
    "context": "Beacon pattern",
    "normal": "Regular interval with jitter, small POSTs",
    "suspicious": "Human browsing bursts, varied paths",
    "note": "Measure interval distribution"
   },
   {
    "context": "Persistence",
    "normal": "Run key to user-writable path",
    "suspicious": "Signed updater in Program Files",
    "note": "Check signer and prevalence"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Sandbox behaviour may differ on real hosts with different triggers."
   }
  ],
  "evidence": [
   {
    "label": "Sandbox behaviour and extracted config summary",
    "source": "Detonation report (SIMULATED training data) \u2014 synthetic training data",
    "kind": "forensic",
    "content": "process: invoice_viewer.exe -> injects explorer.exe (PID 3310)\npersistence: HKCU\\Run\\UpdSvc = %APPDATA%\\upd\\svc.exe\nnetwork: DNS cdn-files.example, POST /api/v2/beacon every 60s jitter 20%\nconfig: campaign=FIN-8841 mutex=Global\\Mtx_8841 sleep=60 key_id=K7 version=2.4",
    "proves": "Injected explorer beacons with campaign config matching static mutex lead.",
    "doesNotProve": "Sandbox behaviour may differ on real hosts with different triggers."
   }
  ],
  "interview": [
   "Why simulate internet services in detonation?",
   "Which config fields cluster campaigns best?",
   "What scope question follows every detonation?"
  ],
  "refs": [
   {
    "label": "MITRE ATT&CK T1071 \u2014 Application Layer Protocol",
    "note": "C2 behaviour framing"
   },
   {
    "label": "Sandbox analysis references",
    "note": "Isolation and monitoring practice"
   }
  ],
  "summary": {
   "keyPoints": [
    "Isolation and fake services make detonation safe and revealing",
    "Process tree, persistence, network: read in that order",
    "Config clusters campaigns; hashes only identify builds",
    "Retro-hunt C2 contact to find true scope"
   ],
   "next": "Next, the combined DFIR artifact exercise across all sources."
  }
 },
 {
  "id": "d301-06",
  "title": "DFIR Artifact Exercise: One Host, Every Source",
  "mins": 28,
  "sections": [
   {
    "h": "Collection plan",
    "md": "Order by volatility and value: memory and live connections, then disk image, then logs and cloud records, preserving hashes and chain of custody throughout. Note what you cannot collect (powered-off host, encrypted disk, retention expired) as scoped unknowns. Collection decisions made in hour one bound every conclusion in the report."
   },
   {
    "h": "Correlation method",
    "md": "Build one UTC timeline, source-tagged per row: logon, download, MFT create/rename, execution (prefetch/Amcache), injection (memory), persistence, C2 (proxy/DNS), clearing (1102), deletion. Contradictions are investigated, not averaged: timestomped $SI loses to $FN plus USN; cleared Security loses to forwarded Sysmon. Each row states observed fact; inference lives in analysis text."
   },
   {
    "h": "Scoping from artefacts",
    "md": "Host artefacts become fleet queries: file hash, mutex, config campaign ID, C2 domain/path, persistence value name, certificate serial. Search EDR, proxy, DNS, email and IdP for each, recording first-seen per host. Scope is a table of hosts, users, first/last seen and evidence per row \u2014 not a vibe."
   },
   {
    "h": "Unknowns and confidence",
    "md": "State what evidence cannot answer: pre-retention activity, offline password cracking, encrypted payload content, actor attribution. Confidence labels per finding (high/medium/low with basis) let leadership act proportionately: isolate on high-confidence C2, monitor on low-confidence association."
   },
   {
    "h": "Report structure",
    "md": "Executive summary, timeline, scope table, artefact inventory with hashes, detection gaps and fixes, recovery actions, unknowns. Attach indicator list with expiry and the queries used so another analyst can replay. The graded pack mirrors this structure: answer from artefacts, Guide OFF, no hints."
   }
  ],
  "tips": [
   "Hash everything collected",
   "Timeline in UTC only",
   "Scope by config and mutex too",
   "Label confidence per finding"
  ],
  "objectives": [
   "Plan evidence collection by volatility and legal constraint",
   "Correlate memory, MFT/USN, evtx and network into one timeline",
   "Separate observed, inferred and unknown in the report",
   "Scope fleet-wide from host artefacts: hash, mutex, config, C2",
   "Write findings a lead can act on without re-running analysis"
  ],
  "worked": {
   "scenario": "WS-9021 is isolated after beaconing; leadership wants scope by morning.",
   "steps": [
    {
     "action": "Timeline",
     "detail": "Kerberoast 23:09, dropper 23:14, injection and C2 23:16, clear 23:30 \u2014 one sequence."
    },
    {
     "action": "Fleet scope",
     "detail": "Mutex and C2 path find one additional host; hash finds none, config finds both."
    },
    {
     "action": "Recovery",
     "detail": "Service passwords rotated, certs checked, host rebuilt, detections shipped for RC4 burst and beacon path."
    }
   ],
   "verdict": "Two-host campaign with credential exposure, reported with unknowns: offline cracking and pre-retention activity."
  },
  "mistakes": [
   "Single-source conclusions when sources contradict",
   "Closing scope at the reported host",
   "Hiding unknowns instead of bounding them"
  ],
  "practice": {
   "guided": "Build the source-tagged timeline from the artifact-pack index and mark inference rows.",
   "challenge": "Produce scope queries for hash, mutex, config and C2 artefacts."
  },
  "takeaway": "Correlation is the craft: every source checks the others, gaps included. That habit is what separates a defensible verdict from a guess.",
  "intro": "Real DFIR is correlation under time pressure: memory, disk, logs and network telling one story with gaps. This capstone lesson sets the exercise method; the graded artifact pack supplies the host.",
  "prereqs": [
   "d301-05"
  ],
  "baseline": [
   {
    "context": "Timeline rows",
    "normal": "Source-tagged, UTC, observed facts",
    "suspicious": "Mixed inference and fact, local times",
    "note": "Separate analysis text from rows"
   },
   {
    "context": "Scope table",
    "normal": "Host, user, first/last, evidence",
    "suspicious": "Single-host closure by default",
    "note": "Query every artefact fleet-wide"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Index alone does not prove actor identity or data loss."
   }
  ],
  "evidence": [
   {
    "label": "Combined host artefact index for exercise",
    "source": "DFIR case index (SIMULATED training data) \u2014 synthetic training data",
    "kind": "forensic",
    "content": "host=WS-9021 user=j.mensah window=23:05-23:40Z\nmemory: injected explorer PID3310 mutex=Global\\Mtx_8841\nmft/usn: update.tmp->update.exe 23:14, deleted 23:21, timestomped\nlogs: 4769 RC4 burst 23:09, 1102 clear 23:30, Sysmon continuous\nnetwork: POST /api/v2/beacon 60s to cdn-files.example from 23:16",
    "proves": "Four sources converge on one intrusion sequence with a bounded log gap.",
    "doesNotProve": "Index alone does not prove actor identity or data loss."
   }
  ],
  "interview": [
   "How do you resolve contradicting artefacts?",
   "What belongs in observed versus inferred?",
   "Which artefacts scope fleets best and why?"
  ],
  "refs": [
   {
    "label": "NIST SP 800-86 \u2014 Incident forensic analysis",
    "note": "Correlation and reporting"
   },
   {
    "label": "SANS DFIR timeline references",
    "note": "Super-timeline method"
   }
  ],
  "summary": {
   "keyPoints": [
    "Volatility order bounds later conclusions",
    "One timeline, source per row, inference labelled",
    "Artefacts become fleet queries",
    "Unknowns stated with bounds build trust"
   ],
   "next": "CLOUD-401 SC-200 track next: Sentinel and Defender operations."
  }
 }
]
