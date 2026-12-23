// ============================================================
// BlueTeamDeck SOC Simulator — v180 Task Room model.
//
// The training-platform lesson experience the learner asked for —
// modeled on TryHackMe's numbered-task rooms and the same room
// pattern used across training sites: every lesson becomes a
// ROOM of numbered tasks built from the lesson's OWN detailed
// topic content.
//
//   Task 01  Brief                     (why this lesson exists)
//   Task 02  <topic section 1>         + inline question(s)
//   Task 03  <topic section 2>          + inline question(s)
//   …one task per topic section, full reading content
//   Task NN  Normal vs suspicious       (the lesson's own detail
//   Task NN  The evidence you'll see     material as its own
//   Task NN  Worked investigation        tasks, in the same order
//   Task NN  Common mistakes            the lesson studio walks
//   Task NN  Guided practice            them)
//   Task NN  Interview prep
//   Task NN  Tips & references
//   Task NN  Summary
//   Task NN  Complete the room
//
// The lesson's existing server-graded knowledge-check questions
// sit INLINE under the topic task that teaches them — one at a
// time, graded on the server, retry until correct — instead of
// a new question bank per module or lesson. Rooms DERIVE from
// TrackLesson (never hand-maintained) so they can never drift
// from the curriculum barrel.
// ============================================================
import type { TrackLesson } from './academy-types'
import { LESSON_KC_QUESTIONS } from './academy-quiz-types'

/** One numbered task of a lesson's room. */
export type RoomTaskKind =
  | 'brief' | 'topic' | 'baseline' | 'evidence' | 'worked'
  | 'mistakes' | 'practice' | 'interview' | 'extras' | 'summary' | 'finish'

export interface RoomTask {
  /** task position, 1-based (the number the learner sees) */
  n: number
  kind: RoomTaskKind
  title: string
  /** topic tasks: the lesson section this task teaches */
  secIdx?: number
  /** knowledge-check bank question indices answered inline under this task */
  qs: number[]
}

/** the lesson's skill-detail blocks, in room order (same order the
 *  lesson studio walks them — the room just gives each one a task) */
const SKILL_TASKS: Array<{ kind: RoomTaskKind; when: (l: TrackLesson) => boolean; title: string }> = [
  { kind: 'baseline', when: (l) => !!l.baseline?.length, title: 'Normal vs suspicious' },
  { kind: 'evidence', when: (l) => !!l.evidence?.length, title: 'The evidence you will actually see' },
  { kind: 'worked', when: (l) => !!l.worked, title: 'Worked investigation' },
  { kind: 'mistakes', when: (l) => !!l.mistakes?.length, title: 'Common mistakes' },
  { kind: 'practice', when: (l) => !!l.practice, title: 'Guided practice' },
  { kind: 'interview', when: (l) => !!l.interview?.length, title: 'Interview prep' },
  { kind: 'extras', when: (l) => !!(l.tips.length || l.refs?.length || l.takeaway || l.killChain?.length), title: 'Tips & references' },
  { kind: 'summary', when: (l) => !!l.summary, title: 'Summary' },
]

/**
 * Build the room's task list from the lesson. Deterministic and pure:
 * same lesson in, same numbered tasks out. The LESSON_KC_QUESTIONS
 * knowledge-check questions are distributed evenly across the topic
 * tasks (each question lands under the section that teaches it, in
 * bank order) so the room needs no question content of its own.
 */
export function buildRoomTasks(lesson: TrackLesson): RoomTask[] {
  // placeholder n:0 — renumbered below so callers never see stale numbers
  const tasks: RoomTask[] = [{ n: 0, kind: 'brief', title: 'Brief', qs: [] }]
  lesson.sections.forEach((sec, i) => tasks.push({ n: 0, kind: 'topic', title: sec.h, secIdx: i, qs: [] }))
  for (const s of SKILL_TASKS) {
    if (s.when(lesson)) tasks.push({ n: 0, kind: s.kind, title: s.title, qs: [] })
  }
  tasks.push({ n: 0, kind: 'finish', title: 'Complete the room', qs: [] })
  const numbered = tasks.map((t, i) => ({ ...t, n: i + 1 }))

  // spread the server-side KC questions across the topic tasks —
  // question j goes to topic task floor(j * S / Q), bank order kept
  const topicPos: number[] = []
  numbered.forEach((t, i) => { if (t.kind === 'topic') topicPos.push(i) })
  const S = topicPos.length
  const Q = LESSON_KC_QUESTIONS
  if (S > 0 && Q > 0) {
    for (let j = 0; j < Q; j++) {
      const t = Math.min(S - 1, Math.floor((j * S) / Q))
      const task = numbered[topicPos[t]!]!
      task.qs.push(j)
    }
  }
  return numbered
}

/** how many of the lesson's questions are assigned inline (vs left for the
 *  completion task's classic checkpoint — only when a lesson somehow has
 *  no topic sections at all) */
export function inlineQuestionCount(tasks: RoomTask[]): number {
  return tasks.reduce((n, t) => n + t.qs.length, 0)
}

/** storage key for one credited inline question (server-persisted, value 1) */
export function kcqKey(lessonId: string, qIndex: number): string {
  return `kcq:${lessonId}:${qIndex}`
}

/** how many of the lesson's inline questions are credited, from progress scores */
export function creditedQuestions(scores: Record<string, number>, lessonId: string): boolean[] {
  const out: boolean[] = []
  for (let j = 0; j < LESSON_KC_QUESTIONS; j++) out.push((scores[kcqKey(lessonId, j)] ?? 0) >= 1)
  return out
}

/** count of credited inline questions for the room's progress meter */
export function creditedCount(scores: Record<string, number>, lessonId: string): number {
  return creditedQuestions(scores, lessonId).filter(Boolean).length
}
