// ============================================================
// v54 live probe — the lesson-completion gate, end to end,
// against the RUNNING dev server:
//   1. a naked lesson-complete click must be REJECTED (no checkpoint)
//   2. passing the real server-graded knowledge check must bank XP
//   3. the SAME click must then succeed with ZERO click XP
//   4. the career record must show the lesson (and the verified count move)
// Run: bun scripts/probe-v54-gate.ts   (dev server on :3000)
// ============================================================
import { lessonQuiz } from '../src/lib/soc/academy-quiz-bank'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'

const BASE = 'http://localhost:3000'
const POST = (body: unknown) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

let failures = 0
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures++
}

// ---- 1. pick the first lesson that is not yet completed on this profile
// (warm-up fetch first: the profile is LIVE — the user can earn XP between
// snapshots, so later XP math asserts the sound invariant, not a strict equals)
await fetch(`${BASE}/api/soc/state`)
const stateRes = await fetch(`${BASE}/api/soc/state`)
const state = await stateRes.json()
const p = state.progress as { xp: number; lessonsDone: string[]; quizScores: Record<string, number> }
const doneSet = new Set(p.lessonsDone)
let target: { track: string; id: string } | null = null
for (const t of ACADEMY_TRACKS) {
  for (const l of t.lessons) {
    if (!doneSet.has(l.id)) { target = { track: t.code, id: l.id }; break }
  }
  if (target) break
}
if (!target) { console.log('FAIL no undone lesson available for the probe'); process.exit(1) }
console.log(`probe lesson: ${target.track} / ${target.id} (profile XP before: ${p.xp})`)

// ---- 2. the naked click must be rejected by the server gate
const reject = (await (await fetch(`${BASE}/api/soc/action`, POST({ type: 'lesson-complete', lessonId: target.id }))).json()) as { ok: boolean; message?: string }
check('naked click rejected', reject.ok === false && /Checkpoint/.test(reject.message ?? ''), reject.message ?? '(no message)')

// ---- 3. pass the real knowledge check (correct answers from the bank)
const entry = lessonQuiz(target.id)
if (!entry) { console.log(`FAIL no KC banked for ${target.id}`); process.exit(1) }
const answers = entry.questions.map((q) => q.answer)
const quiz = (await (await fetch(`${BASE}/api/soc/academy/quiz`, POST({ kind: 'lesson', id: target.id, answers }))).json()) as { ok: boolean; score: number; total: number; passed: boolean; xpDelta?: number }
check('knowledge check passed (server-graded)', quiz.ok === true && quiz.passed === true && quiz.score === quiz.total, `${quiz.score}/${quiz.total} · +${quiz.xpDelta ?? 0} XP`)

// ---- 4. the same click now succeeds — with ZERO completion XP
const complete = (await (await fetch(`${BASE}/api/soc/action`, POST({ type: 'lesson-complete', lessonId: target.id }))).json()) as { ok: boolean; message?: string; xpDelta?: number }
check('completion succeeds after the checkpoint', complete.ok === true, complete.message ?? '')
check('no click XP (XP comes from the check only)', (complete.xpDelta ?? 0) === 0, `xpDelta=${complete.xpDelta ?? 0}`)

// ---- 5. the career record reflects it, and the XP math is honest
const after = (await (await fetch(`${BASE}/api/soc/state`)).json()) as typeof state
const ap = after.progress as typeof p
const inDone = ap.lessonsDone.includes(target.id)
const xpGain = ap.xp - p.xp
check('lesson banked on the career record', inDone)
check('XP gain covers the graded check (completion adds 0)', xpGain >= (quiz.xpDelta ?? 0) && (complete.xpDelta ?? 0) === 0, `before=${p.xp} after=${ap.xp} gain=${xpGain} (check paid ${quiz.xpDelta ?? 0}, completion paid ${complete.xpDelta ?? 0})`)

console.log(failures === 0 ? '\nGATE PROBE: ALL GREEN' : `\nGATE PROBE: ${failures} FAILURE(S)`)
process.exit(failures === 0 ? 0 : 1)
