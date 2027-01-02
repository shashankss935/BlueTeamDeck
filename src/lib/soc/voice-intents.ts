// ============================================================
// BlueTeamDeck SOC Simulator — v130 VOICE ASSISTANT intent engine (pure).
//
// The v129 tutor was push-button (two views, two modes). The v130
// upgrade makes it ALEXA/SIRI-SHAPED: one assistant, available in
// EVERY view, driven by natural speech — "open the training lab",
// "start the phishing lesson", "play the course", "pause", "what
// can you do?" — and every command gets a SPOKEN confirmation.
//
// This module is the fast, deterministic first hop: pure pattern
// matching over the utterance. It needs no network, so the common
// commands respond instantly even when AI is unreachable; the
// `voice-command` AI task (ai-tasks.ts) is the fuzzy second hop
// that only fires when this router misses. Everything here is
// pure and unit-testable — no React, no fetch.
// ============================================================
import { spokenLetterToIndex, stripSpokenFillers, repairAsrUtterance } from '@/lib/soc/voice-pipeline'
import { ASSISTANT_MODULES, findAssistantModule } from './assistant-router'
import { analyzeAssistantDialogue, type AssistantDialogueState, type AssistantHistoryTurn } from './assistant-dialogue'

export type VoiceIntent =
  | 'navigate'
  | 'open-lesson'
  | 'start-scenario'
  | 'narration-play'
  | 'narration-pause'
  | 'narration-resume'
  | 'narration-stop'
  | 'narration-next'
  | 'narration-prev'
  // v131 professor intents — the college-teacher lecture loop
  | 'teach-topic'      // "teach me how to investigate an alert"
  | 'quiz-me'          // v146: "quiz me" after a walkthrough — run the lesson's graded check
  | 'teach-course'     // "teach me the soc 101 course" / "teach me everything about l1"
  | 'lecture-next'     // "next part" while a lecture is playing
  | 'lecture-repeat'   // "say that again" / "repeat"
  | 'lecture-easier'   // "explain it simpler" / "I am a beginner"
  | 'lecture-harder'   // "go deeper" / "more advanced"
  | 'lecture-answer'   // a letter/number or freeform answer while quizzing
  | 'ask'
  // conversational intents — answered instantly, never sent to AI/study fallback
  | 'hearing-check'
  | 'greeting'
  | 'repeat'
  | 'clarify'
  | 'stop'
  | 'thanks'
  | 'fresher-roadmap'
  | 'teach-investigation'
  | 'learn-topic'
  | 'clarify-topic'
  | 'correction'
  | 'clarify-asr'
  | 'follow-up'
  | 'help'
  | 'dismiss'
  | 'unknown'

export interface VoiceCommand {
  intent: VoiceIntent
  /** target view for `navigate`, lesson title for `open-lesson` */
  target?: string
  /** the utterance minus the command words — the question to ask */
  question?: string
  /** human-spoken confirmation of what will happen */
  ack: string
  topic?: string
  dialogueState?: AssistantDialogueState
}

/** The real view map — utterances → SocView. Derived from the ONE
 *  assistant module map so voice, Copilot and navigation never drift
 *  (Sigma, Admin, Profile, Command Center included). */
export const VOICE_VIEW_ALIASES: Array<{ view: string; words: string[] }> =
  ASSISTANT_MODULES.map((m) => ({ view: m.view, words: m.aliases }))

/** Course spoken-name map — utterance fragments → REAL track codes.
 *  "teach me the academy course", "teach me l1", "teach me tier one",
 *  "teach me networking" all land on a real course. */
export const VOICE_COURSE_ALIASES: Array<{ code: string; words: string[] }> = [
  // v151: codes re-pointed at the REAL seven-course curriculum
  // (SOC-101/201/301 + NET/CLOUD/DET/CTI-401) — the retired
  // SOC-100→SOC-501 barrel had drifted out of the Academy entirely.
  // L1 = SOC-101, L2 = SOC-201, L3 = SOC-301 (the real tier labels).
  { code: 'SOC-101', words: ['soc 101', 'soc 100', 'l1', 'level one', 'tier one', 'tier 1', 'foundations', 'foundation course', 'beginner course', 'basics', 'the basics', 'from scratch', 'from the beginning', 'zero', 'academy course', 'everything', 'whole module', 'entire module', 'all modules', 'every module', 'full curriculum', 'whole curriculum', 'all of it'] },
  { code: 'SOC-201', words: ['soc 201', 'l2', 'level two', 'tier two', 'tier 2', 'alert triage', 'triage course', 'first job'] },
  { code: 'SOC-301', words: ['soc 301', 'l3', 'level three', 'tier three', 'tier 3', 'tradecraft', 'hunting course', 'threat hunting', 'investigation course'] },
  { code: 'NET-401', words: ['net 401', 'networking course', 'networking'] },
  { code: 'CLOUD-401', words: ['cloud 401', 'cloud course', 'cloud'] },
  { code: 'DET-401', words: ['det 401', 'detection course', 'detection engineering'] },
  { code: 'CTI-401', words: ['cti 401', 'threat intel course', 'intelligence course'] },
]

/** v140: words that name a COURSE (or pure teaching filler) — used to
 *  decide whether an utterance still has topic content after the course
 *  alias matched. */
const COURSE_STOP = new Set(['teach', 'me', 'tutor', 'lecture', 'educate', 'guide', 'walk', 'through', 'professor', 'course', 'track', 'curriculum', 'class', 'syllabus', 'everything', 'full', 'from', 'the', 'beginning', 'scratch', 'whole', 'entire', 'all', 'modules', 'module', 'every', 'this', 'that', 'please', 'again', 'how', 'what', 'and', 'about', 'step', 'by', 'explain', 'show', 'tier', 'level', 'one', 'two', 'three', 'hundred', 'soc', 'basics', 'job', 'first'])

const WAKE_STRIP = /^(hey |ok |okay )?(soc assistant|assistant|cyber soc|hey soc|soc)\b[:,]?\s*/i

function stripWake(u: string): string {
  return u.replace(WAKE_STRIP, '').trim()
}

/** Lesson-title matching: score every catalog title against the
 *  utterance by shared significant words. Titles come from the
 *  caller (catalog shape: { code, title }[]) so this stays pure. */
export interface LessonRef { code: string; title: string }

/** v140 ACCURACY: concept aliases — phrases a learner naturally says,
 *  mapped to the vocabulary the course titles actually use. "efficient
 *  email analysis" scores against "Phishing analysis, step by step"
 *  only if "email"→"phishing" is folded in. Pure, order-free. */
const CONCEPT_ALIASES: Array<[RegExp, string]> = [
  // v151: the real curriculum's email lessons are "Email analysis
  // fundamentals" / "Email authentication: SPF, DKIM and DMARC" — the old
  // fold (email→phishing) drifted matches to cloud phishing lessons.
  // Fold toward the REAL L1 vocabulary; BEC folds to the BEC lesson.
  [/\bnetwork forensics\b/gi, 'network traffic analysis pcap'],
  [/\bpcap analysis\b/gi, 'network traffic analysis pcap'],
  [/\banalyze (?:an? )?emails?\b/gi, 'email analysis'],
  [/\bemail analysis\b/gi, 'email analysis'],
  [/\bmail analysis\b/gi, 'email analysis'],
  [/\bsuspic(?:ious|ious) mails?\b/gi, 'phishing'],
  [/\bspam\b/gi, 'phishing'],
  [/\bbusiness email compromise\b/gi, 'business email compromise'],
  [/\bbec\b/gi, 'business email compromise'],
  [/(?:^|\s)effective\s/gi, ' '],
  [/(?:^|\s)efficient(?:ly)?\s/gi, ' '],
  [/(?:^|\s)proper(ly)?\s/gi, ' '],
  [/(?:^|\s)quick(ly)?\s/gi, ' '],
  [/\bstep[ -]by[ -]step\b/gi, 'step by step'],
]

/** Fold concept aliases into an utterance (word-level, conservative). */
function expandConcepts(u: string): string {
  let out = u
  for (const [re, rep] of CONCEPT_ALIASES) out = out.replace(re, rep)
  return out.replace(/\s+/g, ' ').trim()
}

function scoreTitle(utterance: string, title: string): number {
  const stop = new Set(['the', 'a', 'an', 'and', 'of', 'to', 'in', 'for', 'lesson', 'course', 'start', 'open', 'teach', 'me', 'about', 'read', 'play', 'what', 'how', 'when', 'which', 'why', 'who', 'is', 'are', 'do', 'does', 'step', 'by', 'depth', 'properly', 'again', 'investigate', 'investigating', 'investigation', 'efficient', 'efficiently', 'learn', 'understand', 'study', 'deep', 'really', 'actually', 'from', 'beginning', 'effective', 'effectively'])
  // v140: weak teaching-verbs don't count against the denominator —
  // "teach me how to investigate efficient email analysis" should score
  // on email/phishing/analysis alone
  const u = expandConcepts(utterance)
  const uw = u.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !stop.has(w))
  const tw = title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2)
  if (!uw.length || !tw.length) return 0
  let hits = 0
  for (const w of uw) if (tw.some((t) => t === w || (w.length > 4 && t.startsWith(w)) || (t.length > 4 && w.startsWith(t)))) hits++
  // v151 tie-break: several real titles score equal (e.g. every
  // alert-flavoured lesson at 1.0) — prefer the title whose OWN words
  // the utterance covers most tightly. Epsilon so it only breaks ties.
  const coverage = hits / Math.max(tw.length, 1)
  return hits / Math.max(uw.length, 1) + coverage * 0.01
}

const NARRATION_VERBS: Array<{ intent: VoiceIntent; re: RegExp; ack: string }> = [
  // v140: "teach" is NOT a narration verb — a teach request with no
  // lesson match falls through to the QUESTION path (the professor
  // still answers it), never to "nothing is playing right now".
  { intent: 'narration-play', re: /\b(play|read|narrate|speak)\b.*\b(lesson|course|chapter|this|it|aloud|again)\b|^read\b|^play\b/, ack: 'Playing course mode.' },
  { intent: 'narration-pause', re: /\bpause\b|\bhold on\b/, ack: 'Paused.' },
  { intent: 'narration-resume', re: /\b(resume|continue|go on|carry on|unpause)\b/, ack: 'Resuming.' },
  { intent: 'narration-stop', re: /\bstop reading\b|\bstop the (lesson|narration|course|voice)\b|\bshut up\b|\bbe quiet\b/, ack: 'Stopped.' },
  { intent: 'narration-next', re: /\b(next|skip forward|forward)\b.*\b(chapter|section)?\b|^next\b/, ack: 'Next chapter.' },
  { intent: 'narration-prev', re: /\b(previous|last|back|go back)\b.*\b(chapter|section)?\b/, ack: 'Previous chapter.' },
]

const HELP_RE = /\b(what can you do|help|what do you (do|say)|commands|how do i use you|abilities)\b/i

// v131 professor regexes
const TEACH_TOPIC_RE = /\b(teach me|tutor me|lecture me|educate me|explain to me|show me how|guide me|walk me through|professor)\b/i
const TEACH_COURSE_RE = /\b(teach|lecture|tutor|educate|guide|walk)\b.*\b(course|track|curriculum|class|syllabus|everything|full course|from the beginning|from scratch)\b/i
const LECTURE_CTRL_RE: Array<{ intent: VoiceIntent; re: RegExp; ack: string }> = [
  { intent: 'lecture-next', re: /^\s*(next|continue|go on|keep going|move on|onward|next part|next chapter)\b/i, ack: '' },
  { intent: 'lecture-repeat', re: /^\s*(repeat|again|say that again|come again|once more|what was that)\b/i, ack: '' },
  { intent: 'lecture-easier', re: /\b(easier|simpler|simplify|i.?m (a )?(beginner|new|fresher|lost|confused)|too (hard|fast|complex)|dumb it down|plain english|slow down)\b/i, ack: '' },
  { intent: 'lecture-harder', re: /\b(harder|deeper|more advanced|go deeper|advanced|denser|expert level|give me everything)\b/i, ack: '' },
]
/** A quiz answer while the professor is quizzing: a bare letter/number
 *  ("b", "option two", "the second one") or a freeform sentence — the
 *  caller flags `awaitingAnswer` when a check question is live. */
const QUIZ_OPTION_RE = /^\s*(?:option\s+)?([a-d1-4])\s*[.!)\]]?\s*$/i
const SPOKEN_NUMBER: Record<string, number> = { one: 0, first: 0, '1': 0, a: 0, two: 1, second: 1, '2': 1, b: 1, three: 2, third: 2, '3': 2, c: 2, four: 3, fourth: 3, '4': 3, d: 3 }
const DISMISS_RE = /^(dismiss|goodbye|bye)[.!?]*$/i
const SCENARIO_RE = /\b(start|run|launch|give me|open)\b.*\b(scenario|simulation|drill|exercise|challenge|practice)\b/i

/** Shashank's exact starting flows (2026-12-25): fresher SOC roadmap,
 *  teach-me L1 investigation, and learn-about-a-topic. Deterministic
 *  stage-wise scripts so talk-back works even if Nemotron fails.
 *  General career/method teaching only — never active-case hints. */
export interface VoiceFlow { intent: 'fresher-roadmap' | 'teach-investigation' | 'learn-topic' | 'clarify-topic' | 'correction' | 'clarify-asr' | 'follow-up'; topic?: string; ack: string; dialogueState?: AssistantDialogueState }
const TOPIC_SCRIPTS: Record<string, string> = {
  phishing: 'Phishing is a fake message that tricks a person into clicking, logging in, or paying. Stage one: check sender, links, attachments, and urgency. Proof question: what three things will you check first in a suspicious email? Say next when ready.',
  dns: 'DNS turns names into IP addresses, and attackers abuse it for command-and-control and data theft. Stage one: who queried what, how often, and is it normal for that host? Proof question: why is one DNS lookup not enough to call it malicious? Say next when ready.',
  identity: 'Identity investigation asks: who signed in, from where, on what device, with MFA or not, and is that normal for them? Stage one: person, location, sign-in history, roles. Proof question: what makes a login suspicious besides a wrong password? Say next when ready.',
  malware: 'Malware analysis starts safely: do not run it. Stage one: file hash, where it came from, which host and user, and what it touched. Proof question: why do we check the hash before opening the file? Say next when ready.',
  siem: 'A SIEM collects logs so you can search evidence across hosts, users, and time. Stage one: pick the time window, then pivot by user, host, IP, and process. Proof question: what is your first pivot after an alert fires? Say next when ready.',
}
export function voiceFlowCommand(
  rawUtterance: string,
  opts?: { dialogueState?: AssistantDialogueState; history?: AssistantHistoryTurn[] },
): VoiceFlow | null {
  const cleaned = repairAsrUtterance(stripSpokenFillers(rawUtterance)) || rawUtterance
  const u = stripWake(cleaned).toLowerCase().replace(/[.!?]+$/, '').trim()
  if (!u) return null
  // Dialogue state machine first: invalid/missing topics, corrections,
  // ASR ambiguity, pending-topic answers and follow-ups are resolved
  // deterministically and never taught as topics.
  const dialogue = analyzeAssistantDialogue(rawUtterance, { state: opts?.dialogueState, history: opts?.history })
  // v256 repair — the v255 round-2 yield doctrine extends to the new
  // dialogue layer: an EXPLICIT teach request ("teach me how to analyze
  // emails", "teach me the whole module", "teach me the lesson X")
  // belongs to the catalog matchers (teach-course / open-lesson /
  // teach-topic, the v140 user-failure contract); the pending-topic
  // clarification may only claim requests with NO teach verb and NO
  // lesson/course noun ("hi I want to learn"). ASR ambiguity ("teach me
  // about s o c l m") stays a clarify-asr turn — that is a hearing
  // problem, not a routing one.
  const explicitTeachRequest = /\b(teach|tutor|lecture|educate)\b/.test(u) || /\b(lesson|chapter|section|course|module)\b/.test(u)
  if (dialogue.kind === 'clarify-topic' && explicitTeachRequest) {
    // fall through to the matchers below — the caller's catalog routing
    // decides; the pending-topic state this clarify would have set is
    // dropped on purpose (we are not clarifying anything).
  } else if (dialogue.kind === 'clarify-topic' || dialogue.kind === 'correction' || dialogue.kind === 'clarify-asr' || dialogue.kind === 'follow-up') {
    return { intent: dialogue.kind, topic: dialogue.topic, ack: dialogue.ack, dialogueState: dialogue.state }
  }
  if (dialogue.kind === 'fresher-roadmap') {
    return { intent: 'fresher-roadmap', ack: dialogue.ack, dialogueState: dialogue.state }
  }
  if (dialogue.kind === 'teach-investigation' && !/\b(email|mail|phishing|malware|dns|siem|network|identity|endpoint|sigma|ioc)\b/.test(u)) {
    return { intent: 'teach-investigation', topic: 'investigation', ack: dialogue.ack, dialogueState: dialogue.state }
  }
  if (dialogue.kind === 'learn-topic' && dialogue.topic) {
    const teachVerb = /\b(teach|tutor|lecture|educate)\b/.test(u)
    const hasLessonNoun = /\b(lesson|chapter|section|course|module)\b/.test(u)
    // Explicit teach requests still reach catalog lesson routing;
    // pending-topic short answers and learn-about use dialogue script.
    if (!teachVerb && !hasLessonNoun) {
      return { intent: 'learn-topic', topic: dialogue.topic, ack: dialogue.ack, dialogueState: dialogue.state }
    }
    if (opts?.dialogueState?.pending) {
      return { intent: 'learn-topic', topic: dialogue.topic, ack: dialogue.ack, dialogueState: dialogue.state }
    }
  }
  const roadmap = /\b(i'?m a fresher|i am a fresher|as a fresher|fresher)\b/.test(u)
    || /\b(start|become|work) as an? (soc|stock|security) analyst\b/.test(u)
    || /\b(where do i start|how do i start|what do i learn|what should i learn)\b/.test(u) || /\bi want to learn( about this)?$/.test(u) || /^hi i want to learn$/.test(u)
  if (roadmap && !/\b(this alert|this case)\b/.test(u)) {
    return { intent: 'fresher-roadmap', ack: 'Here is your fresher SOC analyst path, stage by stage. One, computer and network basics. Two, security basics. Three, logs and SIEM searching. Four, alert triage. Five, investigation proof: for, against, unknown. Six, Academy and Training practice here in BlueTeamDeck. Seven, interview preparation. Start today with SOC-101 in the Academy, then one Training alert. Tell me how many hours a day you can study, or say teach me investigation.' }
  }
  const investigate = /\b(teach me|show me|how do i|how to|learn)\b.*\binvestigat/.test(u)
    || /\binvestigat.*\b(l1|level one|tier one|fresher|alerts)\b/.test(u)
  // v255 fix: the generic investigation script is for BARE/TIER requests
  // only ("teach me how to investigate", "how to investigate L1 alerts").
  // An utterance naming a real TOPIC OBJECT ("efficient email analysis",
  // "a phishing alert", "malware infections") belongs to the catalog
  // teach-topic matchers — the v140 doctrine: the phishing-lesson request
  // must reach the phishing LESSON, not the generic loop script.
  const hasTopicObject = /\b(email|mail|phishing|phish|malware|ransomware|dns|siem|log|logs|firewall|network|packet|vuln|vulnerability|incident response|privilege|account|user|identity|endpoint|threat hunt|hunting|sigma|ioc|indicator|exfil|exfiltrat|beacon|c2|command and control)\w*\b/.test(u)
  if (investigate && !hasTopicObject && !/\b(this alert|this case|this incident)\b/.test(u)) {
    return { intent: 'teach-investigation', ack: 'Good. Investigate every L1 alert with this loop. One intake: what fired and when. Two baseline: is this normal for the user, host, and business. Three evidence pivots: identity, host, IP, file, email, network. Four enrichment: intel and asset context. Five scope: who else is affected. Six verdict with confidence, using for, against, and unknown proof. Seven containment or escalation. Eight closure notes. Stage one now: intake. Check question: before judging an alert, what three facts do you write down first? Answer me, or say next.' }
  }
  const topicMatch = u.match(/\b(?:i want to learn about|learn about|teach me about|teach me|explain)\s+(.+)$/)
  if (topicMatch) {
    const topic = topicMatch[1]!.replace(/\b(please|today|now)\b/g, '').trim()
    if (topic && topic.length > 2 && !/^(this|that|it|something|anything|stuff|things)$/.test(topic) && topic.split(' ').length <= 5) {
      // v255 fix: an explicit TEACH verb ("teach me phishing analysis
      // step by step") belongs to the CATALOG matchers below (v131
      // teach-course / v140 teach-topic lesson routing) — the generic
      // learn-topic script may only claim the utterance when NO teach
      // verb opens it, else the exact v140 user failure regresses: the
      // phishing lesson request collapsing into a generic ask.
      const teachVerb = /\b(teach|tutor|lecture|educate)\b/.test(u) || /\bhow (do i|to)\b/.test(u)
      const hasLessonNoun = /\b(lesson|chapter|section|course|module)\b/.test(u)
      if (!teachVerb && !hasLessonNoun) {
        const key = Object.keys(TOPIC_SCRIPTS).find((k) => topic.includes(k))
        return { intent: 'learn-topic', topic, ack: key ? TOPIC_SCRIPTS[key]! : `Good, let us learn ${topic} stage by stage. Stage one: what it is, where you see it in a SOC, and what evidence proves it. Tell me what you already know about ${topic}, or say next and I will start from zero.` }
      }
    }
  }
  return null
}

/** Conversational turns that must NEVER reach the AI/study path:
 *  hearing checks, greetings, repeat/clarify, stop and thanks are
 *  answered deterministically and instantly (no provider call, no
 *  lesson/glossary fallback). Pure — shared by the voice hub, the
 *  ask-question task and the Copilot task so every surface behaves
 *  the same. Returns null for anything study-shaped. */
export function conversationalCommand(
  rawUtterance: string,
  opts?: { dialogueState?: AssistantDialogueState; history?: AssistantHistoryTurn[] },
): VoiceCommand | null {
  const cleaned = repairAsrUtterance(stripSpokenFillers(rawUtterance)) || rawUtterance
  const u = stripWake(cleaned).toLowerCase().replace(/[.!?]+$/, '').trim()
  if (!u) return null
  if (/^(hear me|can you hear me|hello can you hear( me)?|hi can you hear( me)?)$/.test(u) || /\b(can|could|do) you hear (me|my voice)\b/.test(u) || /\bare you hearing (me|my voice)\b/.test(u) || /\bare you (there|listening)\b/.test(u) || /\b(mic|microphone) (check|test)\b/.test(u) || /^(mic|microphone) check( please)?$/.test(u) || /^testing( testing)?( one two( three)?| mic| microphone)?$/.test(u)) {
    const heard = cleaned.trim().replace(/[.!?]+$/, '')
    return { intent: 'hearing-check', ack: `Yes, I can hear you. I heard: "${heard}". Ask me a SOC question, or say teach me, open academy, or help.` }
  }
  const flow = voiceFlowCommand(rawUtterance, opts)
  if (flow && (flow.intent !== 'learn-topic' || opts?.dialogueState?.pending)) {
    return { intent: flow.intent, ack: flow.ack, topic: flow.topic, dialogueState: flow.dialogueState }
  }
  if (/^(hi|hello|hey|hiya|namaste|good (morning|afternoon|evening))( there| assistant)?$/.test(u)) {
    return { intent: 'greeting', ack: 'Hello. I can hear you. Ask me a SOC question, or say teach me, open academy, or help.' }
  }
  if (/^(repeat( that| it| please)?|say that again|come again|once more|what was that|pardon)$/.test(u)) {
    return { intent: 'repeat', ack: '' }
  }
  if (/^(what do you mean|i don'?t understand|i did not understand|clarify( that)?|explain that again)$/.test(u)) {
    return { intent: 'clarify', ack: 'Tell me which part was unclear, or ask the question again in your own words and I will explain it more simply.' }
  }
  if (/^(stop|stop talking|stop speaking|cancel|nevermind|never mind|be quiet|shut up)$/.test(u)) {
    return { intent: 'stop', ack: 'Stopped.' }
  }
  if (/^(thanks|thank you|thanks a lot|thank you so much|great thanks|ok(ay)? thanks|ok(ay)? thank you)$/.test(u)) {
    return { intent: 'thanks', ack: "You're welcome. Ask me anything else, or say help." }
  }
  return null
}

/**
 * Route a spoken utterance to an intent. Deterministic — the AI hop
 * only runs when this returns `unknown`. `lessons` is the real
 * catalog (for open-lesson matching).
 *
 * Ordering matters (v130 tuning against the full 22-lesson catalog):
 *   lesson-title candidates need an explicit lesson NOUN (lesson/
 *   chapter/section) AND a strong word overlap, else "open the threat
 *   intel screen" would wrongly open the CTI lesson and "start a
 *   phishing scenario" would wrongly open the phishing lesson;
 *   scenario beats lesson; narration-stop is honored even when
 *   nothing is playing (harmless), other narration verbs need a live
 *   player; navigate needs a nav verb or a short bare mention.
 */
export function routeVoiceCommand(
  rawUtterance: string,
  lessons: LessonRef[],
  opts?: { hasActiveNarration?: boolean; currentView?: string; awaitingAnswer?: boolean; lectureLive?: boolean; dialogueState?: AssistantDialogueState; history?: AssistantHistoryTurn[] },
): VoiceCommand {
  // v139 ASR FIDELITY: strip spoken fillers ("um what is...") and repair
  // common mis-hearings BEFORE any pattern sees the text — cleaner input
  // raises intent-classification accuracy across every branch below.
  const cleanedUtterance = repairAsrUtterance(stripSpokenFillers(rawUtterance)) || rawUtterance
  const u = stripWake(cleanedUtterance).toLowerCase().replace(/[.!?]+$/, '')
  if (!u) return { intent: 'unknown', ack: "I didn't catch that." }

  // Conversational turns first — before lecture/teach/lesson/question
  // routing, so "can you hear my voice" can never become a study answer.
  // While a quiz answer is being captured only the hearing check (and
  // greeting/thanks/clarify) interrupts; repeat/stop stay answers there.
  const conv = conversationalCommand(rawUtterance, opts)
  if (conv && !(opts?.awaitingAnswer && (conv.intent === 'repeat' || conv.intent === 'stop'))) return conv

  // 0. v131: the professor's lecture loop — while a lecture is live,
  //    control verbs and quiz answers belong to it, not to navigation
  if (opts?.awaitingAnswer) {
    // v139: homophone-aware letter recovery FIRST — "bee"/"see"/"dee"
    // and hedged answers ("um, I'd say B") used to fall through to the
    // freeform grader and get marked wrong for being an OPTION LETTER.
    const letterIdx = spokenLetterToIndex(rawUtterance)
    if (letterIdx !== null && letterIdx < 4) {
      return { intent: 'lecture-answer', target: String(letterIdx), ack: '' }
    }
    const m = QUIZ_OPTION_RE.exec(u)
    if (m) {
      const idx = SPOKEN_NUMBER[m[1]!.toLowerCase()] ?? -1
      return { intent: 'lecture-answer', target: String(idx < 0 ? m[1]!.toLowerCase() : idx), ack: '' }
    }
    return { intent: 'lecture-answer', question: stripCommandWords(rawUtterance), ack: '' }
  }
  if (opts?.lectureLive) {
    for (const c of LECTURE_CTRL_RE) if (c.re.test(u)) return { intent: c.intent, ack: '' }
    // while lecturing, a teach request switches topic; everything else
    // falls through to the teacher as a spoken question
  }

  // Open learn-about-a-topic turns go through `ask` so the LLM answers
  // naturally first, falling back to the deterministic topic script offline.
  const learnFlow = voiceFlowCommand(rawUtterance, opts)
  if (learnFlow?.intent === 'learn-topic') return { intent: 'ask', question: stripCommandWords(rawUtterance), ack: '' }

  // 0b. v131: teach-course ("teach me the tier one course") — a teach verb
  //     + a course alias beats topic matching
  if (TEACH_TOPIC_RE.test(u) || TEACH_COURSE_RE.test(u)) {
    let course: { code: string; phrase: string; len: number } | null = null
    for (const a of VOICE_COURSE_ALIASES) {
      for (const w of a.words) {
        if (u.includes(w) && (!course || w.length > course.len)) course = { code: a.code, phrase: w, len: w.length }
      }
    }
    // v140: a course alias only wins when the utterance carries no
    // strong topic words — "teach me the module on email analysis" is
    // the phishing lesson, not the whole curriculum. The ALIAS PHRASE
    // ITSELF is not topic content ("tier one" ≠ a topic).
    if (course) {
      const stripped = u.replace(course.phrase, ' ')
      const topicWords = expandConcepts(stripped).split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !COURSE_STOP.has(w))
      if (topicWords.length === 0) return { intent: 'teach-course', target: course.code, ack: '' }
    }
  }

  // 1. a lesson-title candidate — only with an explicit lesson noun
  const hasLessonNoun = /\b(lesson|chapter|section)\b/.test(u)
  let lessonPick: { l: LessonRef; s: number } | null = null
  if (hasLessonNoun && lessons.length) {
    for (const l of lessons) {
      const s = scoreTitle(u, l.title)
      if (s >= 0.5 && (!lessonPick || s > lessonPick.s)) lessonPick = { l, s }
    }
  }
  if (lessonPick) {
    return { intent: 'open-lesson', target: lessonPick.l.title, ack: `Opening the lesson "${lessonPick.l.title}".` }
  }

  // 1b. v131: teach-topic — a teach/explain verb anywhere in the
  //     utterance routes to the BEST matching lesson even without the
  //     lesson noun ("how do I investigate an alert in depth")
  const wantsTeach = TEACH_TOPIC_RE.test(u) || /\b(how do i|how to|learn|study|understand|give me a lecture|lecture on)\b/i.test(u)
  if (wantsTeach) {
    // a teach verb or how-do-i phrase lowers the match bar: the learner
    // WANTS the closest lesson, and intensifier words ("in depth",
    // "step by step", "properly") dilute the score
    const bar = TEACH_TOPIC_RE.test(u) ? 0.33 : 0.25
    let best: { l: LessonRef; s: number } | null = null
    for (const l of lessons) {
      const sc = scoreTitle(u, l.title)
      if (sc >= bar && (!best || sc > best.s)) best = { l, s: sc }
    }
    if (best) return { intent: 'teach-topic', target: best.l.title, ack: '' }
  }

  // 1c. v146: "quiz me" / "run the knowledge check" / "bank it" — the
  //     post-walkthrough graded check (the hub's kcOfferRef decides which
  //     lesson; the utterance itself carries no target).
  if (/\b(quiz me|test me|run (the|my)? ?(knowledge check|check|quiz)|bank it|grade me)\b/i.test(u)) {
    return { intent: 'quiz-me', target: '', ack: '' }
  }

  // 2. narration verbs — pause/resume/skip need a live player; play can
  //    start one; stop reading is honored regardless (harmless no-op)
  for (const n of NARRATION_VERBS) {
    if (n.re.test(u)) {
      if (n.intent !== 'narration-play' && n.intent !== 'narration-stop' && !opts?.hasActiveNarration) continue
      return { intent: n.intent, ack: n.ack }
    }
  }

  // 3. dismissal — bare "stop"/"thanks" ends the conversation ("stop
  //    reading" was already captured above)
  if (DISMISS_RE.test(u)) return { intent: 'dismiss', ack: '' }

  // 4. help
  if (HELP_RE.test(u)) {
    return { intent: 'help', ack: 'You can ask me anything about security — networking basics, how to investigate an alert, malware, threat intel. Or say teach me how to investigate an alert, teach me the tier one course, open academy, open the training lab, play the lesson, pause, next chapter, or name any screen to jump to it.' }
  }

  // 5. scenario start (before lesson/navigation — "start a phishing
  //    scenario" must never become the phishing lesson)
  if (SCENARIO_RE.test(u)) return { intent: 'start-scenario', ack: 'Opening the Training Lab. Pick a scenario and I will narrate the brief.' }

  // 6. navigate — a nav verb or a short bare mention; longest alias
  //    phrase wins ("threat intel" beats "intel")
  const navVerb = /\b(open|go to|goto|show|take me|switch to|jump to|navigate|bring up|launch)\b/.test(u)
  if (navVerb || u.split(/\s+/).length <= 3) {
    const mod = findAssistantModule(u)
    if (mod) {
      if (/\b(somewhere|anywhere|something|anything)\b/.test(u) && !navVerb) {
        return { intent: 'ask', question: stripCommandWords(rawUtterance), ack: '' }
      }
      // Explicit "open X" always navigates + confirms, even if already
      // there (page resets to top in the hub); bare mention of the
      // current module stays a question.
      if (!navVerb && opts?.currentView === mod.view) return { intent: 'ask', question: stripCommandWords(rawUtterance), ack: '' }
      return { intent: 'navigate', target: mod.view, ack: `Opening ${mod.label} — ${mod.blurb}.` }
    }
  }

  // 7. everything else is a question
  return { intent: 'ask', question: stripCommandWords(rawUtterance), ack: '' }
}

/** Drop leading command verbs so "hey soc, what is DNS tunneling" asks
 *  the question cleanly. */
function stripCommandWords(u: string): string {
  return stripWake(u)
    .replace(/^(please\s+)?(can you\s+|could you\s+|tell me\s+|explain\s+|show me\s+|open\s+|go to\s+)/i, '')
    .trim() || stripWake(u)
}


/** v140: best lesson for a teach utterance, using the SAME scoring the
 *  router uses (concept aliases + weak-word filtering) but with a lower
 *  bar — the caller already knows the user wants to LEARN something.
 *  Pure; catalog passed in. */
export function bestLessonForUtterance(utterance: string, lessons?: LessonRef[]): { code: string; title: string } | null {
  const uw = expandConcepts(utterance)
  let best: { l: { code: string; title: string }; s: number } | null = null
  for (const l of lessons ?? []) {
    const sc = scoreTitle(uw, l.title)
    if (sc > 0.15 && (!best || sc > best.s)) best = { l: { code: l.code, title: l.title }, s: sc }
  }
  return best?.l ?? null
}

/** v140: exact-title lookup across the catalog. Pure. */
export function findLessonByTitle(title: string | undefined, lessons?: LessonRef[]): { code: string; title: string } | null {
  if (!title) return null
  const t = title.toLowerCase().trim()
  for (const l of lessons ?? []) if (l.title.toLowerCase() === t) return { code: l.code, title: l.title }
  return null
}
