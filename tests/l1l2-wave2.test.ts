// ============================================================
// v50x Part H — the thinnest-lane wave pins (wave 2).
//
// 28 new pattern templates (14 stories × TP + benign twin):
//   1. bank integrity: exactly 839 templates (815 + 24 wave-5; previously 743 + 36 wave-3 + 36
//      wave-4), the 28 wave-2 keys
//      present exactly once, tier-stamped easy|medium (L1/L2 wave —
//      no hard/L3 content) and level-fit inside L1/L2 (never L3)
//   2. pairing discipline: each of the 14 stories = exactly 2
//      templates sharing source + rule + mitre, one TP and one
//      benign — the same-observable lookalike teaching device
//   3. THE DISTINCTNESS GATE: across the whole bank, no two
//      templates share a behaviour fingerprint AND ≥0.50 narrative
//      overlap — copies-renamed fail the gate
//   4. severity discipline (the P0): every wave-2 twin fires within
//      ONE step of its story's TP, never Low against High/Critical
//   5. registration completeness: every wave-2 key carries KEY_META
//      with category + rule
//   6. lane targeting: the wave seeds the fingerprint report's
//      thinnest lanes (helpdesk/RMM, AI/LLM, finance, supply chain)
// ============================================================

import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import { TIERED_PATTERN_SPECS } from '@/lib/soc/shared/patterns-index'
import { L1L2_WAVE2_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave2'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { levelsForKey } from '@/lib/soc/shared/level-fit'

const WAVE_KEYS = L1L2_WAVE2_PATTERNS.map((p) => p.key)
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

describe('v50x Part H — wave-2 bank integrity', () => {
  test('the bank is exactly 1111 templates and the 28 wave-2 keys are unique', () => {
    expect(ALERT_TEMPLATES.length).toBe(1111) // wave 8: 923 + 188 severity-balance / modern SOC templates
    expect(WAVE_KEYS.length).toBe(28)
    expect(new Set(WAVE_KEYS).size).toBe(28)
    expect(waveTemplates.length).toBe(28)
    for (const k of WAVE_KEYS) {
      expect(ALERT_TEMPLATES.filter((t) => t.key === k).length, k).toBe(1)
    }
  })

  test('every wave-2 key is tier-stamped easy|medium — NO hard/L3 content in the wave', () => {
    for (const t of waveTemplates) {
      expect(['easy', 'medium'], `${t.key} → ${t.difficulty}`).toContain(t.difficulty)
      expect(t.difficulty, `${t.key} must not be hard (L1/L2 wave)`).not.toBe('hard')
    }
  })

  test('every wave-2 key is level-fit inside L1/L2 (never L3)', () => {
    for (const k of WAVE_KEYS) {
      const levels = levelsForKey(k)
      expect(levels.some((l) => l === 'L1' || l === 'L2'), `${k} must fit L1 or L2`).toBe(true)
      expect(levels.every((l) => l !== 'L3'), `${k} must not carry L3 (L1/L2 wave — L3 stays frozen)`).toBe(true)
    }
  })

  test('each of the 14 stories is exactly one TP + one benign twin (source + rule + mitre shared)', () => {
    const byRule = new Map<string, typeof waveTemplates>()
    for (const t of waveTemplates) {
      const rule = metaForKey(t.key)?.rule ?? '(none)'
      byRule.set(rule, [...(byRule.get(rule) ?? []), t])
    }
    expect(byRule.size).toBe(14)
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

  test('severity discipline (the P0): every wave-2 twin within ONE step of its TP, never Low vs High/Critical', () => {
    const ORDER: Record<string, number> = { Low: 0, Medium: 1, High: 2, Critical: 3 }
    const byRule = new Map<string, Array<{ sev: string; cls: string }>>()
    for (const t of waveTemplates) {
      const rule = metaForKey(t.key)?.rule ?? '(none)'
      const a = t.gen(undefined)
      const cls = /Benign/.test(String(a.groundTruth)) ? 'BTP' : /^True Positive$/.test(String(a.groundTruth)) ? 'TP' : 'FP'
      byRule.set(rule, [...(byRule.get(rule) ?? []), { sev: a.severity, cls }])
    }
    for (const [rule, pair] of byRule) {
      const tp = pair.find((p) => p.cls === 'TP')!
      const twin = pair.find((p) => p.cls !== 'TP')!
      const gap = ORDER[tp.sev]! - ORDER[twin.sev]!
      expect(gap, `${rule}: twin ${twin.sev} vs TP ${tp.sev}`).toBeLessThanOrEqual(1)
      if (ORDER[tp.sev]! >= 2) expect(twin.sev, `${rule}: High/Critical story cannot carry a Low twin`).not.toBe('Low')
    }
  })

  test('every wave-2 key is registered: KEY_META carries category + rule', () => {
    for (const k of WAVE_KEYS) {
      const meta = metaForKey(k)
      expect(meta?.category, `${k} category`).toBeTruthy()
      expect(meta?.rule, `${k} rule`).toBeTruthy()
    }
  })

  test('the wave seeds the thinnest lanes (helpdesk/RMM, AI/LLM, finance, supply chain)', () => {
    const lanes = new Map(waveTemplates.map((t) => {
      const m = metaForKey(t.key)
      const lane =
        /RMM/i.test(m?.rule ?? '') ? 'rmm' :
        /^AI-/.test(m?.rule ?? '') ? 'ai' :
        /^FIN-|^AP-SUPPLIER/.test(m?.rule ?? '') ? 'finance' :
        /^SCM-|^CI-/.test(m?.rule ?? '') ? 'supply-chain' : 'other'
      return [t.key, lane] as const
    }))
    const counts = new Map<string, number>()
    for (const lane of lanes.values()) counts.set(lane, (counts.get(lane) ?? 0) + 1)
    expect(counts.get('rmm') ?? 0).toBeGreaterThanOrEqual(4) // 2 stories × pair
    expect(counts.get('ai') ?? 0).toBeGreaterThanOrEqual(6) // 3 stories × pair
    expect(counts.get('finance') ?? 0).toBeGreaterThanOrEqual(4) // 2 stories × pair
    expect(counts.get('supply-chain') ?? 0).toBeGreaterThanOrEqual(4) // 2 stories × pair
  })
})

describe('v50x Part H — THE DISTINCTNESS GATE (whole bank, wave-2 additions)', () => {
  test('no two of the 1111 templates share a fingerprint AND ≥0.50 narrative overlap', () => {
    const rows = ALERT_TEMPLATES.map((t) => {
      const a = t.gen(undefined)
      const category = metaForKey(t.key)?.category ?? '(unregistered)'
      const truthClass = /Benign/i.test(a.groundTruth) ? 'B' : /^True Positive$/.test(a.groundTruth) ? 'T' : 'F'
      return { key: t.key, fp: `${t.source}|${t.type}|${a.mitreId}|${category}|${truthClass}`, a }
    })
    const groups = new Map<string, typeof rows>()
    for (const r of rows) groups.set(r.fp, [...(groups.get(r.fp) ?? []), r])
    const nearDupes: string[] = []
    for (const members of groups.values()) {
      if (members.length < 2) continue
      for (let i = 0; i < members.length; i++) {
        for (let j = i + 1; j < members.length; j++) {
          const score = jaccard(
            tokens(members[i]!.a.title + ' ' + members[i]!.a.description),
            tokens(members[j]!.a.title + ' ' + members[j]!.a.description),
          )
          if (score >= 0.5) nearDupes.push(`${members[i]!.key} ≈ ${members[j]!.key} (${score.toFixed(2)})`)
        }
      }
    }
    expect(nearDupes, `near-duplicates: ${nearDupes.join(', ')}`).toEqual([])
  })

  test('the 28 wave-2 fingerprints add 28 NEW distinct behaviour slots (no occupied-space collisions)', () => {
    const rows = ALERT_TEMPLATES.map((t) => {
      const a = t.gen(undefined)
      const category = metaForKey(t.key)?.category ?? '(unregistered)'
      const truthClass = /Benign/i.test(a.groundTruth) ? 'B' : /^True Positive$/.test(a.groundTruth) ? 'T' : 'F'
      return { key: t.key, wave: WAVE_KEYS.includes(t.key), fp: `${t.source}|${t.type}|${a.mitreId}|${category}|${truthClass}` }
    })
    for (const r of rows.filter((x) => x.wave)) {
      const others = rows.filter((x) => x.fp === r.fp && !x.wave)
      expect(others, `${r.key} collides with non-wave space: ${others.map((o) => o.key).join(', ')}`).toEqual([])
    }
  })

  test('the fingerprint report gate is green (wave-2 registered in the tiered catalogue)', () => {
    expect(TIERED_PATTERN_SPECS.filter((p) => WAVE_KEYS.includes(p.key)).length).toBe(28)
  })
})
