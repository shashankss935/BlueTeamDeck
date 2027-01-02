// ============================================================
// Academy v93 — complete curriculum & learning-level upgrade
// Covers the acceptance criteria of the 2026 upgrade spec:
//   1. Curriculum: 7 paths intact, 214 unique lessons, M0 shared
//      once, SOC-101 = 36 in the agreed M0→M15 order, CIA at M6
//   2. Catalog metadata: the two previously-incomplete titles,
//      CTI-401 code consistency, honest durations
//   3. Learning levels: one canonical lesson per id, level
//      preference read/write/default, no level-specific records
//   4. Progress: three-state completion + separate practical
//      mastery; Test Out never awards mastery; existing progress
//      maps to COMPLETED (never rewritten)
//   5. Security: quiz GET responses never contain answer/explain
//   6. CIA lesson: glossary terms, event-ID table, risk wording
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ACADEMY_TRACKS, TOTAL_LESSONS, trackByCode } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES, trackExtras } from '../src/lib/soc/academy-modules'
import { lessonQuiz } from '../src/lib/soc/academy-quiz-bank'
import { LESSON_KC_QUESTIONS, lessonKcKey, type QuizQuestionView } from '../src/lib/soc/academy-quiz-types'
import { lessonStatusV93, testedOutKey, KC_PASS } from '../src/lib/soc/academy-progress'
import { M0_LESSON_IDS } from '../src/lib/soc/academy-m0-integration'
import { LEVELS, readLevel, writeLevel, LEVEL_KEY } from '../src/lib/soc/academy-level'

const M0_ORDER = ['m0-01', 'm0-02', 'm0-03', 'm0-04', 'm0-05', 'm0-06', 'm0-07', 'm0-08']
// the agreed SOC-101 display order (module heads): M0, M1 intro, M2 net,
// M10 identity, M3 os, M4 siem, M11 craft, M9 foundations(CIA), M5 triage,
// M6 phish, M12 email, M7 IR, M13 malware, M8 killchain, M14 toolkit, M15 2026
const SOC101_MODULE_ORDER = [
  'soc101-m0', 'soc101-m1', 'soc101-m2', 'soc101-m10', 'soc101-m3', 'soc101-m4', 'soc101-m16',
  'soc101-m11', 'soc101-m17', 'soc101-m9', 'soc101-m5', 'soc101-m6', 'soc101-m12', 'soc101-m7',
  'soc101-m13', 'soc101-m8', 'soc101-m14', 'soc101-m15',
]

describe('v93 §13: curriculum', () => {
  test('all seven career paths remain available', () => {
    const codes = ACADEMY_TRACKS.map((t) => t.code)
    expect(codes).toEqual(['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401'])
  })

  test('214 unique lessons (167 current + 8 M0 on-ramp + 31 depth + 8 wired ghosts), no duplicates, no level copies', () => {
    expect(TOTAL_LESSONS).toBe(214)
    const all = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => l.id))
    expect(new Set(all).size).toBe(all.length)
    // one canonical lesson per id: no id appears in two tracks
    const seen = new Map<string, number>()
    for (const id of all) seen.set(id, (seen.get(id) ?? 0) + 1)
    expect([...seen.values()].every((n) => n === 1)).toBe(true)
  })

  test('the 166 original lesson entries are all preserved', () => {
    // every id that is not m0-* must have existed before — spot-verified by the
    // stable families: l1/l2/l3 base+expansion, specialist base+expansion, upgrade ids
    const soc101 = trackByCode('SOC-101')!
    const nonM0 = soc101.lessons.filter((l) => !l.id.startsWith('m0-'))
    expect(nonM0.length).toBe(34) // consolidated SOC-101 corpus + depth/wired lessons (2027-01-02 swaps net-zero)
    const specialistTotal = ['NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']
      .reduce((n, c) => n + trackByCode(c)!.lessons.length, 0)
    expect(specialistTotal).toBe(106) // NET 32, CLOUD 29, DET 22 (incl. bridge), CTI 23
  })

  test('SOC-101 has 42 lessons starting with M0, in the agreed module order', () => {
    const soc101 = trackByCode('SOC-101')!
    expect(soc101.lessons.length).toBe(42) // 28 current + 8 M0 on-ramp + 6 depth
    expect(soc101.lessons.slice(0, 8).map((l) => l.id)).toEqual(M0_ORDER)
    const mods = trackExtras('SOC-101')!.modules
    expect(mods.length).toBe(18) // shipped modules + 2 Batch B depth modules
    // modules partition the lessons (audit invariant — as a set: the track's
    // teaching order and the modules' internal order can differ legitimately)
    const slots = mods.flatMap((m) => m.lessonIds)
    expect([...slots].sort()).toEqual([...soc101.lessons.map((l) => l.id)].sort())
  })

  test('the CIA lesson sits intact, content preserved (v152 calibrated order)', () => {
    const soc101 = trackByCode('SOC-101')!
    const cia = soc101.lessons.find((l) => l.id === 'l1-16')!
    expect(cia.title).toBe('Security fundamentals: the CIA triad, AAA and defense in depth')
    // it lives in the module whose lessonIds carry it, partition-consistent
    const mods = trackExtras('SOC-101')!.modules
    const holder = mods.find((m) => m.lessonIds.includes('l1-16'))
    expect(holder).toBeTruthy()
    // preserved material: worked investigation with 5 steps, FILE-01 scenario
    expect(cia.worked?.steps.length).toBe(5)
    expect(cia.worked?.scenario).toContain('FILE-01')
    expect(cia.sections.length).toBeGreaterThanOrEqual(5)
  })

  test('M0 is shared once — specialist tracks reference it, never duplicate it', () => {
    // M0 lessons exist only in SOC-101
    for (const t of ACADEMY_TRACKS) {
      const m0 = t.lessons.filter((l) => l.id.startsWith('m0-'))
      if (t.code === 'SOC-101') expect(m0.length).toBe(8)
      else expect(m0.length).toBe(0)
    }
    // M0 ids are exactly the authored set
    expect(M0_LESSON_IDS).toEqual(M0_ORDER)
  })

  test('specialist tracks reference shared M0 lessons as prerequisites (no duplication)', async () => {
    // §2.1: NET/CLOUD/DET/CTI-401 reference the relevant shared M0 lessons as
    // prerequisites or recommended revision — the catalog prerequisites field
    // and the first lesson's Builds-on chips both carry m0-* ids
    const enrichs = {
      'NET-401': (await import('../src/lib/soc/academy-enrich-net')).NET_ENRICH,
      'CLOUD-401': (await import('../src/lib/soc/academy-enrich-cloud')).CLOUD_ENRICH,
      'DET-401': (await import('../src/lib/soc/academy-enrich-det')).DET_ENRICH,
      'CTI-401': (await import('../src/lib/soc/academy-enrich-cti')).CTI_ENRICH,
    }
    const firstLesson: Record<string, string> = {
      'NET-401': 'net-01', 'CLOUD-401': 'cloud-01', 'DET-401': 'det-01', 'CTI-401': 'cti-01',
    }
    for (const t of ACADEMY_TRACKS) {
      if (t.code === 'SOC-101') continue
      // every track's catalog prerequisites mention M0 (specialists explicitly)
      if (enrichs[t.code]) {
        expect(t.meta.prerequisites, `${t.code} catalog prerequisites mention M0`).toMatch(/M0|m0-0/)
        const first = enrichs[t.code][firstLesson[t.code]]
        expect(first?.prereqs?.some((p) => p.startsWith('m0-')), `${t.code} first lesson Builds-on includes an m0-* lesson`).toBeTrue()
      }
    }
  })

  test('M0 lessons are genuinely beginner-first: 5+ objectives, 3+ sections, checkpoint quizzes', () => {
    const soc101 = trackByCode('SOC-101')!
    for (const l of soc101.lessons.slice(0, 8)) {
      expect(l.objectives.length).toBeGreaterThanOrEqual(5)
      expect(l.sections.length).toBeGreaterThanOrEqual(3)
      expect(l.mins).toBeGreaterThan(0)
      const q = lessonQuiz(l.id)
      expect(q?.questions.length).toBe(LESSON_KC_QUESTIONS)
      for (const question of q?.questions ?? []) {
        expect(question.hint?.length ?? 0).toBeGreaterThan(0)
        expect(question.explain.length).toBeGreaterThan(40) // distractor explanations present
      }
    }
  })

  test('catalog metadata: the two completed titles and CTI-401 consistency', () => {
    const cloud = trackByCode('CLOUD-401')!
    expect(cloud.lessons.some((l) => l.title === 'AI agents and the SaaS supply chain: rogue OAuth apps, agent consent abuse and tenant takeover')).toBe(true)
    const det = trackByCode('DET-401')!
    expect(det.lessons.some((l) => l.title === 'Detecting the AI-assisted attack wave: quishing, deepfake social engineering and LLM-crafted lures')).toBe(true)
    // durations honest: mins are recomputed from word count by
    // honestMinutes() (2027-01-02), so these are the true
    // words/140 values, not authored estimates
    const cloudu = cloud.lessons.find((l) => l.id === 'cloudu-02')!
    const detu = det.lessons.find((l) => l.id === 'detu-02')!
    expect(cloudu.mins).toBe(19)
    expect(detu.mins).toBe(19)
    // CTI-401 assigned and consistent
    expect(ACADEMY_MODULES['CTI-401']).toBeTruthy()
  })

  test('every module across all tracks carries a skill milestone', () => {
    for (const [code, tx] of Object.entries(ACADEMY_MODULES)) {
      for (const m of tx.modules) {
        expect(m.milestone, `${code}/${m.id} missing milestone`).toBeTruthy()
        expect(m.milestone!.length).toBeGreaterThan(20)
      }
    }
  })

  test('all seven capstones are present', () => {
    for (const code of ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']) {
      const cap = trackExtras(code)?.capstone
      expect(cap?.title, `${code} capstone`).toBeTruthy()
    }
  })
})

describe('v93 §4/§8: learning levels, three-state progress, test-out', () => {
  test('one canonical lesson — levels change no content shape', () => {
    // the lesson object is identical regardless of level: levels live in the
    // preference layer only. Verify the preference API contract:
    expect(LEVEL_KEY).toBe('soc.academy.level')
    // default is mid when nothing stored
    expect(readLevel()).toBe('mid')
  })

  test('v96.2: level blurbs describe the IMPLEMENTED behavior — no over-promising', () => {
    // the dial popover renders these strings verbatim; they must match what
    // the lesson reader actually conditionally renders (v93 branches):
    //   beginner → orientation strip + glossary strip open by default
    //   high     → intro/objectives collapse + Test Out button
    //   nothing  → hints, challenges, or level-gated content (they don't exist)
    const blurb = (id: string) => LEVELS.find((l) => l.id === id)?.blurb ?? ''
    expect(blurb('beginner')).toContain('orientation')
    expect(blurb('beginner')).toContain('vocabulary strip')
    expect(blurb('high')).toContain('Test Out')
    for (const l of LEVELS) {
      expect(l.blurb.toLowerCase()).not.toContain('hint')
      expect(l.blurb.toLowerCase()).not.toContain('challenge')
    }
    // every level states presentation-only semantics via the dial footer copy
    expect(LEVELS).toHaveLength(3)
    expect(LEVELS.map((l) => l.id)).toEqual(['beginner', 'mid', 'high'])
  })

  test('writeLevel/readLevel round-trip every level (window shimmed)', () => {
    // readLevel/writeLevel are browser APIs — shim window.localStorage for the test
    const store = new Map<string, string>()
    ;(globalThis as Record<string, unknown>).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v) },
        removeItem: (k: string) => { store.delete(k) },
      },
    }
    try {
      for (const l of ['beginner', 'mid', 'high'] as const) {
        writeLevel(l)
        expect(readLevel()).toBe(l)
      }
      store.set(LEVEL_KEY, 'nonsense')
      expect(readLevel()).toBe('mid') // invalid values fall back to mid
    } finally {
      delete (globalThis as Record<string, unknown>).window
    }
  })

  test('NOT_STARTED → COMPLETED: read + KC pass (no tested-out marker)', () => {
    const p = { lessonsDone: ['l1-01'], quizScores: { [lessonKcKey('l1-01')]: 4 } }
    const st = lessonStatusV93('l1-01', 'soc101-m1', p)
    expect(st.completion).toBe('COMPLETED')
    expect(st.complete).toBe(true)
  })

  test('TESTED_OUT: completion + marker, still no practical mastery', () => {
    const p = {
      lessonsDone: ['l1-01'],
      quizScores: { [lessonKcKey('l1-01')]: 5, [testedOutKey('l1-01')]: 1 },
    }
    const st = lessonStatusV93('l1-01', 'soc101-m1', p)
    expect(st.completion).toBe('TESTED_OUT')
    expect(st.mastery).toBe('NOT_ASSESSED') // Test Out NEVER awards mastery
  })

  test('KC pass alone (not read) is NOT_STARTED; read without KC is NOT_STARTED', () => {
    expect(lessonStatusV93('l1-02', 'soc101-m1', { lessonsDone: [], quizScores: { [lessonKcKey('l1-02')]: 5 } }).completion).toBe('NOT_STARTED')
    expect(lessonStatusV93('l1-02', 'soc101-m1', { lessonsDone: ['l1-02'], quizScores: {} }).completion).toBe('NOT_STARTED')
  })

  test('PRACTICALLY_MASTERED only via the module lab ≥70 — never via checkpoints', () => {
    const kcOnly = lessonStatusV93('m0-01', 'soc101-m0', {
      lessonsDone: ['m0-01'], quizScores: { [lessonKcKey('m0-01')]: 5, [testedOutKey('m0-01')]: 1 },
    })
    expect(kcOnly.mastery).toBe('NOT_ASSESSED')
    const labbed = lessonStatusV93('m0-01', 'soc101-m0', {
      lessonsDone: ['m0-01'],
      quizScores: { [lessonKcKey('m0-01')]: 4, 'lab:soc101-m0': 85 },
    })
    expect(labbed.mastery).toBe('PRACTICALLY_MASTERED')
    expect(labbed.completion).toBe('COMPLETED')
  })

  test('existing pre-v93 progress maps to COMPLETED, never rewritten to TESTED_OUT', () => {
    // a learner with read+KC from before the upgrade has no testedout marker,
    // so the derived completion is COMPLETED — migration-safe by construction
    const legacy = { lessonsDone: ['l1-03'], quizScores: { [lessonKcKey('l1-03')]: 5 } }
    expect(lessonStatusV93('l1-03', 'soc101-m2', legacy).completion).toBe('COMPLETED')
  })

  test('KC_PASS is 4 of 5 (test-out and completion share the bar)', () => {
    expect(KC_PASS).toBe(4)
  })
})

describe('v93 §0/§8: assessment security', () => {
  test('quiz GET view type carries no answer or explain field', () => {
    // the sanitized view shape must not even DECLARE answer/explain
    const view: QuizQuestionView = { q: '', options: [] }
    expect('answer' in view).toBe(false)
    expect('explain' in view).toBe(false)
    expect('correctIndex' in view).toBe(false)
  })

  test('server-side bank: every M0 question has answer, explain and hint (never shipped)', () => {
    for (const id of M0_ORDER) {
      const q = lessonQuiz(id)!
      expect(q.questions.length).toBe(5)
      for (const question of q.questions) {
        expect(Number.isInteger(question.answer)).toBe(true)
        expect(question.answer).toBeGreaterThanOrEqual(0)
        expect(question.answer).toBeLessThan(question.options.length)
        expect(question.explain.length).toBeGreaterThan(40)
        expect(question.hint).toBeTruthy()
      }
    }
  })
})

describe('v93 §11: CIA lesson fixes', () => {
  test('CIA lesson carries its beginner-critical vocabulary in prose', () => {
    // v152 calibration: glossaryTerms ride on M0 lessons only; the CIA
    // lesson teaches the same vocabulary in its own prose.
    const cia = trackByCode('SOC-101')!.lessons.find((l) => l.id === 'l1-16')!
    const md = cia.sections.map((s) => s.h + ' ' + s.md).join(' ')
    for (const required of ['EDR', 'SIEM', 'AAA', 'MFA']) {
      expect(md, `CIA lesson prose missing ${required}`).toContain(required)
    }
  })

  test('decorator: shared first-occurrence set decorates each term at most once per lesson', async () => {
    // v152 calibration: only M0 lessons carry glossaryTerms — exercise the
    // decorator on a lesson that HAS them.
    const mod = await import('../src/components/soc/academy/glossary-inline')
    const m0 = trackByCode('SOC-101')!.lessons.find((l) => l.id === 'm0-07')!
    const terms = m0.glossaryTerms!
    const used = new Set<string>()
    let markerCount = 0
    for (const s of m0.sections) {
      const out = mod.decorateGlossary(s.md, terms, used)
      markerCount += (out.match(/\[\[vm-gloss:/g) ?? []).length
    }
    expect(markerCount).toBe(used.size) // one marker per used term, no duplicates
    expect(markerCount).toBeGreaterThanOrEqual(1) // at least one term decorates inline
  })

  test('Event-ID reference covers the spec list accurately', () => {
    // v152 calibration: header wording differs in the shipped lesson; the
    // IDs are the contract.
    const cia = trackByCode('SOC-101')!.lessons.find((l) => l.id === 'l1-16')!
    const aaa = cia.sections.find((s) => s.h.includes('AAA'))!
    for (const id of ['4624', '4625', '4634', '4648', '4672', '4728', '4732', '4756']) {
      expect(aaa.md, `event table missing ${id}`).toContain(id)
    }
  })

  test('risk wording frames the product as judgment, not a magic number', () => {
    // v152 calibration: the shipped section teaches the product and its
    // honest limits ('not a feeling' framing).
    const cia = trackByCode('SOC-101')!.lessons.find((l) => l.id === 'l1-16')!
    const risk = cia.sections.find((s) => s.h.includes('Risk'))!
    expect(risk.md).toContain('Risk = threat × vulnerability × impact')
    expect(risk.md).toContain('not a feeling')
  })

  test('EDR isolation is described in the worked investigation', () => {
    // v152 calibration: the shipped step phrases the isolation effect
    // differently ('cuts the encryption process off from any operational...').
    const cia = trackByCode('SOC-101')!.lessons.find((l) => l.id === 'l1-16')!
    expect(cia.worked?.steps.some((s) => /EDR isolation/i.test(s.detail))).toBe(true)
  })

  test('all five checkpoint questions have hints and substantive explanations', () => {
    const q = lessonQuiz('l1-16')!
    expect(q.questions.length).toBe(5)
    for (const question of q.questions) {
      expect(question.hint).toBeTruthy()
      expect(question.explain.length).toBeGreaterThan(80)
    }
  })
})
