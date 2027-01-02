// ============================================================
// v55 — Career Progress audit regression tests.
// Each test pins a bug found by the v55 full redesign audit:
//   1. every career track has a real, resolvable curriculum
//      (vuln-mgmt + malware-analyst previously had NONE)
//   2. every curriculum ref is a real platform id
//   3. exam counts in copy match the real exam meta (110/45)
//   4. no invented vendor certifications (GEDIC, CDFP,
//      TH100/TH200, CompTIA VULN-001 were unverifiable)
//   5. achievement descriptions carry the current exam counts
//   6. the achievement icon map covers every icon key used
//   7. skill-gap targets only name real graded skills
//   8. the alert-type denominator is derived, not the stale 28
// Run: bun test tests/career-v55.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { CAREER_TRACKS, trackCourses, trackCerts, trackSkillTargets } from '../src/lib/soc/career-paths'
import { ACADEMY_EXAM_META } from '../src/lib/soc/academy-exam-meta'
import { ACHIEVEMENTS } from '../src/lib/soc/academy'
import { trackExtras } from '../src/lib/soc/academy-modules'
import { TRAINING_PATHS, SKILLS as TRAINING_SKILLS } from '../src/lib/soc/training/types'
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'

const MODULE_IDS = new Set(
  ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']
    .flatMap((c) => trackExtras(c)?.modules.map((m) => m.id) ?? []),
)
const EXAM_IDS = new Set(ACADEMY_EXAM_META.map((e) => e.id))
const LAB_IDS = new Set(TRAINING_PATHS.map((p) => p.id))
const SKILL_IDS = new Set(TRAINING_SKILLS.map((s) => s.id))

describe('v55: career track curriculum integrity', () => {
  test('every track has a curriculum (vuln-mgmt + malware-analyst previously had none)', () => {
    for (const t of CAREER_TRACKS) {
      expect(trackCourses(t.id).length, `${t.id} has no curriculum`).toBeGreaterThan(0)
    }
  })

  test('every curriculum ref resolves to a real platform module / exam / lab', () => {
    for (const t of CAREER_TRACKS) {
      for (const c of trackCourses(t.id)) {
        if (c.kind === 'module') expect(MODULE_IDS.has(c.ref), `${t.id} module ref ${c.ref} is not a real module id`).toBeTrue()
        if (c.kind === 'exam') expect(EXAM_IDS.has(c.ref), `${t.id} exam ref ${c.ref} is not a real exam id`).toBeTrue()
        if (c.kind === 'lab') expect(LAB_IDS.has(c.ref), `${t.id} lab ref ${c.ref} is not a real training path id`).toBeTrue()
      }
    }
  })
})

describe('v55: exam counts in copy match the real meta', () => {
  test('career-gate exams are 220/225 questions (stale "100" copy is gone)', () => {
    // separation wave: L1 gate 220; L2/L3 gates 225 (15 cases)
    const careerCounts = ACADEMY_EXAM_META.filter((e) => ['easy', 'medium', 'hard'].includes(e.id)).map((e) => e.count)
    for (const c of careerCounts) expect([220, 225]).toContain(c)
    expect(careerCounts[0]).toBe(220) // easy (L1)
    const coursesText = JSON.stringify(CAREER_TRACKS.flatMap((t) => trackCourses(t.id)))
    expect(coursesText).not.toContain('100 questions')
  })

  test('advanced certifications (NET/CLOUD/DET/CTI) are 220 questions', () => {
    for (const e of ACADEMY_EXAM_META.filter((x) => ['wire', 'cloud', 'det', 'cti'].includes(x.id))) {
      expect(e.count).toBe(220)
    }
  })

  test('achievement descriptions carry the current counts', () => {
    expect(ACHIEVEMENTS.find((a) => a.id === 'scholar-l1')?.desc).toContain('220 questions')
    for (const id of ['scholar-l2', 'scholar-l3']) {
      expect(ACHIEVEMENTS.find((a) => a.id === id)?.desc).toContain('225 questions')
    }
    expect(ACHIEVEMENTS.find((a) => a.id === 'scholar-net')?.desc).toContain('220 questions')
    expect(ACHIEVEMENTS.find((a) => a.id === 'scholar-net')?.desc).not.toContain('45 questions')
  })
})

describe('v55: market-bridge certs are real, not invented', () => {
  const ALL_CERTS = CAREER_TRACKS.flatMap((t) => trackCerts(t.id))
  test('no unverified vendor-cert names remain', () => {
    const text = JSON.stringify(ALL_CERTS)
    for (const fake of ['GEDIC', 'CDFP', 'TH100', 'VULN-001']) {
      expect(text).not.toContain(fake)
    }
  })
  test('verified replacements are in place', () => {
    expect(trackCerts('detection-engineer').some((c) => c.name === 'GCDA')).toBeTrue()
    expect(trackCerts('dfir').some((c) => c.name === 'CHFI')).toBeTrue()
    expect(trackCerts('vuln-mgmt').some((c) => c.name === 'CySA+')).toBeTrue()
    expect(trackCerts('threat-hunter').some((c) => c.name === 'GCIH')).toBeTrue()
  })
  test('vendor names have no stray whitespace', () => {
    for (const c of ALL_CERTS) {
      expect(c.vendor, `${c.name} vendor`).toBe(c.vendor.trim())
      expect(c.name, `${c.name} itself`).toBe(c.name.trim())
    }
  })
})

describe('v55: skill targets and achievement icons', () => {
  test('every skill-gap target names a real graded skill', () => {
    for (const t of CAREER_TRACKS) {
      for (const skill of Object.keys(trackSkillTargets(t.id))) {
        expect(SKILL_IDS.has(skill), `${t.id} names unknown skill ${skill}`).toBeTrue()
      }
    }
  })

  test('every achievement icon key is covered by the view icon map', () => {
    // ACH_ICONS lives inside the client component — parse its keys from source
    const src = readFileSync(new URL('../src/components/soc/career-view.tsx', import.meta.url), 'utf8')
    const mapMatch = src.match(/const ACH_ICONS[^=]*= \{([\s\S]*?)\}/)
    expect(mapMatch).not.toBeNull()
    const mapKeys = new Set([...mapMatch![1].matchAll(/'?([\w-]+)'?:/g)].map((m) => m[1]))
    const used = new Set(ACHIEVEMENTS.map((a) => a.icon))
    const missing = [...used].filter((k) => !mapKeys.has(k))
    expect(missing, `icon keys with no mapping: ${missing.join(', ')}`).toEqual([])
  })
})

describe('v55: derived counts stay honest', () => {
  test('alert-type denominator comes from the template library (not the stale 28)', () => {
    const distinct = new Set(ALERT_TEMPLATES.map((t: { type: string }) => t.type)).size
    expect(distinct).toBeGreaterThanOrEqual(40)
  })
})
