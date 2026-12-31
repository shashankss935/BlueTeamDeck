// v67 API backlog — per-IP throttle for expensive unauthenticated routes.
//
// WHY: world-watch POST (web search → AI analysis, maxDuration 300), the
// AI routes and the interview POST are unauthenticated (the platform has
// no login by design — single-analyst trainer), so one client could drive
// unbounded provider spend and CPU. A small in-memory sliding window per
// (route, ip) bounds that: no store, no lockfile, restarts clean.
//
// Deliberately per-process: this is abuse-shaping, not authn. The limit
// values are generous enough that a human learner never hits them.

interface Bucket { hits: number[] }

const buckets = new Map<string, Bucket>()
const MAX_KEYS = 4096

/** true = allow this request; false = over the limit. */
export function throttleOk(route: string, ip: string, limit: number, windowMs: number): boolean {
  const key = `${route}:${ip}`
  const now = Date.now()
  const b = buckets.get(key)
  const hits = b ? b.hits.filter((t) => now - t < windowMs) : []
  if (hits.length >= limit) {
    buckets.set(key, { hits })
    return false
  }
  hits.push(now)
  buckets.set(key, { hits })
  // opportunistic prune: expired first, then hard FIFO cap so active IP spray
  // inside a single window can never grow the map unboundedly
  if (buckets.size > MAX_KEYS) {
    for (const [k, v] of buckets) {
      if (!v.hits.some((t) => now - t < windowMs)) buckets.delete(k)
    }
    if (buckets.size > MAX_KEYS) {
      for (const k of buckets.keys()) {
        buckets.delete(k)
        if (buckets.size <= MAX_KEYS) break
      }
    }
  }
  return true
}

/** client ip: first x-forwarded-for hop (behind the preview proxy), else
 *  'local' (same-box dev — everyone shares one bucket, which is fine). */
export function clientIp(req: Request): string {
  const xf = req.headers.get('x-forwarded-for')
  if (xf) return xf.split(',')[0]!.trim().slice(0, 64) || 'local'
  const real = req.headers.get('x-real-ip')
  return real?.trim().slice(0, 64) || 'local'
}

export function tooMany(route: string, limit: number, windowSec: number): Response {
  return Response.json(
    { error: `rate limit: max ${limit} ${route} requests per ${windowSec}s per client` },
    { status: 429, headers: { 'Retry-After': String(windowSec) } },
  )
}

/** v202: test isolation — the sliding window is module state, so a suite
 *  that hammers a throttled route would poison the NEXT test's first
 *  request. Suites call this in beforeEach for clean throttle state. */
export function resetThrottlesForTests(): void {
  buckets.clear()
}
