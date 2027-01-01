// ============================================================
// v603 wave 5 — the 1000-distinct-types mandate regression pins.
//
// 24 new pattern templates (12 stories × TP + benign twin) on
// EXISTING sensing surfaces: workspace channel guest harvests,
// Entra PIM activations off-window, conditional-access carve-outs,
// EDR quarantine restores, K8s prod drains, EBS snapshot shares,
// eDiscovery harvests, GraphQL depth abuse, mass assignment, ATM
// jackpotting, dependency confusion and Vault wide grants.
// (The mail-flow lane + the new-surface stories ship in wave 6 with
// their v79/v80 email evidence and SOURCE_PRODUCT registration.)
// Pins:
//   1. bank census: exactly 839 templates (815 + the 24 wave-5),
//      the 24 wave-5 keys present exactly once
//   2. pairing discipline: each story = exactly 2 templates
//      sharing source + rule + mitre, one TP and one benign twin
//   3. tier discipline: every wave key easy|medium, level-fit
//      inside L1/L2 (never L3 — the preserve-only tier)
//   4. THE DISTINCTNESS GATE: the 24 fingerprints occupy 24 NEW
//      behaviour slots (no collision with the pre-wave bank)
//   5. no spoilers: rawLogs carry no verdict/disposition fields
//   6. registration completeness: KEY_META + LEVEL_FIT resolved
//      for every wave key (evidence-complete at compile time)
//   7. every wave source resolves a real SOURCE_PRODUCT entry
//      (no new surfaces in this wave — no Internal fallbacks)
//   8. spec/table agreement + the twin severity invariant
// ============================================================
import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import { L1L2_WAVE5_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave5'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { levelsForKey } from '@/lib/soc/shared/level-fit'

const WAVE_KEYS = L1L2_WAVE5_PATTERNS.map((p) => p.key)
const waveTemplates = ALERT_TEMPLATES.filter((t) => WAVE_KEYS.includes(t.key))

// the 12 story rules (each shared by exactly one TP + one benign twin)
const STORY_RULES = [
  'COLLAB-GUEST-CHANNEL-EXPORT', 'IAM-PIM-ACTIVATION-OFFWINDOW',
  'IAM-CA-POLICY-EXCLUSION-ADD', 'EDR-QUARANTINE-RESTORE-EXCLUDE',
  'K8S-DRAIN-PROD-BUSINESS-PEAK', 'CT-EBS-SNAPSHOT-EXTERNAL-SHARE',
  'SAAS-EDISCOVERY-ROLE-GRANT-EXPORT', 'API-GRAPHQL-DEPTH-BATCH-DOS',
  'RASP-PROFILE-UPDATE-ROLE-ELEVATION', 'CB-ATM-DISPENSE-JOURNAL-MISMATCH',
  'SCA-INTERNAL-NAME-PUBLIC-REG', 'VAULT-POLICY-GRANT-NO-TTL',
]

import { productFor } from '@/lib/soc/shared/siem'

type AlertLike = { title: string; description: string; mitreId: string; groundTruth: string; type: string; source: string }
function truthClass(t: string): string {
  if (/True Positive/i.test(t) && /Benign/i.test(t)) return 'BTP'
  if (/True Positive/i.test(t)) return 'TP'
  if (/Benign/i.test(t)) return 'BTP'
  return 'FP'
}
function fpOf(a: AlertLike, category: string): string {
  return [a.source, a.type, a.mitreId, category, truthClass(a.groundTruth)].join('|')
}

describe('v603 wave 5 — the 1000-distinct-types mandate', () => {
  test('the bank is exactly 1111 templates and the 24 wave-5 keys are unique', () => {
    expect(ALERT_TEMPLATES.length).toBe(1111) // wave 8: 923 + 188 severity-balance / modern SOC templates
    expect(WAVE_KEYS.length).toBe(24)
    expect(new Set(WAVE_KEYS).size).toBe(24)
    expect(waveTemplates.length).toBe(24)
    for (const k of WAVE_KEYS) {
      expect(ALERT_TEMPLATES.filter((t) => t.key === k).length, k).toBe(1)
    }
  })

  test('pairing discipline: 12 stories × exactly (1 TP + 1 benign twin) sharing rule + source + mitre', () => {
    expect(new Set(L1L2_WAVE5_PATTERNS.map((p) => p.meta.rule))).toEqual(new Set(STORY_RULES))
    expect(STORY_RULES.length).toBe(12)
    for (const rule of STORY_RULES) {
      const pair = L1L2_WAVE5_PATTERNS.filter((p) => p.meta.rule === rule)
      expect(pair.length, rule).toBe(2)
      const tps = pair.filter((p) => p.truth === 'True Positive')
      const benign = pair.filter((p) => p.truth !== 'True Positive')
      expect(tps.length, rule).toBe(1)
      expect(benign.length, rule).toBe(1)
      expect(benign[0]!.truth === 'Benign True Positive' || benign[0]!.truth === 'False Positive', rule).toBe(true)
      expect(new Set(pair.map((p) => p.mitreId)).size, rule).toBe(1)
      expect(new Set(pair.map((p) => p.source)).size, rule).toBe(1)
    }
  })

  test('every wave key is tier easy|medium and level-fit inside L1/L2 — L3 stays preserve', () => {
    for (const t of waveTemplates) {
      expect(['easy', 'medium'], `${t.key} → ${t.difficulty}`).toContain(t.difficulty)
      expect(t.difficulty, `${t.key} must not be hard (L1/L2 wave)`).not.toBe('hard')
    }
    for (const p of L1L2_WAVE5_PATTERNS) {
      const fits = levelsForKey(p.key)
      expect(fits.length, `${p.key} must resolve level-fit`).toBeGreaterThan(0)
      expect(p.levels.includes('L1') || p.levels.includes('L2'), `${p.key} must sit in L1/L2`).toBe(true)
      expect(p.levels.includes('L3'), `${p.key} must NOT be L3 (preserve-only tier)`).toBe(false)
    }
  })

  test('THE DISTINCTNESS GATE: the 24 fingerprints add 24 NEW behaviour slots (no occupied-space collisions)', () => {
    // fingerprints of the pre-wave bank (drop the wave-5 specs)
    const preWaveKeys = new Set(WAVE_KEYS)
    const preWave = ALERT_TEMPLATES.filter((t) => !preWaveKeys.has(t.key))
    const gen = (t: { gen: (ctx?: unknown) => unknown; key: string }) => t.gen(undefined) as AlertLike & { rawLog: string }
    const preFps = new Set<string>()
    for (const t of preWave) {
      const a = gen(t as never)
      preFps.add(fpOf(a, metaForKey(t.key)?.category ?? 'Network Security'))
    }
    const preCount = preFps.size
    let newSlots = 0
    for (const t of waveTemplates) {
      const a = gen(t as never)
      const fp = fpOf(a, metaForKey(t.key)?.category ?? 'Network Security')
      if (!preFps.has(fp)) newSlots += 1
      preFps.add(fp) // later wave keys must not collide with each other either
    }
    expect(newSlots, 'every one of the 24 must occupy a genuinely empty behaviour slot').toBe(24)
    expect(preFps.size).toBe(preCount + 24)
  })

  test('no spoilers: wave rawLogs carry no verdict/disposition/ground-truth fields', () => {
    for (const t of waveTemplates) {
      const a = gen1(t)
      expect(a.rawLog, `${t.key} rawLog must not carry disposition=`).not.toMatch(/disposition=/i)
      expect(a.rawLog, `${t.key} rawLog must not carry verdict=`).not.toMatch(/verdict=/i)
      expect(a.rawLog, `${t.key} rawLog must not name the ground truth`).not.toMatch(/true.?positive|benign|false.?positive/i)
      expect(a.title, `${t.key} title must not leak the verdict`).not.toMatch(/true.?positive|benign positive/i)
    }
  })

  test('registration completeness: every wave key carries KEY_META (category + rule) via compilePattern', () => {
    for (const p of L1L2_WAVE5_PATTERNS) {
      const meta = metaForKey(p.key)
      expect(meta, `${p.key} KEY_META`).toBeDefined()
      expect(meta?.rule, p.key).toBe(p.meta.rule)
      expect(meta?.category, p.key).toBe(p.meta.category)
    }
  })

  test('every wave source resolves a real SOURCE_PRODUCT entry (existing surfaces only — no Internal fallbacks)', () => {
    const newSources = [...new Set(L1L2_WAVE5_PATTERNS.map((p) => p.source))]
    expect(newSources.length).toBe(11)
    for (const s of newSources) {
      const prod = productFor(s)
      expect(prod.vendor, `${s} must have a vendor`).not.toBe('Internal')
      expect(prod.product.length, s).toBeGreaterThan(5)
    }
  })

  test('the spec table and the compiled templates agree (weights + type; severity via the normalize pass)', () => {
    const byKey = new Map(L1L2_WAVE5_PATTERNS.map((p) => [p.key, p]))
    for (const t of waveTemplates) {
      const spec = byKey.get(t.key)
      expect(spec, t.key).toBeDefined()
      expect(t.weight, t.key).toBe(spec!.weight)
      expect(t.type, t.key).toBe(spec!.type)
      const tpPair = L1L2_WAVE5_PATTERNS.filter((p) => p.meta.rule === spec!.meta.rule)
      const tp = tpPair.find((p) => p.truth === 'True Positive')!
      const twin = tpPair.find((p) => p.truth !== 'True Positive')!
      const bankTp = ALERT_TEMPLATES.find((x) => x.key === tp.key)!
      const bankTwin = ALERT_TEMPLATES.find((x) => x.key === twin.key)!
      const ladder: Record<string, number> = { Info: 0, Low: 0, Medium: 1, High: 2, Critical: 3 }
      expect(ladder[bankTwin.severity]!, `${twin.key} twin must not exceed its TP`)
        .toBeLessThanOrEqual(ladder[bankTp.severity]!)
      expect(ladder[bankTwin.severity]!, `${twin.key} twin must stay within one step of spec`)
        .toBeGreaterThanOrEqual(ladder[twin.severity]!)
    }
  })
})

// local helper: one compile draw (no chain context)
function gen1(t: { gen: (ctx?: unknown) => unknown }): AlertLike & { rawLog: string } {
  return t.gen(undefined) as AlertLike & { rawLog: string }
}
