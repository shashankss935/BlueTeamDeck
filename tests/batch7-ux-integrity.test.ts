// ============================================================
// BATCH 7 (v219) — UX integrity: the ONE shortcuts source + the
// wire-gate adoption the audit asked for.
//
// B7.1  shortcutTablesConsistent() — the display tables and the
//       machine maps describe the same bindings; zero problems.
// B7.2  The overlay CONSUMES the shared module (no local tables);
//       its own ?/Esc handling reads GLOBAL_KEYBINDS.
// B7.3  The triage dispatcher dispatches on triageActionFor() —
//       no raw key literals left in the handler region.
// B7.4  The Lesson Studio dispatches on ACADEMY_KEYBINDS.
// B7.5  soc-app (⌘K palette) and the copilot (⌘J) read
//       GLOBAL_KEYBINDS — same module the overlay renders.
// B7.6  Career insights adopt the wire gate: useWire + wireFailed
//       + a Retry button; the silent `.catch(() => null)` boot is
//       gone.
// B7.7  Behavior: every triage key resolves to its action; unknown
//       keys resolve null; the map covers exactly the overlay's
//       advertised set.
// B7.8  The deliberate non-adoptions stay documented (network-view
//       socket-fallback, intel radar optional history, sigma
//       non-critical coverage) — no silent hand-rolled catch
//       without its honest comment.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  GLOBAL_SHORTCUTS, ACADEMY_SHORTCUTS, TRIAGE_SHORTCUTS,
  GLOBAL_KEYBINDS, ACADEMY_KEYBINDS, TRIAGE_KEYBINDS, triageActionFor,
  shortcutTablesConsistent,
} from '../src/lib/soc/shared/shortcuts'

const read = (p: string) => readFileSync(p, 'utf8')

describe('BATCH 7 — shortcuts single source + wire-gate adoption', () => {
  test('B7.1 the shared tables and machine maps agree — zero problems', () => {
    const r = shortcutTablesConsistent()
    expect(r.problems).toEqual([])
    expect(r.ok).toBe(true)
  })

  test('B7.2 the overlay consumes the shared module, defines no tables of its own', () => {
    const src = read('src/components/soc/shortcuts-overlay.tsx')
    expect(src).toContain("from '@/lib/soc/shared/shortcuts'")
    // the tables are imported, not redefined
    expect(src).not.toContain('export const GLOBAL_SHORTCUTS')
    expect(src).not.toContain('export const ACADEMY_SHORTCUTS')
    expect(src).not.toContain('export const TRIAGE_SHORTCUTS')
    // its own open/close handling reads the shared machine map
    expect(src).toContain('GLOBAL_KEYBINDS.shortcuts')
    expect(src).toContain('GLOBAL_KEYBINDS.close')
  })

  test('B7.3 the triage dispatcher consumes triageActionFor — no raw key literals', () => {
    const src = read('src/components/soc/triage-view.tsx')
    expect(src).toContain("import { triageActionFor } from '@/lib/soc/shared/shortcuts'")
    expect(src).toContain('const action = triageActionFor(key)')
    // the handler region dispatches on action names only
    const handler = src.slice(src.indexOf('const action = triageActionFor(key)'), src.indexOf('window.addEventListener(\'keydown\', onKey)', src.indexOf('const action = triageActionFor(key)')))
    expect(handler).toContain("action === 'search'")
    expect(handler).toContain("action === 'down' || action === 'up'")
    expect(handler).toContain("action === 'tp' || action === 'btp' || action === 'fp'")
    expect(handler).not.toMatch(/key === 'j'|key === 'k'|key === '1'|key === '2'|key === '3'|key === 'i'|key === 'e'|key === 'n'|key === 'enter'/)
  })

  test('B7.4 the Lesson Studio dispatches on ACADEMY_KEYBINDS', () => {
    const src = read('src/components/soc/academy/lesson-studio.tsx')
    expect(src).toContain("import { ACADEMY_KEYBINDS } from '@/lib/soc/shared/shortcuts'")
    expect(src).toContain('ACADEMY_KEYBINDS.prev')
    expect(src).toContain('ACADEMY_KEYBINDS.next')
    expect(src).toContain('ACADEMY_KEYBINDS.focus')
    expect(src).not.toContain("e.key === 'ArrowLeft'")
  })

  test('B7.5 the palette (⌘K) and the copilot (⌘J) read GLOBAL_KEYBINDS', () => {
    const app = read('src/components/soc/soc-app.tsx')
    // v221: the shell's shared-module import grew GOTO_KEYS (the two-key
    // goto map lives in the SAME single source) — the pin tracks it
    expect(app).toContain("import { GLOBAL_KEYBINDS, GOTO_KEYS } from '@/lib/soc/shared/shortcuts'")
    expect(app).toContain('GLOBAL_KEYBINDS.palette')
    const copilot = read('src/components/soc/ai/copilot.tsx')
    expect(copilot).toContain("import { GLOBAL_KEYBINDS } from '@/lib/soc/shared/shortcuts'")
    expect(copilot).toContain('GLOBAL_KEYBINDS.copilot')
  })

  test('B7.6 Career insights adopt the wire gate (honest failure + retry)', () => {
    const src = read('src/components/soc/career-view.tsx')
    expect(src).toContain("import { useWire, wireFailed } from './wire-gate'")
    expect(src).toContain("useWire<InsightsResp>('/api/soc/insights'")
    expect(src).toContain('wireFailed(insightsWire)')
    expect(src).toContain('insightsWire.retry')
    expect(src).toContain('data-insights-wire-error')
    // the silent boot catch for insights is GONE (one fetch source only)
    expect(src).not.toContain(".catch(() => setInsights(null))")
  })

  test('B7.7 behavior: every key resolves; unknown keys are null; full coverage', () => {
    expect(triageActionFor('/')).toBe('search')
    expect(triageActionFor('j')).toBe('down')
    expect(triageActionFor('k')).toBe('up')
    expect(triageActionFor('enter')).toBe('open')
    expect(triageActionFor('i')).toBe('investigate')
    expect(triageActionFor('1')).toBe('tp')
    expect(triageActionFor('2')).toBe('btp')
    expect(triageActionFor('3')).toBe('fp')
    expect(triageActionFor('e')).toBe('escalate')
    expect(triageActionFor('n')).toBe('note')
    expect(triageActionFor('x')).toBeNull()
    expect(triageActionFor('')).toBeNull()
    // the machine map covers every key the overlay's triage section advertises
    const advertised = new Set<string>()
    for (const entry of TRIAGE_SHORTCUTS) {
      for (const k of entry.keys.split(' / ')) advertised.add(k.toLowerCase())
    }
    const bound = new Set(Object.values(TRIAGE_KEYBINDS))
    for (const k of advertised) expect(bound.has(k)).toBe(true)
    for (const k of bound) expect(advertised.has(k)).toBe(true)
    // the global combo maps are pinned
    expect(GLOBAL_KEYBINDS.palette).toBe('k')
    expect(GLOBAL_KEYBINDS.copilot).toBe('j')
    expect(GLOBAL_SHORTCUTS.length).toBe(4)
    expect(ACADEMY_SHORTCUTS.length).toBe(2)
    expect(ACADEMY_KEYBINDS.focus).toBe('f')
  })

  test('B7.8 deliberate non-adoptions keep their honest comments (no silent catches)', () => {
    // network-view: the fetch is a SOCKET fallback — the engine wins by design
    const net = read('src/components/soc/network-view.tsx')
    expect(net).toMatch(/socket|stream/i)
    // intel world-watch: the radar history is optional, labeled in the catch
    const intel = read('src/components/soc/intel-view.tsx')
    expect(intel).toContain('/* radar history is optional */')
    // sigma coverage overlay: non-critical, labeled
    const sigma = read('src/components/soc/sigma-console.tsx')
    expect(sigma).toContain('/* the matrix is non-critical UI */')
  })
})
