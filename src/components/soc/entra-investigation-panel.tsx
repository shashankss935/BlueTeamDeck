'use client'

// ============================================================
// Identity Vault & Cross-SIEM Entity Workbench
// Version 6 — Search-First Portal UX (entra.microsoft.com style).
//
// CORE SECURITY & LEARNING CONTRACT:
//   • Opens to the clean, calm Project-Wide Directory Search Home.
//     NO alert user, profile, sign-in log, location, or risk event
//     is pre-loaded or dumped before the analyst searches!
//   • Every employee/service account across the entire project
//     (USERNAMES + 6 ESTATES + org peers + live queue) has a
//     canonical searchable Employee ID (EMP-XXXXX / SVC-XXXX).
//   • Inside a user blade, Sign-in Logs, Locations, Timeline,
//     Audit & UEBA, Risk & OAuth, and KQL Console require explicit
//     Date/Time + Location / Keyword search before revealing rows.
//   • Zero pre-spoiled nav badge counts (no "Locations (2!)").
//   • 100% spoiler-free, SIMULATED, zero hardcoded hex colors,
//     strict guided={false} coaching suppression.
// ============================================================

import { useMemo, useRef, useState } from 'react'
import {
  Activity, AlertTriangle, AppWindow, ArrowLeft, CheckCircle2, ChevronDown,
  ChevronRight, Clock, Download, FileText, Fingerprint, GitCompare, Globe,
  KeyRound, Laptop, Layers, Lock, Mail, MapPin, Network, Printer, Search,
  Shield, ShieldAlert, Smartphone, StickyNote, Terminal, Users, X, XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ENTRA_ERROR_CODES,
  IDENTITY_MITRE_COVERAGE,
  buildEntraInvestigation,
  buildProjectWideDirectory,
  diffSignInEvents,
  formatInvestigationCaseJson,
  formatInvestigationMarkdown,
  formatSignInsCsv,
  type EntraAlertInput,
  type ProjectDirectoryEntry,
  type SiemPivotBlock,
} from '@/lib/soc/shared/entra-investigation'
import type { PivotKind, ProofColumn, ProofItem } from '@/lib/soc/proof-board'
import {
  EntraDirectoryHome,
  EntraSearchPromptState,
  EntraTelemetryQueryBar,
  createEmptyTelemetryFilter,
  matchesTelemetryFilter,
  type TelemetryFilterState,
} from './entra-directory-home'
import {
  EntraAppsBlade,
  EntraAuthMethodsBlade,
  EntraContainmentBlade,
  EntraDevicesBlade,
  EntraGroupsBlade,
  EntraNamedLocationsCard,
  EntraOrgBlade,
  EntraPropertiesBlade,
  EntraRolesBlade,
} from './entra-investigation-blades'
import {
  EntraKqlConsoleBlade,
  EntraMailboxBlade,
  EntraSprayCard,
} from './entra-investigation-hunt'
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

type BladeId =
  | 'overview'
  | 'properties'
  | 'org'
  | 'roles'
  | 'groups'
  | 'apps'
  | 'devices'
  | 'authmethods'
  | 'signins'
  | 'kql'
  | 'diff'
  | 'timeline'
  | 'locations'
  | 'oauth'
  | 'mailbox'
  | 'ueba'
  | 'graph'
  | 'contain'
  | 'siems'
  | 'queue'

type SignInLogTab = 'all' | 'interactiveUser' | 'nonInteractiveUser' | 'servicePrincipal' | 'managedIdentity' | 'failures'

interface QueueAlertLite extends EntraAlertInput {
  title: string
  status?: string
  type?: string
}

interface NavItem {
  id: BladeId
  label: string
  group: string
  icon: React.ComponentType<{ className?: string }>
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'overview', label: 'Overview', group: 'Directory', icon: Fingerprint },
  { id: 'properties', label: 'Properties', group: 'Directory', icon: FileText },
  { id: 'org', label: 'Org & Peers', group: 'Directory', icon: Users },
  { id: 'roles', label: 'Roles & RBAC', group: 'Access & Devices', icon: ShieldAlert },
  { id: 'groups', label: 'Groups & AUs', group: 'Access & Devices', icon: Layers },
  { id: 'apps', label: 'Apps & Creds', group: 'Access & Devices', icon: AppWindow },
  { id: 'devices', label: 'Devices', group: 'Access & Devices', icon: Laptop },
  { id: 'authmethods', label: 'Auth Methods', group: 'Access & Devices', icon: Smartphone },
  { id: 'signins', label: 'Sign-in Logs', group: 'Logs & Activity', icon: KeyRound },
  { id: 'locations', label: 'Locations & Travel', group: 'Logs & Activity', icon: Globe },
  { id: 'timeline', label: 'Unified Timeline', group: 'Logs & Activity', icon: Clock },
  { id: 'kql', label: 'KQL Console', group: 'Logs & Activity', icon: Terminal },
  { id: 'diff', label: 'Sign-in Diff', group: 'Logs & Activity', icon: GitCompare },
  { id: 'oauth', label: 'Risk & OAuth', group: 'Security', icon: Activity },
  { id: 'mailbox', label: 'Mailbox Rules', group: 'Security', icon: Mail },
  { id: 'ueba', label: 'Audit & UEBA', group: 'Security', icon: Shield },
  { id: 'graph', label: 'Blast Radius', group: 'Security', icon: Network },
  { id: 'contain', label: 'Contain (Sim)', group: 'Security', icon: Lock },
  { id: 'siems', label: 'Cross-SIEM Queries', group: 'Tools', icon: Layers },
  { id: 'queue', label: 'Queue & Error Codes', group: 'Tools', icon: Search },
]
const NAV_GROUPS = ['Directory', 'Access & Devices', 'Logs & Activity', 'Security', 'Tools'] as const

export function EntraInvestigationPanel({
  alert,
  allAlerts = [],
  onPivot,
  onOpenAlert,
  onSendToProofBoard,
  onSaveNote,
  guided = true,
}: {
  alert: QueueAlertLite
  allAlerts?: QueueAlertLite[]
  onPivot?: (value: string) => void
  onOpenAlert?: (alertId: string) => void
  onSendToProofBoard?: (item: ProofItem) => void
  onSaveNote?: (text: string) => void
  guided?: boolean
}) {
  // Search-first! Null = Directory Search Home (NO alert user pre-loaded!).
  const [selectedUserKey, setSelectedUserKey] = useState<string | null>(null)
  const [recentKeys, setRecentKeys] = useState<string[]>([])
  const [blade, setBlade] = useState<BladeId>('overview')

  // Independent Date/Time + Location query filters per telemetry blade
  const [signInFilter, setSignInFilter] = useState<TelemetryFilterState>(createEmptyTelemetryFilter)
  const [signInTab, setSignInTab] = useState<SignInLogTab>('all')
  const [locFilter, setLocFilter] = useState<TelemetryFilterState>(createEmptyTelemetryFilter)
  const [tlFilter, setTlFilter] = useState<TelemetryFilterState>(createEmptyTelemetryFilter)
  const [uebaFilter, setUebaFilter] = useState<TelemetryFilterState>(createEmptyTelemetryFilter)
  const [riskFilter, setRiskFilter] = useState<TelemetryFilterState>(createEmptyTelemetryFilter)

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [diffBaseId, setDiffBaseId] = useState('')
  const [diffTargetId, setDiffTargetId] = useState('')
  const [siemId, setSiemId] = useState<SiemPivotBlock['platformId']>('sentinel')
  const [errorQuery, setErrorQuery] = useState('')
  const [errCat, setErrCat] = useState<string>('all')
  const [pinned, setPinned] = useState<Array<{ id: string; label: string; stance: EvidenceStance; sourceKind: PivotKind; sentToProof: boolean }>>([])
  const [checkedContain, setCheckedContain] = useState<Set<string>>(() => new Set())
  const [mdCopied, setMdCopied] = useState(false)
  const [noteSaved, setNoteSaved] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const tabRefs = useRef<Partial<Record<BladeId, HTMLButtonElement | null>>>({})

  // Project-wide canonical directory (~130+ identities across USERNAMES, 6 ESTATES, org peers, live queue)
  const directory = useMemo(() => buildProjectWideDirectory(allAlerts), [allAlerts])
  const selectedEntry = useMemo(
    () => (selectedUserKey ? directory.find((d) => d.key === selectedUserKey) ?? null : null),
    [directory, selectedUserKey],
  )

  const primaryKey = (alert.username ?? '').trim().toLowerCase().split('@')[0] ?? ''
  const matchesCurrentAlertUser = Boolean(selectedEntry && selectedEntry.key === primaryKey)

  // Only pass alert-specific telemetry when the analyst explicitly searched & opened that person!
  const activeAlertInput: EntraAlertInput | null = useMemo(() => {
    if (!selectedEntry) return null
    if (selectedEntry.key === primaryKey) return alert
    const queueMatch = allAlerts.find((o) => {
      const k = (o.username ?? '').trim().toLowerCase().split('@')[0]
      return k === selectedEntry.key
    })
    if (queueMatch) return queueMatch
    return {
      id: `DIR-${selectedEntry.employeeId}`,
      username: selectedEntry.username,
      createdAt: alert.createdAt,
      severity: 'Low',
      source: 'IAM',
      category: 'Identity Security',
      srcIP: '10.10.20.15',
    }
  }, [selectedEntry, primaryKey, alert, allAlerts])

  const dossier = useMemo(
    () => (activeAlertInput ? buildEntraInvestigation(activeAlertInput) : null),
    [activeAlertInput],
  )

  const resetUserViewState = () => {
    setBlade('overview')
    setSignInTab('all')
    setSignInFilter(createEmptyTelemetryFilter())
    setLocFilter(createEmptyTelemetryFilter())
    setTlFilter(createEmptyTelemetryFilter())
    setUebaFilter(createEmptyTelemetryFilter())
    setRiskFilter(createEmptyTelemetryFilter())
    setExpandedId(null)
    setDiffBaseId('')
    setDiffTargetId('')
    setCheckedContain(new Set())
    setPinned([])
    setExportOpen(false)
  }

  const openDirectoryEntry = (entry: ProjectDirectoryEntry) => {
    setSelectedUserKey(entry.key)
    setRecentKeys((prev) => [entry.key, ...prev.filter((k) => k !== entry.key)].slice(0, 5))
    resetUserViewState()
  }

  const inspectByUsername = (username: string) => {
    const clean = (username.includes('@') ? username.split('@')[0]! : username).trim().toLowerCase()
    const found = directory.find((d) => d.key === clean)
    if (found) {
      openDirectoryEntry(found)
      return
    }
    setSelectedUserKey(clean)
    resetUserViewState()
  }

  const backToSearch = () => {
    setSelectedUserKey(null)
    setExportOpen(false)
  }

  const pinEvidence = (label: string, stance: EvidenceStance, sourceKind: PivotKind = 'identity') => {
    if (!activeAlertInput) return
    const col: ProofColumn = stance === 'FOR' ? 'for' : stance === 'AGAINST' ? 'against' : 'unknown'
    let sent = false
    if (onSendToProofBoard && matchesCurrentAlertUser) {
      onSendToProofBoard({
        id: `identity-vault-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`,
        claim: `Identity Vault (SIM): ${label}`.slice(0, 220),
        source: 'Identity Vault Workbench (SIM)',
        sourceKind,
        timestamp: fmtUtc(activeAlertInput.createdAt || new Date().toISOString()),
        reliability: 'high',
        simulated: true,
        column: col,
        why: '',
      })
      sent = true
    }
    setPinned((prev) => {
      const idx = prev.findIndex((p) => p.label === label)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { ...next[idx]!, stance, sourceKind, sentToProof: prev[idx]!.sentToProof || sent }
        return next
      }
      return [...prev, { id: `pin-${prev.length}-${Date.now()}`, label, stance, sourceKind, sentToProof: sent }]
    })
  }

  const removePin = (id: string) => setPinned((prev) => prev.filter((p) => p.id !== id))

  const onNavKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    e.stopPropagation()
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const nextIdx = (idx + delta + NAV_ITEMS.length) % NAV_ITEMS.length
    const nextId = NAV_ITEMS[nextIdx]!.id
    setBlade(nextId)
    tabRefs.current[nextId]?.focus()
  }

  // ---------- LANDING VIEW: Search-First Project-Wide Identity Vault ----------
  if (!dossier || !activeAlertInput) {
    return (
      <EntraDirectoryHome
        directory={directory}
        recentKeys={recentKeys}
        guided={guided}
        onSelectUser={openDirectoryEntry}
      />
    )
  }

  const {
    tenantPosture, namedLocations, profile, ownedApps, mailboxForensics, signIns, riskDetections,
    oauthGrants, m365Activities, travelLegs, auditLogs, ueba, entityGraph, timeline, siemPlaybooks,
  } = dossier

  const refTs = activeAlertInput.createdAt || new Date().toISOString()
  const hasPhishingResistantMfa = profile.mfaMethods.some((m) => m.phishingResistant)

  // Date/time + location + keyword filtered datasets (empty until analyst clicks Search!)
  const queriedSignIns = signInFilter.applied
    ? signIns.filter((s) => {
        if (signInTab === 'interactiveUser' && s.signInEventType !== 'interactiveUser') return false
        if (signInTab === 'nonInteractiveUser' && s.signInEventType !== 'nonInteractiveUser') return false
        if (signInTab === 'servicePrincipal' && s.signInEventType !== 'servicePrincipal') return false
        if (signInTab === 'managedIdentity' && s.signInEventType !== 'managedIdentity') return false
        if (signInTab === 'failures' && s.errorCode === 0) return false
        const loc = `${s.city} ${s.country} ${s.countryCode}`
        const kw = `${s.ipAddress} ${s.asn} ${s.asnOrg} ${s.appDisplayName} ${s.errorCode} ${s.statusLabel} ${s.deviceDisplayName} ${s.correlationId} ${s.uniqueTokenIdentifier} ${s.originalTransferMethod}`
        return matchesTelemetryFilter(s.ts, loc, kw, signInFilter)
      })
    : []

  const queriedLocEvents = locFilter.applied
    ? signIns.filter((s) => matchesTelemetryFilter(s.ts, `${s.city} ${s.country} ${s.countryCode}`, `${s.ipAddress} ${s.asn} ${s.appDisplayName}`, locFilter))
    : []
  const queriedLocEventIds = new Set(queriedLocEvents.map((e) => e.id))
  const queriedLegs = locFilter.applied
    ? travelLegs.filter((l) => queriedLocEventIds.has(l.fromEventId) || queriedLocEventIds.has(l.toEventId))
    : []

  const queriedTimeline = tlFilter.applied
    ? timeline.filter((t) => matchesTelemetryFilter(t.ts, `${t.summary} ${t.ip}`, `${t.title} ${t.summary} ${t.source} ${t.actor} ${t.ip}`, tlFilter))
    : []

  const queriedAudits = uebaFilter.applied
    ? auditLogs.filter((a) => matchesTelemetryFilter(a.ts, profile.officeLocation, `${a.activityDisplayName} ${a.category} ${a.initiatedBy} ${a.target} ${a.detail}`, uebaFilter))
    : []

  const queriedRisks = riskFilter.applied
    ? riskDetections.filter((r) => matchesTelemetryFilter(r.detectedAt, r.location, `${r.riskEventType} ${r.ipAddress} ${r.riskLevel} ${r.table}`, riskFilter))
    : []
  const queriedOauth = riskFilter.applied
    ? oauthGrants.filter((g) => matchesTelemetryFilter(g.grantedAt, profile.officeLocation, `${g.appDisplayName} ${g.scopes.join(' ')} ${g.scopeRisk}`, riskFilter))
    : []
  const queriedM365 = riskFilter.applied
    ? m365Activities.filter((m) => matchesTelemetryFilter(m.ts, profile.officeLocation, `${m.workload} ${m.operation} ${m.clientIp} ${m.objectId}`, riskFilter))
    : []

  const diffRows = diffBaseId && diffTargetId
    ? (() => {
        const b = signIns.find((s) => s.id === diffBaseId)
        const t = signIns.find((s) => s.id === diffTargetId)
        return b && t ? diffSignInEvents(b, t) : []
      })()
    : []

  const relatedQueue = allAlerts.filter((other) => {
    if (other.id === activeAlertInput.id) return false
    const u = (activeAlertInput.username ?? '').toLowerCase()
    const ip = (activeAlertInput.srcIP ?? '').toLowerCase()
    return (u && (other.username ?? '').toLowerCase() === u) || (ip && (other.srcIP ?? '').toLowerCase() === ip)
  }).slice(0, 12)

  const filteredErrors = ENTRA_ERROR_CODES.filter((e) => {
    if (errCat !== 'all' && e.category !== errCat) return false
    const q = errorQuery.trim().toLowerCase()
    if (!q) return true
    const hay = guided
      ? `${e.code} ${e.short} ${e.category} ${e.meaning} ${e.analystCheck}`
      : `${e.code} ${e.short} ${e.category} ${e.meaning}`
    return hay.toLowerCase().includes(q)
  })

  const activeSiem = siemPlaybooks.find((s) => s.platformId === siemId) ?? siemPlaybooks[0]!
  const impossibleCount = travelLegs.filter((l) => l.assessment === 'impossible').length
  const highOAuthCount = oauthGrants.filter((g) => g.scopeRisk === 'High' || g.scopeRisk === 'Critical').length
  const currentSignIn = signIns.find((s) => s.isCurrentAlert) ?? signIns[0]

  const buildTicketMd = () => formatInvestigationMarkdown({
    alertId: activeAlertInput.id,
    upn: profile.userPrincipalName,
    displayName: profile.displayName,
    userType: profile.userType,
    department: profile.department,
    privilegeTier: profile.privilegeTier,
    blastRadius: profile.blastRadius,
    rbaRiskScore: profile.rbaRiskScore,
    sessionsValidFrom: profile.signInSessionsValidFromDateTime,
    currentIp: currentSignIn?.ipAddress ?? '—',
    currentLocation: currentSignIn ? `${currentSignIn.city}, ${currentSignIn.countryCode}` : '—',
    impossibleLegs: impossibleCount,
    oauthHighRiskCount: highOAuthCount,
    containmentSimulated: [...checkedContain],
    pinnedEvidence: pinned.map((p) => ({ label: p.label, stance: p.stance })),
  })

  const copyTicketMd = () => {
    void navigator.clipboard?.writeText(buildTicketMd()).then(() => {
      setMdCopied(true)
      window.setTimeout(() => setMdCopied(false), 1400)
    }).catch(() => {})
    setExportOpen(false)
  }

  const saveTicketNote = () => {
    if (!onSaveNote) return
    onSaveNote(buildTicketMd())
    setNoteSaved(true)
    window.setTimeout(() => setNoteSaved(false), 1600)
  }

  const downloadCsv = () => {
    const csv = formatSignInsCsv(signInFilter.applied ? queriedSignIns : signIns, profile.userPrincipalName)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `identity-vault-signins-${profile.employeeId}.csv`
    a.click()
    URL.revokeObjectURL(url)
    setExportOpen(false)
  }

  const downloadCaseJson = () => {
    const json = formatInvestigationCaseJson({
      alertId: activeAlertInput.id,
      exportedAt: new Date().toISOString(),
      dossier,
      pinnedEvidence: pinned.map((p) => ({ label: p.label, stance: p.stance, sourceKind: p.sourceKind })),
      containmentActions: [...checkedContain],
    })
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `identity-vault-case-${profile.employeeId}.json`
    a.click()
    URL.revokeObjectURL(url)
    setExportOpen(false)
  }

  return (
    <div className="@container space-y-3">
      {/* Clean Identity Vault User Blade Top Bar */}
      <div className="rounded-xl border border-sd-line bg-sd-surface px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 font-mono text-sd-sec-dim">
            <button
              type="button"
              onClick={backToSearch}
              className="inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-base px-2 py-0.5 text-sd-ink transition-colors hover:border-sd-cobalt hover:text-sd-cobalt-text"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden /> Search Directory
            </button>
            <span>›</span>
            <span>Identity Vault</span>
            <span>›</span>
            <span>Users</span>
            <span>›</span>
            <span className="font-semibold text-sd-ink">{profile.displayName}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-1.5">
            {onSaveNote && matchesCurrentAlertUser ? (
              <button
                type="button"
                onClick={saveTicketNote}
                className="inline-flex items-center gap-1 rounded-md border border-sd-cobalt/40 bg-sd-cobalt/10 px-2.5 py-1 text-[11px] font-semibold text-sd-cobalt-text hover:bg-sd-cobalt/20"
              >
                <StickyNote className="h-3 w-3" aria-hidden />
                {noteSaved ? 'Saved to Notes' : 'Save Note'}
              </button>
            ) : null}
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-base px-2.5 py-1 text-[11px] font-medium text-sd-ink hover:border-sd-line-hi"
              >
                <Download className="h-3 w-3" aria-hidden /> Export <ChevronDown className="h-3 w-3" aria-hidden />
              </button>
              {exportOpen ? (
                <div className="absolute right-0 z-30 mt-1 w-44 rounded-lg border border-sd-line bg-sd-surface p-1 shadow-lg">
                  <button type="button" onClick={copyTicketMd} className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[11px] text-sd-ink hover:bg-sd-surface2">
                    <FileText className="h-3 w-3 text-sd-sec" /> {mdCopied ? 'Copied MD' : 'Copy Ticket MD'}
                  </button>
                  <button type="button" onClick={downloadCsv} className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[11px] text-sd-ink hover:bg-sd-surface2">
                    <Download className="h-3 w-3 text-sd-sec" /> Sign-ins CSV
                  </button>
                  <button type="button" onClick={downloadCaseJson} className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[11px] text-sd-ink hover:bg-sd-surface2">
                    <Download className="h-3 w-3 text-sd-sec" /> Case Bundle JSON
                  </button>
                  <button type="button" onClick={() => { setExportOpen(false); window.print() }} className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[11px] text-sd-ink hover:bg-sd-surface2">
                    <Printer className="h-3 w-3 text-sd-sec" /> Print Report
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Calm, Neutral Identity Header (NO pre-spoiled risk/alert badges!) */}
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-sd-line-soft pt-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sd-cobalt/30 bg-sd-cobalt/10 font-mono text-[13px] font-bold text-sd-cobalt-text">
            {profile.displayName.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-[15px] font-semibold text-sd-ink">{profile.displayName}</h3>
              <span className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-base px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sd-ink">
                {profile.employeeId}
                <CopyMini text={profile.employeeId} label="ID" />
              </span>
              <span className="rounded border border-sd-line-soft bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] uppercase text-sd-sec-mid">
                {profile.employeeType}
              </span>
              <span className="rounded border border-sd-line-soft bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] uppercase text-sd-sec-dim">
                SIMULATED
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-sd-sec-mid">
              <span className="font-mono text-[10.5px] text-sd-sec-strong">{profile.userPrincipalName}</span>
              <span>· {profile.jobTitle}</span>
              <span>· {profile.department}</span>
              <span>· {profile.officeLocation}</span>
            </div>
          </div>
        </div>

        {/* Pinned Evidence Tray */}
        {pinned.length ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-sd-line-soft pt-2.5">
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
                <strong>{p.stance}</strong>
                {p.sentToProof ? <span className="text-sd-cobalt-text">✓PB</span> : null}
                <span className="max-w-[180px] truncate">{p.label}</span>
                <button type="button" onClick={() => removePin(p.id)} aria-label="Remove pin" className="opacity-70 hover:opacity-100">
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* Responsive Identity Vault Portal Shell */}
      <div className="grid gap-3 @3xl:grid-cols-[192px_minmax(0,1fr)]">
        {/* Horizontal tab strip for narrow containers */}
        <div role="tablist" aria-label="Identity Vault user views" className="flex flex-wrap gap-1 rounded-xl border border-sd-line bg-sd-surface p-1.5 @3xl:hidden">
          {NAV_ITEMS.map((t, idx) => {
            const Icon = t.icon
            const active = blade === t.id
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(e) => onNavKeyDown(e, idx)}
                onClick={() => setBlade(t.id)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt',
                  active ? 'border-sd-cobalt bg-sd-cobalt/12 text-sd-cobalt-text' : 'border-sd-line-soft bg-sd-base text-sd-sec hover:text-sd-ink',
                )}
              >
                <Icon className="h-3 w-3" aria-hidden />
                {t.label}
              </button>
            )
          })}
        </div>

        {/* Clean Identity Vault Left Navigation Rail */}
        <nav aria-label="Identity Vault user navigation" className="hidden h-fit rounded-xl border border-sd-line bg-sd-surface p-2 @3xl:block">
          <div role="tablist" aria-orientation="vertical" className="space-y-3">
            {NAV_GROUPS.map((grp) => (
              <div key={grp}>
                <div className="mb-1 px-2.5 font-mono text-[8.5px] font-bold uppercase tracking-[0.08em] text-sd-sec-dim">{grp}</div>
                <div className="space-y-0.5">
                  {NAV_ITEMS.filter((it) => it.group === grp).map((t) => {
                    const idx = NAV_ITEMS.findIndex((x) => x.id === t.id)
                    const Icon = t.icon
                    const active = blade === t.id
                    return (
                      <button
                        key={t.id}
                        ref={(el) => { tabRefs.current[t.id] = el }}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        tabIndex={active ? 0 : -1}
                        onKeyDown={(e) => onNavKeyDown(e, idx)}
                        onClick={() => setBlade(t.id)}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-r-md border-l-2 px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt',
                          active
                            ? 'border-sd-cobalt bg-sd-cobalt/10 font-semibold text-sd-cobalt-text'
                            : 'border-transparent text-sd-sec hover:bg-sd-surface2 hover:text-sd-ink',
                        )}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{t.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        {/* Active Blade Content */}
        <div role="tabpanel" className="min-w-0 space-y-3">
          {blade === 'overview' ? (
            <>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border border-sd-line bg-sd-surface p-4">
                  <h4 className="mb-2.5 text-[12px] font-semibold text-sd-ink">Basic Identity &amp; Directory Info</h4>
                  <dl className="divide-y divide-sd-line-soft text-[11.5px]">
                    {[
                      ['Employee ID', profile.employeeId, true],
                      ['Object ID', profile.objectId, true],
                      ['User Principal Name', profile.userPrincipalName, true],
                      ['SAM Account', profile.onPremisesSamAccountName, true],
                      ['Account Enabled', profile.accountEnabled ? 'Yes (Enabled)' : 'No (Disabled)', false],
                      ['User Type', profile.userType, false],
                    ].map(([k, v, mono]) => (
                      <div key={String(k)} className="flex items-center justify-between gap-2 py-1.5">
                        <dt className="text-sd-sec-mid">{k}</dt>
                        <dd className={cn('truncate text-right text-sd-ink', mono && 'font-mono text-[10.5px]')} title={String(v)}>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="rounded-xl border border-sd-line bg-sd-surface p-4">
                  <h4 className="mb-2.5 text-[12px] font-semibold text-sd-ink">Organization &amp; Security Posture</h4>
                  <dl className="divide-y divide-sd-line-soft text-[11.5px]">
                    <div className="flex items-center justify-between gap-2 py-1.5">
                      <dt className="text-sd-sec-mid">Department / Title</dt>
                      <dd className="truncate text-right text-sd-ink">{profile.department} · {profile.jobTitle}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1.5">
                      <dt className="text-sd-sec-mid">Manager</dt>
                      <dd>
                        <button type="button" onClick={() => inspectByUsername(profile.managerUpn)} className="font-medium text-sd-cobalt-text hover:underline">
                          {profile.manager}
                        </button>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1.5">
                      <dt className="text-sd-sec-mid">Office Location</dt>
                      <dd className="text-right text-sd-ink">{profile.officeLocation}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1.5">
                      <dt className="text-sd-sec-mid">Hybrid Sync</dt>
                      <dd className="text-right text-sd-ink">{profile.hybridSync.syncHealth}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1.5">
                      <dt className="text-sd-sec-mid">MFA / SSPR</dt>
                      <dd className="text-right text-sd-ink">{profile.perUserMfaState} · {profile.ssprRegistered ? 'SSPR ON' : 'SSPR OFF'}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1.5">
                      <dt className="text-sd-sec-mid">Sessions Valid From</dt>
                      <dd className="font-mono text-[10px] text-sd-ink">{fmtUtc(profile.signInSessionsValidFromDateTime)}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Clean Quick-Jump Action Tiles */}
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {([
                  ['signins', KeyRound, 'Search Sign-in Logs', 'Query by date/time, location, IP, or error code'],
                  ['locations', Globe, 'Query Locations & Travel', 'Filter map arcs and Haversine velocity by window'],
                  ['kql', Terminal, 'Run KQL Hunt Console', 'Execute KQL across identity & cloud-app telemetry tables'],
                  ['authmethods', Smartphone, 'Auth Methods & MFA', 'Inspect FIDO2, Authenticator, SMS, and SSPR'],
                  ['devices', Laptop, 'Managed Devices', 'Check device compliance, disk encryption, and endpoint protection'],
                  ['apps', AppWindow, 'Apps & Secret Hygiene', 'Review SSO assignments and owned app credentials'],
                ] as Array<[BladeId, React.ComponentType<{ className?: string }>, string, string]>).map(([id, Icon, title, desc]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBlade(id)}
                    className="group rounded-xl border border-sd-line bg-sd-surface p-3.5 text-left transition-colors hover:border-sd-cobalt/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
                  >
                    <div className="flex items-center gap-2 text-[12px] font-semibold text-sd-ink group-hover:text-sd-cobalt-text">
                      <Icon className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden />
                      {title}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-sd-sec-mid">{desc}</p>
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                <div className="mb-2 text-[11px] font-semibold text-sd-ink">MITRE ATT&amp;CK Identity Investigation Map</div>
                <div className="flex flex-wrap gap-1.5">
                  {IDENTITY_MITRE_COVERAGE.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setBlade(m.targetBlade)}
                      title={`${m.name} (${m.tactic}) — ${m.telemetry}`}
                      className="rounded-md border border-sd-line-soft bg-sd-base px-2 py-1 font-mono text-[10px] text-sd-sec-strong hover:border-sd-cobalt hover:text-sd-cobalt-text"
                    >
                      {m.id} <span className="font-sans text-sd-sec-dim">· {m.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {blade === 'properties' ? <EntraPropertiesBlade profile={profile} /> : null}
          {blade === 'org' ? <EntraOrgBlade profile={profile} onInspectUser={(u) => inspectByUsername(u)} /> : null}
          {blade === 'roles' ? <EntraRolesBlade profile={profile} /> : null}
          {blade === 'groups' ? <EntraGroupsBlade profile={profile} /> : null}
          {blade === 'apps' ? <EntraAppsBlade profile={profile} ownedApps={ownedApps} guided={guided} /> : null}
          {blade === 'devices' ? <EntraDevicesBlade profile={profile} /> : null}
          {blade === 'authmethods' ? <EntraAuthMethodsBlade profile={profile} /> : null}
          {blade === 'kql' ? <EntraKqlConsoleBlade dossier={dossier} guided={guided} onPin={pinEvidence} /> : null}

          {blade === 'signins' ? (
            <div className="space-y-3">
              <EntraTelemetryQueryBar
                title="Query Sign-in Logs"
                refTimestamp={refTs}
                filter={signInFilter}
                onChange={setSignInFilter}
                resultCount={queriedSignIns.length}
                placeholder="IP, ASN, app, code, token…"
                extraSlot={
                  <div className="flex flex-wrap gap-1">
                    {([
                      ['all', 'All log types'],
                      ['interactiveUser', 'User (Interactive)'],
                      ['nonInteractiveUser', 'Non-interactive'],
                      ['servicePrincipal', 'Service Principal'],
                      ['managedIdentity', 'Managed Identity'],
                      ['failures', 'Failures / MFA only'],
                    ] as Array<[SignInLogTab, string]>).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSignInTab(k)}
                        className={cn(
                          'rounded-md border px-2 py-0.5 font-mono text-[9.5px]',
                          signInTab === k ? 'border-sd-cobalt bg-sd-cobalt/12 font-semibold text-sd-cobalt-text' : 'border-sd-line-soft bg-sd-base text-sd-sec hover:text-sd-ink',
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                }
              />

              {!signInFilter.applied ? (
                <EntraSearchPromptState
                  heading="Select a date/time range or location to query sign-ins"
                  detail="Sign-in logs are not shown automatically. Choose a time window (e.g. Last 24h), optional location/city, or IP/code above and click Search."
                  guided={guided}
                  tip="Start with Last 24h or Last 7d and narrow by city/country or IP observed in the alert."
                />
              ) : !queriedSignIns.length ? (
                <EntraSearchPromptState
                  heading="No sign-in records found"
                  detail="0 events matched your date/time range, location, and log type filters. Try widening the time window to Last 7d or clearing the location filter."
                />
              ) : (
                <div className="space-y-1.5">
                  {queriedSignIns.map((ev) => {
                    const open = expandedId === ev.id
                    return (
                      <div key={ev.id} className={cn('rounded-xl border p-3 transition-colors', open ? 'border-sd-cobalt/50 bg-sd-surface' : 'border-sd-line bg-sd-surface hover:border-sd-line-hi')}>
                        <button type="button" onClick={() => setExpandedId(open ? null : ev.id)} className="flex w-full flex-wrap items-center gap-2 text-left text-[11px]">
                          {open ? <ChevronDown className="h-3.5 w-3.5 text-sd-sec" /> : <ChevronRight className="h-3.5 w-3.5 text-sd-sec" />}
                          {ev.errorCode === 0 ? <CheckCircle2 className="h-3.5 w-3.5 text-sd-mint-text" /> : <XCircle className="h-3.5 w-3.5 text-sd-sevcrit" />}
                          <span className="font-mono text-[10px] text-sd-sec-mid">{fmtUtc(ev.ts)}</span>
                          <span className="rounded border border-sd-line-soft bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-strong">{ev.logTable}</span>
                          <span className="font-medium text-sd-ink">{ev.appDisplayName}</span>
                          <span className="font-mono text-[10px] text-sd-sec-mid">{ev.city}, {ev.countryCode} · {ev.ipAddress} ({ev.asn})</span>
                          <span className="ml-auto flex items-center gap-1.5">
                            <span className="font-mono text-[9.5px] text-sd-sec-strong">code {ev.errorCode} · ca:{ev.caStatus}</span>
                            <RiskChip level={ev.riskLevelDuringSignIn} />
                          </span>
                        </button>
                        {open ? (
                          <SignInDetail
                            ev={ev}
                            upn={profile.userPrincipalName}
                            profile={profile}
                            tenantId={tenantPosture.tenantId}
                            guided={guided}
                            hasPhishingResistantMfa={hasPhishingResistantMfa}
                            onPin={pinEvidence}
                          />
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : null}

          {blade === 'locations' ? (
            <div className="space-y-3">
              <EntraTelemetryQueryBar
                title="Query Sign-in Locations & Travel Velocity"
                refTimestamp={refTs}
                filter={locFilter}
                onChange={setLocFilter}
                resultCount={queriedLocEvents.length}
                placeholder="IP or ASN…"
              />
              {!locFilter.applied ? (
                <EntraSearchPromptState
                  heading="Query locations by date/time or city"
                  detail="Map pins, travel arcs, and Haversine velocity checks stay hidden until you query a time range or location above."
                  guided={guided}
                  tip="Try Last 7d with Location blank to compare home office baseline against recent sign-in locations."
                />
              ) : (
                <>
                  <GeoTravelMap
                    home={profile.homeGeo}
                    events={queriedLocEvents}
                    legs={queriedLegs}
                    onSelectCity={(city) => {
                      setSignInFilter({ ...locFilter, location: city, applied: true })
                      setBlade('signins')
                    }}
                  />
                  <EntraNamedLocationsCard namedLocations={namedLocations} tenantPosture={tenantPosture} />
                  <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                    <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                      <MapPin className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Travel velocity results ({queriedLegs.length})
                    </div>
                    {!queriedLegs.length ? (
                      <p className="text-[11px] text-sd-sec-mid">No multi-location travel legs matched this query window.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {queriedLegs.map((l) => (
                          <div key={`${l.fromEventId}-${l.toEventId}`} className="rounded-lg border border-sd-line-soft bg-sd-base p-2.5 text-[11px]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-medium text-sd-ink">{l.fromLabel} → {l.toLabel}</span>
                              <div className="flex items-center gap-2">
                                <PinButtons sourceKind="ip" label={`Travel ${l.fromLabel} → ${l.toLabel} (${l.impliedSpeedKmh} km/h)`} onPin={pinEvidence} />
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
                    )}
                  </div>
                </>
              )}
            </div>
          ) : null}

          {blade === 'timeline' ? (
            <div className="space-y-3">
              <EntraTelemetryQueryBar
                title="Query Unified Activity Timeline"
                refTimestamp={refTs}
                filter={tlFilter}
                onChange={setTlFilter}
                resultCount={queriedTimeline.length}
                placeholder="Event source, action, IP…"
              />
              {!tlFilter.applied ? (
                <EntraSearchPromptState
                  heading="Specify a window to reconstruct the timeline"
                  detail="Merged SigninLogs, AuditLogs, RiskEvents, OAuth grants, and cloud-app OfficeActivity appear after you run a search above."
                />
              ) : (
                <TimelinePlayback timeline={queriedTimeline} onPin={pinEvidence} />
              )}
            </div>
          ) : null}

          {blade === 'diff' ? (
            <div className="space-y-3 rounded-xl border border-sd-line bg-sd-surface p-4">
              <div className="text-[12px] font-semibold text-sd-ink">Compare Two Sign-in Events Side-by-Side</div>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[10px]">
                <label className="flex items-center gap-1.5 text-sd-sec-strong">
                  Baseline:
                  <select value={diffBaseId} onChange={(e) => setDiffBaseId(e.target.value)} className="rounded-md border border-sd-line bg-sd-base px-2 py-1 text-sd-ink">
                    <option value="">Select baseline event…</option>
                    {signIns.map((s) => <option key={s.id} value={s.id}>{fmtUtc(s.ts)} · {s.logTable} ({s.id})</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-sd-sec-strong">
                  Target:
                  <select value={diffTargetId} onChange={(e) => setDiffTargetId(e.target.value)} className="rounded-md border border-sd-line bg-sd-base px-2 py-1 text-sd-ink">
                    <option value="">Select target event…</option>
                    {signIns.map((s) => <option key={s.id} value={s.id}>{fmtUtc(s.ts)} · {s.logTable} ({s.id})</option>)}
                  </select>
                </label>
              </div>
              {!diffRows.length ? (
                <p className="py-6 text-center text-[11.5px] text-sd-sec-mid">Pick both a baseline event and a target event above to calculate the 14-field diff.</p>
              ) : (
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
                            <span className={r.changed ? 'font-bold text-sd-sevmed' : 'text-sd-sec-dim'}>{r.changed ? 'Changed' : 'Same'}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}

          {blade === 'oauth' ? (
            <div className="space-y-3">
              <EntraTelemetryQueryBar
                title="Query Identity Protection Risks, OAuth Grants & Cloud-App Activity"
                refTimestamp={refTs}
                filter={riskFilter}
                onChange={setRiskFilter}
                resultCount={queriedRisks.length + queriedOauth.length + queriedM365.length}
                placeholder="Scope, risk type, app, IP…"
              />
              {!riskFilter.applied ? (
                <EntraSearchPromptState
                  heading="Run a search to retrieve Risk, OAuth & cloud-app records"
                  detail="Identity Protection risk detections, delegated OAuth2 permission grants, and OfficeActivity/CloudAppEvents stay hidden until queried."
                />
              ) : (
                <div className="space-y-3">
                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                      <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                        Risk Detections ({queriedRisks.length})
                      </div>
                      {!queriedRisks.length ? <p className="text-[11px] text-sd-sec-mid">No risk events in this window/location.</p> : (
                        <ul className="space-y-1.5">
                          {queriedRisks.map((r) => (
                            <li key={r.id} className="rounded-lg border border-sd-line-soft bg-sd-base p-2.5 text-[11px]">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono font-semibold text-sd-ink">{r.riskEventType}</span>
                                <RiskChip level={r.riskLevel} />
                              </div>
                              <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">{r.table} · {r.detectionTimingType} · {r.ipAddress} ({r.location})</div>
                              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                                {guided ? <span className="text-[10px] text-sd-sec-mid">{r.additionalInfo}</span> : <span />}
                                <PinButtons sourceKind="identity" label={`RiskDetection: ${r.riskEventType} (${r.riskLevel}) ${r.ipAddress}`} onPin={pinEvidence} />
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                      <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                        OAuth2 Permission Grants ({queriedOauth.length})
                      </div>
                      {!queriedOauth.length ? <p className="text-[11px] text-sd-sec-mid">No OAuth grants matched this window.</p> : (
                        <ul className="space-y-1.5">
                          {queriedOauth.map((g) => (
                            <li key={g.id} className="rounded-lg border border-sd-line-soft bg-sd-base p-2.5 text-[11px]">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-sd-ink">{g.appDisplayName}</span>
                                <RiskChip level={g.scopeRisk} />
                              </div>
                              <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">{g.consentType} · verified: {String(g.publisherVerified)} · offline_access: {String(g.offlineAccess)}</div>
                              <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-strong">scopes: {g.scopes.join(', ')}</div>
                              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                                {guided ? <span className="text-[10px] text-sd-sec-mid">{g.reviewNote}</span> : <span />}
                                <PinButtons sourceKind="cloud" label={`OAuth: ${g.appDisplayName} (${g.scopeRisk}) offline=${g.offlineAccess}`} onPin={pinEvidence} />
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                    <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                      Cloud-App Post-Authentication Activity ({queriedM365.length})
                    </div>
                    {!queriedM365.length ? <p className="text-[11px] text-sd-sec-mid">No cloud-app activity records matched this window.</p> : (
                      <ul className="space-y-1.5">
                        {queriedM365.map((m) => (
                          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sd-line-soft bg-sd-base px-2.5 py-1.5 text-[11px]">
                            <div>
                              <div className="font-medium text-sd-ink"><span className="font-mono text-[9.5px] text-sd-sec-dim">[{m.table} / {m.workload}]</span> {m.operation}</div>
                              <div className="font-mono text-[9.5px] text-sd-sec-mid">{fmtUtc(m.ts)} · {m.clientIp} · {m.objectId}</div>
                            </div>
                            <PinButtons sourceKind="cloud" label={`Cloud app ${m.workload}: ${m.operation} (${m.clientIp})`} onPin={pinEvidence} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {blade === 'ueba' ? (
            <div className="space-y-3">
              <EntraTelemetryQueryBar
                title="Query AuditLogs & UEBA Peer Baseline"
                refTimestamp={refTs}
                filter={uebaFilter}
                onChange={setUebaFilter}
                resultCount={queriedAudits.length}
                placeholder="Activity, category, actor, target…"
              />
              {!uebaFilter.applied ? (
                <EntraSearchPromptState
                  heading="Search AuditLogs & UEBA by time window"
                  detail="Directory audit mutations and BehaviorAnalytics insights load after you run a search above."
                />
              ) : (
                <div className="space-y-3">
                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                      <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">BehaviorAnalytics — UsersInsights &amp; ActivityInsights</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[...ueba.usersInsights, ...ueba.activityInsights].map((i) => (
                          <div key={i.label} className="rounded-lg border border-sd-line-soft bg-sd-base p-2 font-mono text-[10px]">
                            <div className="text-[9px] text-sd-sec-dim">{i.label}</div>
                            <div className={cn('mt-0.5 font-semibold', i.flag ? 'text-sd-sevmed' : 'text-sd-ink')}>{i.value}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                      <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">Identity Audit Logs ({queriedAudits.length})</div>
                      {!queriedAudits.length ? <p className="text-[11px] text-sd-sec-mid">No audit events matched your window.</p> : (
                        <ul className="space-y-1.5">
                          {queriedAudits.map((a) => (
                            <li key={a.id} className="rounded-lg border border-sd-line-soft bg-sd-base p-2.5 text-[11px]">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium text-sd-ink">{a.activityDisplayName}</span>
                                <span className="font-mono text-[9px] text-sd-sec-dim">{fmtUtc(a.ts)}</span>
                              </div>
                              <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">{a.category} · by {a.initiatedBy} → {a.target}</div>
                              <p className="mt-0.5 text-[10px] text-sd-sec-mid">{a.detail}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                    <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">Peer-cohort baseline comparison</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px]">
                        <thead className="border-b border-sd-line font-mono text-[9.5px] uppercase text-sd-sec-dim">
                          <tr><th className="py-1.5 pr-3">Metric</th><th className="py-1.5 pr-3">30d Peer Baseline</th><th className="py-1.5 pr-3">Observed</th><th className="py-1.5">Status</th></tr>
                        </thead>
                        <tbody className="divide-y divide-sd-line-soft">
                          {ueba.peerComparison.map((r) => (
                            <tr key={r.metric}>
                              <td className="py-1.5 pr-3 font-medium text-sd-ink">{r.metric}</td>
                              <td className="py-1.5 pr-3 font-mono text-[10px] text-sd-sec-mid">{r.peerBaseline}</td>
                              <td className="py-1.5 pr-3 font-mono text-[10px] text-sd-ink">{r.observed}</td>
                              <td className="py-1.5"><span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase', r.status === 'normal' ? 'border-sd-mint/40 text-sd-mint-text' : 'border-sd-sevmed/40 text-sd-sevmed')}>{r.status}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {blade === 'graph' ? <BlastRadiusGraph graph={entityGraph} /> : null}

          {blade === 'contain' ? (
            <EntraContainmentBlade
              dossier={dossier}
              checkedContain={checkedContain}
              guided={guided}
              onToggle={(id) => setCheckedContain((prev) => {
                const next = new Set(prev)
                if (next.has(id)) next.delete(id)
                else next.add(id)
                return next
              })}
            />
          ) : null}

          {blade === 'mailbox' ? <EntraMailboxBlade forensics={mailboxForensics} guided={guided} onPin={pinEvidence} /> : null}

          {blade === 'siems' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {siemPlaybooks.map((s) => (
                  <button
                    key={s.platformId}
                    type="button"
                    onClick={() => setSiemId(s.platformId)}
                    className={cn(
                      'rounded-md border px-2.5 py-1 text-[10.5px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt',
                      siemId === s.platformId ? 'border-sd-cobalt bg-sd-cobalt/12 text-sd-cobalt-text' : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink',
                    )}
                  >
                    {s.platform} <span className="font-mono text-[9px] opacity-75">({s.language})</span>
                  </button>
                ))}
              </div>
              <div className="rounded-xl border border-sd-line bg-sd-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-[13px] font-semibold text-sd-ink">{activeSiem.platform}</h4>
                    <p className="mt-0.5 text-[11.5px] text-sd-sec-mid">{activeSiem.workflowSummary}</p>
                  </div>
                  <CopyMini text={activeSiem.query} label={`Copy ${activeSiem.language}`} />
                </div>
                <pre className="mt-3 overflow-x-auto rounded-lg border border-sd-line bg-sd-base p-3 font-mono text-[10.5px] leading-relaxed text-sd-ink">
                  {activeSiem.query}
                </pre>
                {guided ? (
                  <ul className="mt-3 space-y-1 text-[11px] text-sd-sec-strong">
                    {activeSiem.checks.map((c) => (
                      <li key={c} className="flex gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sd-cobalt" aria-hidden /><span>{c}</span></li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          ) : null}

          {blade === 'queue' ? (
            <div className="space-y-3">
              <EntraSprayCard allAlerts={allAlerts} activeAlert={activeAlertInput} guided={guided} onOpenAlert={onOpenAlert} />
              <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                  Other live queue alerts sharing user or source IP ({relatedQueue.length})
                </div>
                {!relatedQueue.length ? (
                  <p className="text-[11.5px] text-sd-sec-mid">No other alerts in the current open queue share this username or source IP.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {relatedQueue.map((o) => (
                      <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sd-line-soft bg-sd-base px-2.5 py-1.5 text-[11px]">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-sd-ink">{o.title}</div>
                          <div className="font-mono text-[9.5px] text-sd-sec-mid">{o.id} · {o.username ?? '—'} · {o.srcIP ?? '—'} · {o.severity ?? '—'}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {onOpenAlert ? (
                            <button type="button" onClick={() => onOpenAlert(o.id)} className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sd-cobalt-text">Open Alert</button>
                          ) : null}
                          {o.username ? (
                            <button type="button" onClick={() => inspectByUsername(o.username!)} className="rounded border border-sd-line px-2 py-0.5 font-mono text-[9.5px] text-sd-ink hover:border-sd-cobalt">Open User</button>
                          ) : null}
                          {onPivot && o.username ? (
                            <button type="button" onClick={() => onPivot(o.username!)} className="rounded border border-sd-line px-2 py-0.5 font-mono text-[9.5px] text-sd-sec hover:text-sd-ink">Filter Queue</button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-sd-line bg-sd-surface p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
                    <AlertTriangle className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Identity Error Code Decoder ({filteredErrors.length}/{ENTRA_ERROR_CODES.length})
                  </span>
                  <input
                    value={errorQuery}
                    onChange={(e) => setErrorQuery(e.target.value)}
                    placeholder="Search e.g. 50074, 7000222, B2B…"
                    className="h-7 w-full rounded-md border border-sd-line bg-sd-base px-2.5 font-mono text-[10.5px] text-sd-ink outline-none focus:border-sd-cobalt sm:w-56"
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
                        errCat === c ? 'border-sd-cobalt bg-sd-cobalt/12 font-semibold text-sd-cobalt-text' : 'border-sd-line bg-sd-base text-sd-sec hover:text-sd-ink',
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {filteredErrors.map((e) => (
                    <div key={e.code} className="rounded-lg border border-sd-line-soft bg-sd-base p-2.5 text-[11px]">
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
      </div>
    </div>
  )
}
