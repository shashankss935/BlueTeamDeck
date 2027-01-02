'use client'

// ============================================================
// Microsoft Sentinel / Entra ID & Cross-SIEM Entity Workbench
// Version 3 — 11 accessible sub-tabs, offline SVG map & graph,
// Unified Timeline Playback, CA What-If Simulator, Evidence Pins,
// 10 SIEM/IdP/CLI playbooks, 24 Entra error codes, raw JSON/CSV/MD.
// Uses ONLY public alert fields (100% spoiler-free, SIMULATED).
// Strictly enforces guided={false} by hiding checklists, tips,
// travel notes, and playbook checks while keeping raw telemetry.
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import {
  Activity, AlertTriangle, CheckCircle2, ChevronDown, ChevronRight,
  Clock, Download, FileText, Fingerprint, GitCompare, Globe,
  KeyRound, Laptop, Layers, Lock, MapPin, Network, Search,
  Shield, ShieldAlert, Smartphone, Users, X, XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ENTRA_CONTAINMENT_ACTIONS,
  ENTRA_ERROR_CODES,
  IDENTITY_MITRE_COVERAGE,
  buildEntraInvestigation,
  diffSignInEvents,
  formatInvestigationMarkdown,
  formatSignInsCsv,
  type EntraAlertInput,
  type SiemPivotBlock,
} from '@/lib/soc/shared/entra-investigation'
import {
  BlastRadiusGraph,
  CopyMini,
  GeoTravelMap,
  PinButtons,
  RiskChip,
  SignInDetail,
  TimelinePlayback,
  fmtUtc,
  type EvidenceStance,
} from './entra-investigation-views'

type SubTab =
  | 'profile'
  | 'signins'
  | 'diff'
  | 'timeline'
  | 'locations'
  | 'oauth'
  | 'ueba'
  | 'graph'
  | 'contain'
  | 'siems'
  | 'queue'

type SignInFilter = 'all' | 'interactive' | 'noninteractive' | 'failures' | 'alert'

type PinnedEvidence = { id: string; label: string; stance: EvidenceStance }

const pinsStorageKey = (alertId: string) => `soc-entra-pins-v1:${alertId}`
const containStorageKey = (alertId: string) => `soc-entra-contain-v1:${alertId}`

function loadEntraPins(alertId: string): PinnedEvidence[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(pinsStorageKey(alertId))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (p): p is PinnedEvidence =>
        !!p &&
        typeof p === 'object' &&
        typeof (p as PinnedEvidence).id === 'string' &&
        typeof (p as PinnedEvidence).label === 'string' &&
        ((p as PinnedEvidence).stance === 'FOR' || (p as PinnedEvidence).stance === 'AGAINST' || (p as PinnedEvidence).stance === 'UNKNOWN'),
    )
  } catch {
    return []
  }
}

function saveEntraPins(alertId: string, pins: PinnedEvidence[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(pinsStorageKey(alertId), JSON.stringify(pins))
  } catch { /* quota / private mode */ }
}

function loadEntraContain(alertId: string): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(containStorageKey(alertId))
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((x): x is string => typeof x === 'string'))
  } catch {
    return new Set()
  }
}

function saveEntraContain(alertId: string, items: Set<string>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(containStorageKey(alertId), JSON.stringify([...items]))
  } catch { /* quota / private mode */ }
}

interface QueueAlertLite extends EntraAlertInput {
  title: string
  status?: string
  type?: string
}

export function EntraInvestigationPanel({
  alert,
  allAlerts = [],
  onPivot,
  guided = true,
}: {
  alert: QueueAlertLite
  allAlerts?: QueueAlertLite[]
  onPivot?: (value: string) => void
  guided?: boolean
}) {
  const [subTab, setSubTab] = useState<SubTab>('profile')
  const [signInFilter, setSignInFilter] = useState<SignInFilter>('all')
  const [signInSearch, setSignInSearch] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>('si-current-alert')
  const [diffBaseId, setDiffBaseId] = useState('si-base-0')
  const [diffTargetId, setDiffTargetId] = useState('si-current-alert')
  const [siemId, setSiemId] = useState<SiemPivotBlock['platformId']>('sentinel')
  const [errorQuery, setErrorQuery] = useState('')
  const [errCat, setErrCat] = useState<string>('all')
  const [pinned, setPinned] = useState<PinnedEvidence[]>([])
  const [checkedContain, setCheckedContain] = useState<Set<string>>(() => new Set())
  const [mdCopied, setMdCopied] = useState(false)

  useEffect(() => {
    setPinned(loadEntraPins(alert.id))
    setCheckedContain(loadEntraContain(alert.id))
  }, [alert.id])

  const dossier = useMemo(() => buildEntraInvestigation(alert), [alert])
  const {
    profile, signIns, riskDetections, oauthGrants, m365Activities,
    travelLegs, auditLogs, ueba, entityGraph, timeline, siemPlaybooks,
    investigationChecklist,
  } = dossier

  const hasPhishingResistantMfa = profile.mfaMethods.some((m) => m.phishingResistant)

  const pinEvidence = (label: string, stance: EvidenceStance) => {
    setPinned((prev) => {
      const idx = prev.findIndex((p) => p.label === label)
      let next: PinnedEvidence[]
      if (idx >= 0) {
        next = [...prev]
        next[idx] = { ...next[idx]!, stance }
      } else {
        next = [...prev, { id: `pin-${prev.length}-${Date.now()}`, label, stance }]
      }
      saveEntraPins(alert.id, next)
      return next
    })
  }

  const removePin = (id: string) => setPinned((prev) => {
    const next = prev.filter((p) => p.id !== id)
    saveEntraPins(alert.id, next)
    return next
  })

  const toggleContain = (id: string) => setCheckedContain((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    saveEntraContain(alert.id, next)
    return next
  })

  const filteredSignIns = useMemo(() => {
    const q = signInSearch.trim().toLowerCase()
    return signIns.filter((s) => {
      if (signInFilter === 'interactive' && !s.interactive) return false
      if (signInFilter === 'noninteractive' && s.interactive) return false
      if (signInFilter === 'failures' && s.errorCode === 0) return false
      if (signInFilter === 'alert' && !s.isCurrentAlert) return false
      if (q) {
        const blob = `${s.ipAddress} ${s.asn} ${s.city} ${s.country} ${s.appDisplayName} ${s.errorCode} ${s.statusLabel} ${s.deviceDisplayName} ${s.correlationId} ${s.uniqueTokenIdentifier} ${s.originalTransferMethod}`.toLowerCase()
        if (!blob.includes(q)) return false
      }
      return true
    })
  }, [signIns, signInFilter, signInSearch])

  const diffRows = useMemo(() => {
    const b = signIns.find((s) => s.id === diffBaseId) ?? signIns[signIns.length - 1]
    const t = signIns.find((s) => s.id === diffTargetId) ?? signIns[0]
    if (!b || !t) return []
    return diffSignInEvents(b, t)
  }, [signIns, diffBaseId, diffTargetId])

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
    return ENTRA_ERROR_CODES.filter((e) => {
      if (errCat !== 'all' && e.category !== errCat) return false
      if (!q) return true
      // Strict Guide OFF enforcement: never match hidden analystCheck tips when guided=false
      const hay = guided
        ? `${e.code} ${e.short} ${e.category} ${e.meaning} ${e.analystCheck}`
        : `${e.code} ${e.short} ${e.category} ${e.meaning}`
      return hay.toLowerCase().includes(q)
    })
  }, [errorQuery, errCat, guided])

  const activeSiem = siemPlaybooks.find((s) => s.platformId === siemId) ?? siemPlaybooks[0]!
  const impossibleCount = travelLegs.filter((l) => l.assessment === 'impossible').length
  const highOAuthCount = oauthGrants.filter((g) => g.scopeRisk === 'High' || g.scopeRisk === 'Critical').length
  const currentSignIn = signIns.find((s) => s.isCurrentAlert) ?? signIns[0]

  const copyTicketMd = () => {
    const md = formatInvestigationMarkdown({
      alertId: alert.id,
      upn: profile.userPrincipalName,
      displayName: profile.displayName,
      department: profile.department,
      privilegeTier: profile.privilegeTier,
      blastRadius: profile.blastRadius,
      rbaRiskScore: profile.rbaRiskScore,
      currentIp: currentSignIn?.ipAddress ?? '—',
      currentLocation: currentSignIn ? `${currentSignIn.city}, ${currentSignIn.countryCode}` : '—',
      impossibleLegs: impossibleCount,
      oauthHighRiskCount: highOAuthCount,
      pinnedEvidence: pinned.map((p) => ({ label: p.label, stance: p.stance })),
    })
    void navigator.clipboard?.writeText(md).then(() => {
      setMdCopied(true)
      window.setTimeout(() => setMdCopied(false), 1400)
    }).catch(() => {})
  }

  const downloadCsv = () => {
    const csv = formatSignInsCsv(signIns, profile.userPrincipalName)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `entra-signins-${alert.id.replace(/[^a-zA-Z0-9_-]/g, '')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const SUBTABS: Array<{ id: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'profile', label: 'Profile', icon: Users },
    { id: 'signins', label: `Sign-ins (${signIns.length})`, icon: KeyRound },
    { id: 'diff', label: 'Diff', icon: GitCompare },
    { id: 'timeline', label: `Timeline (${timeline.length})`, icon: Clock },
    { id: 'locations', label: impossibleCount ? `Locations (${impossibleCount}!)` : 'Locations', icon: Globe },
    { id: 'oauth', label: `OAuth & Risk (${oauthGrants.length + riskDetections.length})`, icon: Activity },
    { id: 'ueba', label: 'Audit & UEBA', icon: Shield },
    { id: 'graph', label: 'Graph', icon: Network },
    { id: 'contain', label: 'Contain', icon: Lock },
    { id: 'siems', label: `SIEMs (${siemPlaybooks.length})`, icon: Layers },
    { id: 'queue', label: `Queue (${relatedQueue.length})`, icon: Search },
  ]

  const onTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    e.stopPropagation()
    const nextIdx = e.key === 'ArrowRight'
      ? (idx + 1) % SUBTABS.length
      : (idx - 1 + SUBTABS.length) % SUBTABS.length
    setSubTab(SUBTABS[nextIdx]!.id)
  }

  return (
    <div className="space-y-3">
      {/* Header identity card + export toolbar */}
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Fingerprint className="h-4 w-4 text-sd-cobalt" aria-hidden />
              <h3 className="truncate text-[13.5px] font-semibold text-sd-ink">{profile.displayName}</h3>
              <span className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-sd-sec-mid">
                SIMULATED · Entra ID v3
              </span>
              {profile.splunkWatchList ? (
                <span className="rounded border border-sd-sevmed/40 bg-sd-sevmed/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-sd-sevmed">
                  Watchlist
                </span>
              ) : null}
              {!guided ? (
                <span className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] uppercase text-sd-sec-dim">
                  Guide OFF · Raw telemetry only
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

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={copyTicketMd}
              className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface2 px-2 py-1 font-mono text-[10px] font-medium text-sd-ink hover:border-sd-line-hi focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
            >
              <FileText className="h-3 w-3" aria-hidden />
              {mdCopied ? 'Copied MD' : 'Copy Ticket MD'}
            </button>
            <button
              type="button"
              onClick={downloadCsv}
              className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface2 px-2 py-1 font-mono text-[10px] font-medium text-sd-ink hover:border-sd-line-hi focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
            >
              <Download className="h-3 w-3" aria-hidden /> CSV
            </button>
          </div>
        </div>

        {/* Summary KPI strip + MITRE jump pills */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-sd-line-soft pt-2">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <span className="rounded border border-sd-line-soft bg-sd-surface2/60 px-2 py-0.5 text-sd-ink">
              Tier: <strong>{profile.privilegeTier}</strong> · Blast: <strong>{profile.blastRadius}</strong>
            </span>
            <span className="rounded border border-sd-line-soft bg-sd-surface2/60 px-2 py-0.5 tabular-nums text-sd-ink">
              RBA: <strong>{profile.rbaRiskScore}/100</strong>
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface2/60 px-2 py-0.5">
              User <RiskChip level={profile.userRiskLevel} /> Sign-In <RiskChip level={profile.signInRiskLevel} />
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {IDENTITY_MITRE_COVERAGE.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSubTab(m.targetSubTab)}
                title={`${m.name} (${m.tactic}) — ${m.telemetry}`}
                className="rounded border border-sd-line-soft bg-sd-surface2/40 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-strong hover:border-sd-cobalt hover:text-sd-cobalt-text"
              >
                {m.id}
              </button>
            ))}
          </div>
        </div>

        {/* Pinned Evidence Tray */}
        {pinned.length ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-sd-line-soft pt-2">
            <span className="font-mono text-[9.5px] font-semibold uppercase text-sd-sec-dim">Pinned ({pinned.length}):</span>
            {pinned.map((p) => (
              <span
                key={p.id}
                className={cn(
                  'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9.5px]',
                  p.stance === 'FOR'
                    ? 'border-sd-sevcrit/35 bg-sd-sevcrit/10 text-sd-sevcrit'
                    : p.stance === 'AGAINST'
                      ? 'border-sd-mint/35 bg-sd-mint/10 text-sd-mint-text'
                      : 'border-sd-line bg-sd-surface2 text-sd-sec-strong',
                )}
              >
                <strong>{p.stance}</strong> <span className="max-w-[200px] truncate">{p.label}</span>
                <button type="button" onClick={() => removePin(p.id)} aria-label="Remove pin" className="opacity-70 hover:opacity-100">
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        {/* Accessible sub-tab bar */}
        <div role="tablist" aria-label="Entra ID investigation views" className="mt-2.5 flex flex-wrap gap-1 border-t border-sd-line-soft pt-2.5">
          {SUBTABS.map((t, idx) => {
            const Icon = t.icon
            const active = subTab === t.id
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onKeyDown={(e) => onTabKeyDown(e, idx)}
                onClick={() => setSubTab(t.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt',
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

      {/* ---- Profile & Hybrid Sync ---- */}
      {subTab === 'profile' ? (
        <div role="tabpanel" className="space-y-3">
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Object ID', profile.objectId, true],
              ['SAM Account', profile.onPremisesSamAccountName, true],
              ['On-Prem SID', profile.onPremisesSid, true],
              ['Employee ID / Type', `${profile.employeeId} · ${profile.employeeType}`, false],
              ['Hybrid Sync', `${profile.hybridSync.syncHealth} · ${profile.hybridSync.adDomain}`, false],
              ['Kerberos / UAC', `${profile.hybridSync.kerberosEncryption}`, false],
              ['Password Changed', fmtUtc(profile.lastPasswordChangeDateTime), true],
              ['Last DirSync', fmtUtc(profile.hybridSync.lastDirSyncTime), true],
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
                <ShieldAlert className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Directory Roles &amp; PIM ({profile.roles.length})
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
              Risk-Based Alerting (RBA) breakdown — neutral public signals
            </div>
            <div className="flex flex-wrap gap-1.5">
              {profile.rbaFactors.map((f) => (
                <span key={f.label} className="rounded border border-sd-line bg-sd-surface2 px-2 py-1 font-mono text-[10px] text-sd-ink">
                  +{f.points} <span className="text-sd-sec-mid">{f.label}</span>
                </span>
              ))}
            </div>
            {guided ? (
              <ul className="mt-2.5 space-y-1 border-t border-sd-line-soft pt-2 text-[11px] text-sd-sec-mid">
                {investigationChecklist.map((step, i) => (
                  <li key={step} className="flex gap-2">
                    <span className="font-mono text-[10px] text-sd-cobalt-text">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ---- Sign-ins ---- */}
      {subTab === 'signins' ? (
        <div role="tabpanel" className="space-y-2.5">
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
            <div className="relative w-full sm:w-60">
              <Search className="absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-sd-sec-dim" aria-hidden />
              <input
                value={signInSearch}
                onChange={(e) => setSignInSearch(e.target.value)}
                placeholder="Filter IP, ASN, city, token, code…"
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
                  {open ? (
                    <SignInDetail
                      ev={ev}
                      upn={profile.userPrincipalName}
                      guided={guided}
                      hasPhishingResistantMfa={hasPhishingResistantMfa}
                      onPin={pinEvidence}
                    />
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      {/* ---- Sign-in Diff ---- */}
      {subTab === 'diff' ? (
        <div role="tabpanel" className="space-y-2.5 rounded-lg border border-sd-line bg-sd-surface p-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <label className="flex items-center gap-1.5 text-sd-sec-strong">
              Baseline:
              <select value={diffBaseId} onChange={(e) => setDiffBaseId(e.target.value)} className="rounded border border-sd-line bg-sd-base px-2 py-1 text-sd-ink">
                {signIns.map((s) => (
                  <option key={s.id} value={s.id}>{s.id} · {s.city} ({s.errorCode})</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-sd-sec-strong">
              Target:
              <select value={diffTargetId} onChange={(e) => setDiffTargetId(e.target.value)} className="rounded border border-sd-line bg-sd-base px-2 py-1 text-sd-ink">
                {signIns.map((s) => (
                  <option key={s.id} value={s.id}>{s.id} · {s.city} ({s.errorCode})</option>
                ))}
              </select>
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-sd-line font-mono text-[9.5px] uppercase text-sd-sec-dim">
                <tr>
                  <th className="py-1.5 pr-3">Field</th>
                  <th className="py-1.5 pr-3">Baseline</th>
                  <th className="py-1.5 pr-3">Target</th>
                  <th className="py-1.5">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sd-line-soft">
                {diffRows.map((r) => (
                  <tr key={r.field} className={r.changed ? 'bg-sd-sevmed/5' : ''}>
                    <td className="py-1.5 pr-3 font-medium text-sd-ink">{r.field}</td>
                    <td className="py-1.5 pr-3 font-mono text-[10px] text-sd-sec-mid">{r.baseline}</td>
                    <td className="py-1.5 pr-3 font-mono text-[10px] text-sd-ink">{r.target}</td>
                    <td className="py-1.5 font-mono text-[9.5px] uppercase">
                      <span className={r.changed ? 'font-bold text-sd-sevmed' : 'text-sd-sec-dim'}>
                        {r.changed ? 'Changed' : 'Same'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* ---- Unified Chronological Timeline Playback ---- */}
      {subTab === 'timeline' ? (
        <div role="tabpanel">
          <TimelinePlayback timeline={timeline} onPin={pinEvidence} />
        </div>
      ) : null}

      {/* ---- Locations & Travel ---- */}
      {subTab === 'locations' ? (
        <div role="tabpanel" className="space-y-3">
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
                    <div className="flex items-center gap-2">
                      <PinButtons label={`Travel ${l.fromLabel} → ${l.toLabel} (${l.impliedSpeedKmh} km/h)`} onPin={pinEvidence} />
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
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-sd-sec-strong">
                    {l.distanceKm.toLocaleString()} km · {l.elapsedHours}h elapsed · implied {l.impliedSpeedKmh.toLocaleString()} km/h
                  </div>
                  {guided ? <p className="mt-1 text-[10.5px] text-sd-sec-mid">{l.analystNote}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* ---- OAuth, Risk Detections & M365 OfficeActivity ---- */}
      {subTab === 'oauth' ? (
        <div role="tabpanel" className="space-y-3">
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
              <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                Identity Protection Risk Detections ({riskDetections.length})
              </div>
              <ul className="space-y-1.5">
                {riskDetections.map((r) => (
                  <li key={r.id} className="rounded border border-sd-line-soft bg-sd-surface2/50 p-2.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-sd-ink">{r.riskEventType}</span>
                      <RiskChip level={r.riskLevel} />
                    </div>
                    <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">{r.table} · {r.detectionTimingType} · {r.ipAddress} ({r.location})</div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                      {guided ? <span className="text-[10px] text-sd-sec-mid">{r.additionalInfo}</span> : <span />}
                      <PinButtons label={`RiskDetection: ${r.riskEventType} (${r.riskLevel}) ${r.ipAddress}`} onPin={pinEvidence} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
              <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                OAuth2 Permission Grants ({oauthGrants.length})
              </div>
              <ul className="space-y-1.5">
                {oauthGrants.map((g) => (
                  <li key={g.id} className="rounded border border-sd-line-soft bg-sd-surface2/50 p-2.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-sd-ink">{g.appDisplayName}</span>
                      <RiskChip level={g.scopeRisk} />
                    </div>
                    <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">
                      {g.consentType} · verified: {String(g.publisherVerified)} · offline_access: {String(g.offlineAccess)}
                    </div>
                    <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-strong">scopes: {g.scopes.join(', ')}</div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                      {guided ? <span className="text-[10px] text-sd-sec-mid">{g.reviewNote}</span> : <span />}
                      <PinButtons label={`OAuth: ${g.appDisplayName} (${g.scopeRisk})`} onPin={pinEvidence} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
            <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
              M365 Post-Authentication Activity ({m365Activities.length})
            </div>
            <ul className="space-y-1.5">
              {m365Activities.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/50 px-2.5 py-1.5 text-[11px]">
                  <div>
                    <div className="font-medium text-sd-ink">
                      <span className="font-mono text-[9.5px] text-sd-sec-dim">[{m.table} / {m.workload}]</span> {m.operation}
                    </div>
                    <div className="font-mono text-[9.5px] text-sd-sec-mid">{fmtUtc(m.ts)} · {m.clientIp} · {m.objectId}</div>
                  </div>
                  <PinButtons label={`M365 ${m.workload}: ${m.operation} (${m.clientIp})`} onPin={pinEvidence} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* ---- Audit & UEBA ---- */}
      {subTab === 'ueba' ? (
        <div role="tabpanel" className="space-y-3">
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

      {/* ---- Blast-Radius Graph ---- */}
      {subTab === 'graph' ? (
        <div role="tabpanel">
          <BlastRadiusGraph graph={entityGraph} />
        </div>
      ) : null}

      {/* ---- Containment Impact Simulator ---- */}
      {subTab === 'contain' ? (
        <div role="tabpanel" className="rounded-lg border border-sd-line bg-sd-surface p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
              Entra Containment Planning Checklist (Simulation — no tenant mutations)
            </span>
            <span className="font-mono text-[9.5px] text-sd-sec-dim">
              {checkedContain.size}/{ENTRA_CONTAINMENT_ACTIONS.length} planned
            </span>
          </div>
          <div className="space-y-1.5">
            {ENTRA_CONTAINMENT_ACTIONS.map((c) => {
              const checked = checkedContain.has(c.id)
              return (
                <label
                  key={c.id}
                  className={cn(
                    'flex cursor-pointer items-start gap-2.5 rounded border p-2.5 text-[11px]',
                    checked ? 'border-sd-cobalt/50 bg-sd-cobalt/5' : 'border-sd-line-soft bg-sd-surface2/40',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleContain(c.id)}
                    className="mt-0.5 h-3.5 w-3.5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-sd-ink">{c.action}</span>
                      <span className={cn(
                        'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                        c.reversibility === 'reversible'
                          ? 'border-sd-mint/40 text-sd-mint-text'
                          : c.reversibility === 'high-impact'
                            ? 'border-sd-sevcrit/40 text-sd-sevcrit'
                            : 'border-sd-sevmed/40 text-sd-sevmed',
                      )}>
                        {c.reversibility}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">Propagation: {c.propagation}</div>
                    <p className="mt-0.5 text-[10.5px] text-sd-ink">{c.impact}</p>
                    {guided ? <p className="mt-0.5 text-[10px] text-sd-sec-mid">Prerequisite: {c.prerequisite}</p> : null}
                  </div>
                </label>
              )
            })}
          </div>
        </div>
      ) : null}

      {/* ---- 10 Cross-SIEM / IdP / CLI Playbooks ---- */}
      {subTab === 'siems' ? (
        <div role="tabpanel" className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {siemPlaybooks.map((s) => (
              <button
                key={s.platformId}
                type="button"
                onClick={() => setSiemId(s.platformId)}
                className={cn(
                  'rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt',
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
            {guided ? (
              <ul className="mt-2.5 space-y-1 text-[11px] text-sd-sec-strong">
                {activeSiem.checks.map((c) => (
                  <li key={c} className="flex gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sd-cobalt" aria-hidden />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ---- Queue Correlation & 24-Code Error Decoder ---- */}
      {subTab === 'queue' ? (
        <div role="tabpanel" className="space-y-3">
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
                <AlertTriangle className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Entra ID Error Code Decoder ({filteredErrors.length}/{ENTRA_ERROR_CODES.length})
              </span>
              <input
                value={errorQuery}
                onChange={(e) => setErrorQuery(e.target.value)}
                placeholder="Search e.g. 50074, device, OAuth…"
                className="h-7 w-full rounded border border-sd-line bg-sd-base px-2.5 font-mono text-[10.5px] text-sd-ink outline-none focus:border-sd-cobalt sm:w-56"
              />
            </div>
            <div className="mb-2 flex flex-wrap gap-1">
              {['all', 'mfa', 'ca', 'device', 'oauth', 'session', 'credential', 'account'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setErrCat(c)}
                  className={cn(
                    'rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase',
                    errCat === c ? 'border-sd-cobalt bg-sd-cobalt/12 font-semibold text-sd-cobalt-text' : 'border-sd-line bg-sd-surface2 text-sd-sec hover:text-sd-ink',
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {filteredErrors.map((e) => (
                <div key={e.code} className="rounded border border-sd-line-soft bg-sd-surface2/50 p-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="font-semibold text-sd-ink">AADSTS{e.code} — {e.short}</span>
                    <span className="uppercase text-sd-sec-dim">{e.category}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] text-sd-ink">{e.meaning}</p>
                  {guided ? <p className="mt-0.5 text-[10px] text-sd-sec-mid">{e.analystCheck}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
