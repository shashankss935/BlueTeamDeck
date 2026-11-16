// v77 crash repro part 2: render ScenarioWorkspace with the live instance.
import { renderToString } from 'react-dom/server'
import React from 'react'

const res = await fetch('http://localhost:3000/api/soc/training?view=state')
const state = await res.json()
const inst = state?.instance
if (!inst) { console.log('no active instance'); process.exit(0) }
console.log('instance:', inst.scenarioKey, '| decisions:', inst.decisions.length, '| level:', inst.selection?.level)

// client component — but its render body is plain React; simulate with the
// store stubbed out (useSoc is the only hook dependency)
const { ScenarioWorkspace } = await import('../src/components/soc/training/scenario-workspace')
try {
  const html = renderToString(
    React.createElement(ScenarioWorkspace, {
      instance: inst,
      onAbandon: () => {},
      onBack: () => {},
    }),
  )
  console.log('workspace SSR OK —', html.length, 'chars')
} catch (e) {
  console.error('WORKSPACE RENDER FAILED:')
  console.error((e as Error).stack?.split('\n').slice(0, 8).join('\n'))
}
