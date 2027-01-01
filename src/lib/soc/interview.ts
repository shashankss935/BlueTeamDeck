// ============================================================
// CyberRange SOC — v30 #6: the Interview Grill
// A hiring-manager mode built from the analyst's REAL record:
// completed attempts, graded decisions, weakest skills. The
// question QUEUE is deterministic (data-driven templates —
// no AI required to run a session); the AI, when available,
// grades free-text answers like a panel interviewer would,
// with a keyword-rubric fallback for offline use.
// ============================================================

import { db } from '@/lib/db'
import { rubricCoverage } from '@/lib/soc/interview-match'

export type InterviewQuestionKind =
  | 'defend-call'      // anchor: a real graded decision
  | 'weak-skill'       // anchor: the skill profile
  | 'priority'         // queue judgment under pressure
  | 'calibration'      // confidence vs outcome
  | 'reporting'        // documentation standards
  | 'growth'           // self-awareness / coaching receptiveness

export interface InterviewQuestion {
  id: string
  kind: InterviewQuestionKind
  prompt: string
  /** What a strong answer contains — shown AFTER answering (feedback basis). */
  goodAnswer: string
  /** Keyword rubric for the deterministic fallback scorer. */
  rubric: string[]
  points: number
}

export interface InterviewSession {
  id: string
  createdAt: number
  questions: InterviewQuestion[]
  answers: Array<{ questionId: string; answer: string; score: number; feedback: string; aiScored: boolean }>
  /** AUDIT 2026-12-31 (MUST 8): the account that started this session —
   *  every read/mutate verifies the caller is the owner. Legacy rows
   *  without an owner are treated as unowned (never returned to anyone). */
  ownerId?: string
}

export interface InterviewAttemptCtx {
  id: string
  scenarioKey: string
  title: string
  level: string
  mode: string
  pct: number
  hintsUsed: number
  decisions: Array<{ id: string; kind: string; verdict?: string; earned?: number; max?: number }>
}

/* ---------------- question banks (deterministic) ---------------- */

const PRIORITY_SCENARIOS = [
  {
    prompt: 'Two alerts land at once: a Critical on a domain controller showing suspicious authentication, and a High ransomware canary trigger on a finance workstation. You are the only L1 on shift. Which do you work first, and what do you do with the other one while you work it?',
    goodAnswer: 'DC first (identity infrastructure blast radius, many assets depend on it) with the canary escalated/handed to Tier 2 immediately, not parked silently. Strong answers name dependency thinking, parallel handling, and explicit handoff, not just severity order.',
    rubric: ['domain controller', 'first', 'escalate', 'tier 2', 'hand', 'blast', 'dependency', 'parallel', 'notify'],
  },
  {
    prompt: 'Your queue has 14 unclassified alerts and 20 minutes left in your shift. Three are Medium phishing reports from the same department. Walk me through your end-of-shift triage.',
    goodAnswer: 'Batch-correlate the same-department phishes (one investigation, not three), sweep for unclassified Criticals/Highs first, document handover notes for what remains open. Strong answers show prioritization by severity×impact, batching, and written handover — never "stay late and do everything".',
    rubric: ['correlat', 'batch', 'same', 'critical', 'high', 'handover', 'note', 'prioriti', 'severity'],
  },
  {
    prompt: 'An L2 investigator asks you to re-check an alert you closed as Benign True Positive an hour ago — they think it is part of a bigger campaign. How do you respond?',
    goodAnswer: 'Re-open with an open mind, re-examine against the campaign indicators they cited, own the original call honestly if new evidence changes it. Strong answers show ego-free re-evaluation, asking what indicators they see, and updating documentation — defensiveness is the fail signal.',
    rubric: ['re-open', 'reopen', 'evidence', 'indicator', 'campaign', 'review', 'document', 'honest', 'update'],
  },
]

const CALIBRATION_SCENARIOS = [
  {
    prompt: 'Tell me about a time you were confident about a disposition and turned out to be wrong. What did your confidence cost, and what did you change afterwards?',
    goodAnswer: 'A concrete own mistake, the actual cost (time, escalation, missed window), and a specific process change — not "I learned to be careful". Strong answers name the mechanism they added (second source, checklist item, cooling-off rule).',
    rubric: ['wrong', 'mistake', 'cost', 'change', 'now', 'checklist', 'second', 'learned', 'process'],
  },
  {
    prompt: 'How do you decide when evidence is good enough to close a ticket? Give me your personal bar, then tell me its biggest weakness.',
    goodAnswer: 'A stated bar (e.g., "two independent artifacts agreeing, one of them primary") plus honest awareness of where it fails (novel tradecraft, sparse telemetry). Strong answers articulate a REUSABLE rule and its failure mode, not just "when I am sure".',
    rubric: ['evidence', 'artifact', 'two', 'independent', 'bar', 'standard', 'weak', 'fail', 'novel'],
  },
]

const GROWTH_SCENARIOS = [
  {
    prompt: 'Looking at your own record in this simulator — your weakest skill area — what is your plan for the next two weeks?',
    goodAnswer: 'Names the actual weakest area, a concrete drill cadence, and how they will measure improvement. Strong answers are specific and self-directed.',
    rubric: ['practice', 'drill', 'week', 'improve', 'measure', 'scenario', 'focus'],
  },
]

/** Human-readable names for decision kinds (interview copy). */
const KIND_NAMES: Record<string, string> = {
  classify: 'disposition call',
  'evidence-select': 'evidence selection',
  'entity-pivot': 'pivot choice',
  'related-select': 'correlation call',
  'timeline-order': 'timeline reconstruction',
  'scope-select': 'scoping call',
  'containment-select': 'containment recommendation',
  escalate: 'escalation decision',
  hypothesis: 'hypothesis',
  'query-select': 'hunt query choice',
  tune: 'rule tuning call',
  'rule-review': 'rule review',
  summary: 'closure summary',
  prioritize: 'queue prioritization',
}

function kindName(k: string): string {
  return KIND_NAMES[k] ?? k.replace(/-/g, ' ')
}

/* ---------------- session builder ---------------- */

/** Pull the analyst's real completed attempts (with graded decisions) for
 *  anchoring. Falls back gracefully when history is thin. */
export async function interviewContext(userId?: string): Promise<{ attempts: InterviewAttemptCtx[]; weakestSkill: string | null }> {
  const rows = await db.trainingAttempt.findMany({
    ...(userId ? { where: { userId } } : {}),
    orderBy: { completedAt: 'desc' },
    take: 12,
  }).catch(() => [])
  const attempts: InterviewAttemptCtx[] = rows.map((r) => {
    let decisions: InterviewAttemptCtx['decisions'] = []
    try { decisions = JSON.parse(r.decisions) } catch { /* corrupt row */ }
    return {
      id: r.id, scenarioKey: r.scenarioKey,
      title: r.scenarioKey.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      level: r.level, mode: r.mode, pct: r.maxScore ? Math.round((r.score / r.maxScore) * 100) : 0,
      hintsUsed: r.hintsUsed, decisions,
    }
  })
  // weakest skill from the aggregated skill scores
  let weakestSkill: string | null = null
  try {
    const agg: Record<string, { got: number; max: number }> = {}
    for (const r of rows) {
      const ss = JSON.parse(r.skillScores) as Record<string, { got: number; max: number }>
      for (const [k, v] of Object.entries(ss)) {
        const a = (agg[k] ??= { got: 0, max: 0 })
        a.got += v.got; a.max += v.max
      }
    }
    const ranked = Object.entries(agg)
      .filter(([, v]) => v.max > 0)
      .map(([k, v]) => ({ k, pct: v.got / v.max }))
      .sort((a, b) => a.pct - b.pct)
    weakestSkill = ranked[0]?.k ?? null
  } catch { /* no profile yet */ }
  return { attempts, weakestSkill }
}

/** Build the question queue from real history — deterministic given the same
 *  attempts. Pure (the ctx comes from interviewContext). */
export function buildQuestions(ctx: { attempts: InterviewAttemptCtx[]; weakestSkill: string | null }, count = 5): InterviewQuestion[] {
  const out: InterviewQuestion[] = []
  let n = 0
  const nextId = () => `q${++n}`

  // 1-2 defend-a-call questions from REAL graded misses (the heart of the grill)
  const misses = ctx.attempts
    .flatMap((a) => a.decisions
      .filter((d) => d.verdict === 'incorrect' || d.verdict === 'partial')
      .map((d) => ({ a, d })))
    .slice(0, 6)
  for (const { a, d } of misses.slice(0, 2)) {
    out.push({
      id: nextId(),
      kind: 'defend-call',
      prompt: `In your ${a.level} ${a.mode === 'ir' ? 'incident-response' : a.mode} run on "${a.title}", your ${kindName(d.kind)} was graded ${d.verdict}. Walk me through your reasoning at that moment — what evidence were you weighing, and what would you check differently now?`,
      goodAnswer: 'Own the reasoning honestly, name the evidence you DID look at, identify the specific artifact or question that would have changed the call. Strong answers separate "what I knew then" from "what I know now" — no retroactive omniscience, no excuses.',
      rubric: ['because', 'evidence', 'artifact', 'would', 'check', 'missed', 'now', 'log', 'tab'],
      points: 25,
    })
  }

  // one anchored weak-skill probe when we know it
  if (ctx.weakestSkill) {
    out.push({
      id: nextId(),
      kind: 'weak-skill',
      prompt: `Your ${ctx.weakestSkill.replace(/-/g, ' ')} results are the weakest area in your record. A senior on my team would ask: what does GOOD look like for that skill in the first five minutes of an investigation? Answer as if you were teaching the analyst who sits next to you.`,
      goodAnswer: 'A concrete, teachable procedure for that skill — steps, artifacts, the failure mode it guards against. Strong answers teach a method, not a feeling.',
      rubric: ['first', 'step', 'artifact', 'check', 'then', 'because', 'method'],
      points: 20,
    })
  }

  // one priority / pressure question
  const p = PRIORITY_SCENARIOS[out.length % PRIORITY_SCENARIOS.length]!
  out.push({ id: nextId(), kind: 'priority', prompt: p.prompt, goodAnswer: p.goodAnswer, rubric: p.rubric, points: 20 })

  // fill the remaining slots — when history is thin the session still runs a
  // full panel (calibration, reporting, growth, second priority)
  const c = CALIBRATION_SCENARIOS[0]!
  out.push({ id: nextId(), kind: 'calibration', prompt: c.prompt, goodAnswer: c.goodAnswer, rubric: c.rubric, points: 20 })
  if (out.length < count) {
    out.push({
      id: nextId(),
      kind: 'reporting',
      prompt: 'Your incident report template is being audited. What are the three things every closure summary you write must contain, and why does each one matter to the person who reads it six months from now?',
      goodAnswer: 'Verdict with confidence, the artifacts that support it, and the action taken / residual risk. Strong answers justify each element by its FUTURE reader (auditor, court, next incident) — not by "because it is required".',
      rubric: ['verdict', 'artifact', 'evidence', 'action', 'risk', 'reader', 'future', 'audit', 'why'],
      points: 20,
    })
  }
  if (out.length < count) {
    const p2 = PRIORITY_SCENARIOS[(out.length + 1) % PRIORITY_SCENARIOS.length]!
    out.push({ id: nextId(), kind: 'priority', prompt: p2.prompt, goodAnswer: p2.goodAnswer, rubric: p2.rubric, points: 20 })
  }
  if (out.length < count) {
    const g = GROWTH_SCENARIOS[0]!
    out.push({ id: nextId(), kind: 'growth', prompt: ctx.weakestSkill ? g.prompt : g.prompt.replace('— your weakest skill area —', ''), goodAnswer: g.goodAnswer, rubric: g.rubric, points: 15 })
  }

  return out.slice(0, count)
}

/* ---------------- deterministic fallback scorer ---------------- */

/** Concept-rubric scoring for when the AI is unavailable — v40 grades
 *  CONCEPTS in any wording (stemming + security-domain synonyms, see
 *  interview-match.ts), the same semantic contract the AI panel is
 *  instructed with. 0-100. */
export function fallbackScore(question: InterviewQuestion, answer: string): { score: number; feedback: string } {
  const words = (answer ?? '').trim().split(/\s+/).filter(Boolean).length
  if (words < 8) {
    return { score: 15, feedback: 'Too thin for an interview answer — a hiring manager needs your reasoning, not a headline. Name the evidence, the decision, the trade-off.' }
  }
  const { hits, total } = rubricCoverage(question.rubric, answer)
  const coverage = hits / Math.max(1, total)
  const lengthFactor = Math.min(1, words / 80) // full credit at ~80 words of substance
  const score = Math.round(Math.min(100, 25 + coverage * 55 + lengthFactor * 20))
  const verdict = score >= 80 ? 'Strong answer — structured, evidence-based.' : score >= 55 ? 'Decent, but it stays surface-level. Push one layer deeper into the WHY.' : 'Weak — the panel would probe this. What evidence drives the call?'
  return {
    score,
    feedback: `${verdict} (concepts covered: ${hits}/${total}${score < 80 ? ` — the panel was listening for: ${question.rubric.slice(0, 3).join(', ')}` : ''})`,
  }
}

/* ---------------- verdict tiers ---------------- */

export function interviewVerdict(avgScore: number, answered: number, total: number): { line: string; tone: 'good' | 'ok' | 'warn' | 'bad' } {
  if (answered < total) return { line: 'Interview still in session — finish the panel for the hiring verdict.', tone: 'ok' }
  if (avgScore >= 85) return { line: 'Strong hire signal — you defend your calls with evidence and know your gaps.', tone: 'good' }
  if (avgScore >= 70) return { line: 'Solid — the reasoning is there; depth on your weakest area is the gap to close.', tone: 'ok' }
  if (avgScore >= 50) return { line: 'Developing — keep drilling scenarios; your answers need more artifact-level specifics.', tone: 'warn' }
  return { line: 'Not ready yet — slow down in scenarios and practice narrating evidence out loud.', tone: 'bad' }
}
