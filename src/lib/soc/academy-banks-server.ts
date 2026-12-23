// ============================================================
// BlueTeamDeck SOC Simulator — SERVER-SIDE bank aggregator (v190)
//
// The single import point for every exam bank. The variant
// assembler and the cert-readiness drills draw from here; the
// banks themselves never reach the client bundle — the exam API
// serves questions stripped of answers/explanations.
// ============================================================

import type { SocExam } from './academy-types'
import { EASY_EXAM } from './academy-exam-easy'
import { MEDIUM_EXAM } from './academy-exam-medium'
import { HARD_EXAM } from './academy-exam-hard'
import { WIRE_EXAM } from './academy-exam-wire'
import { CLOUD_EXAM } from './academy-exam-cloud'
import { DET_EXAM } from './academy-exam-det'
import { CTI_EXAM } from './academy-exam-cti'

export const BASE_BANKS: Record<string, SocExam> = {
  easy: EASY_EXAM, medium: MEDIUM_EXAM, hard: HARD_EXAM,
  wire: WIRE_EXAM, cloud: CLOUD_EXAM, det: DET_EXAM, cti: CTI_EXAM,
}
