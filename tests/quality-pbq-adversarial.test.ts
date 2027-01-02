// ============================================================
// PBQ adversarial scoring gates (2027-01-02 counts-quality audit §5).
//
// The audit measured zero-knowledge exploits on the 168-PBQ bank:
// contain-decide select-all 75–90%, report-fields paste-the-screen
// mean 90.5%, order/timeline random permutation 50% mean, and a
// triage trap capping perfect classification at 50% when the
// Escalate checkboxes were left untouched. These tests pin the
// fixes bank-wide: every exploit below the gate, blank = 0, and a
// perfect answer still earns full points on all 168.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { canonicalizePbqAnswer, gradePbq, opaquePbqIds, pbqToView } from '../src/lib/soc/pbq/engine'
import type { Pbq, PbqAnswer } from '../src/lib/soc/pbq/types'
import { PBQ_BANKS } from '../src/lib/soc/pbq'

const ALL: Pbq[] = Object.values(PBQ_BANKS).flat()
const frac = (p: Pbq, answer: PbqAnswer): number => gradePbq(p, answer).earned / p.points
const byType = (type: Pbq['type']): Pbq[] => ALL.filter((p) => p.type === type)

/** Perfect answer derived from the rubric (test-side helper). */
function perfectAnswer(p: Pbq): Record<string, unknown> | string[] {
  switch (p.type) {
    case 'triage-matrix': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.triage ?? {})) out[k] = { cls: v.cls, escalate: v.escalate }
      return out
    }
    case 'order-steps':
    case 'timeline-build':
      return p.rubric.order ?? []
    case 'ioc-extract':
    case 'packet-read':
    case 'email-headers': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.fields ?? {})) out[k] = v[0]
      return out
    }
    case 'siem-query':
    case 'config-hardening': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.picks ?? {})) out[k] = v
      return out
    }
    case 'severity-assign': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.severity ?? {})) out[k] = { sev: v.sev, act: v.act }
      return out
    }
    case 'contain-decide': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.contain ?? {})) out[k] = v
      return out
    }
    case 'rule-match':
      return p.rubric.matching ?? []
    case 'report-fields': {
      const out: Record<string, unknown> = {}
      for (const [k, groups] of Object.entries(p.rubric.report ?? {})) out[k] = groups.map((g) => g[0]).join(' ')
      return out
    }
  }
  return {}
}

describe('PBQ adversarial gates: blank and perfect', () => {
  test('bank is the full 168 and a perfect answer earns full points on every item', () => {
    expect(ALL.length).toBe(168)
    for (const p of ALL) expect(gradePbq(p, perfectAnswer(p)).earned).toBe(p.points)
  })

  test('blank answers score exactly 0 on every item', () => {
    for (const p of ALL) {
      expect(gradePbq(p, null).earned).toBe(0)
      expect(gradePbq(p, {}).earned).toBe(0)
      expect(gradePbq(p, []).earned).toBe(0)
    }
  })
})

describe('PBQ adversarial gates: contain-decide select-all', () => {
  test('selecting every choice scores <25% on every bank item (audit: 75–90%)', () => {
    const items = byType('contain-decide')
    expect(items.length).toBe(14)
    for (const p of items) {
      const all = (p.choices ?? []).map((c) => c.id)
      const answer: Record<string, unknown> = {}
      for (const row of p.rows ?? []) answer[row.id] = all
      expect(frac(p, answer)).toBeLessThan(0.25)
    }
  })

  test('honest near-miss still earns partial credit above select-all', () => {
    const p = byType('contain-decide').find((x) => (x.choices?.length ?? 0) === 6 &&
      Object.values(x.rubric.contain ?? {})[0]?.length === 4)!
    const [rowId, want] = Object.entries(p.rubric.contain ?? {})[0]!
    // 3 of 4 expected, no overreach → 75%
    expect(frac(p, { [rowId]: want.slice(0, 3) })).toBeGreaterThanOrEqual(0.7)
    // all 4 expected + 1 extra → penalised at least one full credit
    const extra = (p.choices ?? []).map((c) => c.id).find((id) => !want.includes(id))!
    expect(frac(p, { [rowId]: [...want, extra] })).toBeLessThanOrEqual(0.5)
  })
})

/** Everything on screen a learner could copy instead of writing. */
function screenText(p: Pbq): string {
  return [
    p.stem,
    p.exhibit?.scenario ?? '',
    ...(p.exhibit?.artifacts ?? []).flatMap((a) => [a.label, a.content]),
    ...(p.report ?? []).map((f) => f.label),
  ].join(' ')
}

describe('PBQ adversarial gates: report-fields paste-the-screen', () => {
  test('pasting the whole screen into every field scores <20% (audit: mean 90.5%)', () => {
    const items = byType('report-fields')
    expect(items.length).toBe(14)
    for (const p of items) {
      const screen = screenText(p)
      const answer: Record<string, unknown> = {}
      for (const f of p.report ?? []) answer[f.key] = screen
      expect(frac(p, answer)).toBeLessThan(0.2)
    }
  })

  test('trimmed identical paste (under the length cap) still scores <20%', () => {
    for (const p of byType('report-fields')) {
      const trimmed = screenText(p).slice(0, 280)
      const answer: Record<string, unknown> = {}
      for (const f of p.report ?? []) answer[f.key] = trimmed
      expect(frac(p, answer)).toBeLessThan(0.2)
    }
  })

  test('distinct verbatim slices of the screen per field score <20%', () => {
    for (const p of byType('report-fields')) {
      const tokens = screenText(p).split(/\s+/).filter(Boolean)
      const fields = p.report ?? []
      const answer: Record<string, unknown> = {}
      fields.forEach((f, i) => {
        const start = Math.floor((i * tokens.length) / fields.length)
        const end = Math.floor(((i + 1) * tokens.length) / fields.length)
        answer[f.key] = tokens.slice(start, end).join(' ')
      })
      expect(frac(p, answer)).toBeLessThan(0.2)
    }
  })

  test('negated keywords do not satisfy a group; honest distinct fields score full', () => {
    const p: Pbq = {
      id: 't', type: 'report-fields', topic: 'test', points: 8, stem: 's', explain: 'e',
      report: [{ key: 'what', label: 'WHAT' }, { key: 'next', label: 'NEXT' }],
      rubric: { report: { what: [['exfiltrat'], ['mailbox']], next: [['isolate'], ['credential']] } },
    } as Pbq
    expect(frac(p, {
      what: 'No evidence of exfiltration from the mailbox was found',
      next: 'Do not isolate the host or rotate the credential yet',
    })).toBe(0)
    expect(frac(p, {
      what: 'Mailbox data exfiltration to an external address is confirmed',
      next: 'Isolate the host and rotate the credential now',
    })).toBe(1)
    // over-length field (keyword-stuffed) earns nothing for that field
    expect(frac(p, {
      what: `exfiltration mailbox ${'filler '.repeat(60)}`,
      next: 'Isolate the host and rotate the credential now',
    })).toBe(0.5)
  })
})

/** Deterministic RNG so the random-permutation gate is reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('PBQ adversarial gates: order/timeline random permutation', () => {
  test('random permutations average ~0% bank-wide (audit: 50% mean)', () => {
    const items = [...byType('order-steps'), ...byType('timeline-build')]
    expect(items.length).toBe(28)
    const rand = mulberry32(20270102)
    let sum = 0
    let draws = 0
    let atGate = 0
    for (const p of items) {
      const ids = (p.steps ?? []).map((s) => s.id)
      for (let k = 0; k < 200; k++) {
        const perm = [...ids]
        for (let i = perm.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1))
          ;[perm[i], perm[j]] = [perm[j]!, perm[i]!]
        }
        const f = frac(p, perm)
        sum += f
        draws++
        if (f >= 0.6) atGate++
      }
    }
    expect(sum / draws).toBeLessThan(0.1)
    expect(atGate / draws).toBeLessThan(0.05)
  })

  test('exact order is 100% and one adjacent swap keeps high partial credit at n=6', () => {
    const p = byType('order-steps').find((x) => (x.steps?.length ?? 0) === 6)!
    const want = p.rubric.order ?? []
    expect(frac(p, [...want])).toBe(1)
    const swapped = [...want]
    ;[swapped[2], swapped[3]] = [swapped[3]!, swapped[2]!]
    expect(frac(p, swapped)).toBeGreaterThanOrEqual(0.7)
    expect(frac(p, [...want].reverse())).toBe(0)
  })
})

describe('PBQ adversarial gates: triage escalate checkbox', () => {
  test('perfect classification with untouched Escalate is not capped at 50%', () => {
    const items = byType('triage-matrix')
    expect(items.length).toBe(14)
    for (const p of items) {
      const answer: Record<string, unknown> = {}
      for (const [rowId, want] of Object.entries(p.rubric.triage ?? {})) {
        answer[rowId] = { cls: want.cls } // escalate untouched = unchecked
      }
      // unchecked correctly answers every do-not-escalate row
      expect(frac(p, answer)).toBeGreaterThan(0.5)
    }
  })

  test('escalate credit still requires a classification attempt (blank stays 0)', () => {
    for (const p of byType('triage-matrix')) {
      const answer: Record<string, unknown> = {}
      for (const rowId of Object.keys(p.rubric.triage ?? {})) answer[rowId] = { escalate: false }
      expect(gradePbq(p, answer).earned).toBe(0)
    }
  })
})

describe('PBQ adversarial gates: rows/choices shuffled behind opaque IDs', () => {
  test('triage/severity rows and contain choices shuffle; opaque perfect answer round-trips', () => {
    const items = [...byType('triage-matrix'), ...byType('severity-assign'), ...byType('contain-decide')]
    expect(items.length).toBe(42)
    for (const p of items) {
      const canonicalRowIds = new Set((p.rows ?? []).map((r) => r.id))
      const canonicalChoiceIds = new Set((p.choices ?? []).map((c) => c.id))
      let orderChanged = false
      for (let s = 1; s <= 8; s++) {
        const view = pbqToView(p, `seed-${s}`)
        for (const row of view.rows ?? []) expect(canonicalRowIds.has(row.id)).toBe(false)
        for (const choice of view.choices ?? []) expect(canonicalChoiceIds.has(choice.id)).toBe(false)
        const rowLabels = (view.rows ?? []).map((r) => r.label).join('|')
        if (rowLabels !== (p.rows ?? []).map((r) => r.label).join('|')) orderChanged = true
        const choiceTexts = (view.choices ?? []).map((c) => c.text).join('|')
        if (choiceTexts !== (p.choices ?? []).map((c) => c.text).join('|')) orderChanged = true
      }
      // single-row contain items shuffle via choices; multi-row via rows
      expect(orderChanged).toBe(true)

      // perfect answer expressed in opaque IDs grades full after canonicalize
      const map = opaquePbqIds(p, 'seed-42')
      const perfect = perfectAnswer(p) as Record<string, unknown>
      const opaque: Record<string, unknown> = {}
      for (const [rowId, val] of Object.entries(perfect)) {
        opaque[map.rows.get(rowId) ?? rowId] = Array.isArray(val)
          ? val.map((id) => map.choices.get(id as string) ?? id)
          : val
      }
      expect(gradePbq(p, canonicalizePbqAnswer(p, 'seed-42', opaque)).earned).toBe(p.points)
    }
  })
})
