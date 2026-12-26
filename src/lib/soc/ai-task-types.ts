// ============================================================
// 50x-upgrade (Part 2.4 leak fix) — CLIENT-SAFE ai-tasks types.
//
// hunt-view/terminal-view (and 12+ other client components) import
// TYPES from ai-tasks.ts; its runtime `import { ALERT_TEMPLATES }`
// dragged the whole server-side alert bank (1.3 MB, with
// groundTruth/triageGuide verdict fields) into the client chunk —
// a REAL spoiler leak caught by scripts/spoiler-lint.mjs. This shard
// re-exports ONLY the type surface; the runtime task engine stays in
// ai-tasks.ts (server).
//
// AUTO-GENERATED mirror — regenerate with:
//   node scripts/gen-ai-task-types.mjs
// ============================================================

import type { AssistantDialogueState } from './assistant-dialogue'

export interface AskQuestionData {
  answer: string
  study?: Array<{ course: string; lesson: string }>
  terms?: Array<{ term: string; def: string }>
  /** honest source label: 'nvidia' | 'zai' | 'cache' | 'deterministic' | 'guide-off' */
  provider?: string
  intent?: string
  /** specific provider failure category, e.g. NVIDIA HTTP 401 — no secrets */
  providerError?: string
  navigate?: string
  model?: string
  dialogueState?: AssistantDialogueState
}

export interface VoiceCommandData {
  intent: import('./voice-intents').VoiceIntent
  target?: string
  question?: string
  ack?: string
  dialogueState?: AssistantDialogueState
}

export interface ProfessorData {
  topic: string
  parts: Array<{ title: string; lecture: string; quiz: string; quizOptions: string[] }>
  study: Array<{ course: string; lesson: string }>
  example?: { kind: 'alert' | 'phish'; id: string; label: string; steps: string[] } | null
  level?: string
}

export interface ProfessorGradeData {
  score: number
  feedback: string
  modelAnswer: string
  /** U3: structured grades (lecture part checks + walkthrough checks) carry
   *  the server-computed verdict + the post-answer explanation reveal. */
  correct?: boolean
  explain?: string
  next?: string
}

export type AiTask =
  | 'briefing' | 'quiz-coach' | 'study-plan' | 'hunt-hypotheses'
  | 'incident-narrative' | 'vuln-brief' | 'career-roadmap'
  | 'nl-query' | 'copilot'
  | 'sigma-review' | 'mail-analyst' | 'ioa-tuning' | 'network-analyst'
  | 'playbook-advisor' | 'coldcase-review' | 'framework-tutor' | 'home-guide'
  | 'graph-correlator'
  | 'handover-writer' | 'hunt-report' | 'interview-coach'
  | 'ask-question' | 'voice-command' | 'professor' | 'malware-analyst'

export const AI_TASKS: AiTask[] = ['briefing', 'quiz-coach', 'study-plan', 'hunt-hypotheses', 'incident-narrative', 'vuln-brief', 'career-roadmap', 'nl-query', 'copilot', 'sigma-review', 'mail-analyst', 'ioa-tuning', 'network-analyst', 'playbook-advisor', 'coldcase-review', 'framework-tutor', 'home-guide', 'graph-correlator', 'handover-writer', 'hunt-report', 'interview-coach', 'ask-question', 'voice-command', 'professor', 'malware-analyst']

export interface TaskOutcome {
  ok: boolean
  source: 'ai' | 'fallback' | 'error'
  /** honest provider label: 'nvidia' | 'zai' | 'cache' | 'deterministic' | 'guide-off' */
  provider?: string
  data: unknown
  /** seconds the client should wait before offering retry (quota cooling) */
  retryInSec?: number
  error?: string
}

export interface BriefingData {
  headline: string
  focus: string[]
  actions: Array<{ title: string; why: string }>
  watch: string
}

export interface QuizCoachPayload {
  items: Array<{ i: number; q: string; options?: string[]; picked: string; correct: string; explain?: string }>
}

export interface QuizCoachData {
  summary: string
  coaching: Array<{ i: number; diagnosis: string; remember: string }>
}

export interface StudyPlanData {
  focus: string
  steps: Array<{ title: string; detail: string; track: string }>
  milestone: string
}

export interface HuntHypothesisAi {
  title: string
  statement: string
  attackId?: string
  dataSources: string[]
  queryPlan: string[]
  baseline: string
}

export interface HuntHypothesesData { hypotheses: HuntHypothesisAi[] }

interface HuntCtx {
  typeCounts: Array<{ type: string; n: number }>
  mitreCounts: Array<{ id: string; n: number }>
  recentTitles: string[]
}

export interface IncidentNarrativeData {
  summary: string
  timeline: string
  impact: string
  containment: string
  recommendations: string[]
}

export interface VulnBriefData {
  headline: string
  topRisks: Array<{ name: string; why: string }>
  patchOrder: string[]
  boardNote: string
}

export interface CareerRoadmapData {
  summary: string
  strengths: string[]
  next30: Array<{ title: string; why: string; target?: string }>
  risks: string[]
}

export interface SigmaReviewPayload {
  scenario: string
  brief: string
  goal: string
  mustFire: string[]
  mustSilence: string[]
  yaml: string
  fired: string[]
  silent: string[]
  parseErrors?: string[]
}

export interface SigmaReviewData {
  read: string
  gaps: string[]
  next: string
  concepts: string[]
}

export interface MailAnalystData {
  read: string
  authStory: string
  indicators: Array<{ what: string; why: string }>
  nextSteps: string[]
}

export interface IoaTuningPayload {
  modes: Record<string, unknown>
  telemetry: Array<{ id: string; fires: number; fires24h: number; confirmRate: number | null }>
  openMatches: Array<{ id: string; entity: string; severity: string }>
}

export interface IoaTuningData {
  headline: string
  tune: Array<{ rule: string; change: 'quiet' | 'balanced' | 'aggressive' | 'keep'; why: string }>
  coverage: string
  watch: string
}

export interface NetworkDigestPayload {
  flows: number
  dns: number
  ids: number
  topTalkers: Array<{ ip: string; hits: number; denied: number; ports: string[] }>
  dnsHot: Array<{ qname: string; qtype: string; client: string; malicious?: boolean }>
  idsHits: Array<{ sigId: string; msg: string }>
  iocs: Array<{ value: string; kinds: string[] }>
  anomaly?: string
}

export interface NetworkAnalystData {
  headline: string
  findings: Array<{ title: string; detail: string; severity: 'high' | 'medium' | 'low' }>
  pivots: string[]
}

export interface PlaybookAdvisorData {
  headline: string
  covered: Array<{ alert: string; playbook: string }>
  gaps: Array<{ need: string; why: string }>
  improve: string[]
}

export interface ColdcaseReviewData {
  story: string
  leads: Array<{ lead: string; why: string }>
  lesson: string
  reopen: string
}

export interface FrameworkTutorData {
  plain: string
  onShift: { l1: string; l2: string; l3: string }
  detect: string[]
  here: string
}

export interface HomeGuideData {
  now: string
  nowWhy: string
  path: Array<{ step: string; where: string }>
  tip: string
}

export interface NlQueryData {
  query: string
  explain: string
  examples: string[]
}

export interface CopilotPayload {
  view: string
  question: string
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  alertId?: string
  seat?: string
  guideMode?: string
  dialogueState?: AssistantDialogueState
}

export interface CopilotData { reply: string; provider?: string; intent?: string; navigate?: string; model?: string; providerError?: string; dialogueState?: AssistantDialogueState }

function cleanDialogueState(raw: unknown): AssistantDialogueState | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const s = raw as Record<string, unknown>
  return {
    pending: s.pending === 'topic' || s.pending === 'level' || s.pending === 'asr-clarify' ? s.pending : null,
    level: s.level === 'fresher' || s.level === 'l1' || s.level === 'l2' || s.level === 'l3' ? s.level : undefined,
    topic: typeof s.topic === 'string' ? s.topic.slice(0, 80) : undefined,
    stage: typeof s.stage === 'number' ? Math.max(1, Math.min(3, Math.round(s.stage))) : undefined,
    lastLesson: typeof s.lastLesson === 'string' ? s.lastLesson.slice(0, 120) : undefined,
  }
}

export interface GraphCorrelatorPayload {
  scope: 'pool' | 'incident'
  incidentId?: string
}

export interface GraphCorrelatorData {
  headline: string
  clusters: Array<{ entities: string; read: string; strength: 'high' | 'medium' | 'low' }>
  pivots: string[]
  caution: string
}

export interface HandoverWriterData {
  headline: string
  note: string
  carryover: string[]
  risks: string[]
}

export interface HuntReportPayload {
  id: string
  title: string
  kind: string
  entry: string
  outcome?: 'tp' | 'bp' | 'gap' | null
  candidatesCount: number
  findings: Array<{ title: string; call: 'suspicious' | 'benign' | 'uncertain'; note?: string }>
  queries: number
  pivots: number
  steps: number
  alternativesConsidered?: string[]
  conclusion?: string
}

export interface HuntReportData {
  narrative: string
  assessment: string
  nextHunt: string
}

export interface InterviewCoachPayload {
  level: string
  avg: number
  count: number
  answered: number
  verdictLine?: string
  voiceUsed?: boolean
  perTrack: Array<{ track: string; label: string; avg: number; n: number }>
}

export interface InterviewCoachData {
  read: string
  drills: Array<{ title: string; detail: string; where: string }>
  focus: string
}

export interface MalwareAnalystData {
  read: string
  capabilities: Array<{ what: string; detail: string }>
  learn: Array<{ resource: string; title: string; why: string }>
  nextSteps: string[]
}

export interface MalwareDigest {
  alert: { id?: string; title?: string; hostname?: string; username?: string }
  endpoint: {
    deviceId?: string; sandboxVerdict?: string; loggedInUser?: string
    processTree: Array<{ name?: string; cmd?: string; verdict?: string }>
    files: Array<{ path: string; sha256?: string; verdict?: string }>
    registry: Array<{ key?: string; value?: string; verdict?: string }>
    persistence: string[]
  }
  c2: string[]
  mitre?: { id?: string; name?: string }
  roadmap: Array<{ key: string; title: string }>
}

export interface AiTaskContext {
  actorId?: string
  guideMode?: string
  postVerdict?: boolean
}
