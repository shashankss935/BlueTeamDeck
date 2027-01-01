// ============================================================
// v603 wave 6 — the 1000-distinct-types mandate regression pins.
//
// 48 new pattern templates (24 stories × TP + benign twin): the
// mail-flow lane (outbound relay abuse + transport-rule BCC exfil +
// EGW DL abuse) WITH its v79/v80 email evidence package, four NEW
// sensing surfaces (Patch Management/WSUS update poisoning, Wireless
// LAN evil twin, Data Warehouse mass query, HRIS/Payroll diversion)
// and the remaining designed slots (stale SP secrets, rogue device
// enrolment, BYOVD, HID injection, fragment-evasion scans, NTP time
// shifts, workspace app scopes, shadow APIs, MCP tool poisoning, eval
// rigging, wire-recall fraud, clipboard sync, wormable-CVE probe
// joins, PLC firmware, DC tailgate clusters, SIP hijack, reefer cold
// chain). Honest Tenable attribution lands for Vulnerability
// Management.
// Pins:
//   1. bank census: exactly 887 templates (839 + the 48 wave-6),
//      the 48 wave-6 keys present exactly once
//   2. pairing discipline: each story = exactly 2 templates
//      sharing source + rule + mitre, one TP and one benign twin
//   3. tier discipline: every wave key easy|medium, level-fit
//      inside L1/L2 (never L3 — the preserve-only tier)
//   4. THE DISTINCTNESS GATE: the 48 fingerprints occupy 48 NEW
//      behaviour slots (no collision with the pre-wave bank)
//   5. no spoilers: rawLogs carry no verdict/disposition fields
//   6. registration completeness: KEY_META + LEVEL_FIT resolved
//      for every wave key (evidence-complete at compile time)
//   7. the sensing surfaces resolve real SOURCE_PRODUCT entries
//      (4 brand-new + every returning source)
//   8. spec/table agreement + the twin severity invariant
//   9. the mail-flow lane renders real email evidence + inbox
//      messages (the v79/v80 contract promised since wave 4)
// ============================================================
import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert, templateByKey } from '@/lib/soc/shared/templates'
import { L1L2_WAVE6_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave6'
import { metaForKey, EMAIL_V79_KEYS } from '@/lib/soc/shared/evidence'
import { levelsForKey } from '@/lib/soc/shared/level-fit'
import { renderMailMessage } from '@/lib/soc/shared/mail-message'

const WAVE_KEYS = L1L2_WAVE6_PATTERNS.map((p) => p.key)
const waveTemplates = ALERT_TEMPLATES.filter((t) => WAVE_KEYS.includes(t.key))

// the 24 story rules (each shared by exactly one TP + one benign twin)
const STORY_RULES = [
  'MTX-RELAY-VOLUME-SPIKE', 'MTX-TRANSPORT-RULE-NEW-BCC',
  'IAM-SP-SECRET-PAST-ROTATION', 'IAM-DEVICE-ENROL-TRUST',
  'EDR-VULN-DRIVER-LOAD', 'PATCH-UNSIGNED-UPDATE-PUSH',
  'EDR-USB-HID-KEYSTROKE', 'WIPS-UNKNOWN-AP-CORP-SSID',
  'IDS-FRAG-SCAN-TTL-ODDITY', 'NDR-NTP-REPOINT-CLOCK-ROLL',
  'COLLAB-APP-INSTALL-BROAD-SCOPE', 'DWH-FULL-TABLE-SELECT-SCRATCH',
  'API-UNDOCUMENTED-ROUTE-EXTERNAL-HIT', 'AIGW-MCP-TOOL-DESC-REWRITE',
  'AIGW-EVAL-RESULTS-EDIT', 'CB-WIRE-RECALL-BENEFICIARY-SWAP',
  'HRIS-DEPOSIT-CHANGE-PII-EXPORT', 'DLP-CLIPBOARD-PHONE-SYNC',
  'EGW-DL-EXTERNAL-BLAST-PIVOT', 'VM-WORMABLE-CVE-PROBE-JOIN',
  'OT-PLC-FIRMWARE-UNSIGNED-PUSH', 'ACS-TAILGATE-DC-LOBBY',
  'VOIP-SIP-REGISTER-CONTACT-SWAP', 'FLEET-REEFER-DOOR-GPS-DARK',
]

import { productFor } from '@/lib/soc/shared/siem'

type AlertLike = { title: string; description: string; mitreId: string; groundTruth: string; type: string; source: string }
function truthClass(t: string): string {
  if (/True Positive/i.test(t) && /Benign/i.test(t)) return 'BTP'
  if (/True Positive/i.test(t)) return 'TP'
  if (/Benign/i.test(t)) return 'BTP'
  return 'FP'
}
function fpOf(a: AlertLike, category: string): string {
  return [a.source, a.type, a.mitreId, category, truthClass(a.groundTruth)].join('|')
}

describe('v603 wave 6 — the 1000-distinct-types mandate', () => {
  test('the bank is exactly 1111 templates and the 48 wave-6 keys are unique', () => {
    expect(ALERT_TEMPLATES.length).toBe(1111) // wave 8: 923 + 188 severity-balance / modern SOC templates
    expect(WAVE_KEYS.length).toBe(48)
    expect(new Set(WAVE_KEYS).size).toBe(48)
    expect(waveTemplates.length).toBe(48)
    for (const k of WAVE_KEYS) {
      expect(ALERT_TEMPLATES.filter((t) => t.key === k).length, k).toBe(1)
    }
  })

  test('pairing discipline: 24 stories × exactly (1 TP + 1 benign twin) sharing rule + source + mitre', () => {
    expect(new Set(L1L2_WAVE6_PATTERNS.map((p) => p.meta.rule))).toEqual(new Set(STORY_RULES))
    expect(STORY_RULES.length).toBe(24)
    for (const rule of STORY_RULES) {
      const pair = L1L2_WAVE6_PATTERNS.filter((p) => p.meta.rule === rule)
      expect(pair.length, rule).toBe(2)
      const tps = pair.filter((p) => p.truth === 'True Positive')
      const benign = pair.filter((p) => p.truth !== 'True Positive')
      expect(tps.length, rule).toBe(1)
      expect(benign.length, rule).toBe(1)
      expect(benign[0]!.truth === 'Benign True Positive' || benign[0]!.truth === 'False Positive', rule).toBe(true)
      expect(new Set(pair.map((p) => p.mitreId)).size, rule).toBe(1)
      expect(new Set(pair.map((p) => p.source)).size, rule).toBe(1)
    }
  })

  test('every wave key is tier easy|medium and level-fit inside L1/L2 — L3 stays preserve', () => {
    for (const t of waveTemplates) {
      expect(['easy', 'medium'], `${t.key} → ${t.difficulty}`).toContain(t.difficulty)
      expect(t.difficulty, `${t.key} must not be hard (L1/L2 wave)`).not.toBe('hard')
    }
    for (const p of L1L2_WAVE6_PATTERNS) {
      const fits = levelsForKey(p.key)
      expect(fits.length, `${p.key} must resolve level-fit`).toBeGreaterThan(0)
      expect(p.levels.includes('L1') || p.levels.includes('L2'), `${p.key} must sit in L1/L2`).toBe(true)
      expect(p.levels.includes('L3'), `${p.key} must NOT be L3 (preserve-only tier)`).toBe(false)
    }
  })

  test('THE DISTINCTNESS GATE: the 48 fingerprints add 48 NEW behaviour slots (no occupied-space collisions)', () => {
    const preWaveKeys = new Set(WAVE_KEYS)
    const preWave = ALERT_TEMPLATES.filter((t) => !preWaveKeys.has(t.key))
    const gen = (t: { gen: (ctx?: unknown) => unknown; key: string }) => t.gen(undefined) as AlertLike & { rawLog: string }
    const preFps = new Set<string>()
    for (const t of preWave) {
      const a = gen(t as never)
      preFps.add(fpOf(a, metaForKey(t.key)?.category ?? 'Network Security'))
    }
    const preCount = preFps.size
    let newSlots = 0
    for (const t of waveTemplates) {
      const a = gen(t as never)
      const fp = fpOf(a, metaForKey(t.key)?.category ?? 'Network Security')
      if (!preFps.has(fp)) newSlots += 1
      preFps.add(fp)
    }
    expect(newSlots, 'every one of the 48 must occupy a genuinely empty behaviour slot').toBe(48)
    expect(preFps.size).toBe(preCount + 48)
  })

  test('no spoilers: wave rawLogs carry no verdict/disposition/ground-truth fields', () => {
    for (const t of waveTemplates) {
      const a = gen1(t)
      expect(a.rawLog, `${t.key} rawLog must not carry disposition=`).not.toMatch(/disposition=/i)
      expect(a.rawLog, `${t.key} rawLog must not carry verdict=`).not.toMatch(/verdict=/i)
      expect(a.rawLog, `${t.key} rawLog must not name the ground truth`).not.toMatch(/true.?positive|benign|false.?positive/i)
      expect(a.title, `${t.key} title must not leak the verdict`).not.toMatch(/true.?positive|benign positive/i)
    }
  })

  test('registration completeness: every wave key carries KEY_META (category + rule) via compilePattern', () => {
    for (const p of L1L2_WAVE6_PATTERNS) {
      const meta = metaForKey(p.key)
      expect(meta, `${p.key} KEY_META`).toBeDefined()
      expect(meta?.rule, p.key).toBe(p.meta.rule)
      expect(meta?.category, p.key).toBe(p.meta.category)
    }
  })

  test('the sensing surfaces resolve a real SOURCE_PRODUCT entry (4 brand-new + every returning source)', () => {
    const newSources = [...new Set(L1L2_WAVE6_PATTERNS.map((p) => p.source))]
    const BRAND_NEW = ['Patch Management', 'Wireless LAN', 'Data Warehouse', 'HRIS/Payroll']
    for (const s of BRAND_NEW) expect(newSources, `${s} must be used by wave 6`).toContain(s)
    expect(newSources.length).toBe(20)
    for (const s of newSources) {
      const prod = productFor(s)
      expect(prod.vendor, `${s} must have a vendor`).not.toBe('Internal')
      expect(prod.product.length, s).toBeGreaterThan(5)
    }
  })

  test('the spec table and the compiled templates agree (weights + type; severity via the normalize pass)', () => {
    const byKey = new Map(L1L2_WAVE6_PATTERNS.map((p) => [p.key, p]))
    for (const t of waveTemplates) {
      const spec = byKey.get(t.key)
      expect(spec, t.key).toBeDefined()
      expect(t.weight, t.key).toBe(spec!.weight)
      expect(t.type, t.key).toBe(spec!.type)
      const tpPair = L1L2_WAVE6_PATTERNS.filter((p) => p.meta.rule === spec!.meta.rule)
      const tp = tpPair.find((p) => p.truth === 'True Positive')!
      const twin = tpPair.find((p) => p.truth !== 'True Positive')!
      const bankTp = ALERT_TEMPLATES.find((x) => x.key === tp.key)!
      const bankTwin = ALERT_TEMPLATES.find((x) => x.key === twin.key)!
      const ladder: Record<string, number> = { Info: 0, Low: 0, Medium: 1, High: 2, Critical: 3 }
      expect(ladder[bankTwin.severity]!, `${twin.key} twin must not exceed its TP`)
        .toBeLessThanOrEqual(ladder[bankTp.severity]!)
      expect(ladder[bankTwin.severity]!, `${twin.key} twin must stay within one step of spec`)
        .toBeGreaterThanOrEqual(ladder[twin.severity]!)
    }
  })

  test('the mail-flow lane renders real email evidence + inbox messages (the v79/v80 contract)', () => {
    const MAIL_FLOW = [
      'p2-mtx-relay-connector-abuse', 'p1-mtx-relay-campaign-registered',
      'p2-mtx-transport-bcc-exfil', 'p1-mtx-transport-journal-rule',
      'p2-egw-dl-abuse', 'p1-egw-dl-planned-announce',
    ]
    for (const key of MAIL_FLOW) {
      expect(EMAIL_V79_KEYS.has(key), `${key} must be in EMAIL_V79_KEYS`).toBe(true)
      const tmpl = templateByKey(key)
      expect(tmpl, `${key} template`).toBeDefined()
      const alert = buildAlert(tmpl!)
      expect(alert.evidence?.email, `${key} must build email evidence`).toBeDefined()
      expect(alert.evidence!.email!.subject.length, `${key} subject`).toBeGreaterThan(5)
      expect(alert.evidence!.email!.deliveryStatus.length, `${key} delivery`).toBeGreaterThan(5)
      const msg = renderMailMessage({
        id: `mailflow-${key}`, templateKey: key,
        createdAt: new Date('2026-12-29T09:00:00Z').toISOString(),
        rawLog: alert.rawLog, evidence: alert.evidence,
      })
      expect(msg, `${key} must render an inbox message`).not.toBeNull()
      expect(msg!.body.length, `${key} message body`).toBeGreaterThan(1)
      expect(msg!.subject, `${key} message subject`).toContain(alert.evidence!.email!.subject.slice(0, 12))
      const bodyText = msg!.body.map((b) => b.text).join(' ')
      expect(bodyText, `${key} body must not leak the verdict`).not.toMatch(/true.?positive|false.?positive|benign.?true/i)
    }
  })
})

// local helper: one compile draw (no chain context)
function gen1(t: { gen: (ctx?: unknown) => unknown }): AlertLike & { rawLog: string } {
  return t.gen(undefined) as AlertLike & { rawLog: string }
}
