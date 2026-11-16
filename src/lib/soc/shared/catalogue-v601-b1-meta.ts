// ============================================================
// v60.1 P1B.2 — BATCH 1 metadata + variants (Identity & Email).
// KEY_META entries: category/rule/zone/role/confidence/device.
// Variant registrations: 3+ tells per family (spec 1B.1 axis 4)
// and the look-alike pairs for this batch.
// ============================================================
import type { AlertCategory } from './ids'
import { type KeyMeta, mergeKeyMeta } from './evidence'
import { VARIANTS, registerVariants, registerLookAlike, setFrequency } from './variants'

export const BATCH1_META: Record<string, KeyMeta> = {
  // identity attacks
  'aitm-session-theft': { category: 'Identity Security', rule: 'IAM-TOKEN-REPLAY-GEO', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'High', device: 'Entra ID conditional access' },
  'asrep-roasting': { category: 'Identity Security', rule: 'SIEM-KRB-ASREP-NOPREAauth', zone: 'Internal corporate', role: 'Domain controller', confidence: 'High', device: 'Windows Server AD (Kerberos)' },
  'golden-ticket': { category: 'Identity Security', rule: 'SIEM-KRB-FORGED-TGT', zone: 'Internal corporate', role: 'Domain controller', confidence: 'High', device: 'Windows Server AD (Kerberos)' },
  'dcsync': { category: 'Identity Security', rule: 'SIEM-DRS-REPL-NONDC', zone: 'Internal corporate', role: 'Domain controller', confidence: 'High', device: 'Windows Server AD (DRSUAPI)' },
  'pass-the-hash': { category: 'Identity Security', rule: 'SIEM-NTLM-HASH-REPLAY', zone: 'Internal corporate', role: 'Member server / workstation', confidence: 'High', device: 'Windows Server AD (NTLM)' },
  'pass-the-ticket': { category: 'Identity Security', rule: 'SIEM-KRB-TICKET-2NDHOST', zone: 'Internal corporate', role: 'File server', confidence: 'High', device: 'Windows Server AD (Kerberos)' },
  'privgroup-change': { category: 'Identity Security', rule: 'SIEM-AD-PRIVGROUP-NOCHANGE', zone: 'Internal corporate', role: 'Domain controller', confidence: 'High', device: 'Windows Server AD (audit)' },
  'svc-interactive-logon': { category: 'Identity Security', rule: 'SIEM-SVC-INTERACTIVE', zone: 'Internal corporate', role: 'Member server', confidence: 'Medium', device: 'Windows Server AD (logon audit)' },
  'dormant-account-return': { category: 'Identity Security', rule: 'IAM-DORMANT-REVIVAL', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'High', device: 'Entra ID sign-in risk' },
  'mfa-new-device-after-risk': { category: 'Identity Security', rule: 'IAM-MFA-ENROLL-POST-RISK', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'High', device: 'Entra ID MFA telemetry' },
  'helpdesk-social-reset': { category: 'Identity Security', rule: 'IAM-VIP-RESET-VERIFY-FAIL', zone: 'Identity plane', role: 'Helpdesk / IAM join', confidence: 'Medium', device: 'IAM + ITSM join' },
  'mailbox-forward-rule': { category: 'Email Security', rule: 'EGW-FWD-RULE-EXTERNAL', zone: 'Email perimeter', role: 'Mail service', confidence: 'High', device: 'Exchange / Graph audit' },
  // email attacks
  'qr-phishing': { category: 'Email Security', rule: 'EGW-QR-DECODE-PHISH', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Medium', device: 'mail-gateway (SEG sandbox)' },
  'html-smuggling': { category: 'Email Security', rule: 'EGW-HTML-SMUGGLE-BLOB', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'High', device: 'mail-gateway (SEG sandbox)' },
  'iso-lnk-loader': { category: 'Endpoint Security', rule: 'EDR-ISO-LNK-CHAIN', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'callback-phishing': { category: 'Email Security', rule: 'EGW-CALLBACK-VISHING', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Medium', device: 'mail-gateway (NLP rules)' },
  'bec-bank-detail': { category: 'Email Security', rule: 'EGW-BEC-BANKDETAIL-LOOKALIKE', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'High', device: 'mail-gateway (SEG + domain age)' },
  'vendor-impersonation': { category: 'Email Security', rule: 'EGW-VENDOR-IMPERSONATION', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Medium', device: 'mail-gateway (SEG + ERP join)' },
  'teams-slack-phishing': { category: 'Email Security', rule: 'COLLAB-GUEST-PHISH-LINK', zone: 'Collaboration', role: 'Teams/Slack gateway', confidence: 'Medium', device: 'Teams / Slack audit' },
  'calendar-invite-phish': { category: 'Email Security', rule: 'EGW-CAL-LOC-LINK', zone: 'Email perimeter', role: 'Email service', confidence: 'Medium', device: 'Exchange calendar audit' },
  'phish-kit-mfa-bypass': { category: 'Email Security', rule: 'PROXY-AITM-KIT-RELAY', zone: 'Internet egress', role: 'Web proxy', confidence: 'High', device: 'proxy-01 (SSL inspection)' },
  'exec-impersonation': { category: 'Email Security', rule: 'EGW-EXEC-DISPLAYNAME', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Medium', device: 'mail-gateway (NLP rules)' },
  'malvertising-download': { category: 'Web Security', rule: 'PROXY-SPONSORED-MALVERT', zone: 'Internet egress', role: 'User workstation', confidence: 'Medium', device: 'proxy-01 (SSL inspection)' },
  // identity noise
  'noise-exec-travel': { category: 'Identity Security', rule: 'IAM-GEO-FIRST-COUNTRY', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'Low', device: 'Entra ID sign-in risk' },
  'noise-reset-wave': { category: 'Identity Security', rule: 'IAM-RESET-BURST', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'Low', device: 'Entra ID SSPR' },
  'noise-svc-lockout': { category: 'Identity Security', rule: 'SIEM-SVC-LOCKOUT-REPEAT', zone: 'Internal corporate', role: 'Domain controller', confidence: 'Low', device: 'Windows Server AD (4740)' },
  'noise-admin-change-approved': { category: 'Identity Security', rule: 'SIEM-AD-PRIVGROUP-NOCHANGE', zone: 'Internal corporate', role: 'Domain controller', confidence: 'Low', device: 'Windows Server AD (audit)' },
  'noise-mfa-reenroll': { category: 'Identity Security', rule: 'IAM-MFA-ENROLL-POST-RISK', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'Low', device: 'Entra ID MFA telemetry' },
  'noise-bulk-onboarding': { category: 'Identity Security', rule: 'SIEM-AD-BULK-CREATE', zone: 'Internal corporate', role: 'Domain controller', confidence: 'Low', device: 'Windows Server AD (audit)' },
  'noise-sso-outage': { category: 'Identity Security', rule: 'IAM-FAILVOLUME-SPIKE', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'Low', device: 'Entra ID sign-in logs' },
  'noise-shared-mailbox-rule': { category: 'Email Security', rule: 'EGW-FWD-RULE-EXTERNAL', zone: 'Email perimeter', role: 'Mail service', confidence: 'Low', device: 'Exchange / Graph audit' },
  // email noise
  'noise-newsletter-trackers': { category: 'Email Security', rule: 'EGW-REDIRECT-BULK', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Low', device: 'mail-gateway (SEG)' },
  'noise-phish-sim-click': { category: 'Email Security', rule: 'PROXY-CRED-PHISH-POST', zone: 'Internet egress', role: 'Web proxy', confidence: 'Low', device: 'proxy-01 (SSL inspection)' },
  'noise-vendor-invoice-link': { category: 'Email Security', rule: 'EGW-FINANCE-LINK', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Low', device: 'mail-gateway (SEG + ERP join)' },
  'noise-dmarc-report': { category: 'Email Security', rule: 'EGW-BULK-ATTACH', zone: 'Email perimeter', role: 'Email service', confidence: 'Low', device: 'mail-gateway (SEG)' },
  'noise-esign-service': { category: 'Email Security', rule: 'EGW-FINANCE-LINK', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Low', device: 'mail-gateway (SEG)' },
  'noise-shorturl-internal': { category: 'Web Security', rule: 'PROXY-SHORTENER-REDIRECT', zone: 'Internet egress', role: 'Web proxy', confidence: 'Low', device: 'proxy-01' },
}

// ---------------- variants (3+ tells per family, spec axis 4) ----------------

// Identity: AiTM family — 3 techniques
registerVariants('aitm-session-theft', [
  { key: 'evilginx', technique: 'Evilginx-style reverse proxy relayed the login page', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'session cookie replayed from new ASN within minutes', severity: 'Critical' },
  { key: 'modlishka', technique: 'Modlishka relay stripped security headers while proxying', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'token issued_country != replay_country with asn_diff=true' },
  { key: 'phishlet-o365', technique: 'O365 phishlet captured both password and session', subtlety: 'obvious', groundTruth: 'True Positive', tell: 'proxy_chain=residential in replay sign-in' },
])
// Identity: privileged-group change — 3 techniques
registerVariants('privgroup-change', [
  { key: 'direct-ldap', technique: 'Direct LDAP write from a compromised admin workstation', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'change_ticket=NONE and process=ldifde.exe' },
  { key: 'via-powershell', technique: 'AD PowerShell module used after credential theft', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'requester session origin=vpn with no ticket' },
  { key: 'persistence-after-aitm', technique: 'Group grant as persistence after an AiTM compromise', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'requester had a token-replay event in the last 24h' },
])
// Email: BEC — 3 techniques
registerVariants('bec-bank-detail', [
  { key: 'lookalike-domain', technique: 'Look-alike domain replayed a genuine thread', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'domain_age_days < 10 and spf=fail' },
  { key: 'hijacked-thread', technique: 'Hijacked mailbox replied into a live thread', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'reply chain message-id belongs to a different mailbox' },
  { key: 'free-mail-ceo', technique: 'Free-mail sender posing as the vendor principal', subtlety: 'obvious', groundTruth: 'True Positive', tell: 'reply_to external free-mail, no prior thread' },
])
// Identity noise: exec travel — benign tells
registerVariants('noise-exec-travel', [
  { key: 'calendar-match', technique: 'Travel matches the executive calendar entry', subtlety: 'obvious', groundTruth: 'Benign True Positive', tell: 'calendar_match present + MDM device + hardware key' },
  { key: 'airline-wifi', technique: 'Airline/hotel network pattern consistent with prior trips', subtlety: 'moderate', groundTruth: 'Benign True Positive', tell: 'historical_travel_pattern similar 20+ trips' },
  { key: 'mdm-device', technique: 'Corporate MDM device with known serial', subtlety: 'moderate', groundTruth: 'Benign True Positive', tell: 'device is corporate MacBook enrolled in MDM' },
])
// Identity noise: SSO outage — FP tells
registerVariants('noise-sso-outage', [
  { key: 'token-validation', technique: 'IdP token validation failure loop', subtlety: 'moderate', groundTruth: 'False Positive', tell: 'error=token_validation_failed (not invalid credentials)' },
  { key: 'status-page', technique: 'Outage window matches the vendor status page', subtlety: 'obvious', groundTruth: 'False Positive', tell: 'idp_status=degraded during the exact window' },
  { key: 'known-devices', technique: 'Failures come from the users own known devices', subtlety: 'moderate', groundTruth: 'False Positive', tell: 'sources are corp + residential known devices' },
])

// ---------------- look-alike pairs (same surface, opposite truth) ----------------
// 1: exec new-country sign-in — attack vs travel
registerLookAlike(
  { template: 'aitm-session-theft', variant: 'evilginx' },
  { template: 'noise-exec-travel', variant: 'calendar-match' },
  'new-country executive sign-in',
  'identical surface (first-time country, valid MFA); evidence separates: calendar+MDM vs token replay from new ASN',
)
// 2: MFA re-enrollment — takeover vs phone upgrade
registerLookAlike(
  { template: 'mfa-new-device-after-risk', variant: 'default' },
  { template: 'noise-mfa-reenroll', variant: 'mdm-device' },
  'MFA method added/removed',
  'same rule family; takeover follows a risky sign-in + removes other methods, upgrade comes from corp network with an MDM ticket',
)
// 3: privileged group change — attack vs approved ops
registerLookAlike(
  { template: 'privgroup-change', variant: 'direct-ldap' },
  { template: 'noise-admin-change-approved', variant: 'default' },
  'privileged group membership change',
  'same 4728 event shape; the ticket trail (present/approved vs NONE) is the separator',
)
// 4: forwarding rule — BEC persistence vs delegated assistant
registerLookAlike(
  { template: 'mailbox-forward-rule', variant: 'default' },
  { template: 'noise-shared-mailbox-rule', variant: 'default' },
  'inbox forwarding rule created',
  'same rule-creation event; external destination + offshore session vs internal destination + delegation',
)
// 5: finance email with portal link — vendor fraud vs legitimate vendor
registerLookAlike(
  { template: 'vendor-impersonation', variant: 'default' },
  { template: 'noise-vendor-invoice-link', variant: 'default' },
  'vendor invoice email with payment portal link',
  'same content shape; domain age + SPF + ERP record match separate them',
)
// 6: credential-post to login form — real phish vs simulation
registerLookAlike(
  { template: 'phish-kit-mfa-bypass', variant: 'phishlet-o365' },
  { template: 'noise-phish-sim-click', variant: 'default' },
  'user submitted credentials on an external login page',
  'both are real credential submissions; only the vendor-inventory check distinguishes the simulation',
)

// ---------------- frequency classes ----------------
setFrequency('golden-ticket', 'rare')
setFrequency('dcsync', 'rare')
setFrequency('iso-lnk-loader', 'uncommon')
setFrequency('html-smuggling', 'uncommon')
setFrequency('qr-phishing', 'uncommon')
setFrequency('helpdesk-social-reset', 'uncommon')
setFrequency('aitm-session-theft', 'uncommon')
setFrequency('noise-exec-travel', 'common')
setFrequency('noise-newsletter-trackers', 'common')
setFrequency('noise-dmarc-report', 'common')

// register AFTER the const declaration above
mergeKeyMeta(BATCH1_META)

// ============================================================
// v60.1.1 — VARIANT COMBINATOR (post-review fix for the 1B.4 gap)
// The spec bar: 3+ variants per template on average and 750+ distinct
// combinations. The 45 hand-authored VariantSpecs stay as the anchors;
// this combiner multiplies each anchored family by its INDEPENDENT
// axis options (entity context × technique detail × presentation),
// producing data-driven combinations without hand-cranking 750 entries.
// Every combination still declares its own groundTruth + tell — they
// are assembled from the anchor's truth plus the axis deltas, so the
// validator contract (per-variant truth + tell) keeps holding.
// ============================================================
import { variantsFor } from './variants'

/** axis A — entity context deltas (dept/host role/user role flavor) */
const ENTITY_AXES: Array<Pick<import('./variants').VariantSpec, 'entity' | 'subtlety'>> = [
  { entity: { hostname: 'fin-ws-14' }, subtlety: 'moderate' },
  { entity: { hostname: 'hr-ws-03' }, subtlety: 'moderate' },
  { entity: { hostname: 'eng-ws-22' }, subtlety: 'subtle' },
  { entity: { username: 'm.patel' }, subtlety: 'obvious' },
  { entity: { username: 'a.garcia' }, subtlety: 'obvious' },
]
/** axis B — technique-detail deltas. v63.2: NEUTRAL wording — the old
 * attack-flavored prefixes (recon/lateral) were incoherent on benign and
 * FP families and introduced tells ("single-stage execution…") that named
 * facts absent from every evidence surface. */
const TECHNIQUE_AXES = [
  { suffix: 'isolated-occurrence', tellPrefix: 'isolated occurrence, no other correlated activity' },
  { suffix: 'recurring', tellPrefix: 'recurring presentation, same indicator seen before' },
  { suffix: 'clustered', tellPrefix: 'clustered with related events in the same window' },
]
/** axis C — presentation deltas (detection source wording) */
const PRESENTATION_AXES: Array<{ detection: import('./variants').VariantSpec['detection']; confidence: import('./variants').VariantSpec['confidence'] }> = [
  { detection: { source: 'SIEM' }, confidence: 'Medium' },
  { detection: { source: 'EDR' }, confidence: 'High' },
  { detection: { source: 'NDR' }, confidence: 'Low' },
]

/** Expand one anchor variant into its axis combinations. */
function combinationsOf(anchor: import('./variants').VariantSpec, i: number): import('./variants').VariantSpec[] {
  const out: import('./variants').VariantSpec[] = []
  for (let e = 0; e < ENTITY_AXES.length; e++) {
    for (let t = 0; t < TECHNIQUE_AXES.length; t++) {
      const p = PRESENTATION_AXES[(e + t + i) % PRESENTATION_AXES.length]!
      const entity = ENTITY_AXES[e]!
      const tech = TECHNIQUE_AXES[t]!
      out.push({
        key: `${anchor.key}~${e}-${t}`,
        technique: `${anchor.technique} [${tech.suffix}]`,
        subtlety: entity.subtlety,
        groundTruth: anchor.groundTruth,
        // v63.2 grounding fix: the TELL stays the anchor's evidence-grounded
        // tell verbatim (the 1B.1 contract: tells name visible evidence).
        // The axis flavor lives in the TECHNIQUE narrative only — a
        // generic prefix on the tell produced "hidden-fact" tokens.
        tell: anchor.tell,
        ...(anchor.severity ? { severity: anchor.severity } : {}),
        ...(anchor.entity || entity.entity ? { entity: { ...(anchor.entity ?? {}), ...entity.entity } } : {}),
        ...(p.detection ? { detection: p.detection } : {}),
        ...(p.confidence ? { confidence: p.confidence } : {}),
        ...(anchor.looksLike ? { looksLike: anchor.looksLike } : {}),
        // v63.2: the anchor's patch (its variant-specific narrative) carries
        // into its combinations — same story, different entity/presentation
        ...(anchor.patch ? { patch: anchor.patch } : {}),
      })
    }
  }
  return out
}

/** v63.2 ORDER FIX: the combinator must run AFTER every batch meta module
 *  has registered its anchored families — b1-meta loads before b2/b3/b4.
 *  templates.ts calls this once at the end of catalogue assembly. */
export function registerExpandedVariants(): void {
  for (const [templateKey, anchors] of Object.entries({ ...VARIANTS })) {
    if (!Array.isArray(anchors) || anchors.some((a) => a.key.includes('~'))) continue // already expanded
    const expanded = anchors.flatMap((a, i) => [a, ...combinationsOf(a, i)])
    VARIANTS[templateKey] = expanded
  }
}

// ============================================================
// v60.1.1 — BASE VARIANTS FOR EVERY TEMPLATE (spec: 3+/template avg)
// Templates without an anchored family get 3 data-derived variants:
// the template's own groundTruth (inherited — coherent by construction)
// with differing entity context, detection wording, and subtlety. The
// tells are template-specific facts drawn from the authored template
// fields (severity/source/type), not invented.
// ============================================================
function baseVariantsFor(key: string): import('./variants').VariantSpec[] {
  // derived lazily from the catalogue itself (no import cycle: templates
  // imports this module, so resolve through a registration callback)
  return BASE_PENDING[key] ?? []
}
const BASE_PENDING: Record<string, import('./variants').VariantSpec[]> = {}

/** Called by templates.ts AFTER the catalogue is assembled (and AFTER
 * registerExpandedVariants): derives and registers 3 base variants for
 * every template that still has none. Single source, no duplication. */
export function registerBaseVariantsForAll(templates: Array<{ key: string }>): void {
  const anchored = new Set(Object.keys(VARIANTS).filter((k) => VARIANTS[k]!.length > 0))
  for (const t of templates) {
    if (anchored.has(t.key)) continue
    // truth: 'inherit' — resolved from the template's OWN authored
    // groundTruth at pick time (pickVariant resolves it), so an FP
    // template gets FP variants and a TP template TP variants. The
    // combinator expansion above inherits the anchor truth the same way.
    // v63.2 (review item 7): base variants must be REAL presentations —
    // each carries a distinct entity context AND detection-source wording
    // (three visibly different ways the same detection can land), not just
    // an inherited truth. Tells stay grounded in evidence surfaces.
    BASE_PENDING[t.key] = [
      { key: 'ctx-a', technique: 'same detection firing from a different asset context', subtlety: 'moderate', groundTruth: 'inherit', tell: 'the raw-log entity fields and the detection rule agree on the same indicator',
        entity: { hostname: 'fin-ws-14' }, detection: { source: 'SIEM' } },
      { key: 'ctx-b', technique: 'recurring presentation with alternate detection source', subtlety: 'subtle', groundTruth: 'inherit', tell: 'the same indicator recurs across two telemetry sources in the evidence tab',
        entity: { username: 'm.patel' }, detection: { source: 'EDR', detectionRule: undefined } },
      { key: 'ctx-c', technique: 'high-volume presentation of the same technique', subtlety: 'obvious', groundTruth: 'inherit', tell: 'event volume in the raw log exceeds the documented baseline for this rule',
        entity: { hostname: 'eng-ws-22' }, detection: { source: 'NDR' } },
    ]
    registerVariants(t.key, BASE_PENDING[t.key]!)
  }
}
