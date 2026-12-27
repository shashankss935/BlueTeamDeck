// ============================================================
// v602 BATCH — KEY_META + level-fit registration for the 14
// 2025-2026 internet-threat-wave templates. Mirrors the v215 bank
// meta modules: category/rule/zone/role/confidence/device merged
// into the shared registry, band-consistent L1/L2/L3 level-fit
// entries, and the dedup provenance (each NEAR_DUPLICATE carries
// its differentiator in the template's `why`).
// ============================================================
import { type KeyMeta, mergeKeyMeta, EMAIL_V79_KEYS } from './evidence'
import { registerPatternFit } from './level-fit'
import { BATCH602_TEMPLATES } from './catalogue-v602-intelwave'

export const BATCH602_META: Record<string, KeyMeta> = {
  // ---------------- web / initial access — the new MITRE lures ----------------
  'seo-poison-fake-tool': { category: 'Web Security', rule: 'PROXY-SEO-LOOKALIKE-DOWNLOAD', zone: 'Corporate', role: 'User workstation', confidence: 'High', device: 'Proxy referrer chain + EDR persistence watch' },
  'ai-answer-poison-download': { category: 'Web Security', rule: 'PROXY-AI-CITED-DOMAIN-DOWNLOAD', zone: 'Corporate', role: 'User workstation', confidence: 'Medium', device: 'Proxy citation chain + EDR tamper watch' },
  'web-mass-exploit-appliance': { category: 'Web Security', rule: 'WAF-MASSWAVE-ASN-FANIN', zone: 'DMZ — edge fleet', role: 'Internet-facing appliance', confidence: 'High', device: 'WAF + CMDB patch-level join' },
  // ---------------- endpoint / identity — the session economy ----------------
  'edr-browser-ext-session-heist': { category: 'Endpoint Security', rule: 'EDR-EXT-PROFILESTORE-EGRESS', zone: 'Corporate', role: 'User workstation', confidence: 'High', device: 'EDR file-access telemetry + proxy' },
  'identity-cookie-replay-resiproxy': { category: 'Identity Security', rule: 'IAM-SESSION-AGE-NEWDEVICE-REPLAY', zone: 'Identity plane', role: 'SSO gateway', confidence: 'High', device: 'IdP session-age analytics + ASN registry' },
  'identity-wordlist-spray-idp': { category: 'Identity Security', rule: 'IAM-SPRAY-DISTRIBUTION-WINDOW', zone: 'Identity plane', role: 'SSO portal', confidence: 'High', device: 'IdP distribution analytics (accounts × attempts × ASNs)' },
  // ---------------- email / collaboration ----------------
  'mail-llm-thread-hijack': { category: 'Email Security', rule: 'SEG-REPLYCHAIN-ENVELOPE-MISMATCH', zone: 'Email perimeter', role: 'Mail gateway', confidence: 'High', device: 'SEG envelope join + mailbox sent-items check' },
  // ---------------- network — evasion channels ----------------
  'c2-quic-http3': { category: 'Network Security', rule: 'NDR-QUIC-CADENCE-REGULARITY', zone: 'DMZ', role: 'Server fleet', confidence: 'Medium', device: 'NDR flow-profile analytics' },
  // ---------------- supply chain / developer tools ----------------
  'dev-ide-ext-credential-drain': { category: 'Endpoint Security', rule: 'EDR-IDE-ACTIVATION-CREDREAD', zone: 'Corporate', role: 'Developer workstation', confidence: 'High', device: 'EDR process lineage + proxy egress' },
  // ---------------- cloud / agentic AI ----------------
  'cloud-agentic-insider-staging': { category: 'AI Security', rule: 'CLOUD-AGENT-STAGING-KEYMINT', zone: 'Agent runtime + cloud storage', role: 'Autonomous agent runner', confidence: 'High', device: 'AI GW session scan + CloudTrail join' },
  // ---------------- benign twins + honest FP ----------------
  'ben-ai-search-rollout': { category: 'AI Security', rule: 'PROXY-ROLLOUT-REGISTRY-MATCH', zone: 'Corporate', role: 'Fleet endpoint management', confidence: 'Low', device: 'MDM policy push + approved-endpoint registry' },
  'ben-password-ext-rollout': { category: 'Endpoint Security', rule: 'EDR-EXT-ENTERRISED-MDM-PUSH', zone: 'Corporate', role: 'Fleet endpoint management', confidence: 'Low', device: 'MDM + signing-cert join' },
  'ben-travel-cookie-hop': { category: 'Identity Security', rule: 'IAM-TRAVEL-DEVICE-CONTINUITY', zone: 'Identity plane', role: 'SSO gateway', confidence: 'Low', device: 'IdP session-mint + travel register join' },
  'fp-seo-marketing-toolsite': { category: 'Web Security', rule: 'WAF-ORG-DOMAIN-EXEMPT-CHECK', zone: 'DMZ — marketing', role: 'Marketing property', confidence: 'Low', device: 'WAF + whois + campaign calendar join' },
}

mergeKeyMeta(BATCH602_META)
EMAIL_V79_KEYS.add('mail-llm-thread-hijack')

// level-fit registration — band-consistent (same contract as v215):
// L1 band → L1, L2 → L2, L3_BASIC/L3_DEEP → L3.
const BAND_TO_LEVELS: Record<string, ['L1'] | ['L2'] | ['L3']> = {
  L1: ['L1'], L2: ['L2'], L3_BASIC: ['L3'], L3_DEEP: ['L3'],
}
for (const t of BATCH602_TEMPLATES) {
  const levels = BAND_TO_LEVELS[t.tierBand ?? 'L2']
  registerPatternFit(t.key, levels)
}

// v602 — two new multi-stage chains built from the wave (the 2025-2026
// "stolen-session economy" and the AI-lure → QUIC C2 chain). templates.ts
// appends these to CHAINS; the engine's boot self-check verifies every step.
export const BATCH602_CHAINS = [
  {
    key: 'lure-to-session-replay',
    label: 'SEO lure → extension heist → cookie replay → BEC replay',
    band: 'L2',
    steps: [
      { template: 'seo-poison-fake-tool', delaySec: [0, 0] },
      { template: 'edr-browser-ext-session-heist', delaySec: [3, 7] },
      { template: 'identity-cookie-replay-resiproxy', delaySec: [4, 9] },
      { template: 'mail-llm-thread-hijack', delaySec: [5, 10] },
    ],
  },
  {
    key: 'ai-lure-to-quic-c2',
    label: 'AI-answer lure → tamper write → QUIC C2',
    band: 'L3',
    steps: [
      { template: 'ai-answer-poison-download', delaySec: [0, 0] },
      { template: 'c2-quic-http3', delaySec: [4, 9] },
    ],
  },
]
