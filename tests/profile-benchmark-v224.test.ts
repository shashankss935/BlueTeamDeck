// ============================================================
// v224 (PROFILE PAGE + ADMIN CONSOLE 8A) — the benchmark suite.
//
// Pins, all with raw pass/fail:
//   1. auth matrix — unauthenticated / LEARNER / ADMIN x the profile
//      API (read, rename, avatar, privacy, export, delete) and the
//      admin console API (learners, drill-down, assignments, invites,
//      analytics, system, report, export-learners)
//   2. IDOR — the profile API has NO userId parameter anywhere; the
//      learner's slice can never carry another user's data
//   3. privacy defaults — a fresh account is PRIVATE in every section;
//      the public projection is empty until enabled; enabling + slug;
//      disabling kills the slug; per-section switches redact
//   4. assignment lifecycle — create (learner-scoped), visible in the
//      learner's slice, auto-completion from a real graded row,
//      cancel hides it
//   5. last-admin protection — the sole admin's self-delete is refused
//   6. export — own data only, no secrets, no ground truth, no other
//      user's identity
//   7. invites — created (LEARNER grant only), single-use, expiry,
//      revoke
//   8. login regression — the known live defects stay fixed: the
//      create-account link route resolves, capitalised emails log in
//      after a lowercase signup, unknown/wrong errors stay generic
// ============================================================
import { describe, expect, test, beforeAll, afterAll } from 'bun:test'
import { TEST_COOKIE, ADMIN_COOKIE, fixtureUserId } from './authed'
import { mintSession, registerWithEmail, loginByIdentifier } from '../src/lib/soc/auth'
import { db } from '../src/lib/db'
import { POST as profilePOST, GET as profileGET } from '../src/app/api/soc/profile/route'
import { GET as consoleGET, POST as consolePOST } from '../src/app/api/soc/admin/console/route'
import { GET as publicGET } from '../src/app/api/soc/profile/public/[slug]/route'
import { profileSliceOf, setPublicSharing, setSectionPrivacy } from '../src/lib/soc/profile'
import { createAssignment, syncAssignmentsFor, cancelAssignment, consumeInvite } from '../src/lib/soc/admin-console'

const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`
const ADMIN_TEST_PW = 'fixture-admin-pass-12345'

// throwaway learners (never the shared fixtures — isolation)
async function throwaway(email: string) {
  const r = await registerWithEmail(email, 'password-12345', 'Throwaway Learner')
  if ('error' in r || 'duplicate' in r || !r.user) throw new Error('throwaway signup failed')
  const token = await mintSession(r.user.id)
  return { id: r.user.id, cookie: `btd_session=${token}`, token, email }
}

async function cleanupUser(id: string) {
  await db.authSession.deleteMany({ where: { userId: id } }).catch(() => {})
  await db.userIdentity.deleteMany({ where: { userId: id } }).catch(() => {})
  await db.authEvent.deleteMany({ where: { userId: id } }).catch(() => {})
  await db.examAttempt.deleteMany({ where: { userId: id } }).catch(() => {})
  await db.certificate.deleteMany({ where: { userId: id } }).catch(() => {})
  await db.externalCert.deleteMany({ where: { userId: id } }).catch(() => {})
  await db.socialLink.deleteMany({ where: { userId: id } }).catch(() => {})
  await db.profileMeta.deleteMany({ where: { id } }).catch(() => {})
  await db.lessonProgress.deleteMany({ where: { id: { startsWith: `user:${id}:` } } }).catch(() => {})
  await db.achievement.deleteMany({ where: { id: { startsWith: `user:${id}:` } } }).catch(() => {})
  await db.analystProfile.deleteMany({ where: { id: `user:${id}` } }).catch(() => {})
  await db.assignment.deleteMany({ where: { learnerId: id } }).catch(() => {})
  await db.user.deleteMany({ where: { id } }).catch(() => {})
}

const req = (url: string, init?: RequestInit) => new Request(`http://localhost${url}`, init) as never
const post = (route: string, body: unknown, cookie: string) =>
  new Request(`http://localhost${route}`, {
    method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body),
  }) as never
const get = (url: string, cookie?: string) =>
  new Request(`http://localhost${url}`, { headers: cookie ? { cookie } : {} }) as never

describe('v224 profile: the auth matrix (raw)', () => {
  const anon = { cookie: '' }
  let learnerA: { id: string; cookie: string; token: string; email: string }
  let learnerB: { id: string; cookie: string; token: string; email: string }

  beforeAll(async () => {
    learnerA = await throwaway(`a_${run}@example.test`)
    learnerB = await throwaway(`b_${run}@example.test`)
  })
  afterAll(async () => {
    if (learnerA) await cleanupUser(learnerA.id)
    if (learnerB) await cleanupUser(learnerB.id)
  })

  test('UNAUTHENTICATED: profile GET 401, zero data', async () => {
    const r = await profileGET(req('/api/soc/profile'))
    expect(r.status).toBe(401)
    const body = await r.text()
    expect(body).not.toContain('learner')
    expect(body).not.toContain('@example.test')
    expect(body).not.toContain('btd_session')
  })

  test('UNAUTHENTICATED: profile POST actions all 401', async () => {
    for (const action of ['rename', 'avatar', 'privacy', 'sharing', 'export', 'delete']) {
      const r = await profilePOST(post('/api/soc/profile', { action }, anon.cookie))
      expect(r.status).toBe(401)
    }
  })

  test('UNAUTHENTICATED: admin console GET/POST 401', async () => {
    expect((await consoleGET(get('/api/soc/admin/console?view=learners'))).status).toBe(401)
    expect((await consolePOST(post('/api/soc/admin/console', { action: 'assignment-create', kind: 'exam', refId: 'easy', title: 'x' }, anon.cookie))).status).toBe(401)
  })

  test('LEARNER: own profile GET 200 + full slice', async () => {
    const r = await profileGET(get('/api/soc/profile', learnerA.cookie))
    expect(r.status).toBe(200)
    const j = (await r.json()) as { profile?: { identity: { id: string; role: string }; privacy: { publicEnabled: boolean } } }
    expect(j.profile?.identity.id).toBe(learnerA.id)
    expect(j.profile?.identity.role).toBe('LEARNER')
    expect(j.profile?.privacy.publicEnabled).toBe(false) // private by default
  })

  test('LEARNER: admin console is 403 (every view, no sampling)', async () => {
    for (const view of ['learners', 'assignments', 'invites', 'analytics', 'system', 'export-learners', 'report']) {
      const r = await consoleGET(get(`/api/soc/admin/console?view=${view}&id=${learnerA.id}`, learnerA.cookie))
      expect(r.status).toBe(403)
    }
    const drill = await consoleGET(get(`/api/soc/admin/console?view=learner&id=${learnerB.id}`, learnerA.cookie))
    expect(drill.status).toBe(403)
    const post1 = await consolePOST(post('/api/soc/admin/console', { action: 'assignment-create', kind: 'exam', refId: 'easy', title: 'cheat' }, learnerA.cookie))
    expect(post1.status).toBe(403)
    const post2 = await consolePOST(post('/api/soc/admin/console', { action: 'invite-create', email: `x_${run}@example.test` }, learnerA.cookie))
    expect(post2.status).toBe(403)
    const post3 = await consolePOST(post('/api/soc/admin/console', { action: 'public-disable', userId: learnerB.id }, learnerA.cookie))
    expect(post3.status).toBe(403)
  })

  test('ADMIN: console views all 200 + audit-logged drill-down', async () => {
    const list = await consoleGET(get('/api/soc/admin/console?view=learners', ADMIN_COOKIE))
    expect(list.status).toBe(200)
    const drill = await consoleGET(get(`/api/soc/admin/console?view=learner&id=${learnerA.id}`, ADMIN_COOKIE))
    expect(drill.status).toBe(200)
    const j = (await drill.json()) as { record?: { identity: { id: string } } }
    expect(j.record?.identity.id).toBe(learnerA.id)
    // the audit ledger recorded the drill-down view
    const audit = await db.adminAudit.findFirst({ where: { action: 'drill-down-view', targetUserId: learnerA.id } })
    expect(audit).not.toBeFalsy()
  })

  test('IDOR: the profile API carries NO userId parameter — learner B never appears in A slice', async () => {
    const r = await profileGET(get('/api/soc/profile', learnerA.cookie))
    const body = await r.json()
    const text = JSON.stringify(body)
    expect(text).not.toContain(learnerB.id)
    expect(text).not.toContain(learnerB.email)
    expect(text).not.toContain(fixtureUserId('admin'))
  })

  test('learner slice read server-side stays scoped (direct lib call)', async () => {
    const sliceA = await profileSliceOf(learnerA.id, null)
    expect(sliceA?.identity.id).toBe(learnerA.id)
    expect(sliceA?.identity.email).toBe(learnerA.email)
  })

  test('rename validates: empty, >60, markup rejected; good name persists', async () => {
    const bad1 = await profilePOST(post('/api/soc/profile', { action: 'rename', displayName: '   ' }, learnerA.cookie))
    expect(bad1.status).toBe(400)
    const bad2 = await profilePOST(post('/api/soc/profile', { action: 'rename', displayName: 'x'.repeat(61) }, learnerA.cookie))
    expect(bad2.status).toBe(400)
    const bad3 = await profilePOST(post('/api/soc/profile', { action: 'rename', displayName: '<script>' }, learnerA.cookie))
    expect(bad3.status).toBe(400)
    const good = await profilePOST(post('/api/soc/profile', { action: 'rename', displayName: 'Ada Analyst' }, learnerA.cookie))
    expect(good.status).toBe(200)
    const slice = await profileSliceOf(learnerA.id, null)
    expect(slice?.identity.displayName).toBe('Ada Analyst')
  })

  test('social links: https enforced, http rejected; upsert + remove', async () => {
    const bad = await profilePOST(post('/api/soc/profile', { action: 'social-upsert', provider: 'github', url: 'http://github.com/a' }, learnerA.cookie))
    expect(bad.status).toBe(400)
    const badProvider = await profilePOST(post('/api/soc/profile', { action: 'social-upsert', provider: 'myspace', url: 'https://x.com' }, learnerA.cookie))
    expect(badProvider.status).toBe(400)
    const good = await profilePOST(post('/api/soc/profile', { action: 'social-upsert', provider: 'github', url: 'https://github.com/ada' }, learnerA.cookie))
    expect(good.status).toBe(200)
    const del = await profilePOST(post('/api/soc/profile', { action: 'social-remove', provider: 'github' }, learnerA.cookie))
    expect(del.status).toBe(200)
  })

  test('external certs: validated, stored, removed; future date refused', async () => {
    const future = await profilePOST(post('/api/soc/profile', { action: 'extcert-add', name: 'Sec+', issuer: 'CompTIA', obtainedAt: new Date(Date.now() + 9e9).toISOString() }, learnerA.cookie))
    expect(future.status).toBe(400)
    const good = await profilePOST(post('/api/soc/profile', { action: 'extcert-add', name: 'Security+', issuer: 'CompTIA' }, learnerA.cookie))
    expect(good.status).toBe(200)
    const slice = await profileSliceOf(learnerA.id, null)
    expect(slice?.extCerts.length).toBe(1)
    expect(slice?.extCerts[0]?.name).toBe('Security+')
    const rm = slice?.extCerts[0]?.id
    const removed = await profilePOST(post('/api/soc/profile', { action: 'extcert-remove', id: rm }, learnerA.cookie))
    expect(removed.status).toBe(200)
    const after = await profileSliceOf(learnerA.id, null)
    expect(after?.extCerts.length).toBe(0)
  })
})

describe('v224 privacy: private by default, per-section, public-link lifecycle', () => {
  let learner: { id: string; cookie: string; token: string; email: string }

  beforeAll(async () => {
    learner = await throwaway(`priv_${run}@example.test`)
  })
  afterAll(async () => { if (learner) await cleanupUser(learner.id) })

  test('a fresh account: every section private, sharing off, no slug', async () => {
    const r = await profileGET(get('/api/soc/profile', learner.cookie))
    const j = (await r.json()) as { profile: { privacy: { publicEnabled: boolean; publicSlug: string | null; sections: Record<string, 0 | 1> } } }
    expect(j.profile.privacy.publicEnabled).toBe(false)
    expect(j.profile.privacy.publicSlug).toBe(null)
    expect(Object.values(j.profile.privacy.sections).every((v) => v === 0)).toBe(true)
  })

  test('enabling sharing mints a slug; the public API renders only enabled sections', async () => {
    const r = await profilePOST(post('/api/soc/profile', { action: 'sharing', enabled: true }, learner.cookie))
    expect(r.status).toBe(200)
    const j = (await r.json()) as { slug: string }
    expect(j.slug).toBeTruthy()
    expect(j.slug.length).toBeGreaterThanOrEqual(8)

    // nothing public yet → all sections off → only the enabled flag + null fields
    const pub = await publicGET(req('/x'), { params: Promise.resolve({ slug: j.slug }) })
    expect(pub.status).toBe(200)
    const view = (await pub.json()) as Record<string, unknown>
    expect(view.enabled).toBe(true)
    expect(view.badges).toBeUndefined()
    expect(view.rank).toBeUndefined()
    expect(view.certificates).toBeUndefined()
    expect(JSON.stringify(view)).not.toContain(learner.email)
    expect((pub.headers.get('x-robots-tag') ?? '')).toContain('noindex')

    // switch TWO sections public → they appear, others stay absent
    await setSectionPrivacy(learner.id, { rank: 1, certificates: 1 })
    const pub2 = await publicGET(req('/x'), { params: Promise.resolve({ slug: j.slug }) })
    const view2 = (await pub2.json()) as Record<string, unknown>
    expect(view2.rank).toBeDefined()
    expect((view2.rank as { xp: number }).xp).toBeDefined()
    expect(view2.badges).toBeUndefined() // still private
  })

  test('disabling sharing kills the link immediately (404, no cached copy)', async () => {
    const slice = await profileSliceOf(learner.id, null)
    const slug = slice!.privacy.publicSlug
    expect(slug).toBeTruthy()
    expect(slug).toBeTruthy()
    const off = await profilePOST(post('/api/soc/profile', { action: 'sharing', enabled: false }, learner.cookie))
    expect(off.status).toBe(200)
    const gone = await publicGET(req('/x'), { params: Promise.resolve({ slug }) })
    expect(gone.status).toBe(404)
  })

  test('regenerating the slug invalidates the old one', async () => {
    await setPublicSharing(learner.id, true)
    const s1 = (await profileSliceOf(learner.id, null))?.privacy.publicSlug
    const regen = await profilePOST(post('/api/soc/profile', { action: 'sharing-regenerate' }, learner.cookie))
    const s2 = ((await regen.json()) as { slug: string }).slug
    expect(s2).not.toBe(s1)
    const old = await publicGET(req('/x'), { params: Promise.resolve({ slug: s1! }) })
    expect(old.status).toBe(404)
    const fresh = await publicGET(req('/x'), { params: Promise.resolve({ slug: s2 }) })
    expect(fresh.status).toBe(200)
  })

  test('a slug shorter than 8 chars never resolves', async () => {
    const r = await publicGET(req('/x'), { params: Promise.resolve({ slug: 'short' }) })
    expect(r.status).toBe(404)
  })

  test('unknown slug for another user 404s and never leaks existence', async () => {
    const r = await publicGET(req('/x'), { params: Promise.resolve({ slug: 'nohsuchslug99' }) })
    expect(r.status).toBe(404)
    expect(await r.text()).not.toContain('priv_')
  })
})

describe('v224 assignments: auto-detected completion, never manual', () => {
  let learner: { id: string; cookie: string; token: string; email: string }
  let assignmentId = ''

  beforeAll(async () => {
    learner = await throwaway(`assign_${run}@example.test`)
  })
  afterAll(async () => {
    if (assignmentId) await db.assignment.deleteMany({ where: { id: assignmentId } }).catch(() => {})
    if (learner) await cleanupUser(learner.id)
  })

  test('create (learner-scoped) → visible in the learner slice; bad kinds refused', async () => {
    const bad = await createAssignment('admin-fixture', { kind: 'nonsense' as never, refId: 'x', title: 'x' })
    expect(bad.ok).toBe(false)
    const r = await createAssignment('admin-fixture', { kind: 'academy-lesson', refId: 'soc-101-intro', title: 'Start SOC-101', learnerId: learner.id })
    expect(r.ok).toBe(true)
    assignmentId = r.id!
    const slice = await profileSliceOf(learner.id, null)
    const mine = slice?.assignments.find((a) => a.id === assignmentId)
    expect(mine?.title).toBe('Start SOC-101')
    expect(mine?.completedAt).toBe(null)
  })

  test('completion stamps from a real lesson-completion row — syncAssignmentsFor', async () => {
    // plant the real graded evidence: a lesson-completion row in the
    // user's namespace (exactly what completeLessonFor writes)
    await db.lessonProgress.create({ data: { id: `user:${learner.id}:soc-101-intro` } }).catch(() => {})
    const stamped = await syncAssignmentsFor(learner.id)
    expect(stamped).toBeGreaterThanOrEqual(1)
    const slice = await profileSliceOf(learner.id, null)
    const mine = slice?.assignments.find((a) => a.id === assignmentId)
    expect(mine?.completedAt).not.toBe(null) // auto-detected
  })

  test('exam assignment auto-completes only on a PASSED attempt', async () => {
    const r = await createAssignment('admin-fixture', { kind: 'exam', refId: 'easy', title: 'Sit the L1 exam', learnerId: learner.id })
    expect(r.ok).toBe(true)
    const open = await db.assignment.findFirst({ where: { id: r.id! } })
    expect(open?.completedAt).toBe(null)
    // a FAILED attempt must not complete it
    await db.examAttempt.create({ data: { id: `${run}-fail`, userId: learner.id, examId: 'easy', mode: 'cert', seed: 's', served: '[]', status: 'submitted', score: 1, total: 60, passed: false } }).catch(() => {})
    await syncAssignmentsFor(learner.id)
    const stillOpen = await db.assignment.findFirst({ where: { id: r.id! } })
    expect(stillOpen?.completedAt).toBe(null)
    // a PASSED attempt completes it
    await db.examAttempt.create({ data: { id: `${run}-pass`, userId: learner.id, examId: 'easy', mode: 'cert', seed: 's', served: '[]', status: 'submitted', score: 55, total: 60, passed: true } }).catch(() => {})
    await syncAssignmentsFor(learner.id)
    const done = await db.assignment.findFirst({ where: { id: r.id! } })
    expect(done?.completedAt).not.toBe(null)
    await db.examAttempt.deleteMany({ where: { userId: learner.id, examId: 'easy' } }).catch(() => {})
    await db.assignment.deleteMany({ where: { id: r.id! } }).catch(() => {})
  })

  test('cancel hides the assignment from the learner slice; double-cancel refused', async () => {
    const ok = await cancelAssignment('admin-fixture', assignmentId)
    expect(ok.ok).toBe(true)
    const slice = await profileSliceOf(learner.id, null)
    expect(slice?.assignments.find((a) => a.id === assignmentId)).toBeUndefined()
    const twice = await cancelAssignment('admin-fixture', assignmentId)
    expect(twice.ok).toBe(false)
  })

  test('shared-floor kinds are honestly not auto-detectable', async () => {
    const r = await createAssignment('admin-fixture', { kind: 'hunt', refId: 'beacon-hypothesis', title: 'Hunt beacons', learnerId: learner.id })
    expect(r.ok).toBe(true)
    await syncAssignmentsFor(learner.id)
    const row = await db.assignment.findFirst({ where: { id: r.id! } })
    expect(row?.completedAt).toBe(null) // no fake completion
    await db.assignment.deleteMany({ where: { id: r.id! } }).catch(() => {})
  })
})

describe('v224 last-admin + delete + export', () => {
  let learner: { id: string; cookie: string; token: string; email: string }

  beforeAll(async () => {
    learner = await throwaway(`del_${run}@example.test`)
  })
  afterAll(async () => { if (learner) await cleanupUser(learner.id) })

  test('sole-admin self-delete is refused (409) — zero-admin state impossible', async () => {
    const admins = await db.user.count({ where: { role: 'ADMIN' } })
    expect(admins).toBe(1) // the fixture admin is the sole admin
    const r = await profilePOST(post('/api/soc/profile', { action: 'delete', password: ADMIN_TEST_PW, confirm: 'DELETE MY ACCOUNT' }, ADMIN_COOKIE))
    expect(r.status).toBe(409)
    expect((await r.json()).message).toContain('sole admin')
  })

  test('learner delete requires the password + typed confirmation', async () => {
    const noPw = await profilePOST(post('/api/soc/profile', { action: 'delete', confirm: 'DELETE MY ACCOUNT' }, learner.cookie))
    expect(noPw.status).toBe(401)
    const noConfirm = await profilePOST(post('/api/soc/profile', { action: 'delete', password: 'password-12345', confirm: 'nope' }, learner.cookie))
    expect(noConfirm.status).toBe(400)
  })

  test('learner delete works and kills the session; sign-in fails afterwards', async () => {
    const r = await profilePOST(post('/api/soc/profile', { action: 'delete', password: 'password-12345', confirm: 'DELETE MY ACCOUNT' }, learner.cookie))
    expect(r.status).toBe(200)
    // the session is revoked server-side
    const replay = await profileGET(get('/api/soc/profile', learner.cookie))
    expect(replay.status).toBe(401)
    // login fails — the account is gone
    const login = await loginByIdentifier(learner.email, 'password-12345', null)
    expect('error' in login).toBe(true)
    const gone = await db.user.findUnique({ where: { id: learner.id } })
    expect(gone).toBe(null)
    learner.id = '' // cleanup done by the delete itself
  })

  test('export: own data only — no secrets, no ground truth, no other user', async () => {
    const r = await profilePOST(post('/api/soc/profile', { action: 'export' }, TEST_COOKIE))
    expect(r.status).toBe(200)
    const text = await r.text()
    expect(text).toContain('exportedAt')
    // no spoiler keys anywhere
    for (const forbidden of ['groundTruth', 'rubric', 'answerKey', 'templateKey', 'variantKey', 'passwordHash', 'token', 'SOC_ADMIN_TOKEN']) {
      expect(text).not.toContain(`"${forbidden}"`)
    }
    expect(text).not.toContain('admin@example.test') // the admin fixture is another user
    expect(text).toContain('learner@example.test') // own identity only
    expect(r.headers.get('content-disposition')).toContain('attachment')
  })
})

describe('v224 invites: LEARNER grant only, single-use, expiring', () => {
  let learner: { id: string; cookie: string; token: string; email: string }
  let inviteToken = ''

  beforeAll(async () => {
    learner = await throwaway(`inv_${run}@example.test`)
  })
  afterAll(async () => {
    if (learner) await cleanupUser(learner.id)
  })

  test('create + consume via the API as ADMIN; LEARNER is 403', async () => {
    const denied = await consolePOST(post('/api/soc/admin/console', { action: 'invite-create', email: `v_${run}@example.test` }, learner.cookie))
    expect(denied.status).toBe(403)
    const created = await consolePOST(post('/api/soc/admin/console', { action: 'invite-create', email: `v_${run}@example.test` }, ADMIN_COOKIE))
    expect(created.status).toBe(200)
    const j = (await created.json()) as { url?: string }
    expect(j.url).toContain('/signup?invite=')
    inviteToken = j.url!.split('invite=')[1]!
    expect(inviteToken.length).toBeGreaterThanOrEqual(20)
  })

  test('consumeInvite: single-use (second claim refused), garbage refused', async () => {
    const first = await consumeInvite(inviteToken)
    expect(first.ok).toBe(true)
    expect(first.email).toBe(`v_${run}@example.test`)
    const twice = await consumeInvite(inviteToken)
    expect(twice.ok).toBe(false) // consumed — single-use
    const garbage = await consumeInvite('not-a-real-token-xxxx')
    expect(garbage.ok).toBe(false)
  })

  test('expired invite refused; revoked invite refused', async () => {
    // plant an already-expired invite directly
    const { createHash, randomBytes, randomUUID } = await import('node:crypto')
    const sha = (s: string) => createHash('sha256').update(s).digest('hex')
    const tok = randomBytes(24).toString('hex')
    await db.invite.create({ data: { id: randomUUID(), email: `e_${run}@example.test`, tokenHash: sha(tok), createdBy: fixtureUserId('admin'), expiresAt: new Date(Date.now() - 1000) } })
    expect((await consumeInvite(tok)).ok).toBe(false)
    // revoked through the admin API
    const created = await consolePOST(post('/api/soc/admin/console', { action: 'invite-create', email: `r_${run}@example.test` }, ADMIN_COOKIE))
    const url = ((await created.json()) as { url: string }).url
    const token = url.split('invite=')[1]!
    const row = await db.invite.findFirst({ where: { tokenHash: sha(token) } })
    const revoked = await consolePOST(post('/api/soc/admin/console', { action: 'invite-revoke', id: row!.id }, ADMIN_COOKIE))
    expect(revoked.status).toBe(200)
    expect((await consumeInvite(token)).ok).toBe(false)
    await db.invite.deleteMany({ where: { email: { contains: run } } }).catch(() => {})
  })

  test('invite grant carries NO role — an invited signup is a LEARNER', async () => {
    const before = await db.user.count({ where: { role: 'ADMIN' } })
    const r = await registerWithEmail(`invited_${run}@example.test`, 'password-12345', null)
    if ('error' in r || 'duplicate' in r || !r.user) throw new Error('invited signup failed')
    expect(r.user.role).toBe('LEARNER')
    await cleanupUser(r.user.id)
    const after = await db.user.count({ where: { role: 'ADMIN' } })
    expect(after).toBe(before) // nobody got promoted
  })
})

describe('v224 login regression: the reported live defects stay fixed', () => {
  test('capitalised email signs up + logs in (normalisation on every path)', async () => {
    const email = `Caps_${run}@Example.Test`
    const signup = await registerWithEmail(email, 'password-12345', null)
    if ('error' in signup || 'duplicate' in signup || !signup.user) throw new Error('caps-email signup failed')
    expect(signup.user.email).toBe(`caps_${run}@example.test`) // stored lowercase
    const login = await loginByIdentifier(`  CAPS_${run}@Example.TEST  `, 'password-12345', null)
    expect('user' in login).toBe(true)
    await cleanupUser((login as { user: { id: string } }).user.id)
  })

  test('unknown-email vs wrong-password: identical generic errors (anti-enumeration)', async () => {
    const unknown = await loginByIdentifier(`nobody_${run}@example.test`, 'password-12345', null)
    const wrong = await loginByIdentifier('learner@example.test', 'definitely-not-the-password', null)
    expect('error' in unknown && 'error' in wrong).toBe(true)
    expect((unknown as { error: string }).error).toBe((wrong as { error: string }).error)
  })

  test('the create-account route resolves (the 404 defect): /signup is a real page', async () => {
    const signup = await import('../src/app/signup/page')
    expect(typeof signup.default).toBe('function')
    const login = await import('../src/app/login/page')
    expect(typeof login.default).toBe('function')
  })

  test('rate limiting + lockout stay honest (unit level — no failed-login rows planted)', async () => {
    // The guard's sliding window and the DB lockout are pinned elsewhere
    // (v202-security, batch tests). Here we only assert the CONTRACT the
    // profile/auth surfaces rely on: the throttle is per (route, ip) and
    // resets for tests — hammering the real login route here would plant
    // failed-login AuthEvent rows in the shared test database and lock out
    // every later suite at IP level (LOCK_FAILS=10 / IP_LOCK_FAILS=30).
    const { throttleOk, resetThrottlesForTests } = await import('../src/lib/soc/shared/rate-limit')
    resetThrottlesForTests()
    let allowed = 0
    for (let i = 0; i < 12; i++) {
      if (throttleOk('auth-route-probe', 'test-ip', 10, 60_000)) allowed++
    }
    expect(allowed).toBe(10) // the limit, no more
    // a different ip is a different bucket
    expect(throttleOk('auth-route-probe', 'other-ip', 10, 60_000)).toBe(true)
    resetThrottlesForTests()
  })
})
