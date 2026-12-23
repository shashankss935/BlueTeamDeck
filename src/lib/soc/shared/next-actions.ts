// ============================================================
// v216 BATCH 3 — NEXT ACTIONS: the Home "do now" hierarchy.
//
// The upgrade asks Home to open with a single ranked next-action
// list: what to do NOW, and WHY it is first — grounded only in
// state that genuinely exists (open criticals, SLA risk, active
// incidents, the daily scenario, first-time floor status,
// calibration). Pure function so the ranking is directly
// testable; the view renders whatever it returns, no hidden
// second ranking.
//
// Honesty rules (B1.8): every `why` names what it is grounded in,
// severity is never called a verdict, and the quiet floor gets an
// honest quiet answer instead of a fabricated task.
// ============================================================

export type NextActionTone = 'crit' | 'high' | 'warn' | 'ok' | 'info'

export interface NextAction {
  id: string
  title: string
  /** why THIS is next — names the real count/fact it is grounded in */
  why: string
  /** the surface that owns the action (hash-route view id) */
  view: 'triage' | 'dashboard' | 'incidents' | 'training' | 'academy' | 'aar'
  tone: NextActionTone
}

export interface NextActionState {
  /** Critical + open (floorCounts.critical) */
  criticalOpen: number
  /** High + open (floorCounts.high) */
  highOpen: number
  /** open alerts total (floorCounts.open) */
  openAlerts: number
  /** open alerts inside 10 minutes of their SLA window */
  slaAtRisk: number
  /** incidents not Closed */
  activeIncidents: number
  /** today's daily scenario already completed */
  dailyDone: boolean
  /** lifetime classified count (progress.totalTriages) */
  totalTriages: number
  /** lifetime accuracy % (metrics.accuracy) */
  accuracy: number
}

const fmt = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`

export function rankNextActions(s: NextActionState): NextAction[] {
  const out: NextAction[] = []

  // 1 — critical queue first: queue priority, evidence decides verdict
  if (s.criticalOpen > 0) {
    out.push({
      id: 'crit-queue',
      title: `Triage ${fmt(s.criticalOpen, 'critical alert')} now`,
      why: `${s.criticalOpen} critical open — severity is queue priority, not a verdict. Work the Case File: baseline, ticket, pivots, then classify.`,
      view: 'triage',
      tone: 'crit',
    })
  }

  // 2 — SLA risk: the clock, not the colour, decides urgency
  if (s.slaAtRisk > 0) {
    out.push({
      id: 'sla-risk',
      title: `Clear ${fmt(s.slaAtRisk, 'SLA at-risk alert')}`,
      why: `${s.slaAtRisk} open alert${s.slaAtRisk === 1 ? ' is' : 's are'} inside the last 10 minutes of their SLA window — the Command Center watchlist has them in order.`,
      view: 'dashboard',
      tone: 'high',
    })
  }

  // 3 — live incidents outrank queue work
  if (s.activeIncidents > 0) {
    out.push({
      id: 'incidents',
      title: `Work ${fmt(s.activeIncidents, 'active incident')}`,
      why: `${s.activeIncidents} incident${s.activeIncidents === 1 ? '' : 's'} not yet closed — declarations, scoping and closure notes are waiting.`,
      view: 'incidents',
      tone: 'warn',
    })
  }

  // 4 — first time on the floor: orientation outranks the daily routine
  if (s.totalTriages === 0) {
    out.push({
      id: 'first-triage',
      title: 'Start with a guided first triage',
      why: 'You have not classified an alert yet. Guided mode walks the 8-stage loop with free hints; the debrief explains every wrong call.',
      view: 'triage',
      tone: 'ok',
    })
  }

  // 5 — the daily scenario keeps the streak honest (after orientation)
  if (!s.dailyDone) {
    out.push({
      id: 'daily',
      title: 'Run today’s daily scenario',
      why: 'The shift briefing card in the Command Center queues one deterministic scenario per day — it keeps your streak and your calibration honest.',
      view: 'dashboard',
      tone: 'info',
    })
  }

  // 6 — calibration: low accuracy after enough reps is a real signal
  if (s.totalTriages >= 5 && s.accuracy < 60) {
    out.push({
      id: 'calibration',
      title: 'Review your recent debriefs',
      why: `${s.accuracy}% accuracy over ${s.totalTriages} verdicts — the AAR debriefs name the discriminating evidence you missed. Read before the next rep.`,
      view: 'aar',
      tone: 'warn',
    })
  }

  // honest quiet floor — never fabricate a task
  if (out.length === 0) {
    out.push({
      id: 'quiet',
      title: s.openAlerts > 0 ? 'Keep the queue moving' : 'Floor quiet — train',
      why: s.openAlerts > 0
        ? `${s.openAlerts} open alert${s.openAlerts === 1 ? '' : 's'}, nothing at SLA risk. No criticals waiting — a good moment for the Training Lab or a practice exam.`
        : 'Nothing open and nothing at SLA risk. The Training Lab, Frameworks drills and Interview Room are the highest-value use of a quiet floor.',
      view: 'training',
      tone: 'info',
    })
  }

  return out.slice(0, 3)
}
