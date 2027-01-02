import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { ARTIFACT_PACKS } from '../src/lib/soc/academy-artifact-packs'
import { runPackShell } from '../src/components/soc/academy/artifact-packs-panel'
import { POST } from '../src/app/api/soc/academy/labs/route'
import { mintSession, registerUser, SESSION_COOKIE } from '../src/lib/soc/auth'
import { db } from '../src/lib/db'

const runId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`

describe('Artifact Packs end-to-end wiring (API + sandboxed shell + Guide OFF)', () => {
  let userId = ''
  let cookie = ''

  beforeAll(async () => {
    const r = await registerUser(`pack_test_${runId}`, 'password-12345', 'Pack Tester')
    if ('error' in r) throw new Error(r.error)
    userId = r.user.id
    cookie = await mintSession(userId)
  })

  afterAll(async () => {
    if (userId) {
      await db.authSession.deleteMany({ where: { userId } }).catch(() => {})
      await db.user.deleteMany({ where: { id: userId } }).catch(() => {})
    }
  })

  test('runPackShell handles pipes (|), grep -ivc, uniq -c, cut, strings, base64, sha256, and errors safely', () => {
    const dfir = ARTIFACT_PACKS.find((p) => p.id === 'pack-dfir-host')!
    const ad = ARTIFACT_PACKS.find((p) => p.id === 'pack-ad-attacks')!
    expect(runPackShell('ls', dfir.vm.files).output).toContain('memory/pslist.txt')
    expect(runPackShell('find mft', dfir.vm.files).output).toBe('disk/mft_usn.txt')
    expect(runPackShell('cat memory/pslist.txt', dfir.vm.files).output).toContain('4212')
    expect(runPackShell('grep -i rwx memory/pslist.txt', dfir.vm.files).output).toContain('RWX')
    expect(runPackShell('grep -c 0x17 ad/events_4769.txt', ad.vm.files).output).toBe('11')
    expect(runPackShell('cat ad/events_4769.txt | grep 0x17 | wc -l', ad.vm.files).output).toBe('11')
    expect(runPackShell('cat ad/events_4769.txt | grep EventID=4769 | cut -d= -f5 | sort | uniq -c', ad.vm.files).output).toContain('0x12')
    expect(runPackShell('grep -v "^#" memory/pslist.txt | head -n 3', dfir.vm.files).output.split('\n').length).toBe(3)
    expect(runPackShell('tail -n 1 disk/mft_usn.txt', dfir.vm.files).output).toContain('SECURITY_CHANGE')
    expect(runPackShell('strings sample/pe_summary.txt', ARTIFACT_PACKS.find((p) => p.id === 'pack-malware-sample')!.vm.files).output).toContain('cdn-files.example')
    expect(runPackShell('base64 -d SGVsbG8gU09D', dfir.vm.files).output).toBe('Hello SOC')
    expect(runPackShell('sha256 memory/pslist.txt', dfir.vm.files).output).toContain('sim-fnv64')
    expect(runPackShell('clear', dfir.vm.files).clear).toBe(true)
    expect(runPackShell('help', dfir.vm.files).output).toContain('pipes')
    expect(runPackShell('cat /etc/passwd', dfir.vm.files).output).toContain('No such file')
    expect(runPackShell('rm -rf /', dfir.vm.files).output).toContain('unsupported')
  })

  test('all 7 artifact packs contain realistic multi-line haystacks (zero verdict= spoilers) and score 100% on canonical answers', async () => {
    const totalLines = ARTIFACT_PACKS.reduce((s, p) => s + p.vm.files.reduce((fs, f) => fs + f.content.split('\n').length, 0), 0)
    expect(totalLines).toBeGreaterThanOrEqual(220)
    for (const p of ARTIFACT_PACKS) {
      for (const f of p.vm.files) {
        expect(f.content.split('\n').length).toBeGreaterThanOrEqual(7)
        expect(/verdict\s*=/i.test(f.content)).toBe(false)
      }
    }

    const { extractNeutralEntities } = await import('../src/components/soc/academy/artifact-packs-panel')
    const dfirEnt = extractNeutralEntities(ARTIFACT_PACKS[0]!.vm.files[0]!.content)
    expect(dfirEnt.ips).toContain('203.0.113.66')
    expect(dfirEnt.pids).toContain('4212')

    const { gradeArtifactPack } = await import('../src/lib/soc/academy-artifact-packs-server')
    const keys: Record<string, Record<string, string>> = {
      'pack-dfir-host': { t1: '4212', t2: '56', t3: 'Global\\Mtx_8841', t4: '23:14:02', t5: '1102' },
      'pack-malware-sample': { t1: 'FIN-8841', t2: 'explorer.exe', t3: '60', t4: '.rsrc' },
      'pack-phishing': { t1: 'dmarc', t2: 'corp-payroll.example', t3: '2', t4: 'text/html', t5: 'PH-2027-014' },
      'pack-ad-attacks': { t1: '43', t2: 'svc-backup2', t3: '2A419C07', t4: 'administrator', t5: '0x17' },
      'pack-sc200': { t1: 'CommonSecurityLog', t2: '41', t3: 'WS-4417', t4: '43', t5: 'XDR-8812' },
      'pack-cti-products': { t1: 'TLP:AMBER', t2: 'LoaderX 2.4', t3: 'victim identifiers', t4: 'Finance' },
      'pack-pcap': { t1: 'cdn-files.example', t2: '4188', t3: 'sync-data.example', t4: '48', t5: '0' },
    }
    for (const [packId, ans] of Object.entries(keys)) {
      const g = gradeArtifactPack(packId, ans)
      expect(g.pct).toBe(100)
      expect(g.passed).toBe(true)
    }
  })

  test('POST /api/soc/academy/labs action=grade-pack enforces login wall (401), server grading, 70% pass, 404 unknown, and zero answer/hint leakage', async () => {
    const call = (body: Record<string, unknown>, mode = 'guided', auth = true) => POST(new Request('http://localhost/api/soc/academy/labs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-btd-guide-mode': mode,
        ...(auth ? { cookie: `${SESSION_COOKIE}=${cookie}` } : {}),
      },
      body: JSON.stringify(body),
    }))

    // Anonymous caller hits strict 401 login wall
    const anonRes = await call({ action: 'grade-pack', packId: 'pack-dfir-host', answers: {} }, 'guided', false)
    expect(anonRes.status).toBe(401)

    const perfectRes = await call({
      action: 'grade-pack',
      packId: 'pack-dfir-host',
      answers: { t1: '4212', t2: '56', t3: 'Global\\Mtx_8841', t4: '23:14:02', t5: '1102' },
    }, 'solo')
    expect(perfectRes.status).toBe(200)
    const perfect = await perfectRes.json()
    expect(perfect.ok).toBe(true)
    expect(perfect.pct).toBe(100)
    expect(perfect.passed).toBe(true)
    expect(perfect.guideOff).toBe(true)
    expect(perfect.perTask.every((t: { correct: boolean }) => t.correct)).toBe(true)

    const emptyRes = await call({ action: 'grade-pack', packId: 'pack-dfir-host', answers: {} })
    expect(emptyRes.status).toBe(200)
    const empty = await emptyRes.json()
    expect(empty.pct).toBe(0)
    expect(empty.passed).toBe(false)
    expect(empty.guideOff).toBe(true)
    // Zero accepted answers leaked on failed submission!
    const rawEmpty = JSON.stringify(empty)
    expect(rawEmpty).not.toContain('4212')
    expect(rawEmpty).not.toContain('Mtx_8841')
    expect(rawEmpty).not.toContain('1102')

    const missingRes = await call({ action: 'grade-pack', packId: 'does-not-exist', answers: {} })
    expect(missingRes.status).toBe(404)
  })

  test('artifact-packs-panel and catalog.tsx never import server grader, have zero hardcoded hex colors, and stay Guide OFF', () => {
    const ui = readFileSync('src/components/soc/academy/artifact-packs-panel.tsx', 'utf8')
    const catalog = readFileSync('src/components/soc/academy/catalog.tsx', 'utf8')
    expect(ui).not.toContain('academy-artifact-packs-server')
    expect(ui).not.toContain('ACCEPTED')
    expect(/#[0-9a-fA-F]{3,8}\b/.test(ui)).toBe(false)
    expect(/#[0-9a-fA-F]{3,8}\b/.test(catalog)).toBe(false)
    expect(ui).toContain('Guide OFF (Graded)')
    expect(catalog).toContain('Total MCQ Bank')
    expect(catalog).toContain('0% overlap')
  })
})
