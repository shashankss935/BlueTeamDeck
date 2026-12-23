// ============================================================
// BlueTeamDeck SOC — shell prefs (BATCH 12). The persisted desk
// controls shared by the app shell and the Settings drawer:
// focus mode, density (+ the new motion / text-size / timer keys).
// UI-only localStorage — no core keys touched.
// ============================================================

export const FOCUS_KEY = 'btd-shell-focus'
export const DENSITY_KEY = 'btd-shell-density'
/** v221 Live-Ops: heads-up signal cards (bottom-right live alert rail). */
export const HEADSUP_KEY = 'btd-shell-headsup'

export type ShellDensity = 'comfort' | 'compact'

export function readStored(key: string, fallback: string): string {
  if (typeof localStorage === 'undefined') return fallback
  const v = localStorage.getItem(key)
  return v === null || v === '' ? fallback : v
}
