// ============================================================
// CyberRange SOC — v78: resume layer for the Interview Room.
//
// A real company interview starts from the candidate's RESUME:
// the panel reads it before you walk in and half the questions
// are "you wrote X — walk me through it". This module parses an
// uploaded resume (PDF / txt / md / docx) into a structured
// profile and generates resume-derived questions that are MERGED
// into the existing 3-round process at the chosen level — not a
// separate mode. The deterministic bank stays the backbone;
// resume questions personalize it.
//
// Server-only: parsing, profile extraction and question
// generation all live here, behind the room route.
// ============================================================

import type { InterviewLevelId as InterviewLevel } from './interview-persona'
import type { BankQuestion } from './interview-bank'

/* ---------------- parsed profile ---------------- */

export interface ResumeProfile {
  /** the panelist-facing context line built from the uploaded resume */
  context?: string
  /** best-effort candidate name (may be empty) */
  name: string
  /** current/most recent title line (may be empty) */
  title: string
  /** total years of experience claimed (0 = unknown) */
  years: number
  /** security/SOC tools named on the resume (normalized) */
  tools: string[]
  /** technical skills found (beyond the tool list) */
  skills: string[]
  /** certifications found (normalized names) */
  certs: string[]
  /** verbatim claim sentences — interview gold ("built X", "led Y") */
  claims: string[]
  /** education/higher-ed markers */
  education: string[]
}

/* ---------------- tool / skill / cert dictionaries ---------------- */

const TOOL_PATTERNS: Array<[RegExp, string]> = [
  [/\bsplunk\b/i, 'Splunk'],
  [/\bqradar\b/i, 'QRadar'],
  [/\bsentinel\b|\bazure sentinel\b|\bmicrosoft sentinel\b/i, 'Microsoft Sentinel'],
  [/\bcrowdstrike\b|\bfalcon\b/i, 'CrowdStrike Falcon'],
  [/\bcarbon black\b|\bcb defense\b/i, 'Carbon Black'],
  [/\bdefender (?:for endpoints?|atp|xdr)\b|\bdefender\b/i, 'Microsoft Defender'],
  [/\bfireeye\b|\bmandiant\b/i, 'FireEye / Mandiant'],
  [/\bpalo ?alto\b/i, 'Palo Alto'],
  [/\bfortinet\b|\bfortigate\b/i, 'Fortinet'],
  [/\bwireshark\b/i, 'Wireshark'],
  [/\btcpdump\b/i, 'tcpdump'],
  [/\bburp ?suite\b/i, 'Burp Suite'],
  [/\bmetasploit\b/i, 'Metasploit'],
  [/\bnmap\b/i, 'Nmap'],
  [/\bnessus\b|\btenable\b/i, 'Tenable Nessus'],
  [/\bqualys\b/i, 'Qualys'],
  [/\brapid7\b|\binsightidr\b|\bmetasploit pro\b/i, 'Rapid7'],
  [/\bproofpoint\b/i, 'Proofpoint'],
  [/\bmimecast\b/i, 'Mimecast'],
  [/\bokta\b/i, 'Okta'],
  [/\bactive directory\b|\b\bAD\b(?!ditional)/i, 'Active Directory'],
  [/\baws\b|\bamazon web services\b/i, 'AWS'],
  [/\bazure\b/i, 'Azure'],
  [/\bgcp\b|\bgoogle cloud\b/i, 'GCP'],
  [/\bkubernetes\b|\bk8s\b/i, 'Kubernetes'],
  [/\bdocker\b/i, 'Docker'],
  [/\bpython\b/i, 'Python'],
  [/\bpowershell\b/i, 'PowerShell'],
  [/\bbash\b|\bshell scripting\b/i, 'Bash'],
  [/\bsql\b/i, 'SQL'],
  [/\bsyslog\b/i, 'Syslog'],
  // v126: the log-analysis vocabulary — a skills-list paste names the
  // concrete log families and practices; map each to its tool label.
  [/\bevtx\b|\bwindows[/ ](?:event log|eventlog)s?\b|\bwindows log\b/i, 'Windows Event Log / EVTX'],
  [/\bpcap\b|\bpacket capture\b|\btraffic analysis\b/i, 'PCAP & Traffic Analysis'],
  [/\bfirewall\b(?! log analysis)/i, 'Firewall Log Analysis'],
  [/\bvpn\b(?! log analysis)/i, 'VPN Log Analysis'],
  [/\bdns log|\bdns & network log|\bdns\b(?! log analysis)(?!\.)/i, 'DNS Log Analysis'],
  [/\bioc\b|\biocs\b|\benrichment\b/i, 'IOC Enrichment'],
  [/\balert triage\b|\btriage alerts?\b/i, 'Alert Triage'],
  [/\bincident documentation\b|\breport preparation\b|\breport writing\b/i, 'Incident Documentation & Reporting'],
  [/\bzeek\b|\bbro ids\b/i, 'Zeek'],
  [/\bsuricata\b|\bsnort\b/i, 'Suricata / Snort'],
  [/\belastic\b|\belk\b(?!-|\w)/i, 'Elastic Stack'],
  [/\bvelociraptor\b/i, 'Velociraptor'],
  [/\bkql\b|\bkusto\b/i, 'KQL'],
  [/\bspl\b/i, 'SPL'],
  [/\byara\b/i, 'YARA'],
  [/\bsigma\b(?! rules?\b (?:level|status))/i, 'SIGMA'],
]

const SKILL_PATTERNS: Array<[RegExp, string]> = [
  [/\bincident response\b|\bir\b(?!-)/i, 'incident response'],
  [/\bthreat hunting\b|\bthreat hunt\b/i, 'threat hunting'],
  [/\bthreat intelligence\b|\bthreat intel\b|\bti\b(?!m)/i, 'threat intelligence'],
  [/\bmalware analysis\b|\bmalware reverse/i, 'malware analysis'],
  [/\breverse engineering\b/i, 'reverse engineering'],
  [/\bdigital forensics\b|\bdfir\b/i, 'digital forensics'],
  [/\bpenetration testing\b|\bpen ?test/i, 'penetration testing'],
  [/\bvulnerability management\b|\bvuln management/i, 'vulnerability management'],
  [/\bsocial engineering\b/i, 'social engineering'],
  [/\bphishing\b/i, 'phishing analysis'],
  [/\bransomware\b/i, 'ransomware response'],
  [/\bnetwork security\b/i, 'network security'],
  [/\bscripting\b|\bautomation\b/i, 'scripting & automation'],
  [/\bsiem\b/i, 'SIEM operations'],
  [/\bedr\b|xdr\b/i, 'EDR / XDR operations'],
  // v126: skills-list vocabulary continued — raw log reading, the
  // fundamentals pair and the frameworks named without context.
  [/\braw log analysis\b|\blog analysis\b/i, 'raw log analysis'],
  [/\bnetworking fundamentals\b|\bnetworking & active directory\b/i, 'networking fundamentals'],
  [/\bactive directory\b(?! fundamentals)|\bactive directory fundamentals\b/i, 'Active Directory fundamentals'],
  [/\bzero trust\b/i, 'zero trust'],
  [/\bmitre\b|att&ck\b/i, 'MITRE ATT&CK'],
  [/\bpci[- ]dss\b/i, 'PCI-DSS'],
  [/\biso ?27001\b/i, 'ISO 27001'],
  [/\bnist\b/i, 'NIST frameworks'],
  [/\bgdpr\b/i, 'GDPR'],
  [/\bhipaa\b/i, 'HIPAA'],
  [/\bsoc 2\b/i, 'SOC 2'],
  [/\brisk assessment\b/i, 'risk assessment'],
  [/\bsecurity awareness\b|\buser training\b/i, 'security awareness'],
  [/\bemail security\b/i, 'email security'],
  [/\bcloud security\b/i, 'cloud security'],
  [/\bcontainer security\b/i, 'container security'],
  [/\bidentity and access\b|\biam\b/i, 'IAM'],
  [/\bcasb\b/i, 'CASB'],
]

const CERT_PATTERNS: Array<[RegExp, string]> = [
  // v126: the CompTIA + patterns REQUIRE the literal '+' — the optional-+
  // forms matched bare words ("Network Log Analysis" minted "Network+").
  [/\bsecurity\+(?![a-z])/i, 'CompTIA Security+'],
  [/\bnetwork\+(?![a-z])/i, 'CompTIA Network+'],
  [/\bcybersecurity analyst\b|\bcysa\+(?![a-z])/i, 'CompTIA CySA+'],
  [/\bsysadmin\b|\blinux\+(?![a-z])/i, 'CompTIA Linux+'],
  [/\bcissp\b/i, 'CISSP'],
  [/\bcissp(?: associate)?\b/i, 'CISSP'],
  [/\bsscp\b/i, 'SSCP'],
  [/\bcisa\b/i, 'CISA'],
  [/\bcism\b/i, 'CISM'],
  [/\bcrisc\b/i, 'CRISC'],
  [/\bgcih\b/i, 'GCIH'],
  [/\bgcia\b/i, 'GCIA'],
  [/\bgcfa\b/i, 'GCFA'],
  [/\bgmon\b/i, 'GMON'],
  [/\bgcda\b/i, 'GCDA'],
  [/\bgnfa\b/i, 'GNFA'],
  [/\bocs?e\b(?!c)/i, 'OSCE'],
  [/\bosep\b/i, 'OSEP'],
  [/\boscp\b/i, 'OSCP'],
  [/\boswe\b/i, 'OSWE'],
  [/\bosed\b/i, 'OSED'],
  [/\bsecurity\+ ?ceh\b|\bceh\b(?!ck)/i, 'CEH'],
  [/\bchfi\b/i, 'CHFI'],
  [/\bcea\b/i, 'CEA'],
  [/\besa\b/i, 'ECSA'],
  [/\blpt\b/i, 'LPT'],
  [/\bcsa\b(?!yber)/i, 'CSA'],
  [/\bccsk\b/i, 'CCSK'],
  [/\baws certified (?:security|solutions architect|sysops)/i, 'AWS Certified'],
  [/\bazure (?:security|administrator|solutions) (?:engineer )?associate\b/i, 'Azure Certified'],
  [/\bgoogle (?:cloud )?(?:security|professional) (?:engineer|architect)\b/i, 'Google Cloud Certified'],
]

/* ---------------- text extraction ---------------- */

/** Plain-text resumes: cap the size we accept. */
export const MAX_RESUME_CHARS = 60_000

/** Extract text from a PDF buffer (pdf-parse@1.1.1 — the pure-Node build;
 *  the v2 rewrite pulls browser-only globals via pdfjs-dist and dies in
 *  Node). Loaded through createRequire so the CJS entry (and its
 *  module.parent debug-mode guard) behaves correctly. */
async function pdfText(buf: Buffer): Promise<string> {
  const { createRequire } = await import('node:module')
  const require = createRequire(import.meta.url)
  const mod = require('pdf-parse') as unknown
  const fn = (typeof mod === 'function' ? mod : (mod as { default?: unknown }).default) as
    | ((b: Buffer) => Promise<{ text: string }>)
    | undefined
  if (typeof fn !== 'function') throw new Error('pdf-parse unusable build')
  const out = await fn(buf)
  return out.text ?? ''
}

/** .docx resumes: a docx is a zip and Node has no stdlib unzip — rather
 *  than shipping a second heavy parser dependency, we accept the file and
 *  surface a clear, actionable message (paste as .txt/.md works fully). */
async function docxText(): Promise<string> {
  throw new Error('DOCX_NOT_SUPPORTED — export your resume as PDF or paste the text (.txt / .md).')
}

/** Route the upload by filename + magic bytes. Returns best-effort text.
 *  .docx is detected and rejected with guidance (see docxText). */
export async function extractResumeText(filename: string, buf: Buffer): Promise<string> {
  const name = filename.toLowerCase()
  if (name.endsWith('.docx') || name.endsWith('.doc')) {
    return docxText()
  }
  if (name.endsWith('.pdf') || (buf.length > 4 && buf[0] === 0x25 && buf[1] === 0x50)) {
    return pdfText(buf)
  }
  // zip magic without a .docx name (e.g. renamed) — likely a docx; guide the user
  if (buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b) {
    return docxText()
  }
  // .txt / .md / anything textual — decode as utf8
  return buf.toString('utf8')
}

/* ---------------- profile extraction (deterministic) ---------------- */

const STOP_CLAIM_LINES = [
  /^\s*(curriculum vitae|resume|cv)\s*$/i,
  /^\s*(references|portfolio|cover letter)\s*$/i,
]

/** Deterministic profile extraction from resume text. No AI needed — the
 *  dictionaries cover the security domain densely, and anything missed
 *  simply yields fewer resume questions (graceful degradation). */
export function parseResume(text: string): ResumeProfile {
  const clean = (text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .slice(0, MAX_RESUME_CHARS)
  const lines = clean.split('\n').map((l) => l.trim())

  // name: first non-empty line that looks like a person (≤6 words, letters)
  let name = ''
  for (const l of lines) {
    if (!l || l.length > 48) continue
    const words = l.split(/\s+/)
    if (words.length >= 1 && words.length <= 6 && /^[A-Za-z][A-Za-z.'\- ]*$/.test(l) && !/resume|curriculum|vitae/i.test(l)) {
      name = l
      break
    }
  }

  // title: the line right after the name, or the first line containing a
  // known role keyword
  const ROLE_RE = /(analyst|engineer|specialist|consultant|administrator|architect|manager|responder|investigator|hunter|intern)/i
  let title = ''
  const nameIdx = name ? lines.findIndex((l) => l === name) : -1
  if (nameIdx >= 0 && lines[nameIdx + 1] && ROLE_RE.test(lines[nameIdx + 1]!) && lines[nameIdx + 1]!.length < 64) {
    title = lines[nameIdx + 1]!
  }
  if (!title) {
    title = lines.find((l) => ROLE_RE.test(l) && l.length < 64) ?? ''
  }

  // years of experience: "5+ years", "over 7 years", "(5 years)"
  let years = 0
  const ym = /\b(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b/i.exec(clean)
  if (ym) years = Math.min(45, parseInt(ym[1]!, 10))

  // tools / skills / certs from the dictionaries (order of appearance)
  const found = <T extends string>(pats: Array<[RegExp, string]>): T[] => {
    const out: T[] = []
    for (const [re, label] of pats) {
      if (re.test(clean)) out.push(label as T)
    }
    return out
  }
  const tools = found<string>(TOOL_PATTERNS)
  const skills = found<string>(SKILL_PATTERNS).filter((s) => !tools.includes(s))
  const seenCerts = new Set<string>()
  const certs: string[] = []
  for (const c of found<string>(CERT_PATTERNS)) {
    if (!seenCerts.has(c)) { seenCerts.add(c); certs.push(c) }
  }

  // claims: sentences with first-person action verbs — the deep-dive hooks.
  // Resume bullets start with -, •, * or a leading verb — strip those before
  // validating, and accept any sentence that contains a person-verb.
  const CLAIM_RE = /\b(I|my|we|led|built|designed|developed|implemented|managed|created|automated|investigated|responded|migrated|reduced|improved|detected|hunted|deployed|wrote|authored|tuned)\b/i
  const claims: string[] = []
  for (const raw of clean.split(/(?<=[.!?])\s+|\n+/)) {
    // strip leading bullet glyphs / numbering, then re-check the content
    const s = raw.trim().replace(/^[-–—•*·]+/, '').replace(/^\d+[.)]?\s*/, '').replace(/\s+/g, ' ').trim()
    if (s.length < 24 || s.length > 220) continue
    if (!CLAIM_RE.test(s)) continue
    if (STOP_CLAIM_LINES.some((re) => re.test(s))) continue
    if (!/[a-z]/.test(s)) continue
    claims.push(s)
  }
  // dedupe near-identical sentences, keep order, cap
  const seenClaims = new Set<string>()
  const uniqClaims = claims.filter((c) => {
    const k = c.slice(0, 60).toLowerCase()
    if (seenClaims.has(k)) return false
    seenClaims.add(k)
    return true
  }).slice(0, 12)

  // education markers
  const education: string[] = []
  if (/\bb\.?s\.?c?\b|bachelor/i.test(clean)) education.push('Bachelor degree listed')
  if (/\bm\.?s\.?c?\b|master/i.test(clean)) education.push('Master degree listed')
  if (/\bph\.?d\b|doctorate/i.test(clean)) education.push('Doctorate listed')

  return { name, title, years, tools, skills, certs, claims: uniqClaims, education }
}

/* ---------------- resume-derived questions ---------------- */

/** Which claims make the best deep-dive hooks: prefer concrete actions. */
function bestClaims(p: ResumeProfile, n: number): string[] {
  const ACTIONY = /\b(built|designed|developed|implemented|led|automated|migrated|reduced|tuned|wrote|deployed|investigated|responded|hunted|created|managed)\b/i
  const scored = [...p.claims].sort((a, b) => Number(ACTIONY.test(b)) - Number(ACTIONY.test(a)))
  return scored.slice(0, n)
}

const base = (id: string, level: InterviewLevel, track: string, difficulty: BankQuestion['difficulty']): Pick<BankQuestion, 'id' | 'level' | 'track' | 'difficulty' | 'source'> => ({
  id, level, track, difficulty, source: 'resume' as const,
})

/** Deterministic resume questions for the chosen level. Produces:
 *  - 1 "walk me through this claim" deep-dive (screen round, all levels)
 *  - 1 tool-grounded operational question (lab round, all levels)
 *  - 1 resume-vs-simulation-record question (capstone, L2/L3 only)        */
export function resumeQuestions(
  p: ResumeProfile,
  level: InterviewLevel,
  rand: () => number,
  record?: { weakestSkill: string | null; attempts: number; avgPct: number },
): BankQuestion[] {
  const out: BankQuestion[] = []
  const pickFrom = <T>(arr: T[]): T | undefined => (arr.length ? arr[Math.floor(rand() * arr.length) % arr.length] : undefined)
  const short = (s: string, n = 110) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)

  // 1) claim deep-dive — "you wrote this, defend it" (screen round).
  //    v126: a skills-only paste has ZERO action claims (no bullets,
  //    no verbs) — the deep-dive would vanish and the panel had nothing
  //    to screen with. The skills question fills that slot: it names the
  //    paste's own lead line and demands the practical reality behind it.
  const claim = bestClaims(p, 3)[0]
  if (claim) {
    out.push({
      ...base(`rs-claim-${level.toLowerCase()}`, level, 'resume', 'intermediate'),
      prompt: `Straight from your resume — you wrote: "${short(claim)}". Walk me through that end to end: what the situation was, what YOU specifically did, and what the result was. I want the version with the messy details, not the polished bullet.`,
      goodAnswer: 'A first-person, concrete walk-through of that exact claim: the context, their specific role and actions, artifacts or metrics from the result, and an honest complication or trade-off. Generic team achievements or vague "we improved X" without their personal contribution score under 40 — resume claims must survive being read back to the candidate.',
      rubric: ['I ', 'my role', 'situation', 'context', 'result', 'metric', 'specifically', 'challenge', 'because', 'we'],
      probe: 'What was YOUR specific contribution there, versus the rest of the team?',
    })
  } else if (p.skills.length || p.tools.length) {
    const leadSkill = p.skills[0] ?? p.tools[0]!
    const skillPrompt = level === 'L3'
      ? `Your skills list leads with ${leadSkill}. Teach it to me like I am the new hire you are onboarding: what it actually means in a SOC context, where beginners get it wrong, and what you would check first when it shows up in an alert. A teacher's angle — wrong answers hand me a dictionary line, not the working knowledge.`
      : `Your skills list leads with ${leadSkill}. Tell me what that looks like in practice on a live shift: the last concrete situation where you used it, what you saw, and what you did about it. I want the working reality behind the keyword, not the definition.`
    out.push({
      ...base(`rs-skill-${level.toLowerCase()}`, level, 'resume', 'intermediate'),
      prompt: skillPrompt,
      goodAnswer: 'Grounds the keyword in real shift work: a concrete situation, what the telemetry showed, the action taken and why. L3 answers additionally teach the concept — plain-language mechanics, the classic beginner mistake, and a first-check routine. Definitions quoted back with no situation score under 40.',
      rubric: ['situation', 'saw', 'did', 'because', 'example', 'shift', 'teach', 'beginner', 'wrong', 'check'],
      probe: 'And when that skill is the ONLY thing the alert gives you — what is your first move?',
    })
  }

  // 2) tool-grounded operational (lab round) — picks a tool the resume names
  const tool = pickFrom(p.tools.length ? p.tools : p.skills)
  if (tool) {
    const toolPrompt = level === 'L1'
      ? `Your resume lists ${tool}. At your console right now: where do you actually look FIRST in ${tool} when a phishing alert lands on a user, and what exactly are you hoping to see there?`
      : level === 'L2'
        ? `You list ${tool} on your resume. Take the last investigation you ran in it — walk me through your pivot path: which entities you followed, in what order, and what each step ruled in or out.`
        : `Your resume claims depth in ${tool}. An analyst on my team says it cannot detect living-off-the-land patterns natively — do you agree? Defend your position with what you would build in ${tool} to catch it.`
    const toolGood = level === 'L1'
      ? 'Names the exact console/view/module they open first, the fields or columns they read, and the decision it drives (escalate, close, pivot). Strong answers are tool-specific — where they look and WHY there — not "I would investigate the alert".'
      : level === 'L2'
        ? 'An ordered, entity-driven pivot path (user → host → IOCs → timeline) with what each hop confirmed or eliminated, grounded in that tool\'s actual capabilities. Strong answers show investigation METHOD inside the named tool, including where the tool blind-spots and they went elsewhere.'
        : 'A defensible technical position on the tool\'s detection gaps for LOLBins/native abuse, with a concrete build: telemetry source, detection logic or analytics rule, tuning approach and its false-positive plan. Strong answers argue from the tool\'s actual data model — and acknowledge what it still misses.'
    out.push({
      ...base(`rs-tool-${level.toLowerCase()}`, level, 'resume', level === 'L3' ? 'advanced' : 'intermediate'),
      prompt: toolPrompt,
      goodAnswer: toolGood,
      rubric: ['first', 'pivot', 'entity', 'user', 'host', 'timeline', 'query', 'field', 'because', 'rule'],
      probe: `Where exactly in ${tool} — which screen, query, or log — would you see that?`,
    })
  }

  // 3) resume-vs-record (capstone, L2/L3) — the consistency probe
  if (level !== 'L1' && p.years > 0 && record) {
    const gap = record.weakestSkill
      ? record.weakestSkill.replace(/-/g, ' ')
      : null
    const yrs = `${p.years}+ year${p.years === 1 ? '' : 's'}`
    out.push({
      ...base(`rs-record-${level.toLowerCase()}`, level, 'resume', 'advanced'),
      prompt: gap
        ? `Last consistency check, and be honest with me: your resume claims ${yrs} in this field, but your simulation record here shows ${record.attempts} graded run${record.attempts === 1 ? '' : 's'} averaging ${record.avgPct}% — and your weakest graded area is ${gap}. Reconcile those two pictures for me: where does the experience actually sit, and where is the gap real?`
        : `Last consistency check, and be honest with me: your resume claims ${yrs} in this field, but your simulation record here shows ${record.attempts} graded run${record.attempts === 1 ? '' : 's'} averaging ${record.avgPct}%. Where does the experience actually sit, and what does the record say you should be drilling before day one?`,
      goodAnswer: 'An honest reconciliation: which resume strengths the record confirms, which record gaps are real development needs (named specifically, with a drill plan), and no defensiveness about the data. Strong candidates own the gap immediately and turn it into a concrete 30-day learning plan — blaming the simulation or the grading scores under 40.',
      rubric: ['honest', 'gap', 'confirm', 'strong', 'weak', 'drill', 'plan', 'practice', 'record', 'learn'],
      probe: 'So what is the 30-day plan to close that gap?',
    })
  }

  return out
}

/** One-line resume summary for the AI panel context (kept short — it is
 *  injected into every grading prompt). */
export function resumeContextLine(p: ResumeProfile): string {
  const bits: string[] = []
  if (p.name) bits.push(`candidate: ${p.name}`)
  if (p.title) bits.push(`title: ${p.title}`)
  if (p.years) bits.push(`${p.years}+ yrs experience`)
  // v126: cap the tools slice at 10 (was 6) so late-alphabet log-analysis
  // vocabulary (IOC Enrichment, Alert Triage) reaches the AI panel too.
  if (p.tools.length) bits.push(`tools: ${p.tools.slice(0, 10).join(', ')}`)
  if (p.certs.length) bits.push(`certs: ${p.certs.slice(0, 4).join(', ')}`)
  bits.push(`questions marked [FROM RESUME] reference the candidate's own uploaded resume — grade them as a panelist who has read it`)
  return bits.join(' · ')
}
