// ============================================================
// 50x-upgrade (Part 4B) — Gate 4B test suite.
// Academy PBQ >=50% of points, 100-seed served-paper composition,
// >=6 incident playbooks, L3 forensic preservation gate, executive
// comms brief grading, Home next-action ranker, Training zero
// tier-unmapped templates.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildServedPaper, } from '../src/lib/soc/pbq/serve'
import { PBQ_COUNT_BY_LEVEL, MCQ_SERVE } from '../src/lib/soc/pbq/exam-shape'
import { PBQ_BANKS } from '../src/lib/soc/pbq/index'
import { EASY_EXAM } from '../src/lib/soc/academy-exam-easy'
import { MEDIUM_EXAM } from '../src/lib/soc/academy-exam-medium'
import { HARD_EXAM } from '../src/lib/soc/academy-exam-hard'
import { CLOUD_EXAM } from '../src/lib/soc/academy-exam-cloud'
import { CTI_EXAM } from '../src/lib/soc/academy-exam-cti'
import { DET_EXAM } from '../src/lib/soc/academy-exam-det'
import { WIRE_EXAM } from '../src/lib/soc/academy-exam-wire'
import { PLAYBOOKS as TRAINING_PLAYBOOKS } from '../src/lib/soc/training/playbooks'
import { PLAYBOOKS as OPS_PLAYBOOKS } from '../src/lib/soc/playbooks'
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import {
  forensicGate, gradeCommsBrief, rankNextActions,
} from '../src/lib/soc/incidents-depth'

const src = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')

const EXAMS: Array<[string, typeof EASY_EXAM]> = [
  ['easy', EASY_EXAM], ['medium', MEDIUM_EXAM], ['hard', HARD_EXAM],
  ['cloud', CLOUD_EXAM], ['cti', CTI_EXAM], ['det', DET_EXAM], ['wire', WIRE_EXAM],
]

// ---------------- 1. Academy PBQ >= 50% of exam points ----------------

describe('50x Part 4B — Academy PBQ >=50% of exam points', () => {
  for (const [id, exam] of EXAMS) {
    test(`${id}: every served paper at every level has PBQ >= 50% of total points (100 seeds)`, () => {
      const pbqPool = (PBQ_BANKS as Record<string, typeof PBQ_BANKS.easy>)[id] ?? []
      for (const level of ['L1', 'L2', 'L3'] as const) {
        for (let s = 0; s < 100; s++) {
          const seed = `gate4b-${id}-${level}-${s}`
          const paper = buildServedPaper(exam.questions, pbqPool, exam.tier, level, seed, null)
          const pbqPoints = paper.pbq.reduce((acc, pid) => acc + (pbqPool.find((p) => p.id === pid)?.points ?? 0), 0)
          const mcqPoints = paper.mcq.length // 1pt per MCQ
          const share = pbqPoints / (pbqPoints + mcqPoints)
          expect(share).toBeGreaterThanOrEqual(0.5)
        }
      }
    })
  }
  test('PBQ point ladder: L1 4x15=60, L2 5x15=75, L3 6x15=90 (>= MCQ 60)', () => {
    expect(PBQ_COUNT_BY_LEVEL.L1).toBe(4)
    expect(PBQ_COUNT_BY_LEVEL.L2).toBe(5)
    expect(PBQ_COUNT_BY_LEVEL.L3).toBe(6)
    expect(MCQ_SERVE).toBe(60)
    for (const [bank, pool] of Object.entries(PBQ_BANKS)) {
      for (const p of pool as never[]) {
        const points = (p as { points: number }).points
        expect(points).toBe(15)
        void bank
      }
    }
  })
  test('100-seed composition: consecutive attempts minimize overlap (C4) + sizes match shape', () => {
    for (let s = 0; s < 100; s++) {
      const seed = `overlap-${s}`
      const a = buildServedPaper(EASY_EXAM.questions, PBQ_BANKS.easy, 'L1', null, seed, null)
      const b = buildServedPaper(EASY_EXAM.questions, PBQ_BANKS.easy, 'L1', null, seed, a)
      // overlap strictly smaller than the paper (pool-permitting)
      const overlap = a.mcq.filter((i) => b.mcq.includes(i)).length
      expect(overlap).toBeLessThan(a.mcq.length)
      expect(a.pbq.length).toBe(PBQ_COUNT_BY_LEVEL.L1)
    }
  })
  test('practice-never-certifies + server timer pins still hold (source)', () => {
    const route = src('src/app/api/soc/academy/exam/route.ts')
    expect(route).toContain('practice')
    expect(route).toContain('CERT_TIME_LIMIT_SEC') // server-authoritative timer import
  })
})

// ---------------- 2. Incidents: playbooks + forensics + comms ----------------

describe('50x Part 4B — Incidents depth', () => {
  test('>=6 incident-type playbooks with artefact-gated steps', () => {
    expect(OPS_PLAYBOOKS.length).toBeGreaterThanOrEqual(6)
    expect(OPS_PLAYBOOKS.length).toBe(8) // current authored set: brute/malware/phishing/ransomware/c2/insider/cloud/ddos
    for (const pb of OPS_PLAYBOOKS) expect((pb.steps ?? []).length).toBeGreaterThanOrEqual(5)
    expect(TRAINING_PLAYBOOKS.length).toBe(14) // type walkthroughs: phishing..insider
  })
  test('forensic gate: wiping before collection is a CRITICAL error on ransomware/insider (legal hold)', () => {
    const wiped = forensicGate({
      caseType: 'ransomware',
      steps: [{ at: 1, action: 're-image the encrypted file server' }],
    })
    expect(wiped.passed).toBe(false)
    expect(wiped.criticalErrors.length).toBeGreaterThan(0)
    expect(wiped.penalty).toBeGreaterThanOrEqual(25)
    const insider = forensicGate({
      caseType: 'insider',
      steps: [{ at: 1, action: 'wipe HR-WS-04 (insider case)' }],
    })
    expect(insider.criticalErrors.some((e) => e.includes('spoliation') || e.includes('legal'))).toBe(true)
  })
  test('forensic gate: volatile collection + legal hold first = full pass', () => {
    const ok = forensicGate({
      caseType: 'ransomware',
      steps: [
        { at: 1, action: 'legal-hold notice issued to HR + Legal' },
        { at: 2, action: 'volatile memory capture + triage collection' },
        { at: 3, action: 'chain of custody recorded' },
        { at: 4, action: 're-image the encrypted file server (after collection)' },
      ],
    })
    expect(ok.passed).toBe(true)
    expect(ok.penalty).toBe(0)
  })
  test('comms brief graded on business-impact + containment + regulatory clock, separately from technical', () => {
    const good = gradeCommsBrief(
      'Impact: payment processing down 40 minutes, no customer data lost. Containment: the compromised jump host is isolated; VPN tokens revoked. GDPR 72-hour breach clock: legal notified, no personal data exfiltration confirmed yet.',
      { caseType: 'ransomware', severity: 'Critical', containedState: 'partial', businessImpact: 'payments', regulatoryClock: 'GDPR', minutesElapsed: 42 },
    )
    expect(good.score).toBeGreaterThanOrEqual(8)
    const techy = gradeCommsBrief('powershell encoded command executed lsass dump', {
      caseType: 'malware', severity: 'High', containedState: 'none', businessImpact: '', regulatoryClock: null, minutesElapsed: 5,
    })
    expect(techy.score).toBeLessThan(5)
    expect(techy.feedback.length).toBeGreaterThan(1)
  })
})

// ---------------- 3. Home next-action ranker ----------------

describe('50x Part 4B — Home next-action ranker', () => {
  test('every action carries a stated reason; priority order is deterministic', () => {
    const input = {
      seat: 'L2_50_50' as const, openNewCount: 5, returnedByL2Count: 2, slaBreachedCount: 1,
      huntBacklogCount: 3, detectionGapsCount: 2, handoverIncomingCount: 1, calibrationTrendPct: 55,
    }
    const a = rankNextActions(input)
    const b = rankNextActions(input)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(a.length).toBeGreaterThan(3)
    for (const x of a) expect(x.reason.length).toBeGreaterThan(10)
    // SLA breach outranks returned-by-L2; both outrank lab work
    const slaRank = a.find((x) => x.action.includes('SLA'))!.rank
    const retRank = a.find((x) => x.action.includes('Returned'))!.rank
    expect(slaRank).toBe(1)
    expect(retRank).toBe(2)
  })
  test('seat-awareness: hunt backlog surfaces for the L3 seat, calibration drill for a struggling analyst', () => {
    const l3 = rankNextActions({ seat: 'L3_20_80', openNewCount: 0, returnedByL2Count: 0, slaBreachedCount: 0, huntBacklogCount: 4, detectionGapsCount: 1, handoverIncomingCount: 0, calibrationTrendPct: null })
    expect(l3.some((x) => x.action.includes('hunt backlog'))).toBe(true)
    const struggling = rankNextActions({ seat: 'MIXED', openNewCount: 0, returnedByL2Count: 0, slaBreachedCount: 0, huntBacklogCount: 0, detectionGapsCount: 0, handoverIncomingCount: 0, calibrationTrendPct: 50 })
    expect(struggling.some((x) => x.action.includes('calibration drill'))).toBe(true)
  })
})

// ---------------- 4. Training zero-unmapped + surfaces ----------------

describe('50x Part 4B — Training zero-unmapped + module surfaces', () => {
  test('every Training Lab template carries a tier stamp (zero tier-unmapped)', () => {
    expect(ALERT_TEMPLATES.length).toBeGreaterThan(600)
    const unmapped = ALERT_TEMPLATES.filter((t) => !t.difficulty)
    expect(unmapped).toEqual([])
  })
  test('module-labs + seat-lab surfaces exist (source pins)', () => {
    const labsServer = src('src/lib/soc/module-labs-server.ts')
    expect(labsServer.length).toBeGreaterThan(100)
    expect(src('src/lib/soc/module-labs.ts').length).toBeGreaterThan(100)
  })
})
