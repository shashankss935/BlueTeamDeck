// ============================================================
// CyberRange SOC — evidence-consistency tests (bun:test)
// The gold-standard campaign (phish-to-c2) must tell ONE story:
// every artifact in every stage derives from the same underlying
// events — one victim (host/user), one attacker infrastructure,
// one payload binary, one coherent campaign clock. Plus universal
// invariants for EVERY template: parseable timestamps that never
// land after detection, ordered chronology, resolvable process
// trees, benign alerts that look benign, no ground-truth meta in
// analyst-visible text.
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  ALERT_TEMPLATES, CHAINS, buildAlert, type AlertTemplate,
} from '../src/lib/soc/shared/templates'
import type { ChainContext, EngineAlert } from '../src/lib/soc/shared/ids'
import { INTERNAL_IPS } from '../src/lib/soc/shared/ids'
import { buildCampaign } from '../src/lib/soc/training/engine'

const TEST_CTX: ChainContext = {
  extIP: '203.0.113.45', intIP: '10.0.1.15', host: 'eng-wks-08',
  user: 'jsmith', domain: 'secure-bank-login.com', dropperSha: 'a'.repeat(64),
}

const tpl = (key: string): AlertTemplate => {
  const t = ALERT_TEMPLATES.find((x) => x.key === key)
  if (!t) throw new Error(`missing template: ${key}`)
  return t
}

/** every typed timestamp an alert's evidence carries */
function allTimestamps(a: EngineAlert): string[] {
  const ev = a.evidence
  const out: string[] = [a.createdAt, ...(a.eventTime ? [a.eventTime] : [])]
  if (!ev) return out
  out.push(...ev.logs.map((l) => l.ts))
  out.push(...ev.events.map((e) => e.ts))
  out.push(...ev.attackTimeline.map((t) => t.ts))
  if (ev.network) {
    out.push(...ev.network.connections.map((c) => c.ts))
    if (ev.network.dns) out.push(...ev.network.dns.map((x) => x.ts))
  }
  if (ev.identity) {
    out.push(...ev.identity.authHistory.map((x) => x.ts))
    out.push(...ev.identity.sessions.map((x) => x.startedAt))
    out.push(...ev.identity.mfa.events.map((x) => x.ts))
    if (ev.identity.oauthGrants) out.push(...ev.identity.oauthGrants.map((g) => g.grantedAt))
    if (ev.identity.passwordChangedAt) out.push(ev.identity.passwordChangedAt)
    if (ev.identity.mfaChangedAt) out.push(ev.identity.mfaChangedAt)
    if (ev.identity.mfa.registered) out.push(ev.identity.mfa.registered)
  }
  if (ev.cloud) out.push(...ev.cloud.apiCalls.map((c) => c.ts))
  return out
}

const isIso = (ts: string) => !Number.isNaN(Date.parse(ts))

/* ============================================================
   1. GOLD-STANDARD CAMPAIGN — phish-to-c2
   ============================================================ */

describe('gold-standard campaign: phish → click → dropper → C2', () => {
  const g = buildCampaign('phish-to-c2')
  const alerts = [g.primary, ...g.chain]
  const byKey = (k: string): EngineAlert => {
    const a = alerts.find((x) => x.templateKey === k)
    if (!a) throw new Error(`campaign missing stage: ${k}`)
    return a
  }

  test('four stages share one chain id, one victim and one attacker infra', () => {
    expect(alerts.length).toBe(4)
    for (const a of alerts) {
      expect(a.chainId).toBe(g.chainId)
      expect(a.chainLabel).toBe(g.chainLabel)
      expect(a.username).toBe(g.ctx.user) // the same victim throughout
    }
    // stages 2-4 play out on the SAME workstation
    for (const k of ['phishing-url-click', 'malware-dropper', 'c2-beacon']) {
      expect(byKey(k).hostname).toBe(g.ctx.host)
    }
    // attacker domain + IP consistent across the story
    expect(byKey('phishing-attachment').rawLog).toContain(g.ctx.domain)
    expect(byKey('phishing-url-click').rawLog).toContain(g.ctx.domain)
    expect(byKey('c2-beacon').rawLog).toContain(g.ctx.domain)
    expect(byKey('phishing-url-click').dstIP).toBe(g.ctx.extIP)
    expect(byKey('malware-dropper').dstIP).toBe(g.ctx.extIP)
    expect(byKey('c2-beacon').dstIP).toBe(g.ctx.extIP)
  })

  test('campaign clock: stage event times strictly ascend and precede detection', () => {
    const times = alerts.map((a) => Date.parse(a.eventTime ?? a.createdAt))
    for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1])
    for (const t of times) expect(t).toBeLessThanOrEqual(Date.now())
  })

  test('every artifact timestamp parses and none lands after its detection instant', () => {
    for (const a of alerts) {
      for (const ts of allTimestamps(a)) {
        expect(isIso(ts)).toBe(true)
        expect(Date.parse(ts)).toBeLessThanOrEqual(Date.parse(a.createdAt) + 1000)
      }
    }
  })

  test('cross-stage chronology: later stages reference the earlier stage', () => {
    const [, click, drop, c2] = alerts
    // the click stage explicitly references the stage-1 delivery
    expect(click.evidence!.attackTimeline.some((e) => /delivered/i.test(e.event))).toBe(true)
    // the dropper stage references the stage-1 delivery AND its own execution
    const dropTl = drop.evidence!.attackTimeline
    expect(dropTl.some((e) => /stage 1 delivery|delivered/i.test(`${e.event} ${e.details ?? ''}`))).toBe(true)
    expect(dropTl.some((e) => /payload execution/i.test(e.event))).toBe(true)
    // the C2 stage starts at/after the dropper stage event
    const c2Start = c2.evidence!.attackTimeline.find((e) => /beaconing started/i.test(e.event))
    expect(c2Start).toBeDefined()
    expect(Date.parse(c2Start!.ts)).toBeGreaterThanOrEqual(Date.parse(drop.eventTime!) - 1000)
  })

  test('ONE payload binary: dropped-file hash == dropper rawLog hash == dropper EDR file hash', () => {
    const email = byKey('phishing-attachment')
    const drop = byKey('malware-dropper')
    expect(email.evidence!.endpoint!.files[0].sha256).toBe(g.ctx.dropperSha)
    expect(/[a-f0-9]{64}/.exec(drop.rawLog)![0]).toBe(g.ctx.dropperSha)
    expect(drop.evidence!.endpoint!.files[0].sha256).toBe(g.ctx.dropperSha)
    // the dropper's own EDR log quotes the same hash
    expect(drop.evidence!.logs.some((l) => l.text.includes(g.ctx.dropperSha!))).toBe(true)
    // the attachment (docm) is a DIFFERENT binary, but internally consistent
    const attachSha = /[a-f0-9]{64}/.exec(email.rawLog)![0]
    expect(email.evidence!.email!.attachments[0].sha256).toBe(attachSha)
    expect(email.evidence!.file!.sha256).toBe(attachSha)
    expect(attachSha).not.toBe(g.ctx.dropperSha)
  })

  test('email purge list agrees with the raw log recipient count', () => {
    const email = byKey('phishing-attachment')
    const n = parseInt(/recipients=(\d+)/.exec(email.rawLog)![1], 10)
    expect(email.evidence!.email!.recipients.length).toBe(n)
    expect(email.evidence!.logs.some((l) => l.text.includes(`rcpt_count=${n}`))).toBe(true)
  })

  test('the look-alike/C2 domain resolves to the attacker IP everywhere it is queried', () => {
    for (const a of alerts) {
      for (const rec of a.evidence?.network?.dns ?? []) {
        if (rec.query === g.ctx.domain || rec.query.endsWith('.' + g.ctx.domain)) {
          expect(rec.answer).toBe(g.ctx.extIP)
        }
      }
    }
  })

  test('victim traffic originates from the one true workstation IP — no phantom hosts', () => {
    const others = INTERNAL_IPS.filter((ip) => ip !== g.ctx.intIP)
    for (const a of alerts) {
      for (const c of a.evidence?.network?.connections ?? []) {
        if ((INTERNAL_IPS as readonly string[]).includes(c.src)) {
          expect(others).not.toContain(c.src)
          expect(c.src).toBe(g.ctx.intIP)
        }
      }
    }
  })

  test('beacon connection targets the attacker IP — never the victim itself', () => {
    const drop = byKey('malware-dropper')
    const c = drop.evidence!.network!.connections[0]
    expect(c.dst).toBe(g.ctx.extIP)
    expect(c.src).toBe(g.ctx.intIP)
    expect(c.dst).not.toBe(c.src)
    const c2 = byKey('c2-beacon')
    expect(c2.evidence!.network!.connections.every((x) => x.dst === g.ctx.extIP)).toBe(true)
  })

  test('click-stage bytes agree with the proxy raw log', () => {
    const click = byKey('phishing-url-click')
    const bi = parseInt(/bytes_in=(\d+)/.exec(click.rawLog)![1], 10)
    const bo = parseInt(/bytes_out=(\d+)/.exec(click.rawLog)![1], 10)
    expect(click.evidence!.network!.bytesOut).toBe(bi) // uploaded = submitted creds
    expect(click.evidence!.network!.bytesIn).toBe(bo) // downloaded = phishing page
  })

  test('correlation evidence names the shared infrastructure and the campaign', () => {
    for (const a of alerts) {
      const corr = a.evidence!.correlation ?? []
      expect(corr.length).toBeGreaterThan(0)
      expect(corr.some((c) => c.value === g.ctx.extIP)).toBe(true)
      expect(corr.some((c) => c.value === g.ctx.host)).toBe(true)
      expect(corr.some((c) => c.value === g.ctx.user)).toBe(true)
      expect(corr.some((c) => c.value === g.chainLabel)).toBe(true)
    }
  })

  test('beacon dwell is coherent with the campaign clock (not a random 30-180 min)', () => {
    const c2 = byKey('c2-beacon')
    const dwellMin = Math.round((Date.parse(c2.createdAt) - Date.parse(c2.eventTime!)) / 60000)
    expect(c2.description).toContain(`${dwellMin} minutes`)
  })
})

/* ============================================================
   2. EVERY CHAIN builds with the same guarantees
   ============================================================ */

describe('all campaign chains build coherently', () => {
  test('stage event times ascend and precede detection for every chain', () => {
    for (const c of CHAINS) {
      const g = buildCampaign(c.key)
      const alerts = [g.primary, ...g.chain]
      expect(alerts.length).toBe(c.steps.length)
      const times = alerts.map((a) => Date.parse(a.eventTime ?? a.createdAt))
      for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1])
      for (const t of times) expect(t).toBeLessThanOrEqual(Date.now())
      for (const a of alerts) {
        expect(a.chainId).toBe(g.chainId)
        for (const ts of allTimestamps(a)) {
          expect(isIso(ts)).toBe(true)
          expect(Date.parse(ts)).toBeLessThanOrEqual(Date.parse(a.createdAt) + 1000)
        }
      }
    }
  })
})

/* ============================================================
   3. UNIVERSAL INVARIANTS — every template, singles and chains
   ============================================================ */

describe('universal evidence invariants (every template)', () => {
  const buildAll = () =>
    ALERT_TEMPLATES.map((t) => ({ key: t.key, a: buildAlert(t, TEST_CTX) }))

  test('process trees: unique pids and every parent reference resolves', () => {
    for (const { key, a } of buildAll()) {
      const tree = a.evidence?.endpoint?.processTree ?? []
      const pids = new Set(tree.map((p) => p.pid))
      expect(pids.size).toBe(tree.length)
      for (const p of tree) {
        if (!p.parent) continue
        const m = /\(([^)]+)\)\s*$/.exec(p.parent)
        if (m) expect(pids.has(m[1])).toBeTrue() // e.g. "powershell.exe (5212)"
      }
    }
  })

  test('attack timelines and events are stored chronologically sorted', () => {
    for (const { a } of buildAll()) {
      const ev = a.evidence!
      const tl = ev.attackTimeline.map((x) => x.ts)
      expect([...tl].sort().join()).toBe(tl.join())
      const evts = ev.events.map((x) => x.ts)
      expect([...evts].sort().join()).toBe(evts.join())
    }
  })

  test('no artifact timestamp parses to the future relative to detection', () => {
    for (const { a } of buildAll()) {
      for (const ts of allTimestamps(a)) {
        expect(isIso(ts)).toBe(true)
        expect(Date.parse(ts)).toBeLessThanOrEqual(Date.parse(a.createdAt) + 1000)
      }
    }
  })

  test('one binary one hash inside an alert: EDR log hash == endpoint file hash', () => {
    for (const { a } of buildAll()) {
      const files = a.evidence?.endpoint?.files ?? []
      if (!files.length) continue
      const fileSha = files[0].sha256
      if (!/^[a-f0-9]{64}$/.test(fileSha)) continue // some artifacts are '—'
      const edrLog = a.evidence!.logs.find((l) => l.text.includes('filehash='))
      if (edrLog) {
        const logged = /filehash=([a-f0-9]{64})/.exec(edrLog.text)?.[1]
        if (logged) expect(logged).toBe(fileSha)
      }
    }
  })

  test('analyst-visible text never names the grading meta', () => {
    for (const { a } of buildAll()) {
      const visible = [a.description, a.triageGuide, a.why, ...a.actions].join(' ').toLowerCase()
      expect(visible.includes('ground truth')).toBeFalse()
      expect(visible.includes('correct disposition')).toBeFalse()
      expect(/false positive|benign true positive/i.test([a.description, ...a.actions].join(' '))).toBeFalse()
    }
  })

  test('benign/FP alerts read as authorized or explainable activity', () => {
    for (const t of ALERT_TEMPLATES) {
      const a = buildAlert(t, TEST_CTX)
      const verdicts = (a.evidence?.network?.connections ?? []).map((c) => c.verdict ?? '').join(' | ')
      if (t.key === 'authorized-scan') expect(verdicts.toLowerCase()).toContain('benign')
      if (t.key === 'backup-exfil-lookalike') expect(verdicts.toLowerCase()).toContain('benign')
    }
  })

  test('evidence checklists and response plans exist for every category', () => {
    for (const { a } of buildAll()) {
      expect(a.evidence!.checklist.length).toBeGreaterThan(0)
      expect(a.evidence!.response.investigate.length).toBeGreaterThan(0)
      expect(a.evidence!.response.contain.length).toBeGreaterThan(0)
      expect(a.evidence!.mitre.length).toBeGreaterThan(0)
    }
  })
})
