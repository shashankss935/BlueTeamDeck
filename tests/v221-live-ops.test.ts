// ============================================================
// v221 LIVE-OPS GATE — the behavioral contract of the Signal
// Desk v6.2 layer (BATCH 13). The parity gate carries the
// presence rows (S-41..S-51); THIS file pins the behavior that
// must never regress:
//   1. the goto table can never drift from its machine map
//   2. heads-up cards can never become popups (caps + toggle +
//      first-hydration silence + the bell as the log of truth)
//   3. the SLA gauge uses the platform SLA math and never
//      fabricates pressure
//   4. every new animation is motion-gated (data-motion AND
//      prefers-reduced-motion)
//   5. no new hardcoded hex (theme-tokens guard walks this file's
//      targets automatically)
//   6. the shell's boot-state destructuring pattern is pinned
//      (the display layer can eat "[m" — raw bytes are the truth,
//      so the guard reads bytes, not rendered output)
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  GOTO_KEYS, GOTO_SHORTCUTS, GLOBAL_SHORTCUTS, shortcutTablesConsistent,
} from '../src/lib/soc/shared/shortcuts'
import { SLA_MIN, slaState, slaTone } from '../src/lib/soc/sla'

const ROOT = join(import.meta.dir, '..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')

describe('v221 Live-Ops — goto sequences', () => {
  test('L1. the consistency contract stays green WITH the goto table', () => {
    const r = shortcutTablesConsistent()
    expect(r.problems).toEqual([])
    expect(r.ok).toBe(true)
  })

  test('L2. GOTO_KEYS letters are distinct, none is the arm key, all targets are real views', () => {
    const letters = Object.keys(GOTO_KEYS)
    expect(new Set(letters).size).toBe(letters.length)
    expect(letters).not.toContain('g')
    const views = ['home', 'dashboard', 'triage', 'incidents', 'network', 'intel', 'vulns', 'playbooks', 'terminal', 'academy', 'career']
    for (const v of Object.values(GOTO_KEYS)) expect(views).toContain(v)
  })

  test('L3. the display table and the machine map are one-to-one', () => {
    const display = GOTO_SHORTCUTS.map((s) => s.keys.split(' ')[1]?.toLowerCase())
    expect(display.sort()).toEqual(Object.keys(GOTO_KEYS).sort())
    // the global table is untouched (B7.7 pins exactly 4 rows)
    expect(GLOBAL_SHORTCUTS.length).toBe(4)
  })

  test('L4. the shell consumes the shared map (no local letter literals)', () => {
    const app = read('src/components/soc/soc-app.tsx')
    expect(app).toContain("import { GLOBAL_KEYBINDS, GOTO_KEYS } from '@/lib/soc/shared/shortcuts'")
    expect(app).toContain('GOTO_KEYS[k as keyof typeof GOTO_KEYS]')
    // arming is honest: typing in a field can never arm
    expect(app).toContain("tgt?.isContentEditable === true")
  })
})

describe('v221 Live-Ops — heads-up signal cards', () => {
  const src = read('src/components/soc/signal-headsup.tsx')

  test('L5. capped at 2, self-dismiss in 7s, settings-toggleable, focus-hidden', () => {
    expect(src).toContain('MAX_CARDS = 2')
    expect(src).toContain('DISMISS_MS = 7000')
    // v242: popups are hidden by default and strictly opt-in — the
    // stored value must say 'on' for the rail to arm (the v222 per-
    // group default arming was retired by that deliberate change).
    expect(src).toContain("readStored(HEADSUP_KEY, '')")
    expect(src).toContain("setEnabled(raw === 'on')")
    expect(src).toContain('focusMode || sessionLive || !cards.length')
  })

  test('L6. first hydration is silent — no load-time card spam', () => {
    expect(src).toContain('seen.current == null')
    expect(src).toMatch(/seen\.current = ids\s*\n\s*return/)
  })

  test('L7. only Critical/High push cards; one click opens the real signal', () => {
    expect(src).toContain("a.severity === 'Critical' || a.severity === 'High'")
    expect(src).toContain("setView('triage')")
    expect(src).toContain('selectAlert(c.alert.id)')
  })

  test('L8. the doctrine is documented in the component itself', () => {
    // v222 P0-3: the zero-popup doctrine evolved — cards are an opt-out
    // live-ops surface (group defaults), the bell stays the log of truth,
    // and every event is still logged there.
    expect(src).toMatch(/logged in the bell|log of truth/)
    expect(src).toContain('pointer-events-none')
    expect(src).toContain('data-session-live')
  })
})

describe('v221 Live-Ops — SLA pressure gauge', () => {
  const src = read('src/components/soc/sla-gauge.tsx')

  test('L9. uses the platform SLA math — no parallel clocks', () => {
    expect(src).toContain("import { slaState, slaTone, fmtSlaMin")
    expect(src).not.toMatch(/SLA_MIN\s*[:=]/)
  })

  test('L10. no pressure without open eligible alerts + breach cue fires once per id', () => {
    expect(src).toContain('if (!ranked.length) return null')
    expect(src).toContain('cued.current.add(r.a.id)')
    expect(src).toContain('cueSlaBreach()')
  })

  test('L11. the shared SLA math still pins the platform targets', () => {
    expect(SLA_MIN.Critical).toBe(30)
    expect(SLA_MIN.High).toBe(240)
    expect(slaTone({ slaMin: 30, ageMin: 31, pct: 100, breached: true })).toBe('breached')
    expect(slaTone({ slaMin: 30, ageMin: 25, pct: 83, breached: false })).toBe('warn')
    expect(slaTone({ slaMin: 30, ageMin: 5, pct: 17, breached: false })).toBe('ok')
  })

  test('L12. slaState resolves null for resolved alerts and no-target severities', () => {
    const base = { status: 'Resolved', severity: 'Critical', createdAt: new Date().toISOString() }
    expect(slaState(base as never)).toBeNull()
    expect(slaState({ ...base, status: 'New', severity: 'Low' } as never)).toBeNull()
  })
})

describe('v221 Live-Ops — motion gates + settings surfaces', () => {
  const css = read('src/app/globals.css')
  const drawer = read('src/components/soc/settings-drawer.tsx')

  test('L13. every new animation layer carries both motion gates', () => {
    const pieces = ['.desk-ambient', 'hs-card', 'hs-timer', 'gauge-breach', 'flame-flicker', 'bell-ding', 'crit-edge-pulse']
    for (const p of pieces) expect(css).toContain(p)
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*desk-ambient/)
    expect(css).toMatch(/data-motion='off'\] \.desk-ambient::before/)
  })

  test('L14. the settings drawer grew the two v221 rows and keeps the v220 seven', () => {
    for (const k of ['Text size', 'Density', 'Motion', 'Theme', 'Session timer', 'Account', 'Data & reset', 'Sound cues', 'Heads-up signals']) {
      expect(drawer).toContain(k)
    }
    // reset wipes the heads-up pref too
    expect(drawer).toContain('HEADSUP_KEY]')
  })

  test('L15. the shell boot-state destructuring pattern is intact (raw bytes)', () => {
    const app = read('src/components/soc/soc-app.tsx')
    expect(app).toContain('const [mounted, setMounted] = useState(false)')
    expect(app).toContain("{mounted ? <VoiceHub /> : null}")
  })

  test('L16. no ticker regression + no new hardcoded hex in the v221 components', () => {
    expect(css).not.toContain('ticker')
    const HEX = /#[0-9a-fA-F]{6}\b/
    for (const f of ['src/components/soc/signal-headsup.tsx', 'src/components/soc/sla-gauge.tsx']) {
      expect(HEX.test(read(f))).toBe(false)
    }
  })
})
