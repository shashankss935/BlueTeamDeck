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

import type { ProfileSlice, PublicSection } from '@/lib/soc/profile-shared'
import { PUBLIC_SECTIONS } from '@/lib/soc/profile-shared'
import { clearAccountBrowserCache, profileBelongsToAccount, PERSONAL_SCOPE_LABEL, SHARED_FLOOR_LABEL } from '@/lib/soc/account-scope'

/* ---------------- types ---------------- */

type Msg = { kind: 'error' | 'ok'; text: string } | null

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) } catch { return iso }
}
const fmtDateTime = (iso: string | null | undefined) => {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) } catch { return iso }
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
      <IdentityHeader profile={profile} msg={msg} post={post} isGuest={!!user?.isGuest} />
      <WorkspaceProgress profile={profile} />
      <AcademyProgress profile={profile} />
      <AssignmentsPanel profile={profile} />
      <SecurityPanel profile={profile} post={post} setMsg={setMsg} reload={load} />
      <ConnectedAccounts profile={profile} post={post} />
      <BenchmarkPanel profile={profile} post={post} />
      <DangerZone profile={profile} post={post} />
      {msg ? (
        <p
          role={msg.kind === 'error' ? 'alert' : 'status'}
          className={`sticky bottom-3 z-10 mt-4 rounded border px-3 py-2 text-[12px] shadow-sm ${msg.kind === 'error' ? 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 text-sd-sevcrit' : 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text'}`}
        >
          {msg.text}
        </p>
      ) : null}
    </div>
  )
}

/* ---------------- identity header ---------------- */

function IdentityHeader({ profile, msg, post, isGuest = false }: { profile: ProfileSlice; msg: Msg; isGuest?: boolean; post: (b: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => Promise<boolean> }) {
  const u = profile.identity
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(u.displayName ?? '')
  const [initials, setInitials] = useState(u.avatar.initials)
  const [color, setColor] = useState(u.avatar.color)

  const save = async () => {
    const okName = await post({ action: 'rename', displayName: name })
    const okAvatar = await post({ action: 'avatar', initials, color })
    if (okName && okAvatar) setEditing(false)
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
            <Button onClick={() => void save()}>Save identity</Button>
          </div>
        </div>
      ) : null}

      {/* the emails verified-state: this auth system has no verification email flow;
          the honest state is a plain "verified at signup" for password accounts and
          "provider-verified" for OAuth links — shown in Connected accounts below */}
      {msg ? <p className="mt-3 text-[12px]" role={msg.kind === 'error' ? 'alert' : 'status'}>{msg.text}</p> : null}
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

  const changePw = async () => {
    const ok = await post({ action: 'change-password', current, next })
    if (ok) {
      setCurrent(''); setNext('')
      setMsg({ kind: 'ok', text: 'Password changed — other sessions were signed out.' })
      await reload()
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
                      onClick={() => void fetch('/api/soc/auth', {
                        method: 'POST', headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({ action: 'revoke-session', sessionId: sess.id }),
                      }).then(() => reload())}
                    >
                      revoke
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {s.sessions.length > 1 ? (
            <Button variant="outline" className="mt-2" onClick={() => void post({ action: 'revoke-other-sessions' })}>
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

function ConnectedAccounts({ profile, post }: { profile: ProfileSlice; post: (b: Record<string, unknown>, onOk?: (j: Record<string, unknown>) => void) => Promise<boolean> }) {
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
          return (
            <label key={p} className="block rounded border border-sd-line-soft bg-sd-surface p-3">
              <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">
                {p === 'github' ? <Github className="h-3.5 w-3.5" aria-hidden /> : <Linkedin className="h-3.5 w-3.5" aria-hidden />} {p} URL {link ? '(public if the social section is public)' : ''}
              </span>
              <div className="flex gap-2">
                <input
                  defaultValue={link?.url ?? ''}
                  placeholder={`https://${p}.com/you`}
                  onBlur={async (e) => {
                    const v = e.target.value.trim()
                    if (v === (link?.url ?? '')) return
                    if (!v) await post({ action: 'social-remove', provider: p })
                    else await post({ action: 'social-upsert', provider: p, url: v })
                  }}
                  className="h-9 w-full min-w-0 rounded-md border border-sd-line-soft bg-sd-base px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
                />
              </div>
            </label>
          )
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
  skills: 'Skills matrix',
  activity: 'Activity',
  completions: 'Completed courses + exams',
  certificates: 'Platform certificates',
  extCerts: 'External certifications (self-reported)',
  social: 'Social links',
  streak: 'Streak',
  recruiter: 'Recruiter summary',
}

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
      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {PUBLIC_SECTIONS.map((key) => (
          <li key={key} className="flex items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface px-3 py-2 text-[12px]">
            <span>{SECTION_LABELS[key]}</span>
            <label className="flex cursor-pointer items-center gap-1.5 font-mono text-[10px] uppercase">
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
      <div className="mt-2 flex flex-wrap gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="certification name" maxLength={80} className="h-9 min-w-[140px] flex-1 rounded-md border border-sd-line-soft bg-sd-base px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
        <input value={issuer} onChange={(e) => setIssuer(e.target.value)} placeholder="issuer" maxLength={80} className="h-9 min-w-[120px] flex-1 rounded-md border border-sd-line-soft bg-sd-base px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
        <Button
          variant="outline"
          disabled={!name.trim() || !issuer.trim()}
          onClick={async () => {
            const ok = await post({ action: 'extcert-add', name, issuer })
            if (ok) { setName(''); setIssuer('') }
          }}
        >
          add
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
  const isSoleAdmin = profile.identity.role === 'ADMIN'

  return (
    <Panel title="Data export & account deletion" right={<span className="font-mono text-[10px] text-sd-sec-mid">your data, your call</span>}>
      <div className="flex flex-wrap items-center gap-3">
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault()
            void fetch('/api/soc/profile', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ action: 'export' }),
            }).then(async (r) => {
              if (!r.ok) return
              const blob = await r.blob()
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = 'blueteamdeck-profile.json'
              a.click()
              URL.revokeObjectURL(url)
            })
          }}
          className="press flex min-h-9 items-center gap-1.5 rounded-md border border-sd-cobalt-deep/40 bg-sd-cobalt-deep/10 px-3 text-[12px] font-bold text-sd-cobalt-text hover:bg-sd-cobalt-deep/20"
        >
          <Download className="h-3.5 w-3.5" aria-hidden /> Download my data (JSON)
        </a>
        <span className="font-mono text-[9.5px] text-sd-sec-dim">profile, progress, attempts, certificates — generated server-side from your session, rate-limited, audit-logged. no secrets, no grading truth, no other user's data.</span>
      </div>

      <div className="mt-5 rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/5 p-4">
        <h3 className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-sd-sevcrit"><Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete account</h3>
        {isSoleAdmin ? (
          <p className="mt-2 text-[12px] text-sd-sevcrit">
            This is the sole admin account — it cannot be deleted. Promote another admin in Administration first; a platform with zero admins is impossible by design.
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
