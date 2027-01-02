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

/* ---------------- shared bits ---------------- */

const STATUS_TONE: Record<string, string> = {
  supported: 'bg-sd-mint/15 text-sd-mint-text border-sd-mint/40',
  suspected: 'bg-sd-sevhigh-btn/15 text-sd-sevhigh border-sd-sevhigh-btn/40',
  'not-observed': 'bg-sd-sec-mid/15 text-sd-sec-strong border-sd-sec-mid/40',
  'not-applicable': 'bg-sd-cobalt-deep/15 text-sd-cobalt-fixed-text border-sd-cobalt-deep/40',
  noise: 'bg-sd-line/60 text-sd-sec border-sd-line-soft',
  Reconnaissance: 'bg-sd-cobalt-wash text-sd-cobalt-fixed-text border-sd-cobalt/40',
  Weaponization: 'bg-sd-cobalt-wash-2 text-sd-cobalt-text border-sd-cobalt-mid/40',
  Delivery: 'bg-sd-sevhigh-btn/15 text-sd-sevhigh border-sd-sevhigh-btn/40',
  Exploitation: 'bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft border-sd-sevcrit-btn/40',
  Installation: 'bg-sd-cobalt-deep/15 text-sd-cobalt-text border-sd-cobalt-deep/40',
  'Command and Control': 'bg-sd-mint/15 text-sd-mint-text border-sd-mint/40',
  'Actions on Objectives': 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit border-sd-sevcrit-btn-soft/40',
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold', className ?? 'border-sd-line bg-sd-surface/80 text-sd-sec')}>{children}</span>
}

function SectionLabel({ icon: Icon, children, tone }: { icon?: typeof Search; children: React.ReactNode; tone?: string }) {
  return (
    <div className={cn('flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider', tone ?? 'text-sd-sec-mid')}>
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
  if (score >= 90) return { grade: 'Senior analyst', line: 'You would carry this case: correct separation of proven / consistent / absent, noise caught, verdicts defended with arithmetic.', tone: 'text-sd-mint-text' }
  if (score >= 75) return { grade: 'Analyst — independent', line: 'Solid case work. Review the debrief for the calls you missed — most losses here are classification discipline, not knowledge.', tone: 'text-sd-mint-text' }
  if (score >= 55) return { grade: 'Analyst — supervised', line: 'The core is there; the discipline slips under pressure. Re-run after reading the debrief: triage noise traps and N/A verdicts are where points go.', tone: 'text-sd-sevhigh' }
  return { grade: 'Trainee — re-run the case', line: 'Work the Frameworks tab top to bottom first (stage models, four states, Diamond pivots), then come back. The case rewards exactly what those teach.', tone: 'text-sd-sevcrit-soft' }
}

export function TollConsole({ onComplete }: { onComplete?: (scorePct: number) => void } = {}) {
  const [phase, setPhase] = useState<TollPhase>('Evidence triage')
  const [triage, setTriage] = useState<Record<string, TollTriageTarget>>({})
  const [classification, setClassification] = useState<Record<string, string>>({})
  const [techniques, setTechniques] = useState<Record<string, string>>({})
  const [verdicts, setVerdicts] = useState<Record<number, number>>({})
  const [revealed, setRevealed] = useState(false)
  const [fileWarning, setFileWarning] = useState(false)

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
  const totalAnswered =
    Object.keys(triage).length
    + Object.keys(classification).length
    + Object.keys(techniques).length
    + Object.keys(verdicts).length
  const rating = tollRating(score)

  const reset = () => {
    setTriage({}); setClassification({}); setTechniques({}); setVerdicts({})
    setRevealed(false); setFileWarning(false); setPhase('Evidence triage')
  }

  const toggleDebrief = () => {
    if (revealed) {
      setRevealed(false)
      return
    }
    if (totalAnswered === 0) {
      setFileWarning(true)
      return
    }
    setFileWarning(false)
    setRevealed(true)
    onComplete?.(score)
  }

  const phaseDone: Record<TollPhase, boolean> = {
    'Evidence triage': TOLL_EVIDENCE.every((e) => triage[e.id]),
    'Stage classification': TOLL_STAGES.every((s) => classification[s]),
    'ATT&CK tagging': TOLL_TECHNIQUE_EVIDENCE.every((id) => techniques[id]),
    'Case verdicts': TOLL_VERDICTS.every((_, i) => verdicts[i] !== undefined),
  }

  return (
    <div className="rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-4">
      {/* header */}
      <div className="flex flex-wrap items-center gap-2">
        <FileSearch className="h-4 w-4 text-sd-cobalt-fixed-text" />
        <h3 className="text-sm font-black text-sd-ink">Investigation console — campaign CRIMSON TOLL</h3>
        <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text">Meridian Freight · ~2,000 endpoints</Chip>
        <Chip className="border-sd-line-soft bg-sd-surface/80 text-sd-sec">21 artifacts · 5 are noise</Chip>
        <span className="ml-auto font-mono text-[10px] text-sd-sec-mid">
          {revealed ? `filed · ${score}/100 · ${rating.grade}` : 'evidence locker — triage, classify, tag, judge'}
        </span>
        <button onClick={reset} className="press flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface/80 px-1.5 py-0.5 text-[9px] font-bold text-sd-sec hover:text-sd-ink-2">
          <RotateCcw className="h-2.5 w-2.5" /> reset
        </button>
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-sd-sec">
        You are the on-shift L2. The locker holds every artifact the case produced — including five benign lookalikes that belong to NO stage. Triage each artifact, classify the seven stages with the four-state discipline, tag the technique-bearing artifacts with ATT&CK IDs, then file three case verdicts. Scoring is weighted: triage 35 · classification 35 · tagging 15 · verdicts 15.
      </p>

      {/* phase rail */}
      <div className="mt-3 flex flex-wrap gap-1">
        {TOLL_PHASES.map((p, i) => {
          const active = phase === p
          return (
            <button key={p} onClick={() => setPhase(p)}
              className={cn('press flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[10px] font-bold transition-all',
                active ? 'border-sd-cobalt-mid/50 bg-sd-cobalt-mid/10 text-sd-cobalt-text' : 'border-sd-line bg-sd-surface/60 text-sd-sec-mid hover:text-sd-sec-strong')}>
              <span className={cn('font-mono', phaseDone[p] ? 'text-sd-mint' : 'text-sd-sec-dim')}>{i + 1}</span> {p}
              {phaseDone[p] ? <Check className="h-2.5 w-2.5 text-sd-mint" /> : null}
            </button>
          )
        })}
        <div className="ml-auto flex items-center gap-1.5">
          <Lock className={cn('h-3 w-3', revealed ? 'text-sd-sec-dim' : 'text-sd-sevhigh')} />
          <button
            onClick={toggleDebrief}
            className={cn('press rounded-md border px-2.5 py-1 text-[10px] font-black', revealed ? 'border-sd-line-soft bg-sd-surface/60 text-sd-sec' : 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh')}>
            {revealed ? 'debrief — click to hide' : 'file the case → debrief'}
          </button>
        </div>
      </div>
      {fileWarning && !revealed ? (
        <p className="mt-2 rounded-md border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-2.5 py-1.5 text-[10px] font-semibold text-sd-sevhigh" role="alert">
          File at least one artifact, stage classification, ATT&amp;CK tag, or case verdict before opening the debrief.
        </p>
      ) : null}

      {/* ---------------- phase 1: evidence triage ---------------- */}
      {phase === 'Evidence triage' ? (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] leading-snug text-sd-sec-mid">
            File each artifact where it belongs. The trap: five artifacts are BENIGN (authorized work, baselines, lookalikes) — filing them as signal is how real timelines rot. Filing noise correctly counts exactly as much as filing signal.
          </p>
          {TOLL_EVIDENCE.map((ev) => (
            <TollEvidenceRow key={ev.id} ev={ev} triaged={triage[ev.id]} revealed={revealed}
              onPick={(t) => { setFileWarning(false); setTriage((cur) => ({ ...cur, [ev.id]: t })) }} />
          ))}
          <p className="pt-1 font-mono text-[10px] text-sd-sec-mid">{Object.values(triage).length}/{TOLL_EVIDENCE.length} filed{revealed ? ` · ${triageCorrect} correct` : ''}</p>
        </div>
      ) : null}

      {/* ---------------- phase 2: stage classification ---------------- */}
      {phase === 'Stage classification' ? (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] leading-snug text-sd-sec-mid">
            Based on your triage (and the notes you have revealed so far), classify every stage. <span className="font-bold text-sd-sec-strong">supported</span> — telemetry proves it · <span className="font-bold text-sd-sec-strong">suspected</span> — consistent but unproven · <span className="font-bold text-sd-sec-strong">not observed</span> — no evidence either way · <span className="font-bold text-sd-sec-strong">not applicable</span> — this attack never used it.
          </p>
          {TOLL_CLASSIFICATION.map((c) => {
            const given = classification[c.stage]
            const ok = given === c.status
            return (
              <div key={c.stage} data-testid={`toll-stage-${c.stage.replace(/\s+/g, '-')}`} className="rounded-md border border-sd-line bg-sd-surface/60 p-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-black text-sd-sec">{c.stage}</span>
                  {revealed ? (
                    <>
                      {given ? (
                        <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold', STATUS_TONE[given] ?? '', ok ? '' : 'opacity-70')}>
                          you: {given}{ok ? ' ✓' : ''}
                        </span>
                      ) : (
                        <span className="rounded border border-sd-line-soft bg-sd-base/60 px-1.5 py-0.5 text-[9px] font-bold text-sd-sec-dim">unanswered</span>
                      )}
                      {!ok ? <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold', STATUS_TONE[c.status])}>answer: {c.status}</span> : null}
                    </>
                  ) : null}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {(['supported', 'suspected', 'not-observed', 'not-applicable'] as const).map((o) => (
                    <button key={o} onClick={() => { setFileWarning(false); setClassification((cur) => ({ ...cur, [c.stage]: o })) }}
                      className={cn('press rounded border px-2 py-0.5 text-[9px] font-semibold transition-all',
                        given === o ? STATUS_TONE[o] : 'border-sd-line bg-sd-surface/80 text-sd-sec-mid hover:text-sd-ink-2')}>
                      {o.replace('-', ' ')}
                    </button>
                  ))}
                </div>
                {revealed ? (
                  <p className="mt-1.5 text-[10px] leading-snug text-sd-sec-strong">
                    {ok ? <span className="font-bold text-sd-mint-text">Correct. </span> : <span className="font-bold text-sd-sevcrit-soft">{given ? 'The discipline: ' : `Canonical: ${c.status}. `}</span>}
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
          <p className="text-[10px] leading-snug text-sd-sec-mid">
            Seven artifacts carry a clean technique. Tag each with the ATT&CK ID the BEHAVIOR deserves — the menu holds five distractors; several artifacts could superficially match more than one. The tag names the behavior, the correlation adds the story.
          </p>
          {TOLL_TECHNIQUE_EVIDENCE.map((id) => {
            const ev = TOLL_EVIDENCE.find((e) => e.id === id)!
            const given = techniques[id]
            const ok = given === ev.technique
            return (
              <div key={id} className="rounded-md border border-sd-line bg-sd-surface/60 p-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">{ev.id}</Chip>
                  <Chip>{ev.source}</Chip>
                  <Chip>{ev.ts}</Chip>
                </div>
                <p className="mt-1 font-mono text-[10px] leading-snug text-sd-sec-strong">{ev.text}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {TOLL_TECHNIQUE_OPTIONS.map((o) => (
                    <button key={o} onClick={() => { setFileWarning(false); setTechniques((cur) => ({ ...cur, [id]: o })) }}
                      className={cn('press rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold transition-all',
                        given === o ? 'border-sd-cobalt-deep/50 bg-sd-cobalt-deep/10 text-sd-cobalt-pale' : 'border-sd-line bg-sd-surface/80 text-sd-sec-mid hover:text-sd-ink-2')}>
                      {o.split(' — ')[0]}
                    </button>
                  ))}
                </div>
                {revealed ? (
                  <p className="mt-1.5 text-[10px] leading-snug text-sd-sec-strong">
                    {ok ? <span className="font-bold text-sd-mint-text">Correct — {ev.technique}. </span> : <span className="font-bold text-sd-sevcrit-soft">{given ? 'Canonical tag: ' : 'Unanswered — canonical tag: '}{ev.technique}. </span>}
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
          <p className="text-[10px] leading-snug text-sd-sec-mid">
            The judgment layer — the three questions every reviewer will ask. One correct answer each; the others are the readings that end careers when written into real reports.
          </p>
          {TOLL_VERDICTS.map((v, i) => {
            const given = verdicts[i]
            const ok = given === v.answer
            return (
              <div key={i} className="rounded-md border border-sd-line bg-sd-surface/60 p-2.5">
                <p className="text-[11px] font-bold text-sd-ink-2">{v.q}</p>
                <div className="mt-1.5 space-y-1">
                  {v.options.map((o, oi) => {
                    const chosen = given === oi
                    return (
                      <button key={oi} onClick={() => { setFileWarning(false); setVerdicts((cur) => ({ ...cur, [i]: oi })) }}
                        className={cn('press flex w-full items-start gap-1.5 rounded border px-2 py-1 text-left text-[10px] leading-snug transition-all',
                          chosen ? 'border-sd-cobalt-mid/50 bg-sd-cobalt-mid/10 text-sd-ink' : 'border-sd-line bg-sd-base/60 text-sd-sec hover:text-sd-ink-2')}>
                        <span className="font-mono text-sd-sec-mid">{String.fromCharCode(65 + oi)}.</span> {o}
                      </button>
                    )
                  })}
                </div>
                {revealed ? (
                  <p className="mt-1.5 text-[10px] leading-snug text-sd-sec-strong">
                    {ok ? <span className="font-bold text-sd-mint-text">Correct. </span> : <span className="font-bold text-sd-sevcrit-soft">{given !== undefined ? 'The defensible answer is ' : 'Unanswered — defensible answer is '}{String.fromCharCode(65 + v.answer)}. </span>}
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
        <div className="mt-3 space-y-2 rounded-lg border border-sd-cobalt-mid/30 bg-sd-base/70 p-3" data-testid="toll-debrief">
          <div className="flex flex-wrap items-center gap-2">
            <Trophy className="h-4 w-4 text-sd-sevhigh" />
            <span className="text-sm font-black text-sd-ink">Case filed — {score}/100</span>
            <span className={cn('rounded border px-2 py-0.5 text-[10px] font-black', rating.tone, 'border-current')}>{rating.grade}</span>
            <span className="ml-auto font-mono text-[10px] text-sd-sec-mid">
              triage {triageCorrect}/{TOLL_EVIDENCE.length} · stages {classCorrect}/{TOLL_CLASSIFICATION.length} · tags {techCorrect}/{TOLL_TECHNIQUE_EVIDENCE.length} · verdicts {verdictCorrect}/{TOLL_VERDICTS.length}
            </span>
          </div>
          <p className="text-[11px] leading-snug text-sd-sec-strong">{rating.line}</p>

          <div className="rounded-md border border-sd-line bg-sd-surface/60 p-2.5">
            <SectionLabel icon={ClipboardList}>The canonical timeline</SectionLabel>
            <div className="mt-1.5 space-y-1">
              {TOLL_TIMELINE.map((t, i) => (
                <div key={i} className="flex gap-2 font-mono text-[9.5px] leading-snug">
                  <span className="w-[110px] shrink-0 text-sd-cobalt-fixed-text">{t.ts}</span>
                  <span className="text-sd-sec">{t.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-sd-mint/25 bg-sd-mint/[0.04] p-2.5">
            <SectionLabel icon={Sparkles} tone="text-sd-mint-text">Senior analyst notes — what this case teaches</SectionLabel>
            <ul className="mt-1.5 space-y-1.5">
              {TOLL_SENIOR_NOTES.map((n, i) => (
                <li key={i} className="flex gap-1.5 text-[10px] leading-relaxed text-sd-sec-strong">
                  <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-sd-mint/70" aria-hidden />{n}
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
      revealed && triaged ? (ok ? 'border-sd-mint/40 bg-sd-mint/[0.03]' : 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/[0.03]') : 'border-sd-line bg-sd-surface/60')}>
      <button onClick={() => setOpen(!open)} className="flex w-full items-start gap-2 p-2.5 text-left">
        <ChevronRight className={cn('mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim transition-transform', open && 'rotate-90')} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">{ev.id}</Chip>
            <Chip>{ev.source}</Chip>
            <Chip>{ev.ts}</Chip>
            {ev.technique && revealed ? <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text">{ev.technique.split(' — ')[0]}</Chip> : null}
          </span>
          <span className={cn('mt-1 block font-mono text-[10px] leading-snug', triaged ? 'text-sd-sec-strong' : 'text-sd-sec')}>{ev.text}</span>
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {triaged ? (
            <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold', STATUS_TONE[triaged] ?? '')}>
              {triaged === 'noise' ? 'noise' : triaged}
            </span>
          ) : <span className="text-[9px] font-bold text-sd-sec-dim">unfiled</span>}
          {revealed && triaged ? (ok ? <Check className="h-3.5 w-3.5 text-sd-mint" /> : <X className="h-3.5 w-3.5 text-sd-sevcrit" />) : null}
        </span>
      </button>
      {open ? (
        <div className="border-t border-sd-line/60 p-2 pt-1.5">
          <div className="flex flex-wrap gap-1">
            {allTargets.map((t) => (
              <button key={t} onClick={() => onPick(t)}
                className={cn('press rounded border px-1.5 py-0.5 text-[9px] font-semibold transition-all',
                  triaged === t ? STATUS_TONE[t] ?? 'border-sd-sec-dim bg-sd-line text-sd-ink-2' : 'border-sd-line bg-sd-surface/80 text-sd-sec-mid hover:text-sd-ink-2')}>
                {t === 'noise' ? 'benign / noise' : t}
              </button>
            ))}
          </div>
          {revealed ? (
            <p className="mt-1.5 text-[10px] leading-snug text-sd-sec-strong">
              {ok ? <span className="font-bold text-sd-mint-text">Correct. </span> : <span className="font-bold text-sd-sevcrit-soft">{triaged ? 'Canonical filing: ' : 'Unfiled — canonical filing: '}{ev.stage === 'noise' ? 'benign / noise' : ev.stage}. </span>}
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

export function FrameworkDrill({ id, accent = 'cyan', onComplete }: { id: string; accent?: 'cyan' | 'violet'; onComplete?: (scorePct: number) => void }) {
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
    ? { border: 'border-sd-cobalt-mid/40 border-l-2 border-l-sd-cobalt-mid', bg: 'bg-sd-cobalt-wash/50 dark:bg-sd-cobalt-mid/[0.06]', head: 'text-sd-cobalt-fixed-text', active: 'border-sd-cobalt-mid/50 bg-sd-cobalt-mid/10' }
    : { border: 'border-sd-mint/35 border-l-2 border-l-sd-mint', bg: 'bg-sd-mint-wash/50 dark:bg-sd-mint/[0.05]', head: 'text-sd-mint-text', active: 'border-sd-mint/50 bg-sd-mint/10' }

  const toggleReveal = () => {
    if (revealed) {
      setRevealed(false)
      return
    }
    setRevealed(true)
    if (total > 0) onComplete?.(Math.round((correct / total) * 100))
  }

  return (
    <div className={cn('rounded-lg border p-4', accentCls.border, accentCls.bg)} data-testid={`drill-${drill.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Wrench className={cn('h-4 w-4', accentCls.head)} />
        <h3 className="text-sm font-black text-sd-ink">Field drill — {drill.title}</h3>
        <span className="ml-auto font-mono text-[10px] text-sd-sec-mid">
          {answered}/{total} answered{revealed ? ` · ${correct}/${total} correct` : ''}
        </span>
        <button onClick={() => { setAnswers({}); setRevealed(false); setOpenRound(0) }}
          className="press flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface/80 px-1.5 py-0.5 text-[9px] font-bold text-sd-sec hover:text-sd-ink-2">
          <RotateCcw className="h-2.5 w-2.5" /> reset
        </button>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-sd-sec">{drill.blurb}</p>

      <div className="mt-2.5 space-y-1.5">
        {drill.rounds.map((r, i) => {
          const given = answers[i]
          const ok = given === r.answer
          const options = r.options ?? drill.sharedOptions ?? []
          const open = openRound === i
          return (
            <div key={i} className={cn('rounded-md border transition-all',
              revealed && given !== undefined ? (ok ? 'border-sd-mint/40' : 'border-sd-sevcrit-btn/40') : 'border-sd-line',
              'bg-sd-surface/60')}>
              <button onClick={() => setOpenRound(open ? null : i)} className="flex w-full items-start gap-2 p-2.5 text-left">
                <ChevronDown className={cn('mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim transition-transform', open && 'rotate-180')} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[9px] font-black text-sd-sec-dim">Q{i + 1}</span>
                    {r.tag ? <Chip>{r.tag}</Chip> : null}
                  </span>
                  <span className={cn('mt-0.5 block text-[10.5px] leading-snug', given !== undefined ? 'text-sd-ink-2' : 'text-sd-sec-strong')}>{r.prompt}</span>
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-1.5">
                  {given !== undefined ? (
                    <span className="rounded border border-sd-line-soft bg-sd-base/60 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-strong">
                      {typeof given === 'number' ? options[given]?.split(' — ')[0] : ''}
                    </span>
                  ) : null}
                  {revealed && given !== undefined ? (ok ? <Check className="h-3.5 w-3.5 text-sd-mint" /> : <X className="h-3.5 w-3.5 text-sd-sevcrit" />) : null}
                </span>
              </button>
              {open ? (
                <div className="border-t border-sd-line/60 p-2 pt-1.5">
                  <div className="flex flex-wrap gap-1">
                    {options.map((o, oi) => (
                      <button key={oi} onClick={() => setAnswers((cur) => ({ ...cur, [i]: oi }))}
                        className={cn('press rounded border px-2 py-0.5 text-[9.5px] font-semibold transition-all',
                          given === oi ? accentCls.active + ' text-sd-ink' : 'border-sd-line bg-sd-surface/80 text-sd-sec-mid hover:text-sd-ink-2')}>
                        {o}
                      </button>
                    ))}
                  </div>
                  {revealed && given !== undefined ? (
                    <p className="mt-1.5 text-[10px] leading-snug text-sd-sec-strong">
                      {ok ? <span className="font-bold text-sd-mint-text">Correct — {options[r.answer]}. </span>
                        : <span className="font-bold text-sd-sevcrit-soft">Canonical answer: {options[r.answer]}. </span>}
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
        <button onClick={toggleReveal} disabled={!done && !revealed}
          className={cn('press flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[10px] font-black transition-all',
            done || revealed ? 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh' : 'cursor-not-allowed border-sd-line bg-sd-surface/60 text-sd-sec-dim')}>
          <Unlock className="h-3 w-3" /> {revealed ? 'hide answers' : 'check answers'}
        </button>
        <span className={cn('text-[10px] font-bold', done ? 'text-sd-sec' : 'text-sd-sec-dim')}>
          {done ? 'all rounds answered' : `${total - answered} left`}
        </span>
      </div>

      {revealed ? (
        <div className="mt-2 rounded-md border border-sd-line bg-sd-base/70 p-2.5">
          <p className="text-[11px] leading-snug text-sd-sec-strong">
            <span className={cn('font-black', accentCls.head)}>{correct}/{total} correct.</span> {drill.takeaway}
          </p>
        </div>
      ) : null}
    </div>
  )
}
