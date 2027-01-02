import { NextRequest, NextResponse } from 'next/server'
import { SOC_EXAMS, passMark } from '@/lib/soc/academy-exams'
import { resolveExam } from '@/lib/soc/academy-exam-variants'
import { parseExamRef, isExamLevel, isLevelCheckVariant } from '@/lib/soc/academy-exam-level'
import { passMarkAt } from '@/lib/soc/academy-exam-registry'
import type { QuizGradeResult } from '@/lib/soc/academy-quiz-types'
import { completeQuiz } from '@/lib/soc/store'
import { newAttemptSeed, parseAttemptSeed, attemptQuestionOrder, attemptOptionOrder, canonicalizeAttemptAnswers } from '@/lib/soc/attempt-order'
// v213 (MULTIUSER + C1–C4): the actor + the per-user attempt lifecycle
import { userForRequest } from '@/lib/soc/auth'
import { createExamAttempt, finishExamAttempt, examAttemptsFor, academySliceOf, issueCertificateFor } from '@/lib/soc/academy-user'
// v213 (A1): the PBQ engine + the exam shape
import { pbqBankFor } from '@/lib/soc/pbq'
import { pbqToView, gradePbq, canonicalizePbqAnswer } from '@/lib/soc/pbq/engine'
import { buildServedPaper, mcqWire, mcqCanonical, modeSeparation, type ServedPaper } from '@/lib/soc/pbq/serve'
import { passedExam, scaledScoreOf, cooldownState, CERT_TIME_LIMIT_SEC, PBQ_SECTION_PASS_PCT, passPctForLevel, paperLevel } from '@/lib/soc/pbq/exam-shape'
import type { PbqGrade } from '@/lib/soc/pbq/types'
// v213 (G3 + C6): certificate issuance — course complete + capstone + exam pass
import { examMetaById } from '@/lib/soc/academy-exam-registry'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'
import { courseStatus } from '@/lib/soc/academy-progress'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

/** AUDIT 2026-12-31 (MUST 3): network grace on top of the cert time
 *  limit — a submission a few seconds late (slow uplink) is graded, a
 *  submission past the grace window is a timeout. */
const CERT_DEADLINE_GRACE_SEC = 60

/**
 * Certification-exam delivery + grading (SERVER-SIDE ONLY).
 *
 * ── v213 learner contract (mode=practice|cert) ────────────────────
 * GET  ?id=easy|medium|hard|wire|cloud|det|cti[&level=L1..L3][&mode=practice|cert]
 *      → the C1 paper: a PBQ section FIRST (L1→4 / L2→5 / L3→6
 *      items from the exam's ≥12 PBQ pool), then 60 scenario MCQs
 *      sampled from the full bank with C4 no-replacement against
 *      the learner's previous attempt — everything U2-seeded
 *      (question order + options permute per attempt).
 *      mode=cert requires a signed-in learner (per-user attempts,
 *      cooldowns, certificates); it mints an ExamAttempt row the
 *      client autosaves drafts against and enforces the C2
 *      cooldown (2 consecutive failed cert attempts → 24h lockout,
 *      HTTP 429 + until-timestamp).
 *      mode=practice works anonymously (stateless, seed-deterministic).
 *
 * POST { id, mode, seed, attemptId?, answers, pbq }
 *      → MCQ graded per U2 (server-authoritative un-permutation) +
 *      PBQ graded per rubric with PARTIAL CREDIT (A1). The C3 pass
 *      rule applies: ≥70% overall AND ≥60% of the PBQ points.
 *      G4 scaled score: 100–900 with 750 = the 70% line. Best
 *      score banks under exam:<id>:v2 as a percentage (and
 *      per-user for signed-in learners — MULTIUSER).
 *
 * ── legacy contract (NO mode — programmatic surface) ─────────────
 * GET  without mode → the full bank, answers stripped (tests, the
 *      voice tutor, e2e smoke). POST {id, answers, seed} grades the
 *      full canonical bank and banks the raw count under exam:<id>.
 *      Unchanged from v211.2.
 */
function resolveGet(id: string, level: string | null) {
  // combined ref form (?id=wire@L1) — an @ref is all-or-nothing: an
  // unknown exam or an invalid suffix 404s right here.
  const parsedRef = parseExamRef(id)
  if (parsedRef.level) return resolveExam(id)
  // explicit ?level= param: ignored for tier gates, honored for
  // specialists — but a NONSENSE level string (L9) is treated as "no
  // level" (the base paper), never a different paper than the id asked
  if (level && parsedRef.examId) {
    const isSpecialist = ['wire', 'cloud', 'det', 'cti'].includes(parsedRef.examId)
    if (isSpecialist && isExamLevel(level)) return resolveExam(`${parsedRef.examId}@${level}`)
  }
  return resolveExam(id)
}

// ---------------- the v213 paper (GET) ----------------
export async function GET(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'exam', auth: 'user' })
  if (!g.ok) return g.response!

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id') ?? ''
  const level = searchParams.get('level')
  const mode = searchParams.get('mode')
  const resolved = resolveGet(id, level)
  if (!resolved) return NextResponse.json({ ok: false, message: 'exam not found' }, { status: 404 })
  const { exam, level: lvl } = resolved

  // ---- legacy contract: ADMIN ONLY (closes the full-bank answer-key oracle
  // that bypassed practice/cert separation for learners and guests) ----
  const actor = await userForRequest(req)
  if (mode !== 'practice' && mode !== 'cert') {
    if (!actor || actor.role !== 'ADMIN') {
      return NextResponse.json({
        ok: false,
        code: 'mode-required',
        message: 'Specify mode=practice or mode=cert. Unscoped full-bank access is restricted to administrators.',
      }, { status: 403 })
    }
    const seed = newAttemptSeed()
    const order = attemptQuestionOrder(exam.questions.length, seed)
    const questions = order.map((qi) => {
      const q = exam.questions[qi]
      const opts = attemptOptionOrder(q.options.length, seed, qi)
      return {
        q: q.q,
        options: opts.map((oi) => q.options[oi]),
        topic: q.topic,
        ...(q.caseFile ? { caseFile: q.caseFile } : {}),
      }
    })
    return NextResponse.json({
      ok: true, id: exam.id, level: lvl ?? null,
      levelCheck: isLevelCheckVariant(parseExamRef(exam.id).examId, lvl),
      issuesCertificate: !isLevelCheckVariant(parseExamRef(exam.id).examId, lvl),
      name: exam.name, difficulty: exam.difficulty,
      tier: exam.tier, blurb: exam.blurb, passPct: exam.passPct, passMark: passMark(exam),
      xpPerCorrect: exam.xpPerCorrect, total: exam.questions.length,
      topics: Array.from(new Set(exam.questions.map((q) => q.topic))), seed, questions,
    })
  }

  // ---- v213 paper: C4 sampling + C2 mode gates ----
  if (mode === 'cert' && !actor) {
    return NextResponse.json({ ok: false, message: 'Sign in to take a certification attempt — practice mode is open to everyone.', needAuth: true }, { status: 401 })
  }
  const pbqPool = pbqBankFor(parseExamRef(exam.id).examId) ?? []
  if (!pbqPool.length) {
    return NextResponse.json({ ok: false, message: 'this exam has no performance section yet' }, { status: 404 })
  }

  let previous: ServedPaper | null = null
  let cooldown: { blocked: boolean; untilMs: number | null } = { blocked: false, untilMs: null }
  if (actor) {
    const past = await examAttemptsFor(actor, exam.id)
    // C2 cooldown reads SUBMITTED cert attempts only — an in-flight draft
    // never counts as a fail (practice never locks you out either)
    const certFacts = past
      .filter((a) => a.mode === 'cert' && a.status === 'submitted')
      .map((a) => ({ passed: !!a.passed, startedAtMs: a.startedAt.getTime() }))
    cooldown = cooldownState(certFacts)
    if (mode === 'cert' && cooldown.blocked) {
      return NextResponse.json({
        ok: false,
        message: 'Certification cooldown active — two failed attempts in a row lock the paper for 24 hours. Practice mode stays open.',
        cooldownUntil: cooldown.untilMs,
      }, { status: 429 })
    }
    // C4: the newest attempt's served set is what the NEXT attempt avoids
    const newest = past[0]
    if (newest?.served) {
      try { previous = JSON.parse(newest.served) as ServedPaper } catch { previous = null }
    }
  }

  // AUDIT 2026-12-31 (MUST 3 — locked window): a refresh must NEVER
  // reset the certification clock or mint a fresh paper. While the
  // learner's open cert attempt is inside the time limit, GET hands
  // back the SAME attempt (same seed, same pinned served set); once it
  // is past the deadline the attempt is closed as a timeout and a new
  // one may start.
  let seed = newAttemptSeed()
  let served: ServedPaper | null = null
  let attemptId: string | null = null
  let reused = false
  let openStartedAtMs: number | null = null
  let remainingSec: number | null = mode === 'cert' ? CERT_TIME_LIMIT_SEC : null
  if (actor && mode === 'cert') {
    const open = (await examAttemptsFor(actor, exam.id)).find((r) => r.mode === 'cert' && r.status === 'open')
    if (open) {
      const elapsedSec = (Date.now() - open.startedAt.getTime()) / 1000
      if (elapsedSec <= CERT_TIME_LIMIT_SEC + CERT_DEADLINE_GRACE_SEC) {
        try {
          const pinned = JSON.parse(open.served) as ServedPaper
          if (Array.isArray(pinned.mcq) && Array.isArray(pinned.pbq)) {
            served = pinned
            seed = open.seed
            attemptId = open.id
            reused = true
            openStartedAtMs = open.startedAt.getTime()
            remainingSec = Math.max(0, Math.round(CERT_TIME_LIMIT_SEC - elapsedSec))
          }
        } catch { /* corrupt row — fall through to a fresh attempt */ }
      } else {
        // past the deadline: close it as a timeout so it cannot be
        // submitted later or reused as an open window
        await finishExamAttempt(actor, open.id, {
          score: 0, total: 0, pbqScore: 0, pbqTotal: 0, passed: false, scaledScore: 0,
          sections: { mcq: { got: 0, total: 0 }, pbq: { got: 0, total: 0 } },
          topicBreakdown: [], durationSec: Math.round(elapsedSec),
        }).catch(() => null)
      }
    }
  }
  if (!served) {
    served = buildServedPaper(exam.questions, pbqPool, exam.tier, lvl, seed, previous, mode)
  }
  const questions = mcqWire(exam.questions, served, seed)
  const servedPbqs = served.pbq.map((pid) => pbqPool.find((p) => p.id === pid)!).filter(Boolean)
  const pbqPoints = servedPbqs.reduce((s, p) => s + p.points, 0)
  // G1: the level-relative pass mark — L1 70% / L2 60% / L3 50%, with the
  // PBQ gate (≥60% of the performance points) at every level
  const paperLvl = paperLevel(exam.tier, lvl)
  const passPctLvl = passPctForLevel(paperLvl)

  if (actor && !reused) {
    // the attempt row is the autosave target + the history entry (G4);
    // it pins the served set so POST grades EXACTLY what was served
    attemptId = await createExamAttempt(actor, exam.id, mode, seed, served).catch(() => null)
    openStartedAtMs = Date.now()
  }
  return NextResponse.json({
    ok: true,
    id: exam.id,
    level: lvl ?? null,
    // Specialist level variants are shared-pool level checks: they
    // record a completion, never a certificate (core exams only).
    levelCheck: isLevelCheckVariant(parseExamRef(exam.id).examId, lvl),
    issuesCertificate: !isLevelCheckVariant(parseExamRef(exam.id).examId, lvl),
    name: exam.name,
    difficulty: exam.difficulty,
    tier: exam.tier,
    mode,
    reused,
    paperLevel: paperLvl,
    attemptId,
    startedAt: mode === 'cert' && openStartedAtMs ? new Date(openStartedAtMs).toISOString() : null,
    remainingSec,
    // AUDIT 2026-12-31 (MUST 2): the truth about mode separation at this
    // catalogue depth — the UI must not claim disjoint banks when the
    // flag is false (real banks today: mcq false / pbq false).
    modeSeparated: modeSeparation(exam.questions.length, pbqPool.length),
    timeLimitSec: mode === 'cert' ? CERT_TIME_LIMIT_SEC : null,
    blurb: exam.blurb,
    passPct: passPctLvl,
    passMark: Math.ceil((served.mcq.length + pbqPoints) * passPctLvl),
    pbqPassMark: Math.ceil(pbqPoints * PBQ_SECTION_PASS_PCT),
    xpPerCorrect: exam.xpPerCorrect,
    total: served.mcq.length + pbqPoints,
    mcqCount: served.mcq.length,
    pbqPoints,
    pbq: servedPbqs.map((p) => pbqToView(p, seed)),
    topics: Array.from(new Set(exam.questions.map((q) => q.topic))),
    seed,
    questions: questions.map(({ view }) => view),
  })
}

// ---------------- grading (POST) ----------------
export async function POST(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'exam-post' })
  if (!g.ok) return g.response!
  let body: { id?: string; mode?: unknown; answers?: unknown; seed?: unknown; pbq?: unknown; attemptId?: unknown }
  try {
    body = g.body as { id?: string; mode?: unknown; answers?: unknown; seed?: unknown; pbq?: unknown; attemptId?: unknown }
  } catch {
    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })
  }
  const resolved = resolveExam(body.id ?? '')
  if (!resolved) return NextResponse.json({ ok: false, message: 'exam not found' }, { status: 404 })
  const { exam, level } = resolved
  const mode = body.mode === 'cert' ? 'cert' : body.mode === 'practice' ? 'practice' : null

  const actor = await userForRequest(req)
  // ---- legacy grading: ADMIN ONLY (closes full-bank answerIndex/explain oracle) ----
  if (!mode) {
    if (!actor || actor.role !== 'ADMIN') {
      return NextResponse.json({
        ok: false,
        code: 'mode-required',
        message: 'Specify mode=practice or mode=cert. Unscoped full-bank grading is restricted to administrators.',
      }, { status: 403 })
    }
    const total = exam.questions.length
    const optionCount = exam.questions[0]?.options.length ?? 0
    // -1 = unanswered (counts as wrong); valid picks are 0..optionCount-1
    if (!Array.isArray(body.answers) || body.answers.length !== total
      || body.answers.some((a) => !Number.isInteger(a) || (a as number) < -1 || (a as number) >= optionCount)) {
      return NextResponse.json({ ok: false, message: 'invalid answers array' }, { status: 400 })
    }
    const answers = body.answers as number[]
    const seed = parseAttemptSeed(body.seed)
    const canonical = seed
      ? canonicalizeAttemptAnswers(answers, total, exam.questions.map((q) => q.options.length), seed)
      : answers
    const results: QuizGradeResult[] = seed
      ? attemptQuestionOrder(total, seed).map((qi) => {
          const q = exam.questions[qi]
          const optOrder = attemptOptionOrder(q.options.length, seed, qi)
          return { correct: canonical[qi] === q.answer, answerIndex: optOrder.indexOf(q.answer), explain: q.explain }
        })
      : exam.questions.map((q, i) => ({ correct: canonical[i] === q.answer, answerIndex: q.answer, explain: q.explain }))
    const score = results.filter((r) => r.correct).length
    const need = level ? passMarkAt(parseExamRef(exam.id).examId as never, level) : passMark(exam)
    const storageKey = `exam:${exam.id}`
    const r = await completeQuiz(storageKey, score, total, exam.xpPerCorrect, actor)
    const topics = new Map<string, { got: number; total: number }>()
    exam.questions.forEach((q, i) => {
      const t = topics.get(q.topic) ?? { got: 0, total: 0 }
      t.total++
      if (results[i].correct) t.got++
      topics.set(q.topic, t)
    })
    return NextResponse.json({
      ok: true, id: storageKey.replace(/^exam:/, ''), score, total, passMark: need, passed: score >= need,
      results, topics: [...topics.entries()].map(([topic, v]) => ({ topic, ...v })).sort((a, b) => a.got / a.total - b.got / b.total),
      xpDelta: r.xpDelta ?? 0, message: r.message,
    })
  }

  // ---- v213 grading: PBQ (partial credit) + 60 MCQ, C3 pass, G4 scaled ----
  if (mode === 'cert' && !actor) {
    return NextResponse.json({ ok: false, message: 'certification attempts require a signed-in learner', needAuth: true }, { status: 401 })
  }
  const seed = parseAttemptSeed(body.seed)
  if (!seed) return NextResponse.json({ ok: false, message: 'a v213 attempt must submit its seed' }, { status: 400 })

  // rebuild the served paper exactly as GET did. Signed-in attempts pin
  // the served set in their row (sampling used the learner's previous
  // attempt — a seed-only rebuild could pick a DIFFERENT 60).
  let served: ServedPaper | null = null
  let attemptRow: Awaited<ReturnType<typeof examAttemptsFor>>[number] | null = null
  if (actor) {
    if (typeof body.attemptId !== 'string') {
      return NextResponse.json({ ok: false, message: 'signed-in attempts must submit against their attempt id' }, { status: 400 })
    }
    const rows = await examAttemptsFor(actor, exam.id)
    attemptRow = rows.find((r) => r.id === body.attemptId && r.status === 'open') ?? null
    if (!attemptRow) return NextResponse.json({ ok: false, message: 'attempt not found or already submitted' }, { status: 404 })
    if (attemptRow.mode !== mode || attemptRow.seed !== seed) {
      return NextResponse.json({ ok: false, message: 'attempt mode or seed mismatch' }, { status: 400 })
    }
    // AUDIT 2026-12-31 (MUST 3 — server-side deadline): the certification
    // window is enforced HERE from the attempt row's startedAt — never
    // from client state. A submission past the limit (+ network grace)
    // closes the attempt as a timeout: nothing is graded, nothing is
    // banked, no certificate can issue.
    if (mode === 'cert') {
      const elapsedSec = (Date.now() - attemptRow.startedAt.getTime()) / 1000
      if (elapsedSec > CERT_TIME_LIMIT_SEC + CERT_DEADLINE_GRACE_SEC) {
        await finishExamAttempt(actor, attemptRow.id, {
          score: 0, total: 0, pbqScore: 0, pbqTotal: 0, passed: false, scaledScore: 0,
          sections: { mcq: { got: 0, total: 0 }, pbq: { got: 0, total: 0 } },
          topicBreakdown: [], durationSec: Math.round(elapsedSec),
        }).catch(() => null)
        return NextResponse.json({
          ok: false,
          code: 'cert-deadline',
          message: `Certification time limit exceeded — the ${Math.round(CERT_TIME_LIMIT_SEC / 60)}-minute window is enforced server-side. This attempt is recorded as a timeout; start a new attempt.`,
        }, { status: 409 })
      }
    }
    try { served = JSON.parse(attemptRow.served) as ServedPaper } catch { served = null }
  }
  const pbqPool = pbqBankFor(parseExamRef(exam.id).examId) ?? []
  if (!served) {
    // anonymous practice (stateless): the previous set is null and the
    // seed alone rebuilds the paper
    served = buildServedPaper(exam.questions, pbqPool, exam.tier, level, seed, null, mode)
  }
  const servedPbqs = served.pbq.map((pid) => pbqPool.find((p) => p.id === pid)!).filter(Boolean)
  const pbqPoints = servedPbqs.reduce((s, p) => s + p.points, 0)

  // MCQ: submitted in attempt order (displayed options) → bank canonical
  if (!Array.isArray(body.answers) || body.answers.length !== served.mcq.length
    || body.answers.some((a) => !Number.isInteger(a) || (a as number) < -1 || (a as number) >= 4)) {
    return NextResponse.json({ ok: false, message: 'invalid answers array' }, { status: 400 })
  }
  const canonical = mcqCanonical(exam.questions, served, seed, body.answers as number[])
  const wire = mcqWire(exam.questions, served, seed)
  const mcqResults: QuizGradeResult[] = wire.map(({ bankIdx }) => {
    const q = exam.questions[bankIdx]!
    const optOrder = attemptOptionOrder(q.options.length, seed, bankIdx)
    return {
      correct: canonical.get(bankIdx) === q.answer,
      answerIndex: optOrder.indexOf(q.answer),
      explain: q.explain,
    }
  })
  const mcqGot = mcqResults.filter((r) => r.correct).length

  // PBQ: per-rubric partial credit (A1), inverting opaque attempt IDs first
  const pbqAnswers = (body.pbq ?? {}) as Record<string, unknown>
  const pbqGrades: PbqGrade[] = servedPbqs.map((p) => {
    const raw = (pbqAnswers[p.id] ?? null) as never
    return gradePbq(p, canonicalizePbqAnswer(p, seed, raw))
  })
  const pbqEarned = pbqGrades.reduce((s, g) => s + g.earned, 0)

  const total = served.mcq.length + pbqPoints
  const earned = mcqGot + pbqEarned
  // G1: the pass line is level-relative (L1 70% / L2 60% / L3 50%); the
  // scaled map shifts with it so 750 always = pass
  const paperLvl = paperLevel(exam.tier, level)
  const passPctLvl = passPctForLevel(paperLvl)
  const passed = passedExam({ earned: mcqGot, possible: served.mcq.length }, { earned: pbqEarned, possible: pbqPoints }, passPctLvl)
  const scaled = scaledScoreOf(earned, total, passPctLvl)

  // bank the best score as a percentage under the v2 key
  const pct = Math.round((earned / total) * 100)
  const storageKey = `exam:${exam.id}:v2`
  const r = await completeQuiz(storageKey, pct, 100, exam.xpPerCorrect, actor)

  // G4: the domain distribution (topic breakdown) for the result screen +
  // the persisted attempt — computed BEFORE the attempt closes so the row
  // carries the same distribution the learner sees
  const topics = new Map<string, { got: number; total: number }>()
  wire.forEach(({ bankIdx }, i) => {
    const q = exam.questions[bankIdx]!
    const t = topics.get(q.topic) ?? { got: 0, total: 0 }
    t.total++
    if (mcqResults[i].correct) t.got++
    topics.set(q.topic, t)
  })

  // C6 + G3: ONLY certification-mode (mode === 'cert') passed attempts on
  // a CORE exam (bare id, disjoint practice/cert pools) issue
  // certificates — practice runs never mint credentials, and neither do
  // specialist level variants: their shared-pool papers are level
  // checks, so a pass records a level-check completion (the attempt row
  // + banked score above) and explicitly issues no certificate.
  const baseExamId = parseExamRef(exam.id).examId
  const levelCheck = isLevelCheckVariant(baseExamId, level)
  let credential: { id: string; issuedAt: string; isNew: boolean } | null = null
  let certificatePending: { reason: 'signin' | 'course' | 'guest'; coursePct?: number } | null = null
  const levelCheckRecord = passed && mode === 'cert' && levelCheck
    ? {
        recorded: true as const,
        examId: baseExamId,
        level,
        certificateIssued: false as const,
        message: 'Level-check completion recorded. Specialist level variants draw practice and certification from a shared shuffled pool, so they do not issue certificates — pass the core exam (disjoint pools) with the course complete to earn the certificate.',
      }
    : null
  if (passed && mode === 'cert' && !levelCheck) {
    const meta = examMetaById(baseExamId as never)
    const track = meta ? ACADEMY_TRACKS.find((t) => t.code === meta.certifies) : undefined
    if (!actor) {
      certificatePending = { reason: 'signin' }
    } else if (actor.isGuest) {
      certificatePending = { reason: 'guest' }
    } else if (meta && track) {
      const slice = await academySliceOf(actor)
      const status = courseStatus(track, slice)
      if (status.complete) {
        const issued = await issueCertificateFor(actor, baseExamId, meta.certificate, meta.certifies, pct, scaled, attemptRow?.id)
        credential = { id: issued.id, issuedAt: issued.issuedAt.toISOString(), isNew: issued.isNew }
      } else {
        certificatePending = { reason: 'course', coursePct: status.pct }
      }
    }
  }

  // close the per-user attempt (autosave target + history + cooldown input)
  if (actor && attemptRow) {
    const durationSec = Math.max(0, Math.round((Date.now() - attemptRow.startedAt.getTime()) / 1000))
    await finishExamAttempt(actor, attemptRow.id, {
      score: Math.round(earned * 100) / 100, total, pbqScore: pbqEarned, pbqTotal: pbqPoints,
      passed, scaledScore: scaled,
      sections: { mcq: { got: mcqGot, total: served.mcq.length }, pbq: { got: pbqEarned, total: pbqPoints } },
      topicBreakdown: [...topics.entries()].map(([topic, v]) => ({ topic, ...v })),
      durationSec,
    }).catch((err) => { console.error('[api/soc/academy/exam] finishExamAttempt failed:', err) })
  }

  return NextResponse.json({
    ok: true,
    id: parseExamRef(exam.id).examId,
    mode,
    level: level ?? null,
    paperLevel: paperLvl,
    score: Math.round(earned * 100) / 100,
    total,
    scaledScore: scaled,
    passPct: passPctLvl,
    passMark: Math.ceil(total * passPctLvl),
    passed,
    // G3/C6: the certificate outcome of this attempt (core exams);
    // levelCheckRecord is the variant outcome — never a credential
    levelCheck,
    issuesCertificate: !levelCheck,
    credential,
    certificatePending,
    levelCheckRecord,
    // C3 visibility: which section failed if any
    sections: {
      mcq: { got: mcqGot, total: served.mcq.length },
      pbq: { got: Math.round(pbqEarned * 100) / 100, total: pbqPoints, passPct: PBQ_SECTION_PASS_PCT },
    },
    results: mcqResults,
    pbqGrades,
    topics: [...topics.entries()].map(([topic, v]) => ({ topic, ...v })).sort((a, b) => a.got / b.total - b.got / b.total),
    xpDelta: r.xpDelta ?? 0,
    message: r.message,
  })
}
