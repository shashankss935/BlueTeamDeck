// ============================================================
// BlueTeamDeck SOC Simulator — v93 §11 / v152: per-lesson glossary metadata.
// The v93 layer typed GlossaryTermMeta and built the renderer
// (glossary-inline.tsx, lesson-studio vocabulary strip) but the
// data set never shipped — lessons carry glossaryTerms: undefined
// and the v93 test expectations dangled. This module defines the
// terms for the lessons that teach them (the M0 IT-foundations
// set and the SOC-101 CIA/security-fundamentals lesson); the
// curriculum barrel attaches them after enrichment so every
// consumer reads ONE source of truth.
// All definitions are written for a first-week analyst.
// ============================================================

import type { TrackLesson, GlossaryTermMeta } from './academy-types'

const T = (term: string, shortDefinition: string, prerequisiteLessonId?: string): GlossaryTermMeta =>
  ({ term, shortDefinition, prerequisiteLessonId })

export const LESSON_GLOSSARY: Record<string, GlossaryTermMeta[]> = {
  'm0-01': [
    T('CPU', 'The processor — executes instructions one after another; "which process owns the CPU" is the first triage question when load spikes.'),
    T('RAM', 'Volatile working memory; everything running lives here and vanishes on reboot — malware in RAM leaves no file behind.'),
    T('Storage', 'Persistent disk (SSD/HDD); survives power-off. Files on disk are where persistence hunts start.'),
    T('Process', 'A running program with an identity (PID), a parent and a memory space — the primary actor in every endpoint alert.'),
    T('Service', 'A long-running background process Windows starts for you — a favorite attacker persistence mechanism.'),
  ],
  'm0-02': [
    T('File system', 'The organized tree of directories and files (NTFS on Windows, ext4 on Linux) — paths tell you who put a file where.'),
    T('Registry', "Windows' hierarchical configuration database; Run keys under it are classic persistence points."),
    T('Permissions', 'The rules saying which account may read/write/execute each object — the boundary most attacks abuse rather than break.'),
    T('Kernel', 'The privileged core of the OS; ring-0 access means total control — drivers and BYOVD are how attackers reach it.'),
    T('User account', 'An identity the OS tracks (SIDs on Windows); "which account did this" is half of every investigation.'),
  ],
  'm0-03': [
    T('DNS', 'The internet\'s phone book — resolves names to IPs; its query log is one of the richest SOC telemetry sources.'),
    T('HTTP', 'The web\'s request/response protocol; proxy logs are structured records of it.'),
    T('TLS', 'The encryption layer that makes HTTP into HTTPS — hides content, not metadata.'),
    T('Port', 'A numbered endpoint for a conversation on one host (443 = HTTPS, 53 = DNS); the L4 half of every 5-tuple.'),
  ],
  'm0-04': [
    T('IP address', 'A host\'s numeric address (IPv4/IPv6); subnet membership and geolocation both key off it.'),
    T('NAT', 'Network Address Translation — many internal hosts share one public egress IP; mapping tables join inside to outside.'),
    T('Router', 'Moves packets between networks; its logs are the boundary-crossing record.'),
    T('VLAN', 'A virtual LAN segmenting one switch into isolated broadcast domains.'),
  ],
  'm0-05': [
    T('Authentication', 'Proving who you are (password, MFA, certificate) — "failed 4771" is authentication evidence.'),
    T('Authorization', 'What an authenticated identity is allowed to do — confusion between the two misses privilege abuse.'),
    T('MFA', 'Multi-factor authentication — a second proof beyond the password; fatigue attacks target the prompt, not the factor.'),
    T('Privilege', 'The rights an account holds; escalation attacks move from low privilege to SYSTEM/domain-admin.'),
  ],
  'm0-06': [
    T('Command line', 'The text interface to the OS (CMD, PowerShell, bash); its history is a record of intent.'),
    T('Shell', 'The program that reads your commands (bash, powershell.exe) — also what attackers drop to run theirs.'),
    T('Script', 'A saved sequence of commands (PS1, sh); log lines record the whole invocation for free.'),
  ],
  'm0-07': [
    T('Vulnerability', 'A weakness an attacker can use — CVE is its public identifier.'),
    T('Threat', 'A capable attacker with intent — the "who wants in" factor of risk.'),
    T('Exploit', 'Code or technique that uses a vulnerability; in-the-wild use flips patch urgency.'),
    T('Defense in depth', 'Layered controls so one miss is not game over — the answer to single-point failure.'),
  ],
  'm0-08': [
    T('Telemetry', 'Machine-generated operational data — logs, alerts, flows; the SOC\'s raw material.'),
    T('Log', 'A timestamped record of one event; the atomic unit of detection and investigation.'),
    T('Alert', 'A fired detection on telemetry — your queue\'s work item, not yet an incident.'),
    T('IOC', 'Indicator of compromise — an observable (hash, IP, domain) associated with malicious activity.'),
  ],
  'l1-16': [
    T('CIA triad', 'Confidentiality, integrity, availability — the three questions every alert answers.', 'l1-16'),
    T('AAA', 'Authentication, authorization, accounting/audit — the identity backbone behind your logs.', 'l1-16'),
    T('EDR', 'Endpoint detection & response — process/file/registry telemetry plus remote containment.', 'l1-26'),
    T('SIEM', 'Security information & event management — the search and alerting platform over all logs.', 'l1-08'),
    T('BEC', 'Business email compromise — payment/impersonation fraud over compromised or lookalike mail.', 'l1-12'),
    T('IOC', 'Indicator of compromise — an observable tied to malicious activity; share with caveats.', 'l1-17'),
    T('C2', 'Command & control — the attacker\'s remote channel; beaconing is its network fingerprint.', 'l1-22'),
    T('Exfiltration', 'Data leaving the estate unauthorized — measured by volume, timing and destination.', 'l1-21'),
    T('VSSAdmin', 'Windows Volume Shadow Service admin tool — ransomware deletes shadow copies with it.', 'l1-22'),
    T('Defense in depth', 'Layered controls so any single failure is survivable.', 'l1-16'),
    T('Risk', 'Threat × vulnerability × impact — a heuristic for prioritization, never a precise number.', 'l1-16'),
    T('Control', 'A safeguard (preventive/detective/corrective) mapped to a risk — the audit\'s unit of defense.', 'l1-16'),
  ],
}

/** Attach the glossary metadata to lessons in place (idempotent). */
export function attachLessonGlossary(lessons: TrackLesson[]): TrackLesson[] {
  for (const l of lessons) {
    const terms = LESSON_GLOSSARY[l.id]
    if (terms && !l.glossaryTerms) l.glossaryTerms = terms
  }
  return lessons
}
