// ============================================================
// v104 TIERED PATTERN CATALOGUE — index + registration
//
//   358 real-world alert patterns across the three analyst
//   tiers, modeled on what companies actually receive — from
//   25-person startups to FAANG-scale webs, global MNCs and
//   tier-1 banks (core banking, SWIFT, ATM fleets, trade
//   surveillance):
//
//   • L1 — 153 patterns: what a tier-1 analyst works daily.
//     Mail perimeter noise, AV catches, scanner background,
//     policy blocks, banking branch/ATM lanes. ~46% FP/benign
//     (real queues are majority noise), ~54% TP.
//   • L2 — 103 patterns: the CORRELATION tier. Identity
//     chains (AiTM, OAuth abuse, golden/silver tickets),
//     lateral movement, cloud IAM backdoors, BEC escalation,
//     insider workflows, UEBA joins, banking L2 (SWIFT,
//     trade surveillance, core-banking integrity).
//   • L3 — 102 patterns: the HUNT tier. Malleable C2 and
//     evasion-grade tradecraft, AD dominance (DCSync, ADCS,
//     RBCD, shadow credentials), cloud-native/K8s escapes,
//     supply-chain poisoning, deception-grid trips, OT/SIS
//     safety-scope cases, banking forensics (sanctions
//     evasion, reconciliation tampering), detection
//     engineering findings and the hunt program's own
//     findings.
//
//   Every pattern compiles through ONE shared template system
//   (compilePattern) — the "same alert system across L1/L2/L3"
//   requirement — with per-draw title/description variation,
//   company-archetype flavoring (startup → FAANG → MNC → bank)
//   and automatic LEVEL_FIT + KEY_META + frequency
//   registration. The engine's existing weightedTemplate /
//   pickNoiseTemplate / buildAlert pipeline consumes them
//   unchanged.
// ============================================================
import { compilePatterns, type PatternSpec } from './patterns'
import { L1_PATTERNS } from './patterns-l1'
import { L1_ENDPOINT_PATTERNS } from './patterns-l1-endpoint'
import { L1_IDENTITY_PATTERNS } from './patterns-l1-identity'
import { L1_WEB_CLOUD_PATTERNS } from './patterns-l1-web-cloud'
import { L1_FINAL_PATTERNS } from './patterns-l1-final'
import { L2_PATTERNS_A } from './patterns-l2a'
import { L2_PATTERNS_B } from './patterns-l2b'
import { L3_PATTERNS_A } from './patterns-l3a'
import { L3_PATTERNS_B } from './patterns-l3b'
// v50x Part D — the L1/L2 distinctness wave: 26 new patterns (13 stories
// with TP + benign twins), chosen against the full bank to occupy genuinely
// empty detection space (see the wave file header for the 13 stories).
import { L1L2_WAVE1_PATTERNS } from './patterns-l1l2-wave1'
// v50x Part H — the thinnest-lane wave: 28 new patterns (14 stories with
// TP + benign twins), weighted toward the fingerprint report's thinnest
// lanes (helpdesk/RMM, finance/AML, AI/LLM, supply chain).
import { L1L2_WAVE2_PATTERNS } from './patterns-l1l2-wave2'
// v603 wave 3 — the 1000-distinct-types mandate wave: 36 new patterns
// (18 stories with TP + benign twins) on enterprise sensing surfaces
// that had NO template lane at all (UC/CDR toll fraud, OT historian
// writes, DAM, Vault, backup immutability, internal PKI, print, ITSM
// change integrity, SCIM entitlements, feature flags, PAM break-glass,
// repo protection, plus voicemail/PIN, restore-to-new-host and DR
// variants — see the wave file header for all 18).
import { L1L2_WAVE3_PATTERNS } from './patterns-l1l2-wave3'
// v603 wave 4 — the 1000-distinct-types mandate continues: 36 new
// patterns (18 stories with TP + benign twins) on sensing surfaces
// that had NO template lane at all (physical access control / badge
// systems, BMS + elevator groups, fleet telematics, medical devices
// / clinical engineering, payment terminals + HSM), plus more
// DAM/Vault/CERT-feed stories — see the wave file header for all 18
// (the mail-flow lane ships in wave 5 with the v79/v80 email
// evidence package).
import { L1L2_WAVE4_PATTERNS } from './patterns-l1l2-wave4'
// v603 wave 5 — the 1000-distinct-types mandate continues: 24 new
// patterns (12 stories with TP + benign twins) on EXISTING sensing
// surfaces: workspace channel guest harvests, Entra PIM activations
// off-window, conditional-access carve-outs, EDR quarantine restores,
// K8s prod drains, EBS snapshot shares, eDiscovery harvests, GraphQL
// depth abuse, mass assignment, ATM jackpotting, dependency
// confusion and Vault wide grants. The mail-flow lane + new-surface
// stories (WSUS, WIPS, warehouse, HRIS) are designed and deferred to
// wave 6 with their evidence/registration surface.
import { L1L2_WAVE5_PATTERNS } from './patterns-l1l2-wave5'
// v603 wave 6 — the 1000-distinct-types mandate continues: 48 new
// patterns (24 stories with TP + benign twins) — the lanes designed in
// session 15 and deferred from the wave-5 core: the mail-flow lane
// (outbound relay abuse + transport-rule BCC exfil + EGW DL abuse, WITH
// the v79/v80 email evidence package), four new sensing surfaces
// (Patch Management/WSUS, Wireless LAN/WIPS, Data Warehouse, HRIS/
// Payroll) and the remaining slots (stale SP secrets, rogue device
// enrolment, BYOVD, HID injection, fragment-evasion scans, NTP time
// shifts, workspace app scopes, shadow APIs, MCP tool poisoning, eval
// rigging, wire-recall fraud, clipboard sync, wormable-CVE probe
// joins, PLC firmware, DC tailgate clusters, SIP hijack, reefer cold
// chain). Honest Tenable attribution lands for Vulnerability Management.
import { L1L2_WAVE6_PATTERNS } from './patterns-l1l2-wave6'
// Wave 7 — 2025-2026 modern SOC & severity-truth balancing wave: 36 new
// patterns (18 stories × TP + benign twin). Bank: 887 -> 923 templates.
import { L1L2_WAVE7_PATTERNS } from './patterns-l1l2-wave7'
// Wave 8A/8B/8C — 1,000+ distinct types & truth-mix balance: 188 new
// patterns (33 Info + 30 Low + 31 Critical stories × TP + benign twin).
// Bank: 923 -> 1,111 templates (crosses 1,000 distinct behaviour slots).
import { L1L2_WAVE8A_PATTERNS } from './patterns-l1l2-wave8a'
import { L1L2_WAVE8B_PATTERNS } from './patterns-l1l2-wave8b'
import { L1L2_WAVE8C_PATTERNS } from './patterns-l1l2-wave8c'
// Wave 9 — L2 benign/FP pool expansion: 24 realistic L2-complexity
// BTP/FP templates (expands L2 noise pool 8 -> 32, >2× cooldown=15).
// Bank: 1,111 -> 1,135 templates.
import { L2_BENIGN_WAVE9_PATTERNS } from './patterns-l2-benign-wave9'
// Wave 10 — benign-pool calibration: 88 L2 + 24 L3_BASIC benign twins
// (L2 benign 8.6% -> 26%, L3_BASIC 0% -> 39%). Bank: 1,135 -> 1,247.
import { BENIGN_WAVE10_PATTERNS } from './patterns-benign-wave10'

/** the complete v104 tiered pattern catalogue, in tier order */
export const TIERED_PATTERN_SPECS: PatternSpec[] = [
  ...L1_PATTERNS,
  ...L1_ENDPOINT_PATTERNS,
  ...L1_IDENTITY_PATTERNS,
  ...L1_WEB_CLOUD_PATTERNS,
  ...L1_FINAL_PATTERNS,
  ...L2_PATTERNS_A,
  ...L2_PATTERNS_B,
  ...L1L2_WAVE1_PATTERNS,
  ...L1L2_WAVE2_PATTERNS,
  ...L1L2_WAVE3_PATTERNS,
  ...L1L2_WAVE4_PATTERNS,
  ...L1L2_WAVE5_PATTERNS,
  ...L1L2_WAVE6_PATTERNS,
  ...L1L2_WAVE7_PATTERNS,
  ...L1L2_WAVE8A_PATTERNS,
  ...L1L2_WAVE8B_PATTERNS,
  ...L1L2_WAVE8C_PATTERNS,
  ...L2_BENIGN_WAVE9_PATTERNS,
  ...BENIGN_WAVE10_PATTERNS,
  ...L3_PATTERNS_A,
  ...L3_PATTERNS_B,
]

/** compiled AlertTemplates for the whole catalogue (registers
 *  LEVEL_FIT + KEY_META + frequency as a side effect) */
export const TIERED_PATTERN_TEMPLATES = compilePatterns(TIERED_PATTERN_SPECS)

/** tier counts for telemetry + assertions (import-time check) */
export const TIERED_PATTERN_COUNTS = {
  total: TIERED_PATTERN_SPECS.length,
  L1: TIERED_PATTERN_SPECS.filter((p) => p.levels.includes('L1')).length,
  L2: TIERED_PATTERN_SPECS.filter((p) => p.levels.includes('L2')).length,
  L3: TIERED_PATTERN_SPECS.filter((p) => p.levels.includes('L3')).length,
}
