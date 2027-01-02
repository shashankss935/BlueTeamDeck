import { describe, expect, test } from 'bun:test'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import * as INV_BASE from '../src/lib/soc/academy-exam-investigations'
import * as INV_V156 from '../src/lib/soc/academy-exam-investigations-v156'
import { LESSON_QUIZZES, REWIND_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { UPGRADE_QUIZZES, UPGRADE_REWINDS } from '../src/lib/soc/academy-upgrade/quizzes'
import { V197_KC } from '../src/lib/soc/academy-quiz-v197'
import { SCRIPTING_QUIZZES, SCRIPTING_REWINDS } from '../src/lib/soc/academy-quiz-scripting'
import { GCP_REWIND, M0_REWIND, M17_REWIND } from '../src/lib/soc/academy-quiz-m0-rewind'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { CERT_BENCHMARKS } from '../src/lib/soc/academy-cert-benchmarks'
import { SC200_EXAM_UPGRADES } from '../src/lib/soc/academy-exam-sc200-upgrades'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'
import { lessonQuiz, rewindQuiz } from '../src/lib/soc/academy-quiz-bank'

interface McqLike {
  q: string
  options: string[]
  answer: number
  explain?: string
}

const OPT_REF_RE = /\boptions?\s+[1-4A-D]\b|\([A-D]\)/i
const ABOVE_RE = /\b(all|none)\s+of\s+the\s+above\b/i

function audit(items: McqLike[], opts?: { allowSingleDLiteral?: boolean }) {
  let long = 0
  let over14 = 0
  let dup = 0
  let badAns = 0
  let abv = 0
  let optRef = 0
  let t1562 = 0
  let shortExp = 0
  let sumA = 0
  let sumD = 0

  for (const item of items) {
    if (item.answer < 0 || item.answer >= item.options.length) badAns++
    if (new Set(item.options).size !== item.options.length) dup++
    if (item.options.some((o) => ABOVE_RE.test(o))) abv++
    const exp = item.explain ?? ''
    if (exp.length < 60) shortExp++
    if (OPT_REF_RE.test(exp) && !(opts?.allowSingleDLiteral && /\(D\)/.test(exp))) optRef++
    if (/T1562/.test(JSON.stringify(item))) t1562++

    const ansLen = item.options[item.answer]?.length ?? 0
    const distLens = item.options.filter((_, idx) => idx !== item.answer).map((o) => o.length)
    const avgD = distLens.reduce((a, b) => a + b, 0) / Math.max(distLens.length, 1)
    sumA += ansLen
    sumD += avgD
    if (ansLen > Math.max(...distLens)) long++
    if (ansLen > avgD * 1.4) over14++
  }

  return {
    n: items.length,
    longPct: (100 * long) / Math.max(items.length, 1),
    over14Pct: (100 * over14) / Math.max(items.length, 1),
    ratio: sumA / Math.max(sumD, 1),
    dup,
    badAns,
    abv,
    optRef,
    t1562,
    shortExp,
  }
}

describe('exam quality & psychometric regression gate', () => {
  test('all 7 certification exams (1550 MCQs) have balanced options and clean ATT&CK v20.2 hygiene', () => {
    let total = 0
    for (const exam of SOC_EXAMS) {
      total += exam.questions.length
      const s = audit(exam.questions)
      expect(s.dup).toBe(0)
      expect(s.badAns).toBe(0)
      expect(s.abv).toBe(0)
      expect(s.optRef).toBe(0)
      expect(s.t1562).toBe(0)
      expect(s.shortExp).toBe(0)
      expect(s.longPct).toBeLessThanOrEqual(40)
      expect(s.over14Pct).toBe(0)
      expect(s.ratio).toBeGreaterThanOrEqual(0.92)
      expect(s.ratio).toBeLessThanOrEqual(1.08)
    }
    expect(total).toBe(1550)
  })

  test('all 130 investigation case-file questions are balanced and free of retired IDs', () => {
    const baseCases = Object.values(INV_BASE).flatMap((v) => (Array.isArray(v) ? v : [])) as McqLike[]
    const v156Cases = Object.values(INV_V156).flatMap((v) => (Array.isArray(v) ? v : [])) as McqLike[]
    expect(baseCases.length).toBe(70)
    expect(v156Cases.length).toBe(60)
    for (const items of [baseCases, v156Cases]) {
      const s = audit(items)
      expect(s.dup).toBe(0)
      expect(s.badAns).toBe(0)
      expect(s.abv).toBe(0)
      expect(s.optRef).toBe(0)
      expect(s.t1562).toBe(0)
      expect(s.shortExp).toBe(0)
      expect(s.longPct).toBeLessThanOrEqual(35)
      expect(s.over14Pct).toBe(0)
      expect(s.ratio).toBeGreaterThanOrEqual(0.92)
      expect(s.ratio).toBeLessThanOrEqual(1.08)
    }
  })

  test('all 7 upgrade quiz banks (105 MCQs) are balanced and free of shuffled option refs', () => {
    const items = [...UPGRADE_QUIZZES, ...UPGRADE_REWINDS].flatMap((e) => e.questions) as McqLike[]
    expect(items.length).toBe(105)
    const s = audit(items)
    expect(s.dup).toBe(0)
    expect(s.badAns).toBe(0)
    expect(s.abv).toBe(0)
    expect(s.optRef).toBe(0)
    expect(s.t1562).toBe(0)
    expect(s.shortExp).toBe(0)
    expect(s.longPct).toBeLessThanOrEqual(35)
    expect(s.over14Pct).toBe(0)
    expect(s.ratio).toBeGreaterThanOrEqual(0.94)
    expect(s.ratio).toBeLessThanOrEqual(1.06)
  })

  test('all practice lesson & rewind quizzes meet psychometric balance and hygiene thresholds', () => {
    const items = [...LESSON_QUIZZES, ...REWIND_QUIZZES].flatMap((e) => e.questions) as McqLike[]
    const s = audit(items)
    expect(s.dup).toBe(0)
    expect(s.badAns).toBe(0)
    expect(s.abv).toBe(0)
    expect(s.optRef).toBe(0)
    expect(s.t1562).toBe(0)
    expect(s.longPct).toBeLessThanOrEqual(40)
    expect(s.over14Pct).toBeLessThanOrEqual(2)
    expect(s.ratio).toBeGreaterThanOrEqual(0.92)
    expect(s.ratio).toBeLessThanOrEqual(1.08)
  })

  test('v197 KC (150), scripting (20), and m0/m17/gcp rewind (15) banks meet psychometric balance and optionNotes parity', () => {
    const groups: Array<{ name: string; entries: Array<{ questions: Array<McqLike & { optionNotes?: Array<string | undefined> }> }>; expected: number; maxLong: number }> = [
      { name: 'V197_KC', entries: V197_KC, expected: 150, maxLong: 40 },
      { name: 'SCRIPTING', entries: [...SCRIPTING_QUIZZES, ...SCRIPTING_REWINDS], expected: 20, maxLong: 40 },
      { name: 'M0_M17_GCP', entries: [M0_REWIND, M17_REWIND, GCP_REWIND], expected: 15, maxLong: 35 },
    ]
    for (const g of groups) {
      const items = g.entries.flatMap((e) => e.questions)
      expect(items.length).toBe(g.expected)
      const s = audit(items)
      expect(s.dup).toBe(0)
      expect(s.badAns).toBe(0)
      expect(s.abv).toBe(0)
      expect(s.optRef).toBe(0)
      expect(s.t1562).toBe(0)
      expect(s.shortExp).toBe(0)
      expect(s.longPct).toBeLessThanOrEqual(g.maxLong)
      expect(s.over14Pct).toBe(0)
      expect(s.ratio).toBeGreaterThanOrEqual(0.92)
      expect(s.ratio).toBeLessThanOrEqual(1.08)
      for (const item of items) {
        expect(item.q.length).toBeGreaterThanOrEqual(55)
        if (item.optionNotes) {
          expect(item.optionNotes.length).toBe(item.options.length)
          expect(item.optionNotes[item.answer]).toBeUndefined()
        }
      }
    }
    // Check answer-index distribution is balanced across V197_KC (no single index > 35%)
    const v197Items = V197_KC.flatMap((e) => e.questions)
    for (let idx = 0; idx < 4; idx++) {
      const count = v197Items.filter((q) => q.answer === idx).length
      expect(count / v197Items.length).toBeLessThanOrEqual(0.35)
    }
  })

  test('all 202 academy lessons across 7 tracks carry 100% Academy 5.0/6.0 study dimensions', () => {
    expect(ACADEMY_TRACKS.length).toBe(7)
    let total = 0
    for (const track of ACADEMY_TRACKS) {
      for (const lesson of track.lessons) {
        total++
        expect(lesson.intro?.length).toBeGreaterThan(20)
        expect(lesson.objectives.length).toBeGreaterThan(0)
        expect(lesson.baseline?.length).toBeGreaterThan(0)
        expect(lesson.evidence?.length).toBeGreaterThan(0)
        expect(lesson.worked).toBeDefined()
        expect(lesson.practice).toBeDefined()
        expect(lesson.interview?.length).toBeGreaterThan(0)
        expect(lesson.refs?.length).toBeGreaterThan(0)
        expect(lesson.summary?.keyPoints.length).toBeGreaterThan(0)
        expect(lesson.takeaway?.length).toBeGreaterThan(20)
      }
    }
    expect(total).toBe(202)
  })

  test('all 7 market cert benchmarks and 70 SC-200 / CySA+ V4 exam upgrades are wired cleanly', () => {
    expect(CERT_BENCHMARKS.length).toBe(7)
    for (const track of ACADEMY_TRACKS) {
      const b = CERT_BENCHMARKS.find((x) => x.trackCode === track.code)
      expect(b).toBeDefined()
      expect(b!.domains.length).toBeGreaterThanOrEqual(3)
      expect(b!.examTraps.length).toBeGreaterThanOrEqual(4)
      expect(b!.cheatSheet.length).toBeGreaterThanOrEqual(4)
    }
    let upgraded = 0
    for (const exam of SOC_EXAMS) {
      const patches = SC200_EXAM_UPGRADES[exam.id]
      expect(patches.length).toBe(10)
      upgraded += patches.length
      const answerDist = [0, 0, 0, 0]
      for (const p of patches) {
        const live = exam.questions[p.index]!
        expect(live.topic).toBe(p.topic)
        expect(live.q).toBe(p.q)
        answerDist[live.answer]++
      }
      // Every exam's 10 upgraded items span at least 3 distinct answer positions
      expect(answerDist.filter((c) => c > 0).length).toBeGreaterThanOrEqual(3)
    }
    expect(upgraded).toBe(70)
  })

  test('every academy lesson has a KC quiz, every module has a rewind quiz, and all 7 tracks cover required exam concepts', () => {
    for (const track of ACADEMY_TRACKS) {
      for (const lesson of track.lessons) {
        expect(lessonQuiz(lesson.id)).toBeDefined()
      }
      const extras = ACADEMY_MODULES[track.code]
      expect(extras).toBeDefined()
      for (const mod of extras!.modules) {
        expect(rewindQuiz(mod.id)).toBeDefined()
      }
    }

    const REQUIRED: Record<string, string[]> = {
      'SOC-101': ['ClickFix', '7045', '4697', 'DMARC', 'DeviceProcessEvents', '800-61', 'TLP 2.0', '4624', 'Logon Type 9', 'public AI', 'quishing', 'SY0-701', 'revocation'],
      'SOC-201': ['ProcessGuid', 'ASR', 'Audit mode', 'device-code', 'Purview', 'Unified Audit', 'MicrosoftGraphActivityLogs', 'EPSS', 'KEV', 'SBOM', 'TA0112', 'T1685', 'CS0-004', 'Attack Disruption', 'hallucinat'],
      'SOC-301': ['NRT', '_GetWatchlist', 'Data Lake', 'summary rule', 'Sentinel Graph', 'hunting graph', 'Automation Rule', 'Logic App', 'MAD', 'median', 'Amcache', 'SRUM', 'Sysmon', 'Security Copilot', 'T1698'],
      'NET-401': ['same-VLAN', 'SPAN', 'asymmetric', 'Kerberoast', 'rc4-hmac', 'KDC_ERR_S_PRINCIPAL_UNKNOWN', 'BPF', '1:100', 'Happy Eyeballs', 'privacy', 'JA4', 'quic.log', 'split-tunnel'],
      'CLOUD-401': ['AADServicePrincipalSignInLogs', 'MicrosoftGraphActivityLogs', 'Purview', 'New-InboxRule', 'SCP', 'Data Access', 'Admin Activity', 'AZUREADSSOACC', 'ADFS', 'report-only', 'would-block', 'Attack Disruption', 'pods/exec', 'pull_request_target', 'T1677'],
      'DET-401': ['AMA', 'Data Collection Rule', 'Event Filter Set', 'XPath', 'Automation Rule', 'Logic App', 'NRT', 'ingestion lag', 'field-population', 'benign corpus', 'exclusion', '0x5A4D', 'uint16', 'eBPF', 'TA0112', 'T1685', 'DETxxxx', 'ANxxxx'],
      'CTI-401': ['PIR', 'Admiralty', 'E4', 'ACH', 'behavioral envelope', 'observed', 'assessed', 'AMBER+STRICT', 'TLP:CLEAR', 'valid_until', 'STIX 2.1', 'BLUF', 'stealer-log', 'honeytoken', 'Lumma', 'confidence laundering'],
    }
    for (const track of ACADEMY_TRACKS) {
      const blob = JSON.stringify(track).toLowerCase()
      const missing = (REQUIRED[track.code] ?? []).filter((req) => !blob.includes(req.toLowerCase()))
      expect(missing).toEqual([])
    }
  })
})
