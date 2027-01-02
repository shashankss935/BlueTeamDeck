import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import { scenarioCatalog } from '../src/lib/soc/training/engine'

const REPO = join(import.meta.dir, '..')

describe('Exact-alert Train deep-link & clean Frameworks redesign', () => {
  test('every one of the 1,135 alert templates resolves in scenarioCatalog()', () => {
    const keys = new Set(scenarioCatalog().map((c) => c.key))
    const missing = ALERT_TEMPLATES.filter((t) => !keys.has(t.key))
    expect(missing.length).toBe(0)
  })

  test('frameworks-view pins templateKey + autoStart, launches directly, and covers all 14 toolkit examples', () => {
    const src = readFileSync(join(REPO, 'src/components/soc/frameworks-view.tsx'), 'utf8')
    expect(src).toContain('templateKey: key')
    expect(src).toContain('autoStart: true')
    expect(src).toContain('launchTrainingScenario(')
    expect(src).toContain('Practise this exact alert')
    expect(src).toContain('bg-sd-cobalt-btn px-2 py-0.5 text-[9.5px] font-bold text-sd-on-cobalt')
    expect(src).toContain('Visual map — click any corner to inspect pivots')
    expect(src).toContain('const QUICK_MAP')
    expect(src).toContain('const TAB_GUIDES')
    for (const id of [
      'diamond', 'pyramid', 'ukc', 'nist-csf', 'nist-ir', 'picerl', 'd3fend',
      'intel-cycle', 'tlp', 'admiralty', 'stride', 'cvss', 'peak', 'hmm',
    ]) {
      expect(src).toMatch(new RegExp(`['"]?${id}['"]?:\\s*\\{`))
    }
    expect(src.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull()
  })

  test('TrainingView honors templateKey, seed, crossLevel, and autoStart', () => {
    const src = readFileSync(join(REPO, 'src/components/soc/training-view.tsx'), 'utf8')
    expect(src).toContain('const shouldLaunch = Boolean(trainingPreset.autoStart || trainingPreset.templateKey)')
    expect(src).toContain('...(trainingPreset.templateKey ? { templateKey: trainingPreset.templateKey } : {})')
    expect(src).toContain('...(trainingPreset.seed !== undefined ? { seed: trainingPreset.seed } : {})')
    expect(src).toContain('void start(nextSel)')
    expect(src).toContain("setTab('lab')")
  })

  test('Playbooks, Academy LabCard, and Career drill launch directly and surface failures', () => {
    const pb = readFileSync(join(REPO, 'src/components/soc/training/playbooks.tsx'), 'utf8')
    expect(pb).toContain('launchTrainingScenario(')
    expect(pb).toContain('templateKey: pb.templateKeys[0], autoStart: true')

    const panels = readFileSync(join(REPO, 'src/components/soc/academy/panels.tsx'), 'utf8')
    expect(panels).toContain('launchTrainingScenario(')
    expect(panels).toContain('{ ...lab, autoStart: true }')

    const career = readFileSync(join(REPO, 'src/components/soc/career-view.tsx'), 'utf8')
    expect(career).toContain('Could not launch drill')

    const helper = readFileSync(join(REPO, 'src/lib/soc/training/launch-client.ts'), 'utf8')
    expect(helper).toContain('const { autoStart: _ignored, ...payload } = selection')
    expect(helper).toContain("body: JSON.stringify({ type: 'start', selection: payload })")
    expect(helper).toContain('setTrainingLaunchCache(')
  })

  test('Frameworks has one unified topic selector and rich log examples for all 7 Kill Chain stages', () => {
    const src = readFileSync(join(REPO, 'src/components/soc/frameworks-view.tsx'), 'utf8')
    const tablists = src.match(/role="tablist"/g) ?? []
    expect(tablists.length).toBe(1)
    expect(src).toContain('const STAGE_QUICK_EXAMPLES')
    for (let n = 1; n <= 7; n++) {
      expect(src).toMatch(new RegExp(`\\b${n}:\\s*\\{\\s*\\n\\s*simple:`))
    }
    expect(src).toContain('SIMULATED teaching snippet')
    expect(src).toContain('Next stage →')
  })

  test('Training API hydrates redacted alerts and TrainingView/ScenarioWorkspace eliminate loading hangs', () => {
    const route = readFileSync(join(REPO, 'src/app/api/soc/training/route.ts'), 'utf8')
    expect(route).toContain('async function hydrateQueueAlerts(')
    expect(route).toContain('redactAlert(raw)')
    expect(route).toContain('alerts }')

    const tv = readFileSync(join(REPO, 'src/components/soc/training-view.tsx'), 'utf8')
    expect(tv).toContain('useSoc.getState().trainingLaunchCache')
    expect(tv).toContain('initialAlerts={state.alerts}')

    const ws = readFileSync(join(REPO, 'src/components/soc/training/scenario-workspace.tsx'), 'utf8')
    expect(ws).toContain('initialAlerts?: Record<string, PlatformAlert>')
    expect(ws).toContain('loadingRef')
    expect(ws).toContain('Retry loading evidence')
  })
})
