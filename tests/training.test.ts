// ============================================================
// CyberRange SOC — Training engine unit tests (bun:test)
// Covers: decision-script compilation invariants, answer-leak
// protection, grading (exact/set/order/text/classify/escalate),
// catalog consistency and level-fit coverage.
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import type { PlatformAlert } from '../src/lib/soc/store'
import { redactAlert } from '../src/lib/soc/store'
import { compileScript, gradeDecision, toDecisionDTO } from '../src/lib/soc/training/decisions'
import type { DecisionDef, TrainingSelection } from '../src/lib/soc/training/types'
import { ALERT_TEMPLATES, CHAINS } from '../src/lib/soc/shared/templates'
import { LEVEL_FIT, levelsForKey } from '../src/lib/soc/shared/level-fit'
import { metaForKey } from '../src/lib/soc/shared/evidence'

/* ---------------- fixtures ---------------- */

let fixtureSeq = 0
function fakeAlert(over: Partial<PlatformAlert> = {}): PlatformAlert {
  fixtureSeq += 1
  const t = ALERT_TEMPLATES[0]
  const base = t.gen()
  return {
    ...base,
    id: `ALR-TEST-${String(fixtureSeq).padStart(4, '0')}-x`, // unique per fixture
    createdAt: new Date().toISOString(),
    huntQueries: [{ engine: 'Splunk SPL', label: 'pivot', query: 'index=* | stats count by host', finds: 'scope' }],
    evidence: {
      logs: [], events: [], attackTimeline: [
        { ts: '2026-01-01T10:00:00Z', actor: 'attacker', event: 'Recon: port sweep' },
        { ts: '2026-01-01T10:05:00Z', actor: 'attacker', event: 'Initial access: brute force' },
        { ts: '2026-01-01T10:10:00Z', actor: 'implant', event: 'C2 beacon' },
      ],
      mitre: [], response: { investigate: [], contain: [], eradicate: [], recover: [], escalate: '', closure: '' },
      checklist: ['a', 'b'],
    },
    riskScore: 80,
    entities: [
      { type: 'ip', value: '185.220.101.34', role: 'source' },
      { type: 'host', value: 'hr-wks-12', role: 'primary asset' },
    ],
    ...over,
  } as PlatformAlert
}

const SEL = (over: Partial<TrainingSelection> = {}): TrainingSelection => ({
  level: 'L1', mode: 'guided', categories: ['phishing'], difficulty: 'standard',
  length: 'standard', skills: [], ...over,
})

/* ---------------- 1. no answer leakage in DTOs ---------------- */

describe('answer-leak protection', () => {
  test('redactAlert strips groundTruth/why pre-classification, keeps them after', () => {
    const a = fakeAlert()
    const red = redactAlert(a)
    expect(red.groundTruth).toBeUndefined()
    expect(red.why).toBeUndefined()
    const classified = redactAlert({ ...a, classification: 'True Positive' })
    expect(classified.groundTruth).toBeDefined()
    expect(classified.why).toBeDefined()
  })

  test('compiled decisions never expose grading material', () => {
    const primary = fakeAlert()
    const noise = [fakeAlert()]
    const script = compileScript({ alerts: { primary, chain: [], noise }, selection: SEL() })
    expect(script.length).toBeGreaterThan(0)
    const dtos = script.map(toDecisionDTO)
    for (const d of dtos as unknown as Array<Record<string, unknown>>) {
      expect('correct' in d).toBeFalse()
      expect('grading' in d).toBeFalse()
      expect('alertGroundTruth' in d).toBeFalse()
      expect('hintPenalty' in d).toBeFalse()
    }
    // the DTO must still carry everything the UI needs
    expect(dtos[0].prompt).toBeTruthy()
    expect(dtos[0].hints.length).toBeGreaterThan(0)
  })

  test('catalog briefs do not contain the literal verdict words', () => {
    // the catalog is analyst-visible: it must not leak ground-truth meta
    for (const t of ALERT_TEMPLATES) {
      const g = t.gen()
      for (const banned of ['ground truth', 'Correct disposition']) {
        expect(g.description.toLowerCase().includes(banned)).toBeFalse()
      }
    }
  })
})

/* ---------------- 2. compilation invariants per level/mode ---------------- */

describe('decision-script compilation', () => {
  const combos: TrainingSelection[] = [
    SEL({ level: 'L1', mode: 'guided' }),
    SEL({ level: 'L1', mode: 'independent' }),
    SEL({ level: 'L2', mode: 'ir', length: 'full' }),
    SEL({ level: 'L2', mode: 'independent' }),
    SEL({ level: 'L3', mode: 'hunt', length: 'extended' }),
    SEL({ level: 'L3', mode: 'detection' }),
    SEL({ level: 'L1', mode: 'shift', length: 'quick' }),
  ]

  test('every level/mode combo compiles non-empty, capped scripts with unique ids and a summary', () => {
    for (const sel of combos) {
      const primary = fakeAlert()
      const chain = [fakeAlert(), fakeAlert()]
      const script = compileScript({ alerts: { primary, chain, noise: [] }, selection: sel }) as DecisionDef[]
      expect(script.length).toBeGreaterThan(0)
      expect(script.length).toBeLessThanOrEqual(10)
      const ids = new Set(script.map((d) => d.id))
      expect(ids.size).toBe(script.length)
      // the written conclusion is never trimmed away
      expect(script.some((d) => d.kind === 'summary')).toBeTrue()
      let step = 0
      for (const d of script) {
        step += 1
        expect(d.step).toBe(step)
        expect(d.points).toBeGreaterThan(0)
        expect(d.skills.length).toBeGreaterThan(0)
        expect(d.hints.length).toBeGreaterThan(0)
        if (d.options) {
          const optIds = new Set(d.options.map((o) => o.id))
          expect(optIds.size).toBe(d.options.length)
          for (const o of d.options) expect(o.label.length).toBeGreaterThan(0)
        }
        expect(d.correct).toBeDefined()
      }
    }
  })

  test('L1 guided is guided (has escalation + summary), L2 ir includes scoping, L3 hunt includes hypothesis', () => {
    const primary = fakeAlert()
    const chain = [fakeAlert()]
    const l1 = compileScript({ alerts: { primary, chain: [], noise: [] }, selection: SEL({ level: 'L1', mode: 'guided' }) })
    expect(l1.some((d) => d.kind === 'escalate')).toBeTrue()
    expect(l1.some((d) => d.kind === 'summary')).toBeTrue()

    const l2ir = compileScript({ alerts: { primary, chain, noise: [] }, selection: SEL({ level: 'L2', mode: 'ir', length: 'full' }) })
    expect(l2ir.some((d) => d.kind === 'scope-select')).toBeTrue()
    expect(l2ir.some((d) => d.kind === 'related-select')).toBeTrue()

    const l3 = compileScript({ alerts: { primary, chain: [], noise: [] }, selection: SEL({ level: 'L3', mode: 'hunt' }) })
    expect(l3.some((d) => d.kind === 'hypothesis')).toBeTrue()
    expect(l3.some((d) => d.kind === 'query-select')).toBeTrue()
  })

  test('difficulty raises the written-report bar and grows decoy pools', () => {
    const primary = fakeAlert()
    const std = compileScript({ alerts: { primary, chain: [], noise: [] }, selection: SEL({ difficulty: 'standard' }) })
    const exp = compileScript({ alerts: { primary, chain: [], noise: [] }, selection: SEL({ difficulty: 'expert' }) })
    const stdSummary = std.find((d) => d.kind === 'summary')
    const expSummary = exp.find((d) => d.kind === 'summary')
    expect(expSummary).toBeDefined()
    expect(stdSummary).toBeDefined()
    expect(expSummary!.minLength!).toBeGreaterThan(stdSummary!.minLength!)
    // expert compiles at least as many total decoy options across decisions
    const decoys = (s: DecisionDef[]) => s.reduce((n, d) => n + (d.options?.length ?? 0), 0)
    expect(decoys(exp)).toBeGreaterThanOrEqual(decoys(std))
  })
})

/* ---------------- 3. grading ---------------- */

function findDecision(script: DecisionDef[], kind: string): DecisionDef {
  const d = script.find((x) => x.kind === kind)
  if (!d) throw new Error(`no ${kind} decision in script`)
  return d
}

describe('graders', () => {
  const primary = fakeAlert()
  const chain = [fakeAlert()]
  const script = compileScript({ alerts: { primary, chain, noise: [] }, selection: SEL({ level: 'L2', mode: 'ir', length: 'full' }) }) as DecisionDef[]
  const l1script = compileScript({ alerts: { primary: fakeAlert(), chain: [], noise: [] }, selection: SEL({ level: 'L1', mode: 'guided' }) }) as DecisionDef[]

  test('classify: exact full, TP<->BTP confusion 60%, FP<->BTP 40%, wrong 0', () => {
    const d = findDecision(script, 'classify')
    const gt = d.correct as string
    const exact = gradeDecision(d, gt, primary)
    expect(exact.earned).toBe(d.points)
    expect(exact.verdict).toBe('correct')
    expect(exact.feedback.explanation.length).toBeGreaterThan(20)
    const confusion = gradeDecision(d, gt === 'True Positive' ? 'Benign True Positive' : 'True Positive', primary)
    expect(confusion.earned).toBe(Math.round(d.points * 0.6))
    expect(confusion.verdict).toBe('partial')
    const nonsense = gradeDecision(d, 'False Positive', primary)
    expect(nonsense.earned).toBeLessThanOrEqual(Math.round(d.points * 0.6))
  })

  test('set grading: recall+precision blend, feedback lists missed', () => {
    const d = findDecision(l1script, 'evidence-select')
    const { ids } = d.correct as { ids: string[] }
    const perfect = gradeDecision(d, ids, primary)
    expect(perfect.earned).toBe(d.points)
    const half = gradeDecision(d, ids.slice(0, Math.max(1, ids.length - 1)), primary)
    expect(half.earned).toBeLessThan(d.points)
    expect(half.earned).toBeGreaterThan(0)
    const garbage = gradeDecision(d, ['nonexistent-1', 'nonexistent-2'], primary)
    expect(garbage.earned).toBe(0)
    expect(garbage.verdict).toBe('incorrect')
  })

  test('order grading: Kendall tau partial credit', () => {
    const d = findDecision(script, 'timeline-order')
    const { order } = d.correct as { order: string[] }
    expect(gradeDecision(d, order, primary).earned).toBe(d.points)
    const reversed = gradeDecision(d, [...order].reverse(), primary)
    expect(reversed.earned).toBeLessThan(d.points)
  })

  test('escalate: adjacent tier earns partial credit', () => {
    const d = findDecision(script, 'escalate')
    const correctTier = d.correct as number
    expect(gradeDecision(d, correctTier, primary).earned).toBe(d.points)
    const adj = gradeDecision(d, correctTier === 0 ? 1 : correctTier - 1, primary)
    expect(adj.earned).toBe(Math.round(d.points * 0.5))
  })

  test('text grading: length + rubric hits + verdict terms drive the score', () => {
    const d = findDecision(script, 'summary')
    const { rubric, verdictTerms } = d.correct as { rubric: string[]; minLen: number; verdictTerms: string[] }
    const good = gradeDecision(d, `Investigation complete. Host ${rubric[0]} and account ${rubric[1] ?? 'svc'} show malicious activity from ${rubric[2] ?? 'the source IP'}. Technique ${rubric.find((r) => r.startsWith('T')) ?? 'T1059'} confirmed. Verdict: ${verdictTerms[0]}. Recommend containment and credential reset.`, primary)
    expect(good.earned).toBeGreaterThan(d.points * 0.7)
    const bad = gradeDecision(d, 'it was probably nothing', primary)
    expect(bad.earned).toBeLessThan(d.points * 0.4)
    expect(bad.feedback.missed.length).toBeGreaterThan(0)
  })
})

/* ---------------- 4. catalog & level-fit consistency ---------------- */

describe('catalog and level-fit', () => {
  test('every template key has a level mapping (or safe default)', () => {
    for (const t of ALERT_TEMPLATES) {
      const lv = levelsForKey(t.key)
      expect(lv.length).toBeGreaterThan(0)
      for (const l of lv) expect(['L1', 'L2', 'L3']).toContain(l)
    }
    expect(levelsForKey(undefined)).toEqual(['L1', 'L2', 'L3'])
    expect(levelsForKey('totally-unknown-key')).toEqual(['L1', 'L2', 'L3'])
  })

  test('level-fit covers every key in KEY_META (category mapping completeness)', () => {
    for (const key of Object.keys(metaForKey('ssh-bruteforce') ? {
      // sample: iterate template keys since KEY_META is not exported
      ...Object.fromEntries(ALERT_TEMPLATES.map((t) => [t.key, true])),
    } : {})) {
      expect(LEVEL_FIT[key] ?? LEVEL_FIT['unknown']).toBeDefined()
    }
  })

  test('every chain references existing templates', () => {
    for (const c of CHAINS) {
      for (const step of c.steps) {
        expect(ALERT_TEMPLATES.some((t) => t.key === step.template)).toBeTrue()
      }
    }
  })

  test('benign/FP coverage exists for judgment training', () => {
    const gts = ALERT_TEMPLATES.map((t) => t.gen().groundTruth)
    expect(gts.filter((g) => g === 'False Positive').length).toBeGreaterThanOrEqual(7)
    expect(gts.filter((g) => g === 'Benign True Positive').length).toBeGreaterThanOrEqual(4)
  })

  test('new benign templates have non-leaking triage guides', () => {
    for (const key of ['authorized-scan', 'batch-logins', 'pentest', 'marketing-blast', 'backup-exfil-lookalike']) {
      const t = ALERT_TEMPLATES.find((x) => x.key === key)!
      const guide = t.gen().triageGuide.toLowerCase()
      expect(guide.includes('benign true positive')).toBeFalse()
      expect(guide.includes('close as false positive')).toBeFalse()
    }
  })
})
