// ============================================================
// BlueTeamDeck SOC — v211: client-safe shard of the structured
// investigation-report contract (v85).
//
// case-room.tsx (client, Training Lab) renders the phase-3 deep-dive
// form: it needs DEEP_DIVE_FIELDS + the two input types and nothing
// else. It used to import them from investigation-report.ts, whose
// module graph pulls ./shared/templates → patterns-index → the whole
// server-side alert-generation bank (~1.1 MB of pattern/catalogue
// data that never belongs in a browser chunk) into the Training Lab
// bundle. The shape lives ONCE, here; investigation-report.ts
// re-exports it so the server route keeps its single import path.
// ============================================================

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
