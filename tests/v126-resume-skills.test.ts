// ============================================================
// BlueTeamDeck SOC Simulator — v126 resume-parser regression tests
//
// The trigger: a "Key Skills & Expertise" paste (the skills-list
// style of resume) ran through the v78 parser and minted FAKE
// certifications — "Network Log Analysis" became "CompTIA
// Network+", "Windows/Linux Event Log Analysis" became
// "CompTIA Linux+" — because the CompTIA patterns matched the
// bare words with the + optional. The panel would then grill the
// candidate on certs they never claimed.
//
// Coverage:
//   1. cert false-positives: a skills list NEVER mints certs;
//      real "Security+", "Network+" lines still do
//   2. log-analysis vocabulary: EVTX, PCAP, firewall/VPN/DNS
//      logs, IOC enrichment, triage, reporting all recognized
//   3. skills-list questions: a paste with zero action claims
//      still generates a screen-round skill question + the
//      tool-grounded lab question (previously: ZERO questions)
//   4. the v78 classic bullet resume still parses identically
//      (no regression from the tightened patterns)
// Run: bun test tests/v126-resume-skills.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { parseResume, resumeQuestions, resumeContextLine } from '../src/lib/soc/interview-resume'

/** the user's actual skills list (2026-11-25 paste) */
const SKILLS_LIST = `Key Skills & Expertise:
SIEM & EDR/XDR Monitoring and Alert Triage Windows/Linux Event Log Analysis
Raw Log Analysis (Syslog, EVTX, CSV)
Firewall, VPN, DNS & Network Log Analysis Basic PCAP & Network Traffic Analysis Threat Intelligence & IOC Enrichment Incident Documentation & Report Preparation
Basic Knowledge of MITRE ATT&CK & NIST IR Framework
Networking & Active Directory Fundamentals`

/** the classic bullet resume (v78 fixture shape) */
const BULLET_RESUME = `Jordan Reyes
SOC Analyst II
5+ years of experience in incident response, threat hunting and SIEM operations.
- Built Splunk detection rules reducing mean time to detect by 40%
- Led phishing investigations using Proofpoint and Microsoft Defender
CERTIFICATIONS
CISSP, Security+, OSCP`

describe('v126 cert false-positives', () => {
  test('a skills-list paste NEVER mints certifications', () => {
    const p = parseResume(SKILLS_LIST)
    expect(p.certs).toEqual([])
  })

  test('plain words never match CompTIA: Network/Linux/Security alone stay out', () => {
    const p = parseResume('Network monitoring · Linux administration · Security operations')
    expect(p.certs).toEqual([])
  })

  test('real "Security+" / "Network+" / "Linux+" lines still mint the certs', () => {
    const p = parseResume('CERTIFICATIONS\nCISSP, Security+, OSCP, Network+ and Linux+')
    expect(p.certs).toContain('CompTIA Security+')
    expect(p.certs).toContain('CompTIA Network+')
    expect(p.certs).toContain('CompTIA Linux+')
    expect(p.certs).toContain('CISSP')
    expect(p.certs).toContain('OSCP')
  })

  test('CySA+ still recognized; the bare-word CSA trap is gone', () => {
    expect(parseResume('CySA+ certified').certs).toContain('CompTIA CySA+')
    expect(parseResume('Cloud Security Alliance member').certs).toEqual([])
  })
})

describe('v126 log-analysis vocabulary', () => {
  test('the user\'s exact skills list parses to the full tool set', () => {
    const p = parseResume(SKILLS_LIST)
    expect(p.tools).toContain('Syslog')
    expect(p.tools).toContain('Windows Event Log / EVTX')
    expect(p.tools).toContain('PCAP & Traffic Analysis')
    expect(p.tools).toContain('Firewall Log Analysis')
    expect(p.tools).toContain('VPN Log Analysis')
    expect(p.tools).toContain('DNS Log Analysis')
    expect(p.tools).toContain('IOC Enrichment')
    expect(p.tools).toContain('Alert Triage')
    expect(p.tools).toContain('Incident Documentation & Reporting')
    expect(p.skills).toContain('SIEM operations')
    expect(p.skills).toContain('EDR / XDR operations')
    expect(p.skills).toContain('raw log analysis')
    expect(p.skills).toContain('threat intelligence')
    expect(p.skills).toContain('MITRE ATT&CK')
    expect(p.skills).toContain('NIST frameworks')
    expect(p.skills).toContain('networking fundamentals')
    expect(p.skills).toContain('Active Directory fundamentals')
  })

  test('resumeContextLine carries the log-analysis tools to the AI panel', () => {
    const line = resumeContextLine(parseResume(SKILLS_LIST))
    expect(line).toContain('Windows Event Log / EVTX')
    expect(line).toContain('IOC Enrichment')
    expect(line).toContain('Alert Triage')
  })
})

describe('v126 skills-list question generation', () => {
  test('a skills-only paste generates a screen skill question + the lab tool question', () => {
    const qs = resumeQuestions(parseResume(SKILLS_LIST), 'L1', () => 0.42)
    expect(qs.length).toBeGreaterThanOrEqual(2)
    const screen = qs.find((q) => q.id.startsWith('rs-skill-'))
    expect(screen).toBeTruthy()
    expect(screen!.prompt).toMatch(/Your skills list leads with/)
    expect(screen!.prompt.length).toBeGreaterThan(80)
    expect(screen!.rubric.length).toBeGreaterThanOrEqual(5)
    const lab = qs.find((q) => q.id.startsWith('rs-tool-'))
    expect(lab).toBeTruthy()
    // the tool question anchors to a tool actually named in the paste
    expect(/Syslog|EVTX|PCAP|Firewall|VPN|DNS|IOC|Triage|Active Directory/.test(lab!.prompt)).toBeTrue()
  })

  test('the skills question calibrates to the level (L3 asks the teaching angle)', () => {
    const l3 = resumeQuestions(parseResume(SKILLS_LIST), 'L3', () => 0.42)
    const q = l3.find((x) => x.id.startsWith('rs-skill-'))
    expect(q).toBeTruthy()
    expect(q!.prompt).toMatch(/teach it|wrong answers|wrong about/)
  })

  test('a bullet resume WITH claims still gets the claim deep-dive, not the skills fallback', () => {
    const qs = resumeQuestions(parseResume(BULLET_RESUME), 'L1', () => 0.3)
    const claim = qs.find((q) => q.id.startsWith('rs-claim-'))
    expect(claim).toBeTruthy()
    expect(qs.find((q) => q.id.startsWith('rs-skill-'))).toBeFalsy()
  })
})

describe('v126 no-regression on the classic bullet resume', () => {
  test('name, years, tools, certs, claims all still parse', () => {
    const p = parseResume(BULLET_RESUME)
    expect(p.name).toBe('Jordan Reyes')
    expect(p.years).toBe(5)
    expect(p.tools).toContain('Splunk')
    expect(p.skills).toContain('incident response')
    expect(p.certs).toContain('CompTIA Security+')
    expect(p.claims.length).toBeGreaterThanOrEqual(2)
  })
})
