// ============================================================
// v122 — PLATFORM METRICS (the v63 "metrics endpoint" leftover).
//
// The ENGINE has served Prometheus /metrics on :3004 since v60 P1.x
// (generation, lanes, severity, tier fit, outbox). This module is the
// other half: PLATFORM-side telemetry over the server store + the
// training/case databases — what the queue actually holds, what the
// analyst earned, and the v62 "recovery/eradication validation
// telemetry" (containment lifecycle + recovery grading outcomes) that
// had no surface until now.
//
// Pure renderer + plain data: the route gathers, this renders, tests
// feed fixtures. No secrets, no grading truth (counts only), GET-only.
// ============================================================

export interface PlatformMetricsData {
  /** server store snapshot (full store, not the 100-alert wire diet) */
  store: {
    alertsTotal: number
    byStatus: Record<string, number>
    bySeverity: Record<string, number>
    byTier: Record<string, number>        // L1/L2/L3 suitability (levels fit)
    byDifficulty: Record<string, number>  // v121 ladder: easy/medium/hard
    chainsActive: number                  // distinct chainIds among open alerts
    incidentsOpen: number
  }
  /** analyst career profile (prisma AnalystProfile singleton) */
  analyst: { xp: number; totalTriages: number; correctTriages: number; escalations: number }
  /** investigation cases — the recovery/eradication validation telemetry */
  cases: {
    total: number
    byStatus: Record<string, number>
    containmentByStatus: Record<string, number>   // proposed|authorized|executed-simulated|verified
    recoverySubmissions: number
    recoveryEarned: number
    recoveryMax: number
    scoresByKind: Record<string, number>          // verdict|correlation|recovery|… record counts
    scoreEarned: number
    scoreMax: number
  }
  /** engine reachability from the platform (1/0; the engine's own
   *  counters live on its :3004 /metrics — never duplicated here) */
  engineReachable: 0 | 1
}

const num = (n: number | undefined) => (typeof n === 'number' && Number.isFinite(n) ? n : 0)

/** Render the OpenMetrics/Prometheus text exposition format (0.0.4). */
export function renderPlatformMetrics(d: PlatformMetricsData): string {
  const L: string[] = []
  const metric = (name: string, help: string, type: 'counter' | 'gauge', samples: Array<[labels: string, value: number]>) => {
    L.push(`# HELP ${name} ${help}`, `# TYPE ${name} ${type}`)
    for (const [labels, value] of samples) L.push(`${name}${labels} ${num(value)}`)
  }

  metric('soc_platform_alerts_total', 'Alerts currently in the platform store.', 'gauge', [['', d.store.alertsTotal]])
  metric('soc_platform_alerts_by_status', 'Stored alerts by triage status.', 'gauge',
    Object.entries(d.store.byStatus).map(([k, v]) => [`{status="${k}"}`, v]))
  metric('soc_platform_alerts_by_severity', 'Stored alerts by severity.', 'gauge',
    Object.entries(d.store.bySeverity).map(([k, v]) => [`{severity="${k}"}`, v]))
  metric('soc_platform_alerts_by_tier', 'Stored alerts by analyst-tier suitability (levels fit).', 'gauge',
    Object.entries(d.store.byTier).map(([k, v]) => [`{tier="${k}"}`, v]))
  metric('soc_platform_alerts_by_difficulty', 'Stored alerts by practice difficulty (v121 ladder).', 'gauge',
    Object.entries(d.store.byDifficulty).map(([k, v]) => [`{difficulty="${k}"}`, v]))
  metric('soc_platform_chains_active', 'Distinct attack chains with alerts still open.', 'gauge', [['', d.store.chainsActive]])
  metric('soc_platform_incidents_open', 'Incidents not yet closed.', 'gauge', [['', d.store.incidentsOpen]])

  metric('soc_platform_analyst_xp_total', 'Career XP earned.', 'counter', [['', d.analyst.xp]])
  metric('soc_platform_analyst_triages_total', 'Triage calls made.', 'counter', [['', d.analyst.totalTriages]])
  metric('soc_platform_analyst_triages_correct', 'Triage calls graded correct.', 'counter', [['', d.analyst.correctTriages]])
  metric('soc_platform_analyst_escalations_total', 'Escalations raised.', 'counter', [['', d.analyst.escalations]])

  metric('soc_platform_cases_total', 'Investigation cases by status.', 'gauge',
    Object.entries(d.cases.byStatus).map(([k, v]) => [`{status="${k}"}`, v]))
  metric('soc_platform_containment_actions', 'Containment lifecycle actions (recovery applies after verified).', 'counter',
    Object.entries(d.cases.containmentByStatus).map(([k, v]) => [`{status="${k}"}`, v]))
  metric('soc_platform_recovery_submissions_total', 'Recovery checklists submitted for grading (v64-D).', 'counter', [['', d.cases.recoverySubmissions]])
  metric('soc_platform_recovery_score_earned', 'Recovery validation score earned.', 'counter', [['', d.cases.recoveryEarned]])
  metric('soc_platform_recovery_score_max', 'Recovery validation score maximum possible.', 'counter', [['', d.cases.recoveryMax]])
  metric('soc_platform_case_scores_total', 'Graded case score records by kind.', 'counter',
    Object.entries(d.cases.scoresByKind).map(([k, v]) => [`{kind="${k}"}`, v]))
  metric('soc_platform_case_score_earned', 'Total case score earned across all kinds.', 'counter', [['', d.cases.scoreEarned]])
  metric('soc_platform_case_score_max', 'Total case score maximum across all kinds.', 'counter', [['', d.cases.scoreMax]])

  metric('soc_platform_engine_reachable', 'Engine :3004 answered its /metrics scrape from the platform (engine-side counters live there).', 'gauge', [['', d.engineReachable]])
  return L.join('\n') + '\n'
}
