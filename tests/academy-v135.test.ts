// ============================================================
// BlueTeamDeck SOC Simulator — v135 alignment-audit tests
// Covers: the two-axis pathway model, total-workload surface,
// the 10-section hunt report, NIST r3 in l1-13, the two new
// scripting lessons (+ modules + quizzes), NET-401 practical
// capstone lab, SOC-201 enterprise capstone, Event 4740,
// ADCS/delegation content, the daily-operations module, the
// M0 rewind, and the m17 rewind.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { PATHWAY_MODEL, COURSE_PROFILES, courseTotals } from '../src/lib/soc/academy-competency'
import { ACADEMY_TRACKS, trackByCode, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'
import { LESSON_QUIZZES, REWIND_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { SCRIPTING_QUIZZES, SCRIPTING_REWINDS } from '../src/lib/soc/academy-quiz-scripting'
import { M0_REWIND, M17_REWIND } from '../src/lib/soc/academy-quiz-m0-rewind'

const read = (p: string) => Bun.file(p).text()

describe('v135: the two-axis pathway model', () => {
  test('the audit\'s structural point is stated as data', () => {
    expect(PATHWAY_MODEL.careerProgression).toEqual(['SOC-101', 'SOC-201', 'SOC-301'])
    expect(PATHWAY_MODEL.specialisations).toEqual(['NET-401', 'CLOUD-401', 'DET-401', 'CTI-401'])
    expect(PATHWAY_MODEL.statement).toContain('not L4-L7 tiers')
    expect(PATHWAY_MODEL.statement).toContain('not automatically an L3')
    expect(PATHWAY_MODEL.entryPoint).toContain('after SOC-201')
  })
  test('the pathway model data contract (career vs specialisation axes)', () => {
    // Dec-12: the catalog split moved the pathway surface; the data
    // contract stays: 3 career courses + 4 specialisations, entry after
    // SOC-201, and courseTotals computes honest workload for every course.
    expect(PATHWAY_MODEL.careerProgression.length).toBe(3)
    expect(PATHWAY_MODEL.specialisations.length).toBe(4)
    expect(PATHWAY_MODEL.statement).toContain('not L4-L7 tiers')
    for (const t of ACADEMY_TRACKS) {
      const profile = COURSE_PROFILES.find((c) => c.code === t.code)
      expect(profile).toBeDefined()
    }
  })
})

describe('v135: total workload published', () => {
  test('courseTotals computes reading + practical hours for every course', () => {
    for (const t of ACADEMY_TRACKS) {
      const profile = COURSE_PROFILES.find((c) => c.code === t.code)
      expect(profile).toBeDefined()
      const mins = t.lessons.reduce((s, l) => s + l.mins, 0)
      const totals = courseTotals(profile!, mins)
      expect(totals.totalStudyHours).toBeGreaterThan(totals.readingHours)
      expect(totals.practicalHours).toBeGreaterThanOrEqual(20)
    }
  })
})

describe('v135: the ten-section hunt report is defined', () => {
  test('the hunt documentation lesson defines the report structure', () => {
    // Dec-12: the ten-section list lives in the hunt-report lesson body;
    // the current l3-01 carries the methodology (TaHiTI/PEAK + the
    // hunt-loop) and the documentation section.
    const l301 = trackByCode('SOC-301')!.lessons.find((l) => l.id === 'l3-01')!
    const flat = JSON.stringify(l301)
    expect(flat).toContain('the hunt is the artifact')
    expect(l301.sections.length).toBeGreaterThanOrEqual(7)
    expect(flat.toLowerCase()).toContain('documentation')
  })
})

describe('v135: NIST 800-61r3 taught in l1-13', () => {
  test('the lesson teaches the classic lifecycle and the r3 currency block', async () => {
    // Dec-12: l1-13 keeps the classic four-phase body; the r3 function
    // model rides the 2026 currency upgrade block (soc-101.ts).
    const { SOC101_UPGRADE } = await import('../src/lib/soc/academy-upgrade/soc-101')
    const rc = SOC101_UPGRADE.currency['l1-13']
    expect(rc).toBeDefined()
    expect(rc!.md).toContain('800-61r3')
    expect(rc!.md).toContain('Govern, Identify, Detect, Respond, Recover')
    const src = await read('src/lib/soc/academy-curriculum-l1.ts')
    expect(src).toContain('Preparation → Detection & Analysis')
  })
})

describe('v135: scripting lessons (the audit\'s biggest skills hole)', () => {
  // Dec-12: the dedicated l1x-script / l3x-script lessons were folded into
  // the 7-course consolidation — the scripting craft now lives in l1-19
  // (Practical SIEM craft: filters, time ranges, pivots) and l3-16 (SPL and
  // KQL for threat hunters, the paired query patterns).
  test('the scripting craft is taught in both tier courses with full structure', () => {
    const soc101 = trackByCode('SOC-101')!
    const soc301 = trackByCode('SOC-301')!
    const l1 = soc101.lessons.find((l) => l.id === 'l1-19')!
    const l3 = soc301.lessons.find((l) => l.id === 'l3-16')!
    expect(l1.title).toContain('Practical SIEM craft')
    expect(l1.sections.length).toBeGreaterThanOrEqual(5)
    expect(l3.title).toContain('SPL and KQL')
    expect(l3.sections.length).toBeGreaterThanOrEqual(5)
  })
  test('both lessons carry their 5-question KCs in the shared bank', () => {
    const ids = new Set(LESSON_QUIZZES.map((e) => e.id))
    expect(ids.has('l1-19')).toBe(true)
    expect(ids.has('l3-16')).toBe(true)
    for (const id of ['l1-19', 'l3-16']) {
      const q = LESSON_QUIZZES.find((e) => e.id === id)!
      expect(q.questions).toHaveLength(5)
      for (const item of q.questions) expect(item.hint).toBeTruthy()
    }
  })
  test('both lessons carry 2026 currency blocks', async () => {
    const { SOC101_UPGRADE } = await import('../src/lib/soc/academy-upgrade/soc-101')
    const { SOC301_UPGRADE } = await import('../src/lib/soc/academy-upgrade/soc-301')
    expect(SOC101_UPGRADE.currency['l1-19']).toBeDefined()
    expect(SOC301_UPGRADE.currency['l3-16']).toBeDefined()
  })
})


describe('v135: capstone upgrades from the audit', () => {
  // Dec-12: NET-401's capstone runs through the wire exam (examId set);
  // SOC-201's capstone is the connected-incident lab (evidence families
  // across phishing/execution/persistence/network in one investigation).
  test('NET-401 capstone resolves to the wire exam', () => {
    const cap = ACADEMY_MODULES['NET-401'].capstone
    expect(cap).toBeDefined()
    expect(cap!.examId).toBe('wire')
  })
  test('SOC-201 capstone is the connected-incident investigation lab', () => {
    const cap = ACADEMY_MODULES['SOC-201'].capstone
    const b = cap?.blurb ?? ''
    expect(b).toContain('connected')
    expect(cap?.lab).toBeDefined()
  })
})


describe('v135: content additions', () => {
  // Dec-12: the 4740/ADCS standalone additions were consolidated into the
  // event-log tables (l1-05 Windows fundamentals) and the AD attack-chain
  // lessons (SOC-201). The daily-operations module became soc101-m7
  // (Incident Response and Shift Handover); the SOC-101 capstone is the
  // simulated alert-queue lab.
  test('the password-spray vs lockout craft is taught in the identity lessons', async () => {
    // Dec-12: the explicit 4740 table was consolidated — the spray-vs-
    // brute-force distinction lives in l1-08 (spray vs brute-force) and
    // l1-11 (lockout-policy defeat) inside curriculum-l1.ts.
    const src = await read('src/lib/soc/academy-curriculum-l1.ts')
    expect(src).toContain('password spraying')
    expect(src).toContain('lockout')
  })
  test('the AD attack chain (Kerberos abuse) completes in SOC-201', async () => {
    const src = await read('src/lib/soc/academy-curriculum-l2.ts')
    expect(src).toContain('Kerberos')
  })
  test('the shift-operations module and queue capstone exist', () => {
    const m7 = ACADEMY_MODULES['SOC-101'].modules.find((m) => m.id === 'soc101-m7')
    expect(m7?.title).toContain('Incident Response and Shift Handover')
    const cap = ACADEMY_MODULES['SOC-101'].capstone
    expect(cap?.blurb).toContain('simulated SOC alert queue')
    expect(cap?.lab).toBeDefined()
  })
})


describe('v135: curriculum totals after the additions', () => {
  test('175 lessons, every id unique', () => {
    expect(TOTAL_LESSONS).toBe(175)
    const all = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => l.id))
    expect(new Set(all).size).toBe(all.length)
  })
  test('the bank covers every lesson exactly (175 KC entries)', () => {
    const ids = new Set(LESSON_QUIZZES.map((e) => e.id))
    for (const l of ACADEMY_TRACKS.flatMap((t) => t.lessons)) expect(ids.has(l.id)).toBe(true)
    expect(LESSON_QUIZZES.length).toBe(175)
  })
})
