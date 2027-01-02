// ============================================================
// v213 (A1) — PBQ banks: the per-exam pools.
//
// C1/C4/A1 contract: every exam carries 24 PBQs (12 original +
// 12 separation); a paper serves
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
import { EASY_PBQ_SEPARATION } from './banks/separation-easy'
import { MEDIUM_PBQ_SEPARATION } from './banks/separation-medium'
import { HARD_PBQ_SEPARATION } from './banks/separation-hard'
import { WIRE_PBQ_SEPARATION } from './banks/separation-wire'
import { CLOUD_PBQ_SEPARATION } from './banks/separation-cloud'
import { DET_PBQ_SEPARATION } from './banks/separation-det'
import { CTI_PBQ_SEPARATION } from './banks/separation-cti'

export type PbqExamId = 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti'

export const PBQ_BANKS: Record<PbqExamId, PbqBank> = {
  easy: [...EASY_PBQ, ...EASY_PBQ_SEPARATION],
  medium: [...MEDIUM_PBQ, ...MEDIUM_PBQ_SEPARATION],
  hard: [...HARD_PBQ, ...HARD_PBQ_SEPARATION],
  wire: [...WIRE_PBQ, ...WIRE_PBQ_SEPARATION],
  cloud: [...CLOUD_PBQ, ...CLOUD_PBQ_SEPARATION],
  det: [...DET_PBQ, ...DET_PBQ_SEPARATION],
  cti: [...CTI_PBQ, ...CTI_PBQ_SEPARATION],
}

export function pbqBankFor(examId: string): PbqBank | null {
  return PBQ_BANKS[examId as PbqExamId] ?? null
}
