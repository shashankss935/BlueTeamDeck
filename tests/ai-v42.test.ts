// ============================================================
// CyberRange SOC — v42 AI phase-2 tests (bun:test)
// Coverage:
//   1. Task registry — the 8 new v42 surfaces are registered
//      (17 total) and every one returns a DETERMINISTIC fallback
//      when AI is off (bun test runs with AI_FORCED_OFF)
//   2. sigma-review — Socratic fallback: names the gap, never
//      writes the solution rule; payload guard rejects garbage
//   3. mail-analyst — buildMailDigest leak protection (verdict
//      fields never enter the prompt) + route error paths
//   4. ioa-tuning — evidence-based tuning rules (noisy → quiet,
//      unjudged → verdict-first, zero-fire Critical → aggressive)
//   5. network-analyst — deny-volume / malicious-DNS / quiet-wire
//      findings grounded in the digest
//   6. playbook-advisor — headline from the live queue, covered
//      pairs + honest gaps
//   7. coldcase-review — payload guard + unknown id
//   8. framework-tutor — known technique falls back to the
//      library data; unknown id rejected
//   9. home-guide — a concrete "now" + a valid 3-step session arc
//  10. Route contract — the new tasks dispatch through
//      POST /api/soc/ai (200), unknown task still 400
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { runAiTask, buildMailDigest, AI_TASKS } from '../src/lib/soc/ai-tasks'
import { POST as POST_AI } from '../src/app/api/soc/ai/route'
import type { PlatformAlert } from '../src/lib/soc/store'
import { TEST_COOKIE } from './authed'

/* ---------------- helpers ---------------- */

const NEW_TASKS = ['sigma-review', 'mail-analyst', 'ioa-tuning', 'network-analyst', 'playbook-advisor', 'coldcase-review', 'framework-tutor', 'home-guide'] as const

/** A mail-carrying alert fixture with POISON verdict fields —
 *  the digest must keep the mail evidence and drop the poison. */
function mailAlertFixture(): PlatformAlert {
  return {
    id: 'ALT-MAIL-1', type: 'phishing', source: 'email', severity: 'High',
    title: 'Credential phish with weaponized attachment', description: 'SEG flagged a message',
    category: 'phishing', detectionRule: 'seg-rule-7', srcIP: '198.51.100.9', dstIP: '10.0.1.5',
    hostname: 'hr-wks-12', username: 'jsmith', rawLog: 'mail from=ceo@corp-example.co ...',
    mitreId: 'T1566', mitreName: 'Phishing', mitreTactic: 'Initial Access',
    status: 'New', createdAt: new Date().toISOString(),
    enrichment: null, classification: null,
    evidence: {
      email: {
        from: '"CEO" <ceo@corp-example.co>', replyTo: 'ceo@mail-relay.attacker.example',
        subject: 'URGENT: invoice approval', messageId: '<x@mail.attacker.example>',
        recipients: ['jsmith@corp.example', 'billing@corp.example'],
        spf: 'fail (sender IP not authorized)', dkim: 'none', dmarc: 'fail (p=quarantine)',
        deliveryStatus: 'delivered',
        attachments: [{ name: 'invoice.pdf.exe', type: 'application/x-dos-compressed', size: '412 KB', sha256: 'a'.repeat(64), sandboxVerdict: 'malicious — dropped and executed a payload' }],
        urls: [{ url: 'hxxps://corp-example.co.login.attacker.example/', verdict: 'phishing — credential harvester' }],
      },
    },
    // the poison — must never survive into the digest
    groundTruth: 'tp', why: 'because it is a real attack', actions: ['isolate the host'],
  } as unknown as PlatformAlert
}

/* ---------------- 1. registry + fallbacks ---------------- */

describe('v42 task registry', () => {
  test('all 8 new surfaces are registered (21 total after v45 graph-correlator + v47 audit)', () => {
    for (const t of NEW_TASKS) expect(AI_TASKS).toContain(t)
    expect(AI_TASKS.length).toBe(25) // Dec-12: registry grew to 25 after v128/v129/v131 additions
  })
})

/* ---------------- 2. sigma-review ---------------- */

describe('v42 sigma-review (Sigma Lab coach)', () => {
  const payload = {
    scenario: 'Encoded PowerShell from Office parents',
    brief: 'Sysmon Event ID 1 process creations; three malicious, three benign.',
    goal: 'Fire on E1, E2, E3 — stay silent on E4, E5, E6.',
    mustFire: ['E1', 'E2', 'E3'],
    mustSilence: ['E4', 'E5', 'E6'],
    yaml: 'title: t\ndetection:\n  selection:\n    EventID: 1\n  condition: selection\n',
    fired: ['E1', 'E2', 'E3', 'E4', 'E5'],
    silent: ['E6'],
  }

  test('Socratic fallback names the benign rows WITHOUT writing the solution', async () => {
    const out = await runAiTask('sigma-review', payload)
    expect(out.ok).toBe(true)
    expect(out.source).toBe('fallback')
    const d = out.data as { read: string; gaps: string[]; next: string; concepts: string[] }
    expect(d.gaps.length).toBeGreaterThan(0)
    expect(d.gaps.join(' ')).toContain('E4')
    expect(d.next.length).toBeGreaterThan(0)
    expect(d.concepts.length).toBeGreaterThan(0)
    // leak discipline: no solution YAML — no detection block, no field-level answer
    const s = JSON.stringify(d)
    expect(s).not.toMatch(/detection:\s/)
    expect(s).not.toContain('ParentImage')
    expect(s).not.toContain('FromBase64String')
  })

  test('a passing rule gets hardening coaching, not a pass-and-stop', async () => {
    const out = await runAiTask('sigma-review', { ...payload, fired: ['E1', 'E2', 'E3'], silent: ['E4', 'E5', 'E6'] })
    expect(out.ok).toBe(true)
    const d = out.data as { gaps: string[] }
    expect(d.gaps.join(' ')).toMatch(/harden|evasion|survive/i)
  })

  test('rejects malformed payloads', async () => {
    const noYaml = await runAiTask('sigma-review', { scenario: 'x', fired: [], silent: [] })
    expect(noYaml.ok).toBe(false)
    expect(noYaml.error).toContain('sigma-review payload')
    const garbage = await runAiTask('sigma-review', 'nope')
    expect(garbage.ok).toBe(false)
  })
})

/* ---------------- 3. mail-analyst ---------------- */

describe('v42 mail-analyst (Mail & Malware)', () => {
  test('buildMailDigest keeps the mail evidence and drops ALL verdict fields', () => {
    const digest = buildMailDigest(mailAlertFixture())
    const s = JSON.stringify(digest)
    // poison gone
    expect(s).not.toContain('groundTruth')
    expect(s).not.toContain('"why"')
    expect(s).not.toContain('because it is a real attack')
    expect(s).not.toContain('actions')
    expect(s).not.toContain('isolate the host')
    // mail evidence present (analyst-visible by design)
    expect(digest.email.spf).toContain('fail')
    expect(digest.email.dmarc).toContain('fail')
    expect(digest.email.attachments[0]!.name).toBe('invoice.pdf.exe')
    expect(digest.email.urls[0]!.verdict).toContain('phishing')
    expect(digest.email.replyTo).toContain('attacker.example')
    expect(digest.detonation).toBeNull() // fixture has no endpoint evidence
  })

  test('payload guard: alertId required, unknown id → clean error', async () => {
    const missing = await runAiTask('mail-analyst', {})
    expect(missing.ok).toBe(false)
    expect(missing.error).toContain('alertId')
    const unknown = await runAiTask('mail-analyst', { alertId: 'ALT-DOES-NOT-EXIST' })
    expect(unknown.ok).toBe(false)
    expect(unknown.error).toContain('not found')
  })
})

/* ---------------- 4. ioa-tuning ---------------- */

describe('v42 ioa-tuning (rule-pack tuner)', () => {
  const payload = {
    modes: { 'auth-fail-success': 'balanced', 'lolbin-exec': 'aggressive' },
    telemetry: [
      { id: 'auth-fail-success', fires: 6, fires24h: 2, confirmRate: 0.17 },   // noisy → quiet
      { id: 'lolbin-exec', fires: 3, fires24h: 0, confirmRate: null },          // unjudged → verdict-first
      { id: 'dns-tunnel', fires: 0, fires24h: 0, confirmRate: null },           // dark rule
    ],
    openMatches: [{ id: 'auth-fail-success', entity: '10.0.2.55', severity: 'Critical' }],
  }

  test('evidence-based tuning: noisy → quiet, unjudged → verdict-first, never blind aggressive', async () => {
    const out = await runAiTask('ioa-tuning', payload)
    expect(out.ok).toBe(true)
    expect(out.source).toBe('fallback')
    const d = out.data as { headline: string; tune: Array<{ rule: string; change: string; why: string }>; coverage: string; watch: string }
    const changes = new Map(d.tune.map((t) => [t.rule, t.change]))
    expect(changes.get('Authentication Failures → Successful Login')).toBe('quiet')
    const unjudged = d.tune.find((t) => /unjudged|verdict/i.test(t.why))
    expect(unjudged).toBeTruthy()
    // no rule is pushed to aggressive just to "catch more"
    expect([...changes.values()]).not.toContain('aggressive')
    expect(d.coverage).toContain('coverage')
    expect(d.watch.length).toBeGreaterThan(0)
  })

  test('rejects malformed payloads', async () => {
    const out = await runAiTask('ioa-tuning', { modes: 5 })
    expect(out.ok).toBe(false)
    expect(out.error).toContain('ioa-tuning payload')
  })
})

/* ---------------- 5. network-analyst ---------------- */

describe('v42 network-analyst (traffic analyst)', () => {
  test('grounds findings in the digest: deny volume + malicious DNS', async () => {
    const out = await runAiTask('network-analyst', {
      flows: 87, dns: 22, ids: 5,
      topTalkers: [{ ip: '185.2.44.9', hits: 94, denied: 81, ports: ['22', '3389'] }],
      dnsHot: [
        { qname: 'cdn-sync.example', qtype: 'A', client: '10.0.2.55', malicious: true },
        { qname: 'zoom.example', qtype: 'A', client: '10.0.4.11', malicious: false },
      ],
      idsHits: [{ sigId: '1:2010937:3', msg: 'ET SCAN Potential SSH Brute Force' }],
      iocs: [{ value: 'cdn-sync.example', kinds: ['DNS lookup'] }],
      anomaly: 'periodic egress spike from WS-3107',
    })
    expect(out.ok).toBe(true)
    expect(out.source).toBe('fallback')
    const d = out.data as { headline: string; findings: Array<{ title: string; detail: string; severity: string }>; pivots: string[] }
    expect(d.headline).toContain('87')
    const joined = d.findings.map((f) => `${f.title} ${f.detail}`).join(' ')
    expect(joined).toContain('185.2.44.9')
    expect(joined).toContain('cdn-sync.example')
    const severities = d.findings.map((f) => f.severity)
    expect(severities).toContain('high')
    expect(d.pivots.length).toBeGreaterThan(0)
  })

  test('a quiet wire is a valid finding, not an error', async () => {
    const out = await runAiTask('network-analyst', {
      flows: 10, dns: 3, ids: 0,
      topTalkers: [{ ip: '198.51.100.7', hits: 4, denied: 1, ports: ['443'] }],
      dnsHot: [], idsHits: [], iocs: [],
    })
    expect(out.ok).toBe(true)
    const d = out.data as { findings: Array<{ severity: string }> }
    expect(d.findings.length).toBeGreaterThan(0)
    expect(d.findings.every((f) => f.severity === 'low')).toBe(true)
  })

  test('rejects malformed payloads', async () => {
    const out = await runAiTask('network-analyst', { flows: 'many' })
    expect(out.ok).toBe(false)
    expect(out.error).toContain('network-analyst payload')
  })
})

/* ---------------- 6. playbook-advisor ---------------- */

describe('v42 playbook-advisor (SOAR coverage)', () => {
  test('headline carries the queue math and the fallback always answers', async () => {
    const out = await runAiTask('playbook-advisor', {})
    expect(out.ok).toBe(true)
    expect(out.source).toBe('fallback')
    const d = out.data as { headline: string; covered: Array<{ alert: string; playbook: string }>; gaps: Array<{ need: string; why: string }>; improve: string[] }
    expect(d.headline).toMatch(/open alert|covered by a playbook/)
    expect(Array.isArray(d.covered)).toBe(true)
    expect(Array.isArray(d.gaps)).toBe(true)
    expect(d.improve.length).toBeGreaterThan(0)
    for (const g of d.gaps) expect(g.why).toContain('playbook')
  })
})

/* ---------------- 7. coldcase-review ---------------- */

describe('v42 coldcase-review (case consultant)', () => {
  test('payload guard + unknown id', async () => {
    const missing = await runAiTask('coldcase-review', {})
    expect(missing.ok).toBe(false)
    expect(missing.error).toContain('coldcase-review payload')
    const unknown = await runAiTask('coldcase-review', { id: 'does-not-exist' })
    expect(unknown.ok).toBe(false)
    expect(unknown.error).toContain('cold case not found')
  })
})

/* ---------------- 8. framework-tutor ---------------- */

describe('v42 framework-tutor (ATT&CK tutor)', () => {
  test('a known technique falls back to the library data with per-tier usage', async () => {
    const out = await runAiTask('framework-tutor', { techniqueId: 'T1110' })
    expect(out.ok).toBe(true)
    expect(out.source).toBe('fallback')
    const d = out.data as { plain: string; onShift: { l1: string; l2: string; l3: string }; detect: string[]; here: string }
    expect(d.plain).toContain('T1110')
    expect(d.onShift.l1.length).toBeGreaterThan(10)
    expect(d.onShift.l2.length).toBeGreaterThan(10)
    expect(d.onShift.l3.length).toBeGreaterThan(10)
    expect(d.detect.length).toBeGreaterThan(0)
    expect(d.here.length).toBeGreaterThan(0)
  })

  test('unknown technique id rejected', async () => {
    const out = await runAiTask('framework-tutor', { techniqueId: 'T9999' })
    expect(out.ok).toBe(false)
    expect(out.error).toContain('techniqueId')
  })
})

/* ---------------- 9. home-guide ---------------- */

describe('v42 home-guide (AI range instructor)', () => {
  test('a concrete now + a valid 3-step session arc + a tip', async () => {
    const out = await runAiTask('home-guide', {})
    expect(out.ok).toBe(true)
    expect(out.source).toBe('fallback')
    const d = out.data as { now: string; nowWhy: string; path: Array<{ step: string; where: string }>; tip: string }
    expect(d.now.length).toBeGreaterThan(5)
    expect(d.nowWhy.length).toBeGreaterThan(10)
    expect(d.path.length).toBe(3)
    const okWhere = /^(home|triage|training|academy|hunt|interview|coldcase|career|terminal)$/
    for (const p of d.path) {
      expect(p.step.length).toBeGreaterThan(3)
      expect(okWhere.test(p.where)).toBe(true)
    }
    expect(d.tip.length).toBeGreaterThan(10)
  })
})

/* ---------------- 10. route contract ---------------- */

describe('v42 /api/soc/ai route contract', () => {
  function mk(body: unknown): NextRequest {
    return new NextRequest('http://localhost:3000/api/soc/ai', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    })
  }

  test('the new tasks dispatch through the single gateway (200 + fallback data)', async () => {
    const res = await POST_AI(mk({ task: 'home-guide', payload: {} }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok: boolean; source: string }
    expect(j.ok).toBe(true)
    expect(j.source).toBe('fallback')
  })

  test('unknown task still 400 with the task list', async () => {
    const res = await POST_AI(mk({ task: 'mind-reader' }))
    expect(res.status).toBe(400)
    const j = (await res.json()) as { error: string }
    expect(j.error).toContain('sigma-review')
    expect(j.error).toContain('home-guide')
  })
})
