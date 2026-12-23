// ============================================================
// CyberRange SOC — v203 VM remediation-SLA breach automation tests (bun:test)
// Tenable/Qualys parity: an OPEN finding past its window is
// escalated ON THE RECORD by automation, exactly once:
//   1. Pure scan — which findings are due, with correct ages/windows
//   2. Idempotency — the activity text is the marker; feeding the
//      emitted state back yields zero new actions
//   3. Scope — dormant, resolved and within-window findings never fire;
//      discoveredAt (scan discoveries) overrides firstSeen
//   4. Fresh vs ancient — only a crossing < 1 day old pages out loud
// Run: bun test tests/vm-sla-escalation-v203.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { buildFindings, SLA_POLICY, slaBreachDue } from '@/lib/soc/vuln-mgmt'

const NOW = new Date('2026-12-18T12:00:00Z')

describe('v203 slaBreachDue — the pure escalation scan', () => {
  test('every open non-dormant overdue finding is due, with sane labels', () => {
    const cats = buildFindings(NOW)
    const due = slaBreachDue(cats, {}, NOW)
    expect(due.length).toBeGreaterThan(0)
    for (const b of due) {
      const cat = cats.find((c) => c.finding.id === b.findingId)!
      expect(b.overdueDays).toBeGreaterThanOrEqual(1)
      expect(b.ageDaysRounded).toBeGreaterThan(b.slaDays)
      expect(b.slaDays).toBe(cat.slaDays)
      expect(b.activityText).toStartWith('SLA window breached')
      expect(b.activityText).toContain(`${b.slaDays}-day target`)
      expect(b.activityText).toContain(`${b.overdueDays} day`)
      // tier-0/1 findings name the owning-team page
      if (b.tier === 'Tier-0' || b.tier === 'Tier-1') expect(b.activityText).toContain('paged')
    }
  })

  test('none of the due findings are dormant, resolved, or within window', () => {
    const cats = buildFindings(NOW)
    const due = new Set(slaBreachDue(cats, {}, NOW).map((b) => b.findingId))
    for (const cat of cats) {
      if (!due.has(cat.finding.id)) continue
      expect(cat.finding.dormant).toBe(false)
      expect(['Fixed', 'False-Positive']).not.toContain(cat.finding.initial.status)
      // the seeded catalog is aged relative to NOW — overdue by construction
      const firstSeen = new Date(cat.finding.firstSeen).getTime()
      expect((NOW.getTime() - firstSeen) / 86400000).toBeGreaterThan(cat.slaDays)
    }
  })

  test('idempotent: feeding the emitted activity back yields zero new actions', () => {
    const cats = buildFindings(NOW)
    const first = slaBreachDue(cats, {}, NOW)
    const state: Record<string, { status: string; activity: Array<{ at: string; by: string; text: string }> }> = {}
    for (const b of first) {
      state[b.findingId] = {
        status: 'Open',
        activity: [{ at: NOW.toISOString(), by: 'automation', text: b.activityText }],
      }
    }
    expect(slaBreachDue(cats, state, NOW)).toEqual([])
  })

  test('resolved findings never breach-escalate (a late fix is a win, not a page)', () => {
    const cats = buildFindings(NOW)
    const allResolved: Record<string, { status: string }> = {}
    for (const c of cats) allResolved[c.finding.id] = { status: 'Fixed' }
    expect(slaBreachDue(cats, allResolved, NOW)).toEqual([])
  })

  test('a discovered-by-scan finding is aged from its discovery, not its template birth', () => {
    const cats = buildFindings(NOW)
    const target = cats.find((c) => !c.finding.dormant && (NOW.getTime() - new Date(c.finding.firstSeen).getTime()) / 86400000 > c.slaDays)!
    // discovered "today" via a scan → age 0 → not due despite an ancient firstSeen
    const due = slaBreachDue(cats, {
      [target.finding.id]: { status: 'Open', discoveredAt: NOW.toISOString(), activity: [] },
    }, NOW)
    expect(due.find((b) => b.findingId === target.finding.id)).toBeUndefined()
  })

  test('fresh vs ancient: a long-overdue seeded finding is logged quietly, a crossing today pages', () => {
    const cats = buildFindings(NOW)
    // find a catalog entry that is only ~1 day over its window by pinning
    // firstSeen just past the target: build the state view directly
    const target = cats.find((c) => !c.finding.dormant)!
    const slaDays = target.slaDays
    const freshAt = new Date(NOW.getTime() - (slaDays + 0.5) * 86400000).toISOString()
    const ancientAt = new Date(NOW.getTime() - (slaDays + 40) * 86400000).toISOString()

    const freshDue = slaBreachDue(cats, { [target.finding.id]: { status: 'Open', discoveredAt: freshAt, activity: [] } }, NOW)
    const f = freshDue.find((b) => b.findingId === target.finding.id)
    expect(f?.fresh).toBe(true)

    const ancientDue = slaBreachDue(cats, { [target.finding.id]: { status: 'Open', discoveredAt: ancientAt, activity: [] } }, NOW)
    const a = ancientDue.find((b) => b.findingId === target.finding.id)
    expect(a?.fresh).toBe(false)
  })

  test('SLA windows used by the scan are the platform policy', () => {
    const cats = buildFindings(NOW)
    for (const cat of cats) expect(cat.slaDays).toBe(SLA_POLICY[cat.severity])
  })
})
