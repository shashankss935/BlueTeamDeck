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
}

export function gradeProofExercise(id: string, chosen: string, confidence: number | null, sub?: Partial<ProofSubmission> | null) {
  const ex = PROOF_EXERCISES.find((e) => e.id === id)
  const key = KEYS[id]
  if (!ex || !key) return { ok: false, message: 'unknown exercise' }
  const g = gradeDisposition(chosen === key.answer ? key.truth : 'True Positive', key.truth, confidence, sub)
  return { ok: true, exercise: ex.id, kind: ex.kind, correct: chosen === key.answer, truth: key.truth, debrief: key.debrief, calibration: g.calibration, evidenceQuality: g.evidenceQuality }
}
export function proofExerciseIds() { return PROOF_EXERCISES.map((e) => e.id) }
