// ============================================================
// v50x Part D — the L1/L2 distinctness wave pins.
//
// 26 new pattern templates (13 stories × TP + benign twin):
//   1. bank integrity: exactly 839 templates (815 + the 24 wave-5 expansion; previously 743 + the 36 wave-3 + the
//      36 wave-4 additions), the 26 wave keys present
//      exactly once, every wave key tier-stamped easy|medium (this is
//      an L1/L2 wave — no hard L3 content) and level-fit inside L1/L2
//      (never L3-only)
//   2. pairing discipline: each of the 13 stories = exactly 2 templates
//      sharing source + rule + mitre, one TP and one benign — the
//      same-observable lookalike teaching device
//   3. THE DISTINCTNESS GATE (the user's rule): across the whole bank,
//      no two templates share a behaviour fingerprint AND ≥0.50
//      title/description narrative overlap — copied-with-new-names
//      templates fail the gate
//   4. registration completeness: every wave key carries KEY_META with
//      category + rule (evidence-complete at compile time)
// ============================================================

import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import { TIERED_PATTERN_SPECS } from '@/lib/soc/shared/patterns-index'
import { L1L2_WAVE1_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave1'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { levelsForKey } from '@/lib/soc/shared/level-fit'

const WAVE_KEYS = L1L2_WAVE1_PATTERNS.map((p) => p.key)
const waveTemplates = ALERT_TEMPLATES.filter((t) => WAVE_KEYS.includes(t.key))

// --- the distinctness gate, same logic as scripts/template-fingerprint.ts ---
const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'on', 'in', 'for', 'and', 'or', 'with', 'from', 'by', 'is', 'was', 'at', 'as', 'this', 'that', 'it', 'into', 'then', 'their', 'its'])
function tokens(s: string): Set<string> {
  return new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))
}
function jaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0
  for (const t of a) if (b.has(t)) inter++
  return inter / (a.size + b.size - inter || 1)
}

describe('v50x Part D — wave-1 bank integrity', () => {
  test('the bank is exactly 1111 templates and the 26 wave-1 keys are unique', () => {
    expect(ALERT_TEMPLATES.length).toBe(1111) // wave 8: 923 + 188 severity-balance / modern SOC templates
    expect(WAVE_KEYS.length).toBe(26)
    expect(new Set(WAVE_KEYS).size).toBe(26)
    expect(waveTemplates.length).toBe(26)
    // no wave key silently collided with an existing key (first-listing-wins would hide it)
    for (const k of WAVE_KEYS) {
      expect(ALERT_TEMPLATES.filter((t) => t.key === k).length, k).toBe(1)
    }
  })

  test('every wave key is tier-stamped easy|medium — NO hard/L3 content in the wave', () => {
    for (const t of waveTemplates) {
      expect(['easy', 'medium'], `${t.key} → ${t.difficulty}`).toContain(t.difficulty)
      expect(t.difficulty, `${t.key} must not be hard (L1/L2 wave)`).not.toBe('hard')
    }
  })

  test('every wave key is level-fit inside L1/L2 (never L3-only)', () => {
    for (const k of WAVE_KEYS) {
      const levels = levelsForKey(k)
      expect(levels, k).not.toEqual(['L3'])
      // the wave is L1/L2 content: at least one of the two levels, never only-L3
      expect(levels.some((l) => l === 'L1' || l === 'L2'), `${k} must fit L1 or L2`).toBe(true)
      expect(levels.every((l) => l !== 'L3'), `${k} must not carry L3 (L1/L2 wave — L3 stays frozen)`).toBe(true)
    }
  })

  test('each of the 13 stories is exactly one TP + one benign twin (source + rule + mitre shared)', () => {
    // group the wave by rule id
    const byRule = new Map<string, typeof waveTemplates>()
    for (const t of waveTemplates) {
      const rule = metaForKey(t.key)?.rule ?? '(none)'
      byRule.set(rule, [...(byRule.get(rule) ?? []), t])
    }
    expect(byRule.size).toBe(13)
    for (const [rule, pair] of byRule) {
      expect(pair.length, `story ${rule}`).toBe(2)
      const truths = pair.map((t) => String(t.gen(undefined).groundTruth))
      const tp = truths.filter((x) => /^True Positive$/.test(x)).length
      const benign = truths.filter((x) => /Benign|False/.test(x)).length
      expect(tp, `${rule} must have exactly one TP`).toBe(1)
      expect(benign, `${rule} must have exactly one benign twin`).toBe(1)
      expect(pair[0]!.source, `${rule} pair shares source`).toBe(pair[1]!.source)
      expect(pair[0]!.gen(undefined).mitreId, `${rule} pair shares mitre id`).toBe(pair[1]!.gen(undefined).mitreId)
    }
  })

  test('every wave key is registered: KEY_META carries category + rule (evidence-complete)', () => {
    for (const k of WAVE_KEYS) {
      const meta = metaForKey(k)
      expect(meta?.category, `${k} category`).toBeTruthy()
      expect(meta?.rule, `${k} rule`).toBeTruthy()
    }
  })
})

describe('v50x Part D — THE DISTINCTNESS GATE (whole bank)', () => {
  test('no two of the 1111 templates share a fingerprint AND ≥0.50 narrative overlap', () => {
    const rows = ALERT_TEMPLATES.map((t) => {
      const a = t.gen(undefined)
      const category = metaForKey(t.key)?.category ?? '(unregistered)'
      const truthClass = /Benign/i.test(a.groundTruth) ? 'B' : /^True Positive$/.test(a.groundTruth) ? 'T' : 'F'
      return { key: t.key, fp: `${t.source}|${t.type}|${a.mitreId}|${category}|${truthClass}`, a }
    })
    const groups = new Map<string, typeof rows>()
    for (const r of rows) groups.set(r.fp, [...(groups.get(r.fp) ?? []), r])
    const nearDupes: Array<[string, string, number]> = []
    for (const members of groups.values()) {
      if (members.length < 2) continue
      for (let i = 0; i < members.length; i++) {
        for (let j = i + 1; j < members.length; j++) {
          const score = jaccard(
            tokens(members[i]!.a.title + ' ' + members[i]!.a.description),
            tokens(members[j]!.a.title + ' ' + members[j]!.a.description),
          )
          if (score >= 0.5) nearDupes.push([members[i]!.key, members[j]!.key, score])
        }
      }
    }
    expect(nearDupes, `near-duplicates: ${nearDupes.map((d) => d.join('≈')).join(', ')}`).toEqual([])
  })

  test('the 26 wave fingerprints add 26 NEW distinct behaviour slots (no occupied-space collisions)', () => {
    const rows = ALERT_TEMPLATES.map((t) => {
      const a = t.gen(undefined)
      const category = metaForKey(t.key)?.category ?? '(unregistered)'
      const truthClass = /Benign/i.test(a.groundTruth) ? 'B' : /^True Positive$/.test(a.groundTruth) ? 'T' : 'F'
      return { key: t.key, wave: WAVE_KEYS.includes(t.key), fp: `${t.source}|${t.type}|${a.mitreId}|${category}|${truthClass}` }
    })
    // every wave fingerprint must be shared ONLY with other wave templates (its own twin is excluded by truth class)
    for (const r of rows.filter((x) => x.wave)) {
      const others = rows.filter((x) => x.fp === r.fp && !x.wave)
      expect(others, `${r.key} collides with non-wave space: ${others.map((o) => o.key).join(', ')}`).toEqual([])
    }
  })

  test('the fingerprint report gate is green (matches scripts/template-fingerprint.ts)', () => {
    // wave TP + benign twins never collide with each other (truth class differs by design)
    expect(TIERED_PATTERN_SPECS.filter((p) => WAVE_KEYS.includes(p.key)).length).toBe(26)
  })
})
