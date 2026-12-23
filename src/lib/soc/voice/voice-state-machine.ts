// ============================================================
// BlueTeamDeck SOC Simulator — v161 AUDIO STATE MACHINE (V4 Phase 1).
//
// The V4 spec (section 5A): an explicit, centrally-managed,
// testable state machine for the voice session:
//   IDLE | LISTENING | PROCESSING | SPEAKING | PAUSED
//   | INTERRUPTED | ERROR
//
// The v133–v160 hub managed a component-local state union with
// transitions scattered across callbacks. This module is the PURE
// transition table the hub (and tests) now defer to: every
// transition is declared, every illegal transition is rejected with
// the reason, and the machine answers the questions the spec's
// Test 3 asks (barge-in legality, recovery after interruption,
// where a resume may go) as data instead of as scattered logic.
//
// Pure — no React, no DOM, no Node imports. The hub keeps its own
// rendering union ('idle' | 'open' | ... | 'error') and MAPS onto
// this machine (open/listening→LISTENING, thinking→PROCESSING,
// speaking→SPEAKING); the machine is the authority for turn
// lifecycle, the union remains the authority for capture mechanics
// (press-to-talk 'recording' has no turn-lifecycle meaning).
// ============================================================

export type VoiceState =
  | 'IDLE'
  | 'LISTENING'
  | 'PROCESSING'
  | 'SPEAKING'
  | 'PAUSED'
  | 'INTERRUPTED'
  | 'ERROR'

/** Why a transition was requested — the machine's guards read it. */
export type VoiceEvent =
  | { type: 'USER_STARTS_LISTENING' }        // mic armed / panel open
  | { type: 'USER_SPEECH_FINAL' }            // a final utterance arrived
  | { type: 'ROUTE_START' }                  // intent routing / LLM began
  | { type: 'SPEECH_START' }                 // first TTS audio playing
  | { type: 'SPEECH_DONE' }                   // natural end of playback
  | { type: 'USER_BARGE_IN' }                // user speaks over playback (mic or Stop)
  | { type: 'USER_STOP' }                    // stop button — kill everything
  | { type: 'USER_PAUSE' }                   // pause request
  | { type: 'USER_RESUME' }                  // resume request
  | { type: 'TURN_COMPLETE' }               // the turn fully finished
  | { type: 'RECOVER' }                      // an errored session re-arms
  | { type: 'TURN_FAILED'; reason?: string } // route/TTS hard failure

/** The legal transition table. Key = current state, value = the event
 *  each state accepts, mapped to the next state. Absent = illegal. */
const TRANSITIONS: Partial<Record<VoiceState, Partial<Record<VoiceEvent['type'], VoiceState>>>> = {
  IDLE: {
    USER_STARTS_LISTENING: 'LISTENING',
    USER_SPEECH_FINAL: 'PROCESSING', // typed/edited transcript while idle is still a turn
    TURN_FAILED: 'ERROR',
  },
  LISTENING: {
    USER_SPEECH_FINAL: 'PROCESSING',
    USER_STOP: 'IDLE',
    USER_PAUSE: 'PAUSED',
    TURN_FAILED: 'ERROR',
  },
  PROCESSING: {
    SPEECH_START: 'SPEAKING',
    TURN_COMPLETE: 'LISTENING', // an answer with no audio (text mode) relaxes to listening
    USER_STOP: 'INTERRUPTED',  // stop during thinking: abort in-flight LLM, land interrupted
    USER_BARGE_IN: 'INTERRUPTED',
    TURN_FAILED: 'ERROR',
  },
  SPEAKING: {
    SPEECH_DONE: 'LISTENING',   // natural end → mic floor returns
    USER_BARGE_IN: 'INTERRUPTED',
    USER_STOP: 'INTERRUPTED',
    USER_PAUSE: 'PAUSED',
    TURN_FAILED: 'ERROR',
  },
  // v160 semantics: INTERRUPTED is the post-interrupt landing state —
  // the in-flight turn was aborted; the next speech final starts a NEW
  // turn, or the hub re-arms the mic and the machine goes back LISTENING.
  INTERRUPTED: {
    USER_STARTS_LISTENING: 'LISTENING',
    USER_SPEECH_FINAL: 'PROCESSING', // the interruption itself becomes the new turn
    USER_STOP: 'INTERRUPTED',        // idempotent — already interrupted
    TURN_FAILED: 'ERROR',
  },
  PAUSED: {
    USER_RESUME: 'SPEAKING', // resume re-enters playback of queued chunks
    USER_SPEECH_FINAL: 'PROCESSING', // speaking over a pause = new turn (barge-in)
    USER_STOP: 'INTERRUPTED',
    TURN_FAILED: 'ERROR',
  },
  ERROR: {
    RECOVER: 'LISTENING', // a re-armed mic after a permission/ASR error
    USER_SPEECH_FINAL: 'PROCESSING', // typed fallback works even in error posture
    USER_STOP: 'IDLE',
  },
}

export interface TransitionResult {
  ok: boolean
  /** the new state when ok (unchanged when rejected) */
  state: VoiceState
  /** why an illegal transition was rejected (test-facing) */
  reason?: string
}

/** Pure transition check. The hub calls this BEFORE every setState —
 *  rejected transitions never reach React, so the rendered state can
 *  only ever be a legal one. */
export function transition(from: VoiceState, event: VoiceEvent): TransitionResult {
  const row = TRANSITIONS[from]?.[event.type]
  if (row) return { ok: true, state: row }
  return {
    ok: false,
    state: from,
    reason: `illegal ${event.type} from ${from}`,
  }
}

/** The turn-lifecycle view the V4 dock renders: which indicator burns. */
export function stateIndicator(s: VoiceState): 'idle' | 'listening' | 'processing' | 'speaking' | 'paused' | 'interrupted' | 'error' {
  return s.toLowerCase() as ReturnType<typeof stateIndicator>
}

/** True when the user holds the floor (safe to route their utterance
 *  WITHOUT the echo filters that only apply while we are speaking). */
export function userHasFloor(s: VoiceState): boolean {
  return s === 'LISTENING' || s === 'INTERRUPTED' || s === 'PAUSED'
}

/** True while a turn is live (its abort/cancel machinery must exist). */
export function turnInFlight(s: VoiceState): boolean {
  return s === 'PROCESSING' || s === 'SPEAKING'
}

/** True when playback is active and barge-in must be watched. */
export function playbackActive(s: VoiceState): boolean {
  return s === 'SPEAKING'
}

// ------------------------------------------------------------
// The hub-side reducer the client adopts: one dispatch point that
// owns the current state ref and exposes dispatch(event). The hub's
// setState stays the RENDER mirror; this class is the authority.
// ------------------------------------------------------------

export class VoiceMachine {
  private s: VoiceState = 'IDLE'
  private readonly log: VoiceEvent[] = []

  get state(): VoiceState { return this.s }

  /** last N events (diagnostics; bounded) */
  get history(): VoiceEvent[] { return this.log.slice(-16) }

  dispatch(event: VoiceEvent): TransitionResult {
    const r = transition(this.s, event)
    if (r.ok) {
      this.s = r.state
      this.log.push(event)
      if (this.log.length > 64) this.log.splice(0, this.log.length - 64)
    }
    return r
  }

  /** Test seam: force a state without events (setup only). */
  reset(s: VoiceState = 'IDLE'): void {
    this.s = s
    this.log.length = 0
  }
}
