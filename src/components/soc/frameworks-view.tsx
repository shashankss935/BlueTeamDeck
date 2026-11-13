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
  ATTACK_TACTICS, ATTACK_TECHNIQUES, ATTACK_META, KILL_CHAIN_BRIDGE, FRAMEWORK_COMPARE, TIER_USAGE,
  techniquesForTactic, type AttackTechnique,
} from '@/lib/soc/frameworks'
import {
  DIAMOND_META, DIAMOND_VERTICES, DIAMOND_PIVOT_PAIRS, DIAMOND_WORKED, DIAMOND_LIMITS, DIAMOND_TIER,
  PYRAMID_LEVELS, PYRAMID_IOC_TRAP, PYRAMID_TIER,
  UKC_META, UNIFIED_KILL_CHAIN, UKC_NOTES, UKC_TIER,
  NIST_CSF_META, NIST_CSF_FUNCTIONS, NIST_CSF_TIER,
  NIST_IR_META, NIST_IR_PHASES, NIST_IR_TIER,
  SANS_PICERL_META, SANS_PICERL, SANS_PICERL_NOTE,
  D3FEND_META, D3FEND_GROUPS, D3FEND_TIER,
  INTEL_CYCLE_META, INTEL_CYCLE, F3EAD_META, F3EAD_STEPS, INTEL_TIER,
  TLP_META, TLP_MARKINGS, TLP_RULES, ADMIRALTY_META, ADMIRALTY_RELIABILITY, ADMIRALTY_CREDIBILITY, ADMIRALTY_USAGE,
  STRIDE_META, STRIDE_THREATS,
  CVSS_META, CVSS_BANDS, CVSS_NOTES,
  HUNTING_META, PEAK_PHASES, PEAK_HUNT_TYPES, HMM_LEVELS,
  TOOLKIT_SECTIONS,
} from '@/lib/soc/frameworks-extra'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { FrameworkTutorData } from '@/lib/soc/ai-tasks'
import { TRAINING_CATEGORIES, difficultySpec, lengthSpec, modeSpec } from '@/lib/soc/training/types'
import { levelsForKey } from '@/lib/soc/shared/level-fit'
import type { AnalystLevel, TrainingSelection } from '@/lib/soc/training/types'
import {
  Milestone, Network, Search, ChevronDown, Check, Target, Layers, Route, ShieldAlert,
  Sparkles, BookOpen, Table2, Play, Diamond, Triangle, Wrench,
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

interface TemplateRef { key: string; title: string; severity: string; source: string }

function useTemplateIndex(): Map<string, TemplateRef[]> {
  // v60 P1.1: the template catalogue is served by the platform (see
  // /api/soc/catalogue) — nothing about the 98 templates, least of all
  // their ground truths, ships in client JS anymore
  const catalogue = useSoc((s) => s.catalogue)
  return useMemo(() => {
    const idx = new Map<string, TemplateRef[]>()
    const put = (id: string, ref: TemplateRef) => {
      const arr = idx.get(id) ?? []
      arr.push(ref)
      idx.set(id, arr)
    }
    for (const t of catalogue?.templates ?? []) {
      const ref: TemplateRef = { key: t.key, title: t.title, severity: t.severity, source: t.source }
      put(t.mitreId, ref)
      const base = t.mitreId.split('.')[0]
      if (base !== t.mitreId) put(base, ref)
    }
    return idx
  }, [catalogue])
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
              sel === i ? 'border-cyan-400/50 bg-cyan-400/10 shadow-sm' : 'card-hover border-zinc-800 bg-zinc-900/40')}>
            <span className={cn('font-mono text-sm font-black', sel === i ? 'text-cyan-300' : 'text-zinc-600')}>{s.n}</span>
            <span className="text-[10px] font-bold leading-tight text-zinc-200">{s.stage}</span>
          </button>
        ))}
      </div>

      {/* stage detail */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/15 font-mono text-xs font-black text-cyan-300">{stage.n}</span>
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
  // v42: AI technique tutor — plain-English + per-tier on-shift usage
  const tutor = useAiTask<FrameworkTutorData>('framework-tutor')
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-zinc-300">{tech.what}</p>
            <AiButton onClick={() => void tutor.run({ techniqueId: tech.id })} busy={tutor.busy} label="AI tutor" className="h-7" />
          </div>

          {/* v42: AI technique tutor panel */}
          {tutor.data || tutor.error ? (
            <AiPanel
              title={`AI tutor — ${tech.id}`}
              busy={tutor.busy}
              error={tutor.error}
              source={tutor.source}
              onRetry={() => void tutor.run({ techniqueId: tech.id })}
              onClose={tutor.clear}
              note="behavior-first, tier-aware"
            >
              {tutor.data ? (
                <div className="space-y-2">
                  <p className="text-[11px] leading-relaxed text-zinc-300">{tutor.data.plain}</p>
                  <div className="grid gap-1.5 sm:grid-cols-3">
                    {([['L1', tutor.data.onShift.l1, 'text-teal-300 border-teal-500/40 bg-teal-500/5'], ['L2', tutor.data.onShift.l2, 'text-amber-300 border-amber-500/40 bg-amber-500/5'], ['L3', tutor.data.onShift.l3, 'text-fuchsia-300 border-fuchsia-500/40 bg-fuchsia-500/5']] as const).map(([tier, text, tone]) => (
                      <div key={tier} className={cn('rounded border px-2 py-1.5', tone)}>
                        <div className="font-mono text-[9px] font-bold uppercase tracking-wider">{tier}</div>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-300/90">{text}</p>
                      </div>
                    ))}
                  </div>
                  {tutor.data.detect.length ? (
                    <div>
                      <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">detection angles</span>
                      <ul className="mt-1 space-y-1">
                        {tutor.data.detect.map((d, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-zinc-400">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" /> {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <p className="text-[10px] leading-relaxed text-cyan-700 dark:text-cyan-300/90">{tutor.data.here}</p>
                </div>
              ) : null}
            </AiPanel>
          ) : null}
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
                        r.severity === 'Critical' ? 'bg-rose-500/15 text-rose-300' : r.severity === 'High' ? 'bg-orange-500/15 text-orange-300' : 'bg-zinc-800 text-zinc-400')}>{r.severity}</span>
                      <span className="min-w-0 flex-1 truncate text-[10px] text-zinc-300">{r.title}</span>
                      <button
                        onClick={() => { setTrainingPreset(trainSelectionFor(r.key)); setView('training') }}
                        className="press flex items-center gap-1 rounded bg-cyan-500 px-1.5 py-0.5 text-[9px] font-bold text-zinc-950">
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
          <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{ATTACK_META.version} · {ATTACK_META.released}</Chip>
          <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{ATTACK_TACTICS.length} tactics</Chip>
          <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{ATTACK_META.techniques} techniques in the live matrix</Chip>
          <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{ATTACK_META.subTechniques} sub-techniques</Chip>
          <Chip className="border-teal-500/40 bg-teal-500/10 text-teal-300">{ATTACK_TECHNIQUES.length} curated &amp; taught here</Chip>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">
          ATT&amp;CK does not describe an attack ORDER — it names WHAT an attacker can do and HOW to see it. Tactics answer “what is the attacker trying to achieve right now?”, techniques answer “how, exactly?”. Every alert in this simulator carries its technique tag (e.g. <span className="font-mono text-cyan-300">T1566.001</span>) — the cards below cross-link each technique to the platform alerts that exercise it.
        </p>
        <p className="mt-1.5 rounded-md border border-cyan-500/20 bg-cyan-500/5 px-2 py-1.5 text-[10px] leading-snug text-zinc-500">
          <span className="font-bold text-cyan-300/90">Live-matrix numbers — verified {ATTACK_META.verifiedOn} against {ATTACK_META.source} (ATT&amp;CK {ATTACK_META.version}, released {ATTACK_META.released}).</span> Since v19 (April 2026) the former <span className="font-semibold text-zinc-300">Defense Evasion</span> tactic is two: <span className="font-semibold text-zinc-300">Stealth (TA0005)</span> — hiding in plain sight, masquerading, obfuscation — and <span className="font-semibold text-zinc-300">Defense Impairment (TA0112)</span> — breaking security tools, logs and trust controls. The {ATTACK_TECHNIQUES.length} techniques below are this platform&rsquo;s curated teaching set: every one of the {ATTACK_META.techniques} in the live matrix is fair game on shift.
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

/* ---------------- tab 4 — Diamond Model ---------------- */

function TierGrid({ lens }: { lens: { l1: string; l2: string; l3: string } }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-3">
      {(['L1', 'L2', 'L3'] as AnalystLevel[]).map((l) => (
        <div key={l} className={cn('rounded-md border p-2', TIER_TONE[l])}>
          <div className="text-[10px] font-black">{l} on shift</div>
          <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{lens[l.toLowerCase() as 'l1' | 'l2' | 'l3']}</p>
        </div>
      ))}
    </div>
  )
}

function DiamondTab() {
  const [sel, setSel] = useState(0)
  const [openEvent, setOpenEvent] = useState<string | null>(DIAMOND_WORKED[0]?.event ?? null)
  const vertex = DIAMOND_VERTICES[sel]

  return (
    <div className="space-y-4">
      {/* meta */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Diamond className="h-4 w-4 text-cyan-300" />
          <h3 className="text-sm font-black text-zinc-100">{DIAMOND_META.name}</h3>
          <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{DIAMOND_META.type}</Chip>
          <span className="text-[10px] text-zinc-500">{DIAMOND_META.origin}</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">
          Every intrusion event connects four vertices: an <span className="font-bold text-zinc-200">Adversary</span> deploys a <span className="font-bold text-zinc-200">Capability</span> over <span className="font-bold text-zinc-200">Infrastructure</span> against a <span className="font-bold text-zinc-200">Victim</span>. The model&apos;s superpower is not the picture — it is that ANY feature on ANY vertex pivots to every other vertex. One event = one diamond; an intrusion = a chain of diamonds linked by pivots.
        </p>
      </div>

      {/* vertex rail */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {DIAMOND_VERTICES.map((v, i) => (
          <button key={v.id} onClick={() => setSel(i)}
            className={cn('press flex min-w-[140px] flex-1 items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-all',
              sel === i ? 'border-cyan-400/50 bg-cyan-400/10 shadow-sm' : 'card-hover border-zinc-800 bg-zinc-900/40')}>
            <Diamond className={cn('h-3.5 w-3.5', sel === i ? 'text-cyan-300' : 'text-zinc-600')} />
            <span className="text-[11px] font-bold leading-tight text-zinc-200">{v.name}</span>
          </button>
        ))}
      </div>

      {/* vertex detail */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <h3 className="text-sm font-black text-zinc-100">{vertex.name}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">{vertex.definition}</p>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <Block title="Questions a good analyst asks" items={vertex.questions} tone="text-cyan-400/90" />
          <Block title="Where this vertex pivots" items={vertex.pivots} tone="text-emerald-400/90" />
        </div>
      </div>

      {/* pivot pairs */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex items-center gap-2">
          <Route className="h-4 w-4 text-violet-300" />
          <h3 className="text-sm font-black text-zinc-100">The pivot questions — the method itself</h3>
          <span className="text-[10px] text-zinc-500">walk these in every investigation</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {DIAMOND_PIVOT_PAIRS.map((p) => (
            <div key={`${p.from}-${p.to}`} className="flex flex-wrap items-baseline gap-x-2 rounded-md border border-zinc-800 bg-zinc-950/60 p-2.5">
              <span className="text-[10px] font-black text-violet-300">{p.from} → {p.to}</span>
              <span className="text-[11px] leading-snug text-zinc-300">{p.question}</span>
            </div>
          ))}
        </div>
      </div>

      {/* worked chain */}
      <div className="rounded-lg border border-violet-500/25 bg-violet-500/5 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-violet-300" />
          <h3 className="text-sm font-black text-zinc-100">Worked example — the CRIMSON TOLL campaign as a diamond chain</h3>
          <span className="text-[10px] text-zinc-500">one intrusion, five linked diamonds</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {DIAMOND_WORKED.map((e) => {
            const open = openEvent === e.event
            return (
              <div key={e.event} className={cn('rounded-md border transition-all', open ? 'border-violet-400/40 bg-zinc-900/80' : 'border-zinc-800 bg-zinc-900/60')}>
                <button onClick={() => setOpenEvent(open ? null : e.event)} className="flex w-full items-center gap-2 p-2.5 text-left">
                  <span className="text-[11px] font-bold text-zinc-100">{e.event}</span>
                  <ChevronDown className={cn('ml-auto h-3.5 w-3.5 text-zinc-500 transition-transform', open && 'rotate-180')} />
                </button>
                {open ? (
                  <div className="space-y-2 border-t border-zinc-800/60 p-3">
                    <div className="grid gap-2 md:grid-cols-2">
                      <div className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
                        <div className="text-[9px] font-black uppercase tracking-wider text-cyan-400/90">Adversary</div>
                        <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{e.adversary}</p>
                      </div>
                      <div className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
                        <div className="text-[9px] font-black uppercase tracking-wider text-cyan-400/90">Capability</div>
                        <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{e.capability}</p>
                      </div>
                      <div className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
                        <div className="text-[9px] font-black uppercase tracking-wider text-cyan-400/90">Infrastructure</div>
                        <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{e.infrastructure}</p>
                      </div>
                      <div className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
                        <div className="text-[9px] font-black uppercase tracking-wider text-cyan-400/90">Victim</div>
                        <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{e.victim}</p>
                      </div>
                    </div>
                    <p className="text-[10px] leading-snug text-emerald-300"><span className="font-black">Next pivot:</span> {e.pivots}</p>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
        <p className="mt-2 rounded-md border border-zinc-800 bg-zinc-950/60 p-2.5 text-[11px] leading-snug text-zinc-300">
          <span className="font-bold text-rose-300">Notice event 05:</span> the chain ends with an OPEN diamond — staging observed, egress never captured. The model forces you to show which vertices are filled by evidence and which are inference. That honesty is the feature.
        </p>
      </div>

      {/* limits + tier */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-rose-300" />
          <h3 className="text-sm font-black text-zinc-100">What the Diamond can and cannot do</h3>
        </div>
        <div className="mt-2">
          <Block title="Limitations to respect" items={DIAMOND_LIMITS} tone="text-rose-400/90" />
        </div>
        <div className="mt-3">
          <TierGrid lens={DIAMOND_TIER} />
        </div>
      </div>
    </div>
  )
}

/* ---------------- tab 5 — Pyramid of Pain ---------------- */

const PYRAMID_WIDTHS = [100, 88, 76, 62, 48, 36] // % width for levels 1..6 (hash widest → TTPs narrowest)

function PyramidTab() {
  const [sel, setSel] = useState(5)
  const level = PYRAMID_LEVELS[sel]

  return (
    <div className="space-y-4">
      {/* meta */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Triangle className="h-4 w-4 text-amber-300" />
          <h3 className="text-sm font-black text-zinc-100">The Pyramid of Pain</h3>
          <Chip className="border-amber-500/40 bg-amber-500/10 text-amber-300">Indicator strategy</Chip>
          <span className="text-[10px] text-zinc-500">David J. Bianco, 2013</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">
          Six kinds of indicators, ranked by how much it <span className="font-bold text-zinc-200">hurts the adversary</span> when you block them. Hashes are free to rotate; TTPs require retraining the whole operation. The ranking tells you where your detection effort pays rent — and why a SOC that lives on vendor IOC feeds loses every race by design.
        </p>
      </div>

      {/* the pyramid */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[10px] font-black uppercase tracking-wider text-violet-300">▲ more pain for the adversary · more durable for you</span>
          <span className="text-[10px] text-zinc-500">click a level</span>
        </div>
        <div className="mt-2 flex flex-col items-center gap-1">
          {[...PYRAMID_LEVELS].reverse().map((l) => {
            const width = PYRAMID_WIDTHS[l.n - 1]
            const active = sel === l.n - 1
            return (
              <button key={l.n} onClick={() => setSel(l.n - 1)} style={{ width: `${width}%` }}
                className={cn('press flex items-center justify-center gap-2 rounded-md border px-2 py-2 transition-all',
                  l.tone, active ? 'border-white/40 ring-2 ring-cyan-400/50' : 'border-white/10 hover:border-white/30')}>
                <span className="text-[11px] font-black text-white">{l.label}</span>
                <span className="rounded bg-black/30 px-1.5 py-0.5 text-[9px] font-bold text-white/90">{l.pain}</span>
              </button>
            )
          })}
        </div>
        <div className="mt-1.5 flex items-baseline justify-between">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500">▼ trivial to rotate · resets every rotation</span>
          <span className="text-[10px] text-zinc-500">levels 1-2 = IOC work · 4-6 = detection &amp; hunting</span>
        </div>

        {/* level detail */}
        <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/60 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-black text-amber-300">L{level.n}</span>
            <h4 className="text-xs font-black text-zinc-100">{level.label}</h4>
            <Chip className="border-amber-500/40 bg-amber-500/10 text-amber-300">adversary pain: {level.pain}</Chip>
          </div>
          <p className="mt-1.5 text-[11px] leading-snug text-zinc-300">{level.what}</p>
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            <div className="rounded border border-zinc-800 bg-zinc-900/60 p-2">
              <div className="text-[9px] font-black uppercase tracking-wider text-rose-400/90">Cost to the adversary</div>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{level.adversaryCost}</p>
            </div>
            <div className="rounded border border-zinc-800 bg-zinc-900/60 p-2">
              <div className="text-[9px] font-black uppercase tracking-wider text-emerald-400/90">Value to you</div>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{level.defenderValue}</p>
            </div>
            <div className="rounded border border-zinc-800 bg-zinc-900/60 p-2">
              <div className="text-[9px] font-black uppercase tracking-wider text-cyan-400/90">In this platform&apos;s world</div>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{level.example}</p>
            </div>
            <div className="rounded border border-zinc-800 bg-zinc-900/60 p-2">
              <div className="text-[9px] font-black uppercase tracking-wider text-violet-400/90">How to work at this level</div>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{level.guidance}</p>
            </div>
          </div>
        </div>
      </div>

      {/* IOC trap */}
      <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-rose-300" />
          <h3 className="text-sm font-black text-zinc-100">The IOC trap — where indicator-driven SOCs go to die</h3>
        </div>
        <div className="mt-2">
          <Block title="Discipline" items={PYRAMID_IOC_TRAP} tone="text-rose-400/90" />
        </div>
      </div>

      {/* tier */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-300" />
          <h3 className="text-sm font-black text-zinc-100">How each tier climbs the pyramid</h3>
        </div>
        <div className="mt-2">
          <TierGrid lens={PYRAMID_TIER} />
        </div>
      </div>
    </div>
  )
}

/* ---------------- tab 6 — Analyst Toolkit ---------------- */

function ToolkitCard({ id, name, origin, tag, why, open, onToggle }: {
  id: string; name: string; origin: string; tag: string; why: string; open: boolean; onToggle: () => void
}) {
  return (
    <div className={cn('rounded-lg border transition-all', open ? 'border-cyan-400/40 bg-cyan-400/5' : 'card-hover border-zinc-800 bg-zinc-900/40')}>
      <button onClick={onToggle} className="flex w-full items-center gap-2 p-2.5 text-left">
        <span className="text-[11px] font-bold text-zinc-100">{name}</span>
        <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{tag}</Chip>
        <span className="ml-auto flex items-center gap-2">
          <span className="hidden text-[9px] text-zinc-500 sm:inline">{origin}</span>
          <ChevronDown className={cn('h-3.5 w-3.5 text-zinc-500 transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      {open ? <div className="space-y-3 border-t border-zinc-800/60 p-3"><ToolkitDetail id={id} why={why} /></div> : null}
    </div>
  )
}

function ToolkitDetail({ id, why }: { id: string; why: string }) {
  return (
    <div className="space-y-2.5">
      <p className="text-[11px] leading-snug text-zinc-300"><span className="font-bold text-cyan-300">Why it matters:</span> {why}</p>
      {id === 'diamond' ? (
        <div className="space-y-1.5">
          {DIAMOND_VERTICES.map((v) => (
            <div key={v.id} className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <span className="text-[10px] font-black text-cyan-300">{v.name}</span>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">{v.definition}</p>
            </div>
          ))}
          <p className="text-[10px] leading-snug text-zinc-500">Full explorer — vertices, pivot questions, worked diamond chain — lives in the <span className="font-bold text-zinc-300">Diamond Model</span> tab.</p>
        </div>
      ) : null}
      {id === 'pyramid' ? (
        <div className="space-y-1">
          {PYRAMID_LEVELS.map((l) => (
            <div key={l.n} className="flex items-center gap-2 rounded border border-zinc-800 bg-zinc-950/60 px-2 py-1">
              <span className="font-mono text-[9px] font-black text-zinc-500">L{l.n}</span>
              <span className="text-[10px] font-bold text-zinc-200">{l.label}</span>
              <span className="ml-auto text-[9px] font-bold text-amber-300">{l.pain}</span>
            </div>
          ))}
          <p className="text-[10px] leading-snug text-zinc-500">Full interactive pyramid with per-level strategy lives in the <span className="font-bold text-zinc-300">Pyramid of Pain</span> tab.</p>
        </div>
      ) : null}
      {id === 'ukc' ? (
        <div className="space-y-2">
          {(['In', 'Through', 'Out'] as const).map((cycle) => (
            <div key={cycle}>
              <div className="text-[10px] font-black uppercase tracking-wider text-violet-400/90">{cycle === 'In' ? 'IN — getting in (1-8)' : cycle === 'Through' ? 'THROUGH — hacking through (9-14)' : 'OUT — taking it out (15-18)'}</div>
              <div className="mt-1 space-y-1">
                {UNIFIED_KILL_CHAIN.filter((p) => p.cycle === cycle).map((p) => (
                  <div key={p.n} className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-[9px] font-black text-zinc-500">{p.n}</span>
                      <span className="text-[10px] font-bold text-zinc-200">{p.name}</span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">{p.note}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <Block title="How to use it" items={UKC_NOTES} tone="text-violet-400/90" />
          <TierGrid lens={UKC_TIER} />
        </div>
      ) : null}
      {id === 'nist-ir' ? (
        <div className="space-y-1.5">
          {NIST_IR_PHASES.map((p) => (
            <div key={p.n} className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-[9px] font-black text-zinc-500">Phase {p.n}</span>
                <span className="text-[10px] font-bold text-zinc-200">{p.name}</span>
              </div>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-300">{p.goal}</p>
              <div className="mt-1 grid gap-2 md:grid-cols-2">
                <Block title="What good looks like" items={p.actions} tone="text-emerald-400/90" />
                <Block title="Classic failure modes" items={p.pitfalls} tone="text-rose-400/90" />
              </div>
            </div>
          ))}
          <TierGrid lens={NIST_IR_TIER} />
        </div>
      ) : null}
      {id === 'picerl' ? (
        <div className="space-y-1.5">
          {SANS_PICERL.map((s) => (
            <div key={s.letter} className="flex gap-2 rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-emerald-500/15 font-mono text-[10px] font-black text-emerald-300">{s.letter}</span>
              <div>
                <div className="text-[10px] font-bold text-zinc-200">{s.name}</div>
                <p className="text-[10px] leading-snug text-zinc-400">{s.action}</p>
                <p className="mt-0.5 text-[10px] leading-snug text-emerald-300/90">Floor: {s.floor}</p>
              </div>
            </div>
          ))}
          <p className="rounded border border-zinc-800 bg-zinc-950/60 p-2 text-[10px] leading-snug text-zinc-300">{SANS_PICERL_NOTE}</p>
        </div>
      ) : null}
      {id === 'nist-csf' ? (
        <div className="space-y-1.5">
          {NIST_CSF_FUNCTIONS.map((f) => (
            <div key={f.id} className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-[9px] font-black text-violet-300">{f.id}</span>
                <span className="text-[10px] font-bold text-zinc-200">{f.name}</span>
              </div>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">{f.purpose}</p>
              <p className="mt-1 text-[10px] leading-snug text-cyan-300/90">SOC angle: {f.socWork}</p>
              <div className="mt-1 flex flex-wrap gap-1">{f.categories.map((c) => <Chip key={c}>{c}</Chip>)}</div>
            </div>
          ))}
          <TierGrid lens={NIST_CSF_TIER} />
        </div>
      ) : null}
      {id === 'cvss' ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {CVSS_BANDS.map((b) => (
              <div key={b.label} className="rounded border border-zinc-800 bg-zinc-950/60 p-2 text-center">
                <div className={cn('text-[11px] font-black', b.tone)}>{b.label}</div>
                <div className="font-mono text-[9px] text-zinc-500">{b.range}</div>
              </div>
            ))}
          </div>
          <Block title="Reading it like an analyst" items={CVSS_NOTES} tone="text-cyan-400/90" />
        </div>
      ) : null}
      {id === 'd3fend' ? (
        <div className="space-y-1.5">
          <p className="text-[10px] leading-snug text-zinc-400">{D3FEND_META.origin} — where ATT&amp;CK answers &quot;what can they do&quot;, D3FEND answers &quot;what do WE do about it&quot;.</p>
          {D3FEND_GROUPS.map((g) => (
            <div key={g.name} className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <div className="text-[10px] font-black text-emerald-300">{g.name}</div>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">{g.goal}</p>
              <div className="mt-1 space-y-0.5">
                {g.countermeasures.map((c) => (
                  <div key={c.d3} className="flex flex-wrap items-baseline gap-1.5">
                    <Chip className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300">{c.d3}</Chip>
                    <span className="text-[10px] font-bold text-zinc-200">{c.name}</span>
                    <span className="text-[9px] text-zinc-500">vs {c.maps}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <TierGrid lens={D3FEND_TIER} />
        </div>
      ) : null}
      {id === 'peak' ? (
        <div className="space-y-2">
          {PEAK_PHASES.map((p) => (
            <div key={p.name} className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <div className="text-[10px] font-black text-cyan-300">{p.name}</div>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">{p.what}</p>
            </div>
          ))}
          <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500">The three hunt types</div>
          {PEAK_HUNT_TYPES.map((t) => (
            <div key={t.name} className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <span className="text-[10px] font-bold text-zinc-200">{t.name}</span>
              <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">{t.desc}</p>
            </div>
          ))}
        </div>
      ) : null}
      {id === 'hmm' ? (
        <div className="space-y-1.5">
          {HMM_LEVELS.map((l) => (
            <div key={l.id} className="flex gap-2 rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-violet-500/15 font-mono text-[9px] font-black text-violet-300">{l.id}</span>
              <div>
                <span className="text-[10px] font-bold text-zinc-200">{l.name}</span>
                <p className="text-[10px] leading-snug text-zinc-400">{l.desc}</p>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {id === 'intel-cycle' ? (
        <div className="space-y-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500">{INTEL_CYCLE_META.name}</div>
          {INTEL_CYCLE.map((s) => (
            <div key={s.n} className="flex gap-2 rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <span className="font-mono text-[10px] font-black text-zinc-500">{s.n}</span>
              <div>
                <span className="text-[10px] font-bold text-zinc-200">{s.name}</span>
                <p className="text-[10px] leading-snug text-zinc-400">{s.socReality}</p>
              </div>
            </div>
          ))}
          <div className="mt-2 text-[10px] font-black uppercase tracking-wider text-zinc-500">{F3EAD_META.name}</div>
          {F3EAD_STEPS.map((s) => (
            <div key={s.name} className="flex gap-2 rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-cyan-500/15 font-mono text-[10px] font-black text-cyan-300">{s.letter}</span>
              <div>
                <span className="text-[10px] font-bold text-zinc-200">{s.name}</span>
                <p className="text-[10px] leading-snug text-zinc-400">{s.analyst}</p>
              </div>
            </div>
          ))}
          <TierGrid lens={INTEL_TIER} />
        </div>
      ) : null}
      {id === 'tlp' ? (
        <div className="space-y-1.5">
          {TLP_MARKINGS.map((m) => (
            <div key={m.id} className="flex gap-2 rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <span className={cn('h-5 w-1.5 shrink-0 rounded', m.tone)} />
              <div>
                <span className="text-[10px] font-black text-zinc-100">{m.label}</span>
                <span className="ml-2 text-[9px] font-bold text-zinc-500">{m.share}</span>
                <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">{m.use}</p>
              </div>
            </div>
          ))}
          <Block title="The rules that get people fired" items={TLP_RULES} tone="text-rose-400/90" />
        </div>
      ) : null}
      {id === 'admiralty' ? (
        <div className="space-y-2">
          <div className="grid gap-2 md:grid-cols-2">
            <div className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-cyan-400/90">Source reliability (A-F)</div>
              <div className="mt-1 space-y-0.5">
                {ADMIRALTY_RELIABILITY.map((r) => (
                  <div key={r.code} className="flex items-baseline gap-1.5">
                    <span className="font-mono text-[10px] font-black text-cyan-300">{r.code}</span>
                    <span className="text-[10px] leading-snug text-zinc-400">{r.label}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400/90">Information credibility (1-6)</div>
              <div className="mt-1 space-y-0.5">
                {ADMIRALTY_CREDIBILITY.map((r) => (
                  <div key={r.code} className="flex items-baseline gap-1.5">
                    <span className="font-mono text-[10px] font-black text-emerald-300">{r.code}</span>
                    <span className="text-[10px] leading-snug text-zinc-400">{r.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="rounded border border-zinc-800 bg-zinc-950/60 p-2 text-[10px] leading-snug text-zinc-300">{ADMIRALTY_USAGE}</p>
        </div>
      ) : null}
      {id === 'stride' ? (
        <div className="space-y-1.5">
          {STRIDE_THREATS.map((t) => (
            <div key={t.letter} className="rounded border border-zinc-800 bg-zinc-950/60 p-2">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-amber-500/15 font-mono text-[10px] font-black text-amber-300">{t.letter}</span>
                <span className="text-[10px] font-bold text-zinc-200">{t.name}</span>
                <span className="text-[9px] text-zinc-500">violates: {t.violates}</span>
              </div>
              <p className="mt-1 text-[10px] leading-snug text-zinc-400"><span className="font-bold text-zinc-300">Example:</span> {t.example}</p>
              <p className="mt-0.5 text-[10px] leading-snug text-cyan-300/90"><span className="font-bold">SOC lens:</span> {t.socLens}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function ToolkitTab() {
  const [open, setOpen] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Wrench className="h-4 w-4 text-cyan-300" />
          <h3 className="text-sm font-black text-zinc-100">The analyst&apos;s toolkit — every framework beyond the big two</h3>
          <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{TOOLKIT_SECTIONS.reduce((n, s) => n + s.items.length, 0)} frameworks</Chip>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">
          Kill Chain and ATT&amp;CK are the headliners, but shift work runs on this wider set: correlation lenses for single events, process structures for response, defensive catalogs, and the rules that let intelligence travel safely. Each card is the model in field form — what it is, how to use it, where it breaks, what your tier does with it.
        </p>
      </div>

      {TOOLKIT_SECTIONS.map((sec) => (
        <div key={sec.id} className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-xs font-black text-zinc-100">{sec.title}</h4>
            <span className="text-[10px] text-zinc-500">{sec.blurb}</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {sec.items.map((it) => (
              <ToolkitCard key={it.id} id={it.id} name={it.name} origin={it.origin} tag={it.tag} why={it.why}
                open={open === it.id} onToggle={() => setOpen(open === it.id ? null : it.id)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------------- root view ---------------- */

const TABS = [
  { id: 'chain', label: 'Cyber Kill Chain', icon: Milestone, blurb: 'The 7-stage attack progression model — behaviors, evidence, lookalikes, response — plus the CRIMSON TOLL classification exercise.' },
  { id: 'attack', label: 'MITRE ATT&CK', icon: Network, blurb: 'The Enterprise tactics & techniques catalog, cross-linked to the alerts this platform generates — search it, then train any technique.' },
  { id: 'diamond', label: 'Diamond Model', icon: Diamond, blurb: 'The four-vertex correlation model — adversaries, capabilities, infrastructure, victims — with the pivot questions that ARE the investigation method.' },
  { id: 'pyramid', label: 'Pyramid of Pain', icon: Triangle, blurb: 'Six indicator classes ranked by the pain blocking them causes the adversary — the strategy layer for every IOC you will ever touch.' },
  { id: 'toolkit', label: 'Analyst Toolkit', icon: Wrench, blurb: 'The rest of the canon: Unified Kill Chain, NIST CSF & IR lifecycle, PICERL, D3FEND, STRIDE, CVSS, intelligence cycle, F3EAD, TLP 2.0, Admiralty, PEAK and HMM.' },
  { id: 'use', label: 'Compare & Use', icon: Table2, blurb: 'How the models relate, where each one is blind, and how L1/L2/L3 apply them on shift — from alert to framework-mapped report.' },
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
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/15 shadow-sm">
              <Target className="h-4 w-4 text-cyan-300" />
            </span>
            Framework <span className="text-neon-gradient">Library</span>
          </h1>
          <p className="mt-0.5 max-w-3xl text-xs text-zinc-400">{active.blurb}</p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg border border-zinc-800 bg-zinc-900/60 p-1">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition-all',
                tab === t.id ? 'bg-cyan-500 text-zinc-950 shadow-sm' : 'text-zinc-500 hover:text-zinc-200')}>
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
      {tab === 'diamond' ? (
        <div className="rounded-lg border border-cyan-400/25 bg-cyan-400/5 p-3 text-[11px] leading-snug text-zinc-300">
          <span className="flex items-center gap-1.5 font-bold text-cyan-300"><Sparkles className="h-3.5 w-3.5" /> Events, not incidents</span>
          <p className="mt-1">The Diamond Model works at the EVENT level: one diamond per observed event, then pivots link diamonds into an incident. If your incident note shows one diamond, you have not finished walking the pivots — and the Adversary vertex is inference, never telemetry. Treat it as a completeness checklist, not a drawing exercise.</p>
        </div>
      ) : null}
      {tab === 'pyramid' ? (
        <div className="rounded-lg border border-amber-400/25 bg-amber-400/5 p-3 text-[11px] leading-snug text-zinc-300">
          <span className="flex items-center gap-1.5 font-bold text-amber-300"><Sparkles className="h-3.5 w-3.5" /> Every indicator you touch sits somewhere on this pyramid</span>
          <p className="mt-1">The question the pyramid answers is not “is this indicator good?” but “what does blocking this COST the attacker?”. Levels 1-3 (hashes, IPs, domains) reset with every infrastructure rotation; levels 4-6 (artifacts, tools, TTPs) survive it. Both work belongs in your shift — the skill is knowing which one you are holding.</p>
        </div>
      ) : null}
      {tab === 'toolkit' ? (
        <div className="rounded-lg border border-cyan-400/25 bg-cyan-400/5 p-3 text-[11px] leading-snug text-zinc-300">
          <span className="flex items-center gap-1.5 font-bold text-cyan-300"><Sparkles className="h-3.5 w-3.5" /> Frameworks are lenses, not rules</span>
          <p className="mt-1">Every model here is a way of asking better questions — none of them detect anything by themselves. Learn each one as a discipline (what it makes you check, what it makes you admit), not as trivia: interviews and incident reviews use these names daily, and the analyst who can say “that recommendation is D3FEND eviction, not hardening” sounds exactly as senior as the work behind it.</p>
        </div>
      ) : null}
      {tab === 'use' ? (
        <div className="rounded-lg border border-cyan-400/25 bg-cyan-400/5 p-3 text-[11px] leading-snug text-zinc-300">
          <span className="flex items-center gap-1.5 font-bold text-cyan-300"><Sparkles className="h-3.5 w-3.5" /> Two models, one discipline</span>
          <p className="mt-1">Neither framework detects anything by itself. Their value is the VOCABULARY: a queue of 5,000 alerts becomes measurable when every alert, incident and detection rule carries a technique tag, and every incident tells its stage story with honest classifications.</p>
        </div>
      ) : null}

      {tab === 'chain' ? <KillChainTab /> : tab === 'attack' ? <AttackTab /> : tab === 'diamond' ? <DiamondTab /> : tab === 'pyramid' ? <PyramidTab /> : tab === 'toolkit' ? <ToolkitTab /> : <CompareTab />}

      {/* footer note */}
      <p className="pb-2 text-center text-[9px] leading-snug text-zinc-600">
        Sources, condensed for training: MITRE ATT&amp;CK Enterprise &amp; D3FEND (mitre.org) · Cyber Kill Chain, Lockheed Martin · Unified Kill Chain, Paul Pols (GPL) · Diamond Model, Caltagirone et al. · Pyramid of Pain &amp; HMM, David J. Bianco · NIST CSF 2.0 &amp; SP 800-61 · SANS PICERL · STRIDE, Microsoft · CVSS &amp; TLP 2.0, FIRST · PEAK, Splunk SURGe. The {modeSpec('guided').name.toLowerCase()} mode, {difficultySpec('standard').name.toLowerCase()} difficulty and {lengthSpec('standard').name.toLowerCase()} length are pre-selected when you train a technique — adjust them in the Training Lab.
      </p>
    </div>
  )
}
