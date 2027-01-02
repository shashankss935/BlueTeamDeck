import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { DEPTH_LIVE_EXAMPLES } from '../src/lib/soc/academy-live-examples/content-depth'
import { WIRED_LIVE_EXAMPLES } from '../src/lib/soc/academy-live-examples/content-wired'
import { ACADEMY_LABS } from '../src/lib/soc/academy-labs/catalog'
import { LAB_DATASETS, convertSigmaToQuery, runKql, runLabTool, runSpl } from '../src/lib/soc/academy-labs/engine'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { PBQ_BANKS } from '../src/lib/soc/pbq/index'

const REPO = join(import.meta.dir, '..')
const RETIRED_MITRE = /\b(T1562(?:\.\d{3})?|T1086|T1064|T1075|T1076|T1077|T1085|T1117|T1170|T1173|T1028)\b/

describe('5-bank integrity, accuracy, and operator upgrades', () => {
  test('1,247 alerts generate accurately with clean display names and zero duplicates', () => {
    expect(ALERT_TEMPLATES.length).toBe(1247)
    const titles = new Set<string>()
    const typeCase = new Map<string, Set<string>>()

    for (const t of ALERT_TEMPLATES) {
      const k = t.type.toLowerCase().trim()
      if (!typeCase.has(k)) typeCase.set(k, new Set())
      typeCase.get(k)!.add(t.type)

      const b = buildAlert(t, {
        extIP: '198.51.100.42',
        intIP: '10.20.30.40',
        host: 'wkst-fin-09',
        user: 'asha.patel',
        domain: 'telemetry-cdn.example',
        estate: 'mnc',
      })
      expect(b.title.trim().length).toBeGreaterThan(7)
      expect(titles.has(b.title.toLowerCase())).toBeFalse()
      titles.add(b.title.toLowerCase())
      expect(b.mitreId).toMatch(/^T\d{4}(?:\.\d{3})?$/)
      expect(RETIRED_MITRE.test(b.mitreId)).toBeFalse()
      expect(b.mitreTactic).not.toBe('Defense Evasion')
      expect(b.mitreName.length).toBeGreaterThan(0)
      expect(b.riskScore).toBeGreaterThanOrEqual(0)
      expect(b.riskScore).toBeLessThanOrEqual(100)
      expect(JSON.stringify(b.evidence)).not.toContain('[object Object]')
    }

    const conflicts = [...typeCase.values()].filter((s) => s.size > 1)
    expect(conflicts.length).toBe(0)
  })

  test('214 lessons all carry mistakes arrays and all 31 depth + 8 wired live examples carry clean source + tryView + attck', () => {
    let total = 0
    for (const tr of ACADEMY_TRACKS) {
      for (const l of tr.lessons) {
        total++
        expect(Array.isArray(l.mistakes) && l.mistakes.length > 0).toBeTrue()
      }
    }
    expect(total).toBe(214)

    const depthEntries = [...Object.entries(DEPTH_LIVE_EXAMPLES), ...Object.entries(WIRED_LIVE_EXAMPLES)]
    expect(Object.keys(DEPTH_LIVE_EXAMPLES).length).toBe(31)
    expect(Object.keys(WIRED_LIVE_EXAMPLES).length).toBe(8)
    expect(depthEntries.length).toBe(39)
    for (const [, ex] of depthEntries) {
      expect(ex.source.includes('SIMULATED synthetic training data')).toBeFalse()
      expect(Boolean(ex.tryView?.view && ex.tryView?.label)).toBeTrue()
      expect(Array.isArray(ex.attck) && ex.attck.length > 0).toBeTrue()
      for (const tag of ex.attck ?? []) {
        expect(RETIRED_MITRE.test(tag)).toBeFalse()
      }
    }
  })

  test('86 labs run non-empty starters and support new SPL/KQL operators + accurate Sigma KQL field mapping', () => {
    expect(ACADEMY_LABS.length).toBe(86)
    for (const lab of ACADEMY_LABS) {
      if (lab.tool === 'terminal' || lab.tool === 'dfir') continue
      const res = runLabTool(lab.tool, lab.starter, lab.datasetId)
      expect(res.ok).toBeTrue()
      expect(res.rows.length).toBeGreaterThan(0)
    }

    const splDs = LAB_DATASETS.auth!
    expect(runSpl('index=* | tail 3', splDs).rows.length).toBe(3)
    const topSpl = runSpl('index=* | top 3 user', splDs)
    expect(topSpl.ok).toBeTrue()
    expect(topSpl.rows.length).toBeLessThanOrEqual(3)
    expect('percent' in topSpl.rows[0]!).toBeTrue()
    const renSpl = runSpl('index=* | rename user as analyst_user | head 2', splDs)
    expect(renSpl.ok).toBeTrue()
    expect('analyst_user' in renSpl.rows[0]!).toBeTrue()

    const kqlDs = LAB_DATASETS.signin!
    expect(runKql('SigninLogs | order by TimeGenerated asc | limit 4', kqlDs).rows.length).toBe(4)
    expect(runKql('SigninLogs | top 3 by TimeGenerated desc', kqlDs).rows.length).toBe(3)
    const sumAlias = runKql('SigninLogs | summarize total = count() by UserPrincipalName', kqlDs)
    expect(sumAlias.ok).toBeTrue()
    expect('total' in sumAlias.rows[0]!).toBeTrue()
    const ext = runKql('SigninLogs | extend env = "prod" | take 2', kqlDs)
    expect(ext.ok).toBeTrue()
    expect(ext.rows[0]!.env).toBe('prod')

    const officeLab = ACADEMY_LABS.find((l) => l.id === 'sigma-office-shell')!
    const sigmaRes = convertSigmaToQuery(officeLab.starter, 'kql')
    expect(sigmaRes.ok).toBeTrue()
    if (sigmaRes.ok) {
      expect(sigmaRes.query).toContain('InitiatingProcessFolderPath contains')
      expect(sigmaRes.query).toContain('FolderPath endswith')
    }
  })

  test('1,550 MCQs and 168 PBQs keep exact counts, clean wording, and zero retired ATT&CK IDs', () => {
    let mcqTotal = 0
    for (const ex of SOC_EXAMS) {
      for (const q of ex.questions) {
        mcqTotal++
        expect(q.options.length).toBe(4)
        expect(q.answer).toBeGreaterThanOrEqual(0)
        expect(q.answer).toBeLessThan(4)
        const full = `${q.q} ${q.options.join(' ')} ${q.explain}`
        expect(RETIRED_MITRE.test(full) && !/retired|revoked|replaced|legacy|formerly|deprecated|was T1562|v18|v19/i.test(full)).toBeFalse()
        expect(/Defense Evasion/.test(full) && !/Stealth|TA0005|Defense Impairment|TA0112|formerly|renamed|v20/i.test(full)).toBeFalse()
      }
    }
    expect(mcqTotal).toBe(1550)

    const depthSrc = readFileSync(join(REPO, 'src/lib/soc/academy-exam-depth.ts'), 'utf8')
    expect(depthSrc).toContain('hold 220 (easy/wire/cloud/det/cti) or 225 (medium/hard) MCQs')

    let pbqTotal = 0
    for (const bank of Object.values(PBQ_BANKS)) {
      const items = Array.isArray(bank) ? bank : ((bank as { items?: typeof bank }).items ?? [])
      for (const p of items) {
        pbqTotal++
        expect(p.explain.trim().length).toBeGreaterThanOrEqual(25)
        expect(Boolean(p.rubric)).toBeTrue()
        expect(RETIRED_MITRE.test(JSON.stringify(p)) && !/retired|revoked|replaced|legacy|formerly|deprecated|was T1562|v18|v19/i.test(JSON.stringify(p))).toBeFalse()
      }
    }
    expect(pbqTotal).toBe(168)
  })
})
