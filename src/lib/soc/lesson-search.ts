// ============================================================
// BlueTeamDeck SOC Simulator — v125: the LESSON SEARCH index
//
// The TryHackMe-style "search all rooms" moment for the Academy:
// every lesson of every course, flattened into one searchable list
// (title + objectives + tips + section headings) that the
// command palette and the catalog can both consume. Pure derived
// data — no server round trip, no grading material (lesson
// sections and objectives are already client-safe curriculum
// copy; nothing here touches exam banks).
// ============================================================

import { ACADEMY_TRACKS } from './academy-curriculum'
import { FIELD_GLOSSARY } from './academy-glossary'

export interface LessonHit {
  lessonId: string
  title: string
  trackCode: string
  trackName: string
  tier: string
  mins: number
  /** searchable haystack: title + objectives + tips + section headings */
  haystack: string
}

function buildIndex(): LessonHit[] {
  const hits: LessonHit[] = []
  for (const t of ACADEMY_TRACKS) {
    for (const l of t.lessons) {
      const headings = l.sections.map((s) => s.h).join(' ')
      const objectives = l.objectives.join(' ')
      const tips = l.tips.join(' ')
      hits.push({
        lessonId: l.id,
        title: l.title,
        trackCode: t.code,
        trackName: t.name,
        tier: t.tier,
        mins: l.mins,
        haystack: `${l.title} ${headings} ${objectives} ${tips} ${t.name}`.toLowerCase(),
      })
    }
  }
  return hits
}

/** The full flattened lesson index (built once per module load). */
export const LESSON_INDEX: LessonHit[] = buildIndex()

/** Prefix-tolerant search over the lesson index — every term must hit
 *  somewhere in the haystack (AND semantics, THM-style). */
export function searchLessons(q: string, limit = 8): LessonHit[] {
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return []
  const scored: Array<{ hit: LessonHit; score: number }> = []
  for (const h of LESSON_INDEX) {
    let score = 0
    let ok = true
    for (const t of terms) {
      if (!h.haystack.includes(t)) { ok = false; break }
      // title hits rank above body hits
      score += h.title.toLowerCase().includes(t) ? 3 : 1
    }
    if (ok) scored.push({ hit: h, score })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.hit)
}

/** Glossary search — exact/prefix term matches with definitions. */
export interface GlossaryHit {
  term: string
  def: string
  cat: string
}

export function searchGlossary(q: string, limit = 5): GlossaryHit[] {
  const needle = q.trim().toLowerCase()
  if (!needle) return []
  const out: GlossaryHit[] = []
  for (const g of FIELD_GLOSSARY) {
    if (g.term.toLowerCase().includes(needle) || g.def.toLowerCase().includes(needle)) {
      out.push({ term: g.term, def: g.def, cat: g.cat })
      if (out.length >= limit) break
    }
  }
  return out
}
