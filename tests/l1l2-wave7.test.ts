// ============================================================
// Wave 7 — 2025-2026 modern SOC & severity-truth balancing pins,
// plus targeted regression checks for the anti-dup generator pools,
// RFC 5322 mail rendering, modern VM CVEs/assets, and net-feed.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import { L1L2_WAVE7_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave7'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { levelsForKey } from '@/lib/soc/shared/level-fit'
import { productFor } from '@/lib/soc/shared/siem'
import {
  INTERNAL_IPS,
  EXTERNAL_IPS,
  HOSTNAMES,
  WORKSTATIONS,
  USERNAMES,
  MALICIOUS_DOMAINS,
} from '@/lib/soc/shared/ids'
import { renderMailMessage } from '@/lib/soc/shared/mail-message'
import {
  VM_ASSETS,
  VM_CHECKS,
  buildFindings,
  parseCvssVector,
  cvssBaseScore,
  severityOf,
} from '@/lib/soc/vuln-mgmt'
import { netFeedSnapshot } from '@/lib/soc/serverless-net-feed'

const WAVE_KEYS = L1L2_WAVE7_PATTERNS.map((p) => p.key)
const waveTemplates = ALERT_TEMPLATES.filter((t) => WAVE_KEYS.includes(t.key))

const STORY_RULES = [
  'EDR-EXPLORER-RUN-ENCODED-CLIP',
  'CLOUD-OIDC-TRUST-WILDCARD',
  'K8S-ADMISSION-WEBHOOK-BYPASS',
  'IAM-DEVICE-CODE-TOKEN-REPLAY',
  'EDR-PORTABLE-RMM-UNAPPROVED',
  'AIGW-INDIRECT-INJECTION-EXFIL',
  'EDR-BROWSER-EXT-BROAD-AI',
  'ZTNA-POSTURE-CERT-CLONE',
  'CB-ISO20022-INTEGRITY-DRIFT',
  'API-BOLA-SEQUENTIAL-ENUM',
  'AD-DCSYNC-NON-DC-HOST',
  'EDR-VSS-AND-CANARY-TRIP',
  'DNS-TXT-LOW-SLOW-ENTROPY',
  'EDR-WMI-FILTER-CONSUMER-BIND',
  'EDR-HKCU-CLSID-DLL-HIJACK',
  'SCA-POSTINSTALL-ENV-EXFIL',
  'SAAS-VENDOR-PAYOUT-MFA-SWAP',
  'WAF-KEV-EXPLOIT-HTTP-200',
]

type AlertLike = { title: string; description: string; mitreId: string; groundTruth: string; type: string; source: string; rawLog: string }
function truthClass(t: string): string {
  if (/True Positive/i.test(t) && /Benign/i.test(t)) return 'BTP'
  if (/True Positive/i.test(t)) return 'TP'
  if (/Benign/i.test(t)) return 'BTP'
  return 'FP'
}
function fpOf(a: AlertLike, category: string): string {
  return [a.source, a.type, a.mitreId, category, truthClass(a.groundTruth)].join('|')
}
function gen1(t: { gen: (ctx?: unknown) => unknown }): AlertLike {
  return t.gen(undefined) as AlertLike
}

describe('wave 7 — modern 2025-2026 SOC & severity-balance bank', () => {
  test('the bank is 1247 templates and the 36 wave-7 keys are unique', () => {
    expect(ALERT_TEMPLATES.length).toBe(1247) // wave 10: 1135 + 112 benign twins
    expect(WAVE_KEYS.length).toBe(36)
    expect(new Set(WAVE_KEYS).size).toBe(36)
    expect(waveTemplates.length).toBe(36)
    for (const k of WAVE_KEYS) {
      expect(ALERT_TEMPLATES.filter((t) => t.key === k).length, k).toBe(1)
    }
  })

  test('pairing discipline: 18 stories × (1 TP + 1 benign twin) sharing rule + source + mitre', () => {
    expect(new Set(L1L2_WAVE7_PATTERNS.map((p) => p.meta.rule))).toEqual(new Set(STORY_RULES))
    expect(STORY_RULES.length).toBe(18)
    for (const rule of STORY_RULES) {
      const pair = L1L2_WAVE7_PATTERNS.filter((p) => p.meta.rule === rule)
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

  test('every wave-7 key is easy|medium, level-fit inside L1/L2 (never L3), and MITRE-canon clean', () => {
    for (const t of waveTemplates) {
      expect(['easy', 'medium'], `${t.key} → ${t.difficulty}`).toContain(t.difficulty)
    }
    for (const p of L1L2_WAVE7_PATTERNS) {
      expect(levelsForKey(p.key).length, p.key).toBeGreaterThan(0)
      expect(p.levels.includes('L1') || p.levels.includes('L2'), p.key).toBe(true)
      expect(p.levels.includes('L3'), p.key).toBe(false)
      expect(p.mitreId, p.key).not.toMatch(/^T1562/)
    }
  })

  test('THE DISTINCTNESS GATE: the 36 fingerprints add 36 NEW behaviour slots', () => {
    const waveSet = new Set(WAVE_KEYS)
    const preWave = ALERT_TEMPLATES.filter((t) => !waveSet.has(t.key))
    const preFps = new Set<string>()
    for (const t of preWave) {
      const a = gen1(t as never)
      preFps.add(fpOf(a, metaForKey(t.key)?.category ?? 'Network Security'))
    }
    const preCount = preFps.size
    let newSlots = 0
    for (const t of waveTemplates) {
      const a = gen1(t as never)
      const fp = fpOf(a, metaForKey(t.key)?.category ?? 'Network Security')
      if (!preFps.has(fp)) newSlots += 1
      preFps.add(fp)
    }
    expect(newSlots).toBe(36)
    expect(preFps.size).toBe(preCount + 36)
  })

  test('no spoilers in wave-7 rawLogs or any title variant', () => {
    for (const p of L1L2_WAVE7_PATTERNS) {
      for (const title of p.titles) {
        expect(title, `${p.key} title`).not.toMatch(/true.?positive|false.?positive|benign|\bWAF FP\b|\bBTP\b/i)
      }
    }
    for (const t of waveTemplates) {
      const a = gen1(t as never)
      expect(a.rawLog, `${t.key} rawLog disposition=`).not.toMatch(/disposition=/i)
      expect(a.rawLog, `${t.key} rawLog verdict=`).not.toMatch(/verdict=/i)
      expect(a.rawLog, `${t.key} rawLog truth`).not.toMatch(/true.?positive|benign|false.?positive/i)
    }
  })

  test('registration completeness and real SOURCE_PRODUCT vendors (zero Internal fallback bank-wide)', () => {
    const allSources = [...new Set(ALERT_TEMPLATES.map((t) => t.source))]
    for (const p of L1L2_WAVE7_PATTERNS) {
      const meta = metaForKey(p.key)
      expect(meta?.rule, p.key).toBe(p.meta.rule)
      expect(meta?.category, p.key).toBe(p.meta.category)
    }
    for (const s of allSources) {
      const prod = productFor(s)
      expect(prod.vendor, `${s} must resolve a real vendor`).not.toBe('Internal')
      expect(prod.product.length, s).toBeGreaterThan(3)
    }
  })

  test('twin severity invariant and spec/template weight agreement', () => {
    const byKey = new Map(L1L2_WAVE7_PATTERNS.map((p) => [p.key, p]))
    const ladder: Record<string, number> = { Info: 0, Low: 0, Medium: 1, High: 2, Critical: 3 }
    for (const t of waveTemplates) {
      const spec = byKey.get(t.key)!
      expect(t.weight, t.key).toBe(spec.weight)
      expect(t.type, t.key).toBe(spec.type)
      const pair = L1L2_WAVE7_PATTERNS.filter((p) => p.meta.rule === spec.meta.rule)
      const tp = pair.find((p) => p.truth === 'True Positive')!
      const twin = pair.find((p) => p.truth !== 'True Positive')!
      const bankTp = ALERT_TEMPLATES.find((x) => x.key === tp.key)!
      const bankTwin = ALERT_TEMPLATES.find((x) => x.key === twin.key)!
      expect(ladder[bankTwin.severity]!, twin.key).toBeLessThanOrEqual(ladder[bankTp.severity]!)
      expect(ladder[bankTwin.severity]!, twin.key).toBeGreaterThanOrEqual(ladder[bankTp.severity]! - 1) // impact recalibration may lower both; pair proximity is the invariant
    }
  })
})

describe('SOC engine / mail / VM / net-feed upgrades regression', () => {
  test('expanded entity pools are unique and EXTERNAL_IPS stays strictly RFC 5737', () => {
    expect(INTERNAL_IPS.length).toBeGreaterThanOrEqual(30)
    expect(EXTERNAL_IPS.length).toBeGreaterThanOrEqual(36)
    expect(HOSTNAMES.length).toBeGreaterThanOrEqual(36)
    expect(WORKSTATIONS.length).toBeGreaterThanOrEqual(24)
    expect(USERNAMES.length).toBeGreaterThanOrEqual(34)
    expect(MALICIOUS_DOMAINS.length).toBeGreaterThanOrEqual(24)
    expect(new Set(INTERNAL_IPS).size).toBe(INTERNAL_IPS.length)
    expect(new Set(EXTERNAL_IPS).size).toBe(EXTERNAL_IPS.length)
    expect(new Set(HOSTNAMES).size).toBe(HOSTNAMES.length)
    expect(new Set(WORKSTATIONS).size).toBe(WORKSTATIONS.length)
    expect(new Set(USERNAMES).size).toBe(USERNAMES.length)
    expect(new Set(MALICIOUS_DOMAINS).size).toBe(MALICIOUS_DOMAINS.length)
    for (const ip of EXTERNAL_IPS) {
      expect(ip, `non-RFC5737 IP: ${ip}`).toMatch(/^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d{1,3}$/)
    }
  })

  test('mail rawSource follows RFC 5322 Received order, uses envelopeFrom, and renames X-SEG-Disposition', () => {
    const msg = renderMailMessage({
      id: 'rfc5322-wave7',
      createdAt: '2026-12-30T10:15:00Z',
      srcIP: '198.51.100.42',
      evidence: {
        email: {
          from: 'IT Support <it@corp.example>',
          envelopeFrom: 'bounce@mail-verify.example',
          replyTo: 'helpdesk@mail-verify.example',
          recipients: ['alice@corp.example'],
          subject: 'Verify you are human — browser check required',
          messageId: '<msg-wave7@mail-verify.example>',
          spf: 'fail',
          dkim: 'none',
          dmarc: 'fail (p=reject)',
          deliveryStatus: 'Quarantined',
          attachments: [],
          urls: [{ url: 'https://mail-verify.example/check', verdict: 'suspicious' }],
        },
      },
    })
    expect(msg).not.toBeNull()
    const raw = msg!.rawSource
    expect(raw).toContain('Return-Path: <bounce@mail-verify.example>')
    expect(raw).toContain('smtp.mailfrom=mail-verify.example')
    expect(raw).toContain('X-SEG-Disposition: Quarantined')
    expect(raw).not.toContain('X-SEG-Verdict:')
    const idxSeg = raw.indexOf('by seg01.corp.example')
    const idxMx = raw.indexOf('by mx-relay-2.corp.example')
    expect(idxSeg).toBeGreaterThan(-1)
    expect(idxMx).toBeGreaterThan(idxSeg)
  })

  test('all 5 new 2025-2026 mail lure profiles render non-leaking bodies', () => {
    const samples = [
      { subject: 'Verify you are human — browser check', attachments: [] as Array<{ name: string; type: string; size: string; sha256: string; sandboxVerdict: string }> },
      { subject: 'Action required: enter your one-time device code', attachments: [] },
      { subject: 'Quarterly statement attached', attachments: [{ name: 'statement.svg', type: 'image/svg+xml', size: '18 KB', sha256: 'a'.repeat(64), sandboxVerdict: 'unknown' }] },
      { subject: 'Invoice package for review', attachments: [{ name: 'invoice.one', type: 'application/onenote', size: '124 KB', sha256: 'b'.repeat(64), sandboxVerdict: 'unknown' }] },
      { subject: 'Teams recording callback +1-555-0199', attachments: [] },
    ]
    for (const s of samples) {
      const msg = renderMailMessage({
        id: `lure-${s.subject.slice(0, 8)}`,
        createdAt: '2026-12-30T11:00:00Z',
        evidence: {
          email: {
            from: 'Sender <ops@external.example>',
            recipients: ['bob@corp.example'],
            subject: s.subject,
            messageId: `<lure-${s.subject.length}@external.example>`,
            spf: 'pass',
            dkim: 'pass',
            dmarc: 'pass',
            deliveryStatus: 'Delivered',
            attachments: s.attachments,
            urls: [],
          },
        },
      })
      expect(msg).not.toBeNull()
      const text = msg!.body.map((b) => b.text).join(' ')
      expect(text.length).toBeGreaterThan(20)
      expect(text).not.toMatch(/true.?positive|false.?positive|ground truth|sandbox verdict|malicious|credential harvesting|payload download|\bc2\b|indicator of compromise/i)
    }
  })

  test('VM assets and 7 modern checks are exercised in buildFindings() with valid CVSS bands', () => {
    const assetIds = new Set(VM_ASSETS.map((a) => a.id))
    for (const id of ['ai-inference-01', 'k8s-api-01', 'idp-connector-01', 'cicd-registry-01', 'ot-hmi-01']) {
      expect(assetIds.has(id), id).toBe(true)
    }
    const findings = buildFindings(new Date('2026-12-30T00:00:00Z'))
    const exercised = new Set(findings.map((f) => f.check.id))
    const newChecks = [
      'openssh-regresshion',
      'xz-utils-backdoor',
      'screenconnect-authbypass',
      'ivanti-csa-2025',
      'ingress-nginx-nightmare',
      'mcp-unauth-tool-server',
      'ot-modbus-unauth-write',
    ]
    for (const cid of newChecks) {
      expect(exercised.has(cid), `check ${cid} exercised`).toBe(true)
      const chk = VM_CHECKS.find((c) => c.id === cid)!
      if (chk.vector) {
        const parsed = parseCvssVector(chk.vector)
        expect(parsed, cid).not.toBeNull()
        const score = cvssBaseScore(parsed!)
        expect(score, cid).toBeGreaterThanOrEqual(0)
        expect(['Info', 'Low', 'Medium', 'High', 'Critical']).toContain(severityOf(score))
      } else {
        expect(chk.policy, `${cid} must have vector or policy`).toBeDefined()
        expect(severityOf(chk.policy!.cvss), cid).toBe(chk.policy!.severity)
      }
    }
  })

  test('serverless net-feed snapshot emits clean varied telemetry without sig= spacing typo', () => {
    const prev = process.env.SOC_ENGINE_DISABLED
    process.env.SOC_ENGINE_DISABLED = '1'
    try {
      const snap = netFeedSnapshot(Date.UTC(2026, 11, 30, 12, 0, 0))
      expect(snap).not.toBeNull()
      expect(snap!.netHistory.length).toBeGreaterThan(20)
      expect(snap!.logLines.length).toBeGreaterThan(20)
      for (const line of snap!.logLines) {
        expect(line.text).not.toContain('sig= ')
      }
      const sources = new Set(snap!.logLines.map((l) => l.source))
      expect(sources.size).toBeGreaterThanOrEqual(4)
    } finally {
      if (prev === undefined) delete process.env.SOC_ENGINE_DISABLED
      else process.env.SOC_ENGINE_DISABLED = prev
    }
  })
})
