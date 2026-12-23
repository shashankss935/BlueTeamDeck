// ============================================================
// v146: voice assistant window position + minimized state —
// persisted per-browser, SSR-safe, clamped to the viewport.
// Follows the tutor-voice.ts persistence pattern.
// ============================================================

export interface HubLayout {
  /** px offsets from the viewport's bottom-left ... stored as x/y of
 *  the drag handle's top-left corner, clamped so the hub never leaves
 *  the screen. -1/-1 = the CSS default corner (never moved). */
  x: number
  y: number
  /** true = the panel is collapsed to the floating mini-pill (the
 *  session keeps running; re-expand restores the full panel) */
  minimized: boolean
}

const LAYOUT_KEY = 'soc.voice.hublayout'

export const DEFAULT_HUB_LAYOUT: HubLayout = { x: -1, y: -1, minimized: false }

function clamp(n: unknown, lo: number, hi: number): number {
  const v = typeof n === 'number' && Number.isFinite(n) ? n : lo
  return Math.min(hi, Math.max(lo, v))
}

/** Read persisted layout (SSR-safe, corrupt-row-safe). */
export function readHubLayout(): HubLayout {
  if (typeof window === 'undefined') return { ...DEFAULT_HUB_LAYOUT }
  try {
    const raw = window.localStorage.getItem(LAYOUT_KEY)
    if (!raw) return { ...DEFAULT_HUB_LAYOUT }
    const j = JSON.parse(raw) as Partial<HubLayout>
    return {
      x: clamp(j.x, -1, 4000),
      y: clamp(j.y, -1, 4000),
      minimized: j.minimized === true,
    }
  } catch {
    return { ...DEFAULT_HUB_LAYOUT }
  }
}

/** Persist (best-effort). Returns the CLEAN row that was stored. */
export function writeHubLayout(l: Partial<HubLayout>): HubLayout {
  const clean: HubLayout = {
    x: clamp(l.x, -1, 4000),
    y: clamp(l.y, -1, 4000),
    minimized: l.minimized === true,
  }
  try { window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(clean)) } catch { /* best-effort */ }
  return clean
}
