// v139 voice-pipeline regression tests: sentence chunking (TTS-friendly
// splits, abbreviation-safe), spoken-letter recovery, filler stripping,
// ASR repairs. All pure — no browser, no SDK.
import { describe, test, expect } from 'bun:test'
import {
  splitSpokenSentences, joinSpokenSentences, spokenLetterToIndex,
  stripSpokenFillers, repairAsrUtterance,
} from '../src/lib/soc/voice-pipeline'

describe('v139 sentence chunking', () => {
  test('splits multi-sentence answers at sentence enders', () => {
    const chunks = splitSpokenSentences('Read the claim first. Severity high means act now, not later! What fired? Type is command and control.')
    expect(chunks.length).toBe(4)
    expect(chunks[0]).toBe('Read the claim first.')
    expect(chunks[2]).toBe('What fired?')
  })

  test('never splits inside an ATT&CK technique id or compound', () => {
    const text = 'The technique T 1046 maps to network service scanning in the ATT and CK framework. It is a recon tactic.'
    const chunks = splitSpokenSentences(text)
    expect(chunks.length).toBe(2)
    expect(chunks[0]).toContain('T 1046')
    expect(chunks[0]).toContain('ATT and CK')
    // no chunk boundary may cut the compound
    expect(chunks.join(' ')).toBe(joinSpokenSentences(chunks))
  })

  test('round-trips to the original text (no word lost or duplicated)', () => {
    const text = 'First read severity. Then the MITRE id T 1059 maps to command interpreter. Say the five Ws out loud; an analyst who cannot read the row cannot triage it.'
    const chunks = splitSpokenSentences(text)
    expect(joinSpokenSentences(chunks)).toBe(text.replace(/\s+/g, ' ').trim())
  })

  test('long comma spans split into TTS-sized pieces', () => {
    const long = 'A DMARC failure means the sender is not who they claim to be, alignment between the visible From domain and the real sender broke, the first strong signal the message deserves the full read, not proof of maliciousness by itself, and corroboration comes next.'
    const chunks = splitSpokenSentences(long)
    expect(chunks.length).toBeGreaterThan(1)
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(200)
  })

  test('empty and whitespace-only text produce no chunks', () => {
    expect(splitSpokenSentences('')).toEqual([])
    expect(splitSpokenSentences('   ')).toEqual([])
  })
})

describe('v139 spoken-letter recovery', () => {
  test('maps bare letters and homophone words to option indexes', () => {
    expect(spokenLetterToIndex('B')).toBe(1)
    expect(spokenLetterToIndex('bee')).toBe(1)
    expect(spokenLetterToIndex('C')).toBe(2)
    expect(spokenLetterToIndex('see')).toBe(2)
    expect(spokenLetterToIndex('ay')).toBe(0)
    expect(spokenLetterToIndex('dee')).toBe(3)
  })

  test('recovers the letter from hedged spoken answers', () => {
    expect(spokenLetterToIndex('um, I would say B')).toBe(1)
    expect(spokenLetterToIndex('option C please')).toBe(2)
    expect(spokenLetterToIndex('the letter D')).toBe(3)
    expect(spokenLetterToIndex('B.')).toBe(1)
    expect(spokenLetterToIndex('I think it is A')).toBe(0)
    expect(spokenLetterToIndex('B I think')).toBe(1)
  })

  test('non-letter answers return null (fall through to freeform)', () => {
    expect(spokenLetterToIndex('the destination IP reputation')).toBeNull()
    expect(spokenLetterToIndex('I am not sure')).toBeNull()
    expect(spokenLetterToIndex('')).toBeNull()
    // multi-word freeform answers are not letters
    expect(spokenLetterToIndex('read the claim first')).toBeNull()
  })
})

describe('v139 filler stripping + ASR repair', () => {
  test('strips spoken fillers before routing', () => {
    expect(stripSpokenFillers('um what is a SIEM exactly?')).toBe('what is a siem exactly?')
    expect(stripSpokenFillers('uh, like, how do I triage an alert')).toBe('how do i triage an alert')
    expect(stripSpokenFillers('erm tell me about DMARC')).toBe('tell me about dmarc')
  })

  test('repairs common mis-hearings of platform vocabulary', () => {
    expect(repairAsrUtterance('what does see at and ck mean')).toBe('what does SIEM mean')
    expect(repairAsrUtterance('explain the i o c list')).toBe('explain the IOC list')
    expect(repairAsrUtterance('how does my dmarc work')).toBe('how does DMARC work')
  })

  test('repair leaves correct vocabulary untouched', () => {
    expect(repairAsrUtterance('what is a SIEM')).toBe('what is a SIEM')
    expect(repairAsrUtterance('run the DNS lookup')).toBe('run the DNS lookup')
  })
})
