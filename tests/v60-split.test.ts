// ============================================================
// v60 P1.1 — the public / grading split.
// The browser NEVER receives groundTruth / templateKey; since v73d the
// L1/L2/L3 `levels` tag SHIPS again (v58/v59 behavior — tier routing,
// not grading data; it powers the triage level queues);
// non-training difficulty policies withhold guidance, response plan,
// attack timeline and chain linkage from the live feed; the platform
// redaction extends to the whole REST surface; the template catalogue
// is no longer importable into client bundles.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import {
  toPublicAlert, toGradingRecord, visibilityPolicy,
  type EngineAlert, type Difficulty,
} from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { redactAlert, type PlatformAlert } from '../src/lib/soc/store'

const TPL = ALERT_TEMPLATES[0]

function sampleFull(): EngineAlert {
  const a = buildAlert(TPL)
  a.levels = ['L1', 'L2']
  return a
}

const FORBIDDEN = ['groundTruth', 'templateKey'] // v73d: levels deliberately removed — they are tier routing, not grading

function keysDeep(obj: unknown, prefix = ''): string[] {
  if (obj === null || obj === undefined || typeof obj !== 'object') return []
  const out: string[] = []
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    out.push(prefix + k)
    out.push(...keysDeep(v, `${prefix}${k}.`))
  }
  return out
}

describe('v60 P1.1: toPublicAlert is an allowlist — grading keys never travel', () => {
  test('no difficulty policy ever emits groundTruth / templateKey at any depth', () => {
    const difficulties: (Difficulty | undefined)[] = ['training', 'standard', 'realistic', 'interview', undefined]
    for (const d of difficulties) {
      const pub = toPublicAlert(sampleFull(), visibilityPolicy(d))
      const keys = keysDeep(pub)
      for (const f of FORBIDDEN) {
        expect(keys.filter((k) => k === f || k.endsWith(`.${f}`))).toEqual([])
      }
    }
  })

  test('v73d: levels (tier routing) ride the wire under every policy', () => {
    const difficulties: (Difficulty | undefined)[] = ['training', 'standard', 'realistic', 'interview', undefined]
    for (const d of difficulties) {
      const pub = toPublicAlert(sampleFull(), visibilityPolicy(d))
      expect(pub.levels).toEqual(['L1', 'L2'])
    }
  })

  test('training policy (default) keeps the v59 UX: guidance, response, timeline, chain linkage', () => {
    const pub = toPublicAlert(sampleFull(), visibilityPolicy('training'))
    expect(pub.triageGuide).toBeString()
    expect(pub.why).toBeString()
    expect(pub.actions!.length).toBeGreaterThan(0)
    expect(pub.evidence?.response).toBeDefined()
    expect(pub.evidence?.attackTimeline).toBeDefined()
  })

  test('standard/realistic/interview withhold guidance, response plan, timeline, chain linkage', () => {
    for (const d of ['standard', 'realistic', 'interview'] as const) {
      const pub = toPublicAlert(sampleFull(), visibilityPolicy(d))
      expect(pub.triageGuide).toBeUndefined()
      expect(pub.why).toBeUndefined()
      expect(pub.actions).toEqual([])
      expect(pub.evidence?.response).toBeUndefined()
      expect(pub.evidence?.attackTimeline).toBeUndefined()
      expect(pub.evidence?.correlation).toBeUndefined()
    }
  })

  test('chainId / chainLabel / campaignNote follow showChainLinkage', () => {
    const ctx = { extIP: '203.0.113.9', intIP: '10.0.1.15', host: 'WS-101', user: 'jdoe', domain: 'evil.example', campaignNote: 'INFRASTRUCTURE MATCH: seen before.' }
    const full = buildAlert(ALERT_TEMPLATES.find((t) => t.key === 'port-scan')!, ctx, 'CHAIN-ABCD', 'Recon chain')
    // the note travels as its own field, NOT concatenated into the description
    expect(full.campaignNote).toContain('INFRASTRUCTURE MATCH')
    expect(full.description).not.toContain('INFRASTRUCTURE MATCH')
    const trainingPub = toPublicAlert(full, visibilityPolicy('training'))
    expect(trainingPub.chainId).toBe('CHAIN-ABCD')
    expect((trainingPub as unknown as { campaignNote?: string }).campaignNote).toContain('INFRASTRUCTURE MATCH')
    const interviewPub = toPublicAlert(full, visibilityPolicy('interview'))
    expect(interviewPub.chainId).toBeUndefined()
    expect(interviewPub.chainLabel).toBeUndefined()
    expect((interviewPub as unknown as { campaignNote?: string }).campaignNote).toBeUndefined()
  })

  test('toGradingRecord captures everything the grading routes need — server-side only', () => {
    const full = sampleFull()
    const g = toGradingRecord(full, { seed: 12345, ordinal: 7, eventKind: 'noise' })
    expect(g.alertId).toBe(full.id)
    expect(g.groundTruth).toBe(full.groundTruth)
    expect(g.templateKey).toBe(TPL.key)
    expect(g.levels).toEqual(['L1', 'L2'])
    expect(g.seed).toBe(12345)
    expect(g.ordinal).toBe(7)
    expect(g.eventKind).toBe('noise')
  })

  test('policy function is total: unknown/undefined → training (current behavior)', () => {
    expect(visibilityPolicy(undefined).difficulty).toBe('training')
    expect(visibilityPolicy('nonsense' as Difficulty).difficulty).toBe('training')
    expect(visibilityPolicy('interview').showGuidance).toBeFalse()
  })
})

describe('v60 P1.1: platform redaction covers the whole REST surface', () => {
  const full = ((): PlatformAlert => {
    const a = sampleFull() as unknown as PlatformAlert
    a.status = 'New'
    a.triageNotes = []
    a.timeline = []
    a.viewedTabs = []
    a.peerOpened = false
    a.checklistDone = []
    a.containment = []
    return a
  })()

  test('v73d: templateKey ALWAYS stripped; levels SHIP (even after classification)', () => {
    const pre = redactAlert({ ...full, classification: undefined })
    expect(pre.templateKey).toBeUndefined()
    expect(pre.levels).toEqual(full.levels) // tier routing restored (v58/v59 merge)
    const post = redactAlert({ ...full, classification: 'True Positive' })
    expect(post.templateKey).toBeUndefined()
    expect(post.levels).toEqual(full.levels)
  })

  test('groundTruth / why stay gated until classification (v13 contract intact)', () => {
    const pre = redactAlert({ ...full, classification: undefined })
    expect(pre.groundTruth).toBeUndefined()
    expect(pre.why).toBeUndefined()
    const post = redactAlert({ ...full, classification: 'False Positive' })
    expect(post.groundTruth).toBe(full.groundTruth) // the ALERT's truth ships post-classification
    expect(post.why).toBeString()
  })

  test('the playbook scenario is resolved SERVER-side — the UI needs no templateKey', () => {
    const pre = redactAlert({ ...full, classification: undefined })
    expect(pre.scenario).toBeDefined()
    expect(pre.scenario!.question).toBeString()
    expect(pre.scenario!.mitre).toBeString()
  })
})

describe('v60 P1.1: the catalogue cannot leak into client bundles again', () => {
  const walk = (dir: string): string[] => {
    const out: string[] = []
    for (const f of readdirSync(dir)) {
      const p = join(dir, f)
      const st = statSync(p)
      if (st.isDirectory()) out.push(...walk(p))
      else if (p.endsWith('.tsx') || p.endsWith('.ts')) out.push(p)
    }
    return out
  }

  test('no client file (components/, store/, app pages) value-imports the template catalogue', () => {
    const roots = ['src/components', 'src/store', 'src/app']
    const offenders: string[] = []
    for (const root of roots) {
      for (const f of walk(join(process.cwd(), root))) {
        const src = readFileSync(f, 'utf8')
        // any non-type import of the catalogue module is a bundle leak
        const m = src.match(/^import\s+\{[^}]*\}\s+from\s+'@\/lib\/soc\/shared\/templates'/m)
        if (m) offenders.push(f.replace(process.cwd() + '/', ''))
        // and no client surface may reference the catalogue identifiers.
        // Comment-only lines are stripped first: a comment cannot compile
        // into a bundle (v211 false positive — case-room.tsx documents
        // the v211 PERF split in prose and named the identifier it removed).
        const code = src
          .split('\n')
          .filter((l) => {
            const t = l.trim()
            return t !== '' && !t.startsWith('//') && !t.startsWith('/*') && !t.startsWith('*')
          })
          .join('\n')
        if (/ALERT_TEMPLATES|CHAINS\b|weightedTemplate|buildAlert\b/.test(code) && f.includes('components')) {
          offenders.push(f.replace(process.cwd() + '/', '') + ' (identifier)')
        }
      }
    }
    expect(offenders).toEqual([])
  })
})
