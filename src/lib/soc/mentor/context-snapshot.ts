// ============================================================
// BlueTeamDeck SOC Simulator — v161 SIMULATOR CONTEXT SNAPSHOT (V4 §7A).
//
// The bounded context the mentor gets per turn — a COMPACT,
// structured snapshot of what the learner is actually looking at:
//   • active route + module id
//   • selected alert / incident / email / file metadata
//   • teaching mode + difficulty level + investigation step
//   • severity + status + key indicators
//   • a bounded selection of visible evidence (Top-N rows)
//   • latest SIEM query + result count
//   • open tab/panel + available UI guidance targets
//
// Bounded by design (the spec's "Never serialize entire log
// databases"): every array is capped, every string is sliced, and
// the builder takes its inputs as ARGUMENTS (the route collects
// them from the live store; tests construct them inline). Pure.
// ============================================================

import type { VoiceSettings } from '@/lib/soc/tutor-voice'

export type TeachingMode = 'guided' | 'hands-on'
export type Difficulty = 'beginner' | 'intermediate' | 'advanced'

export interface SnapshotAlert {
  id: string
  title: string
  severity: string
  status: string
  type?: string
  hostname?: string
  username?: string
  srcIP?: string
  dstIP?: string
  protocol?: string
  mitreId?: string
  /** bounded evidence lines the alert already shows */
  evidence?: string[]
}

export interface SnapshotEvidenceRow {
  source: string
  ts: string
  text: string
}

export interface SnapshotSelection {
  kind: 'alert' | 'incident' | 'email' | 'file' | 'intel' | 'hunt' | 'vuln' | 'none'
  id: string
  label: string
}

export interface SimulatorContextSnapshot {
  /** the app's view id ('triage' | 'mail' | …) */
  view: string
  /** the SOC module family (Detection & Response, Telemetry Bench…) */
  moduleGroup: string
  selection: SnapshotSelection
  alert?: SnapshotAlert
  mode: TeachingMode
  difficulty: Difficulty
  /** 1..10 — the methodology step the guided flow is on */
  investigationStep?: number
  /** Top-N visible evidence/log rows (already shown on screen) */
  evidence: SnapshotEvidenceRow[]
  /** the learner's last SIEM query + its result count */
  siem?: { query: string; resultCount: number }
  /** data-soc-guide anchors present in the mounted UI (module.element) */
  guideTargets: string[]
  /** compact voice settings slice (persona + locale only — no prefs dump) */
  voice: { persona: string; recognitionLang: string }
  /** ISO time — lets the model reason about "this hour" freshness */
  at: string
}

/* ---------------- bounds (all caps, all enforced here) ---------------- */

export const SNAPSHOT_MAX_EVIDENCE_ROWS = 12
export const SNAPSHOT_MAX_GUIDE_TARGETS = 24
export const SNAPSHOT_MAX_STR = 160

const cap = (s: unknown, n = SNAPSHOT_MAX_STR): string =>
  typeof s === 'string' ? s.slice(0, n) : ''

/** Build the snapshot. Unknown fields degrade to empty; arrays are
 *  capped; nothing from grading truth (groundTruth/why) is ever
 *  accepted — the caller passes the already-redacted projection. */
export function buildSnapshot(input: {
  view: string
  moduleGroup?: string
  selection?: Partial<SnapshotSelection>
  alert?: Partial<SnapshotAlert>
  mode?: TeachingMode
  difficulty?: Difficulty
  investigationStep?: number
  evidence?: Array<Partial<SnapshotEvidenceRow>>
  siem?: { query?: unknown; resultCount?: unknown }
  guideTargets?: string[]
  voice?: Partial<VoiceSettings>
}): SimulatorContextSnapshot {
  const evidence = (input.evidence ?? [])
    .slice(0, SNAPSHOT_MAX_EVIDENCE_ROWS)
    .map((r) => ({ source: cap(r.source, 40), ts: cap(r.ts, 40), text: cap(r.text, 220) }))
    .filter((r) => r.text)
  const guideTargets = (input.guideTargets ?? [])
    .slice(0, SNAPSHOT_MAX_GUIDE_TARGETS)
    .filter((t) => /^[a-z-]+\.[a-z0-9-]+$/.test(t))
  return {
    view: cap(input.view, 40) || 'home',
    moduleGroup: cap(input.moduleGroup, 60) || 'Operations',
    selection: {
      kind: (['alert', 'incident', 'email', 'file', 'intel', 'hunt', 'vuln', 'none'] as const).includes(
        (input.selection?.kind ?? 'none') as SnapshotSelection['kind'],
      ) ? (input.selection?.kind as SnapshotSelection['kind']) : 'none',
      id: cap(input.selection?.id, 80),
      label: cap(input.selection?.label, 140),
    },
    alert: input.alert ? {
      id: cap(input.alert.id, 80),
      title: cap(input.alert.title, 120),
      severity: cap(input.alert.severity, 24),
      status: cap(input.alert.status, 24),
      type: cap(input.alert.type, 40) || undefined,
      hostname: cap(input.alert.hostname, 60) || undefined,
      username: cap(input.alert.username, 60) || undefined,
      srcIP: cap(input.alert.srcIP, 40) || undefined,
      dstIP: cap(input.alert.dstIP, 40) || undefined,
      protocol: cap(input.alert.protocol, 24) || undefined,
      mitreId: cap(input.alert.mitreId, 24) || undefined,
      evidence: (input.alert.evidence ?? []).slice(0, 6).map((e) => cap(e, 200)).filter(Boolean),
    } : undefined,
    mode: input.mode === 'hands-on' ? 'hands-on' : 'guided',
    difficulty: (['beginner', 'intermediate', 'advanced'] as const).includes(input.difficulty as Difficulty)
      ? (input.difficulty as Difficulty) : 'beginner',
    investigationStep: typeof input.investigationStep === 'number' && input.investigationStep >= 1 && input.investigationStep <= 10
      ? Math.round(input.investigationStep) : undefined,
    evidence,
    siem: input.siem ? {
      query: cap(input.siem.query, 300),
      resultCount: typeof input.siem.resultCount === 'number' ? Math.max(0, Math.min(100000, input.siem.resultCount)) : 0,
    } : undefined,
    guideTargets,
    voice: {
      persona: cap(input.voice?.voice, 40) || 'kazi',
      recognitionLang: cap(input.voice?.recognitionLang, 12) || 'en-IN',
    },
    at: new Date().toISOString(),
  }
}

/** Serialize for the model: compact JSON with the DISPLAY channel in
 *  mind — this is what the route embeds in the prompt. Grading-safe
 *  by construction (only the fields above exist on the type). */
export function snapshotPrompt(s: SimulatorContextSnapshot): string {
  return JSON.stringify(s)
}
