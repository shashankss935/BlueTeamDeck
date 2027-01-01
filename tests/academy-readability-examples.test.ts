import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { splitDenseParagraph } from '../src/components/soc/academy/markdown'
import { quickExampleForLesson } from '../src/lib/soc/academy-lesson-examples'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'

const read = (rel: string) => readFileSync(join(import.meta.dir, '..', rel), 'utf8')

describe('Academy readability & example-first upgrades', () => {
  test('splitDenseParagraph breaks long walls into breathable beats without tearing IPs, filenames, or e.g.', () => {
    const wall =
      'An analyst checks host 10.20.14.18 first during triage, e.g. process lineage and command line. ' +
      'Look closely at winword.exe spawning `powershell.exe -enc` because that often indicates a macro drop. ' +
      'Compare the observed activity against the 30-day peer baseline before deciding to isolate. ' +
      'Example: if only one finance laptop spawned an unsigned updater overnight, escalate with the full process tree.'
    const beats = splitDenseParagraph(wall)
    expect(beats.length).toBeGreaterThanOrEqual(3)
    expect(beats.some((b) => b.includes('10.20.14.18'))).toBe(true)
    expect(beats.some((b) => b.includes('e.g. process lineage'))).toBe(true)
    expect(beats.some((b) => b.includes('winword.exe'))).toBe(true)
    expect(beats.some((b) => b.startsWith('Example:'))).toBe(true)
  })

  test('short paragraphs stay intact', () => {
    const short = 'DNS maps human names to IP addresses. Check NXDOMAIN spikes first.'
    expect(splitDenseParagraph(short)).toEqual([short])
  })

  test('quickExampleForLesson covers 100% of all 175 lessons and curates every track', () => {
    let total = 0
    for (const track of ACADEMY_TRACKS) {
      let curatedInTrack = 0
      for (const lesson of track.lessons) {
        total++
        const ex = quickExampleForLesson(lesson)
        expect(ex, `missing quick example for ${lesson.id}`).not.toBeNull()
        expect(ex!.analogy.length).toBeGreaterThan(10)
        expect(ex!.sample.length).toBeGreaterThan(5)
        expect(ex!.takeaway.length).toBeGreaterThan(10)
        if (ex!.curated) curatedInTrack++
      }
      expect(curatedInTrack, `expected curated examples in ${track.code}`).toBeGreaterThanOrEqual(1)
    }
    expect(total).toBe(175)
  })

  test('LessonStudio and CourseCard wire example-first UX cleanly', () => {
    const studio = read('src/components/soc/academy/lesson-studio.tsx')
    expect(studio).toContain('quickExampleForLesson')
    expect(studio).toContain('Easy read')
    expect(studio).toContain('Quick examples')
    expect(studio).toContain('Full text')
    expect(studio).toContain('See sample log:')
    expect(studio).toContain('Does NOT prove alone:')
    const catalog = read('src/components/soc/academy/catalog.tsx')
    expect(catalog).toContain('worked ·')
    expect(catalog).toContain('logs')
    expect(catalog).toContain('previewTopics')
  })
})
