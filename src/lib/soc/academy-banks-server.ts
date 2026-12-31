// ============================================================
// BlueTeamDeck SOC Simulator — SERVER-SIDE bank aggregator (v190)
//
// The single import point for every exam bank. The variant
// assembler and the cert-readiness drills draw from here; the
// banks themselves never reach the client bundle — the exam API
// serves questions stripped of answers/explanations.
// ============================================================

import type { SocExam } from './academy-types'
import { SOC_EXAMS } from './academy-exams'

export const BASE_BANKS: Record<string, SocExam> = Object.fromEntries(
  SOC_EXAMS.map((exam) => [exam.id, exam]),
)
