'use client'

// ============================================================
// CyberRange SOC — Academy 6.0 · editorial markdown renderer
// Renders the lesson `md` blocks (markdown-lite) on the reading
// surface. Upgraded for the Lesson Studio:
//   • reading-first type scale (14px body, 1.75 line height)
//   • fenced code blocks with a terminal-style header + copy
//   • real tables: uppercase header row, zebra body, hairlines
//   • blockquote / callout support ( > note )
//   • inline code, bold, italic (escaped, theme-aware inks)
// Uses the remapped utility palette (zinc→graphite, cyan→indigo)
// so light and dark themes both render correctly.
// ============================================================

import { useMemo, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'

/** inline markdown-lite → safe HTML (escapes first, then decorates) */
export function inlineMd(s: string): string {
  return s
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/`([^`]+)`/g, '<code class="rounded-md border border-sd-line/80 bg-sd-base/70 px-1.5 py-px font-mono text-[12.5px] text-sd-cobalt-text">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-sd-ink">$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em class="italic text-sd-sec-strong">$1</em>')
}

/** one fenced block in the parsed structure */
type Block =
  | { type: 'p'; text: string[] }
  | { type: 'h'; text: string }
  | { type: 'li'; items: string[] }
  | { type: 'code'; lang: string; lines: string[] }
  | { type: 'table'; rows: string[][] }
  | { type: 'quote'; text: string[] }

function parseMd(text: string): Block[] {
  const lines = text.split('\n')
  const out: Block[] = []
  let i = 0
  const isBreak = (l: string) =>
    l.trim() === '' || l.startsWith('## ') || l.startsWith('- ') || l.startsWith('```')
    || l.startsWith('| ') || l.startsWith('> ')
  while (i < lines.length) {
    const l = lines[i]
    if (l.startsWith('## ')) { out.push({ type: 'h', text: l.slice(3) }); i++ }
    else if (l.startsWith('```')) {
      const lang = l.slice(3).trim()
      const buf: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) { buf.push(lines[i]); i++ }
      i++
      out.push({ type: 'code', lang, lines: buf })
    } else if (l.startsWith('| ')) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].startsWith('|')) {
        const row = lines[i].split('|').slice(1, -1).map((c) => c.trim())
        // drop the `| --- | --- |` separator row
        if (!row.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(row)
        i++
      }
      out.push({ type: 'table', rows })
    } else if (l.startsWith('> ')) {
      const buf: string[] = []
      while (i < lines.length && lines[i].startsWith('> ')) { buf.push(lines[i].slice(2)); i++ }
      out.push({ type: 'quote', text: buf })
    } else if (l.startsWith('- ')) {
      const buf: string[] = []
      while (i < lines.length && lines[i].startsWith('- ')) { buf.push(lines[i].slice(2)); i++ }
      out.push({ type: 'li', items: buf })
    } else if (l.trim() === '') { i++ }
    else {
      const buf: string[] = []
      while (i < lines.length && !isBreak(lines[i])) { buf.push(lines[i]); i++ }
      out.push({ type: 'p', text: buf })
    }
  }
  return out
}

/** code block with terminal header + copy-to-clipboard */
function CodeBlock({ lang, lines }: { lang: string; lines: string[] }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch { /* clipboard unavailable — silent */ }
  }
  return (
    <div className="overflow-hidden rounded-xl border border-sd-line bg-sd-base/80">
      <div className="flex items-center justify-between border-b border-sd-line/80 bg-sd-surface/60 py-1.5 pl-3 pr-2">
        <div className="flex items-center gap-2">
          <span aria-hidden className="flex gap-1">
            <span className="h-2 w-2 rounded-full bg-sd-line-soft" />
            <span className="h-2 w-2 rounded-full bg-sd-line-soft" />
            <span className="h-2 w-2 rounded-full bg-sd-line-soft" />
          </span>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-sd-sec-mid">
            {lang || 'snippet'}
          </span>
        </div>
        <button
          onClick={() => void copy()}
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-sd-sec-mid transition-colors hover:bg-sd-line/60 hover:text-sd-sec-strong"
          aria-label="Copy snippet"
        >
          {copied ? <Check className="h-3 w-3 text-sd-mint" /> : <Copy className="h-3 w-3" />}
          {copied ? 'copied' : 'copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12px] leading-relaxed text-sd-cobalt-pale/90">
{lines.join('\n')}
      </pre>
    </div>
  )
}

/** the reading-surface markdown renderer */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks = useMemo(() => parseMd(text), [text])
  return (
    <div className={cn('space-y-3.5', className)}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'h':
            return (
              <h4
                key={i}
                className="pt-2 text-[11px] font-bold uppercase tracking-[0.15em] text-sd-cobalt-text"
                dangerouslySetInnerHTML={{ __html: inlineMd(b.text) }}
              />
            )
          case 'code':
            return <CodeBlock key={i} lang={b.lang} lines={b.lines} />
          case 'table':
            return (
              <div key={i} className="overflow-x-auto rounded-xl border border-sd-line">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-sd-line bg-sd-surface/70">
                      {b.rows[0]?.map((c, k) => (
                        <th
                          key={k}
                          className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-sd-sec"
                          dangerouslySetInnerHTML={{ __html: inlineMd(c) }}
                        />
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.slice(1).map((r, j) => (
                      <tr key={j} className={cn('border-b border-sd-line/50 last:border-0', j % 2 === 1 && 'bg-sd-surface/30')}>
                        {r.map((c, k) => (
                          <td
                            key={k}
                            className={cn('px-3 py-2 align-top leading-relaxed', k === 0 ? 'font-mono text-[12px] font-semibold text-sd-ink-2' : 'text-sd-sec')}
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
            return (
              <blockquote
                key={i}
                className="rounded-r-lg border-l-2 border-sd-cobalt/60 bg-sd-cobalt/5 py-2.5 pl-3.5 pr-3 text-[13.5px] italic leading-relaxed text-sd-sec"
                dangerouslySetInnerHTML={{ __html: inlineMd(b.text.join(' ')) }}
              />
            )
          case 'li':
            return (
              <ul key={i} className="space-y-2">
                {b.items.map((li, j) => (
                  <li key={j} className="flex gap-2.5 text-[14px] leading-7 text-sd-sec-strong">
                    <span aria-hidden className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-[2px] bg-sd-cobalt-deep/80" />
                    <span dangerouslySetInnerHTML={{ __html: inlineMd(li) }} />
                  </li>
                ))}
              </ul>
            )
          default:
            return (
              <p
                key={i}
                className="text-[14px] leading-7 text-sd-sec-strong"
                dangerouslySetInnerHTML={{ __html: inlineMd(b.text.join(' ')) }}
              />
            )
        }
      })}
    </div>
  )
}
