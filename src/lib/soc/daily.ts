// ============================================================
// BlueTeamDeck SOC — v30 #5: Daily Challenge
// One curated scenario per calendar day. The pick is seeded
// from the date string, so everyone who opens the site on the
// same day gets the SAME scenario (same template, same tier,
// same mode) — the Wordle mechanic applied to SOC training.
// Streaks count consecutive completed days (yesterday-completed
// grace, Duolingo-style: today still counts until midnight).
// ============================================================

import { ALERT_TEMPLATES, CHAINS } from '@/lib/soc/shared/templates'
import { LEVEL_FIT } from '@/lib/soc/shared/level-fit'
import { CHAIN_FIT } from '@/lib/soc/training/engine'
import type { AnalystLevel, LearningMode, ScenarioLength, TrainingSelection } from '@/lib/soc/training/types'
import { dayNumberOf } from '@/lib/soc/insights'

/** mulberry32 — same tiny PRNG the exam balancer uses, locally inlined so
 *  this lib stays dependency-free for unit tests. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function dateSeed(dateStr: string): number {
  let h = 2166136261
  for (const c of dateStr) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Curated pool: the scenarios that make the best 10-20 minute daily dose —
 *  chains for campaign thinking, singles for sharp judgment. Every entry is
 *  validated against the real catalog in tests (key exists, level fits, mode
 *  allowed, length allowed). */
const DAILY_POOL: Array<{ key: string; level: AnalystLevel; mode: LearningMode; length: ScenarioLength }> = [
  // multi-stage campaigns (ir)
  { key: 'phish-to-c2', level: 'L2', mode: 'ir', length: 'full' },
  { key: 'ransomware-kill-chain', level: 'L2', mode: 'ir', length: 'full' },
  { key: 'identity-abuse', level: 'L2', mode: 'ir', length: 'full' },
  { key: 'recon-to-breach', level: 'L2', mode: 'ir', length: 'full' },
  { key: 'cloud-takeover', level: 'L3', mode: 'ir', length: 'full' },
  // hunting days (L3)
  { key: 'c2-beacon', level: 'L3', mode: 'hunt', length: 'standard' },
  { key: 'dns-tunneling', level: 'L3', mode: 'hunt', length: 'standard' },
  { key: 'kerberoasting', level: 'L3', mode: 'hunt', length: 'standard' },
  // sharp L1/L2 judgment days
  { key: 'impossible-travel', level: 'L1', mode: 'guided', length: 'standard' },
  { key: 'bec', level: 'L1', mode: 'guided', length: 'standard' },
  { key: 'ransomware', level: 'L2', mode: 'independent', length: 'standard' },
  { key: 'insider-privilege', level: 'L2', mode: 'independent', length: 'standard' },
  { key: 'mfa-fatigue', level: 'L2', mode: 'shift', length: 'standard' },
  { key: 'oauth-abuse', level: 'L2', mode: 'independent', length: 'standard' },
]

export interface DailySpec {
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

function titleFor(key: string, kind: 'single' | 'chain'): string {
  if (kind === 'chain') {
    const c = CHAINS.find((x) => x.key === key)
    return c ? `Campaign: ${c.label}` : key
  }
  const t = ALERT_TEMPLATES.find((x) => x.key === key)
  return t ? t.gen().title : key
}

/** The daily scenario for a date — deterministic across processes/restarts. */
export function dailySpec(dateStr: string): DailySpec {
  const rng = mulberry32(dateSeed(dateStr))
  const entry = DAILY_POOL[Math.floor(rng() * DAILY_POOL.length)]!
  const kind: 'single' | 'chain' = CHAINS.some((c) => c.key === entry.key) ? 'chain' : 'single'
  const title = titleFor(entry.key, kind)
  const blurb = kind === 'chain'
    ? 'A multi-stage campaign — correlate the stages, scope the blast radius, contain with proportion.'
    : 'A single sharp judgment call — read the evidence end to end before you disposition.'
  return {
    date: dateStr,
    dayNumber: dayNumberOf(dateStr),
    key: entry.key,
    kind,
    title,
    blurb,
    level: entry.level,
    mode: entry.mode,
    length: entry.length,
  }
}

/** The launch payload for the training API (pinned scenario + daily flag). */
export function dailySelection(spec: DailySpec): TrainingSelection {
  return {
    level: spec.level,
    mode: spec.mode,
    categories: [],
    difficulty: spec.level === 'L3' ? 'advanced' : spec.level === 'L2' ? 'intermediate' : 'standard',
    length: spec.length,
    skills: [],
    templateKey: spec.key,
    daily: spec.date,
  }
}

/* ---------------- streaks ---------------- */

export interface DailyRunLite {
  date: string
  pct: number
  score: number
  maxScore: number
  hintsUsed: number
  durationSec: number
  scenarioKey: string
  level: string
  mode: string
  dayNumber: number
}

function shiftDate(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00`) // noon anchor — DST-safe
  d.setDate(d.getDate() + days)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

/** Consecutive completed days ending today (or yesterday — today still counts
 *  as "in progress" until completed, the streak dies only after a full missed
 *  day). Pure — unit-tested. */
export function streakOf(runs: DailyRunLite[], today: string): number {
  const done = new Set(runs.map((r) => r.date))
  if (!done.size) return 0
  let streak = 0
  let cursor = done.has(today) ? today : shiftDate(today, -1)
  if (!done.has(cursor)) return 0
  while (done.has(cursor)) {
    streak += 1
    cursor = shiftDate(cursor, -1)
  }
  return streak
}

/** Best historical streak (for the record line on the card). */
export function bestStreakOf(runs: DailyRunLite[]): number {
  const dates = [...new Set(runs.map((r) => r.date))].sort()
  let best = 0, run = 0, prev: string | null = null
  for (const d of dates) {
    run = prev && shiftDate(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/* ---------------- share card ---------------- */

function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function medalOf(pct: number): string {
  return pct >= 90 ? '🥇' : pct >= 75 ? '🥈' : pct >= 60 ? '🥉' : '🎯'
}

/** The copyable result card (plain text + emoji — paste-anywhere safe). */
export function shareText(spec: DailySpec, run: DailyRunLite, streak: number): string {
  const modeLabel = spec.mode === 'ir' ? 'Incident Response' : spec.mode === 'hunt' ? 'Threat Hunt' : spec.mode === 'shift' ? 'Shift Triage' : spec.mode === 'independent' ? 'Independent' : 'Guided'
  return [
    `${medalOf(run.pct)} BlueTeamDeck Daily #${spec.dayNumber}`,
    `${spec.title} · ${spec.level} ${modeLabel}`,
    `${run.pct}% · ${run.hintsUsed} hint${run.hintsUsed === 1 ? '' : 's'} · ${fmtClock(run.durationSec)}`,
    streak > 1 ? `🔥 ${streak}-day streak` : 'Day 1 — streak started',
  ].join('\n')
}

/** Guard used by tests: every pool entry must be startable as specified. */
export function poolValid(): Array<{ key: string; problem: string }> {
  const problems: Array<{ key: string; problem: string }> = []
  for (const e of DAILY_POOL) {
    const isChain = CHAINS.some((c) => c.key === e.key)
    if (isChain) {
      const c = CHAINS.find((x) => x.key === e.key)!
      const fit = CHAIN_FIT[e.key] ?? ['L2', 'L3']
      if (!fit.includes(e.level)) problems.push({ key: e.key, problem: `level ${e.level} not in chain fit ${fit.join('/')}` })
      if (!['ir', 'guided', 'independent', 'hunt'].includes(e.mode)) problems.push({ key: e.key, problem: `mode ${e.mode} not allowed for chains` })
      if (!['standard', 'full', 'extended'].includes(e.length)) problems.push({ key: e.key, problem: `length ${e.length} not allowed for chains` })
      void c
    } else {
      const t = ALERT_TEMPLATES.find((x) => x.key === e.key)
      if (!t) { problems.push({ key: e.key, problem: 'template not found' }); continue }
      const fit = LEVEL_FIT[e.key] ?? ['L1', 'L2', 'L3']
      if (!fit.includes(e.level)) problems.push({ key: e.key, problem: `level ${e.level} not in fit ${fit.join('/')}` })
      const lengths = t.severity === 'Critical' ? ['standard', 'full', 'extended'] : ['quick', 'standard', 'full']
      if (!lengths.includes(e.length)) problems.push({ key: e.key, problem: `length ${e.length} not allowed (${t.severity})` })
      if (e.level === 'L1' && (e.mode === 'ir' || e.mode === 'hunt' || e.mode === 'detection')) problems.push({ key: e.key, problem: `L1 cannot run mode ${e.mode}` })
    }
  }
  return problems
}
