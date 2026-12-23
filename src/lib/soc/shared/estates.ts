// ============================================================
// v215 BATCH 1 (A3) — COMPANY ESTATES.
//
// Six realistic company estates + all_rotating (the default lane):
// every alert is generated against ONE estate's asset pools,
// product labels, business rhythm and benign-lookalike noise, so
// "day-to-day weighting per estate" is a property of the data, not
// a UI filter. The profiles are SERVER-side shared modules:
//  • the serverless feed + the local engine derive the queue from
//    them (deterministic, SOC_SESSION_SEED-pinned);
//  • the Triage detail header surfaces estate / asset role / zone;
//  • EstateWeightProfile multipliers (0.4x–2.5x) bias template
//    selection per estate so an estate's queue actually differs.
//
// Dependency-free (no imports): engine + platform + tests share it.
// Patterns only: fictional companies, RFC 5737/8 documentation
// ranges, fictional domains — no real victim or IOC data.
// ============================================================

/** The six concrete estates; all_rotating rotates across them. */
export type EstateKey = 'bfsi' | 'bigtech' | 'startup' | 'scaleup' | 'mnc' | 'legacy_ot'
/** Estate selector value including the rotating default. */
export type EstateMode = EstateKey | 'all_rotating'

export interface EstateWeightProfile {
  /** category → multiplier (applied to the template's base weight) */
  category: Partial<Record<string, number>>
  /** alert type → multiplier (finest grain, wins over category) */
  type: Record<string, number>
}

export interface EstateProfile {
  key: EstateKey
  label: string
  /** one-line business context — rides the Triage header */
  blurb: string
  /** corp domain (fictional) */
  domain: string
  /** workstation/member host pool (fictional, estate-flavoured) */
  hosts: string[]
  /** human user pool */
  users: string[]
  /** service / automation principals */
  serviceAccounts: string[]
  /** crown-jewel assets for the estate */
  criticalAssets: string[]
  /** app / API names the estate actually runs */
  apps: string[]
  /** network zones the estate uses */
  zones: string[]
  /** attacker infrastructure pool (external ASN + geo pairs) */
  attackerInfra: Array<{ asn: string; geo: string }>
  /** 30-day-normal one-liners the packet baseline quotes */
  normal: string[]
  /** benign lookalike context the guides + BTP templates reference */
  benignNoise: string[]
  /** template weight multipliers */
  weights: EstateWeightProfile
}

const W = (category: Record<string, number>, type: Record<string, number>): EstateWeightProfile => ({ category, type })

export const ESTATES: Record<EstateKey, EstateProfile> = {
  bfsi: {
    key: 'bfsi',
    label: 'BFSI — retail bank core + fintech arm',
    blurb: 'Retail banking: core-banking/payment engines, SWIFT, teller network, regulatory reporting.',
    domain: 'kolarbank.example',
    hosts: ['teller-wks-01', 'teller-wks-14', 'branch-mgr-wks', 'core-app-01', 'core-app-02', 'pay-switch-01', 'swift-gw-01', 'fraud-mon-01', 'nbfc-portal-01', 'recon-batch-01', 'finops-wks-07', 'risk-wks-03'],
    users: ['a.rao', 's.iyer', 'm.fernandes', 'k.menon', 'r.das', 'p.bhatt', 'teller.sup', 'fraud.analyst1', 'recon.bot', 'nbfc.ops1'],
    serviceAccounts: ['svc_coreswitch', 'svc_reconbatch', 'svc_regreport', 'svc_pennydrop', 'svc_neftbatch'],
    criticalAssets: ['pay-switch-01 (payment switch, Tier-0)', 'core-app-01 (core banking DB app, Tier-0)', 'swift-gw-01 (SWIFT gateway, Tier-0)', 'fraud-mon-01 (fraud monitor, Tier-1)'],
    apps: ['IMPS/NEFT payout API', 'loan-origination API', 'statement-download API', 'beneficiary-management API', 'UPI collect endpoint', 'card-not-present gateway', ' penny-drop verification service'],
    zones: ['Branch LAN', 'Core banking (restricted)', 'DMZ — payment gateway', 'Regulatory reporting VLAN', 'Datacentre payment zone'],
    attackerInfra: [
      { asn: 'AS20473 Choopa/Vultr', geo: 'Amsterdam, NL' },
      { asn: 'AS14061 DigitalOcean', geo: 'Frankfurt, DE' },
      { asn: 'AS45899 VNPT', geo: 'Hanoi, VN' },
      { asn: 'AS49505 Selectel', geo: 'Moscow, RU' },
    ],
    normal: [
      'payout API idle overnight (23:30–06:00 IST), EOD settlement burst 18:15–19:00',
      'treasury/regulatory exports on business days 19:00–21:00, signed by svc_regreport',
      'reconciliation batch svc_reconbatch sweeps 01:00–03:00, no manual payouts',
      'teller logins only during branch hours (09:30–15:30 IST), geo = branch city',
    ],
    benignNoise: [
      'EOD settlement batch from pay-switch (approved window 18:00–19:30, CR on file)',
      'authorised quarterly VAPT scan from the bank-approved vendor range',
      'treasury regulatory export to the RBI reporting SFTP endpoint',
      'reconciliation batch re-run after a failed settlement window',
    ],
    weights: W(
      { 'Data Security': 1.8, 'Application & API Security': 2.2, 'AI Security': 0.7, 'Network Security': 0.8, 'Endpoint Security': 0.7, 'Detection & Hunting': 1.2, 'Identity Security': 1.0, 'Email Security': 1.1, 'Cloud Security': 0.8, 'Web Security': 1.2, 'Insider Threat': 1.1, 'Vulnerability': 0.6, Persistence: 0.9, 'Financial Fraud': 2.5 },
      { 'Payout API Velocity': 2.5, 'BOLA / IDOR': 2.2, 'Payment Fraud': 2.5, 'SWIFT Anomaly': 2.0, 'Insider Threat': 1.2, 'Ransomware': 0.8 },
    ),
  },
  bigtech: {
    key: 'bigtech',
    label: 'BigTech — product/AI platform',
    blurb: 'Global product + AI platform org: K8s fleets, LLM gateway, huge CI/CD, purple-team canaries.',
    domain: 'orbstack.example',
    hosts: ['eng-laptop-114', 'eng-laptop-205', 'ml-gpu-node-03', 'ml-gpu-node-11', 'k8s-node-a7', 'k8s-node-b2', 'build-runner-42', 'llm-gateway-01', 'tenant-api-07', 'sre-wks-19', 'data-notebook-05', 'copilot-relay-01'],
    users: ['y.chen', 'd.okafor', 'l.novak', 'j.park', 's.raman', 'ml.ops1', 'sre.oncall', 'plat.eng9', 'sec.canary', 'a.gustafsson'],
    serviceAccounts: ['svc_llmgateway', 'svc_ci_deploy', 'svc_observability', 'svc_mcp_runner', 'svc_featureflag'],
    criticalAssets: ['llm-gateway-01 (AI gateway, Tier-0)', 'tenant-api-07 (multi-tenant API tier, Tier-0)', 'k8s-node-a7 (control-plane node, Tier-0)', 'build-runner-42 (CI/CD, Tier-1)'],
    apps: ['internal LLM copilot', 'MCP tool gateway', 'GraphQL product API', 'webhook relay', 'K8s audit pipeline', 'feature-flag service', 'tenant billing API'],
    zones: ['Corporate', 'Production VPC', 'CI/CD VLAN', 'AI gateway subnet', 'Management plane'],
    attackerInfra: [
      { asn: 'AS9009 M247', geo: 'Bucharest, RO' },
      { asn: 'AS16276 OVH', geo: 'Gravelines, FR' },
      { asn: 'AS24940 Hetzner', geo: 'Falkenstein, DE' },
      { asn: 'AS14061 DigitalOcean', geo: 'Santa Clara, US' },
    ],
    normal: [
      'LLM gateway 40–60k tokens/min weekday peak, on-call prompt baselines per team',
      'Terraform/IaC applies by svc_ci_deploy 10–40/day, all merge-tagged',
      'SRE chaos drills Wednesdays 14:00–16:00, canary detections PURPLE-tagged',
      'K8s audit noise: node drains + rollouts, 200–500 audit events/day',
    ],
    benignNoise: [
      'approved enterprise AI copilot usage (policy-listed prompts, no customer data)',
      'purple-team canary detections with the canary tag in the rule metadata',
      'SRE Terraform apply bursts from CI on merge',
      'load/chaos test traffic against staging tenancy',
    ],
    weights: W(
      { 'AI Security': 2.5, 'Application & API Security': 2.0, 'Cloud Security': 1.8, 'Identity Security': 1.0, 'Network Security': 0.6, 'Email Security': 0.5, 'Data Security': 1.2, 'Detection & Hunting': 1.2, 'Endpoint Security': 0.8, 'Web Security': 1.0, 'Insider Threat': 0.7, 'Vulnerability': 0.8, Persistence: 0.9 },
      { 'Prompt Injection': 2.5, 'AI Exfiltration': 2.5, 'BOLA / IDOR': 2.0, 'Container Escape': 2.2, 'GraphQL Abuse': 1.8 },
    ),
  },
  startup: {
    key: 'startup',
    label: 'Startup — SaaS/AI-native, 150 seats',
    blurb: 'Fast-moving SaaS: Workspace/M365, GitHub, AWS/GCP, staging on public endpoints, founders on the road.',
    domain: 'fleetbase.example',
    hosts: ['founder-mbp-01', 'founder-mbp-02', 'dev-mbp-11', 'dev-mbp-12', 'sales-wks-02', 'gcp-runner-01', 'staging-api-01', 'prod-api-02', 'notion-edge-01', 'cs-wks-04'],
    users: ['navya', 'arjun', 'mei', 'tomasz', 'priya', 'founder1', 'ops.hana', 'cs.riya', 'dev.rohit', 'growth.kim'],
    serviceAccounts: ['svc_github_ci', 'svc_vercel_deploy', 'svc_slackbot', 'svc_billing', 'svc_gcs_backup'],
    criticalAssets: ['prod-api-02 (production API, Tier-1)', 'staging-api-01 (staging, internet-facing, Tier-2)', 'gcp-runner-01 (CI runner with deploy keys, Tier-1)'],
    apps: ['public SaaS web app', 'Stripe billing webhook', 'customer AI chatbot', 'GCS document bucket', 'M365 tenant', 'Slack workspace', 'public staging/admin API'],
    zones: ['Office/VLAN', 'AWS production', 'GCP project', 'Staging (public)', 'Remote/VPN'],
    attackerInfra: [
      { asn: 'AS20473 Choopa/Vultr', geo: 'Sao Paulo, BR' },
      { asn: 'AS28573 Claro', geo: 'Bogota, CO' },
      { asn: 'AS16276 OVH', geo: 'Roubaix, FR' },
      { asn: 'AS45899 VNPT', geo: 'Ho Chi Minh City, VN' },
    ],
    normal: [
      'impossible-travel flags on founders weekly (real travel: conferences + customer visits)',
      'CI runners 60–120 deploys/day, GitHub OIDC — no long-lived keys by policy',
      'Workspace OAuth consent: 4 approved SaaS apps, renew monthly',
      'staging endpoints probed by scanners daily (internet-facing by design)',
    ],
    benignNoise: [
      'founder impossible travel — real flights, OOO on calendar',
      'remote dev running terraform plan + AWS CLI from home IP',
      'CI runner burst from a parallel matrix build',
      'marketing bulk mail through the approved ESP',
    ],
    weights: W(
      { 'AI Security': 1.6, 'Application & API Security': 1.5, 'Cloud Security': 1.6, 'Identity Security': 1.3, 'Email Security': 1.2, 'Network Security': 0.7, 'Data Security': 1.0, 'Endpoint Security': 1.1, 'Web Security': 1.2, 'Insider Threat': 0.6, 'Vulnerability': 0.8, Persistence: 0.8, 'Detection & Hunting': 1.0 },
      { 'OAuth Abuse': 1.8, 'Secret Leak': 2.0, 'Impossible Travel': 1.8, 'ClickFix': 1.5 },
    ),
  },
  scaleup: {
    key: 'scaleup',
    label: 'Scale-up — fintech/SaaS, 1,500 seats',
    blurb: 'Mid-size fintech SaaS: Okta/Entra SSO, multi-tenant platform, partner APIs, analytics ETL fleets.',
    domain: 'northlane.example',
    hosts: ['hr-wks-22', 'fin-wks-09', 'partner-api-01', 'etl-node-04', 'etl-node-05', 'k8s-prod-11', 'k8s-prod-12', 'sso-gateway-01', 'dlp-edge-01', 'sales-wks-30', 'eng-wks-77', 'analyst-wks-08'],
    users: ['h.tanaka', 'r.gupta', 'c.moreau', 'a.silva', 'j.weiss', 'partner.ops1', 'etl.svc.human', 'fin.ops2', 'sales.ldr3', 'sec.analyst2'],
    serviceAccounts: ['svc_okta_sync', 'svc_partner_api', 'svc_etl_analytics', 'svc_m2m_billing', 'svc_dlp_index'],
    criticalAssets: ['sso-gateway-01 (Okta/Entra SSO, Tier-0)', 'partner-api-01 (partner integration tier, Tier-1)', 'k8s-prod-11 (multi-tenant platform, Tier-0)'],
    apps: ['Okta SSO + SCIM', 'partner settlement API', 'M2M billing tokens', 'analytics ETL pipeline', 'DLP index', 'customer portal', 'Slack + Entra ID'],
    zones: ['Corporate', 'Production K8s', 'Partner DMZ', 'Analytics VPC', 'Identity plane'],
    attackerInfra: [
      { asn: 'AS49505 Selectel', geo: 'Moscow, RU' },
      { asn: 'AS9009 M247', geo: 'Bratislava, SK' },
      { asn: 'AS20473 Choopa/Vultr', geo: 'Warsaw, PL' },
      { asn: 'AS14061 DigitalOcean', geo: 'London, GB' },
    ],
    normal: [
      'M2M token issuance 200–400/hr daytime, per-partner quotas on file',
      'partner API test bursts 08:00–09:00 daily from partner egress ranges',
      'ETL analytics fleet scales 07:30 and 19:30 (scheduled)',
      'Okta SSO logins geo = office cities + approved VPN ranges',
    ],
    benignNoise: [
      'onboarding burst: 30 new hires provisioned by SCIM (HR feed)',
      'partner API load test window agreed with the integration team',
      'ETL fleet scale-out (scheduled, autoscaling event on record)',
      'MFA push latency + retries during carrier incidents',
    ],
    weights: W(
      { 'Identity Security': 2.0, 'Application & API Security': 1.8, 'Cloud Security': 1.4, 'AI Security': 1.0, 'Data Security': 1.3, 'Email Security': 0.9, 'Network Security': 0.8, 'Endpoint Security': 0.9, 'Web Security': 1.0, 'Insider Threat': 0.8, 'Vulnerability': 0.9, Persistence: 1.0, 'Detection & Hunting': 1.1 },
      { 'SSO Abuse': 2.0, 'M2M Token Abuse': 2.0, 'Dependency Confusion': 1.8 },
    ),
  },
  mnc: {
    key: 'mnc',
    label: 'MNC — global enterprise IT, 40k seats',
    blurb: 'Global enterprise: hybrid AD/Entra, M365, VPN fleet, SCCM, helpdesk reset desk, Patch Tuesday rhythm.',
    domain: 'vantagecorp.example',
    hosts: ['hq-wks-3341', 'hq-wks-5102', 'dc-eu-01', 'dc-eu-02', 'entra-sync-01', 'vpn-eu-01', 'sccm-eu-01', 'branch-wks-88', 'branch-wks-89', 'exec-wks-07', 'helpdesk-wks-01', 'file-eu-03'],
    users: ['m.kowalski', 'a.dubois', 's.nair', 'l.rossi', 'k.vogel', 'helpdesk.t3', 'exec.asst1', 'field.sales9', 'plant.ops2', 'region.it4'],
    serviceAccounts: ['svc_sccm_push', 'svc_intune_ps', 'svc_ad_sync', 'svc_backup', 'svc_patching'],
    criticalAssets: ['dc-eu-01 (domain controller, Tier-0)', 'entra-sync-01 (AD→Entra sync, Tier-0)', 'file-eu-03 (file services, Tier-1)', 'sccm-eu-01 (endpoint management, Tier-0)'],
    apps: ['M365 tenant', 'Outlook/Teams', 'SCCM/Intune', 'hybrid AD + Entra ID', 'GlobalProtect VPN', 'Splunk ES', 'SAP (restricted zone)'],
    zones: ['HQ corporate', 'Branch office', 'DMZ/VPN', 'Identity plane', 'Plant floor (OT bridge)', 'Management VLAN'],
    attackerInfra: [
      { asn: 'AS28573 Claro', geo: 'Lagos, NG' },
      { asn: 'AS45899 VNPT', geo: 'Hanoi, VN' },
      { asn: 'AS20473 Choopa/Vultr', geo: 'Chicago, US' },
      { asn: 'AS14061 DigitalOcean', geo: 'Singapore, SG' },
    ],
    normal: [
      'Patch Tuesday: SCCM/Intune PowerShell storms 02:00–04:00 local, region waves',
      'VPN logins geo = regional offices; travel flagged ahead by the travel register',
      'AD→Entra sync events every 30 min from entra-sync-01',
      'M365 impossible-travel pairs common on long-haul flights (airborne Wi-Fi)',
    ],
    benignNoise: [
      'Patch Tuesday SCCM PowerShell remoting waves',
      'travel VPN logins listed in the travel register (Slack/Teams thread)',
      'helpdesk MFA reset for a verified VIP (recorded in the ITSM ticket)',
      'bulk onboarding after an acquisition (HR feed + Intune enrolment burst)',
    ],
    weights: W(
      { 'Email Security': 2.0, 'Identity Security': 1.8, 'Endpoint Security': 1.6, 'Network Security': 1.2, 'Data Security': 1.0, 'Cloud Security': 1.0, 'AI Security': 0.9, 'Application & API Security': 0.9, 'Web Security': 0.8, 'Insider Threat': 1.0, 'Vulnerability': 1.1, Persistence: 1.2, 'Detection & Hunting': 1.1 },
      { 'Phishing': 2.0, 'AiTM': 2.2, 'MFA Fatigue': 1.8, 'Kerberoasting': 1.5, 'Helpdesk Social Engineering': 1.8 },
    ),
  },
  legacy_ot: {
    key: 'legacy_ot',
    label: 'Legacy/OT — manufacturing + regional healthcare',
    blurb: 'Plant/OT estate: legacy Windows, SMBv1 shares, engineering workstations, vendor maintenance windows, ERP.',
    domain: 'vantagewerk.example',
    hosts: ['hmi-line-03', 'scada-srv-01', 'eng-wks-ot-02', 'hist-srv-01', 'erp-edge-01', 'ft-server-01', 'plant-wks-17', 'plant-wks-18', 'backup-srv-02', 'iot-gw-04', 'plc-vlan-jump-01', 'vendor-laptop-07'],
    users: ['g.schneider', 'h.meier', 'plant.tech1', 'ot.eng2', 'vendor.rep1', 'shift.sup3', 'biomed.tech1', 'clinic.adm2', 'maint.ops4', 'it.legacy1'],
    serviceAccounts: ['svc_backup', 'svc_ft_batch', 'svc_iot_poll', 'svc_scada_hist', 'svc_erp_sync'],
    criticalAssets: ['scada-srv-01 (SCADA server, Tier-0)', 'hmi-line-03 (HMI, Tier-0)', 'ft-server-01 (managed file transfer, Tier-1)', 'erp-edge-01 (ERP edge, Tier-1)'],
    apps: ['FTS/managed file transfer', 'SCADA historian', 'ERP (inbound)', 'badge/HR system', 'legacy file shares (SMBv1)', 'backup suite', 'medical device gateway'],
    zones: ['Plant floor (OT)', 'DMZ (vendor/FT)', 'Enterprise LAN', 'Historian VLAN', 'Clinic LAN'],
    attackerInfra: [
      { asn: 'AS49505 Selectel', geo: 'Moscow, RU' },
      { asn: 'AS28573 Claro', geo: 'Sao Paulo, BR' },
      { asn: 'AS9009 M247', geo: 'Kyiv, UA' },
      { asn: 'AS45899 VNPT', geo: 'Hanoi, VN' },
    ],
    normal: [
      'vendor maintenance windows Tue/Thu 10:00–12:00 (badge + ticketed)',
      'IoT/PLC polling 24/7 from iot-gw-04 (expected chatty traffic)',
      'backup agents sweep 22:00–02:00 from backup-srv-02',
      'shift handovers 06:00/14:00/22:00 — shared plant logins (policy exception on file)',
    ],
    benignNoise: [
      'IoT sensor polling flood (expected firmware heartbeat)',
      'backup agent sweep (scheduled)',
      'vendor rep laptop on the plant VLAN inside a ticketed window',
      'medical device telemetry bursts (regulated, do not touch without clinical sign-off)',
    ],
    weights: W(
      { 'Endpoint Security': 1.8, 'Network Security': 1.6, 'Vulnerability': 1.8, Persistence: 1.4, 'Email Security': 1.0, 'Identity Security': 1.0, 'Data Security': 1.2, 'Cloud Security': 0.4, 'AI Security': 0.4, 'Application & API Security': 0.5, 'Web Security': 0.6, 'Insider Threat': 0.9, 'Detection & Hunting': 1.1 },
      { 'Ransomware': 2.0, 'RDP Brute Force': 2.2, 'SMBv1 Exploit': 2.2, 'C2 Beacon': 1.6, 'OT Anomaly': 2.0 },
    ),
  },
}

/** Ordered estate list (deterministic rotation order). */
export const ESTATE_KEYS: EstateKey[] = ['bfsi', 'bigtech', 'startup', 'scaleup', 'mnc', 'legacy_ot']

export const ESTATE_MODES: EstateMode[] = [...ESTATE_KEYS, 'all_rotating']

/** Parse any UI/env string into a valid estate mode (default all_rotating). */
export function resolveEstateMode(raw: string | undefined | null): EstateMode {
  const k = (raw ?? '').trim().toLowerCase()
  return (ESTATE_MODES as string[]).includes(k) ? (k as EstateMode) : 'all_rotating'
}

/** The concrete profile for a pinned estate; null for all_rotating. */
export function estateProfileFor(mode: EstateMode): EstateProfile | null {
  return mode === 'all_rotating' ? null : ESTATES[mode]
}

/**
 * Deterministic estate rotation for all_rotating: one estate per slot
 * index — a slot's whole story (singles/bursts/campaign) lives in one
 * estate, and consecutive slots cycle through all six so a window
 * samples every estate. Pinning a mode freezes it.
 */
export function estateForSlot(mode: EstateMode, slotIndex: number): EstateKey {
  if (mode !== 'all_rotating') return mode
  return ESTATE_KEYS[Math.abs(slotIndex) % ESTATE_KEYS.length]
}

/**
 * Template weight multiplier for an estate: type grain wins over
 * category grain; unknown categories multiply by 1 (available
 * everywhere). Clamped to the 0.4–2.5 band by construction of the
 * profiles; still clamped defensively here.
 */
export function estateWeightFor(estate: EstateKey | null, category: string | undefined, type: string): number {
  if (!estate) return 1
  const p = ESTATES[estate]
  const t = p.weights.type[type]
  if (typeof t === 'number') return Math.max(0.4, Math.min(2.5, t))
  if (category) {
    const c = p.weights.category[category]
    if (typeof c === 'number') return Math.max(0.4, Math.min(2.5, c))
  }
  return 1
}

/** Deterministic pick from any array via an explicit rng draw. */
export function estatePick<T>(pool: readonly T[], r: number): T {
  return pool[Math.min(pool.length - 1, Math.floor(Math.abs(r) * pool.length))] as T
}
