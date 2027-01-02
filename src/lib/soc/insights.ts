// ============================================================
// CyberRange SOC — v30 insight engines
// The personal-progress data layer behind three Career features:
//   • ATT&CK coverage  (#12) — techniqueLog on the profile
//   • Calibration      (#10) — confidence-vs-outcome log
//   • Daily Challenge  (#5)  — day-number epoch math (shared
//     with daily.ts so lib, engine and route agree on "Daily #N")
// All writes are best-effort: insight logging must never block
// or fail a training completion or a triage classification.
// ============================================================

import { db } from '@/lib/db'

/* ---------------- daily epoch ---------------- */

/** The first day a Daily Challenge existed (v30 ship date). */
export const DAILY_EPOCH = '2026-11-06'

const DAY_MS = 86_400_000

/** Local YYYY-MM-DD for a Date (the analyst's "today"). */
export function localDateStr(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** "Daily #N" — 1-based count of days since the epoch (UTC boundaries of the
 *  date strings; robust to timezone because both sides are local dates). */
export function dayNumberOf(dateStr: string): number {
  const base = Date.parse(`${DAILY_EPOCH}T00:00:00Z`)
  const cur = Date.parse(`${dateStr}T00:00:00Z`)
  if (!Number.isFinite(base) || !Number.isFinite(cur)) return 1
  return Math.max(1, Math.round((cur - base) / DAY_MS) + 1)
}

/* ---------------- technique coverage (#12) ---------------- */

export type TechniqueLog = Record<string, number>

const TECHNIQUE_CAP = 200 // distinct techniques can't exceed the catalog anyway

function profileRowId(userId?: string): string {
  return userId ? `user:${userId}` : 'singleton'
}

export async function readTechniqueLog(userId?: string): Promise<TechniqueLog> {
  const p = await db.analystProfile.findUnique({ where: { id: profileRowId(userId) } }).catch(() => null)
  if (!p?.techniqueLog) return {}
  try { return JSON.parse(p.techniqueLog) as TechniqueLog } catch { return {} }
}

/** Increment the count for one MITRE technique (classified alerts + completed
 *  scenarios). Fire-and-forget safe. */
export async function recordTechnique(mitreId: string, userId?: string): Promise<void> {
  if (!mitreId) return
  try {
    const id = profileRowId(userId)
    const log = await readTechniqueLog(userId)
    log[mitreId] = (log[mitreId] ?? 0) + 1
    const keys = Object.keys(log)
    if (keys.length > TECHNIQUE_CAP) delete log[keys[0]] // never in practice
    const techniqueLog = JSON.stringify(log)
    await db.analystProfile.upsert({
      where: { id },
      create: { id, techniqueLog },
      update: { techniqueLog },
    })
  } catch (e) {
    console.error('[insights] technique log update failed', e)
  }
}

/* ---------------- calibration (#10) ---------------- */

export interface CalibrationEntry {
  t: string          // ISO timestamp of the classification
  category: string   // alert category (per-category overconfidence)
  technique: string  // MITRE technique id
  correct: boolean   // disposition matched ground truth
  confidence: number // analyst's pre-disposition confidence, 50-100
}

const CALIBRATION_CAP = 300 // rolling window — old entries drop off

export async function readCalibrationLog(userId?: string): Promise<CalibrationEntry[]> {
  const p = await db.analystProfile.findUnique({ where: { id: profileRowId(userId) } }).catch(() => null)
  if (!p?.calibrationLog) return []
  try { return JSON.parse(p.calibrationLog) as CalibrationEntry[] } catch { return [] }
}

/** Append one classification outcome with the analyst's stated confidence. */
export async function recordCalibration(entry: CalibrationEntry, userId?: string): Promise<void> {
  try {
    const id = profileRowId(userId)
    const log = await readCalibrationLog(userId)
    log.push(entry)
    if (log.length > CALIBRATION_CAP) log.splice(0, log.length - CALIBRATION_CAP)
    const calibrationLog = JSON.stringify(log)
    await db.analystProfile.upsert({
      where: { id },
      create: { id, calibrationLog },
      update: { calibrationLog },
    })
  } catch (e) {
    console.error('[insights] calibration log update failed', e)
  }
}

export interface CalibrationBand {
  label: string
  n: number
  conf: number  // mean stated confidence, 0-100
  acc: number   // actual accuracy in this band, 0-100
}

export interface CalibrationReport {
  n: number
  accuracy: number       // 0-100
  meanConfidence: number // 0-100
  /** meanConfidence − accuracy. Positive = overconfident. */
  bias: number
  /** Mean (confidence/100 − correct)² — proper scoring rule, lower is better. */
  brier: number
  bands: CalibrationBand[]
  byCategory: Array<{ category: string; n: number; bias: number; acc: number; conf: number }>
}

const BANDS: Array<{ label: string; lo: number; hi: number }> = [
  { label: '50-59', lo: 50, hi: 60 },
  { label: '60-69', lo: 60, hi: 70 },
  { label: '70-79', lo: 70, hi: 80 },
  { label: '80-89', lo: 80, hi: 90 },
  { label: '90-100', lo: 90, hi: 101 },
]

/** Pure computation over the log — unit-tested directly. */
export function computeCalibration(entries: CalibrationEntry[]): CalibrationReport {
  const n = entries.length
  if (!n) {
    return { n: 0, accuracy: 0, meanConfidence: 0, bias: 0, brier: 0, bands: [], byCategory: [] }
  }
  const conf = entries.reduce((s, e) => s + clampConf(e.confidence), 0) / n
  const acc = (entries.reduce((s, e) => s + (e.correct ? 1 : 0), 0) / n) * 100
  const brier = entries.reduce((s, e) => s + (clampConf(e.confidence) / 100 - (e.correct ? 1 : 0)) ** 2, 0) / n

  const bands: CalibrationBand[] = BANDS.map((b) => {
    const inBand = entries.filter((e) => clampConf(e.confidence) >= b.lo && clampConf(e.confidence) < b.hi)
    return {
      label: b.label,
      n: inBand.length,
      conf: inBand.length ? inBand.reduce((s, e) => s + clampConf(e.confidence), 0) / inBand.length : 0,
      acc: inBand.length ? (inBand.reduce((s, e) => s + (e.correct ? 1 : 0), 0) / inBand.length) * 100 : 0,
    }
  })

  const byCat = new Map<string, CalibrationEntry[]>()
  for (const e of entries) {
    const arr = byCat.get(e.category) ?? []
    arr.push(e)
    byCat.set(e.category, arr)
  }
  const byCategory = [...byCat.entries()]
    .map(([category, arr]) => {
      const c = arr.reduce((s, e) => s + clampConf(e.confidence), 0) / arr.length
      const a = (arr.reduce((s, e) => s + (e.correct ? 1 : 0), 0) / arr.length) * 100
      return { category, n: arr.length, conf: c, acc: a, bias: Math.round(c - a) }
    })
    .sort((a, b) => b.n - a.n)
    .slice(0, 6)

  return {
    n,
    accuracy: Math.round(acc),
    meanConfidence: Math.round(conf),
    bias: Math.round(conf - acc),
    brier: Math.round(brier * 1000) / 1000,
    bands,
    byCategory,
  }
}

function clampConf(c: number): number {
  if (!Number.isFinite(c)) return 75
  return Math.max(50, Math.min(100, Math.round(c)))
}

export async function calibrationReport(userId?: string): Promise<CalibrationReport> {
  return computeCalibration(await readCalibrationLog(userId))
}
