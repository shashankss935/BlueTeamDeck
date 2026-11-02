// Same-origin proxy for the SOC detection engine (socket.io on 127.0.0.1:3004).
// The browser talks to /engine/ on the normal app origin; this handler pipes
// the request to the engine. Polling transport only — works through any
// proxy/tunnel because it is plain HTTP on the same origin.

export const dynamic = 'force-dynamic'

const UPSTREAM = 'http://127.0.0.1:3004'

async function proxy(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url)
    const upstreamPath = url.pathname.replace(/^\/engine\/?/, '/')
    const target = `${UPSTREAM}${upstreamPath}${url.search}`

    const headers = new Headers(req.headers)
    headers.delete('host')
    headers.delete('connection')
    headers.delete('accept-encoding')
    headers.delete('content-length')

    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req.body,
      // streaming request body (socket.io POST frames)
      // @ts-expect-error -- duplex is valid for undici but missing from TS types
      duplex: 'half',
      cache: 'no-store',
    })

    const respHeaders = new Headers()
    for (const h of ['content-type', 'cache-control', 'etag']) {
      const v = upstream.headers.get(h)
      if (v) respHeaders.set(h, v)
    }
    return new Response(upstream.body, { status: upstream.status, headers: respHeaders })
  } catch (e) {
    console.error('[engine-proxy]', e)
    return new Response('engine proxy error', { status: 502 })
  }
}

export const GET = proxy
export const POST = proxy
export const OPTIONS = proxy
