// ============================================================
// fixall-signed-in-matrix — automated signed-in matrix (NO browser).
//
// Covers, as far as unit/source level allows: admin / learner /
// guest / second-account isolation, Guide OFF zero help in API
// payloads, cert lock (AI/voice/vision), voice full-paragraph +
// STOP logic, Identity Vault only in Alert Triage (absent from
// sidebar), names-only nav, Workflow Desk inside Incident Room.
//
// LIMIT (stated, not hidden): there is no browser/live signed-in
// session in this environment and the snapshot has no node_modules
// or generated Prisma client, so DB-backed handlers (auth.ts,
// server-guide-gate.ts, request-guard.ts) cannot be imported here.
// Those rows are pinned against source (exact contract lines) and
// the pure logic they delegate to is exercised for real. Live
// signed-in behaviour still needs a browser pass by the owner.
// ============================================================
import { describe, test, expect, beforeEach } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  bindAccountBrowserCache, clearAccountStorage, accountScopedKey,
  profileBelongsToAccount, signedInAsLabel, type AccountStorage,
} from '../src/lib/soc/account-scope'
import { guideSignal, guideIsOff, GUIDE_MODE_SPECS } from '../src/lib/soc/shared/guide-modes'
import { isLiveCertAttempt, CERT_TIME_LIMIT_SEC, CERT_DEADLINE_GRACE_SEC } from '../src/lib/soc/pbq/exam-shape'
import { splitSpokenSentences, joinSpokenSentences } from '../src/lib/soc/voice-pipeline'
import { isBargeIn, partialLooksEcho } from '../src/lib/soc/barge-in'
import { claimSpeech, stopAllSpeech, getSpeechSnapshot, __resetSpeechArbiterForTests } from '../src/lib/soc/speech-arbiter'

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

function fakeStorage(initial: Record<string, string> = {}): AccountStorage & { map: Map<string, string> } {
  const map = new Map(Object.entries(initial))
  return {
    map,
    get length() { return map.size },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
  }
}

// ---------- 1. admin / learner / guest / second-account isolation ----------
describe('matrix: account isolation', () => {
  test('second account (learner after admin) inherits none of admin cache', () => {
    const local = fakeStorage({
      'btd-account-owner-v1': 'admin-1',
      'soc-lab-lesson-progress-v1:admin-1': '{"xp":999}',
      'btd-assistant-history-v1:admin-1': '[{"q":"secret"}]',
      'btd-guide-mode': 'solo',
    })
    expect(bindAccountBrowserCache('learner-2', local, fakeStorage())).toBe(true)
    expect(local.getItem('soc-lab-lesson-progress-v1:admin-1')).toBeNull()
    expect(local.getItem('btd-assistant-history-v1:admin-1')).toBeNull()
    expect(local.getItem('btd-guide-mode')).toBeNull() // guide mode must not leak across accounts
  })
  test('guest after learner, and learner after guest, are equally isolated', () => {
    const local = fakeStorage({ 'btd-account-owner-v1': 'learner-2', 'soc-lab-lesson-progress-v1:learner-2': '{"xp":5}' })
    expect(bindAccountBrowserCache('guest-3', local, fakeStorage())).toBe(true)
    expect(local.getItem('soc-lab-lesson-progress-v1:learner-2')).toBeNull()
    expect(accountScopedKey('k', 'guest-3')).not.toBe(accountScopedKey('k', 'learner-2'))
    expect(profileBelongsToAccount('guest-3', 'learner-2')).toBe(false)
    expect(profileBelongsToAccount('guest-3', 'guest-3')).toBe(true)
  })
  test('identity labels distinguish Admin / Learner / Guest; logout clears', () => {
    expect(signedInAsLabel({ id: '1', username: 'owner', displayName: 'owner', role: 'ADMIN' })).toContain('(Admin)')
    expect(signedInAsLabel({ id: '2', username: 'l', displayName: 'l', role: 'LEARNER' })).toContain('(Learner)')
    expect(signedInAsLabel({ id: '3', username: 'g', displayName: 'Guest', role: 'LEARNER', isGuest: true })).toContain('(Guest)')
    const local = fakeStorage({ 'btd-account-owner-v1': 'admin-1', 'soc-lab-lesson-progress-v1:admin-1': '{}' })
    clearAccountStorage(local)
    expect(local.getItem('btd-account-owner-v1')).toBeNull()
  })
  test('server contract: guest session is forced LEARNER, never ADMIN (source pin)', () => {
    const auth = src('src/lib/soc/auth.ts')
    expect(auth).toContain("role: session.isGuest ? 'LEARNER' : (user.role === 'ADMIN' ? 'ADMIN' : 'LEARNER')")
    // sole-admin bootstrap only promotes the configured ADMIN_EMAIL when no admin exists
    expect(auth).toContain("const adminCount = await db.user.count({ where: { role: 'ADMIN' } })")
  })
  test('server contract: guest allowlist enforced per request, default full learner (source pin)', () => {
    const guard = src('src/lib/soc/request-guard.ts')
    expect(guard).toContain('if (!actor?.isGuest) return true')
    expect(guard).toContain('if (!allowed || !allowed.length) return true // default: full access')
    expect(guard).toContain('return allowed.includes(moduleId)')
  })
  test('nav contract: Administration entry only for ADMIN role (source pin)', () => {
    const app = src('src/components/soc/soc-app.tsx')
    expect(app).toContain("const navItems = user?.role === 'ADMIN' ? NAV : NAV.filter((n) => n.id !== 'admin')")
  })
})

// ---------- 2. Guide OFF zero help in API payloads ----------
describe('matrix: Guide OFF zero help', () => {
  test('every OFF-ish wire signal resolves to zero help; guided/learn do not', () => {
    for (const raw of ['off', 'guide-off', 'global-off', 'disabled', 'none', 'solo', 'certification', 'cert', 'exam', 'review', ' SOLO ']) {
      expect(guideIsOff(raw)).toBe(true)
    }
    for (const raw of ['guided', 'learn', '', null, undefined, 'nonsense']) {
      expect(guideIsOff(raw as never)).toBe(false)
    }
    expect(guideSignal('cert')).toBe('certification')
    expect(GUIDE_MODE_SPECS.solo.hints).toBe(false)
    expect(GUIDE_MODE_SPECS.solo.revealAllowed).toBe(false)
  })
  test('post-verdict debrief is the only exception, and it is server-verified (source pin)', () => {
    expect(guideIsOff('solo', true)).toBe(false)
    const gate = src('src/lib/soc/server-guide-gate.ts')
    // client postVerdict flag never consulted: only the classified alert row counts
    expect(gate).toContain('postVerdict = await i.alertClassified(i.alertId)')
    expect(gate).toContain("if (wire === 'off') return { off: !postVerdict")
    // alert-scoped surfaces fail closed on a missing signal
    expect(gate).toContain("reason: 'missing-signal'")
    // uniform 403 payload carries no hint/suggested-action fields
    expect(gate).toContain("code: 'guide-off'")
    expect(gate).toContain('zero hints, suggested actions, or AI coaching')
  })
  test('all AI/guide API surfaces call the server gate (source pin, exhaustive list)', () => {
    const surfaces = [
      'src/app/api/soc/ai/route.ts', 'src/app/api/soc/ai-assist/route.ts',
      'src/app/api/soc/guide/route.ts', 'src/app/api/soc/reason/route.ts',
      'src/app/api/soc/vision/route.ts', 'src/app/api/soc/tutor/ask/route.ts',
      'src/app/api/soc/tutor/stream/route.ts', 'src/app/api/soc/tutor/voice/route.ts',
      'src/app/api/soc/interview/voice/route.ts', 'src/app/api/soc/interview/transcribe/route.ts',
      'src/app/api/soc/academy/labs/route.ts',
    ]
    for (const p of surfaces) expect(src(p)).toContain('serverGuideGate')
    // guide route additionally requires the signal (fail-closed)
    expect(src('src/app/api/soc/guide/route.ts')).toContain('requireSignal: true')
  })
})

// ---------- 3. cert lock (AI / voice / vision) ----------
describe('matrix: certification lock', () => {
  const now = Date.now()
  const row = (ageSec: number, mode = 'cert', status = 'open') => ({ mode, status, startedAt: new Date(now - ageSec * 1000) })
  test('live cert attempt locks; stale/practice/submitted do not', () => {
    expect(isLiveCertAttempt(row(60), now)).toBe(true)
    expect(isLiveCertAttempt(row(CERT_TIME_LIMIT_SEC + CERT_DEADLINE_GRACE_SEC), now)).toBe(true)
    expect(isLiveCertAttempt(row(CERT_TIME_LIMIT_SEC + CERT_DEADLINE_GRACE_SEC + 1), now)).toBe(false)
    expect(isLiveCertAttempt(row(60, 'practice'), now)).toBe(false)
    expect(isLiveCertAttempt(row(60, 'cert', 'submitted'), now)).toBe(false)
  })
  test('gate derives cert state from server ExamAttempt rows, not client state (source pin)', () => {
    const gate = src('src/lib/soc/server-guide-gate.ts')
    expect(gate).toContain('const attempts = await examAttemptsFor(i.actor)')
    expect(gate).toContain("reason: 'certification'")
    expect(gate).toContain('certAttempt: { id: open.id, examId: open.examId, remainingSec }')
  })
  test('AI, voice and vision routes all 403 guide-off under cert lock (source pin)', () => {
    expect(src('src/app/api/soc/vision/route.ts')).toContain("code: 'guide-off'")
    expect(src('src/app/api/soc/vision/route.ts')).toContain('status: 403')
    expect(src('src/app/api/soc/tutor/voice/route.ts')).toContain('Voice tutor is locked while a certification exam attempt is open.')
    expect(src('src/app/api/soc/interview/voice/route.ts')).toContain('Voice features are locked while a certification exam attempt is open.')
    expect(src('src/app/api/soc/ai/route.ts')).toContain('certAttempt: guideGate.certAttempt')
  })
})

// ---------- 4. voice full-paragraph + STOP ----------
describe('matrix: voice paragraph + STOP', () => {
  beforeEach(() => { __resetSpeechArbiterForTests() })
  test('five-sentence paragraph splits into every sentence, round-trips whole', () => {
    const para = 'Stage one is intake. Read the exact evidence before you judge it. Check the identity, the host and the time. Weigh what supports and what contradicts. Then submit your verdict with proof.'
    const chunks = splitSpokenSentences(para)
    expect(chunks.length).toBeGreaterThanOrEqual(5)
    expect(joinSpokenSentences(chunks)).toBe(para)
    expect(chunks.join(' ')).toContain('exact evidence')
    expect(chunks[chunks.length - 1]).toContain('verdict with proof')
  })
  test('STOP barges in; echo of own paragraph (incl. soft verbs) does not', () => {
    const speaking = 'Check question: what three facts prove this alert?'
    expect(isBargeIn({ partial: 'stop', speaking })).toBe(true)
    expect(isBargeIn({ partial: 'hold on', speaking })).toBe(true)
    expect(isBargeIn({ partial: 'question what three', speaking })).toBe(false)
    expect(partialLooksEcho('what three facts', speaking)).toBe(true)
    expect(isBargeIn({ partial: 'okay', speaking })).toBe(false)
  })
  test('stopAllSpeech silences the active claim and stales late audio', () => {
    const claim = claimSpeech('Sentence one. Sentence two.', { owner: 'matrix' })
    expect(claim).not.toBeNull()
    expect(claim!.isCurrent()).toBe(true)
    let superseded = false
    const claim2 = claimSpeech('A different answer entirely.', { owner: 'matrix', onSuperseded: () => { superseded = true } })
    expect(claim!.isCurrent()).toBe(false) // one voice at a time
    stopAllSpeech()
    expect(superseded).toBe(true)
    expect(claim2!.isCurrent()).toBe(false)
    expect(getSpeechSnapshot().id).toBeNull()
  })
})

// ---------- 5. Identity Vault only in Alert Triage ----------
describe('matrix: Identity Vault placement', () => {
  test('absent from sidebar nav, present as Alert Triage workbench (source pin)', () => {
    const app = src('src/components/soc/soc-app.tsx')
    const navBlock = app.slice(app.indexOf('const NAV'), app.indexOf(']', app.indexOf('const NAV')))
    expect(navBlock).not.toContain('Identity Vault')
    expect(navBlock.toLowerCase()).not.toContain('entra')
    const triage = src('src/components/soc/triage-view.tsx')
    expect(triage).toContain("label: 'Identity Vault'")
    expect(triage).toContain('aria-label="Identity Vault workbench"')
    expect(triage).toContain('Search Identity Vault')
  })
})

// ---------- 6. names-only nav ----------
describe('matrix: names-only navigation', () => {
  test('every NAV label is a plain name — no module numbers or version labels', () => {
    const app = src('src/components/soc/soc-app.tsx')
    const navBlock = app.slice(app.indexOf('const NAV'), app.indexOf('\n]', app.indexOf('const NAV')))
    const labels = [...navBlock.matchAll(/label: '([^']+)'/g)].map((m) => m[1]!)
    expect(labels.length).toBeGreaterThanOrEqual(20)
    for (const label of labels) {
      expect(label).not.toMatch(/\b(module|mod|m)\s*\d+\b/i)
      expect(label).not.toMatch(/^\d+[.)\s]/)
      expect(label).not.toMatch(/\bv\d+\b/i)
    }
    expect(labels).toContain('Alert Triage')
    expect(labels).not.toContain('Workflow Desk')
    expect(labels).not.toContain('Identity Vault')
  })
})

// ---------- 7. Workflow Desk inside Incident Room ----------
describe('matrix: Workflow Desk placement', () => {
  test('not in sidebar; button inside Incident Room; deep link kept', () => {
    const app = src('src/components/soc/soc-app.tsx')
    expect(app).not.toContain('href="/workflow"')
    expect(app).not.toContain('Workflow Desk')
    const incidents = src('src/components/soc/incidents-view.tsx')
    expect(incidents).toContain('href="/workflow"')
    expect(incidents).toContain('Workflow Desk')
  })
})
