'use client'

// ============================================================
// BlueTeamDeck — Administration surface.
//
// v199 U3: scenario authoring editor + live intel key vault +
//   admin-token posture (writes gated by x-soc-admin-token when
//   SOC_ADMIN_TOKEN is configured on the server).
// BATCH 5 (v219) — the audit's only PARTIAL module gets its
//   missing surfaces:
//   * Learners & sessions — every registered account with its
//     active-session count and a revoke-sessions action (the
//     operator can sign a learner out WITHOUT destroying the
//     learner's progress rows; scope is stated in the UI).
//   * Role permission matrix — the read-only /api/soc/roles data
//     finally has a UI consumer (reference panel, no secrets).
//   * The admin token is NEVER read from a NEXT_PUBLIC variable
//     (that pattern embeds the token in the client bundle and
//     defeats the very gate it documents). When the server says a
//     token is configured, the operator types it per-session into
//     a password field that lives in component state only and
//     rides the x-soc-admin-token header on writes.
//
// Nothing here ships hidden grading truth: the authoring route's
// response only mirrors the submitted doc back with validation
// errors, and the users route never returns password hashes.
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel, EmptyState } from './bits'
import { cn } from '@/lib/utils'
import {
  ShieldCheck, FileCode2, KeyRound, RotateCcw, CheckCircle2, XCircle, Loader2, Terminal,
  Users, UserX, ScrollText,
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
  displayName: string | null
  createdAt: string
  lastLoginAt: string | null
  activeSessions: number
  lastSessionSeen: string | null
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

export function AdminView() {
  const [doc, setDoc] = useState(SAMPLE_DOC)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<{ stage: string; ok?: boolean; errors?: string[]; error?: string } | null>(null)
  const [keys, setKeys] = useState<KeyStatus[]>([])
  const [rotations, setRotations] = useState<Record<string, RotationEntry[]>>({})
  const [rotateId, setRotateId] = useState<string | null>(null)
  const [rotateValue, setRotateValue] = useState('')
  const [keyBusy, setKeyBusy] = useState(false)
  const [keyMsg, setKeyMsg] = useState<string | null>(null)

  // ---- BATCH 5: admin token (state-only) + users + roles ----
  const [adminTokenRequired, setAdminTokenRequired] = useState(false)
  const [adminToken, setAdminToken] = useState('')
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [usersBusy, setUsersBusy] = useState(false)
  const [usersMsg, setUsersMsg] = useState<string | null>(null)
  const [roles, setRoles] = useState<RoleMatrix | null>(null)

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'content-type': 'application/json' }
    if (adminToken.trim()) h['x-soc-admin-token'] = adminToken.trim()
    return h
  }, [adminToken])

  const loadUsers = useCallback(async () => {
    setUsersBusy(true)
    setUsersMsg(null)
    try {
      const r = await fetch('/api/soc/admin/users', {
        headers: adminToken.trim() ? { 'x-soc-admin-token': adminToken.trim() } : {},
        signal: AbortSignal.timeout(10000),
      })
      if (r.status === 403) {
        setUsersMsg('403 — admin token required. Present the token above, then reload.')
        setUsers(null)
      } else if (!r.ok) {
        setUsersMsg(`users list failed (HTTP ${r.status})`)
      } else {
        const j = (await r.json()) as { adminTokenRequired?: boolean; users?: AdminUser[] }
        setAdminTokenRequired(!!j.adminTokenRequired)
        setUsers(j.users ?? [])
      }
    } catch (e) {
      setUsersMsg(`users list failed: ${String(e).slice(0, 100)}`)
    } finally {
      setUsersBusy(false)
    }
  }, [adminToken])

  const revokeUserSessions = useCallback(async (u: AdminUser) => {
    if (!window.confirm(`Revoke every active session for "${u.username}"? Their signed-in tabs become anonymous on the next request. Progress rows (scores, XP, certificates) are NOT touched.`)) return
    setUsersBusy(true)
    setUsersMsg(null)
    try {
      const r = await fetch('/api/soc/admin/users', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ action: 'revoke-sessions', userId: u.id }),
        signal: AbortSignal.timeout(10000),
      })
      const j = (await r.json().catch(() => ({}))) as { revoked?: number; error?: string }
      if (r.status === 403) setUsersMsg('403 — admin token required to revoke sessions.')
      else if (!r.ok) setUsersMsg(`revoke failed (HTTP ${r.status}${j.error ? ` — ${j.error}` : ''})`)
      else setUsersMsg(`Revoked ${j.revoked ?? 0} session(s) for ${u.username}. The learner must sign in again.`)
      await loadUsers()
    } catch (e) {
      setUsersMsg(`revoke failed: ${String(e).slice(0, 100)}`)
    } finally {
      setUsersBusy(false)
    }
  }, [authHeaders, loadUsers])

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
      const j = (await r.json()) as { keys?: KeyStatus[]; rotations?: Record<string, RotationEntry[]>; adminTokenRequired?: boolean }
      setKeys(j.keys ?? [])
      setRotations(j.rotations ?? {})
      if (typeof j.adminTokenRequired === 'boolean') setAdminTokenRequired(j.adminTokenRequired)
    } catch { /* engine off — status stays empty */ }
  }, [])

  useEffect(() => { void loadKeys(); void loadRoles() }, [loadKeys, loadRoles])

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
        headers: authHeaders(),
        body: JSON.stringify({ id: rotateId, value: rotateValue.trim() }),
        signal: AbortSignal.timeout(10000),
      })
      const j = (await r.json().catch(() => ({}))) as { rotations?: Record<string, RotationEntry[]>; error?: string }
      if (r.status === 403) setKeyMsg(`403 — admin token required to rotate ${rotateId}. Present the token above and retry.`)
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
          <p className="mt-0.5 text-xs text-sd-sec">Learners &amp; sessions, the role matrix, scenario authoring, intel key rotation and the platform&apos;s admin-token posture — one operator surface.</p>
        </div>
      </div>

      {/* ---------- BATCH 5: presented admin token (state-only) ---------- */}
      {adminTokenRequired ? (
        <Panel title="Admin token" right={<code className="text-[10px] text-sd-sec-mid">presented per-session · never bundled</code>}>
          <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
            This server has <code className="text-sd-sec-strong">SOC_ADMIN_TOKEN</code> configured, so every write below requires it. Type it here — it lives in this tab&apos;s memory only, rides the <code className="text-sd-sec-strong">x-soc-admin-token</code> header on requests, and is never read from any public environment variable.
          </p>
          <input
            value={adminToken}
            onChange={(e) => setAdminToken(e.target.value)}
            placeholder="present the SOC_ADMIN_TOKEN value"
            className="w-full max-w-md rounded border border-sd-line-soft bg-sd-base/80 px-2 py-1.5 font-mono text-[11px] text-sd-ink-2 focus:border-sd-cobalt-deep/50 focus:outline-none"
            type="password"
            autoComplete="off"
          />
        </Panel>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---------- BATCH 5: learners & sessions ---------- */}
        <Panel title="Learners & sessions" right={<code className="text-[10px] text-sd-sec-mid">per-user · revoke scope: sessions only</code>}>
          <p className="mb-2 text-[11px] leading-relaxed text-sd-sec">
            Every registered learner account with its active sessions (httpOnly cookies, 30-day expiry). Revoking signs the learner out everywhere — it never touches progress rows, exam attempts or certificates.
          </p>
          <div className="mb-2 flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => void loadUsers()} disabled={usersBusy}>
              {usersBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Users className="h-3.5 w-3.5" />}
              {users === null ? 'Load learners' : 'Reload'}
            </Button>
            <span className="text-[10px] text-sd-sec-mid">reads are admin-gated when a token is configured</span>
          </div>
          {users === null ? (
            <EmptyState icon={<Users className="h-5 w-5" />} title="Learner list not loaded" hint="Load the list to manage accounts and sessions." />
          ) : users.length === 0 ? (
            <EmptyState icon={<Users className="h-5 w-5" />} title="No registered learners yet" hint="Accounts appear here the moment someone registers." />
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {users.map((u) => (
                <div key={u.id} data-admin-user={u.username} className="rounded-lg border border-sd-line bg-sd-surface/40 p-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-bold text-sd-ink-2">{u.username}</span>
                    {u.displayName ? <span className="text-sd-sec-mid">({u.displayName})</span> : null}
                    <span className={cn('rounded px-1 text-[9px] font-bold', u.activeSessions > 0 ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-line-soft/40 text-sd-sec')}>
                      {u.activeSessions} active session{u.activeSessions === 1 ? '' : 's'}
                    </span>
                    <span className="text-[9px] text-sd-sec-mid">joined {fmtDate(u.createdAt)}</span>
                    <span className="text-[9px] text-sd-sec-mid">last login {fmtDate(u.lastLoginAt)}</span>
                    <button
                      className="ml-auto flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-strong hover:border-sd-sevcrit/40 hover:text-sd-sevcrit disabled:opacity-40"
                      onClick={() => void revokeUserSessions(u)}
                      disabled={usersBusy || u.activeSessions === 0}
                    >
                      <UserX className="h-2.5 w-2.5" />
                      Revoke sessions
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {usersMsg ? <p className="mt-2 rounded border border-sd-cobalt-deep/20 bg-sd-cobalt-deep/5 p-2 text-[10px] text-sd-cobalt-pale">{usersMsg}</p> : null}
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

      {/* ---------- admin token posture ---------- */}
      <Panel title="Admin-token posture" right={<code className="text-0 text-sd-sec-mid">SOC_ADMIN_TOKEN</code>}>
        <div className="grid gap-2 text-[11px] leading-relaxed text-sd-sec sm:grid-cols-2">
          <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
            <p className="flex items-center gap-1.5 font-bold text-sd-ink-2"><Terminal className="h-3.5 w-3.5 text-sd-cobalt-text" /> What the token gates</p>
            <ul className="mt-1 space-y-1">
              <li>• <code className="text-sd-sec-strong">POST /api/soc/action {'{type:"reset"}'}</code> — full profile wipe (v199)</li>
              <li>• <code className="text-sd-sec-strong">PUT /api/soc/intel/keys</code> — key rotation writes</li>
              <li>• <code className="text-sd-sec-strong">GET/POST /api/soc/admin/users</code> — learner list + session revocation (BATCH 5)</li>
              <li>• <code className="text-sd-sec-strong">POST</code> intel key sets + investigation admin actions</li>
            </ul>
          </div>
          <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
            <p className="flex items-center gap-1.5 font-bold text-sd-ink-2"><ShieldCheck className="h-3.5 w-3.5 text-sd-mint-text" /> How to configure</p>
            <p className="mt-1">Set <code className="text-sd-sec-strong">SOC_ADMIN_TOKEN</code> in the server&apos;s environment (8+ chars). When unset, the single-user training default keeps these routes open — the documented local-only posture. The token is verified timing-safe on every gated write, and the client never bundles it: an operator presents it per-session in the panel above.</p>
          </div>
        </div>
      </Panel>
    </div>
  )
}
