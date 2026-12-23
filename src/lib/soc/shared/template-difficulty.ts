// v123 — template difficulty ladder for the Alert Triage practice queue,
// REBUILT from real-world triage guidance (v121's group-based ladder had
// collapsed onto the L1/L2/L3 level ladder: every "hard" template was L3-fit
// program work, so at the L1 seat the Hard button showed an EMPTY queue).
//
// Grounding (researched 2026-11, see ROADMAP §41):
//   • Tier-1 triage guide (exaforce.com/learning-center/threat-detection-
//     and-response/tier-1-alert-triage) — the three-class framework:
//       easy   = the "under two minutes, known pattern" class — documented
//                FPs, accepted risks, test environments, known-good
//                automation (~30-40% of a well-tuned queue)
//       medium = the judgment-heavy middle — "entity resolution and
//                behavioral comparison … where analyst judgment matters
//                most"; impossible-travel is the canonical example
//       hard   = the five MANDATORY-ESCALATION triggers — lateral movement,
//                privilege escalation on critical assets, active-campaign
//                intel matches, bulk data movement on sensitive systems,
//                privileged/exec/off-boarded accounts. An L1's job on these
//                is to RECOGNIZE and escalate immediately.
//   • Common-alert lists for L1 practice (multiple SOC training sources):
//     failed logins / brute force / scans / phishing / AV-verdict malware
//     are the beginner set; impossible travel / MFA fatigue / BEC are the
//     judgment set; ransomware / C2 / Kerberoasting / mailbox-rule takeover
//     are the escalate-on-sight set.
//
// The ladder is INDEPENDENT of the L1/L2/L3 level fit: difficulty says how
// hard the SINGLE alert is to call; levels say which seat owns it. Every
// seat's queue must span all three buckets — the tests pin that.
//
// templates.ts stamps `difficulty` on every template at assembly time and
// buildAlert copies it onto every alert — PUBLIC and non-grading, exactly
// like `levels` and `investigationType`.

export type AlertDifficulty = 'easy' | 'medium' | 'hard'
export const DIFFICULTY_ORDER: AlertDifficulty[] = ['easy', 'medium', 'hard']

/** the group a template came from (passed by templates.ts at assembly) */
export type TemplateGroup =
  | 'noise' | 'catalogue' | 'attack' | 'playbook' | 'gapfill'
  | 'batch1' | 'batch2' | 'batch3' | 'batch4' | 'tiered'

/* ---------------- the type rules (research-grounded) ---------------- */

/** escalate-on-sight: lateral movement, defense evasion, identity attacks,
 * C2/tunneling, ransomware behavior, account-takeover persistence, LOLBin
 * loaders, confirmed exfil. Regex over the template key. */
const HARD_TYPE: RegExp[] = [
  /^lateral-/,                      // lateral-wmi, lateral-psexec
  /^c2-/,                           // C2 beaconing profiles
  /kerberoast|golden-ticket|dcsync|dcshadow|pass-the-hash|pass-the-ticket|silver-ticket/,
  /cloud-key-theft|cloud-root-access-key|privileged-access-token/,
  /dns-tunneling|dns-over-https-c2/,
  /ransomware|impact-mass-encryption/,
  /impact-security-tools-killed|defender-tamper|edr-uninstall/,
  /mailbox-forward-rule|coll-mailbox-rule|hidden-mail-rule/,   // ATO persistence
  /helpdesk-social-reset|social-engineering/,
  /rd-loader-tooling|lolbin|living-off-the-land/,
  /file-download-execute|drive-by-download/,
  /^data-exfil|^exfil-|bulk-exfil/,
  /priv-esc|privilege-escalation|sudoers-tamper/,
  /shadow-admin|unauthorized-admin-grant/,
]

/** the judgment middle: entity resolution + behavioral comparison, lookalike
 * calls, insider signals needing context, intel matches to weigh. */
const MEDIUM_TYPE: RegExp[] = [
  /impossible-travel|travel-anomaly|vpn-geo-change/,
  /mfa-fatigue|mfa-new-device|new-mfa-device/,       // MFA push/registration judgment
  /^bec$|email-spoofing|lookalike-domain/,           // header/domain forensics
  /dormant-account|offhours-admin|svc-interactive|new-hire-anomaly|exec-travel/,
  /mass-download|insider-usb|insider-/,              // bulk/insider judgment calls
  /^ti-|intel-match/,                                // weigh the intel source
  /cryptojacking|cryptomining/,
  /api-abuse|oauth-approved|shadow-it/,
  /lookalike|scheduled-egress/,                      // BTP lookalikes (backup/sync)
]

/** the close-in-two-minutes class: loud singles with a clear runbook and
 * documented-benign patterns — failed auth, scans, phishing with clear
 * indicators, AV-verdict malware, policy noise, known-good automation. */
const EASY_TYPE: RegExp[] = [
  /bruteforce|brute-force|failed-login|password-spray|batch-logins/,
  /phishing-|phish-/,
  /malware-dropper|av-quarantine|av-disabled|antivirus-/,
  /port-scan|recon-web-scanning|recon-ip-sweep|authorized-scan|nmap-/,
  /^ddos|dos-flood|fw-block-flood/,
  /log-cleared|usb-drop|usb-charge/,
  /software-update|patch-wave|mdm-|autoresponder|marketing-blast|mail-blast/,
  /vpn-mfa-flaky|onboarding-lockout|printer-|scanner-|backup-job|vuln-scan/,
]

/** the group a template came from — the LAST-resort fallback when no type
 * rule matches (most templates match a type rule; the base only mops up). */
const GROUP_BASE: Record<TemplateGroup, AlertDifficulty> = {
  noise: 'easy',       // obvious noise — the FP call is the whole exercise
  catalogue: 'easy',   // classic product alerts: phishing, brute force, malware
  attack: 'medium',    // realistic singles needing enrichment + correlation
  playbook: 'medium',
  gapfill: 'medium',
  batch1: 'medium',    // benign-lookalike (BTP) judgment calls
  batch2: 'medium',
  batch3: 'medium',
  batch4: 'medium',
  tiered: 'medium',    // overridden by the p1-/p2-/p3- prefix ladder below
}

/** the tiered catalogue's own prefix ladder (patterns.ts: "p1-/p2-/p3-
 *  prefix by tier") — tier-1 patterns are easy, tier-2 medium, tier-3 hard */
function tierPrefixDifficulty(key: string): AlertDifficulty | undefined {
  if (key.startsWith('p1-')) return 'easy'
  if (key.startsWith('p2-')) return 'medium'
  if (key.startsWith('p3-')) return 'hard'
  return undefined
}

/** the L3 program types: the SOC's own rule or hunt is the subject */
const PROGRAM_CATEGORIES = new Set(['detection-engineering', 'hunt-finding', 'Detection & Hunting'])

/** Decide a template's difficulty. Order: program categories → the tiered
 *  prefix ladder → the type rules (hard → medium → easy, most specific
 *  signal wins over the group) → the group base. */
export function difficultyFor(
  key: string,
  group: TemplateGroup,
  meta?: { category?: string },
): AlertDifficulty {
  if (meta?.category && PROGRAM_CATEGORIES.has(meta.category)) return 'hard'
  const byTier = tierPrefixDifficulty(key)
  if (byTier) return byTier
  if (HARD_TYPE.some((r) => r.test(key))) return 'hard'
  if (MEDIUM_TYPE.some((r) => r.test(key))) return 'medium'
  if (EASY_TYPE.some((r) => r.test(key))) return 'easy'
  return GROUP_BASE[group]
}

/** Public fallback for alerts that predate the stamp (persisted snapshots
 *  from before this build): they land in the middle bucket, which keeps
 *  every difficulty button populated instead of silently empty. */
export function difficultyOfAlert(a: { difficulty?: AlertDifficulty | string }): AlertDifficulty {
  return a.difficulty === 'easy' || a.difficulty === 'medium' || a.difficulty === 'hard'
    ? a.difficulty
    : 'medium'
}
