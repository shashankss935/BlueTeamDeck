// v198-REAPPLY — re-apply the guide-mode anchors that the sandbox recycle +
// forced checkout reverted to v88 state. Registry (anchors.ts) and the tutor
// route wiring (guideTargets: targetsForView) survived on disk; the
// data-soc-guide render attributes in the view files did not. This script
// re-applies them with exact-match assertions — it FAILS LOUDLY if the
// current file shape doesn't match, rather than silently editing nothing.
'use strict'
const fs = require('fs')

function edit(file, edits) {
  let src = fs.readFileSync(file, 'utf8')
  let applied = 0
  for (const [old, now] of edits) {
    if (src.includes(now)) { applied++; continue } // already applied
    if (!src.includes(old)) { console.error(`MISS ${file}: ${old.slice(0, 70).replace(/\n/g, '\\n')}`); continue }
    src = src.replace(old, now, 1)
    applied++
  }
  fs.writeFileSync(file, src)
  console.log(`${file}: ${applied}/${edits.length} applied`)
  if (applied !== edits.length) process.exitCode = 1
}

// ---- mail-view: 12 literal anchors + AUTH_ROWS helper ----
edit('src/components/soc/mail-view.tsx', [
  ['<div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">\n                {/* v33: bulk gateway bar */}',
   '<div data-soc-guide="mail.queue" className="max-h-[560px] space-y-2 overflow-y-auto pr-1">\n                {/* v33: bulk gateway bar */}'],
  ['<h2 className="text-[15px] font-bold text-zinc-100">{sel.subject}</h2>',
   '<h2 data-soc-guide="mail.subject" className="text-[15px] font-bold text-zinc-100">{sel.subject}</h2>'],
  ['<h3 className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Header authentication (RFC 7601)</h3>',
   '<h3 data-soc-guide="mail.spf-dkim-dmarc" className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Header authentication (RFC 7601)</h3>'],
  ['<button className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-700 hover:text-cyan-600 dark:text-cyan-300/80" onClick={() => setShowRaw((v) => !v)}>',
   '<button data-soc-guide="mail.headers" className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-700 hover:text-cyan-600 dark:text-cyan-300/80" onClick={() => setShowRaw((v) => !v)}>'],
  ['<h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><FileWarning className="h-3 w-3" /> Attachments — sandbox detonation</h3>',
   '<h3 data-soc-guide="mail.attachments" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><FileWarning className="h-3 w-3" /> Attachments — sandbox detonation</h3>'],
  ['<h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Link2 className="h-3 w-3" /> URLs — reputation</h3>',
   '<h3 data-soc-guide="mail.urls" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Link2 className="h-3 w-3" /> URLs — reputation</h3>'],
  ['<h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Users className="h-3 w-3" /> Recipients & campaign blast radius</h3>',
   '<h3 data-soc-guide="mail.recipients" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Users className="h-3 w-3" /> Recipients & campaign blast radius</h3>'],
  ['<h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Cpu className="h-3 w-3" /> Process tree (detonation timeline)</h3>',
   '<h3 data-soc-guide="malware.process-tree" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Cpu className="h-3 w-3" /> Process tree (detonation timeline)</h3>'],
  ['<h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Globe className="h-3 w-3" /> C2 & network indicators (sandbox traffic)</h3>',
   '<h3 data-soc-guide="malware.network" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Globe className="h-3 w-3" /> C2 & network indicators (sandbox traffic)</h3>'],
  ['<h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Dropped files & actions</h3>',
   '<h3 data-soc-guide="malware.file-metadata" className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Dropped files & actions</h3>'],
  ['<h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Persistence established</h3>',
   '<h3 data-soc-guide="malware.registry" className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Persistence established</h3>'],
  ['<span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Disposition</span>',
   '<span data-soc-guide="malware.verdict" className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Disposition</span>'],
])

// ---- incidents-view ----
edit('src/components/soc/incidents-view.tsx', [
  ['<div className="min-h-0 flex-1 overflow-y-auto">\n            {incidents.length ? (',
   '<div data-soc-guide="incidents.board" className="min-h-0 flex-1 overflow-y-auto">\n            {incidents.length ? ('],
  ['<div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Incident timeline</div>',
   '<div data-soc-guide="incidents.timeline" className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Incident timeline</div>'],
  ['<div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">\n                <MessageSquarePlus className="h-3.5 w-3.5" /> Add activity comment\n              </div>',
   '<div data-soc-guide="incidents.notes" className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">\n                <MessageSquarePlus className="h-3.5 w-3.5" /> Add activity comment\n              </div>'],
])

// ---- coldcase-view ----
edit('src/components/soc/coldcase-view.tsx', [
  ['<div className="stagger-children grid gap-3 md:grid-cols-2 xl:grid-cols-3">',
   '<div data-soc-guide="coldcase.shelf" className="stagger-children grid gap-3 md:grid-cols-2 xl:grid-cols-3">'],
  ['<span className="font-mono text-[9px] text-zinc-600">\n                  sealed {timeAgo(c.sealedAt)}',
   '<span data-soc-guide="coldcase.evidence" className="font-mono text-[9px] text-zinc-600">\n                  sealed {timeAgo(c.sealedAt)}'],
  ['<p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{c.reason}</p>',
   '<p data-soc-guide="coldcase.timeline" className="mt-1 text-[10px] leading-relaxed text-zinc-500">{c.reason}</p>'],
])

// ---- dashboard-view ----
edit('src/components/soc/dashboard-view.tsx', [
  ['<h3 className="min-w-0 truncate text-[11px] font-semibold tracking-wide text-zinc-100">Estate trends — metrics over time</h3>',
   '<h3 data-soc-guide="dash.metrics" className="min-w-0 truncate text-[11px] font-semibold tracking-wide text-zinc-100">Estate trends — metrics over time</h3>'],
  ['<h3 className="truncate text-[11px] font-semibold tracking-wide text-zinc-100">Severity mix</h3>',
   '<h3 data-soc-guide="dash.queue" className="truncate text-[11px] font-semibold tracking-wide text-zinc-100">Severity mix</h3>'],
])

// ---- home-view ----
edit('src/components/soc/home-view.tsx', [
  ['<h2 className="text-[13px] font-bold uppercase tracking-[0.14em] text-zinc-400">Start here</h2>',
   '<h2 data-soc-guide="home.continue" className="text-[13px] font-bold uppercase tracking-[0.14em] text-zinc-400">Start here</h2>'],
])

// ---- playbooks-view ----
edit('src/components/soc/playbooks-view.tsx', [
  ['        {/* library */}\n        <div className="space-y-2">',
   '        {/* library */}\n        <div data-soc-guide="playbooks.library" className="space-y-2">'],
  ['<ScrollArea className="max-h-[calc(100vh-560px)] pr-1">\n                <div className="space-y-1.5">\n                  {steps.map((s, i) => {',
   '<ScrollArea data-soc-guide="playbooks.steps" className="max-h-[calc(100vh-560px)] pr-1">\n                <div className="space-y-1.5">\n                  {steps.map((s, i) => {'],
])

// ---- terminal-view ----
edit('src/components/soc/terminal-view.tsx', [
  [`            spellCheck={false}
            autoComplete="off"
            aria-label="SIEM query input"
          />`,
   `            spellCheck={false}
            autoComplete="off"
            aria-label="SIEM query input"
          />
          {/* v198: the registered guide targets for the schema hint (the
              placeholder's verb list) and command history (ArrowUp recall) —
              the input strip owns both, so the spotlight lands here. */}
          <span data-soc-guide="siem.schema-hint" className="hidden" aria-hidden="true" />
          <span data-soc-guide="siem.history" className="hidden" aria-hidden="true" />`],
])

// ---- vulns-view ----
edit('src/components/soc/vulns-view.tsx', [
  ['<span className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400"><Crosshair className="h-3.5 w-3.5 shrink-0 text-zinc-500" /> CVSS 3.1 vector</span>',
   '<span data-soc-guide="vulns.cvss" className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400"><Crosshair className="h-3.5 w-3.5 shrink-0 text-zinc-500" /> CVSS 3.1 vector</span>'],
])

console.log('\nREAPPLY: done')
