// Batch B artifact-pack grader — SERVER-SIDE ONLY (accepted answers).
// Never import from client components. Guide OFF: grading returns
// score + per-task correct/incorrect only; explanations/debrief are
// the caller's post-submission responsibility, never pre-answer hints.
import { ARTIFACT_PACKS } from './academy-artifact-packs'

const ACCEPTED: Record<string, Record<string, string[]>> = {
 "pack-dfir-host": {
  "t1": [
   "4212"
  ],
  "t2": [
   "56"
  ],
  "t3": [
   "global\\mtx_8841",
   "mtx_8841"
  ],
  "t4": [
   "23:14:02"
  ],
  "t5": [
   "1102"
  ]
 },
 "pack-malware-sample": {
  "t1": [
   "fin-8841"
  ],
  "t2": [
   "explorer.exe"
  ],
  "t3": [
   "60"
  ],
  "t4": [
   ".rsrc",
   "rsrc"
  ]
 },
 "pack-phishing": {
  "t1": [
   "dmarc"
  ],
  "t2": [
   "corp-payroll.example"
  ],
  "t3": [
   "2"
  ],
  "t4": [
   "text/html"
  ],
  "t5": [
   "ph-2027-014"
  ]
 },
 "pack-ad-attacks": {
  "t1": [
   "43"
  ],
  "t2": [
   "svc-backup2"
  ],
  "t3": [
   "2a419c07"
  ],
  "t4": [
   "administrator"
  ],
  "t5": [
   "0x17"
  ]
 },
 "pack-sc200": {
  "t1": [
   "commonsecuritylog"
  ],
  "t2": [
   "41"
  ],
  "t3": [
   "ws-4417"
  ],
  "t4": [
   "43"
  ],
  "t5": [
   "xdr-8812"
  ]
 },
 "pack-cti-products": {
  "t1": [
   "tlp:amber",
   "amber"
  ],
  "t2": [
   "loaderx v2.4",
   "loaderx 2.4"
  ],
  "t3": [
   "victim identifiers"
  ],
  "t4": [
   "finance"
  ]
 },
 "pack-pcap": {
  "t1": [
   "cdn-files.example"
  ],
  "t2": [
   "4188"
  ],
  "t3": [
   "sync-data.example"
  ],
  "t4": [
   "48"
  ],
  "t5": [
   "0"
  ]
 }
}

function normalize(v: string): string {
  return v.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, '')
}

export interface ArtifactPackGrade {
  packId: string
  score: number
  maxScore: number
  pct: number
  passed: boolean
  perTask: Array<{ taskId: string; correct: boolean; points: number; earned: number }>
}

/** Grade a Guide-OFF artifact-pack submission. Pass mark 70%. */
export function gradeArtifactPack(packId: string, answers: Record<string, string>): ArtifactPackGrade {
  const pack = ARTIFACT_PACKS.find((p) => p.id === packId)
  if (!pack) throw new Error(`gradeArtifactPack: unknown pack ${packId}`)
  const accepted = ACCEPTED[packId] ?? {}
  let score = 0
  let maxScore = 0
  const perTask = pack.tasks.map((t) => {
    maxScore += t.points
    const given = normalize(answers[t.id] ?? '')
    const correct = given.length > 0 && (accepted[t.id] ?? []).some((a) => normalize(a) === given)
    const earned = correct ? t.points : 0
    score += earned
    return { taskId: t.id, correct, points: t.points, earned }
  })
  const pct = maxScore ? Math.round((score / maxScore) * 100) : 0
  return { packId, score, maxScore, pct, passed: pct >= 70, perTask }
}
