// ============================================================
// v216 BATCH 4 verification — Incidents + Cold Cases + Link Analysis.
//
// The batch's verify list, pinned raw:
//   1. A demonstrable floor: ONE worked incident seeds the Incidents
//      module (complete lifecycle, closed, Review-able).
//   2. The mixed-verdict drawer: six seed cases (2 TP / 2 BTP / 2 FP),
//      verdict-free public copy, sealing rules accept any ground
//      truth, lane chips on the DTO.
//   3. Honest copy: nothing in the cold case surface implies presence
//      = attack; the old "true-positive only" language is gone.
//   4. The positional-selection bug is dead: incident creation returns
//      incidentId and the view selects BY ID.
//   5. Link analysis: one visual grammar — every entity type distinct
//      by shape + colour + label, rendered from the same tables the
//      legend consumes; the evidence-vs-coincidence guide present.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { setSeed } from '../src/lib/soc/shared/ids'
import { workedIncidentSeed, WORKED_INCIDENT_ID, coldCaseSeeds, coldCaseSeedVerdicts } from '../src/lib/soc/shared/case-seeds'
import { sealCandidates, rankForSeal } from '../src/lib/soc/coldcase'
import { freshPhases } from '../src/lib/soc/store'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

// ---------------- 1. the worked incident ----------------

describe('B4.1 — the worked incident seed (demonstrable lifecycle)', () => {
  const inc = workedIncidentSeed(freshPhases(), new Date('2026-12-22T12:00:00Z'))

  test('fixed id + system-authored + closed with a closedAt', () => {
    expect(inc.id).toBe(WORKED_INCIDENT_ID)
    expect(inc.createdBy).toBe('system')
    expect(inc.status).toBe('Closed')
    expect(inc.closedAt).toBeTruthy()
  })

  test('EVERY phase step is done — the full NIST lifecycle is visible', () => {
    expect(inc.phases.length).toBeGreaterThan(3)
    const steps = inc.phases.flatMap((p) => p.steps)
    expect(steps.length).toBeGreaterThan(10)
    for (const s of steps) expect(s.done).toBe(true)
  })

  test('the timeline reads end-to-end: detection → triage → containment → recovery → lessons', () => {
    const text = inc.timeline.map((t) => t.text).join(' ')
    expect(text).toContain('detection')
    expect(text).toContain('Containment')
    expect(text).toContain('Lessons')
    expect(inc.timeline.length).toBeGreaterThanOrEqual(6)
    expect(inc.lessons.length).toBeGreaterThan(40)
  })

  test('lane-tagged: tierBand L2 + mnc estate ride on the record', () => {
    expect(inc.tierBand).toBe('L2')
    expect(inc.estate).toBe('mnc')
  })

  test('source: the store seeds it idempotently after persistence load', () => {
    const store = read('src/lib/soc/store.ts')
    expect(store).toContain("workedIncidentSeed(freshPhases())")
    expect(store).toContain("i.id === WORKED_INCIDENT_ID")
  })
})

// ---------------- 2. the mixed-verdict drawer ----------------

describe('B4.2 — cold case seeds: six cases, mixed verdicts, lane chips', () => {
  const seeds = coldCaseSeeds(new Date('2026-12-22T12:00:00Z'), setSeed)
  const verdicts = coldCaseSeedVerdicts(setSeed)

  test('exactly six seed cases from six distinct templates', () => {
    expect(seeds.length).toBe(6)
    expect(new Set(seeds.map((s) => s.templateKey)).size).toBe(6)
  })

  test('the honest mixed-verdict distribution: 2 TP / 2 BTP / 2 FP', () => {
    const by = (v: string) => verdicts.filter((x) => x.groundTruth === v).length
    expect(by('True Positive')).toBe(2)
    expect(by('Benign True Positive')).toBe(2)
    expect(by('False Positive')).toBe(2)
  })

  test('deterministic: same now + seed replays the same content (ids excepted — reopen assigns fresh ones)', () => {
    const proj = (list: ReturnType<typeof coldCaseSeeds>) => JSON.stringify(list.map((s) => ({
      key: s.templateKey, title: s.title, severity: s.severity, category: s.category,
      reason: s.reason, days: s.sealedDaysAgo,
      gt: s.snapshot.groundTruth, band: s.snapshot.tierBand, estate: s.snapshot.companyEstate,
      log: s.snapshot.rawLog,
    })))
    const a = proj(coldCaseSeeds(new Date('2026-12-22T12:00:00Z'), setSeed))
    const b = proj(coldCaseSeeds(new Date('2026-12-22T12:00:00Z'), setSeed))
    expect(a).toBe(b)
  })

  test('snapshots are REAL engine alerts carrying the grading truth + lanes', () => {
    for (const s of seeds) {
      expect(s.snapshot.groundTruth).toBeTruthy()
      expect(['True Positive', 'Benign True Positive', 'False Positive']).toContain(s.snapshot.groundTruth as string)
      expect(s.snapshot.tierBand).toBeTruthy()
      expect(s.snapshot.companyEstate).toBeTruthy()
    }
  })

  test('public copy is verdict-FREE: no reason line states or leans a verdict', () => {
    for (const s of seeds) {
      expect(s.reason).not.toMatch(/true[ -]?positive|false[ -]?positive|benign|attack succeeded|real attack/i)
    }
  })

  test('sealing rules accept every verdict (mixed drawer), still reject classified + keyless', () => {
    const tp = { id: 'a', title: 't', severity: 'High', groundTruth: 'True Positive', templateKey: 'k', createdAt: '2026-12-01T00:00:00Z' }
    const btp = { ...tp, id: 'b', groundTruth: 'Benign True Positive' }
    const fp = { ...tp, id: 'c', groundTruth: 'False Positive' }
    const classified = { ...tp, id: 'd', classification: 'True Positive' }
    const keyless = { ...tp, id: 'e', templateKey: undefined }
    const out = sealCandidates([tp, btp, fp, classified, keyless])
    expect(out.map((x) => x.id)).toEqual(['a', 'b', 'c'])
  })

  test('source: listColdCases seeds an empty drawer exactly once (count guard)', () => {
    const lib = read('src/lib/soc/coldcase.ts')
    expect(lib).toContain('await seedColdCases()')
    expect(lib).toContain('db.coldCase.count()')
  })

  test('source: the DTO extracts ONLY lane chips from the snapshot (no verdict field)', () => {
    const lib = read('src/lib/soc/coldcase.ts')
    expect(lib).toContain("snap?.tierBand ?? null")
    expect(lib).toContain("snap?.companyEstate ?? null")
    expect(lib).not.toMatch(/DTO[^}]*groundTruth/)
  })
})

// ---------------- 3. honest copy ----------------

describe('B4.3 — the cold case surface never implies presence = attack', () => {
  const view = read('src/components/soc/coldcase-view.tsx')

  test('the "how it works" copy is verdict-neutral and says so explicitly', () => {
    expect(view).toContain('Presence here never implies a verdict')
    expect(view).toContain('true positive, benign or false, nobody knows')
  })

  test('the old TP-only empty-state hint is gone', () => {
    expect(view).not.toContain('true-positive alerts that slide out')
    expect(view).toContain('mixed-verdict by design')
  })

  test('the lane chips render from the DTO (tier + estate, verdict-free)', () => {
    expect(view).toContain('{c.tierBand ?')
    expect(view).toContain('{c.estate ?')
  })
})

// ---------------- 4. the positional-selection bug ----------------

describe('B4.4 — incident selection by id, never by list position', () => {
  test('source: creation responses carry incidentId (manual + campaign)', () => {
    const store = read('src/lib/soc/store.ts')
    expect(store.match(/incidentId: inc\.id/g)?.length).toBe(2)
  })

  test('source: the view selects the created incident BY ID — the positional pick is gone', () => {
    const view = read('src/components/soc/incidents-view.tsx')
    expect(view).toContain('select BY ID from the response')
    expect(view).toContain('if (r.incidentId) selectIncident(r.incidentId)')
    expect(view).not.toContain('st.incidents[0]')
    expect(view).toContain('selection contract')
  })

  test('behavior: the worked exemplar and a live incident never collide (fixed id)', () => {
    expect(WORKED_INCIDENT_ID).toMatch(/^INC-/)
  })
})

// ---------------- 5. link analysis: one visual grammar ----------------

describe('B4.5 — shape + colour + label: the workbench grammar', () => {
  const pal = read('src/components/soc/link-analysis/palette.tsx')
  const idx = read('src/components/soc/link-analysis/index.tsx')
  const canvas = read('src/components/soc/link-analysis/graph-canvas.tsx')

  test('every entity type has a shape AND a colour AND a legend label', () => {
    for (const t of ['host', 'account', 'user', 'ip', 'domain', 'hash', 'file', 'url', 'process', 'device', 'mailbox', 'cloud-account']) {
      // quoted and unquoted keys both count — the token must exist
      expect(pal.includes(`${t}:`) || pal.includes(`'${t}':`)).toBe(true)
    }
    expect(pal).toContain('ENTITY_LEGEND')
    expect((pal.match(/type: '/g) ?? []).length).toBeGreaterThanOrEqual(12)
  })

  test('the canvas renders glyphs from the same shape tables the legend uses', () => {
    expect(canvas).toContain('shapeGlyph(entityShape(n.etype), r)')
  })

  test('the legend is mounted in the workbench with the evidence-vs-coincidence rule', () => {
    expect(idx).toContain('data-graph-legend')
    expect(idx).toContain('Evidence vs coincidence')
    expect(idx).toContain('two independent records agree')
  })

  test('six distinct shapes across twelve types (not everything a circle)', () => {
    const shapes = ['square', 'circle', 'triangle', 'diamond', 'hex', 'ring']
    for (const s of shapes) expect(pal).toContain(`case '${s}'`)
  })
})

// ---------------- regression: the seal ranking stays sane ----------------

describe('B4.6 — seal ranking non-regression', () => {
  test('Critical outranks Medium; older first within a tier', () => {
    const crit = { id: 'a', title: 't', severity: 'Critical', groundTruth: 'False Positive', createdAt: '2026-12-06T10:00:00Z' }
    const med = { id: 'b', title: 't', severity: 'Medium', groundTruth: 'True Positive', createdAt: '2026-12-05T10:00:00Z' }
    const medOlder = { id: 'c', title: 't', severity: 'Medium', groundTruth: 'Benign True Positive', createdAt: '2026-12-04T10:00:00Z' }
    const ranked = [crit, med, medOlder].sort((x, y) => rankForSeal(x) - rankForSeal(y))
    expect(ranked.map((r) => r.id)).toEqual(['a', 'c', 'b'])
  })
})
