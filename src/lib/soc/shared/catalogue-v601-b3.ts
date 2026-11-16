// ============================================================
// v60.1 P1B.2 — CATALOGUE BATCH 3: Cloud + Data & Insider
// (22 attack templates + 16 noise templates = 38)
// Quote convention: single-quoted fields contain NO apostrophes.
// ============================================================
import type { AlertTemplate, AlertContent } from './templates'
import { rr, pick, hex, logTs, intHost, intUser, wsHost, extPick, intIp, domPick, enrichmentFor } from './catalogue-v601-helpers'
import type { ChainContext } from './ids'

const eport = () => rr(40000, 65000)
const cloudAcct = () => pick(['aws-prod-main', 'gcp-dataplatform', 'azure-sub-prod', 'aws-sec-logistics'])
const region = () => pick(['eu-west-1', 'us-east-1', 'ap-southeast-2', 'eu-central-1'])

function mk(
  key: string, type: string, source: string, severity: AlertContent['severity'], weight: number,
  gen: (ctx?: ChainContext) => AlertContent,
): AlertTemplate {
  return { key, type, source, severity, weight, gen }
}

export const BATCH3_TEMPLATES: AlertTemplate[] = [
  // ---------------- CLOUD — ATTACK ----------------
  mk('cloud-iam-privesc', 'Privilege Escalation', 'Cloud Security', 'Critical', 5, (ctx) => {
    const extIp = extPick(ctx)
    const smallCount = rr(4,20)
    return {
    type: 'Privilege Escalation', source: 'Cloud Security', severity: 'Critical',
    title: 'IAM role chained into administrator (privilege escalation)',
    description: `On ${cloudAcct()}, a role with only S3 read attached a policy granting iam:PassRole and iam:AttachRolePolicy to itself, then attached the administrator policy — a three-hop escalation in ${smallCount} seconds from stolen compute credentials.`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'role-ci-runner',
    rawLog: `{"ts":"${logTs(5)}","account":"${cloudAcct()}","region":"${region()}","caller":"role-ci-runner (s3 read only)","chain":["AttachUserPolicy? no — PutRolePolicy self","AttachRolePolicy arn:aws:iam::aws:policy/AdministratorAccess","caller now admin"],"elapsed_s":${smallCount},"source_ip":"${extIp}","mfa":"not required for API"}`,
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Privilege Escalation',
    groundTruth: 'True Positive',
    triageGuide: 'The role is now admin — detach the AdministratorAccess policy FIRST, then revoke the session tokens that performed the chain. Find how the ci-runner credentials escaped (environment dump, repo leak).',
    why: 'Cloud IAM escalates by design: roles grant the ability to grant. A read-only role attaching admin policies is only possible with stolen credentials, and the three-hop shape shows the attacker knew the account.',
    actions: ['Detach AdministratorAccess; restore the original policy set', 'Revoke all sessions for the role and its principal', 'Trace the credential leak (CI logs, env dumps)', 'Add a SCP / permission boundary to prevent self-escalation'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('cloud-root-access-key', 'Credential Access', 'Cloud Security', 'Critical', 4, (ctx) => {
    const extIp = extPick(ctx)
    return {
    type: 'Credential Access', source: 'Cloud Security', severity: 'Critical',
    title: 'New access key created for the root account',
    description: `A new access key pair was created for the ROOT user of ${cloudAcct()} — root should have no API keys at all. The key was used from ${extIp} (${region()}) within a minute of creation, calling DescribeInstances and snapshot listing.`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'root',
    rawLog: `{"ts":"${logTs(3)}","account":"${cloudAcct()}","event":"CreateAccessKey","user":"root","key_id":"AKIA${hex(14).toUpperCase()}","used_from":"${extIp}","first_calls":["DescribeInstances","DescribeSnapshots"],"creation_to_use_s":${rr(30, 90)},"root_mfa_hardware":"exists but not enforced for API","alert":"root API activity"}`,
    mitreId: 'T1580', mitreName: 'Cloud Infrastructure Discovery', mitreTactic: 'Discovery',
    groundTruth: 'True Positive',
    triageGuide: 'Root keys mean total account control. Deactivate the key NOW, rotate every secret the account holds, and treat the whole account as compromised until the creation path is explained (console? stolen password? insider?).',
    why: 'The root user bypasses every permission boundary: an access key for it is the cloud equivalent of a domain-admin password in a file. The immediate external use after creation confirms hostile hands.',
    actions: ['Deactivate the root access key immediately', 'Rotate all account secrets and IAM users', 'Investigate how the key was created (console sessions)', 'Enforce hardware MFA and delete root keys permanently'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('cloud-logging-disabled', 'Defense Evasion', 'Cloud Security', 'High', 5, (ctx) => {
    const extIp = extPick(ctx)
    const count = rr(4,40)
    const smallCount = rr(2,9)
    return {
    type: 'Defense Evasion', source: 'Cloud Security', severity: 'High',
    title: 'CloudTrail / audit logging disabled then re-enabled',
    description: `On ${cloudAcct()}, CloudTrail was stopped for ${count} minutes by the assumed role role-deploy-bot, then re-enabled. During the gap, ${smallCount} API calls occurred (invisible — trail off), including one iam:UpdateRole. Attackers pause the camera before acting.`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'role-deploy-bot',
    rawLog: `{"ts":"${logTs(30)}","account":"${cloudAcct()}","events":["StopLogging (trail: management-events)","${smallCount} calls during gap (count from billing records)","StartLogging"],"gap_min":${count},"caller":"role-deploy-bot","role_session_origin":"${extIp}","billing_evidence":"API calls billed but not logged"}`,
    mitreId: 'T1562.008', mitreName: 'Impair Defenses: Disable Cloud Logs', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'The gap itself is the incident: what happened in the blackout? Billing records prove calls occurred. Treat the deploy-bot role as stolen, and use org-trail (which roles cannot stop) for the investigation.',
    why: 'Disabling the trail before acting is the cloud version of clearing logs — but billing metadata betrays the gap. The role that stopped logging must have been compromised first; find that original vector.',
    actions: ['Treat role-deploy-bot as stolen; rotate and revoke it', 'Reconstruct the gap from billing and config history', 'Move to an org-level trail roles cannot disable', 'Alert on StopLogging everywhere'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('cloud-crypto-mining', 'Impact', 'Cloud Security', 'High', 6, (ctx) => {
    const count = rr(3,40)
    const eventCount = rr(2000,9000)
    // v68 fact-hoist: one operator-IP draw shared by field + story
    const extIp = extPick(ctx)
    return {
    type: 'Impact', source: 'Cloud Security', severity: 'High',
    title: 'Compute instances mining cryptocurrency on the company account',
    description: `${count} GPU instances of type ${pick(['g5.12xlarge', 'nc2-ultragpu', 'Standard_NC96ads'])} launched in ${region()} under a new key pair — ${eventCount} dollars of compute in the first ${rr(4, 12)} hours, ${rr(90, 99)}% of CPU on XMRig-style workloads. The launching role belongs to a compromised CI pipeline.`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'role-ci-runner',
    rawLog: `{"ts":"${logTs(30)}","account":"${cloudAcct()}","region":"${region()}","instances_launched":${count},"type":"${pick(['g5.12xlarge', 'Standard_NC96ads'])}","cost_first_hours_usd":${eventCount},"workload":"XMRig pattern (stratum pools)","launch_role":"role-ci-runner","operator_ip":"${extIp}","key_pair":"new (created with instances)","security_groups":"wide open egress"}`,
    mitreId: 'T1496', mitreName: 'Resource Hijacking', mitreTactic: 'Impact',
    groundTruth: 'True Positive',
    triageGuide: 'Financial bleed: terminate the instances FIRST (every hour costs thousands), then rotate the CI role that launched them. The mining itself is the goal, not cover for something else — but check what else the role touched.',
    why: 'Stolen cloud credentials are cash machines: GPU time is fungible and the victim pays. The new key pair and wide-open egress are the operator signature; the CI role origin is the entry point.',
    actions: ['Terminate the instances immediately (stop the bleed)', 'Rotate and revoke the CI role credentials', 'Review billing for earlier, smaller runs (rehearsals)', 'Enforce budget alarms and instance-type restrictions'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('cloud-snapshot-shared', 'Exfiltration', 'Cloud Security', 'Critical', 4, (ctx) => ({
    type: 'Exfiltration', source: 'Cloud Security', severity: 'Critical',
    title: 'Volume snapshot shared with an external account',
    description: `A snapshot of the prod-database volume on ${cloudAcct()} was shared with account ${hex(12).toUpperCase()} (outside the org). The external account then registered a copy in ${region()}. That snapshot IS the database — exfiltration without moving a single byte over the network.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'role-backup-ops',
    rawLog: `{"ts":"${logTs(20)}","account":"${cloudAcct()}","event":"ModifySnapshotAttribute","snapshot":"snap-${hex(8)}","volume":"prod-database","shared_with":"${hex(12).toUpperCase()} (external)","then":"external account CopySnapshot + RegisterImage in ${region()}","caller":"role-backup-ops","data_class":"customer PII + financial"}`,
    mitreId: 'T1537', mitreName: 'Transfer Data to Cloud Account', mitreTactic: 'Exfiltration',
    groundTruth: 'True Positive',
    triageGuide: 'Un-share and delete the snapshot, then treat the ENTIRE database as disclosed: the copy already registered externally cannot be recalled. Regulatory breach analysis starts now; the backup-ops role is stolen.',
    why: 'Snapshot-sharing is the quietest mass exfiltration in cloud: no egress traffic, no DLP trigger, just a permission change on storage the attacker already reached. The external account registration is the proof of receipt.',
    actions: ['Revoke the share and delete external copies (request to their abuse desk)', 'Rotate the backup-ops role credentials', 'Start breach assessment: what the snapshot contained', 'Alert on ModifySnapshotAttribute to external accounts'],
    enrichment: enrichmentFor('malicious'),
  })),
  mk('cloud-sg-open-world', 'Exposure', 'Cloud Security', 'High', 5, (ctx) => ({
    type: 'Exposure', source: 'Cloud Security', severity: 'High',
    title: 'Security group opened to the world on a database port',
    description: `Security group sg-prod-db on ${cloudAcct()} changed ingress from the VPC range to 0.0.0.0/0 on port ${pick(['3306', '5432', '1433', '27017'])}. The change came through Terraform by role-deploy-bot, in a commit authored ${rr(20, 90)} minutes ago by an unknown contributor identity.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'role-deploy-bot',
    rawLog: `{"ts":"${logTs(15)}","account":"${cloudAcct()}","event":"AuthorizeSecurityGroupIngress","group":"sg-prod-db","port":${pick(['3306', '5432', '1433'])},"from":"10.0.0.0/8","to":"0.0.0.0/0","via":"terraform (commit ${hex(7)})","author":"new-contributor (first commit)","approved_by":"none (branch protection off for this repo)"}`,
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Revert the security group first, then treat the database as probed: check connection logs since the change. The terraform commit author is the intrusion — investigate the repo access and branch protection.',
    why: 'One ingress rule converts a private database into an internet service. The path (terraform, new author, no approval) is a supply-chain style change attack; the exposure is the payload.',
    actions: ['Revert the security group to VPC-only ingress', 'Audit database connection logs since the change', 'Investigate the commit author and repo access', 'Re-enable branch protection and IaC policy checks'],
    enrichment: enrichmentFor('malicious'),
  })),
  mk('cloud-role-assumption-anomaly', 'Defense Evasion', 'Cloud Security', 'High', 5, (ctx) => {
    const extIp = extPick(ctx)
    const pickVal = pick(['vendor-portal', 'partner-sso'])
    const smallCount = rr(2,9)
    return {
    type: 'Defense Evasion', source: 'Cloud Security', severity: 'High',
    title: 'Cross-account role assumed from an impossible source',
    description: `The role arn:org-audit was assumed by identity ${pickVal} from ${extIp} — but that role is only assumable from the org audit account, and this source has never used it. The assume-role call came from a region the vendor never operates in, ${smallCount} minutes after their SSO was reported for phishing.`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'arn:org-audit',
    rawLog: `{"ts":"${logTs(8)}","event":"AssumeRole","role":"arn:org-audit","assumed_by":"${pickVal}","source_ip":"${extIp}","source_region":"${pick(['ap-east-1', 'sa-east-1'])}","trust_policy":"audit account only (violated via confused-deputy chain)","prior_use":"none in 400d","vendor_sso_status":"phishing reported ${smallCount} min prior"}`,
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'The chain starts at the vendor SSO compromise — revoke their access at YOUR trust policy, not theirs. Kill the assumed sessions, then decide whether vendor access survives at all this week.',
    why: 'Cross-account trust converts a partner compromise into your incident. The impossible source plus the never-before-used role plus the phishing timeline is a complete kill chain in telemetry.',
    actions: ['Revoke current sessions for the assumed role', 'Suspend the vendor trust policy pending review', 'Notify the vendor of the SSO compromise', 'Add source-IP and region conditions to trust policies'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('cloud-cicd-secret-theft', 'Credential Access', 'Cloud Security', 'High', 5, (ctx) => {
    const pickVal = pick(['feature/auth-fix', 'hotfix-payments'])
    const smallCount = rr(3,12)
    return {
    type: 'Credential Access', source: 'Cloud Security', severity: 'High',
    title: 'CI pipeline printed secrets into public build logs',
    description: `A pipeline on repo platform/web (branch "${pickVal}") printed ${smallCount} environment variables including a cloud access key and a DB password into the build log — which is world-readable on the internal CI. Fork-and-run requests from external contributors followed within the hour.`,
    srcIP: extPick(ctx), dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'ci-server', username: 'svc-ci',
    rawLog: `{"ts":"${logTs(60)}","repo":"platform/web","branch":"${pickVal}","event":"env_dump_in_log","secrets_exposed":${smallCount},"includes":["AWS_SECRET_ACCESS_KEY","DB_PASSWORD"],"log_visibility":"authenticated users + external contributors (fork access)","after":"${rr(2, 8)} fork PRs triggering the same job within 1h"}`,
    mitreId: 'T1552.001', mitreName: 'Unsecured Credentials: Credentials In Files', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'Rotate every secret in that log NOW — the fork-run requests are the harvesting attempt. Then scrub the log, and make the CI print environment variables behind a mask (or not at all).',
    why: 'CI logs are a secret market: one accidental print, and automated fork-bots harvest it within the hour. The rotation has to beat the harvest — minutes matter.',
    actions: ['Rotate the cloud key and DB password immediately', 'Scrub the build log; audit log access history', 'Restrict fork PRs from triggering secret-holding jobs', 'Enable CI secret masking on all pipelines'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('cloud-mass-storage-download', 'Exfiltration', 'Cloud Security', 'Critical', 5, (ctx) => {
    const extIp = extPick(ctx)
    const eventCount = rr(50000,800000)
    const eventCount2 = rr(200,3000)
    const count = rr(20,90)
    const tinyCount = rr(1,5)
    return {
    type: 'Exfiltration', source: 'Cloud Security', severity: 'Critical',
    title: 'Mass object download from the data-lake bucket',
    description: `${eventCount} objects (${eventCount2} GB) downloaded from s3://corp-datalake-prod in ${count} minutes by a temporary credential minted from the analytics notebook role — the account never pulled more than ${tinyCount} GB before. Single IP: ${extIp} (residential proxy).`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'role-analytics-notebook',
    rawLog: `{"ts":"${logTs(25)}","bucket":"s3://corp-datalake-prod","objects":${eventCount},"gb":${eventCount2},"window_min":${count},"credential":"temp (notebook role)","baseline_gb":"<${tinyCount}/week","download_ip":"${extIp} (residential)","throttling":"none (S3 serves full speed)"}`,
    mitreId: 'T1567.002', mitreName: 'Exfiltration Over Web Service: Exfiltration to Cloud Storage', mitreTactic: 'Exfiltration',
    groundTruth: 'True Positive',
    triageGuide: 'Kill the credential first (revoke the notebook role sessions), then contain the egress IP. The data is already out — start breach scoping with the bucket inventory, and treat the notebook instance as compromised.',
    why: 'The temp-credential path means an attacker is INSIDE the analytics environment, not just holding keys. The 1000x-over-baseline volume to a residential IP is the signature; S3 never throttles a motivated thief.',
    actions: ['Revoke the notebook role sessions; rotate the role', 'Block the download IP; assess what objects left', 'Triage the notebook instance for the entry vector', 'Add download-volume anomalies to bucket alerting'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('cloud-k8s-pod-exec', 'Execution', 'Cloud Security', 'High', 5, (ctx) => {
    const extIp = extPick(ctx)
    const pickVal = pick(['break-glass-admin', 'external-contributor-sso'])
    // v68 fact-hoist: one API-server draw — dstIP field and raw log agree
    const apiServerIp = intIp(ctx)
    return {
    type: 'Execution', source: 'Cloud Security', severity: 'High',
    title: 'Kubernetes exec into a production pod from outside the cluster',
    description: `kubectl exec into pod payments-api-7d9f on cluster prod-eu opened by identity ${pickVal} from ${extIp} — the cluster has no VPN egress path for kubectl, and the break-glass identity was used outside its documented window.`,
    srcIP: extIp, dstIP: apiServerIp, srcPort: eport(), dstPort: 6443, protocol: 'TCP',
    hostname: 'k8s-prod-eu', username: pickVal,
    rawLog: `{"ts":"${logTs(6)}","cluster":"prod-eu","api_server":"${apiServerIp}:6443","operation":"pod/exec","pod":"payments-api-7d9f","identity":"${pickVal}","source":"${extIp}","path":"kubernetes API (6443, internet-facing?)","break_glass_window":"not active","command":"sh -c cat /var/run/secrets/token"}`,
    mitreId: 'T1610', mitreName: 'Deploy Container', mitreTactic: 'Execution',
    groundTruth: 'True Positive',
    triageGuide: 'The exec command already read the pod service-account token — that token is stolen. Revoke it, treat the payments pod as accessed, and CLOSE the internet-facing API server (or put it behind VPN).',
    why: 'Pod exec is root in the application: service-account tokens, env secrets, and app memory all become readable. An internet-facing kube-API with break-glass identities is the two-factor failure.',
    actions: ['Revoke the pod service-account token; restart the pod', 'Rotate any secrets in the pod environment', 'Restrict the API server to VPN / private endpoints', 'Audit every exec on the cluster for the past week'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('cloud-container-escape', 'Privilege Escalation', 'Cloud Security', 'Critical', 4, (ctx) => ({
    type: 'Privilege Escalation', source: 'Cloud Security', severity: 'Critical',
    title: 'Container breakout attempt on the node (privileged pod + host mount)',
    description: `A pod in the build namespace on prod-eu ran with privileged: true and / mounted from the host, then wrote to /etc/ld.so.preload and accessed the node metadata service. This is a container escape in progress — node-level code execution follows.`,
    srcIP: intIp(ctx), dstIP: '169.254.169.254', srcPort: eport(), dstPort: 80, protocol: 'HTTP',
    hostname: 'k8s-node-eu-3', username: 'svc-build',
    rawLog: `{"ts":"${logTs(4)}","cluster":"prod-eu","pod":"build-runner-${hex(5)}","security_context":"privileged: true","mounts":["/ (hostPath)","/var/run/docker.sock"],"actions":["write /etc/ld.so.preload (host)","curl 169.254.169.254/iam/credentials"],"admission_policy":"no privileged restriction (gap)"}`,
    mitreId: 'T1611', mitreName: 'Escape to Host', mitreTactic: 'Privilege Escalation',
    groundTruth: 'True Positive',
    triageGuide: 'Kill the pod AND treat the node as compromised (ld.so.preload persistence + metadata credentials). Cordon the node, capture forensics, then rebuild it. The missing admission policy is the systemic fix.',
    why: 'Privileged pods are root with extra steps: host mounts turn container escape into node ownership, and the node role carries cluster authority. The metadata fetch says credential theft already happened.',
    actions: ['Delete the pod; cordon and drain the node', 'Rebuild the node from a clean image', 'Rotate node and metadata-sourced credentials', 'Enforce the no-privileged-pods admission policy'],
    enrichment: enrichmentFor('malicious'),
  })),
  mk('cloud-secrets-mass-read', 'Collection', 'Cloud Security', 'Critical', 4, (ctx) => {
    const hitCount = rr(40,400)
    const smallCount = rr(2,10)
    const tinyCount = rr(1,3)
    return {
    type: 'Collection', source: 'Cloud Security', severity: 'Critical',
    title: 'Secrets manager read en masse by a compromised service',
    description: `The service svc-payments read ${hitCount} secrets from the vault in ${smallCount} minutes — its baseline is ${tinyCount} secrets per week. The reads include database passwords, API keys, and the third-party signing key. Caller: a container in the staging namespace that svc-payments never runs in.`,
    srcIP: intIp(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'vault-01', username: 'svc-payments',
    rawLog: `{"ts":"${logTs(10)}","vault":"corp-secrets","principal":"svc-payments","secrets_read":${hitCount},"window_min":${smallCount},"baseline":"${tinyCount}/week","includes":["db passwords","third-party signing key"],"caller":"container staging/checkout-${hex(5)} (svc-payments never runs in staging)","iam_path":"stolen token reuse"}`,
    mitreId: 'T1555', mitreName: 'Credentials from Password Stores', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'Assume every secret read is disclosed — rotate ALL of them (start with the signing key). Kill the staging container holding the stolen token, and find how the token got there (CI? image?) before rotating, or the thief re-reads.',
    why: 'A vault makes bulk theft convenient: the read volume betrays it. The identity-path mismatch (payments service in a staging container) is the definitive tell — token theft, not the real service.',
    actions: ['Rotate every read secret, signing key first', 'Kill the container holding the stolen token', 'Trace the token leak (CI run or image build)', 'Alert on secret-read volume per principal'],
    enrichment: enrichmentFor('malicious'),
    }
  }),

  // ---------------- CLOUD — NOISE ----------------
  mk('noise-iac-deploy', 'Operations', 'Cloud Security', 'Low', 6, (ctx) => {
    const smallCount = rr(2,9)
    const ticketNo = rr(10000,99999)
    // v68 fact-hoist: one pipeline-host draw shared by field + story
    const pipelineIp = intIp(ctx)
    return {
    type: 'Operations', source: 'Cloud Security', severity: 'Low',
    title: 'IaC deploy changed IAM bindings (approved change)',
    description: `Terraform apply on repo infra/prod changed ${smallCount} IAM bindings on ${cloudAcct()} — commit CHG-${ticketNo}, plan reviewed and approved by two reviewers, changes match the plan exactly. The nightly IaC pipeline, doing its job.`,
    srcIP: pipelineIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'role-deploy-bot',
    rawLog: `{"ts":"${logTs(40)}","account":"${cloudAcct()}","event":"terraform apply","repo":"infra/prod","commit":"${hex(7)}","iam_changes":${smallCount},"plan_reviewed":"2 approvals","drift":"none (plan == apply)","pipeline":"nightly infra (from ${pipelineIp})","ticket":"CHG-${ticketNo}"}`,
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    groundTruth: 'Benign True Positive',
    triageGuide: 'IAM changes from the IaC pipeline with reviewed plans are the DESIRED state — verify the plan approvals and close. The discriminator from attack is the pipeline identity, the plan match, and the review trail.',
    why: 'IAM-binding rules must fire on all changes; the pipeline makes them mostly routine. The plan equals apply check (no drift) plus reviewer approvals is the benign fingerprint.',
    actions: ['Verify the two plan approvals', 'Confirm apply matched the plan (no drift)', 'Close citing the change ticket'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-autoscaling', 'Operations', 'Cloud Security', 'Low', 6, (ctx) => {
    const smallCount = rr(2,20)
    const tinyCount = rr(2,3)
    const smallCount2 = rr(2,8)
    // v68 fact-hoist: one control-plane draw shared by field + story
    const controlPlaneIp = intIp(ctx)
    return {
    type: 'Operations', source: 'Cloud Security', severity: 'Low',
    title: 'Autoscaling event launched instances (expected fleet behavior)',
    description: `${smallCount} instances launched by the autoscaler for group asg-web-prod on ${cloudAcct()} — launch template standard, instance types web-tier, tagged correctly, in the usual ${tinyCount} AZs. Load crossed the scale-out threshold ${smallCount2} minutes prior.`,
    srcIP: controlPlaneIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'asg-web-prod',
    rawLog: `{"ts":"${logTs(15)}","account":"${cloudAcct()}","event":"RunInstances","caller":"autoscaling.amazonaws.com","caller_ip":"${controlPlaneIp}","group":"asg-web-prod","count":${smallCount},"types":"web-tier (standard)","tags":"project=web, env=prod","az":"usual ${tinyCount}","trigger":"cpu > 70% for 5m (threshold crossed ${smallCount2}m ago)"}`,
    mitreId: 'T1583.006', mitreName: 'Acquire Infrastructure: Compute Resources', mitreTactic: 'Resource Development',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Autoscaling launches look like crypto-mining fleets until you check the caller: autoscaling.amazonaws.com with the standard template and threshold telemetry is fleet physics.',
    why: 'Instance-launch rules catch mining and persistence; the autoscaler is the legitimate mass-launcher. Caller identity, standard types, and the load threshold are the discriminating trio.',
    actions: ['Verify the caller is the autoscaling service', 'Match the launch template and tags', 'Confirm the load threshold trigger'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-scheduled-snapshot', 'Operations', 'Cloud Security', 'Low', 5, (ctx) => ({
    type: 'Operations', source: 'Cloud Security', severity: 'Low',
    title: 'Scheduled snapshot copy to the backup account (internal)',
    description: `Snapshot copies from ${cloudAcct()} to the ORG backup account (${hex(12).toUpperCase()}, inside the org) — the nightly policy, copies verified by the backup service, destinations inside the organization boundary.`,
    srcIP: intIp(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'role-backup-ops',
    rawLog: `{"ts":"${logTs(180)}","event":"CopySnapshot","source":"${cloudAcct()}","destination":"${hex(12).toUpperCase()}","destination_scope":"org-internal (backup account)","policy":"nightly, 01:00","copies_verified":"backup service checksums","retention":"30d (documented)"}`,
    mitreId: 'T1537', mitreName: 'Transfer Data to Cloud Account', mitreTactic: 'Exfiltration',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Snapshot-sharing rules must fire even for internal copies — verify the destination is the org backup account (not external), the policy window, and the checksums. All match: close.',
    why: 'This is the direct benign twin of the snapshot-exfiltration alert: same API call, opposite destination scope. The org boundary check is the entire verdict.',
    actions: ['Confirm the destination is the org backup account', 'Match the nightly policy and retention', 'Close citing the backup policy document'],
    enrichment: enrichmentFor('clean'),
  })),
  mk('noise-dev-test-bucket', 'Operations', 'Cloud Security', 'Low', 5, (ctx) => {
    const smallCount = rr(3,30)
    const count = rr(20,90)
    return {
    type: 'Operations', source: 'Cloud Security', severity: 'Low',
    title: 'Dev created and removed a test bucket in the sandbox account',
    description: `A developer created s3://test-${hex(5)} in the SANDBOX account, ran ${smallCount} uploads (test fixtures), then deleted the bucket ${count} minutes later — the normal shape of a test run. Sandbox account, no production data, lifecycle cleaned up.`,
    srcIP: intIp(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: intUser(ctx),
    rawLog: `{"ts":"${logTs(50)}","event":"CreateBucket","bucket":"test-${hex(5)}","account":"sandbox (non-prod)","uploads":${smallCount},"content":"test fixtures (synthetic)","deleted_after_min":${count},"data_class":"none (sandbox)","policy":"devs may create sandbox resources"}`,
    mitreId: 'T1583.006', mitreName: 'Acquire Infrastructure: Compute Resources', mitreTactic: 'Resource Development',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Bucket-creation rules protect production data; the sandbox account with synthetic fixtures and quick cleanup is the legitimate dev loop. Verify the account boundary before closing.',
    why: 'The alert shape (create, upload, delete) also fits attacker staging — the account scope and data class are the discriminators. Sandbox policy documents the allowance.',
    actions: ['Verify the bucket lived in the sandbox account', 'Confirm the content was synthetic test data', 'Close citing the sandbox resource policy'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-sandbox-pentest', 'Operations', 'Cloud Security', 'Medium', 5, (ctx) => {
    const ticketNo = rr(1000,9999)
    return {
    type: 'Operations', source: 'Cloud Security', severity: 'Medium',
    title: 'Authorized penetration test in the staging environment',
    description: `Security testing activity in staging: credential attacks, privilege-escalation attempts, and port scans — all inside the staging VPC, executed by the contracted pentest vendor under engagement PT-${ticketNo}, within the agreed window (rule: staging only, no prod).`,
    srcIP: extPick(ctx), dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'staging-gw', username: 'pentest-vendor',
    rawLog: `{"ts":"${logTs(45)}","activity":["cred attacks","privesc attempts","port scans"],"scope":"staging VPC only","vendor":"contracted (engagement PT-${ticketNo})","window":"Mon-Fri this week (agreed)","prod_touched":"none (verified)","escalation_contact":"vendor PM on file"}`,
    mitreId: 'T1595', mitreName: 'Active Scanning', mitreTactic: 'Reconnaissance',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The engagement letter is the authoritative reference: verify PT id, scope (staging), window, and that prod is untouched. Genuine attack techniques under contract — the SOC must still watch the boundary.',
    why: 'Pentests generate true attack telemetry by design; the ONLY discriminator is the engagement record. Keep watching for the same techniques OUTSIDE the scope — attackers hide inside pentest weeks.',
    actions: ['Verify the engagement letter and window', 'Confirm staging-only scope, prod untouched', 'Monitor for identical activity outside scope'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-cost-cleanup', 'Operations', 'Cloud Security', 'Low', 5, (ctx) => {
    const hitCount = rr(20,200)
    const count = rr(5,50)
    const smallCount = rr(7,30)
    return {
    type: 'Operations', source: 'Cloud Security', severity: 'Low',
    title: 'Cost-cleanup script deleted unattached volumes (scheduled)',
    description: `The finops cleanup script deleted ${hitCount} unattached volumes and ${count} stale snapshots on ${cloudAcct()} — the weekly cost hygiene run from the finance-ops Lambda, everything deleted was tagged orphaned for ${smallCount}+ days first.`,
    srcIP: intIp(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'svc-finops-cleanup',
    rawLog: `{"ts":"${logTs(120)}","account":"${cloudAcct()}","event":"batch_delete","caller":"finops-lambda (scheduled)","volumes_unattached":${hitCount},"snapshots_stale":${count},"pre_tagged":"orphaned ${smallCount}+ days","policy":"cost hygiene weekly","attached_volumes":"never touched"}`,
    mitreId: 'T1485', mitreName: 'Data Destruction', mitreTactic: 'Impact',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Mass deletion rules exist for sabotage; the discriminator is the deletion SET: only unattached, pre-tagged resources, from the scheduled finops function. Verify the tag history before closing.',
    why: 'Destructive-looking automation is normal cloud hygiene. The orphan-tag quarantine (days before deletion) is what makes it safe — and distinguishes it from an attacker purging backups.',
    actions: ['Verify deleted items were tagged orphaned pre-deletion', 'Confirm the caller is the scheduled finops function', 'Close citing the cost-hygiene policy'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-dr-test', 'Operations', 'Cloud Security', 'Medium', 5, (ctx) => {
    const hitCount = rr(20,200)
    const hitCount2 = rr(100,999)
    return {
    type: 'Operations', source: 'Cloud Security', severity: 'Medium',
    title: 'Disaster-recovery test brought the environment up in a new region',
    description: `Full environment deployed in ${region()} by the DR test: ${hitCount} resources created, DNS switched to the DR region for ${rr(30, 120)} minutes, then failed back. Executed by the DR runbook automation, ticket DR-${hitCount2}, announced window.`,
    srcIP: intIp(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'svc-dr-automation',
    rawLog: `{"ts":"${logTs(200)}","event":"dr_test","region":"${region()}","resources_created":${hitCount},"dns_switch":"30-120 min","executor":"DR runbook automation","ticket":"DR-${hitCount2}","window":"announced quarterly test","failback":"completed cleanly"}`,
    mitreId: 'T1583.006', mitreName: 'Acquire Infrastructure: Compute Resources', mitreTactic: 'Resource Development',
    groundTruth: 'Benign True Positive',
    triageGuide: 'New-region deployments look like attacker infrastructure — the DR ticket, runbook executor, announced window, and clean failback are the authorization anchors.',
    why: 'DR tests are the maximal legitimate infrastructure event: new region, mass creation, even DNS changes. Only the ticket and the automation identity separate it from a takeover rehearsal.',
    actions: ['Verify the DR ticket and announced window', 'Confirm the runbook automation executed it', 'Check clean failback; close citing the ticket'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-ci-service-role', 'Operations', 'Cloud Security', 'Low', 5, (ctx) => {
    const hitCount = rr(50,400)
    return {
    type: 'Operations', source: 'Cloud Security', severity: 'Low',
    title: 'CI pipeline used its service role for builds (normal)',
    description: `The CI provider assumed its deployment role ${hitCount} times today on ${cloudAcct()} — every assumption tied to a pipeline run in the console, all actions inside the role policy (deploy, describe, log), no IAM actions at all.`,
    srcIP: intIp(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'cloud-api', username: 'role-ci-deploy',
    rawLog: `{"ts":"${logTs(60)}","event":"AssumeRole","role":"arn:ci-deploy","count_today":${hitCount},"correlated_pipelines":"100% match (console)","actions":["deploy","describe","logs"],"iam_actions":"none","trust_policy":"CI provider only","anomaly":"none"}`,
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Role-assumption rules look for anomalies; a 100% pipeline correlation with policy-scoped actions is the machine working. The IAM-action absence is the key negative indicator.',
    why: 'CI roles assume constantly — that is their job. The verdict lives in the correlation (every assumption = a real run) and the action scope (no privilege changes).',
    actions: ['Verify each assumption maps to a pipeline run', 'Confirm actions stayed in policy scope', 'Close as expected CI behavior'],
    enrichment: enrichmentFor('clean'),
    }
  }),

  // ---------------- DATA & INSIDER — ATTACK ----------------
  mk('insider-resignation-download', 'Insider Threat', 'DLP', 'High', 5, (ctx) => {
    const victimUser = intUser(ctx)
    const smallCount = rr(2,10)
    const eventCount = rr(200,3000)
    const count = rr(30,100)
    return {
    type: 'Insider Threat', source: 'DLP', severity: 'High',
    title: 'Employee downloaded files at abnormal volume after resignation notice',
    description: `${victimUser} (resignation filed ${smallCount} days ago, notice period active) downloaded ${eventCount} files from the CRM, design, and pricing shares — ${count}x their weekly baseline, including the unlaunched-product roadmap. Last accessed folder: personal-drive sync.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: intHost(ctx), username: victimUser,
    rawLog: `{"ts":"${logTs(30)}","user":"${victimUser}","hr_flag":"resignation ${smallCount}d ago","files_downloaded":${eventCount},"sources":["crm","design","pricing"],"baseline_multiple":"${count}x weekly","includes":"unlaunched-product roadmap","last_action":"personal-drive sync folder","device":"corporate laptop"}`,
    mitreId: 'T1560', mitreName: 'Archive Collected Data', mitreTactic: 'Collection',
    groundTruth: 'True Positive',
    triageGuide: 'Coordinate with HR and legal BEFORE approaching the employee — evidence handling matters in constructive-dismissal or IP-theft disputes. Preserve the file-access log, restrict the account, and check the personal-drive sync destination.',
    why: 'Departing-employee collection is the most common insider pattern: the motivation is contractual, the technique is authorized access. Volume, sensitivity, and the resignation flag together make it a legal case, not just a security one.',
    actions: ['Preserve evidence; coordinate with HR and legal', 'Restrict the account to business-needed systems', 'Check the personal-drive sync contents', 'Inventory exactly what was downloaded'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('insider-personal-cloud-upload', 'Exfiltration', 'DLP', 'High', 5, (ctx) => {
    const victimHost = wsHost(ctx)
    const victimUser = intUser(ctx)
    const hitCount = rr(20,400)
    return {
    type: 'Exfiltration', source: 'DLP', severity: 'High',
    title: 'Corporate documents uploaded to a personal cloud drive',
    description: `${victimUser} on ${victimHost} uploaded ${hitCount} corporate documents (classified Internal-Confidential) to ${pick(['personal Dropbox', 'personal Google Drive', 'MEGA'])} through the web proxy — the DLP pattern matched source-code fragments and the customer list. The corporate document-management system logs no such export request.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: victimHost, username: victimUser,
    rawLog: `{"ts":"${logTs(20)}","user":"${victimUser}","host":"${victimHost}","dst":"${pick(['dropbox.com', 'drive.google.com', 'mega.nz'])}","uploads":${hitCount},"classification":"Internal-Confidential","dlp_matches":["source code fragments","customer list"],"dms_export_request":"none","policy":"personal storage blocked (bypassed via web upload)"}`,
    mitreId: 'T1567.002', mitreName: 'Exfiltration Over Web Service: Exfiltration to Cloud Storage', mitreTactic: 'Exfiltration',
    groundTruth: 'True Positive',
    triageGuide: 'The data is already off-estate. Preserve the proxy log and DLP evidence, interview the user with HR (motive matters: convenience vs departure prep), and block personal-storage uploads at the proxy properly.',
    why: 'Personal-cloud upload is the insider exfil default: authorized account, encrypted traffic, familiar UI. The DLP content matches plus the missing DMS export request separate theft from a sanctioned transfer.',
    actions: ['Preserve proxy and DLP evidence', 'Interview with HR; assess motive and scope', 'Block personal-storage uploads at the proxy', 'Check what specifically left (customer data? source?)'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('insider-email-personal', 'Exfiltration', 'DLP', 'Medium', 5, (ctx) => {
    const victimUser = intUser(ctx)
    const smallCount = rr(3,30)
    const tinyCount = rr(1,5)
    return {
    type: 'Exfiltration', source: 'DLP', severity: 'Medium',
    title: 'Confidential attachments mailed to a personal address',
    description: `${victimUser} forwarded ${smallCount} emails with Internal-Confidential attachments to ${pick(['their personal Gmail', 'an external consultant address'])} over ${tinyCount} days — each below the single-mail alert threshold, but the aggregate pattern (HR salary data, vendor pricing) is exfiltration by drip.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(300)}","user":"${victimUser}","pattern":"drip-forward","mails":${smallCount},"window_days":${tinyCount},"to":"personal/external","attachments":["hr-salary-review.xlsx","vendor-pricing.pdf"],"each_below_threshold":true,"aggregate_detection":"dlp correlation rule","dms_export":"none"}`,
    mitreId: 'T1048', mitreName: 'Exfiltration Over Alternative Protocol', mitreTactic: 'Exfiltration',
    groundTruth: 'True Positive',
    triageGuide: 'Correlate the full thread set (the drip is the tell), preserve the mails, and engage HR — the drip pattern implies intent, not accident. Block the destination address pending review.',
    why: 'Threshold rules miss small batches by design; insiders exploit that with patience. Only the aggregate view (many small sends, one destination, sensitive classes) reveals the pattern.',
    actions: ['Correlate all forwards to that address', 'Preserve evidence; engage HR', 'Block the destination address', 'Tune DLP to correlate, not just threshold'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('insider-db-dump-nodba', 'Collection', 'Data Security', 'High', 4, (ctx) => {
    const victimUser = intUser(ctx)
    const eventCount = rr(50000,2000000)
    return {
    type: 'Collection', source: 'Data Security', severity: 'High',
    title: 'Non-DBA ran a mass database export',
    description: `${victimUser} (marketing analyst, no DBA role) ran a SELECT INTO OUTFILE exporting ${eventCount} customer rows from the CRM database — via a reporting account they were never granted, through a query tool installed last week. The export landed in a network share folder.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 1433, protocol: 'TCP',
    hostname: 'crm-db-prod', username: victimUser,
    rawLog: `{"ts":"${logTs(15)}","db":"crm-prod","actor":"${victimUser} (marketing, no dba role)","via_account":"rpt_readonly (granted? no — credential reuse)","query":"SELECT ... INTO OUTFILE","rows":${eventCount},"output":"file share \\\\file-ops\\\\public","tool_installed":"${pick(['dbeaver', 'navicat'])} (last week)","purpose":"none documented"}`,
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    groundTruth: 'True Positive',
    triageGuide: 'A mass export by a non-privileged user via a reused credential is either insider theft or a compromised account — the installed query tool and lack of documentation lean insider. Preserve the export file and the DB audit trail; involve the data owner.',
    why: 'The authorization path tells the story: marketing analyst to readonly reporting credential to million-row export. Each hop is individually explicable; the chain is not.',
    actions: ['Preserve the export file and DB audit log', 'Suspend the reused credential; verify grants', 'Engage HR and the CRM data owner', 'Investigate the query-tool install date'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('insider-print-anomaly', 'Exfiltration', 'DLP', 'Low', 4, (ctx) => {
    const victimUser = intUser(ctx)
    const hitCount = rr(80,900)
    const smallCount = rr(2,10)
    return {
    type: 'Exfiltration', source: 'DLP', severity: 'Low',
    title: 'Unusual after-hours printing of classified material',
    description: `${victimUser} printed ${hitCount} pages between 21:00 and 23:30 — classified design documents and the vendor contract file. Their print baseline is ${smallCount} pages per week; the printer is in the open-plan area, badge logs show they were alone on the floor.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 9100, protocol: 'RAW',
    hostname: 'printer-4f-east', username: victimUser,
    rawLog: `{"ts":"${logTs(600)}","user":"${victimUser}","printer":"4f-east (open plan)","pages":${hitCount},"window":"21:00-23:30","baseline":"${smallCount}/week","classes":["classified design","vendor contract"],"badge":"alone on floor","color":"yes (full detail)"}`,
    mitreId: 'T1567', mitreName: 'Exfiltration Over Physical Medium', mitreTactic: 'Exfiltration',
    groundTruth: 'True Positive',
    triageGuide: 'Paper is untracked after it leaves the tray — physical security needs to know tonight. Preserve the print log, badge records, and if the pattern fits a departure timeline, treat it as document theft in progress.',
    why: 'Print exfiltration dodges every digital DLP control: the data walks out on paper. The after-hours window, the classified content, and the 100x baseline form the pattern.',
    actions: ['Alert physical security the same night', 'Preserve print and badge logs', 'Engage HR with the document inventory', 'Consider follow-the-document marking for classified sets'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('insider-hr-file-access', 'Collection', 'Data Security', 'Medium', 5, (ctx) => {
    const victimUser = intUser(ctx)
    const hitCount = rr(20,300)
    const smallCount = rr(2,10)
    return {
    type: 'Collection', source: 'Data Security', severity: 'Medium',
    title: 'Unauthorized access to HR and executive files',
    description: `${victimUser} (engineering, no HR need) opened ${hitCount} files from the HR share (salary reviews, disciplinary letters) and the executive-compensation folder over ${smallCount} days — access via broken inheritance on one subfolder. No business reason on file; the browsing pattern is sequential (systematic reading).`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: 'file-hr-01', username: victimUser,
    rawLog: `{"ts":"${logTs(400)}","user":"${victimUser} (engineering)","share":"hr-confidential","files_opened":${hitCount},"window_days":${smallCount},"access_via":"broken inheritance (subfolder)","content":["salary reviews","disciplinary letters","exec comp"],"pattern":"sequential browsing","business_reason":"none on file"}`,
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    groundTruth: 'True Positive',
    triageGuide: 'This is primarily an ACCESS CONTROL failure with an opportunistic reader. Fix the inheritance, log the exact files read, and let HR/legal decide on the person. The systematic pattern implies intent, not wandering clicks.',
    why: 'Broken ACLs convert accidents into incidents: the access succeeded, so the question is intent. Sequential reading of sensitive personal data with no business reason is policy breach at minimum.',
    actions: ['Fix the folder inheritance; audit the whole share', 'Log exactly which files were opened', 'Hand the file list to HR and legal', 'Interview the user with a manager present'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('insider-share-deletion', 'Sabotage', 'DLP', 'Critical', 4, (ctx) => {
    const victimUser = intUser(ctx)
    const smallCount = rr(3,20)
    const eventCount = rr(200,5000)
    const tinyCount = rr(1,3)
    return {
    type: 'Sabotage', source: 'Data Security', severity: 'Critical',
    title: 'Mass deletion of project shares by a departing admin',
    description: `${victimUser} (sysadmin, last day tomorrow) deleted ${smallCount} project shares and ${eventCount} files across the engineering volume — recursive delete from a Domain Admin session, ${rr(2, 20)} minutes of activity, backup jobs for those shares were disabled ${tinyCount} days ago by the same account.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: 'file-eng-01', username: victimUser,
    rawLog: `{"ts":"${logTs(10)}","user":"${victimUser} (sysadmin, last day -1)","action":"recursive share delete","shares":${smallCount},"files":${eventCount},"volume":"engineering","session":"Domain Admin","prior":"backup jobs for these shares disabled ${tinyCount}d ago by same account","recycle":"bypassed (shift-delete pattern)"}`,
    mitreId: 'T1485', mitreName: 'Data Destruction', mitreTactic: 'Impact',
    groundTruth: 'True Positive',
    triageGuide: 'Stop the deletion in progress (kill the session), then treat it as sabotage with evidence: the disabled backups two days prior show premeditation. Restore from the surviving backup infrastructure; involve legal immediately.',
    why: 'Pre-delete backup disabling is the confession: the pattern (access, prep, destroy, last-day timing) is deliberate sabotage, not error. Recycle-bin bypass closes the accident explanation.',
    actions: ['Kill the session; disable the account', 'Restore from surviving backups; assess loss', 'Preserve ALL logs (premeditation evidence)', 'Involve legal and law-enforcement liaison'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('insider-public-paste', 'Exfiltration', 'DLP', 'Critical', 4, (ctx) => {
    const extIp = extPick(ctx)
    const count = rr(2,40)
    const smallCount = rr(1,10)
    return {
    type: 'Exfiltration', source: 'DLP', severity: 'Critical',
    title: 'Sensitive internal data found in a public paste site',
    description: `DLP web-crawl found ${count} pastes on ${pick(['pastebin', 'ghostbin', 'jsfiddle'])} containing internal data: API keys, database connection strings with credentials, and customer records matching our format. Posted from anonymized accounts over ${smallCount} days; at least one paste is indexed by search engines.`,
    srcIP: extIp, dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'dlp-crawler', username: 'unknown',
    rawLog: `{"ts":"${logTs(1000)}","found_at":"${pick(['pastebin.com', 'ghostbin.com'])}","pastes":${count},"contains":["live API keys","db conn strings + creds","customer records (our format)"],"posted_via":"anonymized accounts","indexed":"at least one paste search-indexed","age_days":${smallCount},"takedown":"in progress"}`,
    mitreId: 'T1567', mitreName: 'Exfiltration Over Web Service', mitreTactic: 'Exfiltration',
    groundTruth: 'True Positive',
    triageGuide: 'Rotate every credential in the pastes NOW (they are public), request takedowns, and assume they are harvested. Then find the poster: correlate paste timestamps with insider activity and leak paths (exit interview season? contractor offboarding?).',
    why: 'Public posting is exfiltration with amplification: crawlers, threat actors, and search engines all take a copy. Live credentials in indexed pastes mean the exposure is already active.',
    actions: ['Rotate every exposed credential immediately', 'Request takedowns; document for regulators', 'Correlate paste times with employee events', 'Scan for the data source (which system leaked it)'],
    enrichment: enrichmentFor('malicious'),
    }
  }),

  // ---------------- DATA & INSIDER — NOISE ----------------
  mk('noise-finance-report-run', 'Operations', 'DLP', 'Low', 6, (ctx) => {
    const eventCount = rr(200,3000)
    const count = rr(5,60)
    return {
    type: 'Operations', source: 'DLP', severity: 'Low',
    title: 'Finance quarter-close bulk report run (scheduled job)',
    description: `The finance reporting service generated ${eventCount} reports and exported ${count} GB in the quarter-close window — scheduled job FIN-QC, service account, destination the finance share, exactly like the previous four quarters.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: 'fin-rpt-01', username: 'svc-finance-rpt',
    rawLog: `{"ts":"${logTs(200)}","job":"FIN-QC (quarter close)","service":"svc-finance-rpt","reports":${eventCount},"gb":${count},"destination":"finance share (documented)","history":"identical 4 prior quarters","approvals":"controller sign-off in place"}`,
    mitreId: 'T1560', mitreName: 'Archive Collected Data', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Mass export rules catch insiders; the scheduled finance job is the recurring legitimate bulk exporter. Service account, documented destination, and quarter-close history close it.',
    why: 'Quarter close IS a mass data event on the calendar. The service identity and destination stability are the anchors that separate it from human collection.',
    actions: ['Verify the FIN job schedule and history', 'Confirm the service account and destination', 'Close citing the controller sign-off'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-legal-discovery', 'Operations', 'DLP', 'Medium', 5, (ctx) => {
    const hitCount = rr(10,300)
    const ticketNo = rr(1000,9999)
    return {
    type: 'Operations', source: 'DLP', severity: 'Medium',
    title: 'Legal eDiscovery export under litigation hold',
    description: `The eDiscovery platform exported ${hitCount} GB of mailbox and share content for litigation matter L-${ticketNo} — under a documented legal hold, operated by the legal-ops service account, destination the counsel vault, activity acknowledged by the general counsel office.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'ediscovery-01', username: 'svc-legal-ops',
    rawLog: `{"ts":"${logTs(500)}","matter":"L-${ticketNo}","platform":"eDiscovery (corporate)","gb":${hitCount},"hold":"documented legal hold","operator":"svc-legal-ops","destination":"counsel vault (encrypted)","ack":"general counsel office"}`,
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Discovery exports are legally mandated bulk collections — verify the matter id and the GC acknowledgment. The counsel-vault destination and legal-ops service account are the anchors.',
    why: 'eDiscovery looks exactly like mass collection because it is mass collection, under court supervision. The matter record and GC acknowledgment are the only discriminators.',
    actions: ['Verify the litigation matter and hold', 'Confirm the GC acknowledgment', 'Close citing the matter id'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-offboarding-handover', 'Operations', 'IAM', 'Low', 5, (ctx) => {
    const hitCount = rr(50,800)
    const ticketNo = rr(10000,99999)
    return {
    type: 'Operations', source: 'IAM', severity: 'Low',
    title: 'Departing employee data handover to the successor (HR-managed)',
    description: `The departure workflow transferred ${hitCount} files from the departing user to their successor — HR-managed process EXIT-${ticketNo}, manager-approved, files inventoried, destination the successor corporate account. The data stayed inside the estate.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: 'file-hr-01', username: 'svc-offboarding',
    rawLog: `{"ts":"${logTs(400)}","workflow":"EXIT-${ticketNo}","operator":"svc-offboarding (HR managed)","files_transferred":${hitCount},"approvals":"manager + HR","inventory":"generated (file list)","destination":"successor corporate account","data_stay":"inside estate"}`,
    mitreId: 'T1560', mitreName: 'Archive Collected Data', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The departure workflow is the sanctioned alternative to the insider-download pattern: same trigger event (resignation), opposite destination (successor, not personal). Verify the workflow id and approvals.',
    why: 'Resignation-flagged bulk transfers need review because of the insider pattern — the handover workflow provides the legitimate path: service account, inventory, manager approval, in-estate destination.',
    actions: ['Verify the EXIT workflow and approvals', 'Check the file inventory matches the transfer', 'Close citing the workflow id'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-archive-job', 'Operations', 'DLP', 'Low', 5, (ctx) => {
    const eventCount = rr(1000,50000)
    return {
    type: 'Operations', source: 'DLP', severity: 'Low',
    title: 'Retention archive job compressed and moved old files',
    description: `The retention service archived ${eventCount} files older than ${pick(['1 year', '3 years'])} into compressed archives on the cold tier — scheduled policy, service account, checksums verified, source files retained per policy (soft archive, not deletion).`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: 'file-arch-01', username: 'svc-retention',
    rawLog: `{"ts":"${logTs(700)}","job":"retention-policy ${pick(['1y', '3y'])}","service":"svc-retention","files_archived":${eventCount},"format":"compressed cold tier","checksums":"verified","source_files":"retained (soft archive)","policy_document":"records-management §4"}`,
    mitreId: 'T1560.001', mitreName: 'Archive via Utility', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Mass compression plus moves is staging-shaped but retention-shaped in fact: the scheduled service, verified checksums, and retained sources make it records management.',
    why: 'Archival is the legitimate bulk data movement of every enterprise. The service identity and the records policy are the discriminators from staging-for-exfiltration.',
    actions: ['Verify the retention schedule and policy', 'Confirm the service account ran it', 'Close citing the records policy'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-ds-dataset-pull', 'Operations', 'DLP', 'Low', 5, (ctx) => {
    const hitCount = rr(10,500)
    const ticketNo = rr(1000,9999)
    return {
    type: 'Operations', source: 'DLP', severity: 'Low',
    title: 'Data-science team pulled an approved dataset',
    description: `The ML platform pulled the ${pick(['customer-churn', 'fraud-features', 'demand-forecast'])} dataset (${hitCount} GB) from the warehouse to the ML workspace — the data-access request DAR-${ticketNo} covers this dataset and workspace, PII columns tokenized per the data-governance policy.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'ml-workspace', username: 'svc-ml-pipeline',
    rawLog: `{"ts":"${logTs(300)}","request":"DAR-${ticketNo}","dataset":"${pick(['customer-churn', 'fraud-features'])}","gb":${hitCount},"destination":"ml-workspace (approved)","pii":"tokenized per governance policy","requester":"data-science lead (approved)","retention":"90d workspace TTL"}`,
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Bulk warehouse pulls need the DAR trail: verify the request covers this dataset and destination, and that PII tokenization is on. ML work with governed data is the desired state.',
    why: 'Data science is the sanctioned mass consumer of warehouse data. The access request, the approved destination, and tokenized PII are what make a giant pull legitimate.',
    actions: ['Verify the DAR covers dataset and destination', 'Confirm PII tokenization applied', 'Close citing the data-access request'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-cloud-migration', 'Operations', 'Cloud Security', 'Medium', 5, (ctx) => {
    const hitCount = rr(100,999)
    const eventCount = rr(500,5000)
    return {
    type: 'Operations', source: 'Cloud Security', severity: 'Medium',
    title: 'Approved data migration to the cloud (bulk transfer window)',
    description: `Migration job MIG-${hitCount} is moving ${eventCount} GB to ${cloudAcct()} — change-approved window, encrypted transfer service, source data verified by checksums, progress dashboard live. The midnight-to-dawn schedule minimizes production impact.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'migration-01', username: 'svc-migration',
    rawLog: `{"ts":"${logTs(800)}","job":"MIG-${hitCount}","gb_total":${eventCount},"destination":"${cloudAcct()} (org account)","transfer":"encrypted service","checksums":"verified per batch","window":"change-approved (00:00-06:00)","dashboard":"live progress","rollback":"documented"}`,
    mitreId: 'T1567.002', mitreName: 'Exfiltration Over Web Service: Exfiltration to Cloud Storage', mitreTactic: 'Exfiltration',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Bulk egress to cloud is exfiltration-shaped by definition — the change window, encrypted service, and checksum verification are the authorization anchors. Verify the MIG ticket.',
    why: 'Migration is the sanctioned bulk exfiltration event of every cloud adoption. The change ticket and per-batch checksums distinguish it from theft.',
    actions: ['Verify the MIG change ticket and window', 'Confirm checksum verification per batch', 'Close citing the migration plan'],
    enrichment: enrichmentFor('clean'),
    }
  }),
]
