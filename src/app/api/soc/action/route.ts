import { NextRequest, NextResponse } from 'next/server'
import type { GroundTruth, Severity } from '@/lib/soc/shared/ids'
import type { VulnStatus } from '@/lib/soc/intel'
import {
  classifyAlert, escalateAlert, resolveAlert, startInvestigation, addNote, deleteAlert,
  incidentStep, incidentLessons, incidentClose, incidentComment,
  playbookStepDone, playbookAddStep, playbookRemoveStep,
  assignVuln, setVulnStatus,
  completeLesson, completeQuiz,
  shiftAction, setGuidedMode, resetProgress,
  trackView, openPeerAlert, checkListItem, executeContainment,
  adjustSeverity, saveClosureSummary, createCampaignIncident,
  redactAlert,
} from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

type Action =
  | { type: 'classify'; alertId: string; classification: GroundTruth }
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
  | { type: 'campaign-incident'; chainId: string }
  | { type: 'incident-step'; incidentId: string; stepId: string }
  | { type: 'incident-lessons'; incidentId: string; lessons: string }
  | { type: 'incident-comment'; incidentId: string; text: string }
  | { type: 'incident-close'; incidentId: string }
  | { type: 'playbook-step'; playbookId: string; stepId: string }
  | { type: 'playbook-add-step'; playbookId: string; title: string; description: string }
  | { type: 'playbook-remove-step'; stepId: string }
  | { type: 'vuln-assign'; vulnId: string; team: string }
  | { type: 'vuln-status'; vulnId: string; status: VulnStatus }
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
    const ship = (r: Record<string, unknown>) => {
      if (r && typeof r === 'object' && r.alert) r.alert = redactAlert(r.alert as never)
      return NextResponse.json(r)
    }
    switch (body.type) {
      case 'classify': return ship(await classifyAlert(body.alertId, body.classification))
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
      case 'campaign-incident': return ship(await createCampaignIncident(body.chainId))
      case 'incident-step': return ship(await incidentStep(body.incidentId, body.stepId))
      case 'incident-lessons': return ship(await incidentLessons(body.incidentId, body.lessons))
      case 'incident-comment': return ship(incidentComment(body.incidentId, body.text))
      case 'incident-close': return ship(await incidentClose(body.incidentId))
      case 'playbook-step': return ship(await playbookStepDone(body.playbookId, body.stepId))
      case 'playbook-add-step': return ship(await playbookAddStep(body.playbookId, body.title, body.description))
      case 'playbook-remove-step': return ship(await playbookRemoveStep(body.stepId))
      case 'vuln-assign': return ship(await assignVuln(body.vulnId, body.team))
      case 'vuln-status': return ship(await setVulnStatus(body.vulnId, body.status))
      case 'lesson-complete': return ship(await completeLesson(body.lessonId))
      case 'quiz-complete': return ship(await completeQuiz(body.moduleId, body.score, body.total))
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
