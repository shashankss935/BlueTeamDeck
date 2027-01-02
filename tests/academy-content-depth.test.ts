// Batch B — Academy content-depth regression tests.
// 31 depth lessons / 12 modules closing rating-report gaps (8 thin
// duplicates retired 2027-01-02, merged into core), graded
// artifact packs for VM-like terminal/labs (Guide OFF), honest counts.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ACADEMY_TRACKS, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES, allModuleIds } from '../src/lib/soc/academy-modules'
import { DEPTH_LESSON_IDS, DEPTH_MODULES } from '../src/lib/soc/academy-depth'
import { lessonQuiz, rewindQuiz } from '../src/lib/soc/academy-quiz-bank'
import { ARTIFACT_PACKS, artifactPacksForLesson } from '../src/lib/soc/academy-artifact-packs'
import { gradeArtifactPack } from '../src/lib/soc/academy-artifact-packs-server'
import { loadLiveExample } from '../src/lib/soc/academy-live-examples/types'

describe('Batch B content depth', () => {
  test('214 lessons in 104 modules; depth layers are 31 lessons / 12 modules', () => {
    expect(TOTAL_LESSONS).toBe(214)
    expect(allModuleIds().length).toBe(104)
    expect(DEPTH_LESSON_IDS.length).toBe(31)
    expect(Object.values(DEPTH_MODULES).flat().length).toBe(12)
    const counts = Object.fromEntries(ACADEMY_TRACKS.map((t) => [t.code, t.lessons.length]))
    expect(counts).toEqual({
      'SOC-101': 42, 'SOC-201': 31, 'SOC-301': 35, 'NET-401': 32,
      'CLOUD-401': 29, 'DET-401': 22, 'CTI-401': 23,
    })
  })

  test('gap topics are taught by depth lessons', () => {
    const blob = ACADEMY_TRACKS.flatMap((t) => t.lessons)
      .filter((l) => DEPTH_LESSON_IDS.includes(l.id))
      .map((l) => JSON.stringify(l)).join(' ')
    for (const needle of [
      'MFT', 'USN', 'evtx', 'config extraction', 'Sentinel', 'Defender for Endpoint',
      'Defender for Office', 'Defender for Identity', 'EPSS', 'SBOM', 'Zero Trust',
      'Kerberoasting', 'DCSync', 'ADCS', 'MISP', 'OpenCTI', 'tshark', 'DMARC',
    ]) expect(blob).toContain(needle)
  })

  test('every depth lesson has enrichment, live example and 5-question KC', async () => {
    for (const track of ACADEMY_TRACKS) {
      for (const lesson of track.lessons.filter((l) => DEPTH_LESSON_IDS.includes(l.id))) {
        expect(lesson.intro?.length).toBeGreaterThan(20)
        expect(lesson.baseline?.length).toBeGreaterThanOrEqual(3)
        expect(lesson.evidence?.length).toBeGreaterThanOrEqual(1)
        expect(lesson.evidence?.[0]?.source.toLowerCase()).toContain('synthetic')
        expect(lesson.worked).toBeDefined()
        expect(lesson.practice).toBeDefined()
        expect(lessonQuiz(lesson.id)?.questions.length).toBe(5)
        const ex = await loadLiveExample(track.code, lesson.id)
        expect(ex).not.toBeNull()
        expect(ex?.source).toContain('SIMULATED')
      }
    }
    for (const mods of Object.values(DEPTH_MODULES)) {
      for (const m of mods) expect(rewindQuiz(m.id)?.questions.length).toBe(5)
    }
  })

  test('module order matches curriculum order per track', () => {
    for (const track of ACADEMY_TRACKS) {
      const covered = (ACADEMY_MODULES[track.code]?.modules ?? []).flatMap((m) => m.lessonIds)
      expect(covered).toEqual(track.lessons.map((l) => l.id))
    }
  })

  test('artifact packs: VM files, graded tasks, Guide OFF, no client answers', () => {
    expect(ARTIFACT_PACKS.length).toBe(7)
    for (const pack of ARTIFACT_PACKS) {
      expect(pack.guideOff).toBe(true)
      expect(pack.simulated).toBe(true)
      expect(pack.vm.files.length).toBeGreaterThanOrEqual(2)
      expect(pack.tasks.length).toBeGreaterThanOrEqual(4)
      for (const id of pack.lessonIds) expect(DEPTH_LESSON_IDS).toContain(id)
    }
    expect(artifactPacksForLesson('d301-06').length).toBeGreaterThanOrEqual(1)
    expect(artifactPacksForLesson('dcloud-06').length).toBeGreaterThanOrEqual(1)
    const clientSrc = readFileSync(join(import.meta.dir, '../src/lib/soc/academy-artifact-packs.ts'), 'utf8')
    expect(clientSrc).not.toContain('ACCEPTED')
    expect(clientSrc.toLowerCase()).not.toContain('hint:')
  })

  test('server grader scores exact answers and rejects wrong/empty', () => {
    const perfect = gradeArtifactPack('pack-phishing', {
      t1: 'DMARC', t2: 'corp-payroll.example', t3: '2', t4: 'text/html', t5: 'PH-2027-014',
    })
    expect(perfect.pct).toBe(100)
    expect(perfect.passed).toBe(true)
    const empty = gradeArtifactPack('pack-phishing', {})
    expect(empty.score).toBe(0)
    expect(empty.passed).toBe(false)
    const partial = gradeArtifactPack('pack-ad-attacks', { t1: '43', t2: 'wrong' })
    expect(partial.perTask[0]?.correct).toBe(true)
    expect(partial.perTask[1]?.correct).toBe(false)
    expect(() => gradeArtifactPack('nope', {})).toThrow()
  })
})
