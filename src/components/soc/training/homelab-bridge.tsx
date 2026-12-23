// v110 — homelab bridge: "practice beyond the sim". After a graded run (or
// in the Scenario Lab), show the free self-hosted build that exercises the
// same skill for real — the one-skill-one-project pedagogy applied to the
// platform's scenario kinds. All content is original wording (community-
// standard homelab topics); ethics note is part of the contract.
'use client'

import { useState } from 'react'
import { HomeLabProject, projectsForScenario, coreHomeLab } from '@/lib/soc/shared/homelab'
import { cn } from '@/lib/utils'
import { Hammer, CheckCircle2, ChevronDown, ShieldAlert, Clock } from 'lucide-react'

const TIER_TONE: Record<HomeLabProject['tier'], string> = {
  L1: 'text-sd-mint-text',
  L2: 'text-sd-cobalt-text',
  L3: 'text-sd-cobalt-fixed-text',
}

export function HomeLabProjectCard({ p }: { p: HomeLabProject }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="g-well rounded-lg border border-sd-line">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left" aria-expanded={open}>
        <Hammer className="h-3.5 w-3.5 shrink-0 text-sd-sevhigh/80" />
        <span className="text-[12px] font-semibold text-sd-ink">{p.title}</span>
        <span className="rounded bg-sd-line px-1.5 py-0.5 text-[9px] font-bold text-sd-sec">{p.skill}</span>
        <span className={cn('font-mono text-[9px] font-bold', TIER_TONE[p.tier])}>{p.tier}</span>
        <span className="ml-auto flex items-center gap-1 font-mono text-[9px] text-sd-sec-mid">
          <Clock className="h-2.5 w-2.5" />~{p.estHours}h
          <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      {open ? (
        <div className="space-y-2 border-t border-sd-line/80 px-3 py-2.5">
          <div>
            <div className="mb-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">You need</div>
            <div className="flex flex-wrap gap-1">{p.needs.map((n, i) => <span key={i} className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{n}</span>)}</div>
          </div>
          <div>
            <div className="mb-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Build order</div>
            <ol className="list-decimal space-y-0.5 pl-4 text-[10px] leading-snug text-sd-sec">
              {p.steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          </div>
          <div className="rounded border border-sd-mint/20 bg-sd-mint/5 px-2 py-1.5 text-[10px] leading-snug text-sd-sec-strong">
            <CheckCircle2 className="mr-1 inline h-3 w-3 text-sd-mint" />
            <span className="font-bold text-sd-mint-text/90">Done when</span> {p.doneWhen}
          </div>
          <div className="text-[10px] italic leading-snug text-sd-sec-mid">
            Resume line: <span className="text-sd-sec">&ldquo;{p.resumeLine}&rdquo;</span>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** Report-card / lab-tab panel. In scenario mode it picks the builds that
 *  practice the same kind as the run just completed. */
export function HomeLabBridge({ scenarioKey, title }: { scenarioKey?: string; title?: string }) {
  const projects = scenarioKey ? projectsForScenario(scenarioKey, title ?? '') : coreHomeLab()
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
          <Hammer className="mr-1 inline h-3 w-3" />Practice beyond the sim — one skill, one homelab build
        </span>
        <span className="rounded bg-sd-line/80 px-1.5 py-0.5 text-[9px] text-sd-sec-mid">free · self-hosted · your hardware</span>
      </div>
      <p className="text-[10px] leading-snug text-sd-sec-mid">
        The sim grades decisions; these builds make the muscle real. Each one mirrors a skill this scenario exercised.
      </p>
      <div className="space-y-1.5">
        {projects.map((p) => <HomeLabProjectCard key={p.id} p={p} />)}
      </div>
      <p className="flex items-start gap-1.5 rounded border border-sd-sevhigh-btn-yellow/25 bg-sd-sevhigh-btn-yellow/5 px-2.5 py-1.5 text-[10px] leading-snug text-sd-sevhigh-text/80">
        <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
        Only test systems you own or have written permission to test. Keep attacker tooling and targets on isolated lab networks.
      </p>
    </div>
  )
}
