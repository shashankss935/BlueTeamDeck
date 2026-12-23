// v206 — Network Monitor's dedicated telemetry heartbeat.
//
// The deterministic net feed (serverless-net-feed.ts) is a pure
// function of wall-clock time that already rides /api/soc/state —
// but that payload carries the whole world (alerts, incidents, VM,
// playbooks …) and the global client poll runs at a 5 s cadence.
// The Network view polls this tiny endpoint at ~3 s instead, so the
// throughput chart, flows, DNS, IDS and log stream advance visibly
// on every heartbeat without a heavyweight round-trip per tick.
// Engine mode never needs it: the socket's 1 s net:tick stream is
// authoritative there (the client skips this poll while connected).
//
// Contract: { active: false } when the feed is disabled (engine
// path wins) — the client then leaves the rings alone.

import { netFeedSnapshot } from '@/lib/soc/serverless-net-feed'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const snap = netFeedSnapshot()
    if (!snap) {
      return new Response(JSON.stringify({ active: false }), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      })
    }
    return new Response(JSON.stringify({ active: true, ...snap }), {
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  } catch (e) {
    console.error('[api/soc/net]', e)
    return new Response(JSON.stringify({ active: false, error: 'net feed unavailable' }), {
      status: 200, // honesty without drama — the client simply keeps its rings
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  }
}
