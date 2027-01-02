// ============================================================
// Shared seeded PRNG — the ONE canonical mulberry32 (function form).
// Formerly copy-pasted in daily.ts, exam-balance.ts, interview-bank.ts,
// events/schema.ts and training/practice-tasks.ts (all byte-equivalent
// streams). Deterministic: same seed -> same sequence, server == client.
//
// NOT this variant: shared/ids.ts mulberry32 returns an Rng object
// ({ next() }) and mail-message.ts seeds with `|| 1` — both are
// specialist streams with pinned behaviour, left untouched.
// ============================================================

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
