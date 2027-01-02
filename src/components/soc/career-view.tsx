'use client'

// ============================================================
// SOC Simulator — Career Progress v2 (v14)
// Development record with skill radar, certification
// showcase, downloadable career report and the full
// achievement wall. Progress persists in the database.
// ============================================================

import { useEffect, useState, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { useLabXp } from './use-lab-xp'
import { ACHIEVEMENTS, levelFor } from '@/lib/soc/academy'
import { KC_PASS } from '@/lib/soc/academy-progress'
import { lessonKcKey } from '@/lib/soc/academy-quiz-types'
import { EXAM_CATALOG, examKeyById, examKeyV2ById, examPassedFromProgress, passMarkById } from '@/lib/soc/academy-exam-registry'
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
  Network, Radio, Search, CheckCircle2, WifiOff, RefreshCw,
  Calendar, ChevronDown, ExternalLink, AlertTriangle, Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWire, wireFailed } from './wire-gate'
import { AiButton, useAiTask } from './ai/ai-kit'
import type {  CareerRoadmapData  } from '@/lib/soc/ai-task-types'
import type { AttemptSummary, LevelReadiness, SkillId, AnalystLevel, LearningMode, ScenarioLength } from '@/lib/soc/training/types'
import { SKILLS as TRAINING_SKILLS, TRAINING_PATHS, skillName } from '@/lib/soc/training/types'
import { CAREER_TRACKS, CISO_NOTE, nextActions, reqStage, STAGE_META, trackCourses, trackCerts, trackSkillTargets, type CareerMetricBag, type CareerReq, type CareerCourseRef } from '@/lib/soc/career-paths'
import { trackExtras } from '@/lib/soc/academy-modules'
import { ACADEMY_TRACK_META, TOTAL_LESSONS_META as TOTAL_LESSONS } from '@/lib/soc/academy-track-meta'
import type { HuntSession } from '@/lib/soc/hunt'
import type { TrainingSelection } from '@/lib/soc/training/types'
import { buildCompetencyMatrix, matrixSummary, LEVEL_LABELS } from '@/lib/soc/competency'
import type { DailyRunLite } from '@/lib/soc/daily'
import type { LeaderboardData } from '@/lib/soc/leaderboard'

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
  const biasTone = cal.bias >= 15 ? 'text-sd-sevcrit' : cal.bias >= 8 ? 'text-sd-sevhigh' : cal.bias <= -8 ? 'text-sd-cobalt-text' : 'text-sd-mint'
  const biasLine = cal.bias >= 15
    ? `Overconfident by ${cal.bias} points — the classic analyst failure mode`
    : cal.bias >= 8
      ? `Slightly overconfident (${cal.bias} pts) — trust the evidence, not the feeling`
      : cal.bias <= -8
        ? `Underconfident (${cal.bias} pts) — you know more than you claim; commit`
        : cal.bias >= 0 ? 'Well calibrated — confidence tracks accuracy' : 'Well calibrated'
  return (
    <Panel title={<span className="flex items-center gap-2"><Scale className="h-4 w-4 text-sd-cobalt-deep" /> Calibration</span>} right={<span className="text-[10px] text-sd-sec-dim">stated confidence vs outcome</span>}>
      {cal.n < 5 ? (
        <p className="p-2 text-center text-[11px] leading-relaxed text-sd-sec-mid">
          Classify alerts with the confidence slider in Triage (at least 5 calls) and your calibration report builds here — accuracy alone hides being confidently wrong.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-sd-line bg-sd-surface/50 p-2">
              <div className="font-mono text-lg font-bold text-sd-ink">{cal.meanConfidence}%</div>
              <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">stated conf.</div>
            </div>
            <div className="rounded-lg border border-sd-line bg-sd-surface/50 p-2">
              <div className="font-mono text-lg font-bold text-sd-ink">{cal.accuracy}%</div>
              <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">actual acc.</div>
            </div>
            <div className="rounded-lg border border-sd-line bg-sd-surface/50 p-2">
              <div className={cn('font-mono text-lg font-bold', biasTone)}>{cal.bias > 0 ? '+' : ''}{cal.bias}</div>
              <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">bias</div>
            </div>
          </div>
          <p className={cn('text-center text-[11px] font-semibold', biasTone)}>{biasLine}</p>
          {/* bands — stated vs actual per confidence bucket */}
          <div className="space-y-1.5">
            {cal.bands.filter((b) => b.n > 0).map((b) => (
              <div key={b.label} className="flex items-center gap-2">
                <span className="w-12 shrink-0 font-mono text-[9px] text-sd-sec-mid">{b.label}%</span>
                <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-sd-line/70">
                  <div className="absolute inset-y-0 rounded-full bg-sd-cobalt-deep/25" style={{ width: `${b.conf}%` }} />
                  <div className="absolute inset-y-0 w-[2px] bg-sd-mint" style={{ left: `${b.acc}%` }} title={`actual ${b.acc}%`} />
                </div>
                <span className="w-8 shrink-0 text-right font-mono text-[9px] text-sd-sec-dim">n={b.n}</span>
              </div>
            ))}
            <p className="text-[9px] text-sd-sec-dim">Bar = stated confidence · green line = actual accuracy in that band. Calibrated analysts: line on bar.</p>
          </div>
          {cal.byCategory.filter((c) => c.n >= 3 && Math.abs(c.bias) >= 15).length ? (
            <div className="rounded-lg border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 p-2">
              <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">Watch out for</div>
              {cal.byCategory.filter((c) => c.n >= 3 && Math.abs(c.bias) >= 15).slice(0, 3).map((c) => (
                <div key={c.category} className="text-[10px] text-sd-sec">
                  <span className="font-semibold text-sd-ink-2">{c.category}</span> — {c.bias > 0 ? 'over' : 'under'}confident by {Math.abs(c.bias)} pts ({c.n} calls)</div>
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
      title={<span className="flex items-center gap-2"><CrosshairIcon className="h-4 w-4 text-sd-cobalt-deep" /> ATT&CK coverage</span>}
      right={<span className="font-mono text-[10px] text-sd-sec-dim">{map.touchedCount}/{map.techniqueCount} techniques · {pct}%</span>}
      className="lg:col-span-2"
    >
      <div className="space-y-2.5">
        {map.columns.map((col) => (
          <div key={col.tactic}>
            <div className="mb-1 flex items-baseline gap-2">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">{col.tactic}</span>
              <span className="text-[8px] text-sd-sec-dim">{col.cells.filter((c) => c.count > 0).length}/{col.cells.length} worked</span>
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
                        ? 'border-sd-cobalt-deep/30 text-sd-cobalt-pale'
                        : 'border-dashed border-sd-line-soft text-sd-sec-dim hover:border-sd-sevhigh/50 hover:text-sd-sevhigh',
                    )}
                    style={touched ? { background: `rgba(77, 159, 255, ${0.08 + intensity * 0.3})` } : undefined}
                  >
                    {cell.mitreId.replace('T', '')}
                    {touched ? <span className="ml-1 text-[8px] text-sd-cobalt-text/70">×{cell.count}</span> : null}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        <p className="text-[9px] leading-relaxed text-sd-sec-dim">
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
    for (const t of ACADEMY_TRACK_META) {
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

interface CertWalletRow {
  id: string
  name: string
  courseCode: string
  examName: string
  examTier: string
  scorePct: number
  scaledScore: number | null
  issuedAt: string
}

interface DailyResp {
  spec: {
    date: string
    dayNumber: number
    key: string
    kind: 'single' | 'chain'
    title: string
    blurb: string
    level: AnalystLevel
    mode: LearningMode
    length: ScenarioLength
  }
  today: DailyRunLite | null
  streak: number
  best: number
  history: DailyRunLite[]
  share: string | null
}

const COMP_LEVEL_STYLE: Record<number, string> = {
  0: 'border-sd-line bg-sd-surface/40 text-sd-sec-dim',
  1: 'border-sd-cobalt/30 bg-sd-cobalt/10 text-sd-cobalt-text',
  2: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
  3: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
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
  const { user, progress, metrics, alerts, catalogue, resetProgress, setView, setTrainingPreset, setAcademySeed } = useSoc(useShallow((s) => ({ user: s.user, progress: s.progress, metrics: s.metrics, alerts: s.alerts, catalogue: s.catalogue, resetProgress: s.resetProgress, setView: s.setView, setTrainingPreset: s.setTrainingPreset, setAcademySeed: s.setAcademySeed })))
  const labXp = useLabXp()
  const [confirmReset, setConfirmReset] = useState(false)
  // v41: AI development coach — a candid roadmap from the analyst's real record
  const coach = useAiTask<CareerRoadmapData>('career-roadmap')
  // v13: training-lab skill profile, readiness and attempt history
  const [tProfile, setTProfile] = useState<TrainingProfile | null>(null)
  const [tReadiness, setTReadiness] = useState<LevelReadiness[]>([])
  const [tHistory, setTHistory] = useState<AttemptSummary[]>([])
  const [huntSessions, setHuntSessions] = useState<HuntSession[]>([])
  const [certWallet, setCertWallet] = useState<{ userId: string; rows: CertWalletRow[] } | null>(null)
  const [daily, setDaily] = useState<DailyResp | null>(null)
  const [dailyError, setDailyError] = useState<string | null>(null)
  const [boardOpen, setBoardOpen] = useState(false)
  const [boardLoading, setBoardLoading] = useState(false)
  const [boardError, setBoardError] = useState<string | null>(null)
  const [board, setBoard] = useState<LeaderboardData | null>(null)
  const [trackOpen, setTrackOpen] = useState<string | null>(null)
  // v26: goal role — optimistic local mirror of progress.targetTrack
  const [goalTrack, setGoalTrack] = useState<string | null>(null)
  const [goalMsg, setGoalMsg] = useState<string | null>(null)
  // v30: insight panels — calibration + ATT&CK coverage.
  // BATCH 7: the panels adopt the shared wire gate (useWire) — a cold
  // start / 500 no longer makes the section silently vanish: the
  // failure surfaces with the real reason + a working Retry, and the
  // hook's background auto-retry (3 attempts, backoff) keeps running.
  const insightsWire = useWire<InsightsResp>('/api/soc/insights', { intervalMs: 60_000, timeoutMs: 12_000 })
  const [insights, setInsights] = useState<InsightsResp | null>(null)
  useEffect(() => { if (insightsWire.data) setInsights(insightsWire.data) }, [insightsWire.data])
  const [drilling, setDrilling] = useState<string | null>(null)
  const [drillError, setDrillError] = useState<string | null>(null)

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
    fetch('/api/soc/daily', { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw new Error(r.status === 401 ? 'Sign in to track daily challenge streaks.' : `Daily challenge unavailable (${r.status}).`)
        return (await r.json()) as DailyResp
      })
      .then((d) => { setDaily(d); setDailyError(null) })
      .catch((err: unknown) => {
        setDaily(null)
        setDailyError(err instanceof Error ? err.message : 'Daily challenge unavailable.')
      })
    // (the insights fetch lives in the wire hook above — one source, not two)
  }, [])

  useEffect(() => {
    if (!user) return
    let alive = true
    fetch('/api/soc/certificates', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('certificates failed'))))
      .then((d: { certificates?: CertWalletRow[] }) => {
        if (alive) setCertWallet({ userId: user.id, rows: d.certificates ?? [] })
      })
      .catch(() => {
        if (alive) setCertWallet({ userId: user.id, rows: [] })
      })
    return () => { alive = false }
  }, [user])

  async function toggleLeaderboard() {
    const next = !boardOpen
    setBoardOpen(next)
    if (!next || board || boardLoading) return
    setBoardLoading(true)
    setBoardError(null)
    try {
      const r = await fetch('/api/soc/leaderboard', { cache: 'no-store' })
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; board?: LeaderboardData; message?: string }
      if (!r.ok || !j.board) {
        setBoardError(j.message ?? `Could not load cohort leaderboard (${r.status}).`)
      } else {
        setBoard(j.board)
      }
    } catch {
      setBoardError('Leaderboard API did not respond.')
    } finally {
      setBoardLoading(false)
    }
  }

  // v30 #12 — one-click ATT&CK gap drill: launch a pinned scenario for the
  // technique and land in the workspace
  async function drillTemplate(templateKey: string) {
    if (!templateKey || drilling) return
    setDrilling(templateKey)
    setDrillError(null)
    try {
      const selection: TrainingSelection = {
        level: 'L2', mode: 'guided', categories: [],
        difficulty: 'intermediate', length: 'standard', skills: [], templateKey,
      }
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'start', selection }),
      })
      if (r.ok) {
        try {
          const j = (await r.json()) as { instance?: Record<string, unknown>; decisions?: unknown[]; alerts?: Record<string, unknown> }
          if (j?.instance) {
            useSoc.getState().setTrainingLaunchCache({
              active: { ...j.instance, decisions: j.decisions ?? j.instance.decisions ?? [] },
              alerts: j.alerts ?? {},
            })
          }
        } catch { /* fall back to normal TrainingView load */ }
        setView('training')
      } else {
        let detail = `HTTP ${r.status}`
        try {
          const j = (await r.json()) as { error?: string; message?: string }
          if (j?.error || j?.message) detail = `${detail} — ${j.error ?? j.message}`
        } catch { /* non-JSON response */ }
        setDrillError(`Could not launch drill scenario (${detail}).`)
        useSoc.getState().pushNotif('crit', `Could not launch drill (${templateKey})`, detail)
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'network error'
      setDrillError(`Could not launch drill scenario — ${detail}.`)
      useSoc.getState().pushNotif('crit', `Could not launch drill (${templateKey})`, detail)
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
  const scores = progress.quizScores ?? {}
  const certRows = user && certWallet?.userId === user.id ? certWallet.rows : []
  const certByCourse = new globalThis.Map(certRows.map((c) => [c.courseCode, c]))
  const level = levelFor(progress.xp + labXp)
  const unlocked = new Set(progress.achievements.map((a) => a.id))

  // v54: verified lessons = read AND knowledge check passed — the honest
  // Academy signal. A click-through without the checkpoint does not count.
  const verifiedLessons = progress.lessonsDone.filter(
    (id) => (scores[lessonKcKey(id)] ?? 0) >= KC_PASS,
  )

  // practical skills observed from the session (denominator derived from the
  // template library — a hardcoded count had gone stale as alerts grew)
  const seenTypes = new Set(alerts.map((a) => a.type))
  const TOTAL_ALERT_TYPES = catalogue?.totalTypes ?? 0
  // S13 fix (crash): the pre-classification wire withholds hit verdicts
  // (spoiler scrub sets intelHits[].verdict/confidence to undefined), so
  // h.verdict.includes() crashed Career Progress on enriched unclassified
  // alerts. An enriched alert still offers pivot practice, so a withheld
  // verdict counts; once revealed the filter keeps substantive hits only.
  const intelPivotCount = alerts.filter((a) => (a.enrichment?.intelHits ?? []).some((h) => {
    const v = typeof h?.verdict === 'string' ? h.verdict : null
    return v === null || (!v.includes('no hits') && !v.includes('clean'))
  })).length
  const practical = [
    { label: 'Alert scenarios observed', value: `${seenTypes.size}/${TOTAL_ALERT_TYPES}`, pct: TOTAL_ALERT_TYPES > 0 ? Math.min(1, seenTypes.size / TOTAL_ALERT_TYPES) : 0, hint: 'Different detection types you have actually worked' },
    { label: 'Attack chains handled', value: `${new Set(alerts.filter((a) => a.chainId).map((a) => a.chainId)).size}`, pct: Math.min(1, new Set(alerts.filter((a) => a.chainId).map((a) => a.chainId)).size / 5), hint: 'Correlated multi-stage campaigns seen through' },
    { label: 'Intel pivots available', value: `${intelPivotCount} enriched`, pct: 1, hint: 'Alerts with real intel context to practice pivoting' },
  ]

  // v14: certifications (metadata only — the answer-key banks never ship to the browser)
  // Merged with real issued credentials from /api/soc/certificates and v213 exam:<id>:v2 keys.
  const certs = EXAM_CATALOG.map((e) => {
    const issued = certByCourse.get(e.certifies) ?? null
    const v2 = scores[examKeyV2ById(e.id)]
    const legacyBest = scores[examKeyById(e.id)]
    const best = v2 ?? legacyBest
    const bestLabel = v2 != null
      ? `${v2}%`
      : legacyBest != null
        ? `${legacyBest}/${e.count}`
        : issued
          ? `${issued.scorePct}%`
          : null
    const passed = examPassedFromProgress(e.id, scores) || issued !== null
    return { exam: e, best, v2, bestLabel, passed, issued }
  })
  const certsEarned = certs.filter((c) => c.passed).length

  // v14: radar chart data — session skills + academy + training lab
  const radarData = (() => {
    const base = SKILLS.map((s) => ({ axis: s.label, pct: Math.round(s.test(progress) * 100) }))
    base.push({ axis: 'Knowledge (verified)', pct: Math.min(100, Math.round((verifiedLessons.length / TOTAL_LESSONS) * 100)) })
    base.push({ axis: 'Certification', pct: Math.round((certsEarned / EXAM_CATALOG.length) * 100) })
    base.push({ axis: 'Training Lab', pct: tProfile && tProfile.attempts > 0 ? Math.round(tProfile.avgPct) : 0 })
    const triageAxis = base.find((b) => b.axis === 'Alert Triage')
    if (triageAxis) triageAxis.pct = Math.max(triageAxis.pct, metrics?.accuracy ?? 0)
    return base
  })()

  // v172: Competency Matrix derived solely from real evidence
  const labScores: Record<string, number> = {}
  for (const [k, v] of Object.entries(scores)) {
    if (k.startsWith('lab:')) labScores[k] = v
  }
  const closedHuntsForMatrix: Array<{ outcome: 'tp' | 'bp' | 'gap' }> = huntSessions
    .filter((s) => s.status === 'closed' && (s.outcome === 'tp' || s.outcome === 'bp' || s.outcome === 'gap'))
    .map((s) => ({ outcome: s.outcome as 'tp' | 'bp' | 'gap' }))
  const competencyDomains = buildCompetencyMatrix({
    progress,
    labScores,
    attempts: tHistory.map((h) => ({ mode: h.mode, score: h.score, maxScore: h.maxScore })),
    hunts: closedHuntsForMatrix,
    activity: {
      incidentsClosed: progress.incidentsClosed,
      totalTriages: progress.totalTriages,
      correctTriages: progress.correctTriages,
    },
  })
  const compSummary = matrixSummary(competencyDomains)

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

  function openNextAction(action: { title: string; why: string; track: string }) {
    const track = CAREER_TRACKS.find((t) => t.name === action.track)
    const label = action.title.split(':')[0]?.trim() ?? ''
    const req = track?.reqs.find((r) => r.label === label)
    const metric = req?.metric
    if (metric === 'triages' || metric === 'correctTriages' || metric === 'accuracy' || metric === 'escalations' || metric === 'chainsSeen') {
      setView('triage'); return
    }
    if (metric === 'incidentsClosed') { setView('incidents'); return }
    if (metric === 'playbooksUsed') { setView('playbooks'); return }
    if (metric === 'lessons') { setView('academy'); return }
    if (metric === 'ctiCert') { setAcademySeed({ examId: 'cti' }); setView('academy'); return }
    if (metric === 'cloudCert') { setAcademySeed({ examId: 'cloud' }); setView('academy'); return }
    if (metric === 'certs') { setView('academy'); return }
    if (metric === 'huntsClosed' || metric === 'huntTp' || metric === 'huntGap') { setView('hunt'); return }
    if (metric && ['scenarios', 'scenariosL1', 'scenariosL2', 'scenariosL3', 'irAttempts', 'huntAttempts', 'detectionAttempts', 'avgPct', 'l2Ready', 'l3Ready', 'shifts'].includes(metric)) {
      const firstPathId = track?.trainWith[0]
      const path = firstPathId ? TRAINING_PATHS.find((p) => p.id === firstPathId) : undefined
      if (path) {
        const levelPick: AnalystLevel = metric === 'scenariosL3' || metric === 'l3Ready' ? 'L3' : metric === 'scenariosL2' || metric === 'l2Ready' ? 'L2' : path.levels[0]
        const modePick: LearningMode = metric === 'irAttempts' ? 'ir' : metric === 'huntAttempts' ? 'hunt' : metric === 'detectionAttempts' ? 'detection' : metric === 'shifts' ? 'shift' : path.modes[0]
        setTrainingPreset({
          level: levelPick,
          mode: modePick,
          categories: path.categories.slice(0, 2),
          difficulty: levelPick === 'L3' ? 'advanced' : levelPick === 'L2' ? 'intermediate' : 'standard',
          length: 'standard',
          skills: [],
          pathId: path.id,
        })
      }
      setView('training')
      return
    }
    if (track) {
      setTrackOpen(track.id)
      document.getElementById(`track-${track.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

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
      'BLUETEAMDECK SOC — ANALYST CAREER REPORT',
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
      ...certs.map((c) => `  ${c.exam.name.padEnd(28)} ${c.passed ? `PASS ✔${c.issued ? ` · ${c.issued.id} (${c.issued.scorePct}%)` : c.bestLabel ? ` · best ${c.bestLabel}` : ''}` : c.bestLabel ? `best ${c.bestLabel} (pass ${passMarkById(c.exam.id)})` : 'not attempted'}`),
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
        { ok: certsEarned >= 1, text: 'Earned a certification' },
        { ok: bag.huntsClosed >= 1, text: 'Filed a threat hunt report with a documented outcome' },
        { ok: p.achievements.length >= 3, text: 'Unlocked 3+ achievements' },
      ].map((c) => `  [${c.ok ? 'x' : ' '}] ${c.text}`),
      '',
      'Generated by BlueTeamDeck SOC training platform',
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
          <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink">
            <TrendingUp className="h-5 w-5 text-sd-sevhigh" /> Career Progress
          </h1>
          <p className="text-xs text-sd-sec-mid">Your analyst development record — every number here is earned from graded work: knowledge checks passed, exams scored, scenarios graded, hunts filed. Persisted in the database across sessions.</p>
        </div>
        <div className="flex items-center gap-2">
          <AiButton
            busy={coach.busy}
            label={coach.data ? 'Refresh AI roadmap' : 'Ask the AI coach'}
            onClick={() => void coach.run()}
            className="border-sd-sevhigh-btn/40 text-sd-sevhigh hover:border-sd-sevhigh/70 hover:text-sd-sevhigh-text"
          />
          <Button size="sm" variant="outline" className="h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh" onClick={exportReport}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export report (.txt)
          </Button>
          {/* v51: the portfolio transcript — printable HTML → PDF from the browser */}
          <Button size="sm" variant="outline" className="h-8 border-sd-cobalt/40 bg-sd-surface text-xs text-sd-cobalt-text hover:border-sd-cobalt-deep/60 hover:text-sd-cobalt-pale"
            onClick={() => window.open('/api/soc/transcript', '_blank', 'noopener')}>
            <GraduationCap className="mr-1.5 h-3.5 w-3.5" /> Training transcript (PDF)
          </Button>
        </div>
      </div>

      {/* rank card — v21 3D tilt + cursor glare */}
      <Tilt className="edge-gradient rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sd-cobalt-text">Current rank</div>
            <div className="text-neon-gradient mt-0.5 text-2xl font-black">{level.name}</div>
            <div className="text-xs text-sd-sec">{level.role}</div>
          </div>
          <div className="text-right">
            <div className="font-mono text-3xl font-bold text-sd-ink">{progress.xp + labXp}<span className="text-sm text-sd-sec-mid"> XP</span></div>
            <div className="mt-0.5 text-[11px] text-sd-sec-mid">
              {labXp ? <span className="text-sd-cobalt-deep/80">incl. +{labXp} Investigation School · </span> : null}
              {level.next ? `${level.next.min - progress.xp - labXp} XP → ${level.next.name} (${level.next.role})` : 'Maximum rank — Architect'}
            </div>
          </div>
        </div>
        <div className="mt-3">
          <div className="xp-shimmer h-2 overflow-hidden rounded-full bg-sd-line">
            <div className="h-full rounded-full bg-gradient-to-r from-sd-cobalt-deep to-sd-cobalt transition-all duration-700" style={{ width: `${level.next ? Math.min(100, Math.max(3, ((progress.xp + labXp - level.min) / (level.next.min - level.min)) * 100)) : 100}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-sd-sec-dim">
            <span>{level.min} XP</span>
            {level.next ? <span>{level.next.min} XP</span> : <span>∞</span>}
          </div>
        </div>
      </Tilt>

      {/* stats grid — the verified record at a glance */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'Triage accuracy',
  // v222 P0-8: 0/0 = no scored decisions yet, never a 0% grade
  value: progress?.totalTriages ? `${metrics?.accuracy ?? 0}%` : '—',
  sub: progress?.totalTriages ? `${progress.correctTriages}/${progress.totalTriages} correct` : 'not yet assessed — first classification pending' },
          { label: 'Best streak', value: progress.bestStreak, sub: 'consecutive correct' },
          { label: 'Escalations', value: progress.escalations, sub: 'tier transfers made' },
          { label: 'Incidents closed', value: progress.incidentsClosed, sub: 'full NIST lifecycle' },
          { label: 'Verified lessons', value: verifiedLessons.length, sub: `of ${TOTAL_LESSONS} · ${progress.lessonsDone.length} read` },
          { label: 'Certifications', value: `${certsEarned}/${EXAM_CATALOG.length}`, sub: 'exams passed at the gate' },
          { label: 'Graded scenarios', value: bag.scenarios, sub: `avg ${bag.avgPct}% in the Training Lab` },
          { label: 'Hunt reports', value: bag.huntsClosed, sub: `${bag.huntTp} TP · ${bag.huntGap} gap${bag.huntGap === 1 ? '' : 's'} found` },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
            <div className="text-[10px] uppercase tracking-wider text-sd-sec-mid">{s.label}</div>
            <div className="mt-1 font-mono text-2xl font-bold text-sd-ink">{s.value}</div>
            <div className="text-[10px] text-sd-sec-dim">{s.sub}</div>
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
                  <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-sec-strong">
                    {family === 'core' ? <Route className="h-3.5 w-3.5 text-sd-sevhigh" /> : family === 'specialist' ? <Compass className="h-3.5 w-3.5 text-sd-cobalt-deep" /> : <Map className="h-3.5 w-3.5 text-sd-cobalt-mid" />}
                    {familyLabel}
                  </h2>
                  <span className="text-[10px] text-sd-sec-dim">{familyHint}</span>
                </div>
                <div className="space-y-2">
                  {tracks.map((t) => {
                    const pcts = t.reqs.map((r) => reqRatio(bag, r))
                    const pct = Math.round((pcts.reduce((s, x) => s + x, 0) / pcts.length) * 100)
                    const done = pct === 100
                    const open = trackOpen === t.id
                    return (
                      <div key={t.id} id={`track-${t.id}`} className={cn('rounded-lg border transition-colors', done ? 'border-sd-mint/40 bg-sd-mint/5' : 'border-sd-line bg-sd-surface/50')}>
                        <button className="flex w-full flex-wrap items-center gap-2 p-3 text-left" onClick={() => setTrackOpen(open ? null : t.id)}>
                          <CircleCheck className={cn('h-4 w-4 shrink-0', done ? 'text-sd-mint' : 'text-sd-sec-dim')} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[13px] font-bold text-sd-ink">{t.name}</span>
                              {goalTrack === t.id ? <span className="inline-flex items-center gap-1 rounded bg-sd-cobalt/20 px-1.5 py-0.5 text-[9px] font-bold text-sd-cobalt-fixed-text ring-1 ring-sd-cobalt/50"><Target className="h-2.5 w-2.5" />MY GOAL ROLE</span> : null}
                              {done ? <span className="rounded bg-sd-mint/15 px-1.5 py-0.5 text-[9px] font-bold text-sd-mint">TRACK COMPLETE</span> : <span className="rounded bg-sd-line px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{pct}%</span>}
                              <span className="text-[10px] text-sd-sec-dim">{t.pitch}</span>
                            </div>
                            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sd-line">
                              <div className={cn('h-full rounded-full transition-all duration-700', done ? 'bg-sd-mint' : 'bg-gradient-to-r from-sd-cobalt-deep to-sd-cobalt')} style={{ width: `${Math.max(3, pct)}%` }} />
                            </div>
                          </div>
                          <ArrowRight className={cn('h-3.5 w-3.5 shrink-0 text-sd-sec-dim transition-transform', open && 'rotate-90')} />
                        </button>
                        {open ? (
                          <div className="space-y-3 border-t border-sd-line p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-sd-sec"><span className="font-bold uppercase tracking-wider text-sd-sec-mid">Day to day: </span>{t.reality}</p>
                              {/* v26: persisted goal role — drives the next-action engine */}
                              <Button size="sm" variant={goalTrack === t.id ? 'default' : 'outline'}
                                className={cn('h-7 shrink-0 px-2.5 text-[10px] font-bold', goalTrack === t.id ? 'bg-sd-cobalt-btn-deep text-sd-on-cobalt hover:bg-sd-cobalt-btn' : 'border-sd-cobalt/50 text-sd-cobalt-dim hover:bg-sd-cobalt/10 dark:text-sd-cobalt-fixed-text')}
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
                                      <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">{STAGE_META[stage as 1 | 2].label}</span>
                                      <span className="text-[9.5px] text-sd-sec-dim">{STAGE_META[stage as 1 | 2].blurb}</span>
                                    </div>
                                  ) : null}
                                  <div className="grid gap-1.5 md:grid-cols-2">
                                    {rs.map((r) => {
                                      const rp = Math.round(reqRatio(bag, r) * 100)
                                      return (
                                        <div key={r.id} className={cn('rounded border px-2.5 py-2', rp >= 100 ? 'border-sd-mint/30 bg-sd-mint/5' : 'border-sd-line bg-sd-base/40')}>
                                          <div className="flex items-center justify-between gap-2 text-[11px]">
                                            <span className={cn('flex items-center gap-1.5 font-semibold', rp >= 100 ? 'text-sd-mint-text' : 'text-sd-sec-strong')}>
                                              {rp >= 100 ? <CircleCheck className="h-3 w-3" /> : <Circle className="h-3 w-3 text-sd-sec-dim" />}
                                              {r.label}
                                            </span>
                                            <span className={cn('font-mono text-[10px]', rp >= 100 ? 'text-sd-mint' : 'text-sd-sec-mid')}>{reqValue(bag, r)}</span>
                                          </div>
                                          <div className="mt-1 h-1 overflow-hidden rounded-full bg-sd-line">
                                            <div className={cn('h-full rounded-full', rp >= 100 ? 'bg-sd-mint' : 'bg-sd-cobalt-deep/70')} style={{ width: `${Math.max(2, rp)}%` }} />
                                          </div>
                                          <p className="mt-1 text-[9.5px] leading-snug text-sd-sec-dim"><span className="font-semibold text-sd-sec-mid">How: </span>{r.how}</p>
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
                                  <span className="font-bold uppercase tracking-wider text-sd-sec-mid">leads to:</span>
                                  {t.leadsTo.map((id) => (
                                    <button key={id} title={`Open the ${CAREER_TRACKS.find((x) => x.id === id)?.name ?? id} roadmap`}
                                      onClick={() => { setTrackOpen(id); document.getElementById(`track-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}
                                      className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-sd-cobalt-dim transition-colors hover:bg-sd-cobalt/20 dark:text-sd-cobalt-fixed-text">
                                      {CAREER_TRACKS.find((x) => x.id === id)?.name ?? id}
                                    </button>
                                  ))}
                                </>
                              ) : null}
                              <span className="ml-2 font-bold uppercase tracking-wider text-sd-sec-mid">train with:</span>
                              {t.trainWith.map((id) => {
                                const path = TRAINING_PATHS.find((p) => p.id === id)
                                return (
                                  <button key={id} title={path ? `Open the Training Lab on the ${path.name} path` : id}
                                    onClick={() => {
                                      if (!path) return
                                      setTrainingPreset({ level: path.levels[0], mode: path.modes[0], categories: path.categories.slice(0, 2), difficulty: path.levels.includes('L3') ? 'advanced' : path.levels.includes('L2') ? 'intermediate' : 'standard', length: 'standard', skills: [], pathId: path.id })
                                      setView('training')
                                    }}
                                    className="rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1.5 py-0.5 font-mono text-sd-sevhigh-text transition-colors hover:bg-sd-sevhigh-btn/20 dark:text-sd-sevhigh">
                                    {path?.name ?? id}
                                  </button>
                                )
                              })}
                            </div>
                            {/* v23 — track curriculum: real courses/exams/labs, deep-linkable */}
                            {trackCourses(t.id).length ? (
                              <div className="rounded-lg border border-sd-line bg-sd-base/40 p-2.5">
                                <div className="mb-1.5 flex items-baseline gap-2">
                                  <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-sd-sec-mid">curriculum for this track</span>
                                  <span className="text-[9px] text-sd-sec-dim">every ref is a real platform course — click to open it</span>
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
                                        className="group inline-flex max-w-full items-center gap-1.5 rounded border border-sd-line-soft/80 bg-sd-surface/60 px-2 py-1 text-left transition-colors hover:border-sd-cobalt/50 hover:bg-sd-cobalt/5">
                                        <Icon className={cn('h-3 w-3 shrink-0', c.kind === 'exam' ? 'text-sd-sevhigh' : c.kind === 'lab' ? 'text-sd-cobalt-deep' : 'text-sd-cobalt-mid')} />
                                        <span className="min-w-0 truncate text-[10px] font-semibold text-sd-sec-strong group-hover:text-sd-cobalt-text">{c.label}</span>
                                        <ArrowRight className="h-2.5 w-2.5 shrink-0 text-sd-sec-dim transition-colors group-hover:text-sd-cobalt-text" />
                                      </button>
                                    )
                                  })}
                                </div>
                                <p className="mt-1.5 text-[9px] leading-relaxed text-sd-sec-dim">
                                  Modules live in the Academy, certifications in the Exam Center, labs in the Training Lab — progress on every ref counts toward this track's requirements.
                                </p>
                              </div>
                            ) : null}
                            {/* v26 — the market bridge: the vendor certs this role is HIRED with */}
                            {trackCerts(t.id).length ? (
                              <div className="rounded-lg border border-sd-line bg-sd-base/40 p-2.5">
                                <div className="mb-1.5 flex items-baseline gap-2">
                                  <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-sd-sec-mid">industry certifications this role is hired with</span>
                                  <span className="text-[9px] text-sd-sec-dim">the platform exams map to these — plan the vendor cert after the internal pass</span>
                                </div>
                                <div className="grid gap-1.5 md:grid-cols-3">
                                  {trackCerts(t.id).map((cert) => (
                                    <div key={cert.name} className="rounded border border-sd-line bg-sd-surface/60 px-2.5 py-2" title={cert.note}>
                                      <div className="flex items-center gap-1.5">
                                        <Award className="h-3 w-3 shrink-0 text-sd-sevhigh" />
                                        <span className="truncate text-[10.5px] font-bold text-sd-ink-2">{cert.name}</span>
                                      </div>
                                      <div className="mt-0.5 font-mono text-[8.5px] uppercase tracking-wider text-sd-sec-mid">{cert.vendor}</div>
                                      <p className="mt-1 line-clamp-2 text-[9px] leading-snug text-sd-sec-dim">{cert.note}</p>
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
                                <div className="rounded-lg border border-sd-line bg-sd-base/40 p-2.5">
                                  <div className="mb-1.5 flex items-baseline gap-2">
                                    <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-sd-sec-mid">skill gap matrix — current vs role target</span>
                                    <span className="text-[9px] text-sd-sec-dim">from your graded Training-Lab runs — the gap IS the study plan</span>
                                  </div>
                                  <div className="space-y-1.5">
                                    {rows.map((r) => (
                                      <div key={r.skill}>
                                        <div className="flex items-baseline justify-between gap-2 text-[10px]">
                                          <span className="font-semibold text-sd-sec-strong">{skillName(r.skill as SkillId)}</span>
                                          <span className={cn('font-mono', r.gap > 15 ? 'text-sd-sevcrit' : r.gap > 0 ? 'text-sd-sevhigh' : 'text-sd-mint')}>
                                            {r.cur}% / target {r.target}%{r.gap > 0 ? ` · −${r.gap}` : ' · met'}
                                          </span>
                                        </div>
                                        <div className="relative mt-0.5 h-1.5 overflow-hidden rounded-full bg-sd-line">
                                          <div className="h-full rounded-full bg-sd-cobalt-deep/70" style={{ width: `${Math.min(100, r.cur)}%` }} />
                                          <span aria-hidden className="absolute inset-y-0 w-0.5 bg-sd-cobalt-fixed-text" style={{ left: `${Math.min(100, r.target)}%` }} title={`role target ${r.target}%`} />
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
                  {family === 'leadership' ? <p className="text-[10px] leading-relaxed text-sd-sec-dim">{CISO_NOTE}</p> : null}
                </div>
              </div>
            )
          })}
        </div>

        {/* next actions + path progress sidebar */}
        <div className="space-y-3">
          <Panel title="Do this next" right={<span className="text-[10px] text-sd-sec-dim">highest-leverage, data-driven</span>}>
            {actions.length ? (
              <div className="space-y-2">
                {actions.map((a, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => openNextAction(a)}
                    className="group block w-full rounded-md border border-sd-cobalt/25 bg-sd-cobalt/5 p-2.5 text-left transition-colors hover:border-sd-cobalt/60 hover:bg-sd-cobalt/10"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-[11px] font-bold text-sd-cobalt-pale group-hover:text-sd-cobalt-text">{a.title}</div>
                      <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-sd-cobalt-text/70 transition-transform group-hover:translate-x-0.5" />
                    </div>
                    <div className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">{a.why}</div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-sd-sec-mid">Every track requirement is green — you have outgrown the platform. Time for the interviews.</p>
            )}
          </Panel>

          {/* v41: the AI development coach — candid, data-grounded roadmap */}
          {(coach.data || coach.busy || coach.error) ? (
            <Panel
              title={
                <span className="flex items-center gap-1.5">
                  AI development coach
                  {coach.source ? (
                    <span className={cn('rounded px-1.5 py-px font-mono text-[8.5px] uppercase', coach.source === 'ai' ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-line-soft/50 text-sd-sec')}>
                      {coach.source === 'ai' ? 'ai' : 'offline rules'}
                    </span>
                  ) : null}
                </span>
              }
              right={
                <span className="flex items-center gap-1.5">
                  {coach.error ? <button className="press text-[10px] font-bold text-sd-sevhigh underline underline-offset-2" onClick={() => void coach.run()}>retry</button> : null}
                  {coach.data || coach.error ? <button className="press text-sd-sec-mid hover:text-sd-sec-strong" onClick={() => coach.clear()} aria-label="Dismiss AI roadmap">✕</button> : null}
                </span>
              }
            >
              {coach.busy ? (
                <div className="space-y-2">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-sd-line/70" />
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-sd-line/70" />
                  <p className="text-[10.5px] text-sd-sec-mid">Reading the full development record…</p>
                </div>
              ) : coach.error ? (
                <p className="text-[11px] text-sd-sevcrit">{coach.error}</p>
              ) : coach.data ? (
                <div className="space-y-2.5">
                  <p className="text-[11.5px] leading-relaxed text-sd-sec-strong">{coach.data.summary}</p>
                  {coach.data.strengths.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {coach.data.strengths.map((s, i) => (
                        <span key={i} className="rounded border border-sd-mint/25 bg-sd-mint/10 px-2 py-0.5 text-[10px] text-sd-mint-text">{s}</span>
                      ))}
                    </div>
                  ) : null}
                  <div className="space-y-1.5">
                    {coach.data.next30.map((n, i) => (
                      <div key={i} className="rounded-md border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-[11px] font-bold text-sd-sevhigh-text">{n.title}</div>
                          {n.target ? (
                            <button
                              className="press shrink-0 rounded border border-sd-line-soft bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec hover:border-sd-sevhigh/50 hover:text-sd-sevhigh"
                              onClick={() => setView(n.target as Parameters<typeof setView>[0])}
                            >
                              go →
                            </button>
                          ) : null}
                        </div>
                        <div className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">{n.why}</div>
                      </div>
                    ))}
                  </div>
                  {coach.data.risks.length ? (
                    <div className="border-t border-sd-line pt-2">
                      {coach.data.risks.map((r, i) => <p key={i} className="text-[10.5px] italic leading-snug text-sd-sevcrit/90">{r}</p>)}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </Panel>
          ) : null}
          <Panel title="Training path progress" right={<span className="text-[10px] text-sd-sec-dim">{pathsTouched}/{TRAINING_PATHS.length} touched</span>}>
            <div className="space-y-1.5">
              {pathProgress.map(({ path, done, best }) => (
                <div key={path.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-[10.5px] text-sd-sec" title={path.blurb}>{path.name}</span>
                  <span className={cn('shrink-0 rounded px-1 font-mono text-[9px]', done > 0 ? 'bg-sd-mint/15 text-sd-mint' : best > 0 ? 'bg-sd-sevhigh-btn-yellow/15 text-sd-sevhigh' : 'bg-sd-line text-sd-sec-strong')}>
                    {done > 0 ? `${done} passed` : best > 0 ? `best ${best}%` : 'not started'}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[9.5px] leading-relaxed text-sd-sec-dim">
              Progress counts Training Lab scenarios launched from a path at ≥50% score — start them from Step 7 in the Scenario Lab.
            </p>
          </Panel>
        </div>
      </div>

      {/* v14: radar + skill matrix side by side */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Skill radar" right={<span className="text-[10px] text-sd-sec-dim">SOC competency profile</span>}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="var(--chart-grid)" />
                <PolarAngleAxis dataKey="axis" tick={{ fill: 'var(--chart-tick-strong)', fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fill: 'var(--chart-tick)', fontSize: 8 }} axisLine={false} />
                <Radar dataKey="pct" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.18} strokeWidth={1.75} />
                <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} formatter={(v: number | string) => `${v}%`} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="border-t border-sd-line pt-2">
            {practical.map((p) => (
              <div key={p.label} className="flex items-center justify-between py-1 text-[11px]">
                <span className="text-sd-sec-mid" title={p.hint}>{p.label}</span>
                <span className="font-mono text-sd-sec-strong">{p.value}</span>
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-3">
          {/* skill matrix (bars) */}
          <Panel title="Skill breakdown" right={<span className="text-[10px] text-sd-sec-dim">computed from your actions</span>}>
            <div className="space-y-3">
              {SKILLS.map((s) => {
                const pct = Math.round(s.test(progress) * 100)
                return (
                  <div key={s.id}>
                    <div className="mb-1 flex items-center gap-2 text-xs">
                      <s.icon className="h-3.5 w-3.5 text-sd-sevhigh" />
                      <span className="text-sd-sec-strong">{s.label}</span>
                      <span className={cn('ml-auto font-mono font-bold', pct >= 75 ? 'text-sd-mint' : pct >= 40 ? 'text-sd-sevhigh' : 'text-sd-sec-mid')}>{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-1.5 bg-sd-line" />
                  </div>
                )
              })}
            </div>
          </Panel>

          {/* v14: certification showcase */}
          <Panel title="Certifications" right={<span className="text-[10px] text-sd-sec-dim">{certsEarned}/{EXAM_CATALOG.length} earned</span>}>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {certs.map(({ exam, bestLabel, passed, issued }) => (
                <div
                  key={exam.id}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-lg border p-3 text-center',
                    passed ? 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10' : 'border-sd-line bg-sd-surface/40',
                  )}
                >
                  <Medal className={cn('h-6 w-6', passed ? 'text-sd-sevhigh' : 'text-sd-sec-dim')} />
                  <div className={cn('text-[11px] font-bold', passed ? 'text-sd-sevhigh-text' : 'text-sd-sec')}>{exam.name}</div>
                  <div className="text-[9px] text-sd-sec-mid">
                    {passed
                      ? `CERTIFIED${bestLabel ? ` · best ${bestLabel}` : ''}`
                      : bestLabel != null
                        ? `best ${bestLabel} · pass ${passMarkById(exam.id)}`
                        : `60 MCQs + PBQs · ${exam.tier}`}
                  </div>
                  {issued ? (
                    <div className="mt-1 flex w-full flex-col items-center gap-1 border-t border-sd-line-soft pt-1.5">
                      <span className="rounded border border-sd-mint/30 bg-sd-mint/10 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold tracking-wider text-sd-mint-text">
                        {issued.id}
                      </span>
                      <a
                        href={`/verify/${issued.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[9.5px] font-medium text-sd-cobalt-text hover:underline"
                      >
                        Verify <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-sd-sec-dim">
              Exams are 220 questions each in the Academy Exam Center (225 for the L2/L3 gates); on those 7 core exams practice and certification draw from separate question banks (0% overlap). The smaller specialist level papers (for example NET-401 at L1/L2/L3) draw both modes from a shared shuffled pool, so treat them as level checks, not unseen-paper certifications: passing one records a level-check completion and does not issue a certificate. Every core certification includes hands-on investigation cases; pass lines are L1 70% · L2 60% · L3 50% plus at least 60% on the hands-on tasks. Certified exams stay on your record.
            </p>
          </Panel>
        </div>
      </div>

      {/* v172: Competency Matrix — skill × proficiency evidence */}
      <Panel
        title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-sd-cobalt-deep" /> Competency matrix</span>}
        right={
          <span className="font-mono text-[10px] text-sd-sec-dim">
            L1 {compSummary.l1Avg.toFixed(1)} · L2 {compSummary.l2Avg.toFixed(1)} · L3 {compSummary.l3Avg.toFixed(1)} / 3.0
          </span>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-b border-sd-line font-mono text-[9.5px] uppercase tracking-wider text-sd-sec-dim">
                <th className="py-2 pr-3 font-medium">Domain</th>
                <th className="px-2 py-2 font-medium">L1</th>
                <th className="px-2 py-2 font-medium">L2</th>
                <th className="px-2 py-2 font-medium">L3</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sd-line-soft">
              {competencyDomains.map((d) => (
                <tr key={d.skill}>
                  <td className="py-2.5 pr-3 font-semibold text-sd-ink-2">{d.skill}</td>
                  {(['l1', 'l2', 'l3'] as const).map((tier) => {
                    const cell = d[tier]
                    const label = LEVEL_LABELS[cell.level] ?? 'not assessed'
                    return (
                      <td key={tier} className="px-2 py-2 align-top">
                        <div
                          className={cn('rounded border px-2 py-1 text-[10px]', COMP_LEVEL_STYLE[cell.level] ?? COMP_LEVEL_STYLE[0])}
                          title={cell.evidence.join(' · ')}
                        >
                          <div className="font-mono text-[9.5px] font-bold uppercase tracking-wide">{label}</div>
                          <div className="mt-0.5 line-clamp-1 text-[9px] opacity-80">{cell.evidence[0] ?? 'No evidence yet'}</div>
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {compSummary.weakest ? (
          <p className="mt-2.5 text-[10px] text-sd-sec-mid">
            Lowest assessed domain: <span className="font-semibold text-sd-sevhigh">{compSummary.weakest.skill}</span> ({LEVEL_LABELS[compSummary.weakest.level] ?? compSummary.weakest.level}).
          </p>
        ) : (
          <p className="mt-2.5 text-[10px] text-sd-sec-dim">
            Evidence is drawn strictly from completed lessons, passed labs (≥70), live triage verdicts, closed incidents, hunts, and graded Training Lab attempts.
          </p>
        )}
      </Panel>

      {/* v30: Daily Challenge Streak + collapsible Cohort Leaderboard */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel
          title={<span className="flex items-center gap-2"><Calendar className="h-4 w-4 text-sd-sevhigh" /> Daily challenge streak</span>}
          right={daily ? <span className="font-mono text-[10px] text-sd-sec-dim">Day #{daily.spec.dayNumber} · {daily.spec.date}</span> : null}
        >
          {dailyError ? (
            <p className="text-[11px] text-sd-sec-mid">{dailyError}</p>
          ) : !daily ? (
            <p className="text-[11px] text-sd-sec-dim">Loading today&apos;s challenge…</p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-sd-line bg-sd-surface/50 p-2">
                  <div className="font-mono text-xl font-bold text-sd-ink">{daily.streak}</div>
                  <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">current streak</div>
                </div>
                <div className="rounded-lg border border-sd-line bg-sd-surface/50 p-2">
                  <div className="font-mono text-xl font-bold text-sd-ink">{daily.best}</div>
                  <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">best streak</div>
                </div>
                <div className="rounded-lg border border-sd-line bg-sd-surface/50 p-2">
                  <div className={cn('font-mono text-xl font-bold', daily.today ? 'text-sd-mint-text' : 'text-sd-sevhigh')}>
                    {daily.today ? `${daily.today.pct}%` : 'Open'}
                  </div>
                  <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">today</div>
                </div>
              </div>
              <div className="rounded-lg border border-sd-line bg-sd-base/40 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase text-sd-sec-dim">
                      <span>{daily.spec.level}</span>
                      <span>·</span>
                      <span>{daily.spec.mode}</span>
                      <span>·</span>
                      <span>{daily.spec.kind}</span>
                    </div>
                    <div className="mt-0.5 text-[12px] font-bold text-sd-ink">{daily.spec.title}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 border-sd-cobalt/40 bg-sd-surface text-[10.5px] text-sd-cobalt-text hover:border-sd-cobalt/70"
                    onClick={() => {
                      setTrainingPreset({
                        level: daily.spec.level,
                        mode: daily.spec.mode,
                        categories: [],
                        difficulty: daily.spec.level === 'L3' ? 'advanced' : daily.spec.level === 'L2' ? 'intermediate' : 'standard',
                        length: daily.spec.length,
                        skills: [],
                        templateKey: daily.spec.key,
                        daily: daily.spec.date,
                      })
                      setView('training')
                    }}
                  >
                    {daily.today ? 'Review in Lab' : 'Launch daily'} <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
                <p className="mt-1 text-[10.5px] leading-snug text-sd-sec-mid">{daily.spec.blurb}</p>
              </div>
              {daily.history.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {daily.history.map((r) => (
                    <span
                      key={r.date}
                      title={`${r.date}: ${r.pct}% (${r.score}/${r.maxScore})`}
                      className={cn(
                        'rounded border px-2 py-0.5 font-mono text-[9.5px]',
                        r.pct >= 75
                          ? 'border-sd-mint/30 bg-sd-mint/10 text-sd-mint-text'
                          : r.pct >= 50
                            ? 'border-sd-sevhigh-btn/35 bg-sd-sevhigh-btn/10 text-sd-sevhigh'
                            : 'border-sd-sevcrit-btn-soft/35 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
                      )}
                    >
                      {r.date.slice(5)} · {r.pct}%
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] text-sd-sec-dim">No daily runs completed yet — launch today&apos;s scenario to start your streak.</p>
              )}
            </div>
          )}
        </Panel>

        <Panel
          title={<span className="flex items-center gap-2"><Users className="h-4 w-4 text-sd-cobalt-deep" /> Cohort leaderboard</span>}
          right={
            <button
              type="button"
              onClick={() => void toggleLeaderboard()}
              className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface px-2 py-1 text-[10px] font-medium text-sd-sec transition-colors hover:border-sd-cobalt/50 hover:text-sd-cobalt-text"
            >
              {boardOpen ? 'Hide' : 'Compare'}
              <ChevronDown className={cn('h-3 w-3 transition-transform', boardOpen && 'rotate-180')} />
            </button>
          }
        >
          {!boardOpen ? (
            <p className="text-[11px] leading-relaxed text-sd-sec-mid">
              Opt-in calibration benchmark comparing your real graded metrics (skills, triage accuracy, passed exams, streak) against fixed SOC cohort personas.
            </p>
          ) : boardLoading ? (
            <p className="text-[11px] text-sd-sec-dim">Loading cohort leaderboard…</p>
          ) : boardError ? (
            <p className="text-[11px] text-sd-sevcrit">{boardError}</p>
          ) : board ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-sd-sec-mid">
                <span>Rank <span className="font-mono font-bold text-sd-ink">#{board.rank}</span> of {board.rows.length}</span>
                <span>{board.nextUp ? `Next rung: ${board.nextUp.name} (${board.nextUp.score})` : 'Top of calibration cohort'}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] border-collapse text-left text-[10.5px]">
                  <thead>
                    <tr className="border-b border-sd-line font-mono text-[9px] uppercase tracking-wider text-sd-sec-dim">
                      <th className="py-1.5 pr-2 font-medium">Analyst</th>
                      <th className="px-2 py-1.5 font-medium">Score</th>
                      <th className="px-2 py-1.5 font-medium">Skill</th>
                      <th className="px-2 py-1.5 font-medium">Triage</th>
                      <th className="px-2 py-1.5 font-medium">Exams</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sd-line-soft">
                    {board.rows.map((row) => (
                      <tr key={row.name} className={row.kind === 'you' ? 'bg-sd-cobalt/10 font-semibold text-sd-ink' : 'text-sd-sec'}>
                        <td className="py-1.5 pr-2">
                          <div>{row.name}</div>
                          <div className="font-mono text-[9px] font-normal text-sd-sec-dim">{row.level} · {row.xp} XP</div>
                        </td>
                        <td className="px-2 py-1.5 font-mono">{row.score}</td>
                        <td className="px-2 py-1.5 font-mono">{row.skillAvg != null ? `${row.skillAvg}%` : '—'}</td>
                        <td className="px-2 py-1.5 font-mono">{row.triageAccuracy != null ? `${row.triageAccuracy}%` : '—'}</td>
                        <td className="px-2 py-1.5 font-mono">{row.examsPassed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[9.5px] leading-relaxed text-sd-sec-dim">
                Benchmark personas are static calibration tiers (not other live accounts). Your row uses only your graded platform record.
              </p>
            </div>
          ) : null}
        </Panel>
      </div>

      {/* drill error banner when ATT&CK gap launch fails */}
      {drillError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2.5 rounded-lg border border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 px-3.5 py-2.5 text-[11.5px] text-sd-sevcrit"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{drillError}</span>
          <button
            type="button"
            onClick={() => setDrillError(null)}
            className="rounded px-1.5 py-0.5 font-mono text-[10px] hover:bg-sd-sevcrit-btn-soft/20"
            aria-label="Dismiss drill error"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* v30 + BATCH 7: calibration + ATT&CK coverage — wire-gated (honest failure + retry) */}
      {insights ? (
        <div className="grid gap-3 lg:grid-cols-3">
          <CalibrationPanel cal={insights.calibration} />
          <AttackMapPanel map={insights.attackMap} onDrill={(k) => void drillTemplate(k)} drilling={drilling} />
        </div>
      ) : wireFailed(insightsWire) ? (
        <Panel title="Calibration + ATT&CK coverage">
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-sd-sec-mid" data-insights-wire-error>
            <WifiOff className="h-4 w-4 text-sd-sevcrit" />
            <span>
              The insight panels did not load — <span className="text-sd-sec-strong">{insightsWire.error}</span>.
              Automatic retries are running; you can also retry now.
            </span>
            <Button size="sm" variant="outline" className="ml-auto h-7 gap-1 text-[10px]" onClick={insightsWire.retry}>
              <RefreshCw className="h-3 w-3" /> Retry now
            </Button>
          </div>
        </Panel>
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
            { ok: certsEarned > 0, text: 'Earned a certification' },
            { ok: bag.huntsClosed >= 1, text: 'Filed a threat hunt report with a documented outcome' },
            { ok: progress.achievements.length >= 3, text: 'Unlocked 3+ achievements' },
          ].map((c) => (
            <div key={c.text} className={cn('flex items-center gap-2 rounded border px-2.5 py-2 text-[11px]', c.ok ? 'border-sd-mint/25 bg-sd-mint/5 text-sd-mint-text' : 'border-sd-line bg-sd-surface/40 text-sd-sec-mid')}>
              {c.ok ? <ShieldCheck className="h-3.5 w-3.5 shrink-0" /> : <Shield className="h-3.5 w-3.5 shrink-0 opacity-50" />}
              {c.text}
            </div>
          ))}
        </div>
        <p className="mt-2.5 text-[10px] leading-relaxed text-sd-sec-dim">
          Interview gold: pick one attack chain you handled (e.g. phishing → malware → C2), and narrate what fired, what you verified, how you correlated, and when you escalated. Concrete beats theoretical.
        </p>
      </Panel>

      {/* v13 — training-lab performance */}
      <Panel title="Training Lab performance" right={<span className="text-[10px] text-sd-sec-dim">graded decision scripts · server-side scoring</span>}>
        {!tProfile || tProfile.attempts === 0 ? (
          <div className="flex items-center gap-2 text-[11px] text-sd-sec-mid">
            <Dumbbell className="h-4 w-4 text-sd-mint" />
            No Training Lab attempts yet — open the Training Lab and run a scored scenario to build your skill profile.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="text-sd-sec">Skill-by-skill accuracy ({tProfile.attempts} graded scenario{tProfile.attempts === 1 ? '' : 's'})</span>
                <span className="font-mono text-sd-sec-mid">avg {tProfile.avgPct}%</span>
              </div>
              <div className="space-y-2">
                {TRAINING_SKILLS.map((s) => {
                  const v = tProfile.skills[s.id]
                  const pct = v?.pct ?? 0
                  return (
                    <div key={s.id}>
                      <div className="mb-0.5 flex justify-between text-[10px]">
                        <span className="text-sd-sec">{skillName(s.id)}</span>
                        <span className={cn('font-mono', pct >= 75 ? 'text-sd-mint' : pct >= 50 ? 'text-sd-sevhigh' : pct > 0 ? 'text-sd-sevcrit' : 'text-sd-sec-dim')}>
                          {v ? `${pct}% (${v.got}/${v.max})` : 'not graded yet'}
                        </span>
                      </div>
                      <Progress value={pct} className="h-1.5 bg-sd-line" />
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Level readiness (competency thresholds)</div>
                <div className="space-y-1.5">
                  {tReadiness.map((r) => (
                    <div key={r.level} className={cn('rounded border px-2.5 py-1.5', r.ready ? 'border-sd-mint/30 bg-sd-mint/5' : 'border-sd-line bg-sd-surface/50')}>
                      <div className="flex items-center gap-2 text-[11px] font-semibold">
                        <GraduationCap className={cn('h-3.5 w-3.5', r.ready ? 'text-sd-mint' : 'text-sd-sec-dim')} />
                        <span className="font-mono">{r.level}</span>
                        {r.ready ? <span className="text-sd-mint">READY</span> : <span className="text-sd-sec-mid">in progress — {r.lines.filter((x) => !x.met).length} criteria open</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Recent graded scenarios</div>
                <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                  {tHistory.slice(0, 6).map((h) => (
                    <div key={h.id} className="flex items-center gap-2 rounded border border-sd-line/70 bg-sd-surface/60 px-2 py-1">
                      <span className="rounded bg-sd-line px-1 font-mono text-[9px] font-bold text-sd-sec-strong">{h.level}</span>
                      <span className="min-w-0 flex-1 truncate text-[10px] text-sd-sec">{h.title}</span>
                      <span className={cn('font-mono text-[10px] font-bold', h.pct >= 80 ? 'text-sd-mint' : h.pct >= 50 ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>{h.pct}%</span>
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
                  has ? 'border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/5' : 'border-sd-line bg-sd-surface/40 opacity-60',
                )}
              >
                <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', has ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-line text-sd-sec-dim')}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className={cn('truncate text-[11px] font-bold', has ? 'text-sd-sevhigh-text' : 'text-sd-sec-mid')}>{a.title}</div>
                  <div className="truncate text-[9px] text-sd-sec-dim">{a.desc}</div>
                </div>
              </div>
            )
          })}
        </div>
      </Panel>

      {/* platform info + reset */}
      <Panel title="About this platform">
        <div className="space-y-2 text-[11px] leading-relaxed text-sd-sec-mid">
          <p>
            <span className="font-semibold text-sd-sec-strong">Architecture:</span> a full-stack simulation — Next.js 16 (App Router) + TypeScript UI, Tailwind CSS 4 + shadcn/ui components, Zustand state management, a Node/socket.io detection-engine microservice streaming real-time telemetry, Prisma (PostgreSQL / SQLite) persistence for your career record, Recharts analytics, and REST API routes acting as the SOC platform backend.
          </p>
          <p>
            <span className="font-semibold text-sd-sec-strong">The learning model:</span> alerts arrive continuously (like a real SOC queue), you triage with the real taxonomy (TP / FP / Benign-TP), escalate with judgment, command incidents through the NIST 800-61 lifecycle, prioritize vulnerabilities with CVSS+EPSS+KEV, execute and amend playbooks, and query everything through the SIEM terminal. Scoring rewards accuracy, documentation, and correct escalation judgment — the exact behaviors Tier 1/2 interviews test.
          </p>
          <p>
            <span className="font-semibold text-sd-sec-strong">Languages across the trade</span> are covered in the Academy&apos;s tooling module: Splunk SPL, Microsoft KQL, SQL, Python (pandas log analysis, beacon detection), PowerShell/Bash for DFIR, plus where Java, C#/.NET and Go live in security engineering careers.
          </p>
        </div>
        <div className="mt-3 flex items-center gap-2 border-t border-sd-line pt-3">
          {!confirmReset ? (
            <Button size="sm" variant="outline" className="h-8 gap-1.5 border-sd-line-soft bg-sd-surface text-xs text-sd-sec hover:border-sd-sevcrit-btn-soft/50 hover:text-sd-sevcrit" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset career progress
            </Button>
          ) : (
            <>
              <span className="text-[11px] text-sd-sec">Wipe XP, achievements, lessons and playbook amendments?</span>
              <Button size="sm" variant="destructive" className="h-8 text-xs" onClick={() => { void resetProgress(); setConfirmReset(false) }}>Yes, reset</Button>
              <Button size="sm" variant="outline" className="h-8 border-sd-line-soft bg-sd-surface text-xs" onClick={() => setConfirmReset(false)}>Cancel</Button>
            </>
          )}
        </div>
      </Panel>
    </div>
  )
}
