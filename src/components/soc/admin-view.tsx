'use client'

// ============================================================
// BlueTeamDeck — Administration surface.
//
// v199 U3: scenario authoring editor + live intel key vault.
// BATCH 5 (v219): learners & sessions (revoke-sessions action — the
//   operator signs a learner out WITHOUT destroying the learner's
//   progress rows; scope is stated in the UI) + the role permission
//   matrix as a read-only /api/soc/roles consumer.
// v223 (AUTH WALL): the shared admin-token gate is RETIRED — every
//   read and write here is server-side role-gated (guard auth:
//   'admin', a valid ADMIN session). No token is typed, bundled or
//   read from any NEXT_PUBLIC variable: a learner has NO path to
//   these actions. New tools: disable/enable account, reset password
//   (temporary, shown once), promote/demote (last-admin protected)
//   and the admin action ledger (/api/soc/admin/audit).
//
// Nothing here ships hidden grading truth: the authoring route's
// response only mirrors the submitted doc back with validation
// errors, and the users route never returns password hashes.
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDeskDialog } from './confirm-dialog'
import { Button } from '@/components/ui/button'
import { Panel, EmptyState } from './bits'
import { AdminConsole } from './admin-console'
import { cn } from '@/lib/utils'
import { csvRow } from '@/lib/soc/shared/csv'
import { downloadText } from '@/lib/soc/report-export'
import {
  ShieldCheck, FileCode2, KeyRound, RotateCcw, CheckCircle2, XCircle, Loader2, Terminal,
  Users, UserX, ScrollText, UserRound, Download, Search, ArrowRightLeft,
} from 'lucide-react'

interface KeyStatus {
  id: string
  label: string
  env: string
  signupUrl: string
  kinds: string
  blurb: string
  active: boolean
  hint: string | null
  source: 'runtime' | 'env' | null
}

interface RotationEntry { rotatedAt: string; hint: string }

interface AdminUser {
  id: string
  username: string
  email: string | null
  displayName: string | null
  role: 'ADMIN' | 'LEARNER'
  disabled: boolean
  createdAt: string
  lastLoginAt: string | null
  activeSessions: number
  xp: number
  examAttempts: number
}

interface AuditEntry {
  id: string
  admin: string
  action: string
  target: string | null
  detail: string
  at: string
}

interface RoleMatrix {
  roles: string[]
  matrix: Record<string, string[]>
  visibility: Record<string, unknown>
}

const SAMPLE_DOC = `key: insider-staging
label: Insider data staging drill
difficulty: Training
stages:
  - key: offhours-archive
    label: Off-hours archive tool
    templateKey: coll-staging-archive
    verdict: attack
    sources: [edr, siem]
    expectedFinding: RAR archive of Documents built at 02:14 by a user with no night-shift role, then uploaded to personal cloud storage the same window
  - key: sanctioned-backup
    label: Sanctioned backup agent
    templateKey: backup-exfil-lookalike
    verdict: benign
    sources: [edr]
    expectedFinding: The enterprise backup agent's hourly delta job matching the change-management window and whitelist entry
`

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) } catch { return '—' }
}

function isFixtureAccount(u: AdminUser): boolean {
  return !!u.email && u.email.toLowerCase().endsWith('@example.test')
}

function extractError(j: Record<string, unknown>, fallback: string): string {
  if (typeof j.error === 'string' && j.error.trim()) return j.error
  if (typeof j.message === 'string' && j.message.trim()) return j.message
  return fallback
}

function auditCsv(entries: AuditEntry[]): string {
  const header = csvRow(['id', 'at', 'admin', 'action', 'target', 'detail'])
  const rows = entries.map((a) => csvRow([a.id, a.at, a.admin, a.action, a.target ?? '', a.detail]))
  return [header, ...rows].join('\n')
}

export function AdminView() {
  const desk = useDeskDialog()
  const [doc, setDoc] = useState(SAMPLE_DOC)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<{ stage: string; ok?: boolean; errors?: string[]; error?: string } | null>(null)
  const [keys, setKeys] = useState<KeyStatus[]>([])
  const [rotations, setRotations] = useState<Record<string, RotationEntry[]>>({})
  const [rotateId, setRotateId] = useState<string | null>(null)
  const [rotateValue, setRotateValue] = useState('')
  const [keyBusy, setKeyBusy] = useState(false)
  const [keyMsg, setKeyMsg] = useState<string | null>(null)

  // ---- role-based admin — the token gate is retired;
  // the signed-in ADMIN session is the credential. Users + audit + roles.
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [usersBusy, setUsersBusy] = useState(false)
  const [usersMsg, setUsersMsg] = useState<string | null>(null)
  const [showFixtures, setShowFixtures] = useState(false)
  const [roles, setRoles] = useState<RoleMatrix | null>(null)
  const [audit, setAudit] = useState<AuditEntry[] | null>(null)
  const [auditQuery, setAuditQuery] = useState('')
  const [auditAction, setAuditAction] = useState('')
  const [tempPw, setTempPw] = useState<{ username: string; password: string } | null>(null)

  const loadUsers = useCallback(async () => {
    setUsersBusy(true)
    setUsersMsg(null)
    try {
      const r = await fetch('/api/soc/admin/users', { signal: AbortSignal.timeout(10000), cache: 'no-store' })
      if (r.status === 401) {
        setUsersMsg('401 — sign in first.')
        setUsers(null)
      } else if (r.status === 403) {
        setUsersMsg('403 — this surface is admin-only (role ADMIN required).')
        setUsers(null)
      } else if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
        setUsersMsg(extractError(j, `users list failed (HTTP ${r.status}) — retry below`))
      } else {
        const j = (await r.json()) as { users?: AdminUser[] }
        setUsers(j.users ?? [])
      }
    } catch (e) {
      setUsersMsg(`users list failed: ${String(e).slice(0, 100)}`)
    } finally {
      setUsersBusy(false)
    }
  }, [])

  const loadAudit = useCallback(async () => {
    try {
      const r = await fetch('/api/soc/admin/audit', { signal: AbortSignal.timeout(10000), cache: 'no-store' })
      if (!r.ok) { setAudit(null); return }
      const j = (await r.json()) as { entries?: AuditEntry[] }
      setAudit(j.entries ?? [])
    } catch { setAudit(null) }
  }, [])

  /** One POST for every admin user action — consequence-naming
   * confirmations live at the call sites; the API enforces the wall. */
  const adminAction = useCallback(async (body: Record<string, unknown>) => {
    const r = await fetch('/api/soc/admin/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    })
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
    return { status: r.status, ok: r.ok, j }
  }, [])

  const revokeUserSessions = useCallback(async (u: AdminUser) => {
    if (!(await desk.confirm({ title: 'Revoke sessions', message: `Revoke every active session for "${u.username}"? Their signed-in tabs become anonymous on the next request. Progress rows (scores, XP, certificates) are NOT touched.`, confirmLabel: 'Revoke sessions', tone: 'danger' }))) return
    setUsersBusy(true)
    setUsersMsg(null)
    try {
      const { status, ok, j } = await adminAction({ action: 'revoke-sessions', userId: u.id })
      if (!ok) setUsersMsg(extractError(j, status === 403 ? '403 — admin only.' : `revoke failed (HTTP ${status})`))
      else setUsersMsg(`Revoked ${j.revoked ?? 0} session(s) for ${u.username}. The learner must sign in again.`)
      await loadUsers(); await loadAudit()
    } catch (e) {
      setUsersMsg(`revoke failed: ${String(e).slice(0, 100)}`)
    } finally {
      setUsersBusy(false)
    }
  }, [adminAction, loadUsers, loadAudit, desk])

  const toggleDisabled = useCallback(async (u: AdminUser) => {
    const disabling = !u.disabled
    const why = disabling
      ? `Disable "${u.username}"? They can no longer sign in, and every active session is revoked on their next request. Progress rows are NOT touched.`
      : `Re-enable "${u.username}"? They can sign in again with their password.`
    if (!(await desk.confirm({ title: disabling ? 'Disable account' : 'Re-enable account', message: why, confirmLabel: disabling ? 'Disable' : 'Re-enable', tone: disabling ? 'danger' : 'default' }))) return
    setUsersBusy(true)
    try {
      const { status, ok, j } = await adminAction({ action: disabling ? 'disable-user' : 'enable-user', userId: u.id })
      if (!ok) setUsersMsg(extractError(j, `action failed (HTTP ${status})`))
      else setUsersMsg(`${u.username} ${disabling ? 'disabled — sessions revoked' : 're-enabled'}.`)
      await loadUsers(); await loadAudit()
    } finally { setUsersBusy(false) }
  }, [adminAction, loadUsers, loadAudit, desk])

  const resetPassword = useCallback(async (u: AdminUser) => {
    if (!(await desk.confirm({ title: 'Reset password', message: `Issue a temporary password for "${u.username}"? Their current password stops working immediately and ALL their sessions are revoked — hand them the temporary password by a side channel. Forced password change at first login is not yet enforced server-side, so ask the learner to change it immediately in My Profile.`, confirmLabel: 'Issue temp password', tone: 'danger' }))) return
    setUsersBusy(true)
    try {
      const { status, ok, j } = await adminAction({ action: 'reset-password', userId: u.id })
      if (!ok) setUsersMsg(extractError(j, `reset failed (HTTP ${status})`))
      else {
        setTempPw({ username: u.username, password: String(j.temporaryPassword ?? '') })
        setUsersMsg(`Temporary password issued for ${u.username} — shown ONCE below. Remind them to change it in My Profile.`)
      }
      await loadUsers(); await loadAudit()
    } finally { setUsersBusy(false) }
  }, [adminAction, loadUsers, loadAudit, desk])

  const changeAdminRole = useCallback(async (u: AdminUser, action: 'promote' | 'demote' | 'transfer-admin') => {
    const cfg = action === 'transfer-admin'
      ? {
          title: 'Transfer sole admin role',
          message: `Transfer administration to "${u.username}"? This platform runs exactly ONE administrator. In a single atomic transaction, "${u.username}" becomes the SOLE ADMIN and EVERY other admin (including you) is immediately demoted to LEARNER — you will lose Administration access on your next request. Audit-logged.`,
          confirmLabel: 'Transfer admin',
        }
      : action === 'promote'
        ? {
            title: 'Promote to admin',
            message: `Promote "${u.username}" to ADMIN? They gain the Administration module, user management, and every admin action — audit-logged. Only succeeds when no admin currently exists.`,
            confirmLabel: 'Promote',
          }
        : {
            title: 'Demote to learner',
            message: `Demote "${u.username}" to LEARNER? They lose every admin capability on their next request. The sole/last admin cannot be demoted — use Transfer admin on another eligible account instead.`,
            confirmLabel: 'Demote',
          }
    if (!(await desk.confirm({ title: cfg.title, message: cfg.message, confirmLabel: cfg.confirmLabel, tone: 'danger' }))) return
    setUsersBusy(true)
    setUsersMsg(null)
    try {
      const { status, ok, j } = await adminAction({ action, userId: u.id })
      if (!ok) {
        setUsersMsg(extractError(j, `role change failed (HTTP ${status})`))
      } else if (action === 'transfer-admin') {
        setUsersMsg(
          j.transferred === false
            ? String(j.message ?? `${u.username} is already the sole administrator.`)
            : `Administration transferred to ${u.username} — they are now the sole ADMIN. Your previous admin session is now LEARNER.`,
        )
      } else {
        setUsersMsg(`${u.username} is now ${action === 'promote' ? 'ADMIN' : 'LEARNER'}.`)
      }
      await loadUsers(); await loadAudit()
    } finally { setUsersBusy(false) }
  }, [adminAction, loadUsers, loadAudit, desk])

  const loadRoles = useCallback(async () => {
    try {
      const r = await fetch('/api/soc/roles', { signal: AbortSignal.timeout(10000) })
      if (!r.ok) return
      const j = (await r.json()) as RoleMatrix
      setRoles(j)
    } catch { /* reference panel — empty state stays */ }
  }, [])

  const loadKeys = useCallback(async () => {
    try {
      const r = await fetch('/api/soc/intel/keys', { signal: AbortSignal.timeout(10000) })
      const j = (await r.json()) as { keys?: KeyStatus[]; rotations?: Record<string, RotationEntry[]> }
      setKeys(j.keys ?? [])
      setRotations(j.rotations ?? {})
    } catch { /* engine off — status stays empty */ }
  }, [])

  useEffect(() => { void loadKeys(); void loadRoles(); void loadUsers(); void loadAudit() }, [loadKeys, loadRoles, loadUsers, loadAudit])

  const fixtureCount = useMemo(() => (users ?? []).filter(isFixtureAccount).length, [users])
  const visibleUsers = useMemo(
    () => (users === null ? null : showFixtures ? users : users.filter((u) => !isFixtureAccount(u))),
    [users, showFixtures],
  )
  const adminCount = useMemo(() => (users ?? []).filter((u) => u.role === 'ADMIN').length, [users])

  const auditActions = useMemo(
    () => Array.from(new Set((audit ?? []).map((a) => a.action))).sort(),
    [audit],
  )
  const filteredAudit = useMemo(() => {
    if (!audit) return null
    const q = auditQuery.trim().toLowerCase()
    return audit.filter((a) => {
      if (auditAction && a.action !== auditAction) return false
      if (!q) return true
      return [a.admin, a.action, a.target ?? '', a.detail, a.at].some((v) => v.toLowerCase().includes(q))
    })
  }, [audit, auditQuery, auditAction])

  const validate = async () => {
    setChecking(true)
    setResult(null)
    try {
      const r = await fetch('/api/soc/scenario-authoring', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ doc }),
        signal: AbortSignal.timeout(20000),
      })
      const j = await r.json() as { stage: string; ok?: boolean; errors?: string[]; error?: string }
      setResult(j)
    } catch (e) {
      setResult({ stage: 'network', error: String(e).slice(0, 120) })
    } finally {
      setChecking(false)
    }
  }

  const rotate = async () => {
    if (!rotateId || !rotateValue.trim()) return
    setKeyBusy(true)
    setKeyMsg(null)
    try {
      const r = await fetch('/api/soc/intel/keys', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: rotateId, value: rotateValue.trim() }),
        signal: AbortSignal.timeout(10000),
      })
      const j = (await r.json().catch(() => ({}))) as { rotations?: Record<string, RotationEntry[]>; error?: string }
      if (r.status === 403) setKeyMsg('403 — admin only (role ADMIN required).')
      else if (r.status === 400) setKeyMsg(`400 — ${(j.error ?? 'bad request')}`)
      else {
        setKeyMsg(`Rotated ${rotateId} — replaced key kept in the ledger (${j.rotations?.[rotateId]?.[0]?.hint ?? 'no prior key'}).`)
        setRotateValue('')
        await loadKeys()
      }
    } catch (e) {
      setKeyMsg(`rotation failed: ${String(e).slice(0, 100)}`)
    } finally {
      setKeyBusy(false)
      setRotateId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black tracking-tight text-sd-ink">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sd-cobalt-deep/15 shadow-sm"><ShieldCheck className="h-4 w-4 text-sd-cobalt-text" /></span>
            Administration
          </h1>
          <p className="mt-0.5 text-xs text-sd-sec">Learners &amp; sessions, roles, scenario authoring, intel key rotation and the admin action ledger — one operator surface, admin-role gated server-side.</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---------- v224 (ADMIN CONSOLE 8A): drill-down, assignments,
            invites, analytics, system health, people report, CSV ---------- */}
        <AdminConsole />

        {/* ---------- BATCH 5: learners & sessions ---------- */}
        <Panel title="Learners & sessions" right={<code className="text-[10px] text-sd-sec-mid">per-user · revoke scope: sessions only</code>}>
          <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
            Every account with role, sign-in state, sessions and headline learning stats (real rows — XP, exam attempts). Revoking signs a learner out everywhere — it never touches progress rows, exam attempts or certificates.
          </p>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => void loadUsers()} disabled={usersBusy}>
              {usersBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Users className="h-3.5 w-3.5" />}
              {users === null ? 'Load accounts' : 'Reload'}
            </Button>
            {fixtureCount > 0 ? (
              <button
                type="button"
                onClick={() => setShowFixtures((v) => !v)}
                className="rounded border border-sd-line-soft bg-sd-surface px-2 py-1 font-mono text-[9.5px] font-semibold text-sd-sec-mid hover:border-sd-cobalt-deep/40 hover:text-sd-cobalt-text"
                data-testid="toggle-fixtures"
              >
                {showFixtures ? `Hide ${fixtureCount} @example.test fixture${fixtureCount === 1 ? '' : 's'}` : `Show ${fixtureCount} @example.test fixture${fixtureCount === 1 ? '' : 's'}`}
              </button>
            ) : null}
            <span className="text-[10px] text-sd-sec-mid">the list loads automatically for admins; retry on a failed read</span>
          </div>
          {tempPw ? (
            <div className="mb-2 rounded-lg border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 p-2.5" data-testid="temp-password">
              <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-sd-sevhigh">temporary password for {tempPw.username} — shown once, copy now</div>
              <div className="mt-1 flex items-center gap-2">
                <code className="rounded bg-sd-base/70 px-2 py-1 font-mono text-[12px] font-bold text-sd-ink">{tempPw.password}</code>
                <Button size="sm" variant="outline" className="h-7 border-sd-line-soft bg-sd-surface px-2 text-[10px]" onClick={() => { void navigator.clipboard?.writeText(tempPw.password).catch(() => {}); setTempPw(null) }}>
                  Copy &amp; dismiss
                </Button>
              </div>
              <p className="mt-1 text-[9.5px] text-sd-sec-mid">All their sessions were revoked — the temporary password works immediately. Forced rotation at login is not yet schema-backed, so remind the learner to change it in My Profile.</p>
            </div>
          ) : null}
          {visibleUsers === null ? (
            <EmptyState icon={<Users className="h-5 w-5" />} title="Learner list not loaded" hint="Load the list to manage accounts and sessions." />
          ) : visibleUsers.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={fixtureCount > 0 && !showFixtures ? 'Only test fixture accounts exist' : 'No registered learners yet'}
              hint={fixtureCount > 0 && !showFixtures ? `${fixtureCount} @example.test fixture account(s) are hidden — toggle above to inspect them.` : 'Accounts appear here the moment someone registers.'}
            />
          ) : (
            <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {visibleUsers.map((u) => {
                const isFixture = isFixtureAccount(u)
                const canHoldAdmin = !u.disabled && !!u.email
                const useTransfer = u.role !== 'ADMIN' && adminCount > 0
                return (
                  <div key={u.id} data-admin-user={u.username} className={cn('rounded-lg border bg-sd-surface/40 p-2', u.disabled ? 'border-sd-sevcrit-btn/30 opacity-70' : 'border-sd-line')}>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-bold text-sd-ink-2">{u.username}</span>
                      {u.email ? <span className="font-mono text-[9.5px] text-sd-sec-mid">{u.email}</span> : null}
                      {u.role === 'ADMIN'
                        ? <span className="rounded bg-sd-orange-btn/15 px-1 text-[9px] font-bold uppercase text-sd-orange-ink">admin</span>
                        : <span className="rounded bg-sd-cobalt-deep/10 px-1 text-[9px] font-bold uppercase text-sd-cobalt-text">learner</span>}
                      {isFixture ? <span className="rounded bg-sd-line-soft/50 px-1 font-mono text-[9px] font-bold uppercase text-sd-sec-mid">fixture</span> : null}
                      {u.disabled ? <span className="rounded bg-sd-sevcrit-btn/15 px-1 text-[9px] font-bold uppercase text-sd-sevcrit">disabled</span> : null}
                      <span className={cn('rounded px-1 text-[9px] font-bold', u.activeSessions > 0 ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-line-soft/40 text-sd-sec')}>
                        {u.activeSessions} active session{u.activeSessions === 1 ? '' : 's'}
                      </span>
                      <span className="font-mono text-[9px] text-sd-sec-mid">{u.xp.toLocaleString()} XP · {u.examAttempts} exam attempt{u.examAttempts === 1 ? '' : 's'}</span>
                      <span className="text-[9px] text-sd-sec-mid">joined {fmtDate(u.createdAt)}</span>
                      <span className="text-[9px] text-sd-sec-mid">last login {fmtDate(u.lastLoginAt)}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <button
                        className="flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-sevcrit-btn/40 hover:text-sd-sevcrit disabled:opacity-40"
                        onClick={() => void revokeUserSessions(u)}
                        disabled={usersBusy || u.activeSessions === 0}
                      >
                        <UserX className="h-2.5 w-2.5" />
                        Revoke sessions
                      </button>
                      <button
                        className="flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-sevcrit-btn/40 hover:text-sd-sevcrit disabled:opacity-40"
                        onClick={() => void toggleDisabled(u)}
                        disabled={usersBusy}
                      >
                        <UserRound className="h-2.5 w-2.5" />
                        {u.disabled ? 'Re-enable' : 'Disable'}
                      </button>
                      <button
                        className="flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh disabled:opacity-40"
                        onClick={() => void resetPassword(u)}
                        disabled={usersBusy}
                      >
                        <KeyRound className="h-2.5 w-2.5" />
                        Reset password
                      </button>
                      {u.role === 'ADMIN' ? (
                        <button
                          className="flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-sevcrit-btn/40 hover:text-sd-sevcrit disabled:opacity-40"
                          onClick={() => void changeAdminRole(u, 'demote')}
                          disabled={usersBusy}
                          title={adminCount <= 1 ? 'Sole admin cannot be demoted — use Transfer admin on another eligible account.' : 'Demote admin to learner'}
                        >
                          <ShieldCheck className="h-2.5 w-2.5" />
                          Demote to learner
                        </button>
                      ) : useTransfer ? (
                        <button
                          className="flex items-center gap-1 rounded border border-sd-orange-btn/40 px-1.5 py-0.5 text-[9px] font-semibold text-sd-orange-ink hover:bg-sd-orange-btn/10 disabled:opacity-40"
                          onClick={() => void changeAdminRole(u, 'transfer-admin')}
                          disabled={usersBusy || !canHoldAdmin}
                          title={!canHoldAdmin ? 'Disabled or email-less (guest) accounts cannot hold administration.' : 'Atomically transfer the sole ADMIN role to this account (demotes all other admins).'}
                        >
                          <ArrowRightLeft className="h-2.5 w-2.5" />
                          Transfer admin
                        </button>
                      ) : (
                        <button
                          className="flex items-center gap-1 rounded border border-sd-orange-btn/40 px-1.5 py-0.5 text-[9px] font-semibold text-sd-orange-ink hover:bg-sd-orange-btn/10 disabled:opacity-40"
                          onClick={() => void changeAdminRole(u, 'promote')}
                          disabled={usersBusy || !canHoldAdmin}
                          title={!canHoldAdmin ? 'Disabled or email-less (guest) accounts cannot be promoted.' : 'Promote to sole ADMIN'}
                        >
                          <ShieldCheck className="h-2.5 w-2.5" />
                          Promote to admin
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {fixtureCount > 0 && !showFixtures ? (
            <p className="mt-1.5 font-mono text-[9px] text-sd-sec-dim" data-testid="admin-users-fixtures-note">
              {fixtureCount} test fixture account{fixtureCount === 1 ? '' : 's'} (@example.test) hidden to match the Admin console list — toggle above to include them.
            </p>
          ) : null}
          {usersMsg ? <p className="mt-2 rounded border border-sd-cobalt-deep/20 bg-sd-cobalt-deep/5 p-2 text-[10px] text-sd-cobalt-pale" role="status">{usersMsg}</p> : null}
        </Panel>

        {/* ---------- admin action ledger ---------- */}
        <Panel title="Admin action ledger" right={<code className="text-[10px] text-sd-sec-mid">newest 200 · /api/soc/admin/audit</code>}>
          <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
            Every admin action, server-written: who acted, what, on which account, when. Admin-readable only — learners never see the ledger, and no passwords or tokens ever enter it.
          </p>
          {audit && audit.length > 0 ? (
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <div className="relative min-w-[160px] flex-1">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-sd-sec-dim" aria-hidden />
                <input
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder="search admin, target, detail…"
                  aria-label="Search audit log"
                  className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-base pl-7 pr-2 text-[11px] text-sd-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/60"
                />
              </div>
              <select
                value={auditAction}
                onChange={(e) => setAuditAction(e.target.value)}
                aria-label="Filter audit log by action"
                className="h-8 rounded-md border border-sd-line-soft bg-sd-base px-2 text-[11px] text-sd-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/60"
              >
                <option value="">All actions</option>
                {auditActions.map((act) => <option key={act} value={act}>{act}</option>)}
              </select>
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2.5 font-mono text-[10px] uppercase tracking-wider"
                disabled={!filteredAudit?.length}
                onClick={() => downloadText(`blueteamdeck-audit-${new Date().toISOString().slice(0, 10)}.csv`, auditCsv(filteredAudit ?? []), 'text/csv;charset=utf-8')}
                title="Export visible audit rows as formula-safe CSV"
              >
                <Download className="h-3 w-3" aria-hidden /> CSV
              </Button>
            </div>
          ) : null}
          {audit === null ? (
            <EmptyState icon={<ScrollText className="h-5 w-5" />} title="Ledger not loaded" hint="Admins can retry with the Reload button in the accounts panel." />
          ) : audit.length === 0 ? (
            <EmptyState icon={<ScrollText className="h-5 w-5" />} title="No admin actions yet" hint="Disable/enable, reset-password, promote/demote, transfer-admin and session revocations land here." />
          ) : !filteredAudit || filteredAudit.length === 0 ? (
            <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3 text-center text-[11px] text-sd-sec-mid">
              <p>No audit entries match the current search/filter.</p>
              <button
                type="button"
                onClick={() => { setAuditQuery(''); setAuditAction('') }}
                className="mt-1.5 rounded border border-sd-line-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-sd-cobalt-text hover:border-sd-cobalt-deep/50"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                {filteredAudit.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded border border-sd-line/70 bg-sd-surface/40 px-2 py-1 font-mono text-[9.5px]">
                    <span className="text-sd-sec-dim">{new Date(a.at).toLocaleString()}</span>
                    <span className="font-bold text-sd-cobalt-text">{a.admin}</span>
                    <span className="text-sd-ink-2">{a.action}</span>
                    {a.target ? <span className="text-sd-sec-mid">→ {a.target}</span> : null}
                    <span className="text-sd-sec-mid">{a.detail}</span>
                  </div>
                ))}
              </div>
              <p className="mt-1.5 font-mono text-[9px] text-sd-sec-dim">
                Showing {filteredAudit.length} of {audit.length} loaded entr{audit.length === 1 ? 'y' : 'ies'}.
              </p>
            </>
          )}
        </Panel>

        {/* ---------- BATCH 5: role permission matrix ---------- */}
        <Panel title="Role permission matrix" right={<code className="text-[10px] text-sd-sec-mid">read-only · /api/soc/roles</code>}>
          <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
            The training-side role reference (analyst, instructor, observer, team roles) exactly as the roles API serves it — the visibility flags a team session applies. Reference data only: nothing here changes server behavior.
          </p>
          {roles === null ? (
            <EmptyState icon={<ScrollText className="h-5 w-5" />} title="Role matrix unavailable" hint="The roles API is not answering right now." />
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {roles.roles.map((role) => (
                <div key={role} data-admin-role={role} className="rounded-lg border border-sd-line bg-sd-surface/40 p-2">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-bold text-sd-ink-2">{role}</span>
                    <span className="text-[9px] text-sd-sec-mid">{roles.matrix[role]?.length ?? 0} permissions</span>
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">{(roles.matrix[role] ?? []).join(' · ')}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* ---------- scenario authoring ---------- */}
        <Panel title="Scenario authoring" right={<code className="text-[10px] text-sd-sec-mid">YAML subset · JSON</code>}>
          <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
            Draft a scenario doc and validate it against the authored-subset schema (key, label, difficulty, stages with verdicts/sources/expectedFindings). Valid docs are the exact format the investigation engine accepts for custom drills.
          </p>
          <textarea
            value={doc}
            onChange={(e) => setDoc(e.target.value)}
            spellCheck={false}
            rows={14}
            className="w-full rounded-lg border border-sd-line bg-sd-base/80 p-3 font-mono text-[11px] leading-relaxed text-sd-ink-2 focus:border-sd-cobalt-deep/50 focus:outline-none"
          />
          <div className="mt-2 flex items-center gap-2">
            <Button size="sm" onClick={() => void validate()} disabled={checking || !doc.trim()}>
              {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileCode2 className="h-3.5 w-3.5" />}
              Validate doc
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setDoc(SAMPLE_DOC); setResult(null) }}>Reset sample</Button>
          </div>
          {result ? (
            <div className={cn('mt-3 rounded-lg border p-3 text-[11px]', result.ok === true ? 'border-sd-mint/30 bg-sd-mint/5 text-sd-mint-text' : 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 text-sd-sevcrit')}>
              <div className="flex items-center gap-1.5 font-bold">
                {result.ok === true ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                stage: {result.stage}{result.ok !== undefined ? ` — ${result.ok ? 'valid' : 'invalid'}` : ''}
              </div>
              {result.error ? <p className="mt-1 font-mono">{result.error}</p> : null}
              {result.errors?.length ? (
                <ul className="mt-1 space-y-0.5">
                  {result.errors.map((er) => <li key={er} className="font-mono">• {er}</li>)}
                </ul>
              ) : null}
              {result.ok === true ? <p className="mt-1 text-sd-sec">Shape accepted — {doc.split('\n').filter((l) => /^\s*-\s+key:/.test(l)).length} stage(s) parsed.</p> : null}
            </div>
          ) : null}
        </Panel>

        {/* ---------- intel key vault ---------- */}
        <Panel title="Live intel key vault" right={<code className="text-[10px] text-sd-sec-mid">masked · rotation ledger</code>}>
          <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
            Runtime keys for the 20+ source live lookup. Raw material never leaves the server — only masked tails. Rotate a key and the replaced tail is kept in the ledger for post-rotation debugging.
          </p>
          <div className="space-y-1.5">
            {keys.length === 0 ? (
              <EmptyState icon={<KeyRound className="h-5 w-5" />} title="Key status unavailable" hint="The platform API is not answering right now." />
            ) : keys.map((k) => (
              <div key={k.id} className="rounded-lg border border-sd-line bg-sd-surface/40 p-2">
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="font-bold text-sd-ink-2">{k.label}</span>
                  {k.active ? (
                    <span className="rounded bg-sd-mint/15 px-1 text-[9px] font-bold text-sd-mint-text">{k.hint} · {k.source}</span>
                  ) : (
                    <span className="rounded bg-sd-line-soft/40 px-1 text-[9px] font-bold text-sd-sec">no key</span>
                  )}
                  <span className="ml-auto text-[9px] text-sd-sec-mid">{k.kinds}</span>
                </div>
                <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">{k.blurb}</p>
                {rotations[k.id]?.length ? (
                  <p className="mt-0.5 flex items-center gap-1 text-[9px] text-sd-sec-mid">
                    <RotateCcw className="h-2.5 w-2.5" />
                    rotated {rotations[k.id].length}× — latest {rotations[k.id][0]!.hint} at {new Date(rotations[k.id][0]!.rotatedAt).toLocaleString()}
                  </p>
                ) : null}
                <div className="mt-1 flex items-center gap-2">
                  <button
                    className="rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-cobalt-deep/40 hover:text-sd-cobalt-text"
                    onClick={() => setRotateId(rotateId === k.id ? null : k.id)}
                  >
                    Rotate…
                  </button>
                  <a href={k.signupUrl} target="_blank" rel="noreferrer" className="text-[9px] text-sd-cobalt-deep/70 hover:text-sd-cobalt-text">get a key ↗</a>
                </div>
                {rotateId === k.id ? (
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <input
                      value={rotateValue}
                      onChange={(e) => setRotateValue(e.target.value)}
                      placeholder={`new ${k.id} key value`}
                      className="flex-1 rounded border border-sd-line-soft bg-sd-base/80 px-2 py-1 font-mono text-[10px] text-sd-ink-2 focus:border-sd-cobalt-deep/50 focus:outline-none"
                      type="password"
                    />
                    <Button size="sm" onClick={() => void rotate()} disabled={keyBusy || !rotateValue.trim()}>
                      {keyBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                      Apply
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          {keyMsg ? <p className="mt-2 rounded border border-sd-cobalt-deep/20 bg-sd-cobalt-deep/5 p-2 text-[10px] text-sd-cobalt-pale">{keyMsg}</p> : null}
        </Panel>
      </div>

      {/* ---------- v223 admin posture — the role wall ---------- */}
      <Panel title="Admin posture" right={<code className="text-[10px] text-sd-sec-mid">role-gated · audit-logged</code>}>
        <div className="grid gap-2 text-[11px] leading-relaxed text-sd-sec sm:grid-cols-2">
          <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
            <p className="flex items-center gap-1.5 font-bold text-sd-ink-2"><Terminal className="h-3.5 w-3.5 text-sd-cobalt-text" /> What the ADMIN role gates</p>
            <ul className="mt-1 space-y-1">
              <li>• <code className="text-sd-sec-strong">GET/POST /api/soc/admin/users</code> — accounts, sessions, disable/enable, reset password, promote/demote, transfer-admin</li>
              <li>• <code className="text-sd-sec-strong">PUT /api/soc/intel/keys</code> — intel key rotation writes</li>
              <li>• <code className="text-sd-sec-strong">POST {'{type:"reset"}'}</code> /api/soc/action — full profile wipe (ADMIN role)</li>
              <li>• <code className="text-sd-sec-strong">POST /api/soc/world-watch</code> — live radar scans; scenario authoring validation</li>
            </ul>
          </div>
          <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
            <p className="flex items-center gap-1.5 font-bold text-sd-ink-2"><ShieldCheck className="h-3.5 w-3.5 text-sd-mint-text" /> How access works</p>
            <p className="mt-1">The shared admin-token gate is retired. Every surface here requires a signed-in <code className="text-sd-sec-strong">ADMIN</code> session — enforced server-side on each request (guard <code className="text-sd-sec-strong">auth: &apos;admin&apos;</code>), fresh from the User row, so a role transfer takes effect immediately. This platform enforces a sole-admin invariant (exactly one administrator at a time). There is one bootstrap path (the first <code className="text-sd-sec-strong">ADMIN_EMAIL</code> match while no admin exists); afterwards administration can only be handed off atomically via <code className="text-sd-sec-strong">transfer-admin</code> (which demotes every other admin in the same transaction). The sole admin can never be demoted or disabled, and every action lands in the audit ledger.</p>
          </div>
        </div>
      </Panel>
      {desk.dialog}
    </div>
  )
}
