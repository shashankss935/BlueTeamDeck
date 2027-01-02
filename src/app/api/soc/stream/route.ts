// ============================================================
// v206 — /api/soc/stream — the ONLINE-LIVE feed (server push).
//
// WHY THIS EXISTS: on engineless hosts (Vercel sets VERCEL; any host
// may set SOC_ENGINE_DISABLED=1) there is no companion detection
// engine, so the socket.io path is honestly dead by design — until
// now the UI fell back to /api/soc/state HTTP polling, which means
// the "live" queue only advanced when the client happened to poll:
// alerts arrived in 5–10 s batches, the badge said "auto feed", and
// the whole experience read as static. The user's ask is explicit:
// the engine must be ONLINE-LIVE, not auto feed-live.
//
// WHAT THIS DOES: Server-Sent Events over the same origin — a real
// server-push channel that works inside serverless functions:
//   • ONE connection pins ONE warm isolate for its window, and that
//     isolate IS the session's world: while ANYONE is connected the
//     auto feed advances on the STREAM's heartbeat, not on polls;
//   • every ~2.5 s the server ticks the feed (maybeAutoFeedTick —
//     same generation brain as the companion engine), then pushes:
//       - `alert` events for every alert generated since the last
//         event (the client handler is the SAME one the socket path
//         uses — bell, audio cue, instant prepend);
//       - `net` events with the deterministic network telemetry
//         window (netFeedSnapshot) so Network Monitor's rings
//         advance in real time on every host;
//       - `feed` events with the feed status so the badge renders
//         the green ONLINE-LIVE state from server truth;
//   • the stream self-closes after ~45 s with a `bye` event (well
//     under the 60 s maxDuration ceiling) — the browser's
//     EventSource reconnects automatically using the `retry` hint,
//     giving an effectively continuous feed across function
//     invocations, with zero client-side reconnect churn;
//   • cold-boot backfill runs on the FIRST tick of the FIRST
//     connection (tick-first, v206 semantics): the opening response
//     of a fresh isolate ships a lived-in queue immediately.
//
// Honesty rules preserved: the /engine/ probe still reports "no
// companion engine"; a host with a REAL engine (SOC_ENGINE_URL)
// never opens this stream (the client stays on the socket path).
// The stream exists exactly where the engine cannot — and it is
// labelled what it is: the platform's own detection brain, live.
// ============================================================

import { listAlertsNewestFirst, redactAlert, type PlatformAlert } from '@/lib/soc/store'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'


/** stream heartbeat — also the generation heartbeat while connected */
const TICK_MS = 2500
/** bounded connection window: close cleanly, EventSource reconnects */
const WINDOW_MS = 45_000
/** how many newest alerts to scan for stream-diffs per tick */
const SCAN_CAP = 30

export async function GET(req: Request): Promise<Response> {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'stream', auth: 'user' })
  if (!g.ok) return g.response!

  const enc = new TextEncoder()
  let closed = false
  let timer: ReturnType<typeof setInterval> | null = null
  const startedAt = Date.now()

  // Best-effort modules, same contract as /api/soc/state: a failure in
  // the feed must never break the stream itself.
  let feedMod: typeof import('@/lib/soc/serverless-feed') | null = null
  let netMod: typeof import('@/lib/soc/serverless-net-feed') | null = null
  try { feedMod = await import('@/lib/soc/serverless-feed') } catch { /* feed is best-effort */ }
  try { netMod = await import('@/lib/soc/serverless-net-feed') } catch { /* net feed is best-effort */ }

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        if (closed) return
        try { controller.enqueue(enc.encode(chunk)) } catch { /* client gone */ }
      }
      const emit = (event: string, data: unknown) => {
        send(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
      }

      // A host with a real companion engine (or the feed hard-killed
      // via SOC_AUTO_FEED=0) never needs this stream: say so once and
      // end — the client falls back to the socket / poll path.
      const status = feedMod?.feedStatus()
      if (!status) {
        emit('disabled', { reason: 'feed disabled on this host' })
        closed = true
        try { controller.close() } catch { /* already closed */ }
        return
      }

      const cleanup = () => {
        closed = true
        if (timer) { clearInterval(timer); timer = null }
        try { controller.close() } catch { /* already closed */ }
      }

      const sentIds = new Set<string>()
      // v207 SEED-AFTER-FIRST-TICK: on a cold isolate the FIRST tick's
      // maybeAutoFeedTick() BACKFILLS the lived-in queue (~55 alerts) —
      // a pre-tick seed would mark every backfilled alert "fresh" and
      // replay up to 30 of them on every cold connect: a bell flood that
      // violates the zero-popup rule. So the seed runs INSIDE the first
      // tick, AFTER the backfill: everything in the queue at that moment
      // is NOT a stream event — the client already has it from the state
      // poll (and the alert handler dedupes anyway); replaying 100
      // alerts per connect would just be noise.
      let seeded = false

      const tick = () => {
        try { feedMod?.maybeAutoFeedTick() } catch { /* best-effort */ }
        if (!seeded) {
          seeded = true
          for (const a of listAlertsNewestFirst(SCAN_CAP)) sentIds.add(a.id)
        } else {
          // --- alerts generated since the last event ---
          const fresh: PlatformAlert[] = []
          for (const a of listAlertsNewestFirst(SCAN_CAP)) {
            if (sentIds.has(a.id)) continue
            sentIds.add(a.id)
            // same wire diet as the state route: no evidence blob, no
            // hidden grading truth — full detail comes on open
            fresh.push(redactAlert({ ...a, evidence: undefined, packet: undefined } as never))
          }
          for (const a of fresh) emit('alert', a)
        }
        // --- network telemetry (engineless hosts) ---
        try {
          const snap = netMod?.netFeedSnapshot()
          if (snap) emit('net', snap)
        } catch { /* best-effort */ }
        // --- feed status for the badge ---
        emit('feed', feedMod?.feedStatus() ?? { active: false })
        send(`: ping ${Date.now()}\n\n`)
        // clean self-close before the wall clock — EventSource
        // reconnects via the retry hint
        if (Date.now() - startedAt >= WINDOW_MS) {
          emit('bye', { ms: Date.now() - startedAt })
          cleanup()
        }
      }

      send('retry: 1500\n\n')
      emit('hello', { at: Date.now(), status: status })
      tick()
      timer = setInterval(tick, TICK_MS)

      // client closed the tab / EventSource errored: stop the heart
      // immediately — a warm isolate must not tick for nobody.
      req.signal.addEventListener('abort', () => cleanup())
    },
    cancel() {
      closed = true
      if (timer) { clearInterval(timer); timer = null }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'Connection': 'keep-alive',
      // no proxy buffering on any hop — events must arrive as sent
      'X-Accel-Buffering': 'no',
    },
  })
}
