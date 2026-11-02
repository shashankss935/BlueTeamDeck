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
    switch (body.type) {
      case 'classify': return NextResponse.json(await classifyAlert(body.alertId, body.classification))
      case 'investigate': return NextResponse.json(await startInvestigation(body.alertId))
      case 'note': return NextResponse.json(await addNote(body.alertId, body.text))
      case 'alert-delete': return NextResponse.json(deleteAlert(body.alertId))
      case 'escalate': return NextResponse.json(await escalateAlert(body.alertId, body.tier))
      case 'resolve': return NextResponse.json(await resolveAlert(body.alertId))
      case 'track-view': return NextResponse.json(trackView(body.alertId, body.tab))
      case 'open-peer': return NextResponse.json(openPeerAlert(body.alertId))
      case 'check-item': return NextResponse.json(checkListItem(body.alertId, body.item))
      case 'contain': return NextResponse.json(await executeContainment(body.alertId, body.action))
      case 'adjust-severity': return NextResponse.json(await adjustSeverity(body.alertId, body.severity as Severity, body.justification))
      case 'closure-summary': return NextResponse.json(await saveClosureSummary(body.alertId, body.summary))
      case 'campaign-incident': return NextResponse.json(await createCampaignIncident(body.chainId))
      case 'incident-step': return NextResponse.json(await incidentStep(body.incidentId, body.stepId))
      case 'incident-lessons': return NextResponse.json(await incidentLessons(body.incidentId, body.lessons))
      case 'incident-comment': return NextResponse.json(incidentComment(body.incidentId, body.text))
      case 'incident-close': return NextResponse.json(await incidentClose(body.incidentId))
      case 'playbook-step': return NextResponse.json(await playbookStepDone(body.playbookId, body.stepId))
      case 'playbook-add-step': return NextResponse.json(await playbookAddStep(body.playbookId, body.title, body.description))
      case 'playbook-remove-step': return NextResponse.json(await playbookRemoveStep(body.stepId))
      case 'vuln-assign': return NextResponse.json(await assignVuln(body.vulnId, body.team))
      case 'vuln-status': return NextResponse.json(await setVulnStatus(body.vulnId, body.status))
      case 'lesson-complete': return NextResponse.json(await completeLesson(body.lessonId))
      case 'quiz-complete': return NextResponse.json(await completeQuiz(body.moduleId, body.score, body.total))
      case 'shift': return NextResponse.json(await shiftAction(body.action))
      case 'guided-mode': return NextResponse.json(await setGuidedMode(body.enabled))
      case 'reset': return NextResponse.json(await resetProgress())
      default: return NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
    }
  } catch (e) {
    console.error('[api/soc/action]', e)
    return NextResponse.json({ ok: false, message: 'action failed' }, { status: 500 })
  }
}
