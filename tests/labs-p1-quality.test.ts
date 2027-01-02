// ============================================================
// Labs P1 + report-templates regression suite (2027-01-02
// counts-quality audit §3 P1 + realism list):
// capstone stage alignment + too-fast gate, draft autosave,
// pack variants/partial/attempt limits, Sigma YAML indent +
// transpiler mapping, KQL real tables + case-sensitive ==,
// SPL beyond stats, YARA wide semantics, spoiler removal,
// schema explorer Guide-OFF safety, lazy labs panel,
// aria-live/touch targets, report templates Guide-OFF.
// ============================================================

import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { ACADEMY_CAPSTONES, ACADEMY_LABS } from '../src/lib/soc/academy-labs/catalog'
import {
  LAB_DATASETS, VM_FILES, convertSigmaToQuery, runKql, runLabTool, runSigma, runSpl, runYara,
} from '../src/lib/soc/academy-labs/engine'
import { gradeCapstone, gradeLab } from '../src/lib/soc/academy-labs/server'
import {
  consumePackAttempt, gradeArtifactPack, resetPackAttempts,
} from '../src/lib/soc/academy-artifact-packs-server'
import { buildReportSkeleton } from '../src/lib/soc/report-templates'

const panel = readFileSync('src/components/soc/academy/labs-panel.tsx', 'utf8')

describe('capstone stages aligned with scored evidence + too-fast gate', () => {
  test('stage topics earn rubric credit (JA4, MISP warninglist, ADCS, connector lag)', () => {
    const net = gradeCapstone('capstone-networking', [
      'Capture analysis: the workstation 10.20.4.31 resolved ordinary names through the internal resolver during the morning, which gives a clean baseline for comparison.',
      'Against that baseline, DNS TXT queries carrying hex-encoded subdomains to tunnel.example.net stand out because each frame.len is roughly ten times a normal lookup.',
      'The encoded subdomain labels change on every query, so the pattern indicates data being carried inside the name itself rather than ordinary resolution.',
      'Separately, cleartext HTTP POST traffic to 198.51.100.77 left the same host in large frames, and plain http means anyone on path could read the payload.',
      'The curl user agent and the JA4 SNI fingerprint both differ from the managed browser baseline, which strengthens the scripted-exfiltration reading.',
      'Correlation is therefore strong: 10.20.4.31 sent both channels inside the same window, and Sysmon 3 socket evidence ties the pid to the external destination.',
      'Volume estimation from frame sizes suggests a meaningful document set rather than a heartbeat, although the exact content remains unknown without the payload.',
      'Controls should block direct resolver egress, force DNS through the approved resolver, and enforce the proxy firewall for all web traffic.',
      'Alerting needs a threshold on TXT volume and subdomain length, plus a JA4 hunt across the fleet for the same fingerprint.',
      'Residual risk stays open until the host is isolated and the same destination is searched across every other endpoint in the estate.',
    ].join(' '))
    expect(net.score).toBeGreaterThanOrEqual(70)
    expect(net.passed).toBe(true)
    expect(net.checks.every((c) => c.label.includes('evidence groups covered'))).toBe(true)

    const cti = gradeCapstone('capstone-cti', [
      'Executive summary: a finance-themed invoice lure delivered the first stage, and the observed chain is consistent across mail, endpoint and network evidence because each source shows the same sequence.',
      'The document spawned PowerShell, persistence followed through a user-writable path, and DNS tunnel exfiltration carried data out over several hours because the resolver was never restricted.',
      'Those behaviours map to ATT&CK techniques for phishing attachment, PowerShell execution, persistence and exfiltration, therefore detection should key on the technique rather than the hash.',
      'The OpenCTI STIX intrusion-set graph links the same techniques, which helps detection engineers prioritise the behaviours hardest for the actor to change after each campaign.',
      'Indicator 198.51.100.77 carries high confidence from internal observation and needs an expiry, because infrastructure rotates and stale blocks create noise.',
      'MISP warninglist and decay checks separate that indicator from public resolvers, private addresses and empty hashes that must never be blocked.',
      'Revoked rumor attribution was excluded from the profile, since unverified reporting cannot support a leadership briefing or a blocking decision.',
      'Observation is separated from inference throughout: the diamond model records adversary, capability, infrastructure and victim without claiming a named actor.',
      'Attribution therefore remains unknown, and the report states plainly what evidence would be required before that assessment could change.',
      'Collection requirements focus on the missing payload, other recipients of the lure, and TLP dissemination rules, because sharing indicators safely is an action with real risk.',
    ].join(' '))
    expect(cti.passed).toBe(true)
  })

  test('too-fast cert paste is gated below pass, not just flagged', () => {
    const sentences = [
      'Executive summary: severity is high and the shift lead should escalate because svc.backup was sprayed from 203.0.113.77 overnight.',
      'Authentication evidence shows repeated 4625 failures followed by one 4624 type 10 success, so the spray eventually worked.',
      'The finance workstation opened invoice.docm and WINWORD spawned a shell, which makes that chain a true positive rather than noise.',
      'Morning logons from known users on managed hosts are benign normal logon activity and should be closed as false positive noise.',
      'DMARC and reply-to header checks show the payroll lure was spoofed, which supports purging the message from every mailbox.',
      'Containment within L1 authority means requesting disable and reset password actions, isolate and block steps, and an evidence packet for level 2.',
      'Escalate to level 2 now, because credential access and persistence questions exceed first-line authority on this shift.',
      'Handover notes list open questions about other recipients, the next checks for the incoming analyst, and the overnight timeline in UTC.',
      'Scope searches should cover the same source address across the VPN gateway and every finance host before the incident is closed.',
      'The account owner must confirm whether the successful logon was expected, and that answer changes the severity call materially.',
      'Proxy records for the finance host need review next, since document execution often precedes download or exfiltration activity.',
      'Until those searches finish, the honest status is contained but not eradicated, with residual risk carried by the service account.',
    ]
    const extra = [
      'A second search of the mail gateway found 6 recipients in total, and only 2 clicked, which bounds the immediate exposure.',
      'Endpoint telemetry shows the document process tree clearly, therefore isolation can target one host instead of the whole finance subnet.',
      'The service account has no interactive logon history, so a type 10 success is inconsistent with its baseline behaviour.',
      'Password reset alone is insufficient because active sessions may survive, hence revocation must happen in the same action.',
      'Detection tuning should alert on failure bursts followed by success from one source, with a threshold reviewed after 30 days.',
      'The incident record needs the exact timestamps, hostnames and account names so the next analyst can repeat every search.',
    ]
    const report = [...sentences, ...extra].join(' ')
    const fast = gradeCapstone('capstone-l1-shift', report, { certGate: true, elapsedSec: 30, withinWindow: true })
    expect(fast.integrity?.tooFast).toBe(true)
    expect(fast.passed).toBe(false)
    expect(fast.score).toBeLessThanOrEqual(49)
    expect(fast.gates?.join(' ')).toContain('too-fast paste gate')
    const human = gradeCapstone('capstone-l1-shift', report, { certGate: true, elapsedSec: 1800, withinWindow: true })
    expect(human.integrity?.tooFast).toBe(false)
    expect(human.score).toBeGreaterThan(fast.score)
  })

  test('every capstone stage keyword family appears in scored evidence or deliverable', () => {
    for (const cap of ACADEMY_CAPSTONES) expect(cap.stages?.length).toBe(4)
    const server = readFileSync('src/lib/soc/academy-labs/server.ts', 'utf8')
    for (const needle of ['ja4', 'warninglist', 'esc1', 'connector', 'malfind', '5136', 'diamond', '4698']) {
      expect(server.toLowerCase()).toContain(needle)
    }
  })
})

describe('draft autosave (per lab/capstone, Guide OFF safe)', () => {
  test('panel autosaves with guide-mode and practice/cert separated keys', () => {
    expect(panel).toContain('btd-academy-draft:')
    expect(panel).toContain("lab:${lab.id}:${guideOff ? 'off' : 'on'}")
    expect(panel).toContain('capstone:${capstone.id}:practice:')
    expect(panel).toContain('capstone:${capstone.id}:cert')
    // practice text is stashed and cert starts blank
    expect(panel).toContain('saveDraft(practiceDraftKey, report)')
    expect(panel).toContain("setReport(loadDraft(`capstone:${capstone.id}:cert`) ?? '')")
    expect(panel).toContain('Draft autosaved')
    const packs = readFileSync('src/components/soc/academy/artifact-packs-panel.tsx', 'utf8')
    expect(packs).toContain('btd-academy-draft:pack:')
    const reportLab = readFileSync('src/components/soc/academy/report-lab-panel.tsx', 'utf8')
    expect(reportLab).toContain('btd-academy-draft:report-lab')
  })
})

describe('pack grading variants, partial credit, attempt limits', () => {
  test('variants earn full credit; close answers partial; short numbers exact only', () => {
    const exact = gradeArtifactPack('pack-ad-attacks', { t1: '43', t2: 'svc-backup2', t3: '2a419c07', t4: 'Administrator', t5: '23' })
    expect(exact.perTask.every((t) => t.correct)).toBe(true) // 0x17 == 23 variant
    const typo = gradeArtifactPack('pack-malware-sample', { t1: 'fin-8841', t2: 'explorer.exee', t3: '60', t4: 'rsrc' })
    expect(typo.perTask.find((t) => t.taskId === 't2')?.partial).toBe(true)
    expect(typo.perTask.find((t) => t.taskId === 't2')?.earned).toBeGreaterThan(0)
    const wrongNumber = gradeArtifactPack('pack-ad-attacks', { t1: '44' })
    expect(wrongNumber.perTask[0].earned).toBe(0)
    const multiword = gradeArtifactPack('pack-cti-products', { t1: 'AMBER', t2: 'LoaderX 2.4', t3: 'victim', t4: 'finance' })
    expect(multiword.perTask.find((t) => t.taskId === 't1')?.correct).toBe(true)
    expect(multiword.perTask.find((t) => t.taskId === 't3')?.partial).toBe(true)
  })

  test('attempt limit withholds debrief then refuses (no unlimited oracle)', () => {
    resetPackAttempts()
    const decisions = Array.from({ length: 7 }, () => consumePackAttempt('actor-1', 'pack-phishing', 1_000_000))
    expect(decisions.slice(0, 3).every((d) => d.allowed && !d.debriefWithheld)).toBe(true)
    expect(decisions.slice(3, 6).every((d) => d.allowed && d.debriefWithheld)).toBe(true)
    expect(decisions[6].allowed).toBe(false)
    expect(decisions[6].retryAfterSec).toBeGreaterThan(0)
    // a different actor/pack is unaffected; window slides after an hour
    expect(consumePackAttempt('actor-2', 'pack-phishing', 1_000_000).allowed).toBe(true)
    expect(consumePackAttempt('actor-1', 'pack-phishing', 1_000_000 + 61 * 60 * 1000).allowed).toBe(true)
    resetPackAttempts()
    const route = readFileSync('src/app/api/soc/academy/labs/route.ts', 'utf8')
    expect(route).toContain('consumePackAttempt')
    expect(route).toContain('debriefWithheld')
    expect(route).toContain('status: 429')
  })
})

describe('Sigma standard YAML + transpiler field mapping', () => {
  const twoSpace = [
    'title: Encoded PowerShell',
    'logsource:',
    '  product: windows',
    '  category: process_creation',
    'detection:',
    '  selection:',
    "    Image|endswith: '\\powershell.exe'",
    "    CommandLine|contains: '-enc'",
    '  filter:',
    "    CommandLine|contains: 'build.ps1'",
    '  condition: selection and not filter',
    'level: high',
  ].join('\n')

  test('2-space, 4-space, inline list and |all all parse and match', () => {
    expect(runSigma(twoSpace, LAB_DATASETS.process).rows.length).toBe(1)
    const fourSpace = twoSpace.replace(/\n  /g, '\n    ').replace(/\n    (Image|CommandLine)/g, '\n        $1')
    expect(runSigma(fourSpace, LAB_DATASETS.process).rows.length).toBe(1)
    const inline = [
      'title: Either LOLBin',
      'detection:',
      '  selection:',
      "    Image|endswith: ['\\certutil.exe', '\\rundll32.exe']",
      '  condition: selection',
    ].join('\n')
    expect(runSigma(inline, LAB_DATASETS.process).rows.length).toBe(2)
    const all = [
      'title: Both Flags',
      'detection:',
      '  selection:',
      "    CommandLine|contains|all: ['-nop', '-enc']",
      '  condition: selection',
    ].join('\n')
    expect(runSigma(all, LAB_DATASETS.process).rows.length).toBe(1)
    const badMod = runSigma(twoSpace.replace('|endswith', '|base64'), LAB_DATASETS.process)
    expect(badMod.ok).toBe(false)
    expect(badMod.error).toContain('Unsupported Sigma modifier')
  })

  test('transpiler maps child/parent correctly and uses real sourcetypes', () => {
    const kql = convertSigmaToQuery(twoSpace, 'kql')
    expect(kql.ok).toBe(true)
    if (kql.ok) {
      expect(kql.query).toContain('FolderPath endswith')
      expect(kql.query).not.toContain('InitiatingProcessFolderPath')
      expect(kql.query).toContain('ProcessCommandLine contains')
    }
    const office = ACADEMY_LABS.find((l) => l.id === 'sigma-office-shell')!
    const officeKql = convertSigmaToQuery(office.starter, 'kql')
    expect(officeKql.ok).toBe(true)
    if (officeKql.ok) {
      expect(officeKql.query).toContain('InitiatingProcessFolderPath contains')
      expect(officeKql.query).toContain('FolderPath endswith')
    }
    const spl = convertSigmaToQuery(twoSpace, 'spl')
    expect(spl.ok).toBe(true)
    if (spl.ok) {
      expect(spl.query).toContain('sourcetype="XmlWinEventLog:Microsoft-Windows-Sysmon/Operational"')
      expect(spl.query).toContain('NOT (')
    }
    const adcs = ACADEMY_LABS.find((l) => l.id === 'det-sigma-adcs-esc1')!
    const adcsSpl = convertSigmaToQuery(adcs.starter, 'spl')
    expect(adcsSpl.ok).toBe(true)
    if (adcsSpl.ok) expect(adcsSpl.query).toContain('sourcetype="WinEventLog:Security"')
    const adcsKql = convertSigmaToQuery(adcs.starter, 'kql')
    expect(adcsKql.ok).toBe(true)
    if (adcsKql.ok) expect(adcsKql.query).toContain('SecurityEvent')
  })
})

describe('KQL real tables + case-sensitive ==', () => {
  test('canonical Sentinel/Defender/custom-log tables; aliases still run', () => {
    expect(LAB_DATASETS.evtx.table).toBe('SecurityEvent')
    expect(LAB_DATASETS.ad.table).toBe('SecurityEvent')
    expect(LAB_DATASETS.eml.table).toBe('EmailEvents')
    expect(LAB_DATASETS.identity.table).toBe('AADUserRiskEvents')
    expect(LAB_DATASETS.memory.table).toBe('MemoryForensics_CL')
    expect(LAB_DATASETS.misp.table).toBe('MispIndicators_CL')
    expect(LAB_DATASETS.opencti.table).toBe('OpenCtiGraph_CL')
    expect(LAB_DATASETS.pipeline.table).toBe('DetectionPipeline_CL')
    expect(runKql('evtx | where EventID == 4104', LAB_DATASETS.evtx).rows.length).toBe(1)
    expect(runKql('SecurityEvent | where EventID == 4104', LAB_DATASETS.evtx).rows.length).toBe(1)
    expect(runKql('signinlogs | take 1', LAB_DATASETS.signin).ok).toBe(false)
  })

  test('== is case-sensitive, =~ and contains are not, *_cs is', () => {
    expect(runKql('SigninLogs | where RiskLevelDuringSignIn == "HIGH"', LAB_DATASETS.signin).rows.length).toBe(0)
    expect(runKql('SigninLogs | where RiskLevelDuringSignIn == "high"', LAB_DATASETS.signin).rows.length).toBe(2)
    expect(runKql('SigninLogs | where RiskLevelDuringSignIn =~ "HIGH"', LAB_DATASETS.signin).rows.length).toBe(2)
    expect(runKql('DeviceProcessEvents | where FolderPath contains "POWERSHELL"', LAB_DATASETS.process).rows.length).toBe(3)
    expect(runKql('DeviceProcessEvents | where FolderPath contains_cs "POWERSHELL"', LAB_DATASETS.process).rows.length).toBe(0)
  })

  test('Defender/Sentinel schema columns are the real ones', () => {
    expect(Object.keys(LAB_DATASETS.process.rows[0])).toContain('FolderPath')
    expect(Object.keys(LAB_DATASETS.process.rows[0])).not.toContain('Image')
    expect(Object.keys(LAB_DATASETS.signin.rows[0])).toContain('RiskLevelDuringSignIn')
    expect(Object.keys(LAB_DATASETS.cloud.rows[0])).toContain('CallerIpAddress')
  })
})

describe('SPL beyond stats', () => {
  test('eval, fields, search, compound where, sum/avg/dc, NOT', () => {
    const evaled = runSpl('index=proxy method=POST | eval kb = bytes_out / 1000 | where kb > 400 AND dest_host="pastebin-mirror.example.net" | table user kb', LAB_DATASETS.proxy)
    expect(evaled.ok).toBe(true)
    expect(evaled.rows.length).toBeGreaterThan(0)
    expect(Number(evaled.rows[0].kb)).toBeGreaterThan(400)
    const agg = runSpl('index=proxy | stats sum(bytes_out) as total, avg(bytes_out) as mean, dc(user) as users by method', LAB_DATASETS.proxy)
    expect(agg.ok).toBe(true)
    expect(agg.rows.some((r) => Number(r.total) > 0 && Number(r.users) >= 1)).toBe(true)
    const not = runSpl('index=auth action=failure NOT user=svc.backup', LAB_DATASETS.auth)
    expect(not.ok).toBe(true)
    expect(not.rows.every((r) => r.user !== 'svc.backup')).toBe(true)
    const searched = runSpl('index=auth | search action=success | fields user host | head 3', LAB_DATASETS.auth)
    expect(searched.rows.length).toBe(3)
    expect(Object.keys(searched.rows[0]).sort()).toEqual(['host', 'user'])
    expect(runSpl('index=proxy | eval x = bytes_out / 0', LAB_DATASETS.proxy).ok).toBe(false)
  })
})

describe('YARA wide semantics', () => {
  const ds = {
    id: 't', label: 't', table: 't',
    rows: [
      { name: 'ascii.exe', size: 100, content: 'MZ....VirtualAlloc....' },
      { name: 'wide.exe', size: 100, content: 'MZ....V\u0000i\u0000r\u0000t\u0000u\u0000a\u0000l\u0000A\u0000l\u0000l\u0000o\u0000c\u0000....' },
    ],
  }
  test('wide matches UTF-16LE only, ascii+wide matches either, nocase folds', () => {
    const wide = runYara('rule W { strings: $a = "VirtualAlloc" wide condition: $a }', ds)
    expect(wide.rows.map((r) => r.file)).toEqual(['wide.exe'])
    const both = runYara('rule B { strings: $a = "virtualalloc" ascii wide nocase condition: $a }', ds)
    expect(both.rows.map((r) => r.file).sort()).toEqual(['ascii.exe', 'wide.exe'])
    const plain = runYara('rule P { strings: $a = "VirtualAlloc" condition: $a }', ds)
    expect(plain.rows.map((r) => r.file)).toEqual(['ascii.exe'])
  })
})

describe('spoiler fields removed', () => {
  test('no anomaly/verdict tags in datasets or VM files', () => {
    const all = JSON.stringify(Object.values(LAB_DATASETS).map((d) => d.rows))
    for (const spoiler of ['masquerade-parent', 'confirmed-c2', 'rwx-beacon', 'reflective-dll', 'process-hollowing', 'external-c2', 'victim-leak', '"anomaly"']) {
      expect(all).not.toContain(spoiler)
    }
    const vm = VM_FILES.map((f) => f.content).join('\n')
    expect(vm).not.toContain('masquerade-parent')
    expect(vm).not.toContain('confirmed-c2')
    // the reworked memory lab still runs and grades on evidence
    const lab = ACADEMY_LABS.find((l) => l.id === 'vol-cmdline-triage')!
    expect(runLabTool(lab.tool, lab.starter, lab.datasetId).rows.length).toBeGreaterThan(0)
    expect(lab.starter).not.toContain('anomaly')
  })
})

describe('schema explorer, lazy panel, aria-live, touch targets', () => {
  test('schema explorer is Guide-OFF safe (no example values)', () => {
    expect(panel).toContain('Schema explorer')
    expect(panel).toContain('guideOff ? null')
    expect(panel).toContain('column names, types and distinct counts only')
  })
  test('labs panel lazy-loaded; aria-live and 44px targets present', () => {
    const view = readFileSync('src/components/soc/academy-view.tsx', 'utf8')
    expect(view).toContain("dynamic(\n  () => import('./academy/labs-panel')")
    expect(view).not.toContain("import { AcademyLabsPanel } from './academy/labs-panel'")
    expect(panel).toContain('aria-live="polite"')
    expect(panel).toContain('min-h-[44px]')
  })
})

describe('report templates merged without losing quality fixes', () => {
  test('Guide OFF skeleton headings only; panel keeps crash guard + columns', () => {
    const off = buildReportSkeleton('soc-incident', true)
    expect(off).toContain('## Executive summary')
    expect(off).not.toContain('Guide prompt')
    expect(off).not.toContain('checklist')
    expect(panel).toContain('REPORT_TEMPLATES')
    expect(panel).toContain('buildReportSkeleton(templateId, guideOff || certMode)')
    expect(panel).toContain('orderedColumns')
    expect(panel).toContain('Array.isArray(grade?.checks)')
    expect(panel).not.toContain('run.columns.slice(0, 6)')
    const reportLab = readFileSync('src/components/soc/academy/report-lab-panel.tsx', 'utf8')
    expect(reportLab).toContain('buildReportSkeleton(template.id, guideOff)')
    expect(reportLab).toContain('!guideOff && showOutline')
    const aar = readFileSync('src/components/soc/aar-view.tsx', 'utf8')
    expect(aar).toContain('REPORT_TEMPLATES')
  })

  test('starter+brief still cannot pass any lab after all changes', () => {
    for (const lab of ACADEMY_LABS) {
      expect(gradeLab(lab.id, lab.starter, lab.brief).passed).toBe(false)
      expect(gradeLab(lab.id, lab.starter, '').passed).toBe(false)
    }
  })
})
