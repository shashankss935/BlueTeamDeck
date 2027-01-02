// ============================================================
// Academy 95% Enterprise Upgrade Regression Suite:
//   - 86 executable, server-graded labs (SOC-301 deepest at 14)
//   - 21 realistic noisy datasets (evtx/memory/eml/ad/misp/opencti/pipeline)
//   - 19 VM files + real Unix pipes (|) in runShell
//   - Executable Sigma -> SPL / KQL transpiler
//   - Upgraded YARA v2 (hex wildcards ??, filesize, uint16 PE, N of ($p*))
//   - 4-stage capstones + brief-echo & speed-anomaly anti-cheating
//   - PR #24 fixes: sitemap, robots, manifest, layout, health trim,
//     requireSignal fail-closed Guide gate, Identity Vault placement
// ============================================================

import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { ACADEMY_CAPSTONES, ACADEMY_LABS, LAB_TOTALS, SYLLABUS } from '../src/lib/soc/academy-labs/catalog'
import {
  LAB_DATASETS, VM_FILES, convertSigmaToQuery, runLabTool, runShell, runYara,
} from '../src/lib/soc/academy-labs/engine'
import { capstoneIntegrity, gradeCapstone, gradeLab, labHints } from '../src/lib/soc/academy-labs/server'
import { serverGuideGate } from '../src/lib/soc/server-guide-gate'

describe('Academy 86 labs & 21 enterprise datasets', () => {
  test('86 unique labs across all 7 courses, SOC-301 deepest at 14, all starters execute, all graded server-side', () => {
    expect(ACADEMY_LABS.length).toBe(86)
    expect(LAB_TOTALS.labs).toBe(86)
    expect(new Set(ACADEMY_LABS.map((l) => l.id)).size).toBe(86)
    const soc301 = ACADEMY_LABS.filter((l) => l.course.includes('Level 3'))
    expect(soc301.length).toBe(14)
    const byCourse = new Set(ACADEMY_LABS.map((l) => l.course))
    expect(byCourse.size).toBe(7)
    for (const c of byCourse) {
      expect(ACADEMY_LABS.filter((l) => l.course === c).length).toBeGreaterThanOrEqual(11)
    }
    for (const lab of ACADEMY_LABS) {
      expect(LAB_DATASETS[lab.datasetId]).toBeTruthy()
      const hints = labHints(lab.id)
      expect(hints && hints.length >= 2).toBe(true)
      const r = runLabTool(lab.tool, lab.starter, lab.datasetId)
      expect(r.ok).toBe(true)
      expect(r.rows.length).toBeGreaterThan(0)
      const g = gradeLab(lab.id, lab.starter, 'initial probe')
      expect(g.ok).toBe(true)
      expect(g.checks.length).toBeGreaterThanOrEqual(3)
    }
  })

  test('21 noisy datasets and 19 VM files with zero verdict= spoilers', () => {
    expect(Object.keys(LAB_DATASETS).length).toBe(21)
    for (const ds of ['evtx', 'memory', 'eml', 'ad', 'misp', 'opencti', 'pipeline']) {
      expect(LAB_DATASETS[ds].rows.length).toBeGreaterThanOrEqual(12)
      expect(JSON.stringify(LAB_DATASETS[ds].rows).toLowerCase()).not.toContain('verdict=')
    }
    expect(VM_FILES.length).toBe(19)
    for (const p of [
      '/cases/security.evtx.jsonl', '/cases/memdump.vol.txt', '/cases/phish.eml',
      '/cases/ad_audit.log', '/cases/misp_feed.json', '/cases/opencti_bundle.stix.json',
      '/cases/pipeline_ci.log', '/cases/capture.pcap.txt',
    ]) {
      expect(VM_FILES.some((f) => f.path === p)).toBe(true)
    }
  })
})

describe('Upgraded executable tool engines', () => {
  test('Sigma -> SPL and KQL transpiler produces valid dialect queries with filters', () => {
    const rule = [
      'title: PowerShell Outside Build',
      'logsource:',
      '    product: windows',
      '    category: process_creation',
      'detection:',
      '    selection:',
      "        Image|endswith: '\\powershell.exe'",
      "        CommandLine|contains: '-enc'",
      '    filter:',
      "        CommandLine|contains: 'build.ps1'",
      '    condition: selection and not filter',
      'level: high',
    ].join('\n')
    const spl = convertSigmaToQuery(rule, 'spl')
    expect(spl.ok).toBe(true)
    if (spl.ok) {
      expect(spl.query).toContain('NOT (')
      expect(spl.query).toContain('powershell.exe')
      expect(spl.query).toContain('build.ps1')
    }
    const kql = convertSigmaToQuery(rule, 'kql')
    expect(kql.ok).toBe(true)
    if (kql.ok) {
      expect(kql.query).toContain('DeviceProcessEvents')
      // Image (child) maps to FolderPath; InitiatingProcessFolderPath
      // is the PARENT and must not appear for an Image-only rule.
      expect(kql.query).toContain('FolderPath endswith')
      expect(kql.query).not.toContain('InitiatingProcessFolderPath')
      expect(kql.query).toContain('ProcessCommandLine contains')
      expect(kql.query).toContain('and not (')
    }
  })

  test('YARA v2 supports hex wildcards ??, filesize guard, and N of ($prefix*)', () => {
    const ds = {
      id: 't', label: 't', table: 't',
      rows: [
        { name: 'evil.exe', size: 1200, content: 'MZ\x90\x00ABCD_SYSTEM($_REQUEST' },
        { name: 'big.exe', size: 900000, content: 'MZ\x90\x00ABCD_SYSTEM($_REQUEST' },
        { name: 'doc.txt', size: 300, content: 'plain release notes' },
      ],
    }
    const peWild = runYara(
      'rule PeWild {\n  strings:\n    $h = { 4D 5A ?? 00 }\n    $s1 = "SYSTEM(" nocase\n    $s2 = "$_REQUEST" nocase\n  condition:\n    uint16(0) == 0x5A4D and $h and 2 of ($s*) and filesize < 50000\n}',
      ds,
    )
    expect(peWild.ok).toBe(true)
    expect(peWild.rows.map((r) => r.file)).toEqual(['evil.exe'])
  })

  test('runShell executes Unix pipes (|), grep -ivc, sort, uniq -c, cut, and base64', () => {
    const s0 = { cwd: '/home/analyst', history: [] }
    expect(runShell('grep failure /cases/auth.log | wc -l', s0).output.trim()).toBe('3')
    expect(runShell('grep -c 0x17 /cases/ad_audit.log', s0).output.trim()).toBe('6')
    expect(runShell('echo SGVsbG8= | base64 -d', s0).output.trim()).toBe('Hello')
    expect(runShell('grep TXT /cases/capture.pcap.txt | cut -d" " -f1 | sort | uniq -c', s0).output).toContain('frame=2')
  })
})

describe('Multi-stage capstones & anti-cheating', () => {
  test('all 7 capstones carry 4 structured stages and syllabus sums to 100%', () => {
    expect(ACADEMY_CAPSTONES.length).toBe(7)
    for (const c of ACADEMY_CAPSTONES) {
      expect(c.stages?.length).toBe(4)
      expect(c.certGate).toBe(true)
    }
    for (const s of SYLLABUS) {
      expect(s.lessonWeight + s.labWeight + s.capstoneWeight + s.examWeight).toBe(100)
    }
  })

  test('capstoneIntegrity flags brief echo and speed anomalies', () => {
    const cap = ACADEMY_CAPSTONES[0]
    const echoed = Array(10).fill(cap.brief).join(' ')
    const res = capstoneIntegrity(echoed, { summary: [['svc.backup']] }, {
      briefText: cap.brief, elapsedSec: 20, certGate: true,
    })
    expect(res.briefOverlap).toBeGreaterThanOrEqual(0.65)
    expect(res.tooFast).toBe(true)
    expect(res.stuffing).toBe(true)
    const graded = gradeCapstone(cap.id, echoed, { certGate: true, elapsedSec: 20, withinWindow: true })
    expect(graded.passed).toBe(false)
    expect(graded.score).toBeLessThanOrEqual(49)
  })
})

describe('PR #24 audit parity & Identity Vault isolation', () => {
  test('sitemap, robots, manifest, layout, auth-wall, README, and Identity Vault naming are clean', () => {
    const sitemap = readFileSync('src/app/sitemap.ts', 'utf8')
    expect(sitemap).toContain('/verify')
    expect(sitemap).not.toContain('/login')
    const robots = readFileSync('public/robots.txt', 'utf8')
    expect(robots).toContain('Disallow: /api/')
    expect(robots).toContain('Disallow: /login')
    expect(robots).toContain('Disallow: /signup')
    expect(robots).toContain('Sitemap: https://blueteamdeck.vercel.app/sitemap.xml')
    expect(readFileSync('public/manifest.webmanifest', 'utf8')).toContain('1,247 alert templates')
    expect(readFileSync('src/app/layout.tsx', 'utf8')).toContain('1,247 alert templates')
    expect(readFileSync('src/components/soc/auth-wall.tsx', 'utf8')).not.toContain('743 templates')
    expect(readFileSync('src/components/soc/auth-wall.tsx', 'utf8')).toContain('1,247 templates')
    expect(readFileSync('README.md', 'utf8')).not.toContain('and sidebar')
    expect(readFileSync('src/components/soc/entra-investigation-panel.tsx', 'utf8')).not.toContain('`entra-')
    expect(readFileSync('src/components/soc/entra-investigation-blades.tsx', 'utf8')).not.toContain('entra.microsoft.com')
    expect(readFileSync('src/components/soc/entra-investigation-hunt.tsx', 'utf8')).not.toContain('entra-kql-results.csv')
  })

  test('serverGuideGate requireSignal fails closed on missing/unknown signal', async () => {
    const v = await serverGuideGate({ clientMode: undefined, actor: null, requireSignal: true })
    expect(v.off).toBe(true)
    expect(v.reason).toBe('missing-signal')
    const vOk = await serverGuideGate({ clientMode: 'guided', actor: null, requireSignal: true })
    expect(vOk.off).toBe(false)
  })
})
