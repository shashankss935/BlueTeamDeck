import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  scrubPreVerdictAlert, scrubTicketVerdictText, neutralisePriorText,
  stripGuideMaterial, toPublicAlert, visibilityPolicy,
} from '../src/lib/soc/shared/ids'

// Quality-fix Pass 1 (alerts): leak gates from the 2027-01-02 counts
// quality audit §1. Pre-verdict payloads must not carry the verdict in
// packet falsification, corp priors, ticket text, or the type field;
// Guide OFF must strip guide material on every wire; the serverless
// seed must never be a public constant.

const LEAKY = {
  title: 'Service installed on fin-wks-04',
  description: 'Unsigned binary in a user-writable path. No change ticket exists.',
  rawLog: 'event=7045 change=CHG-4412 "quarterly patching" window=active host=fin-wks-04',
  type: 'Operations',
  source: 'EDR',
  triageGuide: 'isolate the host',
  why: 'attacker converting access',
  actions: ['Isolate host'],
  packet: {
    falsification: 'If a covering change ticket surfaces, the attack read collapses.',
    tension: 'expected work vs attack',
    tierActions: { L1: ['Verify the ticket'] },
    baseline: { changeCheck: 'Open change CR-4412 covers this window', changeTicket: 'CR-4412' },
    pivots: [{ sensor: 'agent', log: 'tool=read_ticket id=CHG-8842 ok verdict=phish' }],
    enrichment: [],
  },
  evidence: {
    corp: {
      changes: [{ id: 'CHG-4412', title: 'Patch wave', covers: true, note: 'authorization confirmed' }],
      priors: [
        { when: '11 days ago', what: 'proxy block', outcome: 'closed — blocked', sameEntity: 'attacker infra 203.0.113.45' },
        { when: 'last month', what: 'same pattern', outcome: 'closed benign — matched the change record', sameEntity: 'host fin-wks-04' },
        { when: '9 days ago', what: 'same rule', outcome: 'closed FP — rule tuning ticket OPEN', sameEntity: 'host fin-wks-04' },
      ],
      hr: { travelNote: 'no travel entry' },
    },
    response: { steps: ['isolate'] },
    attackTimeline: [{ actor: 'attacker', action: 'x' }],
  },
}

describe('quality alerts: pre-verdict scrub', () => {
  test('packet falsification STRING is branch-free (was array-only scrub)', () => {
    const out = scrubPreVerdictAlert(structuredClone(LEAKY) as never, false) as never as typeof LEAKY
    expect(typeof out.packet.falsification).toBe('string')
    expect(out.packet.falsification).not.toMatch(/attack read collapses|benign read collapses|covers/i)
    expect(out.packet.baseline.changeTicket).toBeUndefined()
    expect(out.packet.baseline.changeCheck).toContain('Search change records')
    expect(JSON.stringify(out.packet.pivots)).not.toContain('CHG-8842')
    expect(JSON.stringify(out.packet.pivots)).not.toContain('verdict=phish')
  })

  test('corp priors + change note carry no verdict words', () => {
    const out = scrubPreVerdictAlert(structuredClone(LEAKY) as never, false) as never as typeof LEAKY
    const json = JSON.stringify(out.evidence.corp)
    expect(json).not.toMatch(/attacker infra|closed benign|closed FP|authorization confirmed/i)
    expect(out.evidence.corp.changes[0]!.covers).toBeUndefined()
    expect(neutralisePriorText('closed FP — vendor behavior confirmed')).not.toContain('FP')
  })

  test('CHG-/no-ticket verdict text stripped from card fields + rawLog', () => {
    const out = scrubPreVerdictAlert(structuredClone(LEAKY) as never, false) as never as typeof LEAKY
    expect(out.description).not.toMatch(/no change ticket/i)
    expect(out.description).toContain('Unsigned binary')
    expect(out.rawLog).not.toMatch(/CHG-\d|window=active/)
    expect(scrubTicketVerdictText('WAF blocked attempts. Change CHG-1234 covers this window.'))
      .toBe('WAF blocked attempts.')
  })

  test("type 'Operations' (45/45 benign tell) remapped pre-verdict, restored post-verdict", () => {
    const pre = scrubPreVerdictAlert(structuredClone(LEAKY) as never, false) as never as typeof LEAKY
    expect(pre.type).not.toBe('Operations')
    const post = scrubPreVerdictAlert(structuredClone(LEAKY) as never, true) as never as typeof LEAKY
    expect(post.type).toBe('Operations')
    expect(post.packet.falsification).toContain('attack read collapses')
  })
})

describe('quality alerts: Guide OFF zero payload', () => {
  test('stripGuideMaterial removes guide/why/actions + packet help', () => {
    const out = stripGuideMaterial(structuredClone(LEAKY) as never) as never as Record<string, unknown>
    expect(out.triageGuide).toBeUndefined()
    expect(out.why).toBeUndefined()
    expect(out.actions).toEqual([])
    const pk = out.packet as Record<string, unknown>
    expect(pk.tierActions).toBeUndefined()
    expect(pk.falsification).toBeUndefined()
    expect(pk.tension).toBeUndefined()
    const ev = out.evidence as Record<string, unknown>
    expect(ev.response).toBeUndefined()
    expect(ev.attackTimeline).toBeUndefined()
  })

  test('toPublicAlert guideOff strips even under training policy; guide-on unchanged', () => {
    const alert = {
      ...structuredClone(LEAKY), id: 'ALR-1', groundTruth: 'True Positive',
      templateKey: 'x', severity: 'High', levels: ['L1'],
    }
    const off = toPublicAlert(alert as never, visibilityPolicy('training'), { guideOff: true }) as unknown as Record<string, unknown>
    expect(off.triageGuide).toBeUndefined()
    expect(off.why).toBeUndefined()
    expect(off.actions).toEqual([])
    const on = toPublicAlert(alert as never, visibilityPolicy('training')) as unknown as Record<string, unknown>
    expect(on.triageGuide).toBe('isolate the host')
  })

  test('local engine emits per-socket with guide gate; client sends mode', () => {
    const engine = readFileSync('mini-services/soc-engine/index.ts', 'utf8')
    expect(engine).not.toContain("io.emit('alert:new'")
    expect(engine).toContain('stripGuideMaterial')
    expect(engine).toContain("socket.on('guide:set'")
    const client = readFileSync('src/store/soc-client.ts', 'utf8')
    expect(client).toContain('guideMode: get().guideMode')
    expect(client).toContain("socket?.emit('guide:set', next)")
  })
})

describe('quality alerts: serverless seed is secret-derived', () => {
  test('no public constant seed remains', () => {
    const feed = readFileSync('src/lib/soc/serverless-feed.ts', 'utf8')
    expect(feed).not.toContain('0x50C204')
    expect(feed).toContain('SOC_SESSION_SALT')
    expect(feed).toContain('deriveSessionSeed')
    expect(feed).toContain('getRandomValues')
  })
})
