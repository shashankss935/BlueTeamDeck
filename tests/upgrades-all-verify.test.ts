import { describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { loadAcademyTrack } from '../src/lib/soc/academy-track-loader'
import { TELEMETRY_DRILLS } from '../src/lib/soc/shared/kql-engine'
import { REPORT_SCENARIOS, gradeIncidentReport } from '../src/lib/soc/academy-report-lab'
import { auditAllExamBankSplits } from '../src/lib/soc/academy-exam-split'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'

function walkTs(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walkTs(p, out)
    else if (/\.(ts|tsx)$/.test(name)) out.push(p)
  }
  return out
}

describe('batch upgrades verification', () => {
  test('per-track lazy loader matches ACADEMY_TRACKS 1:1 across all 7 tracks', async () => {
    for (const ref of ACADEMY_TRACKS) {
      const loaded = await loadAcademyTrack(ref.code)
      expect(loaded).not.toBeNull()
      expect(loaded!.lessons.length).toBe(ref.lessons.length)
      for (let i = 0; i < ref.lessons.length; i++) {
        expect(loaded!.lessons[i].id).toBe(ref.lessons[i].id)
        expect(loaded!.lessons[i].sections.length).toBe(ref.lessons[i].sections.length)
      }
    }
    expect(await loadAcademyTrack('NOPE-999')).toBeNull()
  })

  test('telemetry drills expanded to 12 covering KQL, SPL, Entra, MDO, and AzureActivity', () => {
    expect(TELEMETRY_DRILLS.length).toBe(12)
    const ids = new Set(TELEMETRY_DRILLS.map((d) => d.id))
    expect(ids.size).toBe(12)
    expect(ids.has('entra-audit-ops')).toBe(true)
    expect(ids.has('mdo-url-triage')).toBe(true)
    expect(ids.has('cloud-azure-activity')).toBe(true)
    expect(ids.has('splunk-email-src')).toBe(true)
  })

  test('incident report writing lab grades structured reports accurately and blocks short stuffing', () => {
    expect(REPORT_SCENARIOS.length).toBe(3)
    const shortRes = gradeIncidentReport('rep-l1-mfa-aitm', 'aitm spf dmarc 09:14 revoke fido')
    expect(shortRes.passed).toBe(false)
    expect(shortRes.totalScore).toBeLessThan(75)

    const strongDraft = REPORT_SCENARIOS[0].modelOutline + ' Recommend auditing all mailboxes for similar sender domain patterns and verifying Conditional Access policies.'
    const strongRes = gradeIncidentReport('rep-l1-mfa-aitm', strongDraft)
    expect(strongRes.passed).toBe(true)
    expect(strongRes.totalScore).toBeGreaterThanOrEqual(85)
    expect(strongRes.band).toBe('strong')
  })

  test('exam bank split audit honestly reports overlap math across all 7 exams', () => {
    const reports = auditAllExamBankSplits(60)
    expect(reports.length).toBe(7)
    for (const r of reports) {
      expect(r.practicePoolIds.length + r.certPoolIds.length).toBe(r.totalMcqs)
      expect(r.fullyDisjointAtTarget).toBe(r.totalMcqs >= 120)
      if (r.totalMcqs === 110) {
        expect(r.mcqsNeededForZeroOverlap).toBe(10)
        expect(r.minOverlapCountAtTarget).toBe(10)
      }
      if (r.totalMcqs === 115) {
        expect(r.mcqsNeededForZeroOverlap).toBe(5)
        expect(r.minOverlapCountAtTarget).toBe(5)
      }
    }
  })

  test('zero blocking window.confirm or window.prompt calls remain in src/', () => {
    const files = walkTs(path.join(process.cwd(), 'src'))
    const hits: string[] = []
    for (const f of files) {
      const codeOnly = readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '')
      if (/\bwindow\.(confirm|prompt)\s*\(/.test(codeOnly)) {
        hits.push(path.relative(process.cwd(), f))
      }
    }
    expect(hits).toEqual([])
  })

  test('consolidated alert source labels leave zero short alias fragmentation', () => {
    const banned = new Set(['Email GW', 'AI GW', 'VPN', 'Proxy', 'SaaS'])
    const bad = ALERT_TEMPLATES.filter((t) => banned.has(t.source)).map((t) => `${t.key}:${t.source}`)
    expect(bad).toEqual([])
  })

  test('cleaned verdict-leading rawLog templates contain no answer-giving labels', () => {
    const keys = [
      'phishing-url-click',
      'dns-tunneling',
      'dga-callback',
      'nonstd-port',
      'scheduled-egress-lookalike',
      'disc-ldap-group-enum',
      'malvertising-download',
      'p3-sandbox-evasion-macro',
    ]
    const bad: string[] = []
    for (const k of keys) {
      const tpl = ALERT_TEMPLATES.find((t) => t.key === k)
      expect(tpl).toBeDefined()
      const built = buildAlert(tpl!, 42)
      const raw = String(built.rawLog ?? '')
      if (/verdict="(phish|tunneling_suspected|dga_callback|nonstd_port_c2|bloodhound-like|trojanized installer|beacon_pattern conf=)|checks failed there/i.test(raw)) {
        bad.push(`${k}: ${raw}`)
      }
    }
    expect(bad).toEqual([])
  })
})
