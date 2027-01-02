// Batch B content-depth lessons for SOC-201 — original synthetic training content.
import type { TrackLesson } from '../academy-types'

export const DEPTH_SOC201_LESSONS: TrackLesson[] = [
 {
  "id": "d201-01",
  "title": "Kerberoasting Detection and Response",
  "mins": 22,
  "sections": [
   {
    "h": "The attack in one paragraph",
    "md": "Any domain user can request a Kerberos service ticket (TGS) for a service principal name; the ticket is encrypted with the service account password hash. Attackers request tickets for many SPNs, take them offline, and crack weak service passwords at leisure \u2014 no further domain contact needed. The defence is therefore password quality and managed service accounts, and the detection is the request pattern."
   },
   {
    "h": "Evidence that matters",
    "md": "Security 4769 records TGS requests: account, service name, client address, and ticket encryption type. Roasting signals include RC4-HMAC (0x17) requests in an AES estate, one account requesting many distinct SPNs quickly, requests for high-privilege service accounts the user never touches, and failures probing nonexistent SPNs. Encryption downgrade is the classic tell because RC4 cracks far faster than AES256."
   },
   {
    "h": "Benign lookalikes",
    "md": "Application servers legitimately request tickets for their own services; backup and monitoring tools touch many SPNs on schedules; legacy apps force RC4. Baseline per requester: normal SPN set, normal hours, normal encryption. A workstation user suddenly requesting 40 SPNs including database and backup services at 02:00 is not an application pattern."
   },
   {
    "h": "Scoping the blast radius",
    "md": "List targeted SPNs, map each to its service account, and rank by privilege: domain-admin-equivalent service accounts are emergencies. Check password age and length policy for those accounts \u2014 a 25-character random or gMSA password makes cracking impractical, a human-chosen 2019 password does not. Hunt for subsequent logons using those service accounts from unusual hosts."
   },
   {
    "h": "Response that closes it",
    "md": "Rotate targeted service passwords (twice for krbtgt-adjacent concerns only when indicated), move services to group Managed Service Accounts with automatic rotation, enforce AES and disable RC4 where possible, and remove unnecessary SPNs and privilege. Detection: alert on RC4 TGS bursts and per-user SPN cardinality, tuned against the application baseline you built."
   }
  ],
  "tips": [
   "Baseline SPNs per requester",
   "Map SPN to account privilege fast",
   "Rotate services, not only users",
   "Disable RC4 where the estate allows"
  ],
  "objectives": [
   "Explain why service tickets are crackable offline",
   "Read 4769 evidence: encryption type, service name, volume, source",
   "Distinguish roasting from legitimate service access",
   "Scope which service accounts were targeted and their privilege",
   "Respond with password rotation, gMSA and detection tuning"
  ],
  "worked": {
   "scenario": "A helpdesk analyst account requests 43 service tickets in four minutes.",
   "steps": [
    {
     "action": "Pattern read",
     "detail": "RC4 encryption, database and backup SPNs, workstation source, outside the account baseline."
    },
    {
     "action": "Privilege map",
     "detail": "Two targeted service accounts hold backup-operator rights; passwords set in 2021, human-chosen."
    },
    {
     "action": "Containment",
     "detail": "Sessions revoked, service passwords rotated to gMSA, host isolated for credential-theft hunt."
    }
   ],
   "verdict": "Confirmed roasting attempt with crackable targets: rotation and gMSA migration treated as urgent, detection tuned on RC4 cardinality."
  },
  "mistakes": [
   "Alerting on any 4769 without baseline or encryption type",
   "Rotating user password but not targeted service accounts",
   "Assuming no crack because no logon followed yet"
  ],
  "practice": {
   "guided": "Given 4769 summaries, separate roasting from application baseline and rank SPNs by privilege.",
   "challenge": "Write the detection logic: fields, thresholds, exclusions with evidence."
  },
  "takeaway": "Read 4769s as a pattern \u2014 encryption, cardinality, source, privilege \u2014 never as single events.",
  "intro": "Kerberoasting turns any authenticated account into an offline password-cracking oracle against service accounts. This lesson reads the ticket-request evidence, separates admin noise, and runs the response that actually closes the hole.",
  "prereqs": [],
  "baseline": [
   {
    "context": "TGS encryption",
    "normal": "AES256 across estate",
    "suspicious": "RC4-HMAC burst from workstation",
    "note": "Check legacy app exceptions"
   },
   {
    "context": "SPN cardinality per user",
    "normal": "Small stable set",
    "suspicious": "Dozens of new SPNs in minutes",
    "note": "Baseline application servers separately"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "4769s do not prove any password was cracked; that happens offline."
   }
  ],
  "evidence": [
   {
    "label": "TGS request burst from a workstation account",
    "source": "Domain controller Security log (SIMULATED training data) \u2014 synthetic training data",
    "kind": "winevent",
    "content": "EventID=4769 Account=j.mensah Client=10.24.8.77 ServiceName=MSSQLSvc/db-04.corp.example:1433 TicketEncryptionType=0x17 (RC4-HMAC)\nEventID=4769 Account=j.mensah ServiceName=HTTP/intranet.corp.example TicketEncryptionType=0x17\nsummary: 43 distinct SPNs in 4 minutes, estate baseline=AES256 (0x12), account normal SPNs=3",
    "proves": "RC4 downgrade plus SPN cardinality from a user workstation matches roasting.",
    "doesNotProve": "4769s do not prove any password was cracked; that happens offline."
   }
  ],
  "interview": [
   "Why is RC4 the roasting tell in an AES estate?",
   "What makes a service account crack-resistant?",
   "Why does response focus on service passwords, not the requester?"
  ],
  "refs": [
   {
    "label": "MITRE ATT&CK T1558.003 \u2014 Kerberoasting",
    "note": "Technique and detection guidance"
   },
   {
    "label": "Microsoft gMSA documentation",
    "note": "Managed rotation for service accounts"
   }
  ],
  "summary": {
   "keyPoints": [
    "Any user can harvest crackable service tickets",
    "RC4 plus SPN cardinality plus workstation source is the pattern",
    "Privilege of targeted accounts sets urgency",
    "gMSA and long random passwords end the attack class"
   ],
   "next": "Next, replication abuse and delegation: DCSync and friends."
  }
 },
 {
  "id": "d201-02",
  "title": "DCSync, Delegation Abuse and Replication Rights",
  "mins": 24,
  "sections": [
   {
    "h": "Replication is a superpower",
    "md": "Domain controllers replicate directory changes, including password hashes, using DRSUAPI. Accounts granted Replicating Directory Changes (and All) can impersonate a DC and pull hashes for any account \u2014 DCSync. Legitimate holders are DCs and a few sync services (for example directory-sync accounts). Anyone else holding it is either misconfiguration or persistence."
   },
   {
    "h": "Evidence",
    "md": "Security 4662 with replication GUIDs (1131f6aa-\u2026 for DS-Replication-Get-Changes-All) from a non-DC source is the core signal, often preceded by privilege escalation or ACL modification (5136 directory changes). Correlate source host, account, time, and subsequent golden-ticket indicators: anomalous TGT lifetimes, encryption, or logons with mismatched account data. A single 4662 from a known sync server on schedule is baseline; from a workstation is an incident."
   },
   {
    "h": "Delegation traps",
    "md": "Unconstrained delegation lets a service impersonate any user who connects, harvesting their TGT \u2014 dangerous on servers attackers can coerce authentication to. Constrained delegation limits target services but still enables impersonation within them. Resource-based constrained delegation shifts control to the resource owner, so write access to a computer object becomes impersonation power. Audit delegation flags and msDS-AllowedToActOnBehalfOfOtherIdentity changes."
   },
   {
    "h": "ACL hygiene as prevention",
    "md": "Periodically enumerate replication-right holders, AdminSDHolder-protected groups, WriteDACL/WriteOwner on domain and computer objects, and delegation settings. Attackers plant these as persistence because password resets do not remove them. Detection should alert on grants themselves (5136/4662 permission changes), not only on use."
   },
   {
    "h": "Recovery honesty",
    "md": "Confirmed DCSync means assume all hashes exposed, including krbtgt: recovery requires rotating krbtgt twice with replication intervals, resetting privileged passwords, and hunting golden/silver ticket use. That is a domain recovery operation with leadership involvement, not a ticket closure. State this plainly and early; understating it leaves forged tickets valid."
   }
  ],
  "tips": [
   "Enumerate replication holders quarterly",
   "Alert on ACL grants, not only use",
   "Baseline sync servers by host and schedule",
   "Plan krbtgt rotation before you need it"
  ],
  "objectives": [
   "Explain replication rights and why they equal domain compromise",
   "Read 4662 replication evidence and identify non-DC requesters",
   "Distinguish constrained, unconstrained and resource-based delegation risk",
   "Audit who holds replication and delegation privileges",
   "Respond to confirmed DCSync with krbtgt-aware recovery"
  ],
  "worked": {
   "scenario": "A backup service account replicates from a workstation at 01:40.",
   "steps": [
    {
     "action": "Right check",
     "detail": "Account was granted replication-all three weeks earlier via ACL change with no ticket."
    },
    {
     "action": "Scope",
     "detail": "4662s cover the domain object; assume full hash exposure including krbtgt."
    },
    {
     "action": "Recovery plan",
     "detail": "Domain recovery invoked: krbtgt double rotation, privileged resets, golden-ticket hunt."
    }
   ],
   "verdict": "Domain compromise declared on evidence, not speculation; persistence ACL removed and grant-alerting deployed."
  },
  "mistakes": [
   "Treating DCSync as a single-host incident",
   "Resetting passwords while leaving replication ACLs in place",
   "Forgetting krbtgt double rotation after hash exposure"
  ],
  "practice": {
   "guided": "Given right-holder lists, flag illegitimate replication and delegation grants.",
   "challenge": "Draft the first-hour plan for confirmed DCSync with leadership comms."
  },
  "takeaway": "Audit the grants, alert on their use, and price DCSync recovery honestly. That habit is what separates a defensible verdict from a guess.",
  "intro": "When an attacker can ask a domain controller to replicate password hashes, the domain is effectively owned. This lesson covers DCSync evidence, delegation traps, and the ACL hygiene that prevents both.",
  "prereqs": [
   "d201-01"
  ],
  "baseline": [
   {
    "context": "Replication source",
    "normal": "DCs and sync service on schedule",
    "suspicious": "Workstation or new service account",
    "note": "Enumerate right-holders quarterly"
   },
   {
    "context": "Delegation changes",
    "normal": "Change-ticketed server builds",
    "suspicious": "RBCD attribute written by helpdesk account",
    "note": "Alert on 5136 for delegation attributes"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "4662 shows the right was exercised; hash use must be hunted separately."
   }
  ],
  "evidence": [
   {
    "label": "Replication request from a non-DC host",
    "source": "Domain controller Security log (SIMULATED training data) \u2014 synthetic training data",
    "kind": "winevent",
    "content": "EventID=4662 Account=svc-backup2 Object=DC=corp,DC=example AccessMask=0x100\nProperties={1131f6aa-9c07-11d1-f79f-00c04fc2dcd2} (DS-Replication-Get-Changes-All)\nSource=10.24.9.31 (WS-9021) baseline replicators=DC-01, DC-02, sync-svc from 10.10.2.50",
    "proves": "A workstation-sourced account exercised replication-all rights outside the sync baseline.",
    "doesNotProve": "4662 shows the right was exercised; hash use must be hunted separately."
   }
  ],
  "interview": [
   "Why does replication-all equal domain ownership?",
   "Unconstrained versus resource-based delegation: who controls impersonation?",
   "Why rotate krbtgt twice, with a gap?"
  ],
  "refs": [
   {
    "label": "MITRE ATT&CK T1003.006 \u2014 DCSync",
    "note": "Technique description and mitigations"
   },
   {
    "label": "Microsoft delegation documentation",
    "note": "Constrained and resource-based models"
   }
  ],
  "summary": {
   "keyPoints": [
    "Replication rights are domain ownership in ACL form",
    "Non-DC 4662 replication is an incident until proven baseline",
    "Delegation write access is impersonation power",
    "Confirmed DCSync triggers domain recovery, not closure"
   ],
   "next": "Next, certificate services: ADCS abuse completes the AD sequence."
  }
 },
 {
  "id": "d201-03",
  "title": "ADCS Abuse Detection: ESC Paths for Defenders",
  "mins": 24,
  "sections": [
   {
    "h": "Why certificates escalate",
    "md": "A certificate with client-authentication EKU is a logon credential. If a template lets low-privilege users enrol and supply the subject alternative name (SAN), they can request a certificate naming a domain admin and authenticate as them. That is ESC1 in one sentence. Variants abuse enrolment agents, weak CA ACLs, HTTP enrolment relay, and templates with any-purpose EKU \u2014 all share the theme: issuance policy weaker than logon policy."
   },
   {
    "h": "Template audit fields",
    "md": "For each template check: who can enrol (Authenticated Users is the smell), enrollee supplies subject flag, EKU list, manager approval required, authorised signatures required, and validity period. Dangerous combination = broad enrolment + supplied SAN + authentication EKU + no approval. Also audit CA-level settings: EDITF_ATTRIBUTESUBJECTALTNAME2 lets requesters add SANs to any template, quietly converting safe templates into ESC1."
   },
   {
    "h": "Enrollment evidence",
    "md": "CA logs and Security 4886/4887 (certificate request received/issued) plus 4768/4769 with certificate logon details show requester, template name, SAN and serial. Alert patterns: SAN naming a different, privileged account than the requester; first-time template use by a workstation user; enrolment bursts; certificates issued then used from unusual hosts. Preserve serials \u2014 revocation needs them."
   },
   {
    "h": "Hunting existing abuse",
    "md": "Search issued-certificate databases for SAN/requester mismatches historically; attackers may already hold valid admin certificates that survive password resets. Check DC logons using certificate authentication (4768 with certificate issuer/serial fields) for privileged accounts from non-admin hosts. Revoke suspect certificates and publish CRLs; remember cached validation can delay effect."
   },
   {
    "h": "Remediation order",
    "md": "Fix templates first (remove supplied-subject, restrict enrolment, require approval), then CA flags and ACLs, then revoke suspect issued certs, then reset potentially impersonated privileged accounts if abuse is confirmed. Detection engineering: template-change auditing (5136/4899) and SAN-mismatch alerting become permanent controls, because ADCS drift re-creates ESC paths silently."
   }
  ],
  "tips": [
   "Alert on SAN mismatch always",
   "Preserve serials for revocation",
   "Search CA history, not only today",
   "Disable dangerous templates before debating"
  ],
  "objectives": [
   "Explain how certificate templates become privilege escalation",
   "Recognise ESC1-style enrollee-supplies-subject risk",
   "Read CA enrollment evidence: requester, template, SAN, disposition",
   "Audit templates for enrolment rights plus authentication EKU",
   "Prioritise remediation: templates, CA settings, existing certs"
  ],
  "worked": {
   "scenario": "A helpdesk user enrols in a smartcard template naming the domain administrator.",
   "steps": [
    {
     "action": "Issuance read",
     "detail": "4887 shows SAN mismatch, supplied-subject template, no approval step."
    },
    {
     "action": "Use hunt",
     "detail": "4768 certificate logon as administrator from the same workstation 20 minutes later."
    },
    {
     "action": "Response",
     "detail": "Certificate revoked by serial, template disabled, admin password reset, CA database searched for prior mismatches."
    }
   ],
   "verdict": "Confirmed ESC1-style escalation; remediation covered template, issued certs and impersonated account, in that order."
  },
  "mistakes": [
   "Fixing the template but leaving issued admin certificates valid",
   "Auditing templates while ignoring CA SAN flag",
   "Resetting admin password while attacker cert still authenticates"
  ],
  "practice": {
   "guided": "Audit three template definitions and rank ESC risk with field evidence.",
   "challenge": "Write the SAN-mismatch detection query and its exclusions. Defend the verdict with evidence."
  },
  "takeaway": "Audit issuance policy like logon policy \u2014 because attackers use it as one. That habit is what separates a defensible verdict from a guess.",
  "intro": "Active Directory Certificate Services misconfigurations let low-privilege users mint certificates as domain admins. This lesson teaches the defender view of the ESC family: template evidence, enrollment logs and remediation order.",
  "prereqs": [
   "d201-02"
  ],
  "baseline": [
   {
    "context": "SAN versus requester",
    "normal": "Matches requester identity",
    "suspicious": "Names privileged other account",
    "note": "Alert on every mismatch"
   },
   {
    "context": "Template enrolment",
    "normal": "Restricted security group",
    "suspicious": "Authenticated Users with supplied subject",
    "note": "Audit templates quarterly"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Issuance does not prove the certificate was used; hunt 4768 logons by serial."
   }
  ],
  "evidence": [
   {
    "label": "Certificate issued with mismatched SAN",
    "source": "CA enrollment log (SIMULATED training data) \u2014 synthetic training data",
    "kind": "winevent",
    "content": "EventID=4887 Requester=CORP\\j.mensah Template=UserSmartcardLogon Serial=2A:41:9C:07\nSubjectAltName=UPN=administrator@corp.example Disposition=Issued\nTemplate flags: enrollee-supplies-subject=YES enrolment=Authenticated Users approval=NO",
    "proves": "Low-privilege requester obtained a logon certificate naming the administrator.",
    "doesNotProve": "Issuance does not prove the certificate was used; hunt 4768 logons by serial."
   }
  ],
  "interview": [
   "Which four template fields combine into ESC1?",
   "Why do password resets not stop certificate impersonation?",
   "What CA flag converts safe templates into risky ones?"
  ],
  "refs": [
   {
    "label": "MITRE ATT&CK T1649 \u2014 Steal or Forge Authentication Certificates",
    "note": "Technique framing"
   },
   {
    "label": "Microsoft ADCS security guidance",
    "note": "Template and CA hardening"
   }
  ],
  "summary": {
   "keyPoints": [
    "Authentication certificates are logon credentials",
    "Broad enrolment plus supplied SAN plus auth EKU equals escalation",
    "SAN/requester mismatch is the high-fidelity alert",
    "Revoke issued certs; template fixes alone are insufficient"
   ],
   "next": "AD sequence complete; next, vulnerability prioritisation at programme scale."
  }
 },
 {
  "id": "d201-04",
  "title": "Vulnerability Prioritisation: CVSS, EPSS, KEV and Exposure",
  "mins": 22,
  "sections": [
   {
    "h": "Four signals, one queue",
    "md": "CVSS estimates technical severity if exploited. EPSS estimates probability of exploitation in the next 30 days from observed attacker behaviour. Known-exploited catalogues confirm exploitation already happens. Exposure and criticality describe your estate: internet-facing identity systems versus isolated lab hosts. A queue sorted by any single signal misleads; combine them into tiers with explicit rules."
   },
   {
    "h": "Reading EPSS honestly",
    "md": "EPSS is a probability, not a verdict: 0.40 means roughly 40 percent chance of exploitation activity in the window, vastly higher than the typical CVE near zero. Percentile context helps: top-decile EPSS deserves attention even at moderate CVSS. Scores move as exploitation evolves, so refresh prioritisation on a cadence and after major disclosures rather than freezing scan-day order."
   },
   {
    "h": "Tier design",
    "md": "A practical model: Tier 0 known-exploited plus exposed \u2014 emergency window, compensating controls immediately. Tier 1 high EPSS or critical CVSS on critical assets \u2014 short SLA. Tier 2 remaining high/medium \u2014 standard cycle. Tier 3 low \u2014 scheduled or risk-accepted with owner and expiry. Exceptions require compensating controls and a review date; silent overdue is the failure mode auditors find."
   },
   {
    "h": "Scanner operations",
    "md": "Authenticated scans find real versions and missing patches; unauthenticated scans see exposure as attackers do \u2014 run both, label results. Deduplicate by asset and CVE, track first-seen and age, and validate closure by rescan. Scanner false positives get documented evidence, not deletion. Coverage gaps (unscanned segments, cloud accounts, containers) are reported as unknown risk, not zero risk."
   },
   {
    "h": "Metrics leadership understands",
    "md": "Report exposure reduction: known-exploited count on internet assets, median age of Tier 0/1, SLA attainment, exception ageing, and coverage percentage. Tie to incidents: exploitation attempts against unpatched flaws observed by SOC. A programme that patches 10,000 lows while one exploited gateway ages is failing by the only metric attackers care about."
   }
  ],
  "tips": [
   "Refresh EPSS on cadence",
   "Label authenticated versus exposure scans",
   "Expire every exception",
   "Rescan to close"
  ],
  "objectives": [
   "Combine CVSS severity with EPSS exploitation probability",
   "Use known-exploited status as an override signal",
   "Weight exposure, asset criticality and compensating controls",
   "Set SLA tiers and exception rules with expiry",
   "Measure programme health beyond ticket counts"
  ],
  "worked": {
   "scenario": "Monday scan returns 4,000 findings; leadership asks what matters.",
   "steps": [
    {
     "action": "Tiering",
     "detail": "3 Tier 0 (KEV plus internet), 28 Tier 1, rest standard cycle \u2014 argument ends."
    },
    {
     "action": "Compensation",
     "detail": "WAF virtual patch on gateway while emergency window is scheduled."
    },
    {
     "action": "Validation",
     "detail": "Rescan after patching confirms Tier 0 zero; age metrics updated."
    }
   ],
   "verdict": "Programme story becomes exposure removed in days, not tickets touched."
  },
  "mistakes": [
   "Sorting the queue by CVSS alone",
   "Treating EPSS as certainty instead of probability",
   "Reporting patch counts while exploited exposure ages"
  ],
  "practice": {
   "guided": "Tier ten findings with CVSS, EPSS, KEV and exposure; defend two borderline calls.",
   "challenge": "Write exception rules: approver, compensating control, maximum expiry."
  },
  "takeaway": "Patch what attackers are using against what they can reach \u2014 first, provably. That habit is what separates a defensible verdict from a guess.",
  "intro": "Patch everything is not a strategy; patch the exploited and exposed first, with evidence, is. This lesson builds a defensible prioritisation model from CVSS, EPSS, known-exploited catalogues and asset exposure.",
  "prereqs": [
   "d201-03"
  ],
  "baseline": [
   {
    "context": "Queue order",
    "normal": "KEV/exposed, then EPSS/criticality",
    "suspicious": "Raw CVSS descending only",
    "note": "Review tier rules after major disclosures"
   },
   {
    "context": "Exceptions",
    "normal": "Owner, compensating control, expiry",
    "suspicious": "Silent overdue tickets",
    "note": "Age exceptions in leadership report"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Scores prioritise; they do not prove exploitation of your assets."
   }
  ],
  "evidence": [
   {
    "label": "Prioritisation queue extract with four signals",
    "source": "Vuln management platform (SIMULATED training data) \u2014 synthetic training data",
    "kind": "other",
    "content": "asset=vpn-gw-02 cve=CVE-2026-41001 cvss=9.8 epss=0.71 kev=YES exposure=internet age=2d tier=0\nasset=file-07 cve=CVE-2026-39877 cvss=9.1 epss=0.004 kev=NO exposure=internal age=41d tier=2\nasset=dc-02 cve=CVE-2026-40210 cvss=7.5 epss=0.38 kev=NO exposure=identity-tier age=6d tier=1",
    "proves": "Exploited gateway first, identity-tier high-EPSS second, internal high-CVSS low-EPSS third.",
    "doesNotProve": "Scores prioritise; they do not prove exploitation of your assets."
   }
  ],
  "interview": [
   "CVSS versus EPSS: severity or likelihood?",
   "Why does known-exploited status override score order?",
   "Which metric proves the programme works?"
  ],
  "refs": [
   {
    "label": "FIRST EPSS documentation",
    "note": "Probability model and interpretation"
   },
   {
    "label": "CISA KEV catalog guidance",
    "note": "Remediation timelines for exploited flaws"
   }
  ],
  "summary": {
   "keyPoints": [
    "Severity, probability, confirmed exploitation and exposure combine",
    "EPSS near zero is normal; high EPSS is rare and urgent",
    "Tiers with SLAs and expiring exceptions beat ad-hoc urgency",
    "Measure exploited exposure age, not ticket volume"
   ],
   "next": "Next, SBOM and software supply-chain scanning."
  }
 },
 {
  "id": "d201-05",
  "title": "SBOM, Dependency and Container Scanning",
  "mins": 20,
  "sections": [
   {
    "h": "What an SBOM is",
    "md": "A software bill of materials lists components, versions, suppliers and relationships for an application or image, in formats such as SPDX or CycloneDX. Generated at build time from lockfiles and image layers, it becomes queryable inventory: which services embed log4j, openssl or a compromised npm package, and which version. Without it, disclosure response is grep, guesswork and vendor emails."
   },
   {
    "h": "Dependency risk shapes",
    "md": "Direct dependencies you chose; transitive ones arrived with them and still execute. Version ranges, lockfiles and vendored/shaded copies decide actual exposure \u2014 a patched direct dependency can still bundle a vulnerable transitive copy. Reachability analysis asks whether vulnerable code paths are callable, refining priority, but treat unreachable claims cautiously when reflection or plugins load code dynamically."
   },
   {
    "h": "Container scanning",
    "md": "Image scans inspect OS packages and language dependencies per layer; base-image age drives much of the finding count. Fix strategy: rebuild on patched base, update dependencies, or accept with expiry \u2014 running containers do not patch themselves. Registry admission policies can block critical known-exploited components from deploying, shifting the queue left to build time."
   },
   {
    "h": "Disclosure response workflow",
    "md": "On a major component CVE: query SBOM inventory for affected versions, map to running services and exposure, tier by exploitation status, patch or mitigate (config workaround, WAF rule, feature disable), then verify new SBOMs show fixed versions. Communicate scope with inventory evidence: \"14 services, 3 internet-facing, all patched or mitigated by Friday\" is a governed answer."
   },
   {
    "h": "Inventory trust",
    "md": "SBOMs decay when builds bypass pipelines, images are hand-pushed, or runtime downloads components. Reconcile SBOM inventory against cloud/container runtime discovery and scanner findings; gaps are unknown exposure. Sign SBOMs and provenance attestations where possible so inventory itself resists tampering in supply-chain attacks."
   }
  ],
  "tips": [
   "Generate SBOMs at build time",
   "Block exploited components at registry",
   "Verify fixed versions in new SBOMs",
   "Hunt hand-pushed images"
  ],
  "objectives": [
   "Explain SBOM contents and formats at analyst depth",
   "Trace a vulnerable component to running services and exposure",
   "Distinguish direct, transitive and shaded dependencies",
   "Read container image scan results: base, layers, fix availability",
   "Respond to a supply-chain disclosure with inventory evidence"
  ],
  "worked": {
   "scenario": "A parser library CVE with public exploit code is disclosed at 09:00.",
   "steps": [
    {
     "action": "Inventory query",
     "detail": "SBOM search finds 2 services on vulnerable versions, 1 internet-facing and reachable."
    },
    {
     "action": "Mitigation",
     "detail": "WAF rule and upload-size limit on checkout-api while rebuild proceeds."
    },
    {
     "action": "Verification",
     "detail": "New image SBOM shows fixed version; registry policy blocks old digest."
    }
   ],
   "verdict": "Scope answered in under an hour from inventory, not archaeology."
  },
  "mistakes": [
   "Grepping repos while running images differ",
   "Patching direct dependency, missing shaded transitive copy",
   "Accepting unreachable claims without code-path evidence"
  ],
  "practice": {
   "guided": "Trace a component through SBOM, services and exposure into a tier decision.",
   "challenge": "List three ways SBOM inventory silently becomes untrustworthy."
  },
  "takeaway": "Know your components before the disclosure, or spend the incident finding out. That habit is what separates a defensible verdict from a guess.",
  "intro": "When a library flaw drops, the first question is where that component runs. Software bills of materials and dependency scanning answer it in minutes instead of weeks \u2014 if the inventory is trustworthy.",
  "prereqs": [
   "d201-04"
  ],
  "baseline": [
   {
    "context": "Inventory coverage",
    "normal": "Build-generated SBOM per deployed image",
    "suspicious": "Hand-pushed images with no SBOM",
    "note": "Reconcile against runtime discovery"
   },
   {
    "context": "Dependency fix",
    "normal": "Lockfile updated and image rebuilt",
    "suspicious": "Manifest edited, image unchanged",
    "note": "Verify fixed version in new SBOM"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "SBOM presence does not prove runtime loading; confirm with service evidence."
   }
  ],
  "evidence": [
   {
    "label": "SBOM query result for a disclosed component",
    "source": "SBOM platform export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "other",
    "content": "component=libxml2 version=2.11.4 cve=CVE-2026-41500 epss=0.44 kev=NO\nservices=checkout-api (internet), invoice-worker (internal), image=base/debian:12.5\nfixed_version=2.11.7 reachability=parser reachable in checkout-api",
    "proves": "One internet service runs the vulnerable reachable component; fix exists.",
    "doesNotProve": "SBOM presence does not prove runtime loading; confirm with service evidence."
   }
  ],
  "interview": [
   "Direct versus transitive dependency risk?",
   "Why rebuild images instead of patching containers?",
   "What does reachability add to prioritisation?"
  ],
  "refs": [
   {
    "label": "CycloneDX specification overview",
    "note": "SBOM format and fields"
   },
   {
    "label": "NIST SSDF SP 800-218",
    "note": "Secure software development practices"
   }
  ],
  "summary": {
   "keyPoints": [
    "SBOM turns disclosure panic into inventory query",
    "Transitive and shaded copies still execute",
    "Rebuild and verify by new SBOM, not intention",
    "Reconcile inventory against runtime reality"
   ],
   "next": "SOC-301 next: DFIR and malware depth with artifact exercises."
  }
 }
]
