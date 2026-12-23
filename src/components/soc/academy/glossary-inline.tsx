'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — Academy v93 · inline glossary
// A glossary-aware wrapper around <Markdown>. Terms are
// decorated in the LESSON SOURCE (not the rendered HTML):
// before rendering, the first occurrence of each glossary term
// in the markdown text is wrapped in a [[vm-gloss:id|Term]]
// marker; inlineMd() (markdown.tsx) turns that marker into a
// <button class="vm-gloss"> with the definition carried in a
// data attribute. The popover itself is CSS (globals.css),
// so it works on hover AND keyboard focus with zero JS state.
//
// Why text-side: Markdown escapes everything first, so a marker
// syntax in the source can never inject HTML — the decoration
// is applied by the renderer, on our terms only.
// ============================================================

import { useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Markdown } from './markdown'
import type { GlossaryTermMeta, LearningLevel } from '@/lib/soc/academy-types'

/** glossary marker injected into the md source: [[vm-gloss:{i}|term]] */
export const GLOSS_MARK = 'vm-gloss'

/** one popover element shared by every glossary scope (created lazily) */
let popoverEl: HTMLDivElement | null = null
function ensurePopover(): HTMLDivElement {
  if (popoverEl && document.body.contains(popoverEl)) return popoverEl
  popoverEl = document.createElement('div')
  popoverEl.className = 'vm-gloss-pop'
  popoverEl.setAttribute('role', 'tooltip')
  document.body.appendChild(popoverEl)
  return popoverEl
}

/** global delegated activation — bound once per page, reads the payload
 *  from the enclosing .vm-gloss-scope. Works for hover (mouseenter via
 *  pointerover) and keyboard/touch (focus/click). */
let bound = false
function bindGlobal() {
  if (bound || typeof window === 'undefined') return
  bound = true
  const show = (btn: HTMLElement) => {
    const scope = btn.closest('.vm-gloss-scope') as HTMLElement | null
    if (!scope) return
    let payload: Array<[string, string, string]> = []
    try { payload = JSON.parse(scope.dataset.glossary ?? '[]') } catch { return }
    const i = Number(btn.dataset.gi ?? '-1')
    const item = payload[i]
    if (!item) return
    const [, def, lesson] = item
    const pop = ensurePopover()
    pop.innerHTML = ''
    const p = document.createElement('p')
    p.textContent = def
    pop.appendChild(p)
    if (lesson) {
      const note = document.createElement('p')
      note.className = 'vm-gloss-pop-lesson'
      note.textContent = `Taught in depth in this course — lesson ${lesson}.`
      pop.appendChild(note)
    }
    const r = btn.getBoundingClientRect()
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - 280, r.left))}px`
    pop.style.top = `${r.bottom + 8}px`
    pop.classList.add('vm-gloss-pop-open')
  }
  const hide = () => popoverEl?.classList.remove('vm-gloss-pop-open')
  document.addEventListener('pointerover', (e) => {
    const t = e.target as HTMLElement
    const btn = t.closest?.('.vm-gloss')
    if (btn) show(btn as HTMLElement)
  })
  document.addEventListener('pointerout', (e) => {
    const t = e.target as HTMLElement
    if (t.closest?.('.vm-gloss')) hide()
  })
  document.addEventListener('focusin', (e) => {
    const t = e.target as HTMLElement
    const btn = t.closest?.('.vm-gloss')
    if (btn) show(btn as HTMLElement)
  })
  document.addEventListener('focusout', hide)
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const btn = t.closest?.('.vm-gloss')
    if (btn) {
      // toggle for touch users (no hover)
      if (popoverEl?.classList.contains('vm-gloss-pop-open')) hide()
      else show(btn as HTMLElement)
    } else hide()
  })
  window.addEventListener('scroll', hide, { passive: true })
}

/** Wrap the first occurrence of each term with a marker. Operates on the
 *  raw md; safe because Markdown escapes <>& before it renders markers.
 *
 *  v93 fix: `used` is passed BY the caller so the whole LESSON shares one
 *  first-occurrence set across every markdown block (sections, tips,
 *  takeaway) — a term decorates exactly once per lesson, never once per
 *  block. The preceding-character class also admits bold markers (`**`),
 *  list dashes and quotes, so `**SIEM**` and "(EDR" match too. */
export function decorateGlossary(
  text: string,
  terms: GlossaryTermMeta[],
  used: Set<string> = new Set(),
): string {
  if (!terms.length) return text
  const sorted = [...terms].sort((a, b) => b.term.length - a.term.length)
  let out = text
  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i]
    if (used.has(t.term)) continue
    // skip terms that appear inside code spans or existing markers
    const esc = t.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // preceding: start-of-text, whitespace, bold marker, list dash, or open
    // punctuation; following: end, whitespace or closing punctuation
    const re = new RegExp(`(^|[\\s(*\\-("'])(${esc})(?=$|[\\s.,;:!?)\\]"\`*])`)
    const m = re.exec(out)
    if (m && m.index >= 0) {
      const termIdx = terms.indexOf(t)
      out = out.slice(0, m.index + m[1].length)
        + `[[${GLOSS_MARK}:${termIdx}|${m[2]}]]`
        + out.slice(m.index + m[1].length + m[2].length)
      used.add(t.term)
    }
  }
  return out
}

/** Render lesson markdown with glossary terms linked inline.
 *  ONE canonical render for every learning level — the level only
 *  changes affordances (beginner popovers also open on click via CSS).
 *
 *  `used` is an optional SHARED first-occurrence set owned by the lesson:
 *  pass the same Set to every section's MarkdownGloss and each term
 *  decorates exactly once across the whole lesson. Without it, every
 *  section decorates independently (dup + missed terms). */
export function MarkdownGloss({ text, terms, className, used }: {
  text: string
  terms?: GlossaryTermMeta[]
  level?: LearningLevel
  className?: string
  used?: Set<string>
}) {
  useEffect(() => { bindGlobal() }, [])
  const decorated = useMemo(
    () => terms?.length ? decorateGlossary(text, terms, used) : text,
    [text, terms, used],
  )
  const payload = useMemo(
    () => terms?.length ? JSON.stringify(terms.map((t) => [t.term, t.shortDefinition, t.prerequisiteLessonId ?? ''])) : '',
    [terms],
  )
  if (!terms?.length) return <Markdown text={text} className={className} />
  return (
    <div className="vm-gloss-scope" data-glossary={payload}>
      <Markdown text={decorated} className={className} />
    </div>
  )
}

/** The Core-concepts article: renders every section with ONE shared
 *  first-occurrence set, so each glossary term links exactly once in the
 *  whole lesson. Decoration runs in a single useMemo — one decorated
 *  string per section, stable across re-renders (React Compiler-safe).
 *
 *  Terms that never appear verbatim in the section prose (the author may
 *  phrase around them) still surface: a compact glossary strip below the
 *  article lists every term of the lesson. Beginner mode shows it open;
 *  mid/high get it collapsed behind one line. */
export function GlossScope({ sections, terms, level }: {
  sections: Array<{ h: string; md: string }>
  terms?: GlossaryTermMeta[]
  level?: LearningLevel
}) {
  const decorated = useMemo(() => {
    if (!terms?.length) return sections.map((s) => s.md)
    const used = new Set<string>()
    return sections.map((s) => decorateGlossary(s.md, terms, used))
  }, [sections, terms])
  const payload = useMemo(
    () => terms?.length ? JSON.stringify(terms.map((t) => [t.term, t.shortDefinition, t.prerequisiteLessonId ?? ''])) : '',
    [terms],
  )
  useEffect(() => { bindGlobal() }, [])
  if (!terms?.length) {
    return (
      <>
        {sections.map((s, i) => (
          <SectionCard key={i} idx={i} heading={s.h}><Markdown text={s.md} /></SectionCard>
        ))}
      </>
    )
  }
  return (
    <div className="vm-gloss-scope space-y-7" data-glossary={payload}>
      {decorated.map((md, i) => (
        <SectionCard key={i} idx={i} heading={sections[i].h}>
          <Markdown text={md} />
        </SectionCard>
      ))}
      <GlossaryStrip terms={terms} level={level} />
    </div>
  )
}

/** Every term of this lesson with its definition — the guarantee that all
 *  glossaryTerms are reachable even when the prose phrases around a term. */
function GlossaryStrip({ terms, level }: { terms: GlossaryTermMeta[]; level?: LearningLevel }) {
  const beginner = level === 'beginner'
  return (
    <details className="rounded-xl border border-sd-cobalt/20 bg-sd-cobalt/[0.03] px-5 py-3.5" open={beginner}>
      <summary className="flex cursor-pointer select-none items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-text/90 hover:text-sd-cobalt-pale [&::-webkit-details-marker]:hidden">
        <span aria-hidden>▼</span>
        Lesson vocabulary — {terms.length} terms
      </summary>
      <dl className="mt-3.5 divide-y divide-sd-line/60">
        {terms.map((t) => (
          <div key={t.term} className="grid gap-1 py-2.5 sm:grid-cols-[minmax(96px,168px)_1fr] sm:gap-4">
            <dt className="text-[13px] font-semibold text-sd-cobalt-pale">{t.term}</dt>
            <dd className="text-[13px] leading-[1.75] text-sd-sec">{t.shortDefinition}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

function SectionCard({ idx, heading, children }: {
  idx: number
  heading: string
  children: ReactNode
}) {
  return (
    <section className="border-t border-sd-line/70 pt-5 first:border-t-0 first:pt-0">
      <h4 className="flex items-baseline gap-3 text-[17.5px] font-semibold tracking-[-0.01em] text-sd-ink">
        <span className="font-mono text-[11px] font-bold text-sd-cobalt-btn-deep dark:text-sd-cobalt-deep">{String(idx + 1).padStart(2, '0')}</span>
        {heading}
      </h4>
      <div className="mt-3">{children}</div>
    </section>
  )
}
