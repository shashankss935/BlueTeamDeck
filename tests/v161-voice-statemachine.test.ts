// ============================================================
// BlueTeamDeck SOC Simulator — v161 TEST 3 (V4 §13): the audio state machine
// and the streaming demux.
//
//   • correct state transitions (and rejected illegal ones)
//   • barge-in legality (SPEAKING → INTERRUPTED)
//   • cancellation semantics: a retired stream drops late events
//     (no zombie speech, no duplicate speech after recovery)
//   • sentence readiness: TTS starts on the FIRST complete
//     sentence while later deltas still arrive
//
// Pure modules only — offline deterministic.
// ============================================================
import { describe, test, expect } from 'bun:test'
import {
  transition, VoiceMachine, stateIndicator, userHasFloor, turnInFlight,
  type VoiceEvent, type VoiceState,
} from '../src/lib/soc/voice/voice-state-machine'
import {
  frame, parseFrame, splitLines, MentorStreamDemux,
  isSseEventType, type SseEvent,
} from '../src/lib/soc/voice/sse-protocol'

describe('v161 Test 3 — the audio state machine', () => {
  test('the legal conversation arc: listen → process → speak → listen', () => {
    let s: VoiceState = 'IDLE'
    const step = (e: VoiceEvent) => {
      const r = transition(s, e)
      expect(r.ok).toBe(true)
      s = r.state
    }
    step({ type: 'USER_STARTS_LISTENING' })
    expect(s).toBe('LISTENING')
    step({ type: 'USER_SPEECH_FINAL' })
    expect(s).toBe('PROCESSING')
    step({ type: 'SPEECH_START' })
    expect(s).toBe('SPEAKING')
    step({ type: 'SPEECH_DONE' })
    expect(s).toBe('LISTENING')
  })

  test('barge-in: user speech during playback interrupts (mic or Stop)', () => {
    // from SPEAKING, both a spoken barge-in and the stop button land INTERRUPTED
    expect(transition('SPEAKING', { type: 'USER_BARGE_IN' })).toEqual({ ok: true, state: 'INTERRUPTED' })
    expect(transition('SPEAKING', { type: 'USER_STOP' })).toEqual({ ok: true, state: 'INTERRUPTED' })
    // the interrupted utterance becomes the NEW turn
    const r = transition('INTERRUPTED', { type: 'USER_SPEECH_FINAL' })
    expect(r.state).toBe('PROCESSING')
  })

  test('pause / resume round-trips through PAUSED', () => {
    expect(transition('SPEAKING', { type: 'USER_PAUSE' })).toEqual({ ok: true, state: 'PAUSED' })
    expect(transition('PAUSED', { type: 'USER_RESUME' })).toEqual({ ok: true, state: 'SPEAKING' })
    // resuming re-enters playback of queued chunks
    expect(stateIndicator('PAUSED')).toBe('paused')
  })

  test('illegal transitions are rejected with a reason (never rendered)', () => {
    const r = transition('IDLE', { type: 'SPEECH_DONE' })
    expect(r.ok).toBe(false)
    expect(r.state).toBe('IDLE')
    expect(r.reason).toContain('illegal')
    // error recovery re-arms the mic
    expect(transition('ERROR', { type: 'RECOVER' })).toEqual({ ok: true, state: 'LISTENING' })
  })

  test('the machine class tracks state + history (the hub authority)', () => {
    const m = new VoiceMachine()
    expect(m.state).toBe('IDLE')
    expect(m.dispatch({ type: 'USER_STARTS_LISTENING' }).ok).toBe(true)
    expect(m.dispatch({ type: 'SPEECH_START' }).ok).toBe(false) // listening → speaking directly? illegal
    expect(m.state).toBe('LISTENING')
    m.dispatch({ type: 'USER_SPEECH_FINAL' })
    m.dispatch({ type: 'SPEECH_START' })
    expect(m.state).toBe('SPEAKING')
    m.dispatch({ type: 'USER_BARGE_IN' })
    expect(m.state).toBe('INTERRUPTED')
    expect(m.history.length).toBeGreaterThanOrEqual(4)
  })

  test('lifecycle predicates: floor / turn / playback', () => {
    expect(userHasFloor('LISTENING')).toBe(true)
    expect(userHasFloor('INTERRUPTED')).toBe(true)
    expect(userHasFloor('SPEAKING')).toBe(false)
    expect(turnInFlight('PROCESSING')).toBe(true)
    expect(turnInFlight('SPEAKING')).toBe(true)
    expect(turnInFlight('IDLE')).toBe(false)
    expect(stateIndicator('INTERRUPTED')).toBe('interrupted')
  })
})

describe('v161 Test 3 — the SSE protocol + demux (no zombie audio)', () => {
  test('the frame codec round-trips every event type', () => {
    const events: SseEvent[] = [
      { type: 'spoken_delta', text: 'Stage one.' },
      { type: 'display_delta', text: '**Detail**' },
      { type: 'tool_call', tool: 'highlight_target', args: { target: 'mail.headers' }, tier: 1 },
      { type: 'tool_result', tool: 'highlight_target', ok: true, summary: 'spotlit' },
      { type: 'response_complete', spoken: 'Full.', display: 'D', turnId: 't1', firstSpokenMs: 900, totalMs: 1400 },
      { type: 'error', code: 'x', message: 'boom' },
    ]
    for (const e of events) {
      expect(parseFrame(frame(e))).toEqual(e)
    }
    // malformed lines parse to null (never throw)
    expect(parseFrame('not json')).toBeNull()
    expect(parseFrame('{"type":"nonsense"}')).toBeNull()
    expect(isSseEventType('spoken_delta')).toBe(true)
    expect(isSseEventType('nope')).toBe(false)
  })

  test('chunk boundaries: a half JSON line waits for its rest', () => {
    const { lines, rest } = splitLines('data: {"type":"spo')
    expect(lines).toEqual([])
    expect(rest).toBe('data: {"type":"spo')
    const full = splitLines('data: {"type":"spoken_delta","text":"hi"}\n\n data: {"type"')
    expect(full.lines.length).toBe(1)
    expect(full.rest).toBe(' data: {"type"')
  })

  test('demux: spoken accumulates sentence-wise, display streams, tools record', () => {
    const d = new MentorStreamDemux()
    d.feed({ type: 'spoken_delta', text: 'Stage one of ten. ' })
    d.feed({ type: 'spoken_delta', text: 'We check the alert.' })
    expect(d.state.spoken).toBe('Stage one of ten. We check the alert.')
    // both COMPLETE sentences are ready (each arrived with its terminator);
    // the hub speaks them one at a time as each lands
    expect(d.readySentences()).toEqual(['Stage one of ten.', 'We check the alert.'])
    // a fragment WITHOUT a terminator never speaks early:
    d.feed({ type: 'spoken_delta', text: ' next we' })
    expect(d.readySentences()).toEqual(['Stage one of ten.', 'We check the alert.'])
    d.feed({ type: 'display_delta', text: '**Guided**' })
    expect(d.state.display).toBe('**Guided**')
    d.feed({ type: 'tool_call', tool: 'navigate_module', args: { view: 'triage' }, tier: 1 })
    expect(d.state.toolCalls).toHaveLength(1)
    d.feed({ type: 'response_complete', spoken: 'S', display: 'D', turnId: 't', firstSpokenMs: 800, totalMs: 1200 })
    expect(d.state.done).toBe(true)
  })

  test('cancellation: a retired stream drops LATE events — no zombie speech', () => {
    const d = new MentorStreamDemux()
    d.feed({ type: 'spoken_delta', text: 'The first sentence. ' })
    d.cancel()
    // events after the user interrupt are DROPPED (no stale speech plays)
    expect(d.feed({ type: 'spoken_delta', text: 'This must never play.' })).toBe(false)
    expect(d.state.spoken).toBe('The first sentence. ')
    expect(d.cancelled).toBe(true)
    // reset revives the stream for the next turn (a fresh epoch)
    d.reset()
    expect(d.cancelled).toBe(false)
    expect(d.state.spoken).toBe('')
    expect(d.state.epoch).toBeGreaterThan(0)
    // the revived stream accepts fresh events — no duplicate speech
    expect(d.feed({ type: 'spoken_delta', text: 'New turn. ' })).toBe(true)
    expect(d.state.spoken).toBe('New turn. ')
  })

  test('partial streaming events: mid-sentence deltas never speak early', () => {
    const d = new MentorStreamDemux()
    // a fragment without a terminator is NOT a speakable sentence
    d.feed({ type: 'spoken_delta', text: 'checking the SPF record' })
    expect(d.readySentences()).toEqual([])
    d.feed({ type: 'spoken_delta', text: ' which failed.' })
    expect(d.readySentences()).toEqual(['checking the SPF record which failed.'])
  })
})
