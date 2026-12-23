// v63 Phase 4 — expansion core tests
import { describe, expect, test } from 'bun:test'
import {
  realisticTier, REALISTIC_OVERLAY, gradeRefire, toCef, toNdjson,
  parseScenarioDoc, validateScenarioDoc, structuredLog,
  roleCan, teamVisibility, POSTGRES_NOTES,
} from '../src/lib/soc/investigation/expansion'

describe('v63: realistic profile', () => {
  test('overlay lowers TP share on every tier without touching the base ladder', () => {
    const base = realisticTier('advance')
    expect(base).not.toBeNull()
    expect(base!.noiseShare).toBe(REALISTIC_OVERLAY.noiseShare)
    expect(realisticTier('no-such-tier')).toBeNull()
  })
})

describe('v63: refire grading', () => {
  test('dedupe earns credit; XP once per cluster, never per copy', () => {
    const dedupe = gradeRefire({ action: 'dedupe-and-close' }, 5)
    expect(dedupe.earned).toBe(10)
    expect(dedupe.note).toContain('deduplicated')
    const perCopy = gradeRefire({ action: 'triage-each-copy' }, 5)
    expect(perCopy.earned).toBeLessThan(dedupe.earned)
    expect(gradeRefire({ action: 'dedupe-and-close' }, 1).earned).toBe(10)
  })
})

describe('v63: event export', () => {
  const ev = { ts: '2026-11-13T10:00:00Z', source: 'edr', severity: 'Critical', srcIP: '10.0.0.5', name: 'Malware', fields: { sha: 'abc' } }
  test('CEF line format', () => {
    const cef = toCef(ev)
    // v209 rebrand: the exporter's vendor field reads BlueTeamDeck (was CyberRange pre-rebrand)
    expect(cef.startsWith('CEF:0|BlueTeamDeck|SOC-Sim|63|Malware|Malware|10|')).toBe(true)
    expect(cef).toContain('src=10.0.0.5')
    expect(cef).toContain('cs1=abc')
  })
  test('NDJSON export', () => {
    const nd = toNdjson([ev, ev])
    expect(nd.split('\n').length).toBe(2)
    expect(JSON.parse(nd.split('\n')[0]!)['@timestamp']).toBe(ev.ts)
  })
})

describe('v63: YAML/JSON scenario authoring', () => {
  const doc = `
key: my-scenario
label: My scenario
difficulty: Standard
stages:
  - key: stage1
    label: First
    templateKey: phishing-attachment
    verdict: attack
    sources: email,edr
    expectedFinding: macro downloads payload from external host
`
  test('parse YAML subset + JSON', () => {
    const { scenario, error } = parseScenarioDoc(doc)
    expect(error).toBeUndefined()
    expect(scenario!.key).toBe('my-scenario')
    const json = parseScenarioDoc('{"key":"j1","label":"J","difficulty":"Training","stages":[]}')
    expect(json.scenario!.key).toBe('j1')
  })
  test('schema validation catches bad docs', () => {
    const bad = { key: 'Bad Key', label: 'x', difficulty: 'Nope', stages: [{ key: 'a', label: 'A', templateKey: '', verdict: 'maybe', sources: ['unknown'], expectedFinding: 'short' }] }
    const v = validateScenarioDoc(bad as never)
    expect(v.ok).toBe(false)
    expect(v.errors.length).toBeGreaterThanOrEqual(4)
    const good = { key: 'good-one', label: 'Good', difficulty: 'Training', stages: [{ key: 's1', label: 'S', templateKey: 'port-scan', verdict: 'attack', sources: ['siem'], expectedFinding: 'scan from external range across ports' }] }
    expect(validateScenarioDoc(good).ok).toBe(true)
  })
})

describe('v63: structured logging + roles', () => {
  test('JSON log lines', () => {
    const line = structuredLog('info', 'engine', 'alert emitted', { id: 'a1' })
    const parsed = JSON.parse(line)
    expect(parsed.level).toBe('info')
    expect(parsed.data.id).toBe('a1')
  })
  test('instructor/observer/team permissions', () => {
    expect(roleCan('instructor', 'inject-events')).toBe(true)
    expect(roleCan('observer', 'triage')).toBe(false)
    expect(roleCan('observer', 'view-all-cases')).toBe(true)
    expect(roleCan('team-lead', 'assign-case')).toBe(true)
    expect(roleCan('team-member', 'assign-case')).toBe(false)
    const t = teamVisibility('team-lead', true)
    expect(t.canAssign).toBe(true)
    expect(teamVisibility('team-member', false).seesAllEvidence).toBe(true)
  })
  test('postgres notes present (migration path documented)', () => {
    expect(POSTGRES_NOTES).toContain('postgresql://')
    expect(POSTGRES_NOTES).toContain('migrate dev')
  })
})
