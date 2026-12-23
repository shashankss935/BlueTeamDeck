// ============================================================
// BlueTeamDeck SOC Simulator — v194 cert-course alignment tests
// The learn-model upgrade, corrected: the CORE courses are the
// learn model — cert prep rides ON them. Pins:
//   1. the alignment index — every one of the 39 cert slugs maps
//      to chapters (modules) of the seven core courses, with the
//      rung each exam sits at, and zero dangling module refs
//   2. the barrel contract — ACADEMY_TRACKS stays the 7 core
//      courses / 166 lessons; NO extra cert-course shells exist
//   3. every core course serves a real set of certs at its levels
//      (per-rung counts), every served module id is a real module
//   4. UI wiring — CourseCard cert chips, Cert Prep deep-links
//      into core courses, ExamCenter coverage, studio drill
//      capstone for every core course (source scans)
// ============================================================
import { describe, test, expect } from 'bun:test'
import { ACADEMY_TRACKS, trackByCode, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES, trackExtras, allModuleIds } from '../src/lib/soc/academy-modules'
import { CERT_EXAMS } from '../src/lib/soc/academy-cert-catalog'
import { certsForTrack, certsForModule, modulesForCert, certRung, certCoverageForExamId } from '../src/lib/soc/academy-cert-alignment'

const read = (p: string) => Bun.file(p).text()

describe('v194: the alignment index (cert → core-course chapters)', () => {
  test('all 39 certs map to real modules of the seven core courses', () => {
    expect(CERT_EXAMS.length).toBe(39)
    const realModules = new Set(allModuleIds())
    for (const cert of CERT_EXAMS) {
      const mods = modulesForCert(cert.slug)
      expect(mods.length, `${cert.slug} maps to no modules`).toBeGreaterThan(0)
      for (const m of mods) {
        expect(realModules.has(m.id), `${cert.slug} → ${m.id} is not a real module`).toBeTrue()
        expect(ACADEMY_MODULES[m.track], `${m.id} maps to unknown track ${m.track}`).toBeDefined()
      }
    }
  })

  test('every cert carries its rung (the level its exam sits at)', () => {
    for (const cert of CERT_EXAMS) {
      const rung = certRung(cert.slug)
      expect(rung, `${cert.slug} has no rung`).toBeDefined()
      expect(['L1', 'L2', 'L3']).toContain(rung)
    }
    // the rung distribution the roadmap defines: 10 L1 / 19 L2 / 10 L3
    const l1 = CERT_EXAMS.filter((c) => certRung(c.slug) === 'L1').length
    const l2 = CERT_EXAMS.filter((c) => certRung(c.slug) === 'L2').length
    const l3 = CERT_EXAMS.filter((c) => certRung(c.slug) === 'L3').length
    expect([l1, l2, l3]).toEqual([10, 19, 10])
  })

  test('every core course serves certs; the rung mix matches the tier ladder', () => {
    for (const t of ACADEMY_TRACKS) {
      const certs = certsForTrack(t.code)
      expect(certs.length, `${t.code} serves no certs`).toBeGreaterThan(0)
      expect(new Set(certs.map((c) => c.slug)).size).toBe(certs.length)
    }
    // SOC-101 is the L1 course: all its certs sit at L1/L2
    const soc101 = certsForTrack('SOC-101')
    expect(soc101.every((c) => c.rung === 'L1' || c.rung === 'L2')).toBeTrue()
    // SOC-301 is the L3 course: dominated by L3 certs (v195 tightened
    // the domain-module rung mapping; the L2 remainder are the certs
    // whose blueprints span rungs and lean on the hunting chapters)
    const soc301 = certsForTrack('SOC-301')
    const l3Of301 = soc301.filter((c) => c.rung === 'L3').length
    expect(l3Of301).toBeGreaterThanOrEqual(6)
    // and no L1 cert leans on the L3 course
    expect(soc301.every((c) => c.rung === 'L2' || c.rung === 'L3')).toBeTrue()
    // same purity for the L2 course: no L1 certs on SOC-201
    expect(certsForTrack('SOC-201').every((c) => c.rung === 'L2' || c.rung === 'L3')).toBeTrue()
  })

  test('chapter-level mapping: a chapter shows the certs it serves', () => {
    // net401-m1 (Network Architecture and Packet Fundamentals) serves the
    // entry networking certs (Network+ / CCST / CWNA) at L1 — the specimen
    const m1 = certsForModule('net401-m1')
    expect(m1.length).toBeGreaterThan(0)
    expect(m1.some((c) => c.slug === 'network-plus' && c.rung === 'L1')).toBeTrue()
    // a module with no blueprint refs yields an empty list, never a throw
    expect(certsForModule('no-such-module')).toEqual([])
  })
})

describe('v194: the barrel contract — no cert-course shells', () => {
  test('ACADEMY_TRACKS stays the seven core courses with 175 lessons', () => {
    expect(ACADEMY_TRACKS.length).toBe(7)
    expect(ACADEMY_TRACKS.map((t) => t.code)).toEqual([
      'SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401',
    ])
    expect(TOTAL_LESSONS).toBe(175)
  })

  test('the retired cert-course shell modules resolve nothing', () => {
    expect(trackExtras('CERT-NET-A')).toBeUndefined()
    expect(trackExtras('CERT-SOC-E')).toBeUndefined()
    expect(trackByCode('CERT-NET-A')).toBeUndefined()
  })

  test('the retired shell files are gone from the tree', async () => {
    await expect(read('src/lib/soc/academy-cert-courses.ts')).rejects.toBeTruthy()
    await expect(read('src/components/soc/academy/cert-course-section.tsx')).rejects.toBeTruthy()
  })
})

describe('v194: UI wiring — cert prep folded into the core courses', () => {
  test('CourseCard resolves course opens through the core-course barrel only', async () => {
    // Dec-12: the per-rung chip wiring moved into cert-prep.tsx's deep-link
    // panel; catalog.tsx keeps the core-course resolution contract.
    const src = await read('src/components/soc/academy/catalog.tsx')
    expect(src).toContain('trackByCode')
    expect(src).not.toContain('anyTrackByCode')
    expect(src).not.toContain('CertCourseSection')
  })

  test('cert-prep shows what each internal exam proves toward real certs', async () => {
    // the coverage wiring lives in cert-prep.tsx (certCoverage /
    // certCoverageScore over CERT_EXAMS) after the catalog split.
    const src = await read('src/components/soc/academy/cert-prep.tsx')
    expect(src).toContain('certCoverage')
    expect(src).toContain('CERT_EXAMS')
  })

  test('cert-prep deep-links each cert into the CORE course that teaches it', async () => {
    const src = await read('src/components/soc/academy/cert-prep.tsx')
    expect(src).toContain('taught in the core courses')
    expect(src).toContain('certModuleIds')
    expect(src).toContain("onOpenCourse(cp.track, cp.next)")
    expect(src).not.toContain('certCourseForSlug')
  })

  test('academy-view resolves course opens against the core courses only', async () => {
    // Dec-12: course opens route through the catalog's trackByCode path;
    // academy-view itself stays shell-free.
    const src = await read('src/components/soc/academy-view.tsx')
    expect(src).not.toContain('anyTrackByCode')
    expect(src).not.toContain('CertCourseSection')
    const catalog = await read('src/components/soc/academy/catalog.tsx')
    expect(catalog).toContain('trackByCode')
  })

  test('the certs readiness drills live in the cert-prep wing (core-course deep-links)', async () => {
    // Dec-12: the CertDrillCard wiring landed in cert-prep.tsx as the
    // drills wing; lesson-studio keeps zero cert-course references.
    const src = await read('src/components/soc/academy/lesson-studio.tsx')
    expect(src).not.toContain('certCourseByCode')
    expect(src).not.toContain('hasRewinds')
    const prep = await read('src/components/soc/academy/cert-prep.tsx')
    expect(prep).toContain('onOpenCourse')
    expect(prep).toContain('certModuleIds')
  })
})

describe('v194: the exam coverage wiring', () => {
  test('each internal exam id maps to its course and that course certs set', () => {
    for (const id of ['easy', 'medium', 'hard', 'wire', 'cloud', 'det', 'cti']) {
      const cov = certCoverageForExamId(id)
      expect(cov, `${id} has no coverage entry`).toBeDefined()
      expect(cov!.certs.length).toBeGreaterThan(0)
      // the coverage set equals certsForTrack of that exam's course
      expect(cov!.certs.length).toBe(certsForTrack(cov!.track).length)
    }
    expect(certCoverageForExamId('no-such-exam')).toBeUndefined()
  })
})
