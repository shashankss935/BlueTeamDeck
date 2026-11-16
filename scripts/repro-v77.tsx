// v77 crash repro: render CorpContextTab exactly as the workspace does,
// with a real live payload from the running server.
import { renderToString } from 'react-dom/server'
import React from 'react'

// grab a real alert payload
const res = await fetch('http://localhost:3000/api/soc/training?view=state')
const state = await res.json()
const qid = state?.instance?.queue?.[0]?.alertId
console.log('active scenario:', state?.instance?.scenarioKey, '| primary queue alert:', qid)
if (!qid) { console.log('no active scenario — aborting'); process.exit(0) }
const ares = await fetch(`http://localhost:3000/api/soc/alert/${qid}`)
const alert = await ares.json()
const corp = alert?.evidence?.corp
console.log('corp present:', !!corp)
if (corp) {
  console.log('hr:', JSON.stringify(corp.hr).slice(0, 140))
  console.log('asset:', JSON.stringify(corp.asset).slice(0, 140))
  console.log('priors:', corp.priors.length, '| changes:', corp.changes.length)
}

// now render the exact component from source via tsx transpile
const { CorpContextTab } = await import('../src/components/soc/triage-tabs')
for (const level of ['L1', 'L2', 'L3'] as const) {
  try {
    const html = renderToString(
      React.createElement(CorpContextTab, { a: alert, level }),
    )
    console.log(`L${level.slice(1)} render OK — ${html.length} chars`)
  } catch (e) {
    console.error(`RENDER FAILED at ${level}:`, (e as Error).stack?.split('\n').slice(0, 5).join('\n'))
  }
}
