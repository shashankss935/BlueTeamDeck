import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildAlert, templateByKey } from '../src/lib/soc/shared/templates'

const REPO = join(import.meta.dir, '..')

describe('Alert Triage Learn | Guided | Solo | Review mode switcher fixes', () => {
  test('surrender XP exploit is closed across mode switch (reveal in Learn -> submit in Solo)', async () => {
    const store = await import('../src/lib/soc/store')
    const t = templateByKey('ben-eod-settlement-cr')!
    const a = buildAlert(t, {
      extIP: '203.0.113.77',
      intIP: '10.0.1.44',
      host: 'pay-switch-02',
      user: 'svc_coreswitch',
      domain: 'cdn-metrics-js.top',
      estate: 'bfsi',
    })
    store.ingestAlert(a as never)

    const rev = store.guideReveal(a.id, 'learn')
    expect(rev.ok).toBeTrue()

    const classified = await store.classifyAlert(a.id, 'Benign True Positive', 85, {
      mode: 'solo',
      discriminatingEvidence: 'the settlement file matches the executed payouts',
    })
    expect(classified.ok).toBeTrue()
    expect(classified.xpDelta).toBe(1)
    expect(classified.message).toContain('surrendered verdict: 0 verdict XP')

    const raw = store.getAlertRaw(a.id)
    expect(raw?.guideDebrief?.usage.surrendered).toBeTrue()
  })

  test('guideHint is idempotent for the same (stage, rung) and never double-charges XP', async () => {
    const store = await import('../src/lib/soc/store')
    const t = templateByKey('ben-eod-settlement-cr')!
    const a = buildAlert(t, {
      extIP: '203.0.113.88',
      intIP: '10.0.1.55',
      host: 'pay-switch-03',
      user: 'svc_coreswitch',
      domain: 'cdn-metrics-js.top',
      estate: 'bfsi',
    })
    store.ingestAlert(a as never)

    const first = store.guideHint(a.id, 3, 2, 'guided')
    expect(first.ok).toBeTrue()
    expect(first.xpDelta).toBe(-5)

    const second = store.guideHint(a.id, 3, 2, 'guided')
    expect(second.ok).toBeTrue()
    expect(second.xpDelta).toBe(0)
    expect(second.message).toContain('already unlocked')

    const raw = store.getAlertRaw(a.id)
    const stage3Rung2 = (raw?.guide?.hints ?? []).filter((h) => h.stage === 3 && h.rung === 2)
    expect(stage3Rung2.length).toBe(1)
  })

  test('setGuideMode validates modes and invalidates lastStateEtag before refresh', () => {
    const client = readFileSync(join(REPO, 'src/store/soc-client.ts'), 'utf8')
    const idx = client.indexOf('setGuideMode: (m) =>')
    expect(idx).toBeGreaterThan(-1)
    const slice = client.slice(idx, idx + 360)
    expect(slice).toContain("['learn', 'guided', 'solo', 'review'].includes(m)")
    expect(slice).toContain('lastStateEtag = null')
    expect(slice).toContain('void get().refresh()')
  })

  test('GuideModeSwitcher has radiogroup a11y, keyboard nav, distinct styles, bidirectional sync, and no hex colors', () => {
    const src = readFileSync(join(REPO, 'src/components/soc/guide-loop.tsx'), 'utf8')
    expect(src).toContain('role="radiogroup"')
    expect(src).toContain('role="radio"')
    expect(src).toContain('aria-checked={isActive}')
    expect(src).toContain('ArrowRight')
    expect(src).toContain('ArrowLeft')
    expect(src).toContain('Home')
    expect(src).toContain('End')
    expect(src).toContain('bg-sd-mint text-sd-on-mint')
    expect(src).toContain('bg-sd-cobalt text-sd-on-cobalt')
    expect(src).toContain('bg-sd-sevhigh-btn text-white')
    expect(src).toContain('bg-sd-ink text-sd-base')
    expect(src).toContain("act({ type: 'guided-mode', enabled: wantsTeaching })")
    expect(src).toContain("masterOff && (raw === 'learn' || raw === 'guided') ? 'solo' : raw")
    expect(src.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull()
  })

  test('GuideLoopPanel keys state per alert, guards hints/reveal/submit on server ok, hydrates unlocked hints, and cleans up Review/Solo', () => {
    const src = readFileSync(join(REPO, 'src/components/soc/guide-loop.tsx'), 'utf8')
    expect(src).toContain('<GuideLoopPanelInner key={alert.id} alert={alert} />')
    expect(src).toContain("if (mode === 'solo' || mode === 'review') return")
    expect(src).toContain('usage?.hints?.some((h) => h.stage === selStage && h.rung === rung)')
    expect(src).toContain('if (!res.ok)')
    expect(src).toContain('Open classified (')
    expect(src).toContain('Switch to Guided')
    expect(src).toContain("!(mode === 'review' && alert.classification) ? <EscalationSummaryBuilder alert={alert} /> : null")
    expect(src).toContain("Next open alert (Guided)")
  })

  test('ActionsPane gates verdict buttons and ProofBoardPanel on effective guided mode', () => {
    const tri = readFileSync(join(REPO, 'src/components/soc/triage-view.tsx'), 'utf8')
    expect(tri).toContain("const guided = (guideMode === 'learn' || guideMode === 'guided') && (progress?.guidedMode ?? true)")
    expect(tri).toContain("guideMode={guided ? (guideMode || 'guided') : (guideMode === 'review' ? 'review' : 'solo')}")
    expect(tri).toContain('(guided && !a.guide?.discriminatingEvidence)')
    expect(tri).toContain('<GuideModeSwitcher')
    expect(tri).toContain('<GuideLoopPanel alert={a} />')
  })
})
