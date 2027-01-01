// ============================================================
// Wave 8 (188 templates -> 1,111 total, 1,009 distinct behaviours),
// 5-tier severity x truth balance (Cramer's V < 0.45),
// KQL (Sentinel / Defender XDR) engine & telemetry drill grader,
// and modern FN/TN proof-board exercise server-only grading.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import { L1L2_WAVE8A_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave8a'
import { L1L2_WAVE8B_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave8b'
import { L1L2_WAVE8C_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave8c'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { productFor } from '@/lib/soc/shared/siem'
import { compileKqlToSpl, runKqlQuery, TELEMETRY_DRILLS, gradeTelemetryDrill } from '@/lib/soc/shared/kql-engine'
import { PROOF_EXERCISES } from '@/lib/soc/proof-board'
import { gradeProofExercise, proofExerciseIds } from '@/lib/soc/proof-exercises-server'

const WAVE8 = [...L1L2_WAVE8A_PATTERNS, ...L1L2_WAVE8B_PATTERNS, ...L1L2_WAVE8C_PATTERNS]
const WAVE8_KEYS = WAVE8.map((p) => p.key)

function truthClass(t: string): 'TP' | 'BTP' | 'FP' {
  if (/Benign/i.test(t)) return 'BTP'
  if (/True Positive/i.test(t)) return 'TP'
  return 'FP'
}

function cramersV(matrix: number[][]): number {
  const rows = matrix.length
  const cols = matrix[0]?.length ?? 0
  const rowTotals = matrix.map((r) => r.reduce((a, b) => a + b, 0))
  const colTotals = Array.from({ length: cols }, (_, c) => matrix.reduce((a, r) => a + r[c]!, 0))
  const n = rowTotals.reduce((a, b) => a + b, 0)
  if (!n) return 0
  let chi2 = 0
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const e = (rowTotals[i]! * colTotals[j]!) / n
      if (e > 0) chi2 += ((matrix[i]![j]! - e) ** 2) / e
    }
  }
  const k = Math.min(rows - 1, cols - 1)
  return k > 0 ? Math.sqrt(chi2 / (n * k)) : 0
}

describe('wave 8 — 1,111 templates & 1,000+ distinct behaviours', () => {
  test('bank reaches 1,111 templates and Wave 8 adds 188 unique keys', () => {
    expect(ALERT_TEMPLATES.length).toBe(1135) // wave 9: 1111 + 24 L2 benign/FP templates
    expect(L1L2_WAVE8A_PATTERNS.length).toBe(66)
    expect(L1L2_WAVE8B_PATTERNS.length).toBe(60)
    expect(L1L2_WAVE8C_PATTERNS.length).toBe(62)
    expect(WAVE8.length).toBe(188)
    expect(new Set(WAVE8_KEYS).size).toBe(188)
    for (const k of WAVE8_KEYS) {
      expect(ALERT_TEMPLATES.filter((t) => t.key === k).length, k).toBe(1)
    }
  })

  test('distinct behaviour fingerprints >= 1,000 across the whole bank', () => {
    const fps = new Set<string>()
    for (const t of ALERT_TEMPLATES) {
      const a = t.gen(undefined)
      const cat = metaForKey(t.key)?.category ?? '(unregistered)'
      fps.add(`${a.source}|${a.type}|${a.mitreId}|${cat}|${truthClass(a.groundTruth)}`)
    }
    expect(fps.size).toBeGreaterThanOrEqual(1000)
  })

  test('every template maps to a real vendor product (zero Internal fallback)', () => {
    const bad: string[] = []
    for (const t of ALERT_TEMPLATES) {
      const prod = productFor(t.source)
      if (!prod || prod === 'Internal') bad.push(`${t.key}:${t.source}`)
    }
    expect(bad).toEqual([])
  })

  test('zero T1562.* refs, zero spoiler leaks, zero non-token braces in Wave 8', () => {
    for (const k of WAVE8_KEYS) {
      const t = ALERT_TEMPLATES.find((x) => x.key === k)!
      const a = t.gen(undefined)
      expect(a.mitreId.startsWith('T1562'), `${k} uses retired T1562`).toBe(false)
      expect(/\b(verdict|disposition|groundTruth|eventKind)\s*=/i.test(a.rawLog), `${k} rawLog spoiler`).toBe(false)
      expect(/\b(false positive|benign true positive)\b/i.test(a.title), `${k} title spoiler`).toBe(false)
      expect(/\b(false positive|benign true positive)\b/i.test(a.description), `${k} description spoiler`).toBe(false)
      for (const field of [a.title, a.description, a.rawLog]) {
        expect(/[{}]/.test(field), `${k} contains stray brace`).toBe(false)
      }
    }
  })

  test('5-tier severity x truth Cramer\'s V stays below 0.45 with Info/Low/Critical diversity', () => {
    const sevs = ['Info', 'Low', 'Medium', 'High', 'Critical']
    const truths: Array<'TP' | 'BTP' | 'FP'> = ['TP', 'BTP', 'FP']
    const counts: number[][] = sevs.map(() => [0, 0, 0])
    for (const t of ALERT_TEMPLATES) {
      const a = t.gen(undefined)
      const si = sevs.indexOf(a.severity)
      const ti = truths.indexOf(truthClass(a.groundTruth))
      expect(si, `${t.key} severity=${a.severity}`).toBeGreaterThanOrEqual(0)
      counts[si]![ti]!++
    }
    const v = cramersV(counts)
    expect(v).toBeLessThan(0.45)
    // Info has substantial TP/BTP/FP mix; Critical is no longer 98% TP
    expect(counts[0]![0]!).toBeGreaterThanOrEqual(20)
    expect(counts[0]![1]!).toBeGreaterThanOrEqual(20)
    expect(counts[4]![1]! + counts[4]![2]!).toBeGreaterThanOrEqual(30)
  })
})

describe('KQL (Sentinel / Defender XDR) engine & telemetry drills', () => {
  const sampleAlerts = [
    { id: 'A-1', createdAt: '2026-12-30T10:00:00Z', hostname: 'fin-wks-01', username: 'alice', srcIP: '203.0.113.10', dstIP: '10.0.1.5', dstPort: 443, severity: 'Critical', status: 'New', type: 'Ransomware', source: 'EDR', category: 'endpoint', protocol: 'HTTPS', mitreId: 'T1486', mitreTactic: 'Impact', title: 'Shadow copy deletion detected', risk: 95 },
    { id: 'A-2', createdAt: '2026-12-30T10:05:00Z', hostname: 'eng-srv-02', username: 'bob', srcIP: '198.51.100.7', dstIP: '10.0.2.8', dstPort: 22, severity: 'High', status: 'New', type: 'Credential Access', source: 'IAM', category: 'identity', protocol: 'SSH', mitreId: 'T1110', mitreTactic: 'Credential Access', title: 'Impossible travel sign-in', risk: 78 },
    { id: 'A-3', createdAt: '2026-12-30T10:10:00Z', hostname: 'mail-gw-01', username: 'carol', srcIP: '192.0.2.44', dstIP: '10.0.3.1', dstPort: 25, severity: 'Medium', status: 'New', type: 'Phishing', source: 'Email Gateway', category: 'email', protocol: 'SMTP', mitreId: 'T1566', mitreTactic: 'Initial Access', title: 'Vendor invoice lure delivered', risk: 62 },
    { id: 'A-4', createdAt: '2026-12-30T10:15:00Z', hostname: 'k8s-prod-01', username: 'svc-ci', srcIP: '203.0.113.99', dstIP: '10.0.4.2', dstPort: 6443, severity: 'Low', status: 'New', type: 'Cloud IAM', source: 'CloudTrail', category: 'cloud', protocol: 'HTTPS', mitreId: 'T1078', mitreTactic: 'Defense Evasion', title: 'Cross-account role assumption', risk: 41 },
  ]

  test('compileKqlToSpl transpiles common Sentinel & Defender XDR operators safely', () => {
    expect(compileKqlToSpl('SecurityAlert | summarize count() by Severity | order by count_ desc')).toEqual({
      ok: true,
      table: 'securityalert',
      spl: 'index=* | stats count by severity | sort -count',
    })
    const edr = compileKqlToSpl('DeviceProcessEvents | where AlertSeverity == "Critical" | project DeviceName, AccountName | take 5')
    expect(edr.ok).toBe(true)
    expect(edr.spl).toBe('index=edr | where severity=Critical | table host,user | head 5')
    expect(compileKqlToSpl('UnknownTable | take 1').ok).toBe(false)
    expect(compileKqlToSpl('SecurityAlert | evalx foo').ok).toBe(false)
  })

  test('runKqlQuery executes end-to-end over live alerts', () => {
    const agg = runKqlQuery(sampleAlerts, 'SecurityAlert | summarize count() by Severity | order by count_ desc')
    expect(agg.ok).toBe(true)
    expect(agg.meta.matched).toBe(4)
    expect(agg.columns).toEqual(['severity', 'count'])
    const filtered = runKqlQuery(sampleAlerts, 'EmailEvents | project TimeGenerated, AlertName, RemoteIP')
    expect(filtered.ok).toBe(true)
    expect(filtered.meta.returned).toBe(1)
    expect(filtered.rows[0]?.src_ip).toBe('192.0.2.44')
  })

  test('all telemetry drills pass valid answers and reject incomplete queries', () => {
    expect(TELEMETRY_DRILLS.length).toBeGreaterThanOrEqual(8)
    const answers: Record<string, string> = {
      'sentinel-sev': 'SecurityAlert | summarize count() by Severity',
      'defender-edr': 'DeviceProcessEvents | project DeviceName, AccountName, AlertSeverity | take 10',
      'entra-signin': 'SigninLogs | summarize count() by AccountName | order by count_ desc',
      'mdo-email': 'EmailEvents | project TimeGenerated, AlertName, RemoteIP',
      'cloud-iam': 'AWSCloudTrail | summarize count() by TechniqueId',
      'splunk-top-src': 'index=* | stats count by src_ip | sort -count | head 10',
      'splunk-mitre': 'index=* | stats count by mitre_id | sort -count',
      'splunk-crit-host': 'index=* severity="Critical" | stats count by host | sort -count',
      'entra-audit-ops': 'AuditLogs | project TimeGenerated, AccountName, AlertName | take 15',
      'mdo-url-triage': 'EmailUrlInfo | summarize count() by RemoteIP | order by count_ desc',
      'cloud-azure-activity': 'AzureActivity | where AlertSeverity != "Info" | summarize count() by TechniqueId',
      'splunk-email-src': 'index=* source="Email Gateway" | stats count by user | sort -count',
    }
    for (const d of TELEMETRY_DRILLS) {
      const ok = gradeTelemetryDrill(d.id, sampleAlerts, answers[d.id]!)
      expect(ok.ok && ok.passed, `${d.id}: ${ok.feedback}`).toBe(true)
      const bad = gradeTelemetryDrill(d.id, sampleAlerts, d.dialect === 'kql' ? 'SecurityAlert | take 1' : 'index=* | head 1')
      expect(bad.passed, `${d.id} should reject incomplete query`).toBe(false)
    }
  })
})

describe('modern FN/TN proof-board exercises', () => {
  test('10 exercises (6 FN, 4 TN) grade server-side with zero public answer keys', () => {
    expect(PROOF_EXERCISES.length).toBe(10)
    expect(PROOF_EXERCISES.filter((e) => e.kind === 'false-negative').length).toBe(6)
    expect(PROOF_EXERCISES.filter((e) => e.kind === 'true-negative').length).toBe(4)
    expect(proofExerciseIds().length).toBe(10)
    // Confirm public prompt objects carry no answer/debrief/truth properties
    for (const ex of PROOF_EXERCISES) {
      expect('answer' in ex).toBe(false)
      expect('debrief' in ex).toBe(false)
      expect('truth' in ex).toBe(false)
    }
    const right = gradeProofExercise('fn-k8s-blindspot', 'API server audit policy excluded pods/exec subresource', 85)
    expect(right.ok && right.correct).toBe(true)
    const wrong = gradeProofExercise('fn-k8s-blindspot', 'DNS resolver cache expired', 90)
    expect(wrong.ok && !wrong.correct).toBe(true)
    expect(gradeProofExercise('tn-dr-rehearsal', 'Verify change ticket window, approver, and destination account match; close as TN/no incident', 80).correct).toBe(true)
    expect(gradeProofExercise('fn-siem-suppression', 'Expired broad suppression masked real malicious source traffic', 75).correct).toBe(true)
    expect(gradeProofExercise('tn-patch-reboot', 'Correlate host list and timestamp against ring-2 maintenance record; close as TN/no incident once confirmed', 88).correct).toBe(true)
  })
})
