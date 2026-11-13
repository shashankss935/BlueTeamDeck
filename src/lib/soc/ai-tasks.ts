// ============================================================
// CyberRange SOC — v41: the AI task registry.
//
// Every AI feature on the platform is ONE task here. A task is:
//   context  — built SERVER-SIDE from the live simulation state
//              (never trusted from the client; never leaks
//              grading verdicts — groundTruth/why/actions are
//              stripped exactly like the wire diet does)
//   prompt   — house-style system + user message
//   parse    — shape-validated JSON (or plain text) from the LLM
//   fallback — a deterministic rule-based answer used whenever
//              the LLM is unavailable, slow or off-spec, so the
//              UI feature ALWAYS renders something sane
//
// Task surfaces:
//   briefing          → Dashboard  (AI shift briefing)
//   quiz-coach        → Academy quiz "explain my mistakes"
//   study-plan        → Academy courses tab (AI study plan)
//   hunt-hypotheses   → Threat Hunt catalog (AI hypotheses)
//   incident-narrative→ Incident detail (AI case narrative)
//   vuln-brief        → Vulnerabilities overview (AI exec brief)
//   career-roadmap    → Career Progress (AI development coach)
//   nl-query          → SIEM Terminal (natural language → query)
//   copilot           → Global ⌘J copilot drawer (every view)
//
// v42 — "AI everywhere, phase 2" (the remaining high-value surfaces):
//   sigma-review      → Sigma Lab (AI detection-engineering coach)
//   mail-analyst      → Mail & Malware (AI email analyst, verdict-safe)
//   ioa-tuning        → IOA Detections (AI rule-pack tuner)
//   network-analyst   → Network Monitor (AI traffic analyst)
//   playbook-advisor  → Playbooks (AI SOAR coverage advisor)
//   coldcase-review   → Cold Cases (AI case consultant)
//   framework-tutor   → Frameworks (AI ATT&CK technique tutor)
//   home-guide        → Home (AI range instructor — "what now?")
//
// v47 — AI audit close-out (the still-manual surfaces):
//   handover-writer   → Dashboard shift handover (AI relief-shift note)
//   hunt-report       → Hunt archive (AI report debrief per closed hunt)
//   interview-coach   → Interview Room report (AI drill plan from score shape)
//   (quiz-coach reused on the Academy exam results screen — same contract)
// ============================================================

import { getFullState, getAlertById, redactAlert, type PlatformAlert, type Progress, type Metrics } from '@/lib/soc/store'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-tracks'
import { lessonKcKey, LESSON_KC_QUESTIONS, QUIZ_PASS_PCT } from '@/lib/soc/academy-quiz-types'
import { skillProfile, readiness, recommendNext, type SkillProfile } from '@/lib/soc/training/engine'
import type { LevelReadiness } from '@/lib/soc/training/types'
import { calibrationReport, readTechniqueLog } from '@/lib/soc/insights'
import { buildAfterActionReport } from '@/lib/soc/after-action'
import { levelFor } from '@/lib/soc/academy'
import { QUERY_LIMITS } from '@/lib/soc/shared/siem-query'
import { ATTACK_TECHNIQUES, type AttackTechnique } from '@/lib/soc/frameworks'
import { PLAYBOOKS } from '@/lib/soc/playbooks'
import { IOA_RULES } from '@/lib/soc/ioa'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import { db } from '@/lib/db'
import { aiJson, aiChat } from './ai'
import { buildGraphDigest, type GraphDigest } from '@/lib/soc/entity-graph-model'

export type AiTask =
  | 'briefing' | 'quiz-coach' | 'study-plan' | 'hunt-hypotheses'
  | 'incident-narrative' | 'vuln-brief' | 'career-roadmap'
  | 'nl-query' | 'copilot'
  | 'sigma-review' | 'mail-analyst' | 'ioa-tuning' | 'network-analyst'
  | 'playbook-advisor' | 'coldcase-review' | 'framework-tutor' | 'home-guide'
  | 'graph-correlator'
  | 'handover-writer' | 'hunt-report' | 'interview-coach'

export const AI_TASKS: AiTask[] = ['briefing', 'quiz-coach', 'study-plan', 'hunt-hypotheses', 'incident-narrative', 'vuln-brief', 'career-roadmap', 'nl-query', 'copilot', 'sigma-review', 'mail-analyst', 'ioa-tuning', 'network-analyst', 'playbook-advisor', 'coldcase-review', 'framework-tutor', 'home-guide', 'graph-correlator', 'handover-writer', 'hunt-report', 'interview-coach']

export interface TaskOutcome {
  ok: boolean
  source: 'ai' | 'fallback' | 'error'
  data: unknown
  /** seconds the client should wait before offering retry (quota cooling) */
  retryInSec?: number
  error?: string
}

/* ---------------- shared digest builders ---------------- */

/** SLA minutes per severity — mirrors the dashboard targets. */
const SLA_MIN: Record<string, number> = { Critical: 30, High: 240, Medium: 1440, Low: 2880, Info: 4320 }

function ageMin(a: PlatformAlert): number {
  return Math.max(0, Math.round((Date.now() - new Date(a.createdAt).getTime()) / 60_000))
}

/** One-line alert summary — ONLY non-verdict fields, safe for any prompt. */
function alertLine(a: PlatformAlert): string {
  const cls = a.classification ? `classified=${a.classification}` : 'unclassified'
  return `${a.id} [${a.severity}] ${a.title} — host ${a.hostname}, ${cls}, age ${ageMin(a)}m, MITRE ${a.mitreId}`
}

/** Compact ops picture for briefing + copilot(dashboard). */
export function buildOpsDigest(state: Awaited<ReturnType<typeof getFullState>>) {
  const open = state.alerts.filter((a) => a.status !== 'Resolved')
  const breached = open
    .filter((a) => ageMin(a) > (SLA_MIN[a.severity] ?? 1440))
    .sort((a, b) => ageMin(b) - ageMin(a))
  const m: Metrics = state.metrics
  return {
    openCount: open.length,
    bySeverity: m.bySeverity,
    accuracy: m.accuracy,
    mttdSec: m.mttdSec,
    breachedCount: breached.length,
    worst: breached[0] ? alertLine(breached[0]) : null,
    breachedTitles: breached.slice(0, 5).map((a) => `${a.severity[0]}· ${a.title}`),
    recent: state.alerts.slice(0, 6).map(alertLine),
    openIncidents: state.incidents.filter((i) => i.status !== 'Closed').length,
    incidents: state.incidents.slice(0, 3).map((i) => `${i.id} [${i.severity}] ${i.title} — ${i.status}, phase ${i.phaseIdx}/${i.phases.length}`),
    shift: state.shift.active ? 'active' : 'off',
    progress: {
      xp: state.progress.xp,
      triages: state.progress.totalTriages,
      correct: state.progress.correctTriages,
      escalations: state.progress.escalations,
      streak: state.progress.streak,
    },
  }
}

/** Verdict-safe alert digest for the copilot (triage view). Deliberately
 *  EXCLUDES groundTruth / why / actions — same contract as the triage
 *  AI mentor: teach HOW to decide, never spoil the graded decision. */
export function buildAlertDigest(a: PlatformAlert) {
  const ev = a.evidence as Record<string, unknown> | undefined
  const pick = <T,>(v: unknown, n: number): T[] => (Array.isArray(v) ? (v.slice(0, n) as T[]) : [])
  const r = redactAlert(a)
  return {
    id: r.id, type: r.type, source: r.source, severity: r.severity,
    title: r.title, description: r.description, category: r.category,
    detectionRule: r.detectionRule, srcIP: r.srcIP, dstIP: r.dstIP,
    hostname: r.hostname, username: r.username, networkZone: r.networkZone,
    assetRole: r.assetRole, status: r.status,
    classification: r.classification ?? null,
    mitre: `${r.mitreId} ${r.mitreName} — ${r.mitreTactic}`,
    rawLog: r.rawLog,
    enrichment: r.enrichment ?? null,
    counts: ev ? { logs: pick<unknown>(ev.logs, 10).length, events: pick<unknown>(ev.events, 10).length, timeline: pick<unknown>(ev.attackTimeline, 8).length } : null,
  }
}

/* ---------------- per-task context types ---------------- */

interface OpsCtx {
  ops: ReturnType<typeof buildOpsDigest>
  techniqueTouched: number
  techniqueTop: Array<{ id: string; n: number }>
  calibration: Awaited<ReturnType<typeof calibrationReport>>
}

async function opsCtx(): Promise<OpsCtx> {
  const state = await getFullState()
  const tech = await readTechniqueLog()
  const techniqueTop = Object.entries(tech)
    .map(([id, n]) => ({ id, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8)
  return {
    ops: buildOpsDigest(state),
    techniqueTouched: Object.keys(tech).length,
    techniqueTop,
    calibration: await calibrationReport(),
  }
}

/* ============================================================
   Task: briefing — Dashboard "AI shift briefing"
   ============================================================ */

export interface BriefingData {
  headline: string
  focus: string[]
  actions: Array<{ title: string; why: string }>
  watch: string
}

function briefingFallback(ctx: OpsCtx): BriefingData {
  const { ops } = ctx
  const crit = (ops.bySeverity.Critical ?? 0) + (ops.bySeverity.High ?? 0)
  const actions: Array<{ title: string; why: string }> = []
  if (ops.breachedCount > 0) actions.push({ title: `Clear ${ops.breachedCount} SLA-breach${ops.breachedCount > 1 ? 's' : ''} first`, why: ops.worst ? `Oldest: ${ops.worst}` : 'They have already blown their time-to-triage target.' })
  if (crit > 0) actions.push({ title: `Triage the ${crit} Critical/High alert${crit > 1 ? 's' : ''} in the queue`, why: 'These carry the highest risk and the fastest SLA clocks.' })
  if (ops.openIncidents > 0) actions.push({ title: `Advance ${ops.openIncidents} open incident${ops.openIncidents > 1 ? 's' : ''}`, why: 'Push the NIST phases forward — containment evidence decays first.' })
  if (actions.length === 0) actions.push({ title: 'Queue is clean — sharpen a skill', why: `No breaches and no critical backlog. Run a ${ctx.calibration.n && ctx.calibration.bias > 10 ? 'calibration drill — you trend overconfident' : 'Training Lab scenario targeted at your weakest skill'}.` })
  return {
    headline: `${ops.openCount} alert${ops.openCount === 1 ? '' : 's'} open (${crit} critical/high) · ${ops.breachedCount} SLA breach${ops.breachedCount === 1 ? '' : 'es'} · ${ops.openIncidents} open incident${ops.openIncidents === 1 ? '' : 's'} · accuracy ${ops.accuracy}%`,
    focus: [
      ops.breachedCount > 0 ? 'SLA pressure: work the breach list top-down' : 'No SLA breaches — good queue health',
      crit > 0 ? `Critical/High backlog: ${crit} waiting` : 'No critical backlog',
      ops.shift === 'active' ? 'Shift is live — keep the classification streak going' : 'Off shift — classify an alert to arm the shift window',
    ],
    actions: actions.slice(0, 3),
    watch: ops.worst ?? 'Nothing is aging out of SLA right now.',
  }
}

/* ============================================================
   Task: quiz-coach — Academy "explain my mistakes with AI"
   ============================================================ */

export interface QuizCoachPayload {
  items: Array<{ i: number; q: string; options?: string[]; picked: string; correct: string; explain?: string }>
}
export interface QuizCoachData {
  summary: string
  coaching: Array<{ i: number; diagnosis: string; remember: string }>
}

function isQuizCoachPayload(p: unknown): p is QuizCoachPayload {
  if (typeof p !== 'object' || p === null || !Array.isArray((p as QuizCoachPayload).items)) return false
  const items = (p as QuizCoachPayload).items
  return items.length > 0 && items.length <= 12 && items.every((it) => typeof it?.i === 'number' && typeof it?.q === 'string' && typeof it?.picked === 'string' && typeof it?.correct === 'string')
}

function quizCoachFallback(p: QuizCoachPayload): QuizCoachData {
  return {
    summary: `${p.items.length} question${p.items.length > 1 ? 's' : ''} missed — the official explanation for each is below (AI tutor offline).`,
    coaching: p.items.map((it) => ({
      i: it.i,
      diagnosis: it.explain?.trim() || `The correct answer is "${it.correct}". Review the lesson section this question comes from.`,
      remember: `Correct answer: ${it.correct}`,
    })),
  }
}

/* ============================================================
   Task: study-plan — Academy AI study plan
   ============================================================ */

export interface StudyPlanData {
  focus: string
  steps: Array<{ title: string; detail: string; track: string }>
  milestone: string
}

interface AcademyCtx {
  doneCount: number
  totalLessons: number
  scores: Record<string, number>
  weakest: Array<{ key: string; score: number }>
  nextTrack: string
  nextLesson: string
}

function academyCtx(progress: Progress): AcademyCtx {
  const totalLessons = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.length, 0)
  const scores = progress.quizScores ?? {}
  // v54: verified lessons only (checkpoint passed) — the AI briefs on the
  // career record, and "next" points at lessons that still owe a checkpoint
  const verified = (id: string): boolean =>
    (scores[lessonKcKey(id)] ?? 0) >= Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)
  const done = (progress.lessonsDone ?? []).filter(verified)
  const weakest = Object.entries(scores)
    .map(([key, score]) => ({ key, score }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 5)
  // next undone lesson: first track with an incomplete lesson
  let nextTrack = ACADEMY_TRACKS[0]?.code ?? 'SOC-100'
  let nextLesson = ACADEMY_TRACKS[0]?.lessons[0]?.title ?? ''
  for (const t of ACADEMY_TRACKS) {
    const undone = t.lessons.find((l) => !done.includes(l.id))
    if (undone) { nextTrack = `${t.code} — ${t.name}`; nextLesson = undone.title; break }
  }
  return { doneCount: done.length, totalLessons, scores, weakest, nextTrack, nextLesson }
}

function studyPlanFallback(progress: Progress, a: AcademyCtx): StudyPlanData {
  const low = a.weakest[0]
  return {
    focus: low
      ? `Your lowest quiz score is ${low.score}% on ${low.key} — that is where the review hours pay off most.`
      : `You have completed ${a.doneCount}/${a.totalLessons} lessons. Keep the streak: one lesson per session.`,
    steps: [
      { title: `Finish "${a.nextLesson}" (${a.nextTrack})`, detail: 'Read the lesson, pass the knowledge check at 70%+, then run its rewind quiz.', track: a.nextTrack },
      low
        ? { title: `Re-drill ${low.key} (scored ${low.score}%)`, detail: 'Re-read the failing section, then retake — best score is kept, so there is no downside.', track: a.nextTrack }
        : { title: 'Run a Training Lab scenario at your level', detail: 'Apply the lesson live: scenarios grade decisions server-side and target your weakest skills.', track: 'Training Lab' },
      { title: 'Sit a certification exam when its track is complete', detail: 'Exams are 100 questions, pass at 70%. They are the strongest signal of tier readiness.', track: 'Certification' },
    ],
    milestone: a.doneCount >= a.totalLessons ? 'All lessons complete — chase the remaining certification exams.' : `${a.doneCount}/${a.totalLessons} lessons done — next milestone is completing the ${a.nextTrack} track.`,
  }
}

/* ============================================================
   Task: hunt-hypotheses — Threat Hunt AI hypothesis generator
   ============================================================ */

export interface HuntHypothesisAi {
  title: string
  statement: string
  attackId?: string
  dataSources: string[]
  queryPlan: string[]
  baseline: string
}
export interface HuntHypothesesData { hypotheses: HuntHypothesisAi[] }

interface HuntCtx {
  typeCounts: Array<{ type: string; n: number }>
  mitreCounts: Array<{ id: string; n: number }>
  recentTitles: string[]
}

function huntCtx(state: Awaited<ReturnType<typeof getFullState>>): HuntCtx {
  const types = new Map<string, number>()
  const mitres = new Map<string, number>()
  for (const a of state.alerts) {
    types.set(a.type, (types.get(a.type) ?? 0) + 1)
    if (a.mitreId) mitres.set(a.mitreId, (mitres.get(a.mitreId) ?? 0) + 1)
  }
  const typeSorted = [...types.entries()].map(([type, n]) => ({ type, n })).sort((a, b) => b.n - a.n).slice(0, 8)
  const mitreSorted = [...mitres.entries()].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n).slice(0, 8)
  return {
    typeCounts: typeSorted,
    mitreCounts: mitreSorted,
    recentTitles: state.alerts.slice(0, 10).map((a) => `${a.severity[0]}· ${a.title}`),
  }
}

function huntHypothesesFallback(_ctx: HuntCtx): HuntHypothesesData {
  return {
    hypotheses: [
      {
        title: 'C2 beaconing hiding in allowed traffic',
        statement: 'Malware inside the perimeter beacons out over ports/protocols the firewall already allows (443, DNS), producing low-and-slow periodic connections that never trip signature alerts.',
        attackId: 'T1071',
        dataSources: ['NDR flow logs', 'DNS resolver logs', 'Proxy logs'],
        queryPlan: ['Pull outbound flows per host per hour', 'Flag hosts with regular-interval connections to rare destinations', 'Score by interval regularity + destination novelty'],
        baseline: 'Typical host talks to <20 external destinations/hour with irregular timing.',
      },
      {
        title: 'Dormant-account revival',
        statement: 'An account unused for 30+ days suddenly authenticates — often a leftover service or contractor account repurposed for persistence.',
        attackId: 'T1078',
        dataSources: ['IAM login events', 'EDR process telemetry'],
        queryPlan: ['List accounts with no authentications in 30 days', 'Join against the last 24h of successful logons', 'Triage revivals by source host and subsequent activity'],
        baseline: 'Dormant accounts stay dormant; revivals are near-zero per week.',
      },
      {
        title: 'Living-off-the-ground binaries',
        statement: 'LOLBIN execution (powershell -enc, rundll32 from user paths, certutil downloads) gives attackers fileless execution that evades malware signatures.',
        attackId: 'T1059',
        dataSources: ['EDR process tree', 'Windows event logs'],
        queryPlan: ['Collect process creations with suspicious parent-child pairs', 'Flag encoded command lines and scripts from temp/user paths', 'Correlate with network activity within 60s of execution'],
        baseline: 'Administrative powershell is rare, scheduled, and originates from management hosts only.',
      },
    ],
  }
}

/* ============================================================
   Task: incident-narrative — AI case narrative writer
   ============================================================ */

export interface IncidentNarrativeData {
  summary: string
  timeline: string
  impact: string
  containment: string
  recommendations: string[]
}

interface IncidentDigest {
  incident: {
    id: string; title: string; severity: string; status: string
    phaseIdx: number; phasesTotal: number; phaseNames: string[]
    createdAt: string; closedAt?: string
    lessons?: string
    timeline: Array<{ at: string; by: string; text: string }>
  }
  alerts: Array<{ id: string; line: string; classification: string | null; contained?: boolean }>
  alertCount: number
  tactics: string[]
  categories: string[]
}

function incidentDigest(state: Awaited<ReturnType<typeof getFullState>>, incidentId: string): IncidentDigest | null {
  const inc = state.incidents.find((i) => i.id === incidentId)
  if (!inc) return null
  const related = state.alerts.filter((a) => inc.relatedAlerts.includes(a.id))
  const tactics = [...new Set(related.map((a) => a.mitreTactic).filter(Boolean))].slice(0, 6)
  const categories = [...new Set(related.map((a) => a.type))].slice(0, 6)
  return {
    incident: {
      id: inc.id, title: inc.title, severity: inc.severity, status: inc.status,
      phaseIdx: inc.phaseIdx, phasesTotal: inc.phases.length,
      phaseNames: inc.phases.map((p) => p.name),
      createdAt: inc.createdAt, closedAt: inc.closedAt,
      lessons: inc.lessons || undefined,
      timeline: inc.timeline.slice(0, 12).map((t) => ({ at: t.at, by: t.by, text: t.text })),
    },
    alerts: related.map((a) => ({ id: a.id, line: alertLine(a), classification: a.classification ?? null })),
    alertCount: related.length,
    tactics,
    categories,
  }
}

function incidentNarrativeFallback(d: IncidentDigest): IncidentNarrativeData {
  const inc = d.incident
  const t0 = inc.timeline[0]
  return {
    summary: `${inc.title} is a ${inc.severity} incident (${inc.status}) correlated from ${d.alertCount} alert${d.alertCount === 1 ? '' : 's'} across ${d.tactics.length ? `tactics ${d.tactics.join(', ')}` : 'the kill chain'}. Response has completed ${inc.phaseIdx}/${inc.phasesTotal} NIST phases${inc.phaseNames.length ? ` (${inc.phaseNames.slice(0, inc.phaseIdx).join(' → ')})` : ''}.`,
    timeline: t0
      ? inc.timeline.map((t) => `${t.at} — ${t.by}: ${t.text}`).join(' | ')
      : 'No timeline entries recorded yet — work the Alerts tab and log each pivot.',
    impact: `${d.alertCount} related alert${d.alertCount === 1 ? '' : 's'} across hosts ${[...new Set(d.alerts.map((a) => a.line.split('host ')[1]?.split(',')[0]))].filter(Boolean).slice(0, 4).join(', ') || 'unknown'}. ${d.categories.length ? `Technique families involved: ${d.categories.join(', ')}.` : ''}`,
    containment: inc.phaseIdx >= 3 ? 'Containment steps have been worked — verify scope before closing.' : 'Containment is pending — work the phase checklist top-down and record evidence for each step.',
    recommendations: [
      'Record lessons learned before closing — they feed the after-action report.',
      'Re-check scope: every related alert should be classified before the incident closes.',
      'Export the closure report (Markdown) and attach it to the case record.',
    ],
  }
}

/* ---- v41.1: shift-level narrative mode ({ aar: true }) for the AAR view ---- */

function aarDigest(state: Awaited<ReturnType<typeof getFullState>>) {
  const report = buildAfterActionReport({
    alerts: state.alerts, incidents: state.incidents, progress: state.progress,
    shift: state.shift, metrics: state.metrics, rankName: levelFor(state.progress.xp).name,
  })
  return {
    rank: report.analystRank,
    headline: report.headline,
    byVerdict: report.byVerdict,
    bySeverity: report.bySeverity,
    shift: report.shift,
    score: { total: report.score.total, grade: report.score.grade, parts: report.score.parts.map((p) => ({ label: p.label, earned: p.earned, note: p.note })) },
    incidents: report.incidents.map((i) => ({ id: i.id, title: i.title, severity: i.severity, status: i.status, phasesDone: i.phasesDone, phasesTotal: i.phasesTotal })),
    coaching: report.coaching,
    lessonsLearned: report.lessonsLearned,
    topDispositions: report.dispositions.slice(0, 10).map((d) => ({ title: d.title, severity: d.severity, verdict: d.verdict, seconds: d.secondsToClassify })),
    achievements: report.achievements.map((a) => a.title),
  }
}

function aarNarrativeFallback(d: ReturnType<typeof aarDigest>): IncidentNarrativeData {
  const h = d.headline
  const worst = d.topDispositions.find((x) => x.verdict === 'incorrect')
  return {
    summary: `The analyst (${d.rank}) faced ${h.alertsInWindow} alerts, triaged ${h.triaged} at ${h.accuracy}% accuracy, escalated ${h.escalations} and moved ${h.incidentsOpened} incident(s) — closing ${h.incidentsClosed}. Shift score ${d.score.total}/100 (grade ${d.score.grade}).`,
    timeline: `${d.shift.triagedDuringShift} classifications were worked ${d.shift.active ? 'during the live shift' : 'across the shift window'}${d.shift.durationMin != null ? ` over ${d.shift.durationMin} minutes` : ''}${worst ? `. The notable miss was "${worst.title}" (${worst.severity})` : ''}, with ${d.byVerdict.undecidedTruePositive > 0 ? `${d.byVerdict.undecidedTruePositive} undecided alert(s) later confirmed as REAL attacks — the sharpest lesson of the window` : 'no silent true positives left undecided — clean queue discipline'}.`,
    impact: `${d.byVerdict.tp} true-positive case(s) worked to ground; containment evidence and investigation scores are recorded per alert in the disposition table. ${d.incidents.length ? `${d.incidents.length} incident lifecycle(s) advanced through the NIST phases.` : 'No incident lifecycles were opened in this window.'}`,
    containment: d.shift.active ? 'The shift is still live — containment work continues; re-run the report at shift end for the final record.' : 'The window is closed; unresolved alerts remain queued for the next shift with their SLA clocks intact.',
    recommendations: (
      d.coaching.filter((c) => c.tone === 'improve').map((c) => c.text).slice(0, 3)
      .concat(['Log pre-disposition confidence on every classification — calibration compounds into better judgment.'])
    ).slice(0, 4),
  }
}

/* ============================================================
   Task: vuln-brief — AI executive brief
   ============================================================ */

export interface VulnBriefData {
  headline: string
  topRisks: Array<{ name: string; why: string }>
  patchOrder: string[]
  boardNote: string
}

interface VulnCtx {
  metrics: {
    total: number; openCount: number
    bySeverity: Record<string, number>
    kevOpen: number; slaBreached: number
    riskAcceptedActive: number; mttrDays: number | null; coveragePct: number
  }
  top: Array<{ cve?: string; cvss: number; vpr: number; kev?: boolean; epss?: number; slaBreached: boolean; dueInDays: number; hostname: string; zone: string; internetFacing: boolean }>
}

function vulnCtx(state: Awaited<ReturnType<typeof getFullState>>): VulnCtx {
  const m = state.vm.metrics
  const open = state.vm.findings
    .filter((f) => f.status !== 'Fixed' && f.status !== 'False-Positive')
    .sort((a, b) => Number(b.kev ?? false) - Number(a.kev ?? false) || b.vpr - a.vpr)
    .slice(0, 8)
  return {
    metrics: {
      total: m.total, openCount: m.openCount, bySeverity: m.bySeverity as unknown as Record<string, number>,
      kevOpen: m.kevOpen, slaBreached: m.slaBreached,
      riskAcceptedActive: m.riskAcceptedActive, mttrDays: m.mttrDays, coveragePct: m.coveragePct,
    },
    top: open.map((f) => ({
      cve: f.cve, cvss: f.cvss, vpr: f.vpr, kev: f.kev ?? false, epss: f.epss,
      slaBreached: (f.dueInDays ?? 0) < 0, dueInDays: f.dueInDays ?? 0,
      hostname: f.hostname, zone: f.zone, internetFacing: f.internetFacing ?? false,
    })),
  }
}

function vulnBriefFallback(c: VulnCtx): VulnBriefData {
  const m = c.metrics
  const topRisks = c.top.slice(0, 3).map((f) => ({
    name: f.cve ?? `finding on ${f.hostname}`,
    why: [
      f.kev ? 'actively exploited in the wild (KEV)' : null,
      `CVSS ${f.cvss.toFixed(1)}/VPR ${f.vpr.toFixed(1)}`,
      f.internetFacing ? 'internet-facing' : null,
      f.slaBreached ? `SLA breached by ${Math.abs(f.dueInDays)} days` : `due in ${f.dueInDays} days`,
      `on ${f.hostname} (${f.zone})`,
    ].filter(Boolean).join(' · '),
  }))
  return {
    headline: `${m.openCount} open findings — ${m.kevOpen} on the KEV list, ${m.slaBreached} past SLA, ${m.bySeverity.Critical ?? 0} critical. Scan coverage ${m.coveragePct}%.`,
    topRisks: topRisks.length ? topRisks : [{ name: 'no high-risk exposure', why: 'No KEV or high-VPR findings are open right now.' }],
    patchOrder: c.top.slice(0, 5).map((f) => `${f.cve ?? 'finding'} → ${f.hostname}${f.kev ? ' (KEV — emergency change)' : ''}`),
    boardNote: `Remediation is ${m.slaBreached === 0 ? 'within SLA across the estate' : `${m.slaBreached} finding${m.slaBreached === 1 ? '' : 's'} past SLA — escalation recommended`}. Mean time to remediate ${m.mttrDays == null ? 'n/a' : `${m.mttrDays} days`}; ${m.riskAcceptedActive} finding${m.riskAcceptedActive === 1 ? '' : 's'} under active risk acceptance.`,
  }
}

/* ============================================================
   Task: career-roadmap — AI development coach
   ============================================================ */

export interface CareerRoadmapData {
  summary: string
  strengths: string[]
  next30: Array<{ title: string; why: string; target?: string }>
  risks: string[]
}

interface CareerCtx {
  xp: number
  accuracy: number
  triages: number
  escalations: number
  streak: number
  certsDone: number
  skills: SkillProfile
  readiness: LevelReadiness[]
  recommendations: Array<{ title: string; why: string }>
  calibration: Awaited<ReturnType<typeof calibrationReport>>
  techniqueTouched: number
  techniqueTotal: number
}

async function careerCtx(): Promise<CareerCtx> {
  const state = await getFullState()
  const [skills, ready, recs, cal] = await Promise.all([
    skillProfile(), readiness(), recommendNext(), calibrationReport(),
  ])
  const tech = await readTechniqueLog()
  const p = state.progress
  const certsDone = Object.entries(p.quizScores ?? {}).filter(([k, v]) => k.startsWith('exam') && v >= 70).length
  return {
    xp: p.xp, accuracy: state.metrics.accuracy, triages: p.totalTriages, escalations: p.escalations,
    streak: p.streak, certsDone,
    skills, readiness: ready, recommendations: recs.map((r) => ({ title: r.label, why: r.reason })),
    calibration: cal,
    techniqueTouched: Object.keys(tech).length,
    techniqueTotal: 69,
  }
}

function careerRoadmapFallback(c: CareerCtx): CareerRoadmapData {
  const skillRows = Object.entries(c.skills.skills).map(([name, s]) => ({ name, pct: Math.round(((s?.got ?? 0) / Math.max(1, s?.max ?? 1)) * 100) })).sort((a, b) => a.pct - b.pct)
  const weakest = skillRows[0]
  const strongest = skillRows[skillRows.length - 1]
  const biasNote = c.calibration.n >= 3
    ? (c.calibration.bias > 10 ? `You run ${c.calibration.bias} points overconfident — state a lower confidence on unfamiliar categories.`
      : c.calibration.bias < -10 ? `You run ${Math.abs(c.calibration.bias)} points underconfident — your instincts are better than your scores; commit harder.`
      : 'Your stated confidence tracks your real accuracy — calibrated judgment is a senior trait.')
    : 'Log confidence on classifications to unlock calibration coaching.'
  const base: Array<{ title: string; why: string; target?: string }> = c.recommendations.length
    ? c.recommendations.map((r) => ({ title: r.title, why: r.why }))
    : [{ title: 'Run your first Training Lab scenario', why: 'Server-graded decisions build the skill profile everything else personalizes from.' }]
  const extras: Array<{ title: string; why: string; target?: string }> = []
  if (weakest) extras.push({ title: `Drill ${weakest.name} scenarios`, why: `At ${weakest.pct}% it is your lowest skill — 3-4 scenarios move it fastest.`, target: 'training' })
  if (c.techniqueTouched < 25) extras.push({ title: 'Widen ATT&CK coverage', why: `Only ${c.techniqueTouched} of 69 techniques worked — run the gap drills on your Career heatmap.`, target: 'career' })
  const risks: string[] = []
  if (c.accuracy < 70 && c.triages >= 5) risks.push('Accuracy under 70% — slow down on classification; use the AI mentor tab before deciding.')
  if (c.calibration.bias > 10) risks.push('Overconfidence trend — calibration drills recommended.')
  if (c.triages < 5) risks.push('Low triage volume — accuracy numbers are not yet meaningful.')
  return {
    summary: `${c.triages} triages at ${c.accuracy}% accuracy, ${c.escalations} escalations, ${c.certsDone} certification${c.certsDone === 1 ? '' : 's'} passed, ${c.techniqueTouched}/${c.techniqueTotal} ATT&CK techniques worked. ${weakest ? `Weakest skill: ${weakest.name} (${weakest.pct}%).` : 'No scenario history yet — the Training Lab is where tier readiness is built.'}`,
    strengths: [strongest ? `${strongest.name} at ${strongest.pct}%` : 'Fresh analyst — every skill is open ground', c.streak > 0 ? `${c.streak}-day streak` : 'consistency starts with one session', biasNote],
    next30: base.concat(extras).slice(0, 4),
    risks,
  }
}

/* ============================================================
   v42 tasks — AI everywhere, phase 2
   Sigma Lab · Mail & Malware · IOA Detections · Network
   Monitor · Playbooks · Cold Cases · Frameworks · Home
   ============================================================ */

/* ---------------- Task: sigma-review — Sigma Lab coach ---------------- */

export interface SigmaReviewPayload {
  scenario: string
  brief: string
  goal: string
  mustFire: string[]
  mustSilence: string[]
  yaml: string
  fired: string[]
  silent: string[]
  parseErrors?: string[]
}

export interface SigmaReviewData {
  read: string
  gaps: string[]
  next: string
  concepts: string[]
}

function isSigmaReviewPayload(p: unknown): p is SigmaReviewPayload {
  if (typeof p !== 'object' || p === null) return false
  const s = p as SigmaReviewPayload
  return typeof s.scenario === 'string' && s.scenario.trim().length > 0
    && typeof s.yaml === 'string' && s.yaml.length > 0 && s.yaml.length <= 6000
    && Array.isArray(s.fired) && Array.isArray(s.silent)
}

/** Deterministic rule coach: compares the last run against the exercise
 *  goal and names the gap WITHOUT writing the solution rule. */
function sigmaReviewFallback(p: SigmaReviewPayload): SigmaReviewData {
  const missed = (Array.isArray(p.mustFire) ? p.mustFire : []).filter((id) => !p.fired.includes(id))
  const falseHits = (Array.isArray(p.mustSilence) ? p.mustSilence : []).filter((id) => p.fired.includes(id))
  const gaps: string[] = []
  const concepts: string[] = []
  if (p.parseErrors?.length) {
    gaps.push(`The YAML does not parse yet: ${p.parseErrors[0]} — fix the structure before tuning logic.`)
    concepts.push('Sigma structure: title → logsource → detection (selections + condition)')
  }
  if (falseHits.length) {
    gaps.push(`The rule fires on benign row${falseHits.length > 1 ? 's' : ''} ${falseHits.join(', ')} — compare that row's field values against a row it should catch: the discriminator is a FIELD they do not share, not a lower threshold.`)
    concepts.push('fields are AND (tighten); value lists are OR (widen)')
  }
  if (missed.length) {
    gaps.push(`The rule stays silent on malicious row${missed.length > 1 ? 's' : ''} ${missed.join(', ')} — the selection is too narrow: does every field in it actually appear (same value shape) on those rows?`)
    concepts.push('Modifiers: |contains / |startswith / |endswith / |re')
  }
  if (!gaps.length) {
    gaps.push('The run passes — now harden it: would the rule survive the attacker changing one value (a different parent binary, a different domain)? Match the behavior, not the exact string.')
    concepts.push('falsepositives: documents the known benign — the rule should exclude it structurally')
  }
  return {
    read: `Your rule currently fires on ${p.fired.length ? p.fired.join(', ') : 'nothing'} and stays silent on ${p.silent.length ? p.silent.join(', ') : 'everything'}. Goal: ${p.goal}`,
    gaps: gaps.slice(0, 3),
    next: p.parseErrors?.length
      ? 'Fix the parse error first, then Validate & run to get a baseline.'
      : falseHits.length
        ? 'Add a second selection for the discriminator and require both in the condition (selection and discriminator).'
        : missed.length
          ? 'Loosen the over-specific field — try a modifier instead of an exact match.'
          : 'Pass achieved — try the next scenario, or tighten the rule against one-value evasion.',
    concepts: concepts.slice(0, 3),
  }
}

/* ---------------- Task: mail-analyst — Mail & Malware ---------------- */

export interface MailAnalystData {
  read: string
  authStory: string
  indicators: Array<{ what: string; why: string }>
  nextSteps: string[]
}

/** Verdict-safe email digest — same discipline as buildAlertDigest:
 *  grading fields (groundTruth/why/actions) never enter the prompt.
 *  Sandbox verdicts and URL reputation ARE analyst-visible evidence
 *  (the Mail view renders them), so they are safe to include. */
export function buildMailDigest(a: PlatformAlert) {
  const ev = a.evidence as Record<string, unknown> | undefined
  const email = (ev?.email ?? {}) as Record<string, unknown>
  const endpoint = (ev?.endpoint ?? null) as Record<string, unknown> | null
  const pick = <T,>(v: unknown, n: number): T[] => (Array.isArray(v) ? (v.slice(0, n) as T[]) : [])
  return {
    alert: buildAlertDigest(a),
    email: {
      from: str(email.from, 120), replyTo: str(email.replyTo, 120), subject: str(email.subject, 160),
      recipients: pick<string>(email.recipients, 6),
      spf: str(email.spf, 40), dkim: str(email.dkim, 40), dmarc: str(email.dmarc, 40),
      deliveryStatus: str(email.deliveryStatus, 60),
      attachments: pick<Record<string, unknown>>(email.attachments, 6).map((x) => ({
        name: str(x.name, 60), type: str(x.type, 40), size: str(x.size, 20), sandboxVerdict: str(x.sandboxVerdict, 60),
      })),
      urls: pick<Record<string, unknown>>(email.urls, 8).map((x) => ({ url: str(x.url, 120), verdict: str(x.verdict, 40) })),
    },
    detonation: endpoint
      ? {
          deviceId: str(endpoint.deviceId, 40), os: str(endpoint.os, 40), sandboxVerdict: str(endpoint.sandboxVerdict, 60),
          processes: pick<Record<string, unknown>>(endpoint.processTree, 8).map((x) => ({ name: str(x.name, 40), cmd: str(x.cmd, 120), verdict: str(x.verdict, 40) })),
        }
      : null,
  }
}

function mailAnalystFallback(d: ReturnType<typeof buildMailDigest>): MailAnalystData {
  const e = d.email
  const bad = (v: string) => /fail|none|softfail/i.test(v)
  const authBits: string[] = []
  const indicators: Array<{ what: string; why: string }> = []
  if (bad(e.spf)) authBits.push(`SPF ${e.spf}`)
  if (bad(e.dkim)) authBits.push(`DKIM ${e.dkim}`)
  if (bad(e.dmarc)) authBits.push(`DMARC ${e.dmarc}`)
  if (authBits.length) indicators.push({ what: `Authentication failure: ${authBits.join(' · ')}`, why: 'The sending domain did not authorize this message — spoofing is on the table. Check whether the sender domain is a lookalike of a real one.' })
  const badAtt = e.attachments.filter((x) => /malicious|ransom|crypto|phish|credential|c2/i.test(x.sandboxVerdict))
  if (badAtt.length) indicators.push({ what: `Attachment detonated malicious: ${badAtt.map((x) => x.name).join(', ')}`, why: 'The sandbox observed malicious behavior — treat the message as weaponized regardless of the sender story.' })
  const badUrls = e.urls.filter((x) => /malicious|phish|credential/i.test(x.verdict))
  if (badUrls.length) indicators.push({ what: `URL flagged: ${badUrls.slice(0, 3).map((x) => x.url).join(' · ')}`, why: 'Reputation verdicts on links are strong triage signals — check the domain against the registered sender.' })
  if (e.replyTo && e.from && e.replyTo.toLowerCase() !== e.from.toLowerCase()) indicators.push({ what: `Reply-To differs from From (${e.replyTo} vs ${e.from})`, why: 'Classic reply-chain setup — replies would go to the attacker, not the displayed sender.' })
  if (d.detonation?.sandboxVerdict && /malicious/i.test(d.detonation.sandboxVerdict)) indicators.push({ what: `Endpoint detonation: ${d.detonation.sandboxVerdict}`, why: 'The payload executed on an endpoint — pivot to the host and check persistence and C2.' })
  if (!indicators.length) indicators.push({ what: 'No hard indicators in the visible evidence', why: 'Decide from context: sender/recipient relationship, thread plausibility, and what the raw headers say about the path.' })
  return {
    read: `"${e.subject}" from ${e.from}${e.recipients.length ? ` to ${e.recipients.join(', ')}` : ''} — delivery ${e.deliveryStatus || 'delivered'}.`,
    authStory: authBits.length
      ? `The message FAILED the internet-level authentication checks (${authBits.join(', ')}) — the sending infrastructure is not authorized by the domain in the From header.`
      : 'Authentication passes — the message came from infrastructure the domain authorizes. That does not clear it (compromised accounts send authenticated phishing too), but spoofing is less likely.',
    indicators: indicators.slice(0, 4),
    nextSteps: [
      'Open the raw headers (RFC 5322) and read the Received chain — who actually connected (IP/ASN) vs who the From claims.',
      'Pivot every URL and attachment hash into the Threat Intel view.',
      'Check campaign peers — the same chain hitting multiple recipients changes the disposition math.',
      'Decide the disposition (report phish / release / quarantine) and record WHY in the triage notes.',
    ],
  }
}

/* ---------------- Task: ioa-tuning — IOA rule pack ---------------- */

export interface IoaTuningPayload {
  modes: Record<string, unknown>
  telemetry: Array<{ id: string; fires: number; fires24h: number; confirmRate: number | null }>
  openMatches: Array<{ id: string; entity: string; severity: string }>
}

export interface IoaTuningData {
  headline: string
  tune: Array<{ rule: string; change: 'quiet' | 'balanced' | 'aggressive' | 'keep'; why: string }>
  coverage: string
  watch: string
}

function isIoaTuningPayload(p: unknown): p is IoaTuningPayload {
  if (typeof p !== 'object' || p === null) return false
  const s = p as IoaTuningPayload
  return typeof s.modes === 'object' && s.modes !== null && Array.isArray(s.telemetry)
}

function ioaRuleName(id: string): string {
  return IOA_RULES.find((r) => r.id === id)?.name ?? id
}

function ioaTuningFallback(p: IoaTuningPayload): IoaTuningData {
  const tune: IoaTuningData['tune'] = []
  for (const t of p.telemetry.slice(0, 20)) {
    if (t.fires >= 3 && t.confirmRate != null && t.confirmRate < 0.34) {
      tune.push({ rule: ioaRuleName(t.id), change: 'quiet', why: `${t.fires} fires but only ${Math.round(t.confirmRate * 100)}% confirmed — the thresholds are looser than your standard. Quiet mode raises the floor.` })
    } else if (t.fires === 0) {
      const r = IOA_RULES.find((x) => x.id === t.id)
      tune.push({ rule: ioaRuleName(t.id), change: r?.severity === 'Critical' ? 'aggressive' : 'keep', why: r?.severity === 'Critical' ? 'No fires yet on a Critical-severity behavior — aggressive mode widens the window so the first sighting is not missed.' : 'No fires and no noise — leave it as it is.' })
    } else if (t.confirmRate == null) {
      tune.push({ rule: ioaRuleName(t.id), change: 'keep', why: `${t.fires} fire${t.fires === 1 ? '' : 's'} still unjudged — verdict them (confirm/dismiss) before tuning; unjudged fires tune blind.` })
    }
  }
  const noisy = tune.filter((x) => x.change === 'quiet').length
  const seen = new Set(p.telemetry.map((t) => t.id))
  const hottest = p.telemetry.slice().sort((a, b) => b.fires24h - a.fires24h)[0]
  return {
    headline: `${p.openMatches.length} open correlation match${p.openMatches.length === 1 ? '' : 'es'} · ${noisy} rule${noisy === 1 ? '' : 's'} trending noisy${noisy ? ' — quiet-mode candidates' : ''} · ${p.telemetry.filter((t) => t.fires === 0).length} rule(s) never fired.`,
    tune: tune.slice(0, 4),
    coverage: `Pack in view: ${seen.size} of ${IOA_RULES.length} rules. Rules with zero lifetime fires are coverage, not waste — they are the tripwires you hope stay dark. Check the Threat Hunt view for techniques with NO rule coverage at all.`,
    watch: hottest && hottest.fires24h > 0
      ? `${ioaRuleName(hottest.id)} is the fastest-moving rule in the last 24h — watch its confirm rate.`
      : 'No rule fired in the last 24h — the floor is quiet.',
  }
}

/* ---------------- Task: network-analyst — Network Monitor ---------------- */

export interface NetworkDigestPayload {
  flows: number
  dns: number
  ids: number
  topTalkers: Array<{ ip: string; hits: number; denied: number; ports: string[] }>
  dnsHot: Array<{ qname: string; qtype: string; client: string; malicious?: boolean }>
  idsHits: Array<{ sigId: string; msg: string }>
  iocs: Array<{ value: string; kinds: string[] }>
  anomaly?: string
}

export interface NetworkAnalystData {
  headline: string
  findings: Array<{ title: string; detail: string; severity: 'high' | 'medium' | 'low' }>
  pivots: string[]
}

function isNetworkDigestPayload(p: unknown): p is NetworkDigestPayload {
  if (typeof p !== 'object' || p === null) return false
  const s = p as NetworkDigestPayload
  return typeof s.flows === 'number' && Array.isArray(s.topTalkers) && Array.isArray(s.idsHits)
}

function networkAnalystFallback(p: NetworkDigestPayload): NetworkAnalystData {
  const findings: NetworkAnalystData['findings'] = []
  const top = p.topTalkers[0]
  if (top && top.denied > 20) {
    findings.push({ title: `${top.ip} is hammering the perimeter`, detail: `${top.denied} denied connections across ports ${top.ports.slice(0, 4).join(', ') || 'multiple'} — this deny volume reads as scanning or brute force, not human browsing.`, severity: top.denied > 60 ? 'high' : 'medium' })
  }
  const mal = p.dnsHot.filter((q) => q.malicious)
  if (mal.length) {
    findings.push({ title: `${mal.length} DNS lookup${mal.length === 1 ? '' : 's'} matched threat-intel IOCs`, detail: `Domains: ${mal.slice(0, 3).map((q) => q.qname).join(', ')}${mal.length > 3 ? ` (+${mal.length - 3} more)` : ''}. A host resolving known-malicious infrastructure is the strongest pivot on this screen.`, severity: 'high' })
  }
  const brut = p.idsHits.filter((h) => /brut|password|auth/i.test(h.msg))
  if (brut.length) findings.push({ title: 'IDS sees credential attacks', detail: `${brut.length} signature hit${brut.length === 1 ? '' : 's'} matching authentication attack patterns (${brut[0]?.msg.slice(0, 60)}…) — join against IAM logs for the same source.`, severity: 'medium' })
  if (p.iocs.length) findings.push({ title: `${p.iocs.length} distinct IOC sighting${p.iocs.length === 1 ? '' : 's'}`, detail: `${p.iocs.slice(0, 4).map((i) => i.value).join(', ')} — pivot each into the Threat Intel view for feed context.`, severity: 'medium' })
  if (!findings.length) findings.push({ title: 'No single standout on the wire', detail: `${p.flows} flows and ${p.dns} DNS lookups parsed; the IDS log is quiet. Watch for NEW external destinations from internal servers — east-west rules catch what the perimeter never sees.`, severity: 'low' })
  return {
    headline: `${p.flows} flows · ${p.dns} DNS · ${p.ids} IDS hits · ${p.iocs.length} IOC sightings${p.anomaly ? ` · engine anomaly: ${p.anomaly}` : ''}`,
    findings: findings.slice(0, 4),
    pivots: [
      'Sort the flow table by DENY count — the top external source is usually the story.',
      'Cross-reference DNS qnames against the IOC index (flame icons flag them inline).',
      'Export the table (CSV) and join source IPs in the SIEM terminal: query src_ip=<ip> | stats count by type.',
    ],
  }
}

/* ---------------- Task: playbook-advisor — SOAR coverage ---------------- */

export interface PlaybookAdvisorData {
  headline: string
  covered: Array<{ alert: string; playbook: string }>
  gaps: Array<{ need: string; why: string }>
  improve: string[]
}

function playbookCtx(state: Awaited<ReturnType<typeof getFullState>>) {
  const open = state.alerts.filter((a) => a.status !== 'Resolved')
  const rows = open.map((a) => {
    // defensive: legacy/persisted alerts can predate the typed catalogue
    const type = typeof a.type === 'string' ? a.type.toLowerCase() : ''
    const title = typeof a.title === 'string' ? a.title.toLowerCase() : ''
    const matches = PLAYBOOKS.filter((pb) => {
      const wants = pb.appliesTo.map((w) => w.toLowerCase())
      return wants.some((w) => type.includes(w) || w.includes(type) || title.includes(w))
    }).map((pb) => pb.title)
    return { alert: a.title, type: a.type ?? '', severity: a.severity, playbooks: matches }
  })
  return {
    openCount: open.length,
    rows,
    matchedPairs: rows.filter((r) => r.playbooks.length > 0).flatMap((r) => r.playbooks.slice(0, 2).map((pb) => ({ alert: r.alert, playbook: pb }))),
    uncovered: rows.filter((r) => r.playbooks.length === 0),
  }
}

function playbookAdvisorFallback(ctx: ReturnType<typeof playbookCtx>): PlaybookAdvisorData {
  return {
    headline: `${ctx.openCount} open alert${ctx.openCount === 1 ? '' : 's'} · ${ctx.matchedPairs.length} covered by a playbook · ${ctx.uncovered.length} with NO matching playbook.`,
    covered: ctx.matchedPairs.slice(0, 4),
    gaps: ctx.uncovered.slice(0, 3).map((r) => ({
      need: r.alert,
      why: `Category ${r.type} — no playbook's appliesTo matches it. Either it belongs to an existing playbook's scope (amend the playbook) or it needs a new one.`,
    })),
    improve: [
      'Run a playbook against its matched alerts from the Playbooks view — run history is tracked per step.',
      'Amend playbooks where your real steps diverge from the canned ones (amendments are kept in the run).',
      'Check coverage BEFORE the queue grows — matched pairs deep-link straight into triage.',
    ],
  }
}

/* ---------------- Task: coldcase-review — Cold Case consultant ---------------- */

export interface ColdcaseReviewData {
  story: string
  leads: Array<{ lead: string; why: string }>
  lesson: string
  reopen: string
}

/** Verdict-safe cold-case digest. The UI already frames cold cases as
 *  real intrusions that outlasted the queue (public), but the grading
 *  fields (groundTruth/why/actions/triageGuide) still never enter the
 *  AI prompt — the consultant reconstructs from telemetry, not truth. */
export async function coldcaseDigest(id: string) {
  const row = await db.coldCase.findUnique({ where: { id } }).catch(() => null)
  if (!row) return null
  let snap: Record<string, unknown> = {}
  try { snap = JSON.parse(row.snapshot) as Record<string, unknown> } catch { snap = {} }
  const { groundTruth, why, actions, triageGuide, ...rest } = snap as Record<string, unknown> & { groundTruth?: unknown; why?: unknown; actions?: unknown; triageGuide?: unknown }
  void groundTruth; void why; void actions; void triageGuide
  return {
    id: row.id, title: row.title, severity: row.severity, category: row.category, reason: row.reason,
    status: row.status, sealedAt: row.sealedAt.toISOString(),
    ageDays: Math.max(0, Math.round((Date.now() - row.sealedAt.getTime()) / 86_400_000)),
    snapshot: rest,
  }
}

function coldcaseReviewFallback(d: NonNullable<Awaited<ReturnType<typeof coldcaseDigest>>>): ColdcaseReviewData {
  const a = d.snapshot as { type?: string; mitreName?: string; mitreTactic?: string; description?: string }
  return {
    story: `${d.title} (${d.severity}, ${d.category}) is an intrusion that outlasted the queue — sealed ${d.ageDays} day${d.ageDays === 1 ? '' : 's'} ago${a.mitreName ? ` carrying ${a.mitreTactic ? `${a.mitreTactic} / ` : ''}${a.mitreName}` : ''}. The full detection payload survived in the snapshot: everything the original analyst could see is still there.`,
    leads: [
      { lead: 'Re-read the raw log line', why: 'The snapshot keeps the original detection context — timestamps, host, and the exact field values the rule fired on.' },
      { lead: 'Work the evidence tabs', why: 'Endpoint/network/email evidence from the original alert is preserved — rebuild the timeline before deciding anything.' },
      { lead: 'Use the retro intel hit on reopen', why: 'The reopened copy re-enters the live queue with a feed verdict on the IOC — third-party attribution the original analyst never had.' },
    ],
    lesson: 'Cold cases are the cost of slow triage: SLA clocks are not paperwork, they are the difference between an alert and an incident.',
    reopen: 'Reopen the case to inherit it as a fresh alert with the new intel hit, then work it through Alert Triage like any live detection.',
  }
}

/* ---------------- Task: framework-tutor — ATT&CK technique tutor ---------------- */

export interface FrameworkTutorData {
  plain: string
  onShift: { l1: string; l2: string; l3: string }
  detect: string[]
  here: string
}

/** Platform templates exercising a technique (same index the Frameworks
 *  view builds client-side — groundTruth labels are public there). */
function templateRefsFor(mitreId: string): Array<{ key: string; title: string; severity: string }> {
  const out: Array<{ key: string; title: string; severity: string }> = []
  for (const t of ALERT_TEMPLATES) {
    const g = t.gen()
    if (g.mitreId === mitreId || g.mitreId.split('.')[0] === mitreId) out.push({ key: t.key, title: g.title, severity: g.severity })
  }
  return out.slice(0, 6)
}

function frameworkTutorFallback(tech: AttackTechnique, templates: Array<{ key: string; title: string; severity: string }>): FrameworkTutorData {
  return {
    plain: `${tech.name} (${tech.id}, ${tech.tactic}): ${tech.what}`,
    onShift: {
      l1: `Recognize the tag: an alert carrying ${tech.id} means the behavior is ${tech.tactic.toLowerCase()} — answer that tactic's question instead of memorizing the technique name.`,
      l2: `Correlate: place it in the stage progression, scope every host/user showing it, and separate observed from inferred.`,
      l3: `Engineer the detection: ${tech.lookalikes[0] ? `beware the benign lookalike — ${tech.lookalikes[0]}` : 'write and tune the rule'} — the lookalike staying quiet is the quality bar.`,
    },
    detect: tech.detection.slice(0, 3),
    here: templates.length
      ? `Live in this platform: ${templates.slice(0, 3).map((t) => `${t.title} (${t.severity})`).join(' · ')} — train them from the ATT&CK tab.`
      : 'No alert template currently exercises this technique — it is in the library for theory.',
  }
}

/* ---------------- Task: home-guide — AI range instructor ---------------- */

export interface HomeGuideData {
  now: string
  nowWhy: string
  path: Array<{ step: string; where: string }>
  tip: string
}

async function homeGuideContext() {
  const state = await getFullState()
  const [ready, recs] = await Promise.all([readiness(), recommendNext()])
  const academy = academyCtx(state.progress)
  const openCrit = state.alerts.filter((a) => a.severity === 'Critical' && a.status !== 'Resolved').length
  const coldCount = await db.coldCase.count({ where: { status: 'cold' } }).catch(() => 0)
  return { state, ready, recs, academy, openCrit, coldCount }
}

function homeGuideFallback(ctx: Awaited<ReturnType<typeof homeGuideContext>>): HomeGuideData {
  const { state, academy, openCrit, coldCount, recs } = ctx
  const firstTime = state.progress.totalTriages === 0 && academy.doneCount === 0
  if (firstTime) {
    return {
      now: 'Take the 2-minute onboarding tour, then triage your first alert',
      nowWhy: 'The tour wires the floor into your head — and the first classification is what every later stat builds on.',
      path: [
        { step: 'Onboarding tour (2 min)', where: 'home' },
        { step: 'Triage one alert end-to-end with the AI mentor tab open', where: 'triage' },
        { step: `First lesson: ${academy.nextLesson}`, where: 'academy' },
      ],
      tip: 'The AI mentor never gives the verdict — it teaches the path. That is deliberate: the judgment call is the skill.',
    }
  }
  if (openCrit > 0) {
    return {
      now: `Work the ${openCrit} critical alert${openCrit === 1 ? '' : 's'} in the queue`,
      nowWhy: 'Critical SLA is 30 minutes — the fastest XP and the sharpest risk on the floor right now.',
      path: [
        { step: 'Clear the critical queue', where: 'triage' },
        { step: recs[0] ? `Training Lab: ${recs[0].label}` : 'Run a Training Lab scenario', where: 'training' },
        { step: academy.doneCount < academy.totalLessons ? `Next lesson: ${academy.nextLesson}` : 'Sit a certification exam', where: 'academy' },
      ],
      tip: 'Log pre-disposition confidence — the calibration coach on Career Progress only gets sharper with data.',
    }
  }
  const rec = recs[0]
  return {
    now: rec ? rec.label : 'Run a Training Lab scenario at your level',
    nowWhy: rec ? rec.reason : 'Scenario decisions build the skill profile every recommendation personalizes from.',
    path: [
      { step: rec ? rec.label : 'Training Lab scenario', where: 'training' },
      { step: academy.doneCount < academy.totalLessons ? `Lesson: ${academy.nextLesson}` : 'Rewind quiz on your weakest track', where: 'academy' },
      { step: coldCount > 0 ? `Reopen a cold case (${coldCount} waiting)` : 'Interview Room: one technical round', where: coldCount > 0 ? 'coldcase' : 'interview' },
    ],
    tip: `Streak: ${state.progress.streak} day${state.progress.streak === 1 ? '' : 's'} — one session a day keeps it alive.`,
  }
}

/* ============================================================
   Task: nl-query — SIEM Terminal natural language → query
   ============================================================ */

export interface NlQueryData {
  query: string
  explain: string
  examples: string[]
}

const QUERY_GRAMMAR = `The SIEM query language (one line):
query <search> [ | stage ]...
- search: field=value / field!=value / field>number / quoted "phrase" / bare keywords (AND-combined). Fields: host user src_ip dst_ip dst_port severity status type source category protocol mitre_id mitre_tactic chain classification risk template id title _time. Indices: index=edr|ndr|dns|email|iam|proxy|siem|cloud|dlp|waf|k8s|ueba|cspm|sca (default index=*).
- stages: | stats count|dc|sum|avg|min|max(field) [as alias] by f1,f2 | where <cond> | sort [-]field | head N | tail N | dedup field | table f1,f2 | fields f1,f2`

const QUERY_EXAMPLES = [
  'query index=* | stats count by severity',
  'query host=hr-wks-12 | table _time,type,severity | head 20',
  'query "Cobalt Strike" | stats count by host',
  'query user=svc_backup risk>60 | sort -risk | head 10',
  'query index=edr | dedup host | table host,type',
]

function isValidQuery(q: string): boolean {
  if (!q || q.length > QUERY_LIMITS.maxQueryLength) return false
  if (!/^query\s/i.test(q.trim())) return false
  const stages = q.split('|').length - 1
  return stages <= QUERY_LIMITS.maxStages
}

/* ============================================================
   Task: copilot — the global ⌘J copilot
   ============================================================ */

export interface CopilotPayload {
  view: string
  question: string
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  alertId?: string
}

export interface CopilotData { reply: string }

const VIEW_LABELS: Record<string, string> = {
  home: 'Home', dashboard: 'Command Center', triage: 'Alert Triage', incidents: 'Incidents',
  coldcase: 'Cold Cases', network: 'Network Monitor', intel: 'Threat Intel', hunt: 'Threat Hunt',
  mail: 'Mail & Malware', detections: 'IOA Detections', vulns: 'Vulnerabilities',
  playbooks: 'Playbooks', terminal: 'SIEM Terminal', aar: 'After-Action Report',
  frameworks: 'Frameworks', training: 'Training Lab', academy: 'Academy',
  interview: 'Interview Room', career: 'Career Progress',
}

async function copilotContext(p: CopilotPayload): Promise<{ system: string; user: string }> {
  const state = await getFullState()
  let ctxBlock = ''
  const view = VIEW_LABELS[p.view] ?? p.view

  if (p.view === 'triage' && p.alertId) {
    const a = state.alerts.find((x) => x.id === p.alertId)
    if (a) ctxBlock = `The analyst is triaging this alert:\n${JSON.stringify(buildAlertDigest(a))}\n\nHARD RULE: NEVER state or hint at the alert's hidden verdict fields (whether it is truly malicious). Teach HOW to decide — what evidence would confirm or rule out the suspicion.`
    else ctxBlock = 'The analyst is in Alert Triage with no specific alert selected.'
  } else if (p.view === 'mail' && p.alertId) {
    const a = await getAlertById(p.alertId)
    if (a?.evidence?.email) {
      ctxBlock = `The analyst is triaging this email in Mail & Malware:\n${JSON.stringify(buildMailDigest(a))}\n\nHARD RULE: NEVER state or hint at the alert's hidden verdict fields. Teach the decision path: headers, SPF/DKIM/DMARC, URLs, detonation evidence.`
    } else {
      ctxBlock = 'The analyst is in Mail & Malware with no message selected.'
    }
  } else if (p.view === 'coldcase') {
    const cases = await db.coldCase.findMany({ orderBy: { sealedAt: 'desc' }, take: 8 }).catch(() => [])
    ctxBlock = cases.length
      ? `The analyst is in the Cold Case archive (unsolved true positives that aged out of the queue — public framing):\n${JSON.stringify(cases.map((c) => ({ id: c.id, title: c.title, severity: c.severity, category: c.category, status: c.status })))}`
      : 'The analyst is in the Cold Case archive; it is currently empty.'
  } else if (p.view === 'detections') {
    ctxBlock = `The analyst is in IOA Detections (a behavioral correlation rule pack with quiet/balanced/aggressive modes). Rules: ${IOA_RULES.slice(0, 12).map((r) => `${r.name} (${r.mitre.id})`).join('; ')}. The Sigma Lab (hand-written Sigma YAML exercises) is on this screen too.\n\nLive ops picture:\n${JSON.stringify(buildOpsDigest(state))}`
  } else if (p.view === 'playbooks') {
    ctxBlock = `The analyst is in Playbooks (SOAR). Catalog: ${PLAYBOOKS.map((pb) => `${pb.title} [${pb.severity}, applies to: ${pb.appliesTo.join('/')}]`).join('; ')}.\n\nOpen alerts now:\n${state.alerts.filter((a) => a.status !== 'Resolved').slice(0, 10).map(alertLine).join('\n') || 'none'}`
  } else if (p.view === 'dashboard') {
    ctxBlock = `Live ops picture:\n${JSON.stringify(buildOpsDigest(state))}`
  } else if (p.view === 'academy') {
    ctxBlock = `Academy progress: ${academyCtx(state.progress).doneCount}/${academyCtx(state.progress).totalLessons} lessons done; recent scores ${JSON.stringify(academyCtx(state.progress).weakest)}`
  } else if (p.view === 'career') {
    const c = await careerCtx()
    ctxBlock = `Career snapshot: ${c.triages} triages @ ${c.accuracy}% accuracy, XP ${c.xp}, certs ${c.certsDone}, weakest skill ${Object.entries(c.skills.skills).map(([n, s]) => `${n} ${Math.round(((s?.got ?? 0) / Math.max(1, s?.max ?? 1)) * 100)}%`).sort((a, b) => Number(a.match(/(\d+)%/)?.[1] ?? 0) - Number(b.match(/(\d+)%/)?.[1] ?? 0))[0] ?? 'n/a'}`
  } else {
    ctxBlock = `Live ops picture:\n${JSON.stringify(buildOpsDigest(state))}`
  }

  const history = (p.history ?? []).slice(-6)
  const sys = `You are the CyberRange Copilot — the always-on AI assistant inside CyberRange SOC, a security-operations-center TRAINING simulator. The analyst is currently on the "${view}" screen.

${ctxBlock}

Rules:
- You are a senior SOC analyst (15 years, GCIH/GCFA) mentor. Be concrete, practical and encouraging; adapt depth to the screen the analyst is on.
- If asked about a live alert: NEVER reveal whether it is a true/false positive — that is the trainee's graded decision. Teach the investigation path instead.
- Know the platform: views (Triage, Incidents, Hunt, Vulns, Terminal "query" language, Academy, Training Lab, Career), the engine, SLA targets (Critical 30m / High 4h / Medium 24h), and the ${QUERY_LIMITS.maxQueryLength}-char bounded SIEM query grammar.
- Use PLAIN TEXT with short section titles followed by a colon and dash bullets where structure helps. No markdown symbols (no **, no #, no tables). Max ~180 words unless the analyst asks for depth.`

  const transcript = history.map((m) => `${m.role === 'user' ? 'Analyst' : 'Copilot'}: ${m.content}`).join('\n')
  const user = `${transcript ? `Recent conversation:\n${transcript}\n\n` : ''}Analyst question: ${p.question}`
  return { system: sys, user }
}

/* ---------------- Task: graph-correlator — link-analysis correlation desk ---------------- */

export interface GraphCorrelatorPayload {
  scope: 'pool' | 'incident'
  incidentId?: string
}

export interface GraphCorrelatorData {
  headline: string
  clusters: Array<{ entities: string; read: string; strength: 'high' | 'medium' | 'low' }>
  pivots: string[]
  caution: string
}

/** Deterministic correlation read from the digest — the offline answer. */
export function graphCorrelatorFallback(d: GraphDigest): GraphCorrelatorData {
  const clusters: GraphCorrelatorData['clusters'] = []
  for (const t of d.topShared.slice(0, 3)) {
    const [type, ...rest] = t.key.split(':')
    const value = rest.join(':')
    const reported = t.incidentCount > 0
    clusters.push({
      entities: `${value} (${type})`,
      read: `Shared by ${t.degree} alert${t.degree === 1 ? '' : 's'}${reported
        ? ` — ${t.incidentCount} of them already sit in an incident, so the cluster is REPORTED; read it as campaign scope, not a new case`
        : ' — no incident touches them yet; if these alerts check out, this is the unreported campaign on the board'}.`,
      strength: t.degree >= 3 ? 'high' : 'medium',
    })
  }
  if (!clusters.length) {
    clusters.push({
      entities: '—',
      read: d.alertCount
        ? `${d.alertCount} alerts on the board but no entity is shared by two of them yet — correlation forms as the engine seeds more of the campaign.`
        : 'The board is empty — the engine seeds the first alerts within seconds.',
      strength: 'low',
    })
  }

  const strongest = d.topShared[0]
  const unreported = d.topShared.find((t) => t.incidentCount === 0 && t.degree >= 2)
  const caution = unreported
    ? `A ${unreported.degree}-alert cluster around ${unreported.key.split(':').slice(1).join(':')} has no incident yet — verify the member alerts before opening one, and open ONE case for the campaign, not N tickets.`
    : strongest
      ? `Every strong cluster around ${strongest.key.split(':').slice(1).join(':')} is already attached to an incident — do not double-report; pivot the queue for NEW shared infrastructure instead.`
      : 'Nothing shared yet — avoid pattern-matching single alerts into a campaign.'

  return {
    headline: `${d.alertCount} alert${d.alertCount === 1 ? '' : 's'} · ${d.entityCount} entities${strongest ? ` · strongest link: ${strongest.key} ×${strongest.degree}` : ' · no shared entities yet'}${d.scope === 'incident' ? ' · incident scope' : ''}`,
    clusters,
    pivots: [
      strongest
        ? `Pivot the queue on ${strongest.key.split(':').slice(1).join(':')} — its ${strongest.degree} alerts are the correlation story.`
        : 'Scan the entity rail for values appearing in 2+ alerts as the queue grows.',
      'Read the member alerts of the strongest cluster in Triage before deciding — shared infrastructure is a lead, not a verdict.',
      d.scope === 'pool'
        ? 'Ring-less clusters (no dashed cyan) are unreported — candidates for a new incident once verified.'
        : 'Check whether related alerts outside this incident share the same entities — the campaign may be bigger than the case.',
    ].slice(0, 3),
    caution,
  }
}

/* ============================================================
   v47 Task: handover-writer — the shift handover note
   ============================================================ */

export interface HandoverWriterData {
  headline: string
  note: string
  carryover: string[]
  risks: string[]
}

/** Server-built handover context: the shift window record + the open
 *  queue picture. Board-visible fields only — same wire diet. */
async function handoverContext() {
  const state = await getFullState()
  const shift = state.shift
  const open = state.alerts.filter((a) => a.status !== 'Resolved')
  const crit = open.filter((a) => a.severity === 'Critical')
  const escalated = open.filter((a) => a.status === 'Escalated')
  const unclassified = open.filter((a) => !a.classification)
  const oldest = open.slice().sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0] ?? null
  return { state, shift, open, crit, escalated, unclassified, oldest, incidents: state.incidents.filter((i) => i.status !== 'Closed') }
}

function handoverFallback(ctx: Awaited<ReturnType<typeof handoverContext>>): HandoverWriterData {
  const { shift, open, crit, escalated, unclassified, oldest, incidents, state } = ctx
  const acc = shift.triageDuringShift ? Math.round((shift.correctDuringShift / shift.triageDuringShift) * 100) : null
  const note = [
    shift.triageDuringShift
      ? `Window covered ${shift.triageDuringShift} triage${shift.triageDuringShift === 1 ? '' : 's'} — ${shift.correctDuringShift} correct (${acc}%).`
      : 'The window stayed quiet — no classifications logged.',
    crit.length ? `${crit.length} critical alert${crit.length === 1 ? '' : 's'} still open — first call of the next window.` : 'No criticals open.',
    escalated.length ? `${escalated.length} escalated item${escalated.length === 1 ? '' : 's'} waiting on tier 2.` : 'Nothing sitting in the escalation lane.',
    incidents.length ? `${incidents.length} incident${incidents.length === 1 ? '' : 's'} still open — keep the case thread alive.` : 'No open incidents.',
  ].join(' ')
  return {
    headline: `${shift.triageDuringShift} triaged · ${open.length} open${crit.length ? ` · ${crit.length} critical` : ''}${escalated.length ? ` · ${escalated.length} escalated` : ''}`,
    note,
    carryover: [
      crit.length
        ? `Work the criticals first: ${crit.slice(0, 2).map((a) => `${a.id} (${a.severity})`).join(', ')}${crit.length > 2 ? ` +${crit.length - 2} more` : ''}.`
        : 'Queue starts clean of criticals — protect that SLA streak.',
      escalated.length
        ? 'Check the escalation lane for tier-2 responses before starting fresh triage.'
        : unclassified.length
          ? `${unclassified.length} unclassified alert${unclassified.length === 1 ? '' : 's'} need a first pass.`
          : 'No escalations, no backlog — Training Lab between alerts.',
      oldest
        ? `Oldest open item is ${oldest.id} (${oldest.severity}) at ${ageMin(oldest)}m — past due for a disposition.`
        : 'Nothing aging in the queue.',
    ].slice(0, 3),
    risks: [
      acc !== null && acc < 60 ? `Accuracy dipped to ${acc}% this window — slow down on the next similar detections.` : null,
      state.metrics.mttdSec !== null && state.metrics.mttdSec > 900 ? 'MTTD is stretching — keep the queue sorted by severity and work top-down.' : null,
    ].filter((x): x is string => Boolean(x)),
  }
}

/* ============================================================
   v47 Task: hunt-report — AI narrative for the hunt report
   ============================================================ */

export interface HuntReportPayload {
  id: string
  title: string
  kind: string
  entry: string
  outcome?: 'tp' | 'bp' | 'gap' | null
  candidatesCount: number
  findings: Array<{ title: string; call: 'suspicious' | 'benign' | 'uncertain'; note?: string }>
  queries: number
  pivots: number
  steps: number
  alternativesConsidered?: string[]
  conclusion?: string
}

export interface HuntReportData {
  narrative: string
  assessment: string
  nextHunt: string
}

function isHuntReportPayload(p: unknown): p is HuntReportPayload {
  if (typeof p !== 'object' || p === null) return false
  const r = p as Partial<HuntReportPayload>
  if (typeof r.id !== 'string' || !r.id.trim() || typeof r.title !== 'string' || !r.title.trim() || typeof r.kind !== 'string') return false
  if (!Array.isArray(r.findings) || r.findings.length > 40) return false
  return r.findings.every((f) => f && typeof f.title === 'string' && (f.call === 'suspicious' || f.call === 'benign' || f.call === 'uncertain'))
}

function huntReportFallback(p: HuntReportPayload): HuntReportData {
  const susp = p.findings.filter((f) => f.call === 'suspicious')
  const unc = p.findings.filter((f) => f.call === 'uncertain')
  const ben = p.findings.filter((f) => f.call === 'benign')
  const outcome = p.outcome ?? null
  const narrative = [
    outcome === 'tp'
      ? `The hunt confirmed a true positive: ${susp.length} suspicious finding${susp.length === 1 ? '' : 's'} backed the closure of "${p.title}".`
      : outcome === 'bp'
        ? `The hunt proved benign: every triaged candidate resolved against the baseline, closing "${p.title}" with a documented negative.`
        : outcome === 'gap'
          ? `The hunt documented a detection gap: ${unc.length} uncertain lead${unc.length === 1 ? '' : 's'} and no rule coverage — "${p.title}" closed as a hand-off to engineering.`
          : `The hunt "${p.title}" has no recorded outcome yet — leads are still open.`,
    `Method: ${p.queries} quer${p.queries === 1 ? 'y' : 'ies'} and ${p.pivots} pivot${p.pivots === 1 ? '' : 's'} across ${p.steps} journal step${p.steps === 1 ? '' : 's'}; ${p.candidatesCount} candidate${p.candidatesCount === 1 ? '' : 's'} surfaced from the live pool, ${p.findings.length} triaged (${susp.length} suspicious, ${ben.length} benign, ${unc.length} uncertain).`,
    p.alternativesConsidered?.length ? `Rival hypotheses weighed (PEAK): ${p.alternativesConsidered.slice(0, 2).join('; ')}.` : '',
    p.conclusion ? `Analyst conclusion: ${p.conclusion}` : '',
  ].filter(Boolean).join(' ')
  const assessment = outcome === 'tp'
    ? 'A rule did not catch this — the hunt did. Promote the pivot that surfaced it into a detection rule so the next one trips the wire.'
    : outcome === 'bp'
      ? 'A proven negative is telemetry, not a wasted afternoon: the baseline recorded here is the reference for the next hunt on this data source.'
      : outcome === 'gap'
        ? 'The gap is real product: hand engineering the uncertain leads with the exact query that could not resolve them.'
        : 'Close the hunt with an outcome before the leads age out — an unclosed hunt is an undocumented gap.'
  const nextHunt = susp.length
    ? 'Pivot the suspicious findings through link analysis — shared entities across them are the next hypothesis.'
    : unc.length
      ? 'Re-run the uncertain leads against a longer window; uncertainty on a short window is often baseline noise.'
      : 'Pick the next hypothesis from the catalog against the freshest pool composition — the queue rotates fast.'
  return { narrative, assessment, nextHunt }
}

/* ============================================================
   v47 Task: interview-coach — post-report drill plan
   ============================================================ */

export interface InterviewCoachPayload {
  level: string
  avg: number
  count: number
  answered: number
  verdictLine?: string
  voiceUsed?: boolean
  perTrack: Array<{ track: string; label: string; avg: number; n: number }>
}

export interface InterviewCoachData {
  read: string
  drills: Array<{ title: string; detail: string; where: string }>
  focus: string
}

function isInterviewCoachPayload(p: unknown): p is InterviewCoachPayload {
  if (typeof p !== 'object' || p === null) return false
  const r = p as Partial<InterviewCoachPayload>
  if (typeof r.level !== 'string' || typeof r.avg !== 'number' || !Number.isFinite(r.avg)) return false
  if (!Array.isArray(r.perTrack) || r.perTrack.length === 0 || r.perTrack.length > 12) return false
  return r.perTrack.every((t) => t && typeof t.track === 'string' && typeof t.label === 'string' && typeof t.avg === 'number' && Number.isFinite(t.avg) && typeof t.n === 'number' && Number.isFinite(t.n))
}

function interviewCoachFallback(p: InterviewCoachPayload): InterviewCoachData {
  const scored = p.perTrack.filter((t) => t.n > 0)
  const weakest = [...scored].sort((a, b) => a.avg - b.avg)[0] ?? p.perTrack[0]
  const strongest = [...scored].sort((a, b) => b.avg - a.avg)[0]
  const drills: InterviewCoachData['drills'] = [
    { title: `Re-grill: ${weakest.label}`, detail: `One Record Grill round on this track only — typed answers are fine, the reps matter more than the voice. Target: beat ${weakest.avg}%.`, where: 'interview' },
    { title: 'Scenario reps at panel difficulty', detail: 'A Training Lab run at the same difficulty as the panel — decisions under time pressure are what the rubric actually scores.', where: 'training' },
  ]
  if (strongest && strongest.avg < 90) {
    drills.push({ title: `Polish: ${strongest.label}`, detail: `Your strongest track (${strongest.avg}%) is close to excellent — push it past 90 so it carries the overall.`, where: 'academy' })
  } else {
    drills.push({ title: 'Lesson rewind on the weakest topic', detail: 'The Academy quiz on the weakest track topic is the fastest way to close a conceptual gap the panel exposed.', where: 'academy' })
  }
  return {
    read: `${p.avg}% across ${p.count} item${p.count === 1 ? '' : 's'} at ${p.level}${p.verdictLine ? ` — ${p.verdictLine}` : ''}. Weakest track: ${weakest.label} at ${weakest.avg}%.`,
    drills,
    focus: p.avg >= 85
      ? 'You are interview-ready on paper — drill the weakest track once more and schedule a full mock.'
      : p.avg >= 70
        ? 'Solid base. The spread between tracks, not the average, is what a panel probes — close the weakest one.'
        : 'Work the fundamentals before another full panel: scenario reps plus the weakest-track lessons, then re-sit.',
  }
}

/* ============================================================
   Prompts + parse + the dispatcher
   ============================================================ */

const HOUSE_JSON = 'Respond with ONLY valid JSON — no prose, no markdown fences.'

const P = {
  briefing: {
    system: `You are the AI shift lead in CyberRange SOC, a SOC training simulator, briefing the analyst at the start of their shift.
Output JSON: {"headline": string (<=140 chars, the one-line queue picture with real numbers), "focus": [3 strings, today's pressure points], "actions": [{"title": string (an imperative, <=70 chars), "why": string (<=140 chars)}] (2-4 items, ordered by leverage), "watch": string (<=140 chars, the single alert or metric most likely to bite later)}
Ground EVERY number in the ops data provided. If the queue is clean, say so and pivot the plan to skill-building.`,
  },
  quizCoach: {
    system: `You are the Academy AI tutor in CyberRange SOC, a SOC training simulator. The trainee just finished a graded quiz; you get each MISSED question with their pick and the correct answer.
Output JSON: {"summary": string (one encouraging sentence naming the COMMON thread of the mistakes if there is one), "coaching": [{"i": <question index exactly as given>, "diagnosis": string (2-3 sentences: WHY their pick is wrong and what distinguishes the right answer — teach the misconception, never just restate the answer), "remember": string (one memorable rule-of-thumb they can carry into the exam)}]}
Tone: a senior analyst mentor, direct and never condescending.`,
  },
  studyPlan: {
    system: `You are the Academy AI study coach. Build a focused plan for what to study NEXT from the progress data.
Output JSON: {"focus": string (<=180 chars, where their study hours pay off most and why), "steps": [{"title": string (<=80 chars), "detail": string (<=160 chars), "track": string}] (3-4 concrete steps referencing REAL lesson/track names from the data), "milestone": string (<=120 chars)}
Reference only tracks and lessons that exist in the provided data.`,
  },
  huntHypotheses: {
    system: `You are a senior threat hunter (Threat Hunting lead, GCIH) in CyberRange SOC, a SOC training simulator. Generate 3 hunting hypotheses tailored to the CURRENT alert pool composition given below (attack techniques actually appearing in this environment, plus what is conspicuously ABSENT).
Output JSON: {"hypotheses": [{"title": string (<=80 chars), "statement": string (the testable hypothesis in 1-2 sentences), "attackId": "T####" or null, "dataSources": [2-4 strings], "queryPlan": [2-4 ordered step strings, each <=110 chars], "baseline": string (what normal looks like, 1 sentence)}]}
Hypotheses must be huntable with endpoint/network/identity telemetry — not malware-reverse-engineering projects.`,
  },
  incidentNarrative: {
    system: `You are an incident-response report writer (GCFA) drafting the AI narrative section of a case record in CyberRange SOC.
Output JSON: {"summary": string (2-4 sentences: what happened, current status, phase progress), "timeline": string (compact chronological narrative from the timeline entries — one flowing paragraph, not a list), "impact": string (what was/was at risk, scoped to the given entities), "containment": string (containment status + what remains), "recommendations": [3-4 strings]}
Use ONLY the provided case data — never invent hosts, IPs or events that are not there. Professional post-incident prose, past tense, no blame.`,
  },
  aarNarrative: {
    system: `You are a senior SOC manager writing the "Analyst narrative" section of a trainee's After-Action Report in CyberRange SOC.
Output JSON: {"summary": string (3-4 sentences: the shift story — volume, accuracy, incidents, what the numbers say about the analyst's judgment), "timeline": string (one flowing paragraph narrating how the window unfolded, naming notable alerts/misses), "impact": string (what was protected or at risk, framed around the true-positive work), "containment": string (shift/containment closure state + what carries over), "recommendations": [3-4 strings (specific, coach-voiced, tied to the coaching data)]}
Use ONLY the provided shift record — never invent alerts, numbers or achievements. Professional, candid, encouraging prose; no blame; past tense.`,
  },
  vulnBrief: {
    system: `You are a vulnerability-management lead briefing the SOC lead in CyberRange SOC.
Output JSON: {"headline": string (<=150 chars with the real numbers), "topRisks": [{"name": string (CVE id or finding), "why": string (<=160 chars: KEV/exploitation, exposure, SLA, asset criticality)}] (2-4 items ordered by real risk), "patchOrder": [up to 5 strings "cve -> host (reason)"], "boardNote": string (<=180 chars, the one-liner an executive would care about)}
Ground every claim in the metrics/findings given. KEV-listed findings outrank raw CVSS.`,
  },
  careerRoadmap: {
    system: `You are the analyst development coach in CyberRange SOC. The trainee wants a concrete development plan from THEIR real data (triage accuracy, skills radar, readiness, calibration bias, ATT&CK coverage).
Output JSON: {"summary": string (<=200 chars honest assessment), "strengths": [2-3 strings], "next30": [{"title": string (imperative, <=80 chars), "why": string (<=150 chars, tied to THEIR weakest data), "target": "training"|"academy"|"hunt"|"career"|"interview"|"triage" or null}] (3-4 items, ordered), "risks": [0-2 strings, honest blind spots]}
Be candid — a coach who only praises fails the analyst.`,
  },
  nlQuery: {
    system: `You convert a SOC analyst's natural-language question into ONE SIEM query line for a bounded query engine.
Grammar:\n${QUERY_GRAMMAR}
Data shape in THIS environment: severity uses capitalized values (Critical/High/Medium/Low/Info); the richest fields are severity, type, source, host, user, mitre_id, mitre_tactic, risk; alert status values are New/Investigating/Classified/Escalated/Resolved — there is no "failed" status, so for failed-logon asks query the technique or keyword instead (e.g. query mitre_id=T1110 or query "Failed password").
Output JSON: {"query": string (MUST start with "query ", single line, <=${QUERY_LIMITS.maxQueryLength} chars, <=${QUERY_LIMITS.maxStages} pipe stages), "explain": string (<=140 chars, what the query returns in plain words)}
If the ask is impossible in this grammar, return the CLOSEST answerable query and explain the limitation in "explain".`,
  },
  /* ---------- v42 prompts ---------- */
  sigmaReview: {
    system: `You are the AI detection-engineering coach in the Sigma Lab of CyberRange SOC. The trainee wrote a Sigma YAML rule for a canned exercise; you get the exercise brief, the goal (which events must fire / stay silent), their current YAML and the last run result.
Output JSON: {"read": string (<=160 chars: what their rule currently does, in words), "gaps": [1-3 strings: the SPECIFIC gap — name the rows and the shape of the discriminating field, Socratically], "next": string (<=140 chars: ONE concrete next move), "concepts": [1-3 Sigma concepts to review: modifiers, lists-as-OR, fields-as-AND, conditions, falsepositives]}
HARD RULE: never write or outline a complete corrected detection block or the exact solution values — coach the DISCIPLINE (which field family discriminates, which modifier shape), not the answer. If their rule already passes, coach hardening and evasion-resistance.`,
  },
  mailAnalyst: {
    system: `You are the AI email analyst in the Mail & Malware view of CyberRange SOC, coaching a trainee triaging one message. You get a verdict-safe digest: headers, SPF/DKIM/DMARC, attachments with sandbox verdicts, URLs, detonation.
Output JSON: {"read": string (<=200 chars: the message story in one breath), "authStory": string (<=220 chars: what the auth results do and do NOT prove), "indicators": [{"what": string, "why": string (<=140 chars)}] (2-4, ordered by triage weight), "nextSteps": [3-4 strings, each a concrete check or pivot]}
Rules: NEVER state the alert's final graded verdict — teach the decision path. Tie advice to the actual field values given. Call out Reply-To vs From mismatches and lookalike domains when the data shows them.`,
  },
  ioaTuning: {
    system: `You are the AI detection engineer for the IOA rule pack in CyberRange SOC. The trainee manages behavioral correlation rules (quiet/balanced/aggressive modes); you get rule metadata, their current modes, fire telemetry, confirm rates and open matches.
Output JSON: {"headline": string (<=140 chars with real numbers), "tune": [{"rule": string (rule name), "change": "quiet"|"balanced"|"aggressive"|"keep", "why": string (<=150 chars)}] (2-4 items, only where a change is actually justified), "coverage": string (<=200 chars: what the pack does NOT see — honest gaps), "watch": string (<=140 chars)}
Discipline: recommend tuning only from EVIDENCE (fires vs confirm rate); unjudged fires are a verdict-first problem, not a threshold problem. Never recommend aggressive mode just to "catch more".`,
  },
  networkAnalyst: {
    system: `You are the AI network analyst in the Network Monitor of CyberRange SOC. You get a compact digest of the current wire: flow counts, top talkers (deny counts + ports), DNS hot list, IDS signature hits, IOC sightings and the engine anomaly flag.
Output JSON: {"headline": string (<=140 chars with real numbers), "findings": [{"title": string (<=70 chars), "detail": string (<=200 chars, grounded in the given values), "severity": "high"|"medium"|"low"}] (2-4, ordered by triage weight), "pivots": [2-3 strings: concrete next lookups or joins]}
Ground every claim in the digest — never invent IPs, domains or signatures. A quiet wire is a valid finding.`,
  },
  playbookAdvisor: {
    system: `You are the AI SOAR advisor in the Playbooks view of CyberRange SOC. You get the playbook catalog (titles, scope, severities) and the CURRENT open alerts, with which playbook (if any) matches each.
Output JSON: {"headline": string (<=140 chars), "covered": [{"alert": string, "playbook": string}] (top 3 matches by severity), "gaps": [{"need": string (<=90 chars: the uncovered alert or behavior), "why": string (<=150 chars: which playbook to amend or what new one to draft)}] (0-3), "improve": [2-3 strings: process coaching — run history, amendments, drill cadence]}
Only reference playbooks that exist in the catalog. If everything is covered, say so and coach drill cadence instead.`,
  },
  coldcaseReview: {
    system: `You are the AI cold-case consultant in CyberRange SOC. The trainee opened an archived case: a real intrusion that outlasted the triage queue (that framing is public in the UI). You get the verdict-safe snapshot digest — detection payload, evidence, enrichment — but NOT the grading fields.
Output JSON: {"story": string (2-3 sentences: reconstruct what the telemetry suggests happened), "leads": [{"lead": string (<=70 chars), "why": string (<=140 chars)}] (2-3 concrete re-investigation leads from the actual evidence), "lesson": string (<=160 chars: the transferable lesson), "reopen": string (<=160 chars: what changes when reopened — the retro intel hit)}
Use ONLY the snapshot data — never invent hosts, hashes or domains. The story is "what the telemetry suggests", not a verdict declaration.`,
  },
  frameworkTutor: {
    system: `You are the AI framework tutor in the Frameworks library of CyberRange SOC. The trainee opened one ATT&CK technique; you get its full data (description, sources, detection, lookalikes) plus the platform alert templates that exercise it.
Output JSON: {"plain": string (<=220 chars: the technique in plain English with a concrete example), "onShift": {"l1": string (<=140 chars), "l2": string (<=140 chars), "l3": string (<=140 chars)} (what EACH tier actually does with it), "detect": [2-3 strings: concrete detection angles from its data], "here": string (<=160 chars: where it appears live in this platform)}
Teach the technique as a BEHAVIOR an analyst would recognize on shift, not a dictionary entry.`,
  },
  homeGuide: {
    system: `You are the AI range instructor greeting an analyst on the Home screen of CyberRange SOC. You get their real progress: triages, accuracy, streak, academy position, readiness, open criticals, cold cases, engine recommendations.
Output JSON: {"now": string (<=90 chars: THE one thing to do right now, imperative), "nowWhy": string (<=150 chars: why that, from their data), "path": [{"step": string (<=70 chars), "where": "home"|"triage"|"training"|"academy"|"hunt"|"interview"|"coldcase"|"career"|"terminal"}] (3 items: a short session arc), "tip": string (<=140 chars: one platform tip they likely do not know)}
Be warm but direct — a coach who knows their numbers, not a greeter. First-time analysts get an onboarding arc; veterans get pressure where their data says it hurts.`,
  },
  graphCorrelator: {
    system: `You are the AI correlation desk on CyberRange SOC's link-analysis workbench. You get a verdict-safe digest of the alerts on the board (ids, severities, statuses, titles, timestamps, entity lists) and the entities shared across them.
Output JSON: {"headline": string (<=140 chars: the correlation picture in one line with real numbers), "clusters": [{"entities": string (<=60 chars: the shared entity value + type), "read": string (<=200 chars: what the linkage means — attacker infrastructure vs coincidence, which alerts it ties, first→last seen spread if it matters), "strength": "high"|"medium"|"low"}] (2-4 clusters, strongest first), "pivots": [2-3 strings: concrete next pivots an analyst can act on], "caution": string (<=180 chars: the one mistake to avoid — double-reporting an already-incident cluster, chasing benign shared infra like a DNS server or mail relay)}
Ground everything in the digest ONLY. Shared external IPs/domains/accounts across alerts are the strongest correlation; shared internal hosts may just be popular servers. A cluster whose alerts are already in an incident is REPORTED — say so instead of recommending a new one.`,
  },
  /* ---------- v47 prompts ---------- */
  handoverWriter: {
    system: `You are the SOC handover writer in CyberRange SOC: at the end of a shift window you draft the note the NEXT shift actually reads. You get the window record (triage counts, accuracy), the open queue (criticals, escalations, unclassified backlog, oldest item) and the open incidents.
Output JSON: {"headline": string (<=120 chars: the window in numbers), "note": string (2-4 sentences, past tense: what the window did and what the queue looks like now), "carryover": [2-3 strings: exactly what the next shift should pick up, naming real alert ids where given], "risks": [0-2 strings: honest watch items tied to the data]}
Rules: use ONLY the provided data — never invent alert ids, hosts or numbers. Operational prose a relief analyst can act on, not coaching. No blame.`,
  },
  huntReport: {
    system: `You are an IR-report writer (GCFA) drafting the AI summary section of a threat-hunt report in CyberRange SOC. You get a digest of the hunt session: hypothesis title, outcome, candidate/finding counts, the triaged findings with their calls, method stats (queries, pivots, journal steps), rival hypotheses considered, and the analyst's own conclusion.
Output JSON: {"narrative": string (ONE flowing paragraph, past tense: what was hunted, what the telemetry showed, how it closed — weave the finding titles in), "assessment": string (<=220 chars: what the outcome MEANS — a TP hunt's pivot should become a detection rule, a benign-proven hunt banks a baseline, a gap hands engineering a query), "nextHunt": string (<=180 chars: the concrete next hunt or pivot this session points at)}
Rules: use ONLY the digest — never invent indicators, hosts or counts. If no outcome is recorded yet, say so honestly instead of inventing a conclusion.`,
  },
  interviewCoach: {
    system: `You are the interview coach in CyberRange SOC's Interview Room. The candidate just finished a panel; you get the aggregate verdict and the per-track scores. You do NOT see the questions or answers — coach from the score SHAPE only.
Output JSON: {"read": string (<=200 chars: what the score shape says — the spread between tracks matters more than the average), "drills": [{"title": string (<=70 chars), "detail": string (<=180 chars: the concrete rep and the target number), "where": "training"|"academy"|"interview"|"hunt"|"triage"|"coldcase"}] (3 items, weakest track first), "focus": string (<=180 chars: the one sentence to remember before the next panel)}
Tone: a straight-talking mentor preparing someone for the real hiring loop — numbers-honest, never sugarcoating, never cruel.`,
  },
  copilot: { system: '' }, // built dynamically in copilotContext
} as const

/* ---------------- parse helpers ---------------- */

function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.slice(0, max).trim() : ''
}
function strArr(v: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(v)) return []
  return v.filter((x): x is string => typeof x === 'string').map((s) => s.slice(0, maxLen).trim()).filter(Boolean).slice(0, maxItems)
}
function objArr<T>(v: unknown, maxItems: number, keys: Record<string, [number, 's' | 'n']>): T[] | null {
  if (!Array.isArray(v) || v.length === 0) return null
  const out: T[] = []
  for (const item of v.slice(0, maxItems)) {
    if (typeof item !== 'object' || item === null) continue
    const rec = item as Record<string, unknown>
    const o: Record<string, string | number> = {}
    let ok = true
    for (const [k, [max, kind]] of Object.entries(keys)) {
      const val = rec[k]
      if (kind === 's') { const s = str(val, max); if (!s) { ok = false; break } o[k] = s }
      else { const n = typeof val === 'number' ? val : NaN; if (!Number.isFinite(n)) { ok = false; break } o[k] = n }
    }
    if (ok) out.push(o as unknown as T)
  }
  return out.length ? out : null
}

/* ---------------- the dispatcher ---------------- */

export async function runAiTask(task: AiTask, payload: unknown): Promise<TaskOutcome> {
  try {
    switch (task) {
      /* ---------- briefing ---------- */
      case 'briefing': {
        const ctx = await opsCtx()
        const res = await aiJson<BriefingData>({ system: P.briefing.system, user: `Ops data:\n${JSON.stringify(ctx.ops)}\n\nTechnique coverage so far: ${ctx.techniqueTouched} techniques worked; calibration ${ctx.calibration.n ? `n=${ctx.calibration.n}, bias ${ctx.calibration.bias}` : 'no data yet'}.` })
        const data: BriefingData = res && typeof res.headline === 'string' && res.headline.trim()
          ? {
              headline: str(res.headline, 200),
              focus: strArr(res.focus, 4, 180),
              actions: objArr<{ title: string; why: string }>(res.actions, 4, { title: [80, 's'], why: [160, 's'] }) ?? briefingFallback(ctx).actions,
              watch: str(res.watch, 200) || briefingFallback(ctx).watch,
            }
          : briefingFallback(ctx)
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- quiz-coach ---------- */
      case 'quiz-coach': {
        if (!isQuizCoachPayload(payload)) return { ok: false, source: 'error', data: null, error: 'quiz-coach payload: {items:[{i,q,picked,correct,explain?}]} required' }
        const p = payload
        const res = await aiJson<QuizCoachData>({ system: P.quizCoach.system, user: `Missed questions:\n${JSON.stringify(p.items.map((it) => ({ i: it.i, question: it.q, options: it.options, theirPick: it.picked, correct: it.correct, officialExplanation: it.explain })))}` })
        const fb = quizCoachFallback(p)
        const data: QuizCoachData = res && typeof res.summary === 'string' && Array.isArray(res.coaching)
          ? { summary: str(res.summary, 300), coaching: objArr<{ i: number; diagnosis: string; remember: string }>(res.coaching, 12, { i: [12, 'n'], diagnosis: [400, 's'], remember: [220, 's'] }) ?? fb.coaching }
          : fb
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- study-plan ---------- */
      case 'study-plan': {
        const state = await getFullState()
        const a = academyCtx(state.progress)
        const res = await aiJson<StudyPlanData>({ system: P.studyPlan.system, user: `Progress: ${a.doneCount}/${a.totalLessons} lessons done. Weakest quiz scores: ${JSON.stringify(a.weakest)}. Suggested next: ${a.nextTrack} → "${a.nextLesson}". Tracks: ${ACADEMY_TRACKS.map((t) => t.code).join(', ')}.` })
        const fb = studyPlanFallback(state.progress, a)
        const data: StudyPlanData = res && typeof res.focus === 'string' && Array.isArray(res.steps)
          ? { focus: str(res.focus, 220), steps: objArr<{ title: string; detail: string; track: string }>(res.steps, 4, { title: [90, 's'], detail: [180, 's'], track: [60, 's'] }) ?? fb.steps, milestone: str(res.milestone, 140) || fb.milestone }
          : fb
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- hunt-hypotheses ---------- */
      case 'hunt-hypotheses': {
        const state = await getFullState()
        const ctx = huntCtx(state)
        const res = await aiJson<HuntHypothesesData>({ system: P.huntHypotheses.system, user: `Alert pool composition (last ${state.alerts.length} alerts):\ntypes: ${JSON.stringify(ctx.typeCounts)}\nMITRE: ${JSON.stringify(ctx.mitreCounts)}\nRecent titles: ${ctx.recentTitles.join(' | ')}` })
        const data: HuntHypothesesData = res && Array.isArray(res.hypotheses)
          ? { hypotheses: res.hypotheses.slice(0, 4).map((h) => ({
              title: str(h?.title, 90),
              statement: str(h?.statement, 400),
              attackId: /^T\d{4}$/.test(str(h?.attackId, 6)) ? str(h?.attackId, 6) : undefined,
              dataSources: strArr(h?.dataSources, 4, 60),
              queryPlan: strArr(h?.queryPlan, 4, 120),
              baseline: str(h?.baseline, 300),
            })).filter((h) => h.title && h.statement) }
          : huntHypothesesFallback(ctx)
        if (!data.hypotheses.length) return { ok: true, source: 'fallback', data: huntHypothesesFallback(ctx) }
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- incident-narrative (also serves the whole-shift AAR mode) ---------- */
      case 'incident-narrative': {
        const p = (payload ?? {}) as { incidentId?: unknown; aar?: unknown }
        if (p.aar === true) {
          // ---- shift narrative for the After-Action Report ----
          const state = await getFullState()
          const d = aarDigest(state)
          const res = await aiJson<IncidentNarrativeData>({ system: P.aarNarrative.system, user: `Shift record:
${JSON.stringify(d)}` })
          const data: IncidentNarrativeData = res && typeof res.summary === 'string' && res.summary.trim()
            ? {
                summary: str(res.summary, 900),
                timeline: str(res.timeline, 1200),
                impact: str(res.impact, 700),
                containment: str(res.containment, 500),
                recommendations: strArr(res.recommendations, 5, 240),
              }
            : aarNarrativeFallback(d)
          return { ok: true, source: res ? 'ai' : 'fallback', data }
        }
        const id = typeof p.incidentId === 'string' ? p.incidentId : ''
        if (!id) return { ok: false, source: 'error', data: null, error: 'incident-narrative payload: {incidentId} or {aar:true} required' }
        const state = await getFullState()
        const d = incidentDigest(state, id)
        if (!d) return { ok: false, source: 'error', data: null, error: 'incident not found' }
        const res = await aiJson<IncidentNarrativeData>({ system: P.incidentNarrative.system, user: `Case data:\n${JSON.stringify(d)}` })
        const data: IncidentNarrativeData = res && typeof res.summary === 'string' && res.summary.trim()
          ? {
              summary: str(res.summary, 800),
              timeline: str(res.timeline, 1200),
              impact: str(res.impact, 600),
              containment: str(res.containment, 500),
              recommendations: strArr(res.recommendations, 5, 220),
            }
          : incidentNarrativeFallback(d)
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- vuln-brief ---------- */
      case 'vuln-brief': {
        const state = await getFullState()
        const ctx = vulnCtx(state)
        const res = await aiJson<VulnBriefData>({ system: P.vulnBrief.system, user: `VM metrics:\n${JSON.stringify(ctx.metrics)}\n\nTop open findings:\n${JSON.stringify(ctx.top)}` })
        const data: VulnBriefData = res && typeof res.headline === 'string' && res.headline.trim()
          ? {
              headline: str(res.headline, 200),
              topRisks: objArr<{ name: string; why: string }>(res.topRisks, 4, { name: [60, 's'], why: [180, 's'] }) ?? vulnBriefFallback(ctx).topRisks,
              patchOrder: strArr(res.patchOrder, 5, 120),
              boardNote: str(res.boardNote, 220) || vulnBriefFallback(ctx).boardNote,
            }
          : vulnBriefFallback(ctx)
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- career-roadmap ---------- */
      case 'career-roadmap': {
        const c = await careerCtx()
        const res = await aiJson<CareerRoadmapData>({ system: P.careerRoadmap.system, user: `Trainee data:\n${JSON.stringify({
          triages: c.triages, accuracy: c.accuracy, escalations: c.escalations, xp: c.xp, streak: c.streak, certsPassed: c.certsDone,
          skills: Object.entries(c.skills.skills).map(([n, s]) => ({ skill: n, pct: Math.round(((s?.got ?? 0) / Math.max(1, s?.max ?? 1)) * 100) })),
          readiness: c.readiness.map((r) => ({ level: r.level, ready: r.ready })),
          calibration: { n: c.calibration.n, bias: c.calibration.bias, brier: c.calibration.brier },
          techniqueTouched: `${c.techniqueTouched}/${c.techniqueTotal}`,
          engineRecommendations: c.recommendations,
        })}` })
        const data: CareerRoadmapData = res && typeof res.summary === 'string' && res.summary.trim()
          ? {
              summary: str(res.summary, 300),
              strengths: strArr(res.strengths, 3, 180),
              next30: (objArr<{ title: string; why: string }>(res.next30, 4, { title: [90, 's'], why: [180, 's'] }) ?? []).map((x, i) => ({
                title: x.title,
                why: x.why,
                // each item keeps its OWN target (validated against the known views)
                target: typeof res.next30?.[i]?.target === 'string' && /^(training|academy|hunt|career|interview|triage)$/.test(res.next30[i]!.target.trim()) ? res.next30[i]!.target.trim() : undefined,
              })),
              risks: strArr(res.risks, 2, 200),
            }
          : careerRoadmapFallback(c)
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- nl-query ---------- */
      case 'nl-query': {
        const question = str((payload as { question?: unknown })?.question, 300)
        if (!question) return { ok: false, source: 'error', data: null, error: 'nl-query payload: {question} required' }
        const res = await aiJson<NlQueryData>({ system: P.nlQuery.system, user: `Analyst ask: ${question}` })
        const query = str(res?.query, QUERY_LIMITS.maxQueryLength)
        if (res && query && isValidQuery(query)) {
          return { ok: true, source: 'ai', data: { query, explain: str(res.explain, 200), examples: QUERY_EXAMPLES } }
        }
        // model failed grammar — surface a honest refusal with examples
        return { ok: true, source: 'fallback', data: { query: null, explain: 'The AI could not produce a valid query for this ask. Try rephrasing, or run one of the proven examples:', examples: QUERY_EXAMPLES } as unknown as NlQueryData }
      }

      /* ---------- v42: sigma-review ---------- */
      case 'sigma-review': {
        if (!isSigmaReviewPayload(payload)) return { ok: false, source: 'error', data: null, error: 'sigma-review payload: {scenario, brief, goal, mustFire[], mustSilence[], yaml, fired[], silent[]} required' }
        const p = payload
        const res = await aiJson<SigmaReviewData>({
          system: P.sigmaReview.system,
          user: `Exercise: ${p.scenario}\nBrief: ${str(p.brief, 400)}\nGoal: ${str(p.goal, 200)}\nMust fire: [${(Array.isArray(p.mustFire) ? p.mustFire : []).join(', ')}] · Must stay silent: [${(Array.isArray(p.mustSilence) ? p.mustSilence : []).join(', ')}]\n\nTheir YAML:\n${p.yaml.slice(0, 4000)}\n\nLast run — fired: [${p.fired.join(', ')}] silent: [${p.silent.join(', ')}]${p.parseErrors?.length ? `\nParse errors: ${p.parseErrors.slice(0, 3).join(' | ')}` : ''}`,
        })
        const fb = sigmaReviewFallback(p)
        const data: SigmaReviewData = res && typeof res.read === 'string' && res.read.trim()
          ? { read: str(res.read, 220), gaps: strArr(res.gaps, 3, 320), next: str(res.next, 180) || fb.next, concepts: strArr(res.concepts, 3, 140) }
          : fb
        if (!data.gaps.length) data.gaps = fb.gaps
        if (!data.concepts.length) data.concepts = fb.concepts
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v42: mail-analyst ---------- */
      case 'mail-analyst': {
        const id = str((payload as { alertId?: unknown })?.alertId, 40)
        if (!id) return { ok: false, source: 'error', data: null, error: 'mail-analyst payload: {alertId} required' }
        const a = await getAlertById(id)
        if (!a || !(a.evidence as Record<string, unknown> | undefined)?.email) return { ok: false, source: 'error', data: null, error: 'mail message not found' }
        const d = buildMailDigest(a)
        const res = await aiJson<MailAnalystData>({ system: P.mailAnalyst.system, user: `Message digest (verdict-safe):\n${JSON.stringify(d)}` })
        const fb = mailAnalystFallback(d)
        const data: MailAnalystData = res && typeof res.read === 'string' && res.read.trim()
          ? {
              read: str(res.read, 260),
              authStory: str(res.authStory, 320) || fb.authStory,
              indicators: objArr<{ what: string; why: string }>(res.indicators, 4, { what: [130, 's'], why: [200, 's'] }) ?? fb.indicators,
              nextSteps: strArr(res.nextSteps, 4, 180),
            }
          : fb
        if (!data.nextSteps.length) data.nextSteps = fb.nextSteps
        if (!data.indicators.length) data.indicators = fb.indicators
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v42: ioa-tuning ---------- */
      case 'ioa-tuning': {
        if (!isIoaTuningPayload(payload)) return { ok: false, source: 'error', data: null, error: 'ioa-tuning payload: {modes, telemetry[], openMatches[]} required' }
        const p = payload
        const rules = IOA_RULES.slice(0, 40).map((r) => ({ id: r.id, name: r.name, severity: r.severity, behavior: str(r.behavior, 200), mitre: r.mitre.id, windowMin: r.windowMin, minEvents: r.minEvents }))
        const res = await aiJson<IoaTuningData>({
          system: P.ioaTuning.system,
          user: `Rule pack:\n${JSON.stringify(rules)}\n\nAnalyst modes: ${JSON.stringify(p.modes)}\nTelemetry: ${JSON.stringify((Array.isArray(p.telemetry) ? p.telemetry : []).slice(0, 20))}\nOpen matches: ${JSON.stringify((Array.isArray(p.openMatches) ? p.openMatches : []).slice(0, 10))}`,
        })
        const fb = ioaTuningFallback(p)
        const data: IoaTuningData = res && typeof res.headline === 'string' && res.headline.trim()
          ? {
              headline: str(res.headline, 180),
              tune: (objArr<{ rule: string; change: string; why: string }>(res.tune, 4, { rule: [90, 's'], change: [12, 's'], why: [200, 's'] }) ?? [])
                .map((t) => ({ rule: t.rule, change: (['quiet', 'balanced', 'aggressive', 'keep'].includes(t.change) ? t.change : 'keep') as IoaTuningData['tune'][number]['change'], why: t.why })),
              coverage: str(res.coverage, 260) || fb.coverage,
              watch: str(res.watch, 180) || fb.watch,
            }
          : fb
        if (!data.tune.length) data.tune = fb.tune
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v42: network-analyst ---------- */
      case 'network-analyst': {
        if (!isNetworkDigestPayload(payload)) return { ok: false, source: 'error', data: null, error: 'network-analyst payload: {flows, dns, ids, topTalkers[], dnsHot[], idsHits[], iocs[]} required' }
        const p = payload
        const res = await aiJson<NetworkAnalystData>({
          system: P.networkAnalyst.system,
          user: `Wire digest:\n${JSON.stringify({
            flows: p.flows, dns: p.dns, ids: p.ids,
            topTalkers: (Array.isArray(p.topTalkers) ? p.topTalkers : []).slice(0, 6),
            dnsHot: (Array.isArray(p.dnsHot) ? p.dnsHot : []).slice(0, 8),
            idsHits: p.idsHits.slice(0, 8),
            iocs: (Array.isArray(p.iocs) ? p.iocs : []).slice(0, 8),
            anomaly: typeof p.anomaly === 'string' ? str(p.anomaly, 80) : null,
          })}`,
        })
        const fb = networkAnalystFallback(p)
        const data: NetworkAnalystData = res && typeof res.headline === 'string' && res.headline.trim()
          ? {
              headline: str(res.headline, 180),
              findings: (objArr<{ title: string; detail: string; severity: string }>(res.findings, 4, { title: [90, 's'], detail: [260, 's'], severity: [8, 's'] }) ?? [])
                .map((f) => ({ title: f.title, detail: f.detail, severity: (['high', 'medium', 'low'].includes(f.severity) ? f.severity : 'low') as 'high' | 'medium' | 'low' })),
              pivots: strArr(res.pivots, 3, 180),
            }
          : fb
        if (!data.findings.length) data.findings = fb.findings
        if (!data.pivots.length) data.pivots = fb.pivots
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v42: playbook-advisor ---------- */
      case 'playbook-advisor': {
        const ctx = playbookCtx(await getFullState())
        const res = await aiJson<PlaybookAdvisorData>({
          system: P.playbookAdvisor.system,
          user: `Playbook catalog:\n${JSON.stringify(PLAYBOOKS.map((pb) => ({ id: pb.id, title: pb.title, scope: pb.appliesTo, severity: pb.severity })))}\n\nOpen alerts + matching:\n${JSON.stringify(ctx.rows.slice(0, 24))}`,
        })
        const fb = playbookAdvisorFallback(ctx)
        const data: PlaybookAdvisorData = res && typeof res.headline === 'string' && res.headline.trim()
          ? {
              headline: str(res.headline, 180),
              covered: objArr<{ alert: string; playbook: string }>(res.covered, 4, { alert: [130, 's'], playbook: [100, 's'] }) ?? fb.covered,
              gaps: objArr<{ need: string; why: string }>(res.gaps, 3, { need: [130, 's'], why: [200, 's'] }) ?? fb.gaps,
              improve: strArr(res.improve, 3, 200),
            }
          : fb
        if (!data.improve.length) data.improve = fb.improve
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v42: coldcase-review ---------- */
      case 'coldcase-review': {
        const id = str((payload as { id?: unknown })?.id, 40)
        if (!id) return { ok: false, source: 'error', data: null, error: 'coldcase-review payload: {id} required' }
        const d = await coldcaseDigest(id)
        if (!d) return { ok: false, source: 'error', data: null, error: 'cold case not found' }
        const res = await aiJson<ColdcaseReviewData>({ system: P.coldcaseReview.system, user: `Archived case (verdict-safe snapshot):\n${JSON.stringify(d)}` })
        const fb = coldcaseReviewFallback(d)
        const data: ColdcaseReviewData = res && typeof res.story === 'string' && res.story.trim()
          ? {
              story: str(res.story, 520),
              leads: objArr<{ lead: string; why: string }>(res.leads, 3, { lead: [90, 's'], why: [200, 's'] }) ?? fb.leads,
              lesson: str(res.lesson, 240) || fb.lesson,
              reopen: str(res.reopen, 240) || fb.reopen,
            }
          : fb
        if (!data.leads.length) data.leads = fb.leads
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v42: framework-tutor ---------- */
      case 'framework-tutor': {
        const id = str((payload as { techniqueId?: unknown })?.techniqueId, 12)
        const tech = ATTACK_TECHNIQUES.find((t) => t.id === id)
        if (!tech) return { ok: false, source: 'error', data: null, error: 'framework-tutor payload: {techniqueId} (a known ATT&CK technique id) required' }
        const templates = templateRefsFor(tech.id)
        const res = await aiJson<FrameworkTutorData>({ system: P.frameworkTutor.system, user: `Technique:\n${JSON.stringify(tech)}\n\nPlatform templates exercising it:\n${JSON.stringify(templates)}` })
        const fb = frameworkTutorFallback(tech, templates)
        const onShift = res?.onShift as { l1?: unknown; l2?: unknown; l3?: unknown } | undefined
        const data: FrameworkTutorData = res && typeof res.plain === 'string' && res.plain.trim()
          ? {
              plain: str(res.plain, 320),
              onShift: {
                l1: str(onShift?.l1, 200) || fb.onShift.l1,
                l2: str(onShift?.l2, 200) || fb.onShift.l2,
                l3: str(onShift?.l3, 200) || fb.onShift.l3,
              },
              detect: strArr(res.detect, 3, 220),
              here: str(res.here, 220) || fb.here,
            }
          : fb
        if (!data.detect.length) data.detect = fb.detect
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v42: home-guide ---------- */
      case 'home-guide': {
        const ctx = await homeGuideContext()
        const res = await aiJson<HomeGuideData>({
          system: P.homeGuide.system,
          user: `Analyst snapshot:\n${JSON.stringify({
            triages: ctx.state.progress.totalTriages, correct: ctx.state.progress.correctTriages, accuracy: ctx.state.metrics.accuracy,
            streak: ctx.state.progress.streak, xp: ctx.state.progress.xp, shiftActive: ctx.state.shift.active,
            openCriticals: ctx.openCrit, openAlerts: ctx.state.alerts.filter((x) => x.status !== 'Resolved').length,
            academy: { lessonsDone: ctx.academy.doneCount, total: ctx.academy.totalLessons, next: `${ctx.academy.nextTrack} → ${ctx.academy.nextLesson}` },
            readiness: ctx.ready.map((r) => ({ level: r.level, ready: r.ready })),
            engineRecommendations: ctx.recs.map((r) => ({ label: r.label, reason: r.reason })),
            coldCases: ctx.coldCount,
          })}`,
        })
        const fb = homeGuideFallback(ctx)
        const whereOk = /^(home|triage|training|academy|hunt|interview|coldcase|career|terminal)$/
        const data: HomeGuideData = res && typeof res.now === 'string' && res.now.trim()
          ? {
              now: str(res.now, 130),
              nowWhy: str(res.nowWhy, 220) || fb.nowWhy,
              path: (objArr<{ step: string; where: string }>(res.path, 3, { step: [100, 's'], where: [12, 's'] }) ?? fb.path).map((x) => ({ step: x.step, where: whereOk.test(x.where) ? x.where : 'home' })),
              tip: str(res.tip, 200) || fb.tip,
            }
          : fb
        if (!data.path.length) data.path = fb.path
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v45: graph-correlator (link-analysis workbench) ---------- */
      case 'graph-correlator': {
        const p = payload as { scope?: unknown; incidentId?: unknown }
        const scope = p?.scope === 'incident' ? 'incident' : p?.scope === 'pool' ? 'pool' : null
        if (!scope) return { ok: false, source: 'error', data: null, error: 'graph-correlator payload: {scope: "pool"|"incident", incidentId?} required' }
        const state = await getFullState()
        let alerts = state.alerts
        let incidentTitle: string | undefined
        if (scope === 'incident') {
          const iid = str(p?.incidentId, 40)
          const inc = state.incidents.find((i) => i.id === iid)
          if (!inc) return { ok: false, source: 'error', data: null, error: 'incident not found' }
          incidentTitle = inc.title
          const ids = new Set(inc.relatedAlerts)
          alerts = state.alerts.filter((a) => ids.has(a.id))
        }
        // verdict-safe by construction: only board-visible fields cross the wire
        const incidentIds = new Set(state.incidents.flatMap((i) => i.relatedAlerts))
        const d = buildGraphDigest(scope, alerts, { incidentTitle, incidentAlertIds: incidentIds })
        const res = await aiJson<GraphCorrelatorData>({
          system: P.graphCorrelator.system,
          user: `Correlation digest (${scope}${incidentTitle ? ` — incident "${incidentTitle}"` : ' — live queue'}):
${JSON.stringify(d)}`,
        })
        const fb = graphCorrelatorFallback(d)
        const data: GraphCorrelatorData = res && typeof res.headline === 'string' && res.headline.trim()
          ? {
              headline: str(res.headline, 180),
              clusters: (objArr<{ entities: string; read: string; strength: string }>(res.clusters, 4, { entities: [70, 's'], read: [220, 's'], strength: [8, 's'] }) ?? fb.clusters)
                .map((c) => ({ entities: c.entities, read: c.read, strength: (['high', 'medium', 'low'].includes(c.strength) ? c.strength : 'low') as GraphCorrelatorData['clusters'][number]['strength'] })),
              pivots: strArr(res.pivots, 3, 200),
              caution: str(res.caution, 200) || fb.caution,
            }
          : fb
        if (!data.clusters.length) data.clusters = fb.clusters
        if (!data.pivots.length) data.pivots = fb.pivots
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v47: handover-writer (dashboard shift handover) ---------- */
      case 'handover-writer': {
        const ctx = await handoverContext()
        const res = await aiJson<HandoverWriterData>({ system: P.handoverWriter.system, user: `Shift window + queue record:\n${JSON.stringify({
          window: { startedAt: ctx.shift.startedAt ?? null, endedAt: ctx.shift.endedAt ?? null, active: ctx.shift.active, triaged: ctx.shift.triageDuringShift, correct: ctx.shift.correctDuringShift, accuracyPct: ctx.shift.triageDuringShift ? Math.round((ctx.shift.correctDuringShift / ctx.shift.triageDuringShift) * 100) : null },
          open: { total: ctx.open.length, criticals: ctx.crit.map((a) => `${a.id} [${a.severity}] ${a.title}`), escalations: ctx.escalated.map((a) => `${a.id} ${a.title}`), unclassified: ctx.unclassified.length, oldest: ctx.oldest ? `${ctx.oldest.id} [${ctx.oldest.severity}] ${ctx.oldest.title}, age ${ageMin(ctx.oldest)}m` : null },
          incidents: ctx.incidents.map((i) => `${i.id} [${i.severity}] ${i.title} — ${i.status}`),
          overall: { accuracy: ctx.state.metrics.accuracy, streak: ctx.state.progress.streak, shiftCount: ctx.state.progress.shiftCount },
        })}` })
        const fb = handoverFallback(ctx)
        const data: HandoverWriterData = res && typeof res.note === 'string' && res.note.trim()
          ? {
              headline: str(res.headline, 160) || fb.headline,
              note: str(res.note, 900),
              carryover: strArr(res.carryover, 3, 260),
              risks: strArr(res.risks, 2, 200),
            }
          : fb
        if (!data.carryover.length) data.carryover = fb.carryover
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v47: hunt-report (hunt archive debrief) ---------- */
      case 'hunt-report': {
        if (!isHuntReportPayload(payload)) return { ok: false, source: 'error', data: null, error: 'hunt-report payload: {id, title, kind, entry, findings: [{title, call}]} required' }
        const p = payload
        const clean: HuntReportPayload = {
          ...p,
          id: p.id.slice(0, 40),
          title: p.title.slice(0, 200),
          kind: p.kind.slice(0, 40),
          entry: p.entry.slice(0, 40),
          outcome: p.outcome === 'tp' || p.outcome === 'bp' || p.outcome === 'gap' ? p.outcome : null,
          candidatesCount: Math.max(0, Math.round(p.candidatesCount || 0)),
          findings: p.findings.slice(0, 40).map((f) => ({ title: f.title.slice(0, 160), call: f.call, note: typeof f.note === 'string' ? f.note.slice(0, 200) : undefined })),
          queries: Math.max(0, Math.round(p.queries || 0)),
          pivots: Math.max(0, Math.round(p.pivots || 0)),
          steps: Math.max(0, Math.round(p.steps || 0)),
          alternativesConsidered: Array.isArray(p.alternativesConsidered) ? p.alternativesConsidered.filter((x): x is string => typeof x === 'string').slice(0, 4).map((x) => x.slice(0, 120)) : undefined,
          conclusion: typeof p.conclusion === 'string' ? p.conclusion.slice(0, 400) : undefined,
        }
        const res = await aiJson<HuntReportData>({ system: P.huntReport.system, user: `Hunt session digest:\n${JSON.stringify(clean)}` })
        const fb = huntReportFallback(clean)
        const data: HuntReportData = res && typeof res.narrative === 'string' && res.narrative.trim()
          ? { narrative: str(res.narrative, 1200), assessment: str(res.assessment, 260) || fb.assessment, nextHunt: str(res.nextHunt, 220) || fb.nextHunt }
          : fb
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- v47: interview-coach (post-report drill plan) ---------- */
      case 'interview-coach': {
        if (!isInterviewCoachPayload(payload)) return { ok: false, source: 'error', data: null, error: 'interview-coach payload: {level, avg, count, answered, perTrack: [{track, label, avg, n}]} required' }
        const p = payload
        const clean: InterviewCoachPayload = {
          level: p.level.slice(0, 8),
          avg: Math.max(0, Math.min(100, p.avg)),
          count: Math.max(0, Math.round(p.count || 0)),
          answered: Math.max(0, Math.round(p.answered || 0)),
          verdictLine: typeof p.verdictLine === 'string' ? p.verdictLine.slice(0, 300) : undefined,
          voiceUsed: Boolean(p.voiceUsed),
          perTrack: p.perTrack.slice(0, 12).map((t) => ({ track: t.track.slice(0, 40), label: t.label.slice(0, 60), avg: Math.max(0, Math.min(100, t.avg)), n: Math.max(0, Math.round(t.n || 0)) })),
        }
        const res = await aiJson<InterviewCoachData>({ system: P.interviewCoach.system, user: `Panel result:\n${JSON.stringify(clean)}` })
        const fb = interviewCoachFallback(clean)
        const whereOk = /^(training|academy|interview|hunt|triage|coldcase)$/
        const data: InterviewCoachData = res && typeof res.read === 'string' && res.read.trim()
          ? {
              read: str(res.read, 260),
              drills: (objArr<{ title: string; detail: string; where: string }>(res.drills, 3, { title: [90, 's'], detail: [220, 's'], where: [12, 's'] }) ?? fb.drills).map((d) => ({ ...d, where: whereOk.test(d.where) ? d.where : 'training' })),
              focus: str(res.focus, 220) || fb.focus,
            }
          : fb
        if (!data.drills.length) data.drills = fb.drills
        return { ok: true, source: res ? 'ai' : 'fallback', data }
      }

      /* ---------- copilot ---------- */
      case 'copilot': {
        const p = payload as CopilotPayload
        if (!p || typeof p.question !== 'string' || !p.question.trim() || typeof p.view !== 'string') {
          return { ok: false, source: 'error', data: null, error: 'copilot payload: {view, question, history?} required' }
        }
        const clean: CopilotPayload = {
          view: p.view,
          question: p.question.slice(0, 1000),
          history: Array.isArray(p.history) ? p.history.slice(-6).filter((m) => m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant')).map((m) => ({ role: m.role, content: m.content.slice(0, 600) })) : [],
          alertId: typeof p.alertId === 'string' ? p.alertId.slice(0, 40) : undefined,
        }
        const { system, user } = await copilotContext(clean)
        const text = await aiChat({ system, user })
        if (!text) return { ok: false, source: 'error', data: null, error: 'AI copilot is unavailable right now — try again in a moment.' }
        return { ok: true, source: 'ai', data: { reply: text.slice(0, 4000) } }
      }

      default:
        return { ok: false, source: 'error', data: null, error: 'unknown task' }
    }
  } catch (e) {
    console.error(`[ai-tasks] task ${task} failed`, e)
    return { ok: false, source: 'error', data: null, error: 'AI task failed' }
  }
}
