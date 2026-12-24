import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guard } from '@/lib/soc/request-guard'
import { profileSliceOf, publicProjectionOf } from '@/lib/soc/profile'

export const dynamic = 'force-dynamic'

/**
 * v224 (BENCHMARK PROFILE) — the opt-in public profile view.
 * NO login required by design, but ONLY the sections the learner switched
 * public are rendered — enforced server-side by publicProjectionOf, not
 * by hiding UI. No email, no sessions, no weak topics, no auth events,
 * no ground truth ever. Sharing disabled / slug gone → 404.
 * `X-Robots-Tag: noindex` always: public profiles never enter search
 * indexes unless the learner explicitly opts in via the meta robots tag.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const g = await guard(req, { route: 'public-profile', auth: 'public', limit: 60, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const { slug } = await ctx.params
  if (!slug || slug.length < 8) return NextResponse.json({ ok: false }, { status: 404 })
  const meta = await db.profileMeta.findUnique({ where: { publicSlug: slug } })
  if (!meta || !meta.publicEnabled) return NextResponse.json({ ok: false }, { status: 404 })
  const slice = await profileSliceOf(meta.id, null)
  if (!slice || !slice.privacy.publicEnabled || slice.privacy.publicSlug !== slug) {
    return NextResponse.json({ ok: false }, { status: 404 })
  }
  const view = publicProjectionOf(slice)
  return NextResponse.json(view, {
    status: 200,
    headers: { 'X-Robots-Tag': 'noindex, nofollow', 'cache-control': 'no-store' },
  })
}
