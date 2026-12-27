// ============================================================
// v66 — TITLE VARIETY tests: the anti-repeat shuffle bag and the
// end-to-end alert title variety on the highest-weight templates
// (the user-reported complaint: same headline, different alert).
// ============================================================
import { describe, expect, test } from 'bun:test'
import { pickBag, setSeed, clearSeed } from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES, buildAlert, TEMPLATE_VERSION } from '../src/lib/soc/shared/templates'

describe('v66: pickBag anti-repeat shuffle bag', () => {
  test('pool of one returns the entry untouched', () => {
    expect(pickBag('v66-single', ['only entry'])).toBe('only entry')
  })

  test('no two consecutive draws for the same key ever match', () => {
    setSeed(77)
    const pool = ['a', 'b', 'c', 'd', 'e', 'f']
    let last: string | null = null
    for (let i = 0; i < 120; i++) {
      const t = pickBag('v66-noRepeat', pool)
      expect(t).not.toBe(last)
      expect(pool).toContain(t)
      last = t
    }
    clearSeed()
  })

  test('full-pool coverage before reuse (bag semantics)', () => {
    setSeed(78)
    const pool = ['w', 'x', 'y', 'z']
    const seen = new Set<string>()
    for (let i = 0; i < 8; i++) seen.add(pickBag('v66-coverage', pool))
    expect(seen.size).toBe(4) // every entry served within 2 pool cycles
    clearSeed()
  })

  test('deterministic under the session seed (replay-safe)', () => {
    const pool = ['p1', 'p2', 'p3', 'p4', 'p5']
    setSeed(1000)
    const seqA = Array.from({ length: 10 }, () => pickBag('v66-det', pool))
    setSeed(1000) // new run: bags reset -> identical replay
    const seqB = Array.from({ length: 10 }, () => pickBag('v66-det', pool))
    expect(seqA).toEqual(seqB)
    clearSeed()
  })
})

describe('v66: alert headline variety (buildAlert level)', () => {
  test('phishing-attachment no longer repeats its headline back-to-back', () => {
    setSeed(4242)
    const tmpl = ALERT_TEMPLATES.find((t) => t.key === 'phishing-attachment')!
    const titles: string[] = []
    for (let i = 0; i < 14; i++) titles.push(buildAlert(tmpl).title)
    const unique = new Set(titles)
    expect(unique.size).toBeGreaterThan(1) // variety exists
    for (let i = 1; i < titles.length; i++) {
      expect(titles[i]).not.toBe(titles[i - 1]) // never the same phrase twice in a row
    }
    // every title still reads as the SAME incident class (grading identity)
    for (const t of titles) expect(t.toLowerCase()).toMatch(/phish|macro|attachment|helpdesk|purge/)
    clearSeed()
  })

  test('title facts agree with the alert body (single source of truth)', () => {
    setSeed(99)
    const tmpl = ALERT_TEMPLATES.find((t) => t.key === 'phishing-attachment')!
    for (let i = 0; i < 12; i++) {
      const a = buildAlert(tmpl)
      const m = a.title.match(/(\d+) (inboxes|mailboxes|recipients)/)
      if (m) expect(a.description).toContain(`Delivered to ${m[1]} recipients`) // same count as body
    }
    clearSeed()
  })

  test('impossible-travel titles reuse the geo fact, never contradict it', () => {
    setSeed(101)
    const tmpl = ALERT_TEMPLATES.find((t) => t.key === 'impossible-travel')!
    for (let i = 0; i < 10; i++) {
      const a = buildAlert(tmpl)
      const geoInTitle = ['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'].find((g) => a.title.includes(g))
      if (geoInTitle) expect(a.description).toContain(`authenticated successfully from ${geoInTitle}`)
    }
    clearSeed()
  })

  test('all 13 high-weight templates now draw from a pool (variety present)', () => {
    const keys = ['ssh-bruteforce', 'password-spray', 'phishing-url-click', 'malware-dropper',
      'c2-beacon', 'port-scan', 'authorized-scan', 'batch-logins', 'vpn-mfa-flaky',
      'usb-charge-mount', 'patch-wave-fleet']
    setSeed(555)
    for (const key of keys) {
      const tmpl = ALERT_TEMPLATES.find((t) => t.key === key)!
      const titles = new Set(Array.from({ length: 8 }, () => buildAlert(tmpl).title))
      expect(titles.size).toBeGreaterThan(1)
    }
    clearSeed()
  })

  test('TEMPLATE_VERSION bumped for the content change', () => {
    // v68: fact-hoisting changed template content → version .2
    // v602: the internet threat wave changed catalogue content → version bump
    expect(TEMPLATE_VERSION).toBe('2026-12-27.1')
  })
})
