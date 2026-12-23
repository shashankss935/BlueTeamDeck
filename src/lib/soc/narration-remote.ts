// ============================================================
// BlueTeamDeck SOC Simulator — v130 narration remote-control bus.
//
// The global voice assistant ("Alexa/Siri" upgrade) can command
// the lesson narration from ANY view — "play the lesson", "pause",
// "next chapter" — but the narration player state lives inside
// the Academy Lesson Studio and the Training Lab workspace. This
// bus is the bridge: a window-event pub/sub that keeps the
// assistant decoupled from the views. Whoever has an ACTIVE
// narration player subscribes and executes; the assistant fires
// and speaks the confirmation regardless.
// ============================================================

export type NarrationRemoteCommand =
  | 'play' | 'pause' | 'resume' | 'stop' | 'next' | 'prev'
  | 'query' // the active player reports back (state + chapter label)

export interface NarrationRemoteState {
  /** 'none' → no player is mounted/active in the current view */
  state: 'none' | 'idle' | 'loading' | 'playing' | 'paused' | 'error'
  chapter: number
  total: number
  label: string
}

const EVT = 'soc-narration-remote'

export function narrationRemoteSend(cmd: NarrationRemoteCommand): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(EVT, { detail: { cmd } }))
}

export function narrationRemoteListen(handler: (cmd: NarrationRemoteCommand) => NarrationRemoteState | void): () => void {
  if (typeof window === 'undefined') return () => {}
  const fn = (e: Event) => handler((e as CustomEvent).detail?.cmd as NarrationRemoteCommand)
  window.addEventListener(EVT, fn)
  return () => window.removeEventListener(EVT, fn)
}

/** The active player answers a 'query' (or any command) by publishing
 *  its state on the reply channel — the assistant reads this to speak
 *  honest confirmations ("nothing is playing right now"). */
const REPLY_EVT = 'soc-narration-remote-reply'

export function narrationRemotePublishState(state: NarrationRemoteState): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(REPLY_EVT, { detail: state }))
}

export function narrationRemoteAwaitState(timeoutMs = 220): Promise<NarrationRemoteState> {
  if (typeof window === 'undefined') return Promise.resolve({ state: 'none', chapter: 0, total: 0, label: '' })
  return new Promise((resolve) => {
    let done = false
    const fn = (e: Event) => {
      if (done) return
      done = true
      cleanup()
      resolve((e as CustomEvent).detail as NarrationRemoteState)
    }
    const cleanup = () => window.removeEventListener(REPLY_EVT, fn)
    window.addEventListener(REPLY_EVT, fn)
    setTimeout(() => {
      if (!done) { done = true; cleanup(); resolve({ state: 'none', chapter: 0, total: 0, label: '' }) }
    }, timeoutMs)
  })
}
