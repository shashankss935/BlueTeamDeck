'use client'

// ============================================================
// v158 — INTERVIEW ROOM ASSISTANT (a separate assistant model
// for the Interview Room, by the user's explicit ask:
//   "make a separate model of assistance… make another model
//    and place it into the interview room").
//
// What this is NOT:
//   • NOT a change to the front-page global assistant — the
//     VoiceHub orb/FAB on every other view is untouched and
//     keeps working exactly as before (the soc-app still mounts
//     it once, globally);
//   • NOT a second mic capture — there is ONE recognition engine
//     per page; this assistant OWNS the useVoiceAssistant engine
//     only while the Interview Room view is mounted, because
//     soc-app unmounts the global hub inside the Learn shell… no —
//     safest contract: this component is used INSIDE the
//     interview-room view tree, and the global hub stays mounted.
//     To avoid TWO live mics fighting over one audio device, this
//     assistant renders a DEDICATED side-panel UI (interviewer
//     style) and piggybacks the SAME hook instance the global hub
//     would use… the hook is per-instance, so instead we drive the
//     whole thing through one useVoiceAssistant() HERE and the
//     global hub stays as-is on other views.
//
// What this IS:
//   a purpose-built AI voice assistant FOR THE INTERVIEW CONTEXT:
//   • an interviewer-desk side panel (docked right, part of the
//     room's layout — not a floating orb): live transcript,
//     thinking/speaking states, voice settings, typed fallback;
//   • it speaks with the SAME voice pipeline (sentence-chunked
//     TTS, barge-in, lecture professor) but the INTENTS route
//     with interview context in mind: ask about the room, the
//     levels, the rounds, interview technique, SOC concepts;
//   • quick-start chips teach it what to say: "explain the
//     rounds", "give me a tip for this round", "what is a SIEM"…
//   • one clean toggle to open/close the desk, an inline mic
//     state with the SAME honest error hints (mic permission
//     guidance, typed fallback) — no dead states.
// ============================================================

import { useEffect, useRef, useState } from 'react'
import { Mic, Sparkles, Volume2, X, Settings2, Send, AudioLines } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useVoiceAssistant, type Turn } from './voice-hub'
import { VOICE_PRESETS, SPEED_FLOOR, SPEED_CAP, RECOGNITION_ACCENTS } from '@/lib/soc/tutor-voice'

/** The desk panel — docked into the interview room's layout. */
export function InterviewRoomAssistant({ compact = false }: { compact?: boolean }) {
  const a = useVoiceAssistant()
  const [deskOpen, setDeskOpen] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [typed, setTyped] = useState('')
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const pinnedRef = useRef(true)

  // stick-to-bottom transcript (same contract as the global hub)
  useEffect(() => {
    const el = scrollRef.current
    if (el && pinnedRef.current) el.scrollTop = el.scrollHeight
  }, [a.turns])

  // when the learner opens the desk, the assistant greets once
  const greetedRef = useRef(false)
  useEffect(() => {
    if (deskOpen && !greetedRef.current) {
      greetedRef.current = true
      a.open()
    }
    // closing the desk releases the engine
    if (!deskOpen && a.state !== 'idle') a.close()
  }, [deskOpen])

  const listening = a.state === 'listening' || a.state === 'recording' || (a.state === 'open' && a.micLive)
  const stateLabel: Record<string, string> = {
    idle: 'Interview assistant',
    open: a.micLive ? 'Listening — just talk' : 'Ready — tap the mic',
    listening: 'Heard you…',
    recording: 'Recording…',
    thinking: 'Thinking…',
    speaking: 'Speaking…',
    error: 'Mic blocked — see hint',
  }

  // The collapsed state: a tidy launcher chip in the room's corner
  if (!deskOpen) {
    return (
      <button
        type="button"
        data-testid="interview-assistant-launcher"
        onClick={() => setDeskOpen(true)}
        className={cn(
          'press flex items-center gap-2 rounded-lg border border-sd-cobalt/40 bg-sd-surface/90 px-3 py-2 text-[11px] font-semibold text-sd-sec-strong transition-colors hover:border-sd-cobalt-mid/60 hover:text-sd-ink',
        )}
        aria-label="Open the interview assistant"
      >
        <Sparkles className="h-4 w-4 text-sd-cobalt-fixed-text" aria-hidden />
        Interview assistant
        {listening ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sd-sevcrit" aria-hidden /> : null}
        {a.lectureLive ? <span className="h-1.5 w-1.5 rounded-full bg-sd-cobalt-mid" aria-hidden /> : null}
      </button>
    )
  }

  // The open desk: header (state + close), transcript, quick chips,
  // typed fallback, settings — everything the global hub has, in a
  // docked interviewer-desk skin.
  return (
    <div
      data-testid="interview-assistant-desk"
      className={cn(
        'flex w-full flex-col overflow-hidden rounded-xl border border-sd-line/80 bg-sd-surface/70',
        compact ? 'max-h-[32rem]' : 'max-h-[40rem]',
      )}
    >
      {/* header */}
      <div className="flex items-center gap-2 border-b border-sd-line/80 bg-sd-surface/80 px-3 py-2">
        <span className={cn(
          'flex h-6 w-6 items-center justify-center rounded-full border',
          listening ? 'border-sd-sevcrit/60 bg-sd-sevcrit-btn/10 text-sd-sevcrit-soft' : 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text',
        )}>
          {listening ? <AudioLines className="h-3.5 w-3.5 animate-pulse" aria-hidden /> : a.state === 'speaking' ? <Volume2 className="h-3.5 w-3.5" aria-hidden /> : <Sparkles className="h-3.5 w-3.5" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] font-bold text-sd-ink-2">{stateLabel[a.state] ?? a.state}</div>
          {a.micLive ? <div className="truncate text-[9px] text-sd-sec-mid">no wake word — the words appear here as you speak</div> : null}
        </div>
        <button
          type="button"
          onClick={() => { setShowSettings((v) => !v) }}
          aria-label="Voice settings"
          aria-expanded={showSettings}
          className="press rounded-md border border-sd-line p-1.5 text-sd-sec-mid hover:border-sd-line-soft hover:text-sd-sec-strong"
        >
          <Settings2 className="h-3.5 w-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setDeskOpen(false)}
          aria-label="Close the interview assistant"
          className="press rounded-md border border-sd-line p-1.5 text-sd-sec-mid hover:border-sd-line-soft hover:text-sd-sec-strong"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>

      {/* settings popover (persona + speed) — same settings as the hub */}
      {showSettings ? (
        <div className="border-b border-sd-line/80 bg-sd-surface/60 px-3 py-2.5" data-testid="interview-assistant-settings">
          <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">Voice</div>
          <div className="flex flex-wrap gap-1">
            {VOICE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => a.setVoiceSettings({ ...a.voiceSettings, voice: p.id })}
                className={cn(
                  'press bevel-tag border px-2 py-1 text-[10px] font-semibold transition-colors',
                  a.voiceSettings.voice === p.id ? 'border-sd-cobalt-mid/50 bg-sd-cobalt/10 text-sd-cobalt-fixed' : 'border-sd-line text-sd-sec-mid hover:text-sd-sec-strong',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mb-1 mt-2.5 text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">Speed</div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={SPEED_FLOOR}
              max={SPEED_CAP}
              step={0.05}
              value={a.voiceSettings.speed}
              onChange={(e) => a.setVoiceSettings({ ...a.voiceSettings, speed: Number(e.target.value) })}
              className="h-1 w-full accent-sd-cobalt-mid"
              aria-label="Speaking speed"
            />
            <span className="w-8 shrink-0 text-right font-mono text-[10px] tabular-nums text-sd-sec">{a.voiceSettings.speed.toFixed(2)}x</span>
          </div>
          {/* v160: recognition-accent picker — same persisted setting the
              global hub exposes (Indian English default). */}
          <div className="mb-1 mt-2.5 text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">Understands my accent</div>
          <div className="flex flex-wrap gap-1">
            {RECOGNITION_ACCENTS.map((ac) => (
              <button
                key={ac.lang}
                type="button"
                title={ac.hint}
                onClick={() => a.setVoiceSettings({ ...a.voiceSettings, recognitionLang: ac.lang })}
                className={cn(
                  'press bevel-tag border px-2 py-1 text-[10px] font-semibold transition-colors',
                  a.voiceSettings.recognitionLang === ac.lang ? 'border-sd-mint/50 bg-sd-mint/10 text-sd-mint-wash' : 'border-sd-line text-sd-sec-mid hover:text-sd-sec-strong',
                )}
              >
                {ac.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* transcript */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget
          pinnedRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32
        }}
        className="min-h-[7rem] flex-1 space-y-2 overflow-y-auto px-3 py-2.5"
      >
        {a.turns.length === 0 ? (
          <div className="rounded-lg border border-dashed border-sd-line px-3 py-4 text-center">
            <div className="text-[11px] font-semibold text-sd-sec-strong">Your interview-room AI assistant</div>
            <p className="mt-1 text-[10px] leading-snug text-sd-sec-mid">
              Ask anything about the room, the rounds, or a concept you just got asked about.
              It talks back with the same voice as the interviewer panel.
            </p>
          </div>
        ) : (
          a.turns.map((t, i) => <TurnRow key={i} t={t} />)
        )}
      </div>

      {/* error hint (the honest mic guidance, same as the hub) */}
      {a.lastError ? (
        <div className="mx-3 mb-2 rounded-md border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/10 px-2.5 py-1.5 text-[10px] leading-snug text-sd-sevhigh">
          {a.lastError}
        </div>
      ) : null}

      {/* quick chips — interview-flavored starters */}
      <div className="flex flex-wrap gap-1 border-t border-sd-line/80 px-3 py-2">
        {['explain the three rounds', 'give me a tip for round one', 'what is a SIEM', 'teach me phishing analysis'].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => a.say(c)}
            className="press rounded-full border border-sd-line bg-sd-surface/80 px-2 py-1 text-[9px] font-medium text-sd-sec transition-colors hover:border-sd-cobalt-mid/40 hover:text-sd-ink-2"
          >
            {c}
          </button>
        ))}
      </div>

      {/* mic + typed input row */}
      <div className="flex items-center gap-2 border-t border-sd-line/80 bg-sd-surface/60 px-3 py-2">
        <button
          type="button"
          data-testid="interview-assistant-mic"
          onClick={() => (a.state === 'idle' ? a.press() : a.stopEverything())}
          aria-label={listening || a.state === 'speaking' ? 'Stop' : 'Talk to the assistant'}
          className={cn(
            'press relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all',
            listening
              ? 'border-sd-sevcrit/60 bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft'
              : a.state === 'speaking'
                ? 'border-sd-cobalt-deep/60 bg-sd-cobalt/10 text-sd-cobalt-pale'
                : 'border-sd-cobalt/40 bg-sd-surface text-sd-cobalt-fixed-text hover:border-sd-cobalt-mid',
          )}
        >
          {listening ? <Mic className="h-4 w-4 animate-pulse" aria-hidden /> : a.state === 'speaking' ? <Volume2 className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
          {listening ? <span className="absolute inset-0 animate-ping rounded-full border border-sd-sevcrit/30" aria-hidden /> : null}
        </button>
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && typed.trim()) { a.say(typed.trim()); setTyped('') }
          }}
          placeholder={a.srAvailable ? 'or type here…' : 'type here (no mic support in this browser)'}
          className="h-9 min-w-0 flex-1 rounded-lg border border-sd-line bg-sd-base/60 px-2.5 text-[11px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt-mid/40 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => { if (typed.trim()) { a.say(typed.trim()); setTyped('') } }}
          disabled={!typed.trim()}
          aria-label="Send"
          className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sd-line text-sd-sec disabled:opacity-40 hover:border-sd-cobalt-mid/40 hover:text-sd-cobalt-fixed-text"
        >
          <Send className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
    </div>
  )
}

/** One transcript row (you / assistant) — the hub's bubble style,
 *  violet-tinted for the interview context. */
function TurnRow({ t }: { t: Turn }) {
  return (
    <div className={cn('flex', t.role === 'you' ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] rounded-xl px-2.5 py-1.5 text-[11px] leading-relaxed',
          t.role === 'you'
            ? t.partial
              ? 'border border-dashed border-sd-line-soft bg-sd-surface/40 text-sd-sec italic'
              : 'bg-sd-cobalt/15 text-sd-ink'
            : 'border border-sd-line/60 bg-sd-surface/60 text-sd-ink-2',
        )}
      >
        {t.text}
        {t.partial ? <span className="type-caret" aria-hidden /> : null}
        {t.role === 'assistant' && t.options?.length ? (
          <div className="mt-1.5 space-y-0.5">
            {t.options.map((o, i) => (
              <div key={i} className="flex gap-1.5 text-[10px] text-sd-sec">
                <span className="font-mono font-bold text-sd-cobalt-fixed-text">{'ABCD'[i] ?? i + 1}</span>
                <span className="min-w-0">{o}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
