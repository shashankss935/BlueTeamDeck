'use client'

// ============================================================
// SOC Simulator — Playbooks (interactive + amendable runbooks)
// ============================================================

import { useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { PLAYBOOKS } from '@/lib/soc/playbooks'
import { Panel, EmptyState, SeverityBadge } from './bits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import {
  BookOpen, CheckCircle2, Circle, Plus, Trash2, Pen, ListChecks, Lightbulb,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const ICONS: Record<string, string> = {
  key: 'Credential attack', bug: 'Malware', mail: 'Phishing', lock: 'Ransomware',
  radio: 'C2', 'user-x': 'Insider', cloud: 'Cloud', zap: 'DDoS',
}

export function PlaybooksView() {
  const { playbooks, act } = useSoc()
  const [selected, setSelected] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState(false)

  const pb = PLAYBOOKS.find((p) => p.id === selected) ?? null
  const live = playbooks.find((p) => p.id === selected) ?? null
  const doneIds = live ? playbooks.find((x) => x.id === selected) : null

  // completed steps come from server state? — we track via playbookStepState server-side; simplest: derive from... 
  // The server exposes playbooks with steps; completion state is tracked via act responses.
  // We keep a local mirror of completed steps per playbook id.
  const [completed, setCompleted] = useState<Record<string, string[]>>({})
  const steps = live?.steps ?? []
  const doneList = completed[selected ?? ''] ?? []
  const pct = steps.length ? (doneList.filter((id) => steps.some((s) => s.id === id)).length / steps.length) * 100 : 0

  async function run(action: Record<string, unknown>) {
    if (busy) return
    setBusy(true)
    const res = await act(action)
    if (res?.ok && action.type === 'playbook-step' && selected) {
      setCompleted((c) => ({ ...c, [selected]: [...(c[selected] ?? []), action.stepId as string] }))
    }
    setBusy(false)
  }

  async function addStep() {
    if (!selected || !title.trim() || !desc.trim()) return
    await run({ type: 'playbook-add-step', playbookId: selected, title: title.trim(), description: desc.trim() })
    setTitle(''); setDesc(''); setOpen(false)
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-zinc-100">Playbooks & Process</h1>
        <p className="text-xs text-zinc-500">
          Execute runbooks step-by-step to build muscle memory, and amend them with your own steps — the &quot;create and amend playbooks to streamline SOC performance&quot; loop in action.
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* library */}
        <div className="max-h-[calc(100vh-230px)] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40">
          {PLAYBOOKS.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelected(p.id)}
              className={cn(
                'w-full border-b border-zinc-800/70 border-l-2 px-3 py-3 text-left transition-colors',
                selected === p.id ? 'border-l-amber-400 bg-zinc-800/60' : 'border-l-transparent hover:bg-zinc-800/30',
              )}
            >
              <div className="flex items-center gap-2">
                <BookOpen className="h-3.5 w-3.5 text-amber-400/80" />
                <span className="text-xs font-semibold text-zinc-200">{p.title}</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <SeverityBadge s={p.severity} />
                <span className="text-[9px] text-zinc-600">{ICONS[p.icon] ?? p.icon}</span>
                <span className="ml-auto text-[9px] text-zinc-600">{p.steps.length} steps</span>
              </div>
            </button>
          ))}
        </div>

        {/* detail */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
          {!pb || !live ? (
            <EmptyState icon={<BookOpen className="h-10 w-10" />} title="Select a playbook" hint="Run it against a matching live alert in the triage queue — check off steps as you would execute them." />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-zinc-100">{pb.title}</h2>
                  <p className="mt-0.5 text-xs text-zinc-500">{pb.description}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {pb.appliesTo.map((a) => <Badge key={a} variant="outline" className="border-zinc-700 text-[9px] text-zinc-400">applies to: {a}</Badge>)}
                  </div>
                </div>
                <Dialog open={open} onOpenChange={setOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="h-8 gap-1.5 bg-amber-500 text-xs font-bold text-black hover:bg-amber-400">
                      <Pen className="h-3.5 w-3.5" /> Amend playbook
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="border-zinc-800 bg-zinc-900 sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle className="text-sm text-zinc-100">Add a step to “{pb.title}”</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 pt-1">
                      <div>
                        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Step title</div>
                        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Verify EDR agent health before trusting 'no findings'" className="border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-700" />
                      </div>
                      <div>
                        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">What to do and why</div>
                        <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} placeholder="Describe the action, the evidence it produces, and when to skip it…" className="border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-700" />
                      </div>
                      <div className="flex items-start gap-2 rounded border border-teal-500/20 bg-teal-500/5 p-2 text-[10px] leading-relaxed text-zinc-500">
                        <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-teal-400" />
                        Amended steps persist in the database and are marked as yours — exactly how real SOC runbooks evolve after incidents.
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs" onClick={() => setOpen(false)}>Cancel</Button>
                        <Button size="sm" disabled={!title.trim() || !desc.trim()} className="h-8 bg-amber-500 text-xs font-bold text-black hover:bg-amber-400" onClick={() => void addStep()}>Add step (+10 XP)</Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-500">
                  <span className="flex items-center gap-1"><ListChecks className="h-3 w-3" /> Run progress</span>
                  <span className="font-mono">{doneList.filter((id) => steps.some((s) => s.id === id)).length}/{steps.length}</span>
                </div>
                <Progress value={pct} className="h-1.5 bg-zinc-800" />
              </div>

              <ScrollArea className="max-h-[calc(100vh-430px)] pr-1">
                <div className="space-y-1.5">
                  {steps.map((s, i) => {
                    const done = doneList.includes(s.id)
                    return (
                      <div key={s.id} className={cn('flex gap-3 rounded-lg border p-3 transition-colors', done ? 'border-emerald-500/25 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/50')}>
                        <button
                          onClick={() => !done && void run({ type: 'playbook-step', playbookId: pb.id, stepId: s.id })}
                          disabled={done || busy}
                          className="mt-0.5 shrink-0"
                          aria-label={done ? 'Step complete' : 'Mark step complete'}
                        >
                          {done ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Circle className="h-4 w-4 text-zinc-600 hover:text-amber-400" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-amber-400/80">{String(i + 1).padStart(2, '0')}</span>
                            <span className={cn('text-xs font-semibold', done ? 'text-zinc-500' : 'text-zinc-200')}>{s.title}</span>
                            {s.amended ? (
                              <Badge variant="outline" className="border-teal-500/40 text-[8px] uppercase text-teal-300">amended</Badge>
                            ) : null}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{s.description}</div>
                        </div>
                        {s.amended ? (
                          <button
                            onClick={() => void run({ type: 'playbook-remove-step', stepId: s.id })}
                            className="mt-0.5 shrink-0 text-zinc-700 transition-colors hover:text-red-400"
                            title="Remove custom step"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>

              <div className="flex items-start gap-2 border-t border-zinc-800 pt-3 text-[10px] leading-relaxed text-zinc-600">
                <Plus className="mt-0.5 h-3 w-3 shrink-0" />
                Complete every step to earn the run bonus. Steps you add are saved permanently — build your personal runbook library as you learn.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
