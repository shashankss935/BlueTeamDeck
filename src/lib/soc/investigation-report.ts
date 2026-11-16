// ============================================================
// CyberRange SOC — v85: the structured investigation report.
//
// Integration of the uploaded "Data Exfiltration Alert Investigation
// sample template" (XLSX): the professional 4-phase report shape real
// SOC analysts file on a DLP/exfiltration alert —
//   1. ALERT INFORMATION  — initial details from the monitoring tool
//   2. TRIAGE & INITIAL ANALYSIS — the key components, quickly assessed
//   3. DEEP DIVE INVESTIGATION — UEBA, destination reputation, log
//      correlation, endpoint analysis, business impact, IOCs
//   4. CONTAINMENT & CLOSURE — actions taken + final disposition
//
// Design: phases 1, 2 and 4 are AUTO-FILLED from server case state
// (case row, scenario definition, alert template, evidence, actions,
// containment, handoffs, verdict) — the analyst never retypes what the
// platform already knows. Phase 3 is the analyst's own analysis and is
// the part that persists in CaseReport. The builder is PURE so it can
// be unit-tested and reused by both the API (read path) and the
// Markdown exporter.
// ============================================================

import type { ScenarioDef } from './investigation/index'
import { ALERT_TEMPLATES } from './shared/templates'

// ---------------- the report shape ----------------

export interface ReportAutoSection {
  /** template row label, e.g. 'Alert Name' */
  label: string
  /** the value derived from case state; '' when unavailable */
  value: string
  /** short note echoing the XLSX template's description/example column */
  hint?: string
}

export interface ReportAnalystInput {
  dataClassification: string
  behaviorAnalysis: string
  destinationReputation: string
  logCorrelation: string
  endpointAnalysis: string
  businessImpact: string
  iocs: string
  finalNotes: string
}

export interface CaseReportData {
  caseId: string
  scenario: { key: string; label: string; difficulty: string }
  /** phase 1 — ALERT INFORMATION */
  alert: ReportAutoSection[]
  /** phase 2 — TRIAGE & INITIAL ANALYSIS */
  triage: ReportAutoSection[]
  /** phase 3 — DEEP DIVE INVESTIGATION (auto rows + analyst input) */
  deepDiveAuto: ReportAutoSection[]
  analyst: ReportAnalystInput
  /** phase 4 — CONTAINMENT & CLOSURE */
  closure: ReportAutoSection[]
  /** filled-phase completeness counters for the UI */
  completeness: { filled: number; total: number }
}

/** the phase-3 deep-dive field definitions (label + XLSX-style hint) —
 *  shared by the form UI, the builder and the Markdown export */
export const DEEP_DIVE_FIELDS: Array<{ key: keyof ReportAnalystInput; label: string; hint: string }> = [
  { key: 'dataClassification', label: 'Data Classification', hint: 'Sensitivity of the data involved — Public, Internal, Confidential, PII, PHI, IP' },
  { key: 'behaviorAnalysis', label: 'User Behavior Analysis (UEBA)', hint: 'Is this activity anomalous for the user? First-time destination? Unusual volume?' },
  { key: 'destinationReputation', label: 'Destination Reputation', hint: 'Known C2, high-risk country, Tor exit, or unapproved service?' },
  { key: 'logCorrelation', label: 'Log Correlation', hint: 'The timeline built across VPN, proxy, EDR and other sources' },
  { key: 'endpointAnalysis', label: 'Endpoint Analysis', hint: 'Malware, unauthorized tools, or staging files on the source host' },
  { key: 'businessImpact', label: 'Business Impact Assessment', hint: 'Regulatory fines, reputational damage, loss of competitive advantage' },
  { key: 'iocs', label: 'Indicators of Compromise (IOCs)', hint: 'Every malicious artifact found — IPs, domains, hashes, accounts' },
]

// ---------------- server case state input ----------------

export interface ReportCaseState {
  caseId: string
  scenarioKey: string
  status: string
  tier: string
  analyst: string
  openedAt: Date
  closedAt: Date | null
  verdict: string | null
  confidence: number | null
  verdictRationale: string | null
  scenario: ScenarioDef | undefined
  evidence: Array<{ label: string; source: string; events: number; tier: string; collectedAt: Date; integrityHash: string }>
  actions: Array<{ kind: string; target: string; status: string; createdAt: Date }>
  handoffs: Array<{ fromTier: string; toTier: string; ticket: string | null; brief: string | null; gateErrors: string | null }>
  report: ReportAnalystInput | null
  /** derived by re-running the stored evidence queries against the case
   *  world (the route does this) — most frequent user@host / external
   *  destination among the rows the analyst actually collected */
  derived?: { principal: string; destination: string }
}

/** All SimEvent sources in the case world that produced COLLECTED
 *  evidence — the honest "source tool" answer. */
function evidenceSources(state: ReportCaseState): string {
  const set = new Set(state.evidence.map((e) => e.source))
  return set.size ? [...set].join(', ') : '—'
}

/** The primary alert: the first stage's template (the alert that opened
 *  the case), rendered through the shared catalogue for type/severity. */
function primaryAlert(state: ReportCaseState): { title: string; type: string; severity: string; source: string } | null {
  const firstStage = state.scenario?.stages[0]
  if (!firstStage) return null
  const tpl = ALERT_TEMPLATES.find((t) => t.key === firstStage.templateKey)
  if (!tpl) return null
  return {
    title: `${tpl.type} — ${firstStage.label}`,
    type: tpl.type,
    severity: tpl.severity,
    source: tpl.source,
  }
}

/** Severity of the case = max severity across the scenario's stage
 *  templates (Critical wins over High wins over Medium...). */
function caseSeverity(state: ReportCaseState): string {
  const order: string[] = ['Critical', 'High', 'Medium', 'Low']
  const sevs = (state.scenario?.stages ?? [])
    .map((st) => ALERT_TEMPLATES.find((t) => t.key === st.templateKey)?.severity)
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .sort((a, b) => order.indexOf(a) - order.indexOf(b))
  return sevs[0] ?? '—'
}

/** T0-relative seconds → a readable "T+5m" offset (the case world has no
 *  wall-clock timestamps — offsets are the honest representation). */
export function fmtOffset(sec: number): string {
  const sign = sec < 0 ? '-' : '+'
  const s = Math.abs(sec)
  if (s < 60) return `T${sign}${s}s`
  if (s < 3600) return `T${sign}${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ''}`
  return `T${sign}${Math.floor(s / 3600)}h${Math.floor((s % 3600) / 60)}m`
}

/** Verdict wording that reads like a disposition, matching the XLSX's
 *  "Initial Verdict / Final Verdict" example values. */
export function verdictPhrase(v: string | null, status: string): string {
  if (!v) return status === 'closed' ? '—' : 'pending — case still open'
  if (v === 'escalate-incident') return 'True Positive — escalate as incident'
  if (v === 'close-benign') return 'Benign — authorized business activity'
  return 'False Positive — detection tuned/no threat'
}

/** Build the full structured report from server case state. Pure. */
export function buildCaseReport(state: ReportCaseState): CaseReportData {
  const alert = primaryAlert(state)

  // ---- phase 1: ALERT INFORMATION ----
  const alertRows: ReportAutoSection[] = [
    { label: 'Alert ID / Case Number', value: state.caseId, hint: 'unique identifier for the alert or ticket' },
    { label: 'Alert Name', value: alert?.title ?? state.scenario?.label ?? state.scenarioKey, hint: 'rule or detection that triggered' },
    { label: 'Severity', value: caseSeverity(state), hint: 'Critical / High / Medium / Low (max across stage alerts)' },
    { label: 'Source Tool', value: alert?.source ?? evidenceSources(state), hint: 'the monitoring tool that fired' },
    { label: 'Scenario', value: state.scenario ? `${state.scenario.label} (${state.scenario.difficulty})` : state.scenarioKey, hint: 'case template this investigation runs on' },
  ]

  // ---- phase 2: TRIAGE & INITIAL ANALYSIS ----
  // the principal/destination are derived from the evidence rows the
  // analyst actually collected (the route re-runs the stored queries) —
  // an empty section honestly says "not yet in evidence"
  const triageRows: ReportAutoSection[] = [
    { label: 'Source User / Hostname', value: state.derived?.principal || 'not yet in evidence — collect iam/edr rows', hint: 'the account or device the activity originated from' },
    { label: 'Destination', value: state.derived?.destination || 'not yet in evidence — collect proxy/ndr/dns rows', hint: 'external IP, domain or application involved' },
    { label: 'Data Volume', value: `${state.evidence.reduce((s, e) => s + e.events, 0)} events across ${state.evidence.length} evidence item${state.evidence.length === 1 ? '' : 's'}`, hint: 'the amount of activity captured' },
    { label: 'Telemetry Sources Collected', value: evidenceSources(state), hint: 'which sources your queries actually pulled' },
    { label: 'Working Tier', value: `${state.tier} (${state.handoffs.filter((h) => !h.gateErrors).length} successful handoff${state.handoffs.filter((h) => !h.gateErrors).length === 1 ? '' : 's'})`, hint: 'how far the case climbed the ladder' },
    { label: 'Initial Verdict', value: verdictPhrase(state.verdict, state.status), hint: 'assessment at triage time' },
  ]

  // ---- phase 3: DEEP DIVE (auto rows) + analyst input ----
  const citedSources = [...new Set(state.evidence.map((e) => e.source))]
  const deepDiveAuto: ReportAutoSection[] = [
    { label: 'Evidence Collected', value: state.evidence.map((e) => `${e.label} (${e.source}, ${e.events} events, ${e.tier})`).join('; ') || '—', hint: 'preserved query results backing the analysis' },
    { label: 'Coverage consulted', value: citedSources.join(', ') || '—', hint: 'telemetry sources examined during the deep dive' },
    { label: 'Integrity', value: state.evidence.length ? `${state.evidence.length} evidence item(s) under sha256 integrity hash` : '—', hint: 'chain-of-custody guarantee on preserved evidence' },
  ]

  // ---- phase 4: CONTAINMENT & CLOSURE ----
  const containment = state.actions.filter((a) => ['isolate-host', 'block-ip', 'reset-account', 'disable-account'].includes(a.kind))
  const verified = containment.filter((a) => a.status === 'verified')
  const closureRows: ReportAutoSection[] = [
    { label: 'Containment Actions', value: containment.length ? containment.map((a) => `${a.kind} → ${a.target} (${a.status})`).join('; ') : 'none taken', hint: 'immediate steps taken to stop the activity' },
    { label: 'Verified Containments', value: verified.length ? verified.map((a) => `${a.kind} → ${a.target}`).join('; ') : 'none', hint: 'containments that passed the full propose→verify lifecycle' },
    { label: 'Handoffs / Escalations', value: state.handoffs.filter((h) => !h.gateErrors).map((h) => `${h.fromTier}→${h.toTier}${h.ticket ? ` (ticket ${h.ticket})` : ''}`).join('; ') || 'none', hint: 'the ladder the case climbed' },
    { label: 'Final Verdict', value: verdictPhrase(state.verdict, state.status), hint: 'confirmed final assessment' },
    { label: 'Confidence', value: state.confidence != null ? `${state.confidence}%` : '—', hint: 'analyst confidence at verdict time (calibration is graded)' },
    { label: 'Status', value: state.status, hint: 'Open / Escalated / Closed' },
    { label: 'Closing Timestamp', value: state.closedAt ? state.closedAt.toISOString() : '—', hint: 'when the investigation concluded' },
    { label: 'Analyst', value: state.analyst, hint: 'who performed the investigation' },
  ]

  const analyst: ReportAnalystInput = state.report ?? {
    dataClassification: '', behaviorAnalysis: '', destinationReputation: '',
    logCorrelation: '', endpointAnalysis: '', businessImpact: '', iocs: '', finalNotes: '',
  }
  const filled = DEEP_DIVE_FIELDS.filter((f) => analyst[f.key].trim().length > 0).length
  const finalNotesFilled = analyst.finalNotes.trim().length > 0

  return {
    caseId: state.caseId,
    scenario: { key: state.scenarioKey, label: state.scenario?.label ?? state.scenarioKey, difficulty: state.scenario?.difficulty ?? '—' },
    alert: alertRows,
    triage: triageRows,
    deepDiveAuto,
    analyst,
    closure: closureRows,
    completeness: { filled: filled + (finalNotesFilled ? 1 : 0), total: DEEP_DIVE_FIELDS.length + 1 },
  }
}

// ---- Markdown export ----

/** The takeaway artifact, same style as the other report builders in
 *  report-export.ts. */
export function caseReportMd(r: CaseReportData): string {
  const out: string[] = []
  out.push(`# Investigation Report — ${r.scenario.label}`)
  out.push('')
  out.push(`- **Case**: ${r.caseId}`)
  out.push(`- **Scenario**: ${r.scenario.label} (${r.scenario.difficulty})`)
  out.push(`- **Deep-dive completeness**: ${r.completeness.filled}/${r.completeness.total} sections filled`)
  out.push('')
  const section = (title: string, rows: ReportAutoSection[]) => {
    out.push(`## ${title}`)
    out.push('')
    out.push('| Field | Value |')
    out.push('|---|---|')
    for (const row of rows) out.push(`| ${row.label} | ${String(row.value).replace(/\|/g, '\\|')} |`)
    out.push('')
  }
  section('1. Alert Information', r.alert)
  section('2. Triage & Initial Analysis', r.triage)
  out.push('## 3. Deep Dive Investigation')
  out.push('')
  out.push('| Field | Value |')
  out.push('|---|---|')
  for (const row of r.deepDiveAuto) out.push(`| ${row.label} | ${String(row.value).replace(/\|/g, '\\|')} |`)
  for (const f of DEEP_DIVE_FIELDS) out.push(`| ${f.label} | ${(r.analyst[f.key] || '—').replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`)
  out.push('')
  section('4. Containment & Closure', r.closure)
  out.push('## Summary & Recommendations')
  out.push('')
  out.push(r.analyst.finalNotes.trim() || '_No summary recorded._')
  out.push('')
  out.push('_Generated by CyberRange SOC — Case Room investigation report (template: Data Exfiltration Alert Investigation)._')
  return out.join('\n')
}
