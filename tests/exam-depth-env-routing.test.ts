// ============================================================
// Exam bank depth (+10 MCQ/bank) + practice/cert separation
// audit + AI env routing fallbacks.
//
// Honest state pinned here: after the separation wave banks hold
// 220/225 MCQs (1550 total) and PBQ pools hold 24 per exam, so
// the serving contract (60 served + C4 no-repeat margin => half
// >= 110 => bank >= 220; PBQ half >= 12 => pool >= 24) is met and
// practice/certification draw from DISJOINT pools. The UI copy
// must say so.
// ============================================================
import { describe, expect, test, afterEach } from 'bun:test'
import { readFileSync } from 'node:fs'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { EXAM_DEPTH_QUESTIONS } from '../src/lib/soc/academy-exam-depth'
import { EXAM_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation'
import { ACADEMY_EXAM_META } from '../src/lib/soc/academy-exam-meta'
import { auditAllExamBankSplits } from '../src/lib/soc/academy-exam-split'
import { modeSeparation, MCQ_MODE_SPLIT_MIN, PBQ_MODE_SPLIT_MIN } from '../src/lib/soc/pbq/serve'
import { PBQ_BANKS } from '../src/lib/soc/pbq'
import { pbqCountFor } from '../src/lib/soc/pbq/exam-shape'
import {
  resolveKimiConfig, resolveMinimaxConfig, aiEnvStatus, AI_ENV_NAMES,
} from '../src/lib/soc/nvidia-models'
import { ipHashFor } from '../src/lib/soc/auth'

const EXPECTED_COUNTS: Record<string, number> = {
  easy: 220, medium: 225, hard: 225, wire: 220, cloud: 220, det: 220, cti: 220,
}

describe('exam depth wave: +10 original MCQs per bank', () => {
  test('every bank holds 220/225 MCQs and meta counts agree (1550 total)', () => {
    let total = 0
    for (const exam of SOC_EXAMS) {
      expect(exam.questions.length).toBe(EXPECTED_COUNTS[exam.id])
      expect(ACADEMY_EXAM_META.find((m) => m.id === exam.id)!.count).toBe(exam.questions.length)
      expect(EXAM_DEPTH_QUESTIONS[exam.id]).toHaveLength(10)
      expect(EXAM_SEPARATION_QUESTIONS[exam.id]).toHaveLength(100)
      total += exam.questions.length
    }
    expect(total).toBe(1550)
  })

  test('depth questions are unique within and across banks, answers in band', () => {
    const all = SOC_EXAMS.flatMap((e) => e.questions.map((q) => q.q))
    expect(new Set(all).size).toBe(all.length) // no duplicate stems anywhere
    for (const exam of SOC_EXAMS) {
      const c = [0, 0, 0, 0]
      for (const q of exam.questions) c[q.answer]++
      for (let l = 0; l < 4; l++) {
        expect(c[l] / exam.questions.length).toBeGreaterThanOrEqual(0.2 - 1e-9)
        expect(c[l] / exam.questions.length).toBeLessThanOrEqual(0.3 + 1e-9)
      }
      for (const q of [...EXAM_DEPTH_QUESTIONS[exam.id], ...EXAM_SEPARATION_QUESTIONS[exam.id]]) {
        expect(q.options).toHaveLength(4)
        expect(q.explain.length).toBeGreaterThanOrEqual(60)
        expect(q.caseFile).toBeUndefined()
      }
    }
  })

  test('separation audit: disjoint pools now serve (bank >= 220 / PBQ >= 24)', () => {
    for (const report of auditAllExamBankSplits()) {
      expect(report.minOverlapCountAtTarget).toBe(0)
      expect(report.fullyDisjointAtTarget).toBe(true)
      // the serving contract (C4 margin) is met on every bank
      expect(report.servingContractMet).toBe(true)
      expect(report.halfSize).toBeGreaterThanOrEqual(MCQ_MODE_SPLIT_MIN)
      const pbq = PBQ_BANKS[report.examId as keyof typeof PBQ_BANKS]
      const sep = modeSeparation(report.totalMcqs, pbq.length)
      expect(sep.mcq).toBe(true)
      expect(sep.pbq).toBe(true)
      expect(report.practicePoolIds.filter((i) => report.certPoolIds.includes(i))).toEqual([])
    }
    const ui = readFileSync('src/components/soc/academy/exam-runner.tsx', 'utf8')
    expect(ui).toContain('Practice and certification draw from separate question banks')
    expect(ui).not.toContain('same question pool')
  })

  test('PBQ audit: 24 per exam, serve 4/5/6, disjoint halves of 12', () => {
    expect(pbqCountFor('L1')).toBe(4)
    expect(pbqCountFor('L2')).toBe(5)
    expect(pbqCountFor('L3')).toBe(6)
    for (const [id, bank] of Object.entries(PBQ_BANKS)) {
      expect(bank.length, id).toBe(24)
      expect(new Set(bank.map((p) => p.id)).size).toBe(24)
      // each mode half holds all 12 interaction types exactly once
      for (const half of [bank.filter((_, i) => i % 2 === 0), bank.filter((_, i) => i % 2 === 1)]) {
        expect(half).toHaveLength(PBQ_MODE_SPLIT_MIN)
        expect(new Set(half.map((p) => p.type)).size).toBe(12)
      }
    }
  })
})

describe('AI env routing fallbacks (names only, server-only)', () => {
  const KEYS = ['NVIDIA_API_KEY', 'KIMI_API_KEY', 'MINIMAX_API_KEY', 'SOC_SESSION_SALT'] as const
  const saved = new Map<string, string | undefined>()
  const setEnv = (patch: Record<string, string | undefined>) => {
    for (const k of KEYS) if (!saved.has(k)) saved.set(k, process.env[k])
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
  }
  afterEach(() => {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
    saved.clear()
  })

  test('Kimi/MiniMax fall back to the NVIDIA gateway when partner keys are absent', () => {
    setEnv({ NVIDIA_API_KEY: 'test-nvidia-key', KIMI_API_KEY: undefined, MINIMAX_API_KEY: undefined })
    const kimi = resolveKimiConfig()
    expect(kimi.configured).toBe(true)
    expect(kimi.route).toBe('nvidia')
    expect(kimi.authEnv).toBe('NVIDIA_API_KEY')
    const minimax = resolveMinimaxConfig()
    expect(minimax.configured).toBe(true)
    expect(minimax.route).toBe('nvidia')
    expect(minimax.authEnv).toBe('NVIDIA_API_KEY')
  })

  test('with no keys at all, partner legs report honestly unconfigured', () => {
    setEnv({ NVIDIA_API_KEY: undefined, KIMI_API_KEY: undefined, MINIMAX_API_KEY: undefined })
    expect(resolveKimiConfig().configured).toBe(false)
    expect(resolveMinimaxConfig().configured).toBe(false)
  })

  test('native partner keys still route natively', () => {
    setEnv({ NVIDIA_API_KEY: undefined, KIMI_API_KEY: 'test-kimi-key', MINIMAX_API_KEY: 'test-minimax-key' })
    expect(resolveKimiConfig().route).toBe('native')
    expect(resolveMinimaxConfig().route).toBe('native')
  })

  test('aiEnvStatus reports presence by name and never a value', () => {
    setEnv({ NVIDIA_API_KEY: 'test-nvidia-key', KIMI_API_KEY: undefined })
    const status = aiEnvStatus()
    expect(status.map((s) => s.name)).toEqual([...AI_ENV_NAMES])
    expect(status.find((s) => s.name === 'NVIDIA_API_KEY')!.present).toBe(true)
    expect(status.find((s) => s.name === 'KIMI_API_KEY')!.present).toBe(false)
    expect(JSON.stringify(status)).not.toContain('test-nvidia-key')
  })

  test('SOC_SESSION_SALT is read dynamically with a graceful default', () => {
    const req = new Request('http://localhost/', { headers: { 'x-forwarded-for': '203.0.113.7' } })
    setEnv({ SOC_SESSION_SALT: undefined })
    const fallbackHash = ipHashFor(req)
    expect(fallbackHash).toMatch(/^[0-9a-f]{64}$/)
    setEnv({ SOC_SESSION_SALT: 'test-salt-value' })
    const saltedHash = ipHashFor(req)
    expect(saltedHash).toMatch(/^[0-9a-f]{64}$/)
    expect(saltedHash).not.toBe(fallbackHash)
    expect(saltedHash).not.toContain('203.0.113.7')
  })
})
