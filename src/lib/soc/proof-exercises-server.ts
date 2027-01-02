// v233 — FN/TN exercise answer keys. SERVER ONLY: never import from a
// client component (keys would ship in the bundle = spoiler).
import { PROOF_EXERCISES, gradeDisposition, type ProofSubmission } from '@/lib/soc/proof-board'

const KEYS: Record<string, { answer: string; truth: string; debrief: string }> = {
  'fn-identity-1': { answer: 'Rule logic only checked password sign-ins', truth: 'False Negative', debrief: 'Collection existed; the logic watched the wrong auth event. Fix: alert on token use from new ASN/device, replay-test against normal travel.' },
  'fn-finance-1': { answer: 'Destination-aware rule: finance file types to non-corporate storage, any volume', truth: 'False Negative', debrief: 'Volume thresholds miss low-and-slow. Destination+data-type logic catches it with far lower FP cost than a global 1 MB rule.' },
  'fn-appsec-1': { answer: 'Logic: rule watched wrong status class', truth: 'False Negative', debrief: '403 enumeration is the signal; counting only 5xx blinded the rule. Fix logic, validate by replay.' },
  'fn-ai-1': { answer: 'Agent tool-call audit + ticket ACL check', truth: 'False Negative', debrief: 'Prove scope from tool-call audit and ACLs first; the gap is authorisation-aware logging/alerting on agent actions.' },
  'tn-quiet-1': { answer: 'Prove known-good per pattern (window+owner+baseline), close as TN/no incident', truth: 'True Negative', debrief: 'Correct restraint with proof of checking. Inventing an incident from approved noise is the base-rate error.' },
  'tn-network-1': { answer: 'Benign explanation proven by window+baseline; close, note restraint', truth: 'True Negative', debrief: 'High volume alone never proves malicious. Window + baseline killed the malicious explanation.' },
  'fn-k8s-blindspot': { answer: 'API server audit policy excluded pods/exec subresource', truth: 'False Negative', debrief: 'Control-plane collection gaps silently blind detections. Explicitly log pods/exec and pods/portforward at Metadata/Request level in Kubernetes audit policy and replay-test detection coverage.' },
  'fn-siem-suppression': { answer: 'Expired broad suppression masked real malicious source traffic', truth: 'False Negative', debrief: 'Unbounded suppressions are silent false-negative factories. Scope exclusions narrowly by rule + identity + expiry date and audit every active suppression quarterly.' },
  'tn-dr-rehearsal': { answer: 'Verify change ticket window, approver, and destination account match; close as TN/no incident', truth: 'True Negative', debrief: 'Restraint grounded in verified change control prevents alert fatigue and needless downtime. Confirm exact destination account and window before closing as TN.' },
  'tn-patch-reboot': { answer: 'Correlate host list and timestamp against ring-2 maintenance record; close as TN/no incident once confirmed', truth: 'True Negative', debrief: 'Never assume a Tuesday reboot is benign without checking the exact host list and window — an outlier host outside ring-2 would be a real lead; confirmed ring-2 hosts are TN.' },
  'fn-edr-tamper-gap': { answer: 'Collection: heartbeat telemetry missing, so the join never matched', truth: 'False Negative', debrief: 'Join-based rules fail silently when one side stops reporting. Fix: alert on heartbeat absence itself (dead-man switch) and replay-test with the collector down.' },
  'fn-dns-doh-bypass': { answer: 'Egress policy: block/redirect unauthorised DoH resolvers and alert on DoH SNI from endpoints', truth: 'False Negative', debrief: 'You cannot detect in telemetry you never collect. Force DNS through resolvers you log, or detect the bypass channel itself.' },
  'fn-cloudtrail-region': { answer: 'Logic: region allowlist in the rule excluded the attack region', truth: 'False Negative', debrief: 'Attackers love unused regions. Alert on ANY activity in non-production regions — near-zero FP cost, high signal.' },
  'fn-mail-rule-blindspot': { answer: 'Graph audit log for inbox-rule creation across the tenant', truth: 'False Negative', debrief: 'Same action, different API surface. Coverage means every creation path (PowerShell, Graph, OWA), hunted tenant-wide.' },
  'fn-lolbin-allowlist': { answer: 'Argument-aware logic: signer plus command-line/parent/destination checks, tuned on the FP corpus', truth: 'False Negative', debrief: 'Signer allowlists trust the binary, not the behaviour. Arguments, parent and destination carry the discrimination.' },
  'tn-scanner-window': { answer: 'Verify scanner address, account and window; close as TN/no incident and link the scan job', truth: 'True Negative', debrief: 'Restraint with verification: address + account + window + job link. Any one mismatch reopens it.' },
  'tn-ceo-travel': { answer: 'Verify device, MFA method and travel record; close as TN/no incident with evidence noted', truth: 'True Negative', debrief: 'Seniority is not evidence either way; device + FIDO2 + travel record is.' },
  'tn-backup-immutable': { answer: 'Verify destination ownership, job accounting and restore test; close as TN/no incident', truth: 'True Negative', debrief: 'Volume alone never proves exfiltration. Destination, accounting and a passed restore test prove backup.' },
  'tn-ai-eval-harness': { answer: 'Verify tenant, mock endpoints and synthetic data; close as TN/no incident, keep the eval evidence', truth: 'True Negative', debrief: 'Boundary crossings against mocks are the evaluation working. Tenant and endpoint identity decide.' },
  'tn-cert-rotation': { answer: 'Verify overlap window, metadata ownership and calendar; close as TN/no incident', truth: 'True Negative', debrief: 'Federation changes are forgery or maintenance; overlap + vendor metadata + calendar separates them.' },
}

export function gradeProofExercise(id: string, chosen: string, confidence: number | null, sub?: Partial<ProofSubmission> | null) {
  const ex = PROOF_EXERCISES.find((e) => e.id === id)
  const key = KEYS[id]
  if (!ex || !key) return { ok: false, message: 'unknown exercise' }
  const g = gradeDisposition(chosen === key.answer ? key.truth : 'True Positive', key.truth, confidence, sub)
  return { ok: true, exercise: ex.id, kind: ex.kind, correct: chosen === key.answer, truth: key.truth, debrief: key.debrief, calibration: g.calibration, evidenceQuality: g.evidenceQuality }
}
export function proofExerciseIds() { return PROOF_EXERCISES.map((e) => e.id) }
