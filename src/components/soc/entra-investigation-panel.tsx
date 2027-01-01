'use client'

// ============================================================
// Microsoft Sentinel / Entra ID & Cross-SIEM Entity Workbench
// Rendered inside Alert Triage for any alert with a username or
// Identity evidence. Uses ONLY public alert fields (spoiler-free,
// clearly labeled SIMULATED).
// ============================================================

import { useMemo, useState } from 'react'
import {
  AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronRight,
  Copy, Fingerprint, Globe, KeyRound, Laptop, Layers, MapPin,
  Search, Shield, ShieldAlert, Smartphone, Users, XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ENTRA_ERROR_CODES,
  buildEntraInvestigation,
  decodeEntraError,
  type EntraAlertInput,
  type EntraSignInEvent,
} from '@/lib/soc/shared/entra-investigation'

type SubTab = 'profile' | 'signins' | 'locations' | 'ueba' | 'siems' | 'queue'
type SignInFilter = 'all' | 'interactive' | 'noninteractive' | 'failures' | 'alert'

interface QueueAlertLite extends EntraAlertInput {
  title: string
  status?: string
  type?: string
}

function fmtUtc(ts: string): string {
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ts
  return d.toISOString().replace('T', ' ').slice(0, 19) + 'Z'
}

function CopyMini({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        void navigator.clipboard?.writeText(text).then(() => {
          setOk(true)
          window.setTimeout(() => setOk(false), 1200)
        }).catch(() => {})
      }}
      className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec hover:border-sd-line-hi hover:text-sd-ink"
      title={label}
    >
      {ok ? <Check className="h-2.5 w-2.5 text-sd-mint-text" aria-hidden /> : <Copy className="h-2.5 w-2.5" aria-hidden />}
      {ok ? 'Copied' : label}
    </button>
  )
}

function RiskChip({ level }: { level: 'none' | 'low' | 'medium' | 'high' | 'critical' | 'Low' | 'Medium' | 'High' | 'Critical' }) {
  const l = level.toLowerCase()
  const cls =
    l === 'critical' || l === 'high'
      ? 'border-sd-sevcrit/35 bg-sd-sevcrit/10 text-sd-sevcrit'
      : l === 'medium'
        ? 'border-sd-sevmed/35 bg-sd-sevmed/10 text-sd-sevmed'
        : l === 'low'
          ? 'border-sd-cobalt/30 bg-sd-cobalt/10 text-sd-cobalt-text'
          : 'border-sd-line bg-sd-surface2 text-sd-sec-mid'
  return (
    <span className={cn('inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em]', cls)}>
      {level}
    </span>
  )
}

// ---------- minimalist offline SVG world geo-plot ----------

const WORLD_LAND_PATHS = [
  // North America
  'M 48,54 L 84,36 L 146,34 L 178,52 L 174,80 L 142,102 L 128,128 L 116,128 L 106,108 L 80,92 L 58,76 Z',
  // Greenland
  'M 186,20 L 228,18 L 236,38 L 210,50 L 188,42 Z',
  // South America
  'M 134,132 L 166,136 L 186,162 L 172,202 L 154,228 L 142,226 L 136,184 L 126,154 Z',
  // Europe
  'M 252,40 L 306,36 L 320,56 L 310,78 L 278,86 L 254,78 L 246,56 Z',
  // Africa
  'M 252,92 L 304,90 L 328,122 L 318,164 L 296,204 L 274,198 L 260,152 L 246,120 Z',
  // Eurasia / Asia
  'M 316,34 L 420,30 L 494,48 L 512,78 L 486,108 L 444,126 L 404,138 L 368,128 L 332,104 L 314,76 Z',
  // India peninsula highlight contour
  'M 382,118 L 406,118 L 400,150 L 390,156 L 378,136 Z',
  // Japan / SE Asia islands
  'M 498,74 L 510,78 L 506,96 L 494,94 Z M 438,140 L 466,144 L 462,156 L 434,152 Z',
  // Australia
  'M 456,168 L 510,166 L 520,192 L 498,210 L 462,204 L 448,186 Z',
]

function project(lat: number, lon: number): { x: number; y: number } {
  // Equirectangular projection into 560x260 viewBox
  const x = ((lon + 180) / 360) * 560
  const y = ((90 - lat) / 180) * 260
  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) }
}

function GeoTravelMap({
  home,
  events,
  legs,
}: {
  home: { city: string; countryCode: string; lat: number; lon: number }
  events: EntraSignInEvent[]
  legs: ReturnType<typeof buildEntraInvestigation>['travelLegs']
}) {
  const homePt = project(home.lat, home.lon)
  const uniquePins = useMemo(() => {
    const map = new Map<string, { label: string; lat: number; lon: number; isAlert: boolean; isHome: boolean; count: number }>()
    const homeKey = `${home.city}|${home.countryCode}`
    map.set(homeKey, { label: `${home.city}, ${home.countryCode} (home)`, lat: home.lat, lon: home.lon, isAlert: false, isHome: true, count: 0 })
    for (const ev of events) {
      const k = `${ev.city}|${ev.countryCode}`
      const existing = map.get(k)
      if (existing) {
        existing.count += 1
        if (ev.isCurrentAlert) existing.isAlert = true
      } else {
        map.set(k, { label: `${ev.city}, ${ev.countryCode}`, lat: ev.lat, lon: ev.lon, isAlert: ev.isCurrentAlert, isHome: false, count: 1 })
      }
    }
    return [...map.values()]
  }, [home, events])

  const arcs = legs.filter((l) => l.distanceKm >= 50).map((l) => {
    const fromEv = events.find((e) => e.id === l.fromEventId)
    const toEv = events.find((e) => e.id === l.toEventId)
    if (!fromEv || !toEv) return null
    const p1 = project(fromEv.lat, fromEv.lon)
    const p2 = project(toEv.lat, toEv.lon)
    const midX = (p1.x + p2.x) / 2
    const midY = Math.min(p1.y, p2.y) - Math.min(48, Math.max(16, Math.abs(p2.x - p1.x) * 0.16))
    return {
      key: `${l.fromEventId}-${l.toEventId}`,
      d: `M ${p1.x} ${p1.y} Q ${midX} ${midY} ${p2.x} ${p2.y}`,
      assessment: l.assessment,
    }
  }).filter(Boolean) as Array<{ key: string; d: string; assessment: string }>

  return (
    <div className="overflow-hidden rounded-lg border border-sd-line bg-sd-base p-2">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          Sign-in geography &amp; travel arcs (offline equirectangular plot)
        </span>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[9.5px] text-sd-sec-mid">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sd-mint" /> Home office</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sd-cobalt" /> Baseline</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sd-sevcrit" /> Alert event</span>
        </div>
      </div>
      <svg viewBox="0 0 560 260" className="h-44 w-full sm:h-56" role="img" aria-label="Employee sign-in location map">
        <rect x="0" y="0" width="560" height="260" fill="transparent" />
        {[65, 130, 195].map((y) => (
          <line key={y} x1="0" y1={y} x2="560" y2={y} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" className="text-sd-line" />
        ))}
        {[140, 280, 420].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="260" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" className="text-sd-line" />
        ))}
        {WORLD_LAND_PATHS.map((d, i) => (
          <path key={i} d={d} className="fill-sd-surface2 stroke-sd-line" strokeWidth="0.9" />
        ))}
        {arcs.map((a) => (
          <path
            key={a.key}
            d={a.d}
            fill="none"
            strokeWidth={a.assessment === 'impossible' ? 2 : 1.4}
            strokeDasharray={a.assessment === 'impossible' ? '4 3' : '2 2'}
            className={a.assessment === 'impossible' ? 'stroke-sd-sevcrit' : a.assessment === 'borderline' ? 'stroke-sd-sevmed' : 'stroke-sd-cobalt'}
          />
        ))}
        {uniquePins.map((p) => {
          const pt = project(p.lat, p.lon)
          const colorCls = p.isAlert ? 'fill-sd-sevcrit' : p.isHome ? 'fill-sd-mint' : 'fill-sd-cobalt'
          return (
            <g key={p.label}>
              {p.isAlert ? <circle cx={pt.x} cy={pt.y} r="9" className="fill-sd-sevcrit/20" /> : null}
              <circle cx={pt.x} cy={pt.y} r={p.isAlert || p.isHome ? 4.5 : 3.5} className={cn(colorCls, 'stroke-sd-base')} strokeWidth="1.2" />
              <text x={Math.min(475, pt.x + 7)} y={Math.max(12, pt.y + 3)} className="fill-sd-ink font-mono text-[8.5px] font-medium">
                {p.label}{p.count > 0 ? ` (${p.count})` : ''}
              </text>
            </g>
          )
        })}
        {uniquePins.length === 1 ? (
          <text x={homePt.x} y={Math.min(248, homePt.y + 20)} textAnchor="middle" className="fill-sd-sec-dim font-mono text-[8px]">
            All observed sign-ins within home metro
          </text>
        ) : null}
      </svg>
    </div>
  )
}

function SignInDetail({ ev }: { ev: EntraSignInEvent }) {
  const err = decodeEntraError(ev.errorCode)
  return (
    <div className="mt-2 space-y-2.5 border-t border-sd-line-soft pt-2.5 text-[11px]">
      <div className="grid gap-1.5 sm:grid-cols-3">
        <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
          <div className="font-mono text-[9.5px] uppercase text-sd-sec-dim">Correlation / Session</div>
          <div className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[10px] text-sd-ink">
            <span className="truncate">{ev.correlationId}</span>
            <CopyMini text={ev.correlationId} label="ID" />
          </div>
          <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">session: {ev.sessionId}</div>
        </div>
        <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
          <div className="font-mono text-[9.5px] uppercase text-sd-sec-dim">Device &amp; Posture</div>
          <div className="mt-0.5 font-mono text-[10.5px] text-sd-ink">{ev.deviceDisplayName} · {ev.deviceTrust}</div>
          <div className="mt-0.5 text-[10px] text-sd-sec-mid">
            {ev.deviceOs} · {ev.deviceBrowser} · compliant: {String(ev.deviceCompliant)} · managed: {String(ev.deviceManaged)}
          </div>
        </div>
        <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
          <div className="font-mono text-[9.5px] uppercase text-sd-sec-dim">Auth &amp; MFA Detail</div>
          <div className="mt-0.5 font-mono text-[10px] text-sd-ink">{ev.authRequirement}</div>
          <div className="mt-0.5 text-[10px] text-sd-sec-mid">{ev.mfaDetail}</div>
        </div>
      </div>

      <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[9.5px] uppercase text-sd-sec-dim">
            Error Code {err.code} ({err.short}) — {err.category}
          </span>
          <span className="font-mono text-[9.5px] text-sd-sec-mid">Token issuer: {ev.tokenIssuerType}</span>
        </div>
        <p className="mt-1 text-[11px] text-sd-ink">{err.meaning}</p>
        <p className="mt-0.5 text-[10.5px] text-sd-sec-mid"><strong className="text-sd-sec-strong">Analyst check:</strong> {err.analystCheck}</p>
      </div>

      <div>
        <div className="mb-1 font-mono text-[9.5px] uppercase text-sd-sec-dim">Conditional Access policies evaluated ({ev.caPolicies.length})</div>
        <div className="grid gap-1 sm:grid-cols-2">
          {ev.caPolicies.map((p) => (
            <div key={p.name} className="flex items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 font-mono text-[10px]">
              <span className="truncate text-sd-ink">{p.name}</span>
              <span className={cn(
                'shrink-0 font-semibold uppercase',
                p.result === 'success' ? 'text-sd-mint-text' : p.result === 'failure' ? 'text-sd-sevcrit' : 'text-sd-sevmed',
              )}>
                {p.result}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function EntraInvestigationPanel({
  alert,
  allAlerts = [],
  onPivot,
}: {
  alert: QueueAlertLite
  allAlerts?: QueueAlertLite[]
  onPivot?: (value: string) => void
}) {
  const [subTab, setSubTab] = useState<SubTab>('profile')
  const [signInFilter, setSignInFilter] = useState<SignInFilter>('all')
  const [signInSearch, setSignInSearch] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>('si-current-alert')
  const [siemId, setSiemId] = useState<'sentinel' | 'splunk' | 'secops' | 'crowdstrike' | 'elastic'>('sentinel')
  const [errorQuery, setErrorQuery] = useState('')

  const dossier = useMemo(() => buildEntraInvestigation(alert), [alert])
  const { profile, signIns, travelLegs, auditLogs, ueba, siemPlaybooks, investigationChecklist } = dossier

  const filteredSignIns = useMemo(() => {
    const q = signInSearch.trim().toLowerCase()
    return signIns.filter((s) => {
      if (signInFilter === 'interactive' && !s.interactive) return false
      if (signInFilter === 'noninteractive' && s.interactive) return false
      if (signInFilter === 'failures' && s.errorCode === 0) return false
      if (signInFilter === 'alert' && !s.isCurrentAlert) return false
      if (q) {
        const blob = `${s.ipAddress} ${s.asn} ${s.city} ${s.country} ${s.appDisplayName} ${s.errorCode} ${s.statusLabel} ${s.deviceDisplayName} ${s.correlationId}`.toLowerCase()
        if (!blob.includes(q)) return false
      }
      return true
    })
  }, [signIns, signInFilter, signInSearch])

  const relatedQueue = useMemo(() => {
    const u = (alert.username ?? '').toLowerCase()
    const ip = (alert.srcIP ?? '').toLowerCase()
    return allAlerts.filter((other) => {
      if (other.id === alert.id) return false
      const sameUser = u && (other.username ?? '').toLowerCase() === u
      const sameIp = ip && (other.srcIP ?? '').toLowerCase() === ip
      return sameUser || sameIp
    }).slice(0, 12)
  }, [allAlerts, alert.id, alert.username, alert.srcIP])

  const filteredErrors = useMemo(() => {
    const q = errorQuery.trim().toLowerCase()
    if (!q) return ENTRA_ERROR_CODES
    return ENTRA_ERROR_CODES.filter((e) =>
      `${e.code} ${e.short} ${e.category} ${e.meaning} ${e.analystCheck}`.toLowerCase().includes(q),
    )
  }, [errorQuery])

  const activeSiem = siemPlaybooks.find((s) => s.platformId === siemId) ?? siemPlaybooks[0]!
  const impossibleCount = travelLegs.filter((l) => l.assessment === 'impossible').length

  const SUBTABS: Array<{ id: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'profile', label: 'Profile & Roles', icon: Users },
    { id: 'signins', label: `Sign-ins (${signIns.length})`, icon: KeyRound },
    { id: 'locations', label: impossibleCount ? `Locations (${impossibleCount}!)` : 'Locations', icon: Globe },
    { id: 'ueba', label: 'Audit & UEBA', icon: Shield },
    { id: 'siems', label: 'Other SIEMs (5)', icon: Layers },
    { id: 'queue', label: `Queue (${relatedQueue.length})`, icon: Search },
  ]

  return (
    <div className="space-y-3">
      {/* Header identity summary card */}
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Fingerprint className="h-4 w-4 text-sd-cobalt" aria-hidden />
              <h3 className="truncate text-[13.5px] font-semibold text-sd-ink">{profile.displayName}</h3>
              <span className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-sd-sec-mid">
                SIMULATED · Entra ID
              </span>
              {profile.splunkWatchList ? (
                <span className="rounded border border-sd-sevmed/40 bg-sd-sevmed/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-sd-sevmed">
                  Watchlist
                </span>
              ) : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10.5px] text-sd-sec-mid">
              <span>{profile.userPrincipalName}</span>
              <CopyMini text={profile.userPrincipalName} label="UPN" />
              <span>· {profile.jobTitle} ({profile.department})</span>
              <span>· Mgr: {profile.manager}</span>
              <span>· {profile.officeLocation}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-right font-mono text-[10px]">
            <div className="rounded border border-sd-line-soft bg-sd-surface2/60 px-2 py-1">
              <div className="text-[8.5px] uppercase text-sd-sec-dim">Tier / Blast</div>
              <div className="font-semibold text-sd-ink">{profile.privilegeTier} · {profile.blastRadius}</div>
            </div>
            <div className="rounded border border-sd-line-soft bg-sd-surface2/60 px-2 py-1">
              <div className="text-[8.5px] uppercase text-sd-sec-dim">RBA Score</div>
              <div className="font-semibold tabular-nums text-sd-ink">{profile.rbaRiskScore}/100</div>
            </div>
            <div className="rounded border border-sd-line-soft bg-sd-surface2/60 px-2 py-1">
              <div className="mb-0.5 text-[8.5px] uppercase text-sd-sec-dim">User / Sign-In Risk</div>
              <div className="flex items-center gap-1">
                <RiskChip level={profile.userRiskLevel} />
                <RiskChip level={profile.signInRiskLevel} />
              </div>
            </div>
          </div>
        </div>

        {/* Sub-tab bar */}
        <div className="mt-3 flex flex-wrap gap-1 border-t border-sd-line-soft pt-2.5">
          {SUBTABS.map((t) => {
            const Icon = t.icon
            const active = subTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors',
                  active
                    ? 'border-sd-ink bg-sd-ink text-sd-base'
                    : 'border-sd-line bg-sd-surface2/50 text-sd-sec hover:border-sd-line-hi hover:text-sd-ink',
                )}
              >
                <Icon className="h-3 w-3" aria-hidden />
                {t.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* ---- Profile & Roles ---- */}
      {subTab === 'profile' ? (
        <div className="space-y-3">
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Object ID', profile.objectId, true],
              ['SAM Account', profile.onPremisesSamAccountName, true],
              ['On-Prem SID', profile.onPremisesSid, true],
              ['Employee ID / Type', `${profile.employeeId} · ${profile.employeeType}`, false],
              ['Hybrid Sync', profile.onPremisesSyncEnabled ? 'Enabled (AD → Entra)' : 'Cloud-only', false],
              ['Account Enabled', profile.accountEnabled ? 'Yes' : 'Disabled', false],
              ['Password Changed', fmtUtc(profile.lastPasswordChangeDateTime), true],
              ['Splunk ES Priority', `${profile.splunkPriority.toUpperCase()} · ${profile.department}`, false],
            ].map(([k, v, mono]) => (
              <div key={String(k)} className="rounded border border-sd-line-soft bg-sd-surface p-2">
                <div className="font-mono text-[9px] uppercase tracking-[0.06em] text-sd-sec-dim">{k}</div>
                <div className={cn('mt-0.5 truncate text-[11px] text-sd-ink', mono && 'font-mono text-[10px]')} title={String(v)}>
                  {v}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
              <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                <ShieldAlert className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Entra Directory Roles &amp; PIM ({profile.roles.length})
              </div>
              <ul className="space-y-1.5">
                {profile.roles.map((r) => (
                  <li key={r.roleName} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/50 px-2.5 py-1.5 text-[11px]">
                    <div>
                      <div className="font-medium text-sd-ink">{r.roleName}</div>
                      <div className="font-mono text-[9.5px] text-sd-sec-mid">scope: {r.scope} · last active {fmtUtc(r.lastActivated)}</div>
                    </div>
                    <span className={cn(
                      'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                      r.privileged ? 'border-sd-sevmed/40 bg-sd-sevmed/10 text-sd-sevmed' : 'border-sd-line bg-sd-surface text-sd-sec-mid',
                    )}>
                      {r.assignmentType}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                Groups ({profile.groups.length})
              </div>
              <ul className="space-y-1">
                {profile.groups.map((g) => (
                  <li key={g.name} className="rounded border border-sd-line-soft bg-sd-surface2/40 px-2 py-1 text-[11px]">
                    <span className="font-mono text-[10.5px] font-semibold text-sd-ink">{g.name}</span>
                    <span className="ml-1.5 font-mono text-[9px] uppercase text-sd-sec-dim">{g.type}</span>
                    <div className="text-[10px] text-sd-sec-mid">{g.purpose}</div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
                <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                  <Laptop className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Registered Devices ({profile.devices.length})
                </div>
                <ul className="space-y-1.5">
                  {profile.devices.map((d) => (
                    <li key={d.deviceId} className="rounded border border-sd-line-soft bg-sd-surface2/50 px-2.5 py-1.5 text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-sd-ink">{d.displayName}</span>
                        <span className="font-mono text-[9.5px] text-sd-mint-text">{d.isCompliant ? 'Compliant' : 'Non-compliant'}</span>
                      </div>
                      <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">{d.os} · {d.trustType} · {d.mdm}</div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
                <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                  <Smartphone className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> MFA Methods ({profile.mfaMethods.length})
                </div>
                <ul className="space-y-1.5">
                  {profile.mfaMethods.map((m) => (
                    <li key={m.method} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/50 px-2.5 py-1.5 text-[11px]">
                      <div>
                        <div className="font-medium text-sd-ink">{m.method}{m.isDefault ? ' (default)' : ''}</div>
                        <div className="font-mono text-[9.5px] text-sd-sec-mid">last used {fmtUtc(m.lastUsed)}</div>
                      </div>
                      <span className={cn(
                        'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                        m.phishingResistant
                          ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text'
                          : m.state === 'Weak / Legacy'
                            ? 'border-sd-sevmed/40 bg-sd-sevmed/10 text-sd-sevmed'
                            : 'border-sd-line bg-sd-surface text-sd-sec-mid',
                      )}>
                        {m.phishingResistant ? 'Phishing-resistant' : m.state}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
            <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
              Risk-Based Alerting (RBA) breakdown — neutral public signals only
            </div>
            <div className="flex flex-wrap gap-1.5">
              {profile.rbaFactors.map((f) => (
                <span key={f.label} className="rounded border border-sd-line bg-sd-surface2 px-2 py-1 font-mono text-[10px] text-sd-ink">
                  +{f.points} <span className="text-sd-sec-mid">{f.label}</span>
                </span>
              ))}
            </div>
            <ul className="mt-2.5 space-y-1 border-t border-sd-line-soft pt-2 text-[11px] text-sd-sec-mid">
              {investigationChecklist.map((step, i) => (
                <li key={step} className="flex gap-2">
                  <span className="font-mono text-[10px] text-sd-cobalt-text">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* ---- Sign-ins & Logs ---- */}
      {subTab === 'signins' ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {([
                ['all', 'All'],
                ['interactive', 'Interactive'],
                ['noninteractive', 'Non-interactive'],
                ['failures', 'Failures / MFA'],
                ['alert', 'Current alert'],
              ] as Array<[SignInFilter, string]>).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSignInFilter(k)}
                  className={cn(
                    'rounded border px-2 py-0.5 font-mono text-[10px]',
                    signInFilter === k ? 'border-sd-cobalt bg-sd-cobalt/12 font-semibold text-sd-cobalt-text' : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-sd-sec-dim" aria-hidden />
              <input
                value={signInSearch}
                onChange={(e) => setSignInSearch(e.target.value)}
                placeholder="Filter IP, ASN, city, code…"
                className="h-7 w-full rounded border border-sd-line bg-sd-base pl-7 pr-2 font-mono text-[10.5px] text-sd-ink outline-none focus:border-sd-cobalt"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            {filteredSignIns.map((ev) => {
              const open = expandedId === ev.id
              return (
                <div
                  key={ev.id}
                  className={cn(
                    'rounded-lg border p-2.5 transition-colors',
                    ev.isCurrentAlert ? 'border-sd-sevcrit/40 bg-sd-sevcrit/5' : 'border-sd-line bg-sd-surface',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : ev.id)}
                    className="flex w-full flex-wrap items-center gap-2 text-left text-[11px]"
                  >
                    {open ? <ChevronDown className="h-3.5 w-3.5 text-sd-sec" /> : <ChevronRight className="h-3.5 w-3.5 text-sd-sec" />}
                    {ev.errorCode === 0 ? <CheckCircle2 className="h-3.5 w-3.5 text-sd-mint-text" /> : <XCircle className="h-3.5 w-3.5 text-sd-sevcrit" />}
                    <span className="font-mono text-[10px] text-sd-sec-mid">{fmtUtc(ev.ts)}</span>
                    <span className="rounded border border-sd-line-soft bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-strong">{ev.logTable}</span>
                    <span className="font-medium text-sd-ink">{ev.appDisplayName}</span>
                    <span className="font-mono text-[10px] text-sd-sec-mid">{ev.city}, {ev.countryCode} · {ev.ipAddress} ({ev.asn})</span>
                    <span className="ml-auto flex items-center gap-1.5">
                      <span className="font-mono text-[9.5px] text-sd-sec-strong">code {ev.errorCode}</span>
                      <RiskChip level={ev.riskLevelDuringSignIn} />
                    </span>
                  </button>
                  {open ? <SignInDetail ev={ev} /> : null}
                </div>
              )
            })}
            {!filteredSignIns.length ? (
              <p className="rounded border border-dashed border-sd-line p-4 text-center text-[11.5px] text-sd-sec-mid">No sign-in rows match the current filter.</p>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ---- Locations & Travel ---- */}
      {subTab === 'locations' ? (
        <div className="space-y-3">
          <GeoTravelMap home={profile.homeGeo} events={signIns} legs={travelLegs} />
          <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
            <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
              <MapPin className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Haversine distance &amp; travel velocity analysis
            </div>
            <div className="space-y-1.5">
              {travelLegs.map((l) => (
                <div key={`${l.fromEventId}-${l.toEventId}`} className="rounded border border-sd-line-soft bg-sd-surface2/50 p-2.5 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-sd-ink">{l.fromLabel} → {l.toLabel}</span>
                    <span className={cn(
                      'rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase',
                      l.assessment === 'impossible'
                        ? 'border-sd-sevcrit/40 bg-sd-sevcrit/10 text-sd-sevcrit'
                        : l.assessment === 'borderline'
                          ? 'border-sd-sevmed/40 bg-sd-sevmed/10 text-sd-sevmed'
                          : 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
                    )}>
                      {l.assessment}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-sd-sec-strong">
                    {l.distanceKm.toLocaleString()} km · {l.elapsedHours}h elapsed · implied {l.impliedSpeedKmh.toLocaleString()} km/h
                  </div>
                  <p className="mt-1 text-[10.5px] text-sd-sec-mid">{l.analystNote}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* ---- Audit & UEBA ---- */}
      {subTab === 'ueba' ? (
        <div className="space-y-3">
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
              <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                Sentinel BehaviorAnalytics — UsersInsights
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ueba.usersInsights.map((i) => (
                  <div key={i.label} className="rounded border border-sd-line-soft bg-sd-surface2/50 p-2 font-mono text-[10px]">
                    <div className="text-[9px] text-sd-sec-dim">{i.label}</div>
                    <div className={cn('mt-0.5 font-semibold', i.flag ? 'text-sd-sevmed' : 'text-sd-ink')}>{i.value}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                ActivityInsights (30d dynamic baseline)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ueba.activityInsights.map((i) => (
                  <div key={i.label} className="rounded border border-sd-line-soft bg-sd-surface2/50 p-2 font-mono text-[10px]">
                    <div className="text-[9px] text-sd-sec-dim">{i.label}</div>
                    <div className={cn('mt-0.5 font-semibold', i.flag ? 'text-sd-sevmed' : 'text-sd-ink')}>{i.value}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
              <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                Entra ID AuditLogs ({auditLogs.length})
              </div>
              <ul className="space-y-1.5">
                {auditLogs.map((a) => (
                  <li key={a.id} className="rounded border border-sd-line-soft bg-sd-surface2/50 p-2 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-sd-ink">{a.activityDisplayName}</span>
                      <span className="font-mono text-[9px] text-sd-sec-dim">{fmtUtc(a.ts)}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">{a.category} · by {a.initiatedBy} → {a.target}</div>
                    <p className="mt-0.5 text-[10px] text-sd-sec-mid">{a.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
            <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
              Peer-cohort baseline comparison
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-sd-line font-mono text-[9.5px] uppercase text-sd-sec-dim">
                  <tr>
                    <th className="py-1.5 pr-3">Metric</th>
                    <th className="py-1.5 pr-3">30d Peer Baseline</th>
                    <th className="py-1.5 pr-3">Observed</th>
                    <th className="py-1.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sd-line-soft">
                  {ueba.peerComparison.map((r) => (
                    <tr key={r.metric}>
                      <td className="py-1.5 pr-3 font-medium text-sd-ink">{r.metric}</td>
                      <td className="py-1.5 pr-3 font-mono text-[10px] text-sd-sec-mid">{r.peerBaseline}</td>
                      <td className="py-1.5 pr-3 font-mono text-[10px] text-sd-ink">{r.observed}</td>
                      <td className="py-1.5">
                        <span className={cn(
                          'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                          r.status === 'normal' ? 'border-sd-mint/40 text-sd-mint-text' : 'border-sd-sevmed/40 text-sd-sevmed',
                        )}>
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* ---- Cross-SIEM Playbooks ---- */}
      {subTab === 'siems' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {siemPlaybooks.map((s) => (
              <button
                key={s.platformId}
                type="button"
                onClick={() => setSiemId(s.platformId)}
                className={cn(
                  'rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors',
                  siemId === s.platformId
                    ? 'border-sd-cobalt bg-sd-cobalt/12 text-sd-cobalt-text'
                    : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink',
                )}
              >
                {s.platform} <span className="font-mono text-[9px] opacity-75">({s.language})</span>
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-[13px] font-semibold text-sd-ink">{activeSiem.platform}</h4>
                <p className="mt-0.5 text-[11.5px] text-sd-sec-mid">{activeSiem.workflowSummary}</p>
              </div>
              <CopyMini text={activeSiem.query} label={`Copy ${activeSiem.language}`} />
            </div>
            <pre className="mt-2.5 overflow-x-auto rounded-md border border-sd-line bg-sd-base p-3 font-mono text-[10.5px] leading-relaxed text-sd-ink">
              {activeSiem.query}
            </pre>
            <ul className="mt-2.5 space-y-1 text-[11px] text-sd-sec-strong">
              {activeSiem.checks.map((c) => (
                <li key={c} className="flex gap-1.5">
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sd-cobalt" aria-hidden />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* ---- Queue Correlation & Entra Error Code Decoder ---- */}
      {subTab === 'queue' ? (
        <div className="space-y-3">
          <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
            <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
              Other live queue alerts sharing user or source IP ({relatedQueue.length})
            </div>
            {!relatedQueue.length ? (
              <p className="text-[11.5px] text-sd-sec-mid">No other alerts in the current open queue share this username or source IP.</p>
            ) : (
              <ul className="space-y-1.5">
                {relatedQueue.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/50 px-2.5 py-1.5 text-[11px]">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-sd-ink">{o.title}</div>
                      <div className="font-mono text-[9.5px] text-sd-sec-mid">{o.id} · {o.username ?? '—'} · {o.srcIP ?? '—'} · {o.severity ?? '—'}</div>
                    </div>
                    {onPivot && o.username ? (
                      <button
                        type="button"
                        onClick={() => onPivot(o.username!)}
                        className="rounded border border-sd-line px-2 py-0.5 font-mono text-[9.5px] text-sd-cobalt-text hover:border-sd-cobalt"
                      >
                        Pivot
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                <AlertTriangle className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Entra ID Error Code Decoder ({filteredErrors.length})
              </span>
              <input
                value={errorQuery}
                onChange={(e) => setErrorQuery(e.target.value)}
                placeholder="Search e.g. 50074, MFA, CA…"
                className="h-7 w-full rounded border border-sd-line bg-sd-base px-2.5 font-mono text-[10.5px] text-sd-ink outline-none focus:border-sd-cobalt sm:w-52"
              />
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {filteredErrors.map((e) => (
                <div key={e.code} className="rounded border border-sd-line-soft bg-sd-surface2/50 p-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="font-semibold text-sd-ink">AADSTS{e.code} — {e.short}</span>
                    <span className="uppercase text-sd-sec-dim">{e.category}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] text-sd-ink">{e.meaning}</p>
                  <p className="mt-0.5 text-[10px] text-sd-sec-mid">{e.analystCheck}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
