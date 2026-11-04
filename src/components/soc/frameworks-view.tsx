'use client'

// ============================================================
// CyberRange SOC — Framework Library
// A whole-model learning surface for the two frameworks every
// SOC analyst is expected to speak fluently:
//   • Cyber Kill Chain — the 7-stage attack progression model,
//     with the CRIMSON TOLL classification exercise.
//   • MITRE ATT&CK — the Enterprise tactics & techniques matrix,
//     cross-linked to the alert templates this platform runs.
//   • Compare & Use — how the models relate and how each analyst
//     tier (L1/L2/L3) applies them on shift.
// ============================================================

import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { useSoc } from '@/store/soc-client'
import { KILL_CHAIN_STAGES, CRIMSON_TOLL } from '@/lib/soc/kill-chain'
import {
  ATTACK_TACTICS, ATTACK_TECHNIQUES, KILL_CHAIN_BRIDGE, FRAMEWORK_COMPARE, TIER_USAGE,
  techniquesForTactic, type AttackTechnique,
} from '@/lib/soc/frameworks'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { TRAINING_CATEGORIES, difficultySpec, lengthSpec, modeSpec } from '@/lib/soc/training/types'
import { levelsForKey } from '@/lib/soc/shared/level-fit'
import type { AnalystLevel, TrainingSelection } from '@/lib/soc/training/types'
import {
  Milestone, Network, Search, ChevronDown, Check, Target, Layers, Route, ShieldAlert,
  Sparkles, BookOpen, Table2, Play,
} from 'lucide-react'

/* ---------------- small building blocks ---------------- */

const TAGS: Record<string, string> = {
  supported: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  suspected: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  'not-observed': 'bg-zinc-500/15 text-zinc-300 border-zinc-500/40',
  'not-applicable': 'bg-sky-500/15 text-sky-300 border-sky-500/40',
}

const TIER_TONE: Record<AnalystLevel, string> = {
  L1: 'text-teal-300 border-teal-500/40 bg-teal-500/5',
  L2: 'text-amber-300 border-amber-500/40 bg-amber-500/5',
  L3: 'text-fuchsia-300 border-fuchsia-500/40 bg-fuchsia-500/5',
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold', className ?? 'border-zinc-800 bg-zinc-900/80 text-zinc-400')}>{children}</span>
}

function Block({ title, items, tone }: { title: string; items: string[]; tone?: string }) {
  if (!items.length) return null
  return (
    <div>
      <div className={cn('mb-1 text-[10px] font-bold uppercase tracking-wider', tone ?? 'text-zinc-500')}>{title}</div>
      <ul className="space-y-0.5">
        {items.map((x, i) => (
          <li key={i} className="flex gap-1.5 text-[11px] leading-snug text-zinc-300">
            <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-cyan-400/70" aria-hidden />{x}
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------------- technique ↔ platform-template mapping ---------------- */

interface TemplateRef { key: string; title: string; severity: string; source: string; groundTruth: string }

function useTemplateIndex(): Map<string, TemplateRef[]> {
  return useMemo(() => {
    const idx = new Map<string, TemplateRef[]>()
    const put = (id: string, ref: TemplateRef) => {
      const arr = idx.get(id) ?? []
      arr.push(ref)
      idx.set(id, arr)
    }
    for (const t of ALERT_TEMPLATES) {
      const g = t.gen()
      const ref: TemplateRef = { key: t.key, title: g.title, severity: g.severity, source: g.source, groundTruth: g.groundTruth }
      put(g.mitreId, ref)
      const base = g.mitreId.split('.')[0]
      if (base !== g.mitreId) put(base, ref)
    }
    return idx
  }, [])
}

function trainSelectionFor(key: string): TrainingSelection {
  const meta = metaForKey(key)
  const cats = TRAINING_CATEGORIES
    .filter((c) => (meta ? c.systemCategories.includes(meta.category) : false) || c.templateKeys.includes(key))
    .map((c) => c.id)
  const fit = levelsForKey(key)
  const level: AnalystLevel = fit[0] ?? 'L1'
  return { level, mode: 'guided', categories: cats.slice(0, 2), difficulty: 'standard', length: 'standard', skills: [], pathId: undefined }
}

/* ---------------- tab 1 — Cyber Kill Chain ---------------- */

function KillChainTab() {
  const [sel, setSel] = useState(0)
  const stage = KILL_CHAIN_STAGES[sel]
  const bridge = KILL_CHAIN_BRIDGE.find((b) => b.stage === stage.stage)
  const primaryTactic = bridge?.tactics[0] ? ATTACK_TACTICS.find((t) => t.name === bridge.tactics[0]) : undefined

  return (
    <div className="space-y-4">
      {/* stage rail */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {KILL_CHAIN_STAGES.map((s, i) => (
          <button key={s.stage} onClick={() => setSel(i)}
            className={cn('press flex min-w-[132px] flex-1 items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-all',
              sel === i ? 'border-cyan-400/50 bg-cyan-400/10 shadow-[0_0_14px_rgba(139,92,246,0.15)]' : 'card-hover border-zinc-800 bg-zinc-900/40')}>
            <span className={cn('font-mono text-sm font-black', sel === i ? 'text-cyan-300' : 'text-zinc-600')}>{s.n}</span>
            <span className="text-[10px] font-bold leading-tight text-zinc-200">{s.stage}</span>
          </button>
        ))}
      </div>

      {/* stage detail */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400/25 to-violet-500/25 font-mono text-xs font-black text-cyan-300">{stage.n}</span>
          <h3 className="text-sm font-black text-zinc-100">{stage.stage}</h3>
          {bridge?.tactics.map((t) => <Chip key={t} className="border-violet-500/40 bg-violet-500/10 text-violet-300">ATT&amp;CK: {t}</Chip>)}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-300">{stage.objective}</p>

        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <Block title="Attacker behaviors" items={stage.behaviors} />
          <Block title="Evidence that proves or hints at it" items={stage.evidence} />
          <Block title="Where defenders catch it" items={stage.detection} />
          <Block title="Benign lookalikes (false-positive traps)" items={stage.benignLookalikes} tone="text-amber-400/90" />
          <Block title="Questions a good investigator asks" items={stage.investigationQuestions} tone="text-cyan-400/90" />
          <Block title="Proportionate response" items={stage.response} tone="text-emerald-400/90" />
        </div>

        <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/60 p-2.5">
          <Block title="What this stage can and cannot establish" items={stage.limitations} tone="text-rose-400/90" />
        </div>

        {primaryTactic ? (
          <div className="mt-3 grid gap-1.5 sm:grid-cols-3">
            {(['L1', 'L2', 'L3'] as AnalystLevel[]).map((l) => (
              <div key={l} className={cn('rounded-md border p-2', TIER_TONE[l])}>
                <div className="text-[10px] font-black">{l} on shift</div>
                <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">
                  {l === 'L1' ? primaryTactic.tier.l1 : l === 'L2' ? primaryTactic.tier.l2 : primaryTactic.tier.l3}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* CRIMSON TOLL exercise */}
      <TollExercise />
    </div>
  )
}

const TOLL_OPTIONS = ['supported', 'suspected', 'not-observed', 'not-applicable'] as const
type TollStatus = (typeof TOLL_OPTIONS)[number]

function TollExercise() {
  const [answers, setAnswers] = useState<Partial<Record<TollStatus | string, TollStatus>>>({})
  const answered = CRIMSON_TOLL.stages.filter((s) => answers[s.stage]).length
  const score = CRIMSON_TOLL.stages.filter((s) => answers[s.stage] === s.status).length
  const done = answered === CRIMSON_TOLL.stages.length

  return (
    <div className="rounded-lg border border-violet-500/25 bg-violet-500/5 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Milestone className="h-4 w-4 text-violet-300" />
        <h3 className="text-sm font-black text-zinc-100">Classification exercise — campaign {CRIMSON_TOLL.name}</h3>
        <Chip className="border-violet-500/40 bg-violet-500/10 text-violet-300">{CRIMSON_TOLL.victim}</Chip>
        <span className="ml-auto font-mono text-[10px] text-zinc-500">{answered}/{CRIMSON_TOLL.stages.length} classified{done ? ` · ${score}/${CRIMSON_TOLL.stages.length} correct` : ''}</span>
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">{CRIMSON_TOLL.summary} For every stage pick the classification the EVIDENCE supports — the four states and their discipline:</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <Chip className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300">supported — telemetry proves it</Chip>
        <Chip className="border-amber-500/40 bg-amber-500/10 text-amber-300">suspected — consistent but unproven</Chip>
        <Chip className="border-zinc-500/40 bg-zinc-500/10 text-zinc-300">not observed — no evidence either way</Chip>
        <Chip className="border-sky-500/40 bg-sky-500/10 text-sky-300">not applicable — the attack never used it</Chip>
      </div>

      <div className="mt-3 space-y-1.5">
        {CRIMSON_TOLL.stages.map((s) => {
          const given = answers[s.stage]
          const revealed = Boolean(given)
          const correct = given === s.status
          return (
            <div key={s.stage} className="rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] font-black text-zinc-500">{s.stage}</span>
                {revealed ? (
                  <span className={cn('flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold', TAGS[given as TollStatus])}>
                    {correct ? <Check className="h-3 w-3" /> : null} you: {given}{correct ? ' ✓' : ''}
                  </span>
                ) : null}
                {revealed && !correct ? <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold', TAGS[s.status])}>answer: {s.status}</span> : null}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {TOLL_OPTIONS.map((o) => (
                  <button key={o} disabled={revealed}
                    onClick={() => setAnswers((cur) => ({ ...cur, [s.stage]: o }))}
                    className={cn('press rounded border px-2 py-0.5 text-[9px] font-semibold capitalize transition-all',
                      given === o ? TAGS[o] : 'border-zinc-800 bg-zinc-900/80 text-zinc-500 hover:text-zinc-200', revealed && 'opacity-50')}>
                    {o.replace('-', ' ')}
                  </button>
                ))}
              </div>
              {revealed ? (
                <div className="mt-1.5 space-y-1">
                  <p className="text-[10px] leading-snug text-zinc-300"><span className="font-bold text-zinc-400">Why:</span> {s.rationale}</p>
                  <ul className="space-y-0.5">
                    {s.artifacts.map((a, i) => (
                      <li key={i} className="flex gap-1.5 font-mono text-[9px] leading-snug text-zinc-500">
                        <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-violet-400/70" aria-hidden />{a}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
      {done ? (
        <p className="mt-2 text-[11px] leading-snug text-zinc-300">
          <span className="font-bold text-cyan-300">{score}/{CRIMSON_TOLL.stages.length} correct.</span> The discipline matters more than the score: two stages here are NOT supported by telemetry — recon is only <em>suspected</em> (a breach-dump credential, never an observed harvest) and exfiltration is unproven (a staged archive, no egress captured). A timeline that cannot say what it lacks is a guess wearing a timeline.
        </p>
      ) : null}
    </div>
  )
}

/* ---------------- tab 2 — MITRE ATT&CK ---------------- */

function TechniqueCard({ tech, idx, open, onToggle, templateIdx }: {
  tech: AttackTechnique; idx: number; open: boolean; onToggle: () => void
  templateIdx: Map<string, TemplateRef[]>
}) {
  const setTrainingPreset = useSoc((s) => s.setTrainingPreset)
  const setView = useSoc((s) => s.setView)
  const refs = templateIdx.get(tech.id) ?? []

  return (
    <div className={cn('rounded-lg border transition-all', open ? 'border-cyan-400/40 bg-cyan-400/5' : 'card-hover border-zinc-800 bg-zinc-900/40')}>
      <button onClick={onToggle} className="flex w-full items-center gap-2 p-2.5 text-left">
        <span className="font-mono text-[10px] font-black text-cyan-400/90">{tech.id}</span>
        <span className="text-[11px] font-bold text-zinc-100">{tech.name}</span>
        <span className="ml-auto flex items-center gap-1.5">
          {tech.killChain.map((k) => <Chip key={k}>{k}</Chip>)}
          {refs.length ? <Chip className="border-teal-500/40 bg-teal-500/10 text-teal-300">{refs.length} alert{refs.length > 1 ? 's' : ''}</Chip> : null}
          <ChevronDown className={cn('h-3.5 w-3.5 text-zinc-500 transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      {open ? (
        <div className="space-y-3 border-t border-zinc-800/60 p-3">
          <p className="text-[11px] leading-relaxed text-zinc-300">{tech.what}</p>
          <div className="grid gap-3 md:grid-cols-2">
            <Block title="Data sources" items={tech.sources} tone="text-cyan-400/90" />
            <Block title="Detection advice" items={tech.detection} tone="text-emerald-400/90" />
            <Block title="Benign lookalikes" items={tech.lookalikes} tone="text-amber-400/90" />
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-violet-400/90">Practise it in this platform</div>
              {refs.length ? (
                <div className="space-y-1">
                  {refs.map((r) => (
                    <div key={r.key} className="flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-950/60 px-1.5 py-1">
                      <span className={cn('rounded px-1 font-mono text-[8px] font-bold',
                        r.severity === 'Critical' ? 'bg-rose-500/15 text-rose-300' : r.severity === 'High' ? 'bg-amber-500/15 text-amber-300' : 'bg-zinc-800 text-zinc-400')}>{r.severity}</span>
                      <span className="min-w-0 flex-1 truncate text-[10px] text-zinc-300">{r.title}</span>
                      <button
                        onClick={() => { setTrainingPreset(trainSelectionFor(r.key)); setView('training') }}
                        className="press flex items-center gap-1 rounded bg-gradient-to-r from-cyan-500 to-violet-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                        <Play className="h-2.5 w-2.5" /> Train
                      </button>
                    </div>
                  ))}
                </div>
              ) : <p className="text-[10px] text-zinc-500">No template in this simulator exercises {tech.id} yet — read the detection advice as your hunt hypothesis.</p>}
            </div>
          </div>
          {idx === -1 ? null : null}
        </div>
      ) : null}
    </div>
  )
}

function AttackTab() {
  const [q, setQ] = useState('')
  const [tactic, setTactic] = useState<string>('all')
  const [open, setOpen] = useState<string | null>(null)
  const templateIdx = useTemplateIndex()

  const query = q.trim().toLowerCase()
  const filtered = ATTACK_TECHNIQUES.filter((t) => {
    if (tactic !== 'all' && t.tactic !== tactic) return false
    if (!query) return true
    return t.id.toLowerCase().includes(query) || t.name.toLowerCase().includes(query)
      || t.what.toLowerCase().includes(query) || t.tactic.toLowerCase().includes(query)
  })
  const tacticsShown = ATTACK_TACTICS.filter((t) => filtered.some((x) => x.tactic === t.name))

  return (
    <div className="space-y-3">
      {/* intro + search */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Network className="h-4 w-4 text-cyan-300" />
          <h3 className="text-sm font-black text-zinc-100">MITRE ATT&amp;CK Enterprise — the tactics &amp; techniques catalog</h3>
          <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{ATTACK_TACTICS.length} tactics</Chip>
          <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{ATTACK_TECHNIQUES.length} techniques taught here</Chip>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">
          ATT&amp;CK does not describe an attack ORDER — it names WHAT an attacker can do and HOW to see it. Tactics answer “what is the attacker trying to achieve right now?”, techniques answer “how, exactly?”. Every alert in this simulator carries its technique tag (e.g. <span className="font-mono text-cyan-300">T1566.001</span>) — the cards below cross-link each technique to the platform alerts that exercise it.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="flex min-w-[200px] flex-1 items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950/60 px-2 py-1.5">
            <Search className="h-3.5 w-3.5 text-zinc-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search technique id, name or keyword — try 'beacon' or 'T1110'"
              className="w-full bg-transparent text-[11px] text-zinc-200 outline-none placeholder:text-zinc-600" />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          <button onClick={() => setTactic('all')}
            className={cn('rounded-full border px-2 py-0.5 text-[9px] font-bold', tactic === 'all' ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-300' : 'border-zinc-800 bg-zinc-900/60 text-zinc-500 hover:text-zinc-300')}>
            All tactics
          </button>
          {ATTACK_TACTICS.map((t) => (
            <button key={t.id} onClick={() => setTactic(t.name)} title={t.goal}
              className={cn('rounded-full border px-2 py-0.5 text-[9px] font-bold', tactic === t.name ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-300' : 'border-zinc-800 bg-zinc-900/60 text-zinc-500 hover:text-zinc-300')}>
              {t.name}
            </button>
          ))}
        </div>
      </div>

      {/* tactics with techniques */}
      {tacticsShown.map((tac) => {
        const techs = techniquesForTactic(tac.name).filter((t) => filtered.includes(t))
        return (
          <div key={tac.id} className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-black text-violet-300">{tac.id}</span>
              <h4 className="text-xs font-black text-zinc-100">{tac.name}</h4>
              <span className="text-[10px] font-semibold text-zinc-500">— {tac.goal}</span>
              <div className="ml-auto flex gap-1">{tac.killChain.map((k) => <Chip key={k} className="border-violet-500/40 bg-violet-500/10 text-violet-300">{k}</Chip>)}</div>
            </div>
            <p className="mt-1 text-[10px] leading-snug text-zinc-500">{tac.blurb}</p>
            <div className="mt-2 space-y-1.5">
              {techs.map((t) => (
                <TechniqueCard key={t.id} tech={t} idx={techs.indexOf(t)} open={open === t.id}
                  onToggle={() => setOpen(open === t.id ? null : t.id)} templateIdx={templateIdx} />
              ))}
            </div>
          </div>
        )
      })}
      {!tacticsShown.length ? <p className="py-6 text-center text-xs text-zinc-500">No technique matches “{q}”.</p> : null}
    </div>
  )
}

/* ---------------- tab 3 — Compare & Use ---------------- */

function CompareTab() {
  return (
    <div className="space-y-4">
      {/* comparison table */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex items-center gap-2">
          <Table2 className="h-4 w-4 text-cyan-300" />
          <h3 className="text-sm font-black text-zinc-100">Kill Chain vs ATT&amp;CK — same intrusion, two lenses</h3>
        </div>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead>
              <tr className="border-b border-zinc-800">
                <th className="py-1.5 pr-3 font-bold text-zinc-500">Aspect</th>
                <th className="py-1.5 pr-3 font-bold text-teal-300">Cyber Kill Chain</th>
                <th className="py-1.5 font-bold text-amber-300">MITRE ATT&amp;CK</th>
              </tr>
            </thead>
            <tbody>
              {FRAMEWORK_COMPARE.map((r) => (
                <tr key={r.aspect} className="border-b border-zinc-800/50 align-top">
                  <td className="py-2 pr-3 font-bold text-zinc-300">{r.aspect}</td>
                  <td className="py-2 pr-3 leading-snug text-zinc-400">{r.killChain}</td>
                  <td className="py-2 leading-snug text-zinc-400">{r.attack}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 rounded-md border border-zinc-800 bg-zinc-950/60 p-2.5 text-[11px] leading-snug text-zinc-300">
          <span className="font-bold text-cyan-300">The one-sentence version:</span> use the kill chain to STRUCTURE the story and ATT&amp;CK to NAME the behaviors — “the intrusion reached <em>Installation</em> (kill chain), implemented as <span className="font-mono text-cyan-300">T1053.005</span> Scheduled Task and <span className="font-mono text-cyan-300">T1547.001</span> Run Keys (ATT&amp;CK).” Neither model replaces evidence discipline: classify every stage Supported / Suspected / Not observed / Not applicable.
        </p>
      </div>

      {/* bridge */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex items-center gap-2">
          <Route className="h-4 w-4 text-violet-300" />
          <h3 className="text-sm font-black text-zinc-100">Stage → tactic bridge</h3>
          <span className="text-[10px] text-zinc-500">why each mapping is loose, and what that teaches</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {KILL_CHAIN_BRIDGE.map((b) => (
            <div key={b.stage} className="rounded-md border border-zinc-800 bg-zinc-950/60 p-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-zinc-200">{b.stage}</span>
                <span className="text-zinc-600">→</span>
                {b.tactics.map((t) => <Chip key={t} className="border-violet-500/40 bg-violet-500/10 text-violet-300">{t}</Chip>)}
              </div>
              <p className="mt-1 text-[10px] leading-snug text-zinc-500">{b.note}</p>
            </div>
          ))}
        </div>
      </div>

      {/* tier usage */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-300" />
          <h3 className="text-sm font-black text-zinc-100">How each tier works with the frameworks</h3>
        </div>
        <div className="mt-2 space-y-1.5">
          {TIER_USAGE.map((u, i) => {
            const lvl = (['L1', 'L2', 'L3'] as AnalystLevel[])[i]
            return (
              <div key={u.tier} className={cn('rounded-md border p-2.5', TIER_TONE[lvl])}>
                <div className="flex items-center gap-2 text-[11px] font-black">
                  <ShieldAlert className="h-3.5 w-3.5" /> {u.tier}
                </div>
                <div className="mt-1 grid gap-2 md:grid-cols-2">
                  <p className="text-[10px] leading-snug text-zinc-300"><span className="font-bold text-teal-300">Kill Chain:</span> {u.killChainUse}</p>
                  <p className="text-[10px] leading-snug text-zinc-300"><span className="font-bold text-amber-300">ATT&amp;CK:</span> {u.attackUse}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* from alert to report */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-emerald-300" />
          <h3 className="text-sm font-black text-zinc-100">From alert to framework-mapped report</h3>
          <span className="text-[10px] text-zinc-500">the four habits that make findings defensible</span>
        </div>
        <ol className="mt-2 space-y-1.5">
          {[
            ['Locate the stage', 'Name the kill-chain stage the alert belongs to — it tells you which QUESTION to investigate next (Delivery → who opened it; Installation → what persists; C2 → what talks out and why).'],
            ['Tag the technique', 'Attach the ATT&CK technique ID from the alert (this platform stamps one on every alert) and extend the tag set as you correlate related alerts.'],
            ['Classify honestly', 'Mark every stage Supported / Suspected / Not observed / Not applicable. "Not observed" is a finding, not a failure — it defines your blind spots.'],
            ['State residual risk', 'Close with what the evidence CANNOT establish (exfil unproven, recon invisible) — that is what separates a senior report from a summary.'],
          ].map(([h, d], i) => (
            <li key={i} className="flex gap-2 rounded-md border border-zinc-800 bg-zinc-950/60 p-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 font-mono text-[10px] font-black text-emerald-300">{i + 1}</span>
              <p className="text-[11px] leading-snug text-zinc-300"><span className="font-bold text-zinc-100">{h}:</span> {d}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

/* ---------------- root view ---------------- */

const TABS = [
  { id: 'chain', label: 'Cyber Kill Chain', icon: Milestone, blurb: 'The 7-stage attack progression model — behaviors, evidence, lookalikes, response — plus the CRIMSON TOLL classification exercise.' },
  { id: 'attack', label: 'MITRE ATT&CK', icon: Network, blurb: 'The Enterprise tactics & techniques catalog, cross-linked to the alerts this platform generates — search it, then train any technique.' },
  { id: 'use', label: 'Compare & Use', icon: Table2, blurb: 'How the two models relate, where each one is blind, and how L1/L2/L3 apply them on shift — from alert to framework-mapped report.' },
] as const

export function FrameworksView() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('chain')
  const active = TABS.find((t) => t.id === tab)!

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black tracking-tight text-zinc-100">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400/25 to-violet-500/25 shadow-[0_0_14px_rgba(139,92,246,0.2)]">
              <Target className="h-4 w-4 text-cyan-300" />
            </span>
            Framework <span className="text-neon-gradient">Library</span>
          </h1>
          <p className="mt-0.5 max-w-3xl text-xs text-zinc-400">{active.blurb}</p>
        </div>
        <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-900/60 p-1">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition-all',
                tab === t.id ? 'bg-gradient-to-r from-cyan-500 to-violet-500 text-white shadow-[0_0_14px_rgba(139,92,246,0.3)]' : 'text-zinc-500 hover:text-zinc-200')}>
              <t.icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* grounding banner */}
      {tab === 'chain' ? (
        <div className="rounded-lg border border-cyan-400/25 bg-cyan-400/5 p-3 text-[11px] leading-snug text-zinc-300">
          <span className="flex items-center gap-1.5 font-bold text-cyan-300"><Sparkles className="h-3.5 w-3.5" /> Read this before the stages</span>
          <p className="mt-1">The kill chain is a PROGRESSION model: it structures the story of an intrusion from the outside in. Real intrusions skip stages (a valid-account login has no Weaponization), loop stages (C2 re-triggers Delivery inside), and run stages your telemetry cannot see. Absence of evidence is never evidence of absence — that is why every stage gets classified, not just the ones you can prove.</p>
        </div>
      ) : null}
      {tab === 'attack' ? null : null}
      {tab === 'use' ? (
        <div className="rounded-lg border border-cyan-400/25 bg-cyan-400/5 p-3 text-[11px] leading-snug text-zinc-300">
          <span className="flex items-center gap-1.5 font-bold text-cyan-300"><Sparkles className="h-3.5 w-3.5" /> Two models, one discipline</span>
          <p className="mt-1">Neither framework detects anything by itself. Their value is the VOCABULARY: a queue of 5,000 alerts becomes measurable when every alert, incident and detection rule carries a technique tag, and every incident tells its stage story with honest classifications.</p>
        </div>
      ) : null}

      {tab === 'chain' ? <KillChainTab /> : tab === 'attack' ? <AttackTab /> : <CompareTab />}

      {/* footer note */}
      <p className="pb-2 text-center text-[9px] leading-snug text-zinc-600">
        Technique descriptions follow the public MITRE ATT&amp;CK Enterprise knowledge base (attack.mitre.org), condensed for training. The {modeSpec('guided').name.toLowerCase()} mode, {difficultySpec('standard').name.toLowerCase()} difficulty and {lengthSpec('standard').name.toLowerCase()} length are pre-selected when you train a technique — adjust them in the Training Lab.
      </p>
    </div>
  )
}
