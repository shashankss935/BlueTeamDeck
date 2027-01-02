// v105 theme-token guard — closes the "two theming systems" drift class.
//
// The semantic token block in src/app/globals.css (:root/.dark: --bg-*,
// --sev-*, --chart-*, --text-*, --accent-*) is the ONE source for every
// surface that re-themes with the app. This test scans all SOC components
// for hardcoded hex colors and enforces an exact, per-file allowlist of the
// deliberate fixed-identity exceptions:
//
//   aar-view             102 — the AAR is a fixed-light PAPER DOCUMENT
//                              (printable, both themes) — its palette is the
//                              document's own, like the exported reports;
//                              v112 MDR debrief builder reuses the same
//                              print palette, hence the higher cap
//   terminal-view         31 — CRT terminal identity (the ir-shell console:
//                              bg-black/40 monitor + per-command ink set)
//   link-analysis/*       41 — graph data palette (entity-type colors) +
//                              fixed-dark canvas ink
//   network-view          17 — SVG gradient stops (beam/flow glows) — data-
//                              driven fills on the fixed-dark canvas
//   intel-view             2 — console raw-intel blob + cobalt ramp comments
//   hunt-view             10 — exported report HTML (document.write, no app CSS)
//   triage-view            2 — v186 SPL/KQL .crt monitor frame inks
//   scenario-workspace     3 — console-dark rawLog blocks
//   interaction.tsx        5 — canvas confetti (canvas 2D can't resolve var())
//   inspector/entity-rail   2 — palette-driven accents (data, not theme)
//   dashboard-view        36 — sev ramp constants + spark stroke inks (data)
//   vulns-view            10 — sev ramp constants + CVSS gradient stops
//   detections-view        6 — band SVG gradient stops (fixed identity)
//   career-view            2 — radar print palette (exported document)
//   bits.tsx               1 — ACCENT_INK spark default (data ink)
//   link-analysis/index    3 — strength dot ink (graph data palette)
//
// EVERY OTHER soc component + ui/chart must contain ZERO hex colors.
// Lowering a count is fine (delete the entry); exceeding one means someone
// hardcoded a color — route it through globals.css tokens instead, or
// consciously extend the allowlist with a justification comment.
import { describe, test, expect } from 'bun:test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..', 'src', 'components')

const ALLOWED: Record<string, number> = {
  'soc/auth-wall.tsx': 4, // Google G logo brand colors (provider trademark — fixed identity, both themes)
  'soc/aar-view.tsx': 103, // fixed-light paper document (see header) — v222 P0-8: +1 hex for the zero-data honesty line (unscored-decision note reuses the paper's #526579 ink)
  'soc/terminal-view.tsx': 31, // CRT console identity: monitor frame + per-command inks
  'soc/link-analysis/palette.tsx': 24, // WCAG-verified fixed-dark canvas graph palette (pinned by v170-link-contrast.test.ts)
  'soc/link-analysis/graph-canvas.tsx': 0, // migrated to theme CSS tokens
  'soc/network-view.tsx': 0, // migrated Live Log Stream to theme CSS tokens
  'soc/intel-view.tsx': 2,
  'soc/hunt-view.tsx': 10, // exported report HTML (document.write, no app CSS)
  'soc/triage-view.tsx': 0, // SPL/KQL boxes now use .terminal-sd tokens
  // v108: the rawLog console pre moved into siem-alert-record (token-based
  // console-dark/zinc classes) — rawLog box now uses .terminal-sd
  'soc/training/scenario-workspace.tsx': 0,
  'soc/link-analysis/inspector.tsx': 0, // migrated to theme CSS tokens
  'soc/link-analysis/entity-rail.tsx': 1,
  'soc/interaction.tsx': 5, // canvas confetti (canvas 2D can't resolve var())
  'soc/dashboard-view.tsx': 0, // v222 P1-10: full chart/spark palette sweep — SEV_COLORS + sparks + trend areas all carry sd-*/sev-* tokens now
  'soc/vulns-view.tsx': 0, // v222 P1-10: trend/bar/severity palette all token-based
  'soc/detections-view.tsx': 0, // v222 P1-10: IOA open/confirmed areas carry cobalt/mint tokens
  'soc/career-view.tsx': 0, // radar now uses var(--chart-1)
  'soc/link-analysis/index.tsx': 0, // migrated to theme CSS tokens
  'soc/bits.tsx': 0, // ACCENT_INK now uses var(--cobalt) (theme-adaptive)
}

const HEX = /#[0-9a-fA-F]{6}\b/g

function walk(dir: string): string[] {
  const out: string[] = []
  for (const e of readdirSync(dir)) {
    const p = join(dir, e)
    if (statSync(p).isDirectory()) out.push(...walk(p))
    else if (/\.tsx?$/.test(e)) out.push(p)
  }
  return out
}

describe('v105 theme tokens — no hardcoded hex outside the allowlist', () => {
  const files = [...walk(join(ROOT, 'soc')), join(ROOT, 'ui', 'chart.tsx')]

  test('scan found the expected file set (sanity)', () => {
    expect(files.length).toBeGreaterThan(60)
  })

  for (const f of files) {
    const rel = f.slice(f.indexOf('components/') + 'components/'.length)
    const allowed = ALLOWED[rel] ?? 0
    test(`${rel} ≤ ${allowed} hex literals`, () => {
      const src = readFileSync(f, 'utf8')
      const n = (src.match(HEX) ?? []).length
      expect(n).toBeLessThanOrEqual(allowed)
      if (allowed > 0 && n < allowed) {
        // a fixed-identity surface shrank — good; the allowlist entry should
        // be updated. Fail to force the conscious edit (comment says why).
        throw new Error(
          `${rel}: ${n}/${allowed} hex literals — lower the ALLOWED entry in tests/theme-tokens.test.ts`,
        )
      }
    })
  }
})
