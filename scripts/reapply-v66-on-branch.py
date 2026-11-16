#!/usr/bin/env python3
"""v66 recovery — re-apply the three v66 edits onto the review/v60-v63
branch tree (v65b state), which the sandbox recycle had reset away from.
Each edit verifies its anchor and fails loudly. The v66 edits were authored
against the v60 tree; on the branch the same anchors exist (verified)."""

import subprocess, sys

def must(cond, msg):
    if not cond:
        print(f'FAIL: {msg}'); sys.exit(1)

# ---------- 1. ids.ts: pickBag + seed-aware reset ----------
p = 'src/lib/soc/shared/ids.ts'
s = open(p).read()
must("export function pick<T>(arr: readonly T[]): T {\n  return arr[rr(0, arr.length - 1)]\n}" in s, 'ids pick() anchor')
must("export function setSeed(seed: number): void {\n  _rngState = (seed >>> 0) || 1\n  _rngSeeded = true\n}" in s, 'ids setSeed anchor')
must("export function clearSeed(): void {\n  _rngSeeded = false\n}" in s, 'ids clearSeed anchor')

s = s.replace("""export function pick<T>(arr: readonly T[]): T {
  return arr[rr(0, arr.length - 1)]
}""",
"""export function pick<T>(arr: readonly T[]): T {
  return arr[rr(0, arr.length - 1)]
}

// ============================================================
// v66 — ANTI-REPEAT SHUFFLE BAG (title variety).
// The alert FACTS already vary per alert (counts, users, hosts, hashes),
// but headlines were one hardcoded string per template, so the queue read
// as the same alert firing forever ("Phishing email with macro attachment
// delivered to users" x N). Titles now come from per-template POOLS drawn
// through a shuffle bag: full-pool coverage before any reuse, and the
// same phrasing can NEVER appear twice in a row — while every draw stays
// on the session-seeded stream, so a replayed session replays the same
// title sequence (v60 P1.10 determinism preserved: picks happen at
// build/scheduling time in build order).
// ============================================================
const BAGS = new Map<string, unknown[]>()
const BAG_LAST = new Map<string, unknown>()

/** v66: reset the title bags (called by setSeed/clearSeed — new run). */
export function resetTitleBags(): void {
  BAGS.clear()
  BAG_LAST.clear()
}

function reshuffle<T>(pool: readonly T[]): T[] {
  const out = [...pool]
  for (let i = out.length - 1; i > 0; i--) {
    const j = rr(0, i)
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** Draw the next entry for `key` from its pool. Pool size 1 returns the
 *  entry unchanged. Deterministic under the seeded stream; consecutive
 *  draws for the same key are always different ENTRIES.
 *
 *  v66 note: the bag shuffles ENTRIES, not finished strings. Pools whose
 *  phrasings embed alert facts must pass FUNCTIONS (built with the CURRENT
 *  call's facts) — a stored string would freeze the facts of whatever call
 *  refilled the bag and break title/body agreement on later alerts. */
export function pickBag<T>(key: string, pool: readonly T[]): T {
  if (pool.length <= 1) return pool[0] as T
  let bag = BAGS.get(key) as T[] | undefined
  if (!bag || !bag.length) {
    bag = reshuffle(pool)
    // reshuffle boundary: if the first card equals the last served one,
    // swap it to the end so the anti-repeat guarantee holds across refills
    const prev = BAG_LAST.get(key)
    if (prev !== undefined && bag[0] === prev && bag.length > 1) {
      ;[bag[0], bag[bag.length - 1]] = [bag[bag.length - 1]!, bag[0]!]
    }
    BAGS.set(key, bag)
  }
  const entry = bag.shift() as T
  BAG_LAST.set(key, entry)
  return entry
}""")

s = s.replace("""export function setSeed(seed: number): void {
  _rngState = (seed >>> 0) || 1
  _rngSeeded = true
}""",
"""export function setSeed(seed: number): void {
  _rngState = (seed >>> 0) || 1
  _rngSeeded = true
  // v66: a new seed is a new run — the anti-repeat title bags hold strings
  // interpolated under the PREVIOUS run's facts; serving them would break
  // title/body agreement and replay determinism
  resetTitleBags()
}""")

s = s.replace("""export function clearSeed(): void {
  _rngSeeded = false
}""",
"""export function clearSeed(): void {
  _rngSeeded = false
  resetTitleBags()
}""")

open(p, 'w').write(s)
print('1/3 ids.ts: pickBag + seed-aware reset applied')

# ---------- 2. templates.ts: pools via the verified script ----------
r = subprocess.run([sys.executable, 'scripts/apply-title-pools.py'], capture_output=True, text=True)
must(r.returncode == 0, f'apply-title-pools.py failed: {r.stdout} {r.stderr}')
print('2/3 templates.ts:', r.stdout.strip())

# ---------- 3. triage-view.tsx: ActionsPane stepper via the verified script ----------
r = subprocess.run([sys.executable, 'scripts/redesign-actions-pane.py'], capture_output=True, text=True)
must(r.returncode == 0, f'redesign-actions-pane.py failed: {r.stdout} {r.stderr}')
print('3/3 triage-view.tsx:', r.stdout.strip())

# ---------- 4. v66 test file back into tests/ ----------
import shutil
shutil.copy('/tmp/v66-backup/v66-title-variety.test.ts', 'tests/v66-title-variety.test.ts')
print('4/4 tests/v66-title-variety.test.ts restored')

print('v66 fully re-applied onto review/v60-v63')
