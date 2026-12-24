import { NextResponse } from 'next/server'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'
import { guard } from '@/lib/soc/request-guard'

// v223 (AUTH WALL): the session gate makes this per-request — the
// v222 `force-static` posture is retired (a static prerender cannot
// resolve a session, and the guard's DB read broke the build).
export const dynamic = 'force-dynamic'

/**
 * v222 P1-6 (search depth) — the compact Academy lesson index for the global
 * ⌘K palette. id + title + track + minutes only: the full enriched curriculum
 * (sections, tips, worked investigations) stays OUT of the shell bundle —
 * the palette deep-links into the Academy via the academySeed store field,
 * which opens the exact lesson in place.
 */
export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'lessons-index', auth: 'user' })
  if (!g.ok) return g.response!

  const lessons: Array<{ id: string; title: string; track: string; mins: number }> = []
  for (const track of ACADEMY_TRACKS) {
    for (const lesson of track.lessons) {
      lessons.push({ id: lesson.id, title: lesson.title, track: track.code, mins: lesson.mins })
    }
  }
  return NextResponse.json(
    { ok: true, lessons },
    { headers: { 'cache-control': 'private, max-age=300' } },
  )
}
