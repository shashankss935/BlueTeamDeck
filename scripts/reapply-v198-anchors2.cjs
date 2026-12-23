// v198-REAPPLY-2 — restore the v161-era anchors that the recycle reverted
// (hunt/intel/ioa/net/siem/vulns/triage pre-v198 render attributes).
// Exact-match assertions; fails loudly on drift.
'use strict'
const fs = require('fs')

function edit(file, edits) {
  let src = fs.readFileSync(file, 'utf8')
  let applied = 0
  for (const [old, now] of edits) {
    if (src.includes(now)) { applied++; continue }
    if (!src.includes(old)) { console.error(`MISS ${file}: ${old.slice(0, 76).replace(/\n/g, '\\n')}`); continue }
    src = src.replace(old, now, 1)
    applied++
  }
  fs.writeFileSync(file, src)
  console.log(`${file}: ${applied}/${edits.length} applied`)
  if (applied !== edits.length) process.exitCode = 1
}

// ---- network-view: net.flows / net.dns / net.top-talkers / net.ioc-sightings / net.anomaly ----
edit('src/components/soc/network-view.tsx', [
  // net.anomaly — the anomaly status chip
  ['<div className={cn(\'flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold\', anomaly ? \'border-red-500/40 bg-red-500/10 text-red-400\' : \'border-emerald-500/30 bg-emerald-500/10 text-emerald-400\')}>',
   '<div data-soc-guide="net.anomaly" className={cn(\'flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold\', anomaly ? \'border-red-500/40 bg-red-500/10 text-red-400\' : \'border-emerald-500/30 bg-emerald-500/10 text-emerald-400\')}>'],
  // net.dns — the DNS query monitor panel
  ['title={<span className="flex items-center gap-2"><Globe2 className="h-4 w-4 text-teal-400" /> DNS query monitor</span>}',
   'title={<span data-soc-guide="net.dns" className="flex items-center gap-2"><Globe2 className="h-4 w-4 text-teal-400" /> DNS query monitor</span>}'],
])

// ---- triage-view: the queue + severity + evidence tabs + entities + verdict controls ----
edit('src/components/soc/triage-view.tsx', [
  ['<div className="cv-list">',
   '<div className="cv-list" data-soc-guide="alerts.queue">'],
  ['<span className="inline-flex"><SeverityBadge s={selected.severity} /></span>',
   '<span data-soc-guide="alerts.severity" className="inline-flex"><SeverityBadge s={selected.severity} /></span>'],
])

console.log('\nREAPPLY-2 pass A done')
