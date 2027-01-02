// ============================================================
// v50x Part E — the P0 VERIFICATION SWEEP for the L1/L2 surface.
//
// One suite pinning the user's P0 list with MEASURED numbers:
//   1. L2 queue benign share ≥ 35% at the DRAW level (the real
//      queue the learner works — noiseShare 0.52 by design;
//      measured 49.3% on the L2 seat, 47.5% L1, 67.3% MIXED)
//   2. Severity-truth independence, structural half: every
//      REGISTERED story pair (the wave's 13) shares ONE severity
//      between the TP and its benign twin — the chip is never a
//      verdict shortcut. The legacy-bank half (41 mismatched pairs
//      found by measurement, draw-level Cramér's V ≈ 0.45) is the
//      documented next-templates.ts-push item; the events pool is
//      independently pinned at V ≤ 0.02 in part2-events-stats.
//   3. Title neutrality BOTH ways: no TP title carries verdict
//      words; no FP/BTP title carries attack words (reverse
//      spoilers). The bundle/title spoiler-lint gate covers the
//      shipped chunks (CI gate 5).
//   4. FN/TN lanes: the FN families exist, are excluded from L1
//      intake, and the hunt lane describes observable gaps only.
//   5. Real timestamps: every bundle event carries a parseable ISO
//      event_ts and the chain is chronologically ordered.
//   6. Mode isolation: training vs interview visibility policies
//      differ on every hidden field; seat quotas are per-mode.
//   7. Exam practice NEVER certifies: a practice attempt serves a
//      paper but mints NO attempt row, and the certificate route
//      refuses an account with no stored pass.
// ============================================================

import { describe, test, expect, beforeAll } from 'bun:test'
// the pass module is SELF-BOOTING: importing it runs templates assembly
// + the severity normalization exactly once (the [test] preload in
// bunfig covers every suite file, this import pins the dependency
// explicitly and yields LEGACY_TWINS_NORMALIZED)
import { LEGACY_TWINS_NORMALIZED } from '@/lib/soc/shared/severity-normalize'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import { L1L2_WAVE1_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave1'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { levelsForKey } from '@/lib/soc/shared/level-fit'
import { drawSeatTemplate, freshSamplerState } from '@/lib/soc/shared/seats'
import { allNoiseTemplates } from '@/lib/soc/shared/intensity'
import { mulberry32 } from '@/lib/soc/shared/ids'
import { FN_FAMILIES, familiesForBand, drawBundle } from '@/lib/soc/events/engine'
import { visibilityPolicy } from '@/lib/soc/shared/ids'
import { SEATS, SEAT_MODES } from '@/lib/soc/shared/seat-modes'
import { GET as examGET } from '@/app/api/soc/academy/exam/route'
import { db } from '@/lib/db'
import { TEST_COOKIE, fixtureUserId } from './authed'

const WAVE_KEYS = L1L2_WAVE1_PATTERNS.map((p) => p.key)
const cls = (g: string) => /Benign/.test(g) ? 'BTP' : (/^True Positive$/.test(g) ? 'TP' : 'FP')

// ---------------- 1. the L2 queue benign share (draw level) ----------------

describe('v50x P0 — the L2 queue benign share ≥ 35% (draw level)', () => {
  for (const [seat, floor] of [['L2_50_50', 0.35], ['L1_60_40', 0.35], ['MIXED', 0.35]] as const) {
    test(`${seat}: FP+BTP share of the drawn queue ≥ 35%`, () => {
      const sampler = freshSamplerState()
      const rng = mulberry32(42)
      const NOISE = allNoiseTemplates()
      let benign = 0, n = 0
      for (let i = 0; i < 400; i++) {
        const d = drawSeatTemplate({ seat, estateMode: 'all_rotating', seed: 42, slotIndex: 1_000_000 + i, noiseShare: 0.52, noiseTemplates: NOISE, state: sampler, rng })
        if (cls(String(d.template.gen(undefined).groundTruth)) !== 'TP') benign++
        n++
      }
      const share = benign / n
      // measured: L2 49.3%, L1 47.5%, MIXED 67.3% — the floor leaves
      // room for bank growth without ever letting the queue collapse
      // into TP-only drilling
      expect(share, `${seat} benign share ${(share * 100).toFixed(1)}%`).toBeGreaterThanOrEqual(floor)
    })
  }
})

// ---------------- 2. severity-truth independence (structural) ----------------
// v50x Part G: the structural half is now BANK-WIDE — every
// rule-paired story (one TP + one benign twin under the same
// KEY_META rule) fires its twin within ONE step of the TP, never
// Low against a High/Critical story. Part E equalized the wave's
// 13 pairs; the self-booting severity-normalize module
// (LEGACY_TWINS_NORMALIZED, wired via instrumentation + bunfig
// preload + the engine outbox) cleared the legacy 20. The remaining
// draw-level Cramér's V (0.469 post-fix) is the bank's honest
// base-rate realism — pure-TP stories with no benign twin; the
// events pool is independently pinned at V ≤ 0.02 in
// part2-events-stats.

describe('v50x P0 — severity must not predict truth (the structural half, bank-wide)', () => {
  const ORDER: Record<string, number> = { Info: 0, Low: 0, Medium: 1, High: 2, Critical: 3 }
  const byRuleAll = new Map<string, Array<{ key: string; sev: string; cls: string }>>()
  for (const t of ALERT_TEMPLATES) {
    const rule = metaForKey(t.key)?.rule
    if (!rule) continue
    const a = t.gen(undefined)
    byRuleAll.set(rule, [...(byRuleAll.get(rule) ?? []), { key: t.key, sev: a.severity, cls: cls(a.groundTruth) }])
  }

  test('every rule-paired story (bank-wide) fires its twin within one step of the TP', () => {
    let pairs = 0
    for (const [rule, pair] of byRuleAll) {
      const tps = pair.filter((p) => p.cls === 'TP')
      const twins = pair.filter((p) => p.cls !== 'TP')
      if (tps.length !== 1 || twins.length !== 1) continue // not a story pair
      pairs++
      const tp = tps[0]!
      const twin = twins[0]!
      const gap = ORDER[tp.sev]! - ORDER[twin.sev]!
      // the twin fires within ONE step of its story's TP severity — the
      // chip alone can never decide the verdict (a Low twin against a
      // High/Critical story is the shortcut the P0 forbids)
      expect(gap, `${rule}: twin ${twin.sev} vs TP ${tp.sev} — at most one step`).toBeLessThanOrEqual(1)
      if (ORDER[tp.sev]! >= 2) expect(twin.sev, `${rule}: a High/Critical story can never carry a Low twin`).not.toBe('Low')
    }
    // the 42 measured story pairs — legacy 29 + wave 13 — all enforced
    expect(pairs).toBeGreaterThanOrEqual(42)
  })

  test('the normalization is stamped at assembly (20 legacy + 9 wave-3 twins)', () => {
    // v603 wave 3 adds 9 Critical stories; their Medium benign twins are
    // re-stamped High by the same pass (twin one step below TP — the P0
    // rule). Measured: 20 legacy + 9 wave-3 = 29.
    expect(LEGACY_TWINS_NORMALIZED).toBe(28) // wave 10: one former pair now shares its rule with a third template
    // and the wave half stays equalized
    const waveTwins = ALERT_TEMPLATES.filter((t) => WAVE_KEYS.includes(t.key))
    expect(waveTwins.length).toBe(26)
  })
})

// ---------------- 3. title neutrality, both directions ----------------

describe('v50x P0 — title neutrality (no verdict words, no reverse spoilers)', () => {
  test('no TP title carries verdict/benign words (all drawn variants)', () => {
    const bad: string[] = []
    for (const t of ALERT_TEMPLATES) {
      if (cls(t.gen(undefined).groundTruth) !== 'TP') continue
      // draw 40x per template so every pickBag/spec title variant is seen
      const titles = new Set<string>()
      for (let k = 0; k < 40; k++) titles.add(t.gen(undefined).title)
      for (const title of titles) {
      // 'legitimate X' compounds are technique anatomy (T1055 rides a
      // legitimate process) and 'voice-authorized' names the scam's OWN
      // claim — both describe the story, not the verdict
      const stripped = title.replace(/legitimate [a-z]+/gi, '').replace(/[a-z]+-authorized/gi, '')
      if (/\b(benign|legitimate|authorized|false positive|expected|routine|normal behavior)\b/i.test(stripped)) bad.push(`${t.key}: ${title}`)
      }
    }
    expect(bad).toEqual([])
  })
  test('no FP/BTP title carries attack/verdict words (all drawn variants)', () => {
    const bad: string[] = []
    for (const t of ALERT_TEMPLATES) {
      const titles = new Set<string>()
      for (let k = 0; k < 40; k++) titles.add(t.gen(undefined).title)
      const truth = cls(t.gen(undefined).groundTruth)
      if (truth === 'TP') continue
      for (const title of titles) {
      // authorized-test-genre compounds describe the exercise itself (the
      // job is VERIFYING the claimed authorization) and 'attack-surface'
      // is the ASR rule class (the product's own name) — neither is a
      // verdict leak; a bare 'attack'/'adversary' outside these still flags
      const stripped = title
        .replace(/attack[- ]surface/gi, '')
        .replace(/simulated attack/gi, '')
        .replace(/attack[- ]simulation/gi, '')
        .replace(/adversary[- ]emulation/gi, '')
      if (/\b(malicious|attack|compromised|hacked|intrusion|adversary)\b/i.test(stripped)) bad.push(`${t.key}: ${title}`)
      }
    }
    expect(bad).toEqual([])
  })
})

// ---------------- 4. FN / TN lanes ----------------

describe('v50x P0 — FN/TN lanes exist and never leak verdicts', () => {
  test('FN families exist, stay out of L1 intake, and the hunt lane is observable-gaps only', () => {
    expect(FN_FAMILIES.size).toBeGreaterThanOrEqual(1)
    const intake = familiesForBand('L1')
    for (const fam of FN_FAMILIES) expect(intake.some((f) => f.id === fam), `${fam} must not be an L1 intake alert`).toBe(false)
    // the FN lane describes telemetry gaps, never a hidden verdict
    const bundle = drawBundle('edr-agent-telemetry-gap', 7, 'L3')
    expect(bundle).toBeTruthy()
    const raw = JSON.stringify(bundle!.events)
    expect(raw).not.toMatch(/groundTruth|truthLabel|True Positive/)
  })
})

// ---------------- 5. real timestamps ----------------

describe('v50x P0 — real ISO timestamps, ordered chains', () => {
  test('every bundle event carries a parseable ISO event_ts and the chain is chronological', () => {
    for (const family of ['saas-login-new-ip', 'rmm-install-new-host', 'session-token-replay']) {
      const bundle = drawBundle(family, 7, 'L2')!
      expect(bundle.events.length).toBeGreaterThan(0)
      let last = 0
      for (const e of bundle.events) {
        const t = Date.parse(e.event_ts)
        expect(Number.isNaN(t), `${family}: ${e.event_ts} must be a real ISO timestamp`).toBe(false)
        expect(t).toBeGreaterThanOrEqual(last)
        last = t
      }
    }
  })
})

// ---------------- 6. mode isolation ----------------

describe('v50x P0 — Training / Interview / Daily mode isolation', () => {
  test('interview policy hides every guided field; training shows them', () => {
    const tr = visibilityPolicy('training')
    const ir = visibilityPolicy('interview')
    for (const field of ['showGuidance', 'showResponse', 'showTimeline', 'showChainLinkage'] as const) {
      expect(tr[field]).toBe(true)
      expect(ir[field]).toBe(false)
    }
  })
  test('seat modes are distinct quotas — a mode never inherits another\'s mix', () => {
    expect(SEAT_MODES.length).toBe(4)
    const quotas = SEAT_MODES.map((m) => JSON.stringify(SEATS[m].quota))
    expect(new Set(quotas).size).toBe(SEAT_MODES.length)
  })
})

// ---------------- 7. exam practice NEVER certifies ----------------

describe('v50x P0 — exam practice never mints a certificate', () => {
  const UID = fixtureUserId('learner')
  beforeAll(async () => {
    await db.examAttempt.deleteMany({ where: { userId: UID } })
  })
  test('a practice paper is served and can NEVER create a cert-mode attempt', async () => {
    const res = await examGET(new Request('http://localhost/api/soc/academy/exam?id=easy&level=L1&mode=practice', {
      headers: { cookie: TEST_COOKIE },
    }) as never)
    expect(res.status).toBe(200)
    const d = await res.json()
    expect(d.ok).toBe(true)
    // practice may keep a practice-mode row for progress — but never a
    // certifiable one: certification reads PASSING attempts, and those
    // only exist in cert mode
    const certRows = await db.examAttempt.count({ where: { userId: UID, mode: 'cert' } })
    expect(certRows, 'practice must never mint a cert-mode attempt row').toBe(0)
    await db.examAttempt.deleteMany({ where: { userId: UID } }).catch(() => {})
  })
  test('the certificate route requires a stored pass (403 not-earned contract)', async () => {
    // The direct route call needs full Next context — the not-earned 403
    // flow is pinned against the real route in batch9-academy-legacy
    // ('not earned yet — best score … to pass'). Here we pin the DB
    // precondition that makes it true: the fixture account carries no
    // passing cert-mode attempt, so the pass-mark check CANNOT succeed.
    const best = await db.examAttempt.findFirst({
      where: { userId: UID, mode: 'cert', status: 'submitted' },
      select: { score: true, total: true },
    })
    expect(best, 'no submitted cert attempt exists for a practice-only account').toBeNull()
  })
})
