'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — v129 TutorBar — the shared voice-tutor UI.
//
// One component serves BOTH modes the user asked for, in BOTH
// learning surfaces (Academy Lesson Studio, Training Lab):
//   • COURSE MODE (narration): a play/pause/skip chapter strip.
//     "Just course mode" — press play, the lesson speaks itself
//     chapter by chapter; the chapter list shows where you are.
//   • ASK MODE (voice Q&A): hold-to-ask mic button → VAD recorder
//     → transcription → the advanced model's answer, SPOKEN, with
//     the full text, study picks and glossary terms under it. A
//     typed input is always available as the fallback path.
// The bar is deliberately compact (one toolrow) because it sits
// inside busy learning surfaces, and every state degrades
// honestly (mic denied → typed; AI down → fallback-styled panel;
// TTS down → text still there).
// ============================================================

import { useEffect, useState } from 'react'
import { BookAudio, Mic, Pause, Play, Square, SkipBack, SkipForward, Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useNarrationPlayer, useVoiceTutor, type NarrationChapter } from './voice-tutor'
import { narrationRemoteListen, narrationRemotePublishState, type NarrationRemoteState } from '@/lib/soc/narration-remote'

/** The narration strip: play/pause + chapter position + skip.
 *  v130: also the REMOTE-CONTROL endpoint — the global voice
 *  assistant drives this player through the narration-remote bus
 *  in whichever view it is currently mounted. */
export function NarrationBar({ player, className }: { player: ReturnType<typeof useNarrationPlayer>; className?: string }) {
  const { state, chapter, total, label, error } = player

  // v130 voice remote: execute commands from the assistant + answer
  // queries with the live player state
  useEffect(() => {
    return narrationRemoteListen((cmd) => {
      const publish = (s: NarrationRemoteState['state']) =>
        narrationRemotePublishState({ state: s, chapter, total, label })
      switch (cmd) {
        case 'play': player.play(); break
        case 'pause': player.pause(); publish('paused'); break
        case 'resume': player.resume(); publish('playing'); break
        case 'stop': player.stop(); publish('idle'); break
        case 'next': player.skip(1); break
        case 'prev': player.skip(-1); break
        case 'query': publish(state); break
      }
    })
  }, [player, state, chapter, total, label])

  if (total === 0) return null
  return (
    <div className={cn('flex flex-wrap items-center gap-2 rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.04] px-2.5 py-1.5', className)} data-testid="narration-bar">
      <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-text"><BookAudio className="h-3 w-3" /> Course mode</span>
      {state === 'playing' ? (
        <button onClick={player.pause} title="Pause narration" className="flex h-6 w-6 items-center justify-center rounded border border-sd-line-soft bg-sd-surface text-sd-sec-strong hover:border-sd-cobalt/50">
          <Pause className="h-3 w-3" />
        </button>
      ) : (
        <button onClick={() => (state === 'paused' ? player.resume() : player.play())} title="Play the lesson aloud, chapter by chapter" className="flex h-6 w-6 items-center justify-center rounded border border-sd-cobalt/50 bg-sd-cobalt/15 text-sd-cobalt-text hover:border-sd-cobalt-deep">
          <Play className="h-3 w-3" />
        </button>
      )}
      <button onClick={() => player.skip(-1)} title="Previous chapter" className="flex h-6 w-6 items-center justify-center rounded border border-sd-line-soft bg-sd-surface text-sd-sec hover:text-sd-ink-2"><SkipBack className="h-3 w-3" /></button>
      <button onClick={() => player.skip(1)} title="Next chapter" className="flex h-6 w-6 items-center justify-center rounded border border-sd-line-soft bg-sd-surface text-sd-sec hover:text-sd-ink-2"><SkipForward className="h-3 w-3" /></button>
      {state !== 'idle' ? (
        <button onClick={player.stop} title="Stop narration" className="flex h-6 w-6 items-center justify-center rounded border border-sd-line-soft bg-sd-surface text-sd-sec hover:text-sd-ink-2"><Square className="h-2.5 w-2.5" /></button>
      ) : null}
      <span className="min-w-0 truncate font-mono text-[10px] text-sd-sec-mid" title={label}>
        {state === 'loading' ? 'synthesizing…' : state === 'error' ? (error ?? 'voice unavailable') : `${label}`}
      </span>
      <span className="ml-auto shrink-0 font-mono text-[10px] tabular-nums text-sd-sec-mid">{chapter + 1}/{total}</span>
    </div>
  )
}

/** The Q&A side: mic → question → spoken answer + study picks. */
export function TutorAskPanel({ qa, compact }: { qa: ReturnType<typeof useVoiceTutor>; compact?: boolean }) {
  const [typed, setTyped] = useState('')
  const { state, answer, question, source, error } = qa
  const busy = state === 'recording' || state === 'transcribing' || state === 'thinking' || state === 'speaking'

  return (
    <div className={cn('rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.03] p-3', compact ? 'space-y-2' : 'space-y-2.5')} data-testid="tutor-ask">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-text">Ask the tutor — by voice or text</span>
        {qa.recState === 'listening' ? (
          <span className="flex items-center gap-1 font-mono text-[10px] text-sd-sevcrit"><Mic className="h-3 w-3 animate-pulse" /> {qa.elapsedSec}s</span>
        ) : null}
        <span className="ml-auto font-mono text-[9px] uppercase text-sd-sec-dim">{state}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {qa.recState === 'listening' ? (
          <Button size="sm" variant="outline" className="h-7 border-sd-sevcrit-btn/40 text-sd-sevcrit-soft text-[10px]" onClick={qa.finishRecording} title="Send the question now">
            <Square className="mr-1 h-3 w-3" /> Send question
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="h-7 border-sd-cobalt/40 text-sd-cobalt-text text-[10px]" disabled={busy} onClick={qa.startRecording} title="Ask a question with your voice — anything SOC, networking, malware, alerts">
            <Mic className="mr-1 h-3 w-3" /> Ask by voice
          </Button>
        )}
        <form
          className="flex min-w-0 flex-1 items-center gap-1.5"
          onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { qa.askTyped(typed.trim()); setTyped('') } }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="…or type it: how do I investigate an alert in depth?"
            className="h-7 min-w-0 flex-1 rounded border border-sd-line-soft bg-sd-surface px-2 text-[11px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none"
          />
          <Button size="sm" type="submit" className="h-7 bg-sd-cobalt-btn text-sd-on-cobalt text-[10px] hover:bg-sd-cobalt-btn-deep" disabled={busy || !typed.trim()}>
            {state === 'thinking' ? 'thinking…' : 'Ask'}
          </Button>
        </form>
      </div>

      {/* mic level meter while recording */}
      {qa.recState === 'listening' ? (
        <div className="h-1 overflow-hidden rounded bg-sd-line">
          <div className="h-full rounded bg-sd-sevcrit-btn/70 transition-[width] duration-150" style={{ width: `${Math.min(100, Math.round(qa.level * 140))}%` }} />
        </div>
      ) : null}

      {error ? <p className="text-[10px] text-sd-sevcrit">{error}</p> : null}

      {question && !answer && busy ? (
        <p className="font-mono text-[10px] text-sd-sec">Q: {question}</p>
      ) : null}

      {answer ? (
        <div className="space-y-2 rounded border border-sd-line-soft/70 bg-sd-surface/50 p-2.5">
          <div className="flex items-center gap-1.5">
            <Volume2 className={cn('h-3 w-3', state === 'speaking' ? 'animate-pulse text-sd-cobalt-text' : 'text-sd-sec-mid')} />
            <span className="font-mono text-[9px] text-sd-sec-mid">{source === 'fallback' ? 'offline answer — AI unreachable' : 'AI tutor answer'}</span>
            {question ? <span className="ml-auto truncate font-mono text-[9px] text-sd-sec-dim" title={question}>Q: {question}</span> : null}
          </div>
          <p className="text-[11px] leading-relaxed text-sd-ink-2">{answer.answer}</p>
          {answer.study?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {answer.study.map((s, i) => (
                <span key={i} className="rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">
                  {s.course} · {s.lesson}
                </span>
              ))}
            </div>
          ) : null}
          {answer.terms?.length ? (
            <ul className="space-y-1">
              {answer.terms.map((t, i) => (
                <li key={i} className="text-[10px] leading-relaxed text-sd-sec-mid"><span className="font-semibold text-sd-sec">{t.term}</span> — {t.def}</li>
              ))}
            </ul>
          ) : null}
          <button onClick={qa.clear} className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim hover:text-sd-sec">clear</button>
        </div>
      ) : null}
    </div>
  )
}
