'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — Entra ID-style user context panel (v108)
//
// THE USER PIVOT — what every standard IdP-driven SOC platform
// gives you when you click the account: an Entra ID / Okta-style
// user drawer fused with the platform's identity + HR evidence:
//   · profile: name, title, department, site, UPN, manager
//   · sign-in risk + user risk chips (Entra "risk" model)
//   · sign-in activity (30d): result, method, IP, location, note
//   · locations: distinct geos with counts and first-seen flags
//   · sessions, MFA events, OAuth consents
//   · the HR authorization pivot: status, travel note, flags
//
// Opened by clicking any account entity in the SIEM alert record
// (scenario workspace + triage). Pure presentational helpers are
// exported for tests.
// ============================================================

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { AlertEntity, AuthEntry, HrContext, IdentityMeta, SessionEntry } from '@/lib/soc/shared/ids'
import {
  BadgeCheck, CheckCircle2, ChevronRight, Clock, Fingerprint, Globe2, KeyRound,
  LogIn, MapPin, MonitorSmartphone, ShieldAlert, ShieldCheck, UserRound, X, XCircle,
} from 'lucide-react'

/* ---------------- derived helpers (tested) ---------------- */

export interface LocationStat {
  geo: string
  count: number
  first: string
  last: string
  failures: number
}

/** Distinct locations from auth history, ordered by count desc. */
export function locationStats(history: AuthEntry[]): LocationStat[] {
  const by = new Map<string, LocationStat>()
  for (const h of history) {
    const geo = h.geo?.trim() || 'unknown'
    const cur = by.get(geo) ?? { geo, count: 0, first: h.ts, last: h.ts, failures: 0 }
    cur.count += 1
    if (h.ts < cur.first) cur.first = h.ts
    if (h.ts > cur.last) cur.last = h.ts
    if (h.result === 'failure') cur.failures += 1
    by.set(geo, cur)
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.geo.localeCompare(b.geo))
}

export type RiskLevel = 'Low' | 'Medium' | 'High'

/** User risk from signal count (Entra-style 3-band model). */
export function userRiskLevel(identity: IdentityMeta): RiskLevel {
  const n = (identity.riskSignals ?? []).length
  if (n >= 3) return 'High'
  if (n >= 1) return 'Medium'
  return 'Low'
}

/** Sign-in risk from the recent failure ratio. */
export function signInRiskLevel(history: AuthEntry[]): RiskLevel {
  if (!history.length) return 'Low'
  const failures = history.filter((h) => h.result === 'failure').length
  const ratio = failures / history.length
  if (ratio >= 0.5) return 'High'
  if (ratio >= 0.2) return 'Medium'
  return 'Low'
}

/** The Entra-style display identity for an account entity. */
export function entraIdentity(username: string, entity?: AlertEntity, hr?: HrContext) {
  const display = hr?.employee ?? entity?.value ?? username
  const initials = display.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || username.slice(0, 2).toUpperCase()
  const upn = `${username.toLowerCase()}@corp.example`
  return { display, initials, upn }
}

const RISK_TONE: Record<RiskLevel, string> = {
  Low: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
  Medium: 'border-sd-sevhigh-btn-yellow/40 bg-sd-sevhigh-btn-yellow/10 text-sd-sevhigh',
  High: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
}

/* ---------------- the panel ---------------- */

export interface EntraUserPanelProps {
  username: string
  entity?: AlertEntity
  identity?: IdentityMeta
  hr?: HrContext
  onClose: () => void
}

export function EntraUserPanel({ username, entity, identity, hr, onClose }: EntraUserPanelProps) {
  const me = entraIdentity(username, entity, hr)
  const history = identity?.authHistory ?? []
  const locations = locationStats(history)
  const sessions: SessionEntry[] = identity?.sessions ?? []
  const userRisk = userRiskLevel(identity ?? { riskSignals: [], accountType: 'user', privilegeLevel: 'standard', authHistory: [], sessions: [], mfa: { method: 'none', registered: '', events: [] } })
  const signInRisk = signInRiskLevel(history)

  // close on Escape — the IdP-drawer muscle memory
  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-label={`User context — ${me.display}`}>
      <button className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} aria-label="Close user context" />
      <div className="animate-slide-in-right relative flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-sd-sevlow/25 bg-sd-base shadow-2xl">
        {/* ============ directory header ============ */}
        <div className="sticky top-0 z-10 border-b border-sd-sevlow/25 bg-sd-base/95 px-4 py-3 backdrop-blur">
          <div className="flex items-start gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-sd-sevlow-deep/30 bg-gradient-to-br from-sd-sevlow/25 to-sd-cobalt/15 font-mono text-sm font-black text-sd-sevlow">{me.initials}</div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-bold text-sd-ink">{me.display}</span>
                <span className="flex items-center gap-1 rounded border border-sd-sevlow/30 bg-sd-sevlow/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-sevlow"><BadgeCheck className="h-3 w-3" /> Entra ID · directory</span>
              </div>
              <div className="truncate text-[11px] text-sd-sec">{hr?.title ?? identity?.accountType ?? 'user'}{hr?.department ? ` · ${hr.department}` : ''}</div>
              <div className="truncate font-mono text-[10px] text-sd-sec-dim">{me.upn}</div>
            </div>
            <Button size="sm" variant="outline" onClick={onClose} className="h-7 shrink-0 border-sd-line-soft bg-sd-surface px-2 text-sd-sec hover:border-sd-sec-mid">
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
          {/* risk chips — the Entra banner row */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className={cn('flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold', RISK_TONE[userRisk])}><UserRound className="h-3 w-3" /> User risk: {userRisk}</span>
            <span className={cn('flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold', RISK_TONE[signInRisk])}><ShieldAlert className="h-3 w-3" /> Sign-in risk: {signInRisk}</span>
            <span className="flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-0.5 font-mono text-[10px] text-sd-sec"><KeyRound className="h-3 w-3" /> MFA: {identity?.mfa.method ?? 'not registered'}</span>
            {identity?.privilegeLevel ? <span className="flex items-center gap-1 rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-2 py-0.5 text-[10px] font-bold text-sd-cobalt-fixed-text"><ShieldCheck className="h-3 w-3" /> {identity.privilegeLevel}</span> : null}
          </div>
        </div>

        <div className="space-y-4 px-4 py-4">
          {/* ============ sign-in locations ============ */}
          <section>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Globe2 className="h-3.5 w-3.5" /> Sign-in locations ({locations.length})</h3>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {locations.length ? locations.map((loc, i) => (
                <div key={loc.geo} className="animate-fade-up rounded-md border border-sd-line bg-sd-surface/60 p-2" style={{ animationDelay: `${i * 60}ms` }}>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3 w-3 shrink-0 text-sd-sevlow-deep" />
                    <span className="truncate text-[11px] font-semibold text-sd-ink-2">{loc.geo}</span>
                    {loc.failures > 0 ? <span className="ml-auto shrink-0 font-mono text-[9px] text-sd-sevcrit">{loc.failures} fail</span> : null}
                  </div>
                  <div className="mt-0.5 font-mono text-[9px] text-sd-sec-dim">{loc.count} sign-ins · {loc.first.slice(5, 16)} → {loc.last.slice(5, 16)}</div>
                </div>
              )) : <div className="rounded-md border border-sd-line bg-sd-surface/60 p-2 text-[10px] text-sd-sec-dim">No sign-in history recorded for this account.</div>}
            </div>
          </section>

          {/* ============ sign-in activity (30d) ============ */}
          <section>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><LogIn className="h-3.5 w-3.5" /> Sign-in activity — last 30 days</h3>
            <div className="overflow-hidden rounded-md border border-sd-line">
              <div className="grid grid-cols-[auto_1fr] font-mono text-[9px] uppercase tracking-wider text-sd-sec-dim sm:grid-cols-[auto_1fr_1fr]">
                <div className="border-b border-r border-sd-line bg-sd-base/60 px-2 py-1.5 font-bold">result</div>
                <div className="hidden border-b border-sd-line bg-sd-base/60 px-2 py-1.5 font-bold sm:block">method · source · location</div>
                <div className="border-b border-sd-line bg-sd-base/60 px-2 py-1.5 font-bold sm:hidden">details</div>
              </div>
              {history.length ? history.slice().reverse().map((h, i) => (
                <div key={`${h.ts}-${i}`} className="animate-fade-up grid grid-cols-[auto_1fr] border-b border-sd-line/60 last:border-b-0 sm:grid-cols-[auto_1fr]" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                  <div className={cn('flex items-center gap-1 border-r border-sd-line/60 px-2 py-1.5 font-mono text-[9px] font-bold', h.result === 'success' ? 'text-sd-mint' : 'text-sd-sevcrit')}>
                    {h.result === 'success' ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  </div>
                  <div className="px-2 py-1.5">
                    <div className="font-mono text-[10px] text-sd-sec-strong">{h.ts.slice(0, 16).replace('T', ' ')} · {h.method}</div>
                    <div className="font-mono text-[9px] text-sd-sec-dim">src {h.src}{h.geo ? ` · ${h.geo}` : ''}{h.note ? ` · ${h.note}` : ''}</div>
                  </div>
                </div>
              )) : <div className="px-2 py-3 text-[10px] text-sd-sec-dim">No entries.</div>}
            </div>
          </section>

          {/* ============ sessions + MFA + consents ============ */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><MonitorSmartphone className="h-3.5 w-3.5" /> Sessions ({sessions.length})</h3>
              <div className="space-y-1.5">
                {sessions.length ? sessions.map((s) => (
                  <div key={s.id} className="rounded-md border border-sd-line bg-sd-surface/60 p-2">
                    <div className="flex items-center gap-1.5">
                      <span className={cn('h-1.5 w-1.5 rounded-full', s.status === 'active' ? 'bg-sd-mint' : s.status === 'revoked' ? 'bg-sd-sevcrit' : 'bg-sd-sec-dim')} />
                      <span className="truncate font-mono text-[10px] text-sd-sec-strong">{s.id}</span>
                      <span className={cn('ml-auto shrink-0 rounded px-1 py-px font-mono text-[9px] font-bold uppercase', s.status === 'active' ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-line text-sd-sec-mid')}>{s.status}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[9px] text-sd-sec-dim">{s.startedAt.replace('T', ' ')} · {s.device} · {s.geo} · trust {s.trust}</div>
                  </div>
                )) : <div className="rounded-md border border-sd-line bg-sd-surface/60 p-2 text-[10px] text-sd-sec-dim">No active sessions.</div>}
              </div>
            </div>
            <div>
              <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Fingerprint className="h-3.5 w-3.5" /> MFA events</h3>
              <div className="space-y-1.5">
                {(identity?.mfa.events ?? []).slice(0, 6).map((m, i) => (
                  <div key={i} className="flex items-center gap-1.5 rounded-md border border-sd-line bg-sd-surface/60 p-2">
                    <Clock className="h-3 w-3 shrink-0 text-sd-sec-dim" />
                    <span className="truncate font-mono text-[9px] text-sd-sec">{m.ts.slice(0, 16).replace('T', ' ')} · {m.method}</span>
                    <span className={cn('ml-auto shrink-0 font-mono text-[9px] font-bold', /success|approved|satisfied/i.test(m.result) ? 'text-sd-mint' : 'text-sd-sevcrit')}>{m.result}</span>
                  </div>
                ))}
                {!identity?.mfa.events?.length ? <div className="rounded-md border border-sd-line bg-sd-surface/60 p-2 text-[10px] text-sd-sec-dim">No MFA events.</div> : null}
                {identity?.oauthGrants?.length ? (
                  <div className="mt-2 rounded-md border border-sd-cobalt/25 bg-sd-cobalt/[0.06] p-2">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text">OAuth consents ({identity.oauthGrants.length})</div>
                    {identity.oauthGrants.map((g, i) => (
                      <div key={i} className="mt-1 flex items-center gap-1 font-mono text-[9px] text-sd-sec">
                        <ChevronRight className="h-2.5 w-2.5 shrink-0 text-sd-cobalt-mid/70" />
                        <span className="truncate">{g.app} · {g.scope} · {g.grantedAt.slice(0, 10)}</span>
                        <span className={cn('ml-auto shrink-0 font-bold', /suspicious|risky/i.test(g.verdict) ? 'text-sd-sevcrit' : 'text-sd-sec-mid')}>{g.verdict}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          {/* ============ risk signals + the HR authorization pivot ============ */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-sd-line bg-sd-surface/60 p-2.5">
              <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Risk signals</div>
              {(identity?.riskSignals ?? []).length ? (identity!.riskSignals).map((r, i) => (
                <div key={i} className="mt-1 flex items-start gap-1 text-[10px] leading-snug text-sd-sec"><span className="text-sd-sevhigh">△</span> {r}</div>
              )) : <div className="mt-1 text-[10px] text-sd-sec-dim">None recorded.</div>}
              {identity?.passwordChangedAt ? <div className="mt-1.5 font-mono text-[9px] text-sd-sec-dim">password changed {identity.passwordChangedAt.slice(0, 10)} · MFA changed {identity.mfaChangedAt?.slice(0, 10) ?? '—'}</div> : null}
            </div>
            <div className="rounded-md border border-sd-mint/25 bg-sd-mint/[0.04] p-2.5">
              <div className="text-[9px] font-bold uppercase tracking-wider text-sd-mint-text">Authorization context (HR)</div>
              {hr ? (
                <>
                  <div className="mt-1 text-[10px] font-semibold text-sd-ink-2">{hr.status}</div>
                  <div className="mt-0.5 text-[10px] leading-snug text-sd-sec">{hr.travelNote ?? 'No travel note on file — treat unexpected geo as unverified.'}</div>
                  <div className="mt-1 font-mono text-[9px] text-sd-sec-dim">manager {hr.manager} · site {hr.site} · hired {hr.hireDate.slice(0, 10)}</div>
                  {hr.flags.length ? (
                    <div className="mt-1.5 space-y-0.5 border-t border-sd-mint/20 pt-1.5">
                      {hr.flags.map((f, i) => <div key={i} className="text-[9px] leading-snug text-sd-sevhigh/80">⚑ {f}</div>)}
                    </div>
                  ) : null}
                </>
              ) : <div className="mt-1 text-[10px] text-sd-sec-dim">No HR record linked to this alert — corporate context tab may carry it.</div>}
            </div>
          </section>
        </div>

        {/* footer — the IdP actions row */}
        <div className="sticky bottom-0 mt-auto flex flex-wrap items-center gap-2 border-t border-sd-line bg-sd-base/95 px-4 py-2.5 backdrop-blur">
          <span className="text-[9px] text-sd-sec-dim">Analyst actions on this user:</span>
          {['Confirm safe (dismiss risk)', 'Require re-auth + MFA', 'Revoke sessions'].map((label) => (
            <span key={label} className="rounded border border-sd-sevlow/25 bg-sd-sevlow/[0.08] px-1.5 py-0.5 text-[9px] font-semibold text-sd-sevlow/80">{label}</span>
          ))}
          <span className="ml-auto font-mono text-[9px] text-sd-sec-dim dark:text-sd-sec-strong">identity · entra-style view</span>
        </div>
      </div>
    </div>
  )
}
