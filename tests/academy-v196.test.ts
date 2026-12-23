// ============================================================
// BlueTeamDeck SOC Simulator — v196 tests
// The Training Lab's Cert Drills wing: all 39 certifications
// browsable and runnable in place. Pins the contract the wing
// renders from — so the tab cannot silently drift from the
// catalog the v195 audit established.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { CERT_EXAMS, certBySlug, certCoverage } from '../src/lib/soc/academy-cert-catalog'
import { certReadinessList, certReadinessPaper } from '../src/lib/soc/academy-cert-readiness'
import { ACADEMY_TRACKS, trackByCode, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import { allModuleIds } from '../src/lib/soc/academy-modules'

describe('v196: the Cert Drills wing renders the full catalog', () => {
  test('all 39 certs are present with the facts the card shows', () => {
    expect(CERT_EXAMS.length).toBe(39)
    for (const c of CERT_EXAMS) {
      // the card fields
      expect(c.name.length).toBeGreaterThan(3)
      expect(c.vendor.length).toBeGreaterThan(1)
      expect(c.format.length).toBeGreaterThan(3)
      expect(c.tracks.length).toBeGreaterThan(0)
      // every track chip is a real course with a name
      for (const t of c.tracks) {
        expect(trackByCode(t)?.name, `${c.slug}: track ${t} unknown`).toBeTruthy()
      }
      // rung is one of the three the filter offers
      expect(['L1', 'L2', 'L3']).toContain(c.readiness.level)
      // domains with weights in whole-percent units (e.g. 23 = 23%)
      for (const d of c.domains) {
        expect(d.name.length).toBeGreaterThan(2)
        if (d.weight != null) expect(d.weight).toBeGreaterThanOrEqual(1)
        if (d.weight != null) expect(d.weight).toBeLessThanOrEqual(100)
        expect(d.modules.length).toBeGreaterThan(0)
      }
    }
  })

  test('rung counts for the filter chips: 10 L1 / 19 L2 / 10 L3', () => {
    expect(CERT_EXAMS.filter((c) => c.readiness.level === 'L1').length).toBe(10)
    expect(CERT_EXAMS.filter((c) => c.readiness.level === 'L2').length).toBe(19)
    expect(CERT_EXAMS.filter((c) => c.readiness.level === 'L3').length).toBe(10)
  })

  test('the readiness list feeds every card a question count', () => {
    const list = certReadinessList()
    expect(list.length).toBe(39)
    for (const l of list) {
      expect(l.count, `${l.slug} count`).toBeGreaterThan(0)
      expect(certBySlug(l.slug)).toBeTruthy()
    }
  })

  test('every drill is runnable in place: paper builds with hands-on cases', () => {
    for (const c of CERT_EXAMS) {
      const paper = certReadinessPaper(c.slug)
      expect(paper, `${c.slug}`).toBeDefined()
      const cases = paper!.questions.filter((q) => q.caseFile).length
      expect(cases, `${c.slug} case count`).toBe((c.readiness.level ?? 'L2') === 'L1' ? 5 : 8)
      // the ref the tab passes to the ExamRunner
      expect(paper!.id).toBe(`cert:${c.slug}`)
    }
  })

  test('the coverage chips are honest: modules exist, tracks current', () => {
    const real = new Set(allModuleIds())
    for (const c of CERT_EXAMS) {
      const cov = certCoverage(c)
      expect(cov.full + cov.partial + cov.gap).toBe(c.domains.length)
      for (const d of c.domains) {
        for (const mid of d.modules) expect(real.has(mid), `${c.slug} → ${mid}`).toBeTrue()
      }
    }
  })

  test('the seven courses stay intact around the new wing', () => {
    expect(ACADEMY_TRACKS.length).toBe(7)
    expect(TOTAL_LESSONS).toBe(175)
  })
})
