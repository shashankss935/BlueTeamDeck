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

import type { ReactNode } from 'react'
import { useSoc } from '@/store/soc-client'
import type {
  AcademyTrack, WorkedInvestigation, LessonPractice, KillChainStage,
  BaselineRow, EvidenceArtifact, LessonRef, LessonSummary,
} from '@/lib/soc/academy-types'
import type { AcademyModule, TrackExtras } from '@/lib/soc/academy-modules'
import type { ExamId } from '@/lib/soc/academy-exam-registry'
import { examMetaById, passMarkById } from '@/lib/soc/academy-exam-registry'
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

// ---------- shared section chrome ----------

/** The canonical lesson-section header: eyebrow + icon + title + hint. */
export function SectionHead({ icon, eyebrow, title, hint, tone = 'cyan' }: {
  icon: ReactNode; eyebrow: string; title: string; hint?: string; tone?: 'cyan' | 'teal' | 'amber' | 'red' | 'violet'
}) {
  const tones: Record<string, string> = {
    cyan: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
    teal: 'text-teal-300 border-teal-500/30 bg-teal-500/10',
    amber: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
    red: 'text-red-300 border-red-500/30 bg-red-500/10',
    violet: 'text-violet-300 border-violet-500/30 bg-violet-500/10',
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border', tones[tone])}>{icon}</span>
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">{eyebrow}</div>
        <h3 className="text-[16.5px] font-bold leading-snug text-zinc-100">{title}</h3>
      </div>
      {hint ? <span className="hidden text-[10.5px] text-zinc-600 sm:inline">— {hint}</span> : null}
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
      <SectionHead icon={<Compass className="h-4.5 w-4.5" />} eyebrow="The on-shift problem" title="Why this lesson exists" />
      <p className="mt-3 border-l-2 border-cyan-500/40 pl-4 text-[15px] leading-8 text-zinc-300">{intro}</p>
      {chips.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 pl-6 sm:pl-[26px]">
          <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-zinc-600">Builds on</span>
          {chips.map((c, i) =>
            c.idx >= 0 ? (
              <button
                key={i}
                onClick={() => onJump(c.idx)}
                className="rounded-full border border-cyan-500/30 bg-cyan-500/5 px-2.5 py-1 text-[10.5px] font-medium text-cyan-300 transition-all hover:border-cyan-400 hover:bg-cyan-500/10"
                title="Jump to this lesson"
              >
                {c.label}
              </button>
            ) : (
              <span key={i} className="rounded-full border border-zinc-700 bg-zinc-900/60 px-2.5 py-1 text-[10.5px] text-zinc-400">{c.label}</span>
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
      <SectionHead icon={<Target className="h-4.5 w-4.5" />} eyebrow="Measurable outcomes" title="After this lesson, you will be able to" />
      <ul className="mt-3.5 space-y-2.5">
        {objectives.map((o, i) => (
          <li key={i} className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3.5 py-2.5 text-[14px] leading-relaxed text-zinc-300">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-teal-500/40 bg-teal-500/10 font-mono text-[10px] font-bold text-teal-300">
              {i + 1}
            </span>
            <span>{o}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- normal vs suspicious baseline ----------

export function BaselinePanel({ baseline }: { baseline: BaselineRow[] }) {
  return (
    <div>
      <SectionHead
        icon={<Scale className="h-4.5 w-4.5" />} tone="amber"
        eyebrow="Before any verdict" title="Normal versus suspicious — build the baseline first"
      />
      <p className="mt-3 text-[13px] leading-relaxed text-zinc-500">
        No single row below is evidence of compromise on its own. The analyst&apos;s job is to know what the
        left column looks like in this environment, then demand the corroborating evidence named in the
        last column before moving an activity toward the right column.
      </p>
      {/* table on md+ */}
      <div className="mt-4 hidden overflow-hidden rounded-2xl border border-zinc-800 md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-900/70">
              <th className="w-[17%] px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">Activity</th>
              <th className="w-[27%] px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-teal-400">Normal looks like</th>
              <th className="w-[27%] px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-400">Suspicious looks like</th>
              <th className="w-[29%] px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-cyan-400">What settles it</th>
            </tr>
          </thead>
          <tbody>
            {baseline.map((b, i) => (
              <tr key={i} className={cn('border-b border-zinc-800/60 align-top text-[13px] leading-relaxed last:border-0', i % 2 === 1 && 'bg-zinc-900/25')}>
                <td className="px-3.5 py-3 font-semibold text-zinc-200">{b.context}</td>
                <td className="px-3.5 py-3 text-zinc-400">{b.normal}</td>
                <td className="px-3.5 py-3 text-zinc-400">{b.suspicious}</td>
                <td className="px-3.5 py-3 text-zinc-500">{b.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* stacked cards below md */}
      <div className="mt-4 space-y-2.5 md:hidden">
        {baseline.map((b, i) => (
          <div key={i} className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-3.5">
            <div className="text-[13px] font-bold text-zinc-100">{b.context}</div>
            <dl className="mt-2 space-y-2 text-[12.5px] leading-relaxed">
              <div className="flex gap-2.5">
                <dt className="w-[78px] shrink-0 text-[9.5px] font-bold uppercase tracking-wider text-teal-400">Normal</dt>
                <dd className="text-zinc-400">{b.normal}</dd>
              </div>
              <div className="flex gap-2.5">
                <dt className="w-[78px] shrink-0 text-[9.5px] font-bold uppercase tracking-wider text-amber-400">Suspicious</dt>
                <dd className="text-zinc-400">{b.suspicious}</dd>
              </div>
              <div className="flex gap-2.5">
                <dt className="w-[78px] shrink-0 text-[9.5px] font-bold uppercase tracking-wider text-cyan-400">Settles it</dt>
                <dd className="text-zinc-500">{b.note}</dd>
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
        icon={<FileCode className="h-4.5 w-4.5" />}
        eyebrow="Read the raw material" title="The evidence you will actually see"
      />
      <p className="mt-3 text-[13px] leading-relaxed text-zinc-500">
        Every artifact below is <span className="font-semibold text-amber-300">synthetic training data</span> written
        for this lesson — realistic in structure and field semantics, but not a real capture. Learn to read the
        fields, then learn what the record can and cannot prove on its own.
      </p>
      <div className="mt-4 space-y-4">
        {evidence.map((ev, i) => (
          <article key={i} className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/60">
            {/* terminal-style header */}
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/70 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="flex shrink-0 gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-bold text-zinc-200">{ev.label}</div>
                  <div className="truncate text-[10.5px] text-zinc-500">{ev.source}</div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                  {EVIDENCE_KIND_LABEL[ev.kind]}
                </span>
                <span className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-300">
                  synthetic
                </span>
              </div>
            </header>
            <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[11.5px] leading-relaxed text-zinc-300">{ev.content}</pre>
            {ev.fields?.length ? (
              <div className="border-t border-zinc-800/70 px-4 py-3.5">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-zinc-500">Reading the fields</div>
                <dl className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {ev.fields.map((f, j) => (
                    <div key={j} className="flex gap-2.5 text-[12px] leading-relaxed">
                      <dt className="w-[34%] shrink-0 truncate font-mono font-bold text-cyan-300/90" title={f.name}>{f.name}</dt>
                      <dd className="text-zinc-400">{f.meaning}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
            <div className="grid gap-px border-t border-zinc-800/70 bg-zinc-800/60 sm:grid-cols-2">
              <div className="bg-zinc-900/50 px-4 py-3">
                <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-teal-400">Supports (when correlated)</div>
                <p className="mt-1 text-[12px] leading-relaxed text-zinc-400">{ev.proves}</p>
              </div>
              <div className="bg-zinc-900/50 px-4 py-3">
                <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-red-400">Does not prove alone</div>
                <p className="mt-1 text-[12px] leading-relaxed text-zinc-400">{ev.doesNotProve}</p>
              </div>
            </div>
            {ev.correlateWith?.length ? (
              <footer className="flex flex-wrap items-center gap-1.5 border-t border-zinc-800/70 px-4 py-2.5">
                <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600"><Link2 className="h-3 w-3" /> correlate with</span>
                {ev.correlateWith.map((c, j) => (
                  <span key={j} className="rounded-full border border-zinc-700 bg-zinc-900/70 px-2 py-0.5 text-[10px] text-zinc-400">{c}</span>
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
        icon={<Search className="h-4.5 w-4.5" />} tone="cyan"
        eyebrow="Watch the reasoning" title="Worked investigation"
        hint="then repeat it on shift"
      />
      <div className="mt-3.5 rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.03] p-4 sm:p-5">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">
          <div className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-zinc-500">The situation handed to you</div>
          <p className="mt-1.5 text-[14px] leading-7 text-zinc-300">{worked.scenario}</p>
        </div>
        <ol className="relative ml-4 mt-5 space-y-5 border-l border-zinc-800 pl-0">
          {worked.steps.map((st, i) => (
            <li key={i} className="relative ml-5">
              <span className="absolute -left-[30px] flex h-[22px] w-[22px] items-center justify-center rounded-full border border-cyan-500/50 bg-zinc-950 font-mono text-[9.5px] font-bold text-cyan-300">
                {i + 1}
              </span>
              <div className="text-[13.5px] font-bold text-zinc-100">{st.action}</div>
              <p className="mt-1 text-[13.5px] leading-7 text-zinc-400">{st.detail}</p>
            </li>
          ))}
        </ol>
        <div className="mt-5 rounded-xl border border-teal-500/25 bg-teal-500/5 p-4">
          <div className="flex items-center gap-2 text-[9.5px] font-bold uppercase tracking-[0.16em] text-teal-300">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verdict — and the evidence behind it
          </div>
          <p className="mt-1.5 text-[13.5px] leading-7 text-zinc-300">{worked.verdict}</p>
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
        icon={<AlertTriangle className="h-4.5 w-4.5" />} tone="red"
        eyebrow="Traps that burn new analysts" title="Common mistakes"
      />
      <div className="mt-3.5 rounded-2xl border border-red-500/20 bg-red-500/[0.03] p-4 sm:p-5">
        <ul className="space-y-3">
          {mistakes.map((m, i) => (
            <li key={i} className="flex items-start gap-3 text-[13.5px] leading-7 text-zinc-300">
              <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-red-500/40 bg-red-500/10 font-mono text-[10px] font-bold text-red-300">✕</span>
              <span>{m}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

// ---------- practice ----------

export function PracticePanel({ practice }: { practice: LessonPractice }) {
  return (
    <div>
      <SectionHead
        icon={<PenLine className="h-4.5 w-4.5" />} tone="teal"
        eyebrow="Put in the reps" title="Practice — guided, then solo"
      />
      <div className="mt-3.5 grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-teal-500/25 bg-teal-500/[0.03] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-teal-300">
            <PenLine className="h-3.5 w-3.5" /> Guided practice
            <span className="rounded-full bg-teal-500/10 px-1.5 py-px text-[8.5px]">scaffolding on</span>
          </div>
          <p className="mt-2.5 text-[13.5px] leading-7 text-zinc-300">{practice.guided}</p>
        </div>
        <div className="rounded-2xl border border-violet-500/25 bg-violet-500/[0.03] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-300">
            <Zap className="h-3.5 w-3.5" /> Your challenge
            <span className="rounded-full bg-violet-500/10 px-1.5 py-px text-[8.5px]">solo rep</span>
          </div>
          <p className="mt-2.5 text-[13.5px] leading-7 text-zinc-300">{practice.challenge}</p>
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
        icon={<MessagesSquare className="h-4.5 w-4.5" />} tone="violet"
        eyebrow="Say it out loud" title="Interview preparation"
        hint={`realistic ${tier}-level questions`}
      />
      <div className="mt-3.5 rounded-2xl border border-violet-500/20 bg-violet-500/[0.03] p-4 sm:p-5">
        <ol className="space-y-3">
          {interview.map((q, i) => (
            <li key={i} className="flex items-start gap-3 text-[13.5px] leading-7 text-zinc-300">
              <span className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-violet-500/40 bg-zinc-950 font-mono text-[9.5px] font-bold text-violet-300">{i + 1}</span>
              <span>{q}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/40 p-3 text-[11.5px] leading-relaxed text-zinc-500">
          Strong answers name the evidence, state what it cannot prove, and finish with the next action — practice
          that shape rather than memorizing sentences.
        </p>
      </div>
    </div>
  )
}

// ---------- field tips ----------

export function TipsPanel({ tips }: { tips: string[] }) {
  return (
    <div>
      <SectionHead icon={<Zap className="h-4.5 w-4.5" />} tone="amber" eyebrow="From the SOC floor" title="Field tips" />
      <div className="mt-3.5 space-y-2.5">
        {tips.map((tip, i) => (
          <div key={i} className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-zinc-300">
            <span className="mt-0.5 font-mono text-[13px] font-bold text-amber-300/80">›</span>
            <span>{tip}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------- references ----------

export function ReferencesPanel({ refs }: { refs: LessonRef[] }) {
  return (
    <div>
      <SectionHead icon={<BookMarked className="h-4.5 w-4.5" />} eyebrow="Go to the source" title="References" />
      <ul className="mt-3.5 divide-y divide-zinc-800/70 rounded-2xl border border-zinc-800 bg-zinc-900/30">
        {refs.map((r, i) => (
          <li key={i} className="flex items-start gap-3 px-4 py-3 text-[13px] leading-relaxed">
            <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-zinc-600" />
            <div>
              <span className="font-semibold text-zinc-200">{r.label}</span>
              {r.note ? <span className="text-zinc-500"> — {r.note}</span> : null}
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
    <div className="relative overflow-hidden rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-cyan-500/10 via-cyan-500/5 to-transparent p-5">
      <div className="flex items-center gap-2">
        <Zap className="h-4 w-4 text-cyan-300" />
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-300">Key takeaway — how you will use this on shift</span>
      </div>
      <p className="mt-2.5 text-[15px] font-medium leading-8 text-zinc-200">{takeaway}</p>
    </div>
  )
}

// ---------- kill-chain chips ----------

export function KillChainChips({ stages }: { stages: KillChainStage[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-600">
        <Milestone className="h-3 w-3" /> kill-chain evidence
      </span>
      {stages.map((s) => (
        <span key={s} className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-[9.5px] text-zinc-400">{s}</span>
      ))}
    </div>
  )
}

// ---------- structured summary + next lesson ----------

export function SummaryPanel({ summary, nextLesson, done }: { summary: LessonSummary; nextLesson?: { title: string; onJump: () => void }; done: boolean }) {
  return (
    <div>
      <SectionHead
        icon={<ListChecks className="h-4.5 w-4.5" />} tone="cyan"
        eyebrow="Lock it in" title="Lesson summary — what you can now do"
      />
      <div className="mt-3.5 rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.03] p-4 sm:p-5">
        <ul className="space-y-2">
          {summary.keyPoints.map((k, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-zinc-300">
              <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-cyan-400/80" />
              <span>{k}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3.5 border-t border-zinc-800/70 pt-3.5 text-[13px] leading-relaxed text-zinc-400">
          <span className="font-bold uppercase tracking-wider text-zinc-500">Where this goes next: </span>{summary.next}
        </p>
        {nextLesson ? (
          <button
            onClick={nextLesson.onJump}
            className="group mt-3.5 flex w-full items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-left transition-all hover:border-cyan-500/40 hover:bg-zinc-900"
          >
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">Up next in this course</div>
              <div className="truncate text-[13px] font-semibold text-zinc-200 group-hover:text-cyan-200">{nextLesson.title}</div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-zinc-600 transition-colors group-hover:text-cyan-300" />
          </button>
        ) : null}
      </div>
    </div>
  )
}

// ---------- hands-on lab card ----------

export function LabCard({ lab, title, tone = 'amber' }: { lab: AcademyModule['lab']; title: string; tone?: 'amber' | 'teal' | 'red' }) {
  const { setTrainingPreset, setView } = useSoc()
  const toneCls = tone === 'teal'
    ? 'border-teal-500/30 bg-teal-500/5 hover:border-teal-500/50'
    : tone === 'red'
      ? 'border-red-500/30 bg-red-500/5 hover:border-red-500/50'
      : 'border-amber-500/30 bg-amber-500/5 hover:border-amber-500/50'
  const toneText = tone === 'teal' ? 'text-teal-300' : tone === 'red' ? 'text-red-300' : 'text-amber-300'
  return (
    <div className={cn('rounded-2xl border p-4 transition-colors', toneCls)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className={cn('flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider', toneText)}>
            <FlaskConical className="h-3.5 w-3.5" /> Hands-on lab — practice in the SOC
          </div>
          <p className="mt-1.5 text-[13.5px] font-medium leading-snug text-zinc-200">{title}</p>
          <p className="mt-1 font-mono text-[9.5px] text-zinc-600">
            {lab.level} · {modeSpec(lab.mode).name} · {lab.difficulty} · {lab.length} · {lab.categories.join(', ')}
          </p>
        </div>
        <Button size="sm" className={cn('h-9 shrink-0 px-3.5 text-[11.5px] font-bold text-zinc-950', tone === 'red' ? 'bg-red-500 hover:bg-red-400' : tone === 'teal' ? 'bg-teal-500 hover:bg-teal-400' : 'bg-amber-500 hover:bg-amber-400')}
          onClick={() => { setTrainingPreset(lab); setView('training') }}>
          <Play className="mr-1.5 h-3.5 w-3.5" /> Open Training Lab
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
    <div className="rounded-2xl border border-teal-500/25 bg-teal-500/[0.03] p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-500/30 bg-teal-500/10">
          <Route className="h-4.5 w-4.5 text-teal-300" />
        </span>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-400">Module {modIdx + 1} of {count} · assessment</div>
          <h3 className="text-[16px] font-bold text-zinc-100">Topic Rewind — {mod.title}</h3>
        </div>
      </div>
      <p className="mt-3 text-[12.5px] text-zinc-500">Before moving on, lock in the key field lessons from this module:</p>
      <div className="mt-2.5 space-y-2">
        {takeaways.map((t, i) => (
          <p key={i} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-zinc-300">
            <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-teal-400" />
            <span>{t}</span>
          </p>
        ))}
      </div>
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
    <div className="rounded-2xl border border-red-500/30 bg-red-500/[0.04] p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10">
          <Puzzle className="h-4.5 w-4.5 text-red-300" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-red-400">Capstone challenge</span>
            <span className="rounded-full bg-red-500/15 px-2 py-px text-[8.5px] font-bold uppercase tracking-wider text-red-300">no hand-holding</span>
          </div>
          <h3 className="text-[16px] font-bold text-zinc-100">{capstone.title}</h3>
        </div>
      </div>
      <p className="mt-2.5 text-[13.5px] leading-7 text-zinc-400">{capstone.blurb}</p>
      {capstone.lab ? (
        <div className="mt-4">
          <LabCard lab={capstone.lab} title="Everything from this path, under real shift conditions." tone="red" />
        </div>
      ) : exam ? (
        <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                <FileSignature className="h-3.5 w-3.5" /> Final assessment — graded on the server
              </div>
              <p className="mt-1.5 text-[13.5px] leading-snug text-zinc-300">Everything from this path, scored in one sitting.</p>
              <p className="mt-1 font-mono text-[9.5px] text-zinc-600">
                {exam.name} · {exam.count} questions · pass {passMarkById(exam.id)}
              </p>
            </div>
            <Button size="sm" className="h-9 shrink-0 bg-red-500 px-3.5 text-[11.5px] font-bold text-zinc-950 hover:bg-red-400" onClick={() => onOpenExam(exam.id)}>
              <Play className="mr-1.5 h-3.5 w-3.5" /> Start the assessment
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ---------- module rewind metadata helper for the studio ----------

export function rewindQuestionCount(): number {
  return REWIND_QUESTIONS
}

// re-export the markdown renderer for the studio's concept sections
export { Markdown }
