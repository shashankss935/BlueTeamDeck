// Batch D depth-2 quizzes — SERVER-SIDE ONLY (answers + explanations).
import type { QuizBankEntry } from '../academy-quiz-types'

export const DEPTH2_LESSON_QUIZZES: QuizBankEntry[] = [
 {
  "id": "d301-07",
  "questions": [
   {
    "q": "A hunt finds no hits but DNS retention is 14 days and dwell may be 60. Correct conclusion?",
    "options": [
     "Estate is clean in all cases as a blanket rule with no checks",
     "Delete the hunt record estate-wide immediately on title alone",
     "Raise severity automatically without evidence in every incident",
     "Inconclusive for DNS beyond 14 days; state the blind spot"
    ],
    "answer": 3,
    "explain": "Negatives only count inside coverage. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Which hunt statement is falsifiable?",
    "options": [
     "Certutil downloads on finance hosts in 30 days appear in process logs",
     "Find evil somewhere in all cases as a blanket rule with no checks",
     "Attackers are present estate-wide immediately on title alone without evidence",
     "Logs look suspicious in every incident in all cases as a blanket rule"
    ],
    "answer": 0,
    "explain": "Behaviour + telemetry + window can be refuted. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results' and weigh which option the evidence pattern supports."
   },
   {
    "q": "A hunt query would fire 400x/day on admins. Ship as rule?",
    "options": [
     "Yes, volume means coverage with no checks estate-wide",
     "No — tune first or keep hunt-only with FP estimate",
     "Yes, admins can ignore it immediately on title alone",
     "Only on Fridays without evidence in every incident"
    ],
    "answer": 1,
    "explain": "FP economics gate detection conversion. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Negative result reporting must include what?",
    "options": [
     "Only 'nothing found' in all cases as a blanket rule",
     "Analyst name only with no checks estate-wide",
     "Query, window, population and exclusions",
     "Screenshot immediately on title alone"
    ],
    "answer": 2,
    "explain": "Reproducibility makes negatives findings. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Hunt Engineering: Hypothesis, Telemetry Gaps and Negative Results' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Pivot discipline means pivoting when?",
    "options": [
     "Until every log is read without evidence in every incident",
     "Only on Fridays in all cases as a blanket rule",
     "Never with no checks estate-wide immediately",
     "When it changes scope, containment or detection"
    ],
    "answer": 3,
    "explain": "Pivots serve decisions. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Pay or not pay? on title alone without evidence in every incident",
     "Who to blame? in all cases as a blanket rule with no checks",
     "Reimage everything now estate-wide immediately on title alone",
     "Is persistence eradicated and backup integrity proven?"
    ],
    "answer": 3,
    "explain": "Restore into compromise re-encrypts. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions' and weigh which option the evidence pattern supports."
   },
   {
    "q": "VSS deletion at 02:58, encryption 03:12. The 14 minutes indicate what?",
    "options": [
     "Pre-encryption preparation by the actor",
     "Normal maintenance without evidence in every incident",
     "Backup success in all cases as a blanket rule",
     "User error with no checks estate-wide"
    ],
    "answer": 0,
    "explain": "Shadow deletion is ransomware staging. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Backup job success emails prove what?",
    "options": [
     "Recovery is guaranteed immediately",
     "Jobs ran — not that restores work",
     "Data is clean on title alone without evidence",
     "RPO is zero in every incident in all cases"
    ],
    "answer": 1,
    "explain": "Only restore tests prove recovery. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Analyst role in payment decision?",
    "options": [
     "Negotiate with the actor as a blanket rule with no checks",
     "Recommend paying quickly estate-wide immediately on title alone",
     "Provide exfiltration, sensitivity and downtime evidence",
     "Hide exfiltration proof without evidence in every incident"
    ],
    "answer": 2,
    "explain": "Decisions sit with executives/counsel/insurers. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Ransomware DFIR: Encryption Timeline, Shadow Copies and Recovery Decisions' and weigh which option the evidence pattern supports."
   },
   {
    "q": "RPO achieved is measured how?",
    "options": [
     "Time to detect in all cases as a blanket rule with no checks",
     "Number of hosts estate-wide immediately on title alone",
     "Ransom amount without evidence in every incident in all cases",
     "Data-loss window between last clean backup and incident"
    ],
    "answer": 3,
    "explain": "RPO is acceptable data loss. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Current username only as a blanket rule",
     "IP address with no checks estate-wide",
     "Process name immediately on title alone",
     "Original login identity across sudo/su"
    ],
    "answer": 3,
    "explain": "auid attributes root actions to a login. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Linux DFIR: Journal, Auditd, Cron and SSH Persistence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Removing a malicious cron job alone is?",
    "options": [
     "Incomplete — check keys, timers, profiles, PAM",
     "Full eradication without evidence in every incident",
     "Enough for Linux in all cases as a blanket rule",
     "A detection with no checks estate-wide immediately"
    ],
    "answer": 0,
    "explain": "Persistence is a catalogue. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Linux DFIR: Journal, Auditd, Cron and SSH Persistence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Shell history absence proves what?",
    "options": [
     "No commands ran on title alone without evidence",
     "Little — history is editable/absent by design",
     "Host is clean in every incident in all cases",
     "Attacker was root as a blanket rule with no checks"
    ],
    "answer": 1,
    "explain": "Use auditd/journal instead. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Linux DFIR: Journal, Auditd, Cron and SSH Persistence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Cloud Linux VM compromised — first preservation step?",
    "options": [
     "Terminate immediately estate-wide",
     "Reboot to clear memory immediately",
     "Snapshot before termination",
     "Delete logs on title alone"
    ],
    "answer": 2,
    "explain": "Termination destroys evidence. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Linux DFIR: Journal, Auditd, Cron and SSH Persistence' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Accepted publickey from a new IP plus new authorized_key means?",
    "options": [
     "Normal admin work without evidence in every incident",
     "MFA success in all cases as a blanket rule with no checks",
     "Backup running estate-wide immediately on title alone",
     "Possible key-based persistence — scope fleet-wide"
    ],
    "answer": 3,
    "explain": "Correlate fingerprint and account. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Password reset only without evidence",
     "Revoke sessions/refresh tokens",
     "MFA re-registration only in every incident",
     "Wait for expiry in all cases"
    ],
    "answer": 1,
    "explain": "Stolen cookies survive password resets. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay' and weigh which option the evidence pattern supports."
   },
   {
    "q": "High risk + failed sign-in + no success usually means?",
    "options": [
     "Full compromise as a blanket rule with no checks",
     "Delete the account estate-wide immediately",
     "Monitor/step-up, not emergency revoke",
     "Disable CA on title alone without evidence"
    ],
    "answer": 2,
    "explain": "Risk combines with outcome. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Legacy IMAP auth is dangerous because?",
    "options": [
     "It is slow in every incident",
     "It uses TLS in all cases as a blanket rule",
     "It logs too much with no checks",
     "It bypasses MFA/CA richness"
    ],
    "answer": 3,
    "explain": "Block legacy authentication. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay' and weigh which option the evidence pattern supports."
   },
   {
    "q": "CA sign-in log evaluation shows what?",
    "options": [
     "Which policies applied and grant controls met",
     "Only success/fail estate-wide immediately on title alone",
     "User password without evidence in every incident",
     "Device serial in all cases as a blanket rule"
    ],
    "answer": 0,
    "explain": "Read evaluation for bypass analysis. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Entra ID Protection: Risk, Conditional Access Evaluation and Token Replay' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Break-glass accounts need what?",
    "options": [
     "No monitoring with no checks estate-wide immediately",
     "Minimal exclusions plus alerting on every use",
     "Shared passwords on title alone without evidence",
     "CA exemption forever in every incident in all cases"
    ],
    "answer": 1,
    "explain": "Exclusions are attack targets. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Routine maintenance as a blanket rule",
     "Defence evasion finding",
     "Cost saving with no checks",
     "GuardDuty action estate-wide"
    ],
    "answer": 1,
    "explain": "Logging tampering signals compromise. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Rotating one of two attacker keys achieves what?",
    "options": [
     "Full containment immediately on title alone",
     "Attribution without evidence in every incident",
     "Nothing durable — enumerate all credentials",
     "Compliance in all cases as a blanket rule"
    ],
    "answer": 2,
    "explain": "Persistence catalogue required. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Snapshot shared to external account is?",
    "options": [
     "Backup best practice with no checks",
     "Encryption estate-wide immediately",
     "Networking on title alone without evidence",
     "Potential exfiltration channel"
    ],
    "answer": 3,
    "explain": "Sharing moves data without hosts. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage' and weigh which option the evidence pattern supports."
   },
   {
    "q": "GuardDuty severity alone should drive what?",
    "options": [
     "Triage order with privilege + corroboration",
     "Automatic account deletion in every incident",
     "Ignoring CloudTrail in all cases as a blanket rule",
     "Payment with no checks estate-wide immediately"
    ],
    "answer": 0,
    "explain": "Findings are leads. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'AWS Control Plane: CloudTrail, IAM Persistence and GuardDuty Triage' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Before deleting a compromised IAM user, preserve what?",
    "options": [
     "Nothing on title alone without evidence",
     "Principal IDs and CloudTrail evidence",
     "Only the username in every incident",
     "Billing data in all cases as a blanket rule"
    ],
    "answer": 1,
    "explain": "Attribution survives containment. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Normal deployment with no checks estate-wide",
     "Possible compromise — scope service account",
     "Autoscaling immediately on title alone without evidence",
     "Health checks in every incident in all cases"
    ],
    "answer": 1,
    "explain": "IR-relevant verbs. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Kubernetes and Container IR: Audit Logs, Image Provenance and Runtime Escape' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Image :latest tag proves what?",
    "options": [
     "Latest build as a blanket rule with no checks",
     "Signed image estate-wide immediately on title alone",
     "Nothing about content — use digest/signature",
     "Safe image without evidence in every incident"
    ],
    "answer": 2,
    "explain": "Provenance needs digest. The evidence pattern in the lesson shows why the other readings fail.",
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
    "explain": "Escape configuration. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Kubernetes and Container IR: Audit Logs, Image Provenance and Runtime Escape' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Deleting the compromised pod first destroys what?",
    "options": [
     "Logs, filesystem and timeline",
     "Attacker access only in all cases",
     "Nothing as a blanket rule with no checks",
     "Node estate-wide immediately"
    ],
    "answer": 0,
    "explain": "Preserve before evict. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Kubernetes and Container IR: Audit Logs, Image Provenance and Runtime Escape' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Pod reaching cloud metadata can steal what?",
    "options": [
     "DNS records on title alone",
     "Node/cloud IAM credentials",
     "Images without evidence in every incident",
     "Secrets only in all cases"
    ],
    "answer": 1,
    "explain": "Metadata pivot escalates. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Rule exists as a blanket rule",
     "Attack fires with no checks",
     "Conversion works estate-wide",
     "Benign lookalikes do not fire"
    ],
    "answer": 3,
    "explain": "Precision needs negatives. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Detection-as-Code: Sigma Lifecycle, Tests and CI Gates' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Audit/monitor mode before alerting measures what?",
    "options": [
     "Volume and FP rate",
     "Analyst speed immediately",
     "Attacker intent on title alone",
     "Licence cost without evidence"
    ],
    "answer": 0,
    "explain": "Promote on evidence. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Detection-as-Code: Sigma Lifecycle, Tests and CI Gates' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Ownerless detection rules tend to what?",
    "options": [
     "Self-tune in every incident",
     "Decay when telemetry changes",
     "Improve in all cases as a blanket rule",
     "Alert more with no checks estate-wide"
    ],
    "answer": 1,
    "explain": "Ownership is lifecycle. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Detection-as-Code: Sigma Lifecycle, Tests and CI Gates' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Sigma conversion test must check what?",
    "options": [
     "File exists immediately on title alone",
     "Title spelling without evidence",
     "Semantics preserved per backend",
     "Colour in every incident in all cases"
    ],
    "answer": 2,
    "explain": "Converted logic must match. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Detection-as-Code: Sigma Lifecycle, Tests and CI Gates' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Dead rules create what?",
    "options": [
     "Safety as a blanket rule",
     "Volume with no checks",
     "Compliance estate-wide",
     "False coverage maps"
    ],
    "answer": 3,
    "explain": "Retire or rework. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Logon detection immediately",
     "DNS detection on title alone",
     "File detection without evidence",
     "Encoded-command detection"
    ],
    "answer": 3,
    "explain": "Fields decide coverage. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Telemetry Engineering: Coverage, Cost and Data Quality' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Source ingestion dropping to zero is what?",
    "options": [
     "A detection incident to investigate",
     "A quiet day in every incident in all cases",
     "Cost saving as a blanket rule with no checks",
     "Normal estate-wide immediately on title alone"
    ],
    "answer": 0,
    "explain": "Outages blind the SOC. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Telemetry Engineering: Coverage, Cost and Data Quality' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Retention 30d vs dwell 60d means what?",
    "options": [
     "Faster queries without evidence in every incident",
     "Scoping will fail for older activity",
     "Compliance in all cases as a blanket rule",
     "Safety with no checks estate-wide immediately"
    ],
    "answer": 1,
    "explain": "Retention from threat model. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Telemetry Engineering: Coverage, Cost and Data Quality' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Filtering noise at source must avoid what?",
    "options": [
     "All filtering on title alone without evidence",
     "Documentation in every incident in all cases",
     "Exclusions attackers can hide inside",
     "Testing as a blanket rule with no checks"
    ],
    "answer": 2,
    "explain": "Document and bound exclusions. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Telemetry Engineering: Coverage, Cost and Data Quality' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Schema normalisation errors are what?",
    "options": [
     "Cosmetic estate-wide",
     "Vendor problems only",
     "Free immediately",
     "Detection bugs"
    ],
    "answer": 3,
    "explain": "Test parsers in CI. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Passed on title alone without evidence",
     "Analyst fault in every incident",
     "Vendor fault in all cases as a blanket rule",
     "Failed end-to-end validation"
    ],
    "answer": 3,
    "explain": "Routing is part of detection. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Efficacy: Purple-Team Validation, False-Positive Economics and Tuning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "FP economics price what?",
    "options": [
     "Volume x handling time vs risk reduced",
     "Licence cost only with no checks estate-wide",
     "Rule count immediately on title alone",
     "Severity colour without evidence in every incident"
    ],
    "answer": 0,
    "explain": "Analyst minutes are currency. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Efficacy: Purple-Team Validation, False-Positive Economics and Tuning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Broad permanent allowlists create what?",
    "options": [
     "Precision in all cases",
     "Attacker camouflage",
     "Compliance as a blanket rule",
     "Speed with no checks"
    ],
    "answer": 1,
    "explain": "Narrow, signed, expiring. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Efficacy: Purple-Team Validation, False-Positive Economics and Tuning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Regression testing checks what?",
    "options": [
     "New rules only estate-wide immediately on title alone",
     "Analyst speed without evidence in every incident",
     "Previously detected techniques still detect",
     "Ingestion in all cases as a blanket rule"
    ],
    "answer": 2,
    "explain": "Parser changes break rules. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Efficacy: Purple-Team Validation, False-Positive Economics and Tuning' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Analyst TP/FP labels should feed what?",
    "options": [
     "Nothing with no checks",
     "HR reviews estate-wide",
     "Marketing immediately",
     "Weekly tuning backlog"
    ],
    "answer": 3,
    "explain": "Close the loop. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Most supporting evidence on title alone",
     "First evidence without evidence",
     "Highest confidence in every incident",
     "Least inconsistent evidence"
    ],
    "answer": 3,
    "explain": "Disconfirmation is the engine. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Structured Analysis: ACH, Key Assumptions and Bias Control' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Key assumptions check does what?",
    "options": [
     "Lists/rates assumptions and change triggers",
     "Hides assumptions in all cases as a blanket rule",
     "Proves attribution with no checks estate-wide",
     "Replaces evidence immediately on title alone"
    ],
    "answer": 0,
    "explain": "Hidden assumptions cause confident errors. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Structured Analysis: ACH, Key Assumptions and Bias Control' and weigh which option the evidence pattern supports."
   },
   {
    "q": "'High confidence, unlikely' is what?",
    "options": [
     "Contradiction without evidence in every incident",
     "Coherent — confidence and probability differ",
     "Vague in all cases as a blanket rule with no checks",
     "Forbidden estate-wide immediately on title alone"
    ],
    "answer": 1,
    "explain": "Calibrated language matters. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Structured Analysis: ACH, Key Assumptions and Bias Control' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Anchoring bias is what?",
    "options": [
     "Ignoring sources without evidence",
     "Mirror imaging only in every incident",
     "Over-weighting first information",
     "Base rates in all cases as a blanket rule"
    ],
    "answer": 2,
    "explain": "Seek disconfirming evidence. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Structured Analysis: ACH, Key Assumptions and Bias Control' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Intelligence product should centre what?",
    "options": [
     "Indicator count with no checks estate-wide",
     "Classification immediately on title alone",
     "Length without evidence in every incident",
     "The decision, deadline and audience"
    ],
    "answer": 3,
    "explain": "No decision, no value. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Proof of same actor in all cases",
     "Strongest pivot as a blanket rule",
     "Attribution with no checks",
     "Weak — clusters innocents"
    ],
    "answer": 3,
    "explain": "Weight by rarity. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Infrastructure Pivoting: Certificates, DNS History and Clustering' and weigh which option the evidence pattern supports."
   },
   {
    "q": "CT logs help how?",
    "options": [
     "Reveal subdomains/lookalikes before use",
     "Block traffic estate-wide immediately",
     "Decrypt TLS on title alone without evidence",
     "Replace DNS in every incident in all cases"
    ],
    "answer": 0,
    "explain": "Early warning. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Infrastructure Pivoting: Certificates, DNS History and Clustering' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Passive DNS history adds what?",
    "options": [
     "Current IP only as a blanket rule",
     "Rotated infrastructure and timing",
     "Ownership with no checks estate-wide",
     "Content immediately on title alone"
    ],
    "answer": 1,
    "explain": "History tells the story. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Infrastructure Pivoting: Certificates, DNS History and Clustering' and weigh which option the evidence pattern supports."
   },
   {
    "q": "A cluster is what?",
    "options": [
     "Attribution without evidence in every incident",
     "Blocklist in all cases as a blanket rule",
     "Hypothesis with confidence/provenance",
     "Actor name with no checks estate-wide"
    ],
    "answer": 2,
    "explain": "Merge/split as evidence changes. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Infrastructure Pivoting: Certificates, DNS History and Clustering' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Pivot feedback loop uses what?",
    "options": [
     "Graph aesthetics immediately on title alone",
     "More pivots only without evidence",
     "TLP in every incident in all cases",
     "Sightings to raise/split confidence"
    ],
    "answer": 3,
    "explain": "Operationalise with feedback. The evidence pattern in the lesson shows why the other readings fail.",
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
     "Same actor proven as a blanket rule",
     "State sponsored with no checks",
     "Safe estate-wide immediately",
     "Not necessarily same affiliate"
    ],
    "answer": 3,
    "explain": "Track TTPs/infrastructure. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Leak-site claim alone proves what?",
    "options": [
     "A claim — verify samples lawfully",
     "Exfiltration on title alone without evidence",
     "Decryption works in every incident",
     "Victim paid in all cases as a blanket rule"
    ],
    "answer": 0,
    "explain": "Marketing until verified. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Access broker listings warn of what?",
    "options": [
     "Patching complete with no checks",
     "Possible ransomware in days/weeks",
     "Insider only estate-wide immediately",
     "Nothing on title alone without evidence"
    ],
    "answer": 1,
    "explain": "Sector warning value. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Analyst ethical boundary includes what?",
    "options": [
     "Paying quickly in every incident in all cases",
     "Accessing leak data freely as a blanket rule",
     "No purchasing victim data or negotiating",
     "Contacting actor with no checks estate-wide"
    ],
    "answer": 2,
    "explain": "Lawful observation only. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Ransomware Ecosystem: Affiliates, Leak Sites and Negotiation Intel Ethics' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Ecosystem intel should change what?",
    "options": [
     "Only reports immediately on title alone without evidence",
     "Branding in every incident in all cases as a blanket rule",
     "Nothing with no checks estate-wide immediately",
     "Controls: edge patching, hunts, backup tests"
    ],
    "answer": 3,
    "explain": "Defensive translation. The evidence pattern in the lesson shows why the other readings fail.",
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
    "q": "Module check — a hunt finds no hits but DNS retention is 14 days and dwell may be 60. Correct conclusion?",
    "options": [
     "Estate is clean on title alone without evidence in every incident",
     "Delete the hunt record in all cases as a blanket rule",
     "Inconclusive for DNS beyond 14 days; state the blind spot",
     "Raise severity automatically with no checks estate-wide"
    ],
    "answer": 2,
    "explain": "Negatives only count inside coverage. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — a hunt query would fire 400x/day on admins. Ship as rule?",
    "options": [
     "Yes, volume means coverage immediately on title alone",
     "Yes, admins can ignore it without evidence in every incident",
     "Only on Fridays in all cases as a blanket rule",
     "No — tune first or keep hunt-only with FP estimate"
    ],
    "answer": 3,
    "explain": "FP economics gate detection conversion. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — first recovery question after encryption?",
    "options": [
     "Is persistence eradicated and backup integrity proven?",
     "Pay or not pay? with no checks estate-wide immediately",
     "Who to blame? on title alone without evidence in every incident",
     "Reimage everything now in all cases as a blanket rule"
    ],
    "answer": 0,
    "explain": "Restore into compromise re-encrypts. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — backup job success emails prove what?",
    "options": [
     "Recovery is guaranteed with no checks",
     "Jobs ran — not that restores work",
     "Data is clean estate-wide immediately",
     "RPO is zero on title alone without evidence"
    ],
    "answer": 1,
    "explain": "Only restore tests prove recovery. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — auditd auid records what?",
    "options": [
     "Current username only in every incident",
     "IP address in all cases as a blanket rule",
     "Original login identity across sudo/su",
     "Process name with no checks estate-wide"
    ],
    "answer": 2,
    "explain": "auid attributes root actions to a login. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Hunt, Ransomware and Linux DFIR Depth' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "cloud401-m12",
  "questions": [
   {
    "q": "Module check — aiTM token replay response must include what?",
    "options": [
     "Revoke sessions/refresh tokens",
     "Password reset only immediately",
     "MFA re-registration only on title alone",
     "Wait for expiry without evidence"
    ],
    "answer": 0,
    "explain": "Stolen cookies survive password resets. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — legacy IMAP auth is dangerous because?",
    "options": [
     "It is slow in every incident",
     "It bypasses MFA/CA richness",
     "It uses TLS in all cases as a blanket rule",
     "It logs too much with no checks"
    ],
    "answer": 1,
    "explain": "Block legacy authentication. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — stopLogging in CloudTrail is what?",
    "options": [
     "Routine maintenance estate-wide",
     "Cost saving immediately",
     "Defence evasion finding",
     "GuardDuty action on title alone"
    ],
    "answer": 2,
    "explain": "Logging tampering signals compromise. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — snapshot shared to external account is?",
    "options": [
     "Backup best practice without evidence",
     "Encryption in every incident",
     "Networking in all cases as a blanket rule",
     "Potential exfiltration channel"
    ],
    "answer": 3,
    "explain": "Sharing moves data without hosts. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — pod exec + secret read in audit logs indicates what?",
    "options": [
     "Possible compromise — scope service account",
     "Normal deployment with no checks estate-wide",
     "Autoscaling immediately on title alone without evidence",
     "Health checks in every incident in all cases"
    ],
    "answer": 0,
    "explain": "IR-relevant verbs. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Identity, AWS and Container IR Depth' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "det401-m10",
  "questions": [
   {
    "q": "Module check — negative fixtures prove what?",
    "options": [
     "Rule exists as a blanket rule",
     "Attack fires with no checks",
     "Benign lookalikes do not fire",
     "Conversion works estate-wide"
    ],
    "answer": 2,
    "explain": "Precision needs negatives. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — ownerless detection rules tend to what?",
    "options": [
     "Self-tune immediately on title alone",
     "Improve without evidence in every incident",
     "Alert more in all cases as a blanket rule",
     "Decay when telemetry changes"
    ],
    "answer": 3,
    "explain": "Ownership is lifecycle. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — process logs without command line cannot support what?",
    "options": [
     "Encoded-command detection",
     "Logon detection with no checks",
     "DNS detection estate-wide",
     "File detection immediately"
    ],
    "answer": 0,
    "explain": "Fields decide coverage. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — retention 30d vs dwell 60d means what?",
    "options": [
     "Faster queries on title alone without evidence",
     "Scoping will fail for older activity",
     "Compliance in every incident in all cases",
     "Safety as a blanket rule with no checks"
    ],
    "answer": 1,
    "explain": "Retention from threat model. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — rule fires in SIEM but not queue — validation result?",
    "options": [
     "Passed estate-wide immediately",
     "Analyst fault on title alone",
     "Failed end-to-end validation",
     "Vendor fault without evidence"
    ],
    "answer": 2,
    "explain": "Routing is part of detection. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Detection Engineering Depth: Code, Telemetry, Efficacy' and weigh which option the evidence pattern supports."
   }
  ]
 },
 {
  "id": "cti401-m11",
  "questions": [
   {
    "q": "Module check — aCH selects hypothesis with what?",
    "options": [
     "Most supporting evidence in every incident",
     "First evidence in all cases",
     "Least inconsistent evidence",
     "Highest confidence as a blanket rule"
    ],
    "answer": 2,
    "explain": "Disconfirmation is the engine. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — 'High confidence, unlikely' is what?",
    "options": [
     "Contradiction with no checks estate-wide immediately",
     "Vague on title alone without evidence in every incident",
     "Forbidden in all cases as a blanket rule with no checks",
     "Coherent — confidence and probability differ"
    ],
    "answer": 3,
    "explain": "Calibrated language matters. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — shared hosting IP pivot is what?",
    "options": [
     "Weak — clusters innocents",
     "Proof of same actor estate-wide",
     "Strongest pivot immediately",
     "Attribution on title alone"
    ],
    "answer": 0,
    "explain": "Weight by rarity. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — passive DNS history adds what?",
    "options": [
     "Current IP only without evidence",
     "Rotated infrastructure and timing",
     "Ownership in every incident in all cases",
     "Content as a blanket rule with no checks"
    ],
    "answer": 1,
    "explain": "History tells the story. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   },
   {
    "q": "Module check — same encryptor brand means what?",
    "options": [
     "Same actor proven estate-wide",
     "State sponsored immediately on title alone",
     "Not necessarily same affiliate",
     "Safe without evidence in every incident"
    ],
    "answer": 2,
    "explain": "Track TTPs/infrastructure. The evidence pattern in the lesson shows why the other readings fail.",
    "hint": "Revisit 'Analysis, Pivoting and Ecosystem Depth' and weigh which option the evidence pattern supports."
   }
  ]
 }
]
