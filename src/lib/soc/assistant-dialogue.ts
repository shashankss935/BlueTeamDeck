// Advanced conversational state machine for the ONE assistant.
//
// The old router treated any words after "learn about" as a topic, so
// "something", a whole correction sentence, and ASR gibberish were all
// "taught" back to the learner. This pure module is the dialogue
// layer above intent routing: it validates topics, remembers a
// pending question/level/topic/stage, understands corrections and
// short follow-ups, repairs common SOC ASR confusions, and only then
// lets a real topic reach the provider or a lesson suggestion.

export type AssistantLevel = 'fresher' | 'l1' | 'l2' | 'l3'
export type AssistantPending = 'topic' | 'level' | 'asr-clarify' | null

export interface AssistantDialogueState {
  pending?: AssistantPending
  level?: AssistantLevel
  topic?: string
  stage?: number
  lastLesson?: string
  updatedAt?: number
}

export interface AssistantHistoryTurn {
  role: 'user' | 'assistant'
  content: string
}

export type AssistantDialogueKind =
  | 'clarify-topic'
  | 'correction'
  | 'clarify-asr'
  | 'fresher-roadmap'
  | 'teach-investigation'
  | 'learn-topic'
  | 'follow-up'
  | 'level-set'
  | 'none'

export interface AssistantDialogueResult {
  kind: AssistantDialogueKind
  /** normalized utterance after ASR repair */
  normalized: string
  topic?: string
  level?: AssistantLevel
  stage: number
  ack: string
  state: AssistantDialogueState
  /** true when this turn must be answered deterministically with no provider call */
  deterministic: boolean
}

const TOPIC_CHOICES = 'phishing, DNS, identity, SIEM, investigation, or the fresher roadmap'

const KNOWN_TOPICS: Array<[RegExp, string]> = [
  [/\bphishing\b/, 'phishing'],
  [/\bdns(?: tunneling| tunnelling)?\b/, 'dns tunneling'],
  [/\bidentity\b|\bentra\b|\bmfa\b|\bimpossible travel\b/, 'identity'],
  [/\bsiem\b|\blog search(?:ing)?\b/, 'siem'],
  [/\bmalware\b|\bransomware\b/, 'malware'],
  [/\bsigma\b/, 'sigma'],
  [/\bmitre\b|\batt&ck\b|\battack framework\b/, 'mitre att&ck'],
  [/\bnetwork(?: monitor| traffic| forensics)?\b|\bpcap\b/, 'network'],
  [/\bvulnerabilit(?:y|ies)\b|\bcve\b/, 'vulnerabilities'],
  [/\bincident response\b|\bincidents?\b/, 'incident response'],
  [/\bthreat hunt(?:ing)?\b/, 'threat hunting'],
  [/\bemail analysis\b|\bmail analysis\b/, 'email analysis'],
  [/\binvestigation\b|\binvestigate\b/, 'investigation'],
  [/\bsoc analyst\b|\bsoc l1\b|\bl1 analyst\b/, 'soc l1'],
  [/\bzero trust\b/, 'zero trust'],
  [/\bcloud security\b|\bcloud\b/, 'cloud security'],
  [/\bendpoint\b|\bedr\b/, 'endpoint security'],
  [/\bthreat intel(?:ligence)?\b|\bioc\b/, 'threat intelligence'],
]

const INVALID_TOPICS = new Set([
  'something', 'anything', 'everything', 'nothing', 'it', 'that', 'this', 'stuff',
  'things', 'thing', 'topic', 'a topic', 'some topic', 'new topic', 'something new',
  'something else', 'anything else', 'whatever', 'unknown', 'soc', 'security',
])

const HARD_META_RE = /\b(i have not mentioned|i haven't mentioned|have not mentioned yet|haven't mentioned yet|not mentioned yet|i will mention|i want to mention|let me mention|correct myself|no not that)\b/
const CONVERSATIONAL_OPENER_RE = /^(?:wait|hold on|i mean|i meant|actually|no not|not that|correction|first let me|before that)\b/
const META_RE = /\b(i have not mentioned|i haven't mentioned|have not mentioned yet|haven't mentioned yet|not mentioned yet|i will mention|i want to mention|let me mention|wait|not that|no not|i mean|i meant|correction|correct myself|hold on|first let me|before that)\b/
const REAL_QUESTION_RE = /\b(what|how|why|when|where|who|which|explain|tell me|teach|learn|understand|study|can you|could you|would you|does|is|are)\b/
const LEARN_RE = /\b(i want to learn|want to learn|learn about|teach me|explain|tell me about|study|understand)\b/
const VOWELLESS_SOC_ACRONYMS = /\b(soc|siem|dns|ioc|ioa|mfa|edr|ndr|xdr|waf|cve|cvss|spf|dkim|dmarc|kql|spl|smb|rdp|ssh|tls|ssl|tcp|udp|icmp|bgp|http|https|sql|xss|api|iam|vpn|ttp|jwt|ntlm|ldap|pdf|dll|exe|sys|pcap|l1|l2|l3|c2)\b/g

function stripConversationalOpeners(u: string): string {
  let out = u.trim()
  for (let i = 0; i < 3; i++) {
    const next = out
      .replace(/^(?:hey|hi|hello|okay|ok|so|well|wait|hold on|actually|i mean|i meant|sorry|please|no not|not that|correction)\s+/, '')
      .replace(/^(?:can you|could you|would you|please)\s+/, '')
      .trim()
    if (next === out) break
    out = next
  }
  return out
}

export function normalizeAssistantDialogue(raw: string): string {
  let u = raw.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9&' ]+/g, ' ').replace(/\s+/g, ' ').trim()
  // Join spaced ASR letters/digits: "s o c l m" -> "soclm",
  // "s o c l 1" -> "socl1". Only runs of single-character tokens.
  u = u.replace(/\b(?:[a-z0-9] ){2,}[a-z0-9]\b/g, (m) => m.replace(/ /g, ''))
  u = u
    .replace(/\bstock analyst\b/g, 'soc analyst')
    .replace(/\bs o c\b/g, 'soc')
    .replace(/\bsoc l one\b/g, 'soc l1')
    .replace(/\bsoc level one\b/g, 'soc l1')
    .replace(/\btier one\b/g, 'l1')
    .replace(/\blevel one\b/g, 'l1')
  // "how to investment" is an ASR confusion in a SOC learning context.
  // Preserve genuine finance questions that name money/markets.
  if (!/\b(stock market|shares|mutual fund|money|finance|portfolio|crypto|bitcoin)\b/.test(u)) {
    u = u.replace(/\bhow to investment\b/g, 'how to investigate')
      .replace(/\bteach me investment\b/g, 'teach me investigation')
      .replace(/\blearn investment\b/g, 'learn investigation')
      .replace(/\binvestment\b(?=\s+(?:l1|alert|alerts|soc|fresher)\b)/g, 'investigation')
  }
  return u.replace(/\s+/g, ' ').trim()
}

export function detectAssistantLevel(raw: string): AssistantLevel | undefined {
  const u = normalizeAssistantDialogue(raw)
  if (/\b(fresher|complete beginner|beginner|new to soc|starting from zero)\b/.test(u)) return 'fresher'
  if (/\b(l1|level 1|tier 1|soc l1)\b/.test(u)) return 'l1'
  if (/\b(l2|level 2|tier 2|soc l2)\b/.test(u)) return 'l2'
  if (/\b(l3|level 3|tier 3|soc l3)\b/.test(u)) return 'l3'
  return undefined
}

function cleanTopic(topic: string): string {
  return topic
    .replace(/\b(please|today|now|stage by stage|step by step|in detail|for a fresher|for fresher|for l1|for l2|for l3)\b/g, ' ')
    .replace(/^(the|a|an)\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractValidTopic(raw: string): string | null {
  const u = normalizeAssistantDialogue(raw)
  if (!u || HARD_META_RE.test(u)) return null
  const stripped = stripConversationalOpeners(u)
  if (!stripped || CONVERSATIONAL_OPENER_RE.test(stripped) && stripped.split(' ').length <= 3) return null
  const wordCount = stripped.split(' ').length
  for (const [re, topic] of KNOWN_TOPICS) {
    // Allow bare known-topic answers and natural multi-word SOC questions (up to ~12 words).
    if (re.test(stripped) && (wordCount <= 8 || LEARN_RE.test(stripped) || REAL_QUESTION_RE.test(stripped))) return topic
  }
  const m = stripped.match(/\b(?:i want to learn about|learn about|teach me about|teach me|explain|tell me about|study|understand|what is|what are|how does|how do|how to|why does|why is|why do)\s+(.+)$/)
    ?? stripped.match(/^(?:topic is|i choose|choose|let us learn|lets learn|let's learn)\s+(.+)$/)
  const rawCandidate = m?.[1] ?? (wordCount <= 4 ? stripped : '')
  const candidate = cleanTopic(rawCandidate.replace(/^(?:what is|what are|how does|how do|how to|why does|why is|why do|about)\s+/, ''))
  if (!candidate || INVALID_TOPICS.has(candidate)) return null
  if (candidate.split(' ').length > 12) return null
  if (/\b(i|you|want|mention|mentioned|ask|asked|learn|teach|say|said|yet)\b/.test(candidate)) return null
  if (!/[aeiou]/.test(candidate.replace(VOWELLESS_SOC_ACRONYMS, 'a'))) return null
  return candidate
}

function stateFromHistory(history: AssistantHistoryTurn[] = []): AssistantDialogueState {
  const state: AssistantDialogueState = {}
  for (const turn of history.slice(-10)) {
    const u = normalizeAssistantDialogue(turn.content)
    if (turn.role === 'assistant' && /\bwhat topic\b|\bwhich topic\b/.test(u)) state.pending = 'topic'
    if (turn.role === 'assistant' && /\bdid you mean soc l1\b/.test(u)) state.pending = 'asr-clarify'
    const level = detectAssistantLevel(turn.content)
    if (turn.role === 'user' && level) state.level = level
    const topic = turn.role === 'user' ? extractValidTopic(turn.content) : null
    if (topic) { state.topic = topic; state.pending = null }
  }
  return state
}

const TEACHING: Record<string, string[]> = {
  phishing: [
    'Stage one: phishing is a fake message that tricks a person into clicking, logging in, or paying. In a SOC you check sender domain, SPF/DKIM/DMARC, links, attachments, urgency, and who else received it. Example: a password-reset email from a look-alike domain. Check question: what three things will you verify before calling it phishing? Say next, example, or quiz.',
    'Stage two: prove it with headers and infrastructure. Compare the visible sender with the authenticated domain, inspect the real URL destination, and search the mailbox for other recipients. Normal mail passes authentication and matches known business flow. Say next for containment, or example for another case.',
    'Stage three: contain by removing the message, blocking the URL/domain, resetting exposed credentials, and hunting for clicks. Close with evidence, scope, and what would have proved it benign. Say quiz to test yourself, or open Mail & Malware to practise.',
  ],
  'dns tunneling': [
    'Stage one: DNS normally turns names into IP addresses. Tunneling hides data inside long or frequent DNS queries. Evidence is query length, frequency, rarity, record type, and the process making the requests. Check question: why is one unusual DNS lookup not enough proof? Say next, example, or quiz.',
    'Stage two: baseline the host and compare peers. Beaconing is regular like a metronome; tunneling often has high entropy subdomains and unusual TXT/NULL records. Say next for response, or example.',
    'Stage three: identify the process and user, scope other hosts, block the domain carefully, and preserve logs before cleanup. Say quiz, or open Network Monitor.',
  ],
  identity: [
    'Stage one: identity investigation asks who signed in, from where, on what device, with MFA or not, and whether that is normal. Evidence includes Entra sign-in history, roles, risk, location, IP, client, and recent changes. Check question: what makes a login suspicious besides a wrong password? Say next, example, or quiz.',
    'Stage two: compare the person with their own baseline and peers. Impossible travel, dormant-account use, MFA fatigue, and new device plus sensitive role are stronger together than alone. Say next for containment.',
    'Stage three: revoke sessions, reset credentials, require MFA, review role changes, and scope mailbox/cloud actions. Say quiz, or open Alert Triage.',
  ],
  siem: [
    'Stage one: a SIEM collects logs so you can search evidence across users, hosts, IPs, processes, and time. Start with the time window, then pivot by user, host, IP, and process. Check question: what is your first pivot after an alert fires? Say next, example, or quiz.',
    'Stage two: a good query answers one falsifiable question. Narrow first, then widen scope; save the query and the negative results too. Say next for a worked pattern.',
    'Stage three: turn repeated successful searches into a detection with a false-positive shape and tuning knob. Say quiz, or open SIEM Terminal.',
  ],
  malware: [
    'Stage one: never run suspicious malware to see what happens. Start with hash, source, host, user, process tree, persistence, and network touches. Check question: why check the hash before opening the file? Say next, example, or quiz.',
    'Stage two: reputation is enrichment, not proof. Behaviour on the host and scope across endpoints decide severity. Say next for containment.',
    'Stage three: isolate reversibly, preserve evidence, hunt the hash and infrastructure, then eradicate and recover. Say quiz, or open Mail & Malware.',
  ],
  investigation: [
    'Stage one, intake: write what fired, when, which user and host, and the exact evidence. Do not judge yet. Keep proof in three columns: for, against, and unknown. Check question: what three facts do you record before forming a verdict? Say next, example, or quiz.',
    'Stage two, baseline and pivots: ask what is normal for this user, host, and business process, then pivot identity, host, IP, file, email, network, asset, and change records. Keep for, against, and unknown proof separate. Say next for verdict and closure.',
    'Stage three, decide and close: verdict with confidence, containment or escalation, scope, and closure notes that another analyst can reproduce. Ask what would prove you wrong before submitting. Say quiz, or open Alert Triage.',
  ],
  'soc l1': [
    'SOC L1 is the first investigation seat: intake alerts, check baseline, gather identity/host/network evidence, prove true or false positive, escalate with scope, and write clear closure notes. Stage one is alert intake and triage discipline. Check question: what do you check before escalating? Say next, example, or quiz.',
    'Stage two is pivots and proof: Entra identity, EDR host, email headers, DNS/proxy, asset owner, change record, and threat intel. Say next for the L1 daily workflow.',
    'Stage three is quality: confidence, falsification, containment, handover, and learning from false positives. Say quiz, or open Academy for the L1 path.',
  ],
}

export function teachingAnswer(topic: string, level: AssistantLevel = 'fresher', stage = 1, mode: 'teach' | 'next' | 'example' | 'quiz' = 'teach'): string {
  const key = Object.keys(TEACHING).find((k) => topic.includes(k) || k.includes(topic))
  const stages = key ? TEACHING[key]! : null
  if (mode === 'quiz') {
    return `Quiz on ${topic}: name the evidence you would collect first, what normal looks like, and one fact that would prove your first theory wrong. Answer in your own words and I will check the reasoning.`
  }
  if (mode === 'example') {
    return `Example for ${topic}: imagine one alert, one user, and one host. First record the facts, then compare with baseline, then collect one identity pivot and one host or network pivot before deciding. Which pivot would you choose first, and why?`
  }
  if (stages) return stages[Math.min(Math.max(stage, 1), stages.length) - 1]!
  const pace = level === 'fresher' ? 'I will keep it plain and stage by stage. ' : level === 'l1' ? 'I will teach it as L1 desk work. ' : `I will teach it at ${level.toUpperCase()} depth. `
  return `${pace}Stage ${stage}: ${topic} — first, what it is and where it appears in a SOC. Second, the evidence that proves it: logs, identity, host, network, or intel. Third, what normal looks like so the abnormal stands out. Check question: what evidence would you collect first for ${topic}? Say next, example, or quiz.`
}

export function fresherRoadmapAnswer(): string {
  return 'Here is your fresher SOC analyst path, stage by stage. One, computer and network basics. Two, security basics. Three, logs and SIEM searching. Four, alert triage. Five, investigation proof: for, against, unknown. Six, Academy and Training practice here in BlueTeamDeck. Seven, interview preparation. Start today with SOC-101 in the Academy, then one Training alert. Tell me how many hours a day you can study, or say teach me investigation for stage four.'
}

export function analyzeAssistantDialogue(
  raw: string,
  opts?: { state?: AssistantDialogueState; history?: AssistantHistoryTurn[] },
): AssistantDialogueResult {
  const normalized = normalizeAssistantDialogue(raw)
  const historyState = stateFromHistory(opts?.history)
  const definedOptState: AssistantDialogueState = {}
  if (opts?.state) {
    for (const [k, v] of Object.entries(opts.state)) {
      if (v !== undefined) (definedOptState as Record<string, unknown>)[k] = v
    }
  }
  const prior: AssistantDialogueState = { ...historyState, ...definedOptState }
  const detectedLevel = detectAssistantLevel(raw)
  const level = detectedLevel ?? prior.level ?? 'fresher'
  const baseState: AssistantDialogueState = { ...prior, level, updatedAt: Date.now() }

  // ASR ambiguity must be clarified, never taught as a topic.
  if (/^(soclm|soclm analyst|teach me about soclm|learn about soclm|s o c l m)$/.test(normalized) || /\bsoclm\b/.test(normalized)) {
    return {
      kind: 'clarify-asr', normalized, level, stage: 1, deterministic: true,
      ack: 'I heard “SOC L M”, which is not clear. Did you mean SOC L1, SOC analyst, or SIEM? Say one of those and I will teach that.',
      state: { ...baseState, pending: 'asr-clarify', topic: undefined, stage: 1 },
    }
  }
  if (prior.pending === 'asr-clarify') {
    if (/\b(soc l1|l1|level one|tier one)\b/.test(normalized)) {
      return { kind: 'learn-topic', normalized, topic: 'soc l1', level: 'l1', stage: 1, deterministic: true, ack: teachingAnswer('soc l1', 'l1', 1), state: { ...baseState, pending: null, topic: 'soc l1', level: 'l1', stage: 1 } }
    }
    if (/\bsiem\b/.test(normalized)) {
      return { kind: 'learn-topic', normalized, topic: 'siem', level, stage: 1, deterministic: true, ack: teachingAnswer('siem', level, 1), state: { ...baseState, pending: null, topic: 'siem', stage: 1 } }
    }
    if (/\bsoc analyst\b/.test(normalized)) {
      return { kind: 'fresher-roadmap', normalized, level: 'fresher', stage: 1, deterministic: true, ack: fresherRoadmapAnswer(), state: { ...baseState, pending: null, level: 'fresher', stage: 1 } }
    }
  }

  // Corrections/meta instructions update state; never become topics.
  // Conversational openers like "Wait, what is Kerberoasting?", "Hold on,
  // explain SPF", or "I mean how does Kerberos work?" fall through when they
  // carry a real question or topic.
  if (HARD_META_RE.test(normalized)) {
    return {
      kind: 'correction', normalized, level, stage: 1, deterministic: true,
      ack: `You are right — you have not mentioned the topic yet. What topic do you want to learn: ${TOPIC_CHOICES}?`,
      state: { ...baseState, pending: 'topic', topic: undefined, stage: 1 },
    }
  }
  if (META_RE.test(normalized)) {
    const correctionTopic = normalized.match(/\bi mean(?:t)?\s+(.+)$/)?.[1]
    const stripped = stripConversationalOpeners(normalized)
    const hasRealQuestion = REAL_QUESTION_RE.test(stripped)
      && (extractValidTopic(stripped) !== null || /\b(?:what|how|why|when|where|who|which)\s+(?:is|are|do|does|did|can|could|should|would|will)\b/.test(stripped))
    if (correctionTopic && !REAL_QUESTION_RE.test(correctionTopic)) {
      const topic = extractValidTopic(correctionTopic)
      if (topic) {
        return { kind: 'learn-topic', normalized, topic, level, stage: 1, deterministic: true, ack: `Understood — ${topic}. ${teachingAnswer(topic, level, 1)}`, state: { ...baseState, pending: null, topic, stage: 1 } }
      }
    }
    if (!hasRealQuestion) {
      return {
        kind: 'correction', normalized, level, stage: 1, deterministic: true,
        ack: `You are right — you have not mentioned the topic yet. What topic do you want to learn: ${TOPIC_CHOICES}?`,
        state: { ...baseState, pending: 'topic', topic: undefined, stage: 1 },
      }
    }
  }

  // A short answer to "What topic?" becomes the topic.
  if (prior.pending === 'topic') {
    if (/\bfresher roadmap\b|\broadmap\b/.test(normalized)) {
      return { kind: 'fresher-roadmap', normalized, level: 'fresher', stage: 1, deterministic: true, ack: fresherRoadmapAnswer(), state: { ...baseState, pending: null, level: 'fresher', stage: 1 } }
    }
    const topic = extractValidTopic(raw)
    if (topic) {
      const kind = topic === 'investigation' ? 'teach-investigation' : 'learn-topic'
      return { kind, normalized, topic, level, stage: 1, deterministic: true, ack: teachingAnswer(topic, level, 1), state: { ...baseState, pending: null, topic, stage: 1 } }
    }
    return {
      kind: 'clarify-topic', normalized, level, stage: 1, deterministic: true,
      ack: `I still need the topic name. Choose one: ${TOPIC_CHOICES}?`,
      state: { ...baseState, pending: 'topic', stage: 1 },
    }
  }

  // Follow-ups use remembered topic/level/stage.
  if (/^(next|next stage|continue|go on|example|give example|quiz|quiz me|test me)$/.test(normalized) && prior.topic) {
    const mode = normalized.startsWith('example') || normalized === 'give example' ? 'example' : normalized.startsWith('quiz') || normalized === 'test me' ? 'quiz' : 'next'
    const stage = mode === 'next' ? Math.min((prior.stage ?? 1) + 1, 3) : (prior.stage ?? 1)
    return {
      kind: 'follow-up', normalized, topic: prior.topic, level, stage, deterministic: true,
      ack: teachingAnswer(prior.topic, level, stage, mode),
      state: { ...baseState, pending: null, topic: prior.topic, stage },
    }
  }

  // Fresher / level-only turns. No hearing acknowledgement unless asked.
  if (/^(for a fresher|i am a fresher|i'm a fresher|as a fresher|fresher)$/.test(normalized)
    || /\b(start|become|work) as an? soc analyst\b/.test(normalized)
    || /\b(where do i start|how do i start|what do i learn|what should i learn)\b/.test(normalized)) {
    return { kind: 'fresher-roadmap', normalized, level: 'fresher', stage: 1, deterministic: true, ack: fresherRoadmapAnswer(), state: { ...baseState, pending: null, level: 'fresher', stage: 1 } }
  }
  if (/^(l1|l2|l3|level 1|level 2|level 3)$/.test(normalized) && detectedLevel) {
    return {
      kind: 'level-set', normalized, level: detectedLevel, stage: prior.stage ?? 1, deterministic: true,
      ack: prior.topic
        ? `Level set to ${detectedLevel.toUpperCase()}. Continuing ${prior.topic} at that depth. Say next, example, or quiz.`
        : `Level set to ${detectedLevel.toUpperCase()}. What topic do you want to learn: ${TOPIC_CHOICES}?`,
      state: { ...baseState, pending: prior.topic ? null : 'topic', level: detectedLevel },
    }
  }

  // Investigation, including repaired "how to investment".
  if (/\b(how to investigate|teach me investigation|teach me how to investigate|learn investigation|investigate l1|investigation l1)\b/.test(normalized)) {
    return { kind: 'teach-investigation', normalized, topic: 'investigation', level, stage: 1, deterministic: true, ack: teachingAnswer('investigation', level, 1), state: { ...baseState, pending: null, topic: 'investigation', stage: 1 } }
  }

  // Learn intent with no valid topic -> ask, remember pending intent.
  if (LEARN_RE.test(normalized) || /^i want to learn/.test(normalized)) {
    const topic = extractValidTopic(raw)
    if (!topic) {
      return {
        kind: 'clarify-topic', normalized, level, stage: 1, deterministic: true,
        ack: `What topic do you want to learn: ${TOPIC_CHOICES}?`,
        state: { ...baseState, pending: 'topic', topic: undefined, stage: 1 },
      }
    }
    return { kind: 'learn-topic', normalized, topic, level, stage: 1, deterministic: true, ack: teachingAnswer(topic, level, 1), state: { ...baseState, pending: null, topic, stage: 1 } }
  }

  // Low-confidence gibberish: clarify with options instead of teaching it.
  const tokens = normalized.split(' ').filter(Boolean)
  const known = extractValidTopic(raw)
  if (tokens.length <= 4 && !known && tokens.some((t) => t.length >= 3 && !/[aeiou]/.test(t) && !/^(soc|siem|dns|ioc|mfa|edr|cve|l1|l2|l3)$/.test(t))) {
    return {
      kind: 'clarify-asr', normalized, level, stage: 1, deterministic: true,
      ack: `I did not catch that clearly. Did you mean SOC L1, SIEM, phishing, DNS, identity, or investigation?`,
      state: { ...baseState, pending: 'asr-clarify', stage: 1 },
    }
  }

  return { kind: 'none', normalized, level, stage: prior.stage ?? 1, ack: '', deterministic: false, state: baseState }
}

// ---------------- lesson relevance threshold ----------------
// A study pick must match the validated topic, not one weak word from
// the whole sentence. Generic/correction/gibberish turns have no valid
// topic, therefore no tokens and no lessons.
const STUDY_STOPWORDS = new Set([
  'learn', 'teach', 'explain', 'want', 'about', 'something', 'anything', 'please',
  'today', 'stage', 'step', 'fresher', 'beginner', 'soc', 'analyst', 'topic',
  'mention', 'mentioned', 'when', 'what', 'how', 'with', 'from', 'this', 'that',
])
const DISTINCTIVE_STUDY_TOKENS = new Set([
  'phishing', 'dns', 'siem', 'identity', 'malware', 'sigma', 'mitre', 'entra',
  'mfa', 'ioc', 'edr', 'cve', 'ransomware', 'beaconing', 'tunneling', 'investigation',
  'vulnerability', 'vulnerabilities', 'hunting', 'network', 'email', 'cloud', 'endpoint',
])
// Topic-family expansion: a validated topic also credits its closest
// evidence family — phishing is mail-borne (so the 'Email analysis
// fundamentals' lesson belongs to a 'phishing' pick), DNS rides the
// network, identity pivots through sign-in/MFA. Without this, any lesson
// that merely MENTIONS the topic in a section heading ties with the
// on-topic family lesson and can steal the study slot.
const TOPIC_RELATED: Array<[RegExp, string[]]> = [
  [/phish/, ['email', 'mail', 'bec']],
  [/\bdns\b/, ['network', 'tunneling']],
  [/malware|ransom/, ['edr', 'endpoint', 'dropper']],
  [/siem/, ['log', 'logs', 'sigma']],
  [/identity|entra/, ['mfa', 'sign-in']],
  [/investigat/, ['triage', 'evidence']],
  [/network/, ['traffic', 'pcap', 'dns']],
]

/** Core tokens = the validated topic (or the question's distinctive
 *  fallback tokens); related tokens = the topic's evidence FAMILY
 *  (expansion). Related tokens boost the score but never dilute the
 *  core-match quality ratio below. */
export function studyQueryTokens(question: string, topic?: string): { core: string[]; related: string[] } {
  const source = (topic || extractValidTopic(question) || '').toLowerCase()
  if (source) {
    const core = source.split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STUDY_STOPWORDS.has(w))
    const related = TOPIC_RELATED.filter(([re]) => re.test(source)).flatMap(([, words]) => words)
    return { core, related }
  }
  // v256 repair — no validated topic, but the question still carries its
  // OWN distinctive security tokens ("basics of network traffic and DNS
  // logs?" grounds the network lesson — the v129 contract). Only
  // distinctive tokens count in this fallback, so generic chatter words
  // (ask/you/not/have/yet) and corrections keep scoring zero.
  const core = question.toLowerCase().split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STUDY_STOPWORDS.has(w) && DISTINCTIVE_STUDY_TOKENS.has(w))
  return { core, related: [] }
}

export function lessonRelevanceScore(question: string, lessonTitle: string, sectionHeadings: string[], topic?: string): number {
  const { core, related } = studyQueryTokens(question, topic)
  if (!core.length) return 0
  const title = lessonTitle.toLowerCase()
  const headings = sectionHeadings.join(' ').toLowerCase()
  const phrase = (topic || extractValidTopic(question) || '').toLowerCase()
  let score = 0
  let matched = 0
  if (phrase.length >= 4 && title.includes(phrase)) score += 10
  else if (phrase.length >= 4 && headings.includes(phrase)) score += 6
  for (const token of core) {
    const inTitle = new RegExp(`\\b${token}`).test(title)
    const inHeadings = new RegExp(`\\b${token}`).test(headings)
    if (inTitle || inHeadings) matched += 1
    if (inTitle) score += DISTINCTIVE_STUDY_TOKENS.has(token) ? 8 : 4
    else if (inHeadings) score += DISTINCTIVE_STUDY_TOKENS.has(token) ? 5 : 2
  }
  // family tokens are score boosts ONLY — an 'email'-family lesson is
  // closer to a 'phishing' topic than any lesson that merely mentions
  // phishing in a heading, but family words never dilute the core ratio
  for (const token of related) {
    if (new RegExp(`\\b${token}`).test(title)) score += DISTINCTIVE_STUDY_TOKENS.has(token) ? 8 : 4
    else if (new RegExp(`\\b${token}`).test(headings)) score += DISTINCTIVE_STUDY_TOKENS.has(token) ? 5 : 2
  }
  if (matched / core.length < 0.5) return 0
  if (core.length === 1 && !DISTINCTIVE_STUDY_TOKENS.has(core[0]!) && score < 10) return 0
  return score >= 5 ? score : 0
}
