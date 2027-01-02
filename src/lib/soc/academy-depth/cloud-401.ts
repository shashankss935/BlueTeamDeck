// Batch B content-depth lessons for CLOUD-401 — original synthetic training content.
import type { TrackLesson } from '../academy-types'

export const DEPTH_CLOUD401_LESSONS: TrackLesson[] = [
 {
  "id": "dcloud-01",
  "title": "SC-200: Sentinel Ingestion, Connectors and Data Tiers",
  "mins": 24,
  "sections": [
   {
    "h": "Connectors and tables",
    "md": "Sentinel ingests through data connectors into Log Analytics tables: SecurityEvent, SigninLogs, AuditLogs, DeviceEvents family, OfficeActivity, AzureActivity, CommonSecurityLog for CEF, Syslog for Linux. Each connector has prerequisites \u2014 permissions, agent deployment (Azure Monitor Agent with data collection rules), or API polling intervals that set minimum latency. Know your source-to-table map cold; hunting starts there."
   },
   {
    "h": "Ingestion health",
    "md": "Monitor last-event time per table, ingestion lag (TimeGenerated versus ingestion time), volume anomalies and connector error states. A silent connector looks exactly like a quiet network until an incident proves otherwise. Alert on absence: heartbeat tables, expected-volume baselines and connector health workbooks turn silence into a ticket."
   },
   {
    "h": "Tiers and retention",
    "md": "Analytics tier supports full KQL, analytics rules and hunting with interactive retention you set per table. Basic logs cost less with limited query operators and shorter retention, suited to verbose debug sources. Archive tier is cheapest for long compliance retention with restore/search jobs. Tier choice is a detection decision: rules cannot alert on data priced into cold storage."
   },
   {
    "h": "Cost without blindness",
    "md": "Ingestion cost follows volume: verbose firewall allows, DNS query logs and endpoint process events dominate. Reduce by filtering at source (drop known-benign allows), summarising with summary rules, and tiering verbose tables \u2014 never by dropping authentication, admin-action or EDR alert data. Track cost per source against detection value; unused tables are candidates for Basic tier or removal."
   },
   {
    "h": "Source onboarding checklist",
    "md": "Permissions and connector status, sample events validated against schema, field parsing checked (especially CEF/syslog custom parsing), ingestion lag measured, retention and tier set, health alert created, then analytics and hunting content. Skipping validation produces rules that never fire on fields that never arrive."
   }
  ],
  "tips": [
   "Validate schema before rules",
   "Alert on last-event age",
   "Price tables against detection value",
   "Keep auth data hot"
  ],
  "objectives": [
   "Map data sources to Sentinel connectors and tables",
   "Diagnose ingestion gaps: connector health, lag, schema drift",
   "Choose Analytics, Basic and Archive tiers by query need",
   "Estimate ingestion cost drivers and reduce noise safely",
   "Validate a new source end to end before writing rules"
  ],
  "worked": {
   "scenario": "Firewall alerts stop firing on a Monday morning. Evidence is synthetic training data.",
   "steps": [
    {
     "action": "Health check",
     "detail": "CommonSecurityLog lag 52 minutes, forwarder degraded; other tables healthy."
    },
    {
     "action": "Cause",
     "detail": "Forwarder disk filled by verbose allow logging after a rule change."
    },
    {
     "action": "Fix",
     "detail": "Filter benign allows at source, expand forwarder buffer, add absence alert."
    }
   ],
   "verdict": "Detection gap was ingestion, not attacker absence; health alerting now covers the failure mode."
  },
  "mistakes": [
   "Writing analytics rules before validating ingestion",
   "Cutting cost by tiering authentication data cold",
   "Treating silent tables as quiet networks"
  ],
  "practice": {
   "guided": "Given the health snapshot, rank fixes by detection impact and cost.",
   "challenge": "Design tier and retention per table for a 2,000-user estate."
  },
  "takeaway": "Ingestion health is detection health; measure lag, volume and silence per table. That habit is what separates a defensible verdict from a guess.",
  "intro": "Microsoft Sentinel is only as good as what it ingests. This SC-200 lesson covers connectors, ingestion health, table tiers and cost-aware retention \u2014 the foundation every analytics rule stands on.",
  "prereqs": [],
  "baseline": [
   {
    "context": "Connector health",
    "normal": "Last event minutes old, lag stable",
    "suspicious": "Silent table or rising lag",
    "note": "Alert on absence per critical table"
   },
   {
    "context": "Cost profile",
    "normal": "Auth and EDR data in Analytics tier",
    "suspicious": "Verbose allows crowding budget",
    "note": "Filter benign allows at source"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Volume alone does not prove detection value; map tables to rules."
   }
  ],
  "evidence": [
   {
    "label": "Sentinel ingestion health snapshot",
    "source": "Log Analytics usage query result (SIMULATED training data) \u2014 synthetic training data",
    "kind": "cloudtrail",
    "content": "table=SecurityEvent last_event=2m ago volume_24h=18.4GB lag_p95=4m\ntable=SigninLogs last_event=1m ago volume_24h=0.9GB lag_p95=6m\ntable=CommonSecurityLog last_event=47m ago volume_24h=61GB lag_p95=52m connector=CEF-forwarder status=degraded\ntable=OfficeActivity last_event=3m ago volume_24h=2.1GB",
    "proves": "CEF firewall ingestion is lagging and dominant cost; identity tables healthy.",
    "doesNotProve": "Volume alone does not prove detection value; map tables to rules."
   }
  ],
  "interview": [
   "Analytics versus Basic versus Archive: what breaks in each?",
   "How do you alert on a silent connector?",
   "Which data do you never filter for cost?"
  ],
  "refs": [
   {
    "label": "Microsoft Sentinel data connectors documentation",
    "note": "Connector prerequisites and tables"
   },
   {
    "label": "Log Analytics data tiers documentation",
    "note": "Retention and query limits"
   }
  ],
  "summary": {
   "keyPoints": [
    "Source-to-table map is hunting ground truth",
    "Silence is a detection failure mode; alert on absence",
    "Tier choice decides what rules can see",
    "Filter noise, never identity evidence"
   ],
   "next": "Next, analytics rules, automation and workbooks."
  }
 },
 {
  "id": "dcloud-02",
  "title": "SC-200: Analytics Rules, Automation and Workbooks",
  "mins": 26,
  "sections": [
   {
    "h": "Rule types and constraints",
    "md": "Scheduled rules run KQL on a cadence over a lookback window \u2014 full language, joins and watchlists allowed. Near-real-time (NRT) rules fire within about a minute on single-table queries without joins, unions or watchlist lookups. Choose NRT for simple high-urgency patterns (known-bad hash, impossible travel variant), scheduled for correlation. Rule frequency, lookback and ingestion lag together set real detection latency."
   },
   {
    "h": "Entities and grouping",
    "md": "Map query columns to entities \u2014 account, host, IP, URL, file hash \u2014 so incidents carry investigable objects and the investigation graph works. Alert grouping decides whether forty matching rows become one incident or forty; group by entity and time window with reopen rules. Severity, tactics/techniques mapping and custom details (key fields surfaced in incident) make triage fast."
   },
   {
    "h": "Noise control without blindness",
    "md": "Tune with thresholds (count distinct hosts), exclusion lists with expiry and owner, watchlists for known scanners and service accounts, and suppression only with documented false-positive evidence. Measure rule precision: incidents closed as benign per rule per week. A rule nobody trusts gets ignored during the real attack \u2014 precision is a security property."
   },
   {
    "h": "Automation layers",
    "md": "Automation rules handle native triage: assign owner, set severity, add tags, close known-benign patterns, run playbooks in order. Logic App playbooks reach outside: notify Teams, create tickets, disable accounts, revoke sessions, isolate devices via Defender APIs. Guardrails: approval steps for destructive actions, run-as identity with least privilege, and audit every automated action in incident comments."
   },
   {
    "h": "Workbooks as proof",
    "md": "Workbooks visualise ingestion health, rule firing and precision, MITRE coverage, incident SLA and hunting results. Build the workbook leadership and auditors actually open: coverage by tactic with data-source dependencies, top noisy rules, mean time to triage. Content without measurement decays silently."
   }
  ],
  "tips": [
   "Map entities on every rule",
   "Expire exclusions",
   "Track benign closures per rule",
   "Approval-gate destructive playbooks"
  ],
  "objectives": [
   "Choose scheduled versus NRT rule types with their constraints",
   "Build analytics rules with entity mapping and alert grouping",
   "Suppress noise with thresholds, exclusions and watchlists safely",
   "Automate triage with automation rules versus playbooks",
   "Build workbooks that show coverage and rule health"
  ],
  "worked": {
   "scenario": "Kerberoasting detection is requested after an AD incident. Evidence is synthetic training data.",
   "steps": [
    {
     "action": "Design",
     "detail": "Scheduled rule on RC4 4769 cardinality; NRT rejected because grouping and watchlist exclusion needed."
    },
    {
     "action": "Entities",
     "detail": "Account mapped, grouping by account per hour, custom details show SPN count."
    },
    {
     "action": "Automation",
     "detail": "Assign identity queue, enrich with account privilege via playbook, no auto-disable without approval."
    }
   ],
   "verdict": "Rule ships with precision tracking; first benign scanner finding becomes a watchlist entry with expiry."
  },
  "mistakes": [
   "Expecting joins or watchlists in NRT rules",
   "No entity mapping, so incidents carry no investigable objects",
   "Auto-closing patterns without expiry or owner"
  ],
  "practice": {
   "guided": "Convert a hunt query into a scheduled rule: entities, grouping, severity, automation.",
   "challenge": "Decide NRT versus scheduled for three detection patterns. Defend the verdict with evidence."
  },
  "takeaway": "Content quality is measured in precision, latency and entity-rich incidents. That habit is what separates a defensible verdict from a guess.",
  "intro": "Sentinel content turns logs into incidents: scheduled and NRT analytics rules, entity mapping, automation rules and Logic App playbooks, and workbooks that prove coverage.",
  "prereqs": [
   "dcloud-01"
  ],
  "baseline": [
   {
    "context": "Rule latency",
    "normal": "Frequency plus lag understood",
    "suspicious": "NRT expected from scheduled rule",
    "note": "Document real detection latency"
   },
   {
    "context": "Precision",
    "normal": "Benign closures measured per rule",
    "suspicious": "Noisy rule ignored by analysts",
    "note": "Tune or retire with evidence"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Rule definition does not prove ingestion of 4769s; verify table health."
   }
  ],
  "evidence": [
   {
    "label": "Analytics rule definition summary",
    "source": "Sentinel content export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "query",
    "content": "rule=RC4-TGS-Burst type=Scheduled frequency=10m lookback=30m severity=High\nquery: SecurityEvent | where EventID==4769 and TicketEncryptionType==\"0x17\" | summarize SPNs=dcount(ServiceName) by Account | where SPNs>15\nentities: Account=Account  grouping=by Account, 1h window  automation: assign Identity queue, tag kerberoast\nprecision_30d: 6 incidents, 1 benign (scanner watchlisted)",
    "proves": "Scheduled correlation rule with entity mapping, grouping and measured precision.",
    "doesNotProve": "Rule definition does not prove ingestion of 4769s; verify table health."
   }
  ],
  "interview": [
   "What can NRT rules not do?",
   "Automation rule versus playbook: where is the boundary?",
   "How do you measure rule precision?"
  ],
  "refs": [
   {
    "label": "Microsoft Sentinel analytics rules documentation",
    "note": "Rule types and entity mapping"
   },
   {
    "label": "Sentinel automation and playbooks documentation",
    "note": "Automation rules and Logic Apps"
   }
  ],
  "summary": {
   "keyPoints": [
    "Scheduled correlates, NRT reacts \u2014 know constraints",
    "Entities and grouping make incidents investigable",
    "Precision is a security property",
    "Automate triage, approve destruction"
   ],
   "next": "Next, Defender XDR and Endpoint investigation."
  }
 },
 {
  "id": "dcloud-03",
  "title": "SC-200: Defender XDR and Defender for Endpoint",
  "mins": 26,
  "sections": [
   {
    "h": "XDR correlation model",
    "md": "Defender XDR unifies Defender for Endpoint, Office 365, Identity and Cloud Apps signals: one incident can carry the phish email, the endpoint execution, the identity risk and the mailbox rule. Attack disruption uses this correlation to automatically contain compromised accounts and devices. Analyst value: scope across planes without four consoles, but verify each signal rather than trusting the merged story blindly."
   },
   {
    "h": "Device investigation",
    "md": "Device page and timeline show process creation, network connections, file writes, registry changes and alerts in sequence. Process tree with parentage, command line, signer and prevalence separates LOLBin abuse from admin tooling. File page gives hash prevalence across your tenant and globally, signer, and observed behaviours. Timeline gaps mean sensor or retention limits \u2014 state them."
   },
   {
    "h": "Advanced hunting tables",
    "md": "KQL over DeviceProcessEvents, DeviceNetworkEvents, DeviceFileEvents, DeviceRegistryEvents, DeviceLogonEvents and IdentityLogonEvents, EmailEvents and UrlClickEvents. Schema discipline: Timestamp, DeviceName, AccountName, FileName, FolderPath, ProcessCommandLine, InitiatingProcess fields. Hunt by hash, command-line fragment, rare parent-child pair, or network destination across the fleet in one query."
   },
   {
    "h": "Response actions",
    "md": "Isolate device (with Defender cloud communication retained), collect investigation package, run antivirus scan, restrict app execution, and live response shell for file/process actions. Each action needs approval discipline and ticket record: who, when, business impact. Isolation during an incident beats perfect forensics on a spreading host; collect volatile evidence first when seconds allow."
   },
   {
    "h": "ASR and protection evidence",
    "md": "Attack surface reduction rules in audit mode log what would have blocked; block mode prevents. Reading ASR events requires knowing mode per rule per device group \u2014 audit hits during rollout are tuning data, not failures. Tamper protection and sensor health status explain missing telemetry better than attacker genius in most cases."
   }
  ],
  "tips": [
   "Check sensor health before blaming gaps",
   "Hunt hash and command line together",
   "Record every response action",
   "Know ASR mode per rule"
  ],
  "objectives": [
   "Explain XDR incident correlation across workloads",
   "Investigate device timeline, process tree and file evidence",
   "Use advanced hunting tables: DeviceProcessEvents and friends",
   "Run response actions: isolate, collect package, live response",
   "Distinguish ASR audit versus block evidence"
  ],
  "worked": {
   "scenario": "XDR incident links a phish, Word execution and beaconing on WS-4417.",
   "steps": [
    {
     "action": "Timeline",
     "detail": "Email delivered 08:02, Word opened attachment 08:05, PowerShell beacon 08:06."
    },
    {
     "action": "Fleet hunt",
     "detail": "Hash and command-line fragment searched tenant-wide; one additional device found."
    },
    {
     "action": "Response",
     "detail": "Both devices isolated, investigation packages collected, accounts session-revoked."
    }
   ],
   "verdict": "Cross-plane correlation cut scoping from hours to minutes; actions recorded with approvers."
  },
  "mistakes": [
   "Investigating endpoint only while email and identity signals sit in same incident",
   "Reading ASR audit hits as blocked attacks",
   "Isolating without recording approver or impact"
  ],
  "practice": {
   "guided": "Write hunting queries for rare parent-child pairs and hash prevalence.",
   "challenge": "Sequence response actions for a beaconing finance workstation."
  },
  "takeaway": "Correlate email, endpoint and identity in one incident, then hunt the fleet. That habit is what separates a defensible verdict from a guess.",
  "intro": "Defender XDR correlates endpoint, identity, email and cloud signals into single incidents. This lesson investigates through the portal model and the advanced-hunting tables behind it.",
  "prereqs": [
   "dcloud-02"
  ],
  "baseline": [
   {
    "context": "Parent-child pair",
    "normal": "Office opens documents, no script children",
    "suspicious": "WINWORD spawns encoded PowerShell",
    "note": "Baseline macro-heavy departments"
   },
   {
    "context": "ASR events",
    "normal": "Audit hits during tuning window",
    "suspicious": "Block-mode prevention with user impact",
    "note": "Check rule mode before verdict"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Hunting rows show execution and connection, not payload content or data loss."
   }
  ],
  "evidence": [
   {
    "label": "Advanced hunting result for LOLBin execution",
    "source": "Defender XDR hunting export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "edr",
    "content": "DeviceProcessEvents: DeviceName=WS-4417 FileName=powershell.exe ProcessCommandLine=\"powershell -enc aQBmACgA...\" InitiatingProcessFileName=WINWORD.EXE AccountName=j.mensah\nDeviceNetworkEvents: WS-4417 RemoteIP=203.0.113.66 RemotePort=443 InitiatingProcessFileName=powershell.exe\nAlert: Suspicious PowerShell from Office, severity=High, incident=XDR-8812 correlated EmailEvents phish 12m earlier",
    "proves": "Office-spawned encoded PowerShell with external connection, correlated to the delivering phish.",
    "doesNotProve": "Hunting rows show execution and connection, not payload content or data loss."
   }
  ],
  "interview": [
   "What does attack disruption automate, and what should stay human?",
   "Audit versus block ASR evidence?",
   "Which tables prove email-to-execution correlation?"
  ],
  "refs": [
   {
    "label": "Microsoft Defender XDR documentation",
    "note": "Incident correlation and hunting schema"
   },
   {
    "label": "Defender for Endpoint response actions",
    "note": "Isolation and live response"
   }
  ],
  "summary": {
   "keyPoints": [
    "XDR merges planes; verify each signal anyway",
    "Timeline plus process tree is device truth",
    "Hunting tables answer fleet questions in KQL",
    "Response actions need approval and record"
   ],
   "next": "Next, Defender for Office and Identity."
  }
 },
 {
  "id": "dcloud-04",
  "title": "SC-200: Defender for Office 365 and Defender for Identity",
  "mins": 24,
  "sections": [
   {
    "h": "Office threat investigation",
    "md": "Threat Explorer and EmailEvents show sender, recipients, delivery action, authentication, attachment hashes and detonation verdicts, URL clicks via UrlClickEvents. Safe Links rewrites URLs for click-time checks; Safe Attachments detonates before delivery. Investigation questions: who received, who clicked, what verdict then versus now (time-of-click and retroactive ZAP purge), and which mailboxes still hold copies."
   },
   {
    "h": "Purge and scope",
    "md": "Zero-hour auto purge removes delivered mail later judged malicious; manual search-and-purge through Explorer or compliance search handles campaigns. Record message IDs, network message ID, sender domains and hashes for sibling searches. Click scope drives identity response: clickers get session and MFA review even without confirmed submission."
   },
   {
    "h": "Defender for Identity",
    "md": "Sensors on domain controllers analyse AD traffic and events: reconnaissance (SAMR, LDAP enumeration), Kerberoasting, DCSync, pass-the-hash, golden ticket indicators, lateral movement paths. Identity alerts carry user, source device, and attack stage. Validate against admin tooling baselines \u2014 vulnerability scanners and backup systems mimic reconnaissance faithfully."
   },
   {
    "h": "Identity correlation",
    "md": "Join IdentityLogonEvents and SigninLogs with endpoint and email: phish click, anomalous sign-in, mailbox rule creation, lateral movement alert \u2014 one story. Identity Protection risk (leaked credentials, impossible travel, token anomalies) feeds Conditional Access decisions; read risk reason, not only score."
   },
   {
    "h": "Compromised identity response",
    "md": "Revoke refresh tokens and sessions first, then reset password, review MFA methods and mailbox rules/delegates, check OAuth consents and app passwords, and hunt sign-ins for the window. Order matters because stolen tokens survive password resets. Document each step with timestamps for the incident record."
   }
  ],
  "tips": [
   "Search siblings by hash and domain",
   "Review mailbox rules after clicks",
   "Baseline scanner identity noise",
   "Record revocation timestamps"
  ],
  "objectives": [
   "Investigate email threats: delivery, clicks, detonation verdicts",
   "Run tenant-wide purge and URL click scope from Explorer data",
   "Read Defender for Identity alerts: reconnaissance, lateral movement",
   "Correlate identity risk with sign-in and endpoint evidence",
   "Respond to compromised identity: revoke, reset, review rules"
  ],
  "worked": {
   "scenario": "Payroll phish click is followed by high-risk sign-in and Kerberoasting alert.",
   "steps": [
    {
     "action": "Email scope",
     "detail": "41 delivered, 2 clicks, purge completed, domains blocked."
    },
    {
     "action": "Identity response",
     "detail": "Sessions revoked before password reset; mailbox rules and MFA methods reviewed."
    },
    {
     "action": "AD hunt",
     "detail": "4769 RC4 burst confirmed from WS-4417; targeted service passwords rotated."
    }
   ],
   "verdict": "One identity, three planes, sequenced response; campaign and AD incident linked in one record."
  },
  "mistakes": [
   "Password reset before session revocation",
   "Purging mail without click scope",
   "Dismissing identity alerts as scanner noise without source check"
  ],
  "practice": {
   "guided": "Build click-to-compromise timeline from Email, UrlClick and Signin tables.",
   "challenge": "Write compromised-identity response order with rationale per step."
  },
  "takeaway": "Email starts it, identity persists it \u2014 investigate and respond across both. That habit is what separates a defensible verdict from a guess.",
  "intro": "Email and identity are where most intrusions begin and persist. Defender for Office and Defender for Identity expose the telemetry; this lesson investigates with it.",
  "prereqs": [
   "dcloud-03"
  ],
  "baseline": [
   {
    "context": "URL clicks",
    "normal": "No clicks or blocked at click time",
    "suspicious": "Malicious verdict click by finance user",
    "note": "Session review for every clicker"
   },
   {
    "context": "Identity alerts",
    "normal": "Scanner baseline known and watchlisted",
    "suspicious": "Kerberoasting from user workstation",
    "note": "Validate source device role"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Correlation suggests compromise; confirm token and rule evidence before declaring scope final."
   }
  ],
  "evidence": [
   {
    "label": "Email and identity correlation extract",
    "source": "Defender XDR export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "email",
    "content": "EmailEvents: Sender=payroll@corp-payroll.example Recipients=41 Delivery=Delivered AttachmentHash=9f2c\u2026a41b\nUrlClickEvents: j.mensah clicked hxxps://payroll-verify.example/login 08:07, ActionType=ClickAllowed ThreatTypes=Phishing\nIdentity alert: Kerberoasting suspected, user=j.mensah source=WS-4417 09:12\nSigninLogs: j.mensah success 08:19 from 198.51.100.23, risk=high, token replay suspected",
    "proves": "Phish click, anomalous sign-in and AD attack alert chain one identity.",
    "doesNotProve": "Correlation suggests compromise; confirm token and rule evidence before declaring scope final."
   }
  ],
  "interview": [
   "Why revoke sessions before resetting passwords?",
   "What does ZAP do and when?",
   "Which AD attacks does Defender for Identity surface?"
  ],
  "refs": [
   {
    "label": "Defender for Office 365 documentation",
    "note": "Explorer, Safe Links, Safe Attachments"
   },
   {
    "label": "Defender for Identity documentation",
    "note": "Sensor alerts and lateral movement"
   }
  ],
  "summary": {
   "keyPoints": [
    "Delivery, click and verdict are separate facts",
    "Clickers need identity review regardless of submission proof",
    "Identity alerts need source-device validation",
    "Revoke tokens first, always"
   ],
   "next": "Next, KQL table-by-table hunting across Sentinel and XDR."
  }
 },
 {
  "id": "dcloud-05",
  "title": "SC-200: KQL Hunting Across Sentinel and XDR Tables",
  "mins": 26,
  "sections": [
   {
    "h": "Table map",
    "md": "Sentinel side: SigninLogs and AADNonInteractiveUserSignInLogs, AuditLogs, SecurityEvent, AzureActivity, OfficeActivity, CommonSecurityLog, Syslog, SecurityAlert and SecurityIncident. XDR side: DeviceProcessEvents, DeviceNetworkEvents, DeviceFileEvents, IdentityLogonEvents, EmailEvents, UrlClickEvents, CloudAppEvents. Same KQL, different schemas \u2014 learn each table grain: one row per what, which timestamp, which entity columns."
   },
   {
    "h": "Core operators with intent",
    "md": "where filters early with time bounds; extend computes fields; project trims columns; summarize aggregates with bin for time series; join correlates (kind=innerunique default surprises \u2014 specify kind); parse and extract pull fields from strings; mv-expand unpacks arrays like authentication details. has matches whole terms via index, contains scans substrings \u2014 performance and precision differ."
   },
   {
    "h": "Identity hunts",
    "md": "Failed-then-success sign-ins, impossible travel candidates, token replay signals (same session, new IP/ASN), consent grants (AuditLogs operation names), mailbox rule creation (OfficeActivity). Pattern: filter actor and window, summarise by user and result, join risk details, project evidence columns for the ticket."
   },
   {
    "h": "Endpoint and email hunts",
    "md": "Rare parent-child process pairs via summarize count and threshold; LOLBin command-line fragments; beacon interval analysis with bin and count regularity; email campaign scope by sender domain and attachment hash joined to UrlClickEvents. Fleet-wide first-seen queries answer scope in one run."
   },
   {
    "h": "From hunt to content",
    "md": "A hunt that finds evil becomes an analytics rule with entities and grouping; a hunt that finds nothing becomes a workbook panel or scheduled hunt with documented hypothesis. Save queries with comments: purpose, tables, assumptions, last validated date. KQL without provenance rots as schemas evolve."
   }
  ],
  "tips": [
   "Comment saved queries with assumptions",
   "Specify join kind",
   "Prefer has for term matching",
   "Project ticket-ready columns"
  ],
  "objectives": [
   "Navigate core tables: SigninLogs, SecurityEvent, Device and Email families",
   "Write join, summarize, extend and parse patterns correctly",
   "Hunt identity, endpoint and email scenarios end to end",
   "Avoid performance traps: time filters, projection, has versus contains",
   "Turn hunts into analytics rules and workbooks"
  ],
  "worked": {
   "scenario": "A spray campaign is suspected after helpdesk lockout reports.",
   "steps": [
    {
     "action": "Hunt",
     "detail": "Failed-then-success query isolates one user with success from new ASN."
    },
    {
     "action": "Correlate",
     "detail": "Device non-compliant, risk high, mailbox rule created 20 minutes later."
    },
    {
     "action": "Content",
     "detail": "Hunt becomes scheduled analytics rule with account entity and grouping."
    }
   ],
   "verdict": "Identity compromise confirmed and detection shipped from the same query."
  },
  "mistakes": [
   "Joining without specifying kind and duplicating rows",
   "Unbounded time ranges timing out hunts",
   "Hunting counts without correlating device and risk"
  ],
  "practice": {
   "guided": "Write failed-then-success and rare parent-child hunts with projections.",
   "challenge": "Convert one hunt into an analytics rule specification. Defend the verdict with evidence."
  },
  "takeaway": "One language, two estates: table knowledge plus operator intent equals hunting speed. That habit is what separates a defensible verdict from a guess.",
  "intro": "KQL fluency is SC-200 currency: the same language hunts Sentinel tables and Defender advanced hunting. This lesson builds table-by-table patterns analysts reuse daily.",
  "prereqs": [
   "dcloud-04"
  ],
  "baseline": [
   {
    "context": "Sign-in failures",
    "normal": "Occasional typos, one IP",
    "suspicious": "Dozens across IPs then success",
    "note": "Join risk and device compliance"
   },
   {
    "context": "Query performance",
    "normal": "Time-bounded, projected columns",
    "suspicious": "Unbounded contains scans",
    "note": "Filter early, prefer has"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Counts do not prove the success was the attacker; correlate device and risk fields."
   }
  ],
  "evidence": [
   {
    "label": "KQL hunt result: failed-then-success sign-ins",
    "source": "Sentinel logs query result (SIMULATED training data) \u2014 synthetic training data",
    "kind": "query",
    "content": "SigninLogs | where TimeGenerated > ago(24h) | summarize Failures=countif(ResultType != 0), Successes=countif(ResultType == 0), IPs=dcount(IPAddress) by UserPrincipalName | where Failures > 20 and Successes > 0\nresult: j.mensah Failures=47 Successes=2 IPs=3 first_failure=07:41 success=08:19 ip=198.51.100.23",
    "proves": "Password-spray pattern ending in success from a new IP for one user.",
    "doesNotProve": "Counts do not prove the success was the attacker; correlate device and risk fields."
   }
  ],
  "interview": [
   "has versus contains: performance and precision?",
   "Why specify join kind explicitly?",
   "What is table grain and why does it matter?"
  ],
  "refs": [
   {
    "label": "Kusto Query Language documentation",
    "note": "Operators and functions"
   },
   {
    "label": "Sentinel and Defender hunting schema references",
    "note": "Table and column definitions"
   }
  ],
  "summary": {
   "keyPoints": [
    "Know each table grain and entity columns",
    "Filter time early, project evidence columns",
    "Correlate counts with device and risk",
    "Hunts become rules or documented negatives"
   ],
   "next": "Next, the SC-200 case exercise combining every plane."
  }
 },
 {
  "id": "dcloud-06",
  "title": "SC-200 Case Exercise: Identity-Led Cloud Compromise",
  "mins": 28,
  "sections": [
   {
    "h": "Case shape",
    "md": "Phish delivered, click, token theft, anomalous sign-in, mailbox rule, Kerberoasting from the workstation, beaconing process. Each plane alone looks medium; correlated, it is a domain-threatening identity compromise. Your job: prove the chain with table evidence, bound scope, contain in order, and leave detections behind."
   },
   {
    "h": "Triage order",
    "md": "Start from the XDR incident entities, then verify each signal in source tables: EmailEvents delivery and UrlClickEvents, SigninLogs risk and token details, OfficeActivity rule creation, SecurityEvent 4769 pattern, DeviceProcessEvents parentage. Timeline in UTC with source per row; mark inference clearly."
   },
   {
    "h": "Scope questions",
    "md": "Who else received and clicked, which accounts show spray or token anomalies, which service accounts were roasted and their privilege, which devices beacon to the C2 pattern, what mailbox data was accessed (MailItemsAccessed where licensed). Scope table with evidence per row closes arguments."
   },
   {
    "h": "Containment sequence",
    "md": "Revoke sessions and refresh tokens, reset passwords, remove mailbox rules and delegates, isolate devices, rotate roasted service passwords toward gMSA, block domains and C2, purge mail. Preserve evidence before destructive steps where seconds allow; record approver and timestamp per action."
   },
   {
    "h": "Content and record",
    "md": "Ship analytics rules for RC4 TGS burst and failed-then-success sign-ins, workbook panel for ingestion and rule precision, watchlist entries with expiry for scanners. Incident record: summary, timeline, scope, actions, unknowns, detection gaps. The graded pack tests exactly this chain."
   }
  ],
  "tips": [
   "Timeline with source per row",
   "Scope table, not anecdotes",
   "Revoke before reset",
   "Ship rules from every case"
  ],
  "objectives": [
   "Triage an XDR incident across email, endpoint and identity planes",
   "Scope with KQL across SigninLogs, EmailEvents and Device tables",
   "Sequence containment: sessions, mailbox, device, service accounts",
   "Ship detection content from case evidence with precision plan",
   "Write the incident record an SC-200 examiner would accept"
  ],
  "worked": {
   "scenario": "The case is worked end to end in the lesson narrative. Evidence is synthetic training data.",
   "steps": [
    {
     "action": "Chain proof",
     "detail": "Each timestamp verified in its source table; inference labelled."
    },
    {
     "action": "Scope",
     "detail": "2 clickers, 1 compromised identity, 2 roasted privileged service accounts, 2 beaconing devices."
    },
    {
     "action": "Closure",
     "detail": "Containment sequenced, rules shipped, unknowns bounded: mailbox access window."
    }
   ],
   "verdict": "Examiner-grade record: evidence, order, scope and content \u2014 not just cleanup."
  },
  "mistakes": [
   "Containing one plane while tokens and rules persist",
   "Scope by anecdote instead of table queries",
   "Closing without shipping detection content"
  ],
  "practice": {
   "guided": "Rebuild the case timeline from the pack and defend containment order.",
   "challenge": "Draft two analytics rules from case evidence with entity mapping."
  },
  "takeaway": "SC-200 competence is cross-plane evidence plus sequenced containment plus content. That habit is what separates a defensible verdict from a guess.",
  "intro": "The SC-200 track closes with one identity-led compromise across Sentinel, Defender XDR, Office and Identity \u2014 investigated, contained and converted into content, Guide OFF in the artifact pack.",
  "prereqs": [
   "dcloud-05"
  ],
  "baseline": [
   {
    "context": "Incident correlation",
    "normal": "Entities linked across planes",
    "suspicious": "Single-plane medium alerts",
    "note": "Verify each signal in source tables"
   },
   {
    "context": "Containment order",
    "normal": "Sessions revoked first",
    "suspicious": "Password reset only",
    "note": "Tokens survive resets"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Index does not prove data exfiltration; mailbox access audit required."
   }
  ],
  "evidence": [
   {
    "label": "Case index across planes (artifact pack)",
    "source": "XDR incident export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "cloudtrail",
    "content": "incident=XDR-8812 user=j.mensah device=WS-4417\n08:02 EmailEvents phish delivered (41 recipients) 08:07 UrlClick malicious\n08:19 SigninLogs success new ASN risk=high 08:26 OfficeActivity New-InboxRule forward\n09:12 SecurityEvent 4769 RC4 burst 43 SPNs 09:16 DeviceNetworkEvents beacon 203.0.113.66",
    "proves": "Five planes, one identity-led chain from phish to AD attack.",
    "doesNotProve": "Index does not prove data exfiltration; mailbox access audit required."
   }
  ],
  "interview": [
   "What order do session, mailbox, device and service containment follow?",
   "Which tables prove each case stage?",
   "What unknowns remain after full correlation?"
  ],
  "refs": [
   {
    "label": "Microsoft SC-200 study guide",
    "note": "Skill areas and platform scope"
   },
   {
    "label": "Sentinel and Defender XDR documentation",
    "note": "Investigation workflows"
   }
  ],
  "summary": {
   "keyPoints": [
    "Correlation converts mediums into one serious chain",
    "Verify signals in source tables",
    "Contain tokens, rules, devices, services in order",
    "Leave detections and a replayable record"
   ],
   "next": "NET-401 PCAP depth next."
  }
 }
]
