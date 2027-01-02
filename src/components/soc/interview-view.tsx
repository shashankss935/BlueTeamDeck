'use client'

// ============================================================
// CyberRange SOC — v31: the Interview Room shell
// Two ways to get grilled, both built from real SOC material:
//   • Voice Panels — L1/L2/L3 live face-to-face interviews:
//     the AI interviewer speaks, you answer out loud, weak
//     answers earn spoken follow-up probes.
//   • Record Grill — the v30 panel built from YOUR graded
//     training record: defend your actual calls in writing.
// ============================================================

import { useState } from 'react'
import { cn } from '@/lib/utils'
import {
  Mic, ClipboardList, Lightbulb, Sparkles, Volume2, ShieldCheck,
  ArrowRight, ChevronDown, ChevronUp,
} from 'lucide-react'
import { InterviewRoom } from './interview/interview-room'
import { RecordGrill } from './interview/record-grill'

type InterviewTab = 'voice' | 'grill'
type TipTopic = 'delivery' | 'evidence' | 'rounds' | 'grill'

const TABS = [
  {
    key: 'voice',
    label: 'Voice Panels',
    icon: Mic,
    short: 'L1 / L2 / L3 live 3-round panel',
    hint: 'Pick your job level — each runs its own 3-round interview: knowledge screen, hands-on lab, capstone',
  },
  {
    key: 'grill',
    label: 'Record Grill',
    icon: ClipboardList,
    short: 'Written defense of graded calls',
    hint: 'A written panel that interrogates your actual graded calls',
  },
] as const

const TIP_PILLS: Array<{
  key: TipTopic
  label: string
  icon: typeof Mic
  tips: string[]
}> = [
  {
    key: 'delivery',
    label: 'Voice delivery',
    icon: Volume2,
    tips: [
      'Speak in plain words — the panel grades understanding, not textbook wording.',
      'Pause naturally when thinking; the recorder waits and uploads once after you stop.',
      'No mic? Switch to typed input anytime, or fix any misheard word after grading.',
    ],
  },
  {
    key: 'evidence',
    label: 'Evidence first',
    icon: ShieldCheck,
    tips: [
      'Lead with what you check first: log sources, event IDs (e.g. 4624/4625, 4104, 7045), and pivots.',
      'Name the trade-off behind containment or escalation calls — why now, and what could break.',
      'Say what you would do with unknowns instead of bluffing certainty.',
    ],
  },
  {
    key: 'rounds',
    label: '3-round ramp',
    icon: Sparkles,
    tips: [
      'Round 1 opens with fundamentals across every topic area, ramping easy to harder.',
      'Round 2 is hands-on triage and investigation — walk steps in order.',
      'Round 3 is the capstone deep-dive where L1–L3 judgment and follow-ups decide the hire.',
    ],
  },
  {
    key: 'grill',
    label: 'Record defense',
    icon: ClipboardList,
    tips: [
      'Defend your actual Training Lab decisions: cite the signal you saw and why you made the call.',
      'Own weak spots honestly — a concrete remediation plan scores better than deflection.',
      'Use "New interview" inside Record Grill to drop the cached session and pull a fresh panel.',
    ],
  },
]

export function InterviewView() {
  const [tab, setTab] = useState<InterviewTab>('voice')
  const [tipsOpen, setTipsOpen] = useState(false)
  const [tipTopic, setTipTopic] = useState<TipTopic>('delivery')
  const active = TABS.find((t) => t.key === tab)!
  const activeTip = TIP_PILLS.find((p) => p.key === tipTopic)!

  const selectTab = (next: InterviewTab) => {
    setTab(next)
    if (next === 'grill' && tipTopic === 'rounds') setTipTopic('grill')
  }

  return (
    <div className="space-y-4">
      {/* header / overview strip */}
      <div className="rounded-xl border border-sd-line bg-sd-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sd-line/60 px-4 py-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold tracking-tight text-sd-ink">Interview Room</span>
              <span className="rounded border border-sd-cobalt-deep/25 bg-sd-cobalt-deep/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text">
                L1 · L2 · L3
              </span>
              <span className="hidden text-[11px] text-sd-sec-dim sm:inline">
                Two modes built from real SOC material
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TABS.map((t) => {
              const selected = tab === t.key
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => selectTab(t.key)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                    selected
                      ? 'bg-sd-cobalt-deep text-sd-base'
                      : 'border border-sd-line-soft bg-sd-surface text-sd-sec hover:border-sd-cobalt-deep/40 hover:text-sd-ink-2',
                  )}
                >
                  <t.icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => setTipsOpen((v) => !v)}
              aria-expanded={tipsOpen}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                tipsOpen
                  ? 'border-sd-sevhigh/40 bg-sd-sevhigh/10 text-sd-sevhigh'
                  : 'border-sd-line-soft bg-sd-surface2 text-sd-sec hover:border-sd-sevhigh/40 hover:text-sd-ink-2',
              )}
            >
              <Lightbulb className="h-3 w-3" />
              Prep tips
              {tipsOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
        </div>

        {/* compact quick-link strip */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2 text-[11px]">
          <span className="text-sd-sec-mid">{active.hint}</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {tab === 'voice' ? (
              <button
                type="button"
                onClick={() => selectTab('grill')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sd-cobalt-text transition-opacity hover:opacity-80"
              >
                Prefer writing? Open Record Grill <ArrowRight className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => selectTab('voice')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sd-cobalt-text transition-opacity hover:opacity-80"
              >
                Practice out loud? Open Voice Panels <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* subtle Interview Tips / Prep pill switcher */}
        {tipsOpen ? (
          <div className="border-t border-sd-line/60 bg-sd-base/30 px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {TIP_PILLS.map((p) => {
                const isSelected = tipTopic === p.key
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setTipTopic(p.key)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors',
                      isSelected
                        ? 'border-sd-cobalt-deep/40 bg-sd-cobalt-deep/15 text-sd-cobalt-text'
                        : 'border-sd-line bg-sd-surface text-sd-sec-mid hover:border-sd-line-soft hover:text-sd-ink-2',
                    )}
                  >
                    <p.icon className="h-3 w-3" />
                    {p.label}
                  </button>
                )
              })}
            </div>
            <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-3">
              {activeTip.tips.map((line) => (
                <li
                  key={line}
                  className="rounded-lg border border-sd-line/80 bg-sd-surface px-3 py-2 text-[11px] leading-snug text-sd-sec-strong"
                >
                  {line}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {tab === 'voice' ? <InterviewRoom /> : <RecordGrill />}
    </div>
  )
}
