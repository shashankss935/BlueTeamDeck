// ============================================================
// BlueTeamDeck SOC Simulator — v161 SSE MENTOR PROTOCOL (V4 Phase 1, §5E).
//
// The V4 dual-channel contract: one assistant turn streams BOTH
//   • spokenText  — ≤ ~55 words of conversational speech (goes to TTS)
//   • displayMarkdown — the detailed visual explanation (queries,
//     logs, IOCs, tables, checklists) for the panel
// ...through a TYPED streaming protocol. The spec names SSE as the
// example transport; this module owns the event contract + the pure
// framing helpers so server route and client demux share ONE source
// of truth (no drift between framer and parser).
//
// Event types (spec §5E, verbatim):
//   spoken_delta    — incremental spoken content
//   display_delta   — incremental visual explanation content
//   tool_call       — typed simulator action request
//   tool_result     — result of an approved simulator action
//   response_complete — final completion signal
//   error           — structured error information
//
// Execution order (spec, mandatory): spoken first → spoken_delta
// events as available → sentence chunker feeds TTS on first complete
// sentence → display_delta continues streaming → tool calls through
// their validated workflow → response_complete. The route implements
// the order; this module defines the shape and the frame codec.
//
// Pure — no Node/next imports (client-safe; test-safe).
// ============================================================

export const SSE_EVENT_TYPES = ['spoken_delta', 'display_delta', 'tool_call', 'tool_result', 'response_complete', 'error'] as const
export type SseEventType = (typeof SSE_EVENT_TYPES)[number]

export function isSseEventType(v: unknown): v is SseEventType {
  return typeof v === 'string' && (SSE_EVENT_TYPES as readonly string[]).includes(v)
}

/* ---------------- typed event payloads ---------------- */

export interface SpokenDeltaEvent { type: 'spoken_delta'; text: string; /** cumulative char offset of this delta in the spoken text */ at?: number }
export interface DisplayDeltaEvent { type: 'display_delta'; text: string; at?: number }
export interface ToolCallEvent {
  type: 'tool_call'
  /** the typed tool id — one of MENTOR_TOOLS (mentor/tools.ts) */
  tool: string
  /** validated args for that tool (target id, query text, step…) */
  args: Record<string, string | number | boolean>
  /** the tool's tier — the client decides confirmation UX from this */
  tier: 1 | 2
  /** Tier-2 only: the pending confirmation id the backend bound */
  confirmationId?: string
  /** Tier-2 only: human-readable action + target + consequence summary */
  confirmPrompt?: string
}
export interface ToolResultEvent {
  type: 'tool_result'
  tool: string
  ok: boolean
  /** a compact result summary for the panel (rows, matched anchors…) */
  summary: string
  /** structured detail the client may render */
  detail?: Record<string, unknown>
}
export interface ResponseCompleteEvent {
  type: 'response_complete'
  /** the full spoken text (for repeat + the transcript record) */
  spoken: string
  /** the full display markdown (the panel body) */
  display: string
  /** turn metadata for the transcript */
  turnId: string
  /** v166: measured generation timings (ms) — latency transparency */
  firstSpokenMs?: number
  totalMs?: number
  source?: 'ai' | 'fallback'
}
export interface SseErrorEvent { type: 'error'; code: string; message: string; retryInSec?: number }

export type SseEvent =
  | SpokenDeltaEvent
  | DisplayDeltaEvent
  | ToolCallEvent
  | ToolResultEvent
  | ResponseCompleteEvent
  | SseErrorEvent

/* ---------------- the frame codec ---------------- */
//
// Wire format: one JSON object per SSE `data:` line. The pure
// encoder/decoder pair here is the ONLY framing code — the route
// writes `frame(e)`, the demux reads `parseFrame(chunk)`.

export function frame(e: SseEvent): string {
  return JSON.stringify(e)
}

export function parseFrame(line: string): SseEvent | null {
  if (!line) return null
  try {
    const j = JSON.parse(line) as Record<string, unknown>
    if (!isSseEventType(j.type)) return null
    return j as unknown as SseEvent
  } catch {
    return null
  }
}

/** Split a raw transport chunk into complete lines (the demux's
 *  half-open-line guard: a chunk boundary inside a JSON line must
 *  not produce a parse error — the remainder waits). */
export function splitLines(buffer: string): { lines: string[]; rest: string } {
  const parts = buffer.split('\n')
  const rest = parts.pop() ?? ''
  return { lines: parts.filter(Boolean), rest }
}

/* ---------------- the client-side demux ---------------- */
//
// Accumulates events in order, answers the questions the spec's
// Test 3 asks about partial streaming events and stale streams:
//   • a bumped epoch RETIRES the stream — late events from it are
//     dropped (no zombie speech after cancellation);
//   • spoken text is accumulated sentence-wise so the TTS chunker
//     can start on the FIRST complete sentence while later deltas
//     still arrive;
//   • cancellation is total: pending buffers clear, the display
//     mirror keeps whatever rendered (the panel text is useful
//     even when interrupted).

export interface DemuxState {
  epoch: number
  spoken: string
  display: string
  done: boolean
  lastError: SseErrorEvent | null
  /** the tool calls this turn requested (in order) */
  toolCalls: ToolCallEvent[]
}

export class MentorStreamDemux {
  private s: DemuxState = { epoch: 0, spoken: '', display: '', done: false, lastError: null, toolCalls: [] }
  private live = true

  get state(): DemuxState { return this.s }

  /** Retire this stream (user interrupted / route closed): later
   *  events on it are dropped — no zombie speech, no stale display. */
  cancel(): void { this.live = false }

  get cancelled(): boolean { return !this.live }

  /** Feed one parsed event. Returns true when the event was accepted
   *  (live stream); false when it was dropped (stale/retired). */
  feed(e: SseEvent): boolean {
    if (!this.live) return false
    switch (e.type) {
      case 'spoken_delta':
        this.s.spoken += e.text
        return true
      case 'display_delta':
        this.s.display += e.text
        return true
      case 'tool_call':
        this.s.toolCalls.push(e)
        return true
      case 'tool_result':
      case 'response_complete':
        if (e.type === 'response_complete') {
          this.s.spoken = e.spoken || this.s.spoken
          this.s.display = e.display || this.s.display
          this.s.done = true
        }
        return true
      case 'error':
        this.s.lastError = e
        return true
      default:
        return false
    }
  }

  /** The complete sentences available for TTS so far (the spec's
   *  sentence chunker input): a sentence is ready when a
   *  terminator landed; the tail without one is NOT spoken yet. */
  readySentences(): string[] {
    const text = this.s.spoken
    if (!text) return []
    const out: string[] = []
    // walk terminator-by-terminator: every span BEFORE a terminator is a
    // ready sentence; the trailing fragment (no terminator yet) is not
    // (a terminator at end-of-string still completes its sentence)
    const TERM = /([.!?…]+)(\s+|$)/g
    let last = 0
    let m: RegExpExecArray | null
    while ((m = TERM.exec(text))) {
      const end = m.index + m[0].length
      const piece = text.slice(last, end).trim()
      if (piece) out.push(piece)
      last = end
    }
    return out.filter(Boolean)
  }

  reset(): void {
    this.s = { epoch: this.s.epoch + 1, spoken: '', display: '', done: false, lastError: null, toolCalls: [] }
    this.live = true
  }
}

/* ---------------- spoken-length discipline (§5E) ---------------- */
//
// "spokenText: ~2–4 sentences, strict max ~55 words per turn unless
// the user explicitly requests a deep explanation." The route's
// prompt enforces it at generation time; this guard enforces it at
// TRANSPORT time (a verbose model can never reach TTS).

export const SPOKEN_MAX_WORDS = 55
/** an explicit deep-explanation request lifts the cap to this */
export const DEEP_MAX_WORDS = 220

const DEEP_RE = /\b(deep|detail(?:ed)?|in depth|thorough(?:ly)?|everything|full explanation|walk me through everything)\b/i

export function wantsDeepExplanation(question: string): boolean {
  return DEEP_RE.test(question)
}

export function clampSpokenWords(text: string, max = SPOKEN_MAX_WORDS): { text: string; truncated: boolean } {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length <= max) return { text, truncated: false }
  // cut at the last sentence terminator INSIDE the budget when there is
  // one (speech stops cleanly), else hard at the budget
  const budget = words.slice(0, max).join(' ')
  const cut = /^([\s\S]*[.!?…])/.exec(budget)
  const text2 = cut && cut[1] && cut[1].length > 20 ? cut[1] : words.slice(0, max - 1).join(' ') + ' —'
  return { text: text2.trim(), truncated: true }
}
