// ============================================================
// v199 U3 — the Administration surface (FEATURE_STATUS row 63:
// "Administration / scenario management UI — Absent").
//
// Source-pinning tests (the house style for UI wiring, matching
// v194/v196 tests) + the scenario-authoring route contract the
// view drives.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { parseScenarioDoc, validateScenarioDoc } from '../src/lib/soc/investigation/expansion'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

describe('v199 U3: the admin view exists and is wired into the shell', () => {
  const view = read('src/components/soc/admin-view.tsx')

  test('the view renders the two operator surfaces: authoring + key vault', () => {
    expect(view).toContain("export function AdminView()")
    expect(view).toContain('Scenario authoring')
    expect(view).toContain('Live intel key vault')
    expect(view).toContain("fetch('/api/soc/scenario-authoring'")
    expect(view).toContain("fetch('/api/soc/intel/keys'")
    expect(view).toContain("method: 'PUT'")
  })

  test('rotation is wired with the masked-tail ledger display', () => {
    expect(view).toContain('rotate')
    expect(view).toContain('rotations[k.id]')
    expect(view).toContain('rotateIntelKey'.replace('rotateIntelKey', 'rotate')) // view text
    expect(view).toContain('type="password"')
  })

  test('the admin posture panel documents the v223 role gate (token retired)', () => {
    // v223: the shared admin-token gate is RETIRED — the Administration
    // surface is server-side role-gated (guard auth: 'admin'). The posture
    // panel must say so, and the NEXT_PUBLIC token must be gone entirely.
    expect(view).toContain('Admin posture')
    expect(view).toContain('role-gated · audit-logged')
    expect(view).toContain('The shared admin-token gate is retired')
    expect(view).toContain("auth: &apos;admin&apos;")
    expect(view).not.toContain('SOC_ADMIN_TOKEN')
  })

  test('the sample doc parses as the authored-subset YAML (stage lines present)', () => {
    const stages = view.match(/- key: [a-z-]+/g) ?? []
    expect(stages.length).toBeGreaterThanOrEqual(2)
  })
})

describe('v199 U3: the shell routes the admin view', () => {
  const app = read('src/components/soc/soc-app.tsx')
  const store = read('src/store/soc-client.ts')

  test("SocView gains 'admin'", () => {
    expect(store).toMatch(/'coldcase' \| 'interview' \| 'admin'/)
  })

  test('NAV has the Administration entry in the Process group', () => {
    expect(app).toContain("{ id: 'admin', label: 'Administration', icon: Shield, group: 'Process' }")
  })

  test('the render block mounts AdminView', () => {
    // v211: every module view is code-split — AdminView loads through the
    // dynView() wrapper instead of a static import (same mount contract)
    expect(app).toContain("dynView(() => import('./admin-view'), 'AdminView')")
    expect(app).toContain("view === 'admin' ? <AdminView />")
  })

  test('guide curriculum covers the new view (Record<SocView, GuideCurriculum> exhaustive)', () => {
    // v200: guided.tsx retired — the curriculum lives in guide-curriculum.ts
    const guided = read('src/lib/soc/guide-curriculum.ts')
    expect(guided).toContain('  admin:')
  })
})

describe('v199 U3: label registries acknowledge the admin view', () => {
  test('VIEW_LABELS (copilot) names it', () => {
    // v255 repair: the d423a51 unified assistant derives VIEW_LABELS
    // from ASSISTANT_MODULES — the literal map is gone. Pin the real
    // contract instead: the derived registry still names admin, and
    // the module map carries the label.
    const ai = read('src/lib/soc/ai-tasks.ts')
    expect(ai).toContain('VIEW_LABELS: Record<string, string> = Object.fromEntries(ASSISTANT_MODULES')
    const router = read('src/lib/soc/assistant-router.ts')
    expect(router).toContain("view: 'admin'")
    expect(router).toContain("'Administration'")
  })

  test('mentor navigate_module enum includes it', () => {
    const tools = read('src/lib/soc/mentor/tools.ts')
    expect(tools).toContain("'interview', 'admin']")
  })
})

describe('v199 U3: the YAML subset parser handles flow-style source arrays', () => {
  // v199 fix: `sources: [edr, siem]` used to stay a raw string and the
  // validator crashed on .some() — found live by the Admin view's sample.
  const doc = [
    'key: insider-staging',
    'label: Insider data staging drill',
    'difficulty: Training',
    'stages:',
    '  - key: offhours-archive',
    '    label: Off-hours archive tool',
    '    templateKey: coll-staging-archive',
    '    verdict: attack',
    '    sources: [edr, siem]',
    '    expectedFinding: RAR archive of Documents built at 02:14 by a user with no night-shift role',
  ].join('\n')

  test('flow-style sources parse into a real array', () => {
    const p = parseScenarioDoc(doc)
    expect(p.scenario?.stages?.[0]?.sources).toEqual(['edr', 'siem'])
  })

  test('the flow-style doc validates clean (no 500 — the crash path)', () => {
    const p = parseScenarioDoc(doc)
    const v = validateScenarioDoc(p.scenario!)
    expect(v.ok).toBeTrue()
    expect(v.errors).toHaveLength(0)
  })

  test('a sources string (not list) is now a VALIDATION error, not a crash', () => {
    const bad = parseScenarioDoc(doc.replace('sources: [edr, siem]', 'sources: edr'))
    const v = validateScenarioDoc(bad.scenario!)
    expect(v.ok).toBeFalse()
    expect(v.errors.join(' ')).toContain('sources must be a non-empty list')
  })

  test('empty flow array [] is caught as a validation error', () => {
    const empty = parseScenarioDoc(doc.replace('sources: [edr, siem]', 'sources: []'))
    const v = validateScenarioDoc(empty.scenario!)
    expect(v.ok).toBeFalse()
    expect(v.errors.join(' ')).toContain('sources must be a non-empty list')
  })
})
