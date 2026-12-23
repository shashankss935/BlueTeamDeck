import { NextResponse } from 'next/server'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'

export const dynamic = 'force-static'

/**
 * v222 P1-6 (search depth) — the compact Academy lesson index for the global
 * ⌘K palette. id + title + track + minutes only: the full enriched curriculum
 * (sections, tips, worked investigations) stays OUT of the shell bundle —
 * the palette deep-links into the Academy via the academySeed store field,
 * which opens the exact lesson in place.
 */
export async function GET() {
  const lessons: Array<{ id: string; title: string; track: string; mins: number }> = []
  for (const track of ACADEMY_TRACKS) {
    for (const lesson of track.lessons) {
      lessons.push({ id: lesson.id, title: lesson.title, track: track.code, mins: lesson.mins })
    }
  }
  return NextResponse.json(
    { ok: true, lessons },
    { headers: { 'cache-control': 'public, max-age=300' } },
  )
}
