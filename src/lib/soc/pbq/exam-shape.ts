// ============================================================
// v213 (C1–C4 + G4) — the certification exam SHAPE, as pure rules.
//
// C1 · PBQ-first: every certification paper serves a PBQ section
//     FIRST (count by level: L1→4, L2→5, L3→6) then 60 scenario
//     MCQs, then the phased case study rides inside the MCQ
//     section (the exam's hands-on case questions ARE the phased
//     scenario MCQs — exhibits + sequential phases).
//     90-minute limit in certification mode (C2), autosave,
//     flag-for-review, review screen (client side).
//
// C2 · dual mode: practice (unlimited, no timer, no certificate,
//     banks the best score) vs certification (signed-in learners
//     only, 90-min countdown, attempt recorded, and after TWO
//     consecutive failed attempts a 24-hour cooldown).
//
// C3 · pass rule: total ≥70% AND the PBQ section ≥60%.
//
// C4 · pools: PBQ pool ≥12 per exam (serving 4-6), MCQ pool = the
//     full bank (≥90 knowledge+case questions, ≥1.5× the 60
//     served); no-replacement sampling prefers questions NOT
//     served on the learner's previous attempt; per-attempt
//     randomization reuses the U2 seed machinery.
//
// G4 · scaled score: 100–900, pass line 750. Piecewise-linear
//     through (0%→100, 70%→750, 100%→900) so the scaled pass line
//     and the 70% rule are the same line by construction.
// ============================================================

/** PBQs served per paper level (C1). */
export const PBQ_COUNT_BY_LEVEL: Record<'L1' | 'L2' | 'L3', number> = { L1: 4, L2: 5, L3: 6 }

/** MCQs served per attempt (C1: "60 scenario MCQs"). */
export const MCQ_SERVE = 60

/** The PBQ pool floor per exam (A1: ≥12). */
export const PBQ_POOL_MIN = 12

/** Certification-mode time limit (C1: 90 minutes). */
export const CERT_TIME_LIMIT_SEC = 90 * 60

/** Network grace after the cert deadline before the window is dead. */
export const CERT_DEADLINE_GRACE_SEC = 60

/**
 * Is this attempt a LIVE certification window right now?
 * An 'open' cert row past limit+grace is stale/abandoned: it can no
 * longer be submitted (server deadline), so it must not keep AI /
 * voice / guide locked forever. Only a live window locks help.
 */
export function isLiveCertAttempt(
  row: { mode: string; status: string; startedAt: Date | string | number },
  nowMs: number = Date.now(),
): boolean {
  if (row.mode !== 'cert' || row.status !== 'open') return false
  const startedMs = row.startedAt instanceof Date ? row.startedAt.getTime() : new Date(row.startedAt).getTime()
  if (!Number.isFinite(startedMs)) return false
  return (nowMs - startedMs) / 1000 <= CERT_TIME_LIMIT_SEC + CERT_DEADLINE_GRACE_SEC
}

/** Is this attempt a LIVE timed capstone gate window right now? */
export function isLiveCapstoneAttempt(
  row: { mode: string; status: string; startedAt: Date | string | number; served?: string | null },
  nowMs: number = Date.now(),
): { live: boolean; remainingSec: number } {
  if (row.mode !== 'capstone' || row.status !== 'open') return { live: false, remainingSec: 0 }
  const startedMs = row.startedAt instanceof Date ? row.startedAt.getTime() : new Date(row.startedAt).getTime()
  if (!Number.isFinite(startedMs)) return { live: false, remainingSec: 0 }
  let timedMinutes = 120
  if (row.served) {
    try {
      const parsed = JSON.parse(row.served) as { timedMinutes?: unknown }
      if (typeof parsed.timedMinutes === 'number' && Number.isFinite(parsed.timedMinutes) && parsed.timedMinutes > 0) {
        timedMinutes = parsed.timedMinutes
      }
    } catch { /* fallback to default */ }
  }
  const limitSec = timedMinutes * 60
  const elapsedSec = (nowMs - startedMs) / 1000
  const live = elapsedSec <= limitSec + CERT_DEADLINE_GRACE_SEC
  return { live, remainingSec: Math.max(0, Math.round(limitSec - elapsedSec)) }
}

/** C2: consecutive failed certification attempts before the cooldown. */
export const CERT_FAILS_BEFORE_COOLDOWN = 2

/** C2: the cooldown window. */
export const CERT_COOLDOWN_MS = 24 * 60 * 60 * 1000

/** C3: overall pass fraction and the PBQ-section gate. */
export const PASS_PCT = 0.7
export const PBQ_SECTION_PASS_PCT = 0.6

// G1: level-relative pass marks — Security+/CySA+/SC-200 style. Higher
// tiers run at industry-realistic lower raw thresholds; the scaled-score
// pass line (750) stays fixed and the raw→scaled map shifts per level so
// "pass" always reads 750.
//   L1 gate papers: 70% (inside the 65–75% band)
//   L2 papers:     60% (inside the 55–65% band)
//   L3 papers:     50% (inside the 45–60% band)
export const PASS_PCT_BY_LEVEL: Record<'L1' | 'L2' | 'L3', number> = {
  L1: 0.7, L2: 0.6, L3: 0.5,
}

/** The pass fraction for a paper at the given level (G1). */
export function passPctForLevel(level: 'L1' | 'L2' | 'L3'): number {
  return PASS_PCT_BY_LEVEL[level]
}

// ---------------- level of a paper ----------------
/** The level a served paper runs at: the explicit level paper
 *  (wire@L1 → L1) or the exam's tier for the gates. */
export function paperLevel(examTier: string, level: 'L1' | 'L2' | 'L3' | null): 'L1' | 'L2' | 'L3' {
  if (level === 'L1' || level === 'L2' || level === 'L3') return level
  return examTier === 'L1' || examTier === 'L2' || examTier === 'L3' ? examTier : 'L1'
}

/** PBQ count for a paper (C1). */
export function pbqCountFor(level: 'L1' | 'L2' | 'L3'): number {
  return PBQ_COUNT_BY_LEVEL[level]
}

// ---------------- C4: no-replacement sampling ----------------
/**
 * Sample `n` items from the pool preferring ids the learner did NOT
 * see on the previous attempt (no-replacement across consecutive
 * attempts). Deterministic given the seed permutation — the caller
 * passes the permuted pool order (U2 machinery already provides it).
 *
 * Selection rule (honest and simple):
 *   1. unseen = pool minus previousAttempt (if a previous attempt exists)
 *   2. if unseen ≥ n → take n from unseen (seed order)
 *   3. else → take all unseen + fill from the seen tail (seed order)
 */
export function sampleNoRepeat<T>(pool: T[], n: number, idOf: (t: T) => string, previousAttempt: string[] | null): T[] {
  if (pool.length <= n) return pool.slice()
  const prev = previousAttempt ? new Set(previousAttempt) : null
  if (!prev) return pool.slice(0, n)
  const unseen = pool.filter((t) => !prev.has(idOf(t)))
  const seen = pool.filter((t) => prev.has(idOf(t)))
  if (unseen.length >= n) return unseen.slice(0, n)
  return [...unseen, ...seen].slice(0, n)
}

// ---------------- C2: certification cooldown ----------------
export interface AttemptFacts {
  passed: boolean
  startedAtMs: number
}

/**
 * Cooldown state from the learner's certification attempts (newest
 * first). Blocked when the newest CERT_FAILS_BEFORE_COOLDOWN
 * attempts are all fails and the newest is inside the window.
 */
export function cooldownState(attempts: AttemptFacts[], nowMs = Date.now()): { blocked: boolean; untilMs: number | null } {
  const recent = attempts.slice(0, CERT_FAILS_BEFORE_COOLDOWN)
  if (recent.length < CERT_FAILS_BEFORE_COOLDOWN) return { blocked: false, untilMs: null }
  if (recent.some((a) => a.passed)) return { blocked: false, untilMs: null }
  const newest = Math.max(...attempts.map((a) => a.startedAtMs))
  const until = newest + CERT_COOLDOWN_MS
  return until > nowMs ? { blocked: true, untilMs: until } : { blocked: false, untilMs: null }
}

// ---------------- C3: pass rule ----------------
export interface SectionPoints { earned: number; possible: number }

/**
 * The C3 pass rule: overall at/above the level's pass fraction AND
 * ≥60% of the PBQ section points. A paper without a PBQ section skips
 * the gate (practice mode / legacy contract).
 */
export function passedExam(mcq: SectionPoints, pbq: SectionPoints | null, passPct: number = PASS_PCT): boolean {
  const possible = mcq.possible + (pbq?.possible ?? 0)
  const earned = mcq.earned + (pbq?.earned ?? 0)
  if (possible <= 0) return false
  if (earned / possible < passPct) return false
  if (pbq && pbq.possible > 0 && pbq.earned / pbq.possible < PBQ_SECTION_PASS_PCT) return false
  return true
}

// ---------------- G4: scaled score ----------------
/**
 * G4: 100–900, 750 = the pass line. Piecewise-linear through
 * (0,100), (passPct,750), (1,900) so the scaled pass line and the
 * raw pass fraction are the same line by construction (per level — G1).
 */
export function scaledScoreOf(earned: number, possible: number, passPct: number = PASS_PCT): number {
  if (possible <= 0) return 100
  const pct = Math.max(0, Math.min(1, earned / possible))
  if (pct <= passPct) {
    return Math.round(100 + (750 - 100) * (pct / passPct))
  }
  return Math.round(750 + (900 - 750) * ((pct - passPct) / (1 - passPct)))
}

// ---------------- pool sanity (enforced at serve time + by tests) ----------------
export function poolIsLegal(pbqPoolSize: number, mcqPoolSize: number): { ok: boolean; problems: string[] } {
  const problems: string[] = []
  if (pbqPoolSize < PBQ_POOL_MIN) problems.push(`PBQ pool ${pbqPoolSize} < ${PBQ_POOL_MIN} (A1 floor)`)
  if (mcqPoolSize < Math.ceil(MCQ_SERVE * 1.5)) problems.push(`MCQ pool ${mcqPoolSize} < ${Math.ceil(MCQ_SERVE * 1.5)} (C4: ≥1.5× the ${MCQ_SERVE} served)`)
  return { ok: problems.length === 0, problems }
}
