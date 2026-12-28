// ============================================================
// CyberRange SOC — v33 "Advancement" feature tests (bun:test)
// Deep-link routing · shared SLA math · report/export suite ·
// IOC watchlist · IOA rule telemetry · manual incident guards
// Run: bun test tests/
// ============================================================
import { describe, expect, test, beforeEach, afterEach } from 'bun:test'

/* ---------------- v33: deep-link hash router ---------------- */

import { parseHash, hashFor, isDeepView, DEEPLINK_VIEWS } from '../src/lib/soc/deeplink'

describe('v33: deep-link routing', () => {
  test('every SPA view is routable', () => {
    for (const v of DEEPLINK_VIEWS) {
      expect(parseHash(`#/${v}`)).toEqual({ view: v })
    }
  })

  test('alert and incident segments parse', () => {
    expect(parseHash('#/triage/alert/ALT-1024')).toEqual({ view: 'triage', alertId: 'ALT-1024' })
    expect(parseHash('#/incidents/incident/INC-7')).toEqual({ view: 'incidents', incidentId: 'INC-7' })
  })

  test('empty and unknown links return null (state stays untouched)', () => {
    expect(parseHash('')).toBeNull()
    expect(parseHash('#/')).toBeNull()
    expect(parseHash('#/nope')).toBeNull()
    expect(parseHash('#/triage/alert/')).toBeNull() // segment without an id
    expect(parseHash('#/triage/wrong/X')).toBeNull() // unknown trailing segment
  })

  test('hash accepts with or without the leading #, and decodes ids', () => {
    expect(parseHash('/dashboard')).toEqual({ view: 'dashboard' })
    expect(parseHash('#/triage/alert/ALT%201024')).toEqual({ view: 'triage', alertId: 'ALT 1024' })
  })

  test('hashFor round-trips through parseHash', () => {
    const h = hashFor('triage', 'ALT-9', null)
    expect(h).toBe('#/triage/alert/ALT-9')
    expect(parseHash(h)).toEqual({ view: 'triage', alertId: 'ALT-9' })
  })

  test('hashFor collapses empty selections and encodes specials', () => {
    expect(hashFor('dashboard', null, null)).toBe('#/dashboard')
    expect(hashFor('incidents', null, 'INC/7')).toBe('#/incidents/incident/INC%2F7')
  })

  // v310 (S100 site test): the four historically-advertised slugs must
  // deep-link exactly like the canonical ids — a shared or bookmarked
  // '#/command' (the old header-tooltip route for Command Center) may
  // not dump the visitor on Home. Aliases are read-only: hashFor keeps
  // writing the canonical form.
  test('advertised URL aliases parse to their canonical views (v310)', () => {
    expect(parseHash('#/command')).toEqual({ view: 'dashboard' })
    expect(parseHash('#/cold-cases')).toEqual({ view: 'coldcase' })
    expect(parseHash('#/ioa')).toEqual({ view: 'detections' })
    expect(parseHash('#/vuln')).toEqual({ view: 'vulns' })
    // without the leading # too, like the canonical ids
    expect(parseHash('/command')).toEqual({ view: 'dashboard' })
    // alias + selection segments compose
    expect(parseHash('#/vuln/alert/ALT-1')).toEqual({ view: 'vulns', alertId: 'ALT-1' })
    // alias with an unknown trailing segment is still a bad link
    expect(parseHash('#/command/nope/X')).toBeNull()
  })

  test('hashFor still writes the canonical slugs, never the aliases (v310)', () => {
    expect(hashFor('dashboard', null, null)).toBe('#/dashboard')
    expect(hashFor('coldcase', null, null)).toBe('#/coldcase')
    expect(hashFor('detections', null, null)).toBe('#/detections')
    expect(hashFor('vulns', null, null)).toBe('#/vulns')
  })

  test('isDeepView guards unknown values', () => {
    expect(isDeepView('triage')).toBe(true)
    expect(isDeepView('garage')).toBe(false)
    expect(isDeepView(42)).toBe(false)
  })
})

/* ---------------- v33: shared SLA math ---------------- */

import { SLA_MIN, slaState, slaEligible, fmtSlaMin, slaTone, ageMinutes } from '../src/lib/soc/sla'
import type { PlatformAlert } from '../src/lib/soc/store'

function mkAlert(partial: Partial<PlatformAlert>): PlatformAlert {
  return {
    id: 'ALT-1', createdAt: new Date('2026-11-08T10:00:00Z').toISOString(),
    severity: 'High', status: 'New',
    triageNotes: [], timeline: [], viewedTabs: [], peerOpened: false, checklistDone: [], containment: [],
    ...partial,
  } as PlatformAlert
}

describe('v33: shared SLA math', () => {
  const NOW = new Date('2026-11-08T11:00:00Z').getTime() // 60 min after the alert

  test('targets mirror the enterprise SLA contract', () => {
    expect(SLA_MIN.Critical).toBe(30)
    expect(SLA_MIN.High).toBe(240)
    expect(SLA_MIN.Medium).toBe(1440)
  })

  test('countdown math: age, pct, breach', () => {
    const s = slaState(mkAlert({ severity: 'High' }), NOW)!
    expect(s.ageMin).toBeCloseTo(60)
    expect(s.slaMin).toBe(240)
    expect(s.pct).toBeCloseTo(25)
    expect(s.breached).toBe(false)
  })

  test('breach detection at and past the target', () => {
    const at = slaState(mkAlert({ severity: 'Critical', createdAt: new Date('2026-11-08T10:30:00Z').toISOString() }), NOW)!
    expect(at.breached).toBe(true)
    expect(at.pct).toBe(100) // pct is capped
    const past = slaState(mkAlert({ severity: 'Critical', createdAt: new Date('2026-11-08T09:00:00Z').toISOString() }), NOW)!
    expect(past.breached).toBe(true)
    expect(past.ageMin - past.slaMin).toBeCloseTo(90) // 90 minutes over SLA
  })

  test('no clock for Low/Info or resolved alerts', () => {
    expect(slaState(mkAlert({ severity: 'Low' }), NOW)).toBeNull()
    expect(slaState(mkAlert({ severity: 'Info' }), NOW)).toBeNull()
    expect(slaState(mkAlert({ severity: 'Critical', status: 'Resolved' }), NOW)).toBeNull()
    expect(slaEligible(mkAlert({ severity: 'Critical' }))).toBe(true)
    expect(slaEligible(mkAlert({ severity: 'Critical', status: 'Resolved' }))).toBe(false)
  })

  test('fmtSlaMin compacts durations', () => {
    expect(fmtSlaMin(42)).toBe('42m')
    expect(fmtSlaMin(100)).toBe('1h 40m')
    expect(fmtSlaMin(1440)).toBe('24h 0m')
    expect(fmtSlaMin(-5)).toBe('0m') // never a negative countdown
  })

  test('slaTone buckets the chip color', () => {
    expect(slaTone({ slaMin: 30, ageMin: 40, pct: 100, breached: true })).toBe('breached')
    expect(slaTone({ slaMin: 30, ageMin: 25, pct: 83, breached: false })).toBe('warn')
    expect(slaTone({ slaMin: 30, ageMin: 5, pct: 17, breached: false })).toBe('ok')
  })

  test('ageMinutes handles the ISO wire format', () => {
    expect(ageMinutes(mkAlert({}), NOW)).toBeCloseTo(60)
  })
})

/* ---------------- v33: reporting & export suite ---------------- */

import {
  huntReportMd, incidentReportMd, interviewReportMd, aarReportMd,
  watchlistCsv, terminalTranscriptTxt,
} from '../src/lib/soc/report-export'
import type { HuntSession } from '../src/lib/soc/hunt'
import type { Incident, PlatformAlert as PA } from '../src/lib/soc/store'
import type { AfterActionReport } from '../src/lib/soc/after-action'

describe('v33: hunt report export', () => {
  const session = {
    id: 'HUNT-001', hypothesisId: 'tech-t1059', title: 'Encoded command execution',
    kind: 'technique', entry: 'Technique/TTP driven', startedAt: '2026-11-08T09:00:00Z',
    status: 'closed', closedAt: '2026-11-08T10:00:00Z',
    candidates: [{ alertId: 'ALT-1', hostname: 'hr-wks-12', reason: 'powershell -enc' }],
    findings: [{ alertId: 'ALT-1', title: 'Encoded PowerShell', call: 'suspicious', note: 'Office parent | pipe |', at: '2026-11-08T09:30:00Z' }],
    conclusion: 'One confirmed instance; baseline clean.',
    outcome: 'tp',
    steps: [{ at: '2026-11-08T09:10:00Z', kind: 'query', label: 'index=edr EventCode=1' }],
    queriesRun: [0], pivots: [],
  } as unknown as HuntSession

  test('report carries the hunt identity, outcome, journal and findings', () => {
    const md = huntReportMd(session)
    expect(md).toContain('# Threat Hunt Report — Encoded command execution')
    expect(md).toContain('**Hunt ID**: HUNT-001')
    expect(md).toContain('**Outcome**: TP')
    expect(md).toContain('One confirmed instance; baseline clean.')
    expect(md).toContain('## Investigation journal')
    expect(md).toContain('index=edr EventCode=1')
    expect(md).toContain('## Findings')
    expect(md).toContain('suspicious')
    expect(md).toContain('## Candidates reviewed')
    expect(md).toContain('hr-wks-12')
  })

  test('markdown table cells escape pipes so tables never break', () => {
    const md = huntReportMd(session)
    expect(md).not.toMatch(/\| Office parent \| pipe/) // raw pipe inside a cell would split the column
    expect(md).toContain('Office parent \\| pipe')
  })
})

describe('v33: incident closure report export', () => {
  const inc = {
    id: 'INC-42', title: 'Ransomware: finance file server', severity: 'Critical', status: 'Open',
    phaseIdx: 0,
    phases: [{ name: 'Preparation', steps: [{ id: 's-1', title: 'Verify playbook', description: 'Check the runbook', done: true }] }],
    relatedAlerts: ['ALT-1', 'ALT-GHOST'],
    createdBy: 'you', createdAt: '2026-11-08T09:00:00Z',
    timeline: [{ at: '2026-11-08T09:00:00Z', by: 'you', text: 'Incident opened' }],
    lessons: 'EDR coverage gap on file servers',
  } as unknown as Incident
  const byId: Record<string, PA> = {
    'ALT-1': mkAlert({ id: 'ALT-1', severity: 'Critical', title: 'Canary trigger' }),
  }

  test('report renders phases, member alerts and lessons', () => {
    const md = incidentReportMd(inc, byId)
    expect(md).toContain('# Incident Report — Ransomware: finance file server')
    expect(md).toContain('### 1. Preparation')
    expect(md).toContain('[x] Verify playbook')
    expect(md).toContain('## Member alerts')
    expect(md).toContain('ALT-1')
    expect(md).toContain('Canary trigger')
    expect(md).toContain('EDR coverage gap on file servers')
    expect(md).toContain('still open — interim report')
  })

  test('unknown member alerts degrade to — instead of crashing', () => {
    const md = incidentReportMd(inc, byId)
    expect(md).toContain('ALT-GHOST') // the id row still renders
  })
})

describe('v33: interview panel report export', () => {
  test('transcript, scores, follow-ups and verdict all present', () => {
    const md = interviewReportMd(
      { level: 'L2', persona: 'Marcus Webb', avg: 74, count: 2, answered: 2, durationSec: 615, voiceUsed: true, verdict: 'Strong mid-level signal' },
      [
        { prompt: 'Walk me through scoping.', answer: 'Pivot entities, sweep peers.', score: 80, feedback: 'Solid method.' },
        { prompt: 'Containment trade-offs?', answer: 'Network isolation first.', score: 60, feedback: 'Partial.', followUp: { text: 'What about business impact?', answer: 'Called the app owner.', score: 70 } },
      ],
    )
    expect(md).toContain('# Interview Report — L2')
    expect(md).toContain('**Interviewer**: Marcus Webb')
    expect(md).toContain('**Average score**: 74%')
    expect(md).toContain('10m 15s')
    expect(md).toContain('voice (spoken answers)')
    expect(md).toContain('## Q1. Walk me through scoping.')
    expect(md).toContain('**Follow-up probe**: What about business impact?')
    expect(md).toContain('(follow-up score 70%)')
  })
})

describe('v33: after-action report markdown + watchlist CSV + transcript', () => {
  test('aar markdown keeps the NIST structure', () => {
    const r = {
      generatedAt: '2026-11-08T12:00:00Z', analystRank: 'Analyst II',
      shift: { active: false, endedAt: '2026-11-08T11:30:00Z', triagedDuringShift: 12, correctDuringShift: 10, shiftCount: 5 },
      headline: { alertsInWindow: 30, triaged: 12, correct: 10, accuracy: 83, escalations: 2, incidentsOpened: 1, incidentsClosed: 1, meanSecondsToClassify: 95 },
      byVerdict: { tp: 6, fp: 4, btp: 2, undecidedTruePositive: 1 },
      bySeverity: { Critical: 3, High: 9 },
      dispositions: [{ id: 'ALT-1', title: 'Phish', severity: 'High', type: 'phishing', status: 'Classified', classification: 'True Positive', verdict: 'correct', secondsToClassify: 40, escalated: true, contained: false, notes: 1 }],
      incidents: [{ id: 'INC-1', title: 'Ransomware', severity: 'Critical', status: 'Closed' }],
      achievements: [],
      metrics: { mttdSec: 120, mttrSec: 900, accuracy: 83, openAlerts: 9, activeIncidents: 0, bySeverity: {}, bySource: {} },
      coaching: [{ tone: 'strength', text: 'Good evidence discipline' }, { tone: 'improve', text: 'Document more' }],
      score: { total: 78, grade: 'B', label: 'Solid', parts: [] },
      lessonsLearned: ['Patch file servers'],
    } as unknown as AfterActionReport
    const md = aarReportMd(r)
    expect(md).toContain('# After-Action Report')
    expect(md).toContain('**Analyst rank**: Analyst II')
    expect(md).toContain('## Dispositions')
    expect(md).toContain('correct')
    expect(md).toContain('**Strength**: Good evidence discipline')
    expect(md).toContain('**Improve**: Document more')
    expect(md).toContain('Patch file servers')
  })

  test('watchlist CSV quotes and escapes correctly', () => {
    const csv = watchlistCsv([
      { value: 'evil.example,com', kind: 'domain', note: 'say "hi"', addedAt: Date.UTC(2026, 10, 8) },
      { value: '185.220.101.34', kind: 'ip', note: '', addedAt: Date.UTC(2026, 10, 8) },
    ])
    const lines = csv.split('\n')
    expect(lines[0]).toBe('value,kind,note,added_at')
    expect(lines[1]).toBe('"evil.example,com","domain","say ""hi""",2026-11-08T00:00:00.000Z')
    expect(lines[2]).toBe('"185.220.101.34","ip","",2026-11-08T00:00:00.000Z')
  })

  test('terminal transcript marks commands and output', () => {
    const txt = terminalTranscriptTxt([
      { at: 1, cmd: 'alerts --sev Critical', out: 'ALT-1 [CRITICAL]' },
      { at: 2, out: '1 row' },
    ])
    expect(txt).toContain('> alerts --sev Critical')
    expect(txt).toContain('ALT-1 [CRITICAL]')
    expect(txt.split('\n').length).toBeGreaterThanOrEqual(4)
  })
})

/* ---------------- v33: IOC watchlist (localStorage-backed) ---------------- */

import { loadWatchlist, pinToWatchlist, removeFromWatchlist, annotateWatchlist, watchlistHas } from '../src/lib/soc/ioc-watchlist'

describe('v33: IOC watchlist', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    ;(globalThis as unknown as { window: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v) },
        removeItem: (k: string) => { store.delete(k) },
      },
    }
  })
  afterEach(() => { delete (globalThis as unknown as { window?: unknown }).window })

  test('pin → list, dedupe, annotate, remove', () => {
    expect(loadWatchlist()).toEqual([])
    let rows = pinToWatchlist('185.220.101.34', 'ip', 'Tor exit — C2 check')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ value: '185.220.101.34', kind: 'ip', note: 'Tor exit — C2 check' })
    expect(watchlistHas(rows, '185.220.101.34')).toBe(true)
    expect(watchlistHas(rows, '1.1.1.1')).toBe(false)

    // duplicate value never double-pins
    rows = pinToWatchlist('185.220.101.34', 'ip', 'again')
    expect(rows).toHaveLength(1)
    expect(rows[0].note).toBe('Tor exit — C2 check') // original note wins

    // second pin + annotate
    pinToWatchlist('evil.example', 'domain')
    rows = annotateWatchlist('evil.example', 'feed-flagged later')
    expect(rows.find((r) => r.value === 'evil.example')?.note).toBe('feed-flagged later')

    // remove
    rows = removeFromWatchlist('185.220.101.34')
    expect(rows).toHaveLength(1)
    expect(rows[0].value).toBe('evil.example')
  })

  test('blank values never pin', () => {
    const rows = pinToWatchlist('   ', 'ip')
    expect(rows).toHaveLength(1) // still just the previous entry
  })
})

/* ---------------- v33: IOA rule telemetry ---------------- */

import { recordIoaFires, computeRuleTelemetry, matchId } from '../src/lib/soc/ioa'
import type { IoaMatch } from '../src/lib/soc/ioa'

function mkMatch(ruleId: string, entityKey: string): IoaMatch {
  return {
    ruleId, entityKey, entity: entityKey, eventIds: ['E1'],
    ruleName: 'rule', severity: 'High', mitre: { id: 'T1059', tactic: 'Execution', technique: 'CLI' },
    windowMin: 60, score: 50, firstSeen: '2026-11-08T09:00:00Z', lastSeen: '2026-11-08T09:10:00Z',
    events: [], intelHostile: 0,
  } as unknown as IoaMatch
}

describe('v33: IOA rule telemetry', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    ;(globalThis as unknown as { window: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v) },
        removeItem: (k: string) => { store.delete(k) },
      },
    }
  })
  afterEach(() => { delete (globalThis as unknown as { window?: unknown }).window })

  test('fires are recorded once per match identity', () => {
    const m = mkMatch('r1', 'host:hr-wks-12')
    recordIoaFires([m])
    recordIoaFires([m]) // same identity — not a new fire
    recordIoaFires([m, mkMatch('r1', 'host:fin-srv-01')])
    recordIoaFires([mkMatch('r2', 'ip:1.2.3.4')])

    const t = computeRuleTelemetry()
    expect(t.r1.fires).toBe(2)
    expect(t.r1.fires24h).toBe(2) // just recorded
    expect(t.r2.fires).toBe(1)
    expect(t.r1.confirmRate).toBeNull() // no verdicts yet
  })

  test('verdicts feed the confirm rate', () => {
    // simulate analyst verdicts through the module's own persistence
    const states = {
      [matchId('r1', 'host:hr-wks-12')]: { state: 'confirmed', t: Date.now() },
      [matchId('r1', 'host:fin-srv-01')]: { state: 'dismissed', t: Date.now() },
    }
    store.set('ioa-analyst-state-v1', JSON.stringify(states))

    const t = computeRuleTelemetry()
    expect(t.r1.confirmed).toBe(1)
    expect(t.r1.dismissed).toBe(1)
    expect(t.r1.confirmRate).toBeCloseTo(0.5)
    expect(t.r2.confirmRate).toBeNull()
  })

  test('matchId joins rule and entity deterministically', () => {
    expect(matchId('r1', 'host:a')).toBe('r1|host:a')
    expect(matchId('r1', 'host:a')).toBe(matchId('r1', 'host:a'))
  })
})

/* ---------------- v33: manual incident creation guards ---------------- */

import { createManualIncident } from '../src/lib/soc/store'

describe('v33: manual incident creation (rejection guards — no DB writes)', () => {
  test('rejects lazy titles', async () => {
    const r = await createManualIncident('ab', 'High', [])
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/title/i)
  })

  test('rejects invalid severity', async () => {
    const r = await createManualIncident('A perfectly good incident title', 'Ultra' as never, [])
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/severity/i)
  })

  test('rejects empty titles after trim', async () => {
    const r = await createManualIncident('     ', 'High', [])
    expect(r.ok).toBe(false)
  })
})
