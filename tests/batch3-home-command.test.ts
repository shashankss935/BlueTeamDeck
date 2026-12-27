// ============================================================
// v216 BATCH 3 verification — Home + Command Center.
//
// The upgrade spec's verify list, pinned raw:
//   1. Counts ONE source of truth — floorCounts is the shared
//      selector; Home + Command consume it; the server's
//      computeMetrics openAlerts uses the same predicate.
//   2. Silent-failure repairs — the Daily Challenge start AND the
//      Triage practice start surface real errors in the bell.
//   3. Onboarding tour — dismissible, remembered, never blocks
//      the first load.
//   4. Home "do now" — a single ranked next-action hierarchy
//      grounded only in real counts; honest when the floor is
//      quiet; capped at 3; a failed daily probe never fabricates
//      a recommendation.
//   5. Board-reading guide — mode-aware (solo hides), teaches only
//      what exists on screen, no verdict assertions.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { floorCounts, type CountableAlert } from '../src/lib/soc/shared/floor-counts'
import { rankNextActions, type NextActionState } from '../src/lib/soc/shared/next-actions'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

// ---------------- 1. counts ONE source of truth ----------------

describe('B3.1 — floorCounts is the one source of truth', () => {
  const alerts: CountableAlert[] = [
    { severity: 'Critical', status: 'New' },
    { severity: 'Critical', status: 'Resolved' },      // resolved criticals do NOT count
    { severity: 'High', status: 'Investigating' },
    { severity: 'High', status: 'Classified' },        // classified but open still counts as open
    { severity: 'Medium', status: 'New' },
    { severity: 'Low', status: 'Resolved' },
    { severity: 'Info', status: 'New' },
  ]

  test('behavior: open/critical/high/total on a synthetic floor', () => {
    const c = floorCounts(alerts)
    expect(c.open).toBe(5)       // everything except the two Resolved
    expect(c.critical).toBe(1)   // the one open Critical
    expect(c.high).toBe(2)       // both open Highs (any open status)
    expect(c.total).toBe(7)
  })

  test('behavior: empty floor is all zeros, never NaN', () => {
    const c = floorCounts([])
    expect(c).toEqual({ open: 0, critical: 0, high: 0, total: 0 })
  })

  test('source: Home consumes floorCounts — no inline critical formula left', () => {
    const home = read('src/components/soc/home-view.tsx')
    expect(home).toMatch(/import \{ floorCounts[^}]*\} from '@\/lib\/soc\/shared\/floor-counts'/)
    expect(home).toContain('const counts = floorCounts(alerts)')
    expect(home).toContain('const openCriticals = counts.critical')
    expect(home).not.toContain("alerts.filter((a) => a.severity === 'Critical'")
  })

  test('source: Command Center consumes floorCounts — no inline critical/high formulas left', () => {
    const dash = read('src/components/soc/dashboard-view.tsx')
    expect(dash).toMatch(/import \{ floorCounts[^}]*\} from '@\/lib\/soc\/shared\/floor-counts'/)
    expect(dash).toContain('const counts = floorCounts(alerts)')
    expect(dash).toContain('const { critical, high } = counts')
    expect(dash).not.toContain("alerts.filter((a) => a.severity === 'Critical' && a.status !== 'Resolved').length")
    expect(dash).not.toContain("alerts.filter((a) => a.severity === 'High' && a.status !== 'Resolved').length")
  })

  test('source: the server metrics agree by the same predicate (computeMetrics openAlerts)', () => {
    const store = read('src/lib/soc/store.ts')
    expect(store).toContain("if (a.status !== 'Resolved') openAlerts += 1")
  })

  test('behavior: the shared predicate matches the server formula on the same synthetic list', () => {
    // the exact expression computeMetrics uses, evaluated beside floorCounts
    const serverOpen = alerts.filter((a) => a.status !== 'Resolved').length
    expect(serverOpen).toBe(floorCounts(alerts).open)
  })
})

// ---------------- 2. silent-failure repairs ----------------

describe('B3.2 — Daily Challenge + practice starts surface real errors in the bell', () => {
  const dash = read('src/components/soc/dashboard-view.tsx')
  const tri = read('src/components/soc/triage-view.tsx')

  test('Daily start: non-OK response parses + pushes the real cause', () => {
    expect(dash).toContain('Daily scenario start failed')
    expect(dash).toContain('let detail = `HTTP ${r.status}`')
    expect(dash).toContain("pushNotif('crit', `Daily scenario start failed: ${detail}`)")
  })

  test('Daily start: the network-error path lands in the bell too (no swallowed rejects)', () => {
    expect(dash).toContain("catch (err) {\n      pushNotif('crit', `Daily scenario start failed: ${err instanceof Error ? err.message : 'network error — is the platform reachable?'}`)")
  })

  test('Daily start: the card subscribes via a stable selector (no per-tick re-renders)', () => {
    expect(dash).toContain('const pushNotif = useSoc((s) => s.pushNotif)')
  })

  test('Practice start (v215 pattern) keeps its bell repair — regression pin', () => {
    expect(tri).toContain('Practice start failed')
    expect(tri).toContain("pushNotif('crit', `Practice start failed (${level}): ${detail}`)")
    expect(tri).toContain('never a silent dead click')
  })
})

// ---------------- 3. onboarding tour ----------------

describe('B3.3 — tour: dismissible, remembered, never blocks first load', () => {
  const tour = read('src/components/soc/onboarding-tour.tsx')

  test('dismiss + finish write the remembered key (localStorage)', () => {
    expect(tour).toContain("localStorage.setItem(TOUR_DONE_KEY, '1')")
  })

  test('first visit only starts AFTER a settle delay — the shell is usable immediately', () => {
    expect(tour).toMatch(/setTimeout\(\(\) => setStep\(0\), 900\)/)
  })

  test('the tour renders nothing until a step is set (step === null returns null)', () => {
    expect(tour).toContain('if (step === null) return null')
  })

  test('deep links survive: tour targets only shell nav buttons (v185 contract intact)', () => {
    expect(tour).toContain('button[data-view=')
  })
})

// ---------------- 4. the do-now hierarchy ----------------

describe('B3.4 — rankNextActions: one hierarchy, grounded and honest', () => {
  const base: NextActionState = {
    criticalOpen: 0, highOpen: 0, openAlerts: 0, slaAtRisk: 0,
    activeIncidents: 0, dailyDone: true, totalTriages: 10, accuracy: 80,
  }

  test('order: critical queue > SLA risk > incidents > daily', () => {
    const acts = rankNextActions({ ...base, criticalOpen: 2, slaAtRisk: 1, activeIncidents: 1, dailyDone: false })
    expect(acts.map((a) => a.id)).toEqual(['crit-queue', 'sla-risk', 'incidents'])
  })

  test('cap: never more than three actions shown', () => {
    const acts = rankNextActions({ ...base, criticalOpen: 2, slaAtRisk: 1, activeIncidents: 1, dailyDone: false, totalTriages: 0, accuracy: 10 })
    expect(acts.length).toBeLessThanOrEqual(3)
  })

  test('first visit: the guided first triage outranks the daily', () => {
    const acts = rankNextActions({ ...base, totalTriages: 0, dailyDone: false })
    expect(acts[0]?.id).toBe('first-triage')
  })

  test('calibration: >=5 verdicts under 60% recommends reading the debriefs', () => {
    const acts = rankNextActions({ ...base, totalTriages: 8, accuracy: 50 })
    expect(acts.map((a) => a.id)).toContain('calibration')
  })

  test('calibration does not fire on thin evidence (<5 verdicts)', () => {
    const acts = rankNextActions({ ...base, totalTriages: 3, accuracy: 50 })
    expect(acts.map((a) => a.id)).not.toContain('calibration')
  })

  test('quiet floor: honest quiet answer — no fabricated task, no wrong counts', () => {
    const acts = rankNextActions({ ...base })
    expect(acts.length).toBe(1)
    expect(acts[0]?.id).toBe('quiet')
    expect(acts[0]?.title).toBe('Floor quiet — train')
    expect(acts[0]?.why).toContain('Nothing open and nothing at SLA risk')
  })

  test('quiet-with-backlog names the real open count', () => {
    const acts = rankNextActions({ ...base, openAlerts: 4 })
    expect(acts[0]?.title).toBe('Keep the queue moving')
    expect(acts[0]?.why).toContain('4 open alerts')
  })

  test('no early verdict: the critical action teaches severity-is-priority, never the verdict', () => {
    const acts = rankNextActions({ ...base, criticalOpen: 3 })
    expect(acts[0]?.why).toContain('severity is queue priority, not a verdict')
  })

  test('source: Home renders the ranked panel and grounds it in floorCounts + live state', () => {
    const home = read('src/components/soc/home-view.tsx')
    expect(home).toContain('data-testid="do-now-panel"')
    expect(home).toContain('const nextActions: NextAction[] = rankNextActions({')
    expect(home).toContain('slaAtRisk,')
    expect(home).toContain("activeIncidents: incidents.filter((i) => i.status !== 'Closed').length")
  })

  test('source: a failed daily probe never fabricates the recommendation', () => {
    const home = read('src/components/soc/home-view.tsx')
    expect(home).toContain('.catch(() => setDailyDone(true))')
  })
})

// ---------------- 5. the board-reading guide ----------------

describe('B3.5 — the Command Center board guide (B-spec)', () => {
  const dash = read('src/components/soc/dashboard-view.tsx')

  test('mounted, mode-aware: learn/guided see it, solo hides it', () => {
    expect(dash).toContain('data-testid="board-guide"')
    expect(dash).toContain("{guideMode !== 'solo' ? (")
  })

  test('teaches the read order + the SLA/severity/verdict distinction', () => {
    expect(dash).toContain('Quick read')
    expect(dash).toContain('SLA ≠ severity ≠ verdict — SLA is how long an alert may wait, severity is queue priority, and only evidence decides TP/BTP/FP.')
  })

  test('estate/seat context renders only when a lane is set', () => {
    expect(dash).toContain("seatMode !== 'off' || estateMode !== 'off'")
    expect(dash).toContain("seatMode === 'MIXED' ? 'Mixed' : seatMode === 'L1_60_40' ? 'L1 60/40'")
  })

  test('no verdict assertions in the guide copy (hint-leak rule B1.3)', () => {
    const seg = dash.slice(dash.indexOf('board-guide'), dash.indexOf('KPI row — v32'))
    expect(seg).not.toMatch(/this (is|was) (a )?(true|false|benign)/i)
    expect(seg).not.toContain('groundTruth')
  })

  test('BookOpen is imported (no undefined icon)', () => {
    expect(dash).toMatch(/BookMarked, BookOpen, Share2/)
  })
})
