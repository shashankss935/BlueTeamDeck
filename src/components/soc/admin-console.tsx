'use client'

// ============================================================
// src/components/soc/admin-console.tsx — v224 (ADMIN CONSOLE 8A)
//
// The sole-admin benchmark console, rendered inside the
// Administration module (one admin system, no fork):
//   • Learner drill-down — ANY learner's FULL profile record,
//     exactly the Profile page's own view, read-only + audit-logged
//   • Assignments — assign Academy course/lesson, exam, training,
//     hunt, cold case or alert set; due dates; overdue; completion
//     AUTO-DETECTED from graded rows (never a manual tick-box)
//   • Invites — single-use expiring links (role is ALWAYS learner;
//     no email service configured — the link is copyable, never
//     "sent" dishonestly)
//   • Engagement analytics — active day/week/month, logins, XP top,
//     inactive learners (canonical selectors, honest small-population
//     wording), per-course completion, exam pass rates
//   • System health — engine/db status, counts, env BY NAME ONLY
//   • People report — one printable per-learner report (print button)
//   • CSV export — learners table (no secrets, no ground truth)
// Every action is server-enforced admin; a learner never receives a
// byte from this surface (403/redirect server-side, not CSS-hidden).
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { useDeskDialog } from './confirm-dialog'
import { AiFleetPanel } from './ai-fleet-panel'
import { Panel } from './bits'
import { RangeMark } from './logo'
import { Button } from '@/components/ui/button'
import { csvRow } from '@/lib/soc/shared/csv'
import { downloadText } from '@/lib/soc/report-export'
import {
  Loader2, Users, ClipboardList, UserPlus, Activity, Server, FileText, Download,
  Copy, Check, XCircle, ChevronRight, Printer, Link2, MessageSquare, Braces,
} from 'lucide-react'

/* ---------------- types (mirror the API) ---------------- */

interface ConsoleUser {
  id: string; username: string; email: string | null; displayName: string | null
  role: string; disabled: boolean; createdAt: string; lastLoginAt: string | null
  activeSessions: number; xp: number; examAttempts: number
  publicProfile: { publicEnabled: boolean; publicSlug: string | null; status?: string; sharedSections?: number; updatedAt?: string | null }
}

interface ConsoleAssignment {
  id: string; learnerId: string | null; kind: string; refId: string; title: string
  note: string | null; dueAt: string | null; completedAt: string | null; cancelledAt: string | null
  createdAt: string; learnerName: string | null; autoDetectable: boolean
}

interface ConsoleInvite {
  id: string; email: string; expiresAt: string; consumedAt: string | null; createdAt: string
}

interface ConsoleGuestLink {
  id: string; label: string; note: string | null; maxUses: number; usedCount: number; usesLeft: number
  expiresAt: string; revokedAt: string | null; lastUsedAt: string | null; createdAt: string
  status?: string; connectedSessions?: number
  allowedModules?: string[] | null
  sessions?: Array<{ guestUserId: string; guestName: string; connectedAt: string; lastSeenAt: string; expiresAt: string }>
}

interface ConsoleFeedbackItem {
  id: string; source: string; guestLabel: string | null; module: string | null; rating: number | null
  tried: string | null; worked: string | null; confusing: string | null; bugs: string | null
  suggestions: string | null; contactEmail: string | null; status: string; createdAt: string
}

interface ConsoleAnalytics {
  counts: { users: number; admins: number; learners: number; disabled: number }
  active: { day: number; week: number; month: number; note: string }
  logins: { last24h: number; last7d: number; last30d: number }
  xpTop: Array<{ userId: string; name: string; xp: number }>
  inactiveLearners: Array<{ userId: string; name: string; lastActive: string | null }>
  perCourseCompletion: Array<{ code: string; title: string; enrolledProgress: number; complete: number }>
  examPassRates: Array<{ examId: string; title: string; attempts: number; passed: number }>
  population: { total: number; wording: string }
}

interface ConsoleSystem {
  engine: { reachable: boolean; note: string }
  db: { ok: boolean }
  env: Record<string, 'set' | 'unset'>
  counts: { users: number; examAttempts: number; certificates: number; assignments: number; invites: number; lessonsBank: number; examsBank: number }
}

interface LearnerRecord {
  identity: {
    id: string; username: string; email: string | null; displayName: string | null
    role: 'ADMIN' | 'LEARNER'; disabled: boolean; createdAt: string; lastLoginAt: string | null
    avatar: { initials: string; color: string }
  }
  academy: {
    xp: number
    level: { title: string; role: string; min: number; next?: { title: string; min: number } }
    lessonsDone: number; lessonsTotal: number
    perTrack: Array<{ code: string; title: string; lessonsDone: number; lessonsTotal: number; complete: boolean; modulesDone: number; modulesTotal: number }>
    examAttempts: Array<{ id: string; examId: string; mode: string; score: number | null; total: number | null; passed: boolean | null; scaledScore: number | null; startedAt: string; submittedAt: string | null }>
    bestPerExam: Array<{ examId: string; title: string; tier: string; bestScore: number | null; bestScaled: number | null; passed: boolean; attempts: number }>
    certificates: Array<{ id: string; examId: string; name: string; courseCode: string; score: number; scaledScore: number | null; issuedAt: string }>
    achievements: Array<{ id: string; title: string; desc: string; icon: string; xp: number; unlockedAt: string }>
  }
  privacy: { publicEnabled: boolean; publicSlug: string | null }
  assignments: Array<{ id: string; kind: string; refId: string; title: string; dueAt: string | null; completedAt: string | null; cancelledAt: boolean; createdAt: string }>
}

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) } catch { return iso }
}
const fmtDateTime = (iso: string | null | undefined) => {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) } catch { return iso }
}

interface PeopleReportData {
  generatedAt?: string
  identity?: {
    displayName?: string | null
    username?: string
    role?: string
    memberSince?: string | null
    lastLoginAt?: string | null
  }
  academy?: {
    xp?: number
    level?: { title?: string; role?: string; min?: number; next?: { title?: string; min?: number } }
    lessonsDone?: number
    lessonsTotal?: number
    perTrack?: Array<{ code: string; title: string; lessonsDone: number; lessonsTotal: number; complete: boolean; modulesDone?: number; modulesTotal?: number }>
    bestPerExam?: Array<{ examId: string; title: string; tier?: string; bestScore: number | null; bestScaled?: number | null; passed: boolean; attempts: number }>
    certificates?: Array<{ name: string; courseCode: string; score: number; issuedAt: string }>
    achievements?: Array<{ title: string; unlockedAt: string }>
  }
  assignments?: Array<{ id?: string; kind?: string; refId?: string; title?: string; dueAt?: string | null; completedAt?: string | null; cancelledAt?: boolean | string | null }>
  security?: { activeSessions?: number; providers?: string[]; passwordChangedAt?: string | null }
  note?: string
}

// Static CSS-variable map matching profile-view.tsx ring colors (avoids Tailwind dynamic class purge)
const AVATAR_COLOR_MAP: Record<string, { border: string; bg: string; text: string }> = {
  'sd-cobalt': { border: 'var(--color-sd-cobalt)', bg: 'color-mix(in srgb, var(--color-sd-cobalt) 15%, transparent)', text: 'var(--color-sd-cobalt)' },
  'sd-mint': { border: 'var(--color-sd-mint)', bg: 'color-mix(in srgb, var(--color-sd-mint) 15%, transparent)', text: 'var(--color-sd-mint)' },
  'sd-orange': { border: 'var(--color-sd-orange)', bg: 'color-mix(in srgb, var(--color-sd-orange) 15%, transparent)', text: 'var(--color-sd-orange)' },
  'sd-sevcrit': { border: 'var(--color-sd-sevcrit)', bg: 'color-mix(in srgb, var(--color-sd-sevcrit) 15%, transparent)', text: 'var(--color-sd-sevcrit)' },
  'sd-amber': { border: 'var(--color-sd-amber)', bg: 'color-mix(in srgb, var(--color-sd-amber) 15%, transparent)', text: 'var(--color-sd-amber)' },
  'sd-cobalt-deep': { border: 'var(--color-sd-cobalt-deep)', bg: 'color-mix(in srgb, var(--color-sd-cobalt-deep) 15%, transparent)', text: 'var(--color-sd-cobalt-deep)' },
}

function peopleReportCsv(report: PeopleReportData, fallbackLabel: string): string {
  const lines: string[] = [csvRow(['section', 'item', 'detail', 'metric', 'status', 'date'])]
  const ident = report.identity
  lines.push(csvRow([
    'identity',
    ident?.displayName ?? ident?.username ?? fallbackLabel,
    `username=${ident?.username ?? fallbackLabel}; role=${ident?.role ?? ''}`,
    `xp=${report.academy?.xp ?? 0}`,
    report.academy?.level?.role ?? report.academy?.level?.title ?? '',
    ident?.lastLoginAt ?? ident?.memberSince ?? '',
  ]))
  if (report.security) {
    lines.push(csvRow([
      'security',
      'sessions & auth',
      `providers=${(report.security.providers ?? []).join('|') || 'password'}`,
      `activeSessions=${report.security.activeSessions ?? 0}`,
      '',
      report.security.passwordChangedAt ?? '',
    ]))
  }
  for (const t of report.academy?.perTrack ?? []) {
    lines.push(csvRow([
      'course',
      `${t.code} — ${t.title}`,
      t.modulesTotal != null ? `modules ${t.modulesDone ?? 0}/${t.modulesTotal}` : '',
      `${t.lessonsDone}/${t.lessonsTotal} lessons`,
      t.complete ? 'complete' : 'in progress',
      '',
    ]))
  }
  for (const e of report.academy?.bestPerExam ?? []) {
    lines.push(csvRow([
      'exam',
      e.title,
      e.tier ?? e.examId,
      e.bestScore != null ? `${e.bestScore}${e.bestScaled != null ? ` (scaled ${e.bestScaled})` : ''}` : 'no score',
      e.passed ? 'passed' : e.attempts > 0 ? 'attempted' : 'none',
      `${e.attempts} attempt(s)`,
    ]))
  }
  for (const c of report.academy?.certificates ?? []) {
    lines.push(csvRow(['certificate', c.name, c.courseCode, String(c.score), 'issued', c.issuedAt]))
  }
  for (const a of report.assignments ?? []) {
    const status = a.cancelledAt ? 'cancelled' : a.completedAt ? 'completed' : 'open'
    lines.push(csvRow(['assignment', a.title ?? a.refId ?? '', a.kind ?? '', '', status, a.completedAt ?? a.dueAt ?? '']))
  }
  for (const ach of report.academy?.achievements ?? []) {
    lines.push(csvRow(['achievement', ach.title, '', '', 'unlocked', ach.unlockedAt]))
  }
  return lines.join('\n')
}

/* ---------------- the console ---------------- */

type Tab = 'learners' | 'assignments' | 'invites' | 'guest-links' | 'feedback' | 'analytics' | 'system'

export function AdminConsole() {
  const desk = useDeskDialog()
  const [tab, setTab] = useState<Tab>('learners')
  const [users, setUsers] = useState<ConsoleUser[] | null>(null)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [drill, setDrill] = useState<LearnerRecord | null>(null)
  const [assignments, setAssignments] = useState<ConsoleAssignment[] | null>(null)
  const [invites, setInvites] = useState<ConsoleInvite[] | null>(null)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [guestLinks, setGuestLinks] = useState<ConsoleGuestLink[] | null>(null)
  const [feedbackItems, setFeedbackItems] = useState<ConsoleFeedbackItem[] | null>(null)
  const [feedbackUnread, setFeedbackUnread] = useState(0)
  const [fixturesHidden, setFixturesHidden] = useState(0)
  const [analytics, setAnalytics] = useState<ConsoleAnalytics | null>(null)
  const [system, setSystem] = useState<ConsoleSystem | null>(null)
  const [peopleReport, setPeopleReport] = useState<PeopleReportData | null>(null)
  const [reportFor, setReportFor] = useState<string | null>(null)

  const api = useCallback(async (view: string, extra?: Record<string, string>) => {
    const p = new URLSearchParams({ view, ...(extra ?? {}) })
    const r = await fetch(`/api/soc/admin/console?${p}`, { cache: 'no-store', signal: AbortSignal.timeout(15000) })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  }, [])

  const post = useCallback(async (body: Record<string, unknown>) => {
    const r = await fetch('/api/soc/admin/console', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
    })
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
    return { ok: r.ok, status: r.status, j }
  }, [])

  const loadLearners = useCallback(async () => {
    setBusy(true); setMsg(null)
    try {
      const j = (await api('learners')) as { users?: ConsoleUser[]; fixturesHidden?: number }
      setUsers(j.users ?? [])
      setFixturesHidden(typeof j.fixturesHidden === 'number' ? j.fixturesHidden : 0)
    } catch (e) { setMsg(`learner list failed: ${String(e).slice(0, 100)}`) } finally { setBusy(false) }
  }, [api])

  const loadAssignments = useCallback(async () => {
    try {
      const j = (await api('assignments')) as { assignments?: ConsoleAssignment[] }
      setAssignments(j.assignments ?? [])
    } catch { setAssignments(null) }
  }, [api])

  const loadInvites = useCallback(async () => {
    try {
      const j = (await api('invites')) as { invites?: ConsoleInvite[] }
      setInvites(j.invites ?? [])
    } catch { setInvites(null) }
  }, [api])

  const loadGuestLinks = useCallback(async () => {
    try {
      const j = (await api('guest-links')) as { guestLinks?: ConsoleGuestLink[] }
      setGuestLinks(j.guestLinks ?? [])
    } catch { setGuestLinks(null) }
  }, [api])

  const loadFeedback = useCallback(async (filters?: { status?: string; source?: string }) => {
    try {
      const extra: Record<string, string> = {}
      if (filters?.status) extra.status = filters.status
      if (filters?.source) extra.source = filters.source
      const j = (await api('feedback', extra)) as { items?: ConsoleFeedbackItem[]; unread?: number }
      setFeedbackItems(j.items ?? [])
      setFeedbackUnread(j.unread ?? 0)
    } catch { setFeedbackItems(null) }
  }, [api])

  const loadAnalytics = useCallback(async () => {
    try {
      const j = (await api('analytics')) as { analytics?: ConsoleAnalytics }
      setAnalytics(j.analytics ?? null)
    } catch { setAnalytics(null) }
  }, [api])

  const loadSystem = useCallback(async () => {
    try {
      const j = (await api('system')) as { system?: ConsoleSystem }
      setSystem(j.system ?? null)
    } catch { setSystem(null) }
  }, [api])

  useEffect(() => {
    void loadLearners()
    void loadAssignments()
    void loadInvites()
    void loadFeedback()
  }, [loadLearners, loadAssignments, loadInvites, loadFeedback])

  useEffect(() => {
    if (tab === 'guest-links' && !guestLinks) void loadGuestLinks()
    if (tab === 'analytics' && !analytics) void loadAnalytics()
    if (tab === 'system' && !system) void loadSystem()
  }, [tab, guestLinks, analytics, system, loadGuestLinks, loadAnalytics, loadSystem])

  const openDrill = useCallback(async (u: ConsoleUser) => {
    setBusy(true); setDrill(null); setPeopleReport(null); setReportFor(null); setMsg(null)
    try {
      const j = (await api('learner', { id: u.id })) as { record?: LearnerRecord }
      setDrill(j.record ?? null)
    } catch (e) { setMsg(`drill-down failed: ${String(e).slice(0, 100)}`) } finally { setBusy(false) }
  }, [api])

  const openReport = useCallback(async (u: ConsoleUser) => {
    setBusy(true); setPeopleReport(null); setReportFor(u.username)
    try {
      const j = (await api('report', { id: u.id })) as { report?: PeopleReportData }
      setPeopleReport(j.report ?? null)
    } catch (e) { setMsg(`people report failed: ${String(e).slice(0, 100)}`) } finally { setBusy(false) }
  }, [api])

  const filtered = (users ?? []).filter((u) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return [u.username, u.email, u.displayName].some((v) => v?.toLowerCase().includes(q))
  })

  const TABS: Array<[Tab, string, typeof Users]> = [
    ['learners', 'Learners & drill-down', Users],
    ['assignments', 'Assignments', ClipboardList],
    ['invites', 'Invites', UserPlus],
    ['guest-links', 'Guest links', Link2],
    ['feedback', feedbackUnread > 0 ? `Feedback (${feedbackUnread})` : 'Feedback', MessageSquare],
    ['analytics', 'Analytics', Activity],
    ['system', 'System & health', Server],
  ]

  return (
    <Panel title="Admin console" right={<div className="flex items-center gap-2"><RangeMark className="h-5 w-5 text-sd-ink" /><code className="text-[10px] text-sd-sec-mid">sole-admin · audit-logged</code></div>} className="lg:col-span-2">
      {/* ---- drill-down modal ---- */}
      {drill ? <Drilldown record={drill} onClose={() => setDrill(null)} /> : null}

      {/* ---- people report ---- */}
      {peopleReport ? (
        <PeopleReportCard
          report={peopleReport}
          label={reportFor ?? peopleReport.identity?.username ?? 'learner'}
          onClose={() => setPeopleReport(null)}
        />
      ) : null}

      {/* ---- tabs ---- */}
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Admin console sections">
        {TABS.map(([id, label, Icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`press flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors ${tab === id ? 'border-sd-cobalt-deep/60 bg-sd-cobalt-deep/10 text-sd-cobalt-text' : 'border-sd-line-soft bg-sd-surface text-sd-sec-mid hover:text-sd-ink'}`}
          >
            <Icon className="h-3 w-3" aria-hidden /> {label}
          </button>
        ))}
      </div>

      {msg ? <p role="alert" className="mb-2 rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-3 py-2 text-[11px] text-sd-sevcrit">{msg}</p> : null}

      {/* ---- learners tab ---- */}
      {tab === 'learners' ? (
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="search name / email / username"
              aria-label="search learners"
              className="h-8 min-w-[180px] flex-1 rounded-md border border-sd-line-soft bg-sd-surface px-2.5 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
            />
            <Button size="sm" variant="outline" onClick={() => void loadLearners()} disabled={busy}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Users className="h-3.5 w-3.5" aria-hidden />} Reload
            </Button>
            <a
              href="/api/soc/admin/console?view=export-learners"
              className="press flex min-h-8 items-center gap-1.5 rounded-md border border-sd-line-soft bg-sd-surface px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid hover:text-sd-ink"
              data-testid="export-learners-csv"
            >
              <Download className="h-3 w-3" aria-hidden /> CSV
            </a>
          </div>
          {users === null ? (
            <p className="text-[12px] text-sd-sec-mid">loading accounts…</p>
          ) : filtered.length === 0 ? (
            <p className="text-[12px] text-sd-sec-mid">{query ? 'no accounts match the search' : 'no accounts yet'}</p>
          ) : (
            <div className="max-h-96 space-y-1.5 overflow-y-auto pr-1">
              {filtered.map((u) => (
                <div key={u.id} className="rounded-lg border border-sd-line bg-sd-surface/40 p-2" data-console-user={u.username}>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-bold text-sd-ink-2">{u.displayName ?? u.username}</span>
                    <span className="font-mono text-[9.5px] text-sd-sec-mid">{u.email ?? u.username}</span>
                    {u.role === 'ADMIN' ? <span className="rounded bg-sd-orange-btn/15 px-1 text-[9px] font-bold uppercase text-sd-orange-ink">admin</span> : null}
                    {u.disabled ? <span className="rounded bg-sd-sevcrit-btn/15 px-1 text-[9px] font-bold uppercase text-sd-sevcrit">disabled</span> : null}
                    <span className="rounded bg-sd-cobalt/10 px-1 text-[9px] font-bold uppercase text-sd-cobalt-text">public link {u.publicProfile?.status ?? (u.publicProfile?.publicEnabled ? 'Active' : 'Off')}{u.publicProfile?.publicEnabled ? ` · ${u.publicProfile.sharedSections ?? 0} sections shared` : ''}</span>
                    <span className="font-mono text-[9px] text-sd-sec-mid">{u.xp.toLocaleString()} XP · {u.examAttempts} attempts · {u.activeSessions} session{u.activeSessions === 1 ? '' : 's'}</span>
                    <span className="text-[9px] text-sd-sec-mid">joined {fmtDate(u.createdAt)} · last login {fmtDate(u.lastLoginAt)}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <button onClick={() => void openDrill(u)} className="flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text">
                      <ChevronRight className="h-2.5 w-2.5" aria-hidden /> Full record (read-only)
                    </button>
                    <button
                      onClick={async () => {
                        const res = await desk.prompt({
                          title: 'Assign work',
                          message: `Assign a module, lesson, or exam to ${u.username}.`,
                          confirmLabel: 'Create assignment',
                          fields: [
                            { key: 'kind', label: 'Kind (academy-lesson | academy-course | exam | training | hunt | coldcase | alert-set)', defaultValue: 'academy-lesson', required: true },
                            { key: 'refId', label: 'Target id / code (e.g. soc-101-intro, SOC-101, easy)', placeholder: 'soc-101-intro', required: true },
                            { key: 'title', label: 'Title the learner sees', placeholder: 'Complete SOC-101 intro', required: true },
                            { key: 'due', label: 'Due date (YYYY-MM-DD, optional)', placeholder: '2027-02-01' },
                          ],
                        })
                        if (!res) return
                        const { kind, refId, title, due } = res
                        const { ok, status, j } = await post({
                          action: 'assignment-create', kind, refId, title,
                          learnerId: u.id,
                          dueAt: due?.trim() ? new Date(due.trim()).toISOString() : null,
                        })
                        if (ok) { setMsg(`Assignment created for ${u.username}.`); await loadAssignments(); setTab('assignments') }
                        else setMsg(String(j.message ?? `assignment failed (HTTP ${status})`))
                      }}
                      className="flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
                    >
                      <ClipboardList className="h-2.5 w-2.5" aria-hidden /> Assign work
                    </button>
                    <button onClick={() => void openReport(u)} className="flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text">
                      <FileText className="h-2.5 w-2.5" aria-hidden /> People report
                    </button>
                    {u.publicProfile?.publicEnabled ? (
                      <button
                        onClick={async () => {
                          if (!(await desk.confirm({ title: 'End public profile link', message: `End the public profile link for "${u.username}"? The link dies immediately (404 for visitors). Audited.`, confirmLabel: 'End link', tone: 'danger' }))) return
                          const { ok, status } = await post({ action: 'public-disable', userId: u.id })
                          if (ok) { setMsg(`Public link for ${u.username} ended.`); await loadLearners() }
                          else setMsg(`force-disable failed (HTTP ${status})`)
                        }}
                        className="flex items-center gap-1 rounded border border-sd-sevcrit-btn/30 px-1.5 py-0.5 text-[9px] font-semibold text-sd-sevcrit hover:border-sd-sevcrit-btn/60"
                      >
                        <XCircle className="h-2.5 w-2.5" aria-hidden /> End public link
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-1.5 font-mono text-[9px] text-sd-sec-dim">
            the user-management actions (disable/enable, reset password, promote/demote, revoke sessions) live in the Learners &amp; sessions panel — one surface per concern, all audit-logged
          </p>
          {fixturesHidden > 0 ? (
            <p className="mt-1 font-mono text-[9px] text-sd-sec-dim" data-testid="fixtures-hidden-note">
              {fixturesHidden} test fixture account{fixturesHidden === 1 ? '' : 's'} (@example.test — the authed test harness, never a real operator) hidden from this list and the CSV export
            </p>
          ) : null}
        </div>
      ) : null}

      {/* ---- assignments tab ---- */}
      {tab === 'assignments' ? <AssignmentsTab assignments={assignments} reload={loadAssignments} post={post} setMsg={setMsg} /> : null}

      {/* ---- invites tab ---- */}
      {tab === 'invites' ? (
        <div>
          <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
            Single-use invite links, valid 14 days. The invite grants SIGNUP permission only — every invited account is a normal LEARNER (role is fixed server-side; admin bootstrap rules untouched). No email service is configured on this deployment, so the link is copyable, never claimed as sent.
          </p>
          <div className="mb-3 flex flex-wrap gap-2">
            <input
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="learner email"
              type="email"
              aria-label="invite email"
              className="h-8 min-w-[200px] flex-1 rounded-md border border-sd-line-soft bg-sd-surface px-2.5 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
            />
            <Button
              size="sm"
              disabled={!inviteEmail.includes('@') }
              onClick={async () => {
                const { ok, j } = await post({ action: 'invite-create', email: inviteEmail })
                if (ok) {
                  setInviteLink(String(j.url ?? ''))
                  setInviteEmail('')
                  await loadInvites()
                } else setMsg(String(j.message ?? 'invite failed'))
              }}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden /> Create invite link
            </Button>
          </div>
          {inviteLink ? (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-sd-mint/40 bg-sd-mint/5 p-2.5">
              <code className="min-w-0 flex-1 truncate font-mono text-[11px]">{typeof window !== 'undefined' ? window.location.origin : ''}{inviteLink}</code>
              <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}${inviteLink}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }) }}>
                {copied ? <Check className="h-3 w-3" aria-hidden /> : <Copy className="h-3 w-3" aria-hidden />} {copied ? 'copied' : 'copy'}
              </Button>
            </div>
          ) : null}
          {invites === null ? (
            <p className="text-[12px] text-sd-sec-mid">loading invites…</p>
          ) : invites.length === 0 ? (
            <p className="text-[12px] text-sd-sec-mid">no invites yet</p>
          ) : (
            <ul className="space-y-1.5">
              {invites.map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 text-[11px]">
                  <span className="font-mono text-[10px]">{inv.email}</span>
                  <span className="text-[9.5px] text-sd-sec-mid">
                    {inv.consumedAt ? `consumed ${fmtDateTime(inv.consumedAt)}` : new Date(inv.expiresAt).getTime() < Date.now() ? 'expired' : `expires ${fmtDate(inv.expiresAt)}`}
                  </span>
                  {!inv.consumedAt && new Date(inv.expiresAt).getTime() > Date.now() ? (
                    <button
                      onClick={async () => {
                        if (!(await desk.confirm({ title: 'Revoke invite', message: 'Revoke this invite? The link stops working immediately.', confirmLabel: 'Revoke', tone: 'danger' }))) return
                        await post({ action: 'invite-revoke', id: inv.id })
                        await loadInvites()
                      }}
                      className="rounded border border-sd-sevcrit-btn/30 px-1.5 py-0.5 text-[9px] font-semibold text-sd-sevcrit hover:border-sd-sevcrit-btn/60"
                    >
                      revoke
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {/* ---- guest links tab ---- */}
      {tab === 'guest-links' ? <GuestLinksTab links={guestLinks} reload={loadGuestLinks} post={post} setMsg={setMsg} /> : null}

      {/* ---- feedback inbox tab ---- */}
      {tab === 'feedback' ? <FeedbackTab items={feedbackItems} unread={feedbackUnread} reload={loadFeedback} post={post} setMsg={setMsg} /> : null}

      {/* ---- analytics tab ---- */}
      {tab === 'analytics' ? (
        analytics === null ? (
          <p className="text-[12px] text-sd-sec-mid"><Loader2 className="mr-1 inline h-3 w-3 animate-spin" aria-hidden /> loading analytics…</p>
        ) : (
          <div className="space-y-4">
            <p className="text-[11px] text-sd-sec-mid">{analytics.population.wording}</p>
            <div className="grid gap-2 sm:grid-cols-4">
              <Stat label="accounts" value={String(analytics.counts.users)} sub={`${analytics.counts.learners} learner · ${analytics.counts.admins} admin · ${analytics.counts.disabled} disabled`} />
              <Stat label="active today" value={String(analytics.active.day)} sub="session seen in 24h" />
              <Stat label="active this week" value={String(analytics.active.week)} sub="7-day window" />
              <Stat label="active this month" value={String(analytics.active.month)} sub="30-day window" />
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Stat label="logins 24h" value={String(analytics.logins.last24h)} sub={`7d ${analytics.logins.last7d} · 30d ${analytics.logins.last30d}`} />
              <Stat label="top XP" value={analytics.xpTop[0] ? `${analytics.xpTop[0].xp}` : '—'} sub={analytics.xpTop[0]?.name ?? 'no graded work yet'} />
              <Stat label="measurement" value="sessions" sub={analytics.active.note} />
            </div>
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-sd-sec">Per-course completion (certificates issued)</h4>
              <ul className="mt-1.5 grid gap-1 sm:grid-cols-2">
                {analytics.perCourseCompletion.map((c) => (
                  <li key={c.code} className="flex items-center justify-between rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 text-[11px]">
                    <span><span className="font-mono text-[9px] text-sd-sec-mid">{c.code}</span> {c.title}</span>
                    <span className="font-mono text-[10px]">{c.complete}/{c.enrolledProgress} complete</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-sd-sec">Exam pass rates (submitted attempts)</h4>
              <ul className="mt-1.5 grid gap-1 sm:grid-cols-2">
                {analytics.examPassRates.map((e) => (
                  <li key={e.examId} className="flex items-center justify-between rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 text-[11px]">
                    <span>{e.title}</span>
                    <span className="font-mono text-[10px]">{e.passed}/{e.attempts} passed{e.attempts === 0 ? ' (no attempts yet)' : ''}</span>
                  </li>
                ))}
              </ul>
            </div>
            {analytics.inactiveLearners.length ? (
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-sd-sec">Least recently active learners</h4>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {analytics.inactiveLearners.slice(0, 8).map((l) => (
                    <li key={l.userId} className="rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px]">
                      {l.name} — {l.lastActive ? `last seen ${fmtDate(l.lastActive)}` : 'never signed in'}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )
      ) : null}

      {/* ---- system tab ---- */}
      {tab === 'system' ? (
        system === null ? (
          <p className="text-[12px] text-sd-sec-mid"><Loader2 className="mr-1 inline h-3 w-3 animate-spin" aria-hidden /> probing system…</p>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-3">
              <Stat label="engine" value={system.engine.reachable ? 'reachable' : 'unreachable'} sub={system.engine.reachable ? ':3004 /metrics answered' : 'the detection engine did not answer its probe'} tone={system.engine.reachable ? 'ok' : 'warn'} />
              <Stat label="database" value={system.db.ok ? 'ok' : 'error'} sub="the platform reads + writes through Prisma" tone={system.db.ok ? 'ok' : 'warn'} />
              <Stat label="store counts" value={String(system.counts.users)} sub={`${system.counts.examAttempts} attempts · ${system.counts.certificates} certs · ${system.counts.assignments} assignments · ${system.counts.invites} invites`} />
            </div>
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-sd-sec">Environment configuration <span className="font-mono text-[9px] font-normal text-sd-sec-dim">by name only — values are never shown, logged or exported</span></h4>
              <ul className="mt-1.5 grid gap-1 sm:grid-cols-2">
                {Object.entries(system.env).map(([name, state]) => (
                  <li key={name} className="flex items-center justify-between rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 font-mono text-[10.5px]">
                    <code>{name}</code>
                    <span className={state === 'set' ? 'font-bold text-sd-mint-text' : 'text-sd-sec-mid'}>{state === 'set' ? 'configured' : 'not configured'}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[10px] text-sd-sec-mid">
                Google sign-in lights up when GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET are set; Apple needs its four values. ADMIN_EMAIL is the one-time sole-admin bootstrap claim (promoted only via verified OAuth sign-in, or password signup if ADMIN_ALLOW_PASSWORD_BOOTSTRAP=1 is temporarily set). Set them in your deploy platform&apos;s environment and redeploy — the login screen updates itself, honestly.
              </p>
            </div>
            <AiFleetPanel />
            <p className="font-mono text-[9px] text-sd-sec-dim">runtime-error summaries and the audit ledger live in the panels below / the admin ledger surface — the counts here come from the same canonical rows.</p>
          </div>
        )
      ) : null}
      {desk.dialog}
    </Panel>
  )
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: 'ok' | 'warn' }) {
  return (
    <div className="rounded-lg border border-sd-line-soft bg-sd-surface p-2.5">
      <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-sd-sec-dim">{label}</div>
      <div className={`mt-0.5 text-lg font-extrabold ${tone === 'ok' ? 'text-sd-mint-text' : tone === 'warn' ? 'text-sd-sevcrit' : ''}`}>{value}</div>
      <div className="text-[9.5px] leading-snug text-sd-sec-mid">{sub}</div>
    </div>
  )
}

/* ---------------- assignments tab (inline sub-form) ---------------- */

function AssignmentsTab({ assignments, reload, post, setMsg }: {
  assignments: ConsoleAssignment[] | null
  reload: () => Promise<void>
  post: (b: Record<string, unknown>) => Promise<{ ok: boolean; status: number; j: Record<string, unknown> }>
  setMsg: (m: string | null) => void
}) {
  const desk = useDeskDialog()
  const [kind, setKind] = useState('academy-lesson')
  const [refId, setRefId] = useState('')
  const [title, setTitle] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [creating, setCreating] = useState(false)

  const KIND_OPTIONS: Array<[string, string]> = [
    ['academy-lesson', 'Academy lesson (id, e.g. soc-101-intro)'],
    ['academy-course', 'Academy course (code, e.g. SOC-101)'],
    ['exam', 'Certification exam (id, e.g. easy)'],
    ['training', 'Training Lab scenario (scenarioKey)'],
    ['hunt', 'Threat Hunt (hypothesis id)'],
    ['coldcase', 'Cold Case (case id)'],
    ['alert-set', 'Alert set (queue seed id)'],
  ]

  const now = Date.now()

  return (
    <div>
      <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
        Assign work with a due date. Completion is AUTO-DETECTED from real graded rows (lesson completed, course finished, exam passed) — there is no manual tick-box. Hunt / cold-case / alert-set assignments are visible to the learner but cannot be auto-detected per-user on the shared floor (stated honestly as such).
      </p>
      <div className="mb-3 grid gap-2 rounded-lg border border-sd-line-soft bg-sd-surface p-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Kind</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11.5px]">
            {KIND_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Target id / code</span>
          <input value={refId} onChange={(e) => setRefId(e.target.value)} placeholder="e.g. soc-101-intro" className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11.5px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Title the learner sees</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Kick off SOC-101" maxLength={140} className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11.5px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Due date (optional)</span>
          <input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11.5px] [color-scheme:light_dark]" />
        </label>
        <div className="sm:col-span-2">
          <Button
            size="sm"
            disabled={creating || !refId.trim() || !title.trim()}
            onClick={async () => {
              setCreating(true); setMsg(null)
              const { ok, status, j } = await post({
                action: 'assignment-create', kind, refId: refId.trim(), title: title.trim(),
                dueAt: dueAt ? new Date(dueAt).toISOString() : null,
              })
              if (ok) { setRefId(''); setTitle(''); setDueAt(''); await reload(); setMsg('Assignment created for ALL learners (broadcast).') }
              else setMsg(String(j.message ?? `assignment failed (HTTP ${status})`))
              setCreating(false)
            }}
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden /> Assign to all learners
          </Button>
          <span className="ml-2 font-mono text-[9px] text-sd-sec-dim">this form broadcasts to ALL learners — per-learner assignment: “Assign work” on a learner&apos;s row</span>
        </div>
      </div>
      {assignments === null ? (
        <p className="text-[12px] text-sd-sec-mid">loading assignments…</p>
      ) : assignments.length === 0 ? (
        <p className="text-[12px] text-sd-sec-mid">no assignments yet</p>
      ) : (
        <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
          {assignments.map((a) => {
            const overdue = !a.completedAt && !a.cancelledAt && a.dueAt && new Date(a.dueAt).getTime() < now
            return (
              <li key={a.id} className={`rounded border p-2 text-[11px] ${a.cancelledAt ? 'border-sd-line-soft bg-sd-surface/40 opacity-60' : overdue ? 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/5' : 'border-sd-line-soft bg-sd-surface'}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{a.title}</span>
                  <span className="rounded bg-sd-cobalt/10 px-1.5 font-mono text-[9px] uppercase text-sd-cobalt-text">{a.kind}</span>
                  <span className="font-mono text-[9px] text-sd-sec-mid">{a.learnerName ?? 'All learners'}</span>
                  {a.dueAt ? <span className={`font-mono text-[9.5px] ${overdue ? 'text-sd-sevcrit' : 'text-sd-sec-mid'}`}>due {fmtDate(a.dueAt)}{overdue ? ' — OVERDUE' : ''}</span> : null}
                  {a.completedAt ? <span className="font-mono text-[9.5px] text-sd-mint-text">completed {fmtDate(a.completedAt)}{a.autoDetectable ? ' (auto-detected)' : ''}</span> : null}
                  {a.cancelledAt ? <span className="font-mono text-[9.5px] text-sd-sec-mid">cancelled</span> : null}
                  {!a.autoDetectable && !a.completedAt ? <span className="font-mono text-[9px] text-sd-sec-dim">completion not auto-detectable (shared floor)</span> : null}
                </div>
                {!a.cancelledAt && !a.completedAt ? (
                  <button
                    onClick={async () => {
                      if (!(await desk.confirm({ title: 'Cancel assignment', message: `Cancel the assignment "${a.title}"? The learner stops seeing it.`, confirmLabel: 'Cancel assignment', tone: 'danger' }))) return
                      await post({ action: 'assignment-cancel', id: a.id })
                      await reload()
                    }}
                    className="mt-1 rounded border border-sd-sevcrit-btn/30 px-1.5 py-0.5 text-[9px] font-semibold text-sd-sevcrit hover:border-sd-sevcrit-btn/60"
                  >
                    cancel assignment
                  </button>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
      {desk.dialog}
    </div>
  )
}

/* ---------------- people report card (formatted, printable, CSV + raw JSON) ---------------- */

function PeopleReportCard({ report, label, onClose }: { report: PeopleReportData; label: string; onClose: () => void }) {
  const [showRaw, setShowRaw] = useState(false)
  const ident = report.identity
  const acad = report.academy
  const sec = report.security
  const tracks = acad?.perTrack ?? []
  const exams = acad?.bestPerExam ?? []
  const certs = acad?.certificates ?? []
  const assignments = report.assignments ?? []
  const achievements = acad?.achievements ?? []
  const safeSlug = label.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase() || 'learner'

  return (
    <div className="mb-4 rounded-lg border border-sd-cobalt/40 bg-sd-cobalt/5 p-3.5" data-testid="people-report">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line-soft pb-2.5">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-sd-cobalt-text">
            People report — {ident?.displayName ?? ident?.username ?? label}
          </div>
          <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">
            generated {fmtDateTime(report.generatedAt)} · @{ident?.username ?? label} · {ident?.role ?? 'LEARNER'}
          </div>
        </div>
        <div className="no-print flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => downloadText(`people-report-${safeSlug}.csv`, peopleReportCsv(report, label), 'text/csv;charset=utf-8')}
            title="Export report rows as formula-safe CSV"
          >
            <Download className="h-3 w-3" aria-hidden /> CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-3 w-3" aria-hidden /> Print
          </Button>
          <Button size="sm" variant="outline" aria-expanded={showRaw} onClick={() => setShowRaw((v) => !v)}>
            <Braces className="h-3 w-3" aria-hidden /> {showRaw ? 'Hide JSON' : 'Raw JSON'}
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="mt-3 grid gap-2 sm:grid-cols-4">
        <Stat label="XP · level" value={String(acad?.xp ?? 0)} sub={acad?.level?.role ?? acad?.level?.title ?? '—'} />
        <Stat label="lessons" value={`${acad?.lessonsDone ?? 0}/${acad?.lessonsTotal ?? 0}`} sub="completed across tracks" />
        <Stat label="certificates" value={String(certs.length)} sub={certs.length ? certs.map((c) => c.courseCode).join(', ') : 'none issued'} />
        <Stat label="sessions" value={String(sec?.activeSessions ?? 0)} sub={`providers: ${sec?.providers?.length ? sec.providers.join(', ') : 'password'}`} />
      </div>

      {/* Identity & Security metadata */}
      <dl className="mt-3 grid gap-x-4 gap-y-1 rounded border border-sd-line-soft bg-sd-surface/60 px-3 py-2 text-[11px] sm:grid-cols-3">
        <div><dt className="font-mono text-[9px] uppercase text-sd-sec-dim">Member since</dt><dd>{fmtDate(ident?.memberSince)}</dd></div>
        <div><dt className="font-mono text-[9px] uppercase text-sd-sec-dim">Last sign-in</dt><dd>{fmtDateTime(ident?.lastLoginAt)}</dd></div>
        <div><dt className="font-mono text-[9px] uppercase text-sd-sec-dim">Password changed</dt><dd>{fmtDateTime(sec?.passwordChangedAt)}</dd></div>
      </dl>

      {/* Course progress table */}
      {tracks.length > 0 ? (
        <div className="mt-3">
          <h4 className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec">Course progress</h4>
          <div className="overflow-x-auto rounded border border-sd-line-soft bg-sd-surface">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-sd-line-soft bg-sd-base/60 font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">
                  <th className="px-2.5 py-1.5">Code</th>
                  <th className="px-2.5 py-1.5">Course</th>
                  <th className="px-2.5 py-1.5">Lessons</th>
                  <th className="px-2.5 py-1.5">Modules</th>
                  <th className="px-2.5 py-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {tracks.map((t) => (
                  <tr key={t.code} className="border-b border-sd-line-soft/60 last:border-0">
                    <td className="px-2.5 py-1.5 font-mono text-[10px] text-sd-sec-mid">{t.code}</td>
                    <td className="px-2.5 py-1.5 font-medium text-sd-ink-2">{t.title}</td>
                    <td className="px-2.5 py-1.5 font-mono tabular-nums">{t.lessonsDone}/{t.lessonsTotal}</td>
                    <td className="px-2.5 py-1.5 font-mono tabular-nums">{t.modulesTotal != null ? `${t.modulesDone ?? 0}/${t.modulesTotal}` : '—'}</td>
                    <td className="px-2.5 py-1.5">
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${t.complete ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-cobalt/10 text-sd-cobalt-text'}`}>
                        {t.complete ? 'complete' : 'in progress'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Exam performance table */}
      {exams.length > 0 ? (
        <div className="mt-3">
          <h4 className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec">Exam performance (best)</h4>
          <div className="overflow-x-auto rounded border border-sd-line-soft bg-sd-surface">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-sd-line-soft bg-sd-base/60 font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">
                  <th className="px-2.5 py-1.5">Exam</th>
                  <th className="px-2.5 py-1.5">Tier</th>
                  <th className="px-2.5 py-1.5">Attempts</th>
                  <th className="px-2.5 py-1.5">Best score</th>
                  <th className="px-2.5 py-1.5">Scaled</th>
                  <th className="px-2.5 py-1.5">Result</th>
                </tr>
              </thead>
              <tbody>
                {exams.map((e) => (
                  <tr key={e.examId} className="border-b border-sd-line-soft/60 last:border-0">
                    <td className="px-2.5 py-1.5 font-medium text-sd-ink-2">{e.title}</td>
                    <td className="px-2.5 py-1.5 font-mono text-[10px] text-sd-sec-mid">{e.tier ?? '—'}</td>
                    <td className="px-2.5 py-1.5 font-mono tabular-nums">{e.attempts}</td>
                    <td className="px-2.5 py-1.5 font-mono tabular-nums">{e.bestScore != null ? e.bestScore : '—'}</td>
                    <td className="px-2.5 py-1.5 font-mono tabular-nums">{e.bestScaled != null ? e.bestScaled : '—'}</td>
                    <td className="px-2.5 py-1.5">
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${e.passed ? 'bg-sd-mint/15 text-sd-mint-text' : e.attempts > 0 ? 'bg-sd-orange-btn/15 text-sd-orange-ink' : 'bg-sd-base text-sd-sec-mid'}`}>
                        {e.passed ? 'passed' : e.attempts > 0 ? 'attempted' : 'none'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Certificates & Assignments */}
      {certs.length > 0 ? (
        <div className="mt-3">
          <h4 className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec">Certificates issued</h4>
          <div className="overflow-x-auto rounded border border-sd-line-soft bg-sd-surface">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-sd-line-soft bg-sd-base/60 font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">
                  <th className="px-2.5 py-1.5">Course</th>
                  <th className="px-2.5 py-1.5">Certificate</th>
                  <th className="px-2.5 py-1.5">Score</th>
                  <th className="px-2.5 py-1.5">Issued</th>
                </tr>
              </thead>
              <tbody>
                {certs.map((c, idx) => (
                  <tr key={`${c.courseCode}-${idx}`} className="border-b border-sd-line-soft/60 last:border-0">
                    <td className="px-2.5 py-1.5 font-mono text-[10px] text-sd-sec-mid">{c.courseCode}</td>
                    <td className="px-2.5 py-1.5 font-medium text-sd-ink-2">{c.name}</td>
                    <td className="px-2.5 py-1.5 font-mono tabular-nums">{c.score}</td>
                    <td className="px-2.5 py-1.5 text-[10.5px] text-sd-sec-mid">{fmtDate(c.issuedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {assignments.length > 0 ? (
        <div className="mt-3">
          <h4 className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec">Assignments</h4>
          <div className="overflow-x-auto rounded border border-sd-line-soft bg-sd-surface">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-sd-line-soft bg-sd-base/60 font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">
                  <th className="px-2.5 py-1.5">Title</th>
                  <th className="px-2.5 py-1.5">Kind</th>
                  <th className="px-2.5 py-1.5">Due</th>
                  <th className="px-2.5 py-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a, idx) => {
                  const status = a.cancelledAt ? 'cancelled' : a.completedAt ? 'completed' : 'open'
                  return (
                    <tr key={a.id ?? idx} className="border-b border-sd-line-soft/60 last:border-0">
                      <td className="px-2.5 py-1.5 font-medium text-sd-ink-2">{a.title ?? a.refId ?? '—'}</td>
                      <td className="px-2.5 py-1.5 font-mono text-[10px] text-sd-sec-mid">{a.kind ?? '—'}</td>
                      <td className="px-2.5 py-1.5 text-[10.5px] text-sd-sec-mid">{fmtDate(a.dueAt)}</td>
                      <td className="px-2.5 py-1.5 font-mono text-[9.5px] uppercase">{status}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {achievements.length > 0 ? (
        <div className="mt-3">
          <h4 className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec">Achievements ({achievements.length})</h4>
          <div className="flex flex-wrap gap-1.5">
            {achievements.map((ach, idx) => (
              <span key={`${ach.title}-${idx}`} className="rounded border border-sd-line-soft bg-sd-surface px-2 py-0.5 text-[10px] text-sd-ink-2">
                {ach.title} <span className="font-mono text-[9px] text-sd-sec-dim">· {fmtDate(ach.unlockedAt)}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {showRaw ? (
        <pre className="mt-3 max-h-72 overflow-auto rounded border border-sd-line-soft bg-sd-base/60 p-3 font-mono text-[10.5px] leading-relaxed text-sd-sec">
          {JSON.stringify(report, null, 2)}
        </pre>
      ) : null}

      <p className="mt-2.5 font-mono text-[9px] text-sd-sec-dim">
        {report.note ?? "read-only, generated from the same canonical slice as the learner's own Profile — no secrets, no grading ground truth"}
      </p>
    </div>
  )
}

/* ---------------- drill-down modal ---------------- */

function Drilldown({ record, onClose }: { record: LearnerRecord; onClose: () => void }) {
  const id = record.identity
  const a = record.academy
  const avatarStyle = AVATAR_COLOR_MAP[id.avatar.color] ?? AVATAR_COLOR_MAP['sd-cobalt']!
  return (
    <div className="mb-4 rounded-lg border border-sd-cobalt/50 bg-sd-cobalt/5 p-3" data-testid="learner-drilldown" role="dialog" aria-label={`Full record for ${id.username}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-[12px] font-extrabold"
            style={{ borderColor: avatarStyle.border, backgroundColor: avatarStyle.bg, color: avatarStyle.text }}
            aria-hidden
          >
            {id.avatar.initials}
          </span>
          <div>
            <div className="flex items-center gap-1.5 text-[13px] font-bold">
              {id.displayName ?? id.username}
              {id.role === 'ADMIN' ? <span className="rounded bg-sd-orange-btn/15 px-1 font-mono text-[9px] uppercase text-sd-orange-ink">admin</span> : null}
              {id.disabled ? <span className="rounded bg-sd-sevcrit-btn/15 px-1 font-mono text-[9px] uppercase text-sd-sevcrit">disabled</span> : null}
            </div>
            <div className="font-mono text-[9px] text-sd-sec-mid">{id.email ?? id.username} · joined {fmtDate(id.createdAt)} · last login {fmtDateTime(id.lastLoginAt)}</div>
          </div>
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <Stat label="XP · level" value={`${a.xp}`} sub={a.level.role} />
        <Stat label="lessons" value={`${a.lessonsDone}/${a.lessonsTotal}`} sub="completed across all courses" />
        <Stat label="certificates" value={String(a.certificates.length)} sub={a.certificates.length ? a.certificates.map((c) => c.courseCode).join(', ') : 'none yet'} />
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div>
          <h4 className="text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec">Per-course</h4>
          <ul className="mt-1 space-y-0.5 text-[10.5px]">
            {a.perTrack.map((t) => (
              <li key={t.code} className="flex justify-between gap-2">
                <span><span className="font-mono text-[8.5px] text-sd-sec-mid">{t.code}</span> {t.title}</span>
                <span className="font-mono">{t.lessonsDone}/{t.lessonsTotal}{t.complete ? ' ✓' : ''}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec">Exams (best)</h4>
          <ul className="mt-1 space-y-0.5 text-[10.5px]">
            {a.bestPerExam.map((e) => (
              <li key={e.examId} className="flex justify-between gap-2">
                <span>{e.title}</span>
                <span className="font-mono">{e.bestScore ?? '—'}{e.passed ? ' · passed' : e.attempts ? '' : ' · none'}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-2 font-mono text-[9px] text-sd-sec-dim">
        read-only full record — identical data to the learner&apos;s own Profile page; this view is audit-logged. Floor work (triage/incidents/hunts) is shared simulation, not per-user.
      </p>
    </div>
  )
}

/* ---------------- guest links tab (v230 admin-only shareable links) ---------------- */

function GuestLinksTab({ links, reload, post, setMsg }: {
  links: ConsoleGuestLink[] | null
  reload: () => Promise<void>
  post: (b: Record<string, unknown>) => Promise<{ ok: boolean; status: number; j: Record<string, unknown> }>
  setMsg: (m: string | null) => void
}) {
  const desk = useDeskDialog()
  const [label, setLabel] = useState('')
  const [note, setNote] = useState('')
  const [maxUses, setMaxUses] = useState('1')
  const [expiresHours, setExpiresHours] = useState('168')
  const [limitModules, setLimitModules] = useState('')
  const [creating, setCreating] = useState(false)
  const [createdUrl, setCreatedUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const now = Date.now()

  return (
    <div>
      <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
        Guest profile links are separate from public profile links. Each guest gets full learner-level access to check all modules/features as an isolated temporary Guest profile/session (never admin; no admin console, certificates, export or public profile), 7-day default expiry, limited uses. End link disconnects connected guest browsers immediately. Leave “Limit modules” empty for full access — name modules only to restrict a specific link.
      </p>
      <div className="mb-3 grid gap-2 rounded-lg border border-sd-line-soft bg-sd-surface p-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Label (required)</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Hiring panel demo" maxLength={80} className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11.5px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Note (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal reminder" maxLength={400} className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11.5px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Max uses (1–100)</span>
          <input type="number" min={1} max={100} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11.5px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Expires in hours (168 = 7d)</span>
          <input type="number" min={1} max={720} value={expiresHours} onChange={(e) => setExpiresHours(e.target.value)} className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11.5px]" />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">Limit modules (optional — empty = ALL modules)</span>
          <input value={limitModules} onChange={(e) => setLimitModules(e.target.value)} placeholder="e.g. academy, triage, training — from: dashboard, triage, incidents, network, intel, vulns, playbooks, terminal, academy, career, training, detections, sigma, frameworks, aar, hunt, mail, coldcase, interview" maxLength={300} className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11.5px]" />
          <span className="mt-1 block text-[9.5px] text-sd-sec-dim">Server-enforced per request: module APIs and module actions outside the limit answer 403 for guests on this link. Unknown ids are ignored.</span>
        </label>
        <div className="sm:col-span-2">
          <Button
            size="sm"
            disabled={creating || !label.trim()}
            onClick={async () => {
              setCreating(true); setMsg(null); setCreatedUrl(null)
              const { ok, status, j } = await post({
                action: 'guest-link-create',
                label: label.trim(),
                note: note.trim() || null,
                maxUses: Number(maxUses) || 1,
                expiresInHours: Number(expiresHours) || 168,
                allowedModules: limitModules.trim() ? limitModules.split(',').map((s) => s.trim()).filter(Boolean) : null,
              })
              if (ok) {
                setCreatedUrl(String(j.url ?? ''))
                setLabel(''); setNote(''); setLimitModules('')
                await reload()
              } else {
                setMsg(String(j.message ?? `guest link failed (HTTP ${status})`))
              }
              setCreating(false)
            }}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden /> Generate guest link
          </Button>
        </div>
      </div>

      {createdUrl ? (
        <div className="mb-3 rounded-lg border border-sd-mint/40 bg-sd-mint/5 p-2.5">
          <div className="mb-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-sd-mint-text">Copy now — shown once (hashed at rest)</div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate font-mono text-[11px]">{typeof window !== 'undefined' ? window.location.origin : ''}{createdUrl}</code>
            <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}${createdUrl}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }) }}>
              {copied ? <Check className="h-3 w-3" aria-hidden /> : <Copy className="h-3 w-3" aria-hidden />} {copied ? 'copied' : 'copy'}
            </Button>
          </div>
        </div>
      ) : null}

      {links === null ? (
        <p className="text-[12px] text-sd-sec-mid">loading guest links…</p>
      ) : links.length === 0 ? (
        <p className="text-[12px] text-sd-sec-mid">no guest links yet</p>
      ) : (
        <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
          {links.map((gl) => {
            const expired = new Date(gl.expiresAt).getTime() <= now
            const exhausted = gl.usesLeft <= 0
            const badge = (gl.status ?? (gl.revokedAt ? 'Revoked' : expired ? 'Expired' : exhausted ? 'Used' : 'Active')).toLowerCase()
            return (
              <li key={gl.id} className="rounded border border-sd-line-soft bg-sd-surface p-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sd-ink-2">{gl.label}</span>
                  <span className={`rounded px-1.5 font-mono text-[9px] font-bold uppercase ${badge === 'active' ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-sevcrit-btn/15 text-sd-sevcrit'}`}>{badge}</span>
                  <span className="font-mono text-[9.5px] text-sd-sec-mid">{gl.usesLeft}/{gl.maxUses} left ({gl.usedCount} used)</span>
                  <span className="font-mono text-[9px] text-sd-sec-dim">created {fmtDateTime(gl.createdAt)} · expires {fmtDateTime(gl.expiresAt)}{gl.lastUsedAt ? ` · last used ${fmtDateTime(gl.lastUsedAt)}` : ''} · {gl.connectedSessions ?? 0} connected browser/session{(gl.connectedSessions ?? 0) === 1 ? '' : 's'}</span>
                </div>
                {gl.note ? <p className="mt-1 text-[10.5px] text-sd-sec-mid">{gl.note}</p> : null}
                {gl.allowedModules?.length
                  ? <p className="mt-1 font-mono text-[10px] text-sd-orange-ink" data-testid="guest-link-limits">Limited modules: {gl.allowedModules.join(', ')}</p>
                  : <p className="mt-1 font-mono text-[9.5px] text-sd-sec-dim">module limit: none — full access to check all things</p>}
                {gl.sessions?.length ? (
                  <ul className="mt-1.5 space-y-1">
                    {gl.sessions.map((s) => (
                      <li key={s.guestUserId} className="flex flex-wrap items-center gap-2 rounded border border-sd-line-soft px-2 py-1 text-[10px]">
                        <span className="font-semibold">{s.guestName}</span>
                        <span className="font-mono text-sd-sec-dim">connected {fmtDateTime(s.connectedAt)} · last seen {fmtDateTime(s.lastSeenAt)}</span>
                        <button
                          onClick={async () => {
                            if (!(await desk.confirm({ title: 'Disconnect guest', message: `Disconnect ${s.guestName}'s browser/session now?`, confirmLabel: 'Disconnect', tone: 'danger' }))) return
                            await post({ action: 'guest-session-end', guestUserId: s.guestUserId })
                            await reload()
                          }}
                          className="rounded border border-sd-sevcrit-btn/30 px-1.5 py-0.5 text-[9px] font-semibold text-sd-sevcrit hover:border-sd-sevcrit-btn/60"
                        >
                          disconnect browser/session
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {badge === 'active' ? (
                    <>
                      <button
                        onClick={async () => { await post({ action: 'guest-link-extend', id: gl.id, extraHours: 168 }); await reload() }}
                        className="rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
                      >
                        +7 days
                      </button>
                      <button
                        onClick={async () => {
                          if (!(await desk.confirm({ title: 'End guest link', message: `End guest link "${gl.label}"? New joins stop and connected guest browsers are disconnected immediately.`, confirmLabel: 'End link', tone: 'danger' }))) return
                          await post({ action: 'guest-link-revoke', id: gl.id })
                          await reload()
                        }}
                        className="rounded border border-sd-sevcrit-btn/30 px-1.5 py-0.5 text-[9px] font-semibold text-sd-sevcrit hover:border-sd-sevcrit-btn/60"
                      >
                        End link
                      </button>
                    </>
                  ) : null}
                  <button
                    onClick={async () => {
                      if (!(await desk.confirm({ title: 'Delete guest link', message: `Delete guest link "${gl.label}" and its audit events?`, confirmLabel: 'Delete', tone: 'danger' }))) return
                      await post({ action: 'guest-link-delete', id: gl.id })
                      await reload()
                    }}
                    className="rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-mid hover:border-sd-sevcrit-btn/50 hover:text-sd-sevcrit"
                  >
                    delete
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {desk.dialog}
    </div>
  )
}

/* ---------------- feedback inbox tab (v230 admin-only) ---------------- */

function FeedbackTab({ items, unread, reload, post, setMsg }: {
  items: ConsoleFeedbackItem[] | null
  unread: number
  reload: (filters?: { status?: string; source?: string }) => Promise<void>
  post: (b: Record<string, unknown>) => Promise<{ ok: boolean; status: number; j: Record<string, unknown> }>
  setMsg: (m: string | null) => void
}) {
  const desk = useDeskDialog()
  const [statusFilter, setStatusFilter] = useState('')
  const [sourceFilter, setSourceFilter] = useState('')

  const exportParams = new URLSearchParams({ view: 'export-feedback' })
  if (statusFilter) exportParams.set('status', statusFilter)
  if (sourceFilter) exportParams.set('source', sourceFilter)

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">{unread} unread</span>
        <select
          aria-label="Filter feedback by status"
          value={statusFilter}
          onChange={(e) => { const v = e.target.value; setStatusFilter(v); void reload({ status: v || undefined, source: sourceFilter || undefined }) }}
          className="h-8 rounded-md border border-sd-line-soft bg-sd-surface px-2 text-[11px]"
        >
          <option value="">All statuses</option>
          <option value="new">New</option>
          <option value="read">Read</option>
          <option value="actioned">Actioned</option>
        </select>
        <select
          aria-label="Filter feedback by source"
          value={sourceFilter}
          onChange={(e) => { const v = e.target.value; setSourceFilter(v); void reload({ status: statusFilter || undefined, source: v || undefined }) }}
          className="h-8 rounded-md border border-sd-line-soft bg-sd-surface px-2 text-[11px]"
        >
          <option value="">All sources</option>
          <option value="guest">Guest</option>
          <option value="learner">Learner</option>
        </select>
        <a
          href={`/api/soc/admin/console?${exportParams.toString()}`}
          className="press flex min-h-8 items-center gap-1.5 rounded-md border border-sd-line-soft bg-sd-surface px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid hover:text-sd-ink"
        >
          <Download className="h-3 w-3" aria-hidden /> CSV
        </a>
      </div>

      {items === null ? (
        <p className="text-[12px] text-sd-sec-mid">loading feedback…</p>
      ) : items.length === 0 ? (
        <p className="text-[12px] text-sd-sec-mid">no feedback submissions match these filters</p>
      ) : (
        <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">
          {items.map((it) => (
            <li key={it.id} className="rounded border border-sd-line-soft bg-sd-surface p-2.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-sd-cobalt/10 px-1.5 font-mono text-[9px] font-bold uppercase text-sd-cobalt-text">{it.source}</span>
                {it.guestLabel ? <span className="font-semibold text-sd-ink-2">{it.guestLabel}</span> : null}
                {it.module ? <span className="font-mono text-[9.5px] text-sd-sec-mid">module: {it.module}</span> : null}
                {it.rating !== null ? <span className="font-mono text-[9.5px] font-bold text-sd-orange-ink">{it.rating}/5</span> : null}
                <span className={`rounded px-1.5 font-mono text-[9px] uppercase ${it.status === 'new' ? 'bg-sd-orange-btn/15 text-sd-orange-ink' : 'bg-sd-base text-sd-sec-mid'}`}>{it.status}</span>
                <span className="font-mono text-[9px] text-sd-sec-dim">{fmtDateTime(it.createdAt)}</span>
              </div>
              <div className="mt-1.5 space-y-0.5 text-[11px] leading-relaxed text-sd-sec">
                {it.tried ? <p><strong>Tried:</strong> {it.tried}</p> : null}
                {it.worked ? <p><strong>Worked:</strong> {it.worked}</p> : null}
                {it.confusing ? <p><strong>Confusing:</strong> {it.confusing}</p> : null}
                {it.bugs ? <p><strong>Bugs:</strong> {it.bugs}</p> : null}
                {it.suggestions ? <p><strong>Suggestions:</strong> {it.suggestions}</p> : null}
                {it.contactEmail ? <p className="font-mono text-[10px] text-sd-sec-mid">Contact: {it.contactEmail}</p> : null}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(['new', 'read', 'actioned'] as const).filter((s) => s !== it.status).map((s) => (
                  <button
                    key={s}
                    onClick={async () => {
                      const { ok, status } = await post({ action: 'feedback-status', id: it.id, status: s })
                      if (!ok) setMsg(`feedback update failed (HTTP ${status})`)
                      await reload({ status: statusFilter || undefined, source: sourceFilter || undefined })
                    }}
                    className="rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
                  >
                    mark {s}
                  </button>
                ))}
                <button
                  onClick={async () => {
                    if (!(await desk.confirm({ title: 'Delete feedback', message: 'Delete this feedback entry permanently?', confirmLabel: 'Delete', tone: 'danger' }))) return
                    await post({ action: 'feedback-delete', id: it.id })
                    await reload({ status: statusFilter || undefined, source: sourceFilter || undefined })
                  }}
                  className="rounded border border-sd-sevcrit-btn/30 px-1.5 py-0.5 text-[9px] font-semibold text-sd-sevcrit hover:border-sd-sevcrit-btn/60"
                >
                  delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {desk.dialog}
    </div>
  )
}

