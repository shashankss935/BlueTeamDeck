import { NextRequest, NextResponse } from 'next/server'
import type { GroundTruth, Severity } from '@/lib/soc/shared/ids'
import type { VmScanType, VmStatus } from '@/lib/soc/vuln-mgmt'
import {
  classifyAlert, escalateAlert, resolveAlert, startInvestigation, addNote, deleteAlert,
  incidentStep, incidentLessons, incidentClose, incidentComment,
  playbookStepDone, playbookAddStep, playbookRemoveStep,
  vmAssign, vmSetStatus, vmNote, vmRiskAccept, vmFalsePositive, vmScanStart, vmScanCancel,
  completeLesson,
  shiftAction, setGuidedMode, resetProgress,
  trackView, openPeerAlert, checkListItem, executeContainment,
  adjustSeverity, saveClosureSummary, createCampaignIncident, createManualIncident,
  redactAlert, reportPhishAlert, mailGatewayAction, setTargetTrack,
} from '@/lib/soc/store'
import type { ActionOutcome } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

type Action =
  | { type: 'classify'; alertId: string; classification: GroundTruth; confidence?: number }
  | { type: 'investigate'; alertId: string }
  | { type: 'note'; alertId: string; text: string }
  | { type: 'alert-delete'; alertId: string }
  | { type: 'escalate'; alertId: string; tier: number }
  | { type: 'resolve'; alertId: string }
  | { type: 'track-view'; alertId: string; tab: string }
  | { type: 'open-peer'; alertId: string }
  | { type: 'check-item'; alertId: string; item: string }
  | { type: 'contain'; alertId: string; action: string }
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
  | { type: 'guided-mode'; enabled: boolean }
  | { type: 'reset' }

export async function POST(req: NextRequest) {
  let body: Action
  try {
    body = (await req.json()) as Action
  } catch {
    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })
  }
  try {
    // v13: every action result that carries an alert goes through redactAlert —
    // hidden grading truth never leaves the server pre-classification.
    const ship = (r: ActionOutcome) => {
      if (r && typeof r === 'object' && r.alert) r.alert = redactAlert(r.alert as never)
      return NextResponse.json(r)
    }
    switch (body.type) {
      case 'classify': return ship(await classifyAlert(body.alertId, body.classification, body.confidence))
      case 'investigate': return ship(await startInvestigation(body.alertId))
      case 'note': return ship(await addNote(body.alertId, body.text))
      case 'alert-delete': return ship(deleteAlert(body.alertId))
      case 'escalate': return ship(await escalateAlert(body.alertId, body.tier))
      case 'resolve': return ship(await resolveAlert(body.alertId))
      case 'track-view': return ship(trackView(body.alertId, body.tab))
      case 'open-peer': return ship(openPeerAlert(body.alertId))
      case 'check-item': return ship(checkListItem(body.alertId, body.item))
      case 'contain': return ship(await executeContainment(body.alertId, body.action))
      case 'adjust-severity': return ship(await adjustSeverity(body.alertId, body.severity as Severity, body.justification))
      case 'closure-summary': return ship(await saveClosureSummary(body.alertId, body.summary))
      case 'report-phish': return ship(await reportPhishAlert(body.alertId))
      case 'mail-gw': return ship(await mailGatewayAction(body.alertId, body.action))
      case 'set-goal-track': return ship(await setTargetTrack(body.trackId))
      case 'campaign-incident': return ship(await createCampaignIncident(body.chainId))
      case 'incident-create': return ship(await createManualIncident(body.title, body.severity as Severity, body.alertIds ?? []))
      case 'incident-step': return ship(await incidentStep(body.incidentId, body.stepId))
      case 'incident-lessons': return ship(await incidentLessons(body.incidentId, body.lessons))
      case 'incident-comment': return ship(incidentComment(body.incidentId, body.text))
      case 'incident-close': return ship(await incidentClose(body.incidentId))
      case 'playbook-step': return ship(await playbookStepDone(body.playbookId, body.stepId))
      case 'playbook-add-step': return ship(await playbookAddStep(body.playbookId, body.title, body.description))
      case 'playbook-remove-step': return ship(await playbookRemoveStep(body.stepId))
      case 'vm-assign': return ship(await vmAssign(body.findingId, body.team))
      case 'vm-status': return ship(await vmSetStatus(body.findingId, body.status))
      case 'vm-note': return ship(await vmNote(body.findingId, body.text))
      case 'vm-risk-accept': return ship(await vmRiskAccept(body.findingId, body.justification, body.days, body.approver))
      case 'vm-fp': return ship(await vmFalsePositive(body.findingId, body.justification))
      case 'vm-scan-start': return ship(await vmScanStart(body.zone, body.scanType))
      case 'vm-scan-cancel': return ship(await vmScanCancel(body.scanId))
      case 'lesson-complete': return ship(await completeLesson(body.lessonId))
      // v67: 'quiz-complete' REMOVED — it accepted a client-supplied score and
      // paid XP on it (a perfect certification exam for free). Quizzes and
      // exams are graded server-side by /api/soc/academy/quiz and
      // /api/soc/academy/exam, which call the same completeQuiz internally.
      case 'shift': return ship(await shiftAction(body.action))
      case 'guided-mode': return ship(await setGuidedMode(body.enabled))
      case 'reset': return ship(await resetProgress())
      default: return NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
    }
  } catch (e) {
    console.error('[api/soc/action]', e)
    return NextResponse.json({ ok: false, message: 'action failed' }, { status: 500 })
  }
}
