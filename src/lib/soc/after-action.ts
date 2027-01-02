// ============================================================
// CyberRange SOC — After-Action Report (v17)
// NIST SP 800-61r2-style post-shift review: what happened, what
// was done, how well it went, what improves next shift. Built
// SERVER-SIDE from the full live store (not the wire diet), so
// the report covers every alert the shift touched, not just the
// newest 100 the client holds.
// ============================================================

import type { PlatformAlert, Incident, Progress, ShiftState, Metrics } from '@/lib/soc/store'
import { ACHIEVEMENTS } from '@/lib/soc/academy'

export interface AarDispositionRow {
  id: string
  title: string
  severity: string
  type: string
  status: string
  classification?: string
  verdict: 'correct' | 'incorrect' | 'undecided'
  groundTruth?: string          // only set for decided rows (already revealed post-classification)
  secondsToClassify?: number
  escalated: boolean
  contained: boolean
  notes: number
  investigationScore?: number
}

export interface AarIncidentRow {
  id: string
  title: string
  severity: string
  status: string
  phasesDone: number
  phasesTotal: number
  relatedAlerts: number
  createdAt: string
  closedAt?: string
  lessons?: string
}

export interface AarAchievementRow { title: string; unlockedAt: string }

export interface AarCoachingLine { tone: 'strength' | 'improve'; text: string }

/** v24: composite shift score — four weighted, explainable components
 *  (accuracy / coverage / critical handling / documentation). A grade is a
 *  coaching device, not a rank: the parts table shows exactly where points
 *  went, and every part is derivable from the disposition rows above. */
export interface AarScorePart { label: string; weight: number; earned: number; note: string }
export interface AarScore {
  total: number                 // 0..100
  grade: 'A' | 'B' | 'C' | 'D' | 'U' | 'N/A'
  label: string
  parts: AarScorePart[]
}

export interface AfterActionReport {
  generatedAt: string
  analystRank: string
  shift: {
    active: boolean
    startedAt?: string
    endedAt?: string
    durationMin?: number
    triagedDuringShift: number
    correctDuringShift: number
    shiftCount: number
  }
  headline: {
    alertsInWindow: number
    triaged: number
    correct: number
    accuracy: number
    escalations: number
    incidentsOpened: number
    incidentsClosed: number
    meanSecondsToClassify?: number
  }
  byVerdict: { tp: number; fp: number; btp: number; undecidedTruePositive: number }
  bySeverity: Record<string, number>
  dispositions: AarDispositionRow[]
  totalDispositions: number
  incidents: AarIncidentRow[]
  achievements: AarAchievementRow[]
  metrics: Metrics
  coaching: AarCoachingLine[]
  score: AarScore
  lessonsLearned: string[]      // from closed incidents' post-incident reviews
}

interface AarInput {
  alerts: PlatformAlert[]
  incidents: Incident[]
  progress: Progress
  shift: ShiftState
  metrics: Metrics
  rankName: string
}

const SEV_ORDER = ['Critical', 'High', 'Medium', 'Low', 'Info']

function secondsBetween(from: string | undefined, to: string | undefined): number | undefined {
  if (!from || !to) return undefined
  const ms = new Date(to).getTime() - new Date(from).getTime()
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 1000) : undefined
}

/** Every alert that EXISTS by the end of the window counts (the queue the
 *  analyst actually faced), not just alerts born during the shift — noise the
 *  engine streamed mid-shift is part of the workload story. */
function selectInWindow(alerts: PlatformAlert[], winStart: number | null, winEnd: number | null): PlatformAlert[] {
  return alerts.filter((a) => {
    const t = new Date(a.createdAt).getTime()
    if (winEnd != null && t > winEnd + 60_000) return false   // arrived after shift end → next shift's problem
    if (winStart != null && a.status === 'New' && t < winStart - 60_000) return false // stale noise predating the shift that was never touched
    return true
  })
}

function buildDispositions(inWindow: PlatformAlert[]): AarDispositionRow[] {
  return inWindow
    .map((a) => {
      const decided = !!a.classification
      const verdict: AarDispositionRow['verdict'] = !decided ? 'undecided' : a.classificationCorrect ? 'correct' : 'incorrect'
      return {
        id: a.id,
        title: a.title,
        severity: a.severity,
        type: a.type,
        status: a.status,
        classification: a.classification,
        verdict,
        groundTruth: decided ? a.groundTruth : undefined,
        secondsToClassify: secondsBetween(a.createdAt, a.classifiedAt),
        escalated: !!a.escalationTier || a.status === 'Escalated',
        contained: (a.containment?.length ?? 0) > 0,
        notes: a.triageNotes?.length ?? 0,
        investigationScore: a.investigationScore?.total,
      }
    })
    .sort((x, y) => SEV_ORDER.indexOf(x.severity) - SEV_ORDER.indexOf(y.severity) || x.id.localeCompare(y.id))
}

function buildCoaching(rows: AarDispositionRow[], incidents: AarIncidentRow[], acc: number, mttd: number | null): AarCoachingLine[] {
  const out: AarCoachingLine[] = []
  const decided = rows.filter((r) => r.verdict !== 'undecided')
  const correct = decided.filter((r) => r.verdict === 'correct')
  const critical = rows.filter((r) => r.severity === 'Critical')
  const criticalMissed = critical.filter((r) => r.verdict === 'undecided')
  const criticalWrong = critical.filter((r) => r.verdict === 'incorrect')
  const fps = decided.filter((r) => r.groundTruth === 'False Positive' || r.groundTruth === 'Benign True Positive')
  const fpsRight = fps.filter((r) => r.verdict === 'correct')
  const documented = decided.filter((r) => r.notes > 0)
  const escalated = rows.filter((r) => r.escalated)

  if (decided.length >= 3 && acc >= 80) out.push({ tone: 'strength', text: `Disposition accuracy ${acc}% across ${decided.length} decided alerts — classification judgment is holding under queue pressure.` })
  if (fps.length >= 2 && fpsRight.length / fps.length >= 0.75) out.push({ tone: 'strength', text: `False-positive discipline: ${fpsRight.length}/${fps.length} non-malicious detections closed correctly instead of over-escalating.` })
  if (documented.length >= Math.max(2, decided.length * 0.6)) out.push({ tone: 'strength', text: `Documentation habit is solid — ${documented.length} of ${decided.length} decided alerts carry triage notes another analyst could pick up.` })
  if (incidents.some((i) => i.status === 'Closed')) out.push({ tone: 'strength', text: 'At least one incident ran the full NIST lifecycle to closure with a post-incident review this shift.' })
  if (criticalMissed.length) out.push({ tone: 'improve', text: `${criticalMissed.length} Critical alert(s) left undecided — at real SOC SLAs these age out in minutes. Work Critical-first or use the priority sort.` })
  if (criticalWrong.length) out.push({ tone: 'improve', text: `${criticalWrong.length} Critical alert(s) misclassified — rework the evidence checklist on high-severity detections before dispositioning.` })
  if (decided.length >= 3 && acc < 60) out.push({ tone: 'improve', text: `Accuracy ${acc}% is below the L1 bar (65%). Slow down: read the raw log and the decisive evidence tab BEFORE dispositioning.` })
  if (mttd != null && mttd > 900) out.push({ tone: 'improve', text: `Mean time-to-classify is ${(mttd / 60).toFixed(1)} min. Triage speed matters — an unworked queue is an unmonitored estate.` })
  if (escalated.length >= 3 && decided.length && escalated.length / decided.length > 0.5) out.push({ tone: 'improve', text: 'More than half of decided alerts were escalated — verify that each escalation matched the escalation matrix instead of pushing volume up-stack.' })
  if (decided.length >= 1 && documented.length < decided.length * 0.3) out.push({ tone: 'improve', text: 'Most decided alerts have no triage notes — undocumented dispositions cannot be audited or handed over at shift change.' })
  if (!out.length) out.push({ tone: 'strength', text: 'A clean, quiet shift: nothing structural to fix. Bank the rep and take a harder scenario in the Training Lab.' })
  return out.slice(0, 6)
}

export function buildAfterActionReport(input: AarInput): AfterActionReport {
  const { alerts, incidents, progress, shift, metrics, rankName } = input
  const winEnd = shift.endedAt ? new Date(shift.endedAt).getTime() : shift.active ? Date.now() : null
  const winStart = shift.startedAt ? new Date(shift.startedAt).getTime() : null
  const inWindowAlerts = selectInWindow(alerts, winStart, winEnd)
  const dispositions = buildDispositions(inWindowAlerts)
  const decided = dispositions.filter((r) => r.verdict !== 'undecided')
  const correct = decided.filter((r) => r.verdict === 'correct')
  const classifyTimes = dispositions.map((r) => r.secondsToClassify).filter((x): x is number => x != null)
  const meanT = classifyTimes.length ? Math.round(classifyTimes.reduce((a, b) => a + b, 0) / classifyTimes.length) : undefined

  const isClosedShift = !shift.active && !!shift.endedAt
  const byVerdict = {
    tp: decided.filter((r) => r.groundTruth === 'True Positive').length,
    fp: decided.filter((r) => r.groundTruth === 'False Positive').length,
    btp: decided.filter((r) => r.groundTruth === 'Benign True Positive').length,
    // Post-shift debrief only: never leak ground truth on undecided alerts mid-shift.
    undecidedTruePositive: isClosedShift
      ? inWindowAlerts.filter((a) => !a.classification && a.groundTruth === 'True Positive').length
      : 0,
  }

  const bySeverity: Record<string, number> = {}
  for (const r of dispositions) bySeverity[r.severity] = (bySeverity[r.severity] ?? 0) + 1

  const incidentRows: AarIncidentRow[] = incidents.map((i) => ({
    id: i.id,
    title: i.title,
    severity: i.severity,
    status: i.status,
    phasesDone: i.status === 'Closed'
      ? i.phases.length
      : i.phases.filter((p) => p.steps.length > 0 && p.steps.every((s) => s.done)).length,
    phasesTotal: i.phases.length,
    relatedAlerts: i.relatedAlerts.length,
    createdAt: i.createdAt,
    closedAt: i.closedAt,
    lessons: i.lessons || undefined,
  }))

  const achievements: AarAchievementRow[] = progress.achievements
    .filter((a) => {
      const t = new Date(a.unlockedAt).getTime()
      if (winStart != null && t < winStart) return false
      if (winEnd != null && t > winEnd + 60_000) return false
      return true
    })
    .map((a) => ({ title: ACHIEVEMENTS.find((m) => m.id === a.id)?.title ?? a.id, unlockedAt: a.unlockedAt }))
    .slice(-8)

  // v153 P1-A: shift-scoped headline — align score with the same triaged/accuracy set.
  const headlineTriaged = shift.active || shift.endedAt ? (shift.triageDuringShift ?? decided.length) : decided.length
  const headlineCorrect = shift.active || shift.endedAt ? (shift.correctDuringShift ?? correct.length) : correct.length
  const accuracy = headlineTriaged > 0 ? Math.round((headlineCorrect / headlineTriaged) * 100) : 0
  const lessonsLearned = incidentRows.filter((i): i is AarIncidentRow & { lessons: string } => !!i.lessons && i.lessons.trim().length > 10).map((i) => `${i.id}: ${i.lessons.trim()}`)

  // v24: composite shift score — aligned with headline counts and guarded when triaged === 0
  const score: AarScore = (() => {
    const decidedN = decided.length
    if (headlineTriaged === 0) {
      const parts: AarScorePart[] = [
        { label: 'Disposition accuracy', weight: 40, earned: 0, note: 'no decisions yet — accuracy scores after first classification' },
        { label: 'Queue coverage', weight: 25, earned: 0, note: `0/${dispositions.length} alerts the shift faced were dispositioned` },
        { label: 'Critical handling', weight: 20, earned: 0, note: 'no decisions yet' },
        { label: 'Documentation', weight: 15, earned: 0, note: 'no decisions to document' },
      ]
      return { total: 0, grade: 'N/A', label: 'No scored decisions yet', parts }
    }
    // accuracy, damped until the analyst has faced a real sample (≥5 decisions)
    const damp = headlineTriaged >= 5 ? 1 : headlineTriaged / 5
    const accEarned = Math.round(accuracy * damp)
    const coverageDenom = Math.max(dispositions.length, headlineTriaged)
    const coverage = coverageDenom ? Math.round((headlineTriaged / coverageDenom) * 100) : 0
    const crit = dispositions.filter((r) => r.severity === 'Critical')
    const critMissed = crit.filter((r) => r.verdict === 'undecided').length
    const critWrong = crit.filter((r) => r.verdict === 'incorrect').length
    const critEarned = crit.length ? Math.round(Math.max(0, 1 - (critMissed + 1.5 * critWrong) / crit.length) * 100) : 100
    const documented = decided.filter((r) => r.notes > 0).length
    const docEarned = decidedN ? Math.round((documented / decidedN) * 100) : 0
    const windowNote = decidedN !== headlineTriaged ? ` (${decidedN} resident in window)` : ''
    const parts: AarScorePart[] = [
      { label: 'Disposition accuracy', weight: 40, earned: accEarned, note: `${accuracy}% over ${headlineTriaged} decided${headlineTriaged < 5 ? ` (damped ×${headlineTriaged}/5 — small sample)` : ''}` },
      { label: 'Queue coverage', weight: 25, earned: coverage, note: `${headlineTriaged}/${coverageDenom} alerts the shift faced were dispositioned${windowNote}` },
      { label: 'Critical handling', weight: 20, earned: critEarned, note: crit.length ? `${critMissed} undecided · ${critWrong} wrong of ${crit.length} Critical` : 'no Critical alerts faced — full credit' },
      { label: 'Documentation', weight: 15, earned: docEarned, note: decidedN ? `${documented}/${decidedN} decided alerts carry notes` : 'no decisions in window to document' },
    ]
    const total = Math.round(parts.reduce((s, p) => s + (p.earned * p.weight) / 100, 0))
    const grade: AarScore['grade'] = total >= 85 ? 'A' : total >= 70 ? 'B' : total >= 55 ? 'C' : total >= 40 ? 'D' : 'U'
    const label = { A: 'Mission-ready', B: 'Solid shift', C: 'Developing', D: 'Needs coaching', U: 'Unrated — rework the checklist' }[grade]
    return { total, grade, label, parts }
  })()

  return {
    generatedAt: new Date().toISOString(),
    analystRank: rankName,
    shift: {
      active: shift.active,
      startedAt: shift.startedAt,
      endedAt: shift.endedAt,
      durationMin: shift.startedAt ? Math.round(((winEnd ?? Date.now()) - new Date(shift.startedAt).getTime()) / 60_000) : undefined,
      triagedDuringShift: shift.triageDuringShift,
      correctDuringShift: shift.correctDuringShift,
      shiftCount: progress.shiftCount,
    },
    headline: {
      alertsInWindow: dispositions.length,
      triaged: headlineTriaged,
      correct: headlineCorrect,
      accuracy,
      escalations: dispositions.filter((r) => r.escalated).length,
      incidentsOpened: incidentRows.length,
      incidentsClosed: incidentRows.filter((i) => i.status === 'Closed').length,
      meanSecondsToClassify: meanT,
    },
    byVerdict,
    bySeverity,
    dispositions: dispositions.slice(0, 60),
    totalDispositions: dispositions.length,
    incidents: incidentRows.slice(0, 12),
    achievements,
    metrics,
    coaching: buildCoaching(dispositions, incidentRows, accuracy, metrics.mttdSec),
    score,
    lessonsLearned: lessonsLearned.slice(0, 6),
  }
}
