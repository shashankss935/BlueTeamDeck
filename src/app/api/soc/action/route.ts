import { NextRequest, NextResponse } from 'next/server'
import type { GroundTruth, Severity } from '@/lib/soc/shared/ids'
import type { VmScanType, VmStatus } from '@/lib/soc/vuln-mgmt'
import {
  classifyAlert, escalateAlert, resolveAlert, startInvestigation, addNote, deleteAlert,
  incidentStep, incidentLessons, incidentClose, incidentComment,
  playbookStepDone, playbookAddStep, playbookRemoveStep, playbookCreate, playbookDeleteCustom, playbookMoveStep,
  vmAssign, vmSetStatus, vmNote, vmRiskAccept, vmFalsePositive, vmScanStart, vmScanCancel,
  completeLesson,
  shiftAction, setGuidedMode, resetProgress,
  trackView, openPeerAlert, checkListItem, executeContainment, toggleClosureCheck,
  adjustSeverity, saveClosureSummary, createCampaignIncident, createManualIncident,
  redactAlert, reportPhishAlert, mailGatewayAction, setTargetTrack,
  newShiftQueue,
} from '@/lib/soc/store'
import { guard } from '@/lib/soc/request-guard'
import { userForRequest } from '@/lib/soc/auth'
import { gateLesson } from '@/lib/soc/academy-prereq-gate'
import type { ActionOutcome } from '@/lib/soc/store'
import type { ProofSubmission } from '@/lib/soc/proof-board'
import { gradeModuleLab } from '@/lib/soc/module-labs-server'
import { recordWorkspaceOutcomeFor, type WorkspaceOutcomeKind } from '@/lib/soc/academy-user'
import { guestModuleAllowed, guestActionModule } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

type Action =
  | { type: 'classify'; alertId: string; classification: GroundTruth; confidence?: number; guideMode?: string; discriminatingEvidence?: string; proof?: ProofSubmission | null }
  | { type: 'investigate'; alertId: string }
  | { type: 'note'; alertId: string; text: string }
  | { type: 'alert-delete'; alertId: string }
  | { type: 'escalate'; alertId: string; tier: number }
  | { type: 'resolve'; alertId: string }
  | { type: 'track-view'; alertId: string; tab: string }
  | { type: 'open-peer'; alertId: string }
  | { type: 'check-item'; alertId: string; item: string }
  | { type: 'contain'; alertId: string; action: string; phase?: 'contain' | 'eradicate' | 'recover' }
  | { type: 'closure-check'; alertId: string; item: string }
  | { type: 'adjust-severity'; alertId: string; severity: string; justification: string }
  | { type: 'closure-summary'; alertId: string; summary: string }
  | { type: 'report-phish'; alertId: string }
  | { type: 'mail-gw'; alertId: string; action: 'quarantine' | 'release' | 'purge' }
  | { type: 'set-goal-track'; trackId: string | null }
  | { type: 'campaign-incident'; chainId: string }
  | { type: 'incident-create'; title: string; severity: string; alertIds?: string[] }
  | { type: 'incident-step'; incidentId: string; stepId: string }
  | { type: 'incident-lessons'; incidentId: string; lessons: string }
  | { type: 'incident-comment'; incidentId: string; text: string }
  | { type: 'incident-close'; incidentId: string }
  | { type: 'playbook-step'; playbookId: string; stepId: string }
  | { type: 'playbook-add-step'; playbookId: string; title: string; description: string }
  | { type: 'playbook-remove-step'; stepId: string }
  | { type: 'playbook-create'; title: string; description: string; severity: string; appliesTo: string[]; steps: Array<{ title: string; description: string }> }
  | { type: 'playbook-delete'; playbookId: string }
  | { type: 'playbook-move-step'; stepId: string; dir: 'up' | 'down' }
  | { type: 'vm-assign'; findingId: string; team: string }
  | { type: 'vm-status'; findingId: string; status: VmStatus }
  | { type: 'vm-note'; findingId: string; text: string }
  | { type: 'vm-risk-accept'; findingId: string; justification: string; days: number; approver: string }
  | { type: 'vm-fp'; findingId: string; justification: string }
  | { type: 'vm-scan-start'; zone: string; scanType: VmScanType }
  | { type: 'vm-scan-cancel'; scanId: string }
  | { type: 'lesson-complete'; lessonId: string }
  | { type: 'quiz-complete'; moduleId: string; score: number; total: number }
  | { type: 'shift'; action: 'start' | 'end' }
  | { type: 'new-shift-queue' }
  | { type: 'guided-mode'; enabled: boolean }
  | { type: 'reset' }
  | { type: 'module-lab'; labId: string; choice: string; confidence?: number | null; proof?: ProofSubmission | null }

export async function POST(req: NextRequest) {
  // v199 U2: platform-wide guard — per-IP throttle (120/min covers the
  // busiest legit shift: multi-classify runs ~40 actions in a burst)
  // + 64 KiB body cap. Field-level truth stays in the switch below.
  const g = await guard(req, { route: 'action', limit: 120, windowMs: 60_000 })
  if (!g.ok) return NextResponse.json(await g.response!.json(), { status: g.response!.status })
  const body = (g.body ?? {}) as Action
  // v213 (MULTIUSER): academy writes (lesson-complete) bank to the
  // signed-in learner's namespace; everything else is the shared
  // simulation floor either way.
  const actor = await userForRequest(req)
  // v256 (GUEST ALLOWLIST): the shared action surface spans several
  // modules — a module-limited guest only runs the allowed ones.
  // The default guest link has no allowlist (full access); this only
  // bites when the admin explicitly limited the specific link.
  if (actor?.isGuest && !guestModuleAllowed(actor, guestActionModule(String((body as { type?: unknown }).type ?? '')))) {
    return NextResponse.json({ ok: false, kind: 'bad', message: `This guest link is limited to: ${actor.guestAllowedModules!.join(', ')} — that action belongs to a module outside the limit. Ask the admin who shared it to widen the limit.` }, { status: 403 })
  }
  // AUDIT 2026-12-31 (MUST 8 — shared simulation floor): guests are
  // temporary visitors; they never mutate the shared floor destructively.
  // Deleting alerts, purging mail, closing incidents and deleting
  // playbooks affect every account on the floor — learner workflows keep
  // them, guests do not.
  if (actor?.isGuest && ['alert-delete', 'mail-gw', 'incident-close', 'playbook-delete', 'playbook-remove-step', 'new-shift-queue'].includes(String((body as { type?: unknown }).type ?? ''))) {
    return NextResponse.json({ ok: false, kind: 'bad', message: 'Guest links cannot delete shared-floor content (alerts, mail, incidents, playbooks). Ask the admin who shared the link for a learner account.' }, { status: 403 })
  }
  try {
    // v13: every action result that carries an alert goes through redactAlert —
    // hidden grading truth never leaves the server pre-classification.
    const ship = (r: ActionOutcome) => {
      if (r && typeof r === 'object' && r.alert) r.alert = redactAlert(r.alert as never)
      return NextResponse.json(r)
    }
    // Personal workspace counters bank to the actor's own profile row.
    // The alert/incident queue itself is the shared simulation floor;
    // verdicts/accuracy/streak/XP shown as personal progress are not.
    const bank = async (kind: WorkspaceOutcomeKind, r: ActionOutcome, extra: { correct?: boolean; targetTrack?: string | null; guidedMode?: boolean } = {}) => {
      if (actor && r?.ok) {
        await recordWorkspaceOutcomeFor(actor, { kind, xpDelta: r.xpDelta ?? 0, ...extra }).catch(() => null)
      }
      return ship(r)
    }
    switch (body.type) {
      case 'classify': {
        // v233: verdicts through the API are proof-gated server-side.
        // Missing proof is rejected here; insufficient proof is rejected
        // in classifyAlert against the severity-scaled minimum.
        if (!body.proof) return NextResponse.json({ ok: false, kind: 'bad', message: 'Proof gate: pin evidence on the proof board (FOR/AGAINST/UNKNOWN), complete the falsification check, and state confidence before submitting a verdict.' }, { status: 400 })
        { const r = await classifyAlert(body.alertId, body.classification, body.confidence, { mode: body.guideMode, discriminatingEvidence: body.discriminatingEvidence, proof: body.proof }); return bank('classify', r, { correct: !!(r.alert as { classificationCorrect?: boolean } | undefined)?.classificationCorrect }) }
      }
      case 'investigate': return ship(await startInvestigation(body.alertId))
      case 'note': return ship(await addNote(body.alertId, body.text))
      case 'alert-delete': return ship(deleteAlert(body.alertId))
      case 'escalate': return bank('escalate', await escalateAlert(body.alertId, body.tier))
      case 'resolve': return ship(await resolveAlert(body.alertId))
      case 'track-view': return ship(trackView(body.alertId, body.tab))
      case 'open-peer': return ship(openPeerAlert(body.alertId))
      case 'check-item': return ship(checkListItem(body.alertId, body.item))
      case 'contain': return ship(await executeContainment(body.alertId, body.action, body.phase))
      case 'closure-check': return ship(await toggleClosureCheck(body.alertId, body.item))
      case 'adjust-severity': return ship(await adjustSeverity(body.alertId, body.severity as Severity, body.justification))
      case 'closure-summary': return ship(await saveClosureSummary(body.alertId, body.summary))
      case 'report-phish': return ship(await reportPhishAlert(body.alertId))
      case 'mail-gw': return ship(await mailGatewayAction(body.alertId, body.action))
      case 'set-goal-track': return bank('goal-track', await setTargetTrack(body.trackId), { targetTrack: body.trackId })
      case 'campaign-incident': return ship(await createCampaignIncident(body.chainId))
      case 'incident-create': return ship(await createManualIncident(body.title, body.severity as Severity, body.alertIds ?? []))
      case 'incident-step': return ship(await incidentStep(body.incidentId, body.stepId))
      case 'incident-lessons': return ship(await incidentLessons(body.incidentId, body.lessons))
      case 'incident-comment': return ship(incidentComment(body.incidentId, body.text))
      case 'incident-close': return bank('incident-close', await incidentClose(body.incidentId))
      case 'playbook-step': return bank('playbook-step', await playbookStepDone(body.playbookId, body.stepId))
      case 'playbook-add-step': return ship(await playbookAddStep(body.playbookId, body.title, body.description))
      case 'playbook-remove-step': return ship(await playbookRemoveStep(body.stepId))
      case 'playbook-create': return ship(await playbookCreate({ title: body.title, description: body.description, severity: body.severity, appliesTo: body.appliesTo, steps: body.steps }))
      case 'playbook-delete': return ship(await playbookDeleteCustom(body.playbookId))
      case 'playbook-move-step': return ship(await playbookMoveStep(body.stepId, body.dir))
      case 'vm-assign': return ship(await vmAssign(body.findingId, body.team))
      case 'vm-status': return ship(await vmSetStatus(body.findingId, body.status))
      case 'vm-note': return ship(await vmNote(body.findingId, body.text))
      case 'vm-risk-accept': return ship(await vmRiskAccept(body.findingId, body.justification, body.days, body.approver))
      case 'vm-fp': return ship(await vmFalsePositive(body.findingId, body.justification))
      case 'vm-scan-start': return ship(await vmScanStart(body.zone, body.scanType))
      case 'vm-scan-cancel': return ship(await vmScanCancel(body.scanId))
      case 'lesson-complete': {
        // v213 (G6): the module unlock chain gates lesson completion too
        const g = await gateLesson(String(body.lessonId ?? ''), actor)
        if (!g.ok) return NextResponse.json({ ok: false, locked: true, message: g.message }, { status: 403 })
        return ship(await completeLesson(body.lessonId, actor))
      }
      // v67: 'quiz-complete' REMOVED — it accepted a client-supplied score and
      // paid XP on it (a perfect certification exam for free). Quizzes and
      // exams are graded server-side by /api/soc/academy/quiz and
      // /api/soc/academy/exam, which call the same completeQuiz internally.
      case 'shift': { const r = await shiftAction(body.action); return body.action === 'end' ? bank('shift-end', r) : ship(r) }
      // v215 (A6): the Triage control bar's fresh-queue button
      case 'new-shift-queue': return ship(newShiftQueue())
      case 'guided-mode': return bank('guided-mode', await setGuidedMode(body.enabled), { guidedMode: body.enabled })
      // v223 (AUTH WALL): reset wipes the learner profile — the one
      // truly destructive debug action. It now requires the acting
      // session to hold the ADMIN ROLE (server-enforced, fresh from the
      // User row on every request). The old shared admin-token gate is
      // retired from routing; a learner has NO path to this action.
      case 'reset': {
        if (actor?.role !== 'ADMIN') return NextResponse.json({ ok: false, message: 'admin only' }, { status: 403 })
        return ship(await resetProgress())
      }
      case 'module-lab': {
        // v234 (Batches 5-11): module conclusions are proof-gated and
        // graded server-side; answer keys never ship to the client.
        const r = gradeModuleLab(String(body.labId ?? ''), String(body.choice ?? ''), body.confidence ?? null, body.proof ?? null)
        return NextResponse.json(r, { status: r.ok ? 200 : 400 })
      }
      default: return NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
    }
  } catch (e) {
    console.error('[api/soc/action]', e)
    return NextResponse.json({ ok: false, message: 'action failed' }, { status: 500 })
  }
}
