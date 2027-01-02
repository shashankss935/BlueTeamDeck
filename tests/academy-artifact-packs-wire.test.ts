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

  test('runPackShell handles ls, cat, grep -i, head, tail, wc, sort, clear, help, and errors safely', () => {
    const dfir = ARTIFACT_PACKS.find((p) => p.id === 'pack-dfir-host')!
    expect(runPackShell('ls', dfir.vm.files).output).toContain('memory/pslist.txt')
    expect(runPackShell('find mft', dfir.vm.files).output).toBe('disk/mft_usn.txt')
    expect(runPackShell('cat memory/pslist.txt', dfir.vm.files).output).toContain('4212')
    expect(runPackShell('grep -i rwx memory/pslist.txt', dfir.vm.files).output).toContain('RWX')
    expect(runPackShell('grep 4212', dfir.vm.files).output).toContain('memory/pslist.txt:')
    expect(runPackShell('head -n 2 memory/pslist.txt', dfir.vm.files).output.split('\n').length).toBe(2)
    expect(runPackShell('tail -n 1 disk/mft_usn.txt', dfir.vm.files).output).toContain('FILE_DELETE')
    expect(runPackShell('wc -l memory/pslist.txt', dfir.vm.files).output).toContain('memory/pslist.txt')
    expect(runPackShell('sort memory/pslist.txt', dfir.vm.files).output.length).toBeGreaterThan(20)
    expect(runPackShell('clear', dfir.vm.files).clear).toBe(true)
    expect(runPackShell('help', dfir.vm.files).output).toContain('Available commands:')
    expect(runPackShell('cat /etc/passwd', dfir.vm.files).output).toContain('No such file')
    expect(runPackShell('rm -rf /', dfir.vm.files).output).toContain('unsupported')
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

  test('artifact-packs-panel never imports server grader, has zero hardcoded hex colors, and stays Guide OFF', () => {
    const ui = readFileSync('src/components/soc/academy/artifact-packs-panel.tsx', 'utf8')
    expect(ui).not.toContain('academy-artifact-packs-server')
    expect(ui).not.toContain('ACCEPTED')
    expect(/#[0-9a-fA-F]{3,8}\b/.test(ui)).toBe(false)
    expect(ui).toContain('Guide OFF (Graded)')
  })
})
