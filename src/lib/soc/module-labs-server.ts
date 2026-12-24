// v234+ — SERVER-ONLY answer keys + grading for module conclusion labs.
// Never import from client components. Conclusions are proof-gated with the
// same evaluateProofGate contract as Alert Triage/Mail; debriefs (expert
// proof chain) are returned only after submission.
import { evaluateProofGate, type ProofSubmission } from './proof-board'
import { MODULE_LABS } from './module-labs'

interface Key { answer: string; debrief: string; remediation: string }
const KEYS: Record<string, Key> = {
  'net-beacon-1': { answer: 'Malicious — escalate as likely C2 beacon',
    debrief: 'Proof chain: 300s interval at 1.3% jitter + fixed ~400B payload + 9-day-old uncategorised domain + unsigned %APPDATA% process + zero peers + no change ticket. Updater story fails on signer, destination age, and peer baseline.',
    remediation: 'Re-run Network beacon/DNS lab; practise interval-series + destination-purpose proof before concluding.' },
  'net-dns-1': { answer: 'Malicious — likely DGA / DNS tunnelling, escalate',
    debrief: 'High-entropy unique labels + 14 NXDOMAIN in 5 min + 3-day-old parent domain + baseline NXDOMAIN <1/day. CDN labels are structured and resolve.',
    remediation: 'Practise entropy scoring on known-good vs DGA labels in the Network module.' },
  'net-talker-1': { answer: 'Benign-explained — proven backup replication, close with note',
    debrief: 'Destination purpose (DR endpoint) + approved window + 48GB inside 44-52GB 30d baseline. Volume alone is not proof; restraint with evidence is correct.',
    remediation: 'Top-talker drill: always pin window + baseline before any containment.' },
  'intel-ioc-1': { answer: 'Monitor + alert on use, re-check freshness in 7 days',
    debrief: 'Stale (41d) medium-confidence listing vs fresh shared-CDN evidence on a business-critical payment path. Hard block breaks payments on weak proof; permanent allowlist ignores the listing. Monitor with expiry/review is the graded judgement.',
    remediation: 'Intel lab: freshness + shared-infra checks before block/allowlist decisions.' },
  'ioa-behaviour-1': { answer: 'Authorised-tool-like — close, keep rule, note exercise scope',
    debrief: 'Window + account + jump host + techniques all match the CISO-approved exercise scope. Permanent suppression would blind the rule to a real attacker using the same chain.',
    remediation: 'IOA drill: tuning needs FP-reduction AND false-negative-risk proof.' },
  'sigma-rule-1': { answer: 'Tune: exclude deployment service parent+signer, keep user-shell coverage',
    debrief: 'Precision 2/120 as-is; narrow parent+signer exclusion removes 118 known-good while keeping both real cradle detections. ParentImage field is populated, so the tune is enforceable.',
    remediation: 'Sigma lab: compute precision/recall from samples before keep/tune/retire.' },
  'hunt-hypothesis-1': { answer: 'Inconclusive — logging gap prevents conclusion; fix logging and re-hunt',
    debrief: 'Zero rows over a window where audit logging was off 9/14 days refutes nothing. Honest inconclusive + log-health fix + re-hunt is the professional conclusion.',
    remediation: 'Hunt drill: hypothesis + falsifier + log-health check before querying.' },
  'vuln-kev-1': { answer: 'Patch B first — KEV + internet exposure + EPSS proof',
    debrief: 'KEV-listed, EPSS 0.62, internet-facing Tier-1 gateway beats an isolated CVSS 9.8 with no network path. Exposure + exploitation evidence outrank raw CVSS.',
    remediation: 'Vuln lab: KEV/EPSS/exposure proof pinned before priority or risk-accept.' },
  'inc-reopen-1': { answer: 'Reopen and escalate — success + MFA fatigue contradicts closure',
    debrief: 'Closure claimed no success; IdP shows success after 6 MFA pushes from an unusual ASN, with a 02:00-03:30 log gap marked UNKNOWN. New evidence kills the original story.',
    remediation: 'Incident review drill: pin new evidence against the closure story; mark gaps UNKNOWN.' },
  'train-bec-1': { answer: 'Malicious BEC — quarantine, hunt recipients, verify out-of-band',
    debrief: 'Lookalike domain + SPF/DKIM/DMARC all failing + Reply-To diversion + secrecy/urgency + bank-detail change + 3 finance recipients. Header-auth chain convicts; verify any payment out-of-band.',
    remediation: 'Mail/Training drill: SPF/DKIM/DMARC alignment + BEC pattern recognition.' },
  'train-detonation-1': { answer: 'Malicious — block hash, hunt endpoints, isolate',
    debrief: 'Behaviour chain: unsigned dropper, Run-key persistence, explorer injection, young-domain DNS, prevalence 2. Sequence beats score.',
    remediation: 'Detonation-reading drill: behaviour, network, persistence, prevalence.' },
  'playbook-order-1': { answer: 'Revoke tokens/sessions + scope blast radius, preserve evidence, then eradicate/notify',
    debrief: 'Active replayed session means identity containment first; wiping destroys evidence and ignores other sessions. Scope + preserve, then eradicate.',
    remediation: 'Playbook drill: containment order + evidence preservation.' },
  'terminal-kql-1': { answer: 'ApiLogs | where StatusCode in (403,200) | summarize Attempts=count(), Success=countif(StatusCode==200) by UserId, bin(TimeGenerated,10m)',
    debrief: 'BOLA probing lives in 403 enumeration then a 200; the 5xx query watches the wrong status class and would return a misleading empty. Right table, statuses, per-user aggregation.',
    remediation: 'Terminal KQL drill: result-set proof, status-class thinking.' },
  'academy-pbq-1': { answer: 'Make private now, scope external access from logs, escalate as potential breach',
    debrief: 'Public-read + Confidential exports + external GETs already observed. Contain exposure, scope from audit logs, escalate; deleting first destroys scope evidence.',
    remediation: 'Academy PBQ set: cloud exposure containment + scoping.' },
  'framework-attack-1': { answer: 'T1053.005 Scheduled Task (Persistence)',
    debrief: 'Scheduled task creation is directly evidenced. No transfer volume proves exfiltration; download alone does not prove the C2 technique mapping claimed.',
    remediation: 'Frameworks drill: map proven techniques only, cite evidence per mapping.' },
  'interview-rubric-1': { answer: 'Pivot device trust/ASN/MFA + baseline, falsify travel/VPN explanation, scope sessions, then verdict with confidence',
    debrief: 'MFA approval does not equal safety (fatigue/token theft). L2 method: pivots, falsification, scope, calibrated verdict.',
    remediation: 'Interview drill: investigation-loop answers with named pivots.' },
  'career-readiness-1': { answer: 'Not yet — remediate proof/falsification/calibration, then re-assess',
    debrief: 'Single-source verdicts, missing falsification, 100% confidence on wrong calls = judgement not yet L2, whatever quiz scores say.',
    remediation: 'Mistake notebook + spaced proof-board practice; re-assess calibration.' },
  'aar-honesty-1': { answer: 'Report no data (0 exercises, 0 incidents), flag the gap, schedule exercises',
    debrief: '0/0 is no data, not 0%. Fake zeros corrupt AAR decisions; honest denominators + gap flag is the professional report.',
    remediation: 'AAR drill: honest metrics, denominators always shown.' },
  'admin-authoring-1': { answer: 'Fix first: strip spoiler, add sources + falsifiable path, then publish',
    debrief: 'Spoiler in learner text + single source + no falsifiable path teaches guessing, not investigation. Quality gate before publish.',
    remediation: 'Authoring checklist: spoiler scan, proof standard, Guide OFF zero help.' },

}

export function gradeModuleLab(id: string, choice: string, confidence: number | null, proof: ProofSubmission | null | undefined) {
  const lab = MODULE_LABS.find((l) => l.id === id)
  const key = KEYS[id]
  if (!lab || !key) return { ok: false, kind: 'bad', message: 'unknown lab exercise' }
  if (!lab.choices.includes(choice)) return { ok: false, kind: 'bad', message: 'choice is not one of the lab conclusions' }
  const gate = evaluateProofGate(proof, lab.severity, lab.seat)
  if (!gate.ok) return { ok: false, kind: 'proof-gate', message: `Proof gate not met: ${gate.missing.join('; ')}`, missing: gate.missing }
  const correct = choice === key.answer
  const conf = typeof confidence === 'number' ? Math.max(0, Math.min(100, confidence)) : 50
  const calibration = Math.round(100 - Math.pow(conf / 100 - (correct ? 1 : 0), 2) * 100)
  const board = proof?.board ?? []
  const sources = new Set(board.map((p) => p.sourceKind)).size
  const evidenceQuality = Math.min(100, board.length * 18 + sources * 14 + (board.some((p) => p.column !== 'for') ? 16 : 0))
  return {
    ok: true, kind: 'module-lab', labId: id, module: lab.module, batch: lab.batch,
    correct, chosen: choice, calibration, evidenceQuality,
    xp: correct ? 20 + Math.round(evidenceQuality / 10) : 5,
    debrief: key.debrief,
    remediation: correct ? 'Stretch: repeat at the next seat severity, or falsify the opposite conclusion on the board.' : key.remediation,
    message: correct ? `Correct conclusion. Calibration ${calibration}/100, evidence quality ${evidenceQuality}/100.` : `Not the proven conclusion. Calibration ${calibration}/100 — read the expert proof chain, then retry.`,
  }
}
export const LAB_KEY_IDS = Object.keys(KEYS)
