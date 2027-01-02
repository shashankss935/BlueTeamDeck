import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { ACADEMY_CAPSTONES, ACADEMY_LABS, LAB_TOTALS, SYLLABUS } from '../src/lib/soc/academy-labs/catalog'
import {
  LAB_DATASETS, runKql, runLabTool, runShell, runSigma, runSpl, runTshark, runYara, sha256Hex,
} from '../src/lib/soc/academy-labs/engine'
import { gradeCapstone, gradeLab, labHints, LAB_GRADING } from '../src/lib/soc/academy-labs/server'

describe('Academy Labs catalog', () => {
  test('every tool family is covered with graded labs', () => {
    const tools = new Set(ACADEMY_LABS.map((l) => l.tool))
    for (const t of ['terminal', 'spl', 'kql', 'pcap', 'sigma', 'yara', 'dfir']) expect(tools.has(t as never)).toBe(true)
    expect(ACADEMY_LABS.length).toBeGreaterThanOrEqual(12)
    for (const lab of ACADEMY_LABS) {
      expect(LAB_DATASETS[lab.datasetId]).toBeTruthy()
      expect(LAB_GRADING[lab.id]).toBeTruthy()
      expect(labHints(lab.id)?.length).toBe(3)
      const weights = LAB_GRADING[lab.id].checks.reduce((s, c) => s + c.weight, 0)
      expect(weights).toBe(100)
    }
  })

  test('one capstone per course, rubric weights sum to 100', () => {
    expect(ACADEMY_CAPSTONES.length).toBe(7)
    expect(new Set(ACADEMY_CAPSTONES.map((c) => c.course)).size).toBe(7)
    for (const cap of ACADEMY_CAPSTONES) {
      expect(cap.rubric.reduce((s, r) => s + r.weight, 0)).toBe(100)
      expect(cap.passMark).toBe(70)
    }
  })

  test('syllabus weights sum to 100 with lab hours and cert mapping', () => {
    expect(SYLLABUS.length).toBe(7)
    for (const row of SYLLABUS) {
      expect(row.lessonWeight + row.labWeight + row.capstoneWeight + row.examWeight).toBe(100)
      expect(row.labHours).toBeGreaterThan(0)
      expect(row.certMapping.length).toBeGreaterThan(0)
      expect(row.certMapping.join(' ')).toContain('aligned practice')
    }
    expect(LAB_TOTALS.labs).toBe(ACADEMY_LABS.length)
  })

  test('hints and checks never ship in client files', () => {
    const client = [
      readFileSync('src/components/soc/academy/labs-panel.tsx', 'utf8'),
      readFileSync('src/lib/soc/academy-labs/catalog.ts', 'utf8'),
      readFileSync('src/lib/soc/academy-labs/engine.ts', 'utf8'),
    ].join('\n')
    expect(client).not.toContain('LAB_GRADING')
    expect(client).not.toContain('CAPSTONE_EVIDENCE')
    expect(client).not.toContain('academy-labs/server')
    // names-only: no module-number labels in the new UI
    expect(readFileSync('src/components/soc/academy/labs-panel.tsx', 'utf8')).not.toMatch(/Module \d/)
  })
})

describe('lab engines really execute', () => {
  test('SPL filters, stats and sort find the spray', () => {
    const r = runSpl('index=auth action=failure | stats count by user | sort -count', LAB_DATASETS.auth)
    expect(r.ok).toBe(true)
    expect(r.rows[0]).toEqual({ user: 'svc.backup', count: 17 })
    expect(runSpl('index=nope', LAB_DATASETS.auth).ok).toBe(false)
    expect(runSpl('index=proxy method=POST bytes_out>100000', LAB_DATASETS.proxy).rows.length).toBe(9)
  })

  test('KQL where/summarize/project find impossible travel', () => {
    const r = runKql('SigninLogs | where RiskLevelDuringSignIn == "high" and ResultType == 0 | project UserPrincipalName, Location', LAB_DATASETS.signin)
    expect(r.ok).toBe(true)
    expect(r.rows.length).toBe(2)
    expect(r.rows[0].Location).toBe('BR')
    const s = runKql('DeviceProcessEvents | where FolderPath contains "powershell" and InitiatingProcessFolderPath contains "WINWORD"', LAB_DATASETS.process)
    expect(s.rows.length).toBe(1)
    expect(runKql('WrongTable | take 1', LAB_DATASETS.signin).ok).toBe(false)
  })

  test('tshark display filters isolate tunnel and POST', () => {
    const dns = runTshark('dns.qry.name contains "tunnel" && frame.len > 500', LAB_DATASETS.packets)
    expect(dns.rows.length).toBe(10)
    const post = runTshark('http.request.method == "POST"', LAB_DATASETS.packets)
    expect(post.rows.length).toBe(5)
    expect(runTshark('dns.qry.name contains', LAB_DATASETS.packets).ok).toBe(false)
  })

  test('Sigma matches evil and spares benign', () => {
    const lab = ACADEMY_LABS.find((l) => l.id === 'sigma-encoded-powershell')!
    const r = runSigma(lab.starter, LAB_DATASETS.process)
    expect(r.ok).toBe(true)
    expect(r.rows.length).toBe(1)
    expect(String(r.rows[0].DeviceName)).toBe('WS-FIN-014')
    expect(runSigma('title: x', LAB_DATASETS.process).ok).toBe(false)
  })

  test('YARA matches webshell only, hex and conditions work', () => {
    const lab = ACADEMY_LABS.find((l) => l.id === 'yara-webshell')!
    const r = runYara(lab.starter, LAB_DATASETS.files)
    expect(r.rows.map((x) => x.file)).toEqual(['shell.php'])
    const hex = runYara('rule Mz { strings: $a = { 4d 5a } condition: $a }', LAB_DATASETS.files)
    expect(hex.rows.length).toBe(2)
  })

  test('shell navigates, greps and hashes honestly', () => {
    let state = { cwd: '/home/analyst', history: [] as string[] }
    let r = runShell('ls /cases', state); state = r.state
    expect(r.output).toContain('auth.log')
    r = runShell('grep failure /cases/auth.log', state); state = r.state
    expect(r.output).toContain('svc.backup')
    r = runShell('cd /cases/artifacts', state); state = r.state
    expect(state.cwd).toBe('/cases/artifacts')
    r = runShell('sha256sum /cases/iocs.txt', state)
    expect(r.output).toMatch(/^[0-9a-f]{64} /)
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(runShell('rm -rf /', state).output).toContain('command not found')
  })
})

describe('server grading', () => {
  test('a correct SPL submission passes, an empty one fails', () => {
    const good = gradeLab('spl-password-spray',
      'index=auth action=failure | stats count by user | sort -count',
      'svc.backup was sprayed from 203.0.113.77 via the VPN with 17 repeated failures — a password spray, not user error.')
    expect(good.score).toBe(100)
    expect(good.passed).toBe(true)
    const bad = gradeLab('spl-password-spray', 'index=auth', 'nothing found')
    expect(bad.passed).toBe(false)
    expect(bad.feedbackSource).toBe('deterministic')
  })

  test('every lab starter at least executes', () => {
    for (const lab of ACADEMY_LABS) {
      const run = runLabTool(lab.tool, lab.starter, lab.datasetId)
      expect(run.ok).toBe(true)
    }
  })

  test('capstone rubric gives partial credit and enforces report length', () => {
    const short = gradeCapstone('capstone-l1-shift', 'svc.backup 203.0.113.77 invoice.docm severity escalate')
    expect(short.score).toBe(0)
    const report = [
      'Executive summary: high severity, escalate to the shift lead with this handover.',
      'Evidence: svc.backup took 17 failures (4625) from 203.0.113.77 overnight and one success;',
      'a.rahman opened invoice.docm from WINWORD which spawned encoded PowerShell.',
      'Classification: the spray and document chain are a true positive / malicious;',
      'the morning logons are a false positive, benign noise.',
      'Escalation: disable and reset svc.backup, isolate WS-FIN-014, block 203.0.113.77, escalate to Level 2.',
      'Handover: open questions and next checks listed, timeline with times for the overnight window.',
      'We preserved the auth log, process tree and browser download evidence, noted the exact hosts,',
      'users, timestamps and counts for every claim, and separated what we observed from what we inferred',
      'so the next analyst can reproduce each step, challenge each conclusion, and continue the hunt',
      'across the estate without repeating work or losing context during the shift change this morning.',
      'The finance user confirmed the invoice arrived by email, the endpoint team captured a memory image,',
      'and the network team retained proxy and DNS logs so scope can be proven rather than assumed later.',
    ].join(' ')
    const graded = gradeCapstone('capstone-l1-shift', report)
    expect(graded.score).toBeGreaterThanOrEqual(70)
    expect(graded.passed).toBe(true)
  })

  test('route enforces guide-off zero hints and zero AI', () => {
    const route = readFileSync('src/app/api/soc/academy/labs/route.ts', 'utf8')
    expect(route).toContain('serverGuideGate')
    expect(route).toContain("if (gate.off) return NextResponse.json(guideOffResponse")
    expect(route).toContain('body.aiFeedback === true && !gate.off')
    expect(route).toContain('checkAndConsumeAiBudget')
    const server = readFileSync('src/lib/soc/academy-labs/server.ts', 'utf8')
    expect(server).toContain('aiChatDetailed')
    expect(server).toContain('deterministicFeedback')
  })

  test('visible Academy entry exists', () => {
    const view = readFileSync('src/components/soc/academy-view.tsx', 'utf8')
    expect(view).toContain("label: 'Labs & Capstones'")
    expect(view).toContain('<AcademyLabsPanel />')
  })
})
