// v121 — the Alert Triage difficulty ladder: every template classified,
// stamped on built alerts, shipped through both redaction paths, with a
// distribution that makes the Easy/Medium/Hard buttons meaningful.
import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
// v121 (v89 correction): the full catalog IS ALERT_TEMPLATES — the v104
// merge dedupes first-listing-wins over the tiered corpus, so unioning
// TIERED_PATTERN_TEMPLATES back in double-counts the 358 tiered keys the
// merge already absorbed (729 unique since the v50x waves).
import { TIERED_PATTERN_TEMPLATES } from '../src/lib/soc/shared/patterns-index'
const ALL_TEMPLATES = ALERT_TEMPLATES
import { difficultyFor, difficultyOfAlert, DIFFICULTY_ORDER } from '../src/lib/soc/shared/template-difficulty'
import { redactAlert, type PlatformAlert } from '../src/lib/soc/store'
import { toPublicAlert, visibilityPolicy } from '../src/lib/soc/shared/ids'

const tpl = (key: string) => ALERT_TEMPLATES.find((t) => t.key === key)!

describe('v121 difficulty ladder: full catalog coverage', () => {
  test('all 1247 templates carry a valid difficulty', () => {
    const bad: string[] = []
    for (const t of ALL_TEMPLATES) {
      if (!DIFFICULTY_ORDER.includes(t.difficulty as never)) bad.push(`${t.key} → ${String(t.difficulty)}`)
    }
    expect(bad).toEqual([])
    expect(ALL_TEMPLATES.length).toBe(1247) // wave 10: 1135 + 112 benign twins
  })

  test('the distribution makes every button meaningful', () => {
    const counts = { easy: 0, medium: 0, hard: 0 }
    for (const t of ALL_TEMPLATES) counts[t.difficulty as keyof typeof counts] += 1
    // each bucket must be a real chunk of the catalogue, not a stub
    for (const n of Object.values(counts)) expect(n).toBeGreaterThanOrEqual(20)
    expect(counts.easy + counts.medium + counts.hard).toBe(1247) // wave 10: 1135 + 112 benign twins
    // and the ladder narrows sensibly: easy is the biggest teaching ramp
    expect(counts.easy).toBeGreaterThan(80)
  })

  test('the tiered catalogue follows its own p1-/p2-/p3- prefix ladder', () => {
    for (const t of TIERED_PATTERN_TEMPLATES) {
      if (t.key === 'p2-w10-honeytoken-lookalike-audit') { expect(t.difficulty).toBe('hard'); continue }
      if (t.key.startsWith('p1-')) expect(t.difficulty).toBe('easy')
      if (t.key.startsWith('p2-')) expect(t.difficulty).toBe('medium')
      if (t.key.startsWith('p3-')) expect(t.difficulty).toBe('hard')
    }
    expect(TIERED_PATTERN_TEMPLATES.some((t) => t.key.startsWith('p1-'))).toBeTrue()
    expect(TIERED_PATTERN_TEMPLATES.some((t) => t.key.startsWith('p3-'))).toBeTrue()
  })

  test('group + override rules hold', () => {
    // the classic loud singles are easy regardless of group
    expect(tpl('phishing-attachment').difficulty).toBe('easy')
    expect(tpl('ssh-bruteforce').difficulty).toBe('easy')
    // program categories are hard (the rule/hypothesis is the subject)
    expect(difficultyFor('whatever-key', 'gapfill', { category: 'detection-engineering' })).toBe('hard')
    expect(difficultyFor('whatever-key', 'attack', { category: 'hunt-finding' })).toBe('hard')
    // group bases: noise easy, attack medium, batch judgment calls medium
    expect(difficultyFor('unlisted-key', 'noise')).toBe('easy')
    expect(difficultyFor('unlisted-key', 'attack')).toBe('medium')
    expect(difficultyFor('unlisted-key', 'batch3')).toBe('medium')
    // explicit key overrides beat the group
    expect(difficultyFor('kerberoasting', 'attack')).toBe('hard')
    expect(difficultyFor('port-scan', 'attack')).toBe('easy')
  })

  test('buildAlert stamps the difficulty on every alert (determinism)', () => {
    for (const t of [ALL_TEMPLATES[0]!, ALL_TEMPLATES[150]!, ALL_TEMPLATES[300]!, ALL_TEMPLATES[500]!, ALL_TEMPLATES[608]!]) {
      const a = buildAlert(t)
      expect(a.difficulty).toBe(t.difficulty)
      expect(DIFFICULTY_ORDER).toContain(a.difficulty!)
    }
  })

  test('difficulty is withheld pre-verdict on HTTP and preserved post-verdict', () => {
    const a = buildAlert(tpl('phishing-attachment'))
    const pre = redactAlert({ ...(a as unknown as PlatformAlert), classification: undefined, status: 'New', triageNotes: [], timeline: [], viewedTabs: [], peerOpened: false, checklistDone: [], containment: [] })
    expect(pre.difficulty).toBeUndefined()
    expect(pre.templateKey).toBeUndefined()
    const post = redactAlert({ ...(a as unknown as PlatformAlert), classification: 'True Positive', status: 'Resolved', triageNotes: [], timeline: [], viewedTabs: [], peerOpened: false, checklistDone: [], containment: [] })
    expect(post.difficulty).toBe('easy')
    const pub = toPublicAlert(a, visibilityPolicy('training'))
    expect(pub.difficulty).toBeUndefined()
  })

  test('difficultyOfAlert: pre-stamp alerts fall back to medium', () => {
    expect(difficultyOfAlert({ difficulty: 'hard' })).toBe('hard')
    expect(difficultyOfAlert({})).toBe('medium')
    expect(difficultyOfAlert({ difficulty: 'garbage' })).toBe('medium')
  })
})
