// ============================================================
// v60.1 P1B.2 — BATCH 3 metadata + variants (Cloud + Data/Insider)
// ============================================================
import { type KeyMeta, mergeKeyMeta } from './evidence'
import { registerVariants, registerLookAlike, setFrequency } from './variants'

export const BATCH3_META: Record<string, KeyMeta> = {
  // cloud attacks
  'cloud-iam-privesc': { category: 'Cloud Security', rule: 'CSPM-IAM-SELF-ESCALATE', zone: 'Cloud control plane', role: 'IAM', confidence: 'High', device: 'Cloud audit log (CSPM join)' },
  'cloud-root-access-key': { category: 'Cloud Security', rule: 'CSPM-ROOT-API-KEY', zone: 'Cloud control plane', role: 'Root account', confidence: 'High', device: 'Cloud audit log' },
  'cloud-logging-disabled': { category: 'Cloud Security', rule: 'CSPM-TRAIL-STOPGAP', zone: 'Cloud control plane', role: 'Audit trail', confidence: 'High', device: 'Cloud audit + billing join' },
  'cloud-crypto-mining': { category: 'Cloud Security', rule: 'CSPM-GPU-FLEET-COST', zone: 'Cloud compute', role: 'Compute fleet', confidence: 'High', device: 'CSPM + billing' },
  'cloud-snapshot-shared': { category: 'Cloud Security', rule: 'CSPM-SNAPSHOT-EXTERNAL-SHARE', zone: 'Cloud storage', role: 'Production volume', confidence: 'High', device: 'Cloud audit log' },
  'cloud-sg-open-world': { category: 'Cloud Security', rule: 'CSPM-SG-WORLD-OPEN', zone: 'Cloud network', role: 'Database security group', confidence: 'High', device: 'CSPM + IaC events' },
  'cloud-role-assumption-anomaly': { category: 'Cloud Security', rule: 'CSPM-ASSUMEROLE-IMPOSSIBLE', zone: 'Cloud control plane', role: 'Cross-account role', confidence: 'High', device: 'Cloud audit log' },
  'cloud-cicd-secret-theft': { category: 'Cloud Security', rule: 'CI-SECRET-DUMP-LOG', zone: 'CI/CD', role: 'Build pipeline', confidence: 'High', device: 'CI logs + secret scan' },
  'cloud-mass-storage-download': { category: 'Cloud Security', rule: 'CSPM-S3-MASS-DOWNLOAD', zone: 'Cloud storage', role: 'Data lake', confidence: 'High', device: 'S3 access logs' },
  'cloud-k8s-pod-exec': { category: 'Cloud Security', rule: 'K8S-EXEC-EXTERNAL', zone: 'Kubernetes', role: 'Production cluster', confidence: 'High', device: 'K8s audit log' },
  'cloud-container-escape': { category: 'Cloud Security', rule: 'K8S-PRIVILEGED-ESCAPE', zone: 'Kubernetes', role: 'Build node', confidence: 'High', device: 'K8s audit + node agent' },
  'cloud-secrets-mass-read': { category: 'Cloud Security', rule: 'VAULT-BULK-READ-PRINCIPAL', zone: 'Secrets plane', role: 'Vault', confidence: 'High', device: 'Vault audit log' },
  // cloud noise
  'noise-iac-deploy': { category: 'Cloud Security', rule: 'CSPM-IAM-SELF-ESCALATE', zone: 'Cloud control plane', role: 'IaC pipeline', confidence: 'Low', device: 'CSPM + CI events' },
  'noise-autoscaling': { category: 'Cloud Security', rule: 'CSPM-GPU-FLEET-COST', zone: 'Cloud compute', role: 'Web fleet', confidence: 'Low', device: 'CSPM' },
  'noise-scheduled-snapshot': { category: 'Cloud Security', rule: 'CSPM-SNAPSHOT-EXTERNAL-SHARE', zone: 'Cloud storage', role: 'Backup pipeline', confidence: 'Low', device: 'Cloud audit log' },
  'noise-dev-test-bucket': { category: 'Cloud Security', rule: 'CSPM-BUCKET-CREATE', zone: 'Sandbox account', role: 'Developer workspace', confidence: 'Low', device: 'CSPM' },
  'noise-sandbox-pentest': { category: 'Cloud Security', rule: 'CSPM-STAGING-ATTACK-PATTERN', zone: 'Staging VPC', role: 'Staging environment', confidence: 'Low', device: 'Cloud + network audit' },
  'noise-cost-cleanup': { category: 'Cloud Security', rule: 'CSPM-MASS-DELETE', zone: 'Cloud storage', role: 'Finops automation', confidence: 'Low', device: 'CSPM' },
  'noise-dr-test': { category: 'Cloud Security', rule: 'CSPM-NEW-REGION-DEPLOY', zone: 'Cloud compute', role: 'DR automation', confidence: 'Low', device: 'CSPM + change join' },
  'noise-ci-service-role': { category: 'Cloud Security', rule: 'CSPM-ASSUMEROLE-IMPOSSIBLE', zone: 'CI/CD', role: 'CI role', confidence: 'Low', device: 'Cloud audit log' },
  // insider attacks
  'insider-resignation-download': { category: 'Insider Threat', rule: 'DLP-DEPART-VOLUME-SPIKE', zone: 'Internal corporate', role: 'File shares', confidence: 'High', device: 'DLP + HR feed join' },
  'insider-personal-cloud-upload': { category: 'Insider Threat', rule: 'DLP-PERSONAL-CLOUD-UPLOAD', zone: 'Internet egress', role: 'User workstation', confidence: 'High', device: 'DLP + proxy' },
  'insider-email-personal': { category: 'Insider Threat', rule: 'DLP-DRIP-MAIL-FORWARD', zone: 'Email perimeter', role: 'Mail service', confidence: 'Medium', device: 'DLP mail correlation' },
  'insider-db-dump-nodba': { category: 'Data Security', rule: 'DBAUDIT-MASS-EXPORT-NONDBA', zone: 'Internal corporate', role: 'CRM database', confidence: 'High', device: 'DB audit + DLP' },
  'insider-print-anomaly': { category: 'Insider Threat', rule: 'PRINT-AFTERHOURS-CLASSIFIED', zone: 'Internal corporate', role: 'Print fleet', confidence: 'Medium', device: 'Print audit + badge join' },
  'insider-hr-file-access': { category: 'Insider Threat', rule: 'DLP-HRSHARE-NOBUSINESS', zone: 'Internal corporate', role: 'HR file share', confidence: 'High', device: 'File audit + ACL join' },
  'insider-share-deletion': { category: 'Insider Threat', rule: 'DLP-MASS-DELETE-DEPART', zone: 'Internal corporate', role: 'Engineering volume', confidence: 'High', device: 'File audit + HR feed' },
  'insider-public-paste': { category: 'Data Security', rule: 'DLP-PUBLIC-PASTE-CRAWL', zone: 'External', role: 'Public paste sites', confidence: 'High', device: 'DLP crawler' },
  // data noise
  'noise-finance-report-run': { category: 'Data Security', rule: 'DLP-DEPART-VOLUME-SPIKE', zone: 'Internal corporate', role: 'Finance reporting', confidence: 'Low', device: 'DLP + job scheduler' },
  'noise-legal-discovery': { category: 'Data Security', rule: 'DLP-MASS-EXPORT-LEGAL', zone: 'Internal corporate', role: 'eDiscovery platform', confidence: 'Low', device: 'DLP + legal hold system' },
  'noise-offboarding-handover': { category: 'Identity Security', rule: 'DLP-DEPART-VOLUME-SPIKE', zone: 'Internal corporate', role: 'Offboarding workflow', confidence: 'Low', device: 'DLP + HR workflow' },
  'noise-archive-job': { category: 'Data Security', rule: 'DLP-MASS-COMPRESS-MOVE', zone: 'Internal corporate', role: 'Retention service', confidence: 'Low', device: 'File audit' },
  'noise-ds-dataset-pull': { category: 'Data Security', rule: 'DLP-WAREHOUSE-BULK-PULL', zone: 'Internal corporate', role: 'ML workspace', confidence: 'Low', device: 'DLP + DAR register' },
  'noise-cloud-migration': { category: 'Cloud Security', rule: 'CSPM-S3-MASS-DOWNLOAD', zone: 'Cloud storage', role: 'Migration service', confidence: 'Low', device: 'CSPM + change join' },
}

mergeKeyMeta(BATCH3_META)

// ---------------- variants ----------------
registerVariants('cloud-crypto-mining', [
  { key: 'gpu-fleet', technique: 'Mass GPU instance fleet via stolen CI role', subtlety: 'obvious', groundTruth: 'True Positive', tell: 'GPU instance burst + XMRig stratum workload pattern' },
  { key: 'spot-window', technique: 'Spot instances to cut mining cost', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'spot-request fleet with mining workload from new key pair' },
  { key: 'low-and-slow', technique: 'Few instances over weeks to evade cost alarms', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'steady small GPU usage for 3+ weeks before spike' },
])
registerVariants('insider-personal-cloud-upload', [
  { key: 'web-upload', technique: 'Personal drive upload through the web proxy', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'DLP content match to personal cloud destination' },
  { key: 'sync-client', technique: 'Sync client pointed at a personal folder', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'sync-client process watching corporate folders' },
  { key: 'mobile-hotspot', technique: 'Phone hotspot sidestep of the proxy', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'corporate laptop egress over unmonitored tethered network' },
])
registerVariants('cloud-snapshot-shared', [
  { key: 'external-account', technique: 'Snapshot shared to an outside account', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'ModifySnapshotAttribute to account outside the org' },
  { key: 'public-snapshot', technique: 'Snapshot attribute set to public', subtlety: 'obvious', groundTruth: 'True Positive', tell: 'snapshot made public then copied from unknown accounts' },
  { key: 'ami-publish', technique: 'Data smuggled inside a shared AMI image', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'AMI built from a data volume then shared externally' },
])

// ---------------- look-alike pairs ----------------
registerLookAlike(
  { template: 'cloud-snapshot-shared', variant: 'external-account' },
  { template: 'noise-scheduled-snapshot', variant: 'default' },
  'snapshot copy to another cloud account',
  'same API; destination inside the org backup account vs outside the org',
)
registerLookAlike(
  { template: 'cloud-mass-storage-download', variant: 'default' },
  { template: 'noise-cloud-migration', variant: 'default' },
  'bulk data transfer to cloud storage',
  'same shape; change-ticketed encrypted migration vs temp-credential pull to a residential IP',
)
registerLookAlike(
  { template: 'insider-resignation-download', variant: 'default' },
  { template: 'noise-offboarding-handover', variant: 'default' },
  'bulk file access by a departing employee',
  'same trigger event; HR-managed successor handover vs personal-drive sync destination',
)
registerLookAlike(
  { template: 'insider-db-dump-nodba', variant: 'default' },
  { template: 'noise-ds-dataset-pull', variant: 'default' },
  'mass database/warehouse export',
  'approved DAR + tokenized PII vs reused credential with no documented purpose',
)
registerLookAlike(
  { template: 'cloud-crypto-mining', variant: 'gpu-fleet' },
  { template: 'noise-autoscaling', variant: 'default' },
  'burst of cloud instance launches',
  'autoscaler caller + standard types + load trigger vs new key pair + XMRig workload',
)

// ---------------- frequency classes ----------------
setFrequency('cloud-root-access-key', 'rare')
setFrequency('cloud-snapshot-shared', 'rare')
setFrequency('cloud-container-escape', 'rare')
setFrequency('cloud-secrets-mass-read', 'rare')
setFrequency('insider-share-deletion', 'rare')
setFrequency('insider-public-paste', 'uncommon')
setFrequency('cloud-iam-privesc', 'uncommon')
setFrequency('insider-resignation-download', 'uncommon')
setFrequency('noise-finance-report-run', 'common')
setFrequency('noise-archive-job', 'common')
setFrequency('noise-iac-deploy', 'common')
