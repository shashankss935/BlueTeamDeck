// ============================================================
// sigma-pool.ts — v202: server-side alert window for Sigma matching.
//
// The Sigma console fires rules against the LIVE board. The pool is
// the store's current alerts, newest-first, capped — matching the
// SIEM-window philosophy (getFullState ships newest 100); Sigma runs
// on the same window so a hit on the console is a hit in the terminal.
//
// Redacted on read (redactAlert) — a Sigma run must never leak grading
// truth through the why-trace: the route's publicOf() re-projects only
// the client-visible fields on top.
// ============================================================

import { loadPersisted, redactAlert, listAlertsNewestFirst } from './store'
import type { SigmaEventSource } from './sigma-ops'

/** newest-first window cap — same budget as getFullState's alert page. */
export const SIGMA_POOL_CAP = 100

/** the live alert window, newest first, redacted to client-visible fields. */
export async function getAlertPool(): Promise<SigmaEventSource[]> {
  await loadPersisted()
  return listAlertsNewestFirst(SIGMA_POOL_CAP)
    .map((a) => redactAlert(a) as unknown as SigmaEventSource)
}
