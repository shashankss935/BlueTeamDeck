// ============================================================
// v200 — Guide Mode, the platform-wide teaching layer.
//
// The upgrade request: guide mode must teach every module of the
// project (how it works + how to investigate an alert / a cold
// case / mail / malware / a hunt / …) when ON, and render NOTHING
// anywhere when OFF — with a visible master ON/OFF switch.
//
// These tests pin the architecture that delivers that contract
// (house style: source-pinning like the v194/v196/v199 suites).
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

describe('v200: the guide curriculum covers every module of the project', () => {
  const cur = read('src/lib/soc/guide-curriculum.ts')

  // every SocView the shell can render (mirror of soc-client.ts union)
  const views = [
    'triage', 'coldcase', 'mail', 'hunt', 'detections', 'intel', 'incidents',
    'dashboard', 'network', 'vulns', 'home', 'playbooks', 'terminal', 'aar',
    'frameworks', 'training', 'academy', 'interview', 'career', 'admin', 'investigations',
  ]
  test('GUIDES is a Record<SocView, GuideCurriculum> — exhaustive over all 21 view ids', () => {
    expect(cur).toContain('export const GUIDES: Record<SocView, GuideCurriculum> = {')
    for (const v of views) expect(cur).toContain(`  ${v}:`)
  })

  test('every module teaches BOTH halves: how it works + how to investigate (steps)', () => {
    // works: string + steps: GuideStep[] are the two mandatory teaching halves
    const worksMatches = cur.match(/works: '/g) ?? []
    const stepsMatches = cur.match(/steps: \[/g) ?? []
    expect(worksMatches.length).toBeGreaterThanOrEqual(views.length - 1) // investigations redirects (no steps)
    expect(stepsMatches.length).toBeGreaterThanOrEqual(views.length - 2) // investigations + admin-light edge tolerated
  })

  test('steps carry the teach-shape: where / why / normal-vs-suspicious / micro-check', () => {
    for (const field of ['where:', 'why:', 'normalVs:', 'microCheck:', 'anchor:']) {
      expect(cur).toContain(field)
    }
    // spotlight anchors resolve against the real data-soc-guide hooks
    const anchors = [...cur.matchAll(/anchor: '([^']+)'/g)].map((m) => m[1])
    expect(anchors.length).toBeGreaterThan(15)
    for (const a of anchors) expect(a).toMatch(/^(alerts|mail|malware|hunt|ioa|intel|incidents|coldcase|net|vulns|playbooks|siem|sigma|training|dash|home)\./)
  })

  test('the three modules the request names by hand are taught in depth (alert / cold case / mail)', () => {
    expect(cur).toContain("title: 'Alert Triage'")
    expect(cur.match(/title: '1 · |title: 'Own & read/g)).toBeTruthy()
    expect(cur).toContain("title: 'Cold Cases'")
    expect(cur).toContain("title: 'Mail & Malware'")
    // mail method walks authentication → headers → attachments → urls
    expect(cur).toContain('mail.spf-dkim-dmarc')
    expect(cur).toContain('mail.headers')
    expect(cur).toContain('mail.attachments')
    expect(cur).toContain('mail.urls')
  })
})

describe('v200: the overlay renders ON and vanishes OFF', () => {
  const ov = read('src/components/soc/guide-overlay.tsx')

  test('master switch is a real labeled switch bound to the persisted flag', () => {
    expect(ov).toContain("export function GuidePin()")
    expect(ov).toContain("type: 'guided-mode', enabled:")
    expect(ov).toContain("progress?.guidedMode ?? true")
    expect(ov).toContain("aria-label={guided ? 'Turn guide mode off (exam conditions)'")
    expect(ov).toContain("data-testid=\"guide-mode-switch\"")
  })

  test('the overlay and hint BOTH early-return on guide mode OFF (exam conditions)', () => {
    expect(ov).toMatch(/if \(!guided[^)]*\) return null/)          // GuideOverlay
    expect(ov).toMatch(/if \(!\(progress\?\.guidedMode \?\? true\)\) return null/) // GuideHint
  })

  test('the overlay teaches from the curriculum (works + mechanics + walkthrough)', () => {
    expect(ov).toContain("How this module works")
    expect(ov).toContain("How to investigate here")
    expect(ov).toContain('cur.works')
    expect(ov).toContain('cur.mechanics')
    expect(ov).toContain('cur.steps')
    expect(ov).toContain("Take me there")
    expect(ov).toContain("data-soc-guide=\"${anchor}\"")  // hmm — template literal source
  })

  test('turning the master switch ON re-opens a dismissed guide (ON always means visible)', () => {
    expect(ov).toContain("export function reopenGuide")
    expect(ov).toContain('cr-soc-guide-reopen')
    expect(ov).toContain('if (v) reopenGuide(view)')
  })
})

describe('v200: the shell mounts the teaching layer on every module', () => {
  const app = read('src/components/soc/soc-app.tsx')

  test('the header carries the master Guide mode switch', () => {
    // v211: the teaching layer is code-split — the three guide components
    // load via dynamic() from the same module, reopenGuide lazily
    expect(app).toContain("import('./guide-overlay').then((m) => ({ default: m.GuidePin }))")
    expect(app).toContain("import('./guide-overlay').then((m) => ({ default: m.GuideOverlay }))")
    expect(app).toContain("import('./guide-overlay').then((m) => m.reopenGuide(view))")
    expect(app).toContain('<GuidePin />')
  })

  test('every view render is wrapped by the overlay + hint (self-gating)', () => {
    expect(app).toContain('<GuideOverlay view={view} />')
    expect(app).toContain('<GuideHint view={view} />')
  })

  test('the ⌘K palette exposes guide controls (toggle + reopen)', () => {
    expect(app).toContain("'act-guide-toggle'")
    expect(app).toContain("'act-guide-reopen'")
  })
})

describe('v200: Alert Triage teaches investigation properly (the named gap)', () => {
  const tri = read('src/components/soc/triage-view.tsx')

  test('v215 B2: the guide loop (8-stage, 4-mode) is mounted in Triage', () => {
    // the per-alert loop panel + the global mode switcher replace the
    // v200 gated coach; the coach component stays as the checklist skin
    expect(tri).toContain("import { GuideLoopPanel, GuideModeSwitcher } from './guide-loop'")
    expect(tri).toContain('<GuideModeSwitcher />')
    expect(tri).toContain('<GuideLoopPanel alert={a} />')
  })

  test('the coach itself teaches where/why/normal-vs-suspicious with spotlight jumps', () => {
    const coach = read('src/components/soc/investigation-coach.tsx')
    expect(coach).toContain('INVESTIGATION_STEPS')
    expect(coach).toContain('Take me there')
    expect(coach).toContain("data-soc-guide=\"${step.anchor}\"")
    expect(coach).toContain('Normal:')
    expect(coach).toContain('Suspicious:')
    expect(coach).toContain('Micro-check:')
  })
})

describe('v200: the spotlight CSS the "Take me there" buttons rely on exists', () => {
  test('globals.css defines .coach-spotlight', () => {
    const css = read('src/app/globals.css')
    expect(css).toContain('.coach-spotlight {')
  })
})
