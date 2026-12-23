// ============================================================
// v215 BATCH 1 (A5) — KEY_META + level-fit registration for the
// 66 new finance/AppSec+AI/endpoint templates. Mirrors the v601
// bank meta modules: metadata (category/rule/zone/role/confidence/
// device) merged into the shared registry, level-fit entries
// registered so every new key carries an explicit L1/L2/L3 mapping
// (band-consistent), and the one email-source template joins the
// v79 mailbox-evidence registry.
// ============================================================
import { type KeyMeta, mergeKeyMeta, EMAIL_V79_KEYS } from './evidence'
import { registerPatternFit } from './level-fit'
import { BATCH215_FINANCE_TEMPLATES } from './catalogue-v215-finance'
import { BATCH215_APPSEC_TEMPLATES } from './catalogue-v215-appsec-ai'
import { BATCH215_ENDPOINT_TEMPLATES } from './catalogue-v215-endpoint'

export const BATCH215_META: Record<string, KeyMeta> = {
  // ---------------- FINANCE / BFSI ----------------
  'payout-api-velocity-nocturne': { category: 'Application & API Security', rule: 'API-PAYOUT-VELOCITY-NIGHT', zone: 'DMZ — payment gateway', role: 'Payment switch', confidence: 'High', device: 'API gateway + fraud monitor' },
  'penny-drop-weekend': { category: 'Application & API Security', rule: 'CORE-PENNYDROP-OFFSCHEDULE', zone: 'Core banking (restricted)', role: 'Payment verification service', confidence: 'High', device: 'Payment switch audit' },
  'bola-statement-api': { category: 'Application & API Security', rule: 'API-BOLA-OWNER-MISMATCH', zone: 'DMZ — customer API', role: 'Statement API', confidence: 'High', device: 'API gateway authz logs' },
  'duplicate-refund-race': { category: 'Application & API Security', rule: 'CORE-REFUND-IDEMPOTENCY', zone: 'Core banking (restricted)', role: 'Refund rail', confidence: 'High', device: 'Reconciler + core-pay audit' },
  'limit-structuring-ach': { category: 'Data Security', rule: 'CORE-ACH-STRUCTURING', zone: 'Core banking (restricted)', role: 'ACH rail', confidence: 'Medium', device: 'Transaction monitoring' },
  'carding-cnp-testing': { category: 'Application & API Security', rule: 'CNP-CARD-TESTING-BURST', zone: 'DMZ — card gateway', role: 'Card-not-present gateway', confidence: 'High', device: 'Card gateway + fraud rules' },
  'partner-bank-token-leak': { category: 'Application & API Security', rule: 'API-PARTNER-TOKEN-EGRESS', zone: 'DMZ — payment gateway', role: 'Partner integration lane', confidence: 'High', device: 'API gateway + partner registry' },
  'swift-priv-query': { category: 'Data Security', rule: 'CORE-SWIFT-PRIV-QUERY', zone: 'Core banking (restricted)', role: 'Core DB / SWIFT lane', confidence: 'High', device: 'Core-DB audit (four-eyes)' },
  'sim-swap-ato-beneficiary': { category: 'Identity Security', rule: 'SIEM-SIMSWAP-ATO-CHAIN', zone: 'Identity plane', role: 'Mobile banking identity', confidence: 'High', device: 'SMS gateway + IdP + core-pay join' },
  'whitelisted-payout-fraud': { category: 'Application & API Security', rule: 'CORE-WHITELIST-PAYOUT-NOREF', zone: 'Core banking (restricted)', role: 'Payment switch', confidence: 'High', device: 'Settlement reconciler' },
  'exposed-edge-citrix': { category: 'Web Security', rule: 'WAF-EDGE-PREAUTH-REACHABLE', zone: 'DMZ — edge fleet', role: 'VPN/remote-access appliance', confidence: 'High', device: 'WAF + appliance advisory check' },
  'bec-vendor-bank-detail': { category: 'Email Security', rule: 'EGW-BEC-VENDOR-BANKDETAIL', zone: 'Email perimeter', role: 'Mail gateway + finance ERP', confidence: 'High', device: 'SEG domain-age + vendor master join' },
  'ben-eod-settlement-cr': { category: 'Data Security', rule: 'CORE-EOD-SETTLEMENT', zone: 'Core banking (restricted)', role: 'Settlement batch', confidence: 'Medium', device: 'Reconciler + settlement file' },
  'ben-vapt-bola-whitelisted': { category: 'Web Security', rule: 'WAF-VAPT-VENDOR-APPROVED', zone: 'DMZ — customer API', role: 'VAPT vendor range', confidence: 'Low', device: 'WAF allowlist + engagement letter' },
  'ben-treasury-regexport': { category: 'Data Security', rule: 'DLP-REG-EXPORT-ALLOWED', zone: 'Regulatory reporting VLAN', role: 'Treasury export service', confidence: 'Low', device: 'DLP allow rules + filing calendar' },
  'ben-teller-bulk-pii-cr': { category: 'Data Security', rule: 'DLP-BULK-STATEMENT-AUDIT', zone: 'Branch LAN', role: 'Teller workstation', confidence: 'Low', device: 'DLP + core-DB audit' },
  'ben-recon-batch-rerun': { category: 'Data Security', rule: 'CORE-RECON-RERUN', zone: 'Core banking (restricted)', role: 'Reconciliation service', confidence: 'Low', device: 'Recon service policy trail' },

  // ---------------- APPSEC / API ----------------
  'jwt-alg-none-forgery': { category: 'Application & API Security', rule: 'API-JWT-ALG-NONE', zone: 'Production VPC', role: 'Tenant API', confidence: 'High', device: 'API gateway JWT validation' },
  'jwt-replay-cross-tenant': { category: 'Application & API Security', rule: 'API-JWT-AUD-MISMATCH', zone: 'Production VPC', role: 'Tenant API', confidence: 'High', device: 'API gateway + tenant directory join' },
  'ssrf-metadata-169': { category: 'Application & API Security', rule: 'RASP-SSRF-METADATA', zone: 'Production VPC', role: 'Image-import service', confidence: 'High', device: 'RASP http hook' },
  'graphql-batching-scrape': { category: 'Application & API Security', rule: 'API-GRAPHQL-ALIAS-STORM', zone: 'Production VPC', role: 'GraphQL endpoint', confidence: 'Medium', device: 'Gateway query analysis' },
  'graphql-introspection-prod': { category: 'Application & API Security', rule: 'API-GRAPHQL-INTROSPECTION', zone: 'Production VPC', role: 'GraphQL endpoint', confidence: 'Medium', device: 'Gateway operation audit' },
  'api-pan-token-leak': { category: 'Data Security', rule: 'RASP-ERROR-ECHO-PAN', zone: 'Production VPC', role: 'Payments API', confidence: 'High', device: 'RASP response inspection' },
  'credential-stuffing-captcha': { category: 'Identity Security', rule: 'IAM-CREDS-STUFF-CAPTCHA', zone: 'Identity plane', role: 'Login rail', confidence: 'High', device: 'IdP + gateway + CAPTCHA telemetry' },
  'webhook-sig-bypass': { category: 'Application & API Security', rule: 'RASP-WEBHOOK-REPLAY', zone: 'Production VPC', role: 'Billing webhook', confidence: 'High', device: 'Webhook verifier + ledger' },
  'deserialization-gadget': { category: 'Application & API Security', rule: 'RASP-DESER-GADGET', zone: 'Production VPC', role: 'Report-import service', confidence: 'High', device: 'RASP deserializer hook + EDR' },
  'swagger-admin-exposed': { category: 'Web Security', rule: 'RASP-SWAGGER-ADMIN-PUBLIC', zone: 'Staging (public)', role: 'Admin API', confidence: 'Medium', device: 'Docs bundle + gateway audit' },
  'app-password-bypass': { category: 'Identity Security', rule: 'IAM-APP-PASSWORD-LEGACY', zone: 'Identity plane', role: 'Legacy mail lane', confidence: 'High', device: 'IdP policy + mailbox audit' },
  'ben-terraform-iam-deploy': { category: 'Cloud Security', rule: 'CLOUD-IAC-DEPLOY-CI', zone: 'CI/CD VLAN', role: 'Deploy pipeline', confidence: 'Low', device: 'CloudTrail plan-join' },
  'ben-partner-api-burst': { category: 'Application & API Security', rule: 'API-PARTNER-UAT-WINDOW', zone: 'Partner DMZ', role: 'Partner integration', confidence: 'Low', device: 'Partner registry + gateway' },

  // ---------------- AI / AGENTIC ----------------
  'direct-prompt-injection': { category: 'AI Security', rule: 'AIGW-DIRECT-INJECTION', zone: 'AI gateway subnet', role: 'Customer AI assistant', confidence: 'Medium', device: 'AI gateway prompt guard' },
  'indirect-injection-ticket': { category: 'AI Security', rule: 'AIGW-INDIRECT-INJECTION-TOOL', zone: 'AI gateway subnet', role: 'Support triage agent', confidence: 'High', device: 'OTel GenAI spans + guard' },
  'ai-exfil-coding-agent': { category: 'AI Security', rule: 'AIGW-AGENT-EXFIL', zone: 'AI gateway subnet', role: 'Enterprise coding agent', confidence: 'High', device: 'OTel GenAI spans + proxy' },
  'impair-ai-soc-tool': { category: 'AI Security', rule: 'AIGW-DEFENSE-IMPAIR-ATTEMPT', zone: 'AI gateway subnet', role: 'AI SOC assistant', confidence: 'Medium', device: 'AI gateway guard (defense-impairment policy)' },
  'ai-result-poisoning-mcp': { category: 'AI Security', rule: 'AIGW-MCP-RESULT-POISON', zone: 'AI gateway subnet', role: 'MCP tool registry', confidence: 'High', device: 'MCP registry audit + span content scan' },
  'shadow-ai-dlp': { category: 'Data Security', rule: 'DLP-SHADOW-AI-ENDPOINT', zone: 'Corporate', role: 'DLP engine', confidence: 'High', device: 'DLP AI-endpoint policy + proxy' },
  'leaked-llm-key-quota': { category: 'Cloud Security', rule: 'AIGW-KEY-QUOTA-SPIKE', zone: 'AI gateway subnet', role: 'LLM API keys', confidence: 'High', device: 'AI gateway billing anomaly' },
  'runaway-mcp-loop': { category: 'AI Security', rule: 'AIGW-AGENT-LOOP-QUOTA', zone: 'AI gateway subnet', role: 'Autonomous workflow runner', confidence: 'Medium', device: 'AI gateway quota metrics' },
  'unauthorised-ai-tool-call': { category: 'AI Security', rule: 'AIGW-TOOL-BOUNDARY-CROSS', zone: 'AI gateway subnet', role: 'Assistant agent', confidence: 'Medium', device: 'AI gateway tool allowlist' },
  'ben-approved-ai-automation': { category: 'AI Security', rule: 'AIGW-POLICY-APPROVED-DIGEST', zone: 'AI gateway subnet', role: 'Enterprise copilot', confidence: 'Low', device: 'AI gateway policy engine' },
  'ben-ai-load-eval': { category: 'AI Security', rule: 'AIGW-CAPACITY-EVAL', zone: 'AI gateway subnet', role: 'Model eval cluster', confidence: 'Low', device: 'AI gateway usage metrics' },
  'ben-redteam-llm-eval': { category: 'AI Security', rule: 'AIGW-PURPLE-LLM-EVAL', zone: 'AI gateway subnet', role: 'Guardrail eval runner', confidence: 'Medium', device: 'Eval suite tags + guard' },
  'ai-hallucinated-tool-fp': { category: 'AI Security', rule: 'AIGW-TOOL-NOT-FOUND', zone: 'AI gateway subnet', role: 'Assistant agent', confidence: 'Low', device: 'AI gateway registry check' },

  // ---------------- ENDPOINT / CLOUD / MNC / OT ----------------
  'clickfix-powershell': { category: 'Endpoint Security', rule: 'EDR-BROWSER-SHELL-PASTE', zone: 'Corporate', role: 'User workstation', confidence: 'High', device: 'EDR process lineage + proxy' },
  'clickfix-mshta': { category: 'Endpoint Security', rule: 'EDR-MSHTA-REMOTE-HTA', zone: 'Corporate', role: 'User workstation', confidence: 'High', device: 'EDR LOLBin watch' },
  'clickfix-macos-terminal': { category: 'Endpoint Security', rule: 'EDR-MACOS-TERMINAL-CURLSH', zone: 'Corporate', role: 'macOS laptop', confidence: 'High', device: 'macOS EDR + proxy' },
  'macos-keychain-stealer': { category: 'Endpoint Security', rule: 'EDR-KEYCHAIN-BROWSER-HARVEST', zone: 'Corporate', role: 'macOS laptop', confidence: 'High', device: 'EDR file-access telemetry' },
  'macos-unsigned-dmg-applescript': { category: 'Endpoint Security', rule: 'EDR-LAUNCHAGENT-APPLESCRIPT', zone: 'Corporate', role: 'macOS laptop', confidence: 'High', device: 'EDR persistence watch' },
  'gcp-sa-key-creation': { category: 'Cloud Security', rule: 'CLOUD-SA-KEY-MINT', zone: 'GCP project', role: 'Service accounts', confidence: 'High', device: 'CloudTrail audit' },
  'public-gcs-bucket-pii': { category: 'Cloud Security', rule: 'CSPM-BUCKET-PUBLIC-PII', zone: 'GCP project', role: 'Document storage', confidence: 'High', device: 'CSPM scan + storage logs' },
  'cloud-audit-disabled': { category: 'Cloud Security', rule: 'CLOUD-AUDIT-SINK-DELETED', zone: 'Management plane', role: 'Org audit pipeline', confidence: 'High', device: 'Sink canary + CloudTrail' },
  'iam-privilege-escalation': { category: 'Cloud Security', rule: 'CLOUD-SELF-GRANT-EDITOR', zone: 'GCP project', role: 'IAM bindings', confidence: 'High', device: 'CloudTrail IAM audit' },
  'ben-sccm-intune-powershell': { category: 'Endpoint Security', rule: 'EDR-SCCM-PATCH-WAVE', zone: 'Branch office', role: 'Fleet endpoint management', confidence: 'Low', device: 'SCCM client + EDR join' },
  'ben-chaos-drill-terminated': { category: 'Cloud Security', rule: 'CLOUD-CHAOS-DRILL-TAGGED', zone: 'Production VPC', role: 'Chaos runner', confidence: 'Low', device: 'Chaos tags + calendar' },
  'helpdesk-mfa-reset-social': { category: 'Identity Security', rule: 'IAM-HELPDESK-RESET-WEAKVERIFY', zone: 'Identity plane', role: 'VIP reset lane', confidence: 'High', device: 'ITSM + IdP enrollment join' },
  'smb1-exploit-entry': { category: 'Network Security', rule: 'IDS-SMBV1-EXPLOIT-SESSION', zone: 'Plant floor (OT)', role: 'Legacy file server', confidence: 'High', device: 'IDS + SMB session audit' },
  'erp-edge-exploit-attempt': { category: 'Web Security', rule: 'WAF-FT-EDGE-CVE-PROBE', zone: 'DMZ (vendor/FT)', role: 'File-transfer appliance', confidence: 'High', device: 'WAF + asset registry join' },
  'backup-tamper-precursor': { category: 'Endpoint Security', rule: 'EDR-BACKUP-RETENTION-TAMPER', zone: 'Enterprise LAN', role: 'Backup server', confidence: 'High', device: 'EDR + backup policy audit' },
  'ben-purple-team-canary': { category: 'Web Security', rule: 'IDS-PURPLE-CANARY-WAVE', zone: 'All zones', role: 'Exercise runner', confidence: 'Low', device: 'Canary tag + security calendar' },
  'ben-analytics-migration-s3': { category: 'Cloud Security', rule: 'CSPM-BULK-MIGRATION-CR', zone: 'Analytics VPC', role: 'ETL migration service', confidence: 'Low', device: 'Storage copy audit + CR' },
  'ben-travel-vpn-registered': { category: 'Identity Security', rule: 'IAM-TRAVEL-REGISTERED', zone: 'Identity plane', role: 'SSO gateway', confidence: 'Medium', device: 'IdP + travel register join' },
  'ben-helpdesk-reset-verified': { category: 'Identity Security', rule: 'IAM-RESET-FULLVERIFY', zone: 'Identity plane', role: 'Helpdesk reset lane', confidence: 'Low', device: 'ITSM ticket + callback log' },
  'ben-ot-vendor-window': { category: 'Network Security', rule: 'FW-OT-VENDOR-WINDOW', zone: 'Plant floor (OT)', role: 'SCADA segment', confidence: 'Medium', device: 'Badge + firewall + ticket join' },
  'ben-backup-sweep-night': { category: 'Data Security', rule: 'EDR-BACKUP-SWEEP-SCHEDULE', zone: 'Enterprise LAN', role: 'Backup agents', confidence: 'Low', device: 'EDR fleet + backup manifest' },
  'ben-vuln-scan-authorized': { category: 'Network Security', rule: 'IDS-AUTH-SCAN-RANGE', zone: 'All zones', role: 'Vulnerability-management appliance', confidence: 'Low', device: 'IDS + scan calendar' },
  'fp-health-check-probe': { category: 'Application & API Security', rule: 'API-SYNTHETIC-PROBE', zone: 'Production VPC', role: 'Uptime monitor', confidence: 'Low', device: 'Gateway UA + monitor config' },
}

mergeKeyMeta(BATCH215_META)

// level-fit registration — derived from each template's AUTHORED
// tierBand (band-consistent: L1 band → L1, L2 → L2, L3_BASIC/L3_DEEP → L3)
const BAND_TO_LEVELS: Record<string, ['L1'] | ['L2'] | ['L3']> = {
  L1: ['L1'], L2: ['L2'], L3_BASIC: ['L3'], L3_DEEP: ['L3'],
}
for (const t of [...BATCH215_FINANCE_TEMPLATES, ...BATCH215_APPSEC_TEMPLATES, ...BATCH215_ENDPOINT_TEMPLATES]) {
  const levels = BAND_TO_LEVELS[t.tierBand ?? 'L2']
  registerPatternFit(t.key, levels)
}

// the one email-source template joins the v79 mailbox-evidence registry
EMAIL_V79_KEYS.add('bec-vendor-bank-detail')
