// ============================================================
// 50x-upgrade (Part 1.2) — hover/idle view warmer.
//
// The 22 module views are code-split (dynView + ssr:false); a first
// click on a module pays a round-trip + parse. This warmer PRE-LOADS
// the dynamic chunk when the analyst hovers/focuses the nav entry
// (desktop rail, mobile strip, GOTO palette), so the click lands on a
// warm cache. Idempotent (module registry caps), throttled per view,
// and idle-time warms the most-likely next destinations only.
//
// Dependency-free on purpose (no imports) — it must never appear in
// any anonymous bundle: soc-app imports it lazily via `import()`.
// ============================================================

// View id → () => Promise for its dynamic chunk. Registered by soc-app
// at boot (single source of truth stays the dynView map). Kept in a
// module-level registry so the warmer never re-creates loaders.
const viewLoaders = new Map<string, () => Promise<unknown>>()
const warmedAt = new Map<string, number>()

export function registerViewWarmers(entries: Record<string, () => Promise<unknown>>): void {
  for (const [id, load] of Object.entries(entries)) viewLoaders.set(id, load)
}

/** Warm one view's chunk on hover/focus — throttled to 1/min per view. */
export function warmView(id: string): void {
  if (typeof window === 'undefined') return
  const load = viewLoaders.get(id)
  if (!load) return
  const last = warmedAt.get(id) ?? 0
  if (Date.now() - last < 60_000) return
  warmedAt.set(id, Date.now())
  try {
    void load().catch(() => {
      warmedAt.delete(id)
    })
  } catch {
    warmedAt.delete(id)
  }
}

/** Idle warm: pre-load the two most-common next destinations after boot
 *  (triage is where the shift starts; academy is the deepest chunk). */
export function warmLikelyViews(): void {
  if (typeof window === 'undefined') return
  try {
    const start = () => { warmView('triage'); warmView('dashboard') }
    if ('requestIdleCallback' in window) {
      ;(window as Window & { requestIdleCallback: (cb: () => void, o?: { timeout: number }) => void })
        .requestIdleCallback(start, { timeout: 4000 })
    } else {
      setTimeout(start, 2500)
    }
  } catch { /* best-effort */ }
}
