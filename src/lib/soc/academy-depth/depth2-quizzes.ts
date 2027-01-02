// Batch D depth-2 quizzes — SERVER-SIDE ONLY (answers + explanations).
import type { QuizBankEntry } from '../academy-quiz-types'

export const DEPTH2_LESSON_QUIZZES: QuizBankEntry[] = [
 {
  "id": "d301-07",
  "questions": [
   {
    "q": "A hunt finds no hits but DNS retention is 14 days and dwell may be 60. Correct conclusion?",
    "options": [
     "Estate is clean",
     "Delete the hunt record",
     "Raise severity automatically",
     "Inconclusive for DNS beyond 14 days; state the blind spot"
    ],
    "answer": 3,
    "explain": "Negatives only count inside coverage.",
    "hint": "Revisit 'Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Which hunt statement is falsifiable?",
    "options": [
     "Certutil downloads on finance hosts in 30 days appear in process logs",
     "Find evil somewhere",
     "Attackers are present",
     "Logs look suspicious"
    ],
    "answer": 0,
    "explain": "Behaviour + telemetry + window can be refuted.",
    "hint": "Revisit 'Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results' and weigh which option the evidence pattern supports."
   },
   {
    "q": "A hunt query would fire 400x/day on admins. Ship as rule?",
    "options": [
     "Yes, volume means coverage",
     "No — tune first or keep hunt-only with FP estimate",
     "Yes, admins can ignore it",
     "Only on Fridays"
    ],
    "answer": 1,
    "explain": "FP economics gate detection conversion.",
    "hint": "Revisit 'Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Negative result reporting must include what?",
    "options": [
     "Only 'nothing found'",
     "Analyst name only",
     "Query, window, population and exclusions",
     "Screenshot"
    ],
    "answer": 2,
    "explain": "Reproducibility makes negatives findings.",
    "hint": "Revisit 'Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Pivot discipline means pivoting when?",
    "options": [
     "Until every log is read",
     "Only on Fridays",
     "Never",
     "When it changes scope, containment or detection"
    ],
    "answer": 3,
    "explain": "Pivots serve decisions.",
    "hint": "Revisit 'Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d301-08",
  "questions": [
   {
    "q": "First recovery question after encryption?",
    "options": [
     "Pay or not pay?",
     "Who to blame?",
     "Reimage everything now",
     "Is persistence eradicated and backup integrity proven?"
    ],
    "answer": 3,
    "explain": "Restore into compromise re-encrypts.",
    "hint": "Revisit 'Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions' and weigh which option the evidence pattern supports."
   },
   {
    "q": "VSS deletion at 02:58, encryption 03:12. The 14 minutes indicate what?",
    "options": [
     "Pre-encryption preparation by the actor",
     "Normal maintenance",
     "Backup success",
     "User error"
    ],
    "answer": 0,
    "explain": "Shadow deletion is ransomware staging.",
    "hint": "Revisit 'Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Backup job success emails prove what?",
    "options": [
     "Recovery is guaranteed",
     "Jobs ran — not that restores work",
     "Data is clean",
     "RPO is zero"
    ],
    "answer": 1,
    "explain": "Only restore tests prove recovery.",
    "hint": "Revisit 'Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Analyst role in payment decision?",
    "options": [
     "Negotiate with the actor",
     "Recommend paying quickly",
     "Provide exfiltration, sensitivity and downtime evidence",
     "Hide exfiltration proof"
    ],
    "answer": 2,
    "explain": "Decisions sit with executives/counsel/insurers.",
    "hint": "Revisit 'Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions' and weigh which option the evidence pattern supports."
   },
   {
    "q": "RPO achieved is measured how?",
    "options": [
     "Time to detect",
     "Number of hosts",
     "Ransom amount",
     "Data-loss window between last clean backup and incident"
    ],
    "answer": 3,
    "explain": "RPO is acceptable data loss.",
    "hint": "Revisit 'Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "d301-09",
  "questions": [
   {
    "q": "auditd auid records what?",
    "options": [
     "Current username only",
     "IP address",
     "Process name",
     "Original login identity across sudo/su"
    ],
    "answer": 3,
    "explain": "auid attributes root actions to a login.",
    "hint": "Revisit 'Linux DFIR: Journal, Auditd, Cron and SSH Persistence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Removing a malicious cron job alone is?",
    "options": [
     "Incomplete — check keys, timers, profiles, PAM",
     "Full eradication",
     "Enough for Linux",
     "A detection"
    ],
    "answer": 0,
    "explain": "Persistence is a catalogue.",
    "hint": "Revisit 'Linux DFIR: Journal, Auditd, Cron and SSH Persistence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Shell history absence proves what?",
    "options": [
     "No commands ran",
     "Little — history is editable/absent by design",
     "Host is clean",
     "Attacker was root"
    ],
    "answer": 1,
    "explain": "Use auditd/journal instead.",
    "hint": "Revisit 'Linux DFIR: Journal, Auditd, Cron and SSH Persistence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Cloud Linux VM compromised — first preservation step?",
    "options": [
     "Terminate immediately",
     "Reboot to clear memory",
     "Snapshot before termination",
     "Delete logs"
    ],
    "answer": 2,
    "explain": "Termination destroys evidence.",
    "hint": "Revisit 'Linux DFIR: Journal, Auditd, Cron and SSH Persistence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Accepted publickey from a new IP plus new authorized_key means?",
    "options": [
     "Normal admin work",
     "MFA success",
     "Backup running",
     "Possible key-based persistence — scope fleet-wide"
    ],
    "answer": 3,
    "explain": "Correlate fingerprint and account.",
    "hint": "Revisit 'Linux DFIR: Journal, Auditd, Cron and SSH Persistence' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcloud-07",
  "questions": [
   {
    "q": "AiTM token replay response must include what?",
    "options": [
     "Password reset only",
     "Revoke sessions/refresh tokens",
     "MFA re-registration only",
     "Wait for expiry"
    ],
    "answer": 1,
    "explain": "Stolen cookies survive password resets.",
    "hint": "Revisit 'Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay' and weigh which option the evidence pattern supports."
   },
   {
    "q": "High risk + failed sign-in + no success usually means?",
    "options": [
     "Full compromise",
     "Delete the account",
     "Monitor/step-up, not emergency revoke",
     "Disable CA"
    ],
    "answer": 2,
    "explain": "Risk combines with outcome.",
    "hint": "Revisit 'Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Legacy IMAP auth is dangerous because?",
    "options": [
     "It is slow",
     "It uses TLS",
     "It logs too much",
     "It bypasses MFA/CA richness"
    ],
    "answer": 3,
    "explain": "Block legacy authentication.",
    "hint": "Revisit 'Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay' and weigh which option the evidence pattern supports."
   },
   {
    "q": "CA sign-in log evaluation shows what?",
    "options": [
     "Which policies applied and grant controls met",
     "Only success/fail",
     "User password",
     "Device serial"
    ],
    "answer": 0,
    "explain": "Read evaluation for bypass analysis.",
    "hint": "Revisit 'Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Break-glass accounts need what?",
    "options": [
     "No monitoring",
     "Minimal exclusions plus alerting on every use",
     "Shared passwords",
     "CA exemption forever"
    ],
    "answer": 1,
    "explain": "Exclusions are attack targets.",
    "hint": "Revisit 'Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcloud-08",
  "questions": [
   {
    "q": "StopLogging in CloudTrail is what?",
    "options": [
     "Routine maintenance",
     "Defence evasion finding",
     "Cost saving",
     "GuardDuty action"
    ],
    "answer": 1,
    "explain": "Logging tampering signals compromise.",
    "hint": "Revisit 'AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Rotating one of two attacker keys achieves what?",
    "options": [
     "Full containment",
     "Attribution",
     "Nothing durable — enumerate all credentials",
     "Compliance"
    ],
    "answer": 2,
    "explain": "Persistence catalogue required.",
    "hint": "Revisit 'AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Snapshot shared to external account is?",
    "options": [
     "Backup best practice",
     "Encryption",
     "Networking",
     "Potential exfiltration channel"
    ],
    "answer": 3,
    "explain": "Sharing moves data without hosts.",
    "hint": "Revisit 'AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage' and weigh which option the evidence pattern supports."
   },
   {
    "q": "GuardDuty severity alone should drive what?",
    "options": [
     "Triage order with privilege + corroboration",
     "Automatic account deletion",
     "Ignoring CloudTrail",
     "Payment"
    ],
    "answer": 0,
    "explain": "Findings are leads.",
    "hint": "Revisit 'AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Before deleting a compromised IAM user, preserve what?",
    "options": [
     "Nothing",
     "Principal IDs and CloudTrail evidence",
     "Only the username",
     "Billing data"
    ],
    "answer": 1,
    "explain": "Attribution survives containment.",
    "hint": "Revisit 'AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcloud-09",
  "questions": [
   {
    "q": "Pod exec + secret read in audit logs indicates what?",
    "options": [
     "Normal deployment",
     "Possible compromise — scope service account",
     "Autoscaling",
     "Health checks"
    ],
    "answer": 1,
    "explain": "IR-relevant verbs.",
    "hint": "Revisit 'Kubernetes and Container IR: Audit Logs, Image Provenance and Runtime Escape' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Image :latest tag proves what?",
    "options": [
     "Latest build",
     "Signed image",
     "Nothing about content — use digest/signature",
     "Safe image"
    ],
    "answer": 2,
    "explain": "Provenance needs digest.",
    "hint": "Revisit 'Kubernetes and Container IR: Audit Logs, Image Provenance and Runtime Escape' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Privileged + hostPath + SYS_ADMIN enables what?",
    "options": [
     "Faster pods",
     "Better logging",
     "Autoscaling",
     "Node escape"
    ],
    "answer": 3,
    "explain": "Escape configuration.",
    "hint": "Revisit 'Kubernetes and Container IR: Audit Logs, Image Provenance and Runtime Escape' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Deleting the compromised pod first destroys what?",
    "options": [
     "Logs, filesystem and timeline",
     "Attacker access only",
     "Nothing",
     "Node"
    ],
    "answer": 0,
    "explain": "Preserve before evict.",
    "hint": "Revisit 'Kubernetes and Container IR: Audit Logs, Image Provenance and Runtime Escape' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Pod reaching cloud metadata can steal what?",
    "options": [
     "DNS records",
     "Node/cloud IAM credentials",
     "Images",
     "Secrets only"
    ],
    "answer": 1,
    "explain": "Metadata pivot escalates.",
    "hint": "Revisit 'Kubernetes and Container IR: Audit Logs, Image Provenance and Runtime Escape' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "ddet-01",
  "questions": [
   {
    "q": "Negative fixtures prove what?",
    "options": [
     "Rule exists",
     "Attack fires",
     "Conversion works",
     "Benign lookalikes do not fire"
    ],
    "answer": 3,
    "explain": "Precision needs negatives.",
    "hint": "Revisit 'Detection-as-Code: Sigma Lifecycle, Tests and CI Gates' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Audit/monitor mode before alerting measures what?",
    "options": [
     "Volume and FP rate",
     "Analyst speed",
     "Attacker intent",
     "Licence cost"
    ],
    "answer": 0,
    "explain": "Promote on evidence.",
    "hint": "Revisit 'Detection-as-Code: Sigma Lifecycle, Tests and CI Gates' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Ownerless detection rules tend to what?",
    "options": [
     "Self-tune",
     "Decay when telemetry changes",
     "Improve",
     "Alert more"
    ],
    "answer": 1,
    "explain": "Ownership is lifecycle.",
    "hint": "Revisit 'Detection-as-Code: Sigma Lifecycle, Tests and CI Gates' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Sigma conversion test must check what?",
    "options": [
     "File exists",
     "Title spelling",
     "Semantics preserved per backend",
     "Colour"
    ],
    "answer": 2,
    "explain": "Converted logic must match.",
    "hint": "Revisit 'Detection-as-Code: Sigma Lifecycle, Tests and CI Gates' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Dead rules create what?",
    "options": [
     "Safety",
     "Volume",
     "Compliance",
     "False coverage maps"
    ],
    "answer": 3,
    "explain": "Retire or rework.",
    "hint": "Revisit 'Detection-as-Code: Sigma Lifecycle, Tests and CI Gates' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "ddet-02",
  "questions": [
   {
    "q": "Process logs without command line cannot support what?",
    "options": [
     "Logon detection",
     "DNS detection",
     "File detection",
     "Encoded-command detection"
    ],
    "answer": 3,
    "explain": "Fields decide coverage.",
    "hint": "Revisit 'Telemetry Engineering: Coverage, Cost and Data Quality' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Source ingestion dropping to zero is what?",
    "options": [
     "A detection incident to investigate",
     "A quiet day",
     "Cost saving",
     "Normal"
    ],
    "answer": 0,
    "explain": "Outages blind the SOC.",
    "hint": "Revisit 'Telemetry Engineering: Coverage, Cost and Data Quality' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Retention 30d vs dwell 60d means what?",
    "options": [
     "Faster queries",
     "Scoping will fail for older activity",
     "Compliance",
     "Safety"
    ],
    "answer": 1,
    "explain": "Retention from threat model.",
    "hint": "Revisit 'Telemetry Engineering: Coverage, Cost and Data Quality' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Filtering noise at source must avoid what?",
    "options": [
     "All filtering",
     "Documentation",
     "Exclusions attackers can hide inside",
     "Testing"
    ],
    "answer": 2,
    "explain": "Document and bound exclusions.",
    "hint": "Revisit 'Telemetry Engineering: Coverage, Cost and Data Quality' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Schema normalisation errors are what?",
    "options": [
     "Cosmetic",
     "Vendor problems only",
     "Free",
     "Detection bugs"
    ],
    "answer": 3,
    "explain": "Test parsers in CI.",
    "hint": "Revisit 'Telemetry Engineering: Coverage, Cost and Data Quality' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "ddet-03",
  "questions": [
   {
    "q": "Rule fires in SIEM but not queue — validation result?",
    "options": [
     "Passed",
     "Analyst fault",
     "Vendor fault",
     "Failed end-to-end validation"
    ],
    "answer": 3,
    "explain": "Routing is part of detection.",
    "hint": "Revisit 'Efficacy: Purple-Team Validation, False-Positive Economics and Tuning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "FP economics price what?",
    "options": [
     "Volume x handling time vs risk reduced",
     "Licence cost only",
     "Rule count",
     "Severity colour"
    ],
    "answer": 0,
    "explain": "Analyst minutes are currency.",
    "hint": "Revisit 'Efficacy: Purple-Team Validation, False-Positive Economics and Tuning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Broad permanent allowlists create what?",
    "options": [
     "Precision",
     "Attacker camouflage",
     "Compliance",
     "Speed"
    ],
    "answer": 1,
    "explain": "Narrow, signed, expiring.",
    "hint": "Revisit 'Efficacy: Purple-Team Validation, False-Positive Economics and Tuning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Regression testing checks what?",
    "options": [
     "New rules only",
     "Analyst speed",
     "Previously detected techniques still detect",
     "Ingestion"
    ],
    "answer": 2,
    "explain": "Parser changes break rules.",
    "hint": "Revisit 'Efficacy: Purple-Team Validation, False-Positive Economics and Tuning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Analyst TP/FP labels should feed what?",
    "options": [
     "Nothing",
     "HR reviews",
     "Marketing",
     "Weekly tuning backlog"
    ],
    "answer": 3,
    "explain": "Close the loop.",
    "hint": "Revisit 'Efficacy: Purple-Team Validation, False-Positive Economics and Tuning' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcti-03",
  "questions": [
   {
    "q": "ACH selects hypothesis with what?",
    "options": [
     "Most supporting evidence",
     "First evidence",
     "Highest confidence",
     "Least inconsistent evidence"
    ],
    "answer": 3,
    "explain": "Disconfirmation is the engine.",
    "hint": "Revisit 'Structured Analysis: ACH, Key Assumptions and Bias Control' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Key assumptions check does what?",
    "options": [
     "Lists/rates assumptions and change triggers",
     "Hides assumptions",
     "Proves attribution",
     "Replaces evidence"
    ],
    "answer": 0,
    "explain": "Hidden assumptions cause confident errors.",
    "hint": "Revisit 'Structured Analysis: ACH, Key Assumptions and Bias Control' and weigh which option the evidence pattern supports."
   },
   {
    "q": "'High confidence, unlikely' is what?",
    "options": [
     "Contradiction",
     "Coherent — confidence and probability differ",
     "Vague",
     "Forbidden"
    ],
    "answer": 1,
    "explain": "Calibrated language matters.",
    "hint": "Revisit 'Structured Analysis: ACH, Key Assumptions and Bias Control' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Anchoring bias is what?",
    "options": [
     "Ignoring sources",
     "Mirror imaging only",
     "Over-weighting first information",
     "Base rates"
    ],
    "answer": 2,
    "explain": "Seek disconfirming evidence.",
    "hint": "Revisit 'Structured Analysis: ACH, Key Assumptions and Bias Control' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Intelligence product should centre what?",
    "options": [
     "Indicator count",
     "Classification",
     "Length",
     "The decision, deadline and audience"
    ],
    "answer": 3,
    "explain": "No decision, no value.",
    "hint": "Revisit 'Structured Analysis: ACH, Key Assumptions and Bias Control' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcti-04",
  "questions": [
   {
    "q": "Shared hosting IP pivot is what?",
    "options": [
     "Proof of same actor",
     "Strongest pivot",
     "Attribution",
     "Weak — clusters innocents"
    ],
    "answer": 3,
    "explain": "Weight by rarity.",
    "hint": "Revisit 'Infrastructure Pivoting: Certificates, DNS History and Clustering' and weigh which option the evidence pattern supports."
   },
   {
    "q": "CT logs help how?",
    "options": [
     "Reveal subdomains/lookalikes before use",
     "Block traffic",
     "Decrypt TLS",
     "Replace DNS"
    ],
    "answer": 0,
    "explain": "Early warning.",
    "hint": "Revisit 'Infrastructure Pivoting: Certificates, DNS History and Clustering' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Passive DNS history adds what?",
    "options": [
     "Current IP only",
     "Rotated infrastructure and timing",
     "Ownership",
     "Content"
    ],
    "answer": 1,
    "explain": "History tells the story.",
    "hint": "Revisit 'Infrastructure Pivoting: Certificates, DNS History and Clustering' and weigh which option the evidence pattern supports."
   },
   {
    "q": "A cluster is what?",
    "options": [
     "Attribution",
     "Blocklist",
     "Hypothesis with confidence/provenance",
     "Actor name"
    ],
    "answer": 2,
    "explain": "Merge/split as evidence changes.",
    "hint": "Revisit 'Infrastructure Pivoting: Certificates, DNS History and Clustering' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Pivot feedback loop uses what?",
    "options": [
     "Graph aesthetics",
     "More pivots only",
     "TLP",
     "Sightings to raise/split confidence"
    ],
    "answer": 3,
    "explain": "Operationalise with feedback.",
    "hint": "Revisit 'Infrastructure Pivoting: Certificates, DNS History and Clustering' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "dcti-05",
  "questions": [
   {
    "q": "Same encryptor brand means what?",
    "options": [
     "Same actor proven",
     "State sponsored",
     "Safe",
     "Not necessarily same affiliate"
    ],
    "answer": 3,
    "explain": "Track TTPs/infrastructure.",
    "hint": "Revisit 'Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Leak-site claim alone proves what?",
    "options": [
     "A claim — verify samples lawfully",
     "Exfiltration",
     "Decryption works",
     "Victim paid"
    ],
    "answer": 0,
    "explain": "Marketing until verified.",
    "hint": "Revisit 'Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Access broker listings warn of what?",
    "options": [
     "Patching complete",
     "Possible ransomware in days/weeks",
     "Insider only",
     "Nothing"
    ],
    "answer": 1,
    "explain": "Sector warning value.",
    "hint": "Revisit 'Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Analyst ethical boundary includes what?",
    "options": [
     "Paying quickly",
     "Accessing leak data freely",
     "No purchasing victim data or negotiating",
     "Contacting actor"
    ],
    "answer": 2,
    "explain": "Lawful observation only.",
    "hint": "Revisit 'Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Ecosystem intel should change what?",
    "options": [
     "Only reports",
     "Branding",
     "Nothing",
     "Controls: edge patching, hunts, backup tests"
    ],
    "answer": 3,
    "explain": "Defensive translation.",
    "hint": "Revisit 'Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics' and weigh which option the evidence pattern supports."
   }
  ]
 }
]

export const DEPTH2_REWIND_QUIZZES: QuizBankEntry[] = [
 {
  "id": "soc301-m17",
  "questions": [
   {
    "q": "A hunt finds no hits but DNS retention is 14 days and dwell may be 60. Correct conclusion?",
    "options": [
     "Estate is clean",
     "Delete the hunt record",
     "Inconclusive for DNS beyond 14 days; state the blind spot",
     "Raise severity automatically"
    ],
    "answer": 2,
    "explain": "Negatives only count inside coverage.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "A hunt query would fire 400x/day on admins. Ship as rule?",
    "options": [
     "Yes, volume means coverage",
     "Yes, admins can ignore it",
     "Only on Fridays",
     "No — tune first or keep hunt-only with FP estimate"
    ],
    "answer": 3,
    "explain": "FP economics gate detection conversion.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "First recovery question after encryption?",
    "options": [
     "Is persistence eradicated and backup integrity proven?",
     "Pay or not pay?",
     "Who to blame?",
     "Reimage everything now"
    ],
    "answer": 0,
    "explain": "Restore into compromise re-encrypts.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Backup job success emails prove what?",
    "options": [
     "Recovery is guaranteed",
     "Jobs ran — not that restores work",
     "Data is clean",
     "RPO is zero"
    ],
    "answer": 1,
    "explain": "Only restore tests prove recovery.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "auditd auid records what?",
    "options": [
     "Current username only",
     "IP address",
     "Original login identity across sudo/su",
     "Process name"
    ],
    "answer": 2,
    "explain": "auid attributes root actions to a login.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "cloud401-m12",
  "questions": [
   {
    "q": "AiTM token replay response must include what?",
    "options": [
     "Revoke sessions/refresh tokens",
     "Password reset only",
     "MFA re-registration only",
     "Wait for expiry"
    ],
    "answer": 0,
    "explain": "Stolen cookies survive password resets.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Legacy IMAP auth is dangerous because?",
    "options": [
     "It is slow",
     "It bypasses MFA/CA richness",
     "It uses TLS",
     "It logs too much"
    ],
    "answer": 1,
    "explain": "Block legacy authentication.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "StopLogging in CloudTrail is what?",
    "options": [
     "Routine maintenance",
     "Cost saving",
     "Defence evasion finding",
     "GuardDuty action"
    ],
    "answer": 2,
    "explain": "Logging tampering signals compromise.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Snapshot shared to external account is?",
    "options": [
     "Backup best practice",
     "Encryption",
     "Networking",
     "Potential exfiltration channel"
    ],
    "answer": 3,
    "explain": "Sharing moves data without hosts.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Pod exec + secret read in audit logs indicates what?",
    "options": [
     "Possible compromise — scope service account",
     "Normal deployment",
     "Autoscaling",
     "Health checks"
    ],
    "answer": 0,
    "explain": "IR-relevant verbs.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "det401-m10",
  "questions": [
   {
    "q": "Negative fixtures prove what?",
    "options": [
     "Rule exists",
     "Attack fires",
     "Benign lookalikes do not fire",
     "Conversion works"
    ],
    "answer": 2,
    "explain": "Precision needs negatives.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Ownerless detection rules tend to what?",
    "options": [
     "Self-tune",
     "Improve",
     "Alert more",
     "Decay when telemetry changes"
    ],
    "answer": 3,
    "explain": "Ownership is lifecycle.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Process logs without command line cannot support what?",
    "options": [
     "Encoded-command detection",
     "Logon detection",
     "DNS detection",
     "File detection"
    ],
    "answer": 0,
    "explain": "Fields decide coverage.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Retention 30d vs dwell 60d means what?",
    "options": [
     "Faster queries",
     "Scoping will fail for older activity",
     "Compliance",
     "Safety"
    ],
    "answer": 1,
    "explain": "Retention from threat model.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Rule fires in SIEM but not queue — validation result?",
    "options": [
     "Passed",
     "Analyst fault",
     "Failed end-to-end validation",
     "Vendor fault"
    ],
    "answer": 2,
    "explain": "Routing is part of detection.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "cti401-m11",
  "questions": [
   {
    "q": "ACH selects hypothesis with what?",
    "options": [
     "Most supporting evidence",
     "First evidence",
     "Least inconsistent evidence",
     "Highest confidence"
    ],
    "answer": 2,
    "explain": "Disconfirmation is the engine.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "'High confidence, unlikely' is what?",
    "options": [
     "Contradiction",
     "Vague",
     "Forbidden",
     "Coherent — confidence and probability differ"
    ],
    "answer": 3,
    "explain": "Calibrated language matters.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Shared hosting IP pivot is what?",
    "options": [
     "Weak — clusters innocents",
     "Proof of same actor",
     "Strongest pivot",
     "Attribution"
    ],
    "answer": 0,
    "explain": "Weight by rarity.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Passive DNS history adds what?",
    "options": [
     "Current IP only",
     "Rotated infrastructure and timing",
     "Ownership",
     "Content"
    ],
    "answer": 1,
    "explain": "History tells the story.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Same encryptor brand means what?",
    "options": [
     "Same actor proven",
     "State sponsored",
     "Not necessarily same affiliate",
     "Safe"
    ],
    "answer": 2,
    "explain": "Track TTPs/infrastructure.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   }
  ]
 }
]
