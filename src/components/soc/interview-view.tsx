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
import { Mic, ClipboardList } from 'lucide-react'
import { InterviewRoom } from './interview/interview-room'
import { RecordGrill } from './interview/record-grill'

const TABS = [
  { key: 'voice', label: 'Voice Panels', icon: Mic, hint: 'Pick your job level — each runs its own 3-round interview: knowledge screen, hands-on lab, capstone' },
  { key: 'grill', label: 'Record Grill', icon: ClipboardList, hint: 'A written panel that interrogates your actual graded calls' },
] as const

export function InterviewView() {
  const [tab, setTab] = useState<'voice' | 'grill'>('voice')
  const active = TABS.find((t) => t.key === tab)!

  return (
    <div className="space-y-4">
      {/* tab bar */}
      <div className="border border-sd-line bg-sd-surface flex flex-wrap items-center gap-2 rounded-xl px-3 py-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              tab === t.key ? 'bg-sd-cobalt-deep text-sd-base' : 'text-sd-sec hover:bg-sd-line/60 hover:text-sd-ink-2',
            )}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
        <span className="ml-auto hidden text-[10px] text-sd-sec-dim md:block">{active.hint}</span>
      </div>

      {tab === 'voice' ? <InterviewRoom /> : <RecordGrill />}
    </div>
  )
}
