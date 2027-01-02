'use client'

// ============================================================
// SOC Simulator — IOA Detections v15
// Behavioral correlation over the live alert stream: matches are
// derived CLIENT-SIDE from data the store already holds (zero
// payload impact). Rule pack, analyst verdicts and rule modes
// persist in localStorage — like a tuned SIEM rule pack.
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { Panel, SeverityBadge, EmptyState, timeAgo, fmtClock } from './bits'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { csvRow } from '@/lib/soc/shared/csv'
import type { AlertView } from '@/lib/soc/store'
import {
  evaluateIoa, matchId, loadRuleConfigs, saveRuleConfigs, loadMatchStates, saveMatchState,
  recordIoaFires, computeRuleTelemetry, type RuleTelemetry,
  IOA_RULES, ruleWindowMs, ruleMinEvents,
  type IoaMatch, type IoaConfigs, type RuleMode, type MatchState, type StoredMatchState, type IoaRule,
} from '@/lib/soc/ioa'
import { huntForRule, rulesForHunt, HUNT_HYPOTHESES } from '@/lib/soc/hunt'
import { SigmaLab } from './sigma-lab'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { IoaTuningData } from '@/lib/soc/ai-task-types'
import type { IoaFocus } from '@/store/soc-client'
import {
  ScanSearch, Crosshair, ShieldCheck, X, ChevronDown, ChevronRight, Radar,
  Activity, Target, Zap, Download, ExternalLink, Wrench, Eye, EyeOff,
  CircleX, ListChecks, Flame, Search, ShieldAlert, RotateCcw, Code2, Globe, Trash2,
} from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'

const MODES: Array<{ key: RuleMode; label: string; hint: string }> = [
  { key: 'quiet', label: 'Quiet', hint: 'Stricter thresholds — fewer, higher-fidelity detections' },
  { key: 'balanced', label: 'Balanced', hint: 'Designed thresholds — recommended for training' },
  { key: 'aggressive', label: 'Aggressive', hint: 'Wider windows, lower floors — catches more, noisier' },
]

const SEV_FILTERS = ['All', 'Critical', 'High', 'Medium'] as const
const RULE_STATUS_FILTERS = ['All', 'Armed', 'Disabled'] as const
const DISMISS_TTL_MS = 24 * 3600 * 1000

// ---- Client-safe explainable RBA (mirrors correlation-rba.ts, zero server-only imports) ----
type RbaKind = 'user' | 'host' | 'ip' | 'service-account'
interface RbaContribution {
  id: string
  at: string
  rawWeight: number
  decayedWeight: number
  freshness: number
  why: string
  source: 'alert' | 'ioa'
  alertId?: string
}
interface RbaEntityScore {
  key: string
  entity: string
  kind: RbaKind
  score: number
  rawTotal: number
  notable: boolean
  halfLife: string
  contributions: RbaContribution[]
  timeline: Array<{ id: string; at: string; kind: 'alert' | 'ioa'; label: string; severity: string; risk: number; alertId?: string }>
}

const RBA_THRESHOLD = 70
const RBA_HALF_LIFE_MS = 24 * 3600 * 1000

function alertRiskWeight(a: AlertView): { weight: number; reason: string } {
  const sevBase = a.severity === 'Critical' ? 30 : a.severity === 'High' ? 22 : a.severity === 'Medium' ? 12 : a.severity === 'Low' ? 5 : 2
  const raw = `${a.title} ${a.type} ${a.rawLog ?? ''}`.toLowerCase()
  let bonus = 0
  const cues: string[] = []
  if (raw.includes('delete shadows')) { bonus += 24; cues.push('shadow-copy delete') }
  if (raw.includes('-enc ') || raw.includes('frombase64')) { bonus += 14; cues.push('encoded cmd') }
  if (raw.includes('lsass')) { bonus += 20; cues.push('LSASS access') }
  if (raw.includes('kerberos') && raw.includes('rc4')) { bonus += 14; cues.push('Kerberos RC4') }
  if (raw.includes('oauth') || raw.includes('consent')) { bonus += 12; cues.push('OAuth consent') }
  if (raw.includes('mfa') && raw.includes('change')) { bonus += 16; cues.push('MFA change') }
  if (raw.includes('secret')) { bonus += 18; cues.push('secret access') }
  if (raw.includes('bulk') || raw.includes('mass')) { bonus += 14; cues.push('bulk activity') }
  if (raw.includes('unverified')) { bonus += 16; cues.push('unverified principal') }
  const weight = sevBase + Math.min(35, bonus)
  const reason = cues.length ? `${a.type} (${cues.slice(0, 2).join(', ')})` : `${a.type} (${a.severity})`
  return { weight, reason }
}

function parseEntityTarget(entityKey: string, entityLabel: string, sampleAlert?: AlertView): { kind: 'ip' | 'host' | 'user' | 'domain' | 'hash'; value: string } {
  const idx = entityKey.indexOf(':')
  if (idx > 0) {
    const prefix = entityKey.slice(0, idx).toLowerCase()
    const val = entityKey.slice(idx + 1).trim()
    if (val) {
      if (prefix === 'src' || prefix === 'ip' || prefix === 'dst') return { kind: 'ip', value: val }
      if (prefix === 'host' || prefix === 'hostname' || prefix === 'device') return { kind: 'host', value: val }
      if (prefix === 'user' || prefix === 'account') return { kind: 'user', value: val }
      if (prefix === 'domain') return { kind: 'domain', value: val }
      if (prefix === 'hash') return { kind: 'hash', value: val }
    }
  }
  const ip = /\b(\d{1,3}(?:\.\d{1,3}){3})\b/.exec(entityLabel)
  if (ip) return { kind: 'ip', value: ip[1] }
  if (sampleAlert?.srcIP && sampleAlert.srcIP !== 'unknown') return { kind: 'ip', value: sampleAlert.srcIP }
  if (sampleAlert?.hostname && sampleAlert.hostname !== 'unknown') return { kind: 'host', value: sampleAlert.hostname }
  return { kind: 'user', value: sampleAlert?.username || entityLabel }
}

function computeClientRba(alerts: AlertView[], matches: IoaMatch[], states: Record<string, StoredMatchState>): RbaEntityScore[] {
  const timestamps = [
    ...alerts.map((a) => Date.parse(a.createdAt)),
    ...matches.map((m) => Date.parse(m.lastSeen)),
  ].filter((t) => Number.isFinite(t))
  const anchorMs = timestamps.length ? Math.max(...timestamps) : Date.now()

  const map = new Map<string, RbaEntityScore>()
  const ensure = (kind: RbaKind, entity: string): RbaEntityScore => {
    const key = `${kind}:${entity}`
    let rec = map.get(key)
    if (!rec) {
      rec = {
        key, entity, kind, score: 0, rawTotal: 0, notable: false,
        halfLife: '24h exp-decay',
        contributions: [],
        timeline: [],
      }
      map.set(key, rec)
    }
    return rec
  }

  // Open alerts contribute weighted, time-decayed risk
  for (const a of alerts) {
    if (a.status === 'Resolved' && a.classification === 'False Positive') continue
    const ts = Date.parse(a.createdAt)
    const age = Number.isFinite(ts) ? Math.max(0, anchorMs - ts) : 0
    const freshness = Math.pow(0.5, age / RBA_HALF_LIFE_MS)
    const { weight, reason } = alertRiskWeight(a)
    const decayed = weight * freshness

    const targets: Array<[RbaKind, string]> = []
    if (a.username && a.username !== 'unknown') {
      targets.push([a.username.startsWith('svc-') ? 'service-account' : 'user', a.username])
    }
    if (a.hostname && a.hostname !== 'unknown') targets.push(['host', a.hostname])
    if (a.srcIP && a.srcIP !== 'unknown') targets.push(['ip', a.srcIP])

    for (const [kind, ent] of targets) {
      const rec = ensure(kind, ent)
      rec.rawTotal += weight
      rec.score += decayed
      rec.contributions.push({
        id: `a:${a.id}`,
        at: a.createdAt,
        rawWeight: weight,
        decayedWeight: Math.round(decayed * 10) / 10,
        freshness,
        why: reason,
        source: 'alert',
        alertId: a.id,
      })
      rec.timeline.push({
        id: `a:${a.id}`,
        at: a.createdAt,
        kind: 'alert',
        label: a.title,
        severity: a.severity,
        risk: Math.round(decayed * 10) / 10,
        alertId: a.id,
      })
    }
  }

  // Live open/confirmed IOA matches amplify entity risk
  for (const m of matches) {
    const st = states[matchId(m.ruleId, m.entityKey)]?.state ?? 'open'
    if (st === 'dismissed') continue
    const ts = Date.parse(m.lastSeen)
    const age = Number.isFinite(ts) ? Math.max(0, anchorMs - ts) : 0
    const freshness = Math.pow(0.5, age / RBA_HALF_LIFE_MS)
    const weight = Math.round(m.score * 0.6)
    const decayed = weight * freshness
    const pivot = parseEntityTarget(m.entityKey, m.entity, m.events[0]?.alert)
    const kind: RbaKind = pivot.kind === 'ip' ? 'ip' : pivot.kind === 'host' ? 'host' : pivot.value.startsWith('svc-') ? 'service-account' : 'user'
    const rec = ensure(kind, pivot.value)
    rec.rawTotal += weight
    rec.score += decayed
    rec.contributions.push({
      id: `m:${m.ruleId}:${m.entityKey}`,
      at: m.lastSeen,
      rawWeight: weight,
      decayedWeight: Math.round(decayed * 10) / 10,
      freshness,
      why: `IOA ${m.ruleId} (${m.events.length} events${st === 'confirmed' ? ', confirmed' : ''})`,
      source: 'ioa',
      alertId: m.events[0]?.alert.id,
    })
    rec.timeline.push({
      id: `m:${m.ruleId}:${m.entityKey}`,
      at: m.lastSeen,
      kind: 'ioa',
      label: `${m.ruleName} — ${m.detail ?? `${m.events.length} correlated events`}`,
      severity: m.severity,
      risk: Math.round(decayed * 10) / 10,
      alertId: m.events[0]?.alert.id,
    })
  }

  return [...map.values()]
    .map((r) => ({
      ...r,
      score: Math.round(r.score),
      rawTotal: Math.round(r.rawTotal),
      notable: r.score >= RBA_THRESHOLD,
      contributions: r.contributions.sort((a, b) => b.decayedWeight - a.decayedWeight).slice(0, 8),
      timeline: r.timeline.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-20),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
}

function buildStarterSigmaYaml(m: IoaMatch, rule?: IoaRule): string {
  const tacticTag = `attack.${m.mitre.tactic.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
  const techTag = `attack.${m.mitre.id.toLowerCase()}`
  const types = [...new Set(m.events.map((e) => e.alert.type).filter(Boolean))].slice(0, 4)
  const level = m.severity.toLowerCase() === 'critical' ? 'critical' : m.severity.toLowerCase() === 'high' ? 'high' : 'medium'
  const selectionLines = [
    `  selection:`,
    types.length ? `    type:\n${types.map((t) => `      - '${t.replace(/'/g, "''")}'`).join('\n')}` : `    mitreId: '${m.mitre.id}'`,
  ]
  const pivot = parseEntityTarget(m.entityKey, m.entity, m.events[0]?.alert)
  const commentEntity = pivot.kind === 'ip' ? `srcIP: '${pivot.value}'` : pivot.kind === 'host' ? `hostname: '${pivot.value}'` : `username: '${pivot.value}'`
  return [
    `title: ${m.ruleName}`,
    `id: ${m.ruleId}-${m.mitre.id.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    `status: experimental`,
    `description: '${(rule?.intent ?? m.detail ?? `Behavioral sequence matching ${m.ruleName}`).replace(/'/g, "''")}'`,
    `tags:`,
    `  - ${tacticTag}`,
    `  - ${techTag}`,
    `logsource:`,
    `  category: security_alerts`,
    `  product: siem`,
    `detection:`,
    ...selectionLines,
    `  # Observed entity example: ${commentEntity}`,
    `  timeframe: ${m.windowMin}m`,
    `  condition: selection`,
    `falsepositives:`,
    `  - Authorized administrative activity or scheduled automation`,
    `level: ${level}`,
  ].join('\n')
}

/** v33: per-rule performance readout — the numbers a detection engineer
 *  tunes against: lifetime fires, 24h fires, and the analyst confirm rate. */
function RuleTelemetryChips({ t }: { t?: RuleTelemetry }) {
  if (!t || (!t.fires && !t.confirmed && !t.dismissed)) {
    return <div className="mt-0.5 font-mono text-[9px] text-sd-sec-dim">no telemetry yet — fires are recorded as matches appear</div>
  }
  const rate = t.confirmRate
  return (
    <div data-soc-guide="ioa.fires" className="mt-0.5 flex flex-wrap items-center gap-1 font-mono text-[9px] text-sd-sec-dim">
      <span title="Distinct matches ever sighted">{t.fires} fire{t.fires === 1 ? '' : 's'}</span>
      {t.fires24h ? <span className="text-sd-sevhigh-btn/80" title="Fires first sighted in the last 24h">· {t.fires24h} in 24h</span> : null}
      {rate != null ? (
        <span className={rate >= 0.5 ? 'text-sd-mint/80' : 'text-sd-sec-dim'} title="Confirmed / (confirmed + dismissed) — your verdicts on this rule's fires">
          · {Math.round(rate * 100)}% confirmed
        </span>
      ) : (
        <span title="No verdicts on this rule's fires yet">· unjudged</span>
      )}
    </div>
  )
}

function tacticChipLabel(t: string): string {
  return t.replace(' and ', ' / ').replace('Command and Control', 'C2')
}

export function DetectionsView() {
  const { alerts, incidents, ready, setView, selectAlert, pushNotif, setHuntSeed, setIntelSeed, openEntityPivot, ioaFocus, setIoaFocus, act } = useSoc(
    useShallow((s) => ({
      alerts: s.alerts,
      incidents: s.incidents,
      ready: s.ready,
      setView: s.setView,
      selectAlert: s.selectAlert,
      pushNotif: s.pushNotif,
      setHuntSeed: s.setHuntSeed,
      setIntelSeed: s.setIntelSeed,
      openEntityPivot: s.openEntityPivot,
      ioaFocus: s.ioaFocus,
      setIoaFocus: s.setIoaFocus,
      act: s.act,
    })),
  )
  // v42: AI rule-pack tuner — reviews modes + telemetry + confirm rates
  const tuner = useAiTask<IoaTuningData>('ioa-tuning')

  const [configs, setConfigs] = useState<IoaConfigs>({})
  const [states, setStates] = useState<Record<string, StoredMatchState>>({})
  const [telemetry, setTelemetry] = useState<Record<string, RuleTelemetry>>({})
  const [sevFilter, setSevFilter] = useState<(typeof SEV_FILTERS)[number]>('All')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showDismissed, setShowDismissed] = useState(false)
  const [promotedIds, setPromotedIds] = useState<Set<string>>(new Set())
  const [promotingId, setPromotingId] = useState<string | null>(null)
  // Rule Pack search & filters
  const [ruleQ, setRuleQ] = useState('')
  const [ruleSevFilter, setRuleSevFilter] = useState<(typeof SEV_FILTERS)[number]>('All')
  const [ruleTacticFilter, setRuleTacticFilter] = useState<string>('All')
  const [ruleStatusFilter, setRuleStatusFilter] = useState<(typeof RULE_STATUS_FILTERS)[number]>('All')
  // RBA Risk Board expanded entity
  const [rbaExpanded, setRbaExpanded] = useState<string | null>(null)
  // one-shot hand-off from a closed hunt (gap outcome) — consumed from the store on mount
  const [gapFocus, setGapFocus] = useState<IoaFocus | null>(null)

  // localStorage is only safe after mount; the view renders behind the ready gate
  useEffect(() => {
    setConfigs(loadRuleConfigs())
    setStates(loadMatchStates())
  }, [])

  // ---- the detection ↔ hunt loop, direction B: a closed hunt handed its gap here ----
  const gapCovered = useMemo<IoaRule[]>(() => {
    if (!gapFocus) return []
    const hyp = HUNT_HYPOTHESES.find((h) => h.id === gapFocus.hypothesisId)
    return hyp ? rulesForHunt(hyp) : []
  }, [gapFocus])

  useEffect(() => {
    if (!ioaFocus) return
    setGapFocus(ioaFocus)
    setIoaFocus(null)
  }, [ioaFocus, setIoaFocus])

  // expand + scroll to the first rule that covers the handed-over technique
  useEffect(() => {
    if (!gapFocus || gapCovered.length === 0) return
    setExpanded(`rule:${gapCovered[0].id}`)
    const t = setTimeout(() => document.getElementById(`rule-${gapCovered[0].id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200)
    return () => clearTimeout(t)
  }, [gapFocus, gapCovered])

  // ---- live correlation (pure, memoized on the alert window) ----
  const matches = useMemo(() => evaluateIoa(alerts, { configs }), [alerts, configs])

  // Record newly-sighted matches FIRST, then compute telemetry from fresh localStorage (zero lag)
  useEffect(() => {
    recordIoaFires(matches)
    setTelemetry(computeRuleTelemetry())
  }, [matches, states])

  const visible = useMemo(
    () => matches.filter((m) => {
      const st = states[matchId(m.ruleId, m.entityKey)]?.state ?? 'open'
      if (st === 'dismissed' && !showDismissed) return false
      return sevFilter === 'All' || m.severity === sevFilter
    }),
    [matches, states, sevFilter, showDismissed],
  )

  const openCount = matches.filter((m) => (states[matchId(m.ruleId, m.entityKey)]?.state ?? 'open') === 'open').length
  const confirmedCount = matches.filter((m) => states[matchId(m.ruleId, m.entityKey)]?.state === 'confirmed').length
  const dismissedCount = matches.filter((m) => states[matchId(m.ruleId, m.entityKey)]?.state === 'dismissed').length
  const armedRules = IOA_RULES.filter((r) => configs[r.id]?.enabled !== false).length
  const correlatedEvents = new Set(matches.flatMap((m) => m.events.map((e) => e.alert.id))).size
  const topTactic = useMemo(() => {
    const c = new Map<string, number>()
    for (const m of visible) c.set(m.mitre.tactic, (c.get(m.mitre.tactic) ?? 0) + 1)
    let best = '—'; let n = 0
    for (const [t, k] of c) if (k > n) { best = t; n = k }
    return best
  }, [visible])
  const peakScore = matches.length ? matches[0].score : 0

  // tactic coverage across the whole pack (armed rules only)
  const coverage = useMemo(() => {
    const c = new Map<string, number>()
    for (const r of IOA_RULES) {
      if (configs[r.id]?.enabled === false) continue
      c.set(r.mitre.tactic, (c.get(r.mitre.tactic) ?? 0) + 1)
    }
    return Array.from(c.entries()).sort((a, b) => b[1] - a[1])
  }, [configs])

  // Rule pack tactic list + filtered rule pack
  const allTactics = useMemo(() => [...new Set(IOA_RULES.map((r) => r.mitre.tactic))].sort(), [])
  const filteredRules = useMemo(() => {
    const needle = ruleQ.trim().toLowerCase()
    return IOA_RULES.filter((r) => {
      const enabled = configs[r.id]?.enabled !== false
      if (ruleStatusFilter === 'Armed' && !enabled) return false
      if (ruleStatusFilter === 'Disabled' && enabled) return false
      if (ruleSevFilter !== 'All' && r.severity !== ruleSevFilter) return false
      if (ruleTacticFilter !== 'All' && r.mitre.tactic !== ruleTacticFilter) return false
      if (needle && !`${r.name} ${r.intent} ${r.behavior} ${r.mitre.id} ${r.mitre.tactic} ${r.tags.join(' ')}`.toLowerCase().includes(needle)) return false
      return true
    })
  }, [configs, ruleQ, ruleSevFilter, ruleTacticFilter, ruleStatusFilter])

  // Suppressed / allowlisted matchIds from localStorage
  const suppressedEntries = useMemo(() => {
    const now = Date.now()
    return Object.entries(states)
      .filter(([, v]) => v.state === 'dismissed')
      .map(([id, v]) => {
        const [ruleId, ...rest] = id.split('|')
        const rule = IOA_RULES.find((r) => r.id === ruleId)
        const remainingMs = Math.max(0, DISMISS_TTL_MS - (now - v.t))
        const remainingHrs = Math.ceil(remainingMs / 3_600_000)
        return {
          id,
          ruleId,
          ruleName: rule?.name ?? ruleId,
          entityKey: rest.join('|') || 'unknown',
          dismissedAt: v.t,
          remainingHrs,
        }
      })
      .sort((a, b) => b.dismissedAt - a.dismissedAt)
  }, [states])

  // Client-safe RBA Risk Board
  const rbaEntities = useMemo(() => computeClientRba(alerts, matches, states), [alerts, matches, states])
  const notableEntities = useMemo(() => rbaEntities.filter((e) => e.notable).length, [rbaEntities])

  // detections-per-10min activity (first-seen of each match), last 60 min
  const activity = useMemo(() => {
    const now = Date.now()
    const bins = 6
    const step = 10 * 60_000
    const rows = Array.from({ length: bins }, (_, i) => ({
      label: new Date(now - (bins - 1 - i) * step).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
      open: 0, confirmed: 0,
    }))
    for (const m of matches) {
      const dt = now - new Date(m.firstSeen).getTime()
      const idx = bins - 1 - Math.floor(dt / step)
      if (idx < 0 || idx >= bins) continue
      const st = states[matchId(m.ruleId, m.entityKey)]?.state ?? 'open'
      if (st === 'confirmed') rows[idx].confirmed += 1
      else if (st === 'open') rows[idx].open += 1
    }
    return rows
  }, [matches, states])

  function setRuleConfig(id: string, patch: { enabled?: boolean; mode?: RuleMode }) {
    const next = { ...configs, [id]: { ...configs[id], ...patch } }
    setConfigs(next)
    saveRuleConfigs(next)
  }

  // v42: build the tuner payload from the analyst's live rule-pack state
  const askTuner = () => {
    const modes: Record<string, string> = {}
    for (const r of IOA_RULES) modes[r.id] = configs[r.id]?.mode ?? 'balanced'
    const telemetryRows = IOA_RULES.map((r) => {
      const t = telemetry[r.id]
      return { id: r.id, fires: t?.fires ?? 0, fires24h: t?.fires24h ?? 0, confirmRate: t?.confirmRate ?? null }
    })
    void tuner.run({
      modes,
      telemetry: telemetryRows,
      openMatches: matches
        .filter((m) => (states[matchId(m.ruleId, m.entityKey)]?.state ?? 'open') === 'open')
        .slice(0, 10)
        .map((m) => ({ id: m.ruleId, entity: m.entity, severity: m.severity })),
    })
  }

  function verdict(m: IoaMatch, state: MatchState) {
    const id = matchId(m.ruleId, m.entityKey)
    saveMatchState(id, state)
    setStates(loadMatchStates())
    if (state === 'confirmed') {
      pushNotif('ok', `IOA confirmed: ${m.ruleName}`, `${m.entity} — promote it to an incident or contribute it in Triage.`)
    }
  }

  function restoreSuppressed(id: string) {
    saveMatchState(id, 'open')
    setStates(loadMatchStates())
    pushNotif('info', 'Suppression cleared', `${id} is visible again in the live detection feed.`)
  }

  function clearAllSuppressed() {
    if (!suppressedEntries.length) return
    for (const entry of suppressedEntries) saveMatchState(entry.id, 'open')
    setStates(loadMatchStates())
    pushNotif('info', `Cleared ${suppressedEntries.length} suppressions`, 'All dismissed IOA matchIds were restored to open.')
  }

  const incidentTitleFor = (m: IoaMatch) => `IOA: ${m.ruleName} — ${m.entity}`
  const isPromoted = (m: IoaMatch) => {
    const id = matchId(m.ruleId, m.entityKey)
    const title = incidentTitleFor(m)
    return promotedIds.has(id) || incidents.some((inc) => inc.title === title)
  }

  /** v33: promote a confirmed behavioral match into a real incident (duplicate-guarded). */
  async function promoteToIncident(m: IoaMatch) {
    const id = matchId(m.ruleId, m.entityKey)
    const title = incidentTitleFor(m)
    if (promotingId === id || isPromoted(m)) {
      pushNotif('info', 'Incident already exists', `${title} is already tracked in Incidents.`)
      return
    }
    setPromotingId(id)
    try {
      const r = await act({
        type: 'incident-create',
        title,
        severity: m.severity,
        alertIds: m.events.map((e) => e.alert.id),
      })
      if (r?.ok) {
        setPromotedIds((cur) => {
          const next = new Set(cur)
          next.add(id)
          return next
        })
        pushNotif('ok', 'IOA match promoted to incident', `${m.ruleName} on ${m.entity} — run the NIST phases in the Incidents module.`)
      }
    } finally {
      setPromotingId(null)
    }
  }

  function pivotToIntel(value: string, source: string) {
    setIntelSeed({ value, from: source })
    setView('intel')
  }

  function pivotToSigma(m: IoaMatch, rule?: IoaRule) {
    const yaml = buildStarterSigmaYaml(m, rule)
    void navigator.clipboard?.writeText(yaml).catch(() => {})
    pushNotif('ok', 'Starter Sigma rule copied', `Paste into Sigma Console to test against the live pool (${m.ruleId}).`)
    setView('sigma')
  }

  function openInTriage(alertId: string) {
    selectAlert(alertId)
    setView('triage')
  }

  function exportCsv() {
    const rows = [
      ['rule', 'severity', 'mitre', 'entity', 'score', 'events', 'first_seen', 'last_seen', 'state', 'detail'],
      ...matches.map((m) => {
        const st = states[matchId(m.ruleId, m.entityKey)]?.state ?? 'open'
        return [
          m.ruleName, m.severity, m.mitre.id, m.entity, String(m.score), String(m.events.length),
          m.firstSeen, m.lastSeen, st, m.detail ?? '',
        ]
      }),
    ]
    const csv = rows.map((r) => csvRow(r)).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ioa-detections-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink">
            <ScanSearch className="h-5 w-5 text-sd-sevhigh" /> IOA Detections
          </h1>
          <p className="text-xs text-sd-sec-mid">
            Behavioral correlation over the live stream — Indicators of <span className="text-sd-sec-strong">Attack</span>, not compromise. Rules sequence and threshold the telemetry the way a SIEM analytics pack does, so you learn <span className="text-sd-sevhigh/90">what to detect</span> and <span className="text-sd-sevhigh/90">why it fires</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AiButton onClick={askTuner} busy={tuner.busy} label="AI rule-pack tuner" className="border-sd-sevhigh-btn/40 text-sd-sevhigh hover:border-sd-sevhigh/70 hover:text-sd-sevhigh-text" />
          <Button size="sm" variant="outline" className="h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh" disabled={!matches.length} onClick={exportCsv}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export (CSV)
          </Button>
          <div className="flex items-center gap-1.5 rounded-md border border-sd-mint/30 bg-sd-mint/10 px-3 py-1.5 text-xs font-semibold text-sd-mint">
            <Radar className="h-3.5 w-3.5" /> {armedRules}/{IOA_RULES.length} rules armed
          </div>
        </div>
      </div>

      {/* v42: AI rule-pack tuner panel */}
      {tuner.data || tuner.error ? (
        <AiPanel
          title="AI rule-pack tuner"
          busy={tuner.busy}
          error={tuner.error}
          source={tuner.source}
          onRetry={askTuner}
          onClose={tuner.clear}
          note="evidence-based — fires vs confirm rate"
        >
          {tuner.data ? (
            <div className="space-y-2.5">
              <p className="text-[11.5px] font-semibold text-sd-ink-2">{tuner.data.headline}</p>
              {tuner.data.tune.length ? (
                <div className="space-y-1.5">
                  {tuner.data.tune.map((t, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2 rounded border border-sd-line-soft/70 bg-sd-surface/40 px-2.5 py-1.5">
                      <span className={cn('rounded px-1.5 py-px font-mono text-[9px] font-bold uppercase',
                        t.change === 'quiet' ? 'bg-sd-cobalt-deep/15 text-sd-cobalt-fixed-text' : t.change === 'aggressive' ? 'bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft' : 'bg-sd-line-soft/50 text-sd-sec')}>{t.change}</span>
                      <span className="min-w-0 flex-1 text-[11px] font-semibold text-sd-ink-2">{t.rule}</span>
                      <span className="w-full text-[10.5px] leading-relaxed text-sd-sec-mid sm:w-auto sm:flex-[1_1_100%]">{t.why}</span>
                    </div>
                  ))}
                </div>
              ) : null}
              <p className="text-[10.5px] leading-relaxed text-sd-sec-mid">{tuner.data.coverage}</p>
              <p className="text-[10.5px] leading-relaxed text-sd-sevhigh-text dark:text-sd-sevhigh/90">Watch: {tuner.data.watch}</p>
            </div>
          ) : null}
        </AiPanel>
      ) : null}

      {/* one-shot banner: a closed hunt handed its detection gap over */}
      {gapFocus ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/10 px-3.5 py-2.5 text-xs text-sd-cobalt-ink dark:text-sd-cobalt-text">
          <Crosshair className="h-4 w-4 shrink-0" />
          <span className="font-bold">Detection gap handed over from {gapFocus.fromHunt}</span>
          <span className="min-w-0 flex-1 text-sd-cobalt-ink/90 dark:text-sd-cobalt-text/85">
            “{gapFocus.huntTitle}”{gapFocus.technique ? <> — technique <span className="font-mono">{gapFocus.technique}</span>.</> : '.'}
            {' '}{gapCovered.length > 0
              ? <>{gapCovered.length} {gapCovered.length > 1 ? 'rules' : 'rule'} in the pack already {gapCovered.length > 1 ? 'touch' : 'touches'} this behavior — highlighted below. The hunt question: do their windows and telemetry match what the hunt found, or is the gap in what they <em>don't</em> sequence?</>
              : <>No rule in this pack covers it yet — this gap is exactly what the detection-engineering backlog is for.</>}
          </span>
          <button aria-label="Dismiss hand-off note" className="shrink-0 text-sd-cobalt-dim-2/70 transition-colors hover:text-sd-cobalt-ink dark:text-sd-cobalt-fixed-text/60 dark:hover:text-sd-cobalt-text" onClick={() => setGapFocus(null)}><X className="h-3.5 w-3.5" /></button>
        </div>
      ) : null}

      {/* Unified hairline KPI strip (replaces 6 bulky wireframe boxes) */}
      <div className="grid grid-cols-2 divide-y divide-sd-line overflow-hidden rounded-lg border border-sd-line bg-sd-surface sm:grid-cols-3 xl:grid-cols-6 xl:divide-x xl:divide-y-0">
        {[
          { label: 'Active detections', val: openCount, sub: 'in current window', tone: openCount ? 'text-sd-sevcrit' : 'text-sd-ink' },
          { label: 'Confirmed', val: confirmedCount, sub: `${dismissedCount} dismissed`, tone: 'text-sd-mint' },
          { label: 'Rules armed', val: `${armedRules}/${IOA_RULES.length}`, sub: 'tunable below', tone: 'text-sd-ink' },
          { label: 'Events correlated', val: correlatedEvents, sub: `${alerts.length} in window`, tone: 'text-sd-ink' },
          { label: 'Top tactic', val: tacticChipLabel(topTactic), sub: 'most active', tone: 'text-sd-ink', small: true },
          { label: 'Peak score', val: peakScore, sub: 'highest match', tone: peakScore >= 70 ? 'text-sd-sevhigh' : 'text-sd-ink' },
        ].map((k) => (
          <div key={k.label} className="px-4 py-3">
            <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.06em] text-sd-sec-dim">{k.label}</div>
            <div className={cn('mt-1 font-mono font-semibold tabular-nums', k.small ? 'truncate text-[15px] leading-7' : 'text-[22px] leading-7', k.tone)}>{k.val}</div>
            <div className="text-[11px] text-sd-sec-dim">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Live detection feed (2/3) + activity & coverage sidebar (1/3) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Panel
            title={<span className="flex items-center gap-2"><Zap className="h-4 w-4 text-sd-sec-mid" /> Live detection feed</span>}
            right={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setShowDismissed((v) => !v)}
                  className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                    showDismissed ? 'border-sd-sec-dim bg-sd-surface2 text-sd-ink' : 'border-sd-line text-sd-sec-mid hover:text-sd-ink')}
                >
                  {showDismissed ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />} Dismissed
                </button>
                <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface2 p-0.5">
                  {SEV_FILTERS.map((f) => (
                    <button key={f} onClick={() => setSevFilter(f)}
                      className={cn('rounded min-h-[24px] px-2 text-[11px] font-medium transition-colors',
                        sevFilter === f ? 'bg-sd-ink text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink')}>
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            }
          >
            {!ready ? (
              <EmptyState icon={<Radar className="h-7 w-7" />} title="Connecting to correlation engine…" />
            ) : visible.length === 0 ? (
              <EmptyState
                icon={<ScanSearch className="h-8 w-8" />}
                title="No behavioral detections in this window"
                hint="IOA rules fire on multi-event sequences across the alert stream."
              />
            ) : (
              <div className="-m-4 divide-y divide-sd-line">
                {visible.map((m) => {
                  const id = matchId(m.ruleId, m.entityKey)
                  const st: MatchState = states[id]?.state ?? 'open'
                  const isOpen = expanded === id
                  const rule = IOA_RULES.find((r) => r.id === m.ruleId)
                  return (
                    <div key={id} className={cn(st === 'dismissed' && 'opacity-55')}>
                      <button className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-sd-surface2/50" onClick={() => setExpanded(isOpen ? null : id)}>
                        {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-sd-sec-dim" /> : <ChevronRight className="h-4 w-4 shrink-0 text-sd-sec-dim" />}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-sd-ink">{m.ruleName}</span>
                            <SeverityBadge s={m.severity} />
                            <span className="font-mono text-[10.5px] text-sd-sec-dim">{m.mitre.id}</span>
                            {m.intelHostile > 0 ? <span className="rounded bg-sd-sevcrit-btn/10 px-1.5 py-px font-mono text-[10px] font-medium text-sd-sevcrit">{m.intelHostile} intel hit{m.intelHostile > 1 ? 's' : ''}</span> : null}
                            {st !== 'open' ? (
                              <span className={cn('rounded px-1.5 py-px text-[10.5px] font-medium capitalize', st === 'confirmed' ? 'bg-sd-mint/10 text-sd-mint' : 'bg-sd-surface2 text-sd-sec')}>
                                {st}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-sd-sec-mid">
                            <span className="font-mono text-sd-ink-2">{m.entity}</span>
                            <span>·</span>
                            <span>{m.events.length} events in {m.windowMin}m</span>
                            <span>·</span>
                            <span>{timeAgo(m.lastSeen)}</span>
                          </div>
                        </div>
                        <div className="w-12 shrink-0 text-right">
                          <div className={cn('font-mono text-[17px] font-semibold tabular-nums', m.score >= 70 ? 'text-sd-sevcrit' : m.score >= 45 ? 'text-sd-sevhigh' : 'text-sd-ink')}>{m.score}</div>
                          <div className="font-mono text-[9.5px] uppercase tracking-wider text-sd-sec-dim">score</div>
                        </div>
                      </button>

                      {isOpen ? (
                        <div className="space-y-3 border-t border-sd-line-soft bg-sd-surface2/40 px-4 py-3.5 pl-11">
                          <div className="h-1 overflow-hidden rounded-full bg-sd-line">
                            <div className={cn('h-full rounded-full', m.score >= 70 ? 'bg-sd-sevcrit-btn' : m.score >= 45 ? 'bg-sd-sevhigh-btn' : 'bg-sd-cobalt')} style={{ width: `${m.score}%` }} />
                          </div>

                          <div className="space-y-1">
                            <div className="font-mono text-[10px] font-medium uppercase tracking-wider text-sd-sec-dim">Correlated events (oldest → newest)</div>
                            <div className="divide-y divide-sd-line-soft rounded-md border border-sd-line bg-sd-surface">
                              {m.events.map(({ alert: a }) => (
                                <div key={a.id} className="flex items-center gap-2.5 px-3 py-1.5 text-[12px]">
                                  <span className="shrink-0 font-mono text-[10.5px] text-sd-sec-dim">{fmtClock(a.createdAt)}</span>
                                  <span className={cn('shrink-0 font-mono text-[10px] font-semibold uppercase', a.severity === 'Critical' ? 'text-sd-sevcrit' : a.severity === 'High' ? 'text-sd-sevhigh' : 'text-sd-sec')}>{a.severity}</span>
                                  <span className="min-w-0 flex-1 truncate text-sd-ink-2">{a.title}</span>
                                  <span className="hidden font-mono text-[10.5px] text-sd-sec-dim sm:inline">{a.mitreId}</span>
                                  <button className="text-sd-sec-dim transition-colors hover:text-sd-ink" title="Open in Alert Triage" onClick={(e) => { e.stopPropagation(); openInTriage(a.id) }}>
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>

                          {rule ? (
                            <div className="rounded-md border border-sd-line bg-sd-surface px-3 py-2.5">
                              <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-sd-sec-dim">
                                <Wrench className="h-3 w-3" /> How to confirm — {rule.mitre.technique} ({rule.mitre.id})
                              </div>
                              <ol className="space-y-1 text-[12px] text-sd-sec">
                                {rule.howToConfirm.map((h, i) => (
                                  <li key={i} className="flex gap-2"><span className="font-mono text-sd-sec-dim">{i + 1}.</span><span>{h}</span></li>
                                ))}
                              </ol>
                            </div>
                          ) : null}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <Button size="sm" className={cn('h-7 gap-1.5 text-xs font-medium', st === 'confirmed' ? 'bg-sd-mint/15 text-sd-mint-text hover:bg-sd-mint/20' : 'bg-sd-mint-btn text-white hover:opacity-90')} onClick={() => verdict(m, st === 'confirmed' ? 'open' : 'confirmed')}>
                              <ShieldCheck className="h-3.5 w-3.5" /> {st === 'confirmed' ? 'Confirmed' : 'Confirm behavior'}
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-line bg-sd-surface text-xs" onClick={() => verdict(m, st === 'dismissed' ? 'open' : 'dismissed')}>
                              <CircleX className="h-3.5 w-3.5" /> {st === 'dismissed' ? 'Undo dismiss' : 'Dismiss'}
                            </Button>
                            {st === 'confirmed' ? (
                              isPromoted(m) ? (
                                <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-mint/40 bg-sd-mint/10 text-xs text-sd-mint-text" onClick={() => setView('incidents')}>
                                  <Flame className="h-3.5 w-3.5" /> Promoted — view incident
                                </Button>
                              ) : (
                                <Button size="sm" variant="outline" disabled={promotingId === id} className="h-7 gap-1.5 border-sd-line bg-sd-surface text-xs text-sd-cobalt-text disabled:opacity-50" onClick={() => void promoteToIncident(m)}>
                                  <Flame className="h-3.5 w-3.5" /> {promotingId === id ? 'Promoting…' : 'Promote to incident'}
                                </Button>
                              )
                            ) : null}
                            {(() => {
                              const pivot = parseEntityTarget(m.entityKey, m.entity, m.events[0]?.alert)
                              return (
                                <>
                                  <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-line bg-sd-surface text-xs" onClick={() => pivotToIntel(pivot.value, m.ruleId)} title={`Lookup ${pivot.value} in Threat Intel`}>
                                    <Globe className="h-3.5 w-3.5" /> Intel
                                  </Button>
                                  <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-line bg-sd-surface text-xs" onClick={() => openEntityPivot(pivot)} title={`Open entity pivot drawer for ${pivot.kind}:${pivot.value}`}>
                                    <Search className="h-3.5 w-3.5" /> Entity pivot
                                  </Button>
                                </>
                              )
                            })()}
                            <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-line bg-sd-surface text-xs" onClick={() => pivotToSigma(m, rule)} title="Copy starter Sigma YAML rule and open Sigma Console">
                              <Code2 className="h-3.5 w-3.5" /> Sigma Console
                            </Button>
                            {(() => {
                              const hyp = rule ? huntForRule(rule) : null
                              return hyp ? (
                                <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-line bg-sd-surface text-xs" onClick={() => { setHuntSeed({ hypothesisId: hyp.id, fromRule: m.ruleName }); setView('hunt') }}>
                                  <Crosshair className="h-3.5 w-3.5" /> Hunt this behavior
                                </Button>
                              ) : null
                            })()}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}
          </Panel>
        </div>

        {/* right column: activity chart + tactic coverage (no clipped rule pack!) */}
        <div className="space-y-4">
          <Panel title={<span className="flex items-center gap-2"><Target className="h-4 w-4 text-sd-sec-mid" /> ATT&CK tactic coverage</span>}
            right={<span className="font-mono text-[10.5px] text-sd-sec-dim">{coverage.length} tactics · {armedRules} rules</span>}>
            {coverage.length === 0 ? (
              <div className="text-xs text-sd-sec-mid">All rules disabled — arm some below.</div>
            ) : (
              <div className="space-y-2">
                {coverage.map(([tactic, n]) => {
                  const firing = visible.filter((m) => m.mitre.tactic === tactic).length
                  return (
                    <div key={tactic} className="flex items-center gap-2">
                      <span className="w-32 shrink-0 truncate text-[11.5px] text-sd-sec" title={tactic}>{tacticChipLabel(tactic)}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sd-surface2">
                        <div className={cn('h-full rounded-full', firing ? 'bg-sd-cobalt' : 'bg-sd-sec-dim/50')} style={{ width: `${Math.min(100, (n / IOA_RULES.length) * 100 * 3)}%` }} />
                      </div>
                      <span className="w-5 text-right font-mono text-[11px] tabular-nums text-sd-sec-mid">{n}</span>
                      {firing ? <span className="rounded bg-sd-sevcrit-btn/10 px-1.5 py-px font-mono text-[10px] font-medium text-sd-sevcrit">{firing} live</span> : <span className="w-10" />}
                    </div>
                  )
                })}
              </div>
            )}
          </Panel>

          <Panel title={<span className="flex items-center gap-2"><Activity className="h-4 w-4 text-sd-sec-mid" /> Activity (10 min bins)</span>}>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activity} margin={{ top: 4, right: 6, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ioaOpen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-sd-cobalt)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--color-sd-cobalt)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="ioaConf" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--sev-verified)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--sev-verified)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} axisLine={{ stroke: 'var(--chart-grid)' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 6, fontSize: 12 }}
                    labelStyle={{ color: 'var(--chart-tip-text)' }}
                  />
                  <Area type="monotone" dataKey="open" name="Open" stroke="var(--color-sd-cobalt)" strokeWidth={1.75} fill="url(#ioaOpen)" />
                  <Area type="monotone" dataKey="confirmed" name="Confirmed" stroke="var(--sev-verified)" strokeWidth={1.75} fill="url(#ioaConf)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>
      </div>

      {/* RBA Risk Board & Entity Timeline (client-safe explainable scoring) */}
      <Panel
        title={<span className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-sd-sevhigh" /> Risk-Based Alerting (RBA) board & entity timelines</span>}
        right={<span className="font-mono text-[10.5px] text-sd-sec-dim">{notableEntities} notable (≥{RBA_THRESHOLD}) · 24h half-life exp-decay</span>}
      >
        {rbaEntities.length === 0 ? (
          <EmptyState icon={<ShieldAlert className="h-7 w-7" />} title="No entity risk accumulated yet" hint="Weighted alert behaviors and open IOA matches roll up per user, host, IP, and service account." />
        ) : (
          <div className="space-y-2">
            {rbaEntities.map((ent) => {
              const isOpen = rbaExpanded === ent.key
              const decayRatio = ent.rawTotal > 0 ? Math.min(100, Math.round((ent.score / ent.rawTotal) * 100)) : 0
              const scorePct = Math.min(100, Math.round((ent.score / Math.max(RBA_THRESHOLD, 120)) * 100))
              const rawPct = Math.min(100, Math.round((ent.rawTotal / Math.max(RBA_THRESHOLD, 120)) * 100))
              const pivotKind: 'ip' | 'host' | 'user' = ent.kind === 'ip' ? 'ip' : ent.kind === 'host' ? 'host' : 'user'
              return (
                <div key={ent.key} className={cn('rounded-md border transition-colors', ent.notable ? 'border-sd-sevcrit-btn/45 bg-sd-sevcrit-btn/[0.04]' : 'border-sd-line bg-sd-surface')}>
                  <button
                    onClick={() => setRbaExpanded(isOpen ? null : ent.key)}
                    className="flex w-full flex-wrap items-center gap-3 px-3.5 py-2.5 text-left hover:bg-sd-surface2/40"
                  >
                    {isOpen ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-sd-sec-dim" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-sd-sec-dim" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-sd-line-soft bg-sd-surface2 px-1.5 py-0 font-mono text-[9.5px] uppercase text-sd-sec-mid">{ent.kind}</span>
                        <span className="truncate font-mono text-[12.5px] font-semibold text-sd-ink">{ent.entity}</span>
                        {ent.notable ? (
                          <span className="rounded bg-sd-sevcrit-btn/15 px-1.5 py-0 font-mono text-[9.5px] font-bold uppercase text-sd-sevcrit">notable</span>
                        ) : null}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        {/* Decay bar: translucent track = raw accumulated weight, solid fill = decayed live score */}
                        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-sd-surface2" title={`Raw accumulated ${ent.rawTotal} → decayed ${ent.score} (${decayRatio}% fresh)`}>
                          <div className="absolute inset-y-0 left-0 rounded-full bg-sd-sec-dim/25" style={{ width: `${rawPct}%` }} />
                          <div className={cn('absolute inset-y-0 left-0 rounded-full', ent.notable ? 'bg-sd-sevcrit-btn' : ent.score >= 45 ? 'bg-sd-sevhigh-btn' : 'bg-sd-cobalt')} style={{ width: `${scorePct}%` }} />
                        </div>
                        <span className="shrink-0 font-mono text-[9.5px] text-sd-sec-dim">{decayRatio}% fresh</span>
                      </div>
                    </div>
                    <div className="w-20 shrink-0 text-right">
                      <div className={cn('font-mono text-[16px] font-semibold tabular-nums', ent.notable ? 'text-sd-sevcrit' : ent.score >= 45 ? 'text-sd-sevhigh' : 'text-sd-ink')}>{ent.score}</div>
                      <div className="font-mono text-[9px] text-sd-sec-dim">raw {ent.rawTotal}</div>
                    </div>
                  </button>

                  {isOpen ? (
                    <div className="space-y-3 border-t border-sd-line-soft bg-sd-surface2/30 px-3.5 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[9.5px] text-sd-sec-dim">Explainable contributions ({ent.halfLife}, computed on read from open alerts + IOAs)</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button size="sm" variant="outline" className="h-6 gap-1 border-sd-line bg-sd-surface px-2 text-[10px]" onClick={() => pivotToIntel(ent.entity, 'rba-board')}>
                            <Globe className="h-3 w-3" /> Intel lookup
                          </Button>
                          <Button size="sm" variant="outline" className="h-6 gap-1 border-sd-line bg-sd-surface px-2 text-[10px]" onClick={() => openEntityPivot({ kind: pivotKind, value: ent.entity })}>
                            <Search className="h-3 w-3" /> Entity pivot
                          </Button>
                        </div>
                      </div>

                      <div className="grid gap-3 lg:grid-cols-2">
                        <div className="space-y-1">
                          <div className="font-mono text-[9.5px] font-medium uppercase tracking-wider text-sd-sec-dim">Top risk contributions</div>
                          <div className="divide-y divide-sd-line-soft rounded-md border border-sd-line bg-sd-surface">
                            {ent.contributions.map((c) => (
                              <div key={c.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]">
                                <span className="min-w-0 truncate text-sd-ink-2">
                                  <span className={cn('mr-1.5 rounded px-1 py-0 font-mono text-[8.5px] uppercase', c.source === 'ioa' ? 'bg-sd-cobalt/15 text-sd-cobalt-text' : 'bg-sd-surface2 text-sd-sec-mid')}>{c.source}</span>
                                  {c.why}
                                </span>
                                <span className="shrink-0 font-mono text-[10px] tabular-nums text-sd-sec-mid" title={`Raw +${c.rawWeight} · ${Math.round(c.freshness * 100)}% fresh`}>
                                  +{c.decayedWeight}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="font-mono text-[9.5px] font-medium uppercase tracking-wider text-sd-sec-dim">Entity timeline ({ent.timeline.length} events)</div>
                          <div className="max-h-48 divide-y divide-sd-line-soft overflow-y-auto rounded-md border border-sd-line bg-sd-surface">
                            {ent.timeline.map((t) => (
                              <div key={t.id} className="flex items-center gap-2 px-2.5 py-1.5 text-[11px]">
                                <span className="shrink-0 font-mono text-[9.5px] text-sd-sec-dim">{fmtClock(t.at)}</span>
                                <span className={cn('shrink-0 rounded px-1 py-0 font-mono text-[8px] font-bold uppercase', t.kind === 'ioa' ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-surface2 text-sd-sec-mid')}>{t.kind}</span>
                                <span className="min-w-0 flex-1 truncate text-sd-ink-2" title={t.label}>{t.label}</span>
                                <span className="shrink-0 font-mono text-[9.5px] text-sd-sec-dim">+{t.risk}</span>
                                {t.alertId ? (
                                  <button className="shrink-0 text-sd-sec-dim hover:text-sd-ink" title="Open alert in Triage" onClick={() => openInTriage(t.alertId!)}>
                                    <ExternalLink className="h-3 w-3" />
                                  </button>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </Panel>

      {/* Full-width Detection Rule Pack — searchable, filterable, 2-col grid */}
      <Panel title={<span data-soc-guide="ioa.rules" className="flex items-center gap-2"><ListChecks className="h-4 w-4 text-sd-sec-mid" /> Detection rule pack</span>}
        right={<span className="font-mono text-[10.5px] text-sd-sec-dim">{filteredRules.length}/{IOA_RULES.length} shown · {armedRules} armed</span>}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
            <input
              value={ruleQ}
              onChange={(e) => setRuleQ(e.target.value)}
              placeholder="Search rule name, ATT&CK ID, tactic, tag…"
              className="h-8 w-full rounded-md border border-sd-line bg-sd-surface pl-8 pr-2.5 text-xs text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none"
            />
          </div>
          <select
            value={ruleTacticFilter}
            onChange={(e) => setRuleTacticFilter(e.target.value)}
            aria-label="Filter rules by ATT&CK tactic"
            className="h-8 rounded-md border border-sd-line bg-sd-surface px-2 text-xs text-sd-ink-2 focus:border-sd-cobalt/60 focus:outline-none"
          >
            <option value="All">All tactics</option>
            {allTactics.map((t) => <option key={t} value={t}>{tacticChipLabel(t)}</option>)}
          </select>
          <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface2 p-0.5">
            {SEV_FILTERS.map((f) => (
              <button key={f} onClick={() => setRuleSevFilter(f)}
                className={cn('rounded px-2 py-1 text-[10.5px] font-medium transition-colors',
                  ruleSevFilter === f ? 'bg-sd-ink text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink')}>
                {f}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface2 p-0.5">
            {RULE_STATUS_FILTERS.map((f) => (
              <button key={f} onClick={() => setRuleStatusFilter(f)}
                className={cn('rounded px-2 py-1 text-[10.5px] font-medium transition-colors',
                  ruleStatusFilter === f ? 'bg-sd-ink text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink')}>
                {f}
              </button>
            ))}
          </div>
          {(ruleQ || ruleSevFilter !== 'All' || ruleTacticFilter !== 'All' || ruleStatusFilter !== 'All') ? (
            <button
              onClick={() => { setRuleQ(''); setRuleSevFilter('All'); setRuleTacticFilter('All'); setRuleStatusFilter('All') }}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-sd-line px-2 text-[10.5px] text-sd-sec-mid hover:text-sd-ink"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          ) : null}
        </div>
        {filteredRules.length === 0 ? (
          <EmptyState icon={<Search className="h-6 w-6" />} title="No rules match the current filters" hint="Clear search or change tactic/severity/status filters." />
        ) : (
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
          {filteredRules.map((r) => {
            const cfg = configs[r.id] ?? {}
            const enabled = cfg.enabled !== false
            const mode = cfg.mode ?? 'balanced'
            const firing = matches.filter((m) => m.ruleId === r.id).length
            return (
              <div key={r.id} id={`rule-${r.id}`} className={cn('rounded-md border transition-colors', enabled ? 'border-sd-line bg-sd-surface' : 'border-sd-line-soft bg-sd-surface2/40 opacity-60', gapCovered.some((c) => c.id === r.id) && 'border-sd-cobalt ring-1 ring-sd-cobalt/30')}>
                <div className="flex items-start gap-3 px-3.5 py-3">
                  <button
                    role="switch" aria-checked={enabled} aria-label={`Toggle rule ${r.name}`}
                    onClick={() => setRuleConfig(r.id, { enabled: !enabled })}
                    className={cn('relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors', enabled ? 'bg-sd-cobalt-btn' : 'bg-sd-line')}
                  >
                    <span className={cn('absolute top-[2px] h-4 w-4 rounded-full bg-white transition-all', enabled ? 'left-[18px]' : 'left-[2px]')} />
                  </button>
                  <button className="min-w-0 flex-1 text-left" onClick={() => setExpanded(expanded === `rule:${r.id}` ? null : `rule:${r.id}`)}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-sd-ink">{r.name}</span>
                      <SeverityBadge s={r.severity} />
                      {firing > 0 ? <span className="rounded bg-sd-sevcrit-btn/10 px-1.5 py-px font-mono text-[10px] font-medium text-sd-sevcrit">{firing} live</span> : null}
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-sd-sec-mid">{r.intent}</p>
                    <RuleTelemetryChips t={telemetry[r.id]} />
                  </button>
                  <span className="shrink-0 font-mono text-[10.5px] text-sd-sec-dim">{r.mitre.id}</span>
                </div>

                {expanded === `rule:${r.id}` ? (
                  <div className="space-y-2.5 border-t border-sd-line-soft bg-sd-surface2/40 px-3.5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">Sensitivity</span>
                      <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface p-0.5">
                        {MODES.map((md) => (
                          <button key={md.key} title={md.hint} onClick={() => setRuleConfig(r.id, { mode: md.key })}
                            className={cn('rounded px-2 py-0.5 text-[10.5px] font-medium transition-colors',
                              mode === md.key ? 'bg-sd-ink text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink')}>
                            {md.label}
                          </button>
                        ))}
                      </div>
                      <span className="ml-auto font-mono text-[10px] text-sd-sec-dim">window {Math.round(ruleWindowMs(r, mode) / 60_000)}m · min {ruleMinEvents(r, mode)}</span>
                    </div>

                    <div className="space-y-2 text-[12px]">
                      <div>
                        <div data-soc-guide="ioa.behavior" className="mb-0.5 font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">Behavior</div>
                        <p className="text-sd-sec">{r.behavior}</p>
                      </div>
                      <div>
                        <div className="mb-0.5 font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">Why it matters</div>
                        <p className="text-sd-sec">{r.whyItMatters}</p>
                      </div>
                      <div>
                        <div className="mb-0.5 font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">Next detections to build</div>
                        <ul className="space-y-1 text-sd-sec">
                          {r.detectNext.map((d, i) => <li key={i}>— {d}</li>)}
                        </ul>
                      </div>
                      {(() => {
                        const hyp = huntForRule(r)
                        return hyp ? (
                          <div className="border-t border-sd-line-soft pt-2">
                            <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-line bg-sd-surface text-[11px]"
                              onClick={() => { setHuntSeed({ hypothesisId: hyp.id, fromRule: r.name }); setView('hunt') }}>
                              <Crosshair className="h-3 w-3" /> Hunt this technique ({hyp.id})
                            </Button>
                          </div>
                        ) : null
                      })()}
                    </div>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
        )}
      </Panel>

      {/* IOA Allowlist / Suppression list viewer */}
      <Panel
        title={<span className="flex items-center gap-2"><EyeOff className="h-4 w-4 text-sd-sec-mid" /> IOA allowlist & suppression list</span>}
        right={
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10.5px] text-sd-sec-dim">{suppressedEntries.length} suppressed (24h TTL)</span>
            {suppressedEntries.length > 0 ? (
              <Button size="sm" variant="outline" className="h-7 gap-1 border-sd-line bg-sd-surface text-[11px]" onClick={clearAllSuppressed}>
                <Trash2 className="h-3 w-3" /> Clear all
              </Button>
            ) : null}
          </div>
        }
      >
        {suppressedEntries.length === 0 ? (
          <div className="rounded-md border border-dashed border-sd-line bg-sd-surface2/30 px-4 py-4 text-center text-xs text-sd-sec-mid">
            No matchIds are currently suppressed. Dismissing a live detection hides it here for 24h so recurring noise does not mask real attacks permanently.
          </div>
        ) : (
          <div className="divide-y divide-sd-line rounded-md border border-sd-line bg-sd-surface">
            {suppressedEntries.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sd-ink">{entry.ruleName}</span>
                    <span className="rounded bg-sd-surface2 px-1.5 py-0 font-mono text-[10px] text-sd-sec-mid">{entry.entityKey}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-dim">
                    matchId: {entry.id} · suppressed {timeAgo(new Date(entry.dismissedAt).toISOString())} · expires in ~{entry.remainingHrs}h
                  </div>
                </div>
                <Button size="sm" variant="outline" className="h-7 gap-1 border-sd-line bg-sd-surface text-[11px]" onClick={() => restoreSuppressed(entry.id)}>
                  <RotateCcw className="h-3 w-3" /> Restore
                </Button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* v25 — Sigma Lab: the interactive rule-writing bench (DET-401 companion) */}
      <SigmaLab />
    </div>
  )
}
