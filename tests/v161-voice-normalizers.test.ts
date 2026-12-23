// ============================================================
// BlueTeamDeck SOC Simulator — v161 TESTS 1+2 (V4 §13):
//   Test 1 — spoken-text normalizer
//   Test 2 — post-STT terminology normalizer
//
// Pure-module tests: no network, no SDK, no cloud keys — the V4
// "deterministically offline" contract.
// ============================================================
import { describe, test, expect } from 'bun:test'
import {
  spokenForTts, normalizeAcronyms, normalizeIps, normalizeEventIds,
  shortenHashes, stripCodeBlocks, stripMarkdown, stripUrls,
} from '../src/lib/soc/voice/spoken-normalizer'
import { clampSpokenWords, wantsDeepExplanation, SPOKEN_MAX_WORDS } from '../src/lib/soc/voice/sse-protocol'
import {
  normalizeTerminology, detectClarification, normalizeSttUtterance,
} from '../src/lib/soc/voice/stt-normalizer'

describe('v161 Test 1 — spoken-text normalizer (pre-TTS)', () => {
  test('markdown stripping: headers, emphasis, bullets, tables, links', () => {
    const md = '## Alert analysis\nThe **beacon** is *unusual*.\n- first\n- second\n| a | b |\n[see the course](https://x)\n'
    const out = spokenForTts(md)
    expect(out).not.toContain('##')
    expect(out).not.toContain('**')
    expect(out).not.toContain('~~')
    expect(out).not.toContain('| a |')
    expect(out.toLowerCase()).toContain('beacon')
    expect(out.toLowerCase()).toContain('unusual')
    expect(out).not.toContain('](https')
  })

  test('code blocks NEVER reach TTS — replaced with a verbal reference', () => {
    const withCode = 'Run this:\n```kql\nAlerts | where severity == "High"\n```\nand check the results.'
    const out = spokenForTts(withCode)
    expect(out).not.toContain('```')
    expect(out).not.toContain('where severity')
    expect(out.toLowerCase()).toContain('screen')
    // inline code fences are stripped but the short content stays speakable
    const inline = 'check `event 4624` in the log'
    expect(spokenForTts(inline)).toContain('event')
  })

  test('long hashes are referenced, never character-read', () => {
    const sha = 'a3f9c2e8b1d4f6a7c0e5b8d9f2a4c6e8b1d3f5a7c9e2b4d6f8a1c3e5b7d9'
    const out = spokenForTts(`the file hash ${sha} is malicious`)
    expect(out).toContain('…')
    expect(out).not.toContain(sha)
    expect(out).not.toMatch(/[0-9a-f]{40}/)
  })

  test('IP addresses are spoken at a readable pace (comma-separated octets)', () => {
    const out = spokenForTts('traffic from 10.0.3.100 to 185.22.44.9')
    expect(out).toContain('10, 0, 3, 100')
    expect(out).toContain('185, 22, 44, 9')
    expect(out).not.toContain('10.0.3.100')
  })

  test('event IDs read clearly (digits spaced, both the "event 4624" and bare forms)', () => {
    expect(spokenForTts('check event 4624 in the log')).toContain('4 6 2 4')
    expect(spokenForTts('failed auth is 4625')).toContain('4 6 2 5')
    expect(spokenForTts('powershell creation is event 4688')).toContain('4 6 8 8')
  })

  test('acronyms normalize consistently (SOC, SIEM, KQL, SPL, SPF, DKIM, DMARC, CVE, Sysmon)', () => {
    const out = normalizeAcronyms('the soc uses a siem with kql and spl; check spf dkim dmarc and the cve; sysmon caught it')
    expect(out).toContain('SOC'); expect(out).toContain('SIEM'); expect(out).toContain('KQL')
    expect(out).toContain('SPL'); expect(out).toContain('SPF'); expect(out).toContain('DKIM')
    expect(out).toContain('DMARC'); expect(out).toContain('CVE'); expect(out).toContain('Sysmon')
    // normal words are untouched
    expect(spokenForTts('the analysis continues')).toContain('analysis')
  })

  test('URLs never read aloud — referenced verbally', () => {
    const out = spokenForTts('the link is https://evil.example.com/payload')
    expect(out).not.toContain('evil.example.com')
    expect(out.toLowerCase()).toContain('screen')
  })

  test('the 55-word spoken cap is enforced at transport level', () => {
    const long = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ')
    const r = clampSpokenWords(long)
    expect(r.truncated).toBe(true)
    expect(r.text.split(/\s+/).length).toBeLessThanOrEqual(SPOKEN_MAX_WORDS)
    // a short answer passes untouched
    expect(clampSpokenWords('This is short.').truncated).toBe(false)
    // a deep-explanation request lifts the cap
    expect(wantsDeepExplanation('explain beaconing in depth please')).toBe(true)
    expect(wantsDeepExplanation('what is a SIEM')).toBe(false)
    const deep = clampSpokenWords(long, 220)
    expect(deep.truncated).toBe(false)
  })

  test('units compose: full spoken pass is idempotent on clean prose', () => {
    const clean = 'The alert fired on host finance web one. Check the SIEM next.'
    const once = spokenForTts(clean)
    expect(spokenForTts(once)).toBe(once)
  })
})

describe('v161 Test 2 — post-STT terminology normalizer', () => {
  test('the V4 spec corrections fire on mis-hearings', () => {
    expect(normalizeTerminology('teach me cis mon analysis')).toContain('Sysmon')
    expect(normalizeTerminology('show me the see em logs')).toContain('SIEM')
    expect(normalizeTerminology('what is dee mark policy')).toContain('DMARC')
    expect(normalizeTerminology('explain mimic cats attack')).toContain('Mimikatz')
    expect(normalizeTerminology('run power shell script')).toContain('PowerShell')
    expect(normalizeTerminology('is this a zero day')).toContain('Zero-Day')
  })

  test('context-sensitive: corrections respect the unless-guard', () => {
    // "see em" near tool-talk corrects; a literal "see an em" reading does not
    const corrected = normalizeTerminology('the see em tool flagged it')
    expect(corrected).toContain('SIEM')
  })

  test('low-confidence protection: ambiguous terms are flagged, not auto-corrected', () => {
    // "the mark" in a fail context is ambiguous — flagged for clarification
    const flagged = detectClarification('the mark failed on this message')
    expect(flagged).not.toBeNull()
    expect(flagged!.ask.toLowerCase()).toContain('dmarc')
    // a clean utterance needs no clarification
    expect(detectClarification('teach me phishing analysis')).toBeNull()
    // the pair returns together
    const both = normalizeSttUtterance('teach me cis mon')
    expect(both.text).toContain('Sysmon')
    expect(both.clarify).toBeNull()
  })

  test('protection against wrong corrections: unambiguous text is untouched', () => {
    const safe = 'the analyst saw a suspicious login from a new country'
    expect(normalizeTerminology(safe)).toBe(safe)
    // technical terms already correct stay canonical
    expect(normalizeTerminology('check Sysmon event')).toContain('Sysmon')
    expect(normalizeTerminology('the SIEM is the SIEM')).toContain('SIEM')
  })
})
