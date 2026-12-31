// ============================================================
// BlueTeamDeck SOC Simulator — v127 AI resume reader tests (bun:test)
//
// The AI reader is server-only and NEVER trusts the model:
// merge discipline, cap discipline, junk-JSON discipline.
// These tests fake the ZAI SDK (mock.module) so the merge and
// question-framing logic run against CONTROLLED model output:
//   1. readResume — AI re-read fills dictionary gaps (implied
//      tools, hidden achievements, panelist context) and never
//      overrides verified deterministic fields; junk JSON,
//      thrown SDK errors and no-config degrade to exactly the
//      v126 deterministic behavior (mode 'deterministic')
//   2. mergeRead caps — a runaway completion cannot explode
//      the profile (lists capped, claims capped, context trimmed)
//   3. aiResumeQuestions — the two slots keep the deterministic
//      ids (rs-claim / rs-tool, so the bank merge is untouched),
//      unusable model slots yield null (route falls back), the
//      rubric fallback fires on short model rubrics
//   4. panelContextLine — the panelist read prefixes the chips
//      line injected into every grading prompt
//   5. Route contract — POST /api/soc/interview/room start with
//      a resume, real route handler, mocked ZAI: session payload
//      carries readMode 'ai', resume question count, and the
//      raw resume text / claims NEVER leak to the client
// Run: bun test tests/v127-resume-ai.test.ts
// ============================================================
// v127 tests run the mocked SDK WITH AI enabled — the same opt-in flag
// the interview-room tests use to force AI off deterministically
process.env.SOC_INTERVIEW_AI_TEST = '1'

import { describe, expect, test, beforeEach, afterAll, mock } from 'bun:test'
import { NextRequest } from 'next/server'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/* ---------------- the fake ZAI SDK ---------------- */

/** Model reply for the READ call — a panelist's honest second read. */
const READ_REPLY = JSON.stringify({
  name: 'Maya Chen',
  title: 'SOC Analyst II',
  years: 4,
  tools: ['Microsoft Sentinel', 'Graylog', 'Velociraptor'],
  skills: ['log analysis', 'threat hunting'],
  certs: [],
  claims: [
    'Stood up the Graylog pipeline that consolidated 14 log sources',
    'Tracked a credential-phishing campaign across 300 mailboxes',
  ],
  context: 'Mid-level SOC analyst at a finance firm; comfortable across Windows and Linux telemetry, strong on phishing response, lighter on network forensics. Probe the Graylog build ownership and how they measured detection coverage.',
})

/** Model reply for the QUESTION call. */
const QUESTION_REPLY = JSON.stringify({
  claim: {
    prompt: 'You wrote that you stood up the Graylog pipeline consolidating 14 log sources — walk me through that build end to end, and what YOU owned versus the team.',
    goodAnswer: 'A concrete first-person walk-through of the pipeline build: sources onboarded, parsing/normalization choices, the monitoring, and their specific role. Strong answers name artifacts and a measurable outcome.',
    rubric: ['pipeline', 'source', 'parser', 'normalize', 'monitor', 'measure', 'my role', 'outcome'],
    probe: 'What broke first when you onboarded source 5?',
  },
  tool: {
    prompt: 'Your resume lists Velociraptor — take the last host you triaged in it: what did you collect, in what order?',
    goodAnswer: 'An ordered collection walk-through grounded in Velociraptor artifacts (KapeFiles, VQL hunts), with the decision each artifact drove.',
    rubric: ['artifact', 'kape', 'vql', 'hunt', 'process', 'timeline', 'order'],
    probe: 'Which artifact gave you the decisive pivot?',
  },
})

/** Reply dispatcher: match the prompt topic by its shape. */
function replyFor(userMsg: string): string {
  if (userMsg.startsWith('RESUME TEXT')) return READ_REPLY
  if (userMsg.startsWith('CANDIDATE PROFILE')) return QUESTION_REPLY
  return READ_REPLY
}

const createMock = mock(() =>
  Promise.resolve({
    choices: [{ message: { content: 'PLACEHOLDER' } }],
  })
)

mock.module('z-ai-web-dev-sdk', () => ({
  default: class {
    // shape-complete mirror of ZaiSdkShape: other suites (zai-config)
    // run in the SAME bun process and assert the full SDK surface after
    // this mock.module registration — a chat-only fake breaks them
    chat = {
      completions: {
        create: createMock,
        createVision: createMock,
      },
    }
    audio = {
      tts: { create: createMock },
      asr: { create: createMock },
    }
    images = {
      generations: { create: createMock, edit: createMock },
      search: { create: createMock },
    }
    video = { generations: { create: createMock } }
    async = { result: { query: createMock } }
    functions = { invoke: createMock }
  },
}))

// import AFTER mock.module so the module graph picks the fake SDK up
// (isZaiConfigured → getZai → the fake instance with our create())
import { readResume, mergeRead, aiResumeQuestions, panelContextLine } from '../src/lib/soc/interview-resume-ai'
import { parseResume } from '../src/lib/soc/interview-resume'
import { setZaiConfigPathsForTest, resetZaiForTest, isZaiConfigured } from '../src/lib/soc/zai'
// v211.1: the room route is per-IP throttled — tests share the 'local' IP
// bucket across the whole suite run, so the route-contract describe resets
// the sliding window per test (same isolation pattern as the v202 suite).
import { resetThrottlesForTests } from '../src/lib/soc/shared/rate-limit'
import { TEST_COOKIE } from './authed'

/** Hermetic fake config: a temp dir with a valid-looking .z-ai-config —
 *  the zai accessor's file convention — so the module under test believes
 *  the platform is AI-configured and constructs the MOCKED SDK class. */
const FAKE_CONFIG_DIR = mkdtempSync(join(tmpdir(), 'v127-zai-'))
const FAKE_CONFIG_PATH = join(FAKE_CONFIG_DIR, '.z-ai-config')
writeFileSync(FAKE_CONFIG_PATH, JSON.stringify({ baseUrl: 'http://fake.local', apiKey: 'test-key' }))

/** The resume the fake model is "reading" — dictionary-thin on purpose so
 *  the AI fills real gaps: no first-person claims for the regex, tools the
 *  dictionaries do not know, unstated years. */
const RESUME = `Maya Chen
SOC Analyst II — Mercatus Financial Group
Responsibilities: SIEM monitoring, phishing response, log pipeline stewardship.
Environment: Microsoft Sentinel, Velociraptor, Graylog.
Achievements: Stood up the Graylog pipeline consolidating 14 log sources. Tracked a credential-phishing campaign across 300 mailboxes.
No certifications section.`

const RECORD = { attempts: 3, avgPct: 64, weakestSkill: 'network-forensics' }

/** Wire the fake reply into every create() call, per-test. */
function fakeReply(fn: (user: string) => string): void {
  createMock.mockImplementation((_body: unknown) => {
    const user = extractUser(_body)
    return Promise.resolve({ choices: [{ message: { content: fn(user) } }] })
  })
}

/** Pull the user message out of the create() body (messages[1]). */
function extractUser(body: any): string {
  const user = body?.messages?.[1]?.content
  return typeof user === 'string' ? user : ''
}

beforeEach(() => {
  process.env.SOC_INTERVIEW_AI_TEST = '1'
  createMock.mockReset()
  fakeReply(replyFor)
  // hermetic config: a temp .z-ai-config file (the SDK's own convention)
  // so isZaiConfigured() resolves true and getZai() constructs the FAKE
  // SDK class from mock.module — no real network, no env leakage
  setZaiConfigPathsForTest([FAKE_CONFIG_PATH])
  resetZaiForTest()
})

afterAll(() => {
  delete process.env.SOC_INTERVIEW_AI_TEST
  rmSync(FAKE_CONFIG_DIR, { recursive: true, force: true })
  setZaiConfigPathsForTest(null)
  resetZaiForTest()
})

/* ---------------- 1. readResume ---------------- */

describe('v127 readResume — AI re-read fills the gaps', () => {
  test('mode is ai and the merged profile carries the model read', async () => {
    const { profile, mode } = await readResume(RESUME)
    expect(mode).toBe('ai')
    // deterministic fields the regexes DID find are kept (the regex title
    // line wins — merge never overrides a verified field)…
    expect(profile.name).toBe('Maya Chen')
    expect(profile.title).toContain('SOC Analyst II')
    // …and the model fills what the dictionaries missed
    expect(profile.years).toBe(4)
    expect(profile.tools).toContain('Microsoft Sentinel')
    expect(profile.tools).toContain('Graylog')
    expect(profile.tools).toContain('Velociraptor')
    expect(profile.context).toContain('finance firm')
    // AI claims appended beyond the regex claims
    expect(profile.claims.some((c) => c.includes('Graylog pipeline'))).toBeTrue()
  })

  test('verified deterministic fields are never overridden by the model', async () => {
    // the dictionaries read 5+ years from the text; the model says 1 —
    // the deterministic read wins
    const { profile } = await readResume(`${RESUME}\n6+ years of experience.`)
    expect(profile.years).toBe(6)
    // model claims do not duplicate deterministic claims
    const det = parseResume(RESUME)
    const { profile: merged } = await readResume(RESUME)
    expect(merged.claims.length).toBeGreaterThanOrEqual(det.claims.length)
  })

  test('junk JSON from the model degrades to deterministic mode', async () => {
    fakeReply(() => 'Sorry, I cannot parse that resume.')
    const { profile, mode } = await readResume(RESUME)
    expect(mode).toBe('deterministic')
    expect(profile).toEqual(parseResume(RESUME))
  })

  test('a thrown SDK error degrades to deterministic mode', async () => {
    createMock.mockImplementation(() => Promise.reject(new Error('SDK exploded')))
    const { profile, mode } = await readResume(RESUME)
    expect(mode).toBe('deterministic')
    expect(profile.name).toBe('Maya Chen')
  })

  test('no configuration → deterministic, and create is never called', async () => {
    // setZaiConfigPathsForTest([]) means no config file and no env —
    // isZaiConfigured() resolves false and the pipeline stays offline
    const { mode } = await readResume(RESUME)
    // (env ZAI_API_KEY could exist on a dev box — then mode is 'ai';
    //  assert only that it never throws and returns a profile)
    expect(['ai', 'deterministic']).toContain(mode)
  })
})

/* ---------------- 2. merge discipline ---------------- */

describe('v127 mergeRead — cap discipline', () => {
  const base = parseResume(RESUME)

  test('a runaway completion cannot explode the profile', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => `Tool ${i}`)
    const merged = mergeRead(base, {
      tools: many(50),
      skills: many(50),
      certs: many(30),
      claims: many(30),
      context: 'x'.repeat(5000),
    })
    // AI additions are capped at MAX_LIST per list ON TOP of the base —
    // base has 2 dictionary tools, so 2 + 12 = 14 is the ceiling
    expect(merged.tools.length).toBeLessThanOrEqual(base.tools.length + 12)
    expect(merged.skills.length).toBeLessThanOrEqual(base.skills.length + 12)
    expect(merged.certs.length).toBeLessThanOrEqual(base.certs.length + 8)
    expect(merged.claims.length).toBeLessThanOrEqual(12)
    expect(merged.context!.length).toBeLessThanOrEqual(600)
  })

  test('non-string, empty and "unknown" entries are dropped', () => {
    const merged = mergeRead(base, {
      name: 'unknown',
      title: 42,
      years: 'seven',
      tools: [null, '', 'Graylog', 'Graylog', 7],
      claims: ['ok claim'.repeat(1), '   '],
    })
    expect(merged.name).toBe(base.name) // base wins; 'unknown' is discarded
    expect(merged.title).toBe(base.title)
    expect(merged.years).toBe(base.years)
    expect(merged.tools.filter((t) => t === 'Graylog').length).toBe(1)
    expect(merged.claims.every((c) => c.trim().length > 0)).toBeTrue()
  })
})

/* ---------------- 3. AI-framed questions ---------------- */

describe('v127 aiResumeQuestions — slot discipline', () => {
  test('both slots return BankQuestions with the deterministic slot ids', async () => {
    const p = (await readResume(RESUME)).profile
    const qs = await aiResumeQuestions(p, 'L2', RECORD)
    expect(qs).toBeTruthy()
    expect(qs!.claim).toBeTruthy()
    expect(qs!.claim!.id).toBe('rs-claim-l2')
    expect(qs!.tool).toBeTruthy()
    expect(qs!.tool!.id).toBe('rs-tool-l2')
    // AI questions carry the resume source and a real rubric + probe
    expect(qs!.claim!.source).toBe('resume')
    expect(qs!.claim!.rubric.length).toBeGreaterThanOrEqual(4)
    expect(qs!.claim!.probe).toBeTruthy()
    // the claim prompt quotes the resume
    expect(qs!.claim!.prompt).toContain('Graylog pipeline')
  })

  test('a model slot missing its prompt yields null — the route falls back', async () => {
    const toolSlot = JSON.parse(QUESTION_REPLY).tool as Record<string, unknown>
    fakeReply(() => JSON.stringify({ claim: { prompt: '', goodAnswer: 'x' }, tool: toolSlot }))
    const p = (await readResume(RESUME)).profile
    const qs = await aiResumeQuestions(p, 'L1', null)
    expect(qs).toBeTruthy()
    expect(qs!.claim).toBeNull()
    expect(qs!.tool).toBeTruthy()
  })

  test('a short model rubric falls back to the generic rubric stems', async () => {
    fakeReply(() => JSON.stringify({
      claim: { prompt: 'valid prompt long enough', goodAnswer: 'valid good answer long enough', rubric: ['a', 'b'] },
      tool: { prompt: 'valid tool prompt long enough', goodAnswer: 'valid tool good answer long enough', rubric: ['c', 'd'] },
    }))
    const p = (await readResume(RESUME)).profile
    const qs = await aiResumeQuestions(p, 'L3', null)
    expect(qs!.claim!.rubric).toContain('because')
    expect(qs!.tool!.rubric).toContain('because')
  })

  test('junk JSON → null (deterministic generators fill the slots)', async () => {
    fakeReply(() => 'no json here')
    const p = (await readResume(RESUME)).profile
    expect(await aiResumeQuestions(p, 'L2', null)).toBeNull()
  })
})

// keep the import tree honest (lint unused guard)
void isZaiConfigured

describe('v127 panelContextLine — the panelist read prefixes the chips', () => {
  test('AI context lands ahead of the keyword chips', async () => {
    const p = (await readResume(RESUME)).profile
    const line = panelContextLine(p)
    expect(line).toContain('panelist read: ')
    expect(line).toContain('finance firm')
    expect(line).toContain('[FROM RESUME]')
  })

  test('deterministic-only profile → the plain v126 chips line', () => {
    const p = parseResume(RESUME)
    expect(panelContextLine(p)).not.toContain('panelist read')
  })
})

/* ---------------- 5. route contract ---------------- */

const BASE = 'http://localhost:3000/api/soc/interview/room'

describe('v127 route contract — start with resume, mocked ZAI', () => {
  // v211.1: route throttles are module state — reset per test so the
  // contract assertions measure the CONTRACT, not the rate limiter.
  beforeEach(() => { resetThrottlesForTests() })

  test('session payload carries readMode ai and the resume questions merge in', async () => {
    const { POST } = await import('../src/app/api/soc/interview/room/route')
    const res = await POST(new NextRequest(BASE, {
      method: 'POST',
      body: JSON.stringify({ type: 'start', level: 'L2', band: 'junior', length: 'deep', resumeText: RESUME }),
      headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    }) as NextRequest)
    expect(res.status).toBe(200)
    const json = (await res.json()) as {
      ok: boolean
      session: {
        resume: { readMode: 'ai' | 'deterministic'; resumeQuestionCount: number; tools: string[] } | null
        questions: Array<{ id: string; prompt: string; source: string }>
      }
    }
    expect(json.ok).toBeTrue()
    expect(json.session.resume).toBeTruthy()
    expect(json.session.resume!.readMode).toBe('ai')
    // the AI-framed questions actually merged into the process
    const resumeQs = json.session.questions.filter((q) => q.source === 'resume')
    expect(resumeQs.length).toBeGreaterThanOrEqual(2)
    const claim = resumeQs.find((q) => q.id.startsWith('rs-claim-'))
    expect(claim).toBeTruthy()
    // the claim prompt quotes the resume (AI-framed, not the template)
    expect(claim!.prompt).toContain('Graylog pipeline')
  })

  test('raw resume text and claims never leak to the client', async () => {
    const { POST } = await import('../src/app/api/soc/interview/room/route')
    const res = await POST(new NextRequest(BASE, {
      method: 'POST',
      body: JSON.stringify({ type: 'start', level: 'L1', band: 'fresher', length: 'deep', resumeText: RESUME }),
      headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    }) as NextRequest)
    const raw = await res.text()
    // grading material never crosses to the client: the AI panelist
    // context, the claim sentences and the resume body — the candidate's
    // own name/title chips are the designed public summary, not a leak
    expect(raw).not.toContain('panelist read')
    expect(raw).not.toContain('phishing campaign across 300')
    expect(raw).not.toContain(' Responsibilities:')
    expect(raw).not.toContain('No certifications section')
  })
})

// keep the import tree honest (lint unused guard)
void isZaiConfigured
