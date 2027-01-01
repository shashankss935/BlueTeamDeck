'use client'
// ============================================================
// BlueTeamDeck SOC Simulator — v190 Cert Prep tab
//
// The external-certification alignment layer the learner asked
// for: every exam on their networking + SOC/blue-team roadmap,
// mapped onto THIS Academy's real chapters and labs. For each
// cert: published blueprint domains (weights where vendors
// publish them), which chapters teach each domain, honest
// coverage depth, and a server-assembled READINESS DRILL that
// draws domain-weighted questions from the real exam banks.
//
// The tab is client-safe: it reads academy-cert-catalog.ts
// (metadata only — no answer data); drills are served stripped
// by /api/soc/academy/exam?cert=<slug> and graded server-side.
// ============================================================

import { useMemo, useState } from 'react'
import {
  CERT_EXAMS, certBySlug, certCoverage, certCoverageScore, certModuleIds,
  type CertExam,
} from '@/lib/soc/academy-cert-catalog'
import { trackExtras } from '@/lib/soc/academy-modules'
import { ACADEMY_TRACKS, trackByCode } from '@/lib/soc/academy-curriculum'
import { courseStatus } from '@/lib/soc/academy-progress'
import { Panel, KpiCard } from '../bits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { Award, BookOpen, ChevronDown, ChevronRight, CircleDashed, GraduationCap, Layers, Play, Search, ShieldCheck } from 'lucide-react'

type CertGroup = 'net' | 'soc'
const GROUPS: Array<{ key: CertGroup; label: string; hint: string }> = [
  { key: 'net', label: 'Networking exams', hint: 'vendor / neutral · Cisco · Juniper-Arista-Aruba · cloud & virtual networking' },
  { key: 'soc', label: 'SOC & blue-team security exams', hint: 'baseline · analyst · hands-on labs · intermediate & advanced operations' },
]

const DEPTH_STYLE: Record<string, string> = {
  full: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
  partial: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
  gap: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
}

export function CertPrep({
  done, scores, onOpenDrill, onOpenCourse,
}: {
  done: string[]
  scores: Record<string, number>
  /** open the readiness drill in the exam runner (id 'cert:<slug>') */
  onOpenDrill: (ref: string) => void
  /** v194: open the core course that teaches this cert, at a lesson */
  onOpenCourse: (code: string, lessonId?: string) => void
}) {
  const [group, setGroup] = useState<CertGroup>('net')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const certs = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const inGroup = CERT_EXAMS.filter((c) => GROUP_KEY[c.slug] === group)
    return needle
      ? inGroup.filter((c) => c.name.toLowerCase().includes(needle) || c.vendor.toLowerCase().includes(needle))
      : inGroup
  }, [group, q])

  // aggregate stats
  const stats = useMemo(() => {
    const all = CERT_EXAMS.length
    const full = CERT_EXAMS.filter((c) => certCoverageScore(c) >= 0.75).length
    const drills = CERT_EXAMS.length
    const avg = CERT_EXAMS.reduce((s, c) => s + certCoverageScore(c), 0) / all
    return { all, full, drills, avg }
  }, [])

  // study-path completion per cert (lessons done out of the modules' lessons)
  const pathDone = (cert: CertExam): { doneLessons: number; totalLessons: number; pct: number } => {
    const ids = new Set(certModuleIds(cert))
    let totalLessons = 0
    let doneLessons = 0
    for (const code of cert.tracks) {
      const track = trackByCode(code)
      const extras = trackExtras(code)
      if (!track || !extras) continue
      for (const mod of extras.modules) {
        if (!ids.has(mod.id)) continue
        for (const lid of mod.lessonIds) {
          totalLessons++
          if (done.includes(lid)) doneLessons++
        }
      }
    }
    return { doneLessons, totalLessons, pct: totalLessons ? Math.round((doneLessons / totalLessons) * 100) : 0 }
  }

  // v194: the cert is taught IN the core courses — its study progress is
  // the lessons of the chapters (modules) that the cert's blueprint maps
  // to (read + next unread lesson for the deep-link into that course).
  const courseProgress = (slug: string): { read: number; total: number; pct: number; next?: string; track: string } => {
    const cert = certBySlug(slug)
    if (!cert) return { read: 0, total: 0, pct: 0, track: 'SOC-101' }
    const ids = certModuleIds(cert)
    // the core course that teaches the most of this cert — the deep-link target
    const trackCounts = new Map<string, number>()
    for (const code of cert.tracks) {
      const extras = trackExtras(code)
      const modIds = new Set(extras?.modules.map((m) => m.id) ?? [])
      const hit = ids.filter((id) => modIds.has(id)).length
      trackCounts.set(code, hit)
    }
    const track = [...trackCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? cert.tracks[0] ?? 'SOC-101'
    // order the blueprint's lessons within that track
    const trackObj = trackByCode(track)
    const ordered = trackObj ? trackObj.lessons.filter((l) => ids.includes(l.id)).map((l) => l.id) : ids
    const read = ordered.filter((id) => done.includes(id)).length
    const next = ordered.find((id) => !done.includes(id)) ?? ordered[0]
    return { read, total: ordered.length, pct: ordered.length ? Math.round((read / ordered.length) * 100) : 0, next, track }
  }

  const drillBest = (slug: string): number | undefined => scores[`exam:cert:${slug}`]

  return (
    <div className="space-y-5">
      {/* intro panel — what this tab is and is not */}
      <Panel>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="flex items-center gap-2 text-sm font-bold text-sd-ink">
            <GraduationCap className="h-4 w-4 text-sd-cobalt-deep" /> Cert Prep — your exam roadmap, mapped to this Academy
          </h2>
          <span className="text-[10px] font-normal text-sd-sec-dim">real blueprints · real chapters · honest coverage</span>
        </div>
        <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-sd-sec">
          Every certification you listed is here with its published blueprint. Each domain links to the
          chapters of this Academy that teach it, and each cert carries a <span className="text-sd-cobalt-text">readiness drill</span> —
          a practice paper drawn from our exam banks with the same domain weighting as the real exam.
          The craft each cert tests is <span className="text-sd-cobalt-fixed-text">taught in the core courses</span>: the L1/L2/L3 courses and their
          specialist electives carry the blueprint-aligned chapters, a hands-on lab after every one, and the readiness drills as capstones —
          completing the course at a cert&rsquo;s level is the knowledge that cert tests.
          This site teaches and drills the underlying craft; it is not the vendor&rsquo;s exam, and the coverage badges stay honest:
          <span className="ml-1 rounded-md border border-sd-mint/40 bg-sd-mint/10 px-1.5 py-px text-[9px] font-bold uppercase text-sd-mint-text">full</span>
          <span className="ml-1 rounded-md border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1.5 py-px text-[9px] font-bold uppercase text-sd-sevhigh">partial</span>
          <span className="ml-1 rounded-md border border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 px-1.5 py-px text-[9px] font-bold uppercase text-sd-sevcrit">gap</span>
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <KpiCard label="certs mapped" value={String(stats.all)} />
          <KpiCard label="core courses covering them" value={String(7)} />
          <KpiCard label="well covered (≥75%)" value={String(stats.full)} />
          <KpiCard label="readiness drills" value={String(stats.drills)} />
          <KpiCard label="avg coverage score" value={`${Math.round(stats.avg * 100)}%`} />
        </div>
      </Panel>

      {/* group switch + search */}
      <div className="flex flex-wrap items-center gap-2">
        {GROUPS.map((g) => (
          <button
            key={g.key}
            onClick={() => setGroup(g.key)}
            className={cn(
              'press rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-all',
              group === g.key
                ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-pale'
                : 'border-sd-line bg-sd-surface/60 text-sd-sec hover:border-sd-cobalt/40 hover:text-sd-cobalt-text',
            )}
          >
            {g.label}
          </button>
        ))}
        <span className="hidden text-[10px] text-sd-sec-dim lg:inline">{GROUPS.find((g) => g.key === group)?.hint}</span>
        <div className="relative ml-auto">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="filter certs / vendors…"
            className="h-8 w-52 pl-8 text-[12px]"
          />
        </div>
      </div>

      {/* cert list */}
      <div className="grid grid-cols-1 gap-3.5">
        {certs.map((cert) => {
          const cov = certCoverage(cert)
          const score = certCoverageScore(cert)
          const pd = pathDone(cert)
          const best = drillBest(cert.slug)
          const isOpen = open === cert.slug
          return (
            <div key={cert.slug} className="g-card overflow-hidden">
              {/* header row */}
              <button onClick={() => setOpen(isOpen ? null : cert.slug)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 text-left hover:bg-sd-surface/40">
                {isOpen ? <ChevronDown className="h-4 w-4 text-sd-sec-mid" /> : <ChevronRight className="h-4 w-4 text-sd-sec-mid" />}
                <span className="text-[13px] font-semibold text-sd-ink">{cert.name}</span>
                <span className="rounded-md bg-sd-line/80 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-sd-sec">{cert.vendor}</span>
                {/* coverage ring */}
                <span className={cn('rounded-full border px-2 py-px text-[10px] font-bold',
                  score >= 0.75 ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text'
                    : score >= 0.45 ? 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh'
                      : 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit')}>
                  {Math.round(score * 100)}% covered
                </span>
                <span className="text-[10px] text-sd-sec-dim">{cov.full}/{cov.total} domains full</span>
                {best != null ? (
                  <span className="ml-auto flex items-center gap-1 text-[10px] font-bold text-sd-mint">
                    <ShieldCheck className="h-3.5 w-3.5" /> drill best {best}
                  </span>
                ) : (
                  <span className="ml-auto flex items-center gap-1 text-[10px] text-sd-sec-dim">
                    <CircleDashed className="h-3.5 w-3.5" /> drill not attempted
                  </span>
                )}
              </button>

              {isOpen ? (
                <div className="border-t border-sd-line/70 px-4 pb-4 pt-3">
                  <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
                    {/* domains */}
                    <div>
                      <div className="reader-kicker text-sd-sec-dim">blueprint domains · what the exam weighs</div>
                      <div className="mt-2 space-y-1.5">
                        {cert.domains.map((d) => (
                          <div key={d.name} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-sd-line/80 bg-sd-surface/40 px-2.5 py-1.5">
                            <span className="text-[12px] text-sd-ink-2">{d.name}</span>
                            {d.weight != null ? (
                              <span className="rounded bg-sd-line px-1.5 py-px font-mono text-[9px] text-sd-sec">{d.weight}%</span>
                            ) : (
                              <span className="rounded bg-sd-line px-1.5 py-px font-mono text-[9px] text-sd-sec-dim">unweighted</span>
                            )}
                            <span className={cn('rounded-md border px-1.5 py-px text-[9px] font-bold uppercase', DEPTH_STYLE[d.depth])}>{d.depth}</span>
                            <span className="ml-auto hidden font-mono text-[9px] text-sd-sec-dim sm:inline">{d.modules.map(m => m.split('-')[0]).join(' · ')}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* study plan side */}
                    <div className="space-y-3">
                      {/* v194: the cert is taught IN the core courses — deep-link
                          into the course that covers the most of its blueprint,
                          at the next unread lesson */}
                      {(() => {
                        const cp = courseProgress(cert.slug)
                        if (!cp.total) return null
                        const rung = cert.readiness.level ?? 'L2'
                        return (
                          <div className="rounded-xl border border-sd-cobalt/30 bg-sd-cobalt/[0.06] p-3">
                            <div className="flex items-center gap-1.5">
                              <GraduationCap className="h-3.5 w-3.5 text-sd-cobalt-fixed-text" />
                              <span className="text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text">taught in the core courses</span>
                              <span className="ml-auto rounded-md border border-sd-line-soft bg-sd-surface/70 px-1.5 py-px font-mono text-[9px] font-bold text-sd-sec">{cp.track}</span>
                              <span className="rounded-md border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-px font-mono text-[9px] font-bold text-sd-cobalt-fixed-text">{rung}</span>
                            </div>
                            <p className="mt-1.5 text-[11px] leading-relaxed text-sd-sec">
                              {cp.total} blueprint-mapped lessons inside {cp.track} — a hands-on lab after every chapter, at the {rung} level this exam sits at.
                            </p>
                            <div className="mt-2.5 flex items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sd-line">
                                <div className="h-full rounded-full bg-sd-cobalt-mid/80" style={{ width: `${cp.pct}%` }} />
                              </div>
                              <span className="font-mono text-[9px] text-sd-sec-mid">{cp.read}/{cp.total}</span>
                            </div>
                            <Button
                              size="sm"
                              className="mt-2.5 h-8 w-full border border-sd-cobalt/40 bg-sd-cobalt/15 px-3 text-[11px] font-bold text-sd-cobalt-text hover:bg-sd-cobalt/25"
                              onClick={() => onOpenCourse(cp.track, cp.next)}
                            >
                              <Layers className="mr-1.5 h-3.5 w-3.5" /> {cp.read > 0 ? 'Continue the course' : 'Open the course'}
                            </Button>
                          </div>
                        )
                      })()}

                      <div>
                        <div className="reader-kicker text-sd-sec-dim">study path — chapters of this Academy</div>
                        <div className="mt-2 space-y-1">
                          {cert.tracks.map((code) => {
                            const track = trackByCode(code)
                            const st = track ? courseStatus(track, { lessonsDone: done, quizScores: scores }).pct : 0
                            return (
                              <div key={code} className="flex items-center gap-2 text-[11px]">
                                <BookOpen className="h-3 w-3 text-sd-sec-mid" />
                                <span className="font-mono text-sd-sec-strong">{code}</span>
                                <div className="h-1 flex-1 overflow-hidden rounded-full bg-sd-line">
                                  <div className="h-full rounded-full bg-sd-cobalt/70" style={{ width: `${st}%` }} />
                                </div>
                                <span className="font-mono text-[9px] text-sd-sec-mid">{st}%</span>
                              </div>
                            )
                          })}
                          <div className="pt-1 text-[10px] leading-relaxed text-sd-sec-mid">
                            Path progress {pd.doneLessons}/{pd.totalLessons} lessons ({pd.pct}%) — only the chapters this cert draws on.
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-sd-line bg-sd-surface/50 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">format</div>
                        <p className="mt-1 text-[11px] leading-relaxed text-sd-sec">{cert.format}</p>
                        <div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">prerequisites (vendor)</div>
                        <p className="mt-1 text-[11px] leading-relaxed text-sd-sec">{cert.prereq}</p>
                      </div>

                      <Button
                        size="sm"
                        className="h-9 w-full bg-sd-cobalt-btn px-3 text-[11px] font-bold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep"
                        onClick={() => onOpenDrill(`cert:${cert.slug}`)}
                      >
                        <Play className="mr-1.5 h-3.5 w-3.5" /> Run the readiness drill
                      </Button>
                      <p className="text-center text-[9px] leading-relaxed text-sd-sec-dim">
                        domain-weighted questions from our {bankLabel(cert.readiness.source)} bank + hands-on cases — a readiness check, not the vendor exam
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
        {!certs.length ? (
          <div className="g-card rounded-xl p-6 text-center text-[12px] text-sd-sec-mid">No cert matches that filter.</div>
        ) : null}
      </div>
    </div>
  )
}

function bankLabel(source: string): string {
  return source === 'easy' ? 'SOC-101' : source === 'medium' ? 'SOC-201' : source === 'hard' ? 'SOC-301'
    : source === 'wire' ? 'NET-401' : source === 'cloud' ? 'CLOUD-401' : source === 'det' ? 'DET-401' : 'CTI-401'
}

/** which group each cert slug belongs to (kept beside the catalog data) */
const GROUP_KEY: Record<string, CertGroup> = buildGroupKey()
function buildGroupKey(): Record<string, CertGroup> {
  const net = ['network-plus', 'cwna', 'wireshark-wna', 'ccst-networking', 'ccna', 'ccna-automation', 'ccnp-encor', 'ccie-ei', 'jncia-junos', 'arista-ace-a', 'aruba-aca', 'aws-ans-c01', 'az-700', 'gcp-network-eng', 'vmware-vcp-nv', 'gcia', 'gmon']
  const map: Record<string, CertGroup> = {}
  for (const s of CERT_EXAMS.map((c) => c.slug)) map[s] = net.includes(s) ? 'net' : 'soc'
  return map
}

export { ACADEMY_TRACKS }
