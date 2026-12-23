'use client'

// v122 — the per-screen density tier switch. One control in the shell, but
// the mode is remembered PER SCREEN (triage can run compact while Academy
// stays comfortable): the SocApp root carries data-density for the active
// view and globals.css tightens the data-dense surfaces (queue rows, table
// cells, list rhythm) when it reads "compact".

import { Rows3, Rows4 } from 'lucide-react'
import { useSoc } from '@/store/soc-client'

export function DensityToggle() {
  const view = useSoc((s) => s.view)
  const density = useSoc((s) => s.density)
  const setDensity = useSoc((s) => s.setDensity)
  const compact = density[view] === 'compact'
  return (
    <button
      data-testid="density-toggle"
      onClick={() => setDensity(view, compact ? 'comfort' : 'compact')}
      title={compact ? `Compact rows on this screen (${view}) — click for comfortable spacing` : `Comfortable spacing on this screen (${view}) — click for compact rows`}
      aria-pressed={compact}
      className="grid h-9 w-9 place-items-center rounded-md border border-sd-line-soft/60 bg-sd-surface/60 text-sd-sec transition-colors hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
    >
      {compact ? <Rows4 className="h-3.5 w-3.5" /> : <Rows3 className="h-3.5 w-3.5" />}
    </button>
  )
}
