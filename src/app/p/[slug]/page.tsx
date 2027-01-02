// v224 (BENCHMARK PROFILE) — the opt-in PUBLIC profile page.
// No login required; renders ONLY the sections the learner switched
// public (server-enforced projection — this page cannot over-render).
// Sharing off / slug regenerated = 404, no-store (no cached copies).
//
// Fetches the redacted public API projection so this page never imports
// server-only profile/exam modules (enforced by U3 bundle scan). Search
// engines stay blocked via metadata robots noindex, nofollow.
import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { LandingShell, SignedInAccountPanel } from '@/components/soc/auth-wall'
import { actorFromCookies } from '@/lib/soc/actor-page'
import { RangeMark } from '@/components/soc/logo'
import type { ProfileActivityDay, ProfileSkillSummary } from '@/lib/soc/profile-shared'

export const dynamic = 'force-dynamic'

interface PublicView {
  enabled: boolean
  displayName?: string | null
  memberSince?: string | null
  avatar?: { initials: string; color: string } | null
  headline?: string | null
  sharedSections?: string[]
  rank?: { title: string; xp: number }
  badges?: Array<{ title: string; desc: string; unlockedAt: string }>
  completions?: { lessonsDone: number; lessonsTotal: number; perTrack: Array<{ code: string; title: string; lessonsDone: number; lessonsTotal: number; complete: boolean }>; bestPerExam: Array<{ examId: string; title: string; passed: boolean; bestScaled: number | null }> }
  certificates?: Array<{ id: string; name: string; courseCode: string; score: number; scaledScore: number | null; issuedAt: string }>
  extCerts?: Array<{ name: string; issuer: string; obtainedAt: string; verifyUrl: string | null }>
  social?: Array<{ provider: string; url: string }>
  recruiter?: { title: string; lessonsDone: number; certificates: number }
  activity?: ProfileActivityDay[]
  skills?: ProfileSkillSummary[]
  streak?: { current: number; best: number } | null
}

const getPublicProfile = cache(async (slug: string): Promise<PublicView | null> => {
  if (!slug || slug.length < 8) return null
  const host = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : `http://${process.env.HOSTNAME || '127.0.0.1'}:${process.env.PORT || '3000'}`
  try {
    const r = await fetch(`${host}/api/soc/profile/public/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
      headers: { 'x-internal': 'public-page-render' },
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return null
    const view = (await r.json()) as PublicView
    return view.enabled ? view : null
  } catch {
    return null
  }
})

function activityTone(count: number): string {
  if (count <= 0) return 'border-sd-line-soft bg-sd-surface2'
  if (count === 1) return 'border-sd-cobalt/35 bg-sd-cobalt/25'
  if (count <= 3) return 'border-sd-cobalt/55 bg-sd-cobalt/55'
  return 'border-sd-cobalt-deep bg-sd-cobalt'
}

function groupActivityWeeks(days: ProfileActivityDay[]): ProfileActivityDay[][] {
  const weeks: ProfileActivityDay[][] = []
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7))
  }
  return weeks
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  let view: PublicView | null = null
  try {
    view = await getPublicProfile(slug)
  } catch {
    view = null
  }
  if (!view) {
    return {
      title: 'Public profile — BlueTeamDeck',
      description: 'Read-only public analyst profile showcase on BlueTeamDeck.',
      robots: { index: false, follow: false },
    }
  }
  const label = view.displayName ? view.displayName : 'An analyst'
  const headline = view.headline ? ` (${view.headline})` : ''
  const description = view.recruiter
    ? `${label}${headline} — ${view.recruiter.lessonsDone} lessons completed and ${view.recruiter.certificates} platform certificate(s) on BlueTeamDeck.`
    : view.rank
      ? `${label}${headline} — ${view.rank.title} (${view.rank.xp} XP) on BlueTeamDeck.`
      : `Read-only public analyst profile for ${label}${headline} on BlueTeamDeck.`
  return {
    title: `${label} — Public profile — BlueTeamDeck`,
    description,
    robots: { index: false, follow: false },
  }
}

export default async function PublicProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!slug || slug.length < 8) notFound()

  const view = await getPublicProfile(slug).catch(() => null)
  if (!view || !view.enabled) notFound()
  const actor = await actorFromCookies()

  const fmt = (iso: string) => {
    try { return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) } catch { return iso }
  }

  const activityDays = Array.isArray(view.activity) ? view.activity : []
  const activityWeeks = activityDays.length ? groupActivityWeeks(activityDays) : []
  const activeDaysCount = activityDays.filter((d) => d.count > 0).length
  const totalActions = activityDays.reduce((sum, d) => sum + d.count, 0)

  return (
    <LandingShell>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <RangeMark className="h-9 w-9 text-sd-ink" />
            <div>
              <div className="text-lg font-extrabold tracking-tight">BlueTeamDeck</div>
              <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-sd-sec-mid">Public analyst profile</div>
            </div>
          </div>
          {actor ? (
            <Link href="/#/home" className="rounded-md border border-sd-line-soft bg-sd-surface px-4 py-2 text-[12px] font-bold hover:border-sd-cobalt-deep/50">Continue to my account</Link>
          ) : (
            <span className="flex gap-2">
              <Link href="/login" className="rounded-md border border-sd-line-soft bg-sd-surface px-4 py-2 text-[12px] font-bold hover:border-sd-cobalt-deep/50">Log in</Link>
              <Link href="/signup" className="rounded-md border border-sd-line-soft bg-sd-surface px-4 py-2 text-[12px] font-bold hover:border-sd-cobalt-deep/50">Create learner account</Link>
            </span>
          )}
        </header>

        <div className="mt-6 space-y-3">
          <p className="rounded-lg border border-sd-line-soft bg-sd-surface px-3 py-2 text-[12px] text-sd-sec-mid">
            Read-only public showcase — this link does not sign you in, create a guest session, or grant access to the analyst&apos;s account.
          </p>
          {actor ? <SignedInAccountPanel user={actor} compact /> : null}
        </div>
        <section className="mt-8">
          <div className="flex items-center gap-3">
            {view.avatar ? (
              <span
                aria-hidden
                className="flex h-12 w-12 items-center justify-center rounded-full border-2 bg-sd-surface text-sm font-extrabold"
                style={{ borderColor: `var(--color-${view.avatar.color})`, color: `var(--color-${view.avatar.color})` }}
              >
                {view.avatar.initials}
              </span>
            ) : null}
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{view.displayName ?? 'An analyst'}</h1>
              {view.headline ? <p className="text-[12px] text-sd-sec-mid">{view.headline}</p> : null}
            </div>
          </div>
          {view.memberSince ? <p className="mt-1 text-[12px] text-sd-sec-mid">training since {fmt(view.memberSince)}</p> : null}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {view.rank ? (
              <p className="inline-flex items-center gap-2 rounded-full border border-sd-line-soft bg-sd-surface px-3 py-1 text-[12px] font-semibold">
                {view.rank.title} · {view.rank.xp} XP
              </p>
            ) : null}
            {view.streak ? (
              <p className="inline-flex items-center gap-2 rounded-full border border-sd-mint/40 bg-sd-mint-wash px-3 py-1 text-[12px] font-semibold text-sd-mint-text">
                Streak: {view.streak.current} current · {view.streak.best} best
              </p>
            ) : null}
          </div>
        </section>

        {view.recruiter ? (
          <section className="mt-8 rounded-lg border border-sd-line-soft bg-sd-surface p-4">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Recruiter summary</h2>
            <p className="mt-1.5 text-[13px]">{view.recruiter.title} — {view.recruiter.lessonsDone} lessons completed, {view.recruiter.certificates} platform certificate(s).</p>
          </section>
        ) : null}

        {view.skills?.length ? (
          <section className="mt-6">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Skills matrix</h2>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {view.skills.map((skill) => {
                const clamped = Math.max(0, Math.min(100, Math.round(skill.score)))
                return (
                  <li key={skill.domain} className="rounded border border-sd-line-soft bg-sd-surface p-3 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-sd-ink">{skill.label}</span>
                      <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums text-sd-cobalt-text">{clamped}%</span>
                    </div>
                    <div
                      className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-sd-line"
                      role="progressbar"
                      aria-label={`${skill.label} mastery`}
                      aria-valuenow={clamped}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div className="h-full rounded-full bg-sd-cobalt" style={{ width: `${clamped}%` }} />
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-sd-sec-dim">
                      {skill.evidence} graded {skill.evidence === 1 ? 'item' : 'items'}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        ) : null}

        {activityWeeks.length ? (
          <section className="mt-6 rounded-lg border border-sd-line-soft bg-sd-surface p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Activity (12 weeks)</h2>
              <span className="font-mono text-[10px] text-sd-sec-mid">
                {activeDaysCount} active {activeDaysCount === 1 ? 'day' : 'days'} · {totalActions} verified {totalActions === 1 ? 'action' : 'actions'}
              </span>
            </div>
            <div className="mt-3 overflow-x-auto pb-1">
              <div className="inline-flex gap-1" role="img" aria-label={`12-week activity heatmap: ${activeDaysCount} active days and ${totalActions} verified actions`}>
                {activityWeeks.map((week, wIdx) => (
                  <div key={week[0]?.date ?? wIdx} className="grid grid-rows-7 gap-1">
                    {week.map((day) => (
                      <div
                        key={day.date}
                        title={`${day.date}: ${day.count} ${day.count === 1 ? 'action' : 'actions'}`}
                        className={`h-3.5 w-3.5 rounded-[3px] border ${activityTone(day.count)}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-sd-sec-dim">
              <span>{activityDays[0]?.date ?? '12 weeks ago'}</span>
              <span className="flex items-center gap-1">
                Less
                <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-sd-line-soft bg-sd-surface2" aria-hidden />
                <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-sd-cobalt/35 bg-sd-cobalt/25" aria-hidden />
                <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-sd-cobalt/55 bg-sd-cobalt/55" aria-hidden />
                <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-sd-cobalt-deep bg-sd-cobalt" aria-hidden />
                More
              </span>
              <span>{activityDays[activityDays.length - 1]?.date ?? 'Today'}</span>
            </div>
          </section>
        ) : null}

        {view.completions ? (
          <section className="mt-6">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Completed training</h2>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {view.completions.perTrack.map((t) => (
                <li key={t.code} className="rounded border border-sd-line-soft bg-sd-surface px-3 py-2 text-[12px]">
                  <span className="font-mono text-[9.5px] text-sd-sec-mid">{t.code}</span> {t.title} — {t.lessonsDone}/{t.lessonsTotal} lessons{t.complete ? ' · complete' : ''}
                </li>
              ))}
            </ul>
            {view.completions.bestPerExam?.length ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {view.completions.bestPerExam.filter((e) => e.passed).map((e) => (
                  <li key={e.examId} className="rounded-full border border-sd-mint/40 bg-sd-mint/10 px-2.5 py-1 font-mono text-[10px] font-bold text-sd-mint-text">
                    {e.title} PASSED{e.bestScaled ? ` · ${e.bestScaled}` : ''}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {view.certificates?.length ? (
          <section className="mt-6">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Certificates</h2>
            <ul className="mt-2 space-y-1.5">
              {view.certificates.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface px-3 py-2 text-[12px]">
                  <span>{c.name} <span className="font-mono text-[9.5px] text-sd-sec-mid">{c.courseCode} · {fmt(c.issuedAt)}</span></span>
                  <a href={`/verify/${c.id}`} rel="noopener noreferrer" className="font-semibold text-sd-cobalt-text underline underline-offset-2">verify</a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {view.badges?.length ? (
          <section className="mt-6">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Badges</h2>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {view.badges.map((b) => (
                <li key={b.title} className="rounded border border-sd-line-soft bg-sd-surface px-3 py-2 text-[12px]">
                  <span className="font-semibold">{b.title}</span>
                  <span className="block text-sd-sec-mid">{b.desc}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {view.extCerts?.length ? (
          <section className="mt-6">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">External certifications <span className="font-mono text-[9px] font-normal text-sd-sec-dim">(self-reported)</span></h2>
            <ul className="mt-2 space-y-1">
              {view.extCerts.map((c) => (
                <li key={c.name + c.obtainedAt} className="text-[12px]">
                  {c.name} — {c.issuer}{c.obtainedAt ? ` · ${fmt(c.obtainedAt)}` : ''}
                  {c.verifyUrl ? <a href={c.verifyUrl} target="_blank" rel="noopener noreferrer" className="ml-2 text-sd-cobalt-text underline underline-offset-2">verify</a> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {view.social?.length ? (
          <section className="mt-6">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Links</h2>
            <ul className="mt-2 flex gap-3">
              {view.social.map((s) => (
                <li key={s.provider}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[12px] font-semibold text-sd-cobalt-text underline underline-offset-2">{s.provider}</a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {!view.sharedSections?.length ? (
          <section className="mt-8 rounded-lg border border-sd-line-soft bg-sd-surface p-4 text-[13px] text-sd-sec-mid">
            This analyst has not shared any profile sections yet.
          </section>
        ) : null}

        <p className="mt-10 border-t border-sd-line pt-3 font-mono text-[9.5px] text-sd-sec-dim">
          This public page shows only what the analyst chose to share. It is excluded from search indexing. The full record stays private.
        </p>
      </div>
    </LandingShell>
  )
}
