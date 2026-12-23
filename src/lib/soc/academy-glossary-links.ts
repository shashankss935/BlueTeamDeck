// ============================================================
// v213 (G5) — glossary ⇄ lesson cross-links.
//
// Every glossary term links to the lessons that actually teach it,
// derived from the client-safe curriculum text itself (title +
// objectives + section headings + section body + tips + takeaway),
// with word-boundary matching (plural-tolerant, regex-escaped) so
// "Agent" never matches "pageant".
//
// One lazily-built lowercase blob per lesson; a per-term cache.
// No false-positive map, no hand-curated table to drift.
// ============================================================
import { ACADEMY_TRACKS } from './academy-curriculum'

export interface TermLessonLink {
  lessonId: string
  title: string
  trackCode: string
  mins: number
}

interface LessonBlob { lessonId: string; title: string; trackCode: string; mins: number; text: string }

let blobs: LessonBlob[] | null = null

function lessonText(lesson: {
  title: string
  objectives?: string[]
  sections?: Array<{ h?: string; md?: string }>
  tips?: Array<{ t?: string; d?: string } | string>
  takeaway?: string
}): string {
  const parts: string[] = [lesson.title]
  if (Array.isArray(lesson.objectives)) parts.push(...lesson.objectives)
  for (const s of lesson.sections ?? []) {
    if (typeof s?.h === 'string') parts.push(s.h)
    if (typeof s?.md === 'string') parts.push(s.md)
  }
  for (const tip of lesson.tips ?? []) {
    if (typeof tip === 'string') parts.push(tip)
    else if (tip && typeof tip.t === 'string') parts.push(tip.t, typeof tip.d === 'string' ? tip.d : '')
  }
  if (typeof lesson.takeaway === 'string') parts.push(lesson.takeaway)
  return parts.join('\n').toLowerCase()
}

function ensureBlobs(): LessonBlob[] {
  if (blobs) return blobs
  blobs = []
  for (const track of ACADEMY_TRACKS) {
    for (const lesson of track.lessons) {
      blobs.push({
        lessonId: lesson.id,
        title: lesson.title,
        trackCode: track.code,
        mins: lesson.mins,
        text: lessonText(lesson as never),
      })
    }
  }
  return blobs
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Match variants for a glossary term, strongest first: the verbatim
 *  term, then the core with any parenthetical suffix stripped ("False
 *  Positive (FP)" → "false positive"), then slash alternatives
 *  ("STIX/TAXII/MISP" → stix, taxii, misp). */
function termVariants(term: string): string[] {
  const raw = term.trim()
  const out = new Set<string>([raw])
  const core = raw.replace(/\s*\([^)]*\)\s*$/, '').trim()
  if (core && core !== raw) out.add(core)
  for (const alt of raw.split(/\s*[/·]\s*/)) {
    const a = alt.replace(/\s*\([^)]*\)\s*$/, '').trim()
    if (a.length >= 3) out.add(a)
  }
  return [...out]
}

const cache = new Map<string, TermLessonLink[]>()

/** The lessons that teach a glossary term (strongest hits first, capped). */
export function lessonsTeachingTerm(term: string, cap = 3): TermLessonLink[] {
  const key = `${term}::${cap}`
  const hit = cache.get(key)
  if (hit) return hit
  const out: TermLessonLink[] = []
  const seen = new Set<string>()
  for (const variant of termVariants(term)) {
    // word-boundary match, plural-tolerant ("beacons" matches "Beacon")
    const re = new RegExp(`\\b${escapeRe(variant)}(e?s)?\\b`, 'i')
    for (const b of ensureBlobs()) {
      if (seen.has(b.lessonId)) continue
      if (re.test(b.text)) {
        seen.add(b.lessonId)
        out.push({ lessonId: b.lessonId, title: b.title, trackCode: b.trackCode, mins: b.mins })
        if (out.length >= cap) { cache.set(key, out); return out }
      }
    }
  }
  cache.set(key, out)
  return out
}
