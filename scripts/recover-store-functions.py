#!/usr/bin/env python3
"""Appends the recovered function bodies to src/lib/soc/store.ts (idempotent).

The 2026-12-09 recycles revert store.ts to an older commit while keeping the
newer route files (action/taskroom/metrics); this script re-appends the lost
exports, with logic recovered from .zcode-site/stage/.next/server/chunks.

Run from anywhere: python3 scripts/recover-store-functions.py
Idempotent: checks for the marker comment before appending.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
F = ROOT / "src" / "lib" / "soc" / "store.ts"
MARKER = "// ---------------- v63/v122 restored exports (sandbox-recycle recovery) ----------------"

FUNCTIONS = MARKER + """
// The 2026-12-09 sandbox recycle reverted store.ts mid-flight while the newer
// route files (action/taskroom/metrics) survived, so their imports dangled.
// The lost implementations were recovered from the compiled stage bundle
// (.zcode-site/stage/.next/server/chunks) and restored here verbatim-in-logic.

import {
  normalizeShiftConfig, summarize, SHIFT_PRESETS,
} from '@/lib/soc/timed-shift'

/** v122 — task-room progress probe: which of the 5 checkpoint questions the
 *  analyst has already banked (kcq:<lesson>:<n> quiz-score rows at 1), plus
 *  the live checkpoint score (lesson:<id>). Served by GET /api/soc/academy/taskroom. */
export async function taskRoomProgress(lessonId: string): Promise<{ credited: boolean[]; kcScore: number }> {
  await loadPersisted()
  const s = store()
  const credited: boolean[] = []
  for (let n = 0; n < LESSON_KC_QUESTIONS; n++) {
    credited.push((s.progress.quizScores[`kcq:${lessonId}:${n}`] ?? 0) >= 1)
  }
  return { credited, kcScore: s.progress.quizScores[`lesson:${lessonId}`] ?? 0 }
}

/** v63 — timed shift start: a bounded, server-side-clock training block with
 *  an optional severity-laddered SLA contract (see timed-shift.ts). */
export async function timedShiftStart(input: { minutes?: unknown; poolFocus?: unknown; slaEnabled?: unknown }): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const norm = normalizeShiftConfig(input)
  if (!norm.ok) return { ok: false, message: norm.error }
  if (s.timedShift) {
    const left = Math.max(0, new Date(s.timedShift.startedAt).getTime() + 60_000 * s.timedShift.config.minutes - Date.now())
    return { ok: false, message: `A timed shift is already running (${s.timedShift.config.minutes} min, ${Math.ceil(left / 60_000)} min left) — end it first.` }
  }
  s.timedShift = { config: norm.config, startedAt: new Date().toISOString(), pickups: {}, resolved: {} }
  sampleMetrics()
  const preset = SHIFT_PRESETS.find((p) => p.minutes === norm.config.minutes)
  return {
    ok: true, kind: 'good',
    message: `Timed shift started: ${norm.config.minutes} min${preset ? ` (${preset.label})` : ''}${norm.config.slaEnabled ? ' · SLA clock ON — pick-ups start severity-based timers' : ' · SLA clock off — depth mode'} · pool: ${norm.config.poolFocus.join(', ') || 'all'}. The clock runs server-side; work the queue.`,
  }
}

/** v63 — timed shift end: marks unresolved pick-ups as SLA misses when the
 *  ladder is armed, banks the summary, clears the window. */
export async function timedShiftEnd(): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  if (!s.timedShift) return { ok: false, message: 'No timed shift running.' }
  if (s.timedShift.config.slaEnabled) {
    for (const id of Object.keys(s.timedShift.pickups)) {
      if (!s.timedShift.resolved[id]) s.timedShift.resolved[id] = { at: Date.now(), withinSla: false }
    }
  }
  const summary = summarize(s.timedShift)
  const lines = s.timedShift.config.slaEnabled
    ? `${summary.pickups} pick-up(s), ${summary.resolved} resolved, ${summary.withinSla} within SLA (${summary.slaCompliancePct}% compliance)`
    : `${summary.pickups} pick-up(s), ${summary.resolved} resolved (SLA clock off)`
  s.timedShift = null
  sampleMetrics()
  await persistProfile()
  return { ok: true, kind: 'good', message: `Timed shift ended — ${lines}.`, summary }
}

/** v122 — test-out: complete a lesson's hands-off traversal by proving the
 *  checkpoint was passed at the pass mark (4/5) — practical mastery still
 *  requires the lab. Writes the test-out marker row so reloads keep it. */
export async function completeLessonTestedOut(lessonId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const kc = s.progress.quizScores[lessonKcKey(lessonId)] ?? 0
  if (kc < Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)) {
    return { ok: false, kind: 'bad', message: `Test Out requires passing the checkpoint first (${kc}/${LESSON_KC_QUESTIONS}).` }
  }
  if (!s.progress.lessonsDone.includes(lessonId)) {
    s.progress.lessonsDone.push(lessonId)
    await db.lessonProgress.create({ data: { id: lessonId } }).catch(() => {})
  }
  const marker = `test-out:${lessonId}`
  if (s.progress.quizScores[marker] == null) {
    s.progress.quizScores[marker] = 1
    await db.lessonProgress.upsert({
      where: { id: marker },
      create: { id: marker, quizScore: 1 },
      update: { quizScore: 1 },
    }).catch(() => {})
  }
  await checkScholarAchievements()
  await checkPathGraduate()
  await persistProfile()
  return { ok: true, kind: 'good', message: 'Tested out — checkpoint passed without the full traversal. Practical mastery still requires the hands-on assessment.' }
}

/** v122 — store-shape metrics for the platform metrics endpoint: counts by
 *  status / severity / tier / difficulty plus active chains and open cases. */
export async function storeMetrics(): Promise<{
  alertsTotal: number
  byStatus: Record<string, number>
  bySeverity: Record<string, number>
  byTier: Record<string, number>
  byDifficulty: Record<string, number>
  chainsActive: number
  incidentsOpen: number
}> {
  await loadPersisted()
  const s = store()
  const byStatus: Record<string, number> = {}
  const bySeverity: Record<string, number> = {}
  const byTier: Record<string, number> = {}
  const byDifficulty: Record<string, number> = {}
  const chains = new Set<string>()
  for (const id of s.alertOrder) {
    const a = s.alerts.get(id)
    if (!a) continue
    byStatus[a.status] = (byStatus[a.status] ?? 0) + 1
    bySeverity[a.severity] = (bySeverity[a.severity] ?? 0) + 1
    for (const tier of a.levels?.length ? a.levels : ['L1', 'L2', 'L3']) byTier[tier] = (byTier[tier] ?? 0) + 1
    const diff = a.difficulty === 'easy' || a.difficulty === 'hard' ? a.difficulty : 'medium'
    byDifficulty[diff] = (byDifficulty[diff] ?? 0) + 1
    if (a.chainId && a.status !== 'Resolved') chains.add(a.chainId)
  }
  return {
    alertsTotal: s.alertOrder.length,
    byStatus,
    bySeverity,
    byTier,
    byDifficulty,
    chainsActive: chains.size,
    incidentsOpen: s.incidents.filter((i) => i.status !== 'Closed').length,
  }
}
"""

# ---- v168 createManualIncident with carried evidence ----
CMI_OLD = """export async function createManualIncident(title: string, severity: Severity, alertIds: string[]): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75: background shift window — any work action arms it
  armShiftOnWork(s)
  const cleanTitle = (title ?? '').trim()
  if (cleanTitle.length < 5) return { ok: false, message: 'Give the incident a descriptive title (at least 5 characters)' }
  const validSev: Severity[] = ['Critical', 'High', 'Medium', 'Low', 'Info']
  if (!validSev.includes(severity)) return { ok: false, message: 'Invalid severity' }
  const related = (alertIds ?? []).filter((id) => s.alerts.has(id))
  const now = new Date().toISOString()
  const inc: Incident = {
    id: nextIncidentId(),
    title: cleanTitle,
    severity,
    status: 'Open',
    phaseIdx: 0,
    phases: freshPhases(),
    relatedAlerts: related,
    createdBy: 'you',
    createdAt: now,
    timeline: [
      { at: now, by: 'you', text: 'Incident opened manually by the analyst' },
      ...(related.length
        ? [{ at: now, by: 'system' as const, text: `Linked alerts: ${related.join(', ')}` }]
        : [{ at: now, by: 'system' as const, text: 'No alerts linked yet — link members from the triage queue or the entity graph' }]),
    ],
    lessons: '',
  }
  s.incidents.unshift(inc)
  s.progress.xp += 5
  touchLiveState()
  const out: ActionResult = { ok: true, kind: 'good', xpDelta: 5, incidents: s.incidents, message: `Incident ${inc.id} opened${related.length ? ` with ${related.length} linked alert${related.length === 1 ? '' : 's'}` : ''} (+5 XP). Run the NIST response phases in the Incidents module.` }
  await persistProfile()
  return out
}"""

CMI_NEW = """/** v168 (P4): manual case open with optional pinned evidence + handoff note
 *  carried from L1 triage into the L2 case room. */
export async function createManualIncident(
  title: string,
  severity: Severity,
  alertIds: string[],
  opts?: { carriedEvidence?: Array<{ kind?: unknown; label?: unknown; detail?: unknown; relevance?: unknown }>; handoffNote?: string },
): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  armShiftOnWork(s)
  const cleanTitle = (title ?? '').trim()
  if (cleanTitle.length < 5) return { ok: false, message: 'Give the incident a descriptive title (at least 5 characters)' }
  const validSev: Severity[] = ['Critical', 'High', 'Medium', 'Low', 'Info']
  if (!validSev.includes(severity)) return { ok: false, message: 'Invalid severity' }
  const related = (alertIds ?? []).filter((id) => s.alerts.has(id))
  const now = new Date().toISOString()
  const carriedSource: unknown[] = Array.isArray(opts?.carriedEvidence) ? (opts?.carriedEvidence as unknown[]) : []
  const carried: NonNullable<Incident['carriedEvidence']> = carriedSource.slice(0, 20).map((raw) => {
    const e = raw as Record<string, unknown>
    const relevance: 'core' | 'supporting' | 'noise' = e.relevance === 'core' ? 'core' : e.relevance === 'supporting' ? 'supporting' : 'noise'
    return {
      kind: String(e.kind).slice(0, 24),
      label: String(e.label).slice(0, 120),
      detail: String(e.detail).slice(0, 400),
      relevance,
    }
  })
  const handoff = (opts?.handoffNote ?? '').trim().slice(0, 600) || undefined
  const inc: Incident = {
    id: nextIncidentId(),
    title: cleanTitle,
    severity,
    status: 'Open',
    phaseIdx: 0,
    phases: freshPhases(),
    relatedAlerts: related,
    createdBy: 'you',
    createdAt: now,
    timeline: [
      { at: now, by: 'you', text: 'Incident opened manually by the analyst' },
      ...(related.length
        ? [{ at: now, by: 'system' as const, text: `Linked alerts: ${related.join(', ')}` }]
        : [{ at: now, by: 'system' as const, text: 'No alerts linked yet — link members from the triage queue or the entity graph' }]),
      ...(carried.length
        ? [{ at: now, by: 'system' as const, text: `Carried evidence from L1: ${carried.map((e) => `${e.label} (${e.relevance})`).join('; ')}` }]
        : []),
      ...(handoff ? [{ at: now, by: 'you' as const, text: `Handoff note: ${handoff}` }] : []),
    ],
    lessons: '',
    carriedEvidence: carried.length ? carried : undefined,
    handoffNote: handoff,
  }
  s.incidents.unshift(inc)
  s.progress.xp += 5
  touchLiveState()
  const out: ActionResult = { ok: true, kind: 'good', xpDelta: 5, incidents: s.incidents, message: `Incident ${inc.id} opened${related.length ? ` with ${related.length} linked alert${related.length === 1 ? '' : 's'}` : ''} (+5 XP). Run the NIST response phases in the Incidents module.` }
  await persistProfile()
  return out
}"""

src = F.read_text()
changed = False

if MARKER in src:
    print("function bodies: already present")
else:
    # append recovered functions before the trailing "export { VM_TEAMS }"
    tail = "export { VM_TEAMS }"
    if tail not in src:
        src = src.rstrip() + "\n\n" + FUNCTIONS + "\n" + tail + "\n"
    else:
        src = src.replace(tail, FUNCTIONS + "\n" + tail, 1)
    changed = True
    print("function bodies: appended")

if "v168 (P4): manual case open" not in src:
    if CMI_OLD in src:
        src = src.replace(CMI_OLD, CMI_NEW, 1)
        changed = True
        print("createManualIncident: upgraded to v168 (carried evidence + handoff)")
    else:
        print("createManualIncident: OLD BODY NOT FOUND — check manually")
else:
    print("createManualIncident: already v168")

if changed:
    F.write_text(src)
    print("store.ts written")
