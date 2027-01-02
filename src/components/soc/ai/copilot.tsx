'use client'

// ============================================================
// BlueTeamDeck SOC — v41: the global AI Copilot.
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
import { useShallow } from 'zustand/react/shallow'
import { ArrowUp, GraduationCap, Loader2, Mic, Sparkles, Users, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSoc, type SocView } from '@/store/soc-client'
import { GLOBAL_KEYBINDS } from '@/lib/soc/shared/shortcuts'
import { GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'
import { callAi } from './ai-kit'
import { ASSISTANT_SUGGESTIONS, routeAssistant } from '@/lib/soc/assistant-router'
import { readAssistantHistory, appendAssistantTurn, readAssistantDialogueState, writeAssistantDialogueState } from '@/lib/soc/assistant-session'
import type { AssistantDialogueState } from '@/lib/soc/assistant-dialogue'
import { stopAllSpeech } from '@/lib/soc/speech-arbiter'

const COPILOT_TOGGLE = 'soc:copilot-toggle'

type CopilotProvider = 'auto' | 'kimi' | 'minimax' | 'glm'

const PROVIDER_OPTIONS: ReadonlyArray<{ id: CopilotProvider; label: string; hint: string }> = [
  { id: 'auto', label: 'Auto', hint: 'Live Nemotron primary with GLM/Kimi/MiniMax fallback' },
  { id: 'kimi', label: 'Kimi', hint: 'Moonshot Kimi K3.1 Pro second-opinion review' },
  { id: 'minimax', label: 'MiniMax', hint: 'MiniMax M3.1 Flash second-opinion review' },
  { id: 'glm', label: 'GLM', hint: 'GLM / ZAI route with honest fallback' },
]

function formatProviderBadge(provider?: string, model?: string): string {
  const shortModel = model ? model.split('/').pop() ?? '' : ''
  const label =
    provider === 'nvidia' ? 'Nemotron'
    : provider === 'kimi' ? 'Kimi'
    : provider === 'minimax' ? 'MiniMax'
    : provider === 'glm' || provider === 'zai' ? 'GLM'
    : provider === 'cache' ? 'cached AI'
    : provider === 'deterministic' ? 'offline rules'
    : provider === 'guide-off' ? 'guide off'
    : provider ?? 'AI'
  const showModel = Boolean(shortModel) && shortModel.toLowerCase() !== label.toLowerCase() && provider !== 'deterministic' && provider !== 'guide-off'
  return showModel ? `${label} · ${shortModel}` : label
}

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

interface Msg { role: 'user' | 'assistant'; content: string; provider?: string; model?: string }

export function CopilotDrawer() {
  // v211 PERF: selective subscription — the drawer re-rendered on every
  // telemetry tick; it renders only these four slices.
  const { view, selectedAlertId, metrics, progress, seatMode, guideMode } = useSoc(
    useShallow((s) => ({
      view: s.view,
      selectedAlertId: s.selectedAlertId,
      metrics: s.metrics,
      progress: s.progress,
      seatMode: s.seatMode,
      guideMode: s.guideMode,
    })),
  )
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>(() => typeof window === 'undefined' ? [] : readAssistantHistory())
  const [input, setInput] = useState('')
  const [provider, setProvider] = useState<CopilotProvider>('auto')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const busyRef = useRef(false)

  // ⌘J / palette toggle event (BATCH 7: combo from the shared shortcuts source)
  useEffect(() => {
    const examLive = () => document.documentElement.getAttribute('data-session-live') === 'exam'
    const onToggle = () => {
      if (examLive()) { setOpen(false); return }
      setOpen((v) => !v)
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === GLOBAL_KEYBINDS.copilot) {
        if (examLive()) { setOpen(false); return }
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
    const history = readAssistantHistory().slice(-8)
    appendAssistantTurn({ role: 'user', content: q })
    setMsgs((m) => [...m, { role: 'user', content: q }])
    setInput('')
    try {
      // One assistant: local navigate intent opens any module instantly.
      const route = routeAssistant(q, { view, guideMode, seat: seatMode, alertId: selectedAlertId ?? undefined, dialogueState: readAssistantDialogueState(), history })
      if (route.intent === 'navigate' && route.module) {
        stopAllSpeech()
        useSoc.getState().setView(route.module.view as SocView)
        window.scrollTo({ top: 0 })
        appendAssistantTurn({ role: 'assistant', content: route.ack, provider: 'deterministic' })
        setMsgs((m) => [...m, { role: 'assistant', content: route.ack, provider: 'deterministic' }])
        return
      }
      if (provider !== 'auto') {
        const dialogueState = readAssistantDialogueState()
        const recentCtx = history.length
          ? `\n\nRecent conversation:\n${history.map((h) => `${h.role === 'user' ? 'Analyst' : 'Assistant'}: ${h.content.slice(0, 240)}`).join('\n')}`
          : ''
        const res = await fetch('/api/soc/reason', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', [GUIDE_MODE_HEADER]: guideMode },
          body: JSON.stringify({
            prompt: `[view:${view}${selectedAlertId ? ` alert:${selectedAlertId}` : ''} seat:${seatMode}] ${q}${recentCtx}`,
            kind: 'guide',
            mode: guideMode,
            alertId: view === 'triage' || view === 'mail' ? selectedAlertId ?? undefined : undefined,
            provider,
            history,
            dialogueState,
          }),
        })
        const data = (await res.json()) as { ok?: boolean; text?: string; provider?: string; model?: string; code?: string; error?: string }
        if (data.ok && data.text) {
          appendAssistantTurn({ role: 'assistant', content: data.text, provider: data.provider })
          setMsgs((m) => [...m, { role: 'assistant', content: data.text!, provider: data.provider, model: data.model }])
        } else if (data.code === 'guide-off') {
          const msg = data.error ?? 'Guide is OFF — zero AI coaching until after verdict submission.'
          appendAssistantTurn({ role: 'assistant', content: msg, provider: 'guide-off' })
          setMsgs((m) => [...m, { role: 'assistant', content: msg, provider: 'guide-off' }])
        } else {
          setError(data.error ?? `${provider} is unavailable right now — try Auto.`)
        }
        return
      }
      const out = await callAi<{ reply: string; provider?: string; navigate?: string; model?: string; dialogueState?: AssistantDialogueState }>('copilot', {
        view,
        question: q,
        history,
        seat: seatMode,
        guideMode,
        alertId: view === 'triage' || view === 'mail' ? selectedAlertId ?? undefined : undefined,
        dialogueState: readAssistantDialogueState(),
      })
      if (out.ok && out.data?.reply) {
        if (out.data.navigate) { stopAllSpeech(); useSoc.getState().setView(out.data.navigate as SocView); window.scrollTo({ top: 0 }) }
        appendAssistantTurn({ role: 'assistant', content: out.data.reply, provider: out.data.provider })
        writeAssistantDialogueState(out.data.dialogueState)
        setMsgs((m) => [...m, { role: 'assistant', content: out.data!.reply, provider: out.data!.provider, model: out.data!.model }])
      } else {
        setError(out.error ?? 'The copilot could not answer — try again in a moment.')
      }
    } finally {
      busyRef.current = false
      setBusy(false)
      inputRef.current?.focus()
    }
  }, [view, selectedAlertId, seatMode, guideMode, provider])

  const [examLive, setExamLive] = useState(false)
  useEffect(() => {
    const check = () => {
      const live = document.documentElement.getAttribute('data-session-live') === 'exam'
      setExamLive(live)
      if (live) setOpen(false)
    }
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-session-live'] })
    return () => mo.disconnect()
  }, [])

  if (examLive) return null

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label="Open AI copilot (Ctrl+J)"
        className="group press fixed bottom-[5.5rem] right-[1.35rem] z-40 hidden h-9 w-9 items-center justify-center rounded-full border border-sd-line bg-sd-surface text-sd-sec-mid shadow-sm transition-colors hover:border-sd-sec-dim hover:text-sd-ink sm:flex"
        title="AI Copilot — ⌘J"
      >
        <Sparkles className="h-4 w-4" />
        <span className="pointer-events-none absolute right-11 hidden whitespace-nowrap rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-[10px] font-medium text-sd-ink group-hover:block">
          AI Copilot ⌘J
        </span>
      </button>
    )
  }

  const chips = [...ASSISTANT_SUGGESTIONS, ...(SUGGESTIONS[view] ?? ['What should I do next?'])]

  return (
    <aside
      className="fixed bottom-0 right-0 top-0 z-[60] flex w-full max-w-[420px] flex-col border-l border-sd-line bg-sd-surface"
      role="dialog"
      aria-label="AI Copilot"
    >
      {/* header */}
      <div className="flex items-center gap-2 border-b border-sd-line px-4 py-3">
        <Sparkles className="h-4 w-4 text-sd-cobalt-text" />
        <div className="flex-1 leading-tight">
          <div className="text-[13px] font-semibold text-sd-ink">BlueTeamDeck Assistant</div>
          <div className="font-mono text-[10px] text-sd-sec-dim">context: {view} {view === 'triage' && selectedAlertId ? `· ${selectedAlertId}` : ''}</div>
        </div>
        <button onClick={() => setOpen(false)} className="press rounded p-1.5 text-sd-sec-mid hover:bg-sd-surface2 hover:text-sd-ink" aria-label="Close copilot (Esc)">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* messages */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {msgs.length === 0 ? (
          <div className="pt-6 text-center">
            <Sparkles className="mx-auto h-6 w-6 text-sd-sec-dim" />
            <p className="mt-2 text-[13px] font-semibold text-sd-ink">Your SOC copilot is on shift</p>
            <p className="mx-auto mt-1 max-w-[300px] text-[11.5px] leading-relaxed text-sd-sec-mid">
              I can see the live queue ({metrics?.openAlerts ?? 0} open), your progress ({progress?.xp ?? 0} XP) and the alert you are triaging.
              Ask anything, or say open Academy / open Alert Triage — I answer and open every module. I teach, I never spoil a graded verdict.
            </p>
          </div>
        ) : (
          msgs.map((m, i) => (
            <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div className={cn(
                'max-w-[92%] whitespace-pre-wrap rounded-lg px-3 py-2 text-[12.5px] leading-relaxed',
                m.role === 'user'
                  ? 'bg-sd-surface2 text-sd-ink'
                  : 'border border-sd-line bg-sd-base text-sd-ink-2',
              )}>
                {m.content}
                {m.role === 'assistant' && m.provider ? (
                  <div className="mt-1 font-mono text-[9.5px] text-sd-sec-dim">
                    {formatProviderBadge(m.provider, m.model)}
                  </div>
                ) : null}
              </div>
            </div>
          ))
        )}
        {busy ? (
          <div className="flex items-center gap-2 text-[11px] text-sd-sec-mid">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sd-cobalt-text" /> thinking — reading the live simulation state…
          </div>
        ) : null}
        {error ? (
          <div className="rounded-lg border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 px-3 py-2 text-[12px] text-sd-sevcrit">
            {error}
            <button onClick={() => setError(null)} className="press ml-2 underline underline-offset-2 hover:text-sd-sevcrit">dismiss</button>
          </div>
        ) : null}
      </div>

      {/* v222 P1-5: ONE drawer, every AI surface reachable from it — the
          copilot is the unified entry point; the module-bound assistants
          open in their modules, the voice practice hub opens in place. */}
      {msgs.length === 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-sd-line/70 px-4 py-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">AI surfaces</span>
          <button
            onClick={() => { setOpen(false); window.dispatchEvent(new CustomEvent('soc:voice-open')) }}
            title="Voice practice hub — answer out loud, rehearse interviews and drills"
            className="press rounded-md border border-sd-line bg-sd-surface/70 px-2 py-1 text-[10.5px] font-semibold text-sd-sec-strong transition-colors hover:border-sd-cobalt-deep/40 hover:text-sd-cobalt-text"
          >
            <Mic className="mr-1 inline h-3 w-3" /> Voice practice
          </button>
          <button
            onClick={() => { setOpen(false); useSoc.getState().setView('interview') }}
            title="Interview Room — the panel coach with rubric feedback"
            className="press rounded-md border border-sd-line bg-sd-surface/70 px-2 py-1 text-[10.5px] font-semibold text-sd-sec-strong transition-colors hover:border-sd-cobalt-deep/40 hover:text-sd-cobalt-text"
          >
            <Users className="mr-1 inline h-3 w-3" /> Interview coach
          </button>
          <button
            onClick={() => { setOpen(false); useSoc.getState().setView('academy') }}
            title="Academy — lesson checkpoint tutor and exam prep"
            className="press rounded-md border border-sd-line bg-sd-surface/70 px-2 py-1 text-[10.5px] font-semibold text-sd-sec-strong transition-colors hover:border-sd-cobalt-deep/40 hover:text-sd-cobalt-text"
          >
            <GraduationCap className="mr-1 inline h-3 w-3" /> Academy tutor
          </button>
        </div>
      ) : null}

      {/* suggestion chips */}
      {msgs.length === 0 ? (
        <div className="flex flex-wrap gap-1.5 border-t border-sd-line/70 px-4 py-2.5">
          {chips.map((c) => (
            <button
              key={c}
              onClick={() => void send(c)}
              className="press rounded-md border border-sd-line bg-sd-surface/70 px-2.5 py-1.5 text-[11px] text-sd-sec-strong transition-colors hover:border-sd-cobalt-deep/40 hover:text-sd-cobalt-pale"
            >
              {c}
            </button>
          ))}
        </div>
      ) : null}

      {/* input */}
      <div className="border-t border-sd-line p-3">
        <div className="mb-2 flex items-center gap-1" role="radiogroup" aria-label="AI model provider">
          <span className="mr-1 text-[9.5px] font-semibold uppercase tracking-wider text-sd-sec-dim">Model</span>
          {PROVIDER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={provider === opt.id}
              title={opt.hint}
              onClick={() => setProvider(opt.id)}
              className={cn(
                'press rounded-md border px-2 py-0.5 text-[10.5px] font-medium transition-colors',
                provider === opt.id
                  ? 'border-sd-orange-btn bg-sd-orange-btn text-sd-on-orange'
                  : 'border-sd-line bg-sd-surface text-sd-sec-mid hover:border-sd-sec-dim hover:text-sd-ink',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); void send(input) }}
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything, or type: open Academy…"
            className="h-9 flex-1 rounded-lg border border-sd-line bg-sd-surface/70 px-3 text-[12.5px] text-sd-ink outline-none placeholder:text-sd-sec-dim focus:border-sd-cobalt-deep/50"
            maxLength={1000}
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sd-cobalt text-sd-base transition-opacity hover:bg-sd-cobalt-deep disabled:opacity-40"
            aria-label="Send"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
        <div className="mt-1.5 text-[10px] text-sd-sec-dim">
          Grounded in live simulation data · never reveals graded verdicts · <kbd className="rounded border border-sd-line-soft bg-sd-line/70 px-1 font-mono text-[9px]">Esc</kbd> to close
        </div>
      </div>
    </aside>
  )
}
