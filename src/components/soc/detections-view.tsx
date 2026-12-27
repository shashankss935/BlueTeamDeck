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
import { Panel, KpiCard, SeverityBadge, EmptyState, timeAgo, fmtClock } from './bits'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  evaluateIoa, matchId, loadRuleConfigs, saveRuleConfigs, loadMatchStates, saveMatchState,
  recordIoaFires, computeRuleTelemetry, type RuleTelemetry,
  IOA_RULES, ruleWindowMs, ruleMinEvents,
  type IoaMatch, type IoaConfigs, type RuleMode, type MatchState, type StoredMatchState, type IoaRule,
} from '@/lib/soc/ioa'
import { HUNT_HYPOTHESES, huntForRule, rulesForHunt } from '@/lib/soc/hunt'
import { SigmaLab } from './sigma-lab'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type {  IoaTuningData  } from '@/lib/soc/ai-task-types'
import type { IoaFocus } from '@/store/soc-client'
import {
  ScanSearch, Crosshair, ShieldCheck, X, ChevronDown, ChevronRight, Radar,
  Activity, Target, Zap, Download, ExternalLink, BookOpen, Wrench, Eye, EyeOff,
  CircleCheck, CircleX, Layers, ListChecks, Flame,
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
  const { alerts, ready, setView, selectAlert, pushNotif, setHuntSeed, ioaFocus, setIoaFocus, act } = useSoc(
    useShallow((s) => ({ alerts: s.alerts, ready: s.ready, setView: s.setView, selectAlert: s.selectAlert, pushNotif: s.pushNotif, setHuntSeed: s.setHuntSeed, ioaFocus: s.ioaFocus, setIoaFocus: s.setIoaFocus, act: s.act })),
  )
  // v42: AI rule-pack tuner — reviews modes + telemetry + confirm rates
  const tuner = useAiTask<IoaTuningData>('ioa-tuning')

  const [configs, setConfigs] = useState<IoaConfigs>({})
  const [states, setStates] = useState<Record<string, StoredMatchState>>({})
  const [sevFilter, setSevFilter] = useState<(typeof SEV_FILTERS)[number]>('All')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showDismissed, setShowDismissed] = useState(false)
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

  // v33: record newly-sighted matches into the fire history (rule telemetry)
  useEffect(() => { recordIoaFires(matches) }, [matches])
  const telemetry = useMemo(() => computeRuleTelemetry(), [states, matches])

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
  // (localStorage-backed configs + fire telemetry + open matches — none of
  // it is secret; the server adds the rule metadata itself)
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

  /** v33: promote a confirmed behavioral match into a real incident —
   *  the detection-engineering → IR handoff every SOC platform has. */
  async function promoteToIncident(m: IoaMatch) {
    const r = await act({
      type: 'incident-create',
      title: `IOA: ${m.ruleName} — ${m.entity}`,
      severity: m.severity,
      alertIds: m.events.map((e) => e.alert.id),
    })
    if (r?.ok) pushNotif('ok', 'IOA match promoted to incident', `${m.ruleName} on ${m.entity} — run the NIST phases in the Incidents module.`)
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
    const csv = rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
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

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Active detections" value={openCount} tone={openCount ? 'text-sd-sevcrit' : 'text-sd-ink'} sub="behaviors in window" icon={<Zap className="h-4 w-4 text-sd-sevcrit-btn-soft/40" />} />
        <KpiCard label="Confirmed" value={confirmedCount} tone="text-sd-mint" sub={`${dismissedCount} dismissed`} icon={<CircleCheck className="h-4 w-4 text-sd-mint/40" />} />
        <KpiCard label="Rules armed" value={`${armedRules}/${IOA_RULES.length}`} sub="tunable below" icon={<ListChecks className="h-4 w-4 text-sd-sec-dim" />} />
        <KpiCard label="Events correlated" value={correlatedEvents} sub={`${alerts.length} in wire window`} icon={<Layers className="h-4 w-4 text-sd-sec-dim" />} />
        <KpiCard label="Top tactic" value={<span className="text-sm">{tacticChipLabel(topTactic)}</span>} sub="most active ATT&CK tactic" icon={<Target className="h-4 w-4 text-sd-sec-dim" />} />
        <KpiCard label="Peak score" value={peakScore} tone={peakScore >= 70 ? 'text-sd-sevhigh' : 'text-sd-ink'} sub="highest-confidence match" icon={<Crosshair className="h-4 w-4 text-sd-sevhigh-btn/40" />} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* -------- left: live feed -------- */}
        <div className="space-y-4 xl:col-span-2">
          <Panel
            title={<span className="flex items-center gap-2"><Zap className="h-4 w-4 text-sd-sevhigh" /> Live detection feed</span>}
            right={
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowDismissed((v) => !v)}
                  className={cn('flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors',
                    showDismissed ? 'border-sd-sec-dim bg-sd-line text-sd-sec-strong' : 'border-sd-line text-sd-sec-mid hover:text-sd-sec-strong')}
                >
                  {showDismissed ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />} dismissed
                </button>
                <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface p-0.5">
                  {SEV_FILTERS.map((f) => (
                    <button key={f} onClick={() => setSevFilter(f)}
                      className={cn('rounded min-h-[24px] px-2 text-[10px] font-bold uppercase tracking-wide transition-colors',
                        sevFilter === f ? 'bg-sd-cobalt text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink-2')}>
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            }
          >
            {!ready ? (
              <EmptyState icon={<Radar className="h-8 w-8" />} title="Connecting to the correlation engine…" />
            ) : visible.length === 0 ? (
              <EmptyState
                icon={<ScanSearch className="h-10 w-10" />} 
                title="No behavioral detections in the current window"
                hint="IOA rules need SEQUENCES — a failure burst then a login, a lure then a click. Work a shift at a higher engine intensity (BUSY/STORM) to feed the correlator faster."
              />
            ) : (
              <div className="space-y-2.5">
                {visible.map((m) => {
                  const id = matchId(m.ruleId, m.entityKey)
                  const st: MatchState = states[id]?.state ?? 'open'
                  const isOpen = expanded === id
                  const rule = IOA_RULES.find((r) => r.id === m.ruleId)
                  return (
                    <div key={id} className={cn(
                      'rounded-lg border bg-sd-surface/60 transition-colors',
                      st === 'confirmed' ? 'border-sd-mint/30'
                        : st === 'dismissed' ? 'border-sd-line opacity-50'
                        : m.severity === 'Critical' ? 'border-sd-sevcrit-btn-soft/40' : 'border-sd-line',
                    )}>
                      <button className="flex w-full items-center gap-3 px-3.5 py-3 text-left" onClick={() => setExpanded(isOpen ? null : id)}>
                        {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-sd-sec-mid" /> : <ChevronRight className="h-4 w-4 shrink-0 text-sd-sec-mid" />}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-sd-ink">{m.ruleName}</span>
                            <SeverityBadge s={m.severity} />
                            <span className="rounded border border-sd-line-soft px-1.5 py-0.5 font-mono text-[10px] text-sd-sec">{m.mitre.id}</span>
                            {m.intelHostile > 0 ? <span className="rounded border border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 px-1.5 py-0.5 text-[10px] font-semibold text-sd-sevcrit">{m.intelHostile} intel hit{m.intelHostile > 1 ? 's' : ''}</span> : null}
                            {st !== 'open' ? (
                              <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-bold uppercase', st === 'confirmed' ? 'bg-sd-mint/15 text-sd-mint' : 'bg-sd-line-soft/40 text-sd-sec')}>
                                {st}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-sd-sec-mid">
                            <span className="text-sd-sec-strong">{m.entity}</span>
                            <span>{m.detail}</span>
                            <span>{m.events.length} events · window {m.windowMin}m · last {timeAgo(m.lastSeen)}</span>
                          </div>
                        </div>
                        <div className="w-14 shrink-0 text-right">
                          <div className={cn('font-mono text-lg font-bold tabular-nums', m.score >= 70 ? 'text-sd-sevcrit' : m.score >= 45 ? 'text-sd-sevhigh' : 'text-sd-sec-strong')}>{m.score}</div>
                          <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">score</div>
                        </div>
                      </button>

                      {isOpen ? (
                        <div className="border-t border-sd-line px-3.5 py-3">
                          {/* score bar */}
                          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-sd-line">
                            <div className={cn('h-full rounded-full', m.score >= 70 ? 'bg-sd-sevcrit-btn-soft' : m.score >= 45 ? 'bg-sd-sevhigh-btn' : 'bg-sd-sec-mid')} style={{ width: `${m.score}%` }} />
                          </div>

                          {/* contributing event timeline */}
                          <div className="mb-3 space-y-1.5">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Correlated events (oldest → newest)</div>
                            {m.events.map(({ alert: a }) => (
                              <div key={a.id} className="flex items-center gap-2.5 rounded border border-sd-line/80 bg-sd-base/40 px-2.5 py-1.5">
                                <span className="font-mono text-[10px] text-sd-sec-mid">{fmtClock(a.createdAt)}</span>
                                <span className={cn('text-[10px] font-bold uppercase', a.severity === 'Critical' ? 'text-sd-sevcrit' : a.severity === 'High' ? 'text-sd-orange-btn' : a.severity === 'Medium' ? 'text-sd-sevhigh' : 'text-sd-sec')}>{a.severity}</span>
                                <span className="min-w-0 flex-1 truncate text-xs text-sd-sec-strong">{a.title}</span>
                                <span className="hidden font-mono text-[10px] text-sd-sec-dim sm:inline">{a.mitreId}</span>
                                <button className="text-sd-sec-mid transition-colors hover:text-sd-sevhigh" title="Open in Alert Triage" onClick={(e) => { e.stopPropagation(); openInTriage(a.id) }}>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>

                          {/* teaching: how to confirm */}
                          {rule ? (
                            <div className="mb-3 rounded-md border border-sd-sevhigh-btn/20 bg-sd-sevhigh-btn/5 px-3 py-2.5">
                              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sevhigh/90">
                                <Wrench className="h-3 w-3" /> How to confirm — {rule.mitre.technique} ({rule.mitre.id} · {tacticChipLabel(rule.mitre.tactic)})
                              </div>
                              <ul className="space-y-1">
                                {rule.howToConfirm.map((h, i) => (
                                  <li key={i} className="flex gap-2 text-xs text-sd-sec"><span className="text-sd-sevhigh-btn/60">{i + 1}.</span>{h}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}

                          {/* verdict actions */}
                          <div className="flex flex-wrap items-center gap-2">
                            <Button size="sm" className={cn('h-7 gap-1.5 text-xs font-bold', st === 'confirmed' ? 'bg-sd-mint/15 text-sd-mint-text dark:bg-sd-mint/40 dark:text-sd-mint-text' : 'bg-sd-mint text-sd-on-mint hover:bg-sd-mint')} onClick={() => verdict(m, st === 'confirmed' ? 'open' : 'confirmed')}>
                              <ShieldCheck className="h-3.5 w-3.5" /> {st === 'confirmed' ? 'Confirmed' : 'Confirm behavior'}
                            </Button>
                            <Button size="sm" variant="outline" className={cn('h-7 gap-1.5 border-sd-line-soft bg-sd-surface text-xs', st === 'dismissed' && 'opacity-60')} onClick={() => verdict(m, st === 'dismissed' ? 'open' : 'dismissed')}>
                              <CircleX className="h-3.5 w-3.5" /> {st === 'dismissed' ? 'Dismissed' : 'Dismiss as noise'}
                            </Button>
                            {st === 'confirmed' ? (
                              <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-cobalt/50 bg-sd-surface text-xs text-sd-cobalt-text hover:bg-sd-cobalt/15"
                                title="Open a real incident from this confirmed behavior — member alerts are linked automatically"
                                onClick={() => void promoteToIncident(m)}>
                                <Flame className="h-3.5 w-3.5" /> Promote to incident
                              </Button>
                            ) : null}
                            {(() => {
                              const hyp = rule ? huntForRule(rule) : null
                              return hyp ? (
                                <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-cobalt/50 bg-sd-surface text-xs text-sd-cobalt-fixed-text hover:bg-sd-cobalt/15"
                                  title={`Hunt what this rule can't fully sequence — matching hypothesis: ${hyp.title}`}
                                  onClick={() => { setHuntSeed({ hypothesisId: hyp.id, fromRule: m.ruleName }); setView('hunt') }}>
                                  <Crosshair className="h-3.5 w-3.5" /> Hunt this behavior
                                </Button>
                              ) : (
                                <span className="rounded border border-sd-line px-2 py-1.5 text-[10px] leading-tight text-sd-sec-dim"
                                  title="No targeted hunt hypothesis covers this technique yet — a real program would backfill one from this rule's blind spots.">
                                  No hunt hypothesis covers {m.mitre.id} yet
                                </span>
                              )
                            })()}
                            <span className="text-[10px] text-sd-sec-dim">Verdicts persist locally — like tuning a SIEM rule pack.</span>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}
          </Panel>

          {/* activity chart */}
          <Panel title={<span className="flex items-center gap-2"><Activity className="h-4 w-4 text-sd-sevhigh" /> Detection activity (per 10 min)</span>}>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activity} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ioaOpen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-sd-cobalt-deep)" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="var(--color-sd-cobalt-deep)" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="ioaConf" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--sev-verified)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--sev-verified)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} axisLine={{ stroke: 'var(--chart-grid)' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: 'var(--chart-tip-text)' }}
                  />
                  <Area type="monotone" dataKey="open" name="Open" stroke="var(--color-sd-cobalt-deep)" strokeWidth={2} fill="url(#ioaOpen)" />
                  <Area type="monotone" dataKey="confirmed" name="Confirmed" stroke="var(--sev-verified)" strokeWidth={2} fill="url(#ioaConf)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>

        {/* -------- right: coverage + rule pack -------- */}
        <div className="space-y-4">
          <Panel title={<span className="flex items-center gap-2"><Target className="h-4 w-4 text-sd-sevhigh" /> ATT&CK tactic coverage</span>}
            right={<span className="text-[10px] text-sd-sec-mid">{coverage.length} tactics · {armedRules} rules</span>}>
            {coverage.length === 0 ? (
              <div className="text-xs text-sd-sec-mid">All rules disabled — arm some below.</div>
            ) : (
              <div className="space-y-2">
                {coverage.map(([tactic, n]) => {
                  const firing = visible.filter((m) => m.mitre.tactic === tactic).length
                  return (
                    <div key={tactic} className="flex items-center gap-2">
                      <span className="w-40 shrink-0 truncate text-xs text-sd-sec" title={tactic}>{tacticChipLabel(tactic)}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-sd-line">
                        <div className={cn('h-full rounded-full', firing ? 'bg-sd-sevhigh-btn' : 'bg-sd-sec-dim')} style={{ width: `${(n / IOA_RULES.length) * 100 * 3}%` }} />
                      </div>
                      <span className={cn('w-6 text-right font-mono text-xs tabular-nums', firing ? 'text-sd-sevhigh' : 'text-sd-sec-mid')}>{n}</span>
                      {firing ? <span className="rounded bg-sd-sevcrit-btn-soft/15 px-1.5 py-0.5 text-[9px] font-bold text-sd-sevcrit">{firing} live</span> : <span className="w-8" />}
                    </div>
                  )
                })}
              </div>
            )}
          </Panel>

          <Panel title={<span data-soc-guide="ioa.rules" className="flex items-center gap-2"><ListChecks className="h-4 w-4 text-sd-sevhigh" /> Detection rule pack</span>}
            right={<span className="text-[10px] text-sd-sec-mid">toggle · mode · teach</span>}>
            <div className="space-y-2">
              {IOA_RULES.map((r) => {
                const cfg = configs[r.id] ?? {}
                const enabled = cfg.enabled !== false
                const mode = cfg.mode ?? 'balanced'
                const firing = matches.filter((m) => m.ruleId === r.id).length
                return (
                  <div key={r.id} id={`rule-${r.id}`} className={cn('rounded-lg border transition-colors', enabled ? 'border-sd-line bg-sd-surface/60' : 'border-sd-line/60 bg-sd-base/40 opacity-60', gapCovered.some((c) => c.id === r.id) && 'border-sd-cobalt/50 ring-1 ring-sd-cobalt/40')}>
                    <div className="flex items-center gap-2 px-3 py-2.5">
                      <button
                        role="switch" aria-checked={enabled} aria-label={`Toggle rule ${r.name}`}
                        onClick={() => setRuleConfig(r.id, { enabled: !enabled })}
                        className={cn('relative h-6 w-10 shrink-0 rounded-full transition-colors', enabled ? 'bg-sd-cobalt' : 'bg-sd-line-soft')}
                      >
                        <span className={cn('absolute top-[3px] h-4.5 w-4.5 rounded-full bg-sd-base transition-all', enabled ? 'left-5' : 'left-[3px]')} />
                      </button>
                      <button className="min-w-0 flex-1 text-left" onClick={() => setExpanded(expanded === `rule:${r.id}` ? null : `rule:${r.id}`)}>
                        <div className="flex items-center gap-2">
                          <SeverityBadge s={r.severity} />
                          <span className="truncate text-xs font-semibold text-sd-ink-2">{r.name}</span>
                          {firing > 0 ? <span className="shrink-0 rounded bg-sd-sevcrit-btn-soft/15 px-1.5 py-0.5 text-[9px] font-bold text-sd-sevcrit">{firing}</span> : null}
                        </div>
                        <div className="truncate text-[11px] text-sd-sec-mid">{r.intent}</div>
                        {/* v33: rule performance telemetry — fires + confirm rate */}
                        <RuleTelemetryChips t={telemetry[r.id]} />
                      </button>
                      <span className="shrink-0 font-mono text-[10px] text-sd-sec-dim">{r.mitre.id}</span>
                    </div>

                    {expanded === `rule:${r.id}` ? (
                      <div className="border-t border-sd-line px-3 py-3">
                        {/* mode segmented control */}
                        <div className="mb-3 flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Sensitivity</span>
                          <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface p-0.5">
                            {MODES.map((md) => (
                              <button key={md.key} title={md.hint} onClick={() => setRuleConfig(r.id, { mode: md.key })}
                                className={cn('rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors',
                                  mode === md.key ? 'bg-sd-cobalt text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink-2')}>
                                {md.label}
                              </button>
                            ))}
                          </div>
                          <span className="ml-auto font-mono text-[10px] text-sd-sec-dim">window {Math.round(ruleWindowMs(r, mode) / 60_000)}m · floor {ruleMinEvents(r, mode)}</span>
                        </div>

                        <div className="space-y-2.5 text-xs">
                          <div>
                            <div data-soc-guide="ioa.behavior" className="mb-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Radar className="h-3 w-3" /> The behavior</div>
                            <p className="text-sd-sec">{r.behavior}</p>
                          </div>
                          <div>
                            <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><BookOpen className="h-3 w-3" /> Why it matters</div>
                            <p className="text-sd-sec">{r.whyItMatters}</p>
                          </div>
                          <div>
                            <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Crosshair className="h-3 w-3" /> What to detect next — detection engineering ideas</div>
                            <ul className="space-y-1">
                              {r.detectNext.map((d, i) => (
                                <li key={i} className="flex gap-2 text-sd-sec"><Zap className="mt-0.5 h-3 w-3 shrink-0 text-sd-sevhigh-btn/50" />{d}</li>
                              ))}
                            </ul>
                          </div>
                          {/* the detection ↔ hunt loop: every rule gets a hunt hand-off */}
                          <div className="flex items-center gap-2 border-t border-sd-line pt-2.5">
                            {(() => {
                              const hyp = huntForRule(r)
                              return hyp ? (
                                <Button size="sm" variant="outline" className="h-7 gap-1.5 border-sd-cobalt/50 bg-sd-surface text-[11px] text-sd-cobalt-fixed-text hover:bg-sd-cobalt/15"
                                  title={`Open Threat Hunt with the matching hypothesis pre-selected: ${hyp.title}`}
                                  onClick={() => { setHuntSeed({ hypothesisId: hyp.id, fromRule: r.name }); setView('hunt') }}>
                                  <Crosshair className="h-3 w-3" /> Hunt this technique → {hyp.id}
                                </Button>
                              ) : (
                                <span className="text-[10px] text-sd-sec-dim" title="A real hunt program would backfill a hypothesis from this rule's blind spots.">
                                  No targeted hunt hypothesis covers {r.mitre.id} yet
                                </span>
                              )
                            })()}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </Panel>
        </div>
      </div>

      {/* v25 — Sigma Lab: the interactive rule-writing bench (DET-401 companion) */}
      <SigmaLab />
    </div>
  )
}
