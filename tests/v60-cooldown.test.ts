// ============================================================
// v60 P1.5 — cooldown correctness. Verified (V5): a campaign-band
// roll blocked by the campaign cooldown ALSO matched the burst
// band (`roll < campaignChance + burstChance`) and could start a
// BURST the same tick. New explicit behavior, test-first:
//   campaign band + on cooldown -> SINGLE (never a burst)
//   burst band + on cooldown    -> SINGLE
//   burst band + campaign cold  -> BURST (campaign gate irrelevant)
// ============================================================
import { describe, expect, test } from 'bun:test'
import { decideNextAlert, CAMPAIGN_MIN_GAP_MS, BURST_MIN_GAP_MS, INTENSITIES, type IntensitySpec, type QueueModelState, type QueueDecision } from '../src/lib/soc/shared/intensity'
import type { Rng } from '../src/lib/soc/shared/ids'

const ADV = INTENSITIES.advance

/** rng that returns scripted rolls, then 0.99 forever (always attack single,
 *  never refire — deterministic single path) */
function scripted(...rolls: number[]): Rng {
  const q = [...rolls]
  return { next: () => (q.length ? (q.shift() as number) : 0.99) }
}

const base = (over: Partial<QueueModelState> = {}): QueueModelState => ({
  now: 600_000, hour: 10, weekend: false, lastCampaignAt: 0, lastBurstAt: 0, ...over,
})

const kindOf = (d: QueueDecision) => d.kind

describe('v60 P1.5: blocked rolls are explicit, never a same-roll burst', () => {
  test('campaign band + campaign on cooldown -> a SINGLE, not a burst', () => {
    const st = base({ lastCampaignAt: base().now }) // fired this very tick-window
    const d = decideNextAlert(ADV, st, scripted(0.01)) // 0.01 < campaignChance
    expect(kindOf(d)).not.toBe('campaign')
    expect(kindOf(d)).not.toBe('burst')
    expect(kindOf(d) === 'noise-single' || kindOf(d) === 'attack-single').toBeTrue()
  })

  test('burst band + burst on cooldown -> a SINGLE, not an attack firehose cheat', () => {
    const st = base({ lastBurstAt: base().now, lastCampaignAt: 0 })
    const d = decideNextAlert(ADV, st, scripted(0.05)) // in [0.045, 0.080) burst band
    expect(kindOf(d)).not.toBe('burst')
    expect(kindOf(d)).not.toBe('campaign')
  })

  test('burst band + campaign on cooldown -> BURST still fires (gates are independent)', () => {
    const st = base({ lastCampaignAt: base().now, lastBurstAt: 0 })
    const d = decideNextAlert(ADV, st, scripted(0.05))
    expect(kindOf(d)).toBe('burst')
    expect(d.burstFamily?.key).toBeString()
  })

  test('campaign band + clear cooldown -> campaign fires and only the campaign gate was checked', () => {
    const d = decideNextAlert(ADV, base(), scripted(0.01))
    expect(kindOf(d)).toBe('campaign')
    expect(d.repeats).toBe(0)
  })

  test('storm tier: same semantics (band membership is per-tier)', () => {
    const storm = INTENSITIES.storm
    // storm bands: campaign < 0.050, burst < 0.100
    expect(kindOf(decideNextAlert(storm, base({ lastCampaignAt: base().now }), scripted(0.02)))).not.toBe('burst')
    expect(kindOf(decideNextAlert(storm, base(), scripted(0.02)))).toBe('campaign')
  })

  test('cooldown constants unchanged (60 s campaign / 90 s burst)', () => {
    expect(CAMPAIGN_MIN_GAP_MS).toBe(60_000)
    expect(BURST_MIN_GAP_MS).toBe(90_000)
  })

  test('blocked single keeps the refire contract (repeatChance applies to singles only)', () => {
    const spec: IntensitySpec = { ...ADV, repeatChance: 1 }
    // draws: decision roll 0.01 (campaign band, blocked) -> noise roll 0.01
    //        -> refire gate 0.4 (< repeatChance=1) -> refire count roll 0.4
    const d = decideNextAlert(spec, base({ lastCampaignAt: base().now }), scripted(0.01, 0.01, 0.4, 0.4))
    expect(kindOf(d) === 'noise-single' || kindOf(d) === 'attack-single').toBeTrue()
    expect(d.repeats).toBe(1 + Math.floor(0.4 * 3))
  })
})
