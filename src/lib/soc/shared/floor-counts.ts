// ============================================================
// v216 BATCH 3 — FLOOR COUNTS: the ONE source of truth.
//
// Before this module, three surfaces each hand-rolled the same
// formulas inline (Home: `openCriticals`, Command Center:
// `critical` + `high`, the server's computeMetrics openAlerts).
// The definitions agreed today, but nothing PINNED them — the
// audit's "counts ONE source of truth" item asks for a single
// selector every surface consumes plus a test that pins the
// agreement (tests/batch3-home-command.test.ts).
//
// Dependency-free pure module: client, server and tests all
// import it (same contract as guide-modes.ts).
// ============================================================

/** The minimal alert shape the counts need — works for both the
 * wire shape (AlertView) and the server shape (PlatformAlert). */
export interface CountableAlert {
  severity: string
  status: string
}

export interface FloorCounts {
  /** alerts not yet Resolved (matches computeMetrics.openAlerts) */
  open: number
  /** Critical + not Resolved (the "act now" number on both Home and Command) */
  critical: number
  /** High + not Resolved (the 4h SLA band) */
  high: number
  /** every alert the floor has seen, classified or not */
  total: number
}

export function floorCounts(alerts: readonly CountableAlert[]): FloorCounts {
  let open = 0
  let critical = 0
  let high = 0
  for (const a of alerts) {
    const isOpen = a.status !== 'Resolved'
    if (isOpen) {
      open += 1
      if (a.severity === 'Critical') critical += 1
      else if (a.severity === 'High') high += 1
    }
  }
  return { open, critical, high, total: alerts.length }
}

/* ============================================================
   v222 P0-4 — CANONICAL ALERT METRICS: the one shared selector
   for EVERY counter surface. The surfaces show semantically
   DIFFERENT numbers (top bar "generated", Home "open", sidebar
   "new", Command "open / total seen", Triage queue counts) —
   they were each derived ad-hoc and could silently disagree.
   This selector names every canonical field ONCE, so:
     • identical metrics match everywhere (same field), and
     • different metrics stay honestly different (different
       field, documented denominator).
   Pure module — client, server and tests import the same code.
   ============================================================ */

export interface AlertMetrics {
  /** engine/feed lifetime output ("N generated") — window-agnostic */
  generated: number
  /** not Resolved right now ("N open") */
  open: number
  /** open AND never triaged ("N new" — status New) */
  newCount: number
  /** open in the ACTIVE WINDOW — the live queue the desk shows */
  activeInWindow: number
  /** every alert the floor has EVER seen (denominator) */
  totalSeen: number
  /** Resolved, all time */
  resolved: number
}

/** The canonical counters over the visible queue + lifetime totals.
 *  `alerts` = the window queue (what the desk has loaded);
 *  `generated`/`pool` come from metrics when the caller has them
 *  (server pool), else they degrade honestly to the window. */
export function alertMetrics(
  alerts: readonly CountableAlert[],
  lifetime?: { generated?: number; pool?: number },
): AlertMetrics {
  const fc = floorCounts(alerts)
  let newCount = 0
  let resolved = 0
  for (const a of alerts) {
    if (a.status === 'New') newCount += 1
    if (a.status === 'Resolved') resolved += 1
  }
  const lifetimeTotal = Math.max(lifetime?.pool ?? fc.total, fc.total)
  return {
    generated: Math.max(lifetime?.generated ?? 0, lifetimeTotal),
    open: fc.open,
    newCount,
    activeInWindow: fc.total - resolved,
    totalSeen: lifetimeTotal,
    resolved,
  }
}

/** ONE label helper so denominators read the same everywhere:
 *  "100 active in window · 270 total pool". */
export function metricsDenominator(m: AlertMetrics): string {
  return `${m.activeInWindow} active in window · ${m.totalSeen} total pool`
}
