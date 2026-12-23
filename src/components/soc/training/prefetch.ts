// ============================================================
// v214 — Training Lab prefetch (kept in its own tiny module).
//
// soc-app code-splits TrainingView via dynView(); importing anything
// from training-view.tsx statically would drag the whole Lab into
// the initial bundle. This module is intentionally dependency-free
// (plain fetch, no imports) so the nav can warm the Lab's cold
// lambda + CDN cache on hover/focus without paying that cost.
// ============================================================

let trainingPrefetchedAt = 0

/** Warm the Training Lab in the background (nav hover/focus): ping
 *  boots the lambda before the click, catalog primes the CDN +
 *  browser cache (s-maxage). Best-effort, throttled to 1/min. */
export function prefetchTrainingLab() {
  if (Date.now() - trainingPrefetchedAt < 60_000) return
  trainingPrefetchedAt = Date.now()
  try {
    void fetch('/api/soc/training?view=ping', { cache: 'no-store' })
    void fetch('/api/soc/training?view=catalog') // default caching → CDN/browser HIT later
  } catch { /* best-effort prefetch */ }
}
