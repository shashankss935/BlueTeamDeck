'use client'

// ============================================================
// CyberRange SOC — Academy 6.0 · lesson content panels
// Every structured block of the lesson canvas, restyled for the
// Lesson Studio reading surface:
//   LessonIntro      — why this lesson exists + prereq chips
//   ObjectivesPanel  — what you will be able to do
//   BaselinePanel    — normal vs suspicious (table / stacked)
//   EvidencePanel    — synthetic artifacts, field readings,
//                      supports / does-not-prove boundaries
//   WorkedPanel      — guided investigation timeline
//   MistakesPanel    — traps that burn new analysts
//   PracticePanel    — guided rep + solo challenge
//   InterviewPanel   — level-true interview questions
//   TipsPanel / ReferencesPanel / TakeawayBlock / KillChainChips
//   SummaryPanel     — key points + next-lesson bridge
//   LabCard / ModuleRewind / CapstoneCard
// Data contracts are unchanged (academy-types.ts) — this is a
// presentation-layer redesign only.
// ============================================================

import { useState, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import type {
  AcademyTrack, WorkedInvestigation, LessonPractice, KillChainStage,
  BaselineRow, EvidenceArtifact, LessonRef, LessonSummary,
} from '@/lib/soc/academy-types'
import type { AcademyModule, TrackExtras } from '@/lib/soc/academy-modules'
import type { ExamId } from '@/lib/soc/academy-exam-registry'
import { examMetaById, passMarkById } from '@/lib/soc/academy-exam-registry'
import { domainAllocatedHours, parseDomainWeight, type TrackBenchmark } from '@/lib/soc/academy-cert-benchmarks'
import { modeSpec } from '@/lib/soc/training/types'
import { REWIND_QUESTIONS } from '@/lib/soc/academy-quiz-types'
import { Button } from '@/components/ui/button'
import { Markdown } from './markdown'
import { KnowledgeCheck } from './quiz'
import {
  AlertTriangle, BookMarked, CheckCircle2, ChevronRight, Compass, ExternalLink,
  FileCode, FileSignature, FlaskConical, Link2, ListChecks, MessagesSquare, Milestone,
  PenLine, Play, Puzzle, Route, Scale, Search, Target, Zap,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { launchTrainingScenario } from '@/lib/soc/training/launch-client'

// ---------- shared section chrome ----------

/** The canonical lesson-section header: eyebrow + title + optional hint. */
export function SectionHead({ icon, eyebrow, title, hint, tone = 'cyan' }: {
  icon: ReactNode; eyebrow: string; title: string; hint?: string; tone?: 'cyan' | 'teal' | 'amber' | 'red' | 'violet'
}) {
  const tones: Record<string, string> = {
    cyan: 'text-sd-cobalt-text',
    teal: 'text-sd-mint-text',
    amber: 'text-sd-sevhigh',
    red: 'text-sd-sevcrit',
    violet: 'text-sd-cobalt-text',
  }
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-sd-line pb-2.5">
      <div className="min-w-0">
        <div className={cn('flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em]', tones[tone])}>
          <span className="[&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>
          {eyebrow}
        </div>
        <h3 className="mt-1 text-[16px] font-semibold leading-snug tracking-tight text-sd-ink">{title}</h3>
      </div>
      {hint ? <span className="text-[11px] text-sd-sec-dim">{hint}</span> : null}
    </div>
  )
}

// ---------- why this lesson exists ----------

export function LessonIntro({ intro, prereqs, track, onJump }: {
  intro: string
  prereqs?: string[]
  track: AcademyTrack
  onJump: (lessonIdx: number) => void
}) {
  const chips = (prereqs ?? []).map((p) => {
    const idx = track.lessons.findIndex((l) => l.id === p)
    return { label: idx >= 0 ? track.lessons[idx].title : p, idx }
  })
  return (
    <div>
      <SectionHead icon={<Compass className="h-3.5 w-3.5" />} eyebrow="The on-shift problem" title="Why this lesson exists" />
      <p className="mt-3.5 text-[15px] leading-[1.7] text-sd-sec-strong">{intro}</p>
      {chips.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-sd-sec-dim">Builds on</span>
          {chips.map((c, i) =>
            c.idx >= 0 ? (
              <button
                key={i}
                onClick={() => onJump(c.idx)}
                className="rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-[11px] font-medium text-sd-cobalt-text transition-colors hover:border-sd-cobalt/60"
                title="Jump to this lesson"
              >
                {c.label}
              </button>
            ) : (
              <span key={i} className="rounded border border-sd-line-soft bg-sd-surface2 px-2 py-0.5 text-[11px] text-sd-sec">{c.label}</span>
            ),
          )}
        </div>
      ) : null}
    </div>
  )
}

// ---------- objectives ----------

export function ObjectivesPanel({ objectives }: { objectives: string[] }) {
  return (
    <div>
      <SectionHead icon={<Target className="h-3.5 w-3.5" />} eyebrow="Measurable outcomes" title="After this lesson, you will be able to" />
      <ol className="mt-1 divide-y divide-sd-line-soft">
        {objectives.map((o, i) => (
          <li key={i} className="flex items-start gap-3.5 py-2.5 text-[14.5px] leading-[1.6] text-sd-sec-strong">
            <span className="mt-0.5 w-5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-sd-cobalt-text">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span>{o}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

// ---------- normal vs suspicious baseline ----------

export function BaselinePanel({ baseline }: { baseline: BaselineRow[] }) {
  return (
    <div>
      <SectionHead
        icon={<Scale className="h-3.5 w-3.5" />} tone="amber"
        eyebrow="Before any verdict" title="Normal versus suspicious — build the baseline first"
      />
      <p className="mt-3 text-[13px] leading-relaxed text-sd-sec-mid">
        No single row below is evidence of compromise on its own. Know what the left column looks like in this
        environment, then demand the corroborating evidence in the last column before escalating.
      </p>
      <div className="mt-3.5 hidden overflow-hidden rounded-lg border border-sd-line md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-sd-line bg-sd-surface2">
              <th className="w-[17%] px-3.5 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-sd-sec">Activity</th>
              <th className="w-[27%] px-3.5 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-sd-mint-text">Normal looks like</th>
              <th className="w-[27%] px-3.5 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-sd-sevhigh">Suspicious looks like</th>
              <th className="w-[29%] px-3.5 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-sd-cobalt-text">What settles it</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sd-line-soft bg-sd-surface">
            {baseline.map((b, i) => (
              <tr key={i} className="align-top text-[13px] leading-relaxed">
                <td className="px-3.5 py-3 font-semibold text-sd-ink">{b.context}</td>
                <td className="px-3.5 py-3 text-sd-sec">{b.normal}</td>
                <td className="px-3.5 py-3 text-sd-sec">{b.suspicious}</td>
                <td className="px-3.5 py-3 text-sd-sec-mid">{b.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3.5 divide-y divide-sd-line rounded-lg border border-sd-line bg-sd-surface md:hidden">
        {baseline.map((b, i) => (
          <div key={i} className="p-3.5">
            <div className="text-[13px] font-semibold text-sd-ink">{b.context}</div>
            <dl className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed">
              <div className="flex gap-2.5">
                <dt className="w-[74px] shrink-0 font-mono text-[9.5px] uppercase tracking-wider text-sd-mint-text">Normal</dt>
                <dd className="text-sd-sec">{b.normal}</dd>
              </div>
              <div className="flex gap-2.5">
                <dt className="w-[74px] shrink-0 font-mono text-[9.5px] uppercase tracking-wider text-sd-sevhigh">Suspicious</dt>
                <dd className="text-sd-sec">{b.suspicious}</dd>
              </div>
              <div className="flex gap-2.5">
                <dt className="w-[74px] shrink-0 font-mono text-[9.5px] uppercase tracking-wider text-sd-cobalt-text">Settles it</dt>
                <dd className="text-sd-sec-mid">{b.note}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------- evidence artifacts ----------

const EVIDENCE_KIND_LABEL: Record<EvidenceArtifact['kind'], string> = {
  winevent: 'Windows Event Log', sysmon: 'Sysmon', linux: 'Linux log', edr: 'EDR telemetry',
  netflow: 'NetFlow', dns: 'DNS', pcap: 'PCAP', proxy: 'Proxy log', firewall: 'Firewall log',
  email: 'Email header', entra: 'Entra ID log', cloudtrail: 'CloudTrail', m365: 'M365 audit',
  registry: 'Registry artifact', forensic: 'Forensic artifact', rule: 'Detection rule',
  query: 'Query', zeek: 'Zeek log', dhcp: 'DHCP', other: 'Artifact',
}

export function EvidencePanel({ evidence }: { evidence: EvidenceArtifact[] }) {
  return (
    <div>
      <SectionHead
        icon={<FileCode className="h-3.5 w-3.5" />}
        eyebrow="Read the raw material" title="The evidence you will actually see"
      />
      <p className="mt-3 text-[13px] leading-relaxed text-sd-sec-mid">
        Every artifact below is <span className="font-medium text-sd-sevhigh">synthetic training data</span> written
        for this lesson — realistic in structure and field semantics, not a live capture.
      </p>
      <div className="mt-3.5 space-y-4">
        {evidence.map((ev, i) => (
          <article key={i} className="overflow-hidden rounded-lg border border-sd-line bg-sd-surface">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line bg-sd-surface2 px-4 py-2">
              <div className="min-w-0">
                <div className="truncate text-[12.5px] font-semibold text-sd-ink">{ev.label}</div>
                <div className="truncate text-[10.5px] text-sd-sec-mid">{ev.source}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-wide">
                <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-px text-sd-sec">
                  {EVIDENCE_KIND_LABEL[ev.kind]}
                </span>
                <span className="rounded border border-sd-sevhigh-btn/35 px-1.5 py-px text-sd-sevhigh">
                  synthetic
                </span>
              </div>
            </header>
            <pre className="overflow-x-auto bg-sd-base px-4 py-3 font-mono text-[11.5px] leading-relaxed text-sd-sec-strong">{ev.content}</pre>
            {ev.fields?.length ? (
              <div className="border-t border-sd-line px-4 py-3">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-sd-sec-dim">Reading the fields</div>
                <dl className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                  {ev.fields.map((f, j) => (
                    <div key={j} className="flex gap-2.5 text-[12px] leading-relaxed">
                      <dt className="w-[34%] shrink-0 truncate font-mono font-semibold text-sd-cobalt-text" title={f.name}>{f.name}</dt>
                      <dd className="text-sd-sec">{f.meaning}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
            <div className="grid divide-y divide-sd-line border-t border-sd-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="px-4 py-3">
                <div className="font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-sd-mint-text">Supports (when correlated)</div>
                <p className="mt-1 text-[12px] leading-relaxed text-sd-sec">{ev.proves}</p>
              </div>
              <div className="px-4 py-3">
                <div className="font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-sd-sevcrit">Does not prove alone</div>
                <p className="mt-1 text-[12px] leading-relaxed text-sd-sec">{ev.doesNotProve}</p>
              </div>
            </div>
            {ev.correlateWith?.length ? (
              <footer className="flex flex-wrap items-center gap-1.5 border-t border-sd-line-soft bg-sd-surface2/50 px-4 py-2">
                <span className="flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-sd-sec-dim"><Link2 className="h-3 w-3" /> correlate with</span>
                {ev.correlateWith.map((c, j) => (
                  <span key={j} className="rounded border border-sd-line bg-sd-surface px-1.5 py-px text-[10px] text-sd-sec">{c}</span>
                ))}
              </footer>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  )
}

// ---------- worked investigation ----------

export function WorkedPanel({ worked }: { worked: WorkedInvestigation }) {
  return (
    <div>
      <SectionHead
        icon={<Search className="h-3.5 w-3.5" />} tone="cyan"
        eyebrow="Watch the reasoning" title="Worked investigation"
        hint="then repeat it on shift"
      />
      <div className="mt-3.5 space-y-4">
        <div className="rounded-lg border border-sd-line bg-sd-surface2/60 px-4 py-3">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-sd-sec-dim">The situation handed to you</div>
          <p className="mt-1 text-[14px] leading-[1.65] text-sd-ink">{worked.scenario}</p>
        </div>
        <ol className="divide-y divide-sd-line-soft border-y border-sd-line">
          {worked.steps.map((st, i) => (
            <li key={i} className="flex items-start gap-3.5 py-3">
              <span className="mt-0.5 w-5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-sd-cobalt-text">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-semibold text-sd-ink">{st.action}</div>
                <p className="mt-0.5 text-[13.5px] leading-[1.65] text-sd-sec">{st.detail}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="rounded-lg border border-sd-mint/30 bg-sd-mint-wash/50 px-4 py-3">
          <div className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-sd-mint-text">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verdict — and the evidence behind it
          </div>
          <p className="mt-1 text-[13.5px] leading-[1.65] text-sd-sec-strong">{worked.verdict}</p>
        </div>
      </div>
    </div>
  )
}

// ---------- common mistakes ----------

export function MistakesPanel({ mistakes }: { mistakes: string[] }) {
  return (
    <div>
      <SectionHead
        icon={<AlertTriangle className="h-3.5 w-3.5" />} tone="red"
        eyebrow="Traps that burn new analysts" title="Common mistakes"
      />
      <ul className="mt-1 divide-y divide-sd-line-soft">
        {mistakes.map((m, i) => (
          <li key={i} className="flex items-start gap-3 py-2.5 text-[13.5px] leading-[1.65] text-sd-sec-strong">
            <span className="mt-0.5 w-4 shrink-0 font-mono text-[11px] font-bold text-sd-sevcrit">✕</span>
            <span>{m}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- practice ----------

export function PracticePanel({ practice }: { practice: LessonPractice; lessonId?: string }) {
  return (
    <div>
      <SectionHead
        icon={<PenLine className="h-3.5 w-3.5" />} tone="teal"
        eyebrow="Put in the reps" title="Practice — guided, then solo"
      />
      <div className="mt-3.5 grid divide-y divide-sd-line overflow-hidden rounded-lg border border-sd-line bg-sd-surface md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="p-4">
          <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-sd-mint-text">
            <PenLine className="h-3.5 w-3.5" /> Guided practice · scaffolding on
          </div>
          <p className="mt-2 text-[13.5px] leading-[1.65] text-sd-sec-strong">{practice.guided}</p>
        </div>
        <div className="p-4">
          <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-sd-cobalt-text">
            <Zap className="h-3.5 w-3.5" /> Your challenge · solo rep
          </div>
          <p className="mt-2 text-[13.5px] leading-[1.65] text-sd-sec-strong">{practice.challenge}</p>
        </div>
      </div>
    </div>
  )
}

// ---------- interview preparation ----------

export function InterviewPanel({ interview, tier }: { interview: string[]; tier: string }) {
  return (
    <div>
      <SectionHead
        icon={<MessagesSquare className="h-3.5 w-3.5" />} tone="violet"
        eyebrow="Say it out loud" title="Interview preparation"
        hint={`realistic ${tier}-level questions`}
      />
      <ol className="mt-1 divide-y divide-sd-line-soft">
        {interview.map((q, i) => (
          <li key={i} className="flex items-start gap-3.5 py-2.5 text-[13.5px] leading-[1.65] text-sd-sec-strong">
            <span className="mt-0.5 w-5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-sd-cobalt-text">{String(i + 1).padStart(2, '0')}</span>
            <span>{q}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 border-t border-sd-line-soft pt-3 text-[12px] leading-relaxed text-sd-sec-mid">
        Strong answers name the evidence, state what it cannot prove, and finish with the next action.
      </p>
    </div>
  )
}

// ---------- field tips ----------

export function TipsPanel({ tips }: { tips: string[] }) {
  return (
    <div>
      <SectionHead icon={<Zap className="h-3.5 w-3.5" />} tone="amber" eyebrow="From the SOC floor" title="Field tips" />
      <ul className="mt-1 divide-y divide-sd-line-soft">
        {tips.map((tip, i) => (
          <li key={i} className="flex items-start gap-3 py-2.5 text-[13.5px] leading-[1.6] text-sd-sec-strong">
            <span className="mt-0.5 font-mono text-[12px] font-bold text-sd-sevhigh">›</span>
            <span>{tip}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- references ----------

export function ReferencesPanel({ refs }: { refs: LessonRef[] }) {
  return (
    <div>
      <SectionHead icon={<BookMarked className="h-3.5 w-3.5" />} eyebrow="Go to the source" title="References" />
      <ul className="mt-1 divide-y divide-sd-line-soft">
        {refs.map((r, i) => (
          <li key={i} className="flex items-start gap-3 py-2.5 text-[13px] leading-relaxed">
            <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-sd-sec-dim" />
            <div>
              <span className="font-semibold text-sd-ink">{r.label}</span>
              {r.note ? <span className="text-sd-sec-mid"> — {r.note}</span> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- takeaway ----------

export function TakeawayBlock({ takeaway }: { takeaway: string }) {
  return (
    <div className="rounded-lg border border-sd-line bg-sd-surface2/70 p-4">
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-sd-cobalt-text">
        <Zap className="h-3.5 w-3.5" /> Key takeaway — how you will use this on shift
      </div>
      <p className="mt-2 text-[14.5px] font-medium leading-[1.7] text-sd-ink">{takeaway}</p>
    </div>
  )
}

// ---------- kill-chain chips ----------

export function KillChainChips({ stages }: { stages: KillChainStage[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">
        <Milestone className="h-3 w-3" /> kill-chain evidence
      </span>
      {stages.map((s) => (
        <span key={s} className="rounded border border-sd-line bg-sd-surface px-2 py-0.5 font-mono text-[10px] text-sd-sec">{s}</span>
      ))}
    </div>
  )
}

// ---------- structured summary + next lesson ----------

export function SummaryPanel({ summary, nextLesson }: { summary: LessonSummary; nextLesson?: { title: string; onJump: () => void }; done: boolean }) {
  return (
    <div>
      <SectionHead
        icon={<ListChecks className="h-3.5 w-3.5" />} tone="cyan"
        eyebrow="Lock it in" title="Lesson summary — what you can now do"
      />
      <ul className="mt-1 divide-y divide-sd-line-soft">
        {summary.keyPoints.map((k, i) => (
          <li key={i} className="flex items-start gap-2.5 py-2.5 text-[13.5px] leading-relaxed text-sd-sec-strong">
            <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-sd-cobalt-text" />
            <span>{k}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t border-sd-line pt-3 text-[13px] leading-relaxed text-sd-sec">
        <span className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">Where this goes next: </span>{summary.next}
      </p>
      {nextLesson ? (
        <button
          onClick={nextLesson.onJump}
          className="group mt-3.5 flex w-full items-center justify-between gap-3 rounded-lg border border-sd-line bg-sd-surface px-4 py-3 text-left transition-colors hover:border-sd-cobalt/60"
        >
          <div className="min-w-0">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-sd-sec-dim">Up next in this course</div>
            <div className="truncate text-[13px] font-semibold text-sd-ink group-hover:text-sd-cobalt-text">{nextLesson.title}</div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-sd-sec-dim transition-colors group-hover:text-sd-cobalt-text" />
        </button>
      ) : null}
    </div>
  )
}

// ---------- hands-on lab card ----------

export function LabCard({ lab, title, tone = 'amber' }: { lab: AcademyModule['lab']; title: string; tone?: 'amber' | 'teal' | 'red' }) {
  const { setTrainingPreset, setView, pushNotif } = useSoc(useShallow((s) => ({ setTrainingPreset: s.setTrainingPreset, setView: s.setView, pushNotif: s.pushNotif })))
  const [busy, setBusy] = useState(false)
  const toneText = tone === 'teal' ? 'text-sd-mint-text' : tone === 'red' ? 'text-sd-sevcrit' : 'text-sd-sevhigh'
  return (
    <div className="rounded-lg border border-sd-line bg-sd-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className={cn('flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider', toneText)}>
            <FlaskConical className="h-3.5 w-3.5" /> Hands-on lab — practice in the SOC
          </div>
          <p className="mt-1 text-[13.5px] font-medium leading-snug text-sd-ink">{title}</p>
          <p className="mt-1 font-mono text-[10px] text-sd-sec-dim">
            {lab.level} · {modeSpec(lab.mode).name} · {lab.difficulty} · {lab.length} · {lab.categories.join(', ')}
          </p>
        </div>
        <Button size="sm" disabled={busy} className="h-8 shrink-0 bg-sd-cobalt-btn px-3 text-[11.5px] font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep disabled:opacity-60"
          onClick={() => {
            setBusy(true)
            void launchTrainingScenario(
              { ...lab, autoStart: true },
              { setTrainingPreset, setView, pushNotif, label: title },
            ).finally(() => setBusy(false))
          }}>
          <Play className="mr-1.5 h-3 w-3" /> {busy ? 'Launching…' : 'Open Training Lab'}
        </Button>
      </div>
    </div>
  )
}

// ---------- module rewind ----------

export function ModuleRewind({ track, mod, modIdx, count }: { track: AcademyTrack; mod: AcademyModule; modIdx: number; count: number }) {
  const lessons = mod.lessonIds.map((id) => track.lessons.find((l) => l.id === id)).filter(Boolean) as AcademyTrack['lessons']
  const takeaways = lessons.flatMap((l) => l.tips.slice(0, 1))
  return (
    <div className="rounded-lg border border-sd-line bg-sd-surface p-5">
      <div className="border-b border-sd-line pb-3">
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-sd-mint-text">
          <Route className="h-3.5 w-3.5" /> Module {modIdx + 1} of {count} · assessment
        </div>
        <h3 className="mt-1 text-[16px] font-semibold text-sd-ink">Topic Rewind — {mod.title}</h3>
      </div>
      <p className="mt-3 text-[12.5px] text-sd-sec-mid">Before moving on, lock in the key field lessons from this module:</p>
      <ul className="mt-2 divide-y divide-sd-line-soft">
        {takeaways.map((t, i) => (
          <li key={i} className="flex items-start gap-2.5 py-2 text-[13px] leading-relaxed text-sd-sec-strong">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint-text" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-3">
        <KnowledgeCheck kind="rewind" id={mod.id} />
        <LabCard lab={mod.lab} title={mod.labTitle} tone="teal" />
      </div>
    </div>
  )
}

// ---------- capstone ----------

export function CapstoneCard({ capstone, onOpenExam }: { capstone: TrackExtras['capstone']; onOpenExam: (id: ExamId) => void }) {
  const examId = capstone.examId
  const exam = examId ? examMetaById(examId) : undefined
  return (
    <div className="rounded-lg border border-sd-line bg-sd-surface p-5">
      <div className="border-b border-sd-line pb-3">
        <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-sd-sevcrit">
          <Puzzle className="h-3.5 w-3.5" /> Capstone challenge · no hand-holding
        </div>
        <h3 className="mt-1 text-[16px] font-semibold text-sd-ink">{capstone.title}</h3>
      </div>
      <p className="mt-3 text-[13.5px] leading-[1.65] text-sd-sec">{capstone.blurb}</p>
      {capstone.lab ? (
        <div className="mt-4">
          <LabCard lab={capstone.lab} title="Everything from this path, under real shift conditions." tone="red" />
        </div>
      ) : exam ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sd-line bg-sd-surface2/60 p-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-sd-sevcrit">
              <FileSignature className="h-3.5 w-3.5" /> Final assessment — graded on the server
            </div>
            <p className="mt-1 text-[13.5px] leading-snug text-sd-ink">Everything from this path, scored in one sitting.</p>
            <p className="mt-0.5 font-mono text-[10px] text-sd-sec-dim">
              {exam.name} · {exam.count} questions · pass {passMarkById(exam.id)}
            </p>
          </div>
          <Button size="sm" className="h-8 shrink-0 bg-sd-cobalt-btn px-3 text-[11.5px] font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep" onClick={() => onOpenExam(exam.id)}>
            <Play className="mr-1.5 h-3 w-3" /> Start the assessment
          </Button>
        </div>
      ) : null}
    </div>
  )
}

// ---------- market certification blueprint & exam traps (collapsible) ----------

export function CertBenchmarkPanel({ benchmark, defaultOpen = false }: { benchmark: TrackBenchmark; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-lg border border-sd-line bg-sd-surface">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-sd-surface2/60">
        <div className="flex items-center gap-2">
          <Scale className="h-3.5 w-3.5 text-sd-cobalt-text" />
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-sd-ink">
            Market cert blueprint & exam traps · {benchmark.trackCode}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {benchmark.primaryEquivalents.slice(0, 2).map((eq) => (
            <span key={eq} className="rounded border border-sd-line-soft bg-sd-base/60 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec-mid">
              {eq}
            </span>
          ))}
          <ChevronRight className="h-3.5 w-3.5 text-sd-sec-dim transition-transform group-open:rotate-90" />
        </div>
      </summary>
      <div className="space-y-4 border-t border-sd-line px-4 py-4">
        <div className="rounded-md border border-sd-line bg-sd-base/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-sd-ink">
              Syllabus Time &amp; Lab Budget
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded border border-sd-cobalt/35 bg-sd-cobalt-wash px-1.5 py-0.5 font-mono text-[9.5px] text-sd-cobalt-text">
                {benchmark.syllabusHours.vmLabCount} VM lab{benchmark.syllabusHours.vmLabCount === 1 ? '' : 's'}
                {benchmark.syllabusHours.artifactPackCount > 0 ? ` · ${benchmark.syllabusHours.artifactPackCount} pack${benchmark.syllabusHours.artifactPackCount === 1 ? '' : 's'} (${benchmark.syllabusHours.artifactTaskCount} tasks)` : ''}
                {` · ${benchmark.syllabusHours.capstoneCount} capstone`}
              </span>
              <span className="rounded border border-sd-mint/35 bg-sd-mint/10 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-mint-text">
                {benchmark.examPool.mcqPool} MCQ · {benchmark.examPool.pbqPool} PBQ · {benchmark.examPool.overlap} overlap
              </span>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Reading & Worked', val: `${benchmark.syllabusHours.theoryHours.toFixed(1)}h` },
              { label: 'Hands-on Labs', val: `${benchmark.syllabusHours.labHours.toFixed(1)}h` },
              { label: 'Exam Prep', val: `${benchmark.syllabusHours.examPrepHours.toFixed(1)}h` },
              { label: 'Total Study', val: `${benchmark.syllabusHours.totalHours.toFixed(1)}h` },
            ].map((item) => (
              <div key={item.label} className="rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5">
                <div className="font-mono text-[9px] uppercase tracking-[0.06em] text-sd-sec-dim">{item.label}</div>
                <div className="font-mono text-[13px] font-bold tabular-nums text-sd-ink">{item.val}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-snug text-sd-sec-mid">{benchmark.syllabusHours.labBreakdown}</p>
        </div>

        <div className="space-y-2">
          <div
            role="img"
            aria-label={`Domain weights: ${benchmark.domains.map((d) => `${d.name} ${d.weight}`).join(', ')}`}
            className="flex h-2 w-full overflow-hidden rounded-full bg-sd-surface2"
          >
            {benchmark.domains.map((d, i) => {
              const barColors = ['bg-sd-cobalt', 'bg-sd-mint', 'bg-sd-accent', 'bg-sd-sec-mid']
              return (
                <div
                  key={d.name}
                  style={{ width: `${parseDomainWeight(d.weight)}%` }}
                  className={cn(barColors[i % barColors.length], 'h-full')}
                  title={`${d.name}: ${d.weight}`}
                />
              )
            })}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {benchmark.domains.map((d) => (
              <div key={d.name} className="rounded-md border border-sd-line bg-sd-base/50 p-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px] font-semibold text-sd-ink">{d.name}</span>
                  <span className="shrink-0 font-mono text-[10px] font-bold tabular-nums text-sd-cobalt-text">
                    {d.weight} · ~{domainAllocatedHours(benchmark.syllabusHours.totalHours, d.weight).toFixed(1)}h
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-sd-sec-mid">{d.focus}</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-sd-sevhigh">
            High-yield exam traps
          </div>
          <ul className="space-y-1.5">
            {benchmark.examTraps.map((trap, i) => (
              <li key={i} className="flex items-start gap-2 text-[12px] leading-relaxed text-sd-sec-strong">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-sevhigh" />
                <span>{trap}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-sd-cobalt-text">
            Quick-reference cheat sheet
          </div>
          <div className="overflow-hidden rounded-md border border-sd-line">
            <table className="w-full text-left text-[11.5px]">
              <tbody className="divide-y divide-sd-line">
                {benchmark.cheatSheet.map((row) => (
                  <tr key={row.key} className="bg-sd-base/40">
                    <td className="w-[34%] px-3 py-2 align-top font-mono text-[10.5px] font-semibold text-sd-ink">{row.key}</td>
                    <td className="px-3 py-2 font-mono text-[10.5px] leading-relaxed text-sd-sec">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {benchmark.practicalParity?.length ? (
          <div>
            <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-sd-mint-text">
              Practical exam parity &amp; real-world toolchains
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {benchmark.practicalParity.map((p) => (
                <div key={p.cert} className="rounded-md border border-sd-line bg-sd-base/50 p-2.5">
                  <div className="text-[12px] font-semibold text-sd-ink">{p.cert}</div>
                  <p className="mt-1 text-[11px] leading-snug text-sd-sec-mid">{p.format}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {p.tools.map((tool) => (
                      <span key={tool} className="rounded border border-sd-line-soft bg-sd-surface px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec">
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {benchmark.reportRubric?.length ? (
          <div>
            <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-sd-cobalt-text">
              Incident report rubric (SAL2 · BTL2 · CDSA)
            </div>
            <ul className="space-y-1">
              {benchmark.reportRubric.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-sd-sec-strong">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-mint-text" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="rounded-md border border-sd-line bg-sd-surface2/50 px-3 py-2 text-[11.5px] leading-relaxed text-sd-sec-strong">
          <strong className="text-sd-ink">Study method:</strong> {benchmark.studyMethod}
        </p>
      </div>
    </details>
  )
}

// ---------- module rewind metadata helper for the studio ----------

export function rewindQuestionCount(): number {
  return REWIND_QUESTIONS
}

// re-export the markdown renderer for the studio's concept sections
export { Markdown }
