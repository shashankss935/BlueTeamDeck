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
// ============================================================

import { getFullState, redactAlert, type PlatformAlert, type Progress, type Metrics } from '@/lib/soc/store'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-tracks'
import { skillProfile, readiness, recommendNext, type SkillProfile } from '@/lib/soc/training/engine'
import type { LevelReadiness } from '@/lib/soc/training/types'
import { calibrationReport, readTechniqueLog } from '@/lib/soc/insights'
import { buildAfterActionReport } from '@/lib/soc/after-action'
import { levelFor } from '@/lib/soc/academy'
import { QUERY_LIMITS } from '@/lib/soc/shared/siem-query'
import { aiJson, aiChat } from './ai'

export type AiTask =
  | 'briefing' | 'quiz-coach' | 'study-plan' | 'hunt-hypotheses'
  | 'incident-narrative' | 'vuln-brief' | 'career-roadmap'
  | 'nl-query' | 'copilot'

export const AI_TASKS: AiTask[] = ['briefing', 'quiz-coach', 'study-plan', 'hunt-hypotheses', 'incident-narrative', 'vuln-brief', 'career-roadmap', 'nl-query', 'copilot']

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
      ops.shift === 'active' ? 'Shift is live — keep the classification streak going' : 'Start a shift to build streak XP',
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
  const done = progress.lessonsDone ?? []
  const scores = progress.quizScores ?? {}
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
