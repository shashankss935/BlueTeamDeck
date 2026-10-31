'use client'

// ============================================================
// SOC Simulator — Vulnerability Management (CVSS+EPSS+KEV)
// ============================================================

import { useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { VULN_TEAMS } from '@/lib/soc/intel'
import { Panel } from './bits'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Bug, Flame, Gauge, Timer, Users, ShieldCheck, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Vuln } from '@/lib/soc/intel'

type Row = Vuln & { assignedTo?: string; statusOverride?: string; recommendedTeam: string }

function priorityScore(v: Row): number {
  let s = v.cvss * 3 + v.epss * 0.25
  if (v.kev) s += 30
  if (v.internetFacing) s += 15
  if (v.assetCriticality === 'Tier-0') s += 20
  if (v.assetCriticality === 'Tier-1') s += 10
  const overdue = v.ageDays - v.slaDays
  if (overdue > 0) s += Math.min(25, overdue)
  return Math.round(s)
}

function cvssClass(s: string): string {
  if (s === 'Critical') return 'bg-red-500/15 text-red-400 border-red-500/30'
  if (s === 'High') return 'bg-orange-500/15 text-orange-400 border-orange-500/30'
  if (s === 'Medium') return 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30'
  return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
}

function statusClass(s: string): string {
  switch (s) {
    case 'Open': return 'bg-red-500/15 text-red-400'
    case 'Assigned': return 'bg-teal-500/15 text-teal-400'
    case 'Remediating': return 'bg-yellow-500/15 text-yellow-400'
    case 'Patched': return 'bg-emerald-500/15 text-emerald-400'
    case 'Risk-Accepted': return 'bg-zinc-500/15 text-zinc-400'
    default: return 'bg-zinc-500/15 text-zinc-400'
  }
}

function VulnCard({ v }: { v: Row }) {
  const { act } = useSoc()
  const [team, setTeam] = useState(v.assignedTo ?? v.recommendedTeam)
  const [busy, setBusy] = useState(false)
  const status = v.statusOverride ?? v.status
  const overdue = v.ageDays > v.slaDays && status !== 'Patched'

  async function run(action: Record<string, unknown>) {
    if (busy) return
    setBusy(true)
    await act(action)
    setBusy(false)
  }

  return (
    <div className={cn('rounded-lg border p-3', overdue ? 'border-red-500/40 bg-red-500/5' : 'border-zinc-800 bg-zinc-900/50')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] font-bold text-zinc-400">{v.cve}</span>
        <Badge variant="outline" className={cn('border text-[9px] font-bold uppercase', cvssClass(v.severity))}>CVSS {v.cvss.toFixed(1)}</Badge>
        <span className="rounded bg-zinc-800 px-1.5 py-px font-mono text-[9px] font-bold text-fuchsia-300" title="Exploit Prediction Scoring System — probability of exploitation">EPSS {v.epss}%</span>
        {v.kev ? (
          <span className="rounded bg-red-500/20 px-1.5 py-px text-[9px] font-bold text-red-300" title="CISA Known Exploited Vulnerability — being exploited in the wild right now">KEV · exploited</span>
        ) : null}
        {v.internetFacing ? <span className="rounded bg-orange-500/15 px-1.5 py-px text-[9px] font-bold text-orange-300">internet-facing</span> : null}
        <span className="rounded bg-zinc-800 px-1.5 py-px text-[9px] font-bold text-zinc-400">{v.assetCriticality}</span>
        {overdue ? (
          <span className="ml-auto flex items-center gap-1 rounded bg-red-500/20 px-1.5 py-px text-[9px] font-bold text-red-300">
            <Timer className="h-2.5 w-2.5" /> SLA breached {v.ageDays - v.slaDays}d
          </span>
        ) : (
          <span className="ml-auto font-mono text-[9px] text-zinc-600">{v.ageDays}d / {v.slaDays}d SLA</span>
        )}
      </div>

      <div className="mt-1.5 text-xs font-semibold text-zinc-100">{v.title}</div>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[10px] text-zinc-500">
        <span className="font-mono text-zinc-400">{v.host}:{v.port}</span>
        <span className={cn('rounded px-1.5 py-px text-[9px] font-bold', statusClass(status))}>{status}</span>
        {v.assignedTo ? <span className="flex items-center gap-1"><Users className="h-2.5 w-2.5" />{v.assignedTo}</span> : null}
        <span className="ml-auto flex items-center gap-1 font-mono font-bold text-amber-300" title="Composite priority: CVSS + EPSS + KEV + exposure + asset tier + SLA breach">
          <Gauge className="h-3 w-3" /> P{priorityScore(v)}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">{v.description}</p>

      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-2">
        <Select value={team} onValueChange={setTeam} disabled={busy}>
          <SelectTrigger className="h-7 w-[170px] border-zinc-700 bg-zinc-900 text-[11px]">
            <SelectValue placeholder="Assign to…" />
          </SelectTrigger>
          <SelectContent className="border-zinc-700 bg-zinc-900">
            {VULN_TEAMS.map((t) => (
              <SelectItem key={t} value={t} className="text-[11px]">{t}{t === v.recommendedTeam ? ' ✓' : ''}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm" variant="outline" disabled={busy} onClick={() => void run({ type: 'vuln-assign', vulnId: v.id, team })}
          className="h-7 border-zinc-700 bg-zinc-900 text-[11px] hover:border-teal-500/50 hover:text-teal-300"
        >
          Assign
        </Button>
        <div className="ml-auto flex gap-1.5">
          {(['Remediating', 'Patched', 'Risk-Accepted'] as const).map((s) => (
            <Button
              key={s} size="sm" variant="outline" disabled={busy} onClick={() => void run({ type: 'vuln-status', vulnId: v.id, status: s })}
              className={cn(
                'h-7 border-zinc-700 bg-zinc-900 text-[10px]',
                s === 'Patched' && 'hover:border-emerald-500/50 hover:text-emerald-300',
                s === 'Risk-Accepted' && 'hover:border-zinc-400 hover:text-zinc-200',
                s === 'Remediating' && 'hover:border-yellow-500/50 hover:text-yellow-300',
              )}
            >
              {s}
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function VulnsView() {
  const { vulns, progress } = useSoc()
  const [sort, setSort] = useState<'priority' | 'cvss' | 'age' | 'epss'>('priority')

  const sorted = useMemo(() => {
    const arr = [...vulns]
    switch (sort) {
      case 'cvss': return arr.sort((a, b) => b.cvss - a.cvss)
      case 'age': return arr.sort((a, b) => b.ageDays - a.ageDays)
      case 'epss': return arr.sort((a, b) => b.epss - a.epss)
      default: return arr.sort((a, b) => priorityScore(b) - priorityScore(a))
    }
  }, [vulns, sort])

  const open = vulns.filter((v) => (v.statusOverride ?? v.status) !== 'Patched')
  const kev = open.filter((v) => v.kev)
  const breached = open.filter((v) => v.ageDays > v.slaDays)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Vulnerability Management</h1>
          <p className="text-xs text-zinc-500">CVSS says how bad the flaw is · EPSS says how likely it is to be exploited · KEV says it already is. Prioritize on reality.</p>
        </div>
        <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
          <SelectTrigger className="h-8 w-[170px] border-zinc-700 bg-zinc-900 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-zinc-700 bg-zinc-900">
            <SelectItem value="priority" className="text-xs">Sort: Priority score</SelectItem>
            <SelectItem value="cvss" className="text-xs">Sort: CVSS</SelectItem>
            <SelectItem value="epss" className="text-xs">Sort: EPSS</SelectItem>
            <SelectItem value="age" className="text-xs">Sort: Age</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="flex items-center justify-between"><span className="text-[11px] uppercase tracking-wider text-zinc-500">Open findings</span><Bug className="h-4 w-4 text-zinc-600" /></div>
          <div className="mt-1 font-mono text-2xl font-bold text-zinc-100">{open.length}<span className="text-sm text-zinc-600">/{vulns.length}</span></div>
        </div>
        <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-4">
          <div className="flex items-center justify-between"><span className="text-[11px] uppercase tracking-wider text-zinc-500">KEV (exploited)</span><Flame className="h-4 w-4 text-red-500/60" /></div>
          <div className="mt-1 font-mono text-2xl font-bold text-red-400">{kev.length}</div>
          <div className="text-[10px] text-zinc-600">patch today — attackers are already using these</div>
        </div>
        <div className="rounded-lg border border-orange-500/30 bg-orange-500/5 p-4">
          <div className="flex items-center justify-between"><span className="text-[11px] uppercase tracking-wider text-zinc-500">SLA breached</span><Timer className="h-4 w-4 text-orange-500/60" /></div>
          <div className="mt-1 font-mono text-2xl font-bold text-orange-400">{breached.length}</div>
          <div className="text-[10px] text-zinc-600">need escalation, not silence</div>
        </div>
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between"><span className="text-[11px] uppercase tracking-wider text-zinc-500">You resolved</span><ShieldCheck className="h-4 w-4 text-emerald-500/60" /></div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400">{vulns.filter((v) => v.statusOverride === 'Patched').length}</div>
          <div className="text-[10px] text-zinc-600">{progress ? `${progress.xp} XP earned overall` : ''}</div>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-teal-500/20 bg-teal-500/5 p-3 text-[11px] leading-relaxed text-zinc-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
        <div>
          <span className="font-semibold text-teal-300">How to work this queue:</span> assign each finding to the team that owns the asset (✓ marks the right owner for this environment), then drive status. The composite priority score is CVSS + EPSS + KEV + exposure + asset tier + SLA breach — the same model real programs use to survive "everything is critical".
        </div>
      </div>

      <Panel title="Findings queue">
        <ScrollArea className="max-h-[62vh] pr-1">
          <div className="space-y-2">
            {sorted.map((v) => <VulnCard key={v.id} v={v} />)}
          </div>
        </ScrollArea>
      </Panel>
    </div>
  )
}
