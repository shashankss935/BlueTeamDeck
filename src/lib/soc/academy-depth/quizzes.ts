// Batch B depth quizzes — SERVER-SIDE ONLY (answers + explanations).
// Imported exclusively by academy-quiz-bank; never from client code.
import type { QuizBankEntry } from '../academy-quiz-types'

export const DEPTH_LESSON_QUIZZES: QuizBankEntry[] = [
 {
  "id": "d101-01",
  "questions": [
   {
    "q": "A payroll hostname suddenly presents a certificate from a new public CA instead of the internal CA baseline. What is the best first classification?",
    "options": [
     "Normal expiry, close the ticket, based on the available evidence",
     "Possible impersonation until migration is proven",
     "Proof the site is safe because TLS works",
     "A hashing failure in the browser, without checking other sources"
    ],
    "answer": 1,
    "explain": "Issuer change against baseline is the signal; capture the chain and falsify legitimate migration before closing.",
    "hint": "Revisit 'Cryptography and PKI for Analysts' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Which statement correctly separates hashing from encryption?",
    "options": [
     "Hashing hides data with a shared key, based on the available evidence",
     "Encryption produces a fixed-length fingerprint, as the default assumption",
     "Hashing fingerprints one-way; encryption protects confidentiality",
     "Signatures encrypt bulk data quickly, without checking other sources"
    ],
    "answer": 2,
    "explain": "Hashes are one-way fingerprints; symmetric encryption protects bulk data; signatures prove integrity and origin.",
    "hint": "Revisit 'Cryptography and PKI for Analysts' and weigh which option the evidence pattern supports."
   },
   {
    "q": "A binary has a valid code signature from an unknown signer. What does that prove?",
    "options": [
     "The binary is benign and vendor-approved",
     "It was signed by whoever held that private key",
     "The file cannot contain malware, based on the available evidence",
     "The signer identity is the software vendor"
    ],
    "answer": 1,
    "explain": "A valid signature proves key possession and integrity, not safety or vendor identity.",
    "hint": "Revisit 'Cryptography and PKI for Analysts' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Why does certificate revocation not instantly protect every client?",
    "options": [
     "Revoked certificates become self-signed, based on the available evidence",
     "Some clients fail open when status checks cannot complete",
     "Revocation deletes the private key everywhere",
     "Browsers ignore expiry after revocation, without checking other sources"
    ],
    "answer": 1,
    "explain": "CRL/OCSP checking is imperfect and often fails open, so revoked certificates may still be accepted.",
    "hint": "Revisit 'Cryptography and PKI for Analysts' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Which set should an analyst capture from a suspicious certificate first?",
    "options": [
     "Only the hostname and screenshot, based on the available evidence",
     "Serial, issuer, validity dates, host and IP",
     "The private key and session cookie",
     "User password and browser history"
    ],
    "answer": 1,
    "explain": "Serial, issuer, dates, host and IP are the pivots for scoping and comparison.",
    "hint": "Revisit 'Cryptography and PKI for Analysts' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d101-02",
  "questions": [
   {
    "q": "A compromised workstation cannot reach DC or backup segments due to firewall denies. What does that most directly change?",
    "options": [
     "The malware family identification",
     "Incident blast radius and scoping",
     "The user's password strength, based on the available evidence",
     "Certificate validity on the host"
    ],
    "answer": 1,
    "explain": "Segmentation reachability defines whether one host becomes an enterprise incident.",
    "hint": "Revisit 'Security Architecture and Zero Trust in Practice' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Zero Trust policy decisions should primarily use which inputs?",
    "options": [
     "Network location alone, without checking other sources",
     "Identity, device health and context",
     "Time of day only, based on the available evidence",
     "Whether traffic is internal"
    ],
    "answer": 1,
    "explain": "Zero Trust verifies explicitly using identity, device posture and context, not location.",
    "hint": "Revisit 'Security Architecture and Zero Trust in Practice' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Denied zone-crossing logs during an incident are best treated as what?",
    "options": [
     "Noise to delete before reporting, as the default assumption",
     "Evidence boundaries held and a map of attacker attempts",
     "Proof the host is clean, based on the available evidence",
     "A reason to open the firewall, without checking other sources"
    ],
    "answer": 1,
    "explain": "Denies prove paths were closed and show what was attempted next. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Security Architecture and Zero Trust in Practice' and weigh which option the evidence pattern supports."
   },
   {
    "q": "An internet-facing storage bucket is opened by an admin action. How should SOC treat it?",
    "options": [
     "As a logged architecture change with actor and exposure window",
     "As a user error with no evidence value, as the default assumption",
     "As proof data was stolen, based on the available evidence",
     "As outside SOC scope entirely, without checking other sources"
    ],
    "answer": 0,
    "explain": "Cloud architecture changes are control-plane actions with actor, time and reachable data.",
    "hint": "Revisit 'Security Architecture and Zero Trust in Practice' and weigh which option the evidence pattern supports."
   },
   {
    "q": "What belongs in a ticket when an attack succeeded through a missing boundary?",
    "options": [
     "Only reimage confirmation, based on the available evidence",
     "Attack path, missing control, owner and risk recommendation",
     "Blame for the user who clicked, as the default assumption",
     "A request to disable logging, without checking other sources"
    ],
    "answer": 1,
    "explain": "Architecture findings need path, control gap, owner and risk so they get fixed.",
    "hint": "Revisit 'Security Architecture and Zero Trust in Practice' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d101-03",
  "questions": [
   {
    "q": "Which pairing is correct?",
    "options": [
     "Governance proves controls; compliance sets appetite, without checking other sources",
     "Governance owns accountability and appetite; compliance proves required controls",
     "Risk management writes laws; governance patches systems, as the default assumption",
     "Compliance owns risk acceptance for leadership, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Governance decides accountability/appetite, risk treats threats, compliance proves controls.",
    "hint": "Revisit 'Governance, Risk and Compliance for the SOC' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Why do triage timestamps carry legal weight?",
    "options": [
     "They set analyst shift patterns, based on the available evidence",
     "Discovery time can start breach notification clocks",
     "Auditors only check ticket titles",
     "UTC timestamps encrypt evidence, without checking other sources"
    ],
    "answer": 1,
    "explain": "Notification windows often run from discovery or determination, making first-known time significant.",
    "hint": "Revisit 'Governance, Risk and Compliance for the SOC' and weigh which option the evidence pattern supports."
   },
   {
    "q": "A strong risk statement names which elements?",
    "options": [
     "Asset, threat scenario, likelihood, impact, owner and controls",
     "Only a colour rating and deadline, as the default assumption",
     "Event IDs and IP addresses only, based on the available evidence",
     "Vendor name and product version, without checking other sources"
    ],
    "answer": 0,
    "explain": "Actionable risk statements name asset, scenario, likelihood, impact, owner and controls.",
    "hint": "Revisit 'Governance, Risk and Compliance for the SOC' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Who should determine whether an incident is a reportable breach?",
    "options": [
     "The L1 analyst alone at closure, without checking other sources",
     "Governed process involving legal/compliance",
     "The attacker notification email",
     "The scanner vendor, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Analysts state facts; reportable-breach determination is a governed legal/compliance decision.",
    "hint": "Revisit 'Governance, Risk and Compliance for the SOC' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Which ticket closure survives audit sampling best?",
    "options": [
     "Looks fine, closed, based on the available evidence, in the ordinary course of triage",
     "Evidence examined, verdict reasoning, UTC times, actions and approver",
     "User said it was expected, without checking other sources",
     "No alerts since, probably benign, as the default assumption"
    ],
    "answer": 1,
    "explain": "Audit-ready tickets let a stranger replay evidence, reasoning, times and approvals.",
    "hint": "Revisit 'Governance, Risk and Compliance for the SOC' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d101-04",
  "questions": [
   {
    "q": "SPF and DKIM pass for mailer-7.example while DMARC fails for the visible From domain. What is happening?",
    "options": [
     "Message is fully authenticated and safe, as the default assumption",
     "Alignment failure: authentication does not match visible From",
     "DKIM pass overrides DMARC always, based on the available evidence",
     "The gateway stamp must be forged, without checking other sources"
    ],
    "answer": 1,
    "explain": "DMARC requires SPF or DKIM alignment with the visible From domain. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Artifact Pack: Headers, URLs and Attachments' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Which Received header stamps are most trustworthy?",
    "options": [
     "The earliest hops supplied by sender",
     "Your own gateway stamps added on receipt",
     "Display name in the From header",
     "Subject line timestamps, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Sender can forge early hops; your gateway stamps are your evidence. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Artifact Pack: Headers, URLs and Attachments' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Attachment named Bank_Update.pdf.html with HTML content indicates what?",
    "options": [
     "A normal PDF with long name, without checking other sources",
     "Type mismatch: HTML credential form posing as PDF",
     "Encrypted archive needing password",
     "Signed vendor document, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Extension versus actual type mismatch is a classic phishing attachment tell.",
    "hint": "Revisit 'Phishing Artifact Pack: Headers, URLs and Attachments' and weigh which option the evidence pattern supports."
   },
   {
    "q": "After dissecting one phish, what turns analysis into response?",
    "options": [
     "Closing the reporting user's ticket",
     "Tenant-wide sibling search, purge and click scope",
     "Forwarding sample to all staff, based on the available evidence",
     "Deleting headers to save space, without checking other sources"
    ],
    "answer": 1,
    "explain": "Scope search and purge protect recipients beyond the reporter. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Artifact Pack: Headers, URLs and Attachments' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Why defang URLs before sharing indicators?",
    "options": [
     "To make them shorter, based on the available evidence",
     "To prevent accidental clicks during analysis",
     "To hide them from auditors",
     "To convert them to hashes, without checking other sources"
    ],
    "answer": 1,
    "explain": "Defanging prevents accidental execution while preserving the indicator.",
    "hint": "Revisit 'Phishing Artifact Pack: Headers, URLs and Attachments' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d101-05",
  "questions": [
   {
    "q": "Attackers rotate phishing domains weekly but reuse the same HTML kit. Best clustering key?",
    "options": [
     "Sender display name only, without checking other sources",
     "Kit structure plus lure and infrastructure patterns",
     "Subject line punctuation, as the default assumption",
     "Recipient job titles, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Kits persist longer than domains; cluster on several signals. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Campaign Clustering and Response' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Correct response order after confirmed credential submission is what?",
    "options": [
     "Reset password only, then close, as the default assumption",
     "Revoke sessions, reset password, review MFA and mailbox rules",
     "Purge mail and ignore identity, without checking other sources",
     "Block domain and wait a week, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Stolen tokens survive resets, so revoke sessions and audit persistence.",
    "hint": "Revisit 'Phishing Campaign Clustering and Response' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Exposure funnel reporting should include which stages?",
    "options": [
     "Only blocked count, based on the available evidence",
     "Delivered, clicked, replied and submitted counts",
     "Vendor marketing numbers, without checking other sources",
     "Opened count as certain fact, as the default assumption"
    ],
    "answer": 1,
    "explain": "The funnel measures harm stages needing different actions. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Campaign Clustering and Response' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Why audit mailbox rules after phishing compromise?",
    "options": [
     "Rules prove email delivery, based on the available evidence",
     "Auto-forward/hide rules enable BEC persistence",
     "Rules reset passwords automatically",
     "Rules are required for purge, without checking other sources"
    ],
    "answer": 1,
    "explain": "Hidden forwarding rules monetise mailbox access through fraud. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Campaign Clustering and Response' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Which metric best shows reporting culture improving?",
    "options": [
     "More spam received, based on the available evidence",
     "Falling time from delivery to first user report",
     "Longer subject lines, without checking other sources",
     "Fewer mailboxes in tenant, as the default assumption"
    ],
    "answer": 1,
    "explain": "Time-to-first-report trends show users acting as sensors. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Campaign Clustering and Response' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d101-06",
  "questions": [
   {
    "q": "A CVSS 9.8 local flaw versus 7.5 remote flaw on VPN gateway: which may rank first?",
    "options": [
     "Always the 9.8 by number, based on the available evidence",
     "The exposed gateway flaw with remote exploitation",
     "Neither until annual patch cycle, without checking other sources",
     "The one with longer CVE description"
    ],
    "answer": 1,
    "explain": "Reachability and exploitability can outrank raw score. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Language: CVE, CVSS and Exposure' and weigh which option the evidence pattern supports."
   },
   {
    "q": "What does the CVSS vector add beyond the score?",
    "options": [
     "Attack requirements and impact breakdown",
     "Exploit code itself, without checking other sources",
     "Asset owner name, based on the available evidence",
     "Patch download link"
    ],
    "answer": 0,
    "explain": "The vector shows vector, complexity, privileges, interaction and impacts.",
    "hint": "Revisit 'Vulnerability Language: CVE, CVSS and Exposure' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Scanner matches a banner but build is patched. Correct handling?",
    "options": [
     "Emergency patch anyway silently",
     "Document false positive with version evidence",
     "Delete finding without note, based on the available evidence",
     "Escalate as confirmed breach, without checking other sources"
    ],
    "answer": 1,
    "explain": "Version evidence documents false positives for audit. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Language: CVE, CVSS and Exposure' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Known-exploited plus internet-facing status should trigger what?",
    "options": [
     "Routine monthly queue, based on the available evidence",
     "Urgent patching with compensating controls meanwhile",
     "Risk acceptance without owner, as the default assumption",
     "Scanner rescan next quarter, without checking other sources"
    ],
    "answer": 1,
    "explain": "Exploited and exposed means incident-style urgency. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Language: CVE, CVSS and Exposure' and weigh which option the evidence pattern supports."
   },
   {
    "q": "How is a vulnerability finding properly closed?",
    "options": [
     "Ticket marked done by owner",
     "Rescan or version evidence confirms fix",
     "Thirty days pass quietly, without checking other sources",
     "Scanner licence renewed, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Closure needs verification evidence, not intention. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Language: CVE, CVSS and Exposure' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d201-01",
  "questions": [
   {
    "q": "RC4-HMAC TGS requests for 43 SPNs from a workstation in an AES estate most likely indicate what?",
    "options": [
     "Normal application behaviour",
     "Kerberoasting ticket harvesting",
     "Domain controller replication",
     "Password expiry process, based on the available evidence"
    ],
    "answer": 1,
    "explain": "RC4 downgrade plus SPN cardinality from a workstation is the roasting pattern.",
    "hint": "Revisit 'Kerberoasting Detection and Response' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Why does response rotate targeted service passwords?",
    "options": [
     "Requester password was cracked offline, as the default assumption",
     "Harvested tickets are encrypted with service account hashes",
     "4769 events delete service accounts, without checking other sources",
     "gMSA requires user resets, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Offline cracking targets service passwords inside harvested tickets. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Kerberoasting Detection and Response' and weigh which option the evidence pattern supports."
   },
   {
    "q": "What makes a service account crack-resistant?",
    "options": [
     "Human-chosen memorable password, without checking other sources",
     "Long random password or gMSA automatic rotation",
     "SPN removed from DNS, based on the available evidence",
     "Account hidden from address book"
    ],
    "answer": 1,
    "explain": "Long random or managed passwords make offline cracking impractical. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Kerberoasting Detection and Response' and weigh which option the evidence pattern supports."
   },
   {
    "q": "4769 evidence alone does not prove what?",
    "options": [
     "Tickets were requested",
     "A password has already been cracked",
     "Encryption type used, based on the available evidence",
     "Requesting account identity"
    ],
    "answer": 1,
    "explain": "Cracking happens offline after harvesting; logons must be hunted separately.",
    "hint": "Revisit 'Kerberoasting Detection and Response' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Best detection design for roasting combines which fields?",
    "options": [
     "Any single 4769 event, as the default assumption, in the ordinary course of triage",
     "RC4 type, SPN cardinality, source role and baseline",
     "Failed logons only, without checking other sources",
     "Printer SPNs only, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Pattern fields separate roasting from application baseline. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Kerberoasting Detection and Response' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d201-02",
  "questions": [
   {
    "q": "DS-Replication-Get-Changes-All exercised from a workstation means what?",
    "options": [
     "Normal backup behaviour, without checking other sources",
     "DCSync-capable rights used outside DC baseline",
     "Kerberos ticket renewal, as the default assumption",
     "Group policy refresh, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Replication-all from non-DC is domain-compromise evidence. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DCSync, Delegation Abuse and Replication Rights' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Why rotate krbtgt twice after confirmed DCSync?",
    "options": [
     "To change domain name, without checking other sources",
     "Invalidate forged golden tickets using exposed krbtgt hash",
     "To reset workstation passwords, as the default assumption",
     "To clear event logs, based on the available evidence, in the ordinary course of triage"
    ],
    "answer": 1,
    "explain": "Exposed krbtgt enables golden tickets; double rotation invalidates them.",
    "hint": "Revisit 'DCSync, Delegation Abuse and Replication Rights' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Resource-based constrained delegation risk centres on what?",
    "options": [
     "Write access to computer object enables impersonation control",
     "Printer sharing permissions, as the default assumption",
     "DNS record ownership, based on the available evidence, in the ordinary course of triage",
     "Mailbox delegation only, without checking other sources"
    ],
    "answer": 0,
    "explain": "RBCD control sits with resource owner; write access becomes impersonation power.",
    "hint": "Revisit 'DCSync, Delegation Abuse and Replication Rights' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Persistence attackers plant that password resets do not remove includes what?",
    "options": [
     "Replication ACL grants and delegation settings",
     "Desktop wallpaper policy, as the default assumption",
     "Browser bookmarks, without checking other sources",
     "Printer drivers, based on the available evidence"
    ],
    "answer": 0,
    "explain": "ACL and delegation grants survive password resets. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DCSync, Delegation Abuse and Replication Rights' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Legitimate replication sources should be baselined by what?",
    "options": [
     "Any service account, based on the available evidence",
     "DCs and known sync servers by host and schedule",
     "Workstations during business hours",
     "Vendor support accounts, without checking other sources"
    ],
    "answer": 1,
    "explain": "Baseline replicators by identity, host and schedule. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DCSync, Delegation Abuse and Replication Rights' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d201-03",
  "questions": [
   {
    "q": "ESC1 dangerous template combination is which set?",
    "options": [
     "Restricted enrolment, approval, no SAN supply, as the default assumption",
     "Broad enrolment, enrollee-supplies-subject, auth EKU, no approval",
     "Long validity only, based on the available evidence, in the ordinary course of triage",
     "Smartcard hardware required, without checking other sources"
    ],
    "answer": 1,
    "explain": "Those four fields let low-privilege users mint logon certs as others. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'ADCS Abuse Detection: ESC Paths for Defenders' and weigh which option the evidence pattern supports."
   },
   {
    "q": "SAN naming administrator while requester is helpdesk user indicates what?",
    "options": [
     "Normal smartcard renewal",
     "Certificate impersonation issuance",
     "Expired CA database, based on the available evidence",
     "Kerberos delegation, without checking other sources"
    ],
    "answer": 1,
    "explain": "SAN/requester mismatch is high-fidelity ADCS abuse evidence. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'ADCS Abuse Detection: ESC Paths for Defenders' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Fixing the template but leaving issued admin certificates valid results in what?",
    "options": [
     "Full remediation, based on the available evidence",
     "Attacker can still authenticate with issued cert",
     "CA automatically revokes all certs",
     "Admin password changes cert, without checking other sources"
    ],
    "answer": 1,
    "explain": "Issued certificates must be revoked by serial. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'ADCS Abuse Detection: ESC Paths for Defenders' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Which CA flag can convert safe templates into ESC1-like risk?",
    "options": [
     "EDITF_ATTRIBUTESUBJECTALTNAME2 allowing SAN in requests",
     "CRL publication interval, as the default assumption, in the ordinary course of triage",
     "CA backup schedule, based on the available evidence",
     "Template display name, without checking other sources"
    ],
    "answer": 0,
    "explain": "That flag lets requesters add SANs regardless of template design. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'ADCS Abuse Detection: ESC Paths for Defenders' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Hunting historical ADCS abuse should search what?",
    "options": [
     "Only today's enrolments, as the default assumption",
     "CA issued database for SAN/requester mismatches",
     "Printer certificates, based on the available evidence",
     "Expired user passwords, without checking other sources"
    ],
    "answer": 1,
    "explain": "Attackers may already hold valid impersonation certificates. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'ADCS Abuse Detection: ESC Paths for Defenders' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d201-04",
  "questions": [
   {
    "q": "EPSS 0.71 for a CVE means approximately what?",
    "options": [
     "71 percent severity score, without checking other sources",
     "High probability of exploitation activity in next 30 days",
     "71 hosts affected, based on the available evidence",
     "Patch is 71 percent effective, as the default assumption"
    ],
    "answer": 1,
    "explain": "EPSS estimates exploitation probability, not severity. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Prioritisation: CVSS, EPSS, KEV and Exposure' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Tier 0 in a sound model is defined by what?",
    "options": [
     "Highest CVSS only, based on the available evidence",
     "Known-exploited plus exposed assets",
     "Oldest findings first, without checking other sources",
     "Vendor critical label alone"
    ],
    "answer": 1,
    "explain": "Confirmed exploitation plus exposure overrides score order. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Prioritisation: CVSS, EPSS, KEV and Exposure' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Authenticated versus unauthenticated scans differ how?",
    "options": [
     "Authenticated sees real versions; unauthenticated sees attacker exposure",
     "Only unauthenticated finds patches, without checking other sources",
     "Authenticated scans are always false positives, as the default assumption",
     "No operational difference, based on the available evidence, in the ordinary course of triage"
    ],
    "answer": 0,
    "explain": "Both views are needed and should be labelled. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Prioritisation: CVSS, EPSS, KEV and Exposure' and weigh which option the evidence pattern supports."
   },
   {
    "q": "A valid vulnerability exception requires what?",
    "options": [
     "Silent overdue status, as the default assumption",
     "Owner, compensating control and expiry date",
     "Scanner deletion, based on the available evidence",
     "Leadership ignorance, without checking other sources"
    ],
    "answer": 1,
    "explain": "Exceptions expire and carry compensating controls. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Prioritisation: CVSS, EPSS, KEV and Exposure' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Best programme metric for leadership is what?",
    "options": [
     "Total tickets touched, as the default assumption, in the ordinary course of triage",
     "Known-exploited exposure count and age on internet assets",
     "Scanner page count, based on the available evidence",
     "Average CVSS of lows, without checking other sources"
    ],
    "answer": 1,
    "explain": "Exploited exposure age measures attacker-relevant risk. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Prioritisation: CVSS, EPSS, KEV and Exposure' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d201-05",
  "questions": [
   {
    "q": "An SBOM primarily answers which disclosure question?",
    "options": [
     "Who attacked us, based on the available evidence",
     "Where does this component version run",
     "What is the CVSS vector",
     "Which user clicked, without checking other sources"
    ],
    "answer": 1,
    "explain": "SBOM inventory maps components to services and versions. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SBOM, Dependency and Container Scanning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Transitive dependencies matter because they what?",
    "options": [
     "Never execute, based on the available evidence",
     "Arrive with direct dependencies and still run",
     "Are always patched automatically",
     "Only affect documentation, without checking other sources"
    ],
    "answer": 1,
    "explain": "Transitive and shaded copies execute and carry flaws. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SBOM, Dependency and Container Scanning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Container image vulnerability fix normally requires what?",
    "options": [
     "Patching running container in place forever, as the default assumption",
     "Rebuilding image on fixed base/dependencies and redeploying",
     "Renaming the image tag, without checking other sources",
     "Deleting scan results, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Images are rebuilt; running containers do not self-patch. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SBOM, Dependency and Container Scanning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Reachability analysis refines priority by asking what?",
    "options": [
     "Whether vulnerable code paths are callable",
     "Whether component name is long",
     "Whether SBOM format is JSON, without checking other sources",
     "Whether service has logo, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Callable vulnerable paths raise real risk. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SBOM, Dependency and Container Scanning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "SBOM trust decays when what happens?",
    "options": [
     "Builds bypass pipeline or images are hand-pushed",
     "Lockfiles are committed, without checking other sources",
     "Registry policies block criticals",
     "Provenance is signed, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Untracked builds create unknown exposure. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SBOM, Dependency and Container Scanning' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d301-01",
  "questions": [
   {
    "q": "Why capture memory before rebooting a suspect host?",
    "options": [
     "Memory is easier to hash, based on the available evidence",
     "Fileless payloads, keys and live connections exist only there",
     "Disk imaging requires reboot first, as the default assumption",
     "Logs are stored only in RAM, without checking other sources"
    ],
    "answer": 1,
    "explain": "Volatility order preserves evidence reboot destroys. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Memory Forensics: Processes, Injection and Hidden Code' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Wrong-path svchost with unbacked RWX region and external connection indicates what?",
    "options": [
     "Normal Windows update, based on the available evidence",
     "Masquerading or injected payload needing extraction",
     "Printer service activity, without checking other sources",
     "Benign JIT in every case, as the default assumption"
    ],
    "answer": 1,
    "explain": "Flag stack requires region dump and content analysis. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Memory Forensics: Processes, Injection and Hidden Code' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Unbacked executable memory alone does not prove injection because what also creates it?",
    "options": [
     "JIT runtimes and packers",
     "DNS cache, based on the available evidence",
     "Event log service",
     "File explorer icons"
    ],
    "answer": 0,
    "explain": "Context and extracted content separate benign from malicious. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Memory Forensics: Processes, Injection and Hidden Code' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Memory image evidence needs which provenance?",
    "options": [
     "Analyst nickname only, based on the available evidence",
     "Capture tool, time, operator, hash and clock offset",
     "Screenshot of desktop, without checking other sources",
     "User consent form only, as the default assumption"
    ],
    "answer": 1,
    "explain": "Provenance makes memory findings defensible. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Memory Forensics: Processes, Injection and Hidden Code' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Attributing C2 connection to injected process uses which mapping?",
    "options": [
     "Process name alone",
     "Connection-to-PID mapping from memory",
     "File extension, based on the available evidence",
     "Desktop wallpaper, without checking other sources"
    ],
    "answer": 1,
    "explain": "PID mapping attributes network activity correctly. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Memory Forensics: Processes, Injection and Hidden Code' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d301-02",
  "questions": [
   {
    "q": "Timestomping tell in MFT analysis is what?",
    "options": [
     "$SI and $FN agree closely, without checking other sources",
     "$SI years older than $FN and USN sequence",
     "File size is large, based on the available evidence",
     "Parent folder is Downloads"
    ],
    "answer": 1,
    "explain": "Timestamp-set disagreement exposes backdating. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Disk Forensics: MFT, USN Journal and Deleted Files' and weigh which option the evidence pattern supports."
   },
   {
    "q": "USN journal reason sequence FILE_CREATE, RENAME to exe, FILE_DELETE suggests what?",
    "options": [
     "Normal document editing",
     "Dropper create-rename-delete cycle",
     "Backup rotation, based on the available evidence",
     "Windows update cleanup always"
    ],
    "answer": 1,
    "explain": "Filesystem sequence tells the dropper story. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Disk Forensics: MFT, USN Journal and Deleted Files' and weigh which option the evidence pattern supports."
   },
   {
    "q": "MFT presence of a deleted executable does not prove what?",
    "options": [
     "File existed with recorded metadata",
     "Execution occurred",
     "Record survived deletion",
     "Name and size were recorded"
    ],
    "answer": 1,
    "explain": "Execution needs prefetch, Amcache or EDR corroboration. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Disk Forensics: MFT, USN Journal and Deleted Files' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Carved file content without MFT metadata carries what confidence?",
    "options": [
     "Highest attribution confidence",
     "Useful content but weak name/time attribution",
     "Proof of user intent, based on the available evidence",
     "Automatic chain of custody, without checking other sources"
    ],
    "answer": 1,
    "explain": "Carving recovers fragments without filesystem context. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Disk Forensics: MFT, USN Journal and Deleted Files' and weigh which option the evidence pattern supports."
   },
   {
    "q": "USN journal limitation analysts must state is what?",
    "options": [
     "It never logs deletes, based on the available evidence",
     "Rolling retention bounds the window",
     "It only records printers",
     "Timestamps are always forged"
    ],
    "answer": 1,
    "explain": "Journal wrap creates bounded gaps. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Disk Forensics: MFT, USN Journal and Deleted Files' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d301-03",
  "questions": [
   {
    "q": "Security record IDs jump by 56 around an 1102 event. Arithmetic proves what?",
    "options": [
     "Contents of missing records",
     "Missing records bounded in time",
     "Attacker identity, based on the available evidence",
     "Data was exfiltrated"
    ],
    "answer": 1,
    "explain": "Gap arithmetic proves absence and bounds, not contents. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Event Log Forensics: EVTX Gaps, Clearing and Carving' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Event 1102 records what?",
    "options": [
     "Successful logon",
     "Audit log cleared",
     "Service installed",
     "Password changed"
    ],
    "answer": 1,
    "explain": "1102 is audit log cleared in Security channel. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Event Log Forensics: EVTX Gaps, Clearing and Carving' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Before calling a record gap attacker deletion, check what?",
    "options": [
     "Rollover policy, service health and forwarding loss",
     "Desktop icons, based on the available evidence",
     "User job title, as the default assumption, in the ordinary course of triage",
     "Printer queue, without checking other sources"
    ],
    "answer": 0,
    "explain": "Benign causes must be falsified first. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Event Log Forensics: EVTX Gaps, Clearing and Carving' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Best architectural defence against local log clearing is what?",
    "options": [
     "Larger local log files only, as the default assumption",
     "Near-real-time forwarding off-host with gap alerting",
     "Disabling Sysmon, based on the available evidence",
     "Weekly manual export, without checking other sources"
    ],
    "answer": 1,
    "explain": "Forwarded copies survive host compromise. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Event Log Forensics: EVTX Gaps, Clearing and Carving' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Carved evtx records should be reported with what?",
    "options": [
     "No integrity notes, without checking other sources",
     "Source offset, CRC validity and alignment with forwarded copies",
     "Only event count, based on the available evidence",
     "Attacker name assumed, as the default assumption, in the ordinary course of triage"
    ],
    "answer": 1,
    "explain": "Recovery provenance determines confidence. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Event Log Forensics: EVTX Gaps, Clearing and Carving' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d301-04",
  "questions": [
   {
    "q": "Import trio VirtualAllocEx, WriteProcessMemory, CreateRemoteThread suggests what capability?",
    "options": [
     "Printing, based on the available evidence",
     "Process injection",
     "DNS resolution",
     "File compression"
    ],
    "answer": 1,
    "explain": "That trio is classic remote injection capability. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Malware Static Triage: PE Structure, Strings and Imports' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Sparse imports plus high-entropy section most likely indicates what?",
    "options": [
     "Signed vendor installer always",
     "Packed loader hiding capabilities",
     "Text document, based on the available evidence",
     "Empty executable, without checking other sources"
    ],
    "answer": 1,
    "explain": "Packing hides imports and compresses payload. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Malware Static Triage: PE Structure, Strings and Imports' and weigh which option the evidence pattern supports."
   },
   {
    "q": "High entropy alone does not prove malice because what also packs?",
    "options": [
     "Legitimate installers and protectors",
     "Plain text files",
     "Registry hives, without checking other sources",
     "Event logs, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Context separates installer compression from loaders. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Malware Static Triage: PE Structure, Strings and Imports' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Static triage confidence should be phrased as what?",
    "options": [
     "Behaviour observed, without checking other sources",
     "Capability indicated, not observed",
     "Family attributed certainly",
     "Safe to run, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Static analysis indicates capability; dynamic observes behaviour. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Malware Static Triage: PE Structure, Strings and Imports' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Strings extracted from a sample are best treated as what?",
    "options": [
     "Proof of C2 contact, based on the available evidence",
     "Hunt leads needing corroboration",
     "Attribution evidence alone",
     "Safe indicators to click"
    ],
    "answer": 1,
    "explain": "Strings can be planted or unused. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Malware Static Triage: PE Structure, Strings and Imports' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d301-05",
  "questions": [
   {
    "q": "Safe detonation design includes which controls?",
    "options": [
     "Production credentials and real network",
     "Isolation, snapshots, simulated services and monitoring",
     "Shared drives for realism, based on the available evidence",
     "Analyst workstation execution, without checking other sources"
    ],
    "answer": 1,
    "explain": "Isolation plus fake services elicits behaviour safely. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Dynamic Analysis and Malware Config Extraction' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Highest-value dynamic output for clustering is what?",
    "options": [
     "File size, based on the available evidence, in the ordinary course of triage",
     "Extracted config: C2, campaign ID, mutex and keys",
     "Sandbox wallpaper, without checking other sources",
     "Run duration alone, as the default assumption"
    ],
    "answer": 1,
    "explain": "Config clusters campaigns beyond changing hashes. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Dynamic Analysis and Malware Config Extraction' and weigh which option the evidence pattern supports."
   },
   {
    "q": "After detonation identifies C2 pattern, immediate scope question is what?",
    "options": [
     "Sample compile time, without checking other sources",
     "Who contacted this infrastructure before today",
     "Sandbox vendor name, as the default assumption",
     "Analyst shift end, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Retrospective hunt finds true scope. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Dynamic Analysis and Malware Config Extraction' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Behaviour report reading order recommended is what?",
    "options": [
     "Network only, based on the available evidence",
     "Process tree, persistence, defence impairment, network",
     "Registry only, as the default assumption, in the ordinary course of triage",
     "Strings only, without checking other sources"
    ],
    "answer": 1,
    "explain": "Process lineage frames every later artefact. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Dynamic Analysis and Malware Config Extraction' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Sandbox behaviour limitation is what?",
    "options": [
     "It proves host behaviour exactly",
     "Triggers and environment can change behaviour",
     "It cannot show network, without checking other sources",
     "Config never extracts, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Environment-dependent evidence needs caveats. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Dynamic Analysis and Malware Config Extraction' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d301-06",
  "questions": [
   {
    "q": "Collection order in DFIR follows what principle?",
    "options": [
     "Alphabetical by tool, based on the available evidence",
     "Volatility and value with custody preserved",
     "Easiest evidence first, without checking other sources",
     "Leadership preference only"
    ],
    "answer": 1,
    "explain": "Volatile evidence first bounds conclusions. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR Artifact Exercise: One Host, Every Source' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Contradicting artefacts should be handled how?",
    "options": [
     "Average them, based on the available evidence",
     "Investigate; stronger source wins with reasoning",
     "Delete weaker source silently, as the default assumption",
     "Report both as equal fact, without checking other sources"
    ],
    "answer": 1,
    "explain": "Timestomped fields lose to corroborated sources. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR Artifact Exercise: One Host, Every Source' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Fleet scoping from one host uses which artefacts?",
    "options": [
     "Only hostname, based on the available evidence",
     "Hash, mutex, config, C2 and persistence values",
     "User first name, as the default assumption",
     "Desktop theme, without checking other sources"
    ],
    "answer": 1,
    "explain": "Artefacts become fleet queries. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR Artifact Exercise: One Host, Every Source' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Observed versus inferred separation means what?",
    "options": [
     "Timeline rows are facts; analysis text carries inference",
     "All statements are facts, as the default assumption, in the ordinary course of triage",
     "Inference is forbidden, without checking other sources",
     "Unknowns are hidden, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Source-tagged facts plus labelled inference. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR Artifact Exercise: One Host, Every Source' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Report unknowns should be presented how?",
    "options": [
     "Omitted to look certain, without checking other sources",
     "Bounded with basis and confidence per finding",
     "As attacker attribution",
     "Only in appendix jokes, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Bounded unknowns let leadership act proportionately. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR Artifact Exercise: One Host, Every Source' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcloud-01",
  "questions": [
   {
    "q": "Silent Sentinel table most likely means what until proven otherwise?",
    "options": [
     "Quiet network, based on the available evidence",
     "Ingestion or connector failure",
     "Attackers stopped",
     "Retention deleted alerts"
    ],
    "answer": 1,
    "explain": "Absence must alert as detection failure mode. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Sentinel Ingestion, Connectors and Data Tiers' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Basic logs tier trade-off is what?",
    "options": [
     "Full KQL cheaper, based on the available evidence",
     "Lower cost with limited operators and retention",
     "Archive restore required, as the default assumption",
     "No ingestion cost, without checking other sources"
    ],
    "answer": 1,
    "explain": "Basic tier limits query capability. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Sentinel Ingestion, Connectors and Data Tiers' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Cost reduction should never drop which data first?",
    "options": [
     "Verbose benign firewall allows",
     "Authentication and admin-action evidence",
     "Duplicate debug logs, without checking other sources",
     "Known scanner noise, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Identity evidence stays hot. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Sentinel Ingestion, Connectors and Data Tiers' and weigh which option the evidence pattern supports."
   },
   {
    "q": "New source onboarding before analytics rules requires what?",
    "options": [
     "Rule creation immediately, as the default assumption",
     "Schema, parsing, lag, tier and health alert validation",
     "Workbook colours, based on the available evidence",
     "Incident closure, without checking other sources, in the ordinary course of triage"
    ],
    "answer": 1,
    "explain": "Unvalidated fields produce rules that never fire. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Sentinel Ingestion, Connectors and Data Tiers' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Ingestion lag affects detection how?",
    "options": [
     "No effect, based on the available evidence",
     "Adds to rule frequency for real latency",
     "Improves precision, as the default assumption",
     "Deletes entities, without checking other sources"
    ],
    "answer": 1,
    "explain": "Lag plus cadence sets detection latency. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Sentinel Ingestion, Connectors and Data Tiers' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcloud-02",
  "questions": [
   {
    "q": "NRT analytics rules cannot use which features?",
    "options": [
     "Single-table filters",
     "Joins, unions and watchlist lookups",
     "Severity settings, without checking other sources",
     "Entity mapping, based on the available evidence"
    ],
    "answer": 1,
    "explain": "NRT constraints exclude joins and watchlists. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Analytics Rules, Automation and Workbooks' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Entity mapping in analytics rules enables what?",
    "options": [
     "Prettier rule names, without checking other sources",
     "Investigable incident objects and graph correlation",
     "Lower ingestion cost, as the default assumption",
     "Automatic patching, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Entities make incidents actionable. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Analytics Rules, Automation and Workbooks' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Rule precision is measured by what?",
    "options": [
     "Lines of KQL, based on the available evidence",
     "Benign closure rate per rule over time",
     "Severity label, without checking other sources",
     "Workbook views, as the default assumption"
    ],
    "answer": 1,
    "explain": "Precision tracking drives tuning or retirement. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Analytics Rules, Automation and Workbooks' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Automation rules versus Logic App playbooks boundary is what?",
    "options": [
     "Playbooks only assign owners, without checking other sources",
     "Automation rules do native triage; playbooks reach external systems",
     "Automation rules disable accounts always, as the default assumption",
     "No difference, based on the available evidence, in the ordinary course of triage"
    ],
    "answer": 1,
    "explain": "Native versus external action layers. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Analytics Rules, Automation and Workbooks' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Exclusions in analytics rules require what?",
    "options": [
     "Permanent silent entries",
     "Owner, evidence and expiry",
     "Analyst memory, based on the available evidence",
     "Vendor approval"
    ],
    "answer": 1,
    "explain": "Exclusions decay or become blind spots. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Analytics Rules, Automation and Workbooks' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcloud-03",
  "questions": [
   {
    "q": "WINWORD spawning encoded PowerShell with external connection indicates what?",
    "options": [
     "Normal document editing, as the default assumption, in the ordinary course of triage",
     "Office-delivered script execution needing isolation and hunt",
     "ASR audit success, based on the available evidence",
     "Printer driver update, without checking other sources"
    ],
    "answer": 1,
    "explain": "Parent-child plus network pattern is high fidelity. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender XDR and Defender for Endpoint' and weigh which option the evidence pattern supports."
   },
   {
    "q": "ASR audit-mode hits mean what?",
    "options": [
     "Attack was blocked",
     "Rule would have blocked; tuning data",
     "Sensor is broken, based on the available evidence",
     "User is malicious, without checking other sources"
    ],
    "answer": 1,
    "explain": "Audit logs without preventing. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender XDR and Defender for Endpoint' and weigh which option the evidence pattern supports."
   },
   {
    "q": "XDR incident correlation value is what?",
    "options": [
     "Replaces verifying signals, without checking other sources",
     "Links email, endpoint, identity and cloud into one scope",
     "Deletes duplicate alerts only, as the default assumption",
     "Guarantees attribution, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Cross-plane scope, still verify each signal. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender XDR and Defender for Endpoint' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Device isolation action record must include what?",
    "options": [
     "Only device name, without checking other sources",
     "Approver, timestamp and business impact",
     "Analyst favourite colour",
     "User password, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Response actions need accountability. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender XDR and Defender for Endpoint' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Fleet hunt after one device compromise should search what?",
    "options": [
     "Only hostname, based on the available evidence",
     "Hash, command-line fragment and destination tenant-wide",
     "Desktop files, without checking other sources",
     "Browser bookmarks, as the default assumption, in the ordinary course of triage"
    ],
    "answer": 1,
    "explain": "Indicators scope the fleet. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender XDR and Defender for Endpoint' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcloud-04",
  "questions": [
   {
    "q": "Correct compromised-identity order is what?",
    "options": [
     "Reset password, ignore tokens, as the default assumption",
     "Revoke sessions first, then reset and review MFA/rules",
     "Purge mail only, based on the available evidence",
     "Disable mailbox permanently, without checking other sources"
    ],
    "answer": 1,
    "explain": "Tokens survive password resets. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender for Office 365 and Defender for Identity' and weigh which option the evidence pattern supports."
   },
   {
    "q": "UrlClickEvents malicious verdict for a user triggers what?",
    "options": [
     "No action if mail purged",
     "Session and MFA review for clicker",
     "Immediate termination, without checking other sources",
     "Domain purchase, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Clickers need identity review. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender for Office 365 and Defender for Identity' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Defender for Identity Kerberoasting alert validation checks what?",
    "options": [
     "Source device role and admin tooling baseline",
     "User photo, based on the available evidence",
     "Mailbox size, without checking other sources",
     "Printer status, as the default assumption, in the ordinary course of triage"
    ],
    "answer": 0,
    "explain": "Scanners mimic reconnaissance; source context decides. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender for Office 365 and Defender for Identity' and weigh which option the evidence pattern supports."
   },
   {
    "q": "ZAP in Defender for Office does what?",
    "options": [
     "Zips attachments, without checking other sources",
     "Retroactively purges delivered mail judged malicious",
     "Resets passwords, as the default assumption, in the ordinary course of triage",
     "Blocks all URLs, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Zero-hour auto purge removes later-judged mail. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender for Office 365 and Defender for Identity' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Mailbox rule audit after compromise looks for what?",
    "options": [
     "Signature formatting, as the default assumption",
     "Auto-forward, hide-reply and delegate persistence",
     "Calendar colours, based on the available evidence",
     "Out-of-office text, without checking other sources"
    ],
    "answer": 1,
    "explain": "Rules enable BEC persistence. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: Defender for Office 365 and Defender for Identity' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcloud-05",
  "questions": [
   {
    "q": "KQL has versus contains difference is what?",
    "options": [
     "has matches whole terms via index; contains scans substrings",
     "Identical performance, based on the available evidence",
     "contains is always indexed, as the default assumption, in the ordinary course of triage",
     "has only works on numbers, without checking other sources"
    ],
    "answer": 0,
    "explain": "Operator choice affects performance and precision. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: KQL Hunting Across Sentinel and XDR Tables' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Why specify join kind explicitly in KQL?",
    "options": [
     "Default innerunique can surprise and drop/duplicate rows",
     "Joins require colour, as the default assumption, in the ordinary course of triage",
     "Kind sets severity, without checking other sources",
     "Kind filters time, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Explicit kind prevents silent row effects. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: KQL Hunting Across Sentinel and XDR Tables' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Failed-then-success hunt needs correlation with what before verdict?",
    "options": [
     "Device compliance, risk and subsequent actions",
     "User department only, as the default assumption",
     "Email subject, based on the available evidence",
     "Office location, without checking other sources"
    ],
    "answer": 0,
    "explain": "Counts alone do not prove attacker success. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: KQL Hunting Across Sentinel and XDR Tables' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Table grain means what?",
    "options": [
     "Row meaning: one row per what event/entity",
     "Table colour scheme, as the default assumption",
     "Retention tier, without checking other sources",
     "Column count, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Grain prevents double-counting and bad joins. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: KQL Hunting Across Sentinel and XDR Tables' and weigh which option the evidence pattern supports."
   },
   {
    "q": "A hunt finding nothing should become what?",
    "options": [
     "Deleted query, without checking other sources",
     "Documented negative, workbook panel or scheduled hunt",
     "Analytics rule firing daily, as the default assumption",
     "Incident, based on the available evidence, in the ordinary course of triage"
    ],
    "answer": 1,
    "explain": "Negative hunts are coverage evidence. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200: KQL Hunting Across Sentinel and XDR Tables' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcloud-06",
  "questions": [
   {
    "q": "Case chain phish, click, token anomaly, mailbox rule, Kerberoasting indicates what?",
    "options": [
     "Separate medium tickets, as the default assumption",
     "One identity-led compromise needing sequenced containment",
     "Scanner activity, based on the available evidence, in the ordinary course of triage",
     "Normal payroll process, without checking other sources"
    ],
    "answer": 1,
    "explain": "Correlation raises severity and scope. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Case Exercise: Identity-Led Cloud Compromise' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Containment sequence starts with what?",
    "options": [
     "Reimage device only",
     "Revoke sessions and tokens",
     "Block domain only, based on the available evidence",
     "Reset service accounts first"
    ],
    "answer": 1,
    "explain": "Sessions first stops token reuse. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Case Exercise: Identity-Led Cloud Compromise' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Scope table rows should contain what?",
    "options": [
     "Host/user, first/last seen and evidence per row",
     "Only counts, based on the available evidence",
     "Analyst opinions, as the default assumption, in the ordinary course of triage",
     "Vendor names, without checking other sources"
    ],
    "answer": 0,
    "explain": "Evidence per row closes scope arguments. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Case Exercise: Identity-Led Cloud Compromise' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Detection content shipped from case should include what?",
    "options": [
     "Rules with entities, grouping and precision plan",
     "Untested queries in chat, as the default assumption",
     "Permanent exclusions, without checking other sources",
     "No owner, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Content quality is measured after shipping. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Case Exercise: Identity-Led Cloud Compromise' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Unknown after full correlation might be what?",
    "options": [
     "Timeline order, as the default assumption, in the ordinary course of triage",
     "Mailbox data accessed window without audit licence",
     "User identity, without checking other sources",
     "Device name, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Bounded unknowns remain honest. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Case Exercise: Identity-Led Cloud Compromise' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dnet-01",
  "questions": [
   {
    "q": "Regular 60-second small TLS sessions over six hours most likely indicate what pending host correlation?",
    "options": [
     "Human browsing, based on the available evidence",
     "Beaconing implant pattern",
     "DNS tunnelling",
     "Backup job always"
    ],
    "answer": 1,
    "explain": "Interval and size regularity quantifies beaconing. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: tshark Reconstruction and Flow Timelines' and weigh which option the evidence pattern supports."
   },
   {
    "q": "SYNs to DC with resets and no completions prove what?",
    "options": [
     "Successful lateral movement",
     "Attempts filtered by segmentation",
     "DC compromise, based on the available evidence",
     "Capture failure always"
    ],
    "answer": 1,
    "explain": "Flags separate attempts from success. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: tshark Reconstruction and Flow Timelines' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Capture drop counters help separate what?",
    "options": [
     "Sensor capture loss from network loss",
     "Malware families, as the default assumption",
     "User intent, based on the available evidence",
     "TLS versions, without checking other sources"
    ],
    "answer": 0,
    "explain": "Drops bound PCAP conclusions. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: tshark Reconstruction and Flow Timelines' and weigh which option the evidence pattern supports."
   },
   {
    "q": "TLS metadata visible despite encryption includes what?",
    "options": [
     "Payload content, without checking other sources",
     "SNI, certificate, timing and sizes",
     "Passwords in body",
     "File contents, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Metadata remains analysable. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: tshark Reconstruction and Flow Timelines' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Display filters are best described as what?",
    "options": [
     "Scrolling aids only, without checking other sources",
     "Hypotheses slicing conversations and behaviour",
     "Encryption keys, based on the available evidence",
     "Capture replacement, as the default assumption"
    ],
    "answer": 1,
    "explain": "Each filter tests a question. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: tshark Reconstruction and Flow Timelines' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dnet-02",
  "questions": [
   {
    "q": "DNS tunnelling pattern combines which metrics?",
    "options": [
     "Few queries, short labels, as the default assumption",
     "Many unique high-entropy subdomains, TXT ratio, volume",
     "Only MX records, without checking other sources, in the ordinary course of triage",
     "Cached answers, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Quantified pattern exposes tunnelling. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: DNS Tunnelling and TLS Exfiltration Patterns' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Upload-heavy TLS to first-seen destination needs what before theft verdict?",
    "options": [
     "Immediate attribution",
     "Host staging and destination context join",
     "Domain purchase, based on the available evidence",
     "User interview only, without checking other sources"
    ],
    "answer": 1,
    "explain": "Backups mimic shape; host evidence attributes. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: DNS Tunnelling and TLS Exfiltration Patterns' and weigh which option the evidence pattern supports."
   },
   {
    "q": "DNS baselines should be segmented by what?",
    "options": [
     "Host role",
     "Analyst shift",
     "Domain length only",
     "Weekday name"
    ],
    "answer": 0,
    "explain": "Servers and workstations differ wildly. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: DNS Tunnelling and TLS Exfiltration Patterns' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Preserving encoded DNS logs matters because they prove what?",
    "options": [
     "Plaintext data content",
     "Volume and timing of encoded transfer",
     "Actor identity, based on the available evidence",
     "Password values, without checking other sources"
    ],
    "answer": 1,
    "explain": "Encoded payloads still evidence scope. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: DNS Tunnelling and TLS Exfiltration Patterns' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Allowlist entries for odd legitimate DNS require what?",
    "options": [
     "Permanent silent trust",
     "Owner and expiry with review",
     "Vendor logo, based on the available evidence",
     "No documentation"
    ],
    "answer": 1,
    "explain": "Allowlists decay or blind detection. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: DNS Tunnelling and TLS Exfiltration Patterns' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcti-01",
  "questions": [
   {
    "q": "MISP event quality requires which elements?",
    "options": [
     "Bare indicators only, as the default assumption, in the ordinary course of triage",
     "Typed attributes, context, confidence, TLP and tags",
     "Victim identifiers, without checking other sources",
     "Analyst password, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Context makes indicators actionable. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'MISP Product Lab: Events, Attributes and Sharing' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Correlation across MISP events is best treated as what?",
    "options": [
     "Attribution proof, without checking other sources",
     "Lead requiring review before cluster merge",
     "Automatic block order, as the default assumption",
     "Sharing approval, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Shared infrastructure correlates innocents too. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'MISP Product Lab: Events, Attributes and Sharing' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Sharing sanitisation must remove what?",
    "options": [
     "Indicators themselves, as the default assumption",
     "Victim identifiers and internal hostnames",
     "TLP tags, based on the available evidence",
     "Confidence scores, without checking other sources"
    ],
    "answer": 1,
    "explain": "Protect victims while sharing infrastructure. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'MISP Product Lab: Events, Attributes and Sharing' and weigh which option the evidence pattern supports."
   },
   {
    "q": "IP indicator feed expiry should be what relative to hashes?",
    "options": [
     "Longer than hashes",
     "Shorter; IPs decay in days",
     "Permanent, based on the available evidence",
     "Never fed, without checking other sources"
    ],
    "answer": 1,
    "explain": "Decay by indicator type. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'MISP Product Lab: Events, Attributes and Sharing' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Sightings improve intelligence by what?",
    "options": [
     "Deleting events, based on the available evidence, in the ordinary course of triage",
     "Recording observations and false positives for decay",
     "Attributing actors, without checking other sources",
     "Encrypting attributes, as the default assumption"
    ],
    "answer": 1,
    "explain": "Sightings teach value and decay. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'MISP Product Lab: Events, Attributes and Sharing' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcti-02",
  "questions": [
   {
    "q": "OpenCTI relationships should carry what?",
    "options": [
     "Only names, based on the available evidence",
     "Type, confidence, provenance and time bounds",
     "Analyst passwords, as the default assumption",
     "Victim data, without checking other sources"
    ],
    "answer": 1,
    "explain": "Provenance makes pivots trustworthy. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'OpenCTI Product Lab: Knowledge Graph and Intel Products' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Graph proximity between campaign and actor proves what?",
    "options": [
     "Attribution certainty, as the default assumption",
     "A labelled hypothesis needing confidence review",
     "Legal liability, based on the available evidence",
     "Sharing permission, without checking other sources"
    ],
    "answer": 1,
    "explain": "Proximity is not attribution. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'OpenCTI Product Lab: Knowledge Graph and Intel Products' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Decayed observables should be handled how?",
    "options": [
     "Deleted from history, as the default assumption",
     "Removed from operational feeds, retained in graph",
     "Fed forever, based on the available evidence, in the ordinary course of triage",
     "Shared publicly, without checking other sources"
    ],
    "answer": 1,
    "explain": "Decay feeds, keep history. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'OpenCTI Product Lab: Knowledge Graph and Intel Products' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Automated observable extraction requires what?",
    "options": [
     "Blind trust, based on the available evidence, in the ordinary course of triage",
     "Analyst verification of types and benign entries",
     "Immediate blocking, as the default assumption",
     "Report deletion, without checking other sources"
    ],
    "answer": 1,
    "explain": "Automation proposes, analyst disposes. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'OpenCTI Product Lab: Knowledge Graph and Intel Products' and weigh which option the evidence pattern supports."
   },
   {
    "q": "One graph supports products at which altitudes?",
    "options": [
     "Only tactical, without checking other sources",
     "Tactical, operational and strategic from same evidence",
     "Only strategic, as the default assumption",
     "None, based on the available evidence, in the ordinary course of triage"
    ],
    "answer": 1,
    "explain": "Audience-fit products share evidence base. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'OpenCTI Product Lab: Knowledge Graph and Intel Products' and weigh which option the evidence pattern supports."
   }
  ]
 }
]

export const DEPTH_REWIND_QUIZZES: QuizBankEntry[] = [
 {
  "id": "soc101-m16",
  "questions": [
   {
    "q": "Certificate issuer changes against baseline on a finance host. First move?",
    "options": [
     "Close as expiry, based on the available evidence",
     "Capture chain and falsify migration",
     "Tell users bypass warning",
     "Reset all passwords, without checking other sources"
    ],
    "answer": 1,
    "explain": "Issuer change is impersonation signal until proven otherwise. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Security+ Foundations: Crypto, Architecture and Governance' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Zero Trust replaces location trust with what?",
    "options": [
     "Identity, device and context verification",
     "Bigger firewalls only, based on the available evidence",
     "Longer passwords only, without checking other sources",
     "Internal network trust"
    ],
    "answer": 0,
    "explain": "Verify explicitly per request. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Security+ Foundations: Crypto, Architecture and Governance' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Notification clock starts at what point in many regimes?",
    "options": [
     "Annual audit, based on the available evidence",
     "Discovery or determination",
     "Patch release, without checking other sources",
     "Ticket closure"
    ],
    "answer": 1,
    "explain": "Timestamps become legal evidence. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Security+ Foundations: Crypto, Architecture and Governance' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Valid signature on unknown binary proves what?",
    "options": [
     "Benign vendor software, without checking other sources",
     "Key holder signed it; safety unproven",
     "No malware possible, based on the available evidence",
     "Vendor identity certain"
    ],
    "answer": 1,
    "explain": "Signature is integrity, not safety. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Security+ Foundations: Crypto, Architecture and Governance' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Segmentation denies during incident should be reported as what?",
    "options": [
     "Noise, based on the available evidence",
     "Boundary evidence and attacker attempt map",
     "Proof host clean, without checking other sources",
     "Reason to open rules, as the default assumption"
    ],
    "answer": 1,
    "explain": "Denies credit controls and bound scope. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Security+ Foundations: Crypto, Architecture and Governance' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "soc101-m17",
  "questions": [
   {
    "q": "DMARC fails while SPF/DKIM pass for another domain. Verdict driver?",
    "options": [
     "Alignment failure",
     "Safe message",
     "Gateway error always",
     "User error, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Alignment with visible From decides. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Artifact Pack and Vulnerability Language' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Campaign clustering strongest persistent signal is what?",
    "options": [
     "Domain name, based on the available evidence",
     "Kit structure and lure pattern",
     "Subject punctuation",
     "Send hour only, without checking other sources"
    ],
    "answer": 1,
    "explain": "Kits outlive domains. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Artifact Pack and Vulnerability Language' and weigh which option the evidence pattern supports."
   },
   {
    "q": "After credential submission, first identity action is what?",
    "options": [
     "Password reset only",
     "Revoke sessions and tokens",
     "Purge mail only",
     "Wait for fraud, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Tokens survive resets. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Artifact Pack and Vulnerability Language' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Attachment type mismatch example is what?",
    "options": [
     "PDF named .html containing form",
     "Signed PDF, based on the available evidence",
     "Plain text invoice",
     "Calendar invite, without checking other sources"
    ],
    "answer": 0,
    "explain": "Extension versus content mismatch. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Artifact Pack and Vulnerability Language' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Exposure funnel stage needing identity review is what?",
    "options": [
     "Delivered only, based on the available evidence",
     "Clicked or submitted",
     "Blocked at gateway",
     "Sent by attacker"
    ],
    "answer": 1,
    "explain": "Clickers and submitters need review. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Phishing Artifact Pack and Vulnerability Language' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "soc201-m18",
  "questions": [
   {
    "q": "RC4 TGS burst from workstation indicates what?",
    "options": [
     "Replication",
     "Kerberoasting",
     "Backup, based on the available evidence",
     "Group policy"
    ],
    "answer": 1,
    "explain": "Downgrade plus cardinality. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Active Directory Attack Detection Sequence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Replication-all from workstation equals what?",
    "options": [
     "Normal sync, based on the available evidence",
     "DCSync-capable domain compromise evidence",
     "Kerberos renewal, as the default assumption",
     "Printer access, without checking other sources"
    ],
    "answer": 1,
    "explain": "Non-DC replication is incident. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Active Directory Attack Detection Sequence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "ESC1 template risk fields are what?",
    "options": [
     "Broad enrolment, supplied SAN, auth EKU, no approval",
     "Restricted group and approval, as the default assumption",
     "Hardware token required, without checking other sources",
     "Short validity only, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Four-field combination escalates. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Active Directory Attack Detection Sequence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "After DCSync, krbtgt handling is what?",
    "options": [
     "Single reset immediately closes",
     "Double rotation with replication gap",
     "No action needed, without checking other sources",
     "Delete krbtgt, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Invalidate golden tickets. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Active Directory Attack Detection Sequence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Issued impersonation certificate remediation requires what?",
    "options": [
     "Template fix only, without checking other sources",
     "Revoke by serial plus template fix",
     "Password reset only",
     "CA rename, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Issued certs remain credentials. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Active Directory Attack Detection Sequence' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "soc201-m19",
  "questions": [
   {
    "q": "EPSS measures what?",
    "options": [
     "Severity, based on the available evidence",
     "Exploitation probability",
     "Asset count, without checking other sources",
     "Patch quality"
    ],
    "answer": 1,
    "explain": "Probability, not severity. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Management: Prioritisation and SBOM' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Tier 0 definition is what?",
    "options": [
     "CVSS 10 only, based on the available evidence",
     "Known-exploited plus exposed",
     "Oldest finding",
     "Vendor label, without checking other sources"
    ],
    "answer": 1,
    "explain": "Exploitation plus exposure first. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Management: Prioritisation and SBOM' and weigh which option the evidence pattern supports."
   },
   {
    "q": "SBOM answers which question?",
    "options": [
     "Attacker identity",
     "Where component version runs",
     "CVSS vector, based on the available evidence",
     "Click scope, without checking other sources"
    ],
    "answer": 1,
    "explain": "Inventory mapping. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Management: Prioritisation and SBOM' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Container fix requires what?",
    "options": [
     "In-place patch forever",
     "Rebuild and redeploy image",
     "Rename tag, based on the available evidence",
     "Delete scan"
    ],
    "answer": 1,
    "explain": "Images rebuild. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Management: Prioritisation and SBOM' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Exception validity requires what?",
    "options": [
     "Silence, based on the available evidence",
     "Owner, compensating control, expiry",
     "Scanner deletion, as the default assumption",
     "No review, without checking other sources"
    ],
    "answer": 1,
    "explain": "Exceptions expire. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'Vulnerability Management: Prioritisation and SBOM' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "soc301-m16",
  "questions": [
   {
    "q": "Memory capture precedes reboot because what lives only there?",
    "options": [
     "Disk files, based on the available evidence",
     "Fileless payloads, keys, live connections",
     "Event logs, without checking other sources",
     "MFT records, as the default assumption"
    ],
    "answer": 1,
    "explain": "Volatility order. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR and Malware Analysis Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Timestomping is exposed by what?",
    "options": [
     "$SI versus $FN disagreement plus USN",
     "File size, based on the available evidence",
     "Parent folder, as the default assumption",
     "Extension, without checking other sources"
    ],
    "answer": 0,
    "explain": "Timestamp sets contradict. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR and Malware Analysis Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Record-ID gap proves what?",
    "options": [
     "Missing record contents",
     "Bounded absence of records",
     "Actor identity",
     "Exfiltration, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Arithmetic bounds loss. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR and Malware Analysis Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Packed sample static signs are what?",
    "options": [
     "Rich imports, low entropy",
     "Sparse imports, high entropy, entry anomaly",
     "Signed and prevalent, without checking other sources",
     "Text strings only, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Loader pattern. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR and Malware Analysis Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Config extraction value is what?",
    "options": [
     "File size, based on the available evidence",
     "Campaign clustering and C2 blocking",
     "Sandbox name, as the default assumption",
     "Hash change, without checking other sources"
    ],
    "answer": 1,
    "explain": "Config outlives hashes. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'DFIR and Malware Analysis Depth' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "cloud401-m11",
  "questions": [
   {
    "q": "Silent Sentinel table should trigger what?",
    "options": [
     "Assurance, based on the available evidence",
     "Ingestion health investigation",
     "Rule deletion, without checking other sources",
     "Tier downgrade"
    ],
    "answer": 1,
    "explain": "Silence is failure mode. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Track: Sentinel and Defender Operations' and weigh which option the evidence pattern supports."
   },
   {
    "q": "NRT rules cannot use what?",
    "options": [
     "Filters, based on the available evidence",
     "Joins and watchlists",
     "Severity, without checking other sources",
     "Entities"
    ],
    "answer": 1,
    "explain": "NRT constraints. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Track: Sentinel and Defender Operations' and weigh which option the evidence pattern supports."
   },
   {
    "q": "ASR audit hit means what?",
    "options": [
     "Blocked attack, based on the available evidence",
     "Would-have-blocked tuning evidence",
     "Sensor failure, without checking other sources",
     "Malicious user"
    ],
    "answer": 1,
    "explain": "Audit does not prevent. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Track: Sentinel and Defender Operations' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Compromised identity first action is what?",
    "options": [
     "Password reset",
     "Revoke sessions/tokens",
     "Purge mail, based on the available evidence",
     "Isolate printer"
    ],
    "answer": 1,
    "explain": "Tokens survive resets. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Track: Sentinel and Defender Operations' and weigh which option the evidence pattern supports."
   },
   {
    "q": "KQL has operator advantage is what?",
    "options": [
     "Substring scan",
     "Indexed whole-term matching",
     "No filtering",
     "Automatic joins"
    ],
    "answer": 0,
    "explain": "Performance and precision. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'SC-200 Track: Sentinel and Defender Operations' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "net401-m16",
  "questions": [
   {
    "q": "Beacon quantification uses what?",
    "options": [
     "Interval regularity and size variance",
     "Domain spelling, as the default assumption",
     "User title, based on the available evidence",
     "Capture size, without checking other sources"
    ],
    "answer": 0,
    "explain": "Timing plus size pattern. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: Reconstruction, Tunnelling and Exfiltration' and weigh which option the evidence pattern supports."
   },
   {
    "q": "SYN resets to DC prove what?",
    "options": [
     "Lateral success",
     "Filtered attempts",
     "DC compromise, based on the available evidence",
     "DNS tunnelling"
    ],
    "answer": 1,
    "explain": "Flags separate attempt/success. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: Reconstruction, Tunnelling and Exfiltration' and weigh which option the evidence pattern supports."
   },
   {
    "q": "DNS tunnelling metrics include what?",
    "options": [
     "Unique subdomains, entropy, TXT ratio, volume",
     "MX count only, as the default assumption, in the ordinary course of triage",
     "Cache hits, without checking other sources",
     "TTL only, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Quantified pattern. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: Reconstruction, Tunnelling and Exfiltration' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Upload-heavy TLS needs what join before theft verdict?",
    "options": [
     "Host staging and destination context",
     "Attribution, without checking other sources",
     "Domain block only",
     "User blame, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Backups mimic shape. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: Reconstruction, Tunnelling and Exfiltration' and weigh which option the evidence pattern supports."
   },
   {
    "q": "PCAP finding must state what?",
    "options": [
     "Analyst name only, as the default assumption",
     "Vantage point, drops, duration and clock",
     "Payload guesses, without checking other sources",
     "Actor name, based on the available evidence"
    ],
    "answer": 1,
    "explain": "Capture bounds conclusions. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'PCAP Depth: Reconstruction, Tunnelling and Exfiltration' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "cti401-m10",
  "questions": [
   {
    "q": "MISP sharing sanitisation removes what?",
    "options": [
     "Indicators",
     "Victim identifiers",
     "TLP, based on the available evidence",
     "Confidence"
    ],
    "answer": 1,
    "explain": "Protect victims. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'CTI Product Labs: MISP and OpenCTI' and weigh which option the evidence pattern supports."
   },
   {
    "q": "IP feed decay versus hash is what?",
    "options": [
     "Longer",
     "Shorter",
     "Permanent",
     "Equal always"
    ],
    "answer": 1,
    "explain": "IPs decay fast. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'CTI Product Labs: MISP and OpenCTI' and weigh which option the evidence pattern supports."
   },
   {
    "q": "OpenCTI relationship needs what?",
    "options": [
     "Type, confidence, provenance",
     "Only names, without checking other sources",
     "Victim data",
     "Password, based on the available evidence"
    ],
    "answer": 0,
    "explain": "Trustworthy pivots. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'CTI Product Labs: MISP and OpenCTI' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Graph proximity proves what?",
    "options": [
     "Attribution, without checking other sources",
     "Hypothesis needing review",
     "Liability, based on the available evidence",
     "Sharing rights"
    ],
    "answer": 1,
    "explain": "Proximity is not attribution. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'CTI Product Labs: MISP and OpenCTI' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Decayed observables are handled how?",
    "options": [
     "Deleted, based on the available evidence",
     "Out of feeds, retained in graph",
     "Fed forever",
     "Published, without checking other sources"
    ],
    "answer": 1,
    "explain": "Decay feeds, keep history. This is the evidence-based call to defend in the ticket.",
    "hint": "Revisit 'CTI Product Labs: MISP and OpenCTI' and weigh which option the evidence pattern supports."
   }
  ]
 }
]
