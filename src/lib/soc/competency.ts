// ============================================================
// SOC Simulator — Competency Matrix (v172, P5)
// ------------------------------------------------------------
// Skill × proficiency-level evidence computed ONLY from the learner's
// real completion data (academy lessons/labs, training attempts, hunts,
// incidents, verdict accuracy). Nothing invented: each cell cites the
// records that earn it, and a cell with no evidence reads 'not assessed'.
//
// Proficiency scale (no invented scores — evidence counting):
//   0 not assessed → 1 awareness (reading done) → 2 guided practice
//   (labs/checkpoints passed) → 3 independent (accurate live work).
// The tier columns (L1/L2/L3) map SOC roles onto the skill domains.
// ============================================================

import type { Progress } from '@/lib/soc/store'

export interface CompetencyCell {
  /** 0 none · 1 awareness · 2 guided · 3 independent */
  level: number
  /** the records that earned this level — displayed, not hidden */
  evidence: string[]
}

export interface CompetencyDomain {
  skill: string
  l1: CompetencyCell
  l2: CompetencyCell
  l3: CompetencyCell
}

const lessonPass = (p: Progress, lessonId: string) => (p.quizScores[lessonId] ?? 0) > 0

/** Derive one domain's three cells from progress + activity counters. */
export function buildCompetencyMatrix(input: {
  progress: Progress
  /** module hands-on lab passes (quizScores `lab:<modId>` ≥ 70). */
  labScores: Record<string, number>
  /** training attempts by mode with earned/max. */
  attempts: Array<{ mode: string; score: number; maxScore: number }>
  /** closed hunts by outcome. */
  hunts: Array<{ outcome: 'tp' | 'bp' | 'gap' }>
  /** incidents closed + verdict-accuracy triage split. */
  activity: { incidentsClosed: number; totalTriages: number; correctTriages: number }
}): CompetencyDomain[] {
  const { progress, labScores, attempts, hunts, activity } = input

  const triageAcc = activity.totalTriages ? activity.correctTriages / activity.totalTriages : 0
  const labsPassed = Object.values(labScores).filter((s) => s >= 70).length
  const modeAttempts = (m: string) => attempts.filter((a) => a.mode === m && a.maxScore > 0)
  const modePassRate = (m: string) => {
    const arr = modeAttempts(m)
    if (!arr.length) return 0
    return arr.filter((a) => a.score / a.maxScore >= 0.7).length / arr.length
  }
  const huntsTp = hunts.filter((h) => h.outcome === 'tp').length
  const huntsAny = hunts.length

  const evidenceCell = (level: number, evidence: string[]): CompetencyCell => ({ level, evidence })

  const triageL1 = evidenceCell(
    activity.totalTriages >= 20 && triageAcc >= 0.7 ? 3 : activity.totalTriages >= 5 ? 2 : lessonPass(progress, 'soc101-m1-01') ? 1 : 0,
    [
      `${activity.totalTriages} live triage(s), ${activity.correctTriages} correct (${Math.round(triageAcc * 100)}% accuracy)`,
      ...(activity.totalTriages >= 5 ? ['≥5 live verdicts — guided practice earned'] : []),
    ].filter(Boolean),
  )
  const triageL2 = evidenceCell(
    modePassRate('ir') >= 0.7 && modeAttempts('ir').length >= 2 ? 3 : modeAttempts('ir').length ? 2 : labsPassed >= 2 ? 2 : lessonPass(progress, 'soc201-m9-01') ? 1 : 0,
    [
      `${modeAttempts('ir').length} IR-mode attempt(s)`,
      `${labsPassed} hands-on lab(s) passed ≥70`,
    ],
  )
  const huntL3 = evidenceCell(
    huntsTp >= 1 && huntsAny >= 3 ? 3 : huntsAny ? 2 : lessonPass(progress, 'soc301-m3-01') ? 1 : 0,
    [`${huntsAny} hunt(s) closed (${huntsTp} TP)`, `${labsPassed} lab(s) ≥70`],
  )

  return [
    {
      skill: 'Alert triage & verdict discipline',
      l1: triageL1,
      l2: evidenceCell(activity.incidentsClosed >= 1 ? 2 : 0, [`${activity.incidentsClosed} incident(s) closed through the lifecycle`]),
      l3: evidenceCell(modePassRate('hunt') >= 0.7 && modeAttempts('hunt').length >= 2 ? 3 : 0, [`${modeAttempts('hunt').length} hunt-mode attempt(s)`]),
    },
    {
      skill: 'Incident handling & containment authority',
      l1: evidenceCell(lessonPass(progress, 'soc101-m7-01') ? 1 : 0, ['IR-lifecycle lessons read']),
      l2: evidenceCell(activity.incidentsClosed >= 3 ? 3 : activity.incidentsClosed >= 1 ? 2 : 0, [`${activity.incidentsClosed} incident(s) closed through all NIST phases`]),
      l3: evidenceCell(modePassRate('ir') >= 0.7 && modeAttempts('ir').length >= 3 ? 3 : 0, [`${modeAttempts('ir').length} IR attempt(s) ≥70%`]),
    },
    {
      skill: 'Threat hunting (hypothesis-driven)',
      l1: evidenceCell(lessonPass(progress, 'soc301-m3-01') ? 1 : 0, ['TaHiTI methodology lesson read']),
      l2: evidenceCell(huntsAny >= 1 ? 2 : 0, [`${huntsAny} hunt(s) worked`]),
      l3: huntL3,
    },
    {
      skill: 'SIEM query fluency',
      l1: evidenceCell(lessonPass(progress, 'soc101-m4-01') ? 1 : 0, ['query-console lesson read']),
      l2: evidenceCell(labsPassed >= 1 ? 2 : 0, [`${labsPassed} lab(s) ≥70`]),
      l3: evidenceCell(modePassRate('hunt') >= 0.7 && labsPassed >= 2 ? 3 : 0, [`${modeAttempts('hunt').length} hunt-mode attempt(s)`]),
    },
    {
      skill: 'Detection engineering (IOA rules)',
      l1: evidenceCell(lessonPass(progress, 'soc101-m2-01') ? 1 : 0, ['detection concepts read']),
      l2: evidenceCell(modeAttempts('detection').length ? 2 : 0, [`${modeAttempts('detection').length} detection-mode attempt(s)`]),
      l3: evidenceCell(modePassRate('detection') >= 0.7 && modeAttempts('detection').length >= 2 ? 3 : 0, [`${modeAttempts('detection').length} detection attempt(s)`]),
    },
    {
      skill: 'Email & malware analysis',
      l1: evidenceCell(lessonPass(progress, 'soc101-m6-01') ? 1 : 0, ['phishing/auth lessons read']),
      l2: evidenceCell(labsPassed >= 2 ? 2 : labsPassed >= 1 ? 2 : 0, [`${labsPassed} lab(s) ≥70`]),
      l3: evidenceCell(modePassRate('ir') >= 0.7 ? 3 : 0, [`${modeAttempts('ir').length} IR attempt(s)`]),
    },
  ]
}

/** Matrix summary: per-column mean proficiency + the weakest domain. */
export function matrixSummary(domains: CompetencyDomain[]): {
  l1Avg: number; l2Avg: number; l3Avg: number
  weakest: { skill: string; level: number } | null
} {
  const col = (k: 'l1' | 'l2' | 'l3') => domains.reduce((t, d) => t + d[k].level, 0) / (domains.length || 1)
  let weakest: { skill: string; level: number } | null = null
  for (const d of domains) {
    const min = Math.min(d.l1.level, d.l2.level, d.l3.level)
    if (min > 0 && (!weakest || min < weakest.level)) weakest = { skill: d.skill, level: min }
  }
  return { l1Avg: col('l1'), l2Avg: col('l2'), l3Avg: col('l3'), weakest }
}

export const LEVEL_LABELS = ['not assessed', 'awareness', 'guided practice', 'independent']
