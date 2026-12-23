'use client'
// ============================================================
// BlueTeamDeck SOC Simulator — v196 Training Lab · Cert Drills
//
// The Training Lab's fourth wing: every one of the 39 named
// external certifications as a runnable readiness drill, beside
// the scenario training it supports. Each card carries the cert's
// real facts (vendor, format, blueprint domains with weights,
// the core courses that teach it) and launches the same
// domain-weighted paper the Academy's Cert Prep runs — served
// stripped by /api/soc/academy/exam?cert=<slug>, graded
// server-side under 'exam:cert:<slug>'.
//
// Browsing is rung-first — the Training Lab is a ladder, so the
// L1/L2/L3 filter mirrors the level selector of the Scenario
// Lab. Search matches name, vendor and code.
// ============================================================

import { useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { CERT_EXAMS, certCoverage, type CertExam } from '@/lib/soc/academy-cert-catalog'
// U3: the readiness list is a static, bank-free mirror — importing the
// real certReadinessList() pulled all 780 exam answers into the client
// bundle (it builds every paper from the banks just to count questions).
import { CERT_READINESS_LIST as certReadinessList } from '@/lib/soc/academy-cert-readiness-list'
import { ACADEMY_TRACKS, trackByCode } from '@/lib/soc/academy-curriculum'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { Award, ChevronDown, ChevronRight, Layers, Play, Search, ShieldCheck, Target } from 'lucide-react'

type Rung = 'L1' | 'L2' | 'L3'

const RUNG_LABEL: Record<Rung, string> = {
  L1: 'L1 · foundation',
  L2: 'L2 · analyst',
  L3: 'L3 · advanced',
}

const RUNG_STYLE: Record<Rung, string> = {
  L1: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
  L2: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
  L3: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text',
}

/** how many hands-on investigation cases the drill carries (assembled by
 *  the readiness builder: 5 at L1, 8 at L2/L3) — shown on the card */
function caseCountOf(cert: CertExam): number {
  return (cert.readiness.level ?? 'L2') === 'L1' ? 5 : 8
}

export function CertDrills({ onOpenDrill }: { onOpenDrill: (ref: string) => void }) {
  const progress = useSoc((s) => s.progress)
  const scores = progress?.quizScores ?? {}
  const [rung, setRung] = useState<Rung | 'all'>('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  // question counts per cert slug (static mirror — see the import note)
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const l of certReadinessList) m.set(l.slug, l.count)
    return m
  }, [])

  const certs = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return CERT_EXAMS.filter((c) => {
      const lvl = c.readiness.level ?? 'L2'
      if (rung !== 'all' && lvl !== rung) return false
      if (!needle) return true
      return (c.name + ' ' + c.vendor + ' ' + c.slug).toLowerCase().includes(needle)
    })
  }, [q, rung])

  const attempted = useMemo(() => CERT_EXAMS.filter((c) => scores[`exam:cert:${c.slug}`] != null), [scores])
  const passed = useMemo(
    () => CERT_EXAMS.filter((c) => (scores[`exam:cert:${c.slug}`] ?? -1) >= Math.ceil((counts.get(c.slug) ?? 0) * 0.7)),
    [counts, scores],
  )

  const rungs: Array<{ key: Rung | 'all'; label: string }> = [
    { key: 'all', label: `All 39` },
    { key: 'L1', label: 'L1 · 10' },
    { key: 'L2', label: 'L2 · 19' },
    { key: 'L3', label: 'L3 · 10' },
  ]

  return (
    <div className="space-y-4">
      {/* rung filter + search */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-lg border border-sd-line bg-sd-surface/60 p-1">
          {rungs.map((r) => (
            <button
              key={r.key}
              onClick={() => setRung(r.key)}
              className={cn(
                'rounded-md px-3 py-1.5 text-[11px] font-bold transition-all',
                rung === r.key ? 'bg-sd-cobalt text-sd-base shadow-sm' : 'text-sd-sec-mid hover:text-sd-ink-2',
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search certification, vendor or code — Network+, Cisco, GIAC, CySA+…"
            className="h-9 border-sd-line bg-sd-surface/60 pl-8 text-[12px] text-sd-ink-2 placeholder:text-sd-sec-dim"
          />
        </div>
        <span className="hidden items-center gap-1.5 rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-1.5 text-[10px] font-semibold text-sd-sec sm:flex">
          <ShieldCheck className="h-3 w-3 text-sd-mint" />
          {attempted.length} attempted · {passed.length} passed
        </span>
      </div>

      {/* the cert cards */}
      <div className="stagger-children grid gap-2 lg:grid-cols-2">
        {certs.map((c) => {
          const lvl = (c.readiness.level ?? 'L2') as Rung
          const best = scores[`exam:cert:${c.slug}`]
          const isOpen = open === c.slug
          const cov = certCoverage(c)
          return (
            <div key={c.slug} className={cn('rounded-lg border p-3', isOpen ? 'border-sd-cobalt-deep/40 bg-sd-surface/80' : 'border-sd-line bg-sd-surface/40')}>
              <button className="flex w-full items-start gap-2 text-left" onClick={() => setOpen(isOpen ? null : c.slug)}>
                {isOpen ? <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-sd-sec-mid" /> : <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-sd-sec-dim" />}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold', RUNG_STYLE[lvl])}>{lvl}</span>
                    <span className="text-[12px] font-bold text-sd-ink">{c.name}</span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-sd-sec-mid">
                    <span>{c.vendor}</span>
                    <span className="text-sd-line-soft">·</span>
                    <span className="truncate">{c.format}</span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px]">
                    <span className="rounded border border-sd-line bg-sd-surface/80 px-1 py-0.5 font-mono text-sd-sec">
                      {counts.get(c.slug) ?? '—'} questions · {caseCountOf(c)} hands-on cases
                    </span>
                    {c.tracks.map((t) => (
                      <span key={t} className="rounded border border-sd-line bg-sd-surface/80 px-1 py-0.5 font-mono text-sd-sec-mid">{t}</span>
                    ))}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  {best != null ? (
                    <span className={cn('font-mono text-[11px] font-bold', best >= Math.ceil((counts.get(c.slug) ?? 0) * 0.7) ? 'text-sd-mint' : 'text-sd-sevhigh')}>
                      best {best}/{counts.get(c.slug) ?? '—'}
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] text-sd-sec-dim">not attempted</span>
                  )}
                </span>
              </button>

              {isOpen ? (
                <div className="mt-3 space-y-2.5 border-t border-sd-line pt-3">
                  {/* blueprint domains + which chapters teach them */}
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold text-sd-sec">
                      <Layers className="h-3 w-3 text-sd-cobalt-deep/70" /> Blueprint domains
                    </div>
                    <div className="space-y-1">
                      {c.domains.map((d) => (
                        <div key={d.name} className="flex items-baseline gap-2 text-[10px]">
                          <span className="w-14 shrink-0 font-mono text-sd-sec-mid">{d.weight != null ? `${d.weight}%` : '—'}</span>
                          <span className="min-w-0 flex-1 text-sd-sec-strong">{d.name}</span>
                          <span className="hidden shrink-0 text-sd-sec-dim sm:block">{d.modules.length} chapter{d.modules.length === 1 ? '' : 's'}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* taught in the core courses */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-sd-sec">
                      <Target className="h-3 w-3 text-sd-mint/70" /> Taught in
                    </span>
                    {c.tracks.map((t) => (
                      <span key={t} className="rounded border border-sd-mint/25 bg-sd-mint/5 px-1.5 py-0.5 text-[9px] font-semibold text-sd-mint-text">
                        {trackByCode(t)?.name ?? t}
                      </span>
                    ))}
                    <span className="text-[9px] text-sd-sec-dim">
                      {cov.full} full · {cov.partial} partial{cov.gap ? ` · ${cov.gap} gap` : ''}
                    </span>
                  </div>

                  <Button
                    onClick={() => onOpenDrill(`cert:${c.slug}`)}
                    className="press h-8 bg-sd-cobalt px-4 text-[11px] font-bold text-sd-base shadow-sm hover:bg-sd-cobalt-deep"
                  >
                    <Play className="mr-1 h-3.5 w-3.5" /> Run the readiness drill
                  </Button>
                </div>
              ) : null}
            </div>
          )
        })}
        {!certs.length ? (
          <div className="flex items-center gap-2 rounded-lg border border-sd-line bg-sd-surface/40 p-4 text-[11px] text-sd-sec-mid">
            <Award className="h-4 w-4 text-sd-sec-dim" /> No certification matches this filter — clear the search or switch rung.
          </div>
        ) : null}
      </div>
    </div>
  )
}
