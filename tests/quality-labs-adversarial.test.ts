// ============================================================
// Labs quality P0 regression suite (2027-01-02 counts-quality
// audit §3): CSP-safe Sigma/YARA Run, result-table columns,
// panel crash guard, and grading gates that stop starter-only,
// brief-copy and broad-query submissions from passing — while
// reference-style submissions still pass.
// ============================================================

import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { ACADEMY_LABS, labById } from '../src/lib/soc/academy-labs/catalog'
import {
  LAB_DATASETS, evaluateBooleanExpression, runLabTool, runSigma, runYara,
} from '../src/lib/soc/academy-labs/engine'
import { gradeLab, matchesNeedle } from '../src/lib/soc/academy-labs/server'

describe('CSP-safe Sigma/YARA evaluation (no eval under strict CSP)', () => {
  test('engine contains no Function constructor or eval call', () => {
    const engine = readFileSync('src/lib/soc/academy-labs/engine.ts', 'utf8')
    expect(engine).not.toMatch(/\bFunction\s*\(/)
    expect(engine).not.toMatch(/\beval\s*\(/)
    const proxy = readFileSync('src/proxy.ts', 'utf8')
    expect(proxy).not.toContain("script-src 'unsafe-eval'")
  })

  test('boolean evaluator honours precedence, not, parens and comparisons', () => {
    expect(evaluateBooleanExpression('true and not false')).toBe(true)
    expect(evaluateBooleanExpression('true or false and false')).toBe(true)
    expect(evaluateBooleanExpression('(true or false) and false')).toBe(false)
    expect(evaluateBooleanExpression('!true || 184320 < 500000')).toBe(true)
    expect(evaluateBooleanExpression('92160 >= 500000')).toBe(false)
    expect(evaluateBooleanExpression('3 == 3 and 4 != 5')).toBe(true)
    expect(() => evaluateBooleanExpression('true and')).toThrow()
    expect(() => evaluateBooleanExpression('true; process.exit()')).toThrow()
  })

  test('every Sigma and YARA starter runs and matches in the browser engine', () => {
    const ruleLabs = ACADEMY_LABS.filter((l) => l.tool === 'sigma' || l.tool === 'yara')
    expect(ruleLabs.length).toBeGreaterThanOrEqual(13)
    for (const lab of ruleLabs) {
      const run = runLabTool(lab.tool, lab.starter, lab.datasetId)
      expect(run.ok).toBe(true)
      expect(run.rows.length).toBeGreaterThan(0)
    }
  })

  test('Sigma selection/filter/quantifier conditions still behave', () => {
    const filtered = runSigma([
      'title: PowerShell Outside Build',
      'detection:',
      '    selection:',
      "        Image|endswith: '\\powershell.exe'",
      '    filter:',
      "        CommandLine|contains: 'build.ps1'",
      '    condition: selection and not filter',
    ].join('\n'), LAB_DATASETS.process)
    expect(filtered.ok).toBe(true)
    expect(filtered.rows.length).toBe(2)
    expect(JSON.stringify(filtered.rows)).not.toContain('build.ps1')

    const quantified = runSigma([
      'title: LOLBin Either',
      'detection:',
      '    sel_ps:',
      "        Image|endswith: '\\powershell.exe'",
      "        CommandLine|contains: '-enc'",
      '    sel_cert:',
      "        Image|endswith: '\\certutil.exe'",
      '    condition: 1 of sel_*',
    ].join('\n'), LAB_DATASETS.process)
    expect(quantified.rows.length).toBe(2)

    const malformed = runSigma([
      'title: Broken',
      'detection:',
      '    selection:',
      "        Image|endswith: '\\powershell.exe'",
      '    condition: selection and',
    ].join('\n'), LAB_DATASETS.process)
    expect(malformed.ok).toBe(true)
    expect(malformed.rows.length).toBe(0)
  })

  test('YARA quantifiers, uint16 and filesize still behave; bad condition errors, never throws', () => {
    const rule = runYara([
      'rule LoaderCheck {',
      '  strings:',
      '    $a = "virtualalloc" nocase',
      '    $b = "payload.bin" nocase',
      '  condition:',
      '    uint16(0) == 0x5A4D and all of them and filesize < 500000',
      '}',
    ].join('\n'), LAB_DATASETS.files)
    expect(rule.ok).toBe(true)
    expect(rule.rows.map((r) => r.file)).toEqual(['loader.bin'])

    const bad = runYara(
      'rule Broken { strings: $a = "MZ" condition: $a and ( }',
      LAB_DATASETS.files,
    )
    expect(bad.ok).toBe(false)
    expect(bad.error).toContain('Unsupported YARA condition')
  })
})

describe('labs panel: all columns, decisive first, crash guard', () => {
  const panel = readFileSync('src/components/soc/academy/labs-panel.tsx', 'utf8')

  test('result table does not truncate columns', () => {
    expect(panel).not.toContain('run.columns.slice(0, 6)')
    expect(panel).not.toContain('run.columns.slice(0, 10)')
    expect(panel).toContain('orderedColumns')
    expect(panel).toContain('all shown, decisive first')
    expect(panel).toContain('Show all columns')
  })

  test('grade block guards non-OK / missing checks instead of mapping undefined', () => {
    expect(panel).toContain('Array.isArray(grade?.checks)')
    expect(panel).toContain('if (!grade?.ok)')
    expect(panel).toContain('Grading did not complete')
    expect(panel).not.toContain('grade.checks.map')
  })
})

describe('grading gates: gaming submissions fail', () => {
  test('empty submission fails every lab', () => {
    for (const lab of ACADEMY_LABS) {
      const g = gradeLab(lab.id, '', '')
      expect(g.passed).toBe(false)
      expect(g.score).toBeLessThan(70)
    }
  })

  test('starter with blank findings fails every lab (findings gate)', () => {
    for (const lab of ACADEMY_LABS) {
      const g = gradeLab(lab.id, lab.starter, '')
      expect(g.passed).toBe(false)
      expect(g.score).toBeLessThanOrEqual(59)
      expect(g.gates?.join(' ')).toContain('findings gate')
    }
  })

  test('starter with findings copied from the brief fails every lab (brief-copy cap)', () => {
    for (const lab of ACADEMY_LABS) {
      const g = gradeLab(lab.id, lab.starter, lab.brief)
      expect(g.passed).toBe(false)
      expect(g.score).toBeLessThanOrEqual(49)
      expect(g.gates?.join(' ')).toContain('brief-copy cap')
    }
  })

  test('broad whole-dataset queries fail the precision gate even with good findings', () => {
    const spl = gradeLab('spl-password-spray', 'index=auth',
      'svc.backup was sprayed from 203.0.113.77 via the VPN with 17 repeated failures — a password spray, not user error.')
    expect(spl.passed).toBe(false)
    expect(spl.score).toBeLessThanOrEqual(59)
    expect(spl.gates?.join(' ')).toContain('precision gate')

    const kql = gradeLab('kql-impossible-travel', 'SigninLogs',
      'm.petrova signed in from Brazil at 203.0.113.201 with high risk, so revoke sessions, reset the password and require MFA.')
    expect(kql.passed).toBe(false)
    expect(kql.gates?.join(' ')).toContain('precision gate')

    const pcap = gradeLab('pcap-dns-tunnel', 'frame.len > 0',
      '10.20.4.31 sent encoded long subdomain queries to tunnel.example.net, which indicates DNS exfiltration rather than browsing.')
    expect(pcap.passed).toBe(false)
    expect(pcap.gates?.join(' ')).toContain('precision gate')
  })

  test('broad Sigma/YARA rules that match (nearly) everything fail the precision gate', () => {
    const sigma = gradeLab('sigma-encoded-powershell', [
      'title: Any Executable',
      'detection:',
      '    selection:',
      "        Image|contains: '.exe'",
      '    condition: selection',
    ].join('\n'),
    'The rule matched WS-FIN-014 and needs a parent-based filter as tuning to cut false positives on benign hosts.')
    expect(sigma.passed).toBe(false)
    expect(sigma.gates?.join(' ')).toContain('precision gate')

    const yara = gradeLab('yara-webshell', [
      'rule AnyFile {',
      '  strings:',
      '    $a = "e" nocase',
      '  condition:',
      '    any of them',
      '}',
    ].join('\n'),
    'shell.php matched, so collect the web root access logs and preserve the file before hunting other hosts.')
    expect(yara.passed).toBe(false)
    expect(yara.gates?.join(' ')).toContain('precision gate')
  })

  test('short needles no longer match inside unrelated words or numbers', () => {
    expect(matchesNeedle('the branch office reported 16 events', 'br')).toBe(false)
    expect(matchesNeedle('signed in from br at noon', 'br')).toBe(true)
    expect(matchesNeedle('head 100 rows', '10')).toBe(false)
    expect(matchesNeedle('eventid=10 grantedaccess', '10')).toBe(true)
    expect(matchesNeedle('obfuscated payload', 'obfuscat')).toBe(true)
  })
})

describe('grading gates: reference-style submissions still pass', () => {
  test('SPL / email / cloud reference submissions pass uncapped', () => {
    const spl = gradeLab('spl-password-spray',
      'index=auth action=failure | stats count by user | sort -count',
      'svc.backup was sprayed from 203.0.113.77 via the VPN with 17 repeated failures — a password spray, not user error.')
    expect(spl.score).toBe(100)
    expect(spl.passed).toBe(true)
    expect(spl.gates).toBeUndefined()

    const email = gradeLab('spl-email-campaign',
      'index=email sender_domain=payroll-verify.example | stats count by action | sort -count',
      'payroll-verify.example campaign: a.rahman clicked, so reset and revoke sessions and purge the mail.')
    expect(email.passed).toBe(true)

    const cloud = gradeLab('kql-cloud-role',
      'AzureActivity | where OperationName contains "roleAssignments" | project TimeGenerated, Caller, OperationName, IpAddress, Status',
      'cloud.admin@example.com granted a role from 203.0.113.201; remove the assignment, revoke sessions and review grants.')
    expect(cloud.passed).toBe(true)
  })

  test('Sigma, YARA, terminal and enterprise reference submissions pass', () => {
    const sigmaLab = labById('sigma-encoded-powershell')!
    const sigma = gradeLab(sigmaLab.id, sigmaLab.starter,
      'The rule matched WS-FIN-014 where WINWORD spawned PowerShell with -enc, while build.ps1 and Get-Service were spared; add a parent-based filter as tuning for false positives.')
    expect(sigma.passed).toBe(true)

    const yaraLab = labById('yara-webshell')!
    const yara = gradeLab(yaraLab.id, yaraLab.starter,
      'shell.php matched both the system and request strings, so collect the web root access logs and preserve the file before hunting other hosts.')
    expect(yara.passed).toBe(true)

    const terminalLab = labById('terminal-log-triage')!
    const terminal = gradeLab(terminalLab.id, terminalLab.starter,
      'svc.backup was targeted from 203.0.113.77 and one attempt eventually succeeded, so disable the account and reset its password now.')
    expect(terminal.passed).toBe(true)

    const volLab = labById('vol-malfind-rwx')!
    const vol = gradeLab(volLab.id, volLab.starter,
      'PIDs 6201 and 6390 show unbacked MZ shellcode in RWX regions, so dump both processes and hunt for the parent chain next.')
    expect(vol.passed).toBe(true)
  })
})
