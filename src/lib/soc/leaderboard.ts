// ============================================================
// BlueTeamDeck SOC Simulator — v125: the skills leaderboard
// (lib, server-side data assembly + client-safe types)
//
// The TryHackMe/LetsDefend-style progress leaderboard, honestly
// built for a SINGLE-analyst simulator: no fake user accounts,
// no invented rivals claiming to be real people. Instead:
//   • YOUR row — real measured scores per discipline (skill pct
//     from graded TrainingAttempt rows; triage accuracy, exam
//     count, XP and streak from the analyst profile).
//   • A BENCHMARK COHORT of clearly-labelled calibration analyst
//     personas at fixed skill levels (intern / junior / mid /
//     senior / principal), so the ranking shows WHERE your real
//     numbers sit on the craft's ladder — the same way THM shows
//     the rank ladder, without pretending other humans are online.
// Every number on the analyst's row is computed from the graded
// record; the cohort is static, deterministic and honest.
// ============================================================

import { db } from '@/lib/db'
import { getFullState } from './store'
import { academySliceOf } from './academy-user'
import { EXAM_CATALOG, examPassedFromProgress } from './academy-exam-registry'
import { SKILLS, type SkillId } from './training/types'

export interface LeaderboardRow {
  name: string
  /** 'you' — the analyst's real row; 'benchmark' — calibration persona. */
  kind: 'you' | 'benchmark'
  level: string
  xp: number
  /** mean skill mastery 0-100 across the 13 disciplines (null = no data). */
  skillAvg: number | null
  triageAccuracy: number | null
  examsPassed: number
  streak: number
  /** rank score: skills 50% + triage 25% + exams 15% + streak 10%. */
  score: number
}

export interface LeaderboardSkillCell {
  id: SkillId
  name: string
  /** your measured pct (null = not yet practiced). */
  you: number | null
  /** the benchmark persona's calibrated pct. */
  bench: number | null
}

export interface LeaderboardData {
  rows: LeaderboardRow[]
  /** your rank position (1 = top). */
  rank: number
  /** the persona directly above you — the next rung to pass. */
  nextUp: LeaderboardRow | null
  skills: LeaderboardSkillCell[]
  /** which persona band you currently sit in, by score. */
  band: string
}

/** The calibration cohort — fixed, deterministic, clearly labelled. */
const COHORT: Array<{ name: string; level: string; xp: number; skill: number; triage: number; exams: number; streak: number }> = [
  { name: 'Aparna — intern cohort', level: 'Trainee', xp: 60, skill: 22, triage: 52, exams: 0, streak: 2 },
  { name: 'Sam — junior cohort', level: 'Junior Analyst', xp: 180, skill: 41, triage: 64, exams: 1, streak: 4 },
  { name: 'Marco — mid cohort', level: 'Analyst', xp: 450, skill: 55, triage: 74, exams: 2, streak: 7 },
  { name: 'Dee — senior cohort', level: 'Senior Analyst', xp: 900, skill: 71, triage: 83, exams: 4, streak: 12 },
  { name: 'Kofi — principal cohort', level: 'SOC Architect', xp: 1700, skill: 86, triage: 91, exams: 7, streak: 21 },
]

const rankScore = (skillAvg: number | null, triage: number | null, exams: number, streak: number): number => {
  const s = skillAvg ?? 0
  const t = triage ?? 0
  const examsCapped = Math.min(7, exams) / 7
  const streakCapped = Math.min(30, streak) / 30
  return Math.round(s * 0.5 + t * 0.25 + examsCapped * 100 * 0.15 + streakCapped * 100 * 0.1)
}

/** Assemble the leaderboard: your real row + the benchmark cohort, ranked. */
export async function leaderboard(userId?: string): Promise<LeaderboardData> {
  const [userSlice, state, attempts] = await Promise.all([
    userId
      ? academySliceOf({ id: userId, username: userId, role: 'LEARNER' }).catch(() => null)
      : Promise.resolve(null),
    userId ? Promise.resolve(null) : getFullState().catch(() => null),
    db.trainingAttempt.findMany({
      ...(userId ? { where: { userId } } : {}),
      orderBy: { completedAt: 'desc' },
      take: 60,
    }).catch(() => [] as Awaited<ReturnType<typeof db.trainingAttempt.findMany>>),
  ])
  const p = state?.progress
  const quizScores = userSlice?.quizScores ?? p?.quizScores ?? {}
  const xp = userSlice?.xp ?? p?.xp ?? 0
  const totalTriages = userSlice?.workspace.totalTriages ?? p?.totalTriages ?? 0
  const correctTriages = userSlice?.workspace.correctTriages ?? p?.correctTriages ?? 0
  const streak = userSlice?.workspace.streak ?? p?.streak ?? 0

  // real per-skill mastery from graded attempts (skillScores JSON)
  const skillAgg: Partial<Record<SkillId, { got: number; max: number }>> = {}
  for (const a of attempts) {
    try {
      const ss = JSON.parse(a.skillScores) as Record<string, { got: number; max: number }>
      for (const [k, v] of Object.entries(ss)) {
        if (!v?.max) continue
        const agg = (skillAgg[k as SkillId] ??= { got: 0, max: 0 })
        agg.got += v.got
        agg.max += v.max
      }
    } catch { /* corrupt row — skip */ }
  }
  const skillPct = (id: SkillId): number | null => {
    const a = skillAgg[id]
    return a && a.max > 0 ? Math.round((a.got / a.max) * 100) : null
  }
  const measured = SKILLS.map((s) => skillPct(s.id)).filter((x): x is number => x != null)
  const skillAvg = measured.length ? Math.round(measured.reduce((x, y) => x + y, 0) / measured.length) : null

  const triageAccuracy = totalTriages > 0 ? Math.round((correctTriages / totalTriages) * 100) : null
  const examsPassed = EXAM_CATALOG.filter((e) => examPassedFromProgress(e.id, quizScores)).length

  const you: LeaderboardRow = {
    name: 'You — this range',
    kind: 'you',
    level: levelName(xp),
    xp,
    skillAvg,
    triageAccuracy,
    examsPassed,
    streak,
    score: rankScore(skillAvg, triageAccuracy, examsPassed, streak),
  }

  const benchmarks: LeaderboardRow[] = COHORT.map((c) => ({
    name: c.name,
    kind: 'benchmark',
    level: c.level,
    xp: c.xp,
    skillAvg: c.skill,
    triageAccuracy: c.triage,
    examsPassed: c.exams,
    streak: c.streak,
    score: rankScore(c.skill, c.triage, c.exams, c.streak),
  }))

  const rows = [you, ...benchmarks].sort((a, b) => b.score - a.score || b.xp - a.xp)
  const rank = rows.findIndex((r) => r.kind === 'you') + 1
  const nextUp = rank > 1 ? rows[rank - 2] ?? null : null

  // the closest senior persona per skill (what "passing the next rung" means
  // per discipline): the next cohort band's calibrated value
  const benchLevel = (() => {
    if (!skillAvg) return COHORT[0]!
    const above = COHORT.filter((c) => c.skill > skillAvg)
    return above[0] ?? COHORT[COHORT.length - 1]!
  })()

  const skills: LeaderboardSkillCell[] = SKILLS.map((s) => ({
    id: s.id,
    name: s.name,
    you: skillPct(s.id),
    bench: benchLevel.skill,
  }))

  return { rows, rank, nextUp, skills, band: benchLevel.name }
}

function levelName(xp: number): string {
  if (xp >= 1600) return 'SOC Architect'
  if (xp >= 1000) return 'Lead Analyst'
  if (xp >= 600) return 'Senior Analyst'
  if (xp >= 300) return 'Analyst'
  if (xp >= 100) return 'Junior Analyst'
  return 'Trainee'
}
