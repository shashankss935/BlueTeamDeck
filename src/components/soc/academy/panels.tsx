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
    cyan: 'text-sd-cobalt-text border-sd-cobalt/30 bg-sd-cobalt/10',
    teal: 'text-sd-mint-text border-sd-mint/30 bg-sd-mint/10',
    amber: 'text-sd-sevhigh border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/10',
    red: 'text-sd-sevcrit border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/10',
    violet: 'text-sd-cobalt-fixed-text border-sd-cobalt/30 bg-sd-cobalt/10',
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border', tones[tone])}>{icon}</span>
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-sd-sec-mid">{eyebrow}</div>
        <h3 className="text-[15.5px] font-bold leading-snug sm:text-[16.5px] text-sd-ink">{title}</h3>
      </div>
      {hint ? <span className="hidden text-[10.5px] text-sd-sec-dim sm:inline">— {hint}</span> : null}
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
      <p className="mt-3 border-l-2 border-sd-cobalt/40 pl-4 text-[15px] leading-[1.65] text-sd-sec-strong">{intro}</p>
      {chips.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 pl-6 sm:pl-[26px]">
          <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">Builds on</span>
          {chips.map((c, i) =>
            c.idx >= 0 ? (
              <button
                key={i}
                onClick={() => onJump(c.idx)}
                className="rounded-full border border-sd-cobalt/30 bg-sd-cobalt/5 px-2.5 py-1 text-[10.5px] font-medium text-sd-cobalt-text transition-all hover:border-sd-cobalt-deep hover:bg-sd-cobalt/10"
                title="Jump to this lesson"
              >
                {c.label}
              </button>
            ) : (
              <span key={i} className="rounded-full border border-sd-line-soft bg-sd-surface/60 px-2.5 py-1 text-[10.5px] text-sd-sec">{c.label}</span>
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
          <li key={i} className="flex items-start gap-3 rounded-xl border border-sd-line/80 bg-sd-surface/40 px-3 py-2.5 text-[15px] leading-[1.55] sm:px-3.5 text-sd-sec-strong">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-sd-mint/40 bg-sd-mint/10 font-mono text-[10px] font-bold text-sd-mint-text">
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
      <p className="mt-3 text-[13px] leading-relaxed text-sd-sec-mid">
        No single row below is evidence of compromise on its own. The analyst&apos;s job is to know what the
        left column looks like in this environment, then demand the corroborating evidence named in the
        last column before moving an activity toward the right column.
      </p>
      {/* table on md+ */}
      <div className="mt-4 hidden overflow-hidden rounded-2xl border border-sd-line md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-sd-line bg-sd-surface/70">
              <th className="w-[17%] px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-sd-sec">Activity</th>
              <th className="w-[27%] px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-sd-mint">Normal looks like</th>
              <th className="w-[27%] px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-sd-sevhigh">Suspicious looks like</th>
              <th className="w-[29%] px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-sd-cobalt-deep">What settles it</th>
            </tr>
          </thead>
          <tbody>
            {baseline.map((b, i) => (
              <tr key={i} className={cn('border-b border-sd-line/60 align-top text-[13px] leading-relaxed last:border-0', i % 2 === 1 && 'bg-sd-surface/25')}>
                <td className="px-3.5 py-3 font-semibold text-sd-ink-2">{b.context}</td>
                <td className="px-3.5 py-3 text-sd-sec">{b.normal}</td>
                <td className="px-3.5 py-3 text-sd-sec">{b.suspicious}</td>
                <td className="px-3.5 py-3 text-sd-sec-mid">{b.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* stacked cards below md */}
      <div className="mt-4 space-y-2.5 md:hidden">
        {baseline.map((b, i) => (
          <div key={i} className="rounded-2xl border border-sd-line bg-sd-surface/40 p-3.5">
            <div className="text-[13px] font-bold text-sd-ink">{b.context}</div>
            <dl className="mt-2 space-y-2 text-[12.5px] leading-relaxed">
              <div className="flex gap-2.5">
                <dt className="w-[78px] shrink-0 text-[9.5px] font-bold uppercase tracking-wider text-sd-mint">Normal</dt>
                <dd className="text-sd-sec">{b.normal}</dd>
              </div>
              <div className="flex gap-2.5">
                <dt className="w-[78px] shrink-0 text-[9.5px] font-bold uppercase tracking-wider text-sd-sevhigh">Suspicious</dt>
                <dd className="text-sd-sec">{b.suspicious}</dd>
              </div>
              <div className="flex gap-2.5">
                <dt className="w-[78px] shrink-0 text-[9.5px] font-bold uppercase tracking-wider text-sd-cobalt-deep">Settles it</dt>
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
        icon={<FileCode className="h-4.5 w-4.5" />}
        eyebrow="Read the raw material" title="The evidence you will actually see"
      />
      <p className="mt-3 text-[13px] leading-relaxed text-sd-sec-mid">
        Every artifact below is <span className="font-semibold text-sd-sevhigh">synthetic training data</span> written
        for this lesson — realistic in structure and field semantics, but not a real capture. Learn to read the
        fields, then learn what the record can and cannot prove on its own.
      </p>
      <div className="mt-4 space-y-4">
        {evidence.map((ev, i) => (
          <article key={i} className="overflow-hidden rounded-2xl border border-sd-line bg-sd-base/60">
            {/* terminal-style header */}
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line bg-sd-surface/70 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="flex shrink-0 gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-sd-line-soft" />
                  <span className="h-2.5 w-2.5 rounded-full bg-sd-line-soft" />
                  <span className="h-2.5 w-2.5 rounded-full bg-sd-line-soft" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-bold text-sd-ink-2">{ev.label}</div>
                  <div className="truncate text-[10.5px] text-sd-sec-mid">{ev.source}</div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="rounded-md border border-sd-line-soft bg-sd-line/70 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sec">
                  {EVIDENCE_KIND_LABEL[ev.kind]}
                </span>
                <span className="rounded-md border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">
                  synthetic
                </span>
              </div>
            </header>
            <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[11.5px] leading-relaxed text-sd-sec-strong">{ev.content}</pre>
            {ev.fields?.length ? (
              <div className="border-t border-sd-line/70 px-4 py-3.5">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-sd-sec-mid">Reading the fields</div>
                <dl className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {ev.fields.map((f, j) => (
                    <div key={j} className="flex gap-2.5 text-[12px] leading-relaxed">
                      <dt className="w-[34%] shrink-0 truncate font-mono font-bold text-sd-cobalt-text/90" title={f.name}>{f.name}</dt>
                      <dd className="text-sd-sec">{f.meaning}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
            <div className="grid gap-px border-t border-sd-line/70 bg-sd-line/60 sm:grid-cols-2">
              <div className="bg-sd-surface/50 px-4 py-3">
                <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-sd-mint">Supports (when correlated)</div>
                <p className="mt-1 text-[12px] leading-relaxed text-sd-sec">{ev.proves}</p>
              </div>
              <div className="bg-sd-surface/50 px-4 py-3">
                <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sevcrit">Does not prove alone</div>
                <p className="mt-1 text-[12px] leading-relaxed text-sd-sec">{ev.doesNotProve}</p>
              </div>
            </div>
            {ev.correlateWith?.length ? (
              <footer className="flex flex-wrap items-center gap-1.5 border-t border-sd-line/70 px-4 py-2.5">
                <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec-dim"><Link2 className="h-3 w-3" /> correlate with</span>
                {ev.correlateWith.map((c, j) => (
                  <span key={j} className="rounded-full border border-sd-line-soft bg-sd-surface/70 px-2 py-0.5 text-[10px] text-sd-sec">{c}</span>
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
      <div className="mt-3.5 rounded-2xl border border-sd-cobalt/20 bg-sd-cobalt/[0.03] p-4 sm:p-5">
        <div className="rounded-xl border border-sd-line bg-sd-base/50 p-4">
          <div className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-sd-sec-mid">The situation handed to you</div>
          <p className="mt-1.5 text-[14px] leading-7 text-sd-sec-strong">{worked.scenario}</p>
        </div>
        <ol className="relative ml-4 mt-5 space-y-5 border-l border-sd-line pl-0">
          {worked.steps.map((st, i) => (
            <li key={i} className="relative ml-5">
              <span className="absolute -left-[30px] flex h-[22px] w-[22px] items-center justify-center rounded-full border border-sd-cobalt/50 bg-sd-base font-mono text-[9.5px] font-bold text-sd-cobalt-text">
                {i + 1}
              </span>
              <div className="text-[13.5px] font-bold text-sd-ink">{st.action}</div>
              <p className="mt-1 text-[13.5px] leading-7 text-sd-sec">{st.detail}</p>
            </li>
          ))}
        </ol>
        <div className="mt-5 rounded-xl border border-sd-mint/25 bg-sd-mint/5 p-4">
          <div className="flex items-center gap-2 text-[9.5px] font-bold uppercase tracking-[0.16em] text-sd-mint-text">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verdict — and the evidence behind it
          </div>
          <p className="mt-1.5 text-[13.5px] leading-7 text-sd-sec-strong">{worked.verdict}</p>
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
      <div className="mt-3.5 rounded-2xl border border-sd-sevcrit-btn-soft/20 bg-sd-sevcrit-btn-soft/[0.03] p-4 sm:p-5">
        <ul className="space-y-3">
          {mistakes.map((m, i) => (
            <li key={i} className="flex items-start gap-3 text-[13.5px] leading-7 text-sd-sec-strong">
              <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 font-mono text-[10px] font-bold text-sd-sevcrit">✕</span>
              <span>{m}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

// ---------- practice ----------

export function PracticePanel({ practice, lessonId }: { practice: LessonPractice; lessonId?: string }) {
  return (
    <div>
      <SectionHead
        icon={<PenLine className="h-4.5 w-4.5" />} tone="teal"
        eyebrow="Put in the reps" title="Practice — guided, then solo"
      />
      <div className="mt-3.5 grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-sd-mint/25 bg-sd-mint/[0.03] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-mint-text">
            <PenLine className="h-3.5 w-3.5" /> Guided practice
            <span className="rounded-full bg-sd-mint/10 px-1.5 py-px text-[8.5px]">scaffolding on</span>
          </div>
          <p className="mt-2.5 text-[13.5px] leading-7 text-sd-sec-strong">{practice.guided}</p>
        </div>
        <div className="rounded-2xl border border-sd-cobalt/25 bg-sd-cobalt/[0.03] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-fixed-text">
            <Zap className="h-3.5 w-3.5" /> Your challenge
            <span className="rounded-full bg-sd-cobalt/10 px-1.5 py-px text-[8.5px]">solo rep</span>
          </div>
          <p className="mt-2.5 text-[13.5px] leading-7 text-sd-sec-strong">{practice.challenge}</p>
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
      <div className="mt-3.5 rounded-2xl border border-sd-cobalt/20 bg-sd-cobalt/[0.03] p-4 sm:p-5">
        <ol className="space-y-3">
          {interview.map((q, i) => (
            <li key={i} className="flex items-start gap-3 text-[13.5px] leading-7 text-sd-sec-strong">
              <span className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-sd-cobalt/40 bg-sd-base font-mono text-[9.5px] font-bold text-sd-cobalt-fixed-text">{i + 1}</span>
              <span>{q}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-xl border border-sd-line bg-sd-base/40 p-3 text-[11.5px] leading-relaxed text-sd-sec-mid">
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
          <div key={i} className="flex items-start gap-3 rounded-xl border border-sd-sevhigh-btn/20 bg-sd-sevhigh-btn/[0.04] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-sd-sec-strong">
            <span className="mt-0.5 font-mono text-[13px] font-bold text-sd-sevhigh/80">›</span>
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
      <ul className="mt-3.5 divide-y divide-sd-line/70 rounded-2xl border border-sd-line bg-sd-surface/30">
        {refs.map((r, i) => (
          <li key={i} className="flex items-start gap-3 px-4 py-3 text-[13px] leading-relaxed">
            <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-sd-sec-dim" />
            <div>
              <span className="font-semibold text-sd-ink-2">{r.label}</span>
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
    <div className="relative overflow-hidden rounded-2xl border border-sd-cobalt/30 bg-gradient-to-r from-sd-cobalt/10 via-sd-cobalt/5 to-transparent p-5">
      <div className="flex items-center gap-2">
        <Zap className="h-4 w-4 text-sd-cobalt-text" />
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-sd-cobalt-text">Key takeaway — how you will use this on shift</span>
      </div>
      <p className="mt-2.5 text-[15px] font-medium leading-8 text-sd-ink-2">{takeaway}</p>
    </div>
  )
}

// ---------- kill-chain chips ----------

export function KillChainChips({ stages }: { stages: KillChainStage[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">
        <Milestone className="h-3 w-3" /> kill-chain evidence
      </span>
      {stages.map((s) => (
        <span key={s} className="rounded-full border border-sd-line bg-sd-surface px-2.5 py-1 font-mono text-[9.5px] text-sd-sec">{s}</span>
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
      <div className="mt-3.5 rounded-2xl border border-sd-cobalt/20 bg-sd-cobalt/[0.03] p-4 sm:p-5">
        <ul className="space-y-2">
          {summary.keyPoints.map((k, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-sd-sec-strong">
              <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-sd-cobalt-deep/80" />
              <span>{k}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3.5 border-t border-sd-line/70 pt-3.5 text-[13px] leading-relaxed text-sd-sec">
          <span className="font-bold uppercase tracking-wider text-sd-sec-mid">Where this goes next: </span>{summary.next}
        </p>
        {nextLesson ? (
          <button
            onClick={nextLesson.onJump}
            className="group mt-3.5 flex w-full items-center justify-between gap-3 rounded-xl border border-sd-line bg-sd-surface/60 px-4 py-3 text-left transition-all hover:border-sd-cobalt/40 hover:bg-sd-surface"
          >
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">Up next in this course</div>
              <div className="truncate text-[13px] font-semibold text-sd-ink-2 group-hover:text-sd-cobalt-pale">{nextLesson.title}</div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-sd-sec-dim transition-colors group-hover:text-sd-cobalt-text" />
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
    ? 'border-sd-mint/30 bg-sd-mint/5 hover:border-sd-mint/50'
    : tone === 'red'
      ? 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 hover:border-sd-sevcrit-btn-soft/50'
      : 'border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/5 hover:border-sd-sevhigh-btn/50'
  const toneText = tone === 'teal' ? 'text-sd-mint-text' : tone === 'red' ? 'text-sd-sevcrit' : 'text-sd-sevhigh'
  return (
    <div className={cn('rounded-2xl border p-4 transition-colors', toneCls)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className={cn('flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider', toneText)}>
            <FlaskConical className="h-3.5 w-3.5" /> Hands-on lab — practice in the SOC
          </div>
          <p className="mt-1.5 text-[13.5px] font-medium leading-snug text-sd-ink-2">{title}</p>
          <p className="mt-1 font-mono text-[9.5px] text-sd-sec-dim">
            {lab.level} · {modeSpec(lab.mode).name} · {lab.difficulty} · {lab.length} · {lab.categories.join(', ')}
          </p>
        </div>
        <Button size="sm" className={cn('h-9 shrink-0 px-3.5 text-[11.5px] font-bold text-sd-base', tone === 'red' ? 'bg-sd-sevcrit-btn-soft hover:bg-sd-sevcrit' : tone === 'teal' ? 'bg-sd-mint hover:bg-sd-mint' : 'bg-sd-sevhigh-btn hover:bg-sd-sevhigh')}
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
    <div className="rounded-2xl border border-sd-mint/25 bg-sd-mint/[0.03] p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sd-mint/30 bg-sd-mint/10">
          <Route className="h-4.5 w-4.5 text-sd-mint-text" />
        </span>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-sd-mint">Module {modIdx + 1} of {count} · assessment</div>
          <h3 className="text-[16px] font-bold text-sd-ink">Topic Rewind — {mod.title}</h3>
        </div>
      </div>
      <p className="mt-3 text-[12.5px] text-sd-sec-mid">Before moving on, lock in the key field lessons from this module:</p>
      <div className="mt-2.5 space-y-2">
        {takeaways.map((t, i) => (
          <p key={i} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-sd-sec-strong">
            <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-sd-mint" />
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
    <div className="rounded-2xl border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/[0.04] p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/10">
          <Puzzle className="h-4.5 w-4.5 text-sd-sevcrit" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-sd-sevcrit">Capstone challenge</span>
            <span className="rounded-full bg-sd-sevcrit-btn-soft/15 px-2 py-px text-[8.5px] font-bold uppercase tracking-wider text-sd-sevcrit">no hand-holding</span>
          </div>
          <h3 className="text-[16px] font-bold text-sd-ink">{capstone.title}</h3>
        </div>
      </div>
      <p className="mt-2.5 text-[13.5px] leading-7 text-sd-sec">{capstone.blurb}</p>
      {capstone.lab ? (
        <div className="mt-4">
          <LabCard lab={capstone.lab} title="Everything from this path, under real shift conditions." tone="red" />
        </div>
      ) : exam ? (
        <div className="mt-4 rounded-2xl border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sevcrit">
                <FileSignature className="h-3.5 w-3.5" /> Final assessment — graded on the server
              </div>
              <p className="mt-1.5 text-[13.5px] leading-snug text-sd-sec-strong">Everything from this path, scored in one sitting.</p>
              <p className="mt-1 font-mono text-[9.5px] text-sd-sec-dim">
                {exam.name} · {exam.count} questions · pass {passMarkById(exam.id)}
              </p>
            </div>
            <Button size="sm" className="h-9 shrink-0 bg-sd-sevcrit-btn-soft px-3.5 text-[11.5px] font-bold text-sd-base hover:bg-sd-sevcrit" onClick={() => onOpenExam(exam.id)}>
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
