'use client'

// ============================================================
// SOC Simulator — Career Progress v2 (v14)
// Development record with skill radar, certification
// showcase, downloadable career report and the full
// achievement wall. Progress persists in the database.
// ============================================================

import { useEffect, useState, useMemo } from 'react'
import { useSoc } from '@/store/soc-client'
import { useLabXp } from './use-lab-xp'
import { ACHIEVEMENTS, levelFor } from '@/lib/soc/academy'
import { TOTAL_LESSONS } from '@/lib/soc/academy-curriculum'
import { KC_PASS } from '@/lib/soc/academy-progress'
import { lessonKcKey } from '@/lib/soc/academy-quiz-types'
import { EXAM_CATALOG, examKeyById, isExamPassedById, passMarkById } from '@/lib/soc/academy-exam-registry'
import { Panel } from './bits'
import { Tilt } from './interaction'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, Tooltip,
} from 'recharts'
import {
  Trophy, TrendingUp, RotateCcw, Award, Target, Brain, Flame,
  BookOpen, Wrench, Siren, Radar as RadarIcon, Crosshair, ShieldAlert, Shield, ShieldCheck,
  GraduationCap, Dumbbell, Star, Route, Download, Medal, FlaskConical,
  Compass, Map, CircleCheck, Circle, ArrowRight, Crosshair as CrosshairIcon, Scale,
  Network, Radio, Search, CheckCircle2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { AiButton, useAiTask } from './ai/ai-kit'
import type { CareerRoadmapData } from '@/lib/soc/ai-tasks'
import type { AttemptSummary, LevelReadiness, SkillId } from '@/lib/soc/training/types'
import { SKILLS as TRAINING_SKILLS, TRAINING_PATHS, skillName } from '@/lib/soc/training/types'
import { CAREER_TRACKS, CISO_NOTE, nextActions, reqStage, STAGE_META, trackCourses, trackCerts, trackSkillTargets, type CareerMetricBag, type CareerReq, type CareerCourseRef } from '@/lib/soc/career-paths'
import { trackExtras } from '@/lib/soc/academy-modules'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import type { HuntSession } from '@/lib/soc/hunt'
import type { TrainingSelection } from '@/lib/soc/training/types'

/* ---------------- v30: insight panels (calibration + ATT&CK) ---------------- */

interface InsightsResp {
  calibration: {
    n: number; accuracy: number; meanConfidence: number; bias: number; brier: number
    bands: Array<{ label: string; n: number; conf: number; acc: number }>
    byCategory: Array<{ category: string; n: number; bias: number; acc: number; conf: number }>
  }
  attackMap: {
    columns: Array<{ tactic: string; cells: Array<{ mitreId: string; name: string; count: number; templates: string[] }> }>
    techniqueCount: number; touchedCount: number; totalEvents: number
  }
}

function CalibrationPanel({ cal }: { cal: InsightsResp['calibration'] }) {
  const biasTone = cal.bias >= 15 ? 'text-red-400' : cal.bias >= 8 ? 'text-amber-400' : cal.bias <= -8 ? 'text-cyan-300' : 'text-emerald-400'
  const biasLine = cal.bias >= 15
    ? `Overconfident by ${cal.bias} points — the classic analyst failure mode`
    : cal.bias >= 8
      ? `Slightly overconfident (${cal.bias} pts) — trust the evidence, not the feeling`
      : cal.bias <= -8
        ? `Underconfident (${cal.bias} pts) — you know more than you claim; commit`
        : cal.bias >= 0 ? 'Well calibrated — confidence tracks accuracy' : 'Well calibrated'
  return (
    <Panel title={<span className="flex items-center gap-2"><Scale className="h-4 w-4 text-cyan-400" /> Calibration</span>} right={<span className="text-[10px] text-zinc-600">stated confidence vs outcome</span>}>
      {cal.n < 5 ? (
        <p className="p-2 text-center text-[11px] leading-relaxed text-zinc-500">
          Classify alerts with the confidence slider in Triage (at least 5 calls) and your calibration report builds here — accuracy alone hides being confidently wrong.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-2">
              <div className="font-mono text-lg font-bold text-zinc-100">{cal.meanConfidence}%</div>
              <div className="text-[9px] uppercase tracking-wider text-zinc-600">stated conf.</div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-2">
              <div className="font-mono text-lg font-bold text-zinc-100">{cal.accuracy}%</div>
              <div className="text-[9px] uppercase tracking-wider text-zinc-600">actual acc.</div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-2">
              <div className={cn('font-mono text-lg font-bold', biasTone)}>{cal.bias > 0 ? '+' : ''}{cal.bias}</div>
              <div className="text-[9px] uppercase tracking-wider text-zinc-600">bias</div>
            </div>
          </div>
          <p className={cn('text-center text-[11px] font-semibold', biasTone)}>{biasLine}</p>
          {/* bands — stated vs actual per confidence bucket */}
          <div className="space-y-1.5">
            {cal.bands.filter((b) => b.n > 0).map((b) => (
              <div key={b.label} className="flex items-center gap-2">
                <span className="w-12 shrink-0 font-mono text-[9px] text-zinc-500">{b.label}%</span>
                <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-zinc-800/70">
                  <div className="absolute inset-y-0 rounded-full bg-cyan-400/25" style={{ width: `${b.conf}%` }} />
                  <div className="absolute inset-y-0 w-[2px] bg-emerald-400" style={{ left: `${b.acc}%` }} title={`actual ${b.acc}%`} />
                </div>
                <span className="w-8 shrink-0 text-right font-mono text-[9px] text-zinc-600">n={b.n}</span>
              </div>
            ))}
            <p className="text-[9px] text-zinc-600">Bar = stated confidence · green line = actual accuracy in that band. Calibrated analysts: line on bar.</p>
          </div>
          {cal.byCategory.filter((c) => c.n >= 3 && Math.abs(c.bias) >= 15).length ? (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2">
              <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-amber-300">Watch out for</div>
              {cal.byCategory.filter((c) => c.n >= 3 && Math.abs(c.bias) >= 15).slice(0, 3).map((c) => (
                <div key={c.category} className="text-[10px] text-zinc-400">
                  <span className="font-semibold text-zinc-200">{c.category}</span> — {c.bias > 0 ? 'over' : 'under'}confident by {Math.abs(c.bias)} pts ({c.n} calls)</div>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </Panel>
  )
}

function AttackMapPanel({ map, onDrill, drilling }: { map: InsightsResp['attackMap']; onDrill: (templateKey: string) => void; drilling: string | null }) {
  const pct = map.techniqueCount ? Math.round((map.touchedCount / map.techniqueCount) * 100) : 0
  return (
    <Panel
      title={<span className="flex items-center gap-2"><CrosshairIcon className="h-4 w-4 text-cyan-400" /> ATT&CK coverage</span>}
      right={<span className="font-mono text-[10px] text-zinc-600">{map.touchedCount}/{map.techniqueCount} techniques · {pct}%</span>}
      className="lg:col-span-2"
    >
      <div className="space-y-2.5">
        {map.columns.map((col) => (
          <div key={col.tactic}>
            <div className="mb-1 flex items-baseline gap-2">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">{col.tactic}</span>
              <span className="text-[8px] text-zinc-600">{col.cells.filter((c) => c.count > 0).length}/{col.cells.length} worked</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {col.cells.map((cell) => {
                const touched = cell.count > 0
                const intensity = Math.min(1, cell.count / 5)
                return (
                  <button
                    key={cell.mitreId}
                    disabled={drilling !== null || touched}
                    onClick={() => onDrill(cell.templates[0] ?? '')}
                    title={touched ? `${cell.mitreId} — worked ${cell.count}×` : `${cell.mitreId} ${cell.name} — never worked. Click to drill.`}
                    className={cn(
                      'press rounded-md border px-2 py-1 font-mono text-[9px] font-semibold transition-all',
                      touched
                        ? 'border-cyan-400/30 text-cyan-200'
                        : 'border-dashed border-zinc-700 text-zinc-600 hover:border-amber-400/50 hover:text-amber-300',
                    )}
                    style={touched ? { background: `rgba(77, 159, 255, ${0.08 + intensity * 0.3})` } : undefined}
                  >
                    {cell.mitreId.replace('T', '')}
                    {touched ? <span className="ml-1 text-[8px] text-cyan-300/70">×{cell.count}</span> : null}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        <p className="text-[9px] leading-relaxed text-zinc-600">
          Filled = techniques you have actually investigated (classified alerts + completed scenarios). Dashed = never worked — click any gap to launch a drill scenario for that technique.
        </p>
      </div>
    </Panel>
  )
}

/** v26 — resolve a Career curriculum ref into a deep-link seed: an academy
 *  module ref opens its track at the module's FIRST lesson; an exam ref opens
 *  that exam directly; a lab ref opens the Training Lab on that path. */
function refToAcademySeed(c: CareerCourseRef): { examId?: string; lessonId?: string; trackCode?: string } {
  if (c.kind === 'exam') return { examId: c.ref }
  if (c.kind === 'module') {
    for (const t of ACADEMY_TRACKS) {
      const mod = trackExtras(t.code)?.modules.find((m) => m.id === c.ref)
      if (mod?.lessonIds?.length) return { trackCode: t.code, lessonId: mod.lessonIds[0] }
    }
    return {}
  }
  return {} // labs deep-link through the Training Lab preset instead
}

function reqRatio(bag: CareerMetricBag, r: CareerReq): number {
  const v = bag[r.metric]
  return Math.min(1, (typeof v === 'boolean' ? (v ? 1 : 0) : v) / r.target)
}
function reqValue(bag: CareerMetricBag, r: CareerReq): string {
  const v = bag[r.metric]
  if (typeof v === 'boolean') return v ? '1/1' : '0/1'
  return `${v}/${r.target}${r.unit ? ` ${r.unit}` : ''}`
}

interface TrainingProfile {
  skills: Partial<Record<SkillId, { got: number; max: number; pct: number }>>
  attempts: number
  avgPct: number
}

const ACH_ICONS: Record<string, typeof Trophy> = {
  droplet: Target, brain: Brain, flame: Flame, 'arrow-up': TrendingUp, phone: Siren,
  medal: Award, pen: BookOpen, book: BookOpen, wrench: Wrench, graduation: Trophy,
  award: Trophy, coffee: Trophy, zap: Flame, shield: Shield, 'shield-check': ShieldCheck, crown: Trophy,
  'book-open': BookOpen, certificate: Award, dumbbell: Dumbbell, star: Star, crosshair: Crosshair,
  route: Route, target: Target, 'check-circle': CheckCircle2, radar: RadarIcon,
  network: Network, search: Search, radio: Radio,
}

const SKILLS = [
  { id: 'triage', label: 'Alert Triage', icon: RadarIcon, test: (p: { totalTriages: number; correctTriages: number }) => p.totalTriages > 0 ? (p.correctTriages / Math.max(1, p.totalTriages)) * Math.min(1, p.totalTriages / 15) : 0 },
  { id: 'escalation', label: 'Escalation Judgment', icon: Siren, test: (p: { escalations: number }) => Math.min(1, p.escalations / 8) },
  { id: 'ir', label: 'Incident Response', icon: ShieldAlert, test: (p: { incidentsClosed: number }) => Math.min(1, p.incidentsClosed / 3) },
  { id: 'playbooks', label: 'Process & Playbooks', icon: BookOpen, test: (p: { playbooksUsed: number }) => Math.min(1, p.playbooksUsed / 4) },
]

export function CareerView() {
  const { progress, metrics, alerts, resetProgress, setView, setTrainingPreset, setAcademySeed } = useSoc()
  const labXp = useLabXp()
  const [confirmReset, setConfirmReset] = useState(false)
  // v41: AI development coach — a candid roadmap from the analyst's real record
  const coach = useAiTask<CareerRoadmapData>('career-roadmap')
  // v13: training-lab skill profile, readiness and attempt history
  const [tProfile, setTProfile] = useState<TrainingProfile | null>(null)
  const [tReadiness, setTReadiness] = useState<LevelReadiness[]>([])
  const [tHistory, setTHistory] = useState<AttemptSummary[]>([])
  const [huntSessions, setHuntSessions] = useState<HuntSession[]>([])
  const [trackOpen, setTrackOpen] = useState<string | null>(null)
  // v26: goal role — optimistic local mirror of progress.targetTrack
  const [goalTrack, setGoalTrack] = useState<string | null>(null)
  const [goalMsg, setGoalMsg] = useState<string | null>(null)
  // v30: insight panels — calibration + ATT&CK coverage
  const [insights, setInsights] = useState<InsightsResp | null>(null)
  const [drilling, setDrilling] = useState<string | null>(null)

  const setGoal = async (trackId: string | null) => {
    setGoalTrack(trackId)
    setGoalMsg(null)
    try {
      const r = await fetch('/api/soc/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'set-goal-track', trackId }) })
      const j = (await r.json()) as { ok: boolean; message: string }
      setGoalMsg(j.ok ? j.message : `Could not set the goal: ${j.message}`)
      if (!j.ok) setGoalTrack(progress?.targetTrack ?? null)
    } catch {
      setGoalMsg('Goal not saved — the action API did not respond.')
      setGoalTrack(progress?.targetTrack ?? null)
    }
  }

  useEffect(() => {
    fetch('/api/soc/training?view=readiness', { cache: 'no-store' }).then((r) => r.json() as Promise<{ readiness: LevelReadiness[] }>).then((r) => setTReadiness(r.readiness ?? [])).catch(() => setTReadiness([]))
    fetch('/api/soc/training?view=history', { cache: 'no-store' }).then((r) => r.json() as Promise<{ history: AttemptSummary[] }>).then((r) => setTHistory(r.history ?? [])).catch(() => setTHistory([]))
    fetch('/api/soc/training?view=profile', { cache: 'no-store' }).then((r) => r.json() as Promise<TrainingProfile>).then((p) => setTProfile(p)).catch(() => setTProfile(null))
    fetch('/api/soc/hunt', { cache: 'no-store' }).then((r) => r.json() as Promise<{ sessions: HuntSession[] }>).then((r) => setHuntSessions(r.sessions ?? [])).catch(() => setHuntSessions([]))
    fetch('/api/soc/insights', { cache: 'no-store' }).then((r) => r.json() as Promise<InsightsResp>).then(setInsights).catch(() => setInsights(null))
  }, [])

  // v30 #12 — one-click ATT&CK gap drill: launch a pinned scenario for the
  // technique and land in the workspace
  async function drillTemplate(templateKey: string) {
    if (!templateKey || drilling) return
    setDrilling(templateKey)
    try {
      const selection: TrainingSelection = {
        level: 'L2', mode: 'guided', categories: [],
        difficulty: 'intermediate', length: 'standard', skills: [], templateKey,
      }
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'start', selection }),
      })
      if (r.ok) setView('training')
    } finally {
      setDrilling(null)
    }
  }

  // v26: the persisted goal arrives with the state wire — adopt it once loaded
  // (render-adjust pattern: compare during render instead of an effect)
  const [adoptedTarget, setAdoptedTarget] = useState<string | null | undefined>(undefined)
  if (progress?.targetTrack !== adoptedTarget) {
    setAdoptedTarget(progress?.targetTrack)
    if (progress?.targetTrack != null) setGoalTrack(progress.targetTrack)
  }

  if (!progress) return null
  const level = levelFor(progress.xp + labXp)
  const unlocked = new Set(progress.achievements.map((a) => a.id))

  // v54: verified lessons = read AND knowledge check passed — the honest
  // Academy signal. A click-through without the checkpoint does not count.
  const verifiedLessons = progress.lessonsDone.filter(
    (id) => (progress.quizScores[lessonKcKey(id)] ?? 0) >= KC_PASS,
  )

  // practical skills observed from the session (denominator derived from the
  // template library — a hardcoded count had gone stale as alerts grew)
  const seenTypes = new Set(alerts.map((a) => a.type))
  const TOTAL_ALERT_TYPES = new Set(ALERT_TEMPLATES.map((t) => t.type)).size
  const practical = [
    { label: 'Alert scenarios observed', value: `${seenTypes.size}/${TOTAL_ALERT_TYPES}`, pct: Math.min(1, seenTypes.size / TOTAL_ALERT_TYPES), hint: 'Different detection types you have actually worked' },
    { label: 'Attack chains handled', value: `${new Set(alerts.filter((a) => a.chainId).map((a) => a.chainId)).size}`, pct: Math.min(1, new Set(alerts.filter((a) => a.chainId).map((a) => a.chainId)).size / 5), hint: 'Correlated multi-stage campaigns seen through' },
    { label: 'Intel pivots available', value: `${alerts.filter((a) => a.enrichment.intelHits.some((h) => !h.verdict.includes('no hits') && !h.verdict.includes('clean'))).length} enriched`, pct: 1, hint: 'Alerts with real intel context to practice pivoting' },
  ]

  // v14: radar chart data — session skills + academy + training lab
  // (plain computation — progress is guaranteed non-null here, and the cost
  // is trivial; a useMemo after the early return would break hook order)
  const radarData = (() => {
    const base = SKILLS.map((s) => ({ axis: s.label, pct: Math.round(s.test(progress) * 100) }))
    base.push({ axis: 'Knowledge (verified)', pct: Math.min(100, Math.round((verifiedLessons.length / TOTAL_LESSONS) * 100)) })
    base.push({ axis: 'Certification', pct: Math.round((EXAM_CATALOG.filter((e) => isExamPassedById(e.id, progress.quizScores[examKeyById(e.id)])).length / EXAM_CATALOG.length) * 100) })
    base.push({ axis: 'Training Lab', pct: tProfile && tProfile.attempts > 0 ? Math.round(tProfile.avgPct) : 0 })
    const triageAxis = base.find((b) => b.axis === 'Alert Triage')
    if (triageAxis) triageAxis.pct = Math.max(triageAxis.pct, metrics?.accuracy ?? 0)
    return base
  })()

  // v14: certifications (metadata only — the answer-key banks never ship to the browser)
  const certs = EXAM_CATALOG.map((e) => {
    const best = progress.quizScores[examKeyById(e.id)]
    return { exam: e, best, passed: isExamPassedById(e.id, best) }
  })
  const certsEarned = certs.filter((c) => c.passed).length

  // v22 — career roadmaps: the metric bag is 100% real platform data
  const bag: CareerMetricBag = {
    xp: progress.xp + labXp,
    triages: progress.totalTriages,
    correctTriages: progress.correctTriages,
    accuracy: metrics?.accuracy ?? 0,
    bestStreak: progress.bestStreak,
    escalations: progress.escalations,
    incidentsClosed: progress.incidentsClosed,
    playbooksUsed: progress.playbooksUsed,
    shifts: progress.shiftCount,
    lessons: verifiedLessons.length,
    certs: certsEarned,
    achievements: progress.achievements.length,
    scenarios: tProfile?.attempts ?? 0,
    scenariosL1: tHistory.filter((h) => h.level === 'L1').length,
    scenariosL2: tHistory.filter((h) => h.level === 'L2').length,
    scenariosL3: tHistory.filter((h) => h.level === 'L3').length,
    irAttempts: tHistory.filter((h) => h.mode === 'ir').length,
    huntAttempts: tHistory.filter((h) => h.mode === 'hunt').length,
    detectionAttempts: tHistory.filter((h) => h.mode === 'detection').length,
    avgPct: tProfile && tProfile.attempts ? Math.round(tProfile.avgPct) : 0,
    huntsClosed: huntSessions.filter((s) => s.status === 'closed').length,
    huntTp: huntSessions.filter((s) => s.outcome === 'tp').length,
    huntGap: huntSessions.filter((s) => s.outcome === 'gap').length,
    chainsSeen: new Set(alerts.filter((a) => a.chainId).map((a) => a.chainId)).size,
    ctiCert: certs.find((c) => c.exam.id === 'cti')?.passed ? 1 : 0,
    cloudCert: certs.find((c) => c.exam.id === 'cloud')?.passed ? 1 : 0,
    l2Ready: tReadiness.find((r) => r.level === 'L2')?.ready ?? false,
    l3Ready: tReadiness.find((r) => r.level === 'L3')?.ready ?? false,
  }
  const actions = nextActions(bag, 3, goalTrack ?? progress.targetTrack ?? null)

  // per-training-path progress from attempts that carry the path context
  const pathProgress = TRAINING_PATHS.map((p) => ({
    path: p,
    done: tHistory.filter((h) => h.pathId === p.id && h.pct >= 50).length,
    best: tHistory.filter((h) => h.pathId === p.id).reduce((m, h) => Math.max(m, h.pct), 0),
  }))
  const pathsTouched = pathProgress.filter((x) => x.done > 0).length

  // v14: downloadable career report
  function exportReport() {
    if (!progress) return
    const p = progress // narrowed alias — TS can't keep the outer guard inside closures
    const lines = [
      'CYBERRANGE SOC — ANALYST CAREER REPORT',
      `Generated: ${new Date().toISOString()}`,
      '',
      `Rank: ${level.name} (${level.role}) — ${p.xp + labXp} XP${labXp ? ` (incl. ${labXp} Investigation School)` : ''}`,
      level.next ? `Next: ${level.next.name} in ${level.next.min - p.xp - labXp} XP` : 'Maximum rank achieved',
      '',
      'PERFORMANCE',
      `  Triage accuracy      : ${metrics?.accuracy ?? 0}% (${p.correctTriages}/${p.totalTriages} correct)`,
      `  Best streak          : ${p.bestStreak}`,
      `  Escalations          : ${p.escalations}`,
      `  Incidents closed     : ${p.incidentsClosed}`,
      `  Playbooks used       : ${p.playbooksUsed}`,
      `  Shifts completed     : ${p.shiftCount}`,
      '',
      'SKILLS',
      ...SKILLS.map((s) => `  ${s.label.padEnd(24)} ${Math.round(s.test(p) * 100)}%`),
      `  Knowledge (Academy)   ${Math.min(100, Math.round((verifiedLessons.length / TOTAL_LESSONS) * 100))}%  (${verifiedLessons.length} verified of ${p.lessonsDone.length} read)`,
      `  Training Lab          ${tProfile && tProfile.attempts > 0 ? Math.round(tProfile.avgPct) + '%' : 'no attempts yet'}`,
      '',
      'CERTIFICATIONS',
      ...certs.map((c) => `  ${c.exam.name.padEnd(28)} ${c.passed ? 'PASS ✔' : c.best != null ? `best ${c.best}/${c.exam.count} (pass ${passMarkById(c.exam.id)})` : 'not attempted'}`),
      '',
      'ACHIEVEMENTS',
      ...p.achievements.map((a) => `  ✔ ${ACHIEVEMENTS.find((x) => x.id === a.id)?.title ?? a.id}`),
      '',
      'JOB-READINESS CHECKLIST',
      ...[
        { ok: p.totalTriages >= 20, text: 'Triaged 20+ alerts with documented dispositions' },
        { ok: p.correctTriages >= 15, text: 'Demonstrated classification accuracy (15+ correct)' },
        { ok: p.escalations >= 3, text: 'Practiced escalation judgment with handoffs' },
        { ok: p.incidentsClosed >= 1, text: 'Drove an incident through the full NIST lifecycle' },
        { ok: p.playbooksUsed >= 1, text: 'Executed and amended operational playbooks' },
        { ok: verifiedLessons.length >= 5, text: 'Completed Academy coursework (5+ verified lessons)' },
        { ok: certsEarned >= 1, text: 'Earned a certification (career or specialist exam)' },
        { ok: bag.huntsClosed >= 1, text: 'Filed a threat hunt report with a documented outcome' },
        { ok: p.achievements.length >= 3, text: 'Unlocked 3+ achievements' },
      ].map((c) => `  [${c.ok ? 'x' : ' '}] ${c.text}`),
      '',
      'Generated by CyberRange SOC training platform',
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `career-report-${new Date().toISOString().slice(0, 10)}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
            <TrendingUp className="h-5 w-5 text-amber-400" /> Career Progress
          </h1>
          <p className="text-xs text-zinc-500">Your analyst development record — every number here is earned from graded work: knowledge checks passed, exams scored, scenarios graded, hunts filed. Persisted in the database across sessions.</p>
        </div>
        <div className="flex items-center gap-2">
          <AiButton
            busy={coach.busy}
            label={coach.data ? 'Refresh AI roadmap' : 'Ask the AI coach'}
            onClick={() => void coach.run()}
            className="border-amber-500/40 text-amber-300 hover:border-amber-400/70 hover:text-amber-200"
          />
          <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-amber-500/50 hover:text-amber-300" onClick={exportReport}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export report (.txt)
          </Button>
          {/* v51: the portfolio transcript — printable HTML → PDF from the browser */}
          <Button size="sm" variant="outline" className="h-8 border-cyan-500/40 bg-zinc-900 text-xs text-cyan-300 hover:border-cyan-400/60 hover:text-cyan-200"
            onClick={() => window.open('/api/soc/transcript', '_blank', 'noopener')}>
            <GraduationCap className="mr-1.5 h-3.5 w-3.5" /> Training transcript (PDF)
          </Button>
        </div>
      </div>

      {/* rank card — v21 3D tilt + cursor glare */}
      <Tilt className="edge-gradient rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300/80">Current rank</div>
            <div className="text-neon-gradient mt-0.5 text-2xl font-black">{level.name}</div>
            <div className="text-xs text-zinc-400">{level.role}</div>
          </div>
          <div className="text-right">
            <div className="font-mono text-3xl font-bold text-zinc-100">{progress.xp + labXp}<span className="text-sm text-zinc-500"> XP</span></div>
            <div className="mt-0.5 text-[11px] text-zinc-500">
              {labXp ? <span className="text-cyan-400/80">incl. +{labXp} Investigation School · </span> : null}
              {level.next ? `${level.next.min - progress.xp - labXp} XP → ${level.next.name} (${level.next.role})` : 'Maximum rank — Architect'}
            </div>
          </div>
        </div>
        <div className="mt-3">
          <div className="xp-shimmer h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-700" style={{ width: `${level.next ? Math.min(100, Math.max(3, ((progress.xp + labXp - level.min) / (level.next.min - level.min)) * 100)) : 100}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-zinc-600">
            <span>{level.min} XP</span>
            {level.next ? <span>{level.next.min} XP</span> : <span>∞</span>}
          </div>
        </div>
      </Tilt>

      {/* stats grid — the verified record at a glance */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'Triage accuracy', value: `${metrics?.accuracy ?? 0}%`, sub: `${progress.correctTriages}/${progress.totalTriages} correct` },
          { label: 'Best streak', value: progress.bestStreak, sub: 'consecutive correct' },
          { label: 'Escalations', value: progress.escalations, sub: 'tier transfers made' },
          { label: 'Incidents closed', value: progress.incidentsClosed, sub: 'full NIST lifecycle' },
          { label: 'Verified lessons', value: verifiedLessons.length, sub: `of ${TOTAL_LESSONS} · ${progress.lessonsDone.length} read` },
          { label: 'Certifications', value: `${certsEarned}/${EXAM_CATALOG.length}`, sub: 'exams passed at the gate' },
          { label: 'Graded scenarios', value: bag.scenarios, sub: `avg ${bag.avgPct}% in the Training Lab` },
          { label: 'Hunt reports', value: bag.huntsClosed, sub: `${bag.huntTp} TP · ${bag.huntGap} gap${bag.huntGap === 1 ? '' : 's'} found` },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">{s.label}</div>
            <div className="mt-1 font-mono text-2xl font-bold text-zinc-100">{s.value}</div>
            <div className="text-[10px] text-zinc-600">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* v22 — career roadmaps: the forward-looking ladder */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          {(['core', 'specialist', 'leadership'] as const).map((family) => {
            const tracks = CAREER_TRACKS.filter((t) => t.family === family)
            const familyLabel = family === 'core' ? 'The core ladder' : family === 'specialist' ? 'Specialist destinations' : 'Leadership'
            const familyHint = family === 'core'
              ? 'Tier 1 → Tier 2 → Tier 3 — the promotion path every SOC career starts on.'
              : family === 'specialist'
                ? 'Branch off the ladder once your tier craft is solid — each specialty is a real job family.'
                : 'Runs on credibility: the technical tracks above feed the roles that own the process.'
            return (
              <div key={family}>
                <div className="mb-1.5 flex items-baseline gap-2">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                    {family === 'core' ? <Route className="h-3.5 w-3.5 text-amber-400" /> : family === 'specialist' ? <Compass className="h-3.5 w-3.5 text-cyan-400" /> : <Map className="h-3.5 w-3.5 text-violet-400" />}
                    {familyLabel}
                  </h2>
                  <span className="text-[10px] text-zinc-600">{familyHint}</span>
                </div>
                <div className="space-y-2">
                  {tracks.map((t) => {
                    const pcts = t.reqs.map((r) => reqRatio(bag, r))
                    const pct = Math.round((pcts.reduce((s, x) => s + x, 0) / pcts.length) * 100)
                    const done = pct === 100
                    const open = trackOpen === t.id
                    return (
                      <div key={t.id} id={`track-${t.id}`} className={cn('rounded-lg border transition-colors', done ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/50')}>
                        <button className="flex w-full flex-wrap items-center gap-2 p-3 text-left" onClick={() => setTrackOpen(open ? null : t.id)}>
                          <CircleCheck className={cn('h-4 w-4 shrink-0', done ? 'text-emerald-400' : 'text-zinc-600')} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[13px] font-bold text-zinc-100">{t.name}</span>
                              {goalTrack === t.id ? <span className="inline-flex items-center gap-1 rounded bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-bold text-violet-300 ring-1 ring-violet-500/50"><Target className="h-2.5 w-2.5" />MY GOAL ROLE</span> : null}
                              {done ? <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400">TRACK COMPLETE</span> : <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">{pct}%</span>}
                              <span className="text-[10px] text-zinc-600">{t.pitch}</span>
                            </div>
                            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                              <div className={cn('h-full rounded-full transition-all duration-700', done ? 'bg-emerald-400' : 'bg-gradient-to-r from-cyan-400 to-violet-500')} style={{ width: `${Math.max(3, pct)}%` }} />
                            </div>
                          </div>
                          <ArrowRight className={cn('h-3.5 w-3.5 shrink-0 text-zinc-600 transition-transform', open && 'rotate-90')} />
                        </button>
                        {open ? (
                          <div className="space-y-3 border-t border-zinc-800 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-zinc-400"><span className="font-bold uppercase tracking-wider text-zinc-500">Day to day: </span>{t.reality}</p>
                              {/* v26: persisted goal role — drives the next-action engine */}
                              <Button size="sm" variant={goalTrack === t.id ? 'default' : 'outline'}
                                className={cn('h-7 shrink-0 px-2.5 text-[10px] font-bold', goalTrack === t.id ? 'bg-violet-600 text-white hover:bg-violet-500' : 'border-violet-500/50 text-violet-700 hover:bg-violet-500/10 dark:text-violet-300')}
                                onClick={() => void setGoal(goalTrack === t.id ? null : t.id)}
                                title={goalTrack === t.id ? 'Clear this goal role' : 'Make this my goal role — "Do this next" then serves this track (persisted)'}>
                                <Target className="mr-1 h-3 w-3" /> {goalTrack === t.id ? 'Goal set — clear' : 'Set as my goal'}
                              </Button>
                            </div>
                            {[1, 2].map((stage) => {
                              const rs = t.reqs.filter((r) => reqStage(t.id, r.id) === stage)
                              if (!rs.length) return null
                              const staged = t.reqs.some((r) => reqStage(t.id, r.id) === 2)
                              return (
                                <div key={stage}>
                                  {staged ? (
                                    <div className="mb-1.5 mt-2 flex flex-wrap items-baseline gap-2 first:mt-0">
                                      <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300">{STAGE_META[stage as 1 | 2].label}</span>
                                      <span className="text-[9.5px] text-zinc-600">{STAGE_META[stage as 1 | 2].blurb}</span>
                                    </div>
                                  ) : null}
                                  <div className="grid gap-1.5 md:grid-cols-2">
                                    {rs.map((r) => {
                                      const rp = Math.round(reqRatio(bag, r) * 100)
                                      return (
                                        <div key={r.id} className={cn('rounded border px-2.5 py-2', rp >= 100 ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-950/40')}>
                                          <div className="flex items-center justify-between gap-2 text-[11px]">
                                            <span className={cn('flex items-center gap-1.5 font-semibold', rp >= 100 ? 'text-emerald-300' : 'text-zinc-300')}>
                                              {rp >= 100 ? <CircleCheck className="h-3 w-3" /> : <Circle className="h-3 w-3 text-zinc-600" />}
                                              {r.label}
                                            </span>
                                            <span className={cn('font-mono text-[10px]', rp >= 100 ? 'text-emerald-400' : 'text-zinc-500')}>{reqValue(bag, r)}</span>
                                          </div>
                                          <div className="mt-1 h-1 overflow-hidden rounded-full bg-zinc-800">
                                            <div className={cn('h-full rounded-full', rp >= 100 ? 'bg-emerald-400' : 'bg-cyan-400/70')} style={{ width: `${Math.max(2, rp)}%` }} />
                                          </div>
                                          <p className="mt-1 text-[9.5px] leading-snug text-zinc-600"><span className="font-semibold text-zinc-500">How: </span>{r.how}</p>
                                        </div>
                                      )
                                    })}
                                  </div>
                                </div>
                              )
                            })}
                            <div className="flex flex-wrap items-center gap-1.5 text-[9px]">
                              {t.leadsTo.length ? (
                                <>
                                  <span className="font-bold uppercase tracking-wider text-zinc-500">leads to:</span>
                                  {t.leadsTo.map((id) => (
                                    <button key={id} title={`Open the ${CAREER_TRACKS.find((x) => x.id === id)?.name ?? id} roadmap`}
                                      onClick={() => { setTrackOpen(id); document.getElementById(`track-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}
                                      className="rounded border border-violet-500/40 bg-violet-500/10 px-1.5 py-0.5 font-mono text-violet-700 transition-colors hover:bg-violet-500/20 dark:text-violet-300">
                                      {CAREER_TRACKS.find((x) => x.id === id)?.name ?? id}
                                    </button>
                                  ))}
                                </>
                              ) : null}
                              <span className="ml-2 font-bold uppercase tracking-wider text-zinc-500">train with:</span>
                              {t.trainWith.map((id) => {
                                const path = TRAINING_PATHS.find((p) => p.id === id)
                                return (
                                  <button key={id} title={path ? `Open the Training Lab on the ${path.name} path` : id}
                                    onClick={() => {
                                      if (!path) return
                                      setTrainingPreset({ level: path.levels[0], mode: path.modes[0], categories: path.categories.slice(0, 2), difficulty: path.levels.includes('L3') ? 'advanced' : path.levels.includes('L2') ? 'intermediate' : 'standard', length: 'standard', skills: [], pathId: path.id })
                                      setView('training')
                                    }}
                                    className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-300">
                                    {path?.name ?? id}
                                  </button>
                                )
                              })}
                            </div>
                            {/* v23 — track curriculum: real courses/exams/labs, deep-linkable */}
                            {trackCourses(t.id).length ? (
                              <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-2.5">
                                <div className="mb-1.5 flex items-baseline gap-2">
                                  <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500">curriculum for this track</span>
                                  <span className="text-[9px] text-zinc-600">every ref is a real platform course — click to open it</span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {trackCourses(t.id).map((c) => {
                                    const Icon = c.kind === 'exam' ? GraduationCap : c.kind === 'lab' ? FlaskConical : BookOpen
                                    const seed = refToAcademySeed(c)
                                    return (
                                      <button key={`${c.kind}:${c.ref}`} title={`${c.note} — click to open`}
                                        onClick={() => {
                                          if (c.kind === 'lab') {
                                            const path = TRAINING_PATHS.find((p) => p.id === c.ref)
                                            if (path) {
                                              setTrainingPreset({ level: path.levels[0], mode: path.modes[0], categories: path.categories.slice(0, 2), difficulty: path.levels.includes('L3') ? 'advanced' : path.levels.includes('L2') ? 'intermediate' : 'standard', length: 'standard', skills: [], pathId: path.id })
                                              setView('training')
                                            }
                                            return
                                          }
                                          setAcademySeed(seed)
                                          setView('academy')
                                        }}
                                        className="group inline-flex max-w-full items-center gap-1.5 rounded border border-zinc-700/80 bg-zinc-900/60 px-2 py-1 text-left transition-colors hover:border-cyan-500/50 hover:bg-cyan-500/5">
                                        <Icon className={cn('h-3 w-3 shrink-0', c.kind === 'exam' ? 'text-amber-400' : c.kind === 'lab' ? 'text-cyan-400' : 'text-violet-400')} />
                                        <span className="min-w-0 truncate text-[10px] font-semibold text-zinc-300 group-hover:text-cyan-100">{c.label}</span>
                                        <ArrowRight className="h-2.5 w-2.5 shrink-0 text-zinc-600 transition-colors group-hover:text-cyan-300" />
                                      </button>
                                    )
                                  })}
                                </div>
                                <p className="mt-1.5 text-[9px] leading-relaxed text-zinc-600">
                                  Modules live in the Academy, certifications in the Exam Center, labs in the Training Lab — progress on every ref counts toward this track's requirements.
                                </p>
                              </div>
                            ) : null}
                            {/* v26 — the market bridge: the vendor certs this role is HIRED with */}
                            {trackCerts(t.id).length ? (
                              <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-2.5">
                                <div className="mb-1.5 flex items-baseline gap-2">
                                  <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500">industry certifications this role is hired with</span>
                                  <span className="text-[9px] text-zinc-600">the platform exams map to these — plan the vendor cert after the internal pass</span>
                                </div>
                                <div className="grid gap-1.5 md:grid-cols-3">
                                  {trackCerts(t.id).map((cert) => (
                                    <div key={cert.name} className="rounded border border-zinc-800 bg-zinc-900/60 px-2.5 py-2" title={cert.note}>
                                      <div className="flex items-center gap-1.5">
                                        <Award className="h-3 w-3 shrink-0 text-amber-400" />
                                        <span className="truncate text-[10.5px] font-bold text-zinc-200">{cert.name}</span>
                                      </div>
                                      <div className="mt-0.5 font-mono text-[8.5px] uppercase tracking-wider text-zinc-500">{cert.vendor}</div>
                                      <p className="mt-1 line-clamp-2 text-[9px] leading-snug text-zinc-600">{cert.note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ) : null}
                            {/* v26 — skill-gap matrix: current vs target for the graded skills this role leans on */}
                            {Object.keys(trackSkillTargets(t.id)).length ? (() => {
                              const targets = trackSkillTargets(t.id)
                              const rows = Object.entries(targets).map(([skill, target]) => {
                                const cur = tProfile?.skills?.[skill as SkillId]?.pct ?? 0
                                return { skill, target, cur, gap: Math.max(0, target - cur) }
                              }).sort((a, b) => b.gap - a.gap)
                              return (
                                <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-2.5">
                                  <div className="mb-1.5 flex items-baseline gap-2">
                                    <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500">skill gap matrix — current vs role target</span>
                                    <span className="text-[9px] text-zinc-600">from your graded Training-Lab runs — the gap IS the study plan</span>
                                  </div>
                                  <div className="space-y-1.5">
                                    {rows.map((r) => (
                                      <div key={r.skill}>
                                        <div className="flex items-baseline justify-between gap-2 text-[10px]">
                                          <span className="font-semibold text-zinc-300">{skillName(r.skill as SkillId)}</span>
                                          <span className={cn('font-mono', r.gap > 15 ? 'text-rose-400' : r.gap > 0 ? 'text-amber-400' : 'text-emerald-400')}>
                                            {r.cur}% / target {r.target}%{r.gap > 0 ? ` · −${r.gap}` : ' · met'}
                                          </span>
                                        </div>
                                        <div className="relative mt-0.5 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                                          <div className="h-full rounded-full bg-cyan-400/70" style={{ width: `${Math.min(100, r.cur)}%` }} />
                                          <span aria-hidden className="absolute inset-y-0 w-0.5 bg-violet-300" style={{ left: `${Math.min(100, r.target)}%` }} title={`role target ${r.target}%`} />
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )
                            })() : null}
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                  {family === 'leadership' ? <p className="text-[10px] leading-relaxed text-zinc-600">{CISO_NOTE}</p> : null}
                </div>
              </div>
            )
          })}
        </div>

        {/* next actions + path progress sidebar */}
        <div className="space-y-3">
          <Panel title="Do this next" right={<span className="text-[10px] text-zinc-600">highest-leverage, data-driven</span>}>
            {actions.length ? (
              <div className="space-y-2">
                {actions.map((a, i) => (
                  <div key={i} className="rounded-md border border-cyan-500/25 bg-cyan-500/5 p-2.5">
                    <div className="text-[11px] font-bold text-cyan-200">{a.title}</div>
                    <div className="mt-0.5 text-[10px] leading-snug text-zinc-500">{a.why}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-zinc-500">Every track requirement is green — you have outgrown the platform. Time for the interviews.</p>
            )}
          </Panel>

          {/* v41: the AI development coach — candid, data-grounded roadmap */}
          {(coach.data || coach.busy || coach.error) ? (
            <Panel
              title={
                <span className="flex items-center gap-1.5">
                  AI development coach
                  {coach.source ? (
                    <span className={cn('rounded px-1.5 py-px font-mono text-[8.5px] uppercase', coach.source === 'ai' ? 'bg-amber-500/15 text-amber-300' : 'bg-zinc-700/50 text-zinc-400')}>
                      {coach.source === 'ai' ? 'ai' : 'offline rules'}
                    </span>
                  ) : null}
                </span>
              }
              right={
                <span className="flex items-center gap-1.5">
                  {coach.error ? <button className="press text-[10px] font-bold text-amber-400 underline underline-offset-2" onClick={() => void coach.run()}>retry</button> : null}
                  {coach.data || coach.error ? <button className="press text-zinc-500 hover:text-zinc-300" onClick={() => coach.clear()} aria-label="Dismiss AI roadmap">✕</button> : null}
                </span>
              }
            >
              {coach.busy ? (
                <div className="space-y-2">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-zinc-800/70" />
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-zinc-800/70" />
                  <p className="text-[10.5px] text-zinc-500">Reading the full development record…</p>
                </div>
              ) : coach.error ? (
                <p className="text-[11px] text-red-400">{coach.error}</p>
              ) : coach.data ? (
                <div className="space-y-2.5">
                  <p className="text-[11.5px] leading-relaxed text-zinc-300">{coach.data.summary}</p>
                  {coach.data.strengths.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {coach.data.strengths.map((s, i) => (
                        <span key={i} className="rounded border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">{s}</span>
                      ))}
                    </div>
                  ) : null}
                  <div className="space-y-1.5">
                    {coach.data.next30.map((n, i) => (
                      <div key={i} className="rounded-md border border-amber-500/25 bg-amber-500/5 p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-[11px] font-bold text-amber-200">{n.title}</div>
                          {n.target ? (
                            <button
                              className="press shrink-0 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400 hover:border-amber-400/50 hover:text-amber-300"
                              onClick={() => setView(n.target as Parameters<typeof setView>[0])}
                            >
                              go →
                            </button>
                          ) : null}
                        </div>
                        <div className="mt-0.5 text-[10px] leading-snug text-zinc-500">{n.why}</div>
                      </div>
                    ))}
                  </div>
                  {coach.data.risks.length ? (
                    <div className="border-t border-zinc-800 pt-2">
                      {coach.data.risks.map((r, i) => <p key={i} className="text-[10.5px] italic leading-snug text-red-400/90">{r}</p>)}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </Panel>
          ) : null}
          <Panel title="Training path progress" right={<span className="text-[10px] text-zinc-600">{pathsTouched}/{TRAINING_PATHS.length} touched</span>}>
            <div className="space-y-1.5">
              {pathProgress.map(({ path, done, best }) => (
                <div key={path.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-[10.5px] text-zinc-400" title={path.blurb}>{path.name}</span>
                  <span className={cn('shrink-0 rounded px-1 font-mono text-[9px]', done > 0 ? 'bg-emerald-500/15 text-emerald-400' : best > 0 ? 'bg-yellow-500/15 text-yellow-400' : 'bg-zinc-800 text-zinc-600')}>
                    {done > 0 ? `${done} passed` : best > 0 ? `best ${best}%` : 'not started'}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[9.5px] leading-relaxed text-zinc-600">
              Progress counts Training Lab scenarios launched from a path at ≥50% score — start them from Step 7 in the Scenario Lab.
            </p>
          </Panel>
        </div>
      </div>

      {/* v14: radar + skill matrix side by side */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Skill radar" right={<span className="text-[10px] text-zinc-600">SOC competency profile</span>}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="var(--chart-grid)" />
                <PolarAngleAxis dataKey="axis" tick={{ fill: 'var(--chart-tick-strong)', fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fill: 'var(--chart-tick)', fontSize: 8 }} axisLine={false} />
                <Radar dataKey="pct" stroke="#4D9FFF" fill="#4D9FFF" fillOpacity={0.18} strokeWidth={1.5} />
                <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} formatter={(v: number | string) => `${v}%`} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="border-t border-zinc-800 pt-2">
            {practical.map((p) => (
              <div key={p.label} className="flex items-center justify-between py-1 text-[11px]">
                <span className="text-zinc-500" title={p.hint}>{p.label}</span>
                <span className="font-mono text-zinc-300">{p.value}</span>
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-3">
          {/* skill matrix (bars) */}
          <Panel title="Skill breakdown" right={<span className="text-[10px] text-zinc-600">computed from your actions</span>}>
            <div className="space-y-3">
              {SKILLS.map((s) => {
                const pct = Math.round(s.test(progress) * 100)
                return (
                  <div key={s.id}>
                    <div className="mb-1 flex items-center gap-2 text-xs">
                      <s.icon className="h-3.5 w-3.5 text-amber-400/80" />
                      <span className="text-zinc-300">{s.label}</span>
                      <span className={cn('ml-auto font-mono font-bold', pct >= 75 ? 'text-emerald-400' : pct >= 40 ? 'text-yellow-400' : 'text-zinc-500')}>{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-1.5 bg-zinc-800" />
                  </div>
                )
              })}
            </div>
          </Panel>

          {/* v14: certification showcase */}
          <Panel title="Certifications" right={<span className="text-[10px] text-zinc-600">{certsEarned}/{EXAM_CATALOG.length} earned</span>}>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {certs.map(({ exam, best, passed }) => (
                <div
                  key={exam.id}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-lg border p-3 text-center',
                    passed ? 'border-amber-500/40 bg-amber-500/10' : 'border-zinc-800 bg-zinc-900/40',
                  )}
                >
                  <Medal className={cn('h-6 w-6', passed ? 'text-amber-300' : 'text-zinc-600')} />
                  <div className={cn('text-[11px] font-bold', passed ? 'text-amber-200' : 'text-zinc-400')}>{exam.name}</div>
                  <div className="text-[9px] text-zinc-500">
                    {passed
                      ? `CERTIFIED · best ${best}/${exam.count}`
                      : best != null
                        ? `best ${best}/${exam.count} · pass ${passMarkById(exam.id)}`
                        : `${exam.count} questions · pass ${passMarkById(exam.id)}`}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-zinc-600">
              Exams are 40–110 questions each in the Academy Exam Center (specialist + career gates include hands-on investigation cases) — pass mark 70%. Certified exams stay on your record.
            </p>
          </Panel>
        </div>
      </div>

      {/* v30: calibration + ATT&CK coverage */}
      {insights ? (
        <div className="grid gap-3 lg:grid-cols-3">
          <CalibrationPanel cal={insights.calibration} />
          <AttackMapPanel map={insights.attackMap} onDrill={(k) => void drillTemplate(k)} drilling={drilling} />
        </div>
      ) : null}

      {/* job readiness checklist */}
      <Panel title="Job-readiness checklist (interview talking points)">
        <div className="grid gap-1.5 md:grid-cols-2">
          {[
            { ok: progress.totalTriages >= 20, text: 'Triaged 20+ alerts with documented dispositions' },
            { ok: progress.correctTriages >= 15, text: 'Demonstrated classification accuracy (15+ correct)' },
            { ok: progress.escalations >= 3, text: 'Practiced escalation judgment with handoffs' },
            { ok: progress.incidentsClosed >= 1, text: 'Drove an incident through the full NIST lifecycle' },
            { ok: progress.playbooksUsed >= 1, text: 'Executed and amended operational playbooks' },
            { ok: verifiedLessons.length >= 5, text: 'Completed Academy coursework (5+ verified lessons)' },
            { ok: EXAM_CATALOG.some((e) => isExamPassedById(e.id, (progress.quizScores ?? {})[examKeyById(e.id)])), text: 'Earned a certification (career or specialist exam)' },
            { ok: bag.huntsClosed >= 1, text: 'Filed a threat hunt report with a documented outcome' },
            { ok: progress.achievements.length >= 3, text: 'Unlocked 3+ achievements' },
          ].map((c) => (
            <div key={c.text} className={cn('flex items-center gap-2 rounded border px-2.5 py-2 text-[11px]', c.ok ? 'border-emerald-500/25 bg-emerald-500/5 text-emerald-300' : 'border-zinc-800 bg-zinc-900/40 text-zinc-500')}>
              {c.ok ? <ShieldCheck className="h-3.5 w-3.5 shrink-0" /> : <Shield className="h-3.5 w-3.5 shrink-0 opacity-50" />}
              {c.text}
            </div>
          ))}
        </div>
        <p className="mt-2.5 text-[10px] leading-relaxed text-zinc-600">
          Interview gold: pick one attack chain you handled (e.g. phishing → malware → C2), and narrate what fired, what you verified, how you correlated, and when you escalated. Concrete beats theoretical.
        </p>
      </Panel>

      {/* v13 — training-lab performance */}
      <Panel title="Training Lab performance" right={<span className="text-[10px] text-zinc-600">graded decision scripts · server-side scoring</span>}>
        {!tProfile || tProfile.attempts === 0 ? (
          <div className="flex items-center gap-2 text-[11px] text-zinc-500">
            <Dumbbell className="h-4 w-4 text-teal-400" />
            No Training Lab attempts yet — open the Training Lab and run a scored scenario to build your skill profile.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="text-zinc-400">Skill-by-skill accuracy ({tProfile.attempts} graded scenario{tProfile.attempts === 1 ? '' : 's'})</span>
                <span className="font-mono text-zinc-500">avg {tProfile.avgPct}%</span>
              </div>
              <div className="space-y-2">
                {TRAINING_SKILLS.map((s) => {
                  const v = tProfile.skills[s.id]
                  const pct = v?.pct ?? 0
                  return (
                    <div key={s.id}>
                      <div className="mb-0.5 flex justify-between text-[10px]">
                        <span className="text-zinc-400">{skillName(s.id)}</span>
                        <span className={cn('font-mono', pct >= 75 ? 'text-emerald-400' : pct >= 50 ? 'text-teal-400' : pct > 0 ? 'text-yellow-400' : 'text-zinc-600')}>
                          {v ? `${pct}% (${v.got}/${v.max})` : 'not graded yet'}
                        </span>
                      </div>
                      <Progress value={pct} className="h-1.5 bg-zinc-800" />
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Level readiness (competency thresholds)</div>
                <div className="space-y-1.5">
                  {tReadiness.map((r) => (
                    <div key={r.level} className={cn('rounded border px-2.5 py-1.5', r.ready ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/50')}>
                      <div className="flex items-center gap-2 text-[11px] font-semibold">
                        <GraduationCap className={cn('h-3.5 w-3.5', r.ready ? 'text-emerald-400' : 'text-zinc-600')} />
                        <span className="font-mono">{r.level}</span>
                        {r.ready ? <span className="text-emerald-400">READY</span> : <span className="text-zinc-500">in progress — {r.lines.filter((x) => !x.met).length} criteria open</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Recent graded scenarios</div>
                <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                  {tHistory.slice(0, 6).map((h) => (
                    <div key={h.id} className="flex items-center gap-2 rounded border border-zinc-800/70 bg-zinc-900/60 px-2 py-1">
                      <span className="rounded bg-zinc-800 px-1 font-mono text-[9px] font-bold text-zinc-300">{h.level}</span>
                      <span className="min-w-0 flex-1 truncate text-[10px] text-zinc-400">{h.title}</span>
                      <span className={cn('font-mono text-[10px] font-bold', h.pct >= 80 ? 'text-emerald-400' : h.pct >= 50 ? 'text-teal-400' : 'text-red-400')}>{h.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </Panel>

      {/* achievements */}
      <Panel title={`Achievements (${progress.achievements.length}/${ACHIEVEMENTS.length})`}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {ACHIEVEMENTS.map((a) => {
            const has = unlocked.has(a.id)
            const Icon = ACH_ICONS[a.icon] ?? Trophy
            return (
              <div
                key={a.id}
                title={`${a.title} — ${a.desc}${a.xp ? ` (+${a.xp} XP)` : ''}`}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg border p-2.5 transition-colors',
                  has ? 'border-amber-500/30 bg-amber-500/5' : 'border-zinc-800 bg-zinc-900/40 opacity-60',
                )}
              >
                <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', has ? 'bg-amber-500/15 text-amber-400' : 'bg-zinc-800 text-zinc-600')}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className={cn('truncate text-[11px] font-bold', has ? 'text-amber-200' : 'text-zinc-500')}>{a.title}</div>
                  <div className="truncate text-[9px] text-zinc-600">{a.desc}</div>
                </div>
              </div>
            )
          })}
        </div>
      </Panel>

      {/* platform info + reset */}
      <Panel title="About this platform">
        <div className="space-y-2 text-[11px] leading-relaxed text-zinc-500">
          <p>
            <span className="font-semibold text-zinc-300">Architecture:</span> a full-stack simulation — Next.js 16 (App Router) + TypeScript UI, Tailwind CSS 4 + shadcn/ui components, Zustand state management, a Node/socket.io detection-engine microservice streaming real-time telemetry, Prisma + SQLite persistence for your career record, Recharts analytics, and REST API routes acting as the SOC platform backend.
          </p>
          <p>
            <span className="font-semibold text-zinc-300">The learning model:</span> alerts arrive continuously (like a real SOC queue), you triage with the real taxonomy (TP / FP / Benign-TP), escalate with judgment, command incidents through the NIST 800-61 lifecycle, prioritize vulnerabilities with CVSS+EPSS+KEV, execute and amend playbooks, and query everything through the SIEM terminal. Scoring rewards accuracy, documentation, and correct escalation judgment — the exact behaviors Tier 1/2 interviews test.
          </p>
          <p>
            <span className="font-semibold text-zinc-300">Languages across the trade</span> are covered in the Academy&apos;s tooling module: Splunk SPL, Microsoft KQL, SQL, Python (pandas log analysis, beacon detection), PowerShell/Bash for DFIR, plus where Java, C#/.NET and Go live in security engineering careers.
          </p>
        </div>
        <div className="mt-3 flex items-center gap-2 border-t border-zinc-800 pt-3">
          {!confirmReset ? (
            <Button size="sm" variant="outline" className="h-8 gap-1.5 border-zinc-700 bg-zinc-900 text-xs text-zinc-400 hover:border-red-500/50 hover:text-red-300" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset career progress
            </Button>
          ) : (
            <>
              <span className="text-[11px] text-zinc-400">Wipe XP, achievements, lessons and playbook amendments?</span>
              <Button size="sm" variant="destructive" className="h-8 text-xs" onClick={() => { void resetProgress(); setConfirmReset(false) }}>Yes, reset</Button>
              <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs" onClick={() => setConfirmReset(false)}>Cancel</Button>
            </>
          )}
        </div>
      </Panel>
    </div>
  )
}
