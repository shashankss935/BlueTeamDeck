// v143 regression tests — ASR homophone repairs route garbled teach
// requests to the live phishing walkthrough instead of the wrong lesson.
import { describe, test, expect } from 'bun:test'
import { repairAsrUtterance } from '../src/lib/soc/voice-pipeline'
import { matchWalkthroughTopic } from '../src/lib/soc/walkthrough'
import { routeVoiceCommand } from '../src/lib/soc/voice-intents'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'

const lessons = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => ({ code: t.code, title: l.title })))

describe('v143 ASR homophone repairs (phishing)', () => {
  test('"fishing" repairs to "phishing" — homophones in ASR', () => {
    expect(repairAsrUtterance('teach me how to investigator fishing')).toContain('phishing')
    expect(repairAsrUtterance('teach me how to investigator fishing in Alexis')).toContain('phishing')
  })

  test('"in Alexis" / "alexis" repairs to "analysis"', () => {
    expect(repairAsrUtterance('teach me phishing in Alexis')).toBe('teach me phishing analysis')
    expect(repairAsrUtterance('phishing alexis')).toBe('phishing analysis')
  })

  test('existing repairs stay intact (SIEM / ATT&CK / DNS)', () => {
    expect(repairAsrUtterance('see at and ck')).toBe('SIEM')
    expect(repairAsrUtterance('my dmarc fails')).toBe('DMARC fails')
  })

  test('non-phishing "fishing" contexts: the repair is deliberate', () => {
    // this is the trade-off we accept: "fishing" almost always means
    // phishing in a SOC; a literal angling question is out of scope here
    expect(repairAsrUtterance('gone fishing')).toContain('phishing')
  })
})

describe('v143 garbled teach requests reach the phishing walkthrough', () => {
  test('the real-world garble: "investigator fishing in Alexis"', () => {
    const fixed = repairAsrUtterance('teach me how to investigator fishing in Alexis')
    expect(matchWalkthroughTopic(fixed)?.id).toBe('phishing')
    const cmd = routeVoiceCommand(fixed, lessons)
    expect(cmd.intent).toBe('teach-topic')
    // the best lesson is an email/phishing one — NOT "KQL and SPL" (the
    // old wrong match via "investigator")
    expect(cmd.target).not.toMatch(/KQL/i)
    expect(cmd.target).toMatch(/[Ee]mail|[Pp]hishing/)
  })

  test('clean requests still work unchanged', () => {
    expect(matchWalkthroughTopic(repairAsrUtterance('teach me how to investigate phishing analysis'))?.id).toBe('phishing')
    expect(matchWalkthroughTopic(repairAsrUtterance('teach me malware analysis'))?.id).toBe('malware')
    expect(matchWalkthroughTopic(repairAsrUtterance('teach me alert triage'))?.id).toBe('alert-triage')
  })

  test('non-teach utterances with "phishing" do not become teach-topic', () => {
    const cmd = routeVoiceCommand('what is a phishing email', lessons)
    expect(cmd.intent).not.toBe('teach-topic') // a question, not a teach request
  })
})
