import { NextResponse } from 'next/server'
import { lookupIntel } from '@/lib/soc/intel-live'
import { findIntelMatches } from '@/lib/soc/store'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// REAL-TIME IOC lookup — the server fans out to live internet sources
// (ip-api, Shodan InternetDB, Tor exit list, Feodo Tracker, FireHOL,
// Google DoH, RDAP, crt.sh, OpenPhish, NVD, EPSS + optional VirusTotal /
// AbuseIPDB keys) and merges the platform's curated scenario intel.
export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'intel-lookup', auth: 'user' })
  if (!g.ok) return g.response!

  const { searchParams } = new URL(req.url)
  const q = (searchParams.get('q') ?? '').trim()

  if (!q) return NextResponse.json({ error: 'missing ?q=' }, { status: 400 })
  if (q.length > 200) return NextResponse.json({ error: 'query too long' }, { status: 400 })

  try {
    // v209: cold isolates have an empty alert pool until the feed ticks —
    // derive the window first so the "also seen in your queue" pivot works.
    try {
      ;(await import('@/lib/soc/serverless-feed')).maybeAutoFeedTick()
    } catch { /* best-effort */ }
    // light server-side pivot into the live alert pool (never getFullState)
    const matches = await findIntelMatches(q).catch(() => [])
    const result = await lookupIntel(q, matches)
    return NextResponse.json(
      { result },
      { headers: { 'cache-control': 'no-store' } },
    )
  } catch (e) {
    console.error('[api/soc/intel/lookup]', e)
    return NextResponse.json({ error: 'lookup failed' }, { status: 500 })
  }
}
