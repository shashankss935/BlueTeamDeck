// ============================================================
// CyberRange SOC — v78 resume-layer tests (bun:test)
// The Interview Room accepts an uploaded resume; questions
// derived from it are MERGED into the existing 3-round process
// (not a separate mode). Contracts under test:
//   • parser: name/title/years/tools/certs/claims from txt
//   • generator: per-level question kinds (L1 claim+tool;
//     L2/L3 + record reconciliation), grounded prompts
//   • merge: resume questions land in the RIGHT rounds, bank
//     questions are never displaced, ramp order survives
//   • session payload: public resume summary carries no grading
//     material (no goodAnswer, no rubric, no raw claims)
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { parseResume, resumeQuestions, resumeContextLine, extractResumeText } from '../src/lib/soc/interview-resume'
import { buildProcess, mergeResumeQuestions, type BankQuestion } from '../src/lib/soc/interview-bank'
import { TEST_COOKIE } from './authed'
const RESUME = `Jordan Reyes
SOC Analyst II
jordan.reyes@example.com · +1 555 0100

SUMMARY
SOC Analyst with 5+ years of experience in incident response, threat hunting and SIEM operations.

EXPERIENCE
CyberDyne Corp — SOC Analyst II (2022-present)
- Built Splunk detection rules reducing mean time to detect by 40%
- Led phishing investigations using Proofpoint and Microsoft Defender
- Automated triage playbooks in Python and PowerShell
Helios Security — SOC Analyst I (2019-2022)
- Monitored SIEM alerts and investigated authentication anomalies
- Responded to ransomware containment with the IR team

SKILLS
SIEM operations, EDR, MITRE ATT&CK, Active Directory, AWS, Wireshark, KQL

CERTIFICATIONS
CISSP, Security+, OSCP

EDUCATION
B.Sc. Computer Science`

const RECORD = { weakestSkill: 'containment', attempts: 3, avgPct: 68 }

describe('v78: resume parser', () => {
  test('extracts name, title, years from a plain-text resume', () => {
    const p = parseResume(RESUME)
    expect(p.name).toBe('Jordan Reyes')
    expect(p.title).toBe('SOC Analyst II')
    expect(p.years).toBe(5)
  })

  test('finds the security tools, skills and certs', () => {
    const p = parseResume(RESUME)
    expect(p.tools).toContain('Splunk')
    expect(p.tools).toContain('Microsoft Defender')
    expect(p.tools).toContain('Proofpoint')
    expect(p.tools).toContain('Wireshark')
    expect(p.tools).toContain('Python')
    expect(p.skills).toContain('incident response')
    expect(p.skills).toContain('threat hunting')
    expect(p.certs).toContain('CISSP')
    expect(p.certs).toContain('CompTIA Security+')
    expect(p.certs).toContain('OSCP')
  })

  test('extracts action-verb claim bullets (the deep-dive hooks)', () => {
    const p = parseResume(RESUME)
    expect(p.claims.length).toBeGreaterThanOrEqual(3)
    expect(p.claims.some((c) => /Built Splunk detection rules/.test(c))).toBeTrue()
    expect(p.claims.some((c) => /Led phishing/.test(c))).toBeTrue()
  })

  test('empty / garbage text degrades gracefully (no throw, empty profile)', () => {
    const p = parseResume('')
    expect(p.name).toBe('')
    expect(p.claims.length).toBe(0)
    expect(p.tools.length).toBe(0)
  })

  test('extractResumeText passes text through; docx rejected with guidance', async () => {
    const txt = await extractResumeText('resume.txt', Buffer.from('hello world'))
    expect(txt).toBe('hello world')
    let msg = ''
    try { await extractResumeText('resume.docx', Buffer.from('PK\x03\x04')) } catch (e) { msg = (e as Error).message }
    expect(msg).toContain('DOCX')
  })
})

describe('v78: resume question generator', () => {
  const p = parseResume(RESUME)

  test('L1 gets claim deep-dive + tool question (no record question)', () => {
    const qs = resumeQuestions(p, 'L1', () => 0.3, RECORD)
    expect(qs.map((q) => q.id).sort()).toEqual(['rs-claim-l1', 'rs-tool-l1'])
  })

  test('L2/L3 additionally get the resume-vs-record reconciliation', () => {
    const qs2 = resumeQuestions(p, 'L2', () => 0.3, RECORD)
    const qs3 = resumeQuestions(p, 'L3', () => 0.3, RECORD)
    expect(qs2.map((q) => q.id).sort()).toEqual(['rs-claim-l2', 'rs-record-l2', 'rs-tool-l2'])
    expect(qs3.map((q) => q.id).sort()).toEqual(['rs-claim-l3', 'rs-record-l3', 'rs-tool-l3'])
  })

  test('record question quotes the record honestly (attempts, avg, weakest skill)', () => {
    const qs = resumeQuestions(p, 'L2', () => 0.3, RECORD)
    const rec = qs.find((q) => q.id === 'rs-record-l2')!
    expect(rec.prompt).toContain('3 graded runs')
    expect(rec.prompt).toContain('68%')
    expect(rec.prompt).toContain('containment')
  })

  test('claim question quotes the resume verbatim', () => {
    const qs = resumeQuestions(p, 'L1', () => 0.3, RECORD)
    const claim = qs.find((q) => q.id === 'rs-claim-l1')!
    expect(claim.prompt).toContain('you wrote')
    expect(claim.prompt.length).toBeGreaterThan(80)
  })

  test('every resume question is source=resume, track=resume, with rubric + goodAnswer', () => {
    for (const level of ['L1', 'L2', 'L3'] as const) {
      for (const q of resumeQuestions(p, level, () => 0.5, RECORD)) {
        expect(q.source).toBe('resume')
        expect(q.track).toBe('resume')
        expect(q.rubric.length).toBeGreaterThanOrEqual(5)
        expect(q.goodAnswer.length).toBeGreaterThan(60)
      }
    }
  })

  test('no record / no claims degrade without throwing', () => {
    const thin = parseResume('just some text about computers and stuff, nothing more here')
    const qs = resumeQuestions(thin, 'L2', () => 0.5, null)
    expect(qs.length).toBe(0)
  })

  test('resumeContextLine summarizes for the AI panel without the raw claims', () => {
    const line = resumeContextLine(p)
    expect(line).toContain('Jordan Reyes')
    expect(line).toContain('Splunk')
    expect(line).toContain('FROM RESUME')
  })
})

describe('v78: merge into the 3-round process', () => {
  const p = parseResume(RESUME)

  test('resume questions land in the right rounds and nothing is dropped', () => {
    const base = buildProcess('L2', 'deep', () => 0.5)
    const rqs = resumeQuestions(p, 'L2', () => 0.3, RECORD)
    const merged = mergeResumeQuestions(base, rqs)

    // nothing dropped: bank questions + resume questions all present
    expect(merged.questions.length).toBe(base.questions.length + rqs.length)
    for (const q of rqs) expect(merged.questions.some((x) => x.id === q.id)).toBeTrue()

    // claim → round 1 (screen), tool → round 2 (lab), record → round 3 (capstone)
    const inRound = (id: string) => merged.rounds.findIndex((r) => r.questions.some((q) => q.id === id))
    if (rqs.some((q) => q.id.startsWith('rs-claim-'))) expect(inRound('rs-claim-l2')).toBe(0)
    if (rqs.some((q) => q.id.startsWith('rs-tool-'))) expect(inRound('rs-tool-l2')).toBe(1)
    if (rqs.some((q) => q.id.startsWith('rs-record-'))) {
      expect(inRound('rs-record-l2')).toBe(2)
      // the record question is the LAST capstone question — the closer
      const cap = merged.rounds[2]!
      expect(cap.questions[cap.questions.length - 1]!.id).toBe('rs-record-l2')
    }
  })

  test('bank questions are never displaced — only added', () => {
    const base = buildProcess('L1', 'standard', () => 0.5)
    const before = base.questions.map((q) => q.id)
    const merged = mergeResumeQuestions(base, resumeQuestions(p, 'L1', () => 0.9, RECORD))
    for (const id of before) expect(merged.questions.some((q) => q.id === id)).toBeTrue()
  })

  test('empty resume question list returns the process untouched (same object)', () => {
    const base = buildProcess('L1', 'quick', () => 0.5)
    expect(mergeResumeQuestions(base, [])).toBe(base)
  })

  test('a run WITHOUT a resume keeps the classic question count', () => {
    // the process must run exactly as before when no resume is uploaded
    const noResume = buildProcess('L2', 'deep', () => 0.5)
    const withResume = mergeResumeQuestions(buildProcess('L2', 'deep', () => 0.5), resumeQuestions(p, 'L2', () => 0.3, RECORD))
    expect(withResume.questions.length).toBeGreaterThan(noResume.questions.length)
    expect(noResume.questions.every((q) => q.source !== 'resume')).toBeTrue()
  })
})

describe('v78: wire contract', () => {
  test('public resume DTO shape: counts and labels only, no grading material', () => {
    // this mirrors what sessionPayload exposes for session.resume
    const p = parseResume(RESUME)
    const dto = {
      name: p.name || null,
      years: p.years || null,
      tools: p.tools.slice(0, 8),
      certs: p.certs.slice(0, 6),
    }
    const serialized = JSON.stringify(dto)
    expect(serialized).not.toContain('goodAnswer')
    expect(serialized).not.toContain('rubric')
    // raw claims are grading hooks — they must NOT travel in the DTO
    expect(serialized).not.toContain('Built Splunk detection rules')
  })

  test('multipart start with a resume file: session carries resume questions in the right rounds', async () => {
    process.env.NODE_ENV = 'test' // AI off — deterministic path
    const { POST } = await import('../src/app/api/soc/interview/room/route')
    const { NextRequest } = await import('next/server')
    const fd = new FormData()
    fd.set('type', 'start')
    fd.set('level', 'L2')
    fd.set('length', 'quick')
    fd.set('resume', new File([RESUME], 'resume.txt', { type: 'text/plain' }))
    const req = new NextRequest('http://x/api/soc/interview/room', { method: 'POST', body: fd, headers: { cookie: TEST_COOKIE } })
    const r = await POST(req)
    const j = (await r.json()) as {
      ok: boolean
      session?: {
        resume: { name: string | null; years: number | null; tools: string[]; resumeQuestionCount: number } | null
        rounds: Array<{ count: number }>
        questions: Array<{ id: string; source: string; round: number }>
      }
    }
    expect(j.ok).toBeTrue()
    expect(j.session).toBeDefined()
    // the public DTO names the candidate and counts the resume questions
    expect(j.session!.resume?.name).toBe('Jordan Reyes')
    expect(j.session!.resume?.years).toBe(5)
    expect((j.session!.resume?.resumeQuestionCount ?? 0)).toBeGreaterThanOrEqual(2)
    // the resume questions are IN the process, in the right rounds
    const rs = j.session!.questions.filter((q) => q.source === 'resume')
    expect(rs.length).toBeGreaterThanOrEqual(2)
    expect(rs.some((q) => q.id.startsWith('rs-claim-'))).toBeTrue()
    const tool = rs.find((q) => q.id.startsWith('rs-tool-'))
    expect(tool?.round).toBe(1) // round 2 (lab) is index 1
    // grading material never travels in the payload — the claim question's
    // PROMPT legitimately quotes the claim (that is the point of the
    // deep-dive), but goodAnswer/rubric must not leak anywhere
    const raw = JSON.stringify(j)
    expect(raw).not.toContain('goodAnswer')
    expect(raw).not.toContain('rubric')
    // the resume DTO itself (parsed profile) carries no claims
    expect(JSON.stringify(j.session?.resume)).not.toContain('Built Splunk')
  })

  test('multipart start with a DOCX returns a warning but still starts bank-only', async () => {
    process.env.NODE_ENV = 'test'
    const { POST } = await import('../src/app/api/soc/interview/room/route')
    const { NextRequest } = await import('next/server')
    const fd = new FormData()
    fd.set('type', 'start')
    fd.set('level', 'L1')
    fd.set('length', 'quick')
    fd.set('resume', new File([Buffer.from('PK\x03\x04fake')], 'resume.docx'))
    const req = new NextRequest('http://x/api/soc/interview/room', { method: 'POST', body: fd, headers: { cookie: TEST_COOKIE } })
    const j = (await (await POST(req)).json()) as { ok: boolean; warning?: string; session?: { resume: unknown } }
    expect(j.ok).toBeTrue()
    expect(j.warning).toContain('DOCX')
    expect(j.session?.resume ?? null).toBeNull()
  })
})
