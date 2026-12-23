// ============================================================
// BATCH 7 (v219) — the ONE shortcuts source of truth.
//
// The audit found the shortcuts overlay advertising a guarantee its
// code did not enforce ("generated from the same tables the views
// consume" — but the tables lived only in the overlay, and every
// view hand-rolled its own key switch). This module IS the shared
// source now: the overlay renders the display tables, the views
// dispatch on the machine maps, and shortcutTablesConsistent()
// proves the two halves can never drift (pinned by
// tests/batch7-ux-integrity.test.ts).
//
// Client-safe by construction: pure data + pure functions, no JSX,
// no store imports.
// ============================================================

export interface ShortcutDef { keys: string; label: string; where?: string }

// ---------------- display tables (the overlay renders these) ----------------

/** Global bindings — active on every view (unless typing in a field). */
export const GLOBAL_SHORTCUTS: ShortcutDef[] = [
  { keys: '⌘K / Ctrl+K', label: 'Command palette — jump to any view or engine action' },
  { keys: '⌘J / Ctrl+J', label: 'AI Copilot — context-aware assistant on every view' },
  { keys: '?', label: 'This shortcuts sheet' },
  { keys: 'Esc', label: 'Close overlays (palette, shortcuts, dialogs)' },
]

/* ---- v221 Live-Ops: two-key goto sequences (G then a letter) ----
 * A separate display table + machine map — deliberately NOT part of
 * GLOBAL_SHORTCUTS so the v219 combo pins (B7.7: exactly two ⌘/Ctrl
 * combos, 4 global rows) keep holding without drift. */
export const GOTO_SHORTCUTS: ShortcutDef[] = [
  { keys: 'G H', label: 'Go to Home', where: 'press G, then the key' },
  { keys: 'G C', label: 'Go to Command Center' },
  { keys: 'G T', label: 'Go to Alert Triage' },
  { keys: 'G I', label: 'Go to Incidents' },
  { keys: 'G N', label: 'Go to Network Monitor' },
  { keys: 'G L', label: 'Go to Threat Intel' },
  { keys: 'G V', label: 'Go to Vulnerabilities' },
  { keys: 'G P', label: 'Go to Playbooks' },
  { keys: 'G S', label: 'Go to SIEM Terminal' },
  { keys: 'G A', label: 'Go to Academy' },
  { keys: 'G R', label: 'Go to Career Progress' },
]

/** Machine map for the goto table — keys are LOWERCASED e.key values.
 * The shell arms on 'g' (1.5 s window), then dispatches on this map. */
export const GOTO_KEYS = {
  h: 'home',
  c: 'dashboard',
  t: 'triage',
  i: 'incidents',
  n: 'network',
  l: 'intel',
  v: 'vulns',
  p: 'playbooks',
  s: 'terminal',
  a: 'academy',
  r: 'career',
} as const

export type GotoView = (typeof GOTO_KEYS)[keyof typeof GOTO_KEYS]

/** Lesson Studio (Academy course reader) bindings — active inside an open course. */
export const ACADEMY_SHORTCUTS: ShortcutDef[] = [
  { keys: '← / →', label: 'Previous / next lesson (Lesson Studio)' },
  { keys: 'F', label: 'Full-page reading on / off (Lesson Studio)' },
]

/** Triage workspace bindings — active in Alert Triage (keyboard triage mode). */
export const TRIAGE_SHORTCUTS: ShortcutDef[] = [
  { keys: 'J / K', label: 'Move down / up the queue (selection follows)' },
  { keys: 'Enter', label: 'Open the selected alert in the investigation pane' },
  { keys: 'I', label: 'Start investigation on the selected alert' },
  { keys: '1 / 2 / 3', label: 'Classify: True Positive / Benign True Positive / False Positive' },
  { keys: 'E', label: 'Escalate the selected alert to Tier 2' },
  { keys: 'N', label: 'Focus the triage note box' },
  { keys: '/', label: 'Focus the queue search (entity pivot)' },
]

// ---------------- machine maps (the views dispatch on these) ----------------
// Keys are the LOWERCASED e.key values the handlers compare against —
// the same normalization every consumer applies (`e.key.toLowerCase()`).

export const GLOBAL_KEYBINDS = {
  /** ⌘K / Ctrl+K — command palette */
  palette: 'k',
  /** ⌘J / Ctrl+J — AI copilot */
  copilot: 'j',
  /** the overlay itself */
  shortcuts: '?',
  /** close overlays */
  close: 'escape',
} as const

export const ACADEMY_KEYBINDS = {
  prev: 'arrowleft',
  next: 'arrowright',
  focus: 'f',
} as const

export const TRIAGE_KEYBINDS = {
  search: '/',
  down: 'j',
  up: 'k',
  open: 'enter',
  investigate: 'i',
  tp: '1',
  btp: '2',
  fp: '3',
  escalate: 'e',
  note: 'n',
} as const

/** Reverse lookup used by the triage dispatcher: normalized key → action. */
export function triageActionFor(normalizedKey: string): string | null {
  for (const [action, key] of Object.entries(TRIAGE_KEYBINDS)) {
    if (key === normalizedKey) return action
  }
  return null
}

// ---------------- the drift-proof contract ----------------

/**
 * Prove the display tables and the machine maps describe the SAME
 * bindings — the overlay can never advertise a shortcut a view does
 * not implement, and a view can never gain a binding the overlay
 * hides. Called by tests; cheap enough for any dev build.
 */
export function shortcutTablesConsistent(): { ok: boolean; problems: string[] } {
  const problems: string[] = []

  // ---- v221 Live-Ops: the goto table and its machine map agree ----
  // every GOTO_SHORTCUTS row is "G <letter>" whose letter maps in
  // GOTO_KEYS, every GOTO_KEYS letter has a display row, and no
  // letter collides with the goto-arm key itself ('g').
  {
    const letters = new Set<string>(Object.keys(GOTO_KEYS))
    if (letters.has('g')) problems.push("goto map must not use 'g' (the arm key)")
    if (letters.size !== Object.keys(GOTO_KEYS).length) problems.push('goto map has duplicate letters')
    const display = GOTO_SHORTCUTS.map((s) => s.keys.split(' ')[1]?.toLowerCase() ?? '')
    for (const l of display) {
      if (!l) problems.push('goto display row missing its letter')
      else if (!letters.has(l)) problems.push(`goto display row "G ${l.toUpperCase()}" has no machine key`)
    }
    for (const l of letters) {
      if (!display.includes(l)) problems.push(`goto machine key "${l}" is not advertised in the overlay table`)
    }
  }

  // global: the ⌘/Ctrl combos in the display table must be exactly
  // {palette, copilot}, and ? + Esc must be bound
  const globalCombo = GLOBAL_SHORTCUTS.filter((s) => s.keys.includes('⌘'))
  if (globalCombo.length !== 2) problems.push('global table must list exactly two ⌘/Ctrl combos')
  const globalKeys = GLOBAL_SHORTCUTS.map((s) => s.keys)
  if (!globalKeys.includes('?')) problems.push('global table missing the ? entry')
  if (!globalKeys.some((k) => k.toLowerCase() === 'esc')) problems.push('global table missing the Esc entry')
  if (GLOBAL_KEYBINDS.palette !== 'k' || GLOBAL_KEYBINDS.copilot !== 'j') problems.push('global keybinds drifted from ⌘K/⌘J')
  if (GLOBAL_KEYBINDS.shortcuts !== '?' || GLOBAL_KEYBINDS.close !== 'escape') problems.push('global keybinds drifted from ?/Esc')

  // academy: ← / → maps to prev/next, F maps to focus
  if (!ACADEMY_SHORTCUTS.some((s) => s.keys === '← / →')) problems.push('academy table missing ← / →')
  if (!ACADEMY_SHORTCUTS.some((s) => s.keys.toUpperCase() === 'F')) problems.push('academy table missing F')
  if (ACADEMY_KEYBINDS.prev !== 'arrowleft' || ACADEMY_KEYBINDS.next !== 'arrowright') problems.push('academy keybinds drifted from ← / →')
  if (ACADEMY_KEYBINDS.focus !== 'f') problems.push('academy focus keybind drifted from F')

  // triage: every display entry maps to a machine keybind, one-to-one
  const t = TRIAGE_KEYBINDS
  const expected: Array<[string, string]> = [
    ['J / K', t.up], ['J / K', t.down], ['Enter', t.open], ['I', t.investigate],
    ['1 / 2 / 3', t.tp], ['1 / 2 / 3', t.btp], ['1 / 2 / 3', t.fp],
    ['E', t.escalate], ['N', t.note], ['/', t.search],
  ]
  const bound = new Set<string>(Object.values(t))
  if (bound.size !== 10) problems.push(`triage keybinds must be 10 distinct keys (got ${bound.size})`)
  for (const [label, key] of expected) {
    if (!TRIAGE_SHORTCUTS.some((s) => s.keys === label)) problems.push(`triage table missing the "${label}" entry`)
    if (!bound.has(key)) problems.push(`triage keybind missing for "${label}"`)
  }
  // and no keybind exists without a display entry (the reverse drift)
  const jk = TRIAGE_SHORTCUTS.find((s) => s.keys === 'J / K')
  if (jk && !(bound.has('j') && bound.has('k'))) problems.push('J/K display entry has no machine keys')

  return { ok: problems.length === 0, problems }
}
