'use client'

// ============================================================
// src/components/soc/profile-view.tsx — v224 (PROFILE PAGE)
//
// The signed-in learner's ONE complete record: identity header,
// Academy progress (canonical slice — the same evaluators the
// Academy/Home use), security (password + sessions), preferences,
// connected providers, external certifications, social links,
// assignments from the admin, and the benchmark privacy controls
// (public sharing off by default, per-section switches).
//
// Honest-zero rules: 0 attempts reads "no attempts yet", never 0%.
// Personal workspace counters (verdicts/accuracy/streak/incidents)
// bank per account; only the live queue/SLA/generated totals remain
// the shared simulation floor and are labelled as such.
// Zero spoilers: nothing here can render ground truth or rubrics —
// the slice never carries them.
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { useDeskDialog } from './confirm-dialog'
import { useSoc } from '@/store/soc-client'
import { Panel } from './bits'
import { RangeMark } from './logo'
import { Button } from '@/components/ui/button'
import {
  User, Shield, Lock, KeyRound, LogOut, Globe, Award, Github, Linkedin,
  BadgeCheck, Trash2, Download, Eye, EyeOff, RefreshCw, Copy, Check, AlertTriangle, CalendarClock,
} from 'lucide-react'

import type { ProfileActivityDay, ProfileSlice, PublicSection } from '@/lib/soc/profile-shared'
import { PUBLIC_SECTIONS } from '@/lib/soc/profile-shared'
import { clearAccountBrowserCache, profileBelongsToAccount, PERSONAL_SCOPE_LABEL, SHARED_FLOOR_LABEL } from '@/lib/soc/account-scope'

/* ---------------- types & helpers ---------------- */

type Msg = { kind: 'error' | 'ok'; text: string } | null

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) } catch { return iso }
}
const fmtDateTime = (iso: string | null | undefined) => {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) } catch { return iso }
}

const HTTPS_URL_RE = /^https:\/\/[\w.-]+\.[a-z]{2,}(\/[\w\-./?%&=]*)?$/i
const SOCIAL_HOSTS: Record<'github' | 'linkedin', Set<string>> = {
  github: new Set(['github.com', 'www.github.com']),
  linkedin: new Set(['linkedin.com', 'www.linkedin.com']),
}

function validateSocialUrl(provider: 'github' | 'linkedin', raw: string): string | null {
  const v = raw.trim()
  if (!v) return null
  if (v.length > 200 || !HTTPS_URL_RE.test(v)) {
    return `Enter a valid https://${provider}.com/… URL`
  }
  try {
    const parsed = new URL(v)
    const host = parsed.hostname.toLowerCase()
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || !SOCIAL_HOSTS[provider].has(host)) {
      return `URL must use https:// on ${provider}.com`
    }
  } catch {
    return `Enter a valid https://${provider}.com/… URL`
  }
  return null
}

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

/* ---------------- the view ---------------- */

export function ProfileView() {
  const user = useSoc((s) => s.user)
  const [profile, setProfile] = useState<ProfileSlice | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [msg, setMsg] = useState<Msg>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    setProfile(null)
    try {
      const r = await fetch('/api/soc/profile', { cache: 'no-store', signal: AbortSignal.timeout(15000) })
      if (!r.ok) {
        const j = (await r.json().catch(() => null)) as { message?: string } | null
        setLoadError(j?.message ?? `the profile service answered ${r.status}`)
        setProfile(null)
      } else {
        const j = (await r.json()) as { profile: ProfileSlice }
        if (user?.id && !profileBelongsToAccount(j.profile?.identity?.id, user.id)) {
          setLoadError('Profile identity did not match the signed-in account — reload to fetch your own record.')
          setProfile(null)
        } else {
          setProfile(j.profile)
        }
      }
    } catch {
      setLoadError('the profile service did not answer — check your connection and retry')
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => { void load() }, [load])

  const post = useCallback(async (body: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => {
    setMsg(null)
    try {
      const r = await fetch('/api/soc/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      })
      const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
      if (!r.ok) {
        setMsg({ kind: 'error', text: typeof j.message === 'string' ? j.message : `request failed (${r.status})` })
        return false
      }
      if (onOk) onOk(j)
      await load()
      return true
    } catch {
      setMsg({ kind: 'error', text: 'the request did not go through — retry' })
      return false
    }
  }, [load])

  if (loading && !profile) {
    return <div className="p-8 text-sm text-sd-sec-mid" role="status">Loading your profile…</div>
  }
  if (loadError && !profile) {
    return (
      <div className="p-8">
        <Panel title="Profile">
          <p className="flex items-center gap-2 text-sm text-sd-sevcrit" role="alert"><AlertTriangle className="h-4 w-4" /> {loadError}</p>
          <div className="mt-3"><Button onClick={() => void load()} variant="outline">Retry</Button></div>
        </Panel>
      </div>
    )
  }
  if (!profile) return null

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6" data-testid="profile-view">
      <div className="mb-4 rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/10 px-4 py-3 text-[12px]" role="status">
        <p className="font-bold">{PERSONAL_SCOPE_LABEL}</p>
        <p className="mt-1 text-sd-sec-mid">
          Everything on this page belongs to {profile.identity.displayName ?? profile.identity.username} ({user?.isGuest ? 'Guest' : profile.identity.role === 'ADMIN' ? 'Admin' : 'Learner'}) only.
          Live queue counts, SLA pressure and generated-alert totals are the {SHARED_FLOOR_LABEL.toLowerCase()} and are not shown as your progress here.
        </p>
      </div>
      <IdentityHeader profile={profile} post={post} setMsg={setMsg} isGuest={!!user?.isGuest} />
      <WorkspaceProgress profile={profile} />
      <AcademyProgress profile={profile} />
      <SkillsAndActivityPanel profile={profile} />
      <AssignmentsPanel profile={profile} />
      <SecurityPanel profile={profile} post={post} setMsg={setMsg} reload={load} />
      <ConnectedAccounts profile={profile} post={post} setMsg={setMsg} />
      <BenchmarkPanel profile={profile} post={post} />
      <DangerZone profile={profile} post={post} />
      {msg ? (
        <p
          role={msg.kind === 'error' ? 'alert' : 'status'}
          className={`sticky bottom-3 z-10 mt-4 rounded border bg-sd-surface px-3 py-2 text-[12px] shadow-md ${msg.kind === 'error' ? 'border-sd-sevcrit-btn/50 text-sd-sevcrit' : 'border-sd-mint/50 text-sd-mint-text'}`}
        >
          {msg.text}
        </p>
      ) : null}
    </div>
  )
}

/* ---------------- identity header ---------------- */

function IdentityHeader({ profile, post, setMsg, isGuest = false }: {
  profile: ProfileSlice
  isGuest?: boolean
  post: (b: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => Promise<boolean>
  setMsg: (m: Msg) => void
}) {
  const u = profile.identity
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(u.displayName ?? '')
  const [initials, setInitials] = useState(u.avatar.initials)
  const [color, setColor] = useState(u.avatar.color)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      const ok = await post(
        { action: 'identity', displayName: name, avatar: { initials, color } },
        () => setMsg({ kind: 'ok', text: 'Identity updated.' }),
      )
      if (ok) setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const logout = () => {
    void fetch('/api/soc/auth', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    }).finally(() => { clearAccountBrowserCache(); window.location.href = '/login' })
  }

  return (
    <Panel
      title="Profile"
      right={
        <div className="flex items-center gap-2.5">
          <RangeMark className="h-5 w-5 text-sd-ink" />
          <span className="hidden font-mono text-[10px] text-sd-sec-mid sm:inline">the record of everything you did here</span>
          <Button variant="outline" size="sm" onClick={logout} data-testid="profile-logout" className="h-7 gap-1 px-2 font-mono text-[10px] uppercase">
            <LogOut className="h-3 w-3" aria-hidden /> Logout
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 bg-sd-cobalt/15 text-lg font-extrabold text-sd-cobalt-text" style={{ borderColor: `var(--color-${u.avatar.color})`, color: `var(--color-${u.avatar.color})` }} aria-hidden>
          {u.avatar.initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold tracking-tight">{u.displayName ?? u.username}</h2>
            <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${u.role === 'ADMIN' ? 'bg-sd-orange-btn/15 text-sd-orange-ink' : 'bg-sd-cobalt/15 text-sd-cobalt-text'}`}>
              {isGuest ? 'Guest' : u.role === 'ADMIN' ? 'Admin' : 'Learner'}
            </span>
            {u.disabled ? <span className="rounded bg-sd-sevcrit-btn/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-sd-sevcrit">disabled</span> : null}
          </div>
          <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-[12px] sm:grid-cols-2">
            <div className="flex gap-2"><dt className="text-sd-sec-mid">Email</dt><dd className="truncate font-medium">{u.email ?? <span className="text-sd-sec-dim">none on file</span>}</dd></div>
            <div className="flex gap-2"><dt className="text-sd-sec-mid">Member since</dt><dd className="font-medium">{fmtDate(u.createdAt)}</dd></div>
            <div className="flex gap-2"><dt className="text-sd-sec-mid">Last sign-in</dt><dd className="font-medium">{fmtDateTime(u.lastLoginAt)}</dd></div>
            <div className="flex gap-2"><dt className="text-sd-sec-mid">Username</dt><dd className="font-mono text-sd-sec">{u.username}</dd></div>
          </dl>
        </div>
        <div className="shrink-0">
          <Button variant="outline" onClick={() => { setEditing((v) => !v); setName(u.displayName ?? ''); setInitials(u.avatar.initials); setColor(u.avatar.color) }}>
            {editing ? 'Cancel' : 'Edit identity'}
          </Button>
        </div>
      </div>

      {editing ? (
        <div className="mt-4 grid gap-3 rounded border border-sd-line-soft bg-sd-surface p-4 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Display name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
            />
            <span className="mt-1 block font-mono text-[9.5px] text-sd-sec-dim">1–60 chars, no markup — shown in the top bar</span>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Avatar initials</span>
            <input
              value={initials}
              onChange={(e) => setInitials(e.target.value)}
              maxLength={3}
              className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 text-sm uppercase outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
            />
            <span className="mt-1 block font-mono text-[9.5px] text-sd-sec-dim">up to 3 characters</span>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Ring colour</span>
            <select
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
            >
              <option value="sd-cobalt">Cobalt (evidence)</option>
              <option value="sd-mint">Mint (verified)</option>
              <option value="sd-orange">Signal orange</option>
              <option value="sd-sevcrit">Critical red</option>
              <option value="sd-amber">Amber</option>
              <option value="sd-cobalt-deep">Deep cobalt</option>
            </select>
            <span className="mt-1 block font-mono text-[9.5px] text-sd-sec-dim">Readable in light and dark themes</span>
          </label>
          <div className="sm:col-span-3">
            <Button disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save identity'}</Button>
          </div>
        </div>
      ) : null}

      {/* the emails verified-state: this auth system has no verification email flow;
          the honest state is a plain "verified at signup" for password accounts and
          "provider-verified" for OAuth links — shown in Connected accounts below */}
    </Panel>
  )
}

/* ---------------- academy progress ---------------- */

function AcademyProgress({ profile }: { profile: ProfileSlice }) {
  const a = profile.academy
  const next = a.level.next
  const pct = next ? Math.min(100, Math.round(100 * (a.xp - a.level.min) / Math.max(1, next.min - a.level.min))) : 100
  return (
    <Panel title="Personal Academy record" right={<span className="font-mono text-[10px] text-sd-sec-mid">this account only</span>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded border border-sd-line-soft bg-sd-surface p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">XP · Level</div>
          <div className="mt-1 text-xl font-extrabold">{a.xp} XP</div>
          <div className="text-[12px] text-sd-sec">{a.level.role}</div>
          {next ? (
            <div className="mt-2">
              <div className="h-1.5 w-full rounded bg-sd-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-1.5 rounded bg-sd-cobalt" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-1 font-mono text-[9.5px] text-sd-sec-dim">{next.min - a.xp} XP to {next.title}</div>
            </div>
          ) : (
            <div className="mt-2 font-mono text-[9.5px] text-sd-sec-dim">top of the ladder</div>
          )}
        </div>
        <div className="rounded border border-sd-line-soft bg-sd-surface p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">Lessons completed</div>
          <div className="mt-1 text-xl font-extrabold">{a.lessonsDone}<span className="text-sm font-bold text-sd-sec-mid"> / {a.lessonsTotal}</span></div>
          <div className="text-[12px] text-sd-sec">across all {a.perTrack.length} courses</div>
        </div>
        <div className="rounded border border-sd-line-soft bg-sd-surface p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">Certificates</div>
          <div className="mt-1 text-xl font-extrabold">{a.certificates.length}</div>
          <div className="text-[12px] text-sd-sec">{a.certificates.length ? 'public verify links in the wallet below' : 'none yet — pass a certification exam'}</div>
        </div>
      </div>

      <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Per-course progress</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[520px] text-[12px]">
          <thead>
            <tr className="border-b border-sd-line text-left text-sd-sec-mid">
              <th className="py-1.5 pr-3 font-semibold">Course</th>
              <th className="py-1.5 pr-3 font-semibold">Lessons</th>
              <th className="py-1.5 pr-3 font-semibold">Modules</th>
              <th className="py-1.5 font-semibold">State</th>
            </tr>
          </thead>
          <tbody>
            {a.perTrack.map((t) => (
              <tr key={t.code} className="border-b border-sd-line-soft/60">
                <td className="py-1.5 pr-3"><span className="font-mono text-[10px] text-sd-sec-mid">{t.code}</span> {t.title}</td>
                <td className="py-1.5 pr-3 tabular-nums">{t.lessonsDone}/{t.lessonsTotal}</td>
                <td className="py-1.5 pr-3 tabular-nums">{t.modulesDone}/{t.modulesTotal}</td>
                <td className="py-1.5">{t.complete ? <span className="text-sd-mint-text">complete</span> : <span className="text-sd-sec-mid">in progress</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Certification exams</h3>
      {a.bestPerExam.length === 0 ? (
        <p className="mt-2 text-[12px] text-sd-sec-mid">no attempts yet — open the Academy to sit your first exam</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[560px] text-[12px]">
            <thead>
              <tr className="border-b border-sd-line text-left text-sd-sec-mid">
                <th className="py-1.5 pr-3 font-semibold">Exam</th>
                <th className="py-1.5 pr-3 font-semibold">Best</th>
                <th className="py-1.5 pr-3 font-semibold">Scaled</th>
                <th className="py-1.5 pr-3 font-semibold">Attempts</th>
                <th className="py-1.5 font-semibold">Outcome</th>
              </tr>
            </thead>
            <tbody>
              {a.bestPerExam.map((e) => (
                <tr key={e.examId} className="border-b border-sd-line-soft/60">
                  <td className="py-1.5 pr-3">{e.title}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{e.bestScore ?? <span className="text-sd-sec-dim">no graded attempt</span>}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{e.bestScaled ?? '—'}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{e.attempts || <span className="text-sd-sec-dim">none yet</span>}</td>
                  <td className="py-1.5">{e.passed ? <span className="text-sd-mint-text">passed</span> : <span className="text-sd-sec-mid">{e.attempts ? 'not passed yet' : 'not attempted'}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {a.certificates.length ? (
        <>
          <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Certificate wallet</h3>
          <ul className="mt-2 space-y-2">
            {a.certificates.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 rounded border border-sd-line-soft bg-sd-surface p-3 text-[12px]">
                <Award className="h-4 w-4 shrink-0 text-sd-mint-text" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{c.name}</div>
                  <div className="font-mono text-[10px] text-sd-sec-mid">{c.courseCode} · issued {fmtDate(c.issuedAt)} · score {c.score}{c.scaledScore != null ? ` · scaled ${c.scaledScore}` : ''}</div>
                </div>
                <a href={`/verify/${c.id}`} className="font-semibold text-sd-cobalt-text underline decoration-sd-cobalt/40 underline-offset-2 hover:decoration-sd-cobalt-deep" target="_blank" rel="noopener noreferrer">public verify link</a>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {a.achievements.length ? (
        <>
          <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Badges earned</h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {a.achievements.map((b) => (
              <li key={b.id} className="flex items-start gap-2 rounded border border-sd-line-soft bg-sd-surface p-2.5 text-[12px]">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint-text" aria-hidden />
                <div>
                  <div className="font-semibold">{b.title} <span className="font-mono text-[9.5px] font-normal text-sd-sec-dim">{fmtDate(b.unlockedAt)}</span></div>
                  <div className="text-sd-sec-mid">{b.desc}</div>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 font-mono text-[9.5px] text-sd-sec-dim">badge rarity percentages stay hidden while the analyst population is this small — they would be dishonest</p>
        </>
      ) : null}

      <p className="mt-5 border-t border-sd-line pt-3 text-[12px] text-sd-sec-mid">
        <Shield className="mr-1 inline h-3.5 w-3.5" aria-hidden />
        Your verdicts, accuracy, streak, incidents closed and Academy record above are personal to this account. The live alert queue, SLA pressure and generated totals remain the shared simulation floor for everyone on the range.
      </p>
    </Panel>
  )
}

/* ---------------- personal workspace ---------------- */

function WorkspaceProgress({ profile }: { profile: ProfileSlice }) {
  const w = profile.workspace
  const cells: Array<[string, string, string]> = [
    ['Verdicts proved', String(w.totalTriages), w.totalTriages ? `${w.correctTriages} correct · ${w.accuracy}% accuracy` : 'no verdicts yet on this account'],
    ['Current streak', String(w.streak), `best ${w.bestStreak}`],
    ['Incidents closed', String(w.incidentsClosed), 'personal closures only'],
    ['Escalations', String(w.escalations), 'personal escalations only'],
    ['Playbook steps', String(w.playbooksUsed), 'personal playbook work'],
    ['Shifts completed', String(w.shiftCount), w.targetTrack ? `goal track ${w.targetTrack}` : 'no goal track set'],
  ]
  return (
    <Panel title="Personal workspace record" right={<span className="font-mono text-[10px] text-sd-sec-mid">this account only — starts at zero for a new learner</span>}>
      <div className="grid gap-3 sm:grid-cols-3">
        {cells.map(([label, value, sub]) => (
          <div key={label} className="rounded border border-sd-line-soft bg-sd-surface p-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">{label}</div>
            <div className="mt-1 text-xl font-extrabold">{value}</div>
            <div className="text-[12px] text-sd-sec">{sub}</div>
          </div>
        ))}
      </div>
      <p className="mt-4 border-t border-sd-line pt-3 text-[12px] text-sd-sec-mid">
        <Shield className="mr-1 inline h-3.5 w-3.5" aria-hidden />
        {SHARED_FLOOR_LABEL}: the live queue may already contain alerts and history from the range simulation. That shared floor does not add to this account's verdicts, XP, streak or profile.
      </p>
    </Panel>
  )
}

/* ---------------- skills, activity & streak ---------------- */

function SkillsAndActivityPanel({ profile }: { profile: ProfileSlice }) {
  const skills = profile.skills ?? []
  const activity = profile.activity ?? []
  const weeks = activity.length ? groupActivityWeeks(activity) : []
  const activeDays = activity.filter((d) => d.count > 0).length
  const totalActions = activity.reduce((sum, d) => sum + d.count, 0)
  const w = profile.workspace

  return (
    <Panel title="Skills, activity & streak" right={<span className="font-mono text-[10px] text-sd-sec-mid">verified server-derived data</span>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded border border-sd-line-soft bg-sd-surface p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">Streak</div>
          <div className="mt-1 text-xl font-extrabold">{w.streak}<span className="ml-1.5 text-sm font-semibold text-sd-sec-mid">current</span></div>
          <div className="text-[12px] text-sd-sec">best {w.bestStreak}</div>
        </div>
        <div className="rounded border border-sd-line-soft bg-sd-surface p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">Active days (12 wk)</div>
          <div className="mt-1 text-xl font-extrabold">{activeDays}<span className="text-sm font-bold text-sd-sec-mid"> / {activity.length || 84}</span></div>
          <div className="text-[12px] text-sd-sec">{totalActions ? `${totalActions} recorded ${totalActions === 1 ? 'action' : 'actions'}` : 'no activity recorded yet'}</div>
        </div>
        <div className="rounded border border-sd-line-soft bg-sd-surface p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">Domains measured</div>
          <div className="mt-1 text-xl font-extrabold">{skills.length}</div>
          <div className="text-[12px] text-sd-sec">{skills.length ? 'from labs, lessons & exams' : 'no graded domains yet'}</div>
        </div>
      </div>

      <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Domain mastery</h3>
      {skills.length === 0 ? (
        <p className="mt-2 text-[12px] text-sd-sec-mid">no graded skills yet — complete lessons, training labs, or exams to build mastery</p>
      ) : (
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {skills.map((skill) => {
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
      )}

      <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Activity heatmap (last 12 weeks, UTC)</h3>
      {weeks.length === 0 ? (
        <p className="mt-2 text-[12px] text-sd-sec-mid">no activity timeline available yet</p>
      ) : (
        <div className="mt-2 rounded border border-sd-line-soft bg-sd-surface p-3">
          {totalActions === 0 ? (
            <p className="mb-2 text-[12px] text-sd-sec-mid">no recorded lessons, labs, or submitted exams in the last 12 weeks yet</p>
          ) : null}
          <div className="overflow-x-auto pb-1">
            <div className="inline-flex gap-1" role="img" aria-label={`12-week activity heatmap: ${activeDays} active days and ${totalActions} recorded actions`}>
              {weeks.map((week, wIdx) => (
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
          <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-sd-sec-dim">
            <span>{activity[0]?.date ?? '12 weeks ago'}</span>
            <span className="flex items-center gap-1">
              Less
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-sd-line-soft bg-sd-surface2" aria-hidden />
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-sd-cobalt/35 bg-sd-cobalt/25" aria-hidden />
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-sd-cobalt/55 bg-sd-cobalt/55" aria-hidden />
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-sd-cobalt-deep bg-sd-cobalt" aria-hidden />
              More
            </span>
            <span>{activity[activity.length - 1]?.date ?? 'Today'}</span>
          </div>
        </div>
      )}

      <p className="mt-3 font-mono text-[9.5px] text-sd-sec-dim">
        Enabling Skills matrix, Activity, or Streak in Public profile &amp; privacy exports this real verified data to your /p/[slug] page.
      </p>
    </Panel>
  )
}

/* ---------------- assignments ---------------- */

function AssignmentsPanel({ profile }: { profile: ProfileSlice }) {
  const open = profile.assignments.filter((a) => !a.completedAt && !a.cancelledAt)
  const done = profile.assignments.filter((a) => a.completedAt)
  const now = Date.now()
  return (
    <Panel title="Assignments" right={<span className="font-mono text-[10px] text-sd-sec-mid">from the range operator</span>}>
      {open.length === 0 && done.length === 0 ? (
        <p className="text-[12px] text-sd-sec-mid">nothing assigned yet — your own training path is yours to choose</p>
      ) : (
        <ul className="space-y-2">
          {open.map((a) => {
            const overdue = a.dueAt && new Date(a.dueAt).getTime() < now
            return (
              <li key={a.id} className={`rounded border p-3 text-[12px] ${overdue ? 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/5' : 'border-sd-line-soft bg-sd-surface'}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{a.title}</span>
                  <span className="rounded bg-sd-cobalt/10 px-1.5 font-mono text-[9.5px] uppercase text-sd-cobalt-text">{a.kind}</span>
                  {a.dueAt ? (
                    <span className={`flex items-center gap-1 font-mono text-[10px] ${overdue ? 'text-sd-sevcrit' : 'text-sd-sec-mid'}`}>
                      <CalendarClock className="h-3 w-3" aria-hidden /> due {fmtDate(a.dueAt)}{overdue ? ' — overdue' : ''}
                    </span>
                  ) : null}
                </div>
                {a.note ? <p className="mt-1 text-sd-sec-mid">{a.note}</p> : null}
              </li>
            )
          })}
          {done.map((a) => (
            <li key={a.id} className="rounded border border-sd-mint/30 bg-sd-mint/5 p-3 text-[12px]">
              <div className="flex flex-wrap items-center gap-2">
                <Check className="h-3.5 w-3.5 text-sd-mint-text" aria-hidden />
                <span className="font-semibold">{a.title}</span>
                <span className="font-mono text-[9.5px] text-sd-sec-mid">completed {fmtDate(a.completedAt)} — auto-detected from your graded work</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/* ---------------- security ---------------- */

function SecurityPanel({ profile, post, setMsg, reload }: {
  profile: ProfileSlice
  post: (b: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => Promise<boolean>
  setMsg: (m: Msg) => void
  reload: () => Promise<void>
}) {
  const s = profile.security
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [show, setShow] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [revokeError, setRevokeError] = useState<string | null>(null)

  const changePw = async () => {
    const ok = await post({ action: 'change-password', current, next })
    if (ok) {
      setCurrent(''); setNext('')
      setMsg({ kind: 'ok', text: 'Password changed — other sessions were signed out.' })
      await reload()
    }
  }

  const revokeSession = async (sessionId: string) => {
    setRevokeError(null)
    setRevokingId(sessionId)
    try {
      const r = await fetch('/api/soc/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'revoke-session', sessionId }),
        signal: AbortSignal.timeout(15000),
      })
      const j = (await r.json().catch(() => null)) as { message?: string } | null
      if (!r.ok) {
        setRevokeError(j?.message ?? `Could not revoke session (${r.status}).`)
        return
      }
      setMsg({ kind: 'ok', text: 'Session revoked.' })
      await reload()
    } catch {
      setRevokeError('Could not reach the auth service to revoke that session — retry.')
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <Panel title="Security" right={<span className="font-mono text-[10px] text-sd-sec-mid">httpOnly sessions · hashed at rest</span>}>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec"><KeyRound className="h-3.5 w-3.5" aria-hidden /> {s.hasPassword ? 'Change password' : 'Set a password'}</h3>
          <div className="mt-2 space-y-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Current password</span>
              <div className="relative">
                <input
                  type={show ? 'text' : 'password'}
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  autoComplete="current-password"
                  className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 pr-10 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
                />
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'hide passwords' : 'show passwords'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-sd-sec-mid hover:text-sd-ink">
                  {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                </button>
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">New password</span>
              <input
                type={show ? 'text' : 'password'}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                autoComplete="new-password"
                minLength={10}
                className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
              />
              <span className="mt-1 block font-mono text-[9.5px] text-sd-sec-dim">at least 10 characters — changing it signs out every other session</span>
            </label>
            <Button onClick={() => void changePw()} disabled={!current || next.length < 10}>{s.hasPassword ? 'Change password' : 'Set password'}</Button>
          </div>
          {s.passwordChangedAt ? <p className="mt-2 font-mono text-[9.5px] text-sd-sec-dim">last changed {fmtDateTime(s.passwordChangedAt)}</p> : null}
        </div>

        <div>
          <h3 className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec"><LogOut className="h-3.5 w-3.5" aria-hidden /> Active sessions</h3>
          <ul className="mt-2 space-y-1.5">
            {s.sessions.map((sess) => (
              <li key={sess.id} className={`flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 text-[12px] ${sess.current ? 'border-sd-cobalt/50 bg-sd-cobalt/5' : 'border-sd-line-soft bg-sd-surface'}`}>
                <div>
                  {sess.current ? <span className="font-bold text-sd-cobalt-text">this device </span> : <span className="text-sd-sec">session </span>}
                  <span className="font-mono text-[10px] text-sd-sec-mid">seen {fmtDateTime(sess.lastSeenAt)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-sd-sec-dim">expires {fmtDate(sess.expiresAt)}</span>
                  {!sess.current ? (
                    <Button
                      variant="outline"
                      className="h-7 px-2 text-[11px]"
                      disabled={revokingId === sess.id}
                      onClick={() => void revokeSession(sess.id)}
                    >
                      {revokingId === sess.id ? 'revoking…' : 'revoke'}
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {revokeError ? (
            <p role="alert" className="mt-2 rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-2.5 py-1.5 text-[12px] text-sd-sevcrit">
              {revokeError}
            </p>
          ) : null}
          {s.sessions.length > 1 ? (
            <Button variant="outline" className="mt-2" onClick={() => { setRevokeError(null); void post({ action: 'revoke-other-sessions' }) }}>
              Revoke all other sessions
            </Button>
          ) : null}
          <p className="mt-2 font-mono text-[9.5px] text-sd-sec-dim">a full sign-out (Logout in the top bar) revokes this session server-side too</p>
        </div>
      </div>

      {s.recentEvents.length ? (
        <>
          <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Recent security activity</h3>
          <ul className="mt-2 space-y-1 text-[12px]">
            {s.recentEvents.slice(0, 8).map((e, i) => (
              <li key={i} className="flex flex-wrap gap-2 text-sd-sec-mid">
                <span className={`font-mono text-[10px] ${e.ok ? 'text-sd-mint-text' : 'text-sd-sevcrit'}`}>{e.ok ? 'ok' : 'refused'}</span>
                <span className="font-medium">{e.kind}</span>
                {e.detail ? <span>— {e.detail}</span> : null}
                <span className="font-mono text-[10px] text-sd-sec-dim">{fmtDateTime(e.at)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Panel>
  )
}

/* ---------------- connected accounts ---------------- */

function SocialLinkRow({
  provider,
  savedUrl,
  post,
  setMsg,
}: {
  provider: 'github' | 'linkedin'
  savedUrl: string
  post: (b: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => Promise<boolean>
  setMsg: (m: Msg) => void
}) {
  const [value, setValue] = useState(savedUrl)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setValue(savedUrl)
    setError(null)
  }, [savedUrl])

  const trimmed = value.trim()
  const changed = trimmed !== savedUrl
  const label = provider === 'github' ? 'GitHub' : 'LinkedIn'

  const save = async () => {
    if (!trimmed) {
      if (!savedUrl) return
      setError(null)
      setSaving(true)
      try {
        await post(
          { action: 'social-remove', provider },
          () => setMsg({ kind: 'ok', text: `${label} URL removed.` }),
        )
      } finally {
        setSaving(false)
      }
      return
    }
    const validationError = validateSocialUrl(provider, trimmed)
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setSaving(true)
    try {
      await post(
        { action: 'social-upsert', provider, url: trimmed },
        () => setMsg({ kind: 'ok', text: `${label} URL saved.` }),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded border border-sd-line-soft bg-sd-surface p-3">
      <label className="block">
        <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">
          {provider === 'github' ? <Github className="h-3.5 w-3.5" aria-hidden /> : <Linkedin className="h-3.5 w-3.5" aria-hidden />}
          {provider} URL {savedUrl ? '(public if Social links is enabled)' : ''}
        </span>
        <div className="flex gap-2">
          <input
            type="url"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              if (error) setError(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void save()
              }
            }}
            maxLength={200}
            placeholder={provider === 'github' ? 'https://github.com/you' : 'https://linkedin.com/in/you'}
            className="h-9 w-full min-w-0 rounded-md border border-sd-line-soft bg-sd-base px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
          />
          <Button
            type="button"
            variant="outline"
            className="h-9 shrink-0 px-3 text-[12px]"
            disabled={saving || !changed}
            onClick={() => void save()}
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
          {savedUrl ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 shrink-0 px-2.5 text-[11px] text-sd-sec-mid"
              disabled={saving}
              onClick={() => {
                setError(null)
                setSaving(true)
                void post(
                  { action: 'social-remove', provider },
                  () => setMsg({ kind: 'ok', text: `${label} URL removed.` }),
                ).finally(() => setSaving(false))
              }}
            >
              Remove
            </Button>
          ) : null}
        </div>
      </label>
      <p className="mt-1 font-mono text-[9.5px] text-sd-sec-dim">
        Requires an HTTPS URL on {provider}.com (e.g. {provider === 'github' ? 'https://github.com/you' : 'https://linkedin.com/in/you'}).
      </p>
      {error ? (
        <p role="alert" className="mt-1 text-[11px] text-sd-sevcrit">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function ConnectedAccounts({ profile, post, setMsg }: {
  profile: ProfileSlice
  post: (b: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => Promise<boolean>
  setMsg: (m: Msg) => void
}) {
  const s = profile.security
  const hasGoogle = s.providers.some((p) => p.provider === 'google')
  const hasApple = s.providers.some((p) => p.provider === 'apple')
  return (
    <Panel title="Connected accounts" right={<span className="font-mono text-[10px] text-sd-sec-mid">same account, any door</span>}>
      <ul className="space-y-2">
        <li className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface p-3 text-[12px]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-sd-sec-mid" aria-hidden />
            <div>
              <div className="font-semibold">Email + password</div>
              <div className="text-sd-sec-mid">{s.hasPassword ? 'active sign-in method' : 'not set — OAuth-only account'}</div>
            </div>
          </div>
        </li>
        {(['google', 'apple'] as const).map((p) => {
          const linked = p === 'google' ? hasGoogle : hasApple
          return (
            <li key={p} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface p-3 text-[12px]">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-sd-sec-mid" aria-hidden />
                <div>
                  <div className="font-semibold">Continue with {p === 'google' ? 'Google' : 'Apple'}</div>
                  <div className="text-sd-sec-mid">
                    {linked
                      ? `connected — ${s.providers.find((x) => x.provider === p)?.email ?? 'verified email'}`
                      : 'not connected — the login screen offers this door once the operator configures it'}
                  </div>
                </div>
              </div>
              {linked ? (
                <span className="rounded bg-sd-mint/15 px-1.5 font-mono text-[9.5px] uppercase text-sd-mint-text">linked</span>
              ) : (
                <span className="rounded bg-sd-line px-1.5 font-mono text-[9.5px] uppercase text-sd-sec-mid">off</span>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-[12px] text-sd-sec-mid">
        Provider sign-in buttons stay hidden until that provider is configured.
      </p>
      {/* social links (public profile extras) */}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {(['github', 'linkedin'] as const).map((p) => {
          const link = profile.social.find((x) => x.provider === p)
          return <SocialLinkRow key={p} provider={p} savedUrl={link?.url ?? ''} post={post} setMsg={setMsg} />
        })}
      </div>
    </Panel>
  )
}

/* ---------------- benchmark: privacy + public profile ---------------- */

const SECTION_LABELS: Record<PublicSection, string> = {
  identity: 'Identity header (name, member-since)',
  rank: 'Rank + XP',
  badges: 'Badges earned',
  skills: 'Skills matrix (verified mastery bars)',
  activity: 'Activity (12-week verified heatmap)',
  completions: 'Completed courses + exams',
  certificates: 'Platform certificates',
  extCerts: 'External certifications (self-reported)',
  social: 'Social links',
  streak: 'Streak (verified current & best)',
  recruiter: 'Recruiter summary',
}

const VERIFIED_SHOWCASE_SECTIONS = new Set<PublicSection>(['skills', 'activity', 'streak'])

function BenchmarkPanel({ profile, post }: { profile: ProfileSlice; post: (b: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => Promise<boolean> }) {
  const desk = useDeskDialog()
  const p = profile.privacy
  const [copied, setCopied] = useState(false)
  const publicUrl = p.publicSlug ? `${typeof window !== 'undefined' ? window.location.origin : ''}/p/${p.publicSlug}` : ''

  const toggleSharing = async (enabled: boolean) => {
    const j = await post({ action: 'sharing', enabled })
    return j
  }

  return (
    <Panel title="Public profile & privacy" right={<span className="font-mono text-[10px] text-sd-sec-mid">private by default</span>}>
      <div className="rounded border border-sd-line-soft bg-sd-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold">Shareable public profile</div>
            <p className="mt-0.5 max-w-xl text-[12px] text-sd-sec-mid">
              Off for every account by default. When you enable it, an opaque link shows ONLY the sections you switch on below — no email, no sessions, no weak topics. Search engines are told not to index it.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold">
            <input
              type="checkbox"
              checked={p.publicEnabled}
              onChange={(e) => void toggleSharing(e.target.checked)}
              className="h-6 w-6 accent-sd-cobalt-btn"
              aria-label="enable the public profile link"
            />
            {p.publicEnabled ? 'Status: Active' : 'Status: Off'}
          </label>
        </div>
        {p.publicEnabled && p.publicSlug ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-sd-base px-2 py-1.5 font-mono text-[11px]">{publicUrl}</code>
            <Button
              variant="outline"
              className="h-8"
              onClick={() => {
                void navigator.clipboard?.writeText(publicUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })
              }}
            >
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />} {copied ? 'copied' : 'copy link'}
            </Button>
            <Button variant="outline" className="h-8" onClick={() => void post({ action: 'sharing-regenerate' })}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden /> new link (ends old)
            </Button>
            <Button
              variant="outline"
              className="h-8"
              onClick={async () => {
                if (await desk.confirm({ title: 'End public profile link', message: 'End this public profile link now? Visitors will get 404 immediately.', confirmLabel: 'End link', tone: 'danger' })) {
                  void toggleSharing(false)
                }
              }}
            >
              End link
            </Button>
            <a href={`/p/${p.publicSlug}`} target="_blank" rel="noopener noreferrer" className="text-[12px] font-semibold text-sd-cobalt-text underline decoration-sd-cobalt/40 underline-offset-2 hover:decoration-sd-cobalt-deep">
              preview as a visitor
            </a>
          </div>
        ) : null}
      </div>

      {p.publicEnabled && PUBLIC_SECTIONS.every((k) => p.sections[k] === 0) ? (
        <p className="mt-3 rounded border border-sd-amber/40 bg-sd-amber/10 px-3 py-2 text-[12px]">
          Link is Active but no sections are shared, so visitors see an empty “An analyst” page. Switch on Identity header (and any progress sections) below.
        </p>
      ) : null}
      <p className="mt-2 text-[12px] text-sd-sec-mid">This is a read-only showcase, not a login or guest invite. It never signs a visitor in or gives access to your account. Guest access is separate and admin-generated.</p>
      <h3 className="mt-4 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">Sections a visitor could see</h3>
      <p className="mt-1 text-[11.5px] text-sd-sec-mid">
        Skills matrix, Activity, and Streak now export real verified server-derived data (domain mastery bars, 12-week UTC heatmap, and personal streak) to <code className="font-mono text-[11px]">/p/[slug]</code>.
      </p>
      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {PUBLIC_SECTIONS.map((key) => (
          <li key={key} className="flex items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface px-3 py-2 text-[12px]">
            <span className="flex flex-wrap items-center gap-1.5">
              <span>{SECTION_LABELS[key]}</span>
              {VERIFIED_SHOWCASE_SECTIONS.has(key) ? (
                <span className="rounded bg-sd-mint-wash px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-mint-text">live data</span>
              ) : null}
            </span>
            <label className="flex shrink-0 cursor-pointer items-center gap-1.5 font-mono text-[10px] uppercase">
              <input
                type="checkbox"
                checked={p.sections[key] === 1}
                disabled={!p.publicEnabled}
                onChange={(e) => void post({ action: 'privacy', sections: { [key]: e.target.checked ? 1 : 0 } })}
                className="h-5 w-5 disabled:opacity-40"
                aria-label={`make ${SECTION_LABELS[key]} public`}
              />
              {p.sections[key] === 1 ? 'public' : 'private'}
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-2 font-mono text-[9.5px] text-sd-sec-dim">
        disabling sharing (or regenerating the link) kills the old URL immediately — a visitor then gets 404, and no cached copy is served (no-store).
      </p>

      {/* external certifications — self-reported */}
      <ExternalCerts profile={profile} post={post} />
      {desk.dialog}
    </Panel>
  )
}

function ExternalCerts({ profile, post }: { profile: ProfileSlice; post: (b: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => Promise<boolean> }) {
  const [name, setName] = useState('')
  const [issuer, setIssuer] = useState('')
  const [obtainedAt, setObtainedAt] = useState('')
  const [verifyUrl, setVerifyUrl] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const todayIso = new Date().toISOString().slice(0, 10)

  const handleAdd = async () => {
    const trimmedName = name.trim()
    const trimmedIssuer = issuer.trim()
    const trimmedUrl = verifyUrl.trim()
    if (!trimmedName || !trimmedIssuer) return
    if (trimmedUrl && (trimmedUrl.length > 200 || !HTTPS_URL_RE.test(trimmedUrl))) {
      setFormError('Verification URL must be a valid https:// URL (max 200 characters).')
      return
    }
    if (obtainedAt && Date.parse(obtainedAt) > Date.now() + 86_400_000) {
      setFormError('The obtained date cannot be in the future.')
      return
    }
    setFormError(null)
    setAdding(true)
    try {
      const payload: Record<string, unknown> = {
        action: 'extcert-add',
        name: trimmedName,
        issuer: trimmedIssuer,
      }
      if (obtainedAt) payload.obtainedAt = obtainedAt
      if (trimmedUrl) payload.verifyUrl = trimmedUrl
      const ok = await post(payload)
      if (ok) {
        setName('')
        setIssuer('')
        setObtainedAt('')
        setVerifyUrl('')
      }
    } finally {
      setAdding(false)
    }
  }

  return (
    <>
      <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sec">External certifications <span className="font-mono text-[9.5px] font-normal text-sd-sec-dim">(self-reported — never counted toward rank or skills)</span></h3>
      {profile.extCerts.length ? (
        <ul className="mt-2 space-y-1.5">
          {profile.extCerts.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface px-3 py-2 text-[12px]">
              <div>
                <span className="font-semibold">{c.name}</span>
                <span className="text-sd-sec-mid"> — {c.issuer}, {fmtDate(c.obtainedAt)}</span>
                {c.verifyUrl ? <a href={c.verifyUrl} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold text-sd-cobalt-text underline underline-offset-2">verify</a> : null}
              </div>
              <Button variant="outline" className="h-7 px-2 text-[11px]" onClick={() => void post({ action: 'extcert-remove', id: c.id })}>remove</Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[12px] text-sd-sec-mid">none added — Security+, CySA+, SC-200 and similar outside credentials belong here, clearly separate from platform certificates</p>
      )}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Certification name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. CompTIA Security+" maxLength={80} className="h-9 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Issuer</span>
          <input value={issuer} onChange={(e) => setIssuer(e.target.value)} placeholder="e.g. CompTIA" maxLength={80} className="h-9 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Obtained date <span className="font-normal text-sd-sec-dim">(optional)</span></span>
          <input type="date" value={obtainedAt} max={todayIso} onChange={(e) => { setObtainedAt(e.target.value); if (formError) setFormError(null) }} className="h-9 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Verification URL <span className="font-normal text-sd-sec-dim">(optional, https://)</span></span>
          <input type="url" value={verifyUrl} onChange={(e) => { setVerifyUrl(e.target.value); if (formError) setFormError(null) }} placeholder="https://www.credly.com/badges/…" maxLength={200} className="h-9 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
        </label>
      </div>
      {formError ? (
        <p role="alert" className="mt-2 text-[11.5px] text-sd-sevcrit">{formError}</p>
      ) : null}
      <div className="mt-2">
        <Button
          variant="outline"
          disabled={adding || !name.trim() || !issuer.trim()}
          onClick={() => void handleAdd()}
        >
          {adding ? 'Adding…' : 'add'}
        </Button>
      </div>
    </>
  )
}

/* ---------------- danger zone ---------------- */

function DangerZone({ profile, post }: { profile: ProfileSlice; post: (b: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => Promise<boolean> }) {
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [armed, setArmed] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const isSoleAdmin = profile.identity.role === 'ADMIN'

  const handleExport = async () => {
    setExportError(null)
    setExporting(true)
    try {
      const r = await fetch('/api/soc/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'export' }),
        signal: AbortSignal.timeout(20000),
      })
      if (!r.ok) {
        const j = (await r.json().catch(() => null)) as { message?: string } | null
        setExportError(j?.message ?? `Data export failed (${r.status}).`)
        return
      }
      const blob = await r.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const disp = r.headers.get('content-disposition') ?? ''
      const match = /filename="?([^";]+)"?/i.exec(disp)
      a.download = match?.[1] || 'blueteamdeck-profile.json'
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      setExportError('Data export request failed — check your connection and retry.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <Panel title="Data export & account deletion" right={<span className="font-mono text-[10px] text-sd-sec-mid">your data, your call</span>}>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExport()}
          className="press flex min-h-9 items-center gap-1.5 rounded-md border border-sd-cobalt-deep/40 bg-sd-cobalt-deep/10 px-3 text-[12px] font-bold text-sd-cobalt-text hover:bg-sd-cobalt-deep/20 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden /> {exporting ? 'Preparing export…' : 'Download my data (JSON)'}
        </button>
        <span className="font-mono text-[9.5px] text-sd-sec-dim">profile, progress, attempts, certificates — generated server-side from your session, rate-limited, audit-logged. no secrets, no grading truth, no other user's data.</span>
      </div>
      {exportError ? (
        <p role="alert" className="mt-2 rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-3 py-1.5 text-[12px] text-sd-sevcrit">
          {exportError}
        </p>
      ) : null}

      <div className="mt-5 rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/5 p-4">
        <h3 className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sevcrit"><Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete account</h3>
        {isSoleAdmin ? (
          <p className="mt-2 text-[12px] text-sd-sevcrit">
            This is the sole admin account — it cannot be deleted. Transfer admin ownership in Administration first; a platform with zero admins is impossible by design.
          </p>
        ) : (
          <>
            <p className="mt-2 text-[12px] text-sd-sec-mid">
              Deletes your account, sessions, Academy progress, exam attempts, certificates and profile settings. Anonymised security-event rows stay in the audit trail. This cannot be undone.
            </p>
            {armed ? (
              <div className="mt-3 space-y-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Confirm with your password</span>
                  <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Type: DELETE MY ACCOUNT</span>
                  <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-base px-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
                </label>
                <div className="flex gap-2">
                  <Button
                    disabled={confirm.trim().toUpperCase() !== 'DELETE MY ACCOUNT' || !pw}
                    className="bg-sd-sevcrit-btn text-sd-on-sevcrit hover:bg-sd-sevcrit-btn-deep"
                    onClick={async () => {
                      const ok = await post({ action: 'delete', password: pw, confirm })
                      if (ok) window.location.href = '/'
                    }}
                  >
                    Delete permanently
                  </Button>
                  <Button variant="outline" onClick={() => { setArmed(false); setPw(''); setConfirm('') }}>Cancel</Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" className="mt-3 border-sd-sevcrit-btn/40 text-sd-sevcrit" onClick={() => setArmed(true)}>I understand — delete my account</Button>
            )}
          </>
        )}
      </div>
    </Panel>
  )
}
