// v137 VOICE SETTINGS + GUIDED WALKTHROUGHS — regression tests.
//
// The user's ask: adjustable talk speed + accent (persona) so it feels
// human, a stop button, and automated teaching with live examples plus
// mid-explanation questions that get answered before the lesson resumes.
//
// Pure halves tested here (no React, no fetch):
//   1. VOICE_PRESETS + readVoiceSettings/writeVoiceSettings — the five
//      measured personas, validation, persistence round-trip, clamping;
//   2. tutorSpeed(kind, base) — the learner's base speed multiplies the
//      kind register (lecture still slower than ack at every setting);
//   3. matchWalkthroughTopic — the four teachable investigations;
//   4. the step builders — verdict-safe (no ground-truth leaks), grounded
//      in the live fields they are handed;
//   5. route-side guards: clampTtsSpeed bounds.
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import {
  VOICE_PRESETS, readVoiceSettings, writeVoiceSettings, tutorSpeed,
  clampTtsSpeed, DEFAULT_VOICE_SETTINGS, SPEED_FLOOR, SPEED_CAP,
} from '../src/lib/soc/tutor-voice'
import {
  matchWalkthroughTopic, WALKTHROUGH_TOPICS,
  alertWalkthroughSteps, mailWalkthroughSteps, malwareWalkthroughSteps, intelWalkthroughSteps,
} from '../src/lib/soc/walkthrough'

/* ---- localStorage shim (bun has no DOM) ---- */
declare global {
  interface Window { localStorage: { getItem(k: string): string | null; setItem(k: string, v: string): void } }
}
const store = new Map<string, string>()
const g = globalThis as unknown as Record<string, unknown>
const win = { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) } } }
beforeEach(() => { g.window = win; store.clear() })
afterEach(() => { delete g.window })

describe('v137 voice settings', () => {
  test('the five measured personas are present with distinct ids', () => {
    expect(VOICE_PRESETS.map((p) => p.id)).toEqual(['kazi', 'tongtong', 'chuichui', 'xiaochen', 'jam'])
    for (const p of VOICE_PRESETS) {
      expect(p.label.length).toBeGreaterThan(0)
      expect(p.character.length).toBeGreaterThan(20) // real pitch/wpm notes, not filler
    }
  })

  test('readVoiceSettings defaults when nothing is stored (and SSR-safe)', () => {
    expect(readVoiceSettings()).toEqual(DEFAULT_VOICE_SETTINGS)
  })

  test('write → read round-trip persists persona + speed (+ v160 accent)', () => {
    writeVoiceSettings({ voice: 'xiaochen', speed: 0.85, recognitionLang: 'en-IN' })
    expect(readVoiceSettings()).toEqual({ voice: 'xiaochen', speed: 0.85, recognitionLang: 'en-IN' })
  })

  test('invalid stored values fall back field by field, never throw', () => {
    win.localStorage.setItem('soc.voice.settings', '{"voice":"does-not-exist","speed":99,"junk":1}')
    const s = readVoiceSettings()
    expect(s.voice).toBe(DEFAULT_VOICE_SETTINGS.voice) // unknown persona → default
    expect(s.speed).toBe(SPEED_CAP) // out-of-range speed → clamped, not dropped
    win.localStorage.setItem('soc.voice.settings', 'not json')
    expect(readVoiceSettings()).toEqual(DEFAULT_VOICE_SETTINGS)
  })

  test('writeVoiceSettings sanitizes bad input before persisting', () => {
    const s = writeVoiceSettings({ voice: 'nope', speed: 12 } as never)
    expect(s).toEqual({ voice: DEFAULT_VOICE_SETTINGS.voice, speed: SPEED_CAP, recognitionLang: DEFAULT_VOICE_SETTINGS.recognitionLang })
    expect(readVoiceSettings()).toEqual(s)
  })

  test('tutorSpeed multiplies the kind register by the learner base', () => {
    // lecture slower than ack at every base — the human pacing survives
    for (const base of [0.7, 0.9, 1.0, 1.2, 1.3]) {
      expect(tutorSpeed('lecture', base)).toBeLessThan(tutorSpeed('ack', base))
      expect(tutorSpeed('bridge', base)).toBeLessThanOrEqual(tutorSpeed('lecture', base))
      expect(tutorSpeed('question', base)).toBe(base)
    }
    expect(tutorSpeed('lecture', 1.0)).toBe(0.92) // the v129 cadence at default
  })

  test('clampTtsSpeed bounds anything the client sends', () => {
    expect(clampTtsSpeed(0.1)).toBe(SPEED_FLOOR)
    expect(clampTtsSpeed(9)).toBe(SPEED_CAP)
    expect(clampTtsSpeed('1.05')).toBe(1.05)
    expect(clampTtsSpeed(undefined)).toBe(1.0)
    expect(clampTtsSpeed(null)).toBe(1.0)
  })
})

describe('v137 guided walkthroughs', () => {
  test('the teachable investigations exist with views (v160: 12 topics)', () => {
    // v160 grew the registry beyond the original four — module-coverage
    // walks for network, siem, telemetry, coldcase, vulns, ioa,
    // playbooks, incidents. The head is unchanged; the tail is open.
    const ids = WALKTHROUGH_TOPICS.map((t) => t.id)
    expect(ids.slice(0, 4)).toEqual(['alert-triage', 'phishing', 'malware', 'threat-intel'])
    expect(ids.length).toBeGreaterThanOrEqual(12)
    const views = ['triage', 'mail', 'hunt', 'intel', 'network', 'terminal', 'coldcase', 'vulns', 'detections', 'playbooks', 'incidents']
    for (const t of WALKTHROUGH_TOPICS) {
      expect(views).toContain(t.view)
      expect(t.words.length).toBeGreaterThanOrEqual(3)
    }
  })

  test('matchWalkthroughTopic routes the user\'s own phrasings', () => {
    expect(matchWalkthroughTopic('teach me how to investigate an alert')?.id).toBe('alert-triage')
    expect(matchWalkthroughTopic('i want to learn phishing mail analysis')?.id).toBe('phishing')
    expect(matchWalkthroughTopic('teach me malware')?.id).toBe('malware')
    expect(matchWalkthroughTopic('show me how threat intel works')?.id).toBe('threat-intel')
    expect(matchWalkthroughTopic('what is DNS tunneling')).toBeNull() // a question, not a walkthrough ask
  })

  test('alert walkthrough: grounded in the alert fields, verdict-safe', () => {
    const steps = alertWalkthroughSteps({
      id: 'ALR-261128-3167-1e8', title: 'Beacon pattern to known C2', severity: 'High', type: 'C2',
      hostname: 'fin-wks-04', username: 'jchen', srcIP: '10.0.3.100', dstIP: '185.22.44.9', protocol: 'HTTPS',
      mitreId: 'T1071', mitreName: 'Application Layer Protocol', mitreTactic: 'Command and Control',
    })
    expect(steps.length).toBe(5)
    const joined = steps.join(' ')
    for (const grounded of ['ALR-261128-3167-1e8', 'fin-wks-04', 'jchen', '10.0.3.100', '185.22.44.9', 'T1071']) {
      expect(joined).toContain(grounded) // the LIVE fields are spoken
    }
    expect(joined).not.toMatch(/ground truth|the answer is|true positive verdict:/i) // method, never the verdict
    expect(steps[0]!).toMatch(/^We are looking at live alert/) // the teacher's opening move
  })

  test('mail walkthrough: header chain + payload inventory + human lever', () => {
    const steps = mailWalkthroughSteps({
      alertId: 'ALR-1', subject: 'Urgent: invoice', from: 'ceo@lookalike.example',
      spf: 'fail', dkim: 'none', dmarc: 'fail — policy reject', senderIp: '198.51.100.9',
      attachments: [{ filename: 'invoice.pdf.exe' }], urls: ['hxxps://bad.example/x'],
    })
    const joined = steps.join(' ')
    for (const grounded of ['invoice.pdf.exe', 'hxxps://bad.example/x', '198.51.100.9', 'ceo@lookalike.example']) {
      expect(joined).toContain(grounded)
    }
    expect(steps[1]!).toMatch(/SPF fail|SPF unknown/) // the auth chain leads
    expect(joined).toContain('urgency') // the human-question step names the lever
  })

  test('malware walkthrough: the process tree reads as the story', () => {
    const steps = malwareWalkthroughSteps({
      alertId: 'ALR-2', title: 'Word spawned powershell', hostname: 'wks-09', loggedInUser: 'amara', os: 'Windows 11',
      verdict: 'malicious',
      processTree: [
        { pid: 1, name: 'winword.exe', cmd: 'C:\\doc\\invoice.docm' },
        { pid: 2, name: 'powershell.exe', cmd: '-enc AAAA' },
      ],
    })
    const joined = steps.join(' ')
    expect(joined).toContain('winword.exe')
    expect(joined).toContain('powershell.exe')
    expect(joined).toContain('malicious')
    expect(steps[0]!).toMatch(/process tree/) // the tree is the frame from step one
  })

  test('intel walkthrough: lookup → corroborate → attribute → act, on the live value', () => {
    const steps = intelWalkthroughSteps({ value: '185.22.44.9', kind: 'destination IP' })
    const joined = steps.join(' ')
    expect(joined).toContain('185.22.44.9')
    for (const stage of ['reputation', 'attribution', 'act']) expect(joined.toLowerCase()).toContain(stage)
  })

  test('every step builder degrades on sparse input (no throw, no undefined leak)', () => {
    const a = alertWalkthroughSteps({ id: 'X', title: 't', severity: 'Low', type: 'T' })
    expect(a.every((s) => s.length > 20 && !s.includes('undefined'))).toBeTrue()
    const m = mailWalkthroughSteps({ alertId: 'X', subject: 's', from: 'f', attachments: [], urls: [] })
    expect(m.every((s) => !s.includes('undefined'))).toBeTrue()
    const c = malwareWalkthroughSteps({ alertId: 'X', title: 't', processTree: [] })
    expect(c.every((s) => !s.includes('undefined'))).toBeTrue()
  })
})
