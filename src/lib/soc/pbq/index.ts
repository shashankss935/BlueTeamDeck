// ============================================================
// v213 (A1) — PBQ banks: the per-exam pools.
//
// C1/C4/A1 contract: every exam carries ≥12 PBQs; a paper serves
//   L1→4 / L2→5 / L3→6 of them (count by the paper's level), so
//   the pool floor is 2–3× the serving size with no-replacement
//   sampling across consecutive attempts.
//
// SERVER-ONLY: banks are imported exclusively by the exam route +
// grading helpers. The browser only ever receives pbqToView()
// output (rubrics + explanations stripped — U3 contract).
// ============================================================
import type { PbqBank } from './types'
import { EASY_PBQ } from './banks/easy'
import { MEDIUM_PBQ } from './banks/medium'
import { HARD_PBQ } from './banks/hard'
import { WIRE_PBQ } from './banks/wire'
import { CLOUD_PBQ } from './banks/cloud'
import { DET_PBQ } from './banks/det'
import { CTI_PBQ } from './banks/cti'

export type PbqExamId = 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti'

export const PBQ_BANKS: Record<PbqExamId, PbqBank> = {
  easy: EASY_PBQ,
  medium: MEDIUM_PBQ,
  hard: HARD_PBQ,
  wire: WIRE_PBQ,
  cloud: CLOUD_PBQ,
  det: DET_PBQ,
  cti: CTI_PBQ,
}

export function pbqBankFor(examId: string): PbqBank | null {
  return PBQ_BANKS[examId as PbqExamId] ?? null
}
