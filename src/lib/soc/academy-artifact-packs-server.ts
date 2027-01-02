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
  return v.trim().toLowerCase()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '')
    .replace(/\s+/g, ' ')
    .replace(/\.$/, '')
}

/** Answer variants that mean the same evidence value: thousands
 *  separators, hex<->decimal, leading zeros, time padding,
 *  hyphen/underscore/space equivalence in identifiers. */
function variants(v: string): Set<string> {
  const base = normalize(v)
  const out = new Set([base])
  out.add(base.replace(/,/g, ''))
  out.add(base.replace(/[-_]/g, ' '))
  out.add(base.replace(/[-_\s]/g, ''))
  const hex = /^0x([0-9a-f]+)$/.exec(base)
  if (hex) out.add(String(parseInt(hex[1], 16)))
  if (/^\d+$/.test(base)) {
    out.add(String(Number(base)))
    out.add(`0x${Number(base).toString(16)}`)
  }
  const time = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(base)
  if (time) {
    const hh = time[1].padStart(2, '0')
    out.add(`${hh}:${time[2]}${time[3] ? `:${time[3]}` : ''}`)
    if (time[3]) out.add(`${hh}:${time[2]}`)
  }
  // "loaderx v2.4" / "loaderx 2.4" / "v2.4" style version spacing
  out.add(base.replace(/\bv(?=\d)/g, ''))
  out.add(base.replace(/([a-z])(\d)/g, '$1 $2'))
  return out
}

function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
  }
  return dp[a.length][b.length]
}

/** 1 = exact/variant match, 0.5 = partial (close typo on a long
 *  value, or the substantive tokens of a multi-word answer),
 *  0 = wrong. Partial credit never applies to short numeric
 *  answers, where "close" is just a different evidence value. */
function matchRatio(given: string, accepted: string[]): number {
  if (!given) return 0
  const givenVariants = variants(given)
  for (const a of accepted) {
    for (const v of variants(a)) if (givenVariants.has(v)) return 1
  }
  for (const a of accepted) {
    const target = normalize(a)
    if (target.length >= 6 && !/^\d+$/.test(target) && editDistance(given, target) <= 1) return 0.5
    const targetTokens = target.split(/[\s/_-]+/).filter((t) => t.length >= 3)
    if (targetTokens.length >= 2) {
      const givenTokens = new Set(given.split(/[\s/_-]+/).filter(Boolean))
      const hit = targetTokens.filter((t) => givenTokens.has(t)).length
      if (hit >= Math.ceil(targetTokens.length / 2) && hit < targetTokens.length) return 0.5
      if (hit === targetTokens.length) return 1
    }
    // Containment for qualified values, e.g. "global\mtx_8841"
    // answered as the mutex name inside a longer qualified string.
    if (target.length >= 6 && given.length > target.length && given.includes(target)) return 0.5
  }
  return 0
}

export interface ArtifactPackGrade {
  packId: string
  score: number
  maxScore: number
  pct: number
  passed: boolean
  perTask: Array<{ taskId: string; correct: boolean; partial: boolean; points: number; earned: number }>
}

/** Grade a Guide-OFF artifact-pack submission. Pass mark 70%.
 *  Exact/variant answers earn full points; close answers earn
 *  half (see matchRatio) so one typo does not zero a task, while
 *  short numeric evidence stays exact-or-nothing. */
export function gradeArtifactPack(packId: string, answers: Record<string, string>): ArtifactPackGrade {
  const pack = ARTIFACT_PACKS.find((p) => p.id === packId)
  if (!pack) throw new Error(`gradeArtifactPack: unknown pack ${packId}`)
  const accepted = ACCEPTED[packId] ?? {}
  let score = 0
  let maxScore = 0
  const perTask = pack.tasks.map((t) => {
    maxScore += t.points
    const given = normalize(answers[t.id] ?? '')
    const ratio = matchRatio(given, accepted[t.id] ?? [])
    const earned = Math.round(t.points * ratio * 2) / 2
    score += earned
    return { taskId: t.id, correct: ratio === 1, partial: ratio === 0.5, points: t.points, earned }
  })
  const pct = maxScore ? Math.round((score / maxScore) * 100) : 0
  return { packId, score, maxScore, pct, passed: pct >= 70, perTask }
}

// ------------------------------------------------------------------
// Attempt limiting — a graded pack must not be an unlimited
// exact-answer oracle (resubmit one field at a time until every
// task flips correct). Per actor+pack, in a rolling hour:
//   attempts 1-3: full per-task debrief
//   attempts 4-6: score only, per-task correctness withheld
//   attempt 7+:   refused (429) until the window slides
// In-memory per server instance (documented limitation: a
// multi-instance deploy multiplies the allowance by instance
// count; the score-only phase still breaks the oracle loop).
// ------------------------------------------------------------------

export const PACK_ATTEMPT_LIMITS = { debriefAttempts: 3, maxAttempts: 6, windowMs: 60 * 60 * 1000 } as const

const packAttempts = new Map<string, number[]>()

export interface PackAttemptDecision {
  allowed: boolean
  /** 1-based attempt number within the window (when allowed) */
  attempt: number
  attemptsRemaining: number
  /** true when per-task correctness must be withheld */
  debriefWithheld: boolean
  retryAfterSec: number
}

export function consumePackAttempt(actorKey: string, packId: string, now = Date.now()): PackAttemptDecision {
  const key = `${actorKey}:${packId}`
  const cutoff = now - PACK_ATTEMPT_LIMITS.windowMs
  const recent = (packAttempts.get(key) ?? []).filter((t) => t > cutoff)
  if (recent.length >= PACK_ATTEMPT_LIMITS.maxAttempts) {
    packAttempts.set(key, recent)
    return {
      allowed: false,
      attempt: recent.length + 1,
      attemptsRemaining: 0,
      debriefWithheld: true,
      retryAfterSec: Math.max(1, Math.ceil((recent[0] + PACK_ATTEMPT_LIMITS.windowMs - now) / 1000)),
    }
  }
  recent.push(now)
  packAttempts.set(key, recent)
  // Opportunistic cleanup so the map cannot grow unbounded.
  if (packAttempts.size > 5000) {
    for (const [k, v] of packAttempts) if (!v.some((t) => t > cutoff)) packAttempts.delete(k)
  }
  return {
    allowed: true,
    attempt: recent.length,
    attemptsRemaining: PACK_ATTEMPT_LIMITS.maxAttempts - recent.length,
    debriefWithheld: recent.length > PACK_ATTEMPT_LIMITS.debriefAttempts,
    retryAfterSec: 0,
  }
}

/** Test hook: clear attempt windows. */
export function resetPackAttempts(): void {
  packAttempts.clear()
}
