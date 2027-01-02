'use client'

// ============================================================
// CyberRange SOC — v70: CASE ROOM (the Investigations workspace,
// rebuilt and promoted into the Training Lab).
//
// What changed vs the old Investigations view (v64-B):
//   - RESTORE-AFTER-REFRESH: evidence, tier, coverage and result are
//     server state — the old view kept evidence client-side only, so a
//     reload permanently broke the L3 citation gate ("collect evidence
//     first" forever). Every workspace panel now rehydrates from the
//     API (result + evidence + coverage actions).
//   - COVERAGE PANEL: which telemetry sources exist for this case and
//     their true state (available/partial/delayed/retention-expired/
//     not-configured) — an empty result no longer has to be a mystery.
//   - HINT LADDER: the v61 copilot ladder (what to ask → which source →
//     method outline) per stage, three levels, exercise only — hidden
//     in Interview difficulty (interviewModeGuard).
//   - CONTAINMENT LIFECYCLE, FOR REAL: pick kind + target + asset
//     class, then step propose → authorize → execute → verify with the
//     approver gates visible (DC/edge need L3; verification needs L2+).
//     The old one-button "isolate first host" always failed at L1 and
//     taught nothing.
//   - RECOVERY: after verified containment, walk the per-asset-class
//     restoration checklist (evidence-cited checks earn credit).
//   - VERDICT: confidence is a real slider (was hardcoded 75 — the
//     calibration score was fake), citations are checkboxes over the
//     collected evidence (was "all evidence, always").
//   - DEBRIEF + REPLAY: closed cases show the full world replay (the
//     server already enforced closed-case-only; the UI never exposed it).
//   - INTERVIEW MODE: Interview-difficulty cases hide hints and any
//     expected-finding scaffolding — they are the assessment tier.
//   - v85 INVESTIGATION REPORT: the 4-phase report shape from the
//     uploaded Data-Exfiltration investigation template — Alert Info /
//     Triage auto-filled by the server, the phase-3 deep dive written
//     by the analyst, Containment & Closure from recorded actions.
//     Downloadable as Markdown in the debrief.
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { Panel, EmptyState } from './bits'
import { cn } from '@/lib/utils'
import { downloadText } from '@/lib/soc/report-export'
import { useDeskDialog } from './confirm-dialog'
// v211 PERF: import from the client-safe shard. This used to import from
// '@/lib/soc/investigation-report', whose top-level `import { ALERT_TEMPLATES }
// from './shared/templates'` dragged the whole server-side alert-generation
// bank (~1.1 MB: patterns-l1a…l3b + catalogue-v601-b1…b4) into the Training
// Lab chunk — for ONE constant + two types.
import { DEEP_DIVE_FIELDS, type CaseReportData, type ReportAnalystInput } from '@/lib/soc/investigation-report-fields'
import {
  Briefcase, Play, Search, Database, FileCheck2, ArrowUpCircle, ShieldCheck,
  Gavel, ChevronRight, Loader2, RotateCcw, Lock, Trophy, Lightbulb, Radio,
  HeartPulse, ClipboardCheck, Eye, AlertTriangle,
  FileText, Save,
} from 'lucide-react'

// ---------------- API types (public projections only) ----------------

interface ScenarioInfo { key: string; label: string; difficulty: string; stages: number; stageKeys?: string[]; seenCount?: number }
interface OpenResponse { caseId: string; analystToken: string; scenario: ScenarioInfo }
interface KqlRow { [k: string]: string | number | boolean }
interface KqlResponse {
  ok: true; total: number; truncated: boolean; columns: string[]
  rows: KqlRow[]; statsGroups?: Array<Record<string, string | number>>
}
interface EvidenceDTO { evidenceId: string; label: string; source: string; events: number; tier?: string }
interface HandoffResponse { ok?: boolean; toTier?: string; gateErrors?: string[]; error?: string }
interface ContainmentResponse {
  action?: { id: string; kind: string; target: string; status: string; assetClass: string; authorizedBy?: string; verifiedBy?: string }
  engineResult?: { forwarded: boolean; cancelled?: number; adversaryAdapted?: boolean; error?: string }
  error?: string; errors?: string[]
}
interface ResultResponse {
  case: { id: string; scenarioKey: string; status: string; verdict: string | null; tier?: string; analyst?: string }
  scores: Array<{ kind: string; earned: number; max: number; detail: string }>
  evidenceCount: number; actionCount: number; handoffCount: number
}
interface CoverageResponse { coverage: Record<string, string> }
interface HintResponse { hint: string; level: number }
interface RecoveryResponse {
  recovery?: { earned: number; max: number; perAction: Array<{ actionId: string; kind: string; target: string; assetClass: string; earned: number; max: number; checklist: Array<{ key: string; label: string; expects: string }> }> }
  error?: string
}
interface ReplayResponse { events: Array<{ id: string; ts: number; source: string; fields: Record<string, string | number | boolean> }> }
interface ReportResponse {
  report?: CaseReportData
  markdown?: string
  error?: string
}
type ReportSaveResponse = { ok?: boolean; error?: string }

const LS_ANALYST_KEY = 'soc-inv-analyst'
const LS_CASE_KEY = 'soc-inv-case'
const TOKEN_KEY = (caseId: string) => `soc-inv-token:${caseId}`
const LEGACY_TOKEN_KEY = (caseId: string) => `soc-inv-${caseId}`

function lsGet(key: string): string | null {
  if (typeof window === 'undefined') return null
  try { return window.localStorage.getItem(key) } catch { return null }
}
function lsSet(key: string, value: string): void {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(key, value) } catch { /* ignore storage errors */ }
}
function lsRemove(key: string): void {
  if (typeof window === 'undefined') return
  try { window.localStorage.removeItem(key) } catch { /* ignore storage errors */ }
}

const DIFF_TONE: Record<string, string> = {
  Training: 'border-sd-mint/40 text-sd-mint-text',
  Standard: 'border-sd-cobalt/40 text-sd-cobalt-text',
  Realistic: 'border-sd-sevhigh-btn/40 text-sd-sevhigh',
  Interview: 'border-sd-cobalt/40 text-sd-cobalt-fixed-text',
}
const COVERAGE_TONE: Record<string, string> = {
  available: 'text-sd-mint-text',
  partial: 'text-sd-sevhigh',
  delayed: 'text-sd-sevhigh',
  'retention-expired': 'text-sd-orange-ink',
  'not-configured': 'text-sd-sec-mid',
  'source-down': 'text-sd-sevcrit',
}

async function api<T>(action: string, body: Record<string, unknown>, token?: string | null): Promise<{ status: number; data: T }> {
  const r = await fetch(`/api/soc/investigation/${action}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { 'x-soc-analyst-token': token } : {}),
    },
    body: JSON.stringify(body),
  })
  return { status: r.status, data: (await r.json()) as T }
}

/** KQL text → {source, where} for the collect call (a query is the collector). */
function queryToOpts(q: string): Record<string, string> {
  const where: Record<string, string> = {}
  for (const m of q.matchAll(/(\w+)=("[^"]*"|\S+)/g)) {
    if (m[1] !== 'source') where[m[1]] = String(m[2]).replace(/"/g, '')
  }
  const src = q.match(/source=("[^"]*"|\S+)/)
  if (src) where.source = String(src[1]).replace(/"/g, '')
  return where
}

export function CaseRoom() {
  const { pushNotif } = useSoc(useShallow((s) => ({ pushNotif: s.pushNotif })))
  const { confirm, dialog } = useDeskDialog()

  const [scenarios, setScenarios] = useState<ScenarioInfo[]>([])
  const [picked, setPicked] = useState<string>('')
  const [analyst, setAnalyst] = useState<string>(() => lsGet(LS_ANALYST_KEY) ?? '')
  const [caseId, setCaseId] = useState<string | null>(() => lsGet(LS_CASE_KEY))
  const [token, setToken] = useState<string | null>(null)
  const [caseMeta, setCaseMeta] = useState<ScenarioInfo | null>(null)

  // KQL query state
  const [q, setQ] = useState('source=edr | stats count by user')
  const [kqlResult, setKqlResult] = useState<KqlResponse | null>(null)
  const [kqlError, setKqlError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // workspace state (all rehydrated from the server)
  const [evidence, setEvidence] = useState<EvidenceDTO[]>([])
  const [coverage, setCoverage] = useState<Record<string, string> | null>(null)
  const [hints, setHints] = useState<Record<string, string>>({})
  const [result, setResult] = useState<ResultResponse | null>(null)
  const [recovery, setRecovery] = useState<RecoveryResponse['recovery'] | null>(null)
  const [recoveryClosureNote, setRecoveryClosureNote] = useState('')
  const [recoveryItemNotes, setRecoveryItemNotes] = useState<Record<string, string>>({})
  const [replay, setReplay] = useState<ReplayResponse | null>(null)

  // verdict + handoff form state
  const [verdict, setVerdict] = useState('escalate-incident')
  const [confidence, setConfidence] = useState(70)
  const [cited, setCited] = useState<string[]>([])
  const [rationale, setRationale] = useState('')
  const [ticket, setTicket] = useState('')
  const [brief, setBrief] = useState('')

  // containment form state
  const [cKind, setCKind] = useState<'isolate-host' | 'block-ip' | 'reset-account'>('isolate-host')
  const [cTarget, setCTarget] = useState('')
  const [cClass, setCClass] = useState('workstation')
  const [containment, setContainment] = useState<ContainmentResponse | null>(null)

  // v85 investigation report state — phase-3 deep dive (analyst input)
  // + the rendered report in the debrief
  const [reportDraft, setReportDraft] = useState<ReportAnalystInput>({
    dataClassification: '', behaviorAnalysis: '', destinationReputation: '',
    logCorrelation: '', endpointAnalysis: '', businessImpact: '', iocs: '', finalNotes: '',
  })
  const [reportView, setReportView] = useState<ReportResponse | null>(null)

  // interview mode: no hints, no finding scaffolding
  const interviewMode = caseMeta?.difficulty === 'Interview'
  const caseTier = result?.case.tier ?? 'L1'

  // ---------------- boot: scenario catalog ----------------
  // v61 core-subset (shipped v84): the catalog ships per-learner
  // seen-counts, and the picker ranks FRESH scenarios first — you
  // always meet a new investigation before re-running one you know.
  // Debounced on the analyst id (typing shouldn't spam the API).
  useEffect(() => {
    const t = setTimeout(() => {
      void (async () => {
        const r = await api<{ scenarios: ScenarioInfo[] }>('scenarios', { analyst: analyst.trim() || undefined })
        const list = [...(r.data.scenarios ?? [])].sort((a, b) => (a.seenCount ?? 0) - (b.seenCount ?? 0))
        setScenarios(list)
        // default-pick the freshest scenario the analyst has never opened
        setPicked((p) => p || list.find((s) => !s.seenCount)?.key || list[0]?.key || '')
      })()
    }, 250)
    return () => clearTimeout(t)
  }, [analyst])

  // ---------------- boot: restore an open case ----------------
  useEffect(() => {
    if (!caseId) return
    const t = lsGet(TOKEN_KEY(caseId)) ?? lsGet(LEGACY_TOKEN_KEY(caseId))
    setToken(t)
    void refreshCase(caseId, t)
  }, [caseId])

  /** Rehydrate the full workspace from server state (v70 refresh fix). */
  const refreshCase = useCallback(async (cid: string, t: string | null) => {
    const r = await api<ResultResponse & { error?: string }>('result', { caseId: cid }, t)
    if (r.status !== 200) {
      // dead case (db reset) — clear the stale pointer instead of a dead screen
      lsRemove(LS_CASE_KEY)
      lsRemove(TOKEN_KEY(cid))
      lsRemove(LEGACY_TOKEN_KEY(cid))
      setCaseId(null); setToken(null); setCaseMeta(null)
      return
    }
    setResult(r.data)
    // scenario label for the header (the catalog carries stage keys too)
    const cat = await api<{ scenarios: ScenarioInfo[] }>('scenarios', {})
    const meta = (cat.data.scenarios ?? []).find((s) => s.key === r.data.case.scenarioKey) ?? null
    setCaseMeta(meta)
    // v70: evidence restores from the server — the L3 gate works after refresh
    const ev = await api<{ evidence: EvidenceDTO[] }>('evidence', { caseId: cid }, t)
    if (ev.status === 200) setEvidence(ev.data.evidence ?? [])
    const cov = await api<CoverageResponse>('coverage', { caseId: cid }, t)
    if (cov.status === 200) setCoverage(cov.data.coverage ?? null)
    // closed case → load the debrief replay (closed-case-only server-side)
    if (r.data.case.status === 'closed') {
      const rp = await api<ReplayResponse>('replay', { caseId: cid }, t)
      if (rp.status === 200) setReplay(rp.data)
      // v85: the debrief renders the frozen report — the artifact the
      // analyst takes away (phases 1/2/4 auto-filled, phase 3 theirs)
      const rep = await api<ReportResponse>('report', { caseId: cid }, t)
      if (rep.status === 200) setReportView(rep.data)
    } else {
      setReplay(null)
      setReportView(null)
      // v85: an open case restores the analyst's saved draft so a
      // refresh never eats half-written analysis
      const rep = await api<ReportResponse>('report', { caseId: cid }, t)
      if (rep.status === 200 && rep.data.report?.analyst) setReportDraft(rep.data.report.analyst)
    }
  }, [])

  // ---------------- actions ----------------

  const openCase = useCallback(async () => {
    if (!picked) return
    setBusy(true)
    try {
      const who = analyst.trim() || `analyst-${Math.random().toString(36).slice(2, 8)}`
      const r = await api<OpenResponse & { error?: string }>('open', { scenarioKey: picked, analyst: who })
      if (r.status !== 200) {
        pushNotif('crit', 'Case open failed', r.data.error ?? String(r.status))
        return
      }
      lsSet(TOKEN_KEY(r.data.caseId), r.data.analystToken)
      lsSet(LS_CASE_KEY, r.data.caseId)
      lsSet(LS_ANALYST_KEY, who)
      // v84: the random handle becomes THE analyst identity — sync the
      // input state so the scenario catalog re-fetches with it and the
      // seen-counts (v61 core-subset) reflect this open on return to
      // the picker
      if (analyst.trim() !== who) setAnalyst(who)
      setCaseId(r.data.caseId)
      setToken(r.data.analystToken)
      setCaseMeta(r.data.scenario)
      setEvidence([]); setContainment(null); setResult(null); setKqlResult(null)
      setCoverage(null); setHints({}); setRecovery(null); setRecoveryClosureNote(''); setRecoveryItemNotes({}); setReplay(null)
      // v67: the one-shot verdict fields must not bleed from the previous case
      setVerdict('escalate-incident'); setConfidence(70); setCited([]); setRationale(''); setTicket(''); setBrief('')
      // v85: fresh case, fresh report draft
      setReportDraft({ dataClassification: '', behaviorAnalysis: '', destinationReputation: '', logCorrelation: '', endpointAnalysis: '', businessImpact: '', iocs: '', finalNotes: '' })
      setReportView(null)
      pushNotif('ok', `Case opened — ${r.data.scenario.label}`, `Working tier L1 · ${r.data.scenario.difficulty} · ${r.data.scenario.stages} stages. Query the world, collect evidence, earn the ladder.`)
    } finally { setBusy(false) }
  }, [picked, analyst, pushNotif])

  const runQuery = useCallback(async () => {
    if (!caseId || !token) return
    setBusy(true); setKqlError(null)
    try {
      const r = await api<KqlResponse & { error?: string }>('kql', { caseId, q }, token)
      if (r.status !== 200) { setKqlError(r.data.error ?? 'query failed'); setKqlResult(null); return }
      setKqlResult(r.data)
    } finally { setBusy(false) }
  }, [caseId, token, q])

  const collectEvidence = useCallback(async () => {
    if (!caseId || !token) return
    setBusy(true)
    try {
      const where = queryToOpts(q)
      const r = await api<EvidenceDTO & { error?: string }>('collect', { caseId, label: `evidence-${evidence.length + 1}`, query: { ...where, limit: 50 } }, token)
      if (r.status !== 200) { pushNotif('crit', 'Collect failed', r.data.error ?? ''); return }
      setEvidence((e) => [...e, { evidenceId: r.data.evidenceId, label: `evidence-${evidence.length + 1}`, source: where.source ?? 'all', events: r.data.events }])
      pushNotif('ok', `Evidence collected (${r.data.events} events)`, 'Citable for escalation and verdict support.')
    } finally { setBusy(false) }
  }, [caseId, token, q, evidence.length, pushNotif])

  const askHint = useCallback(async (stage: string, level: 1 | 2 | 3) => {
    if (!caseId || !token) return
    const r = await api<HintResponse & { error?: string }>('hint', { caseId, stage, level }, token)
    if (r.status !== 200) { pushNotif('warn', 'Hint unavailable', r.data.error ?? ''); return }
    setHints((h) => ({ ...h, [`${stage}:${level}`]: r.data.hint }))
  }, [caseId, token, pushNotif])

  const climbHandoff = useCallback(async (toTier: 'L2' | 'L3') => {
    if (!caseId || !token) return
    setBusy(true)
    try {
      // no auto-fill: the gates exist to be met, not bypassed (v70 fix —
      // the old view shipped `ticket || 'T-1'`, defeating the L1 gate)
      const body: Record<string, unknown> = toTier === 'L2'
        ? { caseId, toTier, ticket }
        : { caseId, toTier, brief, citedEvidenceIds: cited }
      const r = await api<HandoffResponse>('handoff', body, token)
      if (r.status !== 200) {
        pushNotif('crit', `Handoff gate refused (${toTier})`, (r.data.gateErrors ?? [r.data.error ?? '']).join('; '))
        return
      }
      pushNotif('ok', `Case escalated to ${toTier}`, toTier === 'L2' ? 'Ticket accepted.' : 'Brief + citations accepted.')
      await refreshCase(caseId, token)
    } finally { setBusy(false) }
  }, [caseId, token, ticket, brief, cited, pushNotif, refreshCase])

  const runContainment = useCallback(async () => {
    if (!caseId || !token) return
    if (!cTarget.trim()) { pushNotif('warn', 'Pick a target', 'Query the world first, then name the host/IP/account to contain (it must exist in this case).'); return }
    setBusy(true)
    try {
      const r = await api<ContainmentResponse>('containment', { caseId, kind: cKind, target: cTarget.trim(), assetClass: cClass, user: analyst }, token)
      setContainment(r.data)
      if (r.status === 200) {
        pushNotif('ok', `Containment ${r.data.action?.status} — ${r.data.action?.target}`, r.data.engineResult?.forwarded ? 'Forwarded to the live engine; pending chain steps cancelled.' : 'Lifecycle recorded (engine not reachable from this session).')
      } else {
        pushNotif('crit', 'Containment refused', (r.data.errors ?? [r.data.error ?? '']).join('; '))
      }
    } finally { setBusy(false) }
  }, [caseId, token, cKind, cTarget, cClass, analyst, pushNotif])

  const runRecovery = useCallback(async () => {
    if (!caseId || !token) return
    const itemEntries = Object.entries(recoveryItemNotes)
      .map(([k, v]) => [k, v.trim()] as const)
      .filter(([, v]) => v.length > 0)
    const composedNote = [
      recoveryClosureNote.trim() || rationale.trim(),
      ...itemEntries.map(([k, v]) => `[${k}] ${v}`),
    ].filter(Boolean).join('\n')
    if (!composedNote) {
      pushNotif('warn', 'Recovery note required', 'Enter a verification note describing the restoration checks before grading recovery.')
      return
    }
    setBusy(true)
    try {
      const r = await api<RecoveryResponse>('recovery', { caseId, closureNote: composedNote }, token)
      if (r.status !== 200 || r.data.error) {
        pushNotif('crit', 'Recovery refused', r.data.error ?? '')
        return
      }
      setRecovery(r.data.recovery ?? null)
      pushNotif('ok', `Recovery graded ${r.data.recovery?.earned}/${r.data.recovery?.max}`, 'Evidence-cited checks earn credit — blanket closes do not.')
      await refreshCase(caseId, token)
    } finally { setBusy(false) }
  }, [caseId, token, recoveryClosureNote, recoveryItemNotes, rationale, pushNotif, refreshCase])

  const submitVerdict = useCallback(async () => {
    if (!caseId || !token) return
    const ok = await confirm({
      title: 'Submit one-shot final verdict?',
      message: `Filing "${verdict}" at ${confidence}% confidence with ${cited.length} cited evidence item${cited.length === 1 ? '' : 's'} closes the case permanently and reveals the answer. There is no second attempt.`,
      confirmLabel: 'Submit final verdict',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      const r = await api<{ scores?: Array<{ kind: string; earned: number; max: number }>; error?: string }>('verdict', { caseId, verdict, confidence, rationale: rationale || 'See evidence.', citedEvidenceIds: cited }, token)
      if (r.status !== 200) { pushNotif('crit', 'Verdict refused', r.data.error ?? ''); return }
      pushNotif('ok', 'Verdict submitted — case closed', 'The reveal is one-shot. Read your debrief.')
      await refreshCase(caseId, token)
    } finally { setBusy(false) }
  }, [caseId, token, verdict, confidence, rationale, cited, confirm, pushNotif, refreshCase])

  // v85: persist the phase-3 deep dive (server freezes it at close)
  const saveReport = useCallback(async () => {
    if (!caseId || !token) return
    setBusy(true)
    try {
      const r = await api<ReportSaveResponse>('report-save', { caseId, ...reportDraft }, token)
      if (r.status !== 200) { pushNotif('crit', 'Report save refused', r.data.error ?? ''); return }
      pushNotif('ok', 'Investigation report saved', 'The deep-dive fields persist with the case and freeze at close.')
    } finally { setBusy(false) }
  }, [caseId, token, reportDraft, pushNotif])

  const closeCase = useCallback(async () => {
    const isOpen = result?.case.status !== 'closed'
    const ok = await confirm({
      title: isOpen ? 'Leave active case?' : 'Close debrief & start new case?',
      message: isOpen
        ? 'Closing this workspace clears your local session token pointer for this case. You will not be able to resume it unless the token is saved elsewhere.'
        : 'This clears the current debrief and returns you to the scenario picker.',
      confirmLabel: isOpen ? 'Leave case' : 'New case',
      tone: isOpen ? 'danger' : 'default',
    })
    if (!ok) return
    lsRemove(LS_CASE_KEY)
    if (caseId) {
      lsRemove(TOKEN_KEY(caseId))
      lsRemove(LEGACY_TOKEN_KEY(caseId))
    }
    setCaseId(null); setToken(null); setCaseMeta(null); setKqlResult(null); setResult(null)
    setEvidence([]); setContainment(null); setCoverage(null); setHints({}); setRecovery(null); setRecoveryClosureNote(''); setRecoveryItemNotes({}); setReplay(null)
    // v67: clear the one-shot verdict fields with the case
    setVerdict('escalate-incident'); setConfidence(70); setCited([]); setRationale(''); setTicket(''); setBrief('')
    // v85: clear the report state with the case
    setReportDraft({ dataClassification: '', behaviorAnalysis: '', destinationReputation: '', logCorrelation: '', endpointAnalysis: '', businessImpact: '', iocs: '', finalNotes: '' })
    setReportView(null)
  }, [caseId, confirm, result?.case.status])

  // ---------------- render helpers ----------------

  const closed = result?.case.status === 'closed'
  const stageList = caseMeta?.stageKeys ?? []

  const scoreBar = useMemo(() => {
    if (!result?.scores.length) return null
    const earned = result.scores.reduce((s, x) => s + x.earned, 0)
    const max = result.scores.reduce((s, x) => s + x.max, 0)
    return { earned, max, pct: max ? Math.round((earned / max) * 100) : 0 }
  }, [result])

  // v85: deep-dive completeness for the panel header chip
  const reportFilled = useMemo(
    () => DEEP_DIVE_FIELDS.filter((f) => reportDraft[f.key].trim().length > 0).length
      + (reportDraft.finalNotes.trim().length > 0 ? 1 : 0),
    [reportDraft],
  )

  // ---------------- render: case picker ----------------

  if (!caseId) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Panel title="Open an investigation case" right={<Briefcase className="h-4 w-4 text-sd-cobalt-text" />}>
          <p className="px-4 pb-2 pt-1 text-xs leading-relaxed text-sd-sec">
            Pick a scenario, open a case at L1, and work it the way a real analyst does: query telemetry with KQL/SPL
            (<code className="text-sd-cobalt-text">source=edr host=ws-1 | stats count by user</code>), collect evidence, climb the
            handoff ladder with gates, run the containment lifecycle, verify recovery, and file a one-shot verdict.
            The case is yours alone — the token issued at open is bound to you. Refresh-safe: evidence and tier are
            server state and survive a reload.
          </p>
          <div className="space-y-3 px-4 pb-4 pt-2">
            <div className="grid gap-2 sm:grid-cols-2">
              {scenarios.map((s) => (
                <button key={s.key}
                  onClick={() => setPicked(s.key)}
                  className={cn(
                    'rounded-lg border p-3 text-left transition-colors',
                    picked === s.key ? 'border-sd-cobalt-deep/60 bg-sd-cobalt-deep/10' : 'border-sd-line hover:border-sd-sec-dim',
                  )}
                >
                  <div className="text-sm font-medium text-sd-ink">{s.label}</div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <div className={cn('inline-block rounded border px-1.5 text-[10px]', DIFF_TONE[s.difficulty] ?? 'border-sd-line-soft text-sd-sec')}>
                      {s.difficulty}
                    </div>
                    {/* v84: honest seen-count — fresh scenarios carry no badge */}
                    {s.seenCount ? (
                      <span className="inline-block rounded border border-sd-line-soft px-1.5 text-[10px] text-sd-sec-mid" title={`You have opened ${s.seenCount} case${s.seenCount === 1 ? '' : 's'} on this scenario — fresh scenarios are listed first`}>
                        seen ×{s.seenCount}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 text-[11px] text-sd-sec-mid">{s.stages} stages</div>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                value={analyst} onChange={(e) => setAnalyst(e.target.value)}
                placeholder="analyst id (defaults to a random handle)"
                className="w-64 rounded-md border border-sd-line bg-sd-base px-3 py-1.5 text-xs text-sd-ink-2 placeholder:text-sd-sec-dim"
              />
              <Button onClick={() => void openCase()} disabled={!picked || busy} size="sm">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Open case
              </Button>
            </div>
            <p className="text-[10px] leading-relaxed text-sd-sec-mid">
              <span className="text-sd-mint-text">Training</span> — guided, hints on · <span className="text-sd-cobalt-text">Standard</span> —
              full workflow · <span className="text-sd-sevhigh">Realistic</span> — degraded coverage, benign twins among attack
              stages · <span className="text-sd-cobalt-fixed-text">Interview</span> — no hints, calibration graded, one shot.
            </p>
          </div>
        </Panel>
        {dialog}
      </div>
    )
  }

  // ---------------- render: the workspace ----------------

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
      {/* ---- left: query + coverage + containment + recovery ---- */}
      <div className="space-y-4">
        <Panel
          title={<span className="flex items-center gap-2"><Database className="h-4 w-4 text-sd-cobalt-text" /> Case query (KQL/SPL subset)</span>}
          right={<span className="rounded bg-sd-line px-2 py-0.5 font-mono text-[11px] text-sd-cobalt-text">{closed ? 'closed' : caseTier}</span>}
        >
          <div className="flex items-center gap-2 px-4 py-3">
            <input
              value={q} onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void runQuery() }}
              spellCheck={false}
              className="flex-1 rounded-md border border-sd-line bg-sd-base px-3 py-1.5 font-mono text-xs text-sd-ink-2 placeholder:text-sd-sec-dim"
              placeholder="source=edr | stats count by user"
            />
            <Button onClick={() => void runQuery()} disabled={busy} size="sm">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Run
            </Button>
            <Button onClick={() => void collectEvidence()} disabled={busy || !kqlResult} size="sm" variant="outline">
              <FileCheck2 className="h-4 w-4" /> Collect
            </Button>
          </div>
          {kqlError ? <div className="border-t border-sd-line bg-sd-sevcrit/12 px-4 py-2 font-mono text-[11px] text-sd-sevcrit">{kqlError}</div> : null}
          {kqlResult ? (
            <div className="border-t border-sd-line">
              <div className="flex items-center justify-between px-4 py-1.5 text-[11px] text-sd-sec-mid">
                <span>{kqlResult.total} match{kqlResult.total === 1 ? '' : 'es'}{kqlResult.truncated ? ' (truncated)' : ''}</span>
                <span className="font-mono">{kqlResult.columns.join(', ')}</span>
              </div>
              <div className="max-h-[300px] overflow-auto">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="sticky top-0 bg-sd-surface/95 text-sd-sec">
                    <tr>{kqlResult.columns.map((c) => <th key={c} className="px-3 py-1.5 font-medium">{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    {(kqlResult.statsGroups ?? kqlResult.rows).slice(0, 50).map((r, i) => (
                      <tr key={i} className="border-t border-sd-surface hover:bg-sd-surface/50">
                        {kqlResult.columns.map((c) => (
                          <td key={c} className="max-w-[220px] truncate px-3 py-1 text-sd-sec-strong">{String(r[c] ?? '')}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="border-t border-sd-line px-4 py-3 text-[11px] text-sd-sec-mid">
              Try: <code className="text-sd-cobalt-text">| stats count by source</code> · <code className="text-sd-cobalt-text">source=proxy | sort -ts | head 10</code> · <code className="text-sd-cobalt-text">host="dc-1"</code> (quoted = exact)
            </div>
          )}
        </Panel>

        {/* coverage map — v70 */}
        <Panel title={<span className="flex items-center gap-2"><Radio className="h-4 w-4 text-sd-cobalt-text" /> Telemetry coverage</span>}>
          {coverage ? (
            <div className="grid grid-cols-2 gap-1.5 px-4 py-3 sm:grid-cols-3">
              {Object.entries(coverage).map(([src, state]) => (
                <div key={src} className="flex items-center justify-between rounded-md border border-sd-line px-2 py-1">
                  <span className="font-mono text-[11px] text-sd-sec-strong">{src}</span>
                  <span className={cn('text-[10px]', COVERAGE_TONE[state] ?? 'text-sd-sec')}>{state}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-4 py-3 text-[11px] text-sd-sec-mid">Loading coverage map…</div>
          )}
          <div className="border-t border-sd-line px-4 py-2 text-[10px] text-sd-sec-mid">
            An empty result never explains itself — check whether the source is partial, delayed, expired or not configured before trusting a blank.
          </div>
        </Panel>

        {/* hint ladder — v70 (hidden in Interview mode) */}
        {!interviewMode && stageList.length > 0 ? (
          <Panel title={<span className="flex items-center gap-2"><Lightbulb className="h-4 w-4 text-sd-sevhigh" /> Copilot hint ladder</span>}>
            <div className="space-y-3 px-4 py-3">
              {stageList.map((st, i) => (
                <div key={st} className="rounded-md border border-sd-line p-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-sd-sec-strong">stage {i + 1} — {st}</span>
                    <div className="flex gap-1">
                      {([1, 2, 3] as const).map((lv) => (
                        <button key={lv} onClick={() => void askHint(st, lv)}
                          className={cn('rounded border px-1.5 py-0.5 text-[10px]', hints[`${st}:${lv}`] ? 'border-sd-sevhigh/50 bg-sd-sevhigh/10 text-sd-sevhigh-text' : 'border-sd-line-soft text-sd-sec hover:border-sd-sec-mid')}>
                          L{lv}
                        </button>
                      ))}
                    </div>
                  </div>
                  {hints[`${st}:1`] ? <div className="mt-1.5 text-[10px] leading-relaxed text-sd-sec"><span className="text-sd-mint-text">what to ask:</span> {hints[`${st}:1`]}</div> : null}
                  {hints[`${st}:2`] ? <div className="mt-1 text-[10px] leading-relaxed text-sd-sec"><span className="text-sd-cobalt-text">which source:</span> {hints[`${st}:2`]}</div> : null}
                  {hints[`${st}:3`] ? <div className="mt-1 text-[10px] leading-relaxed text-sd-sec"><span className="text-sd-sevhigh">method:</span> {hints[`${st}:3`]}</div> : null}
                </div>
              ))}
              <div className="text-[10px] text-sd-sec-mid">Exercise only — the ladder points at questions and sources, never the answer.</div>
            </div>
          </Panel>
        ) : null}
        {interviewMode ? (
          <Panel title={<span className="flex items-center gap-2"><Lock className="h-4 w-4 text-sd-cobalt-fixed-text" /> Interview mode</span>}>
            <div className="px-4 py-3 text-[11px] leading-relaxed text-sd-sec">
              Hints are disabled and no scaffolding is shown — this is the assessment tier. Your verdict confidence is graded for
              calibration: a wrong call made with high confidence costs more than the same call made with doubt.
            </div>
          </Panel>
        ) : null}

        {/* containment lifecycle — v70: real kind/target/asset-class control */}
        <Panel title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-sd-cobalt-text" /> Containment lifecycle</span>}>
          <div className="space-y-2 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <select value={cKind} onChange={(e) => setCKind(e.target.value as typeof cKind)}
                className="rounded-md border border-sd-line bg-sd-base px-2 py-1 font-mono text-[11px] text-sd-ink-2">
                <option value="isolate-host">isolate-host</option>
                <option value="block-ip">block-ip</option>
                <option value="reset-account">reset-account</option>
              </select>
              <input value={cTarget} onChange={(e) => setCTarget(e.target.value)} spellCheck={false}
                placeholder="target (host / ip / account from your results)"
                className="min-w-[220px] flex-1 rounded-md border border-sd-line bg-sd-base px-3 py-1.5 font-mono text-[11px] text-sd-ink-2 placeholder:text-sd-sec-dim" />
              <select value={cClass} onChange={(e) => setCClass(e.target.value)}
                className="rounded-md border border-sd-line bg-sd-base px-2 py-1 font-mono text-[11px] text-sd-ink-2">
                <option value="workstation">workstation (L2 approves)</option>
                <option value="server">server (L2 approves)</option>
                <option value="domain-controller">domain-controller (L3 approves)</option>
                <option value="network-edge">network-edge (L3 approves)</option>
              </select>
              <Button onClick={() => void runContainment()} disabled={busy} size="sm" variant="outline">
                <ShieldCheck className="h-4 w-4" /> propose → authorize → execute → verify
              </Button>
            </div>
            <div className="text-[10px] leading-relaxed text-sd-sec-mid">
              One call walks the full lifecycle with the approver gates: DC/edge containment requires L3 authorization,
              verification requires L2+. The target must exist in this case&apos;s world. At L1 you may propose block-ip only —
              climb the ladder for isolate/reset authority.
            </div>
            {containment ? (
              <div className="rounded-md border border-sd-line bg-sd-base/60 p-2 font-mono text-[11px] leading-relaxed text-sd-sec-strong">
                <div>status : <span className="text-sd-cobalt-text">{containment.action?.status ?? containment.error}</span></div>
                {containment.action ? <div>target : {containment.action.target} · class: {containment.action.assetClass}</div> : null}
                {containment.action?.authorizedBy ? <div>authorizedBy: {containment.action.authorizedBy}</div> : null}
                {containment.action?.verifiedBy ? <div>verifiedBy: {containment.action.verifiedBy}</div> : null}
                {containment.engineResult ? (
                  <div className="mt-1 text-sd-sec">
                    engine: forwarded={String(containment.engineResult.forwarded)} cancelled={containment.engineResult.cancelled ?? 0}
                    {containment.engineResult.adversaryAdapted ? ' · adversary adapted (re-rolled infrastructure)' : ''}
                    {containment.engineResult.error ? ` (${containment.engineResult.error})` : ''}
                  </div>
                ) : null}
                {containment.errors?.length ? <div className="mt-1 text-sd-sevcrit">{containment.errors.join('; ')}</div> : null}
              </div>
            ) : null}
          </div>
        </Panel>

        {/* recovery — v70 */}
        <Panel title={<span className="flex items-center gap-2"><HeartPulse className="h-4 w-4 text-sd-mint-text" /> Recovery</span>}>
          <div className="space-y-2 px-4 py-3">
            <textarea
              value={recoveryClosureNote}
              onChange={(e) => setRecoveryClosureNote(e.target.value)}
              rows={2}
              placeholder="Restoration verification note — what clean telemetry confirms recovery?"
              className="w-full rounded-md border border-sd-line bg-sd-base px-2 py-1 text-[11px] text-sd-ink-2 placeholder:text-sd-sec-dim"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => void runRecovery()} disabled={busy} size="sm" variant="outline">
                <ClipboardCheck className="h-4 w-4" /> Grade restoration checks
              </Button>
              <span className="text-[10px] text-sd-sec-mid">active after a VERIFIED containment — per-asset-class checklist, evidence-cited checks earn credit</span>
            </div>
            {recovery ? (
              <div className="space-y-2">
                <div className="text-[11px] text-sd-sec-strong">Recovery score: <span className="font-mono text-sd-mint-text">{recovery.earned}/{recovery.max}</span></div>
                {recovery.perAction.map((a) => (
                  <div key={a.actionId} className="rounded-md border border-sd-line p-2">
                    <div className="font-mono text-[10px] text-sd-sec">{a.kind} · {a.target} · {a.assetClass} — {a.earned}/{a.max}</div>
                    <div className="mt-1.5 space-y-1.5">
                      {a.checklist.map((c) => {
                        const noteKey = `${a.actionId}:${c.key}`
                        return (
                          <div key={c.key} className="space-y-1 rounded border border-sd-line-soft/60 bg-sd-base/40 p-1.5">
                            <div className="text-[10px] text-sd-sec-mid">• {c.label} <span className="text-sd-sec-dim">({c.expects})</span></div>
                            <input
                              value={recoveryItemNotes[noteKey] ?? ''}
                              onChange={(e) => setRecoveryItemNotes((prev) => ({ ...prev, [noteKey]: e.target.value }))}
                              placeholder={`Note for ${c.label}…`}
                              className="w-full rounded border border-sd-line bg-sd-base px-2 py-0.5 text-[10px] text-sd-ink-2 placeholder:text-sd-sec-dim"
                            />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </Panel>
      </div>

      {/* ---- right: the case ladder ---- */}
      <div className="space-y-4">
        <Panel title="Case" right={<button onClick={() => void closeCase()} className="text-[11px] text-sd-sec-mid hover:text-sd-sec-strong"><RotateCcw className="inline h-3 w-3" /> new case</button>}>
          <div className="space-y-1 px-4 py-3 font-mono text-[11px] text-sd-sec">
            <div>case : <span className="text-sd-ink-2">{caseId.slice(0, 14)}…</span></div>
            <div>scenario : {caseMeta?.label ?? result?.case.scenarioKey}</div>
            <div className="flex items-center gap-2">tier :
              <span className={cn('rounded border px-1.5',
                caseTier === 'L1' ? 'border-sd-mint/40 text-sd-mint-text' : caseTier === 'L2' ? 'border-sd-sevhigh-btn/40 text-sd-sevhigh' : 'border-sd-cobalt/40 text-sd-cobalt-fixed-text')}>
                {caseTier}
              </span>
              <span className="text-sd-sec-dim">({caseMeta?.difficulty ?? '—'})</span>
            </div>
            <div>status : <span className={closed ? 'text-sd-mint-text' : 'text-sd-sevhigh'}>{result?.case.status ?? 'open'}</span></div>
            <div>evidence : {evidence.length || result?.evidenceCount || 0} · handoffs : {result?.handoffCount ?? 0}</div>
          </div>
        </Panel>

        {/* evidence repository — v70: the citation source of truth */}
        <Panel title={<span className="flex items-center gap-2"><FileCheck2 className="h-4 w-4 text-sd-cobalt-text" /> Evidence ({evidence.length})</span>}>
          {evidence.length ? (
            <div className="space-y-1.5 px-4 py-3">
              {evidence.map((e) => (
                <label key={e.evidenceId} className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-sd-line px-2 py-1.5 hover:border-sd-sec-dim">
                  <span className="flex min-w-0 items-center gap-2">
                    <input type="checkbox"
                      checked={cited.includes(e.evidenceId)}
                      onChange={(ev) => setCited((cs) => ev.target.checked ? [...cs, e.evidenceId] : cs.filter((x) => x !== e.evidenceId))}
                      className="h-3 w-3 accent-sd-cobalt-deep" />
                    <span className="truncate font-mono text-[11px] text-sd-ink-2">{e.label}</span>
                  </span>
                  <span className="shrink-0 text-[10px] text-sd-sec-mid">{e.source} · {e.events} ev</span>
                </label>
              ))}
              <div className="text-[10px] text-sd-sec-mid">{cited.length} cited — citations gate the L3 handoff and verdict credit.</div>
            </div>
          ) : (
            <div className="px-4 py-3 text-[11px] text-sd-sec-mid">
              No evidence yet. Run a query, then <span className="text-sd-cobalt-text">Collect</span> — verdict credit requires evidence that grounds it.
            </div>
          )}
        </Panel>

        {/* v85 investigation report — the XLSX 4-phase template. While the
            case is open the analyst writes the phase-3 deep dive (phases 1/2
            auto-fill server-side); after close this panel is replaced by the
            frozen report in the debrief below. */}
        {!closed ? (
          <Panel
            title={<span className="flex items-center gap-2"><FileText className="h-4 w-4 text-sd-mint-text" /> Investigation report — deep dive</span>}
            right={<span className="rounded border border-sd-line-soft px-1.5 font-mono text-[10px] text-sd-sec">{reportFilled}/{DEEP_DIVE_FIELDS.length + 1} filled</span>}
          >
            <div className="space-y-2.5 px-4 py-3">
              <p className="text-[10px] leading-relaxed text-sd-sec-mid">
                The structured report real analysts file: <span className="text-sd-sec-strong">Alert Information</span> and{' '}
                <span className="text-sd-sec-strong">Triage</span> auto-fill from your case state;{' '}
                <span className="text-sd-sec-strong">Containment &amp; Closure</span> fills from your recorded actions. This panel is
                yours — the deep-dive sections that turn telemetry into an assessment. It saves with the case and freezes at close.
              </p>
              {DEEP_DIVE_FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="mb-0.5 block text-[10px] font-medium text-sd-sec-strong" title={f.hint}>{f.label}</label>
                  <textarea
                    value={reportDraft[f.key]}
                    onChange={(e) => setReportDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                    rows={2}
                    placeholder={f.hint}
                    className="w-full rounded-md border border-sd-line bg-sd-base px-2 py-1 text-[11px] text-sd-ink-2 placeholder:text-sd-sec-dim"
                  />
                </div>
              ))}
              <div>
                <label className="mb-0.5 block text-[10px] font-medium text-sd-sec-strong">Summary &amp; Recommendations (phase 4)</label>
                <textarea
                  value={reportDraft.finalNotes}
                  onChange={(e) => setReportDraft((d) => ({ ...d, finalNotes: e.target.value }))}
                  rows={3}
                  placeholder="A brief summary of the incident and recommendations for future prevention."
                  className="w-full rounded-md border border-sd-line bg-sd-base px-2 py-1 text-[11px] text-sd-ink-2 placeholder:text-sd-sec-dim"
                />
              </div>
              <div className="flex items-center gap-2">
                <Button onClick={() => void saveReport()} disabled={busy} size="sm" variant="outline">
                  <Save className="h-4 w-4" /> Save report
                </Button>
                <span className="text-[10px] text-sd-sec-mid">server-side draft — survives refresh, freezes at close</span>
              </div>
            </div>
          </Panel>
        ) : null}

        {/* handoff ladder */}
        <Panel title={<span className="flex items-center gap-2"><ArrowUpCircle className="h-4 w-4 text-sd-cobalt-text" /> Handoff ladder</span>}>
          <div className="space-y-3 px-4 py-3">
            <div>
              <div className="mb-1 text-[11px] font-medium text-sd-sec">L1 → L2 (ticket)</div>
              <div className="flex gap-2">
                <input value={ticket} onChange={(e) => setTicket(e.target.value)} placeholder="ticket ref (≥3 chars)"
                  className="w-36 rounded-md border border-sd-line bg-sd-base px-2 py-1 text-xs text-sd-ink-2 placeholder:text-sd-sec-dim" />
                <Button size="sm" variant="outline" disabled={busy || caseTier !== 'L1'} onClick={() => void climbHandoff('L2')}>
                  <ChevronRight className="h-4 w-4" /> Escalate to L2
                </Button>
              </div>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-medium text-sd-sec">L2 → L3 (brief + evidence citations)</div>
              <textarea value={brief} onChange={(e) => setBrief(e.target.value)} rows={2}
                placeholder="investigation brief (≥30 chars) — what the evidence shows and why L3 authority is needed"
                className="w-full rounded-md border border-sd-line bg-sd-base px-2 py-1 text-xs text-sd-ink-2 placeholder:text-sd-sec-dim" />
              <Button size="sm" variant="outline" disabled={busy || caseTier !== 'L2' || cited.length === 0} onClick={() => void climbHandoff('L3')}>
                <ChevronRight className="h-4 w-4" /> Escalate to L3
              </Button>
              {caseTier === 'L2' && cited.length === 0 ? <div className="mt-1 text-[10px] text-sd-sevhigh/80">cite evidence in the Evidence panel first — the L3 gate requires citations</div> : null}
            </div>
            <div className="text-[10px] text-sd-sec-mid">Tier is case state: the header can only downgrade it, and only a validated handoff advances it.</div>
          </div>
        </Panel>

        {/* verdict / debrief */}
        {!closed ? (
          <Panel title={<span className="flex items-center gap-2"><Gavel className="h-4 w-4 text-sd-cobalt-text" /> Final verdict (one-shot)</span>}>
            <div className="space-y-2 px-4 py-3">
              <div className="flex flex-wrap gap-1">
                {['escalate-incident', 'close-benign', 'close-false-positive'].map((v) => (
                  <button key={v} onClick={() => setVerdict(v)}
                    className={cn('rounded-full border px-2.5 py-0.5 text-[11px]', verdict === v ? 'border-sd-cobalt-deep/60 bg-sd-cobalt-deep/10 text-sd-cobalt-pale' : 'border-sd-line text-sd-sec hover:border-sd-sec-dim')}>
                    {v}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-20 shrink-0 text-[10px] text-sd-sec-mid">confidence</span>
                <input type="range" min={0} max={100} step={5} value={confidence}
                  onChange={(e) => setConfidence(Number(e.target.value))}
                  className="h-1 flex-1 accent-sd-cobalt-deep" />
                <span className="w-8 shrink-0 font-mono text-[11px] text-sd-sec-strong">{confidence}%</span>
              </div>
              <div className="text-[10px] text-sd-sec-mid">Calibration is graded: right &amp; sure wins, wrong &amp; sure loses the most.</div>
              <textarea value={rationale} onChange={(e) => setRationale(e.target.value)} rows={2}
                placeholder="closure rationale — cite the evidence"
                className="w-full rounded-md border border-sd-line bg-sd-base px-2 py-1 text-xs text-sd-ink-2 placeholder:text-sd-sec-dim" />
              <Button size="sm" disabled={busy} onClick={() => void submitVerdict()}>
                <Gavel className="h-4 w-4" /> Submit verdict
              </Button>
              <div className="flex items-center gap-1.5 text-[10px] text-sd-sevhigh/80"><AlertTriangle className="h-3 w-3" /> Once submitted the case closes and the answer is revealed — no second attempt.</div>
            </div>
          </Panel>
        ) : (
          <Panel title={<span className="flex items-center gap-2"><Trophy className="h-4 w-4 text-sd-sevhigh" /> Debrief</span>}>
            <div className="space-y-2 px-4 py-3">
              <div className="text-[11px] text-sd-sec">Verdict on record: <span className="text-sd-ink-2">{result?.case.verdict}</span></div>
              {scoreBar ? (
                <div className="flex items-center justify-between rounded-md border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/5 px-2 py-1.5">
                  <span className="text-[11px] text-sd-sec-strong">total</span>
                  <span className="font-mono text-xs text-sd-sevhigh-text">{scoreBar.earned}/{scoreBar.max} · {scoreBar.pct}%</span>
                </div>
              ) : null}
              {result?.scores.map((s) => (
                <div key={s.kind} className="flex items-center justify-between rounded-md border border-sd-line px-2 py-1">
                  <span className="text-[11px] text-sd-sec">{s.kind}</span>
                  <span className="font-mono text-xs text-sd-ink-2">{s.earned}/{s.max}</span>
                </div>
              ))}
              {result && result.scores.length === 0 ? <div className="text-[11px] text-sd-sec-mid">No scores recorded.</div> : null}
              <div className="flex items-center gap-1.5 text-[10px] text-sd-sec-mid"><Lock className="h-3 w-3" /> one-shot reveal — the verdict cannot be re-submitted</div>
            </div>
          </Panel>
        )}

        {/* v85 filed investigation report — frozen at close (debrief) */}
        {closed && reportView?.report ? (
          <Panel
            title={<span className="flex items-center gap-2"><FileText className="h-4 w-4 text-sd-mint-text" /> Filed investigation report</span>}
            right={
              <button
                onClick={() => reportView.markdown && downloadText(`investigation-report-${caseId.slice(0, 8)}.md`, reportView.markdown, 'text/markdown;charset=utf-8')}
                className="text-[11px] text-sd-cobalt-text hover:text-sd-cobalt-pale" title="Download the report as Markdown"
              >
                <Save className="inline h-3 w-3" /> .md
              </button>
            }
          >
            <div className="space-y-3 px-4 py-3">
              <div className="flex items-center justify-between text-[10px] text-sd-sec-mid">
                <span>4-phase report — the professional template shape</span>
                <span className="font-mono">deep dive {reportView.report.completeness.filled}/{reportView.report.completeness.total} filled</span>
              </div>
              {([
                ['1. Alert Information', reportView.report.alert],
                ['2. Triage & Initial Analysis', reportView.report.triage],
                ['3. Deep Dive Investigation', [
                  ...reportView.report.deepDiveAuto,
                  ...DEEP_DIVE_FIELDS.map((f) => ({ label: f.label, value: reportView.report!.analyst[f.key] || '—', hint: f.hint })),
                ]],
                ['4. Containment & Closure', reportView.report.closure],
              ] as Array<[string, Array<{ label: string; value: string; hint?: string }>]>).map(([title, rows]) => (
                <div key={title} className="rounded-md border border-sd-line">
                  <div className="border-b border-sd-line px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-sd-mint-text">{title}</div>
                  <div className="divide-y divide-sd-surface">
                    {rows.map((r) => (
                      <div key={r.label} className="flex gap-2 px-2 py-1">
                        <span className="w-44 shrink-0 text-[10px] text-sd-sec-mid" title={r.hint}>{r.label}</span>
                        <span className="min-w-0 break-words font-mono text-[10px] text-sd-ink-2">{r.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <div className="rounded-md border border-sd-line bg-sd-base/60 p-2">
                <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-sd-mint-text">Summary &amp; Recommendations</div>
                <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-sd-sec-strong">{reportView.report.analyst.finalNotes.trim() || 'No summary recorded.'}</p>
              </div>
            </div>
          </Panel>
        ) : null}

        {/* replay timeline — v70 debrief (closed cases only, server-enforced) */}
        {closed && replay ? (
          <Panel title={<span className="flex items-center gap-2"><Eye className="h-4 w-4 text-sd-cobalt-text" /> World replay (debrief)</span>}>
            <div className="max-h-[340px] space-y-1 overflow-auto px-4 py-3">
              {replay.events.map((e) => (
                <div key={e.id} className="rounded-md border border-sd-line px-2 py-1 font-mono text-[10px] text-sd-sec">
                  <span className="text-sd-cobalt-text">t{e.ts >= 0 ? '+' : ''}{e.ts}s</span> · {e.source}
                  {Object.entries(e.fields).slice(0, 3).map(([k, v]) => (
                    <span key={k} className="text-sd-sec-mid"> · {k}={String(v).slice(0, 40)}</span>
                  ))}
                </div>
              ))}
              <div className="pt-1 text-[10px] text-sd-sec-mid">The full world as it actually was — ground truth and decoys, readable only after the case is closed.</div>
            </div>
          </Panel>
        ) : null}

        {!result ? (
          <EmptyState icon={<Briefcase className="h-6 w-6" />} title="Case ready" hint="Query the world to begin — every action here is recorded and graded." />
        ) : null}
      </div>
      {dialog}
    </div>
  )
}
