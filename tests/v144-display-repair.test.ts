// v144 tests — displayed transcript text: the screen shows what you
// SAID (phishing), not the ASR mis-hearing (fishing).
import { describe, test, expect } from 'bun:test'
import { repairAsrUtterance } from '../src/lib/soc/voice-pipeline'

describe('v144 displayed-transcript repairs (the mic-hears-you line)', () => {
  test('"fishing" spoken for phishing displays as phishing', () => {
    // what the engine returns raw; what the panel now shows
    expect(repairAsrUtterance('teach me how to investigator fishing')).toContain('phishing')
    expect(repairAsrUtterance('fishing')).toBe('phishing')
  })

  test('"in Alexis" garble displays as analysis', () => {
    expect(repairAsrUtterance('phishing in Alexis')).toBe('phishing analysis')
    expect(repairAsrUtterance('phishing in alexia')).toBe('phishing analysis')
  })

  test('non-security speech untouched (repairs only apply to their patterns)', () => {
    expect(repairAsrUtterance('what is the queue status')).toBe('what is the queue status')
    expect(repairAsrUtterance('show me open alerts')).toBe('show me open alerts')
  })

  test('ordinary phishing questions display correctly too', () => {
    expect(repairAsrUtterance('what is a phishing email')).toBe('what is a phishing email')
  })
})
