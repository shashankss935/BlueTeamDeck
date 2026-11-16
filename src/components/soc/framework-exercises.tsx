'use client'

// ============================================================
// CyberRange SOC — Framework exercises (v86)
//
// Two surfaces, both replacing read-only content with analyst
// work:
//
//   <TollConsole />        — the CRIMSON TOLL investigation
//                            console (evidence triage → stage
//                            classification → ATT&CK tagging →
//                            case verdicts → debrief).
//   <FrameworkDrill id />  — a compact scored drill for every
//                            other framework section, one
//                            shared engine, per-framework data
//                            from framework-drills.ts.
// ============================================================

import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import {
  Search, ChevronDown, ChevronRight, Check, X, RotateCcw, Lock, Unlock, FileSearch,
  Milestone, Tag, Gavel, ClipboardList, Sparkles, Wrench, Trophy,
} from 'lucide-react'
import {
  TOLL_EVIDENCE, TOLL_STAGES, TOLL_CLASSIFICATION, TOLL_TECHNIQUE_EVIDENCE, TOLL_TECHNIQUE_OPTIONS,
  TOLL_VERDICTS, TOLL_TIMELINE, TOLL_SENIOR_NOTES,
  drillById, type TollEvidence, type TollTriageTarget,
} from '@/lib/soc/framework-drills'
import type { KillChainStage } from '@/lib/soc/academy-types'

/* ---------------- shared bits ---------------- */

const STATUS_TONE: Record<string, string> = {
  supported: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  suspected: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  'not-observed': 'bg-zinc-500/15 text-zinc-300 border-zinc-500/40',
  'not-applicable': 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  noise: 'bg-zinc-800/60 text-zinc-400 border-zinc-700',
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold', className ?? 'border-zinc-800 bg-zinc-900/80 text-zinc-400')}>{children}</span>
}

function SectionLabel({ icon: Icon, children, tone }: { icon?: typeof Search; children: React.ReactNode; tone?: string }) {
  return (
    <div className={cn('flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider', tone ?? 'text-zinc-500')}>
      {Icon ? <Icon className="h-3 w-3" /> : null}{children}
    </div>
  )
}

/* ============================================================
   THE TOLL CONSOLE — four phases, one case
   ============================================================ */

const TOLL_PHASES = ['Evidence triage', 'Stage classification', 'ATT&CK tagging', 'Case verdicts'] as const
type TollPhase = (typeof TOLL_PHASES)[number]

const PHASE_WEIGHTS: Record<TollPhase, number> = {
  'Evidence triage': 35,
  'Stage classification': 35,
  'ATT&CK tagging': 15,
  'Case verdicts': 15,
}

/** tier rating from final score — analyst grades, not vanity percentages */
function tollRating(score: number): { grade: string; line: string; tone: string } {
  if (score >= 90) return { grade: 'Senior analyst', line: 'You would carry this case: correct separation of proven / consistent / absent, noise caught, verdicts defended with arithmetic.', tone: 'text-emerald-300' }
  if (score >= 75) return { grade: 'Analyst — independent', line: 'Solid case work. Review the debrief for the calls you missed — most losses here are classification discipline, not knowledge.', tone: 'text-teal-300' }
  if (score >= 55) return { grade: 'Analyst — supervised', line: 'The core is there; the discipline slips under pressure. Re-run after reading the debrief: triage noise traps and N/A verdicts are where points go.', tone: 'text-amber-300' }
  return { grade: 'Trainee — re-run the case', line: 'Work the Frameworks tab top to bottom first (stage models, four states, Diamond pivots), then come back. The case rewards exactly what those teach.', tone: 'text-rose-300' }
}

export function TollConsole() {
  const [phase, setPhase] = useState<TollPhase>('Evidence triage')
  const [triage, setTriage] = useState<Record<string, TollTriageTarget>>({})
  const [classification, setClassification] = useState<Record<string, string>>({})
  const [techniques, setTechniques] = useState<Record<string, string>>({})
  const [verdicts, setVerdicts] = useState<Record<number, number>>({})
  const [revealed, setRevealed] = useState(false)

  // ---- phase 1 score: triage (35 pts, 21 items) ----
  const triageCorrect = useMemo(
    () => TOLL_EVIDENCE.filter((e) => triage[e.id] === e.stage).length, [triage])

  // ---- phase 2 score: classification (35 pts, 7 stages) ----
  const classCorrect = useMemo(
    () => TOLL_CLASSIFICATION.filter((c) => classification[c.stage] === c.status).length, [classification])

  // ---- phase 3 score: technique tags (15 pts, 7 artifacts) ----
  const techCorrect = useMemo(
    () => TOLL_TECHNIQUE_EVIDENCE.filter((id) => {
      const ev = TOLL_EVIDENCE.find((e) => e.id === id)
      return ev?.technique && techniques[id] === ev.technique
    }).length, [techniques])

  // ---- phase 4 score: verdicts (15 pts, 3 questions) ----
  const verdictCorrect = useMemo(
    () => TOLL_VERDICTS.filter((v, i) => verdicts[i] === v.answer).length, [verdicts])

  const score = Math.round(
    triageCorrect / TOLL_EVIDENCE.length * PHASE_WEIGHTS['Evidence triage']
    + classCorrect / TOLL_CLASSIFICATION.length * PHASE_WEIGHTS['Stage classification']
    + techCorrect / TOLL_TECHNIQUE_EVIDENCE.length * PHASE_WEIGHTS['ATT&CK tagging']
    + verdictCorrect / TOLL_VERDICTS.length * PHASE_WEIGHTS['Case verdicts'],
  )
  const rating = tollRating(score)

  const reset = () => {
    setTriage({}); setClassification({}); setTechniques({}); setVerdicts({})
    setRevealed(false); setPhase('Evidence triage')
  }

  const phaseDone: Record<TollPhase, boolean> = {
    'Evidence triage': TOLL_EVIDENCE.every((e) => triage[e.id]),
    'Stage classification': TOLL_STAGES.every((s) => classification[s]),
    'ATT&CK tagging': TOLL_TECHNIQUE_EVIDENCE.every((id) => techniques[id]),
    'Case verdicts': TOLL_VERDICTS.every((_, i) => verdicts[i] !== undefined),
  }

  return (
    <div className="rounded-lg border border-violet-500/25 bg-violet-500/[0.04] p-4">
      {/* header */}
      <div className="flex flex-wrap items-center gap-2">
        <FileSearch className="h-4 w-4 text-violet-300" />
        <h3 className="text-sm font-black text-zinc-100">Investigation console — campaign CRIMSON TOLL</h3>
        <Chip className="border-violet-500/40 bg-violet-500/10 text-violet-300">Meridian Freight · ~2,000 endpoints</Chip>
        <Chip className="border-zinc-700 bg-zinc-900/80 text-zinc-400">21 artifacts · 5 are noise</Chip>
        <span className="ml-auto font-mono text-[10px] text-zinc-500">
          {revealed ? `filed · ${score}/100 · ${rating.grade}` : 'evidence locker — triage, classify, tag, judge'}
        </span>
        <button onClick={reset} className="press flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900/80 px-1.5 py-0.5 text-[9px] font-bold text-zinc-400 hover:text-zinc-200">
          <RotateCcw className="h-2.5 w-2.5" /> reset
        </button>
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">
        You are the on-shift L2. The locker holds every artifact the case produced — including five benign lookalikes that belong to NO stage. Triage each artifact, classify the seven stages with the four-state discipline, tag the technique-bearing artifacts with ATT&CK IDs, then file three case verdicts. Scoring is weighted: triage 35 · classification 35 · tagging 15 · verdicts 15.
      </p>

      {/* phase rail */}
      <div className="mt-3 flex flex-wrap gap-1">
        {TOLL_PHASES.map((p, i) => {
          const active = phase === p
          return (
            <button key={p} onClick={() => setPhase(p)}
              className={cn('press flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[10px] font-bold transition-all',
                active ? 'border-violet-400/50 bg-violet-400/10 text-violet-200' : 'border-zinc-800 bg-zinc-900/60 text-zinc-500 hover:text-zinc-300')}>
              <span className={cn('font-mono', phaseDone[p] ? 'text-emerald-400' : 'text-zinc-600')}>{i + 1}</span> {p}
              {phaseDone[p] ? <Check className="h-2.5 w-2.5 text-emerald-400" /> : null}
            </button>
          )
        })}
        <div className="ml-auto flex items-center gap-1.5">
          <Lock className={cn('h-3 w-3', revealed ? 'text-zinc-600' : 'text-amber-300')} />
          <button
            onClick={() => setRevealed((r) => !r)}
            className={cn('press rounded-md border px-2.5 py-1 text-[10px] font-black', revealed ? 'border-zinc-700 bg-zinc-900/60 text-zinc-400' : 'border-amber-500/40 bg-amber-500/10 text-amber-300')}>
            {revealed ? 'debrief — click to hide' : 'file the case → debrief'}
          </button>
        </div>
      </div>

      {/* ---------------- phase 1: evidence triage ---------------- */}
      {phase === 'Evidence triage' ? (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] leading-snug text-zinc-500">
            File each artifact where it belongs. The trap: five artifacts are BENIGN (authorized work, baselines, lookalikes) — filing them as signal is how real timelines rot. Filing noise correctly counts exactly as much as filing signal.
          </p>
          {TOLL_EVIDENCE.map((ev) => (
            <TollEvidenceRow key={ev.id} ev={ev} triaged={triage[ev.id]} revealed={revealed}
              onPick={(t) => setTriage((cur) => ({ ...cur, [ev.id]: t }))} />
          ))}
          <p className="pt-1 font-mono text-[10px] text-zinc-500">{Object.values(triage).length}/{TOLL_EVIDENCE.length} filed{revealed ? ` · ${triageCorrect} correct` : ''}</p>
        </div>
      ) : null}

      {/* ---------------- phase 2: stage classification ---------------- */}
      {phase === 'Stage classification' ? (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] leading-snug text-zinc-500">
            Based on your triage (and the notes you have revealed so far), classify every stage. <span className="font-bold text-zinc-300">supported</span> — telemetry proves it · <span className="font-bold text-zinc-300">suspected</span> — consistent but unproven · <span className="font-bold text-zinc-300">not observed</span> — no evidence either way · <span className="font-bold text-zinc-300">not applicable</span> — this attack never used it.
          </p>
          {TOLL_CLASSIFICATION.map((c) => {
            const given = classification[c.stage]
            const ok = given === c.status
            return (
              <div key={c.stage} data-testid={`toll-stage-${c.stage.replace(/\s+/g, '-')}`} className="rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-black text-zinc-400">{c.stage}</span>
                  {revealed && given ? (
                    <>
                      <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold', given ? STATUS_TONE[given] : '', ok ? '' : 'opacity-70')}>
                        you: {given}{ok ? ' ✓' : ''}
                      </span>
                      {!ok ? <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold', STATUS_TONE[c.status])}>answer: {c.status}</span> : null}
                    </>
                  ) : null}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {(['supported', 'suspected', 'not-observed', 'not-applicable'] as const).map((o) => (
                    <button key={o} onClick={() => setClassification((cur) => ({ ...cur, [c.stage]: o }))}
                      className={cn('press rounded border px-2 py-0.5 text-[9px] font-semibold transition-all',
                        given === o ? STATUS_TONE[o] : 'border-zinc-800 bg-zinc-900/80 text-zinc-500 hover:text-zinc-200')}>
                      {o.replace('-', ' ')}
                    </button>
                  ))}
                </div>
                {revealed && given ? (
                  <p className="mt-1.5 text-[10px] leading-snug text-zinc-300">
                    {ok ? <span className="font-bold text-emerald-300">Correct. </span> : <span className="font-bold text-rose-300">The discipline: </span>}
                    {c.why}
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}

      {/* ---------------- phase 3: ATT&CK tagging ---------------- */}
      {phase === 'ATT&CK tagging' ? (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] leading-snug text-zinc-500">
            Seven artifacts carry a clean technique. Tag each with the ATT&CK ID the BEHAVIOR deserves — the menu holds five distractors; several artifacts could superficially match more than one. The tag names the behavior, the correlation adds the story.
          </p>
          {TOLL_TECHNIQUE_EVIDENCE.map((id) => {
            const ev = TOLL_EVIDENCE.find((e) => e.id === id)!
            const given = techniques[id]
            const ok = given === ev.technique
            return (
              <div key={id} className="rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{ev.id}</Chip>
                  <Chip>{ev.source}</Chip>
                  <Chip>{ev.ts}</Chip>
                </div>
                <p className="mt-1 font-mono text-[10px] leading-snug text-zinc-300">{ev.text}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {TOLL_TECHNIQUE_OPTIONS.map((o) => (
                    <button key={o} onClick={() => setTechniques((cur) => ({ ...cur, [id]: o }))}
                      className={cn('press rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold transition-all',
                        given === o ? 'border-cyan-400/50 bg-cyan-400/10 text-cyan-200' : 'border-zinc-800 bg-zinc-900/80 text-zinc-500 hover:text-zinc-200')}>
                      {o.split(' — ')[0]}
                    </button>
                  ))}
                </div>
                {revealed && given ? (
                  <p className="mt-1.5 text-[10px] leading-snug text-zinc-300">
                    {ok ? <span className="font-bold text-emerald-300">Correct — {ev.technique}. </span> : <span className="font-bold text-rose-300">Canonical tag: {ev.technique}. </span>}
                    {ev.note}
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}

      {/* ---------------- phase 4: case verdicts ---------------- */}
      {phase === 'Case verdicts' ? (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] leading-snug text-zinc-500">
            The judgment layer — the three questions every reviewer will ask. One correct answer each; the others are the readings that end careers when written into real reports.
          </p>
          {TOLL_VERDICTS.map((v, i) => {
            const given = verdicts[i]
            const ok = given === v.answer
            return (
              <div key={i} className="rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5">
                <p className="text-[11px] font-bold text-zinc-200">{v.q}</p>
                <div className="mt-1.5 space-y-1">
                  {v.options.map((o, oi) => {
                    const chosen = given === oi
                    return (
                      <button key={oi} onClick={() => setVerdicts((cur) => ({ ...cur, [i]: oi }))}
                        className={cn('press flex w-full items-start gap-1.5 rounded border px-2 py-1 text-left text-[10px] leading-snug transition-all',
                          chosen ? 'border-violet-400/50 bg-violet-400/10 text-zinc-100' : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200')}>
                        <span className="font-mono text-zinc-500">{String.fromCharCode(65 + oi)}.</span> {o}
                      </button>
                    )
                  })}
                </div>
                {revealed && given !== undefined ? (
                  <p className="mt-1.5 text-[10px] leading-snug text-zinc-300">
                    {ok ? <span className="font-bold text-emerald-300">Correct. </span> : <span className="font-bold text-rose-300">The defensible answer is {String.fromCharCode(65 + v.answer)}. </span>}
                    {v.why}
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}

      {/* ---------------- the debrief ---------------- */}
      {revealed ? (
        <div className="mt-3 space-y-2 rounded-lg border border-violet-400/30 bg-zinc-950/70 p-3" data-testid="toll-debrief">
          <div className="flex flex-wrap items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-300" />
            <span className="text-sm font-black text-zinc-100">Case filed — {score}/100</span>
            <span className={cn('rounded border px-2 py-0.5 text-[10px] font-black', rating.tone, 'border-current')}>{rating.grade}</span>
            <span className="ml-auto font-mono text-[10px] text-zinc-500">
              triage {triageCorrect}/{TOLL_EVIDENCE.length} · stages {classCorrect}/{TOLL_CLASSIFICATION.length} · tags {techCorrect}/{TOLL_TECHNIQUE_EVIDENCE.length} · verdicts {verdictCorrect}/{TOLL_VERDICTS.length}
            </span>
          </div>
          <p className="text-[11px] leading-snug text-zinc-300">{rating.line}</p>

          <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5">
            <SectionLabel icon={ClipboardList}>The canonical timeline</SectionLabel>
            <div className="mt-1.5 space-y-1">
              {TOLL_TIMELINE.map((t, i) => (
                <div key={i} className="flex gap-2 font-mono text-[9.5px] leading-snug">
                  <span className="w-[110px] shrink-0 text-violet-300">{t.ts}</span>
                  <span className="text-zinc-400">{t.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-teal-500/25 bg-teal-500/[0.04] p-2.5">
            <SectionLabel icon={Sparkles} tone="text-teal-300">Senior analyst notes — what this case teaches</SectionLabel>
            <ul className="mt-1.5 space-y-1.5">
              {TOLL_SENIOR_NOTES.map((n, i) => (
                <li key={i} className="flex gap-1.5 text-[10px] leading-relaxed text-zinc-300">
                  <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-teal-400/70" aria-hidden />{n}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/* ---------------- triage row ---------------- */

function TollEvidenceRow({ ev, triaged, revealed, onPick }: {
  ev: TollEvidence; triaged?: TollTriageTarget; revealed: boolean
  onPick: (t: TollTriageTarget) => void
}) {
  const [open, setOpen] = useState(true)
  const ok = triaged === ev.stage
  const allTargets: TollTriageTarget[] = [...TOLL_STAGES, 'noise']

  return (
    <div data-testid={`toll-evidence-${ev.id}`} className={cn('rounded-md border transition-all',
      revealed && triaged ? (ok ? 'border-emerald-500/40 bg-emerald-500/[0.03]' : 'border-rose-500/40 bg-rose-500/[0.03]') : 'border-zinc-800 bg-zinc-900/60')}>
      <button onClick={() => setOpen(!open)} className="flex w-full items-start gap-2 p-2.5 text-left">
        <ChevronRight className={cn('mt-0.5 h-3 w-3 shrink-0 text-zinc-600 transition-transform', open && 'rotate-90')} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <Chip className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{ev.id}</Chip>
            <Chip>{ev.source}</Chip>
            <Chip>{ev.ts}</Chip>
            {ev.technique && revealed ? <Chip className="border-violet-500/40 bg-violet-500/10 text-violet-300">{ev.technique.split(' — ')[0]}</Chip> : null}
          </span>
          <span className={cn('mt-1 block font-mono text-[10px] leading-snug', triaged ? 'text-zinc-300' : 'text-zinc-400')}>{ev.text}</span>
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {triaged ? (
            <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold', STATUS_TONE[triaged] ?? '')}>
              {triaged === 'noise' ? 'noise' : triaged}
            </span>
          ) : <span className="text-[9px] font-bold text-zinc-600">unfiled</span>}
          {revealed && triaged ? (ok ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <X className="h-3.5 w-3.5 text-rose-400" />) : null}
        </span>
      </button>
      {open ? (
        <div className="border-t border-zinc-800/60 p-2 pt-1.5">
          <div className="flex flex-wrap gap-1">
            {allTargets.map((t) => (
              <button key={t} onClick={() => onPick(t)}
                className={cn('press rounded border px-1.5 py-0.5 text-[9px] font-semibold transition-all',
                  triaged === t ? STATUS_TONE[t] ?? 'border-zinc-600 bg-zinc-800 text-zinc-200' : 'border-zinc-800 bg-zinc-900/80 text-zinc-500 hover:text-zinc-200')}>
                {t === 'noise' ? 'benign / noise' : t}
              </button>
            ))}
          </div>
          {revealed && triaged ? (
            <p className="mt-1.5 text-[10px] leading-snug text-zinc-300">
              {ok ? <span className="font-bold text-emerald-300">Correct. </span> : <span className="font-bold text-rose-300">Canonical filing: {ev.stage === 'noise' ? 'benign / noise' : ev.stage}. </span>}
              {ev.note}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/* ============================================================
   FRAMEWORK DRILLS — shared engine
   ============================================================ */

export function FrameworkDrill({ id, accent = 'cyan' }: { id: string; accent?: 'cyan' | 'violet' }) {
  const drill = drillById(id)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [revealed, setRevealed] = useState(false)
  const [openRound, setOpenRound] = useState<number | null>(0)

  if (!drill) return null
  const total = drill.rounds.length
  const correct = drill.rounds.filter((r, i) => answers[i] === r.answer).length
  const answered = Object.keys(answers).length
  const done = answered === total
  const accentCls = accent === 'violet'
    ? { border: 'border-violet-500/25', bg: 'bg-violet-500/[0.04]', head: 'text-violet-300', active: 'border-violet-400/50 bg-violet-400/10' }
    : { border: 'border-cyan-500/25', bg: 'bg-cyan-500/[0.04]', head: 'text-cyan-300', active: 'border-cyan-400/50 bg-cyan-400/10' }

  return (
    <div className={cn('rounded-lg border p-4', accentCls.border, accentCls.bg)} data-testid={`drill-${drill.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Wrench className={cn('h-4 w-4', accentCls.head)} />
        <h3 className="text-sm font-black text-zinc-100">Field drill — {drill.title}</h3>
        <span className="ml-auto font-mono text-[10px] text-zinc-500">
          {answered}/{total} answered{revealed ? ` · ${correct}/${total} correct` : ''}
        </span>
        <button onClick={() => { setAnswers({}); setRevealed(false); setOpenRound(0) }}
          className="press flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900/80 px-1.5 py-0.5 text-[9px] font-bold text-zinc-400 hover:text-zinc-200">
          <RotateCcw className="h-2.5 w-2.5" /> reset
        </button>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-zinc-400">{drill.blurb}</p>

      <div className="mt-2.5 space-y-1.5">
        {drill.rounds.map((r, i) => {
          const given = answers[i]
          const ok = given === r.answer
          const options = r.options ?? drill.sharedOptions ?? []
          const open = openRound === i
          return (
            <div key={i} className={cn('rounded-md border transition-all',
              revealed && given !== undefined ? (ok ? 'border-emerald-500/40' : 'border-rose-500/40') : 'border-zinc-800',
              'bg-zinc-900/60')}>
              <button onClick={() => setOpenRound(open ? null : i)} className="flex w-full items-start gap-2 p-2.5 text-left">
                <ChevronDown className={cn('mt-0.5 h-3 w-3 shrink-0 text-zinc-600 transition-transform', open && 'rotate-180')} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[9px] font-black text-zinc-600">Q{i + 1}</span>
                    {r.tag ? <Chip>{r.tag}</Chip> : null}
                  </span>
                  <span className={cn('mt-0.5 block text-[10.5px] leading-snug', given !== undefined ? 'text-zinc-200' : 'text-zinc-300')}>{r.prompt}</span>
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-1.5">
                  {given !== undefined ? (
                    <span className="rounded border border-zinc-700 bg-zinc-950/60 px-1.5 py-0.5 font-mono text-[9px] text-zinc-300">
                      {typeof given === 'number' ? options[given]?.split(' — ')[0] : ''}
                    </span>
                  ) : null}
                  {revealed && given !== undefined ? (ok ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <X className="h-3.5 w-3.5 text-rose-400" />) : null}
                </span>
              </button>
              {open ? (
                <div className="border-t border-zinc-800/60 p-2 pt-1.5">
                  <div className="flex flex-wrap gap-1">
                    {options.map((o, oi) => (
                      <button key={oi} onClick={() => setAnswers((cur) => ({ ...cur, [i]: oi }))}
                        className={cn('press rounded border px-2 py-0.5 text-[9.5px] font-semibold transition-all',
                          given === oi ? accentCls.active + ' text-zinc-100' : 'border-zinc-800 bg-zinc-900/80 text-zinc-500 hover:text-zinc-200')}>
                        {o}
                      </button>
                    ))}
                  </div>
                  {revealed && given !== undefined ? (
                    <p className="mt-1.5 text-[10px] leading-snug text-zinc-300">
                      {ok ? <span className="font-bold text-emerald-300">Correct — {options[r.answer]}. </span>
                        : <span className="font-bold text-rose-300">Canonical answer: {options[r.answer]}. </span>}
                      {r.why}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button onClick={() => setRevealed((r) => !r)} disabled={!done && !revealed}
          className={cn('press flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[10px] font-black transition-all',
            done || revealed ? 'border-amber-500/40 bg-amber-500/10 text-amber-300' : 'cursor-not-allowed border-zinc-800 bg-zinc-900/60 text-zinc-600')}>
          <Unlock className="h-3 w-3" /> {revealed ? 'hide answers' : 'check answers'}
        </button>
        <span className={cn('text-[10px] font-bold', done ? 'text-zinc-400' : 'text-zinc-600')}>
          {done ? 'all rounds answered' : `${total - answered} left`}
        </span>
      </div>

      {revealed ? (
        <div className="mt-2 rounded-md border border-zinc-800 bg-zinc-950/70 p-2.5">
          <p className="text-[11px] leading-snug text-zinc-300">
            <span className={cn('font-black', accentCls.head)}>{correct}/{total} correct.</span> {drill.takeaway}
          </p>
        </div>
      ) : null}
    </div>
  )
}
