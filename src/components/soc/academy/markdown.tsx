'use client'

// ============================================================
// BlueTeamDeck — Academy editorial markdown renderer (v7)
// Reading-first typography: real H2/H3 hierarchy, ordered +
// unordered lists, semantic callouts (> NOTE:/TIP:/WARNING:),
// Signal Desk .terminal-sd code blocks (no macOS dots), clean
// hairline tables, and restored [[vm-gloss:idx|Term]] support.
// ============================================================

import { useMemo, useState } from 'react'
import { Check, Copy, Info, Lightbulb, AlertTriangle, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

/** inline markdown-lite → safe HTML (escapes first, restores vm-gloss markers) */
export function inlineMd(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(
      /\[\[vm-gloss:(\d+)\|([^\]]+)\]\]/g,
      '<button type="button" class="vm-gloss" data-gloss-idx="$1">$2</button>',
    )
    .replace(
      /`([^`]+)`/g,
      '<code class="rounded border border-sd-line/80 bg-sd-surface2 px-1.5 py-px font-mono text-[12.5px] font-medium text-sd-cobalt-text">$1</code>',
    )
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-sd-ink">$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em class="italic text-sd-sec-strong">$1</em>')
}

const LEAD_IN_RE = /^(?:\*\*)?(Example|For example|For instance|Analogy|Simple analogy|Real-world example|Think of it like|Rule of thumb|Analyst rule of thumb|On shift|Key takeaway|Quick check|Trap to avoid)(?:\*\*)?:\s*/i

/**
 * Split long wall-of-text paragraphs (>280 chars, ≥3 sentences) into
 * breathable 1–2 sentence visual beats without breaking inline code,
 * abbreviations (e.g., i.e., vs., Rev., No.), IP addresses, decimals,
 * or filenames like winword.exe.
 */
export function splitDenseParagraph(raw: string): string[] {
  const text = raw.replace(/\s+/g, ' ').trim()
  if (text.length <= 280) return [text]

  // Temporarily mask tokens containing dots so sentence splitting never tears them.
  const masks: string[] = []
  const mask = (m: string) => {
    const id = masks.length
    masks.push(m)
    return `\uE000${id}\uE001`
  }
  const protectedText = text
    .replace(/`[^`]+`/g, mask)
    .replace(/\[\[vm-gloss:\d+\|[^\]]+\]\]/g, mask)
    .replace(/\b(?:e\.g\.|i\.e\.|vs\.|etc\.|Rev\.|No\.|Fig\.|Dr\.|St\.|Mr\.|Mrs\.|Ms\.|U\.S\.|U\.K\.|cf\.)/gi, mask)
    .replace(/\b\d{1,3}(?:\.\d{1,3}){1,3}\b/g, mask)
    .replace(/\b[a-z0-9_-]+\.(?:exe|dll|ps1|bat|sh|py|js|json|xml|yaml|yml|csv|log|evtx|pcap|txt|md|pdf|zip|docx|xlsx|co|io|com|net|org|local|internal)\b/gi, mask)

  const rawSentences = protectedText
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'`*])/)
    .map((part) => part.replace(/\uE000(\d+)\uE001/g, (_, idx) => masks[Number(idx)] ?? ''))
    .map((s) => s.trim())
    .filter(Boolean)

  if (rawSentences.length <= 1) return [text]

  const beats: string[] = []
  let cur = ''
  for (const sent of rawSentences) {
    // Always keep explicit example / rule-of-thumb sentences on their own visual beat.
    if (LEAD_IN_RE.test(sent)) {
      if (cur) { beats.push(cur); cur = '' }
      beats.push(sent)
      continue
    }
    if (!cur) {
      cur = sent
    } else if (cur.length + 1 + sent.length <= 290 && cur.split(/(?<=[.!?])\s+/).length < 2) {
      cur = `${cur} ${sent}`
    } else {
      beats.push(cur)
      cur = sent
    }
  }
  if (cur) beats.push(cur)
  return beats.length ? beats : [text]
}

type Block =
  | { type: 'p'; text: string[] }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'code'; lang: string; lines: string[] }
  | { type: 'table'; rows: string[][] }
  | { type: 'quote'; text: string[] }

const ORDERED_RE = /^\d+\.\s+/

function parseMd(text: string): Block[] {
  const lines = text.split('\n')
  const out: Block[] = []
  let i = 0
  const isBreak = (l: string) =>
    l.trim() === '' ||
    l.startsWith('## ') ||
    l.startsWith('### ') ||
    l.startsWith('- ') ||
    ORDERED_RE.test(l) ||
    l.startsWith('```') ||
    l.startsWith('| ') ||
    l.startsWith('> ')

  while (i < lines.length) {
    const l = lines[i]
    if (l.startsWith('### ')) {
      out.push({ type: 'h3', text: l.slice(4) })
      i++
    } else if (l.startsWith('## ')) {
      out.push({ type: 'h2', text: l.slice(3) })
      i++
    } else if (l.startsWith('```')) {
      const lang = l.slice(3).trim()
      const buf: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) {
        buf.push(lines[i])
        i++
      }
      i++
      out.push({ type: 'code', lang, lines: buf })
    } else if (l.startsWith('| ')) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].startsWith('|')) {
        const row = lines[i].split('|').slice(1, -1).map((c) => c.trim())
        if (!row.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(row)
        i++
      }
      out.push({ type: 'table', rows })
    } else if (l.startsWith('> ')) {
      const buf: string[] = []
      while (i < lines.length && lines[i].startsWith('> ')) {
        buf.push(lines[i].slice(2))
        i++
      }
      out.push({ type: 'quote', text: buf })
    } else if (l.startsWith('- ')) {
      const buf: string[] = []
      while (i < lines.length && lines[i].startsWith('- ')) {
        buf.push(lines[i].slice(2))
        i++
      }
      out.push({ type: 'ul', items: buf })
    } else if (ORDERED_RE.test(l)) {
      const buf: string[] = []
      while (i < lines.length && ORDERED_RE.test(lines[i])) {
        buf.push(lines[i].replace(ORDERED_RE, ''))
        i++
      }
      out.push({ type: 'ol', items: buf })
    } else if (l.trim() === '') {
      i++
    } else {
      const buf: string[] = []
      while (i < lines.length && !isBreak(lines[i])) {
        buf.push(lines[i])
        i++
      }
      out.push({ type: 'p', text: buf })
    }
  }
  return out
}

function CodeBlock({ lang, lines }: { lang: string; lines: string[] }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch { /* clipboard unavailable */ }
  }
  return (
    <div className="my-4 overflow-hidden rounded-md border border-sd-line bg-sd-surface">
      <div className="flex items-center justify-between border-b border-sd-line bg-sd-surface2 px-3 py-1.5">
        <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-sd-sec-mid">
          {lang || 'snippet'}
        </span>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface px-2 py-0.5 font-mono text-[10.5px] font-semibold text-sd-sec transition-colors hover:border-sd-cobalt hover:text-sd-cobalt-text"
          aria-label="Copy snippet"
        >
          {copied ? <Check className="h-3 w-3 text-sd-mint-text" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="terminal-sd overflow-x-auto whitespace-pre rounded-none border-0 p-3.5 text-[12px] leading-relaxed">
        {lines.join('\n')}
      </pre>
    </div>
  )
}

function Callout({ lines }: { lines: string[] }) {
  const joined = lines.join(' ').trim()
  const m = /^(NOTE|TIP|WARNING|CAUTION|EXAMPLE):\s*/i.exec(joined)
  const kind = m ? m[1].toUpperCase() : null
  const body = m ? joined.slice(m[0].length) : joined

  if (kind === 'EXAMPLE') {
    return (
      <blockquote className="my-4 flex gap-2.5 rounded-md border border-sd-cobalt/35 bg-sd-cobalt-wash/75 px-3.5 py-3 text-[13.5px] leading-relaxed text-sd-ink">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sd-cobalt-text" aria-hidden />
        <div className="min-w-0">
          <span className="mb-0.5 block font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-sd-cobalt-text">EXAMPLE</span>
          <span dangerouslySetInnerHTML={{ __html: inlineMd(body) }} />
        </div>
      </blockquote>
    )
  }
  if (kind === 'WARNING' || kind === 'CAUTION') {
    return (
      <blockquote className="my-4 flex gap-2.5 rounded-md border border-sd-sevhigh/35 bg-sd-sevhigh/10 px-3.5 py-3 text-[13.5px] leading-relaxed text-sd-ink">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sd-sevhigh" aria-hidden />
        <div>
          <span className="mb-0.5 block font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-sd-sevhigh">{kind}</span>
          <span dangerouslySetInnerHTML={{ __html: inlineMd(body) }} />
        </div>
      </blockquote>
    )
  }
  if (kind === 'TIP') {
    return (
      <blockquote className="my-4 flex gap-2.5 rounded-md border border-sd-mint/35 bg-sd-mint-wash/70 px-3.5 py-3 text-[13.5px] leading-relaxed text-sd-ink">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint-text" aria-hidden />
        <div>
          <span className="mb-0.5 block font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-sd-mint-text">TIP</span>
          <span dangerouslySetInnerHTML={{ __html: inlineMd(body) }} />
        </div>
      </blockquote>
    )
  }
  return (
    <blockquote className="my-4 flex gap-2.5 rounded-md border border-sd-line bg-sd-surface2 px-3.5 py-3 text-[13.5px] leading-relaxed text-sd-sec-strong">
      {kind === 'NOTE' ? <Info className="mt-0.5 h-4 w-4 shrink-0 text-sd-cobalt-text" aria-hidden /> : null}
      <div>
        {kind === 'NOTE' ? <span className="mb-0.5 block font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-sd-cobalt-text">NOTE</span> : null}
        <span dangerouslySetInnerHTML={{ __html: inlineMd(body) }} />
      </div>
    </blockquote>
  )
}

function renderParagraphBeat(beat: string, key: string) {
  const m = LEAD_IN_RE.exec(beat)
  if (m) {
    const label = m[1]
    const rest = beat.slice(m[0].length)
    const isTip = /rule|takeaway|shift|check/i.test(label)
    const isWarn = /trap/i.test(label)
    return (
      <div
        key={key}
        className={cn(
          'flex gap-2.5 rounded-md border px-3.5 py-2.5 text-[14px] leading-[1.65]',
          isWarn
            ? 'border-sd-sevhigh/35 bg-sd-sevhigh/10 text-sd-ink'
            : isTip
              ? 'border-sd-mint/35 bg-sd-mint-wash/60 text-sd-ink'
              : 'border-sd-cobalt/30 bg-sd-cobalt-wash/65 text-sd-ink',
        )}
      >
        {isWarn ? (
          <AlertTriangle className="mt-1 h-3.5 w-3.5 shrink-0 text-sd-sevhigh" aria-hidden />
        ) : isTip ? (
          <Lightbulb className="mt-1 h-3.5 w-3.5 shrink-0 text-sd-mint-text" aria-hidden />
        ) : (
          <Sparkles className="mt-1 h-3.5 w-3.5 shrink-0 text-sd-cobalt-text" aria-hidden />
        )}
        <div className="min-w-0">
          <span
            className={cn(
              'mr-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em]',
              isWarn ? 'text-sd-sevhigh' : isTip ? 'text-sd-mint-text' : 'text-sd-cobalt-text',
            )}
          >
            {label}
          </span>
          <span dangerouslySetInnerHTML={{ __html: inlineMd(rest) }} />
        </div>
      </div>
    )
  }
  return (
    <p
      key={key}
      className="text-[14.5px] leading-[1.72] text-sd-sec-strong"
      dangerouslySetInnerHTML={{ __html: inlineMd(beat) }}
    />
  )
}

export function Markdown({
  text,
  className,
  mode = 'scannable',
}: {
  text: string
  className?: string
  /** 'scannable' splits dense walls into 1–2 sentence beats; 'compact' keeps only examples/rules/code/tables/lists; 'full' renders raw paragraphs. */
  mode?: 'scannable' | 'compact' | 'full'
}) {
  const blocks = useMemo(() => parseMd(text), [text])
  return (
    <div className={cn('space-y-3', className)}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'h2':
            return (
              <h2
                key={i}
                className="border-t border-sd-line/70 pt-5 text-[18px] font-bold leading-snug tracking-[-0.015em] text-sd-ink first:border-t-0 first:pt-1"
                dangerouslySetInnerHTML={{ __html: inlineMd(b.text) }}
              />
            )
          case 'h3':
            return (
              <h3
                key={i}
                className="pt-2 text-[15px] font-bold leading-snug text-sd-ink"
                dangerouslySetInnerHTML={{ __html: inlineMd(b.text) }}
              />
            )
          case 'code':
            return <CodeBlock key={i} lang={b.lang} lines={b.lines} />
          case 'table':
            return (
              <div key={i} className="my-4 overflow-x-auto rounded-md border border-sd-line bg-sd-surface">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-sd-line bg-sd-surface2">
                      {b.rows[0]?.map((c, k) => (
                        <th
                          key={k}
                          className="px-3.5 py-2.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-sd-sec"
                          dangerouslySetInnerHTML={{ __html: inlineMd(c) }}
                        />
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.slice(1).map((r, j) => (
                      <tr key={j} className={cn('border-b border-sd-line/55 last:border-0', j % 2 === 1 && 'bg-sd-surface2/45')}>
                        {r.map((c, k) => (
                          <td
                            key={k}
                            className={cn('px-3.5 py-2.5 align-top leading-relaxed', k === 0 ? 'font-mono text-[12px] font-semibold text-sd-ink' : 'text-sd-sec-strong')}
                            dangerouslySetInnerHTML={{ __html: inlineMd(c) }}
                          />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          case 'quote':
            return <Callout key={i} lines={b.text} />
          case 'ul':
            return (
              <ul key={i} className="space-y-2 pl-0.5">
                {b.items.map((li, j) => (
                  <li key={j} className="flex gap-2.5 text-[14.5px] leading-[1.7] text-sd-sec-strong">
                    <span aria-hidden className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-[1px] bg-sd-cobalt" />
                    <span dangerouslySetInnerHTML={{ __html: inlineMd(li) }} />
                  </li>
                ))}
              </ul>
            )
          case 'ol':
            return (
              <ol key={i} className="space-y-2 pl-0.5">
                {b.items.map((li, j) => (
                  <li key={j} className="flex gap-2.5 text-[14.5px] leading-[1.7] text-sd-sec-strong">
                    <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-sd-surface2 font-mono text-[11px] font-bold text-sd-cobalt-text">{j + 1}</span>
                    <span dangerouslySetInnerHTML={{ __html: inlineMd(li) }} />
                  </li>
                ))}
              </ol>
            )
          default: {
            const joined = b.text.join(' ')
            if (mode === 'full') {
              return (
                <p
                  key={i}
                  className="text-[14.5px] leading-[1.72] text-sd-sec-strong"
                  dangerouslySetInnerHTML={{ __html: inlineMd(joined) }}
                />
              )
            }
            const beats = splitDenseParagraph(joined)
            if (mode === 'compact') {
              const highlighted = beats.filter((bt) => LEAD_IN_RE.test(bt))
              const keep = highlighted.length ? highlighted : [beats[0]!]
              return (
                <div key={i} className="space-y-2.5">
                  {keep.map((bt, bi) => renderParagraphBeat(bt, `${i}-${bi}`))}
                </div>
              )
            }
            return (
              <div key={i} className="space-y-2.5">
                {beats.map((bt, bi) => renderParagraphBeat(bt, `${i}-${bi}`))}
              </div>
            )
          }
        }
      })}
    </div>
  )
}
