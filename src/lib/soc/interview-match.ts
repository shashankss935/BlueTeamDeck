// ============================================================
// CyberRange SOC — v40: semantic concept matching for the
// deterministic (offline) interview scorer.
//
// The v38-39 fallback counted a rubric keyword as "hit" only
// when the raw substring appeared in the answer — a candidate
// who said "the attacker moved sideways to other machines"
// scored ZERO on a "lateral movement" rubric keyword. In a
// spoken interview nobody recites the book, so the offline
// scorer now grades the same way the AI panel is instructed
// to grade: CONCEPTS, in ANY wording.
//
// Three matching layers, all dependency-free and pure:
//   1. direct substring on normalized text ("domain controller")
//   2. stemming — "escalated"/"escalating" hit "escalate";
//      multi-word keywords match when every content stem is
//      present in the answer ("failed logon 4625" needs all)
//   3. a curated security-domain SYNONYM table — "bad guy"
//      hits "threat actor", "jump box" hits "bastion host",
//      "moved sideways" hits "lateral movement"…
// Client-safe (no Node APIs): importable anywhere.
// ============================================================

/** Normalize an answer/keyword: lowercase, punctuation → spaces,
 *  collapsed whitespace. Digits and hyphens survive (event IDs,
 *  "4625", "point-in-time"). */
export function normalizeText(text: string): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/[.,/;:!?()[\]"'`“”‘’—–_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** One stemming step — conservative, never stems a short word. */
function stemStep(w: string): string {
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`
  if (w.length > 4 && w.endsWith('ing')) return w.slice(0, -3)
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2)
  if (w.length > 5 && w.endsWith('es')) return w.slice(0, -2)
  if (w.length > 4 && w.endsWith('e')) return w.slice(0, -1)
  if (w.length > 5 && w.endsWith('tions')) return w.slice(0, -4)
  if (w.length > 4 && w.endsWith('tion')) return w.slice(0, -3)
  if (w.length > 5 && w.endsWith('ment')) return w.slice(0, -4)
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1)
  return w
}

/** Lightweight stemmer — enough for English security vocabulary. Iterates
 *  to a fixed point (max 3 passes) so "escalations" → "escalation" →
 *  "escalat" and "movement" → "move" → "mov" land on the same stem as
 *  their plain forms. */
export function stem(word: string): string {
  let w = word
  for (let i = 0; i < 3; i++) {
    const next = stemStep(w)
    if (next === w) break
    w = next
  }
  return w
}

/** Words that carry no concept of their own — ignored for multi-word
 *  keyword matching ("of the attacker" → ["attacker"]). */
const STOP = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'for', 'and', 'or', 'with', 'by', 'at', 'as', 'is', 'are', 'be', 'your', 'you', 'their', 'its', 'it', 'that', 'this', 'from'])

/** Curated security-domain synonym groups. Any phrase in a group hits any
 *  other phrase in the same group. Phrases are normalized+stemmed on
 *  comparison, so "escalation" matches "escalate". Keep entries SHORT
 *  (1–3 words) — they are concept aliases, not sentences. */
const SYNONYM_GROUPS: string[][] = [
  ['threat actor', 'attacker', 'adversary', 'bad guy', 'bad actor', 'malicious user', 'hacker', 'intruder', 'threat'],
  ['lateral movement', 'moved sideways', 'pivot', 'pivoting', 'east west', 'spread', 'hop'],
  ['escalate', 'hand off', 'handover', 'pass up', 'tier 2', 'senior', 'raise it'],
  ['domain controller', 'dc'],
  ['phishing', 'phish', 'suspicious email', 'email lure', 'spear phish'],
  ['malware', 'malicious software', 'virus', 'trojan', 'rat', 'implant', 'payload'],
  ['ransomware', 'ransom', 'encrypted our files', 'file encryption attack'],
  ['containment', 'contain', 'isolate', 'quarantine', 'cut off', 'disconnect', 'segment off'],
  ['forensics', 'forensic', 'artifacts', 'evidence', 'trace', 'left behind', 'proof'],
  ['detection', 'detect', 'alert rule', 'rule', 'sigma', 'signature', 'trigger'],
  ['telemetry', 'logs', 'logging', 'log source', 'audit trail', 'visibility'],
  ['siem', 'splunk', 'sentinel', 'qradar', 'elastic security'],
  ['edr', 'endpoint detection', 'sentinelone', 'crowdstrike', 'defender for endpoint'],
  ['incident response', 'ir', 'respond', 'response plan', 'playbook run'],
  ['hunt', 'hunting', 'threat hunt', 'proactive search', 'go looking'],
  ['command and control', 'c2', 'callback', 'beacon', 'phone home', 'check in'],
  ['zero day', '0day', 'unknown vulnerability', 'unpatched flaw', 'no patch'],
  ['vulnerability', 'vuln', 'weakness', 'security hole', 'flaw', 'cve'],
  ['patch', 'update', 'remediate', 'fix', 'upgrade'],
  ['authentication', 'login', 'logon', 'sign in', 'credential use'],
  ['privilege escalation', 'privesc', 'gain admin', 'elevated privileges', 'got system'],
  ['social engineering', 'manipulation', 'trick the user', 'deceive staff'],
  ['backup', 'backups', 'snapshots', 'restore point'],
  ['stakeholder', 'leadership', 'management', 'execs', 'ciso', 'communicate out'],
  ['notify', 'tell', 'told', 'inform', 'alert', 'ping', 'page', 'let them know', 'raise it', 'call it in'],
  ['scope', 'scoping', 'how far', 'blast radius', 'extent', 'spread check'],
  ['indicator', 'ioc', 'hash', 'ip address', 'domain', 'observable'],
  ['false positive', 'benign', 'not malicious', 'legit traffic', 'normal activity'],
  ['true positive', 'malicious', 'real attack', 'actual incident', 'confirmed bad'],
  ['triage', 'prioritize', 'priority', 'rank', 'work first', 'queue order'],
  ['windows event log', 'security event log', 'event viewer', 'windows logging'],
  ['powershell', 'powershell abuse', 'scripted execution'],
  ['hash', 'md5', 'sha256', 'checksum', 'file fingerprint'],
  ['sandbox', 'detonate', 'explode the file', 'virtual machine analysis'],
  ['playbook', 'runbook', 'procedure', 'checklist', 'process'],
  ['cloud', 'aws', 'azure', 'gcp', 'saas', 'office 365', 'm365'],
  ['identity', 'accounts', 'user accounts', 'ad account', 'principal'],
]

/** normalized+stemmed synonym index: phrase → group id */
const SYN_INDEX: Map<string, number> = (() => {
  const m = new Map<string, number>()
  SYNONYM_GROUPS.forEach((group, gi) => {
    for (const phrase of group) {
      const key = phraseToKey(phrase)
      if (!m.has(key)) m.set(key, gi)
    }
  })
  return m
})()

/** normalized+stemmed signature of a phrase (for synonym lookups) */
function phraseToKey(phrase: string): string {
  return normalizeText(phrase)
    .split(' ')
    .filter((w) => w && !STOP.has(w))
    .map(stem)
    .join(' ')
}

/** Does `answer` (normalized) contain the concept of rubric `keyword`? */
export function conceptHit(keyword: string, normalizedAnswer: string): boolean {
  const kw = normalizeText(keyword)
  if (!kw) return false
  // 1. direct substring (fast path — the classic exact hit)
  if (normalizedAnswer.includes(kw)) return true

  // 2. stemming — every content stem of the keyword must appear among
  //    the answer's stems ("escalate later" ← "escalated … later")
  const answerStems = new Set(normalizedAnswer.split(' ').filter(Boolean).map(stem))
  const kwStems = kw.split(' ').filter((w) => w && !STOP.has(w)).map(stem)
  if (kwStems.length && kwStems.every((s) => answerStems.has(s))) return true

  // 3. synonyms — the keyword's synonym group must have a member whose
  //    stems ALL appear in the answer ("moved sideways" ← "lateral movement")
  const group = SYN_INDEX.get(phraseToKey(keyword))
  if (group !== undefined) {
    for (const phrase of SYNONYM_GROUPS[group]!) {
      const pStems = phraseToKey(phrase).split(' ').filter(Boolean)
      if (pStems.length && pStems.every((s) => answerStems.has(s))) return true
    }
  }
  return false
}

/** Fraction (0..1) of rubric keywords whose CONCEPT appears in the answer. */
export function rubricCoverage(rubric: string[], answer: string): { hits: number; total: number } {
  const normalized = normalizeText(answer)
  let hits = 0
  for (const k of rubric) {
    if (conceptHit(k, normalized)) hits += 1
  }
  return { hits, total: rubric.length }
}
