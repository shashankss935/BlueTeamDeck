// ============================================================
// v254 — UI/UX interaction wave regression tests.
// 1. DataTable pure logic: search, facet AND/OR semantics,
//    null-sinking comparator, three-state sort cycle (imported
//    straight from the component — the packet-capture.tsx style).
// 2. globals.css: the v254 motion scale (durations + spring
//    curve), the GLOBAL prefers-reduced-motion guard, the
//    coarse-pointer 44px touch floor, the drawer accordion.
// 3. vulns-view integration: the findings table rides the
//    DataTable primitive while the v220 parity vocabulary and
//    the v105 hex-free doctrine stay intact.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { dtMatchText, dtFacetPass, dtCompare, dtCycleSort, type DtFacet } from '../src/components/soc/data-table'

const SRC = join(import.meta.dir, '..', 'src')

interface Row { id: string; host: string; sev: string; kev: boolean; cvss: number }
const rows: Row[] = [
  { id: 'a', host: 'web-01', sev: 'Critical', kev: true, cvss: 9.8 },
  { id: 'b', host: 'db-02', sev: 'High', kev: false, cvss: 7.5 },
  { id: 'c', host: 'web-02', sev: 'High', kev: true, cvss: 8.1 },
  { id: 'd', host: 'app-01', sev: 'Low', kev: false, cvss: 3.2 },
]
const facets: DtFacet<Row>[] = [
  { key: 'sev', label: 'Severity', values: ['Critical', 'High', 'Medium', 'Low', 'Info'], get: (r) => r.sev },
  { key: 'kev', label: 'Exploited in the wild', values: ['KEV'], get: (r) => (r.kev ? 'KEV' : null) },
]
const ids = (active: Record<string, string[]>) => rows.filter((r) => dtFacetPass(r, active, facets)).map((r) => r.id)

describe('v254 DataTable — pure interaction logic', () => {
  test('search is case-insensitive substring; empty query passes everything', () => {
    expect(dtMatchText('CVE-2024-21762 sshd', 'CVE-2024')).toBe(true)
    expect(dtMatchText('CVE-2024-21762 sshd', 'sshd')).toBe(true)
    expect(dtMatchText('CVE-2024-21762 sshd', '  ')).toBe(true)
    expect(dtMatchText('CVE-2024-21762 sshd', 'rdp')).toBe(false)
  })

  test('facets: OR within a group, AND across groups', () => {
    expect(ids({})).toEqual(['a', 'b', 'c', 'd'])
    expect(ids({ sev: ['High'] })).toEqual(['b', 'c'])
    expect(ids({ sev: ['Critical', 'Low'] })).toEqual(['a', 'd'])
    expect(ids({ sev: ['High'], kev: ['KEV'] })).toEqual(['c'])
    expect(ids({ kev: ['KEV'] })).toEqual(['a', 'c'])
  })

  test('a row outside every offered chip value is filtered out; an empty selection passes', () => {
    expect(dtFacetPass(rows[3], { kev: ['KEV'] }, facets)).toBe(false)
    expect(dtFacetPass(rows[3], { kev: [] }, facets)).toBe(true)
  })

  test('dtCompare: numbers numeric, strings lexical, nulls always sink', () => {
    expect(dtCompare(3, 10)).toBeLessThan(0)
    expect(dtCompare('web-01', 'web-02')).toBeLessThan(0)
    expect(dtCompare(null, 0)).toBeGreaterThan(0)
    expect(dtCompare(0, null)).toBeLessThan(0)
    expect(dtCompare(null, null)).toBe(0)
  })

  test('sort header cycle: asc → desc → clear, foreign key restarts asc', () => {
    expect(dtCycleSort('cvss', null)).toEqual({ key: 'cvss', dir: 'asc' })
    expect(dtCycleSort('cvss', { key: 'cvss', dir: 'asc' })).toEqual({ key: 'cvss', dir: 'desc' })
    expect(dtCycleSort('cvss', { key: 'cvss', dir: 'desc' })).toBeNull()
    expect(dtCycleSort('host', { key: 'cvss', dir: 'asc' })).toEqual({ key: 'host', dir: 'asc' })
  })
})

describe('v254 motion scale + guards (globals.css)', () => {
  const css = readFileSync(join(SRC, 'app', 'globals.css'), 'utf8')

  test('duration + easing tokens are declared', () => {
    for (const v of ['--sd-dur-fast', '--sd-dur-base', '--sd-dur-slow', '--sd-dur-deliberate', '--sd-ease-spring']) {
      expect(css.includes(v)).toBe(true)
    }
  })

  test('panel entrance, live-row enter, heartbeat + drawer accordion utilities exist', () => {
    for (const c of ['animate-panel-in', 'row-enter', 'live-pulse', 'dt-drawer']) {
      expect(css.includes(c)).toBe(true)
    }
    expect(css.includes(".dt-drawer[data-open='true']")).toBe(true)
  })

  test('GLOBAL prefers-reduced-motion guard collapses every animation/transition', () => {
    // the ship tree keeps a tree-wide guard inside a reduced-motion block —
    // find it by its signature rather than by position (several such blocks
    // exist; only the global one selects *, *::before, *::after)
    const blocks = css.split('@media (prefers-reduced-motion: reduce)').slice(1)
    const guard = blocks.some((b) =>
      b.slice(0, 300).includes('*, *::before, *::after') &&
      b.includes('animation-duration: 0.01ms !important') &&
      b.includes('transition-duration: 0.01ms !important'))
    expect(guard).toBe(true)
  })

  test('44px touch floor applies on coarse pointers only', () => {
    const i = css.indexOf('@media (pointer: coarse)')
    expect(i).toBeGreaterThan(-1)
    expect(css.slice(i, i + 220).includes('.touch-target')).toBe(true)
  })
})

describe('v254 vulns findings — DataTable integration + parity vocabulary', () => {
  const src = readFileSync(join(SRC, 'components', 'soc', 'vulns-view.tsx'), 'utf8')

  test('the findings table rides the unified DataTable', () => {
    expect(src.includes("from './data-table'")).toBe(true)
    expect(src.includes('facets=')).toBe(true)
    expect(src.includes('expanded=')).toBe(true)
    expect(src.includes('defaultSort=')).toBe(true)
  })

  test('parity vocabulary intact (CVSS / KEV / asset / scan / accept / finding)', () => {
    expect(/CVSS/.test(src)).toBe(true)
    expect(/KEV/.test(src)).toBe(true)
    expect(/asset/.test(src)).toBe(true)
    expect(/scan/.test(src)).toBe(true)
    expect(/accept/.test(src)).toBe(true)
    expect(/finding/.test(src)).toBe(true)
  })

  test('the new DataTable primitive is hex-free (theme-tokens doctrine)', () => {
    const dt = readFileSync(join(SRC, 'components', 'soc', 'data-table.tsx'), 'utf8')
    expect((dt.match(/#[0-9a-fA-F]{6}\b/g) ?? []).length).toBe(0)
  })
})
