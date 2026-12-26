import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getFullState } from '@/lib/soc/store'
import { userForRequest } from '@/lib/soc/auth'
import { academySliceOf } from '@/lib/soc/academy-user'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'state', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    // v215 (A2/A3): the seat + estate lane rides every stateless request as
    // explicit params (rule 8 — cold starts never reset a shift). Last
    // write wins server-side; the response carries the ACTIVE lane so the
    // UI reflects truth, and the feed re-derives on a lane change.
    try {
      const feedMod = await import('@/lib/soc/serverless-feed')
      const url = req.nextUrl
      feedMod.setFeedLane(
        url.searchParams.get('seat') ?? req.headers.get('x-btd-seat'),
        url.searchParams.get('estate') ?? req.headers.get('x-btd-estate'),
      )
    } catch { /* lane pinning is best-effort */ }
    // v206 route-order fix: TICK BEFORE SNAPSHOT. v204 snapped the
    // store BEFORE the feed tick ran, so a cold isolate's very FIRST
    // response shipped `alerts: []` — the backfill only became
    // visible on the second poll (live burst test: 18/24 requests
    // served an empty queue). Tick first and every request, cold or
    // warm, ships the lived-in queue. The feed status rides the
    // payload so the client can render the green "Live Feed" badge.
    let feed: unknown
    try {
      const feedMod = await import('@/lib/soc/serverless-feed')
      feedMod.maybeAutoFeedTick()
      feed = feedMod.feedStatus()
    } catch {
      /* auto feed is best-effort */
    }
    // v205: network telemetry rides the same poll heartbeat. On engineless
    // hosts the net/log socket events never exist, so Network Monitor's
    // rings (netHistory / logLines) would stay empty forever. The net feed
    // is a pure deterministic snapshot — no state to advance, every poll
    // serves the freshest window. Null when disabled (engine path wins).
    let netFeed: { netHistory: unknown[]; logLines: unknown[] } | null = null
    try {
      const netMod = await import('@/lib/soc/serverless-net-feed')
      const snap = netMod.netFeedSnapshot()
      if (snap) netFeed = { netHistory: snap.netHistory, logLines: snap.logLines }
    } catch {
      /* net feed is best-effort */
    }
    const state = await getFullState()
    // Account isolation: EVERY personal progress field swaps to the
    // signed-in actor's namespace — Academy XP/lessons/quizzes/
    // achievements AND workspace verdicts/accuracy/streak/incidents/
    // playbooks/shifts/goal. Only the live alert queue, SLA pressure
    // and generated counts remain the shared simulation floor, and
    // they are labelled as such in accountScope.sharedFloor.
    const actor = await userForRequest(req)
    let accountScope: Record<string, unknown> | null = null
    if (actor) {
      const slice = await academySliceOf(actor)
      state.progress = {
        ...state.progress,
        xp: slice.xp,
        totalTriages: slice.workspace.totalTriages,
        correctTriages: slice.workspace.correctTriages,
        escalations: slice.workspace.escalations,
        incidentsClosed: slice.workspace.incidentsClosed,
        playbooksUsed: slice.workspace.playbooksUsed,
        shiftCount: slice.workspace.shiftCount,
        guidedMode: slice.workspace.guidedMode,
        streak: slice.workspace.streak,
        bestStreak: slice.workspace.bestStreak,
        targetTrack: slice.workspace.targetTrack,
        lessonsDone: slice.lessonsDone,
        quizScores: slice.quizScores,
        achievements: slice.achievements,
      }
      state.metrics = { ...state.metrics, accuracy: slice.workspace.accuracy }
      accountScope = {
        actor: {
          id: actor.id,
          username: actor.username,
          displayName: actor.displayName ?? null,
          role: actor.role,
          isGuest: !!actor.isGuest,
        },
        personal: {
          label: 'Personal — this account only',
          xp: slice.xp,
          lessonsDone: slice.lessonsDone.length,
          workspace: slice.workspace,
        },
        sharedFloor: {
          label: 'Shared simulation floor — not your personal record',
          generated: (feed as { generated?: number } | undefined)?.generated ?? state.metrics.pool,
          pool: state.metrics.pool,
          openAlerts: state.metrics.openAlerts,
          activeIncidents: state.metrics.activeIncidents,
        },
      }
    }
    const payload = { ...state, ...(feed ? { feed } : {}), ...(accountScope ? { accountScope } : {}) }
    const json = JSON.stringify(netFeed ? { ...payload, ...netFeed } : payload)
    // 50x-upgrade (Part 1.5) — conditional delta sync, serverless-safe:
    // a stable content-hash ETag lets an unchanged snapshot answer 304 so
    // the 10-second poll costs ~0 bytes instead of re-shipping the full
    // ~171 KB JSON every tick. `Vary` keeps proxies from caching across
    // actors; no-store still governs (this is live state, never a shared
    // cache entry) — the ETag is purely a client-conditional token.
    const etag = `"s-${createHash('sha256').update(json).digest('base64url').slice(0, 22)}"`
    const inm = req.headers.get('if-none-match')
    if (inm && inm === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: { ETag: etag, 'Cache-Control': 'no-store', Vary: 'Cookie' },
      })
    }
    // v211.1 gzip fix: manual gzip broke every Vercel deployment — the
    // platform proxy strips the manually-set Content-Encoding header but
    // passes the gzipped body through untouched, so fetch() clients got
    // gzip bytes as "application/json", r.json() threw, and the boot
    // splash hung forever on "Connecting to the SOC platform…" while
    // every other route worked. Gzip is now strictly OPT-IN via
    // BTD_STATE_GZIP=1 for the one scenario it was built for (the dev /
    // preview tunnel, where the dev server does not compress). Real
    // hosts (Vercel, self-hosted proxies) compress responses themselves.
    if (process.env.BTD_STATE_GZIP === '1') {
      const body = gzipSync(json, { level: 6 })
      return new Response(new Uint8Array(body), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Encoding': 'gzip',
          ETag: etag,
          'Cache-Control': 'no-store',
          Vary: 'Cookie',
        },
      })
    }
    return new NextResponse(json, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        ETag: etag,
        'Cache-Control': 'no-store',
        Vary: 'Cookie',
      },
    })
  } catch (e) {
    console.error('[api/soc/state]', e)
    return NextResponse.json({ error: 'state unavailable' }, { status: 500 })
  }
}
