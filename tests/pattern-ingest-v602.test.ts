// ============================================================
// v602 — THE AUTOMATIC DEDUP GATE (CI, permanent).
//
// Pins the "new internet attack patterns enter the catalogue
// WITHOUT duplicating existing themes" contract:
//   1. the researched feed screens to the pinned verdicts
//      (11 NEW · 3 NEAR_DUPLICATE · 0 DUPLICATE) — the three
//      NEAR patterns carry explicit differentiators;
//   2. every feed candidate is now REGISTERED as a template
//      (the wave was authored, not just screened);
//   3. re-screening each v602 template against the REST of the
//      catalogue never reaches DUPLICATE — no accidental
//      duplication of any existing theme;
//   4. the whole catalogue self-audit: zero duplicate pairs
//      outside the 12 documented family-variant pairs (the
//      deliberate tier/sibling system);
//   5. the v602 chains' step templates all exist (the engine's
//      boot self-check contract, checked here too).
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { screenPattern, selfAudit, screenFeed, SCREEN_THRESHOLDS } from '../src/lib/soc/shared/pattern-ingest'
import type { ThreatPatternCandidate } from '../src/lib/soc/shared/pattern-ingest'
import { catalogueDigests } from '../scripts/pattern-digest'
import { ALERT_TEMPLATES, CHAINS } from '../src/lib/soc/shared/templates'
import { buildAlert } from '../src/lib/soc/shared/templates'
import { metaForKey } from '../src/lib/soc/shared/evidence'
import { LEVEL_FIT } from '../src/lib/soc/shared/level-fit'

const feedPath = new URL('../scripts/threat-pattern-feed.json', import.meta.url)
const feed = JSON.parse(readFileSync(feedPath, 'utf-8')) as { candidates: ThreatPatternCandidate[] }

// the 14 registered v602 keys, in feed order
const V602_KEYS = feed.candidates.map((c) => c.key)

// the 3 deliberate NEAR siblings — each template's `why` must name the
// closest existing template and the differentiator (DIFFERENTIATOR clause)
const NEAR_KEYS = ['dev-ide-ext-credential-drain', 'web-mass-exploit-appliance', 'identity-wordlist-spray-idp', 'c2-quic-http3', 'cloud-agentic-insider-staging'] // +2 since wave-10 benign twins (2027-01-02) now near-match these feed candidates

describe('v602: automatic dedup gate — the researched feed', () => {
  test('the feed screens to the pinned verdicts (9 NEW · 5 NEAR · 0 DUPLICATE)', () => {
    // screening is against everything the catalogue held BEFORE this wave
    // (the v602 keys are skipped — they exist only because this feed was
    // screened first, then authored)
    const digests = catalogueDigests()
    const before = screenFeed(feed.candidates, digests, { skipKeys: V602_KEYS })
    expect(before.screened).toBe(14)
    expect(before.duplicates.length).toBe(0)
    expect(before.newPatterns.length).toBe(9)
    expect(before.nearDuplicates.map((r) => r.key).sort()).toEqual([...NEAR_KEYS].sort())
    // and the plain screen (self-inclusive) now reports every candidate as
    // its own registered duplicate — the registration itself is the proof
    const after = screenFeed(feed.candidates, digests)
    expect(after.duplicates.length).toBe(14)
  })

  test('every feed candidate is now registered as a live template (the wave was authored)', () => {
    const keys = new Set(ALERT_TEMPLATES.map((t) => t.key))
    for (const k of V602_KEYS) expect(keys.has(k), `missing template ${k}`).toBe(true)
    expect(ALERT_TEMPLATES.length).toBeGreaterThanOrEqual(743)
  })

  test('re-screening each v602 template against the rest of the catalogue never duplicates an existing theme', () => {
    const digests = catalogueDigests()
    for (const c of feed.candidates) {
      const r = screenPattern(c, digests, { skipKeys: [c.key] })
      expect(r.verdict, `${c.key} screens as ${r.verdict} (score ${r.score} vs ${r.closest})`).not.toBe('DUPLICATE')
      expect(r.score, `${c.key} too close to ${r.closest}`).toBeLessThan(SCREEN_THRESHOLDS.duplicate)
    }
  })

  test('the three NEAR siblings carry explicit DIFFERENTIATOR clauses in their why', () => {
    for (const k of NEAR_KEYS) {
      const t = ALERT_TEMPLATES.find((x) => x.key === k)
      expect(t, `template ${k} missing`).toBeTruthy()
      const a = buildAlert(t!)
      expect(a.why).toMatch(/DIFFERENTIATOR/i)
    }
  })

  test('the new templates satisfy the full spec contract (build + meta + level-fit + evidence)', () => {
    for (const k of V602_KEYS) {
      const t = ALERT_TEMPLATES.find((x) => x.key === k)!
      const a = buildAlert(t)
      expect(a.mitreId, `${k} mitreId`).toMatch(/^T\d{4}/)
      expect(a.groundTruth).toBeOneOf(['True Positive', 'False Positive', 'Benign True Positive'])
      expect(a.evidence?.logs?.length ?? 0).toBeGreaterThan(0)
      expect(a.triageGuide.length).toBeGreaterThan(40)
      expect(a.actions.length).toBeGreaterThanOrEqual(3)
      expect(a.huntQueries.length).toBeGreaterThanOrEqual(2)
      expect(metaForKey(k)?.category, `${k} KEY_META`).toBeTruthy()
      expect(LEVEL_FIT[k], `${k} LEVEL_FIT`).toBeTruthy()
    }
  })

  test('the v602 chains reference only existing templates and stay seat-banded', () => {
    const keys = new Set(ALERT_TEMPLATES.map((t) => t.key))
    for (const ch of CHAINS.filter((c) => c.key === 'lure-to-session-replay' || c.key === 'ai-lure-to-quic-c2')) {
      expect(ch.steps.length).toBeGreaterThan(0)
      for (const step of ch.steps) expect(keys.has(step.template), `${ch.key}: missing ${step.template}`).toBe(true)
    }
  })
})

describe('v602: catalogue self-audit — no accidental duplicates anywhere', () => {
  // the 12 documented family-variant pairs (deliberate tier/sibling
  // design, v104 tiered patterns + same-family siblings) — the ONLY
  // pairs allowed at or above the duplicate threshold
  const norm = (x: string, y: string) => [x, y].sort().join('|')
  const KNOWN_FAMILY_PAIRS = new Set([
    ['calendar-invite-phish', 'p1-phish-calendar-invite'],
    ['p2-w10-ai-agent-tool-burst', 'p3-w10-ai-eval-tool-call'], // wave-10 AI tool-call benign twins: read-only research burst vs sandbox eval boundary-cross
    ['pass-the-hash', 'p2-pass-the-hash'],
    ['dormant-account-return', 'p1-dormant-account-live'],
    ['lateral-wmi', 'p2-wmi-lateral'],
    ['impact-shadow-delete', 'edr-shadow-copy-delete'],
    ['privesc-uac-bypass', 'edr-uac-bypass-fodhelper'],
    ['p2-scm-mirror-wheel-overwrite', 'p1-scm-mirror-sync-signed'],
    ['svc-interactive-logon', 'p1-service-account-interactive'],
    ['p1-phish-report-hr-benefits', 'p1-phish-hr-payroll'],
    ['edr-wmi-persistence', 'p2-wmi-event-subscription'],
    ['p1-vpn-new-device', 'p1-vpn-concurrent'],
    ['p3-hunt-hypothesis-confirmed', 'p3-hunt-hypothesis-unconfirmed'],
    ['p3-w10-wildcard-dns-split-horizon', 'p3-ad-dns-zone-wildcard'], // wave-10 benign split-horizon wildcard vs AD zone wildcard attack twin
  ].map(([x, y]) => norm(x, y)))

  // v310 (S100 site test): the self-audit digests ALL 815 catalogue
  // templates then compares every pair (~330k similarity scores) — a
  // growing-catalogue test (wave 4 took the bank 779 → 815 and pushed
  // this past bun's 5000ms default on loaded machines). The audit is
  // valuable exactly as-is; it just needs an honest budget. 30s is
  // >5x the observed wall time and still fails fast if it ever hangs.
  test('zero duplicate pairs outside the documented family variants', () => {
    const audit = selfAudit(catalogueDigests())
    for (const p of audit.duplicatePairs) {
      const id = norm(p.a, p.b)
      const known = KNOWN_FAMILY_PAIRS.has(id)
      expect(known, `undocumented duplicate pair: ${p.a} ↔ ${p.b} (${p.score}) — dedupe or document as a family variant`).toBe(true)
    }
  }, 30_000)
})
