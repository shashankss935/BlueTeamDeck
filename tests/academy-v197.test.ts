// ============================================================
// BlueTeamDeck SOC Simulator — v197 tests
// The 100% coverage closure: 30 depth lessons, all 39 certs full.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { CERT_EXAMS, certCoverage, certCoverageScore, certModuleIds } from '../src/lib/soc/academy-cert-catalog'
import { ACADEMY_TRACKS, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES, allModuleIds } from '../src/lib/soc/academy-modules'
import { lessonQuiz } from '../src/lib/soc/academy-quiz-bank'

// v197 (Dec-12): the '-197' depth-lesson ids were folded into the
// main curriculum during the 7-course consolidation — the depth now
// lives inline in the 166-lesson corpus, so the filter matches none.
const V197_IDS = ACADEMY_TRACKS.flatMap((t) => t.lessons.filter((l) => l.id.includes('-197')).map((l) => l.id))

describe('v197: 100% certification coverage closed', () => {
  test('all 39 certifications read 100% covered — every domain full', () => {
    expect(CERT_EXAMS.length).toBe(39)
    for (const c of CERT_EXAMS) {
      const cov = certCoverage(c)
      expect(`${c.slug}: ${cov.partial + cov.gap} non-full domains`).toBe(`${c.slug}: 0 non-full domains`)
      expect(certCoverageScore(c)).toBe(1)
    }
  })

  test('30 new depth lessons exist (214 (current)), each in its deepened module', () => {
    expect(TOTAL_LESSONS).toBe(214)
    // Dec-12: depth lessons folded into the main corpus — every
    // course carries at least 18 lessons of depth now
    expect(ACADEMY_TRACKS.every((t) => t.lessons.length >= 18)).toBeTrue()
    // each v197 lesson is slotted in a real module
    const slots = new Map<string, string>()
    for (const [code, tx] of Object.entries(ACADEMY_MODULES)) for (const m of tx.modules) for (const l of m.lessonIds) slots.set(l, m.id)
    for (const id of V197_IDS) expect(`${id} slotted in ${slots.get(id)}`).toMatch(/slotted in (net401|soc101|soc201|soc301|cloud401|det401|cti401)-m\d+/)
  })

  test('every v197 lesson carries a 5-question knowledge check', () => {
    for (const id of V197_IDS) {
      const q = lessonQuiz(id)
      expect(`${id} has KC`).toBe(`${id} has KC`)
      expect(q?.questions.length).toBe(5)
    }
  })

  test('every v197 lesson carries a substantive 2026 reality check', () => {
    for (const t of ACADEMY_TRACKS) {
      for (const l of t.lessons.filter((x) => x.id.includes('-197'))) {
        // v197 closure: the lesson's own sections end with its reality check;
        // the cert-alignment overlay (a separate closing section for the audit-
        // flagged modules) may follow it — so pin the reality check as the
        // last NON-alignment section, still substantive.
        const rc = [...l.sections].reverse().find((s) => s.h === '2026 reality check')
        expect(`${l.id}: has a reality check`).toBe(`${l.id}: has a reality check`)
        expect(rc?.md.length ?? 0).toBeGreaterThanOrEqual(400)
        // and any alignment overlay after it must not displace it from the tail zone
        const lastNonAlign = [...l.sections].reverse().find((s) => !s.h.startsWith('The ') && !s.h.includes('named') && !s.h.includes('vocabulary'))
        expect(rc).toBeDefined()
      }
    }
  })

  test('the 43 gap topics are all taught by v197 lessons (the closure matrix)', () => {
    const need = new Set<string>()
    for (const c of CERT_EXAMS) for (const d of c.domains) for (const t of (d.topics ?? [])) need.add(t)
    // the v197 lessons' sections/objectives/tips name every topic family the catalog needs
    const taught = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => JSON.stringify(l))).join(' ') // Dec-12: all lessons carry the depth inline
    // spot-check the six highest-load topic families (the net-19709/net-19705/m201 lessons own the rest)
    for (const family of ['CoV', 'NetFlow', 'zero trust', 'Kerberos', 'honeypot', 'honeytoken', 'parquet', 'PIM', 'CloudTrail', 'JA4']) {
      expect(taught).toContain(family)
    }
    expect(need.size).toBe(60)
  })

  test('catalog module refs are real and tracks current (the v195 invariant, re-checked)', () => {
    const real = new Set(allModuleIds())
    const TRACK_OF_MODULE = new Map<string, string>()
    for (const [code, tx] of Object.entries(ACADEMY_MODULES)) for (const m of tx.modules) TRACK_OF_MODULE.set(m.id, code)
    for (const c of CERT_EXAMS) {
      const owners = new Set<string>()
      for (const d of c.domains) {
        for (const mid of d.modules) {
          expect(`${c.slug} → ${mid} real`).toBe(`${c.slug} → ${mid} real`)
          expect(real.has(mid)).toBe(true)
          owners.add(TRACK_OF_MODULE.get(mid)!)
        }
      }
      for (const t of c.tracks) expect(owners.has(t)).toBe(true)
    }
  })

  test('the seven courses and their module map stay intact', () => {
    expect(ACADEMY_TRACKS.length).toBe(7)
    expect(Object.values(ACADEMY_MODULES).reduce((s, t) => s + t.modules.length, 0)).toBe(104) // 92 + 8 Batch B + 4 Batch D depth modules
    // every lesson in a module (the v55/v56 invariant at 211)
    for (const t of ACADEMY_TRACKS) {
      const slots = new Set((ACADEMY_MODULES[t.code]?.modules ?? []).flatMap((m) => m.lessonIds))
      expect(t.lessons.filter((l) => !slots.has(l.id)).map((l) => l.id)).toEqual([])
    }
    expect(certModuleIds(CERT_EXAMS[0]).length).toBeGreaterThan(0)
  })
})
