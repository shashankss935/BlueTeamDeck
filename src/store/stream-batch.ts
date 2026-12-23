// ============================================================
// v174 TOUCH-RESPONSE FIX — stream batcher for the 1 Hz engine feeds.
//
// WHY: the engine emits net:tick / log:line / packet:new every ~1 s
// (three independent intervals), and each handler called set()
// DIRECTLY — every set re-renders every subscriber. 34 components call
// useSoc() WITHOUT a selector (zustand v5: a selector-less subscription
// re-renders on EVERY set), so one tick = three full-tree re-renders per
// second. On a phone the main thread saturated with reconciliation +
// layout at 3 Hz and taps queued behind it — "touch response is slow".
//
// WHAT: per-slice ring buffers get ONE coalesced set() per 250 ms window
// (rAF-aligned when visible). The three feeds land in the same frame
// instead of three separate renders; payloads keep the exact ring
// semantics the old handlers enforced (caps 90/120/400).
// Correctness notes:
//   • order within a slice is preserved (append order kept);
//   • caps are the SAME caps the old handlers enforced;
//   • flush-on-visibility: a returning tab flushes immediately so
//     nothing lags one window behind a backgrounded phone.
// ============================================================
import type { LogLine, NetTick } from './soc-client'
import type { WirePacket } from '@/lib/soc/wire'

type Queue = {
  netHistory: NetTick[]
  logLines: LogLine[]
  packets: WirePacket[]
}
type Slice = keyof Queue

/** pending appends per slice + one shared flush timer */
const pending: Queue = { netHistory: [], logLines: [], packets: [] }
let flushing = false
let scheduled = false

// injected by the store to avoid a circular import (the store owns set())
let apply: ((payload: Queue) => void) | null = null
export function bindStreamApply(fn: (payload: Queue) => void) {
  apply = fn
}

export function appendStream(slice: 'netHistory', item: NetTick): void
export function appendStream(slice: 'logLines', item: LogLine): void
export function appendStream(slice: 'packets', item: WirePacket): void
export function appendStream(slice: Slice, item: NetTick | LogLine | WirePacket) {
  if (!item) return
  ;(pending[slice] as (NetTick | LogLine | WirePacket)[]).push(item)
  if (scheduled) return
  scheduled = true
  // 250 ms coalescing window; rAF-aligned when the tab is visible so the
  // flush lands between frames instead of mid-input.
  const run = () => {
    scheduled = false
    flushStreams()
  }
  if (typeof requestAnimationFrame === 'function' && typeof document !== 'undefined' && !document.hidden) {
    requestAnimationFrame(() => setTimeout(run, 250))
  } else {
    setTimeout(run, 250)
  }
}

/** merge pending appends into the current rings, one single set() */
export function flushStreams() {
  if (flushing || !apply) return
  flushing = true
  try {
    const out: Queue = { netHistory: [], logLines: [], packets: [] }
    let touched = false
    for (const slice of Object.keys(pending) as Slice[]) {
      const queue = pending[slice]
      if (!queue.length) continue
      touched = true
      // the store's apply reads get().<slice> itself and appends queue
      ;(out[slice] as typeof queue) = queue
      pending[slice] = [] as never
    }
    if (touched) apply(out)
  } finally {
    flushing = false
  }
}
