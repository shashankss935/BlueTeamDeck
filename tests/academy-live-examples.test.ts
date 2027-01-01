import { describe, expect, test } from 'bun:test'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import {
  loadLiveExample,
  matchingLineIndices,
  scoreSignalChallenge,
  tierForTrack,
  type LiveExampleFormat,
  type PivotDialect,
  type SpotTone,
} from '../src/lib/soc/academy-live-examples/types'

const VALID_FORMATS = new Set<LiveExampleFormat>([
  'log', 'kql', 'spl', 'eml', 'pcap', 'sigma', 'yara', 'json', 'cli', 'zeek', 'http', 'stix', 'yaml', 'table',
])
const VALID_TONES = new Set<SpotTone>(['signal', 'pivot', 'normal', 'context'])
const VALID_DIALECTS = new Set<PivotDialect>(['KQL', 'SPL', 'CLI', 'Wireshark', 'Sigma', 'Audit'])
const VALID_VIEWS = new Set([
  'home', 'dashboard', 'triage', 'incidents', 'network', 'intel', 'vulns', 'playbooks',
  'terminal', 'academy', 'career', 'training', 'detections', 'frameworks', 'aar', 'hunt',
  'mail', 'sigma', 'coldcase', 'interview', 'admin', 'profile',
])

describe('Academy Live Examples Workbench (175/175 coverage)', () => {
  test('every lesson across all 7 core tracks has a valid, rich, ATT&CK v20.2-clean live example', async () => {
    let total = 0
    let attckTags = 0
    const missing: string[] = []
    const bad: string[] = []

    for (const track of ACADEMY_TRACKS) {
      for (const lesson of track.lessons) {
        total++
        const ex = await loadLiveExample(track.code, lesson.id)
        if (!ex) {
          missing.push(`${track.code}/${lesson.id}`)
          continue
        }
        if (!VALID_FORMATS.has(ex.format)) bad.push(`${lesson.id}: invalid format ${ex.format}`)
        if (!VALID_DIALECTS.has(ex.pivotQuery.dialect)) bad.push(`${lesson.id}: invalid dialect ${ex.pivotQuery.dialect}`)
        if (ex.tryView && !VALID_VIEWS.has(ex.tryView.view)) bad.push(`${lesson.id}: invalid tryView ${ex.tryView.view}`)
        if (ex.artifact.trim().length < 40) bad.push(`${lesson.id}: thin artifact`)
        if (ex.spots.length < 3) bad.push(`${lesson.id}: fewer than 3 spots`)
        if (ex.steps.length < 3) bad.push(`${lesson.id}: fewer than 3 steps`)
        if (ex.baseline.trim().length < 15) bad.push(`${lesson.id}: thin baseline`)
        if (ex.pivotQuery.query.trim().length < 12) bad.push(`${lesson.id}: thin pivotQuery`)
        if (ex.trap.myth.trim().length < 12 || ex.trap.reality.trim().length < 15) bad.push(`${lesson.id}: thin trap`)
        if (!ex.source.includes('SIMULATED')) bad.push(`${lesson.id}: missing SIMULATED disclosure in source`)
        if (/T1562/.test(JSON.stringify(ex))) bad.push(`${lesson.id}: contains retired T1562 ID`)
        if (/\bAzure AD\b/.test(JSON.stringify(ex))) bad.push(`${lesson.id}: bare Azure AD without Entra ID`)

        let hasActionable = false
        let hasNonActionable = false
        for (const sp of ex.spots) {
          if (!VALID_TONES.has(sp.tone)) bad.push(`${lesson.id}: invalid tone ${sp.tone}`)
          if (sp.tone === 'signal' || sp.tone === 'pivot') hasActionable = true
          else hasNonActionable = true
        }
        if (!hasActionable) bad.push(`${lesson.id}: needs at least 1 signal/pivot spot for Hunt challenge`)
        if (!hasNonActionable) bad.push(`${lesson.id}: needs at least 1 normal/context spot for Hunt challenge`)

        if (ex.attck?.length) attckTags += ex.attck.length
      }
    }

    expect(total).toBe(175)
    expect(missing).toEqual([])
    expect(bad).toEqual([])
    expect(attckTags).toBeGreaterThan(50)
  })

  test('tierForTrack maps rungs honestly', () => {
    expect(tierForTrack('SOC-101')).toBe('L1')
    expect(tierForTrack('SOC-201')).toBe('L2')
    expect(tierForTrack('SOC-301')).toBe('L3')
    expect(tierForTrack('NET-401')).toBe('Specialist')
    expect(tierForTrack('CLOUD-401')).toBe('Specialist')
    expect(tierForTrack('DET-401')).toBe('Specialist')
    expect(tierForTrack('CTI-401')).toBe('Specialist')
  })

  test('matchingLineIndices locates exact lines and falls back on tokens', () => {
    const art = 'line0: auth=fail\nline1: src=198.51.100.77 user=a.smith\nline2: rcode=NOERROR'
    expect(matchingLineIndices(art, { field: 'IP', value: '198.51.100.77', tone: 'pivot', why: 'x' })).toEqual([1])
    expect(matchingLineIndices(art, { field: 'Status', value: 'auth=fail observed', tone: 'signal', why: 'x' })).toEqual([0])
    expect(matchingLineIndices(art, { field: 'rcode', value: 'z', tone: 'context', why: 'x' })).toEqual([2])
  })

  test('scoreSignalChallenge calculates precision, recall, and confidence calibration', () => {
    const spots = [
      { field: 'A', value: 'a', tone: 'signal' as const, why: '1' },
      { field: 'B', value: 'b', tone: 'pivot' as const, why: '2' },
      { field: 'C', value: 'c', tone: 'normal' as const, why: '3' },
      { field: 'D', value: 'd', tone: 'context' as const, why: '4' },
    ]
    const perfect = scoreSignalChallenge(spots, [0, 1], 'high')
    expect(perfect.precision).toBe(100)
    expect(perfect.recall).toBe(100)
    expect(perfect.hits).toBe(2)
    expect(perfect.missed).toBe(0)
    expect(perfect.falseAlarms).toBe(0)
    expect(perfect.calibration).toBe('well-calibrated')

    const under = scoreSignalChallenge(spots, [0, 1], 'low')
    expect(under.calibration).toBe('underconfident')

    const over = scoreSignalChallenge(spots, [2, 3], 'high')
    expect(over.precision).toBe(0)
    expect(over.recall).toBe(0)
    expect(over.falseAlarms).toBe(2)
    expect(over.calibration).toBe('overconfident')
  })
})
