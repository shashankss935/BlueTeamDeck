'use client'

// ============================================================
// SOC Simulator — Career Progress report
// ============================================================

import { useEffect, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { ACHIEVEMENTS, levelFor } from '@/lib/soc/academy'
import { SOC_EXAMS, examKey, isExamPassed } from '@/lib/soc/academy-exams'
import { Panel } from './bits'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  Trophy, TrendingUp, RotateCcw, Award, Target, Brain, Flame,
  BookOpen, Wrench, Siren, Radar, Crosshair, Network, Lock, Shield, ShieldCheck,
  GraduationCap, Dumbbell, Star, Route,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AttemptSummary, LevelReadiness, SkillId } from '@/lib/soc/training/types'
import { SKILLS as TRAINING_SKILLS, skillName } from '@/lib/soc/training/types'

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
  route: Route,
}

const SKILLS = [
  { id: 'triage', label: 'Alert Triage', icon: Radar, test: (p: { totalTriages: number; correctTriages: number }) => p.totalTriages > 0 ? (p.correctTriages / Math.max(1, p.totalTriages)) * Math.min(1, p.totalTriages / 15) : 0 },
  { id: 'escalation', label: 'Escalation Judgment', icon: Siren, test: (p: { escalations: number }) => Math.min(1, p.escalations / 8) },
  { id: 'ir', label: 'Incident Response', icon: Lock, test: (p: { incidentsClosed: number }) => Math.min(1, p.incidentsClosed / 3) },
  { id: 'playbooks', label: 'Process & Playbooks', icon: BookOpen, test: (p: { playbooksUsed: number }) => Math.min(1, p.playbooksUsed / 4) },
]

export function CareerView() {
  const { progress, metrics, alerts, resetProgress } = useSoc()
  const [confirmReset, setConfirmReset] = useState(false)
  // v13: training-lab skill profile, readiness and attempt history
  const [tProfile, setTProfile] = useState<TrainingProfile | null>(null)
  const [tReadiness, setTReadiness] = useState<LevelReadiness[]>([])
  const [tHistory, setTHistory] = useState<AttemptSummary[]>([])

  useEffect(() => {
    fetch('/api/soc/training?view=readiness', { cache: 'no-store' }).then((r) => r.json() as Promise<{ readiness: LevelReadiness[] }>).then((r) => setTReadiness(r.readiness ?? [])).catch(() => setTReadiness([]))
    fetch('/api/soc/training?view=history', { cache: 'no-store' }).then((r) => r.json() as Promise<{ history: AttemptSummary[] }>).then((r) => setTHistory(r.history ?? [])).catch(() => setTHistory([]))
    fetch('/api/soc/training?view=history&limit=100', { cache: 'no-store' }).catch(() => null)
    // skill profile comes embedded in readiness-adjacent endpoint — reuse recommend view
    fetch('/api/soc/training?view=profile', { cache: 'no-store' }).then((r) => r.json() as Promise<TrainingProfile>).then((p) => setTProfile(p)).catch(() => setTProfile(null))
  }, [])

  if (!progress) return null
  const level = levelFor(progress.xp)
  const unlocked = new Set(progress.achievements.map((a) => a.id))

  // practical skills observed from the session
  const seenTypes = new Set(alerts.map((a) => a.type))
  const practical = [
    { label: 'Alert scenarios observed', value: `${seenTypes.size}/28`, pct: Math.min(1, seenTypes.size / 28), hint: 'Different detection types you have actually worked' },
    { label: 'Attack chains handled', value: `${new Set(alerts.filter((a) => a.chainId).map((a) => a.chainId)).size}`, pct: Math.min(1, new Set(alerts.filter((a) => a.chainId).map((a) => a.chainId)).size / 5), hint: 'Correlated multi-stage campaigns seen through' },
    { label: 'Intel pivots available', value: `${alerts.filter((a) => a.enrichment.intelHits.some((h) => !h.verdict.includes('no hits') && !h.verdict.includes('clean'))).length} enriched`, pct: 1, hint: 'Alerts with real intel context to practice pivoting' },
  ]

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
          <TrendingUp className="h-5 w-5 text-amber-400" /> Career Progress
        </h1>
        <p className="text-xs text-zinc-500">Your analyst development record — XP, rank, achievements and the skill matrix hiring managers ask about. Progress persists in the database across sessions.</p>
      </div>

      {/* rank card */}
      <div className="rounded-lg border border-amber-500/25 bg-gradient-to-br from-amber-500/10 via-zinc-900/40 to-zinc-900/40 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-500/70">Current rank</div>
            <div className="mt-0.5 text-2xl font-bold text-amber-300">{level.name}</div>
            <div className="text-xs text-zinc-400">{level.role}</div>
          </div>
          <div className="text-right">
            <div className="font-mono text-3xl font-bold text-zinc-100">{progress.xp}<span className="text-sm text-zinc-500"> XP</span></div>
            <div className="mt-0.5 text-[11px] text-zinc-500">
              {level.next ? `${level.next.min - progress.xp} XP → ${level.next.name} (${level.next.role})` : 'Maximum rank — Architect'}
            </div>
          </div>
        </div>
        <div className="mt-3">
          <Progress value={level.next ? ((progress.xp - level.min) / (level.next.min - level.min)) * 100 : 100} className="h-2 bg-zinc-800" />
          <div className="mt-1.5 flex justify-between text-[10px] text-zinc-600">
            <span>{level.min} XP</span>
            {level.next ? <span>{level.next.min} XP</span> : <span>∞</span>}
          </div>
        </div>
      </div>

      {/* stats grid */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'Triage accuracy', value: `${metrics?.accuracy ?? 0}%`, sub: `${progress.correctTriages}/${progress.totalTriages} correct` },
          { label: 'Best streak', value: progress.bestStreak, sub: 'consecutive correct' },
          { label: 'Escalations', value: progress.escalations, sub: 'tier transfers made' },
          { label: 'Incidents closed', value: progress.incidentsClosed, sub: 'full NIST lifecycle' },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">{s.label}</div>
            <div className="mt-1 font-mono text-2xl font-bold text-zinc-100">{s.value}</div>
            <div className="text-[10px] text-zinc-600">{s.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {/* skill matrix */}
        <Panel title="Skill matrix" right={<span className="text-[10px] text-zinc-600">computed from your actions</span>}>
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
            <div className="border-t border-zinc-800 pt-2">
              {practical.map((p) => (
                <div key={p.label} className="flex items-center justify-between py-1 text-[11px]">
                  <span className="text-zinc-500" title={p.hint}>{p.label}</span>
                  <span className="font-mono text-zinc-300">{p.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        {/* job readiness checklist */}
        <Panel title="Job-readiness checklist (interview talking points)">
          <div className="space-y-1.5">
            {[
              { ok: progress.totalTriages >= 20, text: 'Triaged 20+ alerts with documented dispositions' },
              { ok: progress.correctTriages >= 15, text: 'Demonstrated classification accuracy (15+ correct)' },
              { ok: progress.escalations >= 3, text: 'Practiced escalation judgment with handoffs' },
              { ok: progress.incidentsClosed >= 1, text: 'Drove an incident through the full NIST lifecycle' },
              { ok: progress.playbooksUsed >= 1, text: 'Executed and amended operational playbooks' },
              { ok: (progress.lessonsDone?.length ?? 0) >= 5, text: 'Completed Academy coursework (5+ lessons)' },
              { ok: SOC_EXAMS.some((e) => isExamPassed(e, (progress.quizScores ?? {})[examKey(e)])), text: 'Earned a certification (Easy / Medium / Hard exam)' },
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
      </div>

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
