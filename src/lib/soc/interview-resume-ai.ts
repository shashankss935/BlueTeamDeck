// ============================================================
// BlueTeamDeck SOC Simulator — v127: AI resume reader for the Interview Room.
//
// The v78 resume layer is deterministic: dense security
// dictionaries parse tools/skills/certs, and regex claims feed
// the deep-dive questions. That backbone stays — but a resume
// read by REGEX alone misses plenty a human panelist sees:
// job titles that imply tooling, achievements phrased without
// first-person verbs, project names that ARE claims,
// non-dictionary tools, industry context. The user asked for
// it plainly: the upload should be read accurately and the
// questions framed off the resume — with the model in the
// BACKEND, not the front end.
//
// So the panel now reads resumes the way a real one does:
//   1. deterministic parse (v78/v126 backbone — always runs)
//   2. ONE backend LLM call re-reads the FULL resume text and
//      returns a structured second read: name/title/years,
//      tools/skills/certs the dictionaries missed, the
//      strongest claims, and — the new ground — narrative
//      panelist context the grading prompts can quote
//   3. the two reads merge (AI fills dictionary gaps, never
//      overrides verified fields), and the resume questions are
//      framed from the MERGED profile by a second LLM call
//
// Design rules:
//   - AI is additive and capped: it can only ADD (missing
//     tools/skills/certs, empty name/title/years). Every AI
//     list is length-capped so a runaway completion cannot
//     explode the session.
//   - deterministic fallback stays complete: when the SDK is
//     not configured, the call errors or the JSON is junk, the
//     pipeline degrades to exactly the v126 behavior (graceful
//     degradation — the app works offline, AI makes it better).
//   - the raw resume text NEVER reaches the client; the merged
//     profile stays server-side, same contract as v78.
//   - the AI questions keep the deterministic SLOT ids
//     (rs-claim-… / rs-tool-…) so mergeResumeQuestions places
//     them unchanged; when the AI call fails, the v126
//     generators fill the same slots offline.
// ============================================================

import { aiChatDetailed } from './ai'
import { getZai, isZaiConfigured } from './zai'
import type { InterviewLevelId as InterviewLevel } from './interview-persona'
import type { BankQuestion } from './interview-bank'
import { parseResume, resumeContextLine, type ResumeProfile } from './interview-resume'

/** How the panel read the resume this session. */
export type ResumeReadMode = 'ai' | 'deterministic'

/** The merged profile the panel graded against, + provenance. */
export interface ReadResumeResult {
  profile: ResumeProfile
  mode: ResumeReadMode
}

/* ---------------- AI response shapes ---------------- */

/** What the read model returns — JSON only. */
interface AiRead {
  name?: unknown
  title?: unknown
  years?: unknown
  tools?: unknown
  skills?: unknown
  certs?: unknown
  claims?: unknown
  context?: unknown
}

/** What the question-writer model returns — JSON only. */
interface AiQuestions {
  claim?: { prompt?: unknown; goodAnswer?: unknown; rubric?: unknown; probe?: unknown }
  tool?: { prompt?: unknown; goodAnswer?: unknown; rubric?: unknown; probe?: unknown }
}

const MAX_LIST = 12
const MAX_CLAIMS = 8

/** Stringify + trim a scalar field from model JSON, with sane caps.
 *  "none"/"unknown" style nulls are discarded. */
function str(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const s = v.replace(/\s+/g, ' ').trim()
  if (!s || s.length < 2) return null
  if (/^(none|n\/a|unknown|not found)$/i.test(s)) return null
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s
}

/** Clean a model-returned list: keep sane short strings, unique, capped. */
function cleanList(v: unknown, cap: number): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const x of v) {
    if (out.length >= cap) break
    const s = str(x, 90)
    if (!s) continue
    if (!out.some((y) => y.toLowerCase() === s.toLowerCase())) out.push(s)
  }
  return out
}

/** Years: integer 0-45 or ignored. */
function cleanYears(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0
  const y = Math.round(v)
  return y >= 0 && y <= 45 ? y : 0
}

/** Strict, defensive JSON extraction: strips code fences, finds the
 *  outermost {...} or [...] block, parses. Null on anything that is
 *  not clean JSON — the caller falls back deterministically. */
function parseAiJson<T>(raw: string): T | null {
  const s = raw.replace(/```(?:json)?/gi, '').trim()
  const start = s.search(/[{[]/)
  if (start < 0) return null
  const open = s[start]!
  const close = open === '{' ? '}' : ']'
  const end = s.lastIndexOf(close)
  if (end <= start) return null
  try {
    const obj = JSON.parse(s.slice(start, end + 1)) as unknown
    return (obj && typeof obj === 'object' ? (obj as T) : null)
  } catch {
    return null
  }
}

/** Shared LLM call discipline: full multi-provider ladder (Nemotron →
 *  GLM → Kimi → MiniMax) in production; mocked ZAI SDK strictly in
 *  hermetic unit tests (NODE_ENV=test && SOC_INTERVIEW_AI_TEST=1). */
export interface ResumeAiActor {
  id?: string
  role?: string
  isGuest?: boolean
}

async function zaiChat(system: string, user: string, actor?: ResumeAiActor): Promise<string | null> {
  if (process.env.NODE_ENV === 'test' && process.env.SOC_INTERVIEW_AI_TEST === '1') {
    if (!isZaiConfigured()) return null
    try {
      const zai = await getZai()
      const completion = await zai.chat.completions.create({
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        thinking: { type: 'disabled' },
      })
      const text = completion?.choices?.[0]?.message?.content
      return typeof text === 'string' && text.trim() ? text : null
    } catch {
      return null
    }
  }
  try {
    const { text } = await aiChatDetailed({
      system,
      user,
      tier: 'teach',
      prefer: 'nvidia',
      postVerdict: true,
      timeoutMs: 30_000,
      userId: actor?.id,
      userRole: actor?.role,
      isGuest: actor?.isGuest,
    })
    return text ?? null
  } catch {
    return null
  }
}

/* ---------------- stage 1: the AI read ---------------- */

/** The extraction prompt — a recruiter's read, returned as JSON. */
function buildReadPrompt(text: string): { system: string; user: string } {
  const system = `You are a senior SOC hiring panelist reading a candidate's resume before their interview. Read it the way a real panelist does: infer the tools their titles imply, spot achievements the bullet grammar hides, catch project names that ARE claims. Return ONLY a JSON object, no prose, no markdown fences, with EXACTLY these fields:
{"name":"candidate name or unknown","title":"current/most recent job title or unknown","years":total years of professional experience as integer 0-45,"tools":["tools/technologies named or implied, max 12"],"skills":["security skills named or implied, max 12"],"certs":["certifications ACTUALLY listed, max 8 — never infer one"],"claims":["the 5-8 strongest, most specific achievement statements from the resume, quoted close to verbatim, max 8"],"context":"2-4 sentences of panelist context: what role this person actually fills, seniority signals, and what the resume hints they should be probed on, max 600 chars"}
Rules: certs must be LITERALLY listed — never infer a cert from a skill. claims must be achievements FROM the resume, not generic advice. tools/skills: include what the resume implies from titles and project descriptions, not just exact keyword matches. years: read the total from the resume, 0 if unstated.`
  const user = `RESUME TEXT (may be plain text extracted from PDF):\n${text.slice(0, 24_000)}\n\nReturn the JSON object now.`
  return { system, user }
}

/** Deep-merge: AI fills the gaps, dictionaries keep the truth.
 *  A verified deterministic field is never overridden; AI can
 *  only ADD to lists (capped) and fill empty name/title/years. */
export function mergeRead(base: ResumeProfile, ai: AiRead): ResumeProfile {
  const aiTools = cleanList(ai.tools, MAX_LIST)
  const tools = [...base.tools, ...aiTools.filter((t) => !base.tools.some((b) => b.toLowerCase() === t.toLowerCase()))]

  const aiSkills = cleanList(ai.skills, MAX_LIST)
  const skills = [...base.skills, ...aiSkills.filter((s) => !base.skills.some((b) => b.toLowerCase() === s.toLowerCase()))]

  const aiCerts = cleanList(ai.certs, 8)
  const certs = [...base.certs, ...aiCerts.filter((c) => !base.certs.some((b) => b.toLowerCase() === c.toLowerCase()))]

  // claims: deterministic claims are the anchor (regex-verified in the
  // text); AI claims append — they may be paraphrases the regex missed
  const aiClaims = cleanList(ai.claims, MAX_CLAIMS)
  const claims = [...base.claims]
  for (const c of aiClaims) {
    if (claims.length >= 12) break
    if (!claims.some((b) => b.slice(0, 40).toLowerCase() === c.slice(0, 40).toLowerCase())) claims.push(c)
  }

  return {
    name: base.name || str(ai.name, 48) || '',
    title: base.title || str(ai.title, 64) || '',
    years: base.years || cleanYears(ai.years),
    tools,
    skills,
    certs,
    claims,
    education: base.education,
    // panelist context replaces the (typically empty) deterministic one —
    // it reaches every grading prompt via resumeContextLine
    context: str(ai.context, 600) ?? base.context,
  }
}

/** Stage 1, one backend call: the model re-reads the resume. */
async function aiReadResume(text: string, actor?: ResumeAiActor): Promise<AiRead | null> {
  const { system, user } = buildReadPrompt(text)
  const raw = await zaiChat(system, user, actor)
  return raw ? parseAiJson<AiRead>(raw) : null
}

/* ---------------- stage 2: AI-framed questions ---------------- */

/** Level-calibrated question prompt; the slots keep the deterministic
 *  ids (rs-claim / rs-tool) so the bank merge logic is untouched. */
function buildQuestionPrompt(
  p: ResumeProfile,
  level: InterviewLevel,
  record: { attempts: number; avgPct: number; weakestSkill: string | null } | null,
): { system: string; user: string } {
  const persona = `PANEL LEVEL: ${level} (L1 = entry screen, L2 = mid-level, L3 = senior deep-dive).`
  const recordLine = record
    ? `The candidate's simulation record on this platform: ${record.attempts} graded attempts, ${record.avgPct}% average${record.weakestSkill ? `, weakest area "${record.weakestSkill}"` : ''}.`
    : 'No simulation record on this platform.'
  const system = `You are the SOC interview panel writing the resume-derived questions for this candidate's ${level} panel. You have read their resume. Write the questions a real panelist who read this resume would ask — quoting the resume back at the candidate. Return ONLY a JSON object, no prose, no markdown fences:
{"claim":{"prompt":"...","goodAnswer":"...","rubric":["keyword stems"],"probe":"..."},"tool":{"prompt":"...","goodAnswer":"...","rubric":["keyword stems"],"probe":"..."}}
Rules: prompt = interviewer spoken voice, second person, natural speech, references THE RESUME (quote a claim or name a tool from it). goodAnswer = what a strong answer contains, grading basis, 2-3 sentences. rubric = 6-10 single-word or short stems a strong answer would contain. probe = one sharp follow-up a real panelist would ask. The claim question probes their strongest/most specific resume achievement. The tool question grounds in a tool/technology actually on the resume. ${persona}`
  const user = `CANDIDATE PROFILE (parsed from their resume):
name: ${p.name || 'unknown'}
title: ${p.title || 'unknown'}
years: ${p.years || 'unstated'}
tools: ${p.tools.join(', ') || 'none detected'}
skills: ${p.skills.join(', ') || 'none detected'}
certs: ${p.certs.join(', ') || 'none detected'}
claims (strongest first):
${p.claims.slice(0, 8).map((c, i) => `${i + 1}. ${c}`).join('\n') || '(no explicit claims — frame from the tools/skills and the role)'}
panelist context: ${p.context || 'none'}

${recordLine}

Return the JSON object now.`
  return { system, user }
}

/** Build one BankQuestion from a model slot; null when unusable. */
function buildSlotQuestion(
  slot: { prompt?: unknown; goodAnswer?: unknown; rubric?: unknown; probe?: unknown } | undefined,
  id: string,
  level: InterviewLevel,
  difficulty: BankQuestion['difficulty'],
): BankQuestion | null {
  const prompt = str(slot?.prompt, 700)
  const goodAnswer = str(slot?.goodAnswer, 900)
  if (!prompt || !goodAnswer) return null
  const rubric = cleanList(slot?.rubric, 10)
    .map((r) => r.replace(/\s+/g, ' ').trim().toLowerCase())
    .filter((r) => r.length > 0 && r.length <= 30)
  const probe = str(slot?.probe, 300)
  return {
    id, level, track: 'resume', difficulty, source: 'resume',
    prompt, goodAnswer,
    rubric: rubric.length >= 4 ? rubric : ['because', 'example', 'specifically', 'situation', 'action', 'result', 'measure'],
    ...(probe ? { probe } : {}),
  }
}

/** Stage 2, one backend call for AI-framed questions; null → the
 *  deterministic v126 generators keep the slots filled. */
export async function aiResumeQuestions(
  p: ResumeProfile,
  level: InterviewLevel,
  record: { attempts: number; avgPct: number; weakestSkill: string | null } | null,
): Promise<{ claim: BankQuestion | null; tool: BankQuestion | null } | null> {
  if (aiForcedOff()) return null
  const { system, user } = buildQuestionPrompt(p, level, record)
  const raw = await zaiChat(system, user)
  if (!raw) return null
  const parsed = parseAiJson<AiQuestions>(raw)
  if (!parsed) return null
  const d: BankQuestion['difficulty'] = level === 'L1' ? 'intermediate' : 'advanced'
  return {
    claim: buildSlotQuestion(parsed.claim, `rs-claim-${level.toLowerCase()}`, level, d),
    tool: buildSlotQuestion(parsed.tool, `rs-tool-${level.toLowerCase()}`, level, d),
  }
}

/* ---------------- public entry points ---------------- */

/** Tests force AI off exactly like the panel route (AI_FORCED_OFF) —
 *  the deterministic path stays the hermetic default under bun test.
 *  Evaluated LAZILY (at call time), not at module load: test files set
 *  SOC_INTERVIEW_AI_TEST after their imports hoist, and ESM import
 *  hoisting would otherwise freeze the flag before it is set. */
const aiForcedOff = (): boolean => process.env.NODE_ENV === 'test' && process.env.SOC_INTERVIEW_AI_TEST !== '1'

/**
 * Read a resume the way the panel will grade it: deterministic
 * parse first (always), then ONE AI call re-reads the full text
 * and fills what the dictionaries missed. `parse` injectable for
 * tests; defaults to the real v126 parser.
 */
export async function readResume(
  text: string,
  parse: (t: string) => ResumeProfile = parseResume,
  actor?: ResumeAiActor,
): Promise<ReadResumeResult> {
  const base = parse(text)
  if (aiForcedOff()) return { profile: base, mode: 'deterministic' }
  const ai = await aiReadResume(text, actor)
  if (!ai) return { profile: base, mode: 'deterministic' }
  return { profile: mergeRead(base, ai), mode: 'ai' }
}

/** One-line panelist context for grading prompts — now carries the
 *  AI's narrative read when one exists. */
export function panelContextLine(p: ResumeProfile): string {
  const line = resumeContextLine(p)
  if (!p.context) return line
  // the panelist's read goes first: the grading model should read the
  // human read before the keyword chips
  return `panelist read: ${p.context} · ${line}`
}
