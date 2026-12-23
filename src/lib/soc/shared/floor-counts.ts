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
