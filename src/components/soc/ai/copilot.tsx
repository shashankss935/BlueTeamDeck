'use client'

// ============================================================
// CyberRange SOC — v41: the global AI Copilot.
//
// One drawer, available on EVERY view (⌘J or the floating orb).
// Context-aware: it knows which screen the analyst is on and
// pulls the matching server-side digest (live metrics, the
// alert under triage — verdict fields stripped —, academy
// progress, career data) so answers are grounded in the actual
// simulation state, not generic advice.
//
// History is client-side only (last 8 turns sent for context).
// The drawer never blocks a view: it renders as an overlay with
// Esc to close, and the orb is the single persistent affordance.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp, Loader2, Sparkles, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSoc, type SocView } from '@/store/soc-client'
import { callAi } from './ai-kit'

const COPILOT_TOGGLE = 'soc:copilot-toggle'

export function toggleCopilot(): void {
  window.dispatchEvent(new CustomEvent(COPILOT_TOGGLE))
}

/** Per-view suggested prompts — the chips make the copilot feel
 *  like a mentor who knows where you are, not a search box. */
const SUGGESTIONS: Partial<Record<SocView, string[]>> = {
  dashboard: ['What should I focus on right now?', 'Anything at risk of breaching SLA?', 'Summarize the threat landscape for me'],
  triage: ['How should I investigate the selected alert?', 'What evidence would confirm or rule this out?', 'Which artifacts matter first?'],
  incidents: ['What should the next response phase be?', 'How do I scope this incident?'],
  hunt: ['What should I hunt for this week?', 'Build me a hypothesis from recent alerts'],
  vulns: ['What do I patch first?', 'Which findings are the biggest risk?'],
  academy: ['What should I study next?', 'Which track gets me promotion-ready?'],
  training: ['What scenario should I run next?', 'Which skill am I weakest in?'],
  career: ['Am I ready for the next tier?', 'How do I close my skill gaps?'],
  terminal: ['How does the query grammar work?', 'Show me an example hunt query'],
  interview: ['How do I pass an L2 panel?', 'What do interviewers look for in follow-ups?'],
  mail: ['How do I read the SPF/DKIM/DMARC story?', 'What makes an email phish vs legit?'],
  detections: ['How do I decide quiet vs aggressive mode?', 'What makes a correlation rule noisy?'],
  network: ['What does beaconing look like on the wire?', 'Which flow fields matter most?'],
  playbooks: ['Which playbook fits an incident?', 'How do I amend a runbook?'],
  coldcase: ['Why do cases go cold?', 'What changes when I reopen one?'],
  frameworks: ['Explain lateral movement like an L1', 'How do Kill Chain and ATT&CK relate?'],
}

interface Msg { role: 'user' | 'assistant'; content: string }

export function CopilotDrawer() {
  const { view, selectedAlertId, metrics, progress } = useSoc()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const busyRef = useRef(false)

  // ⌘J / palette toggle event
  useEffect(() => {
    const onToggle = () => setOpen((v) => !v)
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    window.addEventListener(COPILOT_TOGGLE, onToggle)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener(COPILOT_TOGGLE, onToggle)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  // Esc closes (and never eats the keystroke from other overlays)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const t = setTimeout(() => inputRef.current?.focus(), 60)
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(t) }
  }, [open])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, busy])

  const send = useCallback(async (question: string) => {
    const q = question.trim()
    if (!q || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    const history = msgs.slice(-6)
    setMsgs((m) => [...m, { role: 'user', content: q }])
    setInput('')
    try {
      const out = await callAi<{ reply: string }>('copilot', {
        view,
        question: q,
        history,
        alertId: view === 'triage' || view === 'mail' ? selectedAlertId ?? undefined : undefined,
      })
      if (out.ok && out.data?.reply) {
        setMsgs((m) => [...m, { role: 'assistant', content: out.data!.reply }])
      } else {
        setError(out.error ?? 'The copilot could not answer — try again in a moment.')
      }
    } finally {
      busyRef.current = false
      setBusy(false)
      inputRef.current?.focus()
    }
  }, [msgs, view, selectedAlertId])

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label="Open AI copilot (Ctrl+J)"
        // NOTE: no .tip here — .tip's unlayered `position: relative` would
        // override .fixed and pin the orb at the top-left corner.
        // v82: docked, not floating — a small muted spark in the corner at
        // 60% opacity; brightens and names itself on hover so it stays
        // discoverable without competing with the workspace. ⌘J still works.
        className="group press fixed bottom-4 right-4 z-40 flex h-8 w-8 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950/70 text-zinc-500 opacity-60 shadow-none transition-all hover:scale-110 hover:border-cyan-400/40 hover:bg-zinc-950/90 hover:text-cyan-300 hover:opacity-100"
        title="AI Copilot — ⌘J"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span className="pointer-events-none absolute right-9 hidden whitespace-nowrap rounded border border-zinc-800 bg-zinc-900/95 px-2 py-0.5 text-[9px] font-semibold tracking-wide text-zinc-300 shadow-sm group-hover:block">
          AI Copilot ⌘J
        </span>
      </button>
    )
  }

  const chips = SUGGESTIONS[view] ?? ['Give me a status overview', 'What should I do next?']

  return (
    <aside
      className="glass fixed bottom-0 right-0 top-0 z-40 flex w-full max-w-[420px] flex-col border-l"
      role="dialog"
      aria-label="AI Copilot"
    >
      {/* header */}
      <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-3">
        <Sparkles className="h-4 w-4 text-cyan-300" />
        <div className="flex-1 leading-tight">
          <div className="text-[13px] font-bold text-zinc-100">CyberRange Copilot</div>
          <div className="text-[10px] text-zinc-500">context: {view} {view === 'triage' && selectedAlertId ? `· alert ${selectedAlertId}` : ''}</div>
        </div>
        <button onClick={() => setOpen(false)} className="press rounded p-1.5 text-zinc-500 hover:text-zinc-200" aria-label="Close copilot (Esc)">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* messages */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {msgs.length === 0 ? (
          <div className="pt-6 text-center">
            <Sparkles className="mx-auto h-7 w-7 text-cyan-300/60" />
            <p className="mt-2 text-[13px] font-semibold text-zinc-200">Your SOC copilot is on shift</p>
            <p className="mx-auto mt-1 max-w-[300px] text-[11.5px] leading-relaxed text-zinc-500">
              I can see the live queue ({metrics?.openAlerts ?? 0} open), your progress ({progress?.xp ?? 0} XP) and the alert you are triaging.
              Ask anything — I teach, I never spoil a graded verdict.
            </p>
          </div>
        ) : (
          msgs.map((m, i) => (
            <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div className={cn(
                'max-w-[92%] whitespace-pre-wrap rounded-xl px-3 py-2 text-[12.5px] leading-relaxed',
                m.role === 'user'
                  ? 'bg-cyan-500/15 text-cyan-100'
                  : 'border border-zinc-800 bg-zinc-900/80 text-zinc-200',
              )}>
                {m.content}
              </div>
            </div>
          ))
        )}
        {busy ? (
          <div className="flex items-center gap-2 text-[11px] text-zinc-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" /> thinking — reading the live simulation state…
          </div>
        ) : null}
        {error ? (
          <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-[12px] text-red-400">
            {error}
            <button onClick={() => setError(null)} className="press ml-2 underline underline-offset-2 hover:text-red-300">dismiss</button>
          </div>
        ) : null}
      </div>

      {/* suggestion chips */}
      {msgs.length === 0 ? (
        <div className="flex flex-wrap gap-1.5 border-t border-zinc-800/70 px-4 py-2.5">
          {chips.map((c) => (
            <button
              key={c}
              onClick={() => void send(c)}
              className="press rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-[11px] text-zinc-300 transition-colors hover:border-cyan-400/40 hover:text-cyan-200"
            >
              {c}
            </button>
          ))}
        </div>
      ) : null}

      {/* input */}
      <div className="border-t border-zinc-800 p-3">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); void send(input) }}
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask your copilot…"
            className="h-9 flex-1 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 text-[12.5px] text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-cyan-400/50"
            maxLength={1000}
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-zinc-950 transition-opacity hover:bg-cyan-400 disabled:opacity-40"
            aria-label="Send"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
        <div className="mt-1.5 text-[10px] text-zinc-600">
          Grounded in live simulation data · never reveals graded verdicts · <kbd className="rounded border border-zinc-700 bg-zinc-800/70 px-1 font-mono text-[9px]">Esc</kbd> to close
        </div>
      </div>
    </aside>
  )
}
