// ============================================================
// Unified BlueTeamDeck assistant router (pure).
//
// ONE brain for voice hub + Copilot text: same module map, same
// intent routing, same Guide-off decision, same answer-anything
// deterministic fallback. Server AI (Nemotron-first) is the fuzzy
// layer on top; this module guarantees navigation and a useful
// answer even when every provider is down — never a dead end.
// ============================================================
import { teachModule, readLessonWordForWord, guideOffVoiceRefusal, voiceFollowupAnswer, socTeachingAnswer } from './voice-teaching'
import { analyzeAssistantDialogue, extractValidTopic, type AssistantDialogueState, type AssistantHistoryTurn } from './assistant-dialogue'

export interface AssistantModule {
  view: string
  label: string
  aliases: string[]
  blurb: string
}

/** Every routable module/surface. `investigations` is the legacy
 *  deep-link name, folded into Training Lab Case Room. */
export const ASSISTANT_MODULES: AssistantModule[] = [
  { view: 'home', label: 'Home', aliases: ['home', 'main screen', 'start page', 'go home'], blurb: 'your next action, progress and live queue at a glance' },
  { view: 'dashboard', label: 'Command Center', aliases: ['command center', 'command centre', 'dashboard', 'status board', 'my status', 'ops board'], blurb: 'live operations picture, SLA pressure and shift briefing' },
  { view: 'triage', label: 'Alert Triage', aliases: ['alert triage', 'triage', 'alert queue', 'the queue', 'my alerts', 'open alerts', 'triage queue', 'alerts'], blurb: 'work the live alert queue: baseline, pivots, proof, verdict' },
  { view: 'incidents', label: 'Incidents', aliases: ['incidents', 'incident', 'incident response', 'cases', 'case room', 'link analysis', 'link', 'graph', 'correlation'], blurb: 'incident lifecycle, scope, containment and link analysis' },
  { view: 'network', label: 'Network Monitor', aliases: ['network monitor', 'network', 'network traffic', 'ndr', 'wire', 'flows'], blurb: 'flows, DNS, beaconing and network evidence pivots' },
  { view: 'intel', label: 'Threat Intel', aliases: ['threat intel', 'threat intelligence', 'intel', 'ioc', 'iocs', 'indicators'], blurb: 'IOC lookup, enrichment and campaign context' },
  { view: 'vulns', label: 'Vulnerabilities', aliases: ['vulnerabilities', 'vulnerability', 'vulns', 'vuln', 'findings', 'patching', 'cve'], blurb: 'findings, exploitability and patch priority' },
  { view: 'playbooks', label: 'Playbooks', aliases: ['playbooks', 'playbook', 'runbooks', 'runbook', 'soar'], blurb: 'response playbooks and SOAR coverage' },
  { view: 'terminal', label: 'SIEM Terminal', aliases: ['siem terminal', 'terminal', 'siem', 'shell', 'console', 'query'], blurb: 'search logs with the bounded SIEM query language' },
  { view: 'academy', label: 'Academy', aliases: ['academy', 'courses', 'course', 'lessons', 'lesson', 'school', 'exams', 'exam', 'certification'], blurb: 'L1/L2/L3 courses, lessons and certification exams' },
  { view: 'career', label: 'Career Progress', aliases: ['career progress', 'career', 'career path', 'progress', 'promotion', 'skills'], blurb: 'skills matrix, readiness and promotion path' },
  { view: 'training', label: 'Training Lab', aliases: ['training lab', 'training', 'the lab', 'lab', 'practice', 'scenarios', 'scenario', 'simulations', 'investigations', 'investigation lab', 'case lab'], blurb: 'hands-on scenarios, drills and case practice' },
  { view: 'detections', label: 'IOA Detections', aliases: ['ioa detections', 'ioa', 'detections', 'detection engineering', 'rules', 'correlation rules'], blurb: 'behavioural IOA rules and detection tuning' },
  { view: 'sigma', label: 'Sigma Console', aliases: ['sigma console', 'sigma', 'sigma lab', 'sigma rules'], blurb: 'write and test Sigma detection rules live' },
  { view: 'frameworks', label: 'Frameworks', aliases: ['frameworks', 'framework', 'mitre', 'attack', 'att&ck', 'kill chain', 'compliance'], blurb: 'MITRE ATT&CK, Kill Chain and framework mapping' },
  { view: 'aar', label: 'After-Action Report', aliases: ['after action report', 'after action', 'aar', 'debrief', 'review', 'lessons learned'], blurb: 'after-action review and lessons learned' },
  { view: 'hunt', label: 'Threat Hunt', aliases: ['threat hunt', 'hunt', 'hunting', 'hunt hypotheses'], blurb: 'hypothesis-driven threat hunting' },
  { view: 'mail', label: 'Mail & Malware', aliases: ['mail and malware', 'mail', 'email', 'mailbox', 'inbox', 'malware', 'phishing queue'], blurb: 'email headers, authentication, detonation and phishing triage' },
  { view: 'coldcase', label: 'Cold Cases', aliases: ['cold cases', 'cold case', 'coldcase', 'cold-case'], blurb: 'aged unsolved cases reopened with fresh intel' },
  { view: 'interview', label: 'Interview Room', aliases: ['interview room', 'interview', 'mock interview', 'panel'], blurb: 'voice interview practice with rubric feedback' },
  { view: 'admin', label: 'Administration', aliases: ['administration', 'admin', 'admin console', 'users', 'guest links', 'settings'], blurb: 'sole-admin user, guest-link and system controls' },
  { view: 'profile', label: 'Profile', aliases: ['profile', 'my profile', 'my progress', 'account', 'certificates'], blurb: 'your record, badges, skills, heatmap and certificates' },
]

export const ASSISTANT_VIEWS = ASSISTANT_MODULES.map((m) => m.view)

export const ASSISTANT_SUGGESTIONS = [
  'Can you hear me?',
  "I'm a fresher — where do I start?",
  'Teach me how to investigate L1 alerts',
  'Open Academy',
  'Open Alert Triage',
  'Ask me anything about SOC',
]

/** Honest model routing, shown in assistant status/labels. */
export const ASSISTANT_MODEL_ROUTING = [
  { job: 'voice/general', model: 'Nemotron Lightning' },
  { job: 'deep reasoning', model: 'Nemotron Ultra' },
  { job: 'vision', model: 'Nemotron Super VL' },
  { job: 'speech-to-text', model: 'Parakeet / browser' },
  { job: 'text-to-speech', model: 'Magpie / browser' },
  { job: 'full-duplex voice', model: 'PersonaPlex (optional, if configured)' },
  { job: 'fallback/web-search', model: 'ZAI (bounded)' },
] as const

export type AssistantIntent =
  | 'navigate' | 'conversational' | 'fresher-roadmap' | 'teach-investigation'
  | 'learn-topic' | 'clarify-topic' | 'correction' | 'clarify-asr' | 'follow-up'
  | 'module-question' | 'current-context' | 'career'
  | 'interview' | 'academy' | 'active-case' | 'general'

export interface AssistantRoute {
  intent: AssistantIntent
  module?: AssistantModule
  topic?: string
  /** true when the ask is about the live graded case/alert/exam */
  activeCase: boolean
  ack: string
  dialogueState?: AssistantDialogueState
}

export interface AssistantContext {
  view?: string
  guideMode?: string
  seat?: string
  alertId?: string
  alertLabel?: string
  stage?: number
  postVerdict?: boolean
  dialogueState?: AssistantDialogueState
  history?: AssistantHistoryTurn[]
}

export function normalizeAssistantText(raw: string): string {
  return raw.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9&' ]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) dp[0]![j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
  }
  return dp[a.length]![b.length]!
}

/** Find a module by exact alias, alias containment, or fuzzy typo
 *  (acadamy, triag, vulnrabilities…). Longest/best match wins so
 *  "sigma console" beats "sigma" and "alert triage" beats "alerts".
 *  v255 fix: the FUZZY leg (edit-distance typos) only fires when the
 *  utterance carries an explicit navigation verb — chit-chat like
 *  "tell me more" fuzzy-matched "terminal" (editDistance 2) and used
 *  to navigate; a bare fuzzy typo without "open/go to/show" is a
 *  question, never a screen flip. */
export function findAssistantModule(raw: string, opts?: { allowFuzzy?: boolean }): AssistantModule | null {
  const allowFuzzy = opts?.allowFuzzy ?? true
  const u = ` ${normalizeAssistantText(raw)} `
  const navIntent = /\b(open|go to|goto|show|take me|switch to|jump to|navigate|bring up|launch)\b/.test(u)
  let best: { m: AssistantModule; score: number } | null = null
  for (const m of ASSISTANT_MODULES) {
    for (const alias of m.aliases) {
      let score = 0
      if (u.includes(` ${alias} `) || u.trim() === alias) score = 100 + alias.length
      else if (allowFuzzy && navIntent) {
        // fuzzy: every alias word close to some utterance word
        const words = u.trim().split(' ')
        const aliasWords = alias.split(' ')
        if (aliasWords.every((aw) => words.some((w) => w === aw || (aw.length >= 5 && editDistance(w, aw) <= 2) || (aw.length >= 4 && editDistance(w, aw) <= 1)))) {
          score = 40 + alias.length
        }
      }
      if (score && (!best || score > best.score)) best = { m, score }
    }
  }
  return best?.m ?? null
}

const NAV_RE = /\b(open|go to|goto|show|take me|switch to|jump to|navigate|bring up|launch)\b/
const ACTIVE_CASE_RE = /\b(this|selected|current|my)\s+(alert|case|incident|email|message|exam|question|scenario)\b|\b(verdict|disposition|true positive|false positive|classify|should i escalate|is this malicious|answer to this)\b/

export function isActiveCaseHelp(raw: string, ctx?: AssistantContext): boolean {
  const u = normalizeAssistantText(raw)
  if (ACTIVE_CASE_RE.test(u)) return true
  // A selected alert + help-shaped ask in a case module is case help.
  if (ctx?.alertId && ['triage', 'mail'].includes(ctx.view ?? '')
    && /\b(help|hint|investigate this|evidence for|what next|next step|should i)\b/.test(u)
    && !/\b(general|in general|usually|method|roadmap|learn|teach me how|what is|what are|explain)\b/.test(u)) return true
  return false
}

/** Guide-off decision: zero coaching for the active graded case;
 *  general roadmap/method/topic/navigation stays allowed. */
export function assistantGuideDecision(raw: string, ctx?: AssistantContext): { off: boolean; activeCase: boolean; refuse: boolean } {
  const mode = (ctx?.guideMode ?? '').trim().toLowerCase()
  const off = !ctx?.postVerdict && ['solo', 'off', 'guide-off', 'global-off', 'certification', 'cert', 'exam', 'review'].includes(mode)
  const activeCase = isActiveCaseHelp(raw, ctx)
  return { off, activeCase, refuse: off && activeCase }
}

export function routeAssistant(raw: string, ctx?: AssistantContext): AssistantRoute {
  const u = normalizeAssistantText(raw)
  const activeCase = isActiveCaseHelp(raw, ctx)
  const mod = findAssistantModule(raw)
  const bareModule = mod && mod.aliases.some((a) => u === a || u === `the ${a}`)
  if (mod && (NAV_RE.test(u) || bareModule)) {
    return { intent: 'navigate', module: mod, activeCase: false, ack: `Opening ${mod.label} — ${mod.blurb}.` }
  }
  if (/^(hear me|can you hear( me)?|hi|hello|hey|hiya|namaste|good (morning|afternoon|evening)|thanks|thank you|repeat|stop|what can you do|help)(?:\s+(?:there|assistant|please|that|it|a lot|so much|talking|speaking))?$/.test(u) || /^help me( please)?$/.test(u)) {
    return { intent: 'conversational', activeCase: false, ack: '' }
  }
  const dialogue = analyzeAssistantDialogue(raw, { state: ctx?.dialogueState, history: ctx?.history })
  // v256 repair — same yield as the voice surface: an explicit teach
  // request ("teach me how to analyze emails") is catalog material, not
  // a pending-topic clarification; the dialogue gate may only claim
  // it when no teach verb and no lesson/course noun opens the request.
  const explicitTeachRequest = /\b(teach|tutor|lecture|educate)\b/.test(u) || /\b(lesson|chapter|section|course|module)\b/.test(u)
  if (dialogue.kind !== 'none' && dialogue.kind !== 'level-set' && !(dialogue.kind === 'clarify-topic' && explicitTeachRequest)) {
    return {
      intent: dialogue.kind,
      topic: dialogue.topic,
      activeCase: false,
      ack: dialogue.ack,
      dialogueState: dialogue.state,
    }
  }
  if (/\b(fresher|where do i start|how do i start|what do i learn|what should i learn|start as an? (soc|stock|security) analyst|become an? (soc|security) analyst)\b/.test(u)) {
    return { intent: 'fresher-roadmap', activeCase: false, ack: '' }
  }
  if (/\b(teach me|show me|how do i|how to|learn)\b.*\binvestigat/.test(u) || /\binvestigat.*\b(l1|alerts|fresher)\b/.test(u)) {
    return { intent: activeCase ? 'active-case' : 'teach-investigation', module: mod ?? undefined, activeCase, ack: '' }
  }
  const topic = extractValidTopic(raw) ?? undefined
  if (/\b(interview|panel|hiring)\b/.test(u)) return { intent: 'interview', module: mod ?? undefined, topic, activeCase, ack: '' }
  if (/\b(career|promotion|job|resume|salary|certification path)\b/.test(u)) return { intent: 'career', module: mod ?? undefined, topic, activeCase, ack: '' }
  if (/\b(academy|lesson|course|exam|study|quiz)\b/.test(u)) return { intent: 'academy', module: mod ?? undefined, topic, activeCase, ack: '' }
  if (activeCase) return { intent: 'active-case', module: mod ?? undefined, topic, activeCase, ack: '' }
  if (mod) return { intent: 'module-question', module: mod, topic, activeCase, ack: '' }
  if (/\b(this screen|this page|here|current|what next|what should i do)\b/.test(u)) {
    return { intent: 'current-context', module: ASSISTANT_MODULES.find((m) => m.view === ctx?.view), topic, activeCase, ack: '' }
  }
  if (topic) return { intent: 'learn-topic', topic, activeCase, ack: '' }
  return { intent: 'general', topic: u, activeCase, ack: '' }
}

const TOPIC_ANSWERS: Array<[RegExp, string]> = [
  [/phishing|email|spf|dkim|dmarc/, 'Phishing triage: check sender domain and authentication (SPF, DKIM, DMARC), then links, attachments and urgency. Proof means headers plus URL/domain age plus who else received it — never the subject line alone. In BlueTeamDeck, open Mail & Malware and work one message end to end.'],
  [/dns|tunneling|beacon/, 'DNS evidence: who queried what, how often, how regular, and is it normal for that host? Beaconing is metronome-regular; tunneling hides data in long subdomains. One lookup proves nothing — baseline, frequency and the process behind it decide. Open Network Monitor to practise.'],
  [/identity|entra|mfa|login|sign in|impossible travel/, 'Identity pivot: person, department, manager, enabled or disabled, roles, MFA, risk, sign-in history, location, IP, device and client. Impossible travel, dormant-account use and MFA fatigue are the classic tells. Compare against the user baseline and peers before judging.'],
  [/malware|ransomware|hash|detonation/, 'Malware handling: do not run it. Hash first, then source, host, user, process tree and network touches. Reputation is enrichment, not proof — behaviour on the host decides. Mail & Malware and Alert Triage carry the practice cases.'],
  [/siem|log|query|terminal/, 'SIEM searching: fix the time window first, then pivot by user, host, IP and process. A good query answers one question and can be falsified. Open SIEM Terminal and ask me to build a query for a hunt idea.'],
  [/sigma|detection|rule|ioa/, 'Detection writing: start from the behaviour, not the indicator. Name the data source, the condition, the false-positive shape and the tuning knob. Open Sigma Console to test a rule, or IOA Detections for behaviour rules.'],
  [/mitre|attack|framework|kill chain/, 'MITRE ATT&CK maps what the attacker did (tactic and technique); the Kill Chain maps the phase. Use them to name behaviour and find coverage gaps, not as verdicts. Open Frameworks and pick one technique to trace through an alert.'],
  [/network|pcap|flow|firewall|proxy/, 'Network evidence: source, destination, port, bytes, timing and the process or user behind the flow. Rare destinations plus regular timing plus unusual volume is the pattern to prove or falsify. Open Network Monitor for live flows.'],
  [/vulnerab|cve|patch/, 'Vulnerability priority is exploitability times exposure times asset value — a known-exploited CVE on an internet-facing host beats a higher score buried internally. Open Vulnerabilities and sort by risk, not just severity.'],
  [/incident|containment|escalat/, 'Incident flow: confirm scope, contain reversibly first, eradicate, recover, then lessons learned. Escalate with evidence, impact and what you already ruled out. Open Incidents to work the lifecycle.'],
  [/hunt|hypothesis/, 'Threat hunting starts with a falsifiable hypothesis: if this technique were here, which logs would show it? Query, triage the hits, and close with a detection or a documented negative. Open Threat Hunt to run one.'],
  [/career|job|interview|resume/, 'SOC career path: foundations, then L1 triage proof, then investigation depth, then specialisation. Employers test how you reason from evidence, so practise saying your pivots out loud. Academy builds knowledge, Training Lab builds reps, Interview Room builds the panel answer.'],
]

/** Answer-anything deterministic fallback: a real teaching answer for
 *  known shapes, a structured method answer for everything else.
 *  Never "no matching lesson". */
export function deterministicAssistantAnswer(raw: string, ctx?: AssistantContext): string {
  const route = routeAssistant(raw, ctx)
  const u = normalizeAssistantText(raw)
  const followup = voiceFollowupAnswer(raw, { guideMode: ctx?.guideMode, alertId: ctx?.alertId, alertLabel: ctx?.alertLabel, view: ctx?.view, stage: ctx?.stage, last: ctx?.history?.filter(h=>h.role==='assistant').at(-1)?.content })
  if (followup) return followup
  const refusal = guideOffVoiceRefusal(ctx?.guideMode ?? '', route.activeCase)
  if (refusal) return refusal
  const lesson = readLessonWordForWord(raw)
  if (lesson && /\b(read|teach|lesson|word for word|explain)\b/.test(u)) return lesson
  if (route.module && /\b(teach|explain|what is|how|why|where|when)\b/.test(u)) return teachModule(route.module)
  if (route.intent === 'navigate' && route.module) return route.ack
  if (route.ack && ['clarify-topic', 'correction', 'clarify-asr', 'follow-up', 'learn-topic'].includes(route.intent)) return route.ack
  if (route.intent === 'fresher-roadmap') {
    return 'Fresher SOC path, stage by stage: one, computer and network basics. Two, security basics. Three, logs and SIEM searching. Four, alert triage. Five, investigation proof — for, against, unknown. Six, Academy and Training practice here in BlueTeamDeck. Seven, interview preparation. Start today with SOC-101 in the Academy, then one Training alert. Tell me your hours per day and I will pace it.'
  }
  if (route.intent === 'teach-investigation') {
    return 'Investigate every L1 alert with this loop: intake, baseline and business context, evidence pivots, enrichment, scope, verdict with confidence, containment or escalation, closure notes. Keep a proof board — for, against, unknown — and ask what would prove you wrong. Stage one is intake: what fired, when, on which user and host?'
  }
  for (const [re, answer] of TOPIC_ANSWERS) if (re.test(u)) return answer
  if (route.module) {
    return `${route.module.label} is where you ${route.module.blurb}. For your question, work it in this order: what fired or what you need, what is normal here, which evidence pivots prove it, then the smallest safe next action. Say "open ${route.module.label}" and I will take you there, or ask the specific part you are stuck on.`
  }
  const topic = route.topic && extractValidTopic(route.topic) ? route.topic : null
  if (!topic) return socTeachingAnswer(raw, { guideMode: ctx?.guideMode, alertId: ctx?.alertId, alertLabel: ctx?.alertLabel, view: ctx?.view, stage: ctx?.stage })
  return `Let us break down ${topic} like an analyst. First, what it is in one plain sentence and where it appears in a SOC. Second, what evidence would prove it — logs, identity, host, network or intel. Third, what normal looks like, so you can spot the abnormal. Fourth, the smallest safe next step. Tell me your level — fresher, L1, L2 or L3 — and I will teach ${topic} stage by stage, or say "open Academy" for the lesson path.`
}
