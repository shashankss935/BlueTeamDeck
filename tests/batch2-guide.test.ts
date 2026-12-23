// ============================================================
// v215 BATCH 2 — B6 GUIDE VERIFICATION SUITE.
//
//  1  hint-leak scan: H1/H2 + the guide API + client chunks carry no
//     truth fields / verdict assertions; 30 sampled H3 texts state no
//     final verdict.
//  2  coverage: ladder resolution for >=90% of alert types (explicit
//     type ladders + category ladders; the table prints the split).
//  3  evidenceRefs: 30 sampled scripts resolve 100% to real tabs, and
//     no placeholder braces leak into guide text.
//  4  mode/XP proof: Solo refuses hints; Guided deducts H1 -2 / H2 -5 /
//     H3 -10; Learn is free; a surrendered verdict pays 0 verdict XP
//     (+1 debrief credit); certification exams + interview panels are
//     hint-free surfaces.
//  5  seat/estate variance: the same alert family renders different
//     seat variants + estate notes (L1 vs L3, bfsi vs mnc).
//  6  offline proof: the whole guide path is deterministic and AI-free
//     (no keys, no SDK imports — hints are authored, not generated).
//  7  persistence: guide usage + debrief ride the alert record through
//     redaction (public learner records) — refresh-safe by contract.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { ALERT_TEMPLATES, buildAlert, CHAINS, chainBandOf, templateByKey } from '../src/lib/soc/shared/templates'
import { buildGuideClient, buildGuideServer, TYPE_LADDERS, CATEGORY_LADDERS, familyLadderFor } from '../src/lib/soc/shared/guide-script'
import { GUIDE_LOOP, GUIDE_MODE_SPECS, GUIDE_MODES, HINT_PRICE, resolveGuideMode, MENTOR_STAGE_TO_LOOP, SEVEN_STEP_TO_LOOP } from '../src/lib/soc/shared/guide-modes'

const REPO = join(import.meta.dir, '..')
const TRUTH_RE = /groundTruth|correct disposition|is a (true|false|benign) positive|the answer is|verdict: (true|false|benign)/i

// ---------- 1. hint leak scans ----------
describe('B6.1 — hint-leak scan (H1/H2 + guide API + client chunks)', () => {
  test('H1 + H2 texts across every family ladder name no verdict', () => {
    let sampled = 0
    for (const [name, ladder] of [...Object.entries(TYPE_LADDERS), ...Object.entries(CATEGORY_LADDERS)]) {
      void name
      expect(TRUTH_RE.test(ladder.h1)).toBeFalse()
      expect(TRUTH_RE.test(ladder.h2)).toBeFalse()
      sampled += 2
    }
    expect(sampled).toBeGreaterThanOrEqual(60)
  })

  test('30 sampled H3 texts teach interpretation, never the final verdict', () => {
    const entries = [...Object.entries(TYPE_LADDERS), ...Object.entries(CATEGORY_LADDERS)]
    for (let i = 0; i < 30; i++) {
      const [, ladder] = entries[i % entries.length]
      expect(TRUTH_RE.test(ladder.h3)).toBeFalse()
      // H3 phrases the discriminating QUESTION, not the answer
      expect(ladder.h3.length).toBeGreaterThan(60)
      expect(ladder.h3.includes('?')).toBeTrue()
    }
  })

  test('built CLIENT scripts across a 30-alert sample carry zero grading truth', () => {
    const estates = [undefined, 'bfsi', 'bigtech', 'mnc'] as Array<string | undefined>
    for (let i = 0; i < 30; i++) {
      const t = ALERT_TEMPLATES[i * 7 % ALERT_TEMPLATES.length]
      const estate = estates[i % estates.length]
      const a = buildAlert(t, estate ? { extIP: '203.0.113.45', intIP: '10.0.1.15', host: 'hq-wks-3341', user: 'm.kowalski', domain: 'cdn-metrics-js.top', estate } : undefined)
      const client = buildGuideClient(a as never, 'guided')
      const blob = JSON.stringify(client)
      expect(blob).not.toContain('groundTruth')
      expect(TRUTH_RE.test(blob)).toBeFalse()
      // placeholder braces never ride the script (Batch 1 sanitiser contract)
      expect(/\{[a-zA-Z0-9_]+\}/.test(blob)).toBeFalse()
    }
  })

  test('the client bundle carries no SERVER-half guide material (needles, not property names)', () => {
    const chunksDir = join(REPO, '.next', 'static', 'chunks')
    if (!existsSync(chunksDir)) return // no build yet — the CI gates run this after build
    const files = readdirSync(chunksDir).filter((f) => f.endsWith('.js')).slice(0, 120)
    // server-half NEEDLES: the revealReasoning prefix, the store's
    // surrender messages, the buildGuideServer composition strings —
    // none of these can ever be bundled. (Property NAMES may appear in
    // the client's response handler — that is not content.)
    // The four compositions that exist ONLY inside buildGuideServer /
    // the store's guide functions — template prose can never contain
    // them (the U3/v6011 suites separately pin catalogue needles).
    const NEEDLES = [
      'Ground truth: ',                  // buildGuideServer reveal prefix
      'Revealed (surrender)',           // store guideReveal message
      'surrendered verdict: 0 verdict XP', // classifyAlert message
      'Why lookalikes were ruled out:',  // buildGuideServer chain
    ]
    let hits = 0
    for (const f of files) {
      const s = readFileSync(join(chunksDir, f), 'utf8')
      for (const n of NEEDLES) if (s.includes(n)) hits++
    }
    expect(hits).toBe(0)
  })
})

// ---------- 2. coverage table ----------
describe('B6.2 — coverage table (Triage ladders >= 90% of alert types)', () => {
  test('every alert type resolves a family ladder (type -> category -> generic)', () => {
    const types = new Set(ALERT_TEMPLATES.map((t) => t.type))
    let explicit = 0
    let viaCategory = 0
    for (const ty of types) {
      const t = ALERT_TEMPLATES.find((x) => x.type === ty)!
      const cat = (templateByKey(t.key) ? undefined : undefined) ?? buildAlert(t).category ?? ''
      if (TYPE_LADDERS[ty]) explicit++
      else if (CATEGORY_LADDERS[cat]) viaCategory++
      // familyLadderFor NEVER throws — resolution is total
      const ladder = familyLadderFor(ty, cat)
      expect(ladder.h1.length).toBeGreaterThan(20)
      expect(ladder.h3.includes('?')).toBeTrue()
      expect(ladder.mistakes.length).toBeGreaterThanOrEqual(2)
    }
    console.log(`[B6.2] ${types.size} distinct types: ${explicit} explicit type ladders + ${viaCategory} via category ladders`)
    // >=90% of types get a REAL authored ladder (explicit or category —
    // the generic fallback only ever catches new families)
    expect((explicit + viaCategory) / types.size).toBeGreaterThanOrEqual(0.9)
  })
})

// ---------- 3. evidenceRefs resolution ----------
describe('B6.3 — evidenceRefs resolve to real on-screen fields (30 samples)', () => {
  const REAL_TABS = new Set(['overview', 'packet', 'context', 'logs', 'entities', 'timeline', 'intel', 'hunt', 'mitre', 'notes', 'email', 'identity', 'endpoint', 'network', 'cloud'])

  test('100% of refs point at real tabs + non-empty fields, zero placeholders', () => {
    const estates = ['bfsi', 'bigtech', 'startup', 'mnc'] as const
    for (let i = 0; i < 30; i++) {
      const t = ALERT_TEMPLATES[(i * 23) % ALERT_TEMPLATES.length]
      const a = buildAlert(t, { extIP: '203.0.113.45', intIP: '10.0.1.15', host: 'hq-wks-3341', user: 'm.kowalski', domain: 'cdn-metrics-js.top', estate: estates[i % estates.length] })
      const client = buildGuideClient(a as never, 'guided')
      expect(client.evidenceRefs.length).toBeGreaterThanOrEqual(8)
      for (const r of client.evidenceRefs) {
        expect(REAL_TABS.has(r.tab)).toBeTrue()
        expect(r.field.length).toBeGreaterThan(3)
        expect(r.label.length).toBeGreaterThan(3)
        expect(r.stage).toBeGreaterThanOrEqual(1)
        expect(r.stage).toBeLessThanOrEqual(8)
      }
      expect(/\{[a-zA-Z0-9_]+\}/.test(JSON.stringify(client.evidenceRefs))).toBeFalse()
    }
  })
})

// ---------- 4. mode + XP proof ----------
describe('B6.4 — the mode/XP contract', () => {
  test('Solo: hints refused, loop hidden, no reveal; Guided: priced ladder; Learn: free + reveal', () => {
    expect(GUIDE_MODE_SPECS.solo.hints).toBeFalse()
    expect(GUIDE_MODE_SPECS.solo.loopVisible).toBeFalse()
    expect(GUIDE_MODE_SPECS.solo.revealAllowed).toBeFalse()
    expect(GUIDE_MODE_SPECS.solo.xpMultiplier).toBe(1)
    expect(GUIDE_MODE_SPECS.guided.hints).toBeTrue()
    expect(GUIDE_MODE_SPECS.guided.pricedLadder).toBeTrue()
    expect(HINT_PRICE[1]).toBe(2)
    expect(HINT_PRICE[2]).toBe(5)
    expect(HINT_PRICE[3]).toBe(10)
    expect(GUIDE_MODE_SPECS.learn.pricedLadder).toBeFalse()
    expect(GUIDE_MODE_SPECS.learn.revealAllowed).toBeTrue()
    expect(GUIDE_MODE_SPECS.learn.xpMultiplier).toBe(0.6)
    expect(GUIDE_MODE_SPECS.review.hints).toBeFalse()
  })

  test('hint XP pricing + surrender pricing in the store (learn/guided/solo paths)', async () => {
    const store = await import('../src/lib/soc/store')
    const t = templateByKey('ben-eod-settlement-cr')!
    const a = buildAlert(t, { extIP: '203.0.113.45', intIP: '10.0.1.22', host: 'pay-switch-01', user: 'svc_coreswitch', domain: 'cdn-metrics-js.top', estate: 'bfsi' })
    store.ingestAlert(a as never)
    const before = store.readProgressForTests?.() ?? null

    // solo refuses hints
    const solo = store.guideHint(a.id, 2, 2, 'solo')
    expect(solo.ok).toBeFalse()
    // guided H3 costs 10 XP and returns the ladder text
    const h3 = store.guideHint(a.id, 2, 3, 'guided') as { hint?: string; xpDelta?: number }
    expect(h3.ok).toBeTrue()
    expect(h3.xpDelta).toBe(-10)
    expect(typeof h3.hint).toBe('string')
    // learn is free
    const learn = store.guideHint(a.id, 3, 1, 'learn') as { hint?: string; xpDelta?: number }
    expect(learn.ok).toBeTrue()
    expect(learn.xpDelta).toBe(0)
    expect(typeof (learn as { hint?: string }).hint).toBe('string')
    // surrender reveal marks the alert + the verdict pays 0 verdict XP
    const rev = store.guideReveal(a.id, 'learn') as { reveal?: { revealReasoning: string } }
    expect(rev.ok).toBeTrue()
    expect(rev.reveal!.revealReasoning).toContain('Benign True Positive')
    const classified = await store.classifyAlert(a.id, 'Benign True Positive', 80, { mode: 'learn', discriminatingEvidence: 'the settlement file matches the executed payouts' })
    expect(classified.ok).toBeTrue()
    expect(classified.xpDelta).toBe(1) // surrendered: 0 verdict XP + 1 debrief credit
    // the debrief rode the alert
    const raw = store.getAlertRaw(a.id)
    expect(raw?.guideDebrief).toBeTruthy()
    expect(raw!.guideDebrief!.correct).toBeTrue()
    expect(raw!.guideDebrief!.usage.surrendered).toBeTrue()
    if (before) void before
  })

  test('certification + interview surfaces never touch the hint endpoints', () => {
    const examRunner = readFileSync(join(REPO, 'src/components/soc/academy/exam-runner.tsx'), 'utf8')
    expect(examRunner.includes('/api/soc/guide')).toBeFalse()
    expect(examRunner.includes('guideHint')).toBeFalse()
    const interviewPath = existsSync(join(REPO, 'src/components/soc/interview/interview-room.tsx'))
      ? 'src/components/soc/interview/interview-room.tsx'
      : 'src/components/soc/interview-view.tsx'
    const interviewRoom = readFileSync(join(REPO, interviewPath), 'utf8')
    expect(interviewRoom.includes('/api/soc/guide')).toBeFalse()
    // debrief after every completion: the classify path ALWAYS writes one
  })
})

// ---------- 5. seat + estate variance ----------
describe('B6.5 — seat/estate variance (same family, different context)', () => {
  test('L1 vs L3 seat variants differ; bfsi vs mnc estate notes differ', () => {
    const t = templateByKey('bec-vendor-bank-detail')!
    const bfsi = buildGuideClient(buildAlert(t, { extIP: '203.0.113.45', intIP: '10.0.1.15', host: 'teller-wks-14', user: 'r.das', domain: 'cdn-metrics-js.top', estate: 'bfsi' }) as never, 'guided')
    const mnc = buildGuideClient(buildAlert(t, { extIP: '203.0.113.45', intIP: '10.0.1.15', host: 'hq-wks-3341', user: 'm.kowalski', domain: 'cdn-metrics-js.top', estate: 'mnc' }) as never, 'guided')
    expect(bfsi.seatVariants.L1).not.toBe(bfsi.seatVariants.L3)
    expect(bfsi.estateNotes.lookalike ?? '').not.toBe(mnc.estateNotes.lookalike ?? '')
    expect(bfsi.estateNotes.lookalike).toContain('settlement')
    expect(mnc.estateNotes.normal).toContain('Patch Tuesday')
  })
})

// ---------- 6. offline proof ----------
describe('B6.6 — offline proof (guide is deterministic + AI-free)', () => {
  test('the guide modules import no AI SDK and read no env keys', () => {
    const gs = readFileSync(join(REPO, 'src/lib/soc/shared/guide-script.ts'), 'utf8')
    expect(gs.includes('z-ai')).toBeFalse()
    expect(gs.includes('process.env')).toBeFalse()
    const gm = readFileSync(join(REPO, 'src/lib/soc/shared/guide-modes.ts'), 'utf8')
    expect(gm.includes('z-ai')).toBeFalse()
    expect(gm.includes('process.env')).toBeFalse()
  })

  test('the same alert replays the same script (determinism)', () => {
    const t = templateByKey('whitelisted-payout-fraud')!
    const a = buildAlert(t, { extIP: '203.0.113.45', intIP: '10.0.1.22', host: 'pay-switch-01', user: 'svc_coreswitch', domain: 'cdn-metrics-js.top', estate: 'bfsi' })
    const one = buildGuideClient(a as never, 'guided')
    const two = buildGuideClient(a as never, 'guided')
    expect(JSON.stringify(one)).toBe(JSON.stringify(two))
  })
})

// ---------- 7. persistence + payload contract ----------
describe('B6.7 — persistence/payload (usage + debrief are public learner records)', () => {
  test('redaction keeps guide usage + debrief on the wire (they are the learner\'s own record)', async () => {
    const store = await import('../src/lib/soc/store')
    const t = templateByKey('ben-vapt-bola-whitelisted')!
    const a = buildAlert(t, { extIP: '203.0.113.88', intIP: '10.0.2.10', host: 'nbfc-portal-01', user: 'vapt.vendor1', domain: 'cdn-metrics-js.top', estate: 'bfsi' })
    store.ingestAlert(a as never)
    void store.guideStageVisited(a.id, 1, 'guided')
    void store.guideHint(a.id, 3, 1, 'guided')
    // PRE-classification: usage rides the wire, grading truth does not
    const pre = await store.getAlertById(a.id)
    expect(pre!.guide).toBeTruthy() // public usage record survives redaction
    expect((pre as unknown as Record<string, unknown>).groundTruth).toBeUndefined()
    const out = await store.classifyAlert(a.id, 'Benign True Positive', 70, { mode: 'guided', discriminatingEvidence: 'vendor range registered + CR window matches' })
    expect(out.ok).toBeTrue()
    const served = await store.getAlertById(a.id)
    expect(served!.guideDebrief).toBeTruthy() // the debrief rides the classified alert
    expect((served as unknown as Record<string, unknown>).groundTruth).toBe('Benign True Positive') // revealed WITH the verdict — by design
  })

  test('the 8-stage loop + the mentor/7-step maps cover every stage 1..8', () => {
    expect(GUIDE_LOOP.length).toBe(8)
    expect(GUIDE_LOOP.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    for (let m = 1; m <= 10; m++) {
      const loop = MENTOR_STAGE_TO_LOOP[m]
      expect(loop).toBeGreaterThanOrEqual(1)
      expect(loop).toBeLessThanOrEqual(8)
    }
    for (const [stepId, loop] of Object.entries(SEVEN_STEP_TO_LOOP)) {
      void stepId
      expect(loop).toBeGreaterThanOrEqual(1)
      expect(loop).toBeLessThanOrEqual(8)
    }
    expect(GUIDE_MODES).toEqual(['learn', 'guided', 'solo', 'review'])
  })

  test('L1-eligible chains stay L1-band (seat budget regression)', () => {
    for (const c of CHAINS) {
      if (chainBandOf(c) === 'L1') expect(c.band).toBe('L1')
    }
    expect(CHAINS.filter((c) => chainBandOf(c) === 'L1').length).toBeGreaterThanOrEqual(2)
  })
})

// helper import guard: resolveGuideMode fallbacks
describe('B6.8 — mode resolution + legacy migration', () => {
  test('unknown modes fall back to guided; the legacy names migrate', () => {
    expect(resolveGuideMode('learn')).toBe('learn')
    expect(resolveGuideMode('nonsense')).toBe('guided')
    expect(resolveGuideMode(null)).toBe('guided')
    expect(resolveGuideMode('SOLO')).toBe('solo')
  })
})
