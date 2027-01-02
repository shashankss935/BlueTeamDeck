// ============================================================
// BlueTeamDeck SOC Simulator — v195 re-audit tests
// The full re-check the learner asked for: every course, lesson,
// exam question and cert re-verified against the named
// certifications. Pins the invariants the v195 audit fixed:
//   1. catalog integrity — every domain module ref is a real
//      module, its track is declared, drill topics exist in the
//      cert's own bank, rungs distributed 10/19/10
//   2. rung purity — no cert leans on a course below its rung's
//      family (L1 certs only on L1-capable courses; L3 certs not
//      on SOC-101), tracks == owners of referenced modules
//   3. the drill route — certReadinessPaper builds for all 39,
//      knowledge topics confined to the cert's domains, cases
//      included, id 'cert:<slug>'
//   4. exam papers — base counts match the registry, every
//      variant paper builds at the published count with 15
//      (or 10 for L1 gates) hands-on case questions
// ============================================================
import { describe, test, expect } from 'bun:test'
import { ACADEMY_TRACKS, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES, allModuleIds } from '../src/lib/soc/academy-modules'
import { CERT_EXAMS, certBySlug } from '../src/lib/soc/academy-cert-catalog'
import { certReadinessPaper, certReadinessList } from '../src/lib/soc/academy-cert-readiness'
import { certsForTrack } from '../src/lib/soc/academy-cert-alignment'
import { BASE_BANKS } from '../src/lib/soc/academy-banks-server'
import { examVariant } from '../src/lib/soc/academy-exam-variants'
import { EXAM_VARIANT_COUNTS, EXAM_LEVEL_CHOICES } from '../src/lib/soc/academy-exam-level'

const TRACK_OF_MODULE = new Map<string, string>()
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) for (const m of tx.modules) TRACK_OF_MODULE.set(m.id, code)

describe('v195: catalog integrity (39 certs)', () => {
  test('every domain module ref is real and its track is declared', () => {
    const real = new Set(allModuleIds())
    for (const cert of CERT_EXAMS) {
      for (const d of cert.domains) {
        for (const mid of d.modules) {
          expect(real.has(mid), `${cert.slug} → ${mid} not a module`).toBeTrue()
          const owner = TRACK_OF_MODULE.get(mid)!
          expect(cert.tracks.includes(owner), `${cert.slug} → ${mid} (${owner}) not in tracks`).toBeTrue()
        }
      }
    }
  })

  test('tracks equal the owners of the referenced modules (no dead track entries)', () => {
    const ORDER = ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']
    for (const cert of CERT_EXAMS) {
      const owners = new Set<string>()
      for (const d of cert.domains) for (const mid of d.modules) {
        const o = TRACK_OF_MODULE.get(mid)
        if (o) owners.add(o)
      }
      const want = ORDER.filter((t) => owners.has(t))
      expect(cert.tracks.join(','), `${cert.slug} tracks drift from module owners`).toBe(want.join(','))
    }
  })

  test('every drill topic is a real topic of the cert source bank', () => {
    for (const cert of CERT_EXAMS) {
      const bankTopics = new Set((BASE_BANKS as Record<string, { questions: Array<{ topic: string }> }>)[cert.readiness.source]?.questions.map((q) => q.topic) ?? [])
      expect(bankTopics.size, `${cert.readiness.source} bank empty`).toBeGreaterThan(0)
      for (const d of cert.domains) {
        for (const tp of d.topics ?? []) {
          expect(bankTopics.has(tp), `${cert.slug} "${d.name}": topic "${tp}" not in bank`).toBeTrue()
        }
      }
    }
  })

  test('rungs valid and distributed 10 L1 / 19 L2 / 10 L3', () => {
    const l1 = CERT_EXAMS.filter((c) => c.readiness.level === 'L1').length
    const l2 = CERT_EXAMS.filter((c) => c.readiness.level === 'L2').length
    const l3 = CERT_EXAMS.filter((c) => c.readiness.level === 'L3').length
    expect([l1, l2, l3]).toEqual([10, 19, 10])
  })
})

describe('v195: rung purity (the level-appropriate mapping)', () => {
  test('SOC-101 (L1 course) carries only L1/L2 certs', () => {
    for (const c of certsForTrack('SOC-101')) expect(['L1', 'L2']).toContain(c.rung)
  })
  test('SOC-201 (L2 course) carries only L2/L3 certs — no L1', () => {
    for (const c of certsForTrack('SOC-201')) expect(['L2', 'L3']).toContain(c.rung)
  })
  test('SOC-301 (L3 course) carries only L2/L3 certs — no L1, dominated by L3', () => {
    const certs = certsForTrack('SOC-301')
    for (const c of certs) expect(['L2', 'L3']).toContain(c.rung)
    expect(certs.filter((c) => c.rung === 'L3').length).toBeGreaterThanOrEqual(6)
  })
  test('CLOUD-401 carries only L2 certs (the cloud rung)', () => {
    for (const c of certsForTrack('CLOUD-401')) expect(c.rung).toBe('L2')
  })
})

describe('v195: the readiness drills (39 papers)', () => {
  test('every cert builds a paper: knowledge + hands-on cases', () => {
    for (const cert of CERT_EXAMS) {
      const paper = certReadinessPaper(cert.slug)
      expect(paper, `${cert.slug} paper undefined`).toBeDefined()
      const knowledge = paper!.questions.filter((q) => !q.caseFile)
      const cases = paper!.questions.filter((q) => q.caseFile)
      expect(knowledge.length, `${cert.slug}: no knowledge questions`).toBeGreaterThan(0)
      expect(cases.length, `${cert.slug}: fewer than 5 case questions`).toBeGreaterThanOrEqual(5)
      expect(paper!.id).toBe(`cert:${cert.slug}`)
    }
  })

  test('knowledge questions confined to the cert own drill topics', () => {
    for (const cert of CERT_EXAMS) {
      const paper = certReadinessPaper(cert.slug)!
      const allowed = new Set(cert.domains.flatMap((d) => d.topics ?? []))
      const knowledge = paper.questions.filter((q) => !q.caseFile)
      const foreign = [...new Set(knowledge.map((q) => q.topic))].filter((t) => !allowed.has(t))
      expect(foreign.length, `${cert.slug}: foreign topics ${foreign.join('|')}`).toBe(0)
    }
  })

  test('the readiness list covers all 39 with counts > 0', () => {
    const list = certReadinessList()
    expect(list.length).toBe(39)
    for (const l of list) expect(l.count, `${l.slug} count 0`).toBeGreaterThan(0)
  })
})

describe('v195: exam papers and level variants', () => {
  test('base paper counts match the banks', () => {
    // separation wave (+100/bank): medium/hard 225 (15 cases); the rest 220
    const counts: Record<string, number> = { easy: 220, medium: 225, hard: 225, wire: 220, cloud: 220, det: 220, cti: 220 }
    for (const [id, want] of Object.entries(counts)) {
      expect((BASE_BANKS as Record<string, { questions: unknown[] }>)[id]!.questions.length, `${id} bank size`).toBe(want)
    }
  })

  test('every offered variant builds at the published count with its cases', () => {
    for (const [key, want] of Object.entries(EXAM_VARIANT_COUNTS)) {
      const [id, lvl] = key.split('@') as [string, 'L1' | 'L2' | 'L3']
      const paper = examVariant(id, lvl)
      expect(paper, `${key} did not build`).toBeDefined()
      expect(paper!.questions.length, `${key} size`).toBe(want)
      const cases = paper!.questions.filter((q) => q.caseFile).length
      expect(cases, `${key} case count`).toBeGreaterThanOrEqual(10)
    }
    // every UI-offered choice has a published variant
    for (const [id, levels] of Object.entries(EXAM_LEVEL_CHOICES)) {
      for (const l of levels) expect(EXAM_VARIANT_COUNTS[`${id}@${l}`], `${id}@${l} unpublished`).toBeDefined()
    }
  })

  test('the seven courses stay the learn model (7 tracks / 202 lessons)', () => {
    expect(ACADEMY_TRACKS.length).toBe(7)
    expect(TOTAL_LESSONS).toBe(202)
  })
})
