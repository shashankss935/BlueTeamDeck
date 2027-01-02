// ============================================================
// BlueTeamDeck SOC Simulator — v134 Academy blueprint upgrade tests
// Covers: the 16 technical corrections, the standards register,
// the competency framework data, the Foundation difficulty
// label, the DET-401 bridge lesson (+ KC + module mapping),
// optionNotes plumbing, and SASE/SSE content.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { STANDARDS_REGISTER, CURRICULUM_RELEASE } from '../src/lib/soc/academy-standards'
import {
  COMPETENCY_MATRIX, TRAINING_TECH_STACK, COURSE_PROFILES,
  CAPSTONE_GRADING_DIMENSIONS, CAPSTONE_WEIGHTS, CRITICAL_FAILURES,
  L3_ROLES, LAB_DIFFICULTY_LADDER, CLOUD_SCOPE_DECISION,
} from '../src/lib/soc/academy-competency'
import { DET_BRIDGE_QUIZZES } from '../src/lib/soc/academy-quiz-detbridge'
import { DET_BRIDGE_EXPANSION } from '../src/lib/soc/academy-lessons-detbridge'
import { DIFFICULTIES } from '../src/lib/soc/training/types'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'
import { LESSON_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { insertLessons } from '../src/lib/soc/academy-lesson-insert'
import { ATTACK_META } from '../src/lib/soc/frameworks'

const read = (p: string) => Bun.file(p).text()

describe('v134: standards & release register', () => {
  test('every standards entry has a version, https url, verifiedOn and lessons', () => {
    for (const s of STANDARDS_REGISTER) {
      expect(s.name.length).toBeGreaterThan(0)
      expect(s.version.length).toBeGreaterThan(0)
      expect(s.url.startsWith('https://')).toBe(true)
      expect(/^\d{4}-\d{2}-\d{2}$/.test(s.verifiedOn)).toBe(true)
      expect(s.lessons.length).toBeGreaterThan(0)
    }
  })

  test('the blueprint baselines are all present with the right versions', () => {
    const byName = Object.fromEntries(STANDARDS_REGISTER.map((s) => [s.name, s.version]))
    expect(byName['NIST Cybersecurity Framework']).toBe('CSF 2.0')
    expect(byName['NIST incident response']).toBe('SP 800-61 Rev. 3')
    expect(byName['NIST NICE Framework']).toBe('Components v2.2.0')
    expect(byName['MITRE ATT&CK']).toBe('v20')
    expect(byName['OWASP Top 10']).toBe('Top 10:2025')
    expect(byName['CIS Controls']).toBe('v8.1')
    expect(byName['FIRST TLP']).toBe('TLP 2.0')
    expect(byName['GDPR']).toBe('Articles 33 & 34')
    expect(byName['STIX']).toBe('STIX 2.1')
    expect(byName['CVSS']).toBe('v4.0')
  })

  test('ATTACK_META version agrees with the register', () => {
    expect(ATTACK_META.version).toBe('v20')
  })

  test('the release register states version, date, baseline and known limitations', () => {
    expect(CURRICULUM_RELEASE.version).toBe('v134.0')
    expect(CURRICULUM_RELEASE.released).toBe('2026-11-30')
    expect(CURRICULUM_RELEASE.standardsBaseline).toContain('ATT&CK v20')
    expect(CURRICULUM_RELEASE.changes.length).toBeGreaterThan(4)
    expect(CURRICULUM_RELEASE.knownLimitations.length).toBeGreaterThan(0)
  })
})

describe('v134: competency framework', () => {
  test('the matrix carries the blueprint\'s 8 competencies with all four columns', () => {
    expect(COMPETENCY_MATRIX).toHaveLength(8)
    for (const row of COMPETENCY_MATRIX) {
      expect(row.L1.length).toBeGreaterThan(0)
      expect(row.L2.length).toBeGreaterThan(0)
      expect(row.L3.length).toBeGreaterThan(0)
      expect(row.Specialist.length).toBeGreaterThan(0)
    }
    expect(COMPETENCY_MATRIX.map((r) => r.competency)).toContain('Detection engineering')
    expect(COMPETENCY_MATRIX.map((r) => r.competency)).toContain('Threat intelligence')
  })

  test('the tech stack names the primary platforms for every blueprint area', () => {
    const areas = TRAINING_TECH_STACK.map((t) => t.area)
    for (const a of ['SIEM', 'Endpoint security', 'Network monitoring', 'Windows telemetry', 'Linux telemetry', 'Query languages', 'Malware analysis', 'Cloud', 'Detection engineering', 'Threat intelligence', 'Automation', 'Ticketing']) {
      expect(areas).toContain(a)
    }
    expect(TRAINING_TECH_STACK.find((t) => t.area === 'SIEM')!.primary).toContain('Sentinel')
  })

  test('all 7 courses have entry/exit competencies and workload estimates', () => {
    expect(COURSE_PROFILES).toHaveLength(7)
    for (const c of COURSE_PROFILES) {
      expect(c.entry.length).toBeGreaterThan(0)
      expect(c.exit.length).toBeGreaterThan(3)
      const w = c.workload
      const total = w.guidedLab + w.independentInvestigation + w.capstone + w.certification
      expect(total).toBeGreaterThanOrEqual(18)
      expect(total).toBeLessThanOrEqual(40)
    }
  })

  test('capstone grading: 8 dimensions, weights sum to 100 per course, 4 critical failures', () => {
    expect(CAPSTONE_GRADING_DIMENSIONS).toHaveLength(8)
    expect(Object.keys(CAPSTONE_WEIGHTS)).toHaveLength(7)
    for (const [code, w] of Object.entries(CAPSTONE_WEIGHTS)) {
      expect(w).toHaveLength(8)
      expect(w.reduce((a, b) => a + b, 0)).toBe(100)
    }
    expect(CRITICAL_FAILURES).toHaveLength(4)
    expect(CRITICAL_FAILURES.join(' ').toLowerCase()).toContain('tampering')
    expect(CRITICAL_FAILURES.join(' ').toLowerCase()).toContain('full eradication')
  })

  test('the three L3 roles are defined with depth boundaries', () => {
    expect(L3_ROLES.map((r) => r.title)).toEqual(
      ['Senior SOC / Incident Lead', 'Threat Hunter', 'Detection Strategist'],
    )
    for (const r of L3_ROLES) expect(r.depthBoundary.length).toBeGreaterThan(20)
  })

  test('the lab difficulty ladder has all five labels including Foundation', () => {
    expect(LAB_DIFFICULTY_LADDER.map((l) => l.label)).toEqual(
      ['Foundation', 'Standard', 'Intermediate', 'Advanced', 'Expert'],
    )
  })

  test('the cloud scope decision is Option A (Microsoft+AWS core, GCP/Okta extensions)', () => {
    expect(CLOUD_SCOPE_DECISION.option).toContain('A')
    expect(CLOUD_SCOPE_DECISION.statement).toContain('optional advanced extensions')
  })
})

describe('v134: Foundation difficulty label', () => {
  test('DIFFICULTIES gains foundation as the first, guided entry', () => {
    expect(DIFFICULTIES[0].id).toBe('foundation')
    expect(DIFFICULTIES[0].name).toBe('Foundation')
    expect(DIFFICULTIES).toHaveLength(5)
    // the gentlest settings: no distractor alerts, free hints, low decoys
    expect(DIFFICULTIES[0].noiseAlerts).toEqual([0, 0])
    expect(DIFFICULTIES[0].hintPenalty).toBe(0)
    expect(DIFFICULTIES[0].summaryMinLen).toBeLessThan(DIFFICULTIES[1].summaryMinLen as number)
  })
})

describe('v134: DET-401 bridge', () => {
  test('the bridge lesson exists, leads DET-401 and is in the quiz bank', () => {
    const det = ACADEMY_TRACKS.find((t) => t.code === 'DET-401')!
    expect(det.lessons[0].id).toBe('det-bridge-01')
    expect(det.lessons[0].title.toLowerCase()).toContain('bridge')
    const bank = LESSON_QUIZZES.find((q) => q.id === 'det-bridge-01')
    expect(bank).toBeDefined()
    expect(bank!.questions).toHaveLength(5)
  })

  test('the bridge module maps the bridge lesson with a foundation lab', () => {
    const det = ACADEMY_MODULES['DET-401']
    const m0 = det.modules.find((m) => m.id === 'det401-m0')
    expect(m0).toBeDefined()
    expect(m0!.lessonIds).toEqual(['det-bridge-01'])
    expect(m0!.lab.difficulty).toBe('foundation')
  })

  test('every DET-401 lesson (bridge included) is covered by the upgrade currency blocks', async () => {
    const { DET401_UPGRADE } = await import('../src/lib/soc/academy-upgrade/det-401')
    const det = ACADEMY_TRACKS.find((t) => t.code === 'DET-401')!
    // applyUpgrades appends the upgrade's own newLessons (detu-*) after the base
    // lessons — currency covers base lessons only, so compare the pre-upgrade ids.
    const baseIds = det.lessons.filter((l) => !l.id.startsWith('detu-') && !l.id.startsWith('ddet-') && l.id !== 'det-19702').map((l) => l.id) // det-19702 wired in by the sequence layer after upgrades
    const currencyIds = Object.keys(DET401_UPGRADE.currency)
    expect(currencyIds.sort()).toEqual(baseIds.sort())
    expect(currencyIds).toContain('det-bridge-01')
  })

  test('insertLessons supports the __head__ anchor', () => {
    const base = [{ id: 'a', title: 'A', mins: 1, objectives: [], sections: [], tips: [] } as never]
    const out = insertLessons(base, [{ after: '__head__', lessons: DET_BRIDGE_EXPANSION[0].lessons }])
    expect((out[0] as { id: string }).id).toBe('det-bridge-01')
  })

  test('the prerequisite text no longer requires SOC-301 and names the bridge', async () => {
    const src = await read('src/lib/soc/academy-curriculum-det.ts')
    expect(src).toContain('det-bridge-01')
    expect(src).toContain('SOC-201 required')
    expect(src).not.toContain('SOC-301 recommended')
  })
})

describe('v134: optionNotes (per-option explanations)', () => {
  test('the bridge bank is the first to carry optionNotes aligned with options', () => {
    for (const q of DET_BRIDGE_QUIZZES[0].questions) {
      expect(q.optionNotes).toBeDefined()
      expect(q.optionNotes!.length).toBe(q.options.length - 1 + 1) // authored for wrong options; correct may be present
      expect(q.optionNotes!.length).toBe(q.options.length)
      const wrongNotes = q.optionNotes!.filter((n) => n)
      expect(wrongNotes.length).toBeGreaterThanOrEqual(q.options.length - 1)
    }
  })

  test('the grading route passes optionNotes through in results', async () => {
    const src = await read('src/app/api/soc/academy/quiz/route.ts')
    expect(src).toContain('optionNotes')
  })
  test('the quiz UI renders the why-other-options list', async () => {
    const src = await read('src/components/soc/academy/quiz.tsx')
    expect(src).toContain('Why the other options are wrong')
  })
})

describe('v134: NET-401 SASE/SSE content', () => {
  test('net-16 gains a SASE/SSE section and tip', async () => {
    const src = await read('src/lib/soc/academy-curriculum-net.ts')
    expect(src).toContain('SASE and SSE: the network that moved to the cloud')
    expect(src).toContain('**SASE** (secure access service edge)')
    expect(src).toContain('bypassed the service')
  })
})

describe('v134: the 16 blueprint technical corrections', () => {
  test('Sentinel KQL uses the real Syslog table schema', async () => {
    const src = await read('src/lib/soc/academy-curriculum-l1.ts')
    expect(src).toContain('| parse SyslogMessage with')
    expect(src).not.toContain('SyslogEvent\n')
  })
  test('WMIC is taught as legacy with Get-CimInstance primary', async () => {
    const src = await read('src/lib/soc/academy-curriculum-l1.ts')
    expect(src).toContain('Get-CimInstance Win32_Process')
    expect(src).toContain('deprecated legacy tooling')
  })
  test('auditd argc matches the displayed arguments (argc=5 for a0..a4)', async () => {
    const src = await read('src/lib/soc/academy-enrich-l1.ts')
    expect(src).toContain('argc=5 a0="/usr/bin/curl"')
    expect(src).toContain('argc must equal the number of a-arguments shown')
  })
  test('1102 is investigate-not-prove everywhere (the PROVES residue is gone)', async () => {
    const src = await read('src/lib/soc/academy-enrich-l1.ts')
    expect(src).not.toContain('PROVES intent')
    expect(src).toContain('opens the question rather than closing it')
  })
  test('TLP 1.0 WHITE residue is gone from the MISP lesson', async () => {
    const src = await read('src/lib/soc/academy-curriculum-cti.ts')
    expect(src).not.toContain('WHITE/CLEAR')
    expect(src).toContain('AMBER+STRICT stays inside the recipient organisation')
  })
  test('GDPR: Art. 33 risk exception + Art. 34 threshold + processor duty', async () => {
    // academy-tracks.ts (dead legacy ghost, deleted in cleanup A) used to
    // be pinned here; the live GDPR text is the glossary's.
    const glossary = await read('src/lib/soc/academy-glossary.ts')
    expect(glossary).toContain('unlikely to result in a risk')
    expect(glossary).toContain('high risk')
    expect(glossary).toContain('processor')
    expect(glossary).toContain('Article 33')
    expect(glossary).toContain('Article 34')
  })
  test('Logon Type 9 (NewCredentials) appears in the L1 logon-type table', async () => {
    const src = await read('src/lib/soc/academy-curriculum-l1.ts')
    expect(src).toContain('Type 9 NewCredentials')
  })
  test('OWASP reference is 2025 not 2021', async () => {
    const src = await read('src/lib/soc/academy-enrich-l1.ts')
    expect(src).toContain('OWASP Top 10 (2025 release)')
    expect(src).not.toContain('OWASP Top 10 (2021 release)')
  })
  test('Splunk bin syntax: the legacy inline span is replaced by bin _time', async () => {
    const src = await read('src/lib/soc/academy-enrich-l1.ts')
    expect(src).toContain('| bin _time span=15m')
    expect(src).not.toContain('| stats count by kind, _time span=15m')
  })
  test('logon-type correction text mentions runas /netonly', async () => {
    const src = await read('src/lib/soc/academy-curriculum-l1.ts')
    expect(src).toContain('runas /netonly')
  })
})
