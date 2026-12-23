// v123 — the difficulty ladder REBUILT from real-world triage guidance and
// scoped to the L1 seat. These tests pin the contract the v121 ladder broke:
// at the L1 seat every bucket must be genuinely populated (the live bug was
// hard = 0 L1-fit templates → the Hard button showed an empty queue), and
// the classification follows the researched framework (close-in-2-minutes
// known patterns → judgment middle → mandatory-escalation class).
import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import { levelsForKey } from '../src/lib/soc/shared/level-fit'
import { TIERED_PATTERN_TEMPLATES } from '../src/lib/soc/shared/patterns-index'
import { difficultyFor, difficultyOfAlert, DIFFICULTY_ORDER, type AlertDifficulty } from '../src/lib/soc/shared/template-difficulty'

const tpl = (key: string) => ALERT_TEMPLATES.find((t) => t.key === key)

describe('v123 difficulty ladder: the L1 learning queue spans all three buckets', () => {
  // THE regression guard for the reported bug: tierQueue(list, 'L1') filters
  // to L1-routed alerts, so the L1 seat can only ever show L1-fit templates.
  // If no L1-fit template is hard, the Hard button at L1 is an empty queue.
  test('L1-fit templates exist in easy, medium AND hard', () => {
    // Dec-12: the full catalog is the union (live pool + tiered corpus)
    const ALL = [...ALERT_TEMPLATES, ...TIERED_PATTERN_TEMPLATES]
    const l1 = ALL.filter((t) => levelsForKey(t.key).includes('L1'))
    const counts: Record<AlertDifficulty, number> = { easy: 0, medium: 0, hard: 0 }
    for (const t of l1) counts[t.difficulty as AlertDifficulty] += 1
    for (const d of DIFFICULTY_ORDER) expect(counts[d]).toBeGreaterThan(0)
    // a meaningful learning progression, not one lonely hard alert
    expect(counts.easy).toBeGreaterThan(100)
    expect(counts.medium).toBeGreaterThan(50)
    expect(counts.hard).toBeGreaterThanOrEqual(7)
  })

  test('every seat spans all three buckets (ladder independent of levels)', () => {
    for (const lv of ['L1', 'L2', 'L3'] as const) {
      const set = ALERT_TEMPLATES.filter((t) => levelsForKey(t.key).includes(lv))
      for (const d of DIFFICULTY_ORDER) {
        expect(set.some((t) => t.difficulty === d), `${lv} has no ${d} templates`).toBeTrue()
      }
    }
  })
})

describe('v123 difficulty ladder: the researched classification', () => {
  test('easy — the under-two-minutes known-pattern class', () => {
    for (const key of ['ssh-bruteforce', 'password-spray', 'phishing-attachment', 'phishing-url-click', 'malware-dropper', 'port-scan', 'authorized-scan', 'ddos', 'batch-logins']) {
      expect(tpl(key)?.difficulty, `${key} should be easy`).toBe('easy')
    }
  })
  test('medium — the judgment middle (entity resolution + behavioural comparison)', () => {
    // impossible travel is the canonical judgment call in the tier-1 guide
    for (const key of ['impossible-travel', 'vpn-geo-change', 'bec', 'email-spoofing', 'insider-usb', 'ti-domain-hit', 'cryptojacking', 'mass-download', 'backup-exfil-lookalike', 'scheduled-egress-lookalike']) {
      expect(tpl(key)?.difficulty, `${key} should be medium`).toBe('medium')
    }
  })
  test('hard — the mandatory-escalation class (recognize it, escalate it)', () => {
    for (const key of ['dns-tunneling', 'ransomware', 'c2-beacon', 'kerberoasting', 'golden-ticket', 'cloud-root-access-key', 'lateral-wmi', 'lateral-psexec', 'data-exfil', 'impact-mass-encryption', 'impact-security-tools-killed', 'coll-mailbox-rule', 'mailbox-forward-rule', 'rd-loader-tooling', 'helpdesk-social-reset', 'file-download-execute']) {
      expect(tpl(key)?.difficulty, `${key} should be hard`).toBe('hard')
    }
  })

  test('the type rules fire on key patterns (not just known keys)', () => {
    // unlisted keys that match a rule classify by TYPE — this is what keeps
    // future catalogue additions from silently landing in the wrong bucket
    expect(difficultyFor('lateral-NEW-VECMagic', 'attack')).toBe('hard')
    expect(difficultyFor('c2-NEW-profile', 'attack')).toBe('hard')
    expect(difficultyFor('NEW-kerberoasting-variant', 'attack')).toBe('hard')
    expect(difficultyFor('NEW-ransomware-behaviour', 'attack')).toBe('hard')
    expect(difficultyFor('NEW-impossible-travel-geo', 'batch2')).toBe('medium')
    expect(difficultyFor('NEW-mfa-fatigue-burst', 'batch1')).toBe('medium')
    expect(difficultyFor('NEW-bruteforce-source', 'attack')).toBe('easy')
    expect(difficultyFor('NEW-phishing-campaign', 'attack')).toBe('easy')
    // group bases still mop up unmatched keys
    expect(difficultyFor('totally-unlisted', 'noise')).toBe('easy')
    expect(difficultyFor('totally-unlisted', 'attack')).toBe('medium')
  })

  test('the L1 hard set IS the escalate-on-sight class', () => {
    const l1Hard = new Set(ALERT_TEMPLATES.filter((t) => levelsForKey(t.key).includes('L1') && t.difficulty === 'hard').map((t) => t.key))
    // ransomware-stage encryption, security-tool tampering, ATO mailbox
    // persistence, LOLBin loaders, social-engineering reset, drive-by exec
    for (const key of ['impact-mass-encryption', 'impact-security-tools-killed', 'coll-mailbox-rule', 'mailbox-forward-rule', 'rd-loader-tooling', 'helpdesk-social-reset', 'file-download-execute']) {
      expect(l1Hard.has(key), `${key} must be L1-fit AND hard`).toBeTrue()
    }
  })

  test('the L1 hard set spawns reliably (practice-critical weights)', () => {
    // 7 templates × weight 9 ≈ 2.3% of the spawn pool — rare by nature (it
    // IS the escalate-on-sight class) but almost never absent from a live
    // window. If a future edit drops these weights the Hard button at L1
    // starts flickering empty again — this pin catches that.
    const keys = ['file-download-execute', 'rd-loader-tooling', 'coll-mailbox-rule', 'impact-security-tools-killed', 'impact-mass-encryption', 'helpdesk-social-reset', 'mailbox-forward-rule']
    for (const k of keys) expect(tpl(k)?.weight, `${k} practice weight`).toBeGreaterThanOrEqual(9)
  })

  test('difficultyOfAlert fallback keeps old alerts in the middle bucket', () => {
    expect(difficultyOfAlert({})).toBe('medium')
    expect(difficultyOfAlert({ difficulty: 'bogus' })).toBe('medium')
    expect(difficultyOfAlert({ difficulty: 'hard' })).toBe('hard')
  })
})
