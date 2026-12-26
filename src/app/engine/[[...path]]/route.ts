// Same-origin proxy for the SOC detection engine (socket.io on 127.0.0.1:3004,
// or SOC_ENGINE_URL when the engine is hosted on another box).
// The browser talks to /engine/ on the normal app origin; this handler pipes
// the request to the engine. Polling transport only — works through any
// proxy/tunnel because it is plain HTTP on the same origin.

import { userForRequest } from '@/lib/soc/auth'
import { throttleOk, tooMany, clientIp } from '@/lib/soc/shared/rate-limit'

export const dynamic = 'force-dynamic'

const UPSTREAM = process.env.SOC_ENGINE_URL || 'http://127.0.0.1:3004'

// Serverless fix (2026-12-14, generalized v71): a companion engine can
// never be reached on loopback inside a serverless function — nothing
// listens on 127.0.0.1 there. Without a short-circuit the proxy burned
// a fetch into ECONNREFUSED on every socket.io poll and logged 88
// `[engine-proxy] TypeError: fetch failed` errors in ~24 minutes.
// Instead answer 503 straight away (no fetch, no error-level log);
// the client already backs off with capped reconnection and its
// /api/soc/state HTTP polling fallback keeps the UI fully usable.
// Triggers when EITHER:
//   • the host sets VERCEL (serverless, nothing on loopback), or
//   • the operator sets SOC_ENGINE_DISABLED=1 — the generic flag for
//     ANY host without a companion engine (other serverless platforms,
//     static-backed deploys).
// Set SOC_ENGINE_URL to a reachable engine to re-enable the live feed
// on any of those hosts (takes precedence over the short-circuit).
const ENGINE_IMPOSSIBLE =
  (!!process.env.VERCEL || process.env.SOC_ENGINE_DISABLED === '1') &&
  !process.env.SOC_ENGINE_URL

// Log an unreachable upstream at most ONCE per instance per outage window —
// the socket.io client retries forever (8 s backoff cap), so per-request
// logging just floods the error console (and, on Hobby, the 1 h log window).
const g = globalThis as unknown as { __engineProxyWarned?: boolean }

const ENGINE_UNAVAILABLE_BODY = JSON.stringify({ error: 'engine unavailable' })

async function proxy(req: Request): Promise<Response> {
  if (!throttleOk('engine-proxy', clientIp(req), 180, 60_000)) {
    return tooMany('engine-proxy', 180, 60)
  }
  const actor = await userForRequest(req)
  if (!actor) {
    return Response.json({ ok: false, error: 'sign in required' }, { status: 401, headers: { 'cache-control': 'no-store' } })
  }
  const origin = req.headers.get('origin')
  if (origin) {
    try {
      const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host
      if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
        return Response.json({ ok: false, error: 'cross-origin request rejected' }, { status: 403 })
      }
    } catch {
      return Response.json({ ok: false, error: 'cross-origin request rejected' }, { status: 403 })
    }
  }
  const contentLen = Number(req.headers.get('content-length') ?? '0')
  if (Number.isFinite(contentLen) && contentLen > 262_144) {
    return Response.json({ ok: false, error: 'body too large' }, { status: 413 })
  }

  const reqUrl = new URL(req.url)
  const rawUpstreamPath = reqUrl.pathname.replace(/^\/engine\/?/, '/')
  if (rawUpstreamPath !== '/' && rawUpstreamPath !== '/socket.io' && !rawUpstreamPath.startsWith('/socket.io/')) {
    return Response.json({ ok: false, error: 'engine path not allowed' }, { status: 404 })
  }

  if (ENGINE_IMPOSSIBLE) {
    if (!g.__engineProxyWarned) {
      g.__engineProxyWarned = true
      console.warn(
        '[engine-proxy] no companion engine on this host (serverless or SOC_ENGINE_DISABLED, SOC_ENGINE_URL unset) — /engine/* answers 503; the UI falls back to /api/soc/state polling'
      )
    }
    return new Response(ENGINE_UNAVAILABLE_BODY, {
      status: 503,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'x-soc-engine': 'unavailable',
        'cache-control': 'no-store',
      },
    })
  }

  try {
    const target = `${UPSTREAM}${rawUpstreamPath}${reqUrl.search}`

    const headers = new Headers(req.headers)
    headers.delete('host')
    headers.delete('connection')
    headers.delete('accept-encoding')
    headers.delete('content-length')
    // Never leak user session cookies or Authorization tokens to the companion engine
    headers.delete('cookie')
    headers.delete('authorization')
    // v202 security: strip Origin/Referer after our same-origin check above
    // so the engine sees a same-box server call.
    headers.delete('origin')
    headers.delete('referer')

    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req.body,
      // streaming request body (socket.io POST frames). duplex is valid
      // for undici but missing from TS lib types — cast the init object
      // instead of @ts-expect-error, which would FAIL the strict build
      // the day the lib finally declares the field.
      duplex: 'half',
      cache: 'no-store',
    } as RequestInit & { duplex?: 'half' })

    // the engine is talking again — re-arm the once-per-outage warning
    g.__engineProxyWarned = false

    const respHeaders = new Headers()
    for (const h of ['content-type', 'cache-control', 'etag']) {
      const v = upstream.headers.get(h)
      if (v) respHeaders.set(h, v)
    }
    return new Response(upstream.body, { status: upstream.status, headers: respHeaders })
  } catch (e) {
    // one warn per outage window, not one error per poll
    if (!g.__engineProxyWarned) {
      g.__engineProxyWarned = true
      console.warn(
        '[engine-proxy] upstream unreachable:',
        e instanceof Error ? `${e.message}${(e as Error & { cause?: unknown }).cause ? ` (${String((e as Error & { cause?: unknown }).cause)})` : ''}` : e
      )
    }
    return new Response('engine proxy error', { status: 502 })
  }
}

export const GET = proxy
export const POST = proxy
export const OPTIONS = proxy
