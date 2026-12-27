// ============================================================
// SOC Simulator — evidence builder (v10 investigation model)
// Generates the per-alert investigation bundle: raw logs, related
// events, category-specific evidence (email / identity / endpoint /
// network / cloud), MITRE mapping, response plan, correlation
// evidence and the analyst checklist. Dependency-free: also used
// by the detection engine mini-service.
// ============================================================

import {
  type AlertCategory, type AlertEvidence, type ChainContext, type Enrichment,
  type EventEntry, type LogEntry, type TimelineEvent, type ResponsePlan,
  type MitreEntry, type CorrelationEvidence, type EmailMeta,
  rr, pick, hex, isoMinus,
  HOSTNAMES, USERNAMES, MALICIOUS_DOMAINS,
} from './ids'
import { buildCorpContext } from './corp-context'

export interface AlertContentLite {
  type: string
  source: string
  severity: 'Critical' | 'High' | 'Medium' | 'Low' | 'Info'
  title: string
  description: string
  srcIP: string
  dstIP: string
  srcPort?: number | null
  dstPort?: number | null
  protocol: string
  hostname: string
  username: string
  rawLog: string
  mitreId: string
  mitreName: string
  mitreTactic: string
  enrichment: Enrichment
  /** v77 — the corp-context builder keys authorization records off it */
  groundTruth: 'True Positive' | 'False Positive' | 'Benign True Positive'
}

export interface EvidenceInput {
  key: string
  a: AlertContentLite
  ctx?: ChainContext
  chainId?: string
  chainLabel?: string
  createdAt: string // detection time (ISO)
}

// ---------------- helpers ----------------

function domainFrom(raw: string): string {
  for (const d of MALICIOUS_DOMAINS) if (raw.includes(d)) return d
  const m = /(?:hxxp:\/\/|https?:\/\/)?([a-z0-9][a-z0-9-]*\.(?:com|net|org|xyz|info|top))/.exec(raw)
  return m ? m[1] : pick(MALICIOUS_DOMAINS)
}

function hashFrom(raw: string): string | null {
  const m = /[a-f0-9]{64}/.exec(raw)
  return m ? m[0] : null
}

const sha = () => hex(64)

function ev(id: string, offsetSec: number, createdAt: string, name: string, details: string): EventEntry {
  return { id, ts: isoMinus(createdAt, offsetSec), name, details }
}

function tl(offsetSec: number, createdAt: string, actor: string, event: string, details?: string): TimelineEvent {
  return { ts: isoMinus(createdAt, offsetSec), actor, event, details }
}

function log(source: string, offsetSec: number, createdAt: string, text: string, level?: string): LogEntry {
  return { source, ts: isoMinus(createdAt, offsetSec), text, level }
}

// ---------------- response plans per category ----------------

function responseFor(cat: AlertCategory, a: AlertContentLite): ResponsePlan {
  const h = a.hostname, u = a.username, s = a.srcIP
  const base: Record<AlertCategory, ResponsePlan> = {
    'Email Security': {
      investigate: [
        `Identify ALL recipients of the message from the gateway transaction log (not just the first batch)`,
        `Determine who opened the email and who clicked the link or launched the attachment (proxy + endpoint telemetry)`,
        `Search endpoint telemetry for the attachment hash and payload domain across the whole estate`,
        `Check whether any user submitted credentials to a linked page`,
        `Review gateway logs for related campaigns from the same sender infrastructure`,
      ],
      contain: [
        `Purge all copies of the message from every mailbox (gateway search & destroy)`,
        `Block the sender domain, payload URL and attachment hash at gateway, proxy and DNS`,
        `Isolate any endpoint showing payload execution via EDR (keep running for memory evidence)`,
      ],
      eradicate: [
        `Remove dropped payloads, scheduled tasks and run keys from affected hosts`,
        `Reset credentials for every user who opened/clicked — assume harvested until proven otherwise`,
        `Re-check mail flow rules for attacker-created forwarding`,
      ],
      recover: [
        `Restore impacted mailboxes/users from clean state and re-enable accounts after reset`,
        `Re-scan affected endpoints and confirm EDR agents healthy and reporting`,
        `Heightened monitoring on the sender domain for re-registration (typosquat watch)`,
      ],
      escalate: `Escalate to Tier 2/IR immediately if payload EXECUTION or C2 contact is confirmed on any endpoint, or if a privileged mailbox is involved.`,
      closure: `Closure requires: recipient list, open/click/execution status per recipient, IOC block list (sender, URL, hash), purge confirmation, and credentials-reset log.`,
    },
    'Identity Security': {
      investigate: [
        `Compare BOTH sign-in sessions: IPs, devices, tokens, MFA claims and geolocation`,
        `Pull the last 30 days of authentication history for the account (${u}) — baseline vs anomaly`,
        `Inspect device details and device-trust state for each session`,
        `Examine MFA registration events — look for re-registration or new methods`,
        `Audit OAuth grants, mailbox rules and password/MFA changes made recently`,
        `Identify what the suspicious session ACCESSED — mail, files, admin portals`,
      ],
      contain: [
        `Revoke ALL sessions and refresh tokens for the account immediately`,
        `Force password reset and re-register MFA`,
        `Block the source IP ${s} at the identity provider and edge`,
      ],
      eradicate: [
        `Remove attacker-created OAuth grants, inbox rules and app passwords`,
        `Restore original MFA methods and verify recovery contact info unchanged`,
        `Hunt the initial compromise vector (AiTM phish, token theft, password spray)`,
      ],
      recover: [
        `Re-enable the account with new credentials + MFA and monitor first 72h sign-ins`,
        `Check for lateral accounts with the same compromise pattern`,
        `Review conditional-access policies — enforce device trust for privileged roles`,
      ],
      escalate: `Escalate to IR immediately for privileged/admin accounts, any sign of mailbox-rule exfil, or multiple affected accounts.`,
      closure: `Closure requires: session comparison table, auth-history verdict, containment proof (session revocation + reset), OAuth/inbox-rule audit result and root cause.`,
    },
    'Endpoint Security': {
      investigate: [
        `Collect the full process tree on ${h} — parent chain, command lines, integrity levels`,
        `Pull the file hashes and sandbox verdicts for every dropped/written artifact`,
        `Review registry persistence (Run keys, scheduled tasks, services) created in the window`,
        `Check network connections from the host — C2 beacons, unusual destinations`,
        `Determine scope: search EDR estate for the same hashes/TTPs on other hosts`,
      ],
      contain: [
        `Network-isolate ${h} via EDR (keep the OS running to preserve memory evidence)`,
        `Block the payload hash and C2 infrastructure at proxy/DNS/firewall`,
        `Capture memory and triage package before remediation`,
      ],
      eradicate: [
        `Delete implants, dropped files, persistence artifacts and rogue accounts`,
        `Rotate credentials used on or exposed from ${h} (prioritize ${u})`,
        `Close the initial access vector or you WILL be re-compromised`,
      ],
      recover: [
        `Rebuild from verified-clean image if system binaries were touched`,
        `Validate EDR agent, logging and monitoring restored and reporting`,
        `Heightened monitoring for re-compromise with the same TTPs`,
      ],
      escalate: `Escalate to IR for ransomware behavior, credential theft tooling, or any sign of lateral movement beyond ${h}.`,
      closure: `Closure requires: process tree, artifact list + verdicts, persistence check result, containment timestamp, scope statement (1 host vs estate) and credentials rotated.`,
    },
    'Network Security': {
      investigate: [
        `Pull full flow records for ${s} — first seen, last seen, protocol mix, byte/packet profile`,
        `Resolve and reputation-check every domain contacted; capture DNS query patterns`,
        `Fingerprint the traffic (JA3, user-agent, beacon interval/jitter) against known tooling`,
        `Identify ALL internal hosts that contacted the same infrastructure`,
        `Capture PCAP of live channels BEFORE blocking`,
      ],
      contain: [
        `Block ${s} and associated domains at firewall, proxy and DNS resolver`,
        `Quarantine affected hosts at the NAC/EDR level`,
        `Sinkhole the C2 domain if you control DNS`,
      ],
      eradicate: [
        `Remove the implant causing the traffic (endpoint team follow-up on each beaconing host)`,
        `Hunt historically for the same infrastructure across 30/60/90-day log retention`,
        `Block sibling infrastructure (netblocks, registrant, certificate serial)`,
      ],
      recover: [
        `Re-enable connectivity gradually with monitor rules for the blocked indicators`,
        `Confirm beaconing has ceased on all previously affected hosts`,
        `Feed extracted IOCs to the SIEM and TI platform`,
      ],
      escalate: `Escalate to IR if beaconing correlates with an active implant on a critical asset, or if DDoS saturates a service tier.`,
      closure: `Closure requires: flow evidence, infrastructure block list, host-by-host beacon status, PCAP reference and detection-rule tuning notes.`,
    },
    'Web Security': {
      investigate: [
        `Extract the full request set from ${s}: URLs, parameters, user-agents, response codes`,
        `Determine whether any exploit attempt RETURNED 200/500 (probe vs success)`,
        `Review application + DB logs on ${h} for matching timestamps and errors`,
        `Check whether data was read/modified, or only probed`,
        `Search for other sources running the same pattern (tooling fingerprints)`,
      ],
      contain: [
        `Block the source IP and signatures at the WAF/CDN edge`,
        `Rate-limit or geo-fence the affected endpoint if appropriate`,
        `If exploitation is CONFIRMED: isolate ${h} and engage the application owner`,
      ],
      eradicate: [
        `Patch the vulnerable parameter/endpoint (input validation, parameterized queries)`,
        `Remove any webshell or injected content the scan/attack wrote`,
        `Rotate any DB/application credentials the exploit could reach`,
      ],
      recover: [
        `Re-test the fixed endpoint with the same payload (regression)`,
        `Validate WAF rule coverage (attack should now be blocked, not just alerted)`,
        `Heightened monitoring on ${h} for 7 days`,
      ],
      escalate: `Escalate to AppSec/IR on confirmed data access, webshell persistence or authentication bypass.`,
      closure: `Closure requires: request/response evidence, exploitation vs probe verdict, patch/WAF fix reference and re-test result.`,
    },
    'Cloud Security': {
      investigate: [
        `Pull the full CloudTrail/API event stream for the identity from first-seen time`,
        `Compare the API calls against the account's baseline — what is NEW behavior?`,
        `Enumerate what the identity could reach: roles, policies, resource inventory`,
        `Check for credential discovery (listing keys, secrets, SSM parameters) and staging`,
        `Determine whether data was accessed, copied or made public`,
      ],
      contain: [
        `Disable/rotate the exposed credential or access key immediately`,
        `Revoke active sessions/token for the cloud identity`,
        `Restrict the exposed resource (bucket/account policy) and enable access logs`,
      ],
      eradicate: [
        `Remove attacker-created resources (users, keys, roles, instances, functions)`,
        `Delete unauthorized IAM policy attachments and trust relationships`,
        `Find and fix the leak source (committed key, exposed secret, phishing)`,
      ],
      recover: [
        `Restore the resource configuration from known-good (IaC re-apply)`,
        `Validate CloudTrail/Config/logging agents are intact and complete`,
        `Scan the estate for other keys committed in the same location`,
      ],
      escalate: `Escalate to IR if data was accessed from an unrecognized network, admin roles were assumed, or logging was tampered with.`,
      closure: `Closure requires: API event timeline, resource-access verdict, key-rotation proof, leak-source fix and guardrail change (e.g. block public buckets).`,
    },
    'Data Security': {
      investigate: [
        `Identify the EXACT files/data types moved and their sensitivity classification`,
        `Establish the direction and destination: internal, sanctioned SaaS, or external`,
        `Correlate with job schedules, change tickets and the user's role (${u})`,
        `Review the user's recent activity: downloads, uploads, USB, print, cloud sync`,
        `Determine whether the transfer is ongoing RIGHT NOW`,
      ],
      contain: [
        `Suspend the transfer/channel (DLP block, disable sync client, cut the flow)`,
        `Revoke the session/token used for the transfer`,
        `If insider-suspected: preserve evidence first, then restrict access — do NOT tip off`,
      ],
      eradicate: [
        `Request deletion/DMCA takedown if data landed on an external service`,
        `Remove unauthorized access paths (personal cloud accounts, USB exceptions)`,
        `Close the policy gap that allowed the transfer`,
      ],
      recover: [
        `Re-classify and re-protect the affected data set (labels, encryption, access review)`,
        `Confirm normal business data flows are restored for legitimate processes`,
        `Tune the DLP policy: destination-awareness, volume baselines`,
      ],
      escalate: `Escalate to HR/Legal/IR immediately for confirmed insider exfiltration, regulated data (PII/PCI) or ongoing loss.`,
      closure: `Closure requires: data inventory moved, destination verdict (sanctioned vs external), volume, policy fix and, for insider cases, HR/Legal engagement record.`,
    },
    'Insider Threat': {
      investigate: [
        `Build the activity timeline for ${u} over the last 30 days — downloads, USB, uploads, access outside role`,
        `Correlate with HR signals: notice period, performance plan, role change (via SOC manager)`,
        `Verify authorization: is any of the activity covered by a change ticket or approved process?`,
        `Identify exactly what data was touched and its classification`,
        `Preserve evidence (EDR, mail, proxy, DLP) with chain-of-custody before any action`,
      ],
      contain: [
        `Coordinate with HR/Legal BEFORE restricting access — order of operations matters`,
        `Disable USB mass-storage / personal cloud for the user's endpoints`,
        `Revoke privileged sessions at the end of a planned access window`,
      ],
      eradicate: [
        `Remove access paths and exceptions the insider used`,
        `Recover or verify deletion of copied data where legally possible`,
        `Revoke API tokens and personal-device registrations`,
      ],
      recover: [
        `Transfer the user's responsibilities and access to their manager (business continuity)`,
        `Complete the access review of every system the account could reach`,
        `Document the case for HR/Legal with the evidence package`,
      ],
      escalate: `MANDATORY escalation to the SOC manager + HR/Legal on any confirmed insider activity — never confront the employee yourself.`,
      closure: `Closure requires: HR case reference, evidence package with chain-of-custody, data-impact statement and access-review completion.`,
    },
    'Vulnerability': {
      investigate: [
        `Validate the finding on ${h}: version banner, proof-of-concept check, reachability`,
        `Check asset criticality and exposure: internet-facing? contains sensitive data?`,
        `Review whether active exploitation exists in the wild (CISA KEV, vendor advisories)`,
        `Identify compensating controls (WAF rule, segmentation, EDR coverage)`,
      ],
      contain: [
        `Apply virtual patch/WAF rule for internet-facing systems where feasible`,
        `Restrict network access to the vulnerable service`,
      ],
      eradicate: [
        `Deploy the vendor patch or upgrade; verify version post-change`,
        `For unsupported systems: segment, replace or formally risk-accept with expiry`,
      ],
      recover: [
        `Rescan to confirm remediation; re-run the exploitation check`,
        `Update the vulnerability register and SLA clocks`,
      ],
      escalate: `Escalate to IT/AppSec owners per SLA: Critical/KEV = 24-48h, High = 7-14 days, per the vulnerability policy.`,
      closure: `Closure requires: patch/fix reference, post-remediation scan evidence and owner sign-off.`,
    },
    'Persistence': {
      investigate: [
        `Collect the artifact: task/service/run-key/account — creator, creation time, ACLs, binary path`,
        `Analyze the binary/script: hash, signature, sandbox detonation, C2 endpoints`,
        `Determine WHO/WHAT created it: correlate with deploy jobs, admins, prior alerts`,
        `Hunt the same artifact across the estate (EDR + SIEM retro-hunt)`,
        `Check for sibling persistence (attackers rarely plant only one)`,
      ],
      contain: [
        `Disable the task/service/account WITHOUT deleting (preserve forensic state)`,
        `Isolate ${h} if the binary is unsigned/malicious`,
        `Block the binary hash and C2 infrastructure`,
      ],
      eradicate: [
        `Delete the persistence artifact after evidence capture`,
        `Remove any additional implants the binary dropped`,
        `Rotate credentials exposed on the host`,
      ],
      recover: [
        `Verify the host is clean (full EDR scan + manual check of autoruns)`,
        `Monitor for re-creation of the same artifact — re-creation means active attacker`,
        `Add the artifact pattern to detection content`,
      ],
      escalate: `Escalate to IR immediately if the creator is an external/unknown principal, or the artifact is on a server/DC.`,
      closure: `Closure requires: artifact details, creator attribution, estate-wide hunt result, removal proof and detection gap note.`,
    },
    'AI Security': {
      investigate: [
        `Pull the full OTel GenAI span timeline for the session — model, tools called, token volumes`,
        `Recover the injected/poisoned content verbatim (ticket text, PR, MCP result, prompt)`,
        `Enumerate every tool call after the ingest point and mark which ones the user authored`,
        `Check egress: proxy + gateway bytes out for the session window`,
        `Review guard decisions (blocked vs engaged) and any bypass variants`,
      ],
      contain: [
        `Suspend the agent/session and revoke its tool credentials (email, web fetch, file access)`,
        `Quarantine the poisoned source (ticket/PR/registry entry) and block submitter accounts`,
        `Block external hosts the agent contacted pending review`,
      ],
      eradicate: [
        `Roll back poisoned registry/PR content and require two-person review on tool changes`,
        `Add instruction-shaped content scanning before agent context assembly`,
        `Rotate any credentials the agent could read (assume read = taken)`,
      ],
      recover: [
        `Re-enable the agent with hardened tool allowlists + output inspection`,
        `Replay the session to enumerate every action the injected text caused`,
        `Add the injection fingerprint to the guard rules and detection suite`,
      ],
      escalate: `Escalate to platform/security-engineering immediately if the agent performed data reads or egress, or if the poisoned source touched a production pipeline.`,
      closure: `Closure requires: span timeline, verbatim injected content, acted-on action list, revoked-credential list and the guard-rule change reference.`,
    },
    'Application & API Security': {
      investigate: [
        `Pull the gateway access log for the endpoint: source, rate, status codes, error ratios`,
        `Reconstruct the request pattern (enumeration? batching? signature anomalies?) across a longer window`,
        `Check the authorization decision path: which layer validated what (signature, audience, object ownership)`,
        `Quantify data served: records, data classes (PII/PAN), distinct tenants`,
        `Look for follow-on activity with the same token/session (persistence of access)`,
      ],
      contain: [
        `Revoke the token/session family and enforce the missing check (audience/ownership/idempotency) at the gateway`,
        `Rate-limit or temporarily disable the abused route`,
        `Block the source range pending case closure`,
      ],
      eradicate: [
        `Fix the root authorization bug in code review — not at one call site, at the layer`,
        `Rotate signing secrets if forgery/replay was possible`,
        `Purge cached leaky responses (CDN edge keys)`,
      ],
      recover: [
        `Verify the fix with a negative test per bypass class`,
        `Add gateway detection rules for the abuse pattern (alias counts, iss/tenant mismatch, replay windows)`,
        `Re-run the exposure assessment after the fix lands`,
      ],
      escalate: `Escalate immediately (breach clock) if cross-tenant data or PII/PAN was served, or if the abused path is payment-related.`,
      closure: `Closure requires: request-pattern evidence, served-data quantification, fix reference, negative-test proof and the detection-rule addition.`,
    },
    'Detection & Hunting': {
      investigate: [
        `Reproduce the detection-engineering question: which rule, which telemetry source, what expectation`,
        `Pull rule health: matches, unique entities, FP-rate estimate, last-modified author`,
        `Diff the rule against its repository version (drift breaks attribution)`,
        `Check coverage joins: which assets report for the technique, which do not and why`,
        `Correlate with hunt findings and incident history for the same technique`,
      ],
      contain: [
        `If a rule is broken: disable with a documented replacement path rather than leaving a noisy rule live`,
        `If telemetry is missing: pin the source owner and the expected feed contract`,
        `Freeze the affected detection logic from parallel edits during analysis`,
      ],
      eradicate: [
        `Ship the rule fix/tuning through review with test events (true + benign lookalike)`,
        `Restore the telemetry source or formally document the permanent gap`,
        `Retire dead rules — a catalogue of dead rules hides real gaps`,
      ],
      recover: [
        `Verify the rule fires on the true-positive corpus and stays quiet on the lookalike corpus`,
        `Update the coverage matrix so the gap is visibly closed`,
        `Record the tuning decision + rationale in the rule repository`,
      ],
      escalate: `Escalate to detection engineering leadership when a coverage gap matches an active threat-actor technique or an in-scope compliance requirement.`,
      closure: `Closure requires: rule-identity evidence, before/after match + FP stats, coverage-matrix delta and the repository merge reference.`,
    },
  }
  return base[cat]
}

// ---------------- checklists per category ----------------

function checklistFor(cat: AlertCategory): string[] {
  const map: Record<AlertCategory, string[]> = {
    'Email Security': [
      'Identify all recipients',
      'Determine who opened the email',
      'Find who clicked the link / opened the attachment',
      'Search endpoints for the attachment hash',
      'Check for credential submission',
      'Review related campaigns from same sender',
    ],
    'Identity Security': [
      'Compare the two sign-in sessions',
      'Review 30-day authentication history',
      'Inspect device details & trust state',
      'Examine MFA registration events',
      'Review OAuth grants & mailbox rules',
      'Determine privileged activity in session',
    ],
    'Endpoint Security': [
      'Collect full process tree',
      'Hash & sandbox all dropped artifacts',
      'Check registry / task / service persistence',
      'Review network connections from host',
      'Scope: search estate for same hashes',
    ],
    'Network Security': [
      'Pull full flow records for the source',
      'Reputation-check contacted domains',
      'Fingerprint traffic (JA3 / beacon interval)',
      'Identify all internal hosts involved',
      'Capture PCAP before blocking',
    ],
    'Web Security': [
      'Extract full request set (URLs, params, UA)',
      'Check for exploit success (200/500 responses)',
      'Correlate app & DB logs',
      'Search for same-pattern sources',
    ],
    'Cloud Security': [
      'Pull full API/CloudTrail event stream',
      'Compare against account baseline',
      'Enumerate reachable roles & resources',
      'Check for credential/staging discovery',
      'Determine data access & exposure',
    ],
    'Data Security': [
      'Identify exact data types moved',
      'Determine destination & direction',
      'Correlate with schedules & tickets',
      'Review user recent activity',
      'Confirm transfer ongoing status',
    ],
    'Insider Threat': [
      'Build 30-day user activity timeline',
      'Correlate HR signals via SOC manager',
      'Verify authorization (tickets/process)',
      'Identify data touched & classification',
      'Preserve evidence with chain-of-custody',
    ],
    'Vulnerability': [
      'Validate the finding on the asset',
      'Check asset criticality & exposure',
      'Review active exploitation (KEV)',
      'Identify compensating controls',
    ],
    'Persistence': [
      'Collect artifact details (creator, ACLs, path)',
      'Analyze the binary (hash, sandbox)',
      'Attribute the creator (deploy job vs attacker)',
      'Estate-wide retro-hunt for artifact',
      'Check for sibling persistence',
    ],
    'AI Security': [
      'Pull the full span timeline for the session',
      'Recover the injected content verbatim',
      'Enumerate tool calls after the ingest point',
      'Check egress volume for the session window',
      'Review guard decisions and bypass variants',
    ],
    'Application & API Security': [
      'Pull the gateway access log pattern',
      'Reconstruct the request shape across time',
      'Verify which authorization layer checked what',
      'Quantify served records and data classes',
      'Look for follow-on use of the same token',
    ],
    'Detection & Hunting': [
      'Reproduce the rule question and expectation',
      'Pull rule health and authorship',
      'Diff the rule against its repository version',
      'Check asset coverage for the technique',
      'Correlate with hunt findings and incidents',
    ],
  }
  return map[cat]
}

// ---------------- category metadata (defaults per key) ----------------

export interface KeyMeta {
  category: AlertCategory
  rule: string
  zone: string
  role: string
  confidence: string
  device?: string
}

const KEY_META: Record<string, KeyMeta> = {
  'ssh-bruteforce': { category: 'Network Security', rule: 'AUTH-SSH-FAIL-THRESHOLD', zone: 'DMZ', role: 'Internet-facing server', confidence: 'High', device: 'Linux server / OpenSSH 9.x' },
  'password-spray': { category: 'Identity Security', rule: 'IAM-SPRAY-MULTIUSER', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'High', device: 'Entra ID / ADFS federation' },
  'phishing-attachment': { category: 'Email Security', rule: 'EGW-SANDBOX-MACRO-NET', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'High', device: 'mail-gateway (SEG appliance)' },
  'phishing-url-click': { category: 'Email Security', rule: 'PROXY-CRED-PHISH-POST', zone: 'Internet egress', role: 'User workstation', confidence: 'High', device: 'Windows 11 23H2 workstation' },
  'malware-dropper': { category: 'Endpoint Security', rule: 'EDR-BEHAVIOR-DROPPER', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 23H2 workstation' },
  'c2-beacon': { category: 'Network Security', rule: 'NDR-BEACON-JITTER', zone: 'Internet egress', role: 'User workstation (beaconing)', confidence: 'High', device: 'Windows 11 23H2 workstation' },
  'dns-tunneling': { category: 'Network Security', rule: 'DNS-TUNNEL-ENTROPY', zone: 'Internal DNS', role: 'DNS resolver client', confidence: 'Medium', device: 'Corporate resolver upstream' },
  'ransomware': { category: 'Endpoint Security', rule: 'EDR-RANSOM-CANARY', zone: 'Internal corporate', role: 'File server (high value)', confidence: 'High', device: 'Windows Server 2022 file server' },
  'lateral-wmi': { category: 'Endpoint Security', rule: 'SIEM-LATERAL-WMI-REMOTE', zone: 'Internal corporate', role: 'Server fleet (admin plane)', confidence: 'Medium', device: 'Windows Server fleet (WMI)' },
  'lateral-psexec': { category: 'Endpoint Security', rule: 'EDR-PSEXEC-REMOTE-SVC', zone: 'Internal corporate', role: 'Server fleet (admin plane)', confidence: 'High', device: 'Windows Server fleet (SMB)' },
  'impossible-travel': { category: 'Identity Security', rule: 'IAM-IMPOSSIBLE-TRAVEL', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'High', device: 'Entra ID sign-in telemetry' },
  'kerberoasting': { category: 'Identity Security', rule: 'SIEM-KRB-RC4-BULK', zone: 'Internal corporate', role: 'Domain controller', confidence: 'High', device: 'Windows Server 2022 DC' },
  'data-exfil': { category: 'Data Security', rule: 'DLP-EXFIL-VOL-EXT', zone: 'Internet egress', role: 'Workstation / data host', confidence: 'High', device: 'Windows 11 workstation (DLP agent)' },
  'sqli': { category: 'Web Security', rule: 'WAF-SQLI-UNION-SELECT', zone: 'DMZ', role: 'Public web application', confidence: 'High', device: 'nginx + app tier (WAF fronted)' },
  'port-scan': { category: 'Network Security', rule: 'IDS-SCAN-PORTSWEEP', zone: 'DMZ', role: 'Internet-facing segment', confidence: 'Medium', device: 'IDS sensor (span port)' },
  'ddos': { category: 'Network Security', rule: 'NDR-VOL-DDOS-SYN', zone: 'Edge', role: 'Edge / load balancer', confidence: 'High', device: 'Edge router + scrubbing' },
  'cloud-key': { category: 'Cloud Security', rule: 'CLOUDTRAIL-FROM-NEW-ASN', zone: 'Cloud control plane', role: 'CI/CD service identity', confidence: 'High', device: 'AWS account (CloudTrail)' },
  'container-escape': { category: 'Cloud Security', rule: 'K8S-PRIV-POD-HOSTMOUNT', zone: 'Cloud workload', role: 'Kubernetes node', confidence: 'High', device: 'K8s node (containerd)' },
  'supply-chain': { category: 'Vulnerability', rule: 'SCA-MALICIOUS-DEP', zone: 'Build pipeline', role: 'CI/CD build runner', confidence: 'Medium', device: 'Jenkins runner (SCA scan)' },
  'insider-usb': { category: 'Insider Threat', rule: 'DLP-USB-MASSCOPY', zone: 'Internal corporate', role: 'User workstation', confidence: 'Medium', device: 'Windows 11 laptop (DLP agent)' },
  'priv-esc': { category: 'Endpoint Security', rule: 'SIEM-TOKEN-MANIP-SEDEBUG', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation' },
  'oauth-abuse': { category: 'Identity Security', rule: 'IAM-OAUTH-ILLEGAL-GRANT', zone: 'Identity plane', role: 'SaaS mailbox (OAuth)', confidence: 'High', device: 'M365 / Graph API' },
  'authorized-scan': { category: 'Network Security', rule: 'IDS-SCAN-PORTSWEEP', zone: 'Internal corporate', role: 'Vulnerability-management subnet', confidence: 'Medium', device: 'Nessus scanner (allowlisted)' },
  'batch-logins': { category: 'Identity Security', rule: 'AUTH-VOL-07', zone: 'Internal corporate', role: 'Batch processing server', confidence: 'Medium', device: 'Linux batch server' },
  'pentest': { category: 'Web Security', rule: 'WAF-SQLI-UNION-SELECT', zone: 'DMZ', role: 'Public web application', confidence: 'High', device: 'nginx + app tier (WAF fronted)' },
  'backup-exfil-lookalike': { category: 'Data Security', rule: 'DLP-EXFIL-VOL-EXT', zone: 'Internal corporate', role: 'Database server', confidence: 'Low', device: 'Windows Server 2022 DB host' },
  'marketing-blast': { category: 'Email Security', rule: 'EGW-PHISH-URL-09', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Low', device: 'mail-gateway (SEG appliance)' },
  // ---- new v10 templates ----
  'bec': { category: 'Email Security', rule: 'EGW-BEC-DISPLAYNAME-LOOKALIKE', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Medium', device: 'mail-gateway (SEG appliance)' },
  'email-spoofing': { category: 'Email Security', rule: 'EGW-SPF-FAIL-EXEC', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'High', device: 'mail-gateway (SEG appliance)' },
  'mfa-fatigue': { category: 'Identity Security', rule: 'IAM-MFA-PUSH-BOMBING', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'High', device: 'Entra ID sign-in telemetry' },
  'suspicious-powershell': { category: 'Endpoint Security', rule: 'EDR-PS-ENCODED-SCRIPTBLOCK', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Sysmon)' },
  'persistence-sched-task': { category: 'Persistence', rule: 'EDR-SCHEDTASK-SUSPICIOUS-CREATOR', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation' },
  'registry-autorun': { category: 'Persistence', rule: 'EDR-RUNKEY-NEW-VALUE', zone: 'Internal corporate', role: 'User workstation', confidence: 'Medium', device: 'Windows 11 workstation (Sysmon)' },
  'rogue-account': { category: 'Persistence', rule: 'SIEM-NEW-ADMIN-OUTOFBAND', zone: 'Internal corporate', role: 'Domain controller', confidence: 'High', device: 'Windows Server 2022 DC' },
  'xss': { category: 'Web Security', rule: 'WAF-XSS-SCRIPT-INJECT', zone: 'DMZ', role: 'Public web application', confidence: 'Medium', device: 'nginx + app tier (WAF fronted)' },
  'api-abuse': { category: 'Web Security', rule: 'APIGW-ENUM-SCRAPE-401', zone: 'DMZ', role: 'Public API gateway', confidence: 'Medium', device: 'API gateway (rate-limited)' },
  'cloud-suspicious-login': { category: 'Cloud Security', rule: 'CLOUDTRAIL-CONSOLE-NEW-GEO', zone: 'Cloud control plane', role: 'Cloud console identity', confidence: 'High', device: 'AWS console (CloudTrail)' },
  'public-storage': { category: 'Cloud Security', rule: 'CLOUD-BUCKET-PUBLIC-ACL', zone: 'Cloud storage', role: 'Object storage bucket', confidence: 'High', device: 'S3 bucket (CSPM scan)' },
  'mass-download': { category: 'Data Security', rule: 'DLP-DOWNLOAD-BULK-BASELINE', zone: 'Internal corporate', role: 'File server client', confidence: 'Medium', device: 'Windows 11 workstation (DLP agent)' },
  'insider-privilege': { category: 'Insider Threat', rule: 'UEBA-PRIVILEGE-OUT-OF-ROLE', zone: 'Internal corporate', role: 'User workstation / admin plane', confidence: 'Medium', device: 'Windows Server admin plane' },
  // ---- v13 benign-lookalike expansion ----
  'software-update-powershell': { category: 'Endpoint Security', rule: 'EDR-PS-ENCODED-SCRIPTBLOCK', zone: 'Internal corporate', role: 'User workstation', confidence: 'Low', device: 'Windows 11 workstation (RMM-managed)' },
  'new-hire-anomaly': { category: 'Identity Security', rule: 'UEBA-COLDSTART-ANOMALY', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'Low', device: 'Entra ID sign-in telemetry' },
  'vpn-geo-change': { category: 'Identity Security', rule: 'IAM-IMPOSSIBLE-TRAVEL', zone: 'Identity plane', role: 'Remote access (VPN/SSO)', confidence: 'Low', device: 'Entra ID sign-in telemetry' },
  'admin-psexec-legit': { category: 'Endpoint Security', rule: 'EDR-PSEXEC-REMOTE-SVC', zone: 'Internal corporate', role: 'Server fleet (admin plane)', confidence: 'Low', device: 'Windows Server fleet (SMB)' },
  'saas-oauth-approved': { category: 'Identity Security', rule: 'IAM-OAUTH-ILLEGAL-GRANT', zone: 'Identity plane', role: 'SaaS mailbox (OAuth)', confidence: 'Low', device: 'M365 / Graph API' },
  'devtools-api-testing': { category: 'Web Security', rule: 'APIGW-ENUM-SCRAPE-401', zone: 'DMZ', role: 'Public API gateway', confidence: 'Low', device: 'API gateway (rate-limited)' },
  // ---- v59 company-realistic noise expansion ----
  'vpn-mfa-flaky': { category: 'Identity Security', rule: 'VPN-MFA-FATIGUE-01', zone: 'Remote access', role: 'VPN gateway', confidence: 'Low', device: 'VPN gateway + IdP MFA feed' },
  'usb-charge-mount': { category: 'Data Security', rule: 'DLP-USB-MOUNT-UNENC', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'DLP endpoint agent' },
  'onboarding-lockout': { category: 'Identity Security', rule: 'IAM-LOCKOUT-03', zone: 'Identity plane', role: 'Domain controller', confidence: 'Medium', device: 'Active Directory / LDAP' },
  'patch-wave-fleet': { category: 'Endpoint Security', rule: 'EDR-MASS-SCRIPT-02', zone: 'Internal corporate', role: 'Endpoint fleet (deployment ring)', confidence: 'High', device: 'EDR + SCCM pipeline' },
  'cdn-intel-stale': { category: 'Network Security', rule: 'PROXY-TI-IP-MATCH', zone: 'Internet egress', role: 'Web proxy', confidence: 'Medium', device: 'Zscaler proxy + TI feed join' },
  'crm-quarter-export': { category: 'Data Security', rule: 'SAAS-DL-EXCESS-05', zone: 'SaaS tenant', role: 'CRM tenant (sanctioned)', confidence: 'Low', device: 'SaaS CASB integration' },
  'mail-autoresponder-links': { category: 'Email Security', rule: 'EGW-PHISH-04', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'Low', device: 'mail-gateway (SEG appliance)' },
  'legacy-scanner-bug': { category: 'Network Security', rule: 'IDS-LEGACY-SIG-MISFIRE', zone: 'Internal corporate', role: 'Observability appliance', confidence: 'Low', device: 'Perimeter IDS (legacy signatures)' },
  // ---- v14 playbook-coverage expansion ----
  'fw-exfil-volume': { category: 'Data Security', rule: 'FW-EGRESS-VOLUME-SKEW', zone: 'Internet egress', role: 'User workstation', confidence: 'High', device: 'Perimeter NGFW (Palo Alto)' },
  'ti-domain-hit': { category: 'Network Security', rule: 'PROXY-TI-DOMAIN-MATCH', zone: 'Internet egress', role: 'User workstation', confidence: 'High', device: 'Zscaler proxy + TI feed join' },
  'cryptojacking': { category: 'Endpoint Security', rule: 'EDR-PERF-CPU-MINER', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR perf)' },
  'av-disabled': { category: 'Endpoint Security', rule: 'EDR-DEFENDER-DISABLED', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Defender)' },
  'dga-callback': { category: 'Network Security', rule: 'DNS-DGA-NXDOMAIN-STORM', zone: 'Internal DNS', role: 'DNS resolver client', confidence: 'High', device: 'Corporate resolver upstream' },
  'nonstd-port': { category: 'Network Security', rule: 'NDR-NONSTD-PORT-EGRESS', zone: 'Internet egress', role: 'User workstation', confidence: 'High', device: 'NDR sensor (egress span)' },
  'vpn-takeover': { category: 'Identity Security', rule: 'VPN-FAILS-THEN-SUCCESS', zone: 'Remote access', role: 'Remote access (VPN)', confidence: 'High', device: 'GlobalProtect gateway' },
  'log-gap': { category: 'Endpoint Security', rule: 'SIEM-SOURCE-SILENT-HEARTBEAT', zone: 'Internal corporate', role: 'Server fleet', confidence: 'Medium', device: 'Splunk UF / ingestion health' },
  'log-cleared': { category: 'Endpoint Security', rule: 'SIEM-AUDIT-LOG-CLEARED-1102', zone: 'Internal corporate', role: 'Server fleet', confidence: 'High', device: 'Windows Event Forwarding' },
  'ti-ip-match': { category: 'Network Security', rule: 'NDR-TI-IP-MATCH-OUTBOUND', zone: 'Internet egress', role: 'Server fleet', confidence: 'High', device: 'NDR sensor + TI feed join' },
  'phish-campaign': { category: 'Email Security', rule: 'EGW-CAMPAIGN-BLAST-RADIUS', zone: 'Email perimeter', role: 'Email security gateway', confidence: 'High', device: 'mail-gateway (SEG retrospective)' },
  'smb-worm': { category: 'Endpoint Security', rule: 'NDR-SMB-PROPAGATION-SWEEP', zone: 'Internal corporate', role: 'Server fleet / workstations', confidence: 'High', device: 'NDR sensor (internal span)' },
  'service-install': { category: 'Persistence', rule: 'SIEM-SVC7045-TEMP-PATH', zone: 'Internal corporate', role: 'Server fleet', confidence: 'High', device: 'Windows Server (Event 7045)' },
  'rdp-unusual-source': { category: 'Identity Security', rule: 'SIEM-RDP-4624-T10-OFFPOLICY', zone: 'Internal corporate', role: 'Domain controller', confidence: 'High', device: 'Windows Server 2022 DC' },
  'malware-outbreak': { category: 'Endpoint Security', rule: 'EDR-HASH-HUNT-MULTIHOST', zone: 'Internal corporate', role: 'Workstation fleet', confidence: 'High', device: 'EDR estate (hash hunt)' },
  // ---- v16 playbook-completion expansion ----
  'fw-block-flood': { category: 'Network Security', rule: 'FW-DENY-SWEEP-VERTICAL', zone: 'Edge', role: 'Edge / perimeter firewall', confidence: 'High', device: 'Perimeter NGFW (Palo Alto)' },
  'file-download-execute': { category: 'Endpoint Security', rule: 'EDR-BROWSER-DROPPED-EXEC', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Chrome + EDR)' },
  'scheduled-egress-lookalike': { category: 'Network Security', rule: 'NDR-BEACON-JITTER', zone: 'Internet egress', role: 'User workstation (enrolled backup client)', confidence: 'Low', device: 'NDR sensor (egress span)' },
  'offhours-admin-session': { category: 'Identity Security', rule: 'UEBA-OFFHOURS-MASS-TOUCH', zone: 'Remote access', role: 'Server fleet (admin plane)', confidence: 'Low', device: 'VPN gateway + bastion' },
  'av-quarantine': { category: 'Endpoint Security', rule: 'EDR-AV-QUARANTINE-VERIFY', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Defender)' },
  // ---- v25 fix: the 24 GAPFILL_V24 keys shipped without KEY_META, so those
  // alerts rendered with undefined category/rule/confidence/zone/role, lost
  // the confidence risk-score modifier and showed empty evidence chips.
  // Registered here with the same rigor as every earlier generation. ----
  'rd-lookalike-domain': { category: 'Network Security', rule: 'TI-NEWLY-REGISTERED-BRAND', zone: 'Threat intel feeds', role: 'TI feed (pre-attack infrastructure)', confidence: 'Medium', device: 'TI aggregation (NRD feed)' },
  'rd-vps-staging': { category: 'Network Security', rule: 'TI-C2-TRACKER-STAGING', zone: 'Threat intel feeds', role: 'TI feed (C2 staging infra)', confidence: 'Medium', device: 'TI aggregation (C2 tracker)' },
  'rd-compromised-account': { category: 'Identity Security', rule: 'TI-CREDDUMP-ACTIVE-ACCOUNT', zone: 'Identity plane', role: 'Monitored corporate identity', confidence: 'High', device: 'Credential-monitor feed (breach watch)' },
  'rd-loader-tooling': { category: 'Endpoint Security', rule: 'TI-LOADER-FAMILY-TRACKER', zone: 'Threat intel feeds', role: 'TI feed (malware distribution)', confidence: 'Medium', device: 'TI aggregation (malware tracker)' },
  'recon-web-scanning': { category: 'Web Security', rule: 'WAF-RECON-PATH-PROBE', zone: 'DMZ', role: 'Public web application', confidence: 'Medium', device: 'WAF edge (rate limiter)' },
  'recon-ip-sweep': { category: 'Network Security', rule: 'FW-RANGE-SWEEP-SEQUENTIAL', zone: 'Edge', role: 'Edge / perimeter firewall', confidence: 'Medium', device: 'Perimeter NGFW (deny feed)' },
  'recon-tenant-enum': { category: 'Identity Security', rule: 'IAM-ENUM-ERROR-TIMING', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'High', device: 'Entra ID smart-lockout telemetry' },
  'recon-cert-transparency': { category: 'Network Security', rule: 'TI-CT-LOG-NAMESPACE-MATCH', zone: 'Threat intel feeds', role: 'Certificate-transparency monitor', confidence: 'Medium', device: 'CT log monitoring' },
  'disc-lan-port-sweep': { category: 'Network Security', rule: 'NDR-LAN-PORT-SWEEP', zone: 'Internal corporate', role: 'Internal segment (east-west)', confidence: 'Medium', device: 'NDR sensor (internal span)' },
  'disc-account-enum': { category: 'Endpoint Security', rule: 'EDR-ACCOUNT-DISCOVERY-ENUM', zone: 'Internal corporate', role: 'User workstation', confidence: 'Medium', device: 'Windows 11 workstation (EDR)' },
  'disc-ldap-group-enum': { category: 'Identity Security', rule: 'SIEM-LDAP-GROUP-ENUM', zone: 'Internal corporate', role: 'Domain controller', confidence: 'Medium', device: 'Windows Server 2022 DC (LDAP)' },
  'disc-share-discovery': { category: 'Network Security', rule: 'NDR-SMB-SHARE-ENUM', zone: 'Internal corporate', role: 'File server fleet (SMB)', confidence: 'Low', device: 'NDR sensor (internal span)' },
  'coll-mailbox-rule': { category: 'Email Security', rule: 'EGW-MAILBOX-RULE-CREATION', zone: 'Email perimeter', role: 'SaaS mailbox (OAuth)', confidence: 'High', device: 'M365 / Graph API audit' },
  'coll-staging-archive': { category: 'Data Security', rule: 'DLP-STAGING-ARCHIVE-CREATE', zone: 'Internal corporate', role: 'Workstation / data host', confidence: 'Medium', device: 'Windows 11 workstation (DLP agent)' },
  'coll-keylogger-artifacts': { category: 'Endpoint Security', rule: 'EDR-KEYLOG-ARTIFACTS', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR + Sysmon)' },
  'privesc-uac-bypass': { category: 'Endpoint Security', rule: 'EDR-UAC-BYPASS-PATTERN', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'privesc-kernel-exploit': { category: 'Endpoint Security', rule: 'EDR-KERNEL-EXPLOIT-PRIVESC', zone: 'Internal corporate', role: 'Linux server fleet', confidence: 'High', device: 'Linux server (auditd + EDR)' },
  'privesc-token-theft': { category: 'Endpoint Security', rule: 'EDR-TOKEN-MANIP-SEDEBUG', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Sysmon)' },
  'privesc-sudoers-tamper': { category: 'Endpoint Security', rule: 'SIEM-SUDOERS-TAMPER-WATCH', zone: 'Internal corporate', role: 'Linux server fleet', confidence: 'High', device: 'Linux server (sudoers watch)' },
  'impact-shadow-delete': { category: 'Endpoint Security', rule: 'EDR-VSS-DELETION-IMPACT', zone: 'Internal corporate', role: 'Server fleet (high value)', confidence: 'High', device: 'Windows Server (vssadmin watch)' },
  'impact-security-tools-killed': { category: 'Endpoint Security', rule: 'EDR-SECURITY-TOOL-TAMPER', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Defender)' },
  'impact-mass-encryption': { category: 'Endpoint Security', rule: 'EDR-CANARY-MASS-ENCRYPT', zone: 'Internal corporate', role: 'File server (high value)', confidence: 'High', device: 'Windows Server (canary files)' },
  'impact-account-lockout-wave': { category: 'Identity Security', rule: 'IAM-LOCKOUT-WAVE-UEBA', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'Medium', device: 'Entra ID / AD lockout telemetry' },
  'impact-db-manipulation': { category: 'Data Security', rule: 'DLP-DB-BULK-MANIPULATION', zone: 'Internal corporate', role: 'Database server', confidence: 'Medium', device: 'Database audit + DLP join' },
}

// ---------------- chain correlation evidence ----------------

function chainCorrelation(a: AlertContentLite, ctx: ChainContext | undefined, chainLabel: string | undefined): CorrelationEvidence[] {
  const d = domainFrom(a.rawLog)
  const out: CorrelationEvidence[] = []
  if (ctx) {
    out.push({ field: 'source/actor IP', value: ctx.extIP, confirmed: true, note: 'Same external IP observed across this campaign — confirmed relationship.' })
    if (a.rawLog.includes(ctx.domain)) {
      out.push({ field: 'attacker domain', value: ctx.domain, confirmed: true, note: 'Payload/C2 domain shared across the campaign alerts.' })
    }
    out.push({ field: 'target host', value: ctx.host, confirmed: true, note: 'Same internal host referenced by the campaign steps.' })
    out.push({ field: 'target user', value: ctx.user, confirmed: true, note: 'Same user identity involved across campaign steps.' })
  } else {
    out.push({ field: 'asset', value: a.hostname, confirmed: true, note: 'Same asset involved in the related alerts.' })
  }
  if (chainLabel) {
    out.push({ field: 'campaign', value: chainLabel, confirmed: true, note: 'Engine-emitted multi-stage sequence — step order implies progression.' })
  }
  out.push({ field: 'time window', value: 'single detection burst', confirmed: false, note: 'Suspected relationship: alerts fired close together. Timing alone does NOT prove the same actor.' })
  return out
}

// ---------------- main builder ----------------

/* ---------------- v79: the rest of the email channel ----------------
 * Per-template email evidence profiles for every Email Gateway template
 * that the v18 email block did not cover. Each profile mirrors the
 * template's OWN story (sender, subject, auth outcome, artifacts) — the
 * mailbox row and the raw log must never contradict each other. Fields
 * come from the raw log when present (from=, subject=, spf/dkim/dmarc=,
 * recipients=, to=); the profile fills the rest. */
interface EmailV79Profile {
  from: string
  /** RFC 9989: seeded RFC5321.MailFrom (envelope) identity for relay stories */
  envelopeFrom?: string
  replyTo?: string
  subject: string
  delivery: string
  /** auth outcome when the raw log carries no spf/dkim/dmarc= fields —
   *  each story KNOWS its own authentication intent (internal aligned
   *  noise vs spoofed attacks); defaulting everything to fail made
   *  benign mail read as hostile in the mailbox. 'none' = no SPF record /
   *  unsigned (the tiered corpus ships legitimately unsigned mail). */
  auth?: { spf?: 'pass' | 'fail' | 'none'; dkim?: 'pass' | 'fail' | 'none'; dmarc?: 'pass' | 'fail' | 'none' }
  attach?: Array<{ name: string; type: string; size: string; verdict: string }>
  urls?: Array<{ url: string; verdict: string }>
  mitre?: MitreEntry
  note?: string
}

export const EMAIL_V79_KEYS = new Set([
  'qr-phishing', 'html-smuggling', 'callback-phishing', 'bec-bank-detail', 'vendor-impersonation',
  'calendar-invite-phish', 'exec-impersonation', 'mail-autoresponder-links',
  'noise-newsletter-trackers', 'noise-phish-sim-click', 'noise-vendor-invoice-link',
  'noise-dmarc-report', 'noise-esign-service', 'noise-mailbox-full-autoresponder',
  // post-delivery mailbox RULE detections — the mailbox is where the rule
  // lives, so these belong in the queue too (rule-change records)
  'coll-mailbox-rule', 'mailbox-forward-rule', 'noise-shared-mailbox-rule',
  // v164/RFC 9989: the seeded third-party relay story
  'p1-dmarc-fail-vendor',
  // v72 merge fix: the v104 tiered corpus email stories — without these
  // the Mail & Malware queue starved for the whole p1/p2 mail tier
  'p1-phish-o365-lookalike', 'p1-phish-invoice-scam', 'p1-spam-burst-newsletter',
  'p1-phish-report-hr-benefits', 'p1-bec-ceo-fraud', 'p1-extortion-scam-email',
  'p1-phish-qr-code', 'p1-phish-shared-doc-lure', 'p1-phish-voicemail',
  'p1-phish-postal', 'p1-mailflood-reply-all', 'p1-bounce-backscatter',
  'p1-phish-ita-lookalike', 'p1-gmail-staff-personal', 'p1-phish-hr-payroll',
  'p1-newsletter-rss-overquota', 'p1-phish-exec-whaling', 'p1-phish-sms-registry',
  'p1-phish-calendar-invite', 'p1-phish-legacy-fax', 'p1-phish-survey-giftcard',
  'p1-mail-delayed-backlog', 'p1-holiday-card-vendor', 'p1-smtp-open-relay-test',
  'p1-mail-relay-internal-open', 'p2-bec-deepfake-call', 'p2-bec-vendor-bank-change',
  'p2-bec-tenant-email-spoof', 'p2-mail-endpoint-clickchain',
  // v602: the LLM-polished reply-chain hijack (2025-2026 BEC quality shift)
  'mail-llm-thread-hijack',
])

const EMAIL_V79_PROFILES: Record<string, EmailV79Profile> = {
  'mail-llm-thread-hijack': {
    from: 'Accounts Receivable <billing@{d}>',
    envelopeFrom: 'bounce@{d}',
    replyTo: 'finance-updates@{d}',
    subject: 'Re: Updated wire instructions for open invoice',
    delivery: 'delivered — fluent reply-chain hijack bypassed content filter',
    auth: { spf: 'fail', dkim: 'fail', dmarc: 'fail' },
    note: 'Reply-chain hijack mimics the prior thread tone and formatting, while envelope domain, Reply-To, and DMARC/DKIM alignment fail against the known vendor domain.',
  },
  // v164/RFC 9989: the long-standing vendor whose marketing platform relays
  // mail from a subdomain the corporate DMARC record never authorized —
  // SPF passes for the ENVELOPE domain but alignment fails, DMARC fails,
  // mail quarantined. The envelope identity travels for the evaluator.
  'p1-dmarc-fail-vendor': {
    from: 'updates@partner-web.example',
    envelopeFrom: 'updates@mx.vendor-mail.example',
    subject: 'Your monthly partner bulletin',
    delivery: 'quarantined by gateway — legitimate sender misconfiguration, prior weekly pattern',
    auth: { spf: 'pass', dkim: 'fail', dmarc: 'fail' },
    note: 'Envelope sender (Return-Path) is mx.vendor-mail.example while the visible From is partner-web.example — SPF passes for the relay domain but neither identifier aligns with the From org domain, so DMARC fails. The vendor\'s marketing platform signs with an unauthorized subdomain: configuration debt, not spoofing.',
  },
  'qr-phishing': {
    from: 'IT-Security <no-reply@{d}>',
    subject: 'Scan to re-verify your MFA',
    delivery: 'delivered — QR images bypass URL rewriting (no link to strip)',
    attach: [{ name: 'mfa-verify.png', type: 'QR code image (PNG)', size: '21.4 KB', verdict: 'QR decodes to hxxps://{d}/mfa — Microsoft look-alike credential form' }],
    urls: [{ url: 'hxxps://{d}/mfa', verdict: 'credential harvesting (decoded from QR) — phones bypass the proxy' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'The lure lives in an image so link filters see nothing; the decoded URL is the indicator.' },
    note: 'QR content only visible after image decode — gateway URL scanning saw zero links on this message.',
  },
  'html-smuggling': {
    from: 'DHL Tracking <tracking@{d}>',
    subject: 'Your shipment is on the way — details attached',
    delivery: 'delivered — static scan clean (no URL, no macro; payload assembled client-side)',
    attach: [{ name: 'shipment.html', type: 'HTML attachment', size: '182.7 KB', verdict: 'JS decodes base64 blob into ISO download at open — payload never existed in transit' }],
    mitre: { id: 'T1566.001', name: 'Phishing: Spearphishing Attachment', tactic: 'Initial Access', explanation: 'HTML smuggling: the browser assembles the payload locally, defeating static attachment scanning.' },
    note: 'Sandbox had to EXECUTE the HTML to see the ISO — static verdicts were clean, dynamic verdict is malicious.',
  },
  'callback-phishing': {
    from: 'GeekSquad Support <billing@{d}>',
    subject: 'Your renewal charge is scheduled — call to cancel',
    delivery: 'delivered — no links, no attachments (pure text social engineering)',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },  // spoofed sender
    urls: [],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Voice callback lure: the payload is the phone conversation, not a link.' },
    note: 'The +1-555 number in the body is the ONLY indicator — vishing operators answer and push remote-access tools.',
  },
  'bec-bank-detail': {
    from: '"Meridian Logistics (AP)" <remittance@{d}>',
    replyTo: 'payments.meridian@{d}',
    subject: 'RE: Invoice INV-4471 — updated remittance details',
    delivery: 'delivered — thread REPLAYS a genuine hijacked invoice thread (mailbox compromise)',
    attach: [{ name: 'Remittance_Update_Q4.pdf', type: 'PDF (bank letter)', size: '96.1 KB', verdict: 'clean file — the fraud is the content, not the file' }],
    urls: [{ url: 'hxxps://{d}/bank-update', verdict: 'fake bank-detail form — domain differs from real vendor by one character' }],
    mitre: { id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Replayed genuine thread from a compromised partner mailbox — trust is the attack.' },
    note: 'Domain is days old and differs from the REAL vendor domain by one character — compare sender against the ERP vendor master before any payment action.',
  },
  // v215 (A5): the BFSI vendor bank-detail BEC twin
  'bec-vendor-bank-detail': {
    from: '"AP Support (Vend0r Services)" <ap.support@{d}>',
    replyTo: 'payments.updated@{d}',
    subject: 'RE: Q3 invoice — bank update',
    delivery: 'delivered — thread replies in a genuine vendor thread but from a domain two characters off',
    attach: [{ name: 'Bank_Details_Update.pdf', type: 'PDF (bank letter)', size: '88.4 KB', verdict: 'clean file — the fraud is the bank-detail change, not the file' }],
    urls: [],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Reply-chain BEC against the finance lane — the vendor master change IS the payload.' },
    note: 'Domain age 6 days vs a 4-year vendor relationship; the vendor master change request cites THIS email — verify by callback to the registered number before any payment.',
  },
  'vendor-impersonation': {
    from: 'MDM Licensing <renewals@{d}>',
    subject: 'Annual license renewal — pay via portal to avoid lapse',
    delivery: 'delivered — registered-days-old look-alike of the real MDM vendor',
    urls: [{ url: 'hxxps://{d}/portal', verdict: 'card-skimming payment form — real vendor never bills by unsolicited link' }],
    mitre: { id: 'T1598.003', name: 'Phishing: Harvest via Website', tactic: 'Credential Access', explanation: 'Payment-portal skimmer — credential and card capture under vendor branding.' },
    note: 'Real MDM vendor invoices come through AP with a PO — an unsolicited portal link is the tell.',
  },
  'calendar-invite-phish': {
    from: 'Corporate Training <training@{d}>',
    subject: 'Mandatory: Security training re-enrollment',
    delivery: 'delivered + AUTO-ACCEPTED by calendar policy — meeting starts in minutes',
    urls: [{ url: 'hxxps://{d}/join', verdict: 'phishing page as the meeting "location" — rendered as a one-click join button' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'The calendar client launders the link into a trusted join button.' },
    note: 'Invite auto-accepted by policy — the "location" is the phishing URL; urgency built into the 5-minute meeting start.',
  },
  'exec-impersonation': {
    from: '"Jon Frasier (CEO)" <ceo.personal.42@{d}>',
    subject: 'I need this handled today — private',
    delivery: 'delivered — free-mail adjacent look-alike; display name IS the social engineering',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },  // free-mail adjacent look-alike
    urls: [],
    mitre: { id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'CEO display-name impersonation with urgency + confidentiality pressure for wire fraud.' },
    note: 'Reply-to differs from the corporate address; the request pattern (urgent, confidential, wire) is the BEC fingerprint.',
  },
  'mail-autoresponder-links': {
    from: 'various internal senders <*@corp.example>',
    subject: 'RE: Town-hall all-staff invite (auto-responses)',
    delivery: 'outbound wave — internal, SPF/DKIM aligned, direction-aware rule should exempt',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // internal aligned senders
    attach: [{ name: 'calendar.ics', type: 'iCalendar auto-response', size: '4.2 KB', verdict: 'clean — internal autoresponder with corporate SSO link' }],
    urls: [{ url: 'https://sso.corp.example/owa', verdict: 'benign — corporate SSO domain, internal direction' }],
    note: 'Direction (outbound) + internal aligned senders + corporate link = the benign fingerprint. Root cause: all-staff town-hall invite.',
  },
  'noise-newsletter-trackers': {
    from: 'Tech Weekly <news@{d}>',
    subject: 'Your weekly tech digest',
    delivery: 'delivered — legitimate subscription (consent logged)',
    urls: [
      { url: 'https://click.{d}/track?utm=weekly', verdict: 'tracking redirect — final destination benign (news sites)' },
      { url: 'https://news.{d}/article', verdict: 'benign destination after redirect hop' },
    ],
    note: 'SPF/DKIM/DMARC all pass, unsubscribe honored, subscriptions user-initiated — marketing, not phishing.',
  },
  'noise-phish-sim-click': {
    from: 'Awareness Program <no-reply@{d}>',
    subject: 'Invoice attached (simulation)',
    delivery: 'delivered by DESIGN — contracted simulation platform campaign',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // contracted vendor, aligned
    urls: [{ url: 'https://{d}/invoice/sim', verdict: 'training redirect — corporate awareness vendor, feeds the dashboard not IR' }],
    note: 'Domain belongs to the contracted simulation vendor (inventory check). Close and fix routing so sims bypass the SOC queue.',
  },
  'noise-vendor-invoice-link': {
    from: 'Nordwind Logistics <ar@{d}>',
    subject: 'Invoice NW-88231 — payment portal',
    delivery: 'delivered — contracted vendor, domain 6 years old, matches ERP vendor master',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // ERP vendor master match
    urls: [{ url: 'hxxps://pay.{d}/NW-88231', verdict: 'benign — portal recorded in the ERP vendor record for 4 years' }],
    note: 'Vendor + portal both verifiable against the ERP master. Fires the finance-link rule monthly — candidate for tuning.',
  },
  'noise-dmarc-report': {
    from: 'dmarc-report@{d}',
    subject: 'Report Domain: corp.example Submitter: {d}',
    delivery: 'delivered — RFC 7489 aggregate report (scheduled, expected volume)',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // machine mail, aligned
    attach: [{ name: 'corp.example!{d}!1611000000!1611086400.xml.gz', type: 'DMARC aggregate report (gzip XML)', size: '312 KB', verdict: 'clean — authentication telemetry, not mail content' }],
    note: 'Aggregate reports arrive on schedule from participating receivers — the bulk-sender rule misreads machine mail.',
  },
  'noise-esign-service': {
    from: 'DocuSign <dse@docusign.net>',
    subject: 'Completed: Please sign the master services agreement',
    delivery: 'delivered — contracted e-signature SaaS, SPF/DKIM/DMARC aligned',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // SaaS aligned
    urls: [{ url: 'https://na3.docusign.net/Signing/ViewDocument', verdict: 'benign — legitimate e-signature envelope' }],
    note: 'Vendor domain is the contracted e-sign service — embedded links are envelope views. Whitelist candidate.',
  },
  'noise-mailbox-full-autoresponder': {
    from: '"Out of Office" <newsletter@{d}>',
    subject: 'Undeliverable — mailbox full (auto-response)',
    delivery: 'bounce wave — mailbox over quota, MTA generating NDR cascade',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // internal MTA bounces
    urls: [],
    note: 'NDR loop: one over-quota mailbox auto-responds to every list mail. Fix the quota, not the mail.',
  },
  // post-delivery rule-change detections: the "message" the analyst needs is
  // the RULE itself — from = the mailbox owner, subject names the rule
  'coll-mailbox-rule': {
    from: '{u}@corp.example (mailbox rule change)',
    subject: 'New-InboxRule: forward ALL inbound to external freemail',
    delivery: 'rule active — mail exfiltration in progress until the rule is removed',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // rule via authenticated EWS session
    urls: [],
    mitre: { id: 'T1114.003', name: 'Email Collection: Email Forwarding Rule', tactic: 'Collection', explanation: 'Auto-forward to an external freemail address is silent, continuous collection.' },
    note: 'Rule created 1-12h after an impossible-travel sign-in on the same account — the rule IS the second stage.',
  },
  'mailbox-forward-rule': {
    from: '{u}@corp.example (mailbox rule change)',
    subject: 'New-InboxRule: forward invoice|payment|bank mail to external domain',
    delivery: 'rule active — keyword-scoped forwarding to an external domain',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // compromised but authenticated session
    urls: [],
    mitre: { id: 'T1114.003', name: 'Email Collection: Email Forwarding Rule', tactic: 'Collection', explanation: 'Finance-keyword forwarding from a session in an unusual location — collection aimed at AP fraud.' },
    note: 'Creator session geo (SG/NL) does not match the user baseline; destination is external. Compare against delegation records.',
  },
  'noise-shared-mailbox-rule': {
    from: 'customer-invoices@corp.example (shared mailbox rule change)',
    subject: 'New-InboxRule: forward to assistant work mailbox',
    delivery: 'rule active — delegation-consistent (verify against the delegation record)',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // delegated corporate action
    urls: [],
    note: 'Creator holds explicit delegation; destination is the assistant corporate WORK mailbox from the corporate network — the benign fingerprint.',
  },

  // ============================================================
  // v104 tiered corpus — p1/p2 email-channel stories (v72 merge fix).
  // The tiered templates arrived without v79 evidence profiles, so the
  // Mail & Malware queue was empty for the whole p1/p2 mail tier.
  // Profiles stay faithful to each rawLog: the from/subject/recipients/
  // auth fields mirror what the gateway actually recorded.
  // ============================================================
  'p1-phish-o365-lookalike': {
    from: 'Microsoft 365 <security@{d}>',
    subject: 'Action required: secure message',
    delivery: 'quarantined by gateway — look-alike domain, SPF fail',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [{ url: 'hxxps://{d}/login', verdict: 'look-alike O365 credential page — domain differs from the real tenant by one character' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Credential harvest under Microsoft branding; the domain age (days) is the tell.' },
    note: 'Domain registered ~30 days before the wave — compare against the corporate tenant\'s genuine login host before release.',
  },
  'p1-phish-invoice-scam': {
    from: 'billing@{d}',
    subject: 'Unpaid invoice #13 — overdue',
    delivery: 'delivered — password-protected archive bypassed static extraction',
    auth: { spf: 'none', dkim: 'none', dmarc: 'fail' },
    attach: [{ name: 'Invoice_13.zip', type: 'ZIP (password-protected)', size: '512.3 KB', verdict: 'archive locked — sandbox could not extract; heuristic delivery, payload unverified' }],
    urls: [],
    mitre: { id: 'T1566.001', name: 'Phishing: Spearphishing Attachment', tactic: 'Initial Access', explanation: 'Password-protected archives defeat gateway AV unpacking; the password arrives in the body or a second mail.' },
    note: 'Finance-distribution targeting plus a locked archive is the classic AP-lure pattern — confirm against the ERP vendor master, never open with the supplied password.',
  },
  'p1-spam-burst-newsletter': {
    from: 'updates@{d}',
    subject: 'SharePoint-DocSync weekly digest',
    delivery: 'delivered — bulk sender, authenticated, list-unsubscribe present (false positive on burst heuristics)',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [{ url: 'https://{d}/unsubscribe', verdict: 'legitimate unsubscribe endpoint (List-Unsubscribe header verified)' }],
    note: 'Genuine bulk mail caught by the burst-volume rule: 14 copies in 10 minutes tripped a spam heuristic meant for snowshoe campaigns. Auth triad passes and precedence is bulk — release and tune the rule threshold.',
  },
  'p1-phish-report-hr-benefits': {
    from: 'HR Benefits <hr@{d}>',
    subject: 'Open enrollment closes TONIGHT — act now',
    delivery: 'purge-pending — reported by 11 recipients, cloned from the real benefits portal',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [{ url: 'hxxps://{d}/enroll', verdict: 'cloned benefits-portal login — credential harvester' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Seasonal HR pretext with deadline pressure; the enrollment window is the lure.' },
    note: 'Eleven user reports inside an hour — users recognized the domain. Purge remaining copies from mailboxes before the deadline spike drives more clicks.',
  },
  'p1-bec-ceo-fraud': {
    from: 'CEO <ceo.name@{d}>',
    replyTo: 'vendor-tcs-3@freemail.example',
    subject: 'Are you at your desk?',
    delivery: 'quarantined — display-name abuse, freemail reply-to mismatch',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [],
    mitre: { id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Display-name spoofing of the CEO with an external reply-to — the reply chain is the attack surface.' },
    note: 'The visible name is the CEO; the reply-to is a freemail drop box. No thread history exists — verify any payment request out-of-band before replying.',
  },
  'p1-extortion-scam-email': {
    from: 'm.patel@{d}>',
    subject: 'Your account was accessed — change your password now',
    delivery: 'delivered, then reported — mass extortion wave citing a 2017 breach password',
    auth: { spf: 'none', dkim: 'none', dmarc: 'fail' },
    urls: [],
    note: 'Sextortion boilerplate citing a real breached password from an old third-party dump — the password is from 2017 breach data, not corporate compromise. No webcam access exists; the wallet address is the only IOC worth blocklisting. Mass-mail to 150 staff.',
  },
  'p1-phish-qr-code': {
    from: 'IT Support <helpdesk@{d}>',
    subject: 'MFA re-enrollment required — scan to continue',
    delivery: 'quarantined — QR image carried no extractable link for URL rewriting',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    attach: [{ name: 'mfa-reset.png', type: 'QR code image (PNG)', size: '18.9 KB', verdict: 'QR decodes to hxxps://{d}/mfa — fake MFA reset portal harvesting tokens' }],
    urls: [{ url: 'hxxps://{d}/mfa', verdict: 'decoded from QR — credential + MFA-token capture (phones bypass the corp proxy)' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Quishing: the lure lives inside an image, invisible to link scanners.' },
    note: 'The body contains no clickable link at all — the QR is the only path. IT-branding pretext plus bypass-by-image is the pattern.',
  },
  'p1-phish-shared-doc-lure': {
    from: 'D0cUSign <notify@{d}>',
    subject: 'mike.o shared a document with you',
    delivery: 'quarantined — look-alike document-signing domain (zero substituting o)',
    auth: { spf: 'none', dkim: 'none', dmarc: 'fail' },
    urls: [{ url: 'hxxps://{d}/review', verdict: 'REVIEW DOCUMENT button resolves here — cloned document-review portal' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Document-sharing pretext with a typosquatted enterprise SaaS domain.' },
    note: 'The from-name uses a zero where the real service uses "o". Real sharing notifications link to the corporate tenant, not a fresh domain.',
  },
  'p1-phish-voicemail': {
    from: 'Voicemail <vm@{d}>',
    subject: 'You have 1 new voicemail',
    delivery: 'quarantined — voicemail HTML attachment resolved to a credential page',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    attach: [{ name: 'Voicemail.html', type: 'HTML attachment', size: '44.2 KB', verdict: 'opens a local form POSTing credentials to {d}/login' }],
    urls: [{ url: 'hxxps://{d}/login', verdict: 'credential capture endpoint — voicemail playback is the pretext' }],
    mitre: { id: 'T1566.001', name: 'Phishing: Spearphishing Attachment', tactic: 'Initial Access', explanation: 'HTML attachment phish under a voicemail pretext.' },
    note: 'No audio ever plays — the attachment is a pure credential form. Real voicemail notifications link to the UC platform, not an HTML file.',
  },
  'p1-phish-postal': {
    from: 'Delivery <no-reply@{d}>',
    subject: 'We missed you — reschedule delivery',
    delivery: 'quarantined — postal lure resolving to an infostealer dropper',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    attach: [{ name: 'tracking_setup.msix', type: 'MSIX package', size: '2.1 MB', verdict: 'infostealer family — signed-but-malicious package installer' }],
    urls: [{ url: 'hxxps://{d}/track', verdict: 'reschedule link — serves the malicious package' }],
    mitre: { id: 'T1204.002', name: 'User Execution: Malicious File', tactic: 'Execution', explanation: 'Package installer abuse — MSIX sideloading evades naive extension filters.' },
    note: 'The carrier brand is copied; the "tracking number" links to the drop. Domain is shared with the HR phish wave — one actor, two pretexts.',
  },
  'p1-mailflood-reply-all': {
    from: 'townhall-planning@corp.example (thread storm)',
    subject: 'RE: All-staff town hall — logistics',
    delivery: 'delivered — 216 replies in 15 minutes across 49 senders (benign storm)',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    note: 'Classic reply-all cascade: an all-staff thread, one "reply-all" answer, 49 participants piling on. Two unsubscribe replies confirm nobody is malicious. Benign — close as noise; consider a transport rule capping all-staff reply-all.',
  },
  'p1-bounce-backscatter': {
    from: 'MAILER-DAEMON@corp.example (backscatter wave)',
    subject: 'Undelivered Mail Returned to Sender',
    delivery: 'dropped at gateway — NDR flood from a spoofing run using our domain',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [],
    note: '70 NDRs in 30 minutes: an external spammer forged corp.example envelopes against a legacy external MX that rejects post-DATA instead of at the envelope stage, so the bounces come "from us". Our SPF fails for their IP — correctly. Backscatter, not compromise: no outbound mail queue growth on our side.',
  },
  'p1-phish-ita-lookalike': {
    from: 'IT Helpdesk <support@{d}>',
    subject: 'Critical update — support session required',
    delivery: 'quarantined — MSP look-alike pushing a remote-access installer',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    attach: [{ name: 'agent_setup.exe', type: 'PE installer', size: '8.4 MB', verdict: 'remote-access-family client — grants the operator interactive control' }],
    urls: [{ url: 'hxxps://{d}/support/agent_setup.exe', verdict: 'direct installer download under an IT-support pretext' }],
    mitre: { id: 'T1219', name: 'Remote Access Software', tactic: 'Command and Control', explanation: 'Socially engineered remote-tool install — the "support session" is attacker control.' },
    note: 'Remote-access-family tool delivered as a "support agent" — treat any unsolicited remote-session request as hostile until verified with the real MSP.',
  },
  'p1-gmail-staff-personal': {
    from: 'mail-policy@corp.example (gateway policy engine)',
    subject: 'Policy alert: personal-mail forwarding discovered',
    delivery: 'notify — 22 forwarders found sending to gmail.com/hotmail.com',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    note: 'Not a phish — a DLP/policy finding: 22 staff forwarding mail to personal accounts, pattern consistent with self-file-transfer and job search (no sensitive labels in the sample). Route to HR/policy review, not IR. Benign-cause: career-transition convenience.',
  },
  'p1-phish-hr-payroll': {
    from: 'Payroll <payroll@{d}>',
    subject: 'Confirm your direct-deposit details before Friday',
    delivery: 'quarantined — payroll pretext on a 16-day-old domain',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [{ url: 'hxxps://{d}/payroll', verdict: 'direct-deposit change form — bank-detail capture' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Payroll-diversion lure: capture bank details, then divert a salary payment.' },
    note: 'Direct-deposit "confirmation" is the payroll-diversion endgame — real payroll changes happen in the HR portal after SSO, never via emailed form.',
  },
  'p1-newsletter-rss-overquota': {
    from: 'ops-shared@corp.example (monitoring bridge)',
    subject: 'Monitoring digest — quota warning (36th message this hour)',
    delivery: 'throttled — automation loop: alert → mail → alert',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    note: 'Benign automation loop: a monitoring RSS bridge mails the shared ops inbox, the mailbox-quota alarm on that same inbox generates another alert, which is itself mailed — 36 messages/hour. Fix is in the bridge config (dedupe + rate-limit), not in security response.',
  },
  'p1-phish-exec-whaling': {
    from: 'Legal <deals@{d}>',
    subject: 'Re: Project Falcon — signing package',
    delivery: 'quarantined — whaling attempt referencing an unannounced deal',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [{ url: 'hxxps://{d}/sign', verdict: 'fake document-signing page targeting the CFO' }],
    mitre: { id: 'T1566.003', name: 'Phishing: Spearphishing via Service', tactic: 'Initial Access', explanation: 'Whaling: deal-specific pretext aimed at an executive with signing authority.' },
    note: 'The subject references an unannounced M&A codename — either an insider leak or a guess. Escalate regardless of click outcome; the CFO is the target and the deal name is the credential.',
  },
  'p1-phish-sms-registry': {
    from: 'sms-gateway@corp.example (email-to-SMS relay)',
    subject: 'Your verification code: 448172',
    delivery: 'dropped duplicates — 57 code messages in 20 minutes (relay retry bug)',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    note: 'A 2FA code resend loop: the email-to-SMS relay retried each code 11 times. Nobody is attacking — but 57 code mails in inboxes is itself a risk (codes visible to anyone with mailbox access). Fix the relay retry; purge the codes.',
  },
  'p1-phish-calendar-invite': {
    from: 'People Team <hr@{d}>',
    subject: 'Invitation: Q3 bonus review @ 3 PM',
    delivery: 'recall pending — calendar invite with the lure in the LOCATION field',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [{ url: 'hxxps://{d}/review', verdict: 'location-field link — body scanner saw nothing, link lives in the invite metadata' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Calendar phish: the LOCATION field carries the URL, evading body scanning.' },
    note: 'Nine auto-accepts before recall — the invite landed on calendars with a link the body scanner never saw. Purge the event org-side; the lure is in the metadata.',
  },
  'p1-phish-legacy-fax': {
    from: 'fax-gw-branch@corp.example (legacy relay)',
    subject: 'FAX received from external party — 212 flagged items this month',
    delivery: 'released — legacy fax relay, years of identical history',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    attach: [{ name: 'fax_0044.tiff', type: 'TIFF image', size: '1.2 MB', verdict: 'clean image — the "encoded payload" flag is the fax encoder\'s high-entropy header, not malware' }],
    urls: [],
    note: 'The branch fax relay has produced this exact traffic for years; the entropy flag fires on TIFF headers. Benign — add the relay to the heuristic allowlist and retire the rule for this sender.',
  },
  'p1-phish-survey-giftcard': {
    from: 'People Team <hr@{d}>',
    subject: 'Complete your benefits survey — $50 gift card',
    delivery: 'quarantined — gift-card lure with a credential form',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [{ url: 'hxxps://{d}/survey', verdict: 'survey page with embedded credential form — harvests SSO logins for a promised gift card' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Incentive lure — a gift-card reward for "completing" a form that captures credentials.' },
    note: 'Same infrastructure as the payroll phish (cdn-metrics-js.top). The gift card is the pretext, the credential form is the payload.',
  },
  'p1-mail-delayed-backlog': {
    from: 'postmaster@corp.example (gateway queue)',
    subject: 'Delayed mail backlog flushing — 222 deferred messages',
    delivery: 'delivered in burst — upstream outage recovery, timestamps predate the flush',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    note: 'A 44-minute upstream outage deferred 222 messages; the queue flushed as a burst when service returned. Original timestamps predate the flush — the burst shape is the outage, not a campaign. Benign; verify queue drains to zero.',
  },
  'p1-holiday-card-vendor': {
    from: 'cards@{d} (real partner domain)',
    subject: 'Season\'s greetings from the Meridian team',
    delivery: 'released — recurring seasonal wave from verified partners',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [{ url: 'https://{d}/card', verdict: 'card-service redirect — marketing tracker, not malicious' }],
    note: '46 e-cards from genuine partner domains, recurring each season. Links route through a card-service with tracking pixels — a marketing pattern, not a lure. Benign with tracking caveats.',
  },
  'p1-smtp-open-relay-test': {
    from: 'postmaster@corp.example (gateway probe log)',
    subject: 'Open-relay probe rejected — 160 attempts from 203.0.113.88',
    delivery: 'rejected at gateway — relay enumeration, source blacklisted',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [],
    note: 'A spammer probed for open-relay: 160 RCPT TO attempts for external domains, all denied. The gateway is NOT an open relay — this is the proof. Source blacklisted; watch for follow-on from adjacent IPs.',
  },
  'p1-mail-relay-internal-open': {
    from: 'build-fleet-11@corp.example (internal relay abuse)',
    subject: 'Internal relay volume: 190 msgs/hour of marketing-shaped content',
    delivery: 'restricted + host scanning — service credential used to relay marketing',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    note: 'A build server holds a VALID service credential but relays marketing-shaped mail at 190/hour — either a misconfigured pipeline mailing on every build, or a compromised service account. Credential is valid (auth passes), the SCOPE is wrong. Restrict the relay scope and scan the host.',
  },
  'p2-bec-deepfake-call': {
    from: 'finance-approvals@corp.example (payment workflow record)',
    subject: 'Wire #15 approved by phone — callback verification FAILED',
    delivery: 'held — synthetic-voice indicators on the approval call',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    mitre: { id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Audio deepfake of the CFO authorizing a high-value wire — the phone channel is the attack.' },
    note: 'The "CFO" called to approve wire #15; voice analysis shows synthetic indicators and the mandated callback verification FAILED (number mismatch). Payment held. This is vishing + voice cloning — the email is only the workflow record. Verify out-of-band via a known number.',
  },
  'p2-bec-vendor-bank-change': {
    from: 'accounts-payable@corp.example (AP workflow record)',
    subject: 'Vendor-14 bank change request — caught at callback',
    delivery: 'held — payment stopped before disbursement',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    mitre: { id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Supplier thread hijack: a 7-month authentic thread carries a new bank-detail request.' },
    note: 'The reply chain is authentic — the vendor mailbox is COMPROMISED. The bank-change reply slid into a real 7-month thread; only the callback verification caught it (new account matches a mule network). Vendor-side incident: notify via phone, not the compromised thread.',
  },
  'p2-bec-tenant-email-spoof': {
    from: 'CEO <ceo@{d}> (display-name spoof)',
    subject: 'Quick favor — gift card purchases',
    delivery: 'quarantined + sender blocked — look-alike tenant domain',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [],
    mitre: { id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Tenant look-alike: the display name reads internal, the envelope domain is attacker-controlled.' },
    note: 'The signature is a cloned corporate template and the display name is the CEO — but the envelope domain is a look-alike tenant (teamviewer-support.info) with zero alignment. Classic gift-card BEC. Block the domain; the ask is the tell.',
  },
  'p2-mail-endpoint-clickchain': {
    from: 'soc@corp.example (mail+EDR correlation)',
    subject: 'Phish → click → payload → C2: chain complete, blocked at stage 3',
    delivery: 'correlated alert — phish delivered, EDR blocked payload, firewall blocked C2',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [{ url: 'hxxps://{d}/login', verdict: 'original phish link (stage 1) — delivered 31 minutes before the click' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Full chain: phish → user click → payload execution → C2 callback — blocked at stages 3-4.' },
    note: 'The mail gateway missed it, the user clicked from fin-ws-14, the EDR behavior-blocked the payload, and the firewall killed the C2 callback. Defensive layers held — but the USER CLICKED: reset the credential, hunt the host for persistence anyway, and train/report the click.',
  },
}

export function buildEvidence(inp: EvidenceInput): AlertEvidence {
  const { key, a, ctx, chainId, chainLabel, createdAt } = inp
  const meta = KEY_META[key]
  const category: AlertCategory = meta?.category ?? 'Network Security'
  const d = domainFrom(a.rawLog)
  const h64 = hashFrom(a.rawLog)
  const u = a.username, h = a.hostname, s = a.srcIP, dst = a.dstIP

  /* ---- gold-standard campaign clock ----
   * For campaign-built alerts ctx.stageEventTs is the canonical time THIS
   * stage's main event happened (the training engine derives it from the
   * chain's step delays). Stage artifacts anchor on it, so every stage of a
n   * campaign tells the same chronological story. Singles anchor on createdAt
   * exactly as before. evt(sec) = `sec` seconds before the stage event
   * (negative sec = after it). */
  const anchor = ctx?.stageEventTs ?? createdAt
  const stageOffsetSec = ctx?.stageEventTs
    ? Math.max(1, Math.round((Date.parse(createdAt) - Date.parse(ctx.stageEventTs)) / 1000))
    : null
  const evt = (sec: number): string => isoMinus(anchor, sec)
  // time `sec` AFTER the stage's canonical event (campaign alerts) — or `sec`
  // BEFORE detection for singles. Both always land in the past vs createdAt.
  const after = (sec: number): string => stageOffsetSec != null ? isoMinus(anchor, -sec) : isoMinus(createdAt, sec)
  // one sha256 per generated binary per alert — reused across every artifact
  // that references it (EDR log, file metadata) so hashes never contradict
  // each other. Campaign chains pin it via ctx.dropperSha so the SAME binary
  // hash appears in the phishing stage (dropped file) and the dropper stage.
  const fileSha = ctx?.dropperSha ?? h64 ?? sha()

  const logs: LogEntry[] = [log(a.source, 0, createdAt, a.rawLog)]
  const events: EventEntry[] = []
  const attackTimeline: TimelineEvent[] = []
  const mitre: MitreEntry[] = [{
    id: a.mitreId, name: a.mitreName, tactic: a.mitreTactic,
    explanation: `${a.source} rule "${meta?.rule ?? 'detection'}" maps to this technique: ${a.mitreName} under the ${a.mitreTactic} tactic.`,
  }]
  const response = responseFor(category, a)
  const checklist = checklistFor(category)
  let email: AlertEvidence['email']
  let identity: AlertEvidence['identity']
  let endpoint: AlertEvidence['endpoint']
  let network: AlertEvidence['network']
  let file: AlertEvidence['file']
  let cloud: AlertEvidence['cloud']
  let relatedUsers: string[] = []
  let relatedAssets: string[] = []

  // ============ EMAIL ============
  if (key === 'phishing-attachment' || key === 'bec' || key === 'email-spoofing' || key === 'marketing-blast') {
    const recipients: string[] = []
    // data quality: the Email tab is the authoritative purge list — it must
    // agree with the raw log's recipients=<N> field (the description points
    // analysts here). Real usernames first, synthetic extras beyond the pool.
    const rawCount = key === 'phishing-attachment'
      ? parseInt(/recipients=(\d+)/.exec(a.rawLog)?.[1] ?? '16', 10)
      : undefined
    const n = key === 'bec' ? 2 : key === 'email-spoofing' ? rr(6, 14) : key === 'marketing-blast' ? 40 : rawCount ?? 16
    const pool = [...USERNAMES]
    for (let i = 0; i < Math.min(n, pool.length); i++) recipients.push(pool.splice(rr(0, pool.length - 1), 1)[0] + '@corp.example')
    for (let i = recipients.length; i < n; i++) recipients.push(`user${String(i + 1).padStart(2, '0')}@corp.example`)
    const attachName = key === 'bec' ? 'Invoice_Q4-remittance.pdf' : key === 'email-spoofing' ? '—' : key === 'marketing-blast' ? 'newsletter-q3.pdf' : 'PasswordReset.docm'
    const atype = key === 'phishing-attachment' ? 'Macro-enabled document (OOXML)' : key === 'bec' ? 'PDF (embedded link)' : 'PDF'
    const sandbox = key === 'phishing-attachment' ? 'MALICIOUS — macro spawns powershell download' : key === 'bec' ? 'clean file, link points to look-alike domain' : key === 'marketing-blast' ? 'clean' : 'not executed (gateway stripped)'
    // v18: real SEG queues mix authentication outcomes. A phishing wave where
    // EVERY message fails SPF/DMARC identically reads like a broken record —
    // rotate three realistic sender setups instead:
    //   0 = full spoof failure (baseline case)
    //   1 = SPF pass over compromised infra + DKIM fail → alignment fail
    //   2 = softfail + aligned DKIM → DMARC pass (authenticated ≠ safe!)
    const authVar = key === 'marketing-blast' ? 9 : key === 'phishing-attachment' ? rr(0, 2) : 0
    const auth = authVar === 9
      ? { spf: 'pass (aligned: corp.example)', dkim: 'pass (d=corp.example)', dmarc: 'pass' }
      : authVar === 1
        ? { spf: 'pass (sending IP inside sender SPF range — compromised infra)', dkim: 'fail (body hash mismatch — headers replayed)', dmarc: 'fail — alignment: neither identifier aligned (QUARANTINE RECOMMENDED)' }
        : authVar === 2
          ? { spf: `softfail (domain owner suggests ~all)`, dkim: `pass (d=${d} — DKIM-aligned)`, dmarc: 'pass (aligned via DKIM) — authentication ≠ safe, see sandbox verdict' }
          : { spf: 'fail (sending IP not in SPF)', dkim: 'none — no signature present', dmarc: 'fail — policy p=none (QUARANTINE RECOMMENDED)' }
    const authShort = { spf: auth.spf.split(' ')[0], dkim: auth.dkim.split(' ')[0], dmarc: auth.dmarc.startsWith('fail') ? 'fail' : auth.dmarc.split(' ')[0] }
    // v79: from= comes from the raw log when the template logged one —
    // variants can rewrite the sender, and a hardcoded from contradicted
    // the log on variant builds
    const logFrom = /from="([^"]+)"/.exec(a.rawLog)?.[1]
    email = {
      from: logFrom ?? (key === 'bec' ? `"Jonathan Frasier (CEO)" <j.frasier@corp-ceo.net>` : key === 'email-spoofing' ? `it-support@${d}` : key === 'marketing-blast' ? 'marketing@corp.example' : `"IT-Helpdesk" <it-helpdesk@${d}>`),
      replyTo: key === 'bec' ? 'payments.urgent@proton.me' : key === 'email-spoofing' ? `helpdesk@${d}` : undefined,
      subject: key === 'bec' ? 'URGENT: Process this wire before 3PM — confidential' : key === 'email-spoofing' ? 'Action required: mailbox quota exceeded' : key === 'marketing-blast' ? 'Your Q3 newsletter' : 'Urgent: Password reset required within 24h',
      messageId: `<${hex(12)}.${hex(8)}@${key === 'marketing-blast' ? 'corp.example' : d}>`,
      recipients,
      cc: key === 'bec' ? ['accounts.payable@corp.example'] : undefined,
      spf: auth.spf,
      dkim: auth.dkim,
      dmarc: auth.dmarc,
      deliveryStatus: key === 'email-spoofing' ? 'quarantined by gateway, 1 user released it' : 'delivered to all recipients before verdict',
      attachments: key === 'email-spoofing' ? [] : [{
        name: attachName, type: atype, size: key === 'phishing-attachment' ? '48.2 KB' : '182.7 KB',
        sha256: h64 ?? sha(), sandboxVerdict: sandbox,
      }],
      urls: key === 'bec'
        ? [{ url: `hxxps://corp-ceo-verify.com/wire?id=${hex(6)}`, verdict: 'credential/transaction fraud page — newly registered' }]
        : key === 'marketing-blast'
          ? [{ url: 'https://go.corp.example/q3-news', verdict: 'benign — corporate UTM shortener' }]
          : [{ url: `hxxp://${d}/gate.php`, verdict: 'payload download / C2 gate — active phishing infra' }],
    }
    logs.push(log('Email Gateway', 2, createdAt, `${isoMinus(createdAt, 2)} SEG delivery: mailfrom=<${email.from}> rcpt_count=${recipients.length} auth_results="spf=${authShort.spf} dkim=${authShort.dkim} dmarc=${authShort.dmarc}" verdict=${key === 'marketing-blast' ? 'deliver' : key === 'email-spoofing' ? 'quarantine' : 'deliver(late-detect)'} queue_id="${hex(10).toUpperCase()}"`))
    events.push(ev('SEG-4471', 3, createdAt, 'Gateway verdict flip — retro detection', `Sandbox detonation completed AFTER delivery (typical 60-120s detonation delay). Retro verdict: ${sandbox}. Retro-purge task created for ${recipients.length} mailboxes.`))
    events.push(ev('DIR-2201', 40, createdAt, 'Directory: recipient resolution', `Distribution/expansion resolved ${recipients.length} unique mailboxes across 3 departments — purge list attached to this alert.`))
    attackTimeline.push(
      // gold-standard campaign clock: stage 1 = delivery. Sent → delivered
      // (the stage event) → retro verdict → alert. Singles keep legacy offsets.
      stageOffsetSec != null && ctx?.campaignBaseTs
        ? { ts: isoMinus(ctx.campaignBaseTs, 120), actor: 'attacker', event: 'Email sent from compromised/look-alike infrastructure', details: `SPF ${key === 'marketing-blast' ? 'aligned' : authShort.spf}; message passed perimeter on reputation score` }
        : tl(120, createdAt, 'attacker', 'Email sent from compromised/look-alike infrastructure', `SPF ${key === 'marketing-blast' ? 'aligned' : authShort.spf}; message passed perimeter on reputation score`),
      stageOffsetSec != null && ctx?.campaignBaseTs
        ? { ts: ctx.campaignBaseTs, actor: 'attacker', event: `Delivered to ${recipients.length} mailboxes (campaign stage ${ctx.campaignStep}/${ctx.campaignSteps})`, details: 'Purge list = Email evidence tab' }
        : tl(100, createdAt, 'system', 'Sandbox detonation started', 'Attachment queued for dynamic analysis'),
      tl(0, createdAt, 'system', 'Gateway detection alert raised', 'Sandbox verdict flipped to malicious; alert raised'),
    )
    if (key === 'phishing-attachment') {
      file = {
        name: 'PasswordReset.docm', type: 'Macro-enabled OOXML document', size: '48.2 KB', sha256: h64 ?? sha(),
        verdict: 'Malicious — drops second stage', droppedPath: `C:\\Users\\${u}\\AppData\\Roaming\\Microsoft\\Templates\\svchost_update.exe`,
        sandbox: { score: 98, behaviors: ['WMI query for AV product (anti-analysis)', 'Creates scheduled task for persistence', 'Downloads payload from hxxp://' + d + '/gate.php', 'Injects into regsvr32.exe'] },
      }
      endpoint = {
        deviceId: `WS-${hex(6).toUpperCase()}`, os: 'Windows 11 23H2 (build 22631)', agentVersion: 'EDR 7.4.2',
        loggedInUser: u,
        processTree: [
          { pid: '4108', name: 'WINWORD.EXE', cmd: '"C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE" /n "PasswordReset.docm"', user: u, note: 'Opened the malicious attachment' },
          { pid: '5212', name: 'powershell.exe', cmd: 'powershell -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3...', parent: 'WINWORD.EXE (4108)', user: u, note: 'Spawned by document macro — encoded downloader' },
          { pid: '3312', name: 'svchost_update.exe', cmd: '"C:\\Users\\...\\Templates\\svchost_update.exe"', parent: 'powershell.exe (5212)', user: u, note: 'Dropped payload — currently under analysis' },
        ],
        files: [{ path: `C:\\Users\\${u}\\AppData\\Roaming\\Microsoft\\Templates\\svchost_update.exe`, sha256: ctx?.dropperSha ?? sha(), verdict: 'Trojan.Dropper (ConfuserEx packed)', action: 'quarantined by EDR on 1 of 3 hosts' }],
        registry: [{ key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run\\OneDriveSyncUpdate', value: '"...\\svchost_update.exe"', verdict: 'persistence added by payload' }],
        persistence: ['HKCU Run key: OneDriveSyncUpdate', 'Scheduled task: \\Microsoft\\Windows\\DiskDiagnostic\\diag_update (created by macro)'],
        sandboxVerdict: 'Malicious (score 98/100)',
      }
      network = {
        connections: [
          // victim workstation (ctx.intIP — NOT a hardcoded IP) downloads the
          // payload AFTER delivery (campaign: delivery+35s; singles: pre-detection)
          { ts: after(20), proto: 'TCP', src: ctx?.intIP ?? '10.0.2.55', dst: a.srcIP, dstPort: 80, info: `HTTP GET /gate.php — payload download (${d})`, verdict: 'C2/payload — malicious' },
          { ts: after(35), proto: 'TCP', src: ctx?.intIP ?? '10.0.2.55', dst: a.srcIP, dstPort: 443, info: 'TLS beacon, JA3 matches Cobalt Strike default', verdict: 'C2 — confirmed by JA3+intel' },
        ],
        dns: [{ ts: after(5), query: d, qtype: 'A', answer: a.srcIP, verdict: 'malicious — freshly registered' }],
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) powershell/7.3',
        bytesIn: 2_411_904, bytesOut: 184_320,
      }
      mitre.push(
        { id: 'T1204.002', name: 'User Execution: Malicious File', tactic: 'Execution', subTechnique: '.002', explanation: 'Requires a user to open the macro document — check who actually opened it.' },
        { id: 'T1059.001', name: 'Command and Scripting Interpreter: PowerShell', tactic: 'Execution', subTechnique: '.001', explanation: 'Encoded PowerShell spawned by the macro performs the payload download.' },
        { id: 'T1547.001', name: 'Boot or Logon Autostart Execution: Registry Run Keys', tactic: 'Persistence', subTechnique: '.001', explanation: 'Payload wrote an HKCU Run key for persistence (see Endpoint evidence).' },
      )
      relatedUsers = [u, ...recipients.slice(0, 4).map((r) => r.split('@')[0])]
      relatedAssets = [h, '10.0.2.55 (executing host)']
    }
    if (key === 'bec') {
      mitre.push({ id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Display-name spoofing of an executive to exploit internal trust for payment fraud.' })
      attackTimeline.push(tl(45, createdAt, 'attacker', 'Follow-up email sent', 'Attacker replied to own thread pressuring urgency ("before 3PM")'))
      relatedUsers = recipients.map((r) => r.split('@')[0])
      relatedAssets = [h]
    }
    if (key === 'email-spoofing') {
      mitre.push({ id: 'T1656', name: 'Impersonation', tactic: 'Initial Access', explanation: 'Direct domain spoofing with SPF fail — no compromise of the real domain required.' })
    }
  }

  // ============ EMAIL v79 — the rest of the email channel ============
  // v79 fix: the mailbox (Mail & Malware Triage) renders alerts that carry
  // evidence.email, but only 5 of 22 email-channel templates produced it —
  // the other 17 put their email context into rawLog strings only, so the
  // mailbox was empty for long stretches at every tier (39% of pool samples
  // at the default advance tier; the "try BUSY or STORM" hint was wrong —
  // intensity barely moves the share). Every Email Gateway source template
  // now emits structured email evidence faithful to its own story.
  if (EMAIL_V79_KEYS.has(key)) {
    const vFrom = a.rawLog.match(/from="([^"]+)"/)?.[1]
    const vSubject = a.rawLog.match(/subject="([^"]+)"/)?.[1]
    const vSpf = a.rawLog.match(/\bspf=(\w+)/i)?.[1]
    const vDkim = a.rawLog.match(/\bdkim=(\w+)/i)?.[1]
    const vDmarc = a.rawLog.match(/\bdmarc=(\w+)/i)?.[1]
    const rawDom = domainFrom(a.rawLog)
    const rcptMatch = a.rawLog.match(/recipients=(\d+)/)?.[1]
    const nRcpt = rcptMatch ? parseInt(rcptMatch, 10) : 1
    const toMatch = a.rawLog.match(/to="([^"]+)"/)?.[1]
    // shared helpers for this block
    const manyRcpt = (n: number): string[] => {
      const out: string[] = []
      const pool = [...USERNAMES]
      for (let i = 0; i < Math.min(n, pool.length); i++) out.push(pool.splice(rr(0, pool.length - 1), 1)[0] + '@corp.example')
      for (let i = out.length; i < n; i++) out.push(`user${String(i + 1).padStart(2, '0')}@corp.example`)
      return out
    }
    const profile = EMAIL_V79_PROFILES[key]
    const authLine = {
      spf: vSpf ?? profile?.auth?.spf ?? 'fail',
      dkim: vDkim ?? profile?.auth?.dkim ?? 'none',
      dmarc: vDmarc ?? profile?.auth?.dmarc ?? 'fail',
    }
    if (profile) {
      const fill = (s: string) => s.replace(/\{d\}/g, rawDom || d).replace(/\{u\}/g, u)
      const built: EmailMeta = {
        from: vFrom ?? fill(profile.from),
        replyTo: profile.replyTo ? fill(profile.replyTo) : undefined,
        subject: vSubject ?? fill(profile.subject),
        messageId: `<${hex(12)}.${hex(8)}@${rawDom || d}>`,
        recipients: toMatch ? [toMatch] : manyRcpt(nRcpt),
        spf: authLine.spf === 'pass' ? 'pass (aligned)' : authLine.spf === 'fail' ? 'fail (sending IP not in SPF)' : `${authLine.spf} — see raw headers`,
        dkim: authLine.dkim === 'pass' ? 'pass (signed)' : authLine.dkim === 'fail' ? 'fail (body hash mismatch)' : 'none — no signature present',
        dmarc: authLine.dmarc === 'pass' ? 'pass (aligned)' : authLine.dmarc === 'fail' ? 'fail — policy p=none (QUARANTINE RECOMMENDED)' : `${authLine.dmarc} — see SEG verdict`,
        deliveryStatus: profile.delivery,
        attachments: profile.attach?.map((at) => ({ name: at.name, type: at.type, size: at.size, sha256: h64 ?? sha(), sandboxVerdict: at.verdict })) ?? [],
        urls: profile.urls?.map((uu) => ({ url: fill(uu.url), verdict: uu.verdict })) ?? [],
        envelopeFrom: profile.envelopeFrom,
      }
      email = built
      logs.push(log('Email Gateway', 2, createdAt, `${isoMinus(createdAt, 2)} SEG delivery: mailfrom=<${built.from}> rcpt_count=${built.recipients.length} auth_results="spf=${authLine.spf} dkim=${authLine.dkim} dmarc=${authLine.dmarc}" queue_id="${hex(10).toUpperCase()}"`))
      if (profile.mitre) mitre.push(profile.mitre)
      if (profile.note) events.push(ev('SEG-4471', 3, createdAt, 'Gateway message detail', profile.note))
    }
  }

  // ============ IDENTITY / IAM ============
  if (key === 'batch-logins') {
    identity = {
      accountType: 'service account (ETL / directory sync)',
      privilegeLevel: 'read-only directory bind',
      authHistory: [
        { ts: isoMinus(createdAt, 1800), user: u, result: 'success', method: 'LDAPS bind (kerberos)', src: s, geo: 'Ashburn, US (internal DC)', note: 'scheduled nightly sync window' },
        { ts: isoMinus(createdAt, 900), user: u, result: 'success', method: 'LDAPS bind (kerberos)', src: s, geo: 'Ashburn, US (internal DC)', note: 'burst bind volume during batch job' },
      ],
      sessions: [{ id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 1800), status: 'active', src: s, geo: 'internal', device: h, trust: 'domain-joined server' }],
      mfa: { method: 'non-interactive service principal', registered: isoMinus(createdAt, 7776000), events: [{ ts: isoMinus(createdAt, 900), method: 'kerberos', result: 'bound cleanly', note: 'matches registered ETL schedule' }] },
      riskSignals: ['authentication volume above 7-day rolling mean', 'zero failed password attempts', 'single registered internal source IP'],
    }
    events.push(
      ev('LDAP-2889', 900, createdAt, 'High-volume LDAPS binds', `${u} issued elevated bind count from ${s} inside scheduled sync window — zero failures.`),
      ev('EID-8601', 60, createdAt, 'Service-principal baseline check', `Check CMDB/change schedule to confirm whether ${u} owns this batch window.`),
    )
    attackTimeline.push(
      tl(1800, createdAt, 'user', 'Scheduled bind wave started', `${u} from ${s}`),
      tl(0, createdAt, 'system', 'Volume threshold fired', meta?.rule ?? 'IAM rule'),
    )
    relatedUsers = [u]
    relatedAssets = ['dc-01', h]
  } else if (key === 'impossible-travel' || key === 'mfa-fatigue' || key === 'password-spray' || key === 'oauth-abuse') {
    const geo = a.enrichment.srcGeo
    const homeGeo = 'Ashburn, US (HQ)'
    const isFatigue = key === 'mfa-fatigue'
    const isSpray = key === 'password-spray'
    const isOauth = key === 'oauth-abuse'
    identity = {
      accountType: isSpray ? 'multiple user accounts (spray)' : u.startsWith('svc_') ? 'service account' : u === 'admin' ? 'privileged admin' : 'standard user',
      privilegeLevel: u === 'admin' ? 'Tier-0 equivalent (Global Admin, VPN admin)' : isSpray ? 'mixed — 3 of 40 accounts are privileged' : 'standard user + mailbox owner',
      authHistory: [
        { ts: isoMinus(createdAt, 600), user: u, result: 'success', method: isFatigue ? 'password + push MFA' : 'password + Windows Hello', src: '10.0.1.15', geo: homeGeo, note: 'baseline — corp device, trusted location' },
        { ts: isoMinus(createdAt, 2592000 - 7200), user: u, result: 'success', method: 'password + push MFA', src: '10.0.1.22', geo: homeGeo, note: '30d history: 100% HQ or VPN egress until today' },
        { ts: isoMinus(createdAt, 432000), user: u, result: 'success', method: 'password + push MFA', src: 'vpn-gateway NAT', geo: 'Frankfurt, DE (VPN)', note: 'approved business trip — matches HR travel record' },
        ...(isSpray ? [
          { ts: isoMinus(createdAt, 300), user: 'multiple (40 users)', result: 'failure' as const, method: 'password', src: s, geo, note: '1-3 attempts per user — spray pattern below per-user lockout' },
          { ts: isoMinus(createdAt, 240), user: '3 users', result: 'success' as const, method: 'password (no MFA on legacy protocol)', src: s, geo, note: '3 accounts lacked MFA/CA enforcement — compromised' },
        ] : [
          { ts: isoMinus(createdAt, isFatigue ? 200 : 480), user: u, result: 'success' as const, method: isFatigue ? 'password (MFA push sent, user DENIED 6 times)' : 'password + satisfied_by_claim (AiTM token)', src: s, geo, note: isFatigue ? 'attacker knows the password — relies on MFA push fatigue' : 'MFA bypassed via stolen session token' },
        ]),
      ],
      sessions: isOauth ? [
        { id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 7200), status: 'active', src: s, geo, device: 'unknown (Graph API client)', trust: 'unmanaged' },
        { id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 600), status: 'active', src: '10.0.1.15', geo: homeGeo, device: 'CORP-LT-4411', trust: 'hybrid-joined, compliant' },
      ] : [
        { id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, isFatigue ? 900 : 480), status: 'active', src: s, geo, device: isFatigue ? 'iPhone (push target) — attacker-initiated' : 'unknown device, no device claim', trust: 'unmanaged / untrusted' },
        { id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 600), status: 'active', src: '10.0.1.15', geo: homeGeo, device: 'CORP-LT-4411 (Windows 11, Intune compliant)', trust: 'hybrid-joined, compliant' },
      ],
      mfa: {
        method: isFatigue ? 'Push notification (Microsoft Authenticator)' : u === 'admin' ? 'FIDO2 key + Authenticator fallback' : 'Push notification',
        registered: isoMinus(createdAt, 7776000),
        events: isFatigue
          ? Array.from({ length: 8 }, (_, i) => ({ ts: isoMinus(createdAt, 600 - i * 30), method: 'push', result: i < 7 ? 'DENIED by user' : 'APPROVED (8th push — user fatigued)', note: i === 7 ? 'approval 30s after 7 denials — classic fatigue outcome' : undefined }))
          : isSpray
            ? [{ ts: isoMinus(createdAt, 240), method: 'n/a — legacy protocol', result: 'MFA NOT enforced on IMAP/basic auth', note: 'gap in conditional access' }]
            : [{ ts: isoMinus(createdAt, isFatigue ? 0 : 480), method: 'claim-based (AiTM token replay)', result: 'satisfied without interactive MFA', note: 'token minted from a real push the user approved elsewhere' }],
      },
      riskSignals: [
        isSpray ? 'distributed low-and-slow attempts across 40 accounts' : 'unfamiliar sign-in location (no 30-day history)',
        isSpray ? 'successes on legacy protocol without MFA' : 'new device_id + no device compliance claim',
        isSpray ? 'single source ASN across all attempts' : `${isFatigue ? '8 MFA pushes in 4 minutes, 7 denied then 1 approved' : 'MFA satisfied_by_claim — token replay pattern'}`,
        'sign-in risk score: HIGH (heuristic + ML ensemble)',
      ],
      oauthGrants: isOauth ? [
        { app: '"Mail Sync Backup" (unverified, single-tenant)', scope: 'Mail.ReadWrite, Mail.Send, Contacts.Read', grantedAt: isoMinus(createdAt, 5400), verdict: 'illicit consent — attacker-controlled app' },
        { app: 'Microsoft Teams (first-party)', scope: 'baseline', grantedAt: isoMinus(createdAt, 2592000), verdict: 'legitimate' },
      ] : undefined,
      privilegedActivity: u === 'admin' ? [
        'Created new admin account "svc_helper2" + assigned Global Reader',
        'Downloaded /audit/logs export (14 MB)',
        'Modified CA policy: excluded "svc_helper2" from MFA',
      ] : isOauth ? ['Mailbox inbox rule created: move messages from "finance" to RSS Feeds', 'Bulk message read via Graph API (2,341 items)'] : undefined,
      passwordChangedAt: isSpray ? undefined : isoMinus(createdAt, 86400 * 90),
      mfaChangedAt: isFatigue ? undefined : isoMinus(createdAt, 7776000),
    }
    logs.push(log('Identity Provider', 1, createdAt, `${isoMinus(createdAt, 1)} SignInLogs: user=${u} result=${isSpray ? 'spray (multi-user)' : 'success'} src=${s} geo="${geo}" device="${identity.sessions[0].device}" mfa="${identity.mfa.events[identity.mfa.events.length - 1].result}" risk=high tokens_active=2 correlation_id=${hex(12)}`))
    events.push(
      ev('EID-8610', 5, createdAt, 'Sign-in risk detection', `Entra ID Identity Protection flagged ${isSpray ? 'password spray across 40 accounts (3 succeeded)' : 'unfamiliar sign-in properties + atypical travel'} for ${u}. Risk level: HIGH.`),
      ev('EID-8615', 4, createdAt, 'Token issuance anomaly', isFatigue ? '8 push attempts in 4 minutes; approval followed 7 denials — MFA fatigue signature.' : 'Refresh token minted from AiTM replay — device claim absent. Sessions remain ACTIVE until revoked.'),
      ev('DIR-2245', 30, createdAt, 'Privileged activity (admin only)', u === 'admin' ? 'New account svc_helper2 created during suspicious session' : 'No privileged changes detected for this account'),
    )
    attackTimeline.push(
      tl(3600, createdAt, 'attacker', isSpray ? 'Spray campaign began from anonymizer ASN' : 'Initial access obtained (AiTM phish / leaked credential)', isSpray ? '40 accounts, 1-3 attempts each' : 'Credential + session token in attacker hands'),
      tl(600, createdAt, 'user', 'Legitimate sign-in from HQ', 'Baseline session — corp device, trusted network'),
      tl(isFatigue ? 200 : 480, createdAt, 'attacker', 'Suspicious sign-in from ' + geo, isFatigue ? 'Password correct; 7 MFA denials, then approval' : 'MFA bypassed via token replay'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'IAM rule'),
    )
    if (key === 'impossible-travel') {
      mitre.push(
        { id: 'T1078.004', name: 'Valid Accounts: Cloud Accounts', tactic: 'Stealth', subTechnique: '.004', explanation: 'Attacker is using the REAL account with a replayed session token — avoids tripping password checks.' },
        { id: 'T1621', name: 'Multi-Factor Authentication Request Generation', tactic: 'Credential Access', explanation: 'Applies to the MFA-fatigue variant: repeated push generation to wear the user down.' },
      )
    }
    relatedUsers = isSpray ? ['3 compromised users (see auth history)'] : [u]
    relatedAssets = ['azure-ad / SSO tenant', h]
  }

  // ============ ENDPOINT (EDR) ============
  if (key === 'malware-dropper' || key === 'ransomware' || key === 'lateral-psexec' || key === 'lateral-wmi' || key === 'priv-esc' || key === 'suspicious-powershell') {
    const isRw = key === 'ransomware'
    const isPs = key === 'suspicious-powershell'
    const isLat = key === 'lateral-wmi' || key === 'lateral-psexec'
    endpoint = {
      deviceId: `WS-${hex(6).toUpperCase()}`,
      os: isRw ? 'Windows Server 2022 (file server)' : 'Windows 11 23H2 (build 22631)',
      agentVersion: 'EDR 7.4.2',
      loggedInUser: u,
      processTree: isRw ? [
        { pid: '8120', name: 'svchost_update.exe', cmd: '"C:\\Users\\...\\Templates\\svchost_update.exe"', user: u, note: 'dropper from phishing campaign' },
        { pid: '8844', name: 'cmd.exe', cmd: 'cmd.exe /c vssadmin delete shadows /all /quiet', parent: 'svchost_update.exe (8120)', user: u, note: 'shadow copy deletion — ransomware staging' },
        { pid: '9012', name: 'encrypt_worker.exe', cmd: 'encrypt_worker.exe --mode fast --skip-docs C:\\Shares\\Finance', parent: 'cmd.exe (8844)', user: u, note: 'MASS FILE WRITE: 14,203 files modified in 4 min' },
      ] : isPs ? [
        { pid: '6220', name: 'explorer.exe', cmd: 'explorer.exe', user: u },
        { pid: '7014', name: 'WINWORD.EXE', cmd: 'WINWORD.EXE /n "QuarterlyReport.docm"', parent: 'explorer.exe (6220)', user: u, note: 'delivery vector' },
        { pid: '7288', name: 'powershell.exe', cmd: 'powershell -nop -w hidden -enc SQBFAFgAIAAo...', parent: 'WINWORD.EXE (7014)', user: u, note: 'encoded scriptblock — flag source' },
        { pid: '7312', name: 'net.exe', cmd: 'net group "Domain Admins" /domain', parent: 'powershell.exe (7288)', user: u, note: 'discovery — AD group enumeration' },
      ] : isLat ? [
        { pid: '3120', name: 'wmiexec/psexec pattern', cmd: key === 'lateral-wmi' ? 'wmiprvse.exe -Embedding (remote WMI exec from 10.0.2.55)' : 'PSEXESVC.exe installed as service by 10.0.2.55', user: 'SYSTEM', note: 'remote execution from compromised workstation' },
        { pid: '3400', name: 'cmd.exe', cmd: 'cmd.exe /c whoami >> \\\\filesrv-01\\admin$\\out.txt', parent: 'wmiprvse.exe (3120)', user: 'SYSTEM', note: 'command output exfil to admin share' },
      ] : [
        { pid: '4108', name: 'WINWORD.EXE', cmd: 'WINWORD.EXE /n "PasswordReset.docm"', user: u },
        { pid: '5212', name: 'powershell.exe', cmd: 'powershell -nop -w hidden -enc SQBFAFgA...', parent: 'WINWORD.EXE (4108)', user: u },
        { pid: '3312', name: 'svchost_update.exe', cmd: '"...\\Templates\\svchost_update.exe"', parent: 'powershell.exe (5212)', user: u, note: key === 'priv-esc' ? 'requested SeDebugPrivilege — token manipulation' : 'dropped payload' },
      ],
      files: isRw
        ? [{ path: 'C:\\Shares\\Finance\\*.xlsx → *.frsr', sha256: '—', verdict: 'encrypted in place (AES-256 + RSA pub key)', action: 'EDR killed encrypt_worker at 23% share coverage' }]
        : [{ path: `C:\\Users\\${u}\\AppData\\Roaming\\Microsoft\\Templates\\svchost_update.exe`, sha256: fileSha, verdict: 'Trojan.Dropper (ConfuserEx)', action: 'quarantined' }],
      registry: [{ key: 'HKCU\\...\\Run\\OneDriveSyncUpdate', value: '"...\\svchost_update.exe"', verdict: 'persistence' }],
      persistence: isRw ? ['Scheduled task: \\Ransomware\\encrypt (created 09:41)', 'Volume shadow copies DELETED (vssadmin)'] : ['HKCU Run key: OneDriveSyncUpdate'],
      sandboxVerdict: isRw ? 'Ransomware (score 100/100 — canary file touched)' : 'Malicious (score 96/100)',
    }
    network = {
      connections: isRw
        ? [{ ts: after(120), proto: 'SMB', src: ctx?.intIP ?? h, dst: '10.0.2.10', dstPort: 445, info: 'lateral SMB touch on db-server-02 admin shares', verdict: 'lateral movement attempt' }]
        : [{ ts: after(30), proto: 'TCP', src: ctx?.intIP ?? h, dst, dstPort: 443, info: `TLS to ${d || 'C2 infrastructure'}`, verdict: 'C2 — pending confirmation' }],
      // data quality: the C2 domain resolves to the C2 IP (dst) — never to the victim
      dns: d ? [{ ts: after(45), query: d, qtype: 'A', answer: dst, verdict: 'malicious' }] : undefined,
    }
    logs.push(log('EDR', 1, createdAt, `${isoMinus(createdAt, 1)} edr host=${h} user=${u} detection=${meta?.rule} severity=${a.severity} proc=${isRw ? 'encrypt_worker.exe' : 'powershell.exe'} action=${isRw ? 'terminated' : 'monitored'} filehash=${fileSha} first_seen=${evt(0)}`))
    events.push(
      { id: 'SYS-4688', ts: after(5), name: 'Windows Event 4688 — process creation', details: `${isRw ? 'encrypt_worker.exe' : 'powershell.exe -enc …'} spawned by parent WINWORD.EXE on ${h} (Sysmon EID 1: hash, parent chain captured).` },
      { id: 'SYS-3', ts: after(30), name: 'Sysmon EID 3 — network connection', details: `Connection to ${isRw ? '10.0.2.10' : dst}:${isRw ? 445 : 443} initiated by ${u}.` },
      { id: 'SYS-11', ts: after(15), name: 'Sysmon EID 11 — file write', details: isRw ? 'Mass file modification: 14,203 writes/4min on C:\\Shares\\Finance (canary touched at 09:44:12)' : 'Payload written to AppData\\Roaming\\Microsoft\\Templates\\' },
      { id: 'SYS-13', ts: after(35), name: 'Sysmon EID 13 — registry set', details: 'Run key OneDriveSyncUpdate created (persistence).' },
    )
    attackTimeline.push(
      stageOffsetSec != null && ctx?.campaignBaseTs
        ? { ts: ctx.campaignBaseTs, actor: 'attacker', event: 'Initial access via phishing payload', details: `Campaign stage 1 delivery — correlated email alert (this is stage ${ctx.campaignStep}/${ctx.campaignSteps})` }
        : tl(3600, createdAt, 'attacker', isLat ? 'Initial foothold on workstation (from earlier phishing alert)' : 'Initial access via phishing payload', 'Prior chain alert references this host'),
      stageOffsetSec != null
        ? { ts: evt(0), actor: 'attacker', event: 'Payload execution on ' + h, details: isRw ? 'Dropper launched encrypt_worker' : 'Encoded PowerShell execution' }
        : tl(300, createdAt, 'attacker', 'Payload execution on ' + h, isRw ? 'Dropper launched encrypt_worker' : 'Encoded PowerShell execution'),
      stageOffsetSec != null
        ? { ts: after(40), actor: 'attacker', event: isRw ? 'Shadow copies deleted; encryption started' : 'Discovery + persistence established', details: 'vssadmin delete shadows /all' }
        : tl(240, createdAt, 'attacker', isRw ? 'Shadow copies deleted; encryption started' : 'Discovery + persistence established', 'vssadmin delete shadows /all'),
      tl(0, createdAt, 'system', 'EDR detection fired', meta?.rule ?? 'EDR rule'),
    )
    if (isRw) {
      mitre.push(
        { id: 'T1490', name: 'Inhibit System Recovery', tactic: 'Impact', explanation: 'vssadmin delete shadows — hallmark ransomware preparation.' },
        { id: 'T1486', name: 'Data Encrypted for Impact', tactic: 'Impact', explanation: 'Mass in-place encryption with extension change.' },
      )
    } else if (isPs) {
      mitre.push({ id: 'T1027', name: 'Obfuscated Files or Information', tactic: 'Stealth', explanation: 'Base64-encoded (-enc) scriptblock hides the payload from string-based detection.' })
    } else if (isLat) {
      mitre.push({ id: 'T1021.006', name: 'Remote Services: Windows Remote Management', tactic: 'Lateral Movement', subTechnique: isLat ? '.006' : undefined, explanation: 'WMI/PsExec remote execution to pivot from the initial foothold.' })
    } else if (key === 'priv-esc') {
      mitre.push({ id: 'T1134', name: 'Access Token Manipulation', tactic: 'Privilege Escalation', explanation: 'SeDebugPrivilege request + token duplication indicates privilege escalation tooling.' })
    }
    relatedUsers = [u]
    relatedAssets = [h, ...(isRw ? ['10.0.2.10 (db-server-02 — lateral SMB)'] : [])]
  }

  // ============ NETWORK / NDR / IDS / DNS ============
  if (key === 'c2-beacon' || key === 'port-scan' || key === 'dns-tunneling' || key === 'ddos' || key === 'ssh-bruteforce' || key === 'authorized-scan') {
    const isBeacon = key === 'c2-beacon'
    const isScan = key === 'port-scan' || key === 'authorized-scan'
    const isDns = key === 'dns-tunneling'
    const isBf = key === 'ssh-bruteforce'
    const isDdos = key === 'ddos'
    network = {
      connections: isBeacon
        ? Array.from({ length: 6 }, (_, i) => ({ ts: isoMinus(createdAt, (6 - i) * 60), proto: 'TCP', src: ctx?.intIP ?? h, dst, dstPort: 443, info: `TLS heartbeat #${i + 1}, ${rr(180, 220)}B up / ${rr(20, 60)}B down`, verdict: 'beacon pattern' }))
        : isBf
          ? Array.from({ length: 5 }, (_, i) => ({ ts: isoMinus(createdAt, (10 - i) * 12), proto: 'SSH', src: s, dst, dstPort: 22, info: `auth attempt ${i + 1}: ${i < 4 ? 'failure (invalid password)' : 'SUCCESS as root'}`, verdict: i === 4 ? 'compromise confirmed' : 'brute force' }))
          : isDdos
            ? [{ ts: isoMinus(createdAt, 60), proto: 'TCP', src: 'multi-source (48,112 unique)', dst, dstPort: 443, info: 'SYN flood: 3.4 Mpps, 41 Gbps aggregate', verdict: 'volumetric DDoS' }]
            : [{ ts: isoMinus(createdAt, 60), proto: 'TCP', src: s, dst, dstPort: rr(20, 9000), info: isDns ? 'DNS over TCP — oversized TXT responses' : `probe/sweep traffic (${isScan ? 'allowlisted scanner' : 'unknown scanner'})`, verdict: isScan ? 'benign — authorized scanner' : 'suspicious' }],
      dns: isDns
        ? Array.from({ length: 4 }, (_, i) => ({ ts: isoMinus(createdAt, (5 - i) * 30), query: `${hex(24)}.data.${d}`, qtype: 'TXT', answer: `TXT len=${rr(180, 253)}`, verdict: 'high-entropy subdomains — tunneling' }))
        : isBeacon ? [{ ts: after(0), query: d, qtype: 'A', answer: dst, verdict: 'known C2' }] : undefined,
      ja3: isBeacon ? 'a0e9f5b6c2d1e8f7a3b2c1d0e9f8a7b6 (Cobalt Strike default profile)' : undefined,
      beacon: isBeacon ? { intervalSec: 60, jitterPct: rr(2, 8), count: rr(14, 90) } : undefined,
      bytesIn: isBeacon ? 84_224 : isDdos ? 0 : rr(900_000, 42_000_000),
      bytesOut: isBeacon ? 1_203_200 : isDdos ? 0 : rr(120_000, 4_200_000),
    }
    if (isBf) {
      logs.push(log('SSH daemon (target)', 0, createdAt, `${isoMinus(createdAt, 0)} sshd[1321]: Failed password for root from ${s} port ${rr(40000, 60000)} ssh2 — 214 failures in 6m, then: Accepted password for root from ${s}`))
      events.push(
        ev('AUTH-4768', 360, createdAt, 'Kerberos/SSH auth storm', `214 SSH failures from ${s} against root/admin/deploy within 6 minutes — threshold rule fired on #180.`),
        ev('AUTH-4624', 12, createdAt, 'Successful logon AFTER failures', `Accepted password for ROOT from ${s} — brute force succeeded. This escalates the alert from noise to confirmed compromise.`),
      )
      attackTimeline.push(
        tl(420, createdAt, 'attacker', 'SSH brute force started', 'Password list against root/admin/deploy'),
        tl(12, createdAt, 'attacker', 'Successful root authentication', 'Compromise of internet-facing server'),
        tl(0, createdAt, 'system', 'SIEM correlation fired', meta?.rule ?? 'auth threshold'),
      )
      mitre.push({ id: 'T1110.001', name: 'Brute Force: Password Guessing', tactic: 'Credential Access', subTechnique: '.001', explanation: 'Repeated password guesses over SSH; the successful logon is the critical escalation signal.' })
      relatedAssets = [dst]
    }
    if (isBeacon) {
      const dwellMin = Math.max(2, Math.round((stageOffsetSec ?? 5400) / 60))
      events.push(
        ev('NDR-3311', 300, createdAt, 'Beacon model triggered', `Periodic TLS flows ${ctx?.intIP ?? h} → ${dst}:443 every ~60s ±${network.beacon?.jitterPct}% jitter over ${dwellMin} min. Model score 0.97.`),
        ev('PROXY-1182', 280, createdAt, 'Proxy corroboration', 'Egress to fresh domain (registered ' + a.enrichment.whoisAge + '), category uncategorized, no prior org history.'),
      )
      attackTimeline.push(
        stageOffsetSec != null
          ? { ts: anchor, actor: 'attacker', event: 'Implant beaconing started (post-exploitation)', details: `Follows dropper execution on ${h} — campaign stage ${ctx?.campaignStep}/${ctx?.campaignSteps}` }
          : tl(5400, createdAt, 'attacker', 'Implant beaconing started (post-exploitation)', 'Follows earlier dropper execution on ' + h),
        tl(300, createdAt, 'system', 'NDR beacon model fired', 'Low-jitter periodic pattern'),
        tl(0, createdAt, 'system', 'Alert raised', meta?.rule ?? 'NDR rule'),
      )
      mitre.push({ id: 'T1071.001', name: 'Application Layer Protocol: Web Protocols', tactic: 'Command and Control', subTechnique: '.001', explanation: 'HTTPS beaconing to C2 over TLS 443 blends with normal web traffic.' })
      relatedAssets = [h]
    }
    if (isScan) {
      attackTimeline.push(
        tl(300, createdAt, isScan && key === 'authorized-scan' ? 'scanner (authorized)' : 'attacker', 'Port sweep began', `${rr(20, 100)} ports probed`),
        tl(0, createdAt, 'system', 'IDS signature fired', meta?.rule ?? 'IDS rule'),
      )
      if (key === 'port-scan') mitre.push({ id: 'T1595', name: 'Active Scanning', tactic: 'Reconnaissance', explanation: 'External reconnaissance probing the internet-facing surface — often the first step of a chain.' })
      relatedAssets = [dst]
    }
    if (isDns) {
      events.push(ev('DNS-5510', 300, createdAt, 'Tunnel detection', 'TXT query entropy 4.7 bits/char; 1,842 unique subdomains under ' + d + ' in 90 min — encoded data channel.'))
      mitre.push({ id: 'T1071.004', name: 'Application Layer Protocol: DNS', tactic: 'Command and Control', subTechnique: '.004', explanation: 'DNS TXT queries carry encoded C2 traffic / exfil — classic tunneling.' })
      relatedAssets = [h]
    }
    if (isDdos) {
      attackTimeline.push(tl(120, createdAt, 'attacker', 'Volumetric attack started', '48k-source SYN flood'), tl(0, createdAt, 'system', 'Scrubbing engaged', 'Auto-mitigation at edge'))
    }
  }

  // ============ PHISHING CLICK (proxy) ============
  // Gold-standard stage 2: the credential-phish click. Ties the campaign
  // story together — the SAME victim user/host from the delivery stage now
  // submits credentials to the SAME attacker domain, which resolves to the
  // SAME external IP the later payload/C2 stages use.
  if (key === 'phishing-url-click') {
    const story = stageOffsetSec != null
    const clickBytesIn = parseInt(/bytes_in=(\d+)/.exec(a.rawLog)?.[1] ?? '900', 10)
    const clickBytesOut = parseInt(/bytes_out=(\d+)/.exec(a.rawLog)?.[1] ?? '2600', 10)
    network = {
      connections: [
        { ts: after(5), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: 443, info: `TLS POST https://${d}/login — form submission (${clickBytesIn}B up / ${clickBytesOut}B down)`, verdict: 'credential submission to look-alike page' },
      ],
      // the look-alike domain resolves to the attacker IP (dst) — one
      // infrastructure across the whole campaign
      dns: [{ ts: evt(10), query: d, qtype: 'A', answer: dst, verdict: 'newly registered look-alike domain' }],
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126',
      bytesIn: clickBytesOut, bytesOut: clickBytesIn,
    }
    logs.push(log('Web Proxy', 1, createdAt, `${isoMinus(createdAt, 1)} PROXY alert user=${u} host=${h} url="https://${d}/login" category="credential_theft" intel="PhishTank,OpenPhish" action=alert`))
    events.push(
      { id: 'PROXY-1140', ts: after(5), name: 'Proxy: credential-phish POST flagged', details: `POST to known phishing domain ${d} with a password field submitted from ${ctx?.intIP ?? s} (${h}).` },
      { id: 'DNS-2201', ts: evt(10), name: 'Resolver: look-alike domain resolved', details: `${d} → ${dst} (registered ${a.enrichment.whoisAge}, no prior org history).` },
    )
    attackTimeline.push(
      story && ctx?.campaignBaseTs
        ? { ts: ctx.campaignBaseTs, actor: 'attacker', event: 'Phishing email delivered (campaign stage 1)', details: `Look-alike sender reached user ${u}` }
        : tl(300, createdAt, 'attacker', 'Phishing email delivered', `Look-alike sender reached ${u}`),
      story
        ? { ts: anchor, actor: 'user', event: `User ${u} clicked the link and submitted credentials`, details: `POST to ${d}/login from ${ctx?.intIP ?? s} — credentials considered harvested` }
        : tl(60, createdAt, 'user', 'Link clicked, credentials submitted', `POST to ${d}/login`),
      tl(0, createdAt, 'system', 'Proxy detection raised', meta?.rule ?? 'proxy rule'),
    )
    relatedUsers = [u]
    relatedAssets = [h]
  }

  // ============ WEB / WAF ============
  if (key === 'sqli' || key === 'xss' || key === 'api-abuse' || key === 'pentest') {
    const isSqli = key === 'sqli'
    network = {
      connections: [{ ts: isoMinus(createdAt, 30), proto: 'HTTPS', src: s, dst, dstPort: 443, info: `${rr(20, 90)} malicious requests in ${rr(2, 9)} min`, verdict: key === 'pentest' ? 'authorized red team' : 'attack traffic' }],
      userAgent: isSqli ? 'sqlmap/1.8' : key === 'api-abuse' ? 'python-requests/2.31' : 'Mozilla/5.0 (X11; Linux x86_64) BurpSuite',
    }
    events.push(
      ev('WAF-9910', 60, createdAt, 'WAF rule matches', `${rr(20, 90)} requests matched ${meta?.rule}; blocked=${key === 'pentest' ? 'true' : isSqli ? 'true (2 slipped: 502 backend errors)' : 'true'}`),
      ev('APP-500', 40, createdAt, 'Backend errors', isSqli ? 'Two requests produced HTTP 500 + MySQL syntax error in app log — payload REACHED the database layer' : 'No backend errors — probes were blocked at edge'),
    )
    attackTimeline.push(
      tl(300, createdAt, 'attacker', 'Target enumeration', 'Directory brute-force / parameter mapping'),
      tl(60, createdAt, 'attacker', isSqli ? 'SQL injection attempts began' : 'Injection probes began', meta?.rule ?? 'WAF rule'),
      tl(0, createdAt, 'system', 'WAF alert fired', meta?.rule ?? 'WAF rule'),
    )
    if (isSqli) mitre.push({ id: 'T1190', name: 'Exploit Public-Facing Application', tactic: 'Initial Access', explanation: 'Direct exploitation attempt against the internet-facing app; 500 errors suggest partial success — verify with DB logs.' })
    relatedAssets = [h]
  }

  // ============ CLOUD ============
  if (key === 'container-escape') {
    cloud = {
      provider: 'Kubernetes (audit.k8s.io/v1)',
      account: `system:serviceaccount:prod:${u}`,
      apiCalls: [
        { ts: isoMinus(createdAt, 900), call: 'pods/create (privileged:true, hostPID:true)', resource: 'namespace/prod pod/diag-helper', verdict: 'review' },
        { ts: isoMinus(createdAt, 420), call: 'pods/exec (nsenter -t 1 -m -u -i -n)', resource: `node/${h}`, verdict: 'review' },
        { ts: isoMinus(createdAt, 180), call: 'secrets/list', resource: 'namespace/kube-system', verdict: 'review' },
      ],
      resources: [`node/${h}`, 'namespace/prod', 'namespace/kube-system'],
    }
    events.push(
      ev('K8S-6443', 900, createdAt, 'Privileged pod admitted', `Pod created with privileged=true and hostPID=true on node ${h} by ${u}.`),
      ev('K8S-6444', 420, createdAt, 'Namespace escape syscall', `nsenter targeting PID 1 observed inside container on ${h} — review kubelet audit and node runtime logs.`),
    )
    attackTimeline.push(
      tl(900, createdAt, 'unattributed', 'Privileged pod scheduled', `hostPID=true on ${h}`),
      tl(420, createdAt, 'unattributed', 'pods/exec nsenter invoked', 'host mount namespace targeted'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'k8s rule'),
    )
    mitre.push({ id: 'T1611', name: 'Escape to Host', tactic: 'Privilege Escalation', explanation: 'Privileged container with hostPID can enter the node mount namespace via nsenter.' })
    relatedAssets = [h, 'k8s-cluster-prod']
  } else if (key === 'cloud-key' || key === 'cloud-suspicious-login' || key === 'public-storage') {
    const isKey = key === 'cloud-key'
    const isStore = key === 'public-storage'
    cloud = {
      provider: isStore ? 'AWS S3 (CSPM)' : 'AWS (CloudTrail)',
      account: isKey ? 'ci-deploy-prod (access key AKIA…' + hex(4).toUpperCase() + ')' : isStore ? 'prod-data-lake' : 'corp-admin (IAM user)',
      apiCalls: isKey
        ? [
          { ts: isoMinus(createdAt, 3600), call: 'ListBuckets', resource: 'all regions', verdict: 'discovery — new ASN for this key' },
          { ts: isoMinus(createdAt, 3500), call: 'GetSecretValue', resource: 'prod/secrets/db-credentials', verdict: 'credential access — CRITICAL' },
          { ts: isoMinus(createdAt, 3400), call: 'PutBucketPolicy', resource: 'prod-data-lake', verdict: 'persistence/impact — attempted public grant' },
        ]
        : isStore
          ? [
            { ts: isoMinus(createdAt, 7200), call: 'PutBucketAcl public-read', resource: 'prod-data-lake/crm-exports/*', verdict: 'CRITICAL — 1.2M customer records exposed' },
            { ts: isoMinus(createdAt, 3600), call: 'ListObjects', resource: 'prod-data-lake/crm-exports/', verdict: 'unknown principal — external enumeration' },
          ]
          : [
            { ts: isoMinus(createdAt, 2400), call: 'ConsoleLogin', resource: 'corp-admin', verdict: 'from ' + a.enrichment.srcGeo + ' — new geo, no MFA' },
            { ts: isoMinus(createdAt, 2300), call: 'CreateAccessKey', resource: 'user/corp-admin', verdict: 'persistence — new key minted' },
            { ts: isoMinus(createdAt, 2200), call: 'AttachUserPolicy AdministratorAccess', resource: 'user/new-relic-monitor', verdict: 'privilege escalation' },
          ],
      resources: isStore ? ['s3://prod-data-lake/crm-exports/ (1.2M rows, PII)', 's3://prod-data-lake/finance/'] : ['secretsmanager:prod/*', 's3://prod-data-lake', 'iam:user/corp-admin'],
    }
    events.push(
      ev('CT-4410', 3500, createdAt, 'CloudTrail: anomaly', isKey ? 'Access key used from new ASN (AS' + rr(10000, 65000) + ') with no prior 90-day history — CI keys never call GetSecretValue.' : 'ConsoleLogin from new geo without MFA; CreateAccessKey within 2 min — takeover pattern.'),
      ev('CSPM-220', 60, createdAt, 'Posture drift detected', isStore ? 'Bucket ACL changed to public-read — CSPM auto-flagged within 60s.' : 'IAM drift: AdministratorAccess attached to monitoring role.'),
    )
    attackTimeline.push(
      tl(7200, createdAt, 'attacker', isKey ? 'Leaked CI key found (public repo commit)' : 'Initial cloud access', isKey ? 'Key committed to public GitHub 3 days ago' : 'Credential stuffing / session theft'),
      tl(3500, createdAt, 'attacker', isKey ? 'Discovery + secret access with stolen key' : 'Privilege escalation + persistence', 'GetSecretValue on prod DB credentials'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'cloud rule'),
    )
    if (isKey) mitre.push(
      { id: 'T1528', name: 'Steal Application Access Token', tactic: 'Credential Access', explanation: 'Static cloud keys committed to a public repo — attacker used them directly.' },
      { id: 'T1078.004', name: 'Valid Accounts: Cloud Accounts', tactic: 'Stealth', subTechnique: '.004', explanation: 'Valid key = legitimate-looking API calls; detection relies on behavior baselines.' },
    )
    relatedAssets = ['AWS account prod', ...(cloud.resources ?? []).slice(0, 2)]
  }

  // ============ DATA / DLP / INSIDER ============
  if (key === 'backup-exfil-lookalike') {
    const rawGbB = Number(/"bytes":"(\d+)GB"/.exec(a.rawLog)?.[1] ?? 0)
    const volGbB = rawGbB > 0 ? rawGbB : (100 + rr(0, 600))
    const rawJobB = /"job":"BACKUP-(\d+)"/.exec(a.rawLog)?.[1] ?? String(rr(100, 999))
    network = {
      connections: [{ ts: isoMinus(createdAt, 3600), proto: 'TCP', src: h, dst: '10.0.9.20', dstPort: 10000, info: `${volGbB} GB to internal vault — job BACKUP-${rawJobB}`, verdict: 'benign — internal vault' }],
      dns: [{ ts: isoMinus(createdAt, 3660), query: 'vault.internal.example', qtype: 'A', answer: '10.0.9.20' }],
      userAgent: 'backup-agent/4.12',
    }
    events.push(
      ev('BKP-1040', 3600, createdAt, 'Scheduled transfer started', `Job BACKUP-${rawJobB} initiated ${volGbB} GB transfer from ${h} to 10.0.9.20:10000.`),
      ev('DLP-8801', 60, createdAt, 'Volume heuristic triggered', `Verify job BACKUP-${rawJobB} against CMDB and the nightly backup change window.`),
    )
    attackTimeline.push(
      tl(3600, createdAt, 'system', 'Backup transfer started', `${volGbB} GB -> 10.0.9.20:10000`),
      tl(0, createdAt, 'system', 'Volume rule fired', meta?.rule ?? 'DLP rule'),
    )
    relatedUsers = [u]
    relatedAssets = [h, '10.0.9.20 (internal vault)']
  } else if (key === 'data-exfil' || key === 'insider-usb' || key === 'mass-download' || key === 'insider-privilege') {
    const isInsider = key === 'insider-usb' || key === 'insider-privilege'
    // v67(c): DLP volumes are PARSED from the alert's own rawLog, never
    // re-drawn — evidence must agree with the log the analyst reads.
    const rawBytes = Number(/"bytes":(\d+)/.exec(a.rawLog)?.[1] ?? 0)
    const rawGb = Number(/"bytes":"(\d+)GB"/.exec(a.rawLog)?.[1] ?? 0)
    const rawJob = /"job":"BACKUP-(\d+)"/.exec(a.rawLog)?.[1]
    // USB copy volume renders in GB (the DLP-USB log's bytes are GB-scale);
    // the cloud-exfil volume renders in MB.
    const volMb = rawBytes > 0 ? Math.round(rawBytes / 1_000_000) : rr(200, 900)
    const volGbTxt = rawBytes > 0 ? (Math.round(rawBytes / 1_000_000) / 1000).toFixed(1) : `${rr(1, 12)}.${rr(0, 9)}`
    const volGb = rawGb > 0 ? rawGb : (100 + rr(0, 899))
    const jobId = rawJob ?? String(rr(100, 999))
    network = {
      connections: String(key) === 'backup-exfil-lookalike'
        ? [{ ts: isoMinus(createdAt, 7200), proto: 'TCP', src: h, dst: '10.0.9.20', dstPort: 10000, info: `${volGb} GB to internal backup vault — job BACKUP-${jobId} OK`, verdict: 'benign — sanctioned vault' }]
        : [{ ts: isoMinus(createdAt, 600), proto: 'HTTPS', src: h, dst: s, dstPort: 443, info: `${volMb} MB ${isInsider ? 'to personal cloud drive' : 'outbound — no business justification on file'}`, verdict: 'suspected exfil channel' }],
      dns: [{ ts: isoMinus(createdAt, 660), query: isInsider ? 'sync.personal-drive.example' : d, qtype: 'A', answer: s, verdict: isInsider ? 'unsanctioned SaaS' : 'uncategorized' }],
      userAgent: isInsider ? 'Mozilla/5.0 personal-drive-sync/3.2' : 'curl/8.4',
    }
    endpoint = {
      deviceId: `WS-${hex(6).toUpperCase()}`, os: 'Windows 11 23H2', agentVersion: 'EDR 7.4.2 + DLP 5.1', loggedInUser: u,
      processTree: key === 'insider-privilege'
        ? [
          { pid: '5120', name: 'powershell.exe', cmd: `Add-ADGroupMember -Identity "Domain Admins" -Members ${u}`, user: u, note: 'self-granted Domain Admin — outside change process' },
          { pid: '5150', name: 'mmc.exe', cmd: 'dsa.msc (ADUC)', parent: 'powershell.exe (5120)', user: u, note: 'admin console from workstation (tiering violation)' },
        ]
        : [
          { pid: '4402', name: 'explorer.exe', cmd: 'explorer.exe', user: u },
          { pid: '4510', name: 'robocopy.exe', cmd: 'robocopy \\\\file-server-01\\Finance E:\\PersonalBackup /E /Z', parent: 'explorer.exe (4402)', user: u, note: `${volGbTxt} GB copied to USB volume — DLP flagged` },
        ],
      files: [{ path: 'E:\\PersonalBackup\\Finance\\', sha256: '—', verdict: `sensitive: ${(/dlp_classifiers":\["([^"]+)"/.exec(a.rawLog)?.[1] ?? 'payroll, M&A drafts')} (classification: CONFIDENTIAL)`, action: `DLP blocked further copies; ${volGbTxt} GB already moved` }],
      registry: undefined,
      persistence: undefined,
    }
    events.push(
      ev('DLP-8810', 600, createdAt, 'DLP rule match', `${isInsider ? 'USB mass-copy' : 'Cloud upload'} of CONFIDENTIAL data by ${u}: ${volMb} MB. Policy: DATA-EXFIL-VOL. Action: ${isInsider ? 'block + alert' : 'alert only (monitor mode)'}.`),
      ev('UEBA-2210', 540, createdAt, 'UEBA anomaly', isInsider ? 'User activity 8.2σ above personal baseline; HR notice-period flag active (via SOC manager channel).' : 'Volume 6.1σ above host baseline; destination has no business record.'),
      ...(key === 'insider-privilege' ? [ev('DIR-4728', 520, createdAt, 'AD group membership change', `${u} added to Domain Admins by ${u} (self-service — no change ticket CHG-* found)`)] : []),
    )
    attackTimeline.push(
      tl(86400 * 7, createdAt, 'insider', 'Behavior drift begins', isInsider ? 'Late-night logins, access outside role (30-day UEBA window)' : 'Reconnaissance of file shares'),
      tl(900, createdAt, 'insider', 'Bulk data staged', isInsider ? `${volGbTxt} GB to USB` : 'Archive created on disk'),
      tl(600, createdAt, 'insider', 'Transfer initiated', isInsider ? 'USB copy' : 'Upload to external destination'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'DLP rule'),
    )
    relatedUsers = [u]
    relatedAssets = [h, 'file-server-01 (source share)']
    if (key === 'insider-privilege') mitre.push({ id: 'T1098', name: 'Account Manipulation', tactic: 'Persistence', explanation: 'Self-added group membership is both privilege escalation and persistence.' })
  }

  // ============ VULNERABILITY / SCA ============
  if (key === 'supply-chain') {
    events.push(
      ev('SCA-1102', 300, createdAt, 'SCA scan finding', `Dependency "${pick(['event-source-polyfill', 'node-ipc-like', 'colors-hex'])}@${rr(1, 9)}.${rr(0, 9)}.${rr(0, 9)}" matches malicious-package feed; build ${rr(1000, 9999)} quarantined.`),
      ev('CI-8870', 240, createdAt, 'Pipeline containment', 'Artifact promotion BLOCKED at staging gate; artifact digest recorded for estate hunt.'),
    )
    attackTimeline.push(
      tl(259200, createdAt, 'attacker', 'Package published / account takeover of maintainer', 'Typosquat or hijacked publish token'),
      tl(3600, createdAt, 'system', 'SCA scan during build', 'Dependency resolved from registry'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'SCA rule'),
    )
  }

  // ============ v14 ENDPOINT PLAYBOOK COVERAGE ============
  // cryptojacking · av-disabled · service-install · malware-outbreak
  if (key === 'cryptojacking' || key === 'av-disabled' || key === 'service-install' || key === 'malware-outbreak') {
    const isMiner = key === 'cryptojacking'
    const isAv = key === 'av-disabled'
    const isSvc = key === 'service-install'
    const isOutbreak = key === 'malware-outbreak'
    const binName = isMiner ? `${hex(6)}.exe` : isSvc ? `${hex(7)}.exe` : `${hex(8)}.exe`
    const binPath = isMiner
      ? `C:\\Users\\${u}\\AppData\\Local\\Temp\\${binName}`
      : isSvc ? `C:\\Windows\\Temp\\${binName}`
      : `C:\\Windows\\Temp\\${binName}`
    endpoint = {
      deviceId: `WS-${hex(6).toUpperCase()}`,
      os: h.startsWith('hr-') || h.startsWith('fin-') || h.startsWith('sales-') || h.includes('wks') ? 'Windows 11 23H2 (build 22631)' : 'Windows Server 2022 (build 20348)',
      agentVersion: 'EDR 7.4.2',
      loggedInUser: u,
      processTree: isMiner ? [
        { pid: '5104', name: 'explorer.exe', cmd: 'explorer.exe', user: u },
        { pid: '6208', name: 'msedge.exe', cmd: 'msedge.exe --inprivate', parent: 'explorer.exe (5104)', user: u, note: 'delivery — bundled "PC-Booster" installer downloaded' },
        { pid: '7312', name: 'installer.exe', cmd: `"C:\\Users\\${u}\\Downloads\\pc-booster-setup.exe" /silent`, parent: 'explorer.exe (5104)', user: u, note: 'bundle drops the miner' },
        { pid: '7480', name: binName, cmd: `"${binPath}" --pool=xmr.pool.support:${a.dstPort ?? 3333} --donate-level=1`, parent: 'installer.exe (7312)', user: u, note: 'XMRig-family miner — CPU 94-99% sustained' },
      ] : isAv ? [
        { pid: '2044', name: 'explorer.exe', cmd: 'explorer.exe', user: u },
        { pid: '3180', name: 'WINWORD.EXE', cmd: 'WINWORD.EXE /n "Invoice_2331.docm"', parent: 'explorer.exe (2044)', user: u, note: 'delivery vector — macro document' },
        { pid: '3316', name: 'powershell.exe', cmd: 'powershell -nop -c "Set-MpPreference -DisableRealtimeMonitoring $true; Add-MpPreference -ExclusionPath C:\\Windows\\Temp"', parent: 'WINWORD.EXE (3180)', user: u, note: 'AV disable + Temp exclusion added' },
        { pid: '3350', name: binName, cmd: `"${binPath}"`, parent: 'powershell.exe (3316)', user: u, note: 'payload staged while protection was OFF' },
      ] : isSvc ? [
        { pid: '4120', name: 'cmd.exe', cmd: 'cmd.exe /c sc.exe create WinMonSvc binPath= "C:\\Windows\\Temp\\WinMonSvc.exe" start= auto', user: u, note: 'service installed from user session — not deployment tooling' },
        { pid: '4132', name: 'services.exe', cmd: 'services.exe (service control manager)', user: 'SYSTEM', note: 'Event 7045: WinMonSvc registered, auto-start, LocalSystem' },
        { pid: '4144', name: 'WinMonSvc.exe', cmd: `"${binPath}"`, parent: 'services.exe (4132)', user: 'SYSTEM', note: 'unsigned binary executing as SYSTEM' },
      ] : [
        { pid: '2210', name: 'sccm-client.exe', cmd: 'ccmexec.exe (hijacked deployment job — under investigation)', user: 'SYSTEM', note: 'patient-zero vector hypothesis' },
        { pid: '2224', name: binName, cmd: `"${binPath}"`, parent: 'sccm-client.exe (2210)', user: 'SYSTEM', note: `loader executed on ${rr(5, 9)} hosts — same SHA256 everywhere` },
        { pid: '2236', name: 'powershell.exe', cmd: 'powershell -c "IEX (New-Object Net.WebClient).DownloadString(...)"', parent: `${binName} (2224)`, user: 'SYSTEM', note: `beacon to ${dst}:${a.dstPort ?? 443}` },
      ],
      files: [{
        path: binPath,
        sha256: fileSha,
        verdict: isMiner ? 'XMRig cryptominer (masquerading)' : isAv ? 'Trojan staged post-AV-disable' : isSvc ? 'Unsigned SYSTEM persistence binary' : 'Trojan.Loader (ConfuserEx)',
        action: isMiner ? 'monitored — quarantine pending' : isOutbreak ? 'hash pushed to GLOBAL blocklist' : 'quarantined',
      }],
      registry: isMiner ? [{ key: 'HKCU\\...\\Run', value: `"${binPath}"`, verdict: 'persistence — survives reboot' }]
        : isSvc ? [{ key: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\WinMonSvc', value: `ImagePath = ${binPath}`, verdict: 'SYSTEM service persistence' }]
        : isAv ? [{ key: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows Defender', value: 'DisableAntiSpyware = 1', verdict: 'defense tampering' }]
        : undefined,
      persistence: isMiner ? ['HKCU Run key → Temp binary', 'Miner respawns on reboot until key removed']
        : isSvc ? ['Service "WinMonSvc" (auto, LocalSystem)', 'Survives reboot + runs before user logon']
        : isAv ? ['Defender RT protection OFF + Temp exclusion path']
        : [`Same SHA256 on ${rr(5, 9)} hosts — fleet delivery`, 'Beacon destination shared across hosts'],
      sandboxVerdict: isMiner ? 'Cryptominer (score 91/100 — stratum protocol, high CPU)' : isOutbreak ? 'Malicious loader (score 97/100 — VT 53/70)' : 'Malicious (score 93/100)',
    }
    network = isMiner || isOutbreak ? {
      connections: isMiner
        ? [{ ts: after(45), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 3333, info: 'stratum mining protocol — steady hashrate share submits', verdict: 'mining pool traffic' }]
        : [{ ts: after(30), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 443, info: `loader beacon to ${dst} — shared across all infected hosts`, verdict: 'C2 — pending confirmation' }],
    } : undefined
    logs.push(
      log('EDR', 1, createdAt, `${isoMinus(createdAt, 1)} edr host=${h} user=${u} detection=${meta?.rule} severity=${a.severity} proc=${binName} action=${isOutbreak ? 'blocked' : 'monitored'} filehash=${fileSha} first_seen=${evt(0)}`),
      ...(isOutbreak ? [log('EDR', 12, createdAt, `${isoMinus(createdAt, 12)} edr hash_hunt sha256=${fileSha} hosts_matched=${rr(5, 9)} earliest=eng-wks-08 (${isoMinus(createdAt, 12600)}) latest=${h} (${isoMinus(createdAt, 120)}) — SPREADING`)] : []),
      ...(isAv ? [log('Windows Security', 8, createdAt, `${isoMinus(createdAt, 8)} SecurityEvent eid=5001 "Real-time protection is disabled" host=${h} actor=${u} | eid=7040 service=WinDefend start_type=disabled`)] : []),
      ...(isSvc ? [log('Windows System', 6, createdAt, `${isoMinus(createdAt, 6)} SystemLog eid=7045 "Service Name: WinMonSvc, Image Path: ${binPath}, Start Type: auto start, Account: LocalSystem" installed_by=${u}`)] : []),
    )
    events.push(
      { id: 'SYS-4688', ts: after(5), name: 'Windows Event 4688 — process creation', details: isMiner ? `${binName} spawned by bundle installer (Sysmon EID 1: unsigned, user-writable path).` : isAv ? 'powershell.exe executed Set-MpPreference -DisableRealtimeMonitoring under user context.' : isSvc ? 'sc.exe create executed from an interactive user session (not a deployment account).' : 'Loader binary spawned by ccmexec — hijacked deployment job hypothesis.' },
      { id: 'SYS-3', ts: after(30), name: 'Sysmon EID 3 — network connection', details: isMiner ? `Outbound ${a.dstPort ?? 3333}/TCP to ${dst} (stratum) initiated by ${binName}.` : `Outbound ${a.dstPort ?? 443}/TCP to ${dst} initiated by ${binName}.` },
      ...(isAv ? [{ id: 'SYS-1', ts: after(9), name: 'Windows Event 5001/7040', details: 'Defender real-time protection disabled; WinDefend start type changed to disabled. Tamper protection bypassed via admin path.' }] : []),
      ...(isSvc ? [{ id: 'SYS-7045', ts: after(6), name: 'Windows Event 7045 — new service installed', details: 'WinMonSvc → C:\\Windows\\Temp binary, auto-start, LocalSystem, no change ticket.' }] : []),
      ...(isOutbreak ? [{ id: 'EDR-HUNT', ts: after(12), name: 'EDR estate hash-hunt', details: `${rr(5, 9)} hosts executed the identical SHA256 within the window — global quarantine recommended, not per-host.` }] : []),
    )
    attackTimeline.push(
      tl(7200, createdAt, 'attacker', isMiner ? 'User downloads bundled installer ("PC booster")' : isAv ? 'Macro document opened (Invoice_2331.docm)' : isOutbreak ? 'Delivery into fleet (deployment tool / worm)' : 'Initial access / installer executed', 'Pre-detection activity'),
      tl(3600, createdAt, 'attacker', isAv ? 'AV disable command executed — protection OFF' : isOutbreak ? 'First execution of the loader (patient zero)' : isSvc ? 'sc.exe create run from user session' : 'Miner deployed with persistence', 'Stage preparation'),
      tl(300, createdAt, 'attacker', isOutbreak ? 'Staggered executions across hosts' : isAv ? 'Payload staged in Temp while protection off' : isSvc ? 'WinMonSvc auto-started as SYSTEM' : 'CPU saturation begins — user notices "slow PC"', 'Payload active'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'EDR rule'),
    )
    mitre.push(
      ...(isMiner ? [{ id: 'T1036', name: 'Masquerading', tactic: 'Stealth', explanation: 'Random-named unsigned binary in Temp impersonating a helper process.' }] : []),
      ...(isAv ? [
        { id: 'T1685', name: 'Disable or Modify Tools', tactic: 'Defense Impairment', explanation: 'Real-time protection disabled via Set-MpPreference before payload staging.' },
        { id: 'T1059.001', name: 'PowerShell', tactic: 'Execution', explanation: 'AV disable delivered through a PowerShell one-liner spawned by the document.' },
      ] : []),
      ...(isSvc ? [{ id: 'T1569.002', name: 'System Services: Service Execution', tactic: 'Execution', explanation: 'Payload launched via a registered service running as LOCAL SYSTEM.' }] : []),
      ...(isOutbreak ? [{ id: 'T1021.002', name: 'SMB/Windows Admin Shares', tactic: 'Lateral Movement', explanation: 'Staggered spread pattern indicates share-to-share copying between executions.' }] : []),
    )
    relatedUsers = [u]
    relatedAssets = isOutbreak ? [h, 'eng-wks-08 (patient zero)', `+${rr(3, 7)} hosts (see hash-hunt log)`] : [h]
  }

  // ============ v14 NETWORK PLAYBOOK COVERAGE ============
  // fw-exfil-volume · ti-domain-hit · dga-callback · nonstd-port · ti-ip-match · smb-worm
  if (key === 'fw-exfil-volume' || key === 'ti-domain-hit' || key === 'dga-callback' || key === 'nonstd-port' || key === 'ti-ip-match' || key === 'smb-worm') {
    const isExfil = key === 'fw-exfil-volume'
    const isTiDom = key === 'ti-domain-hit'
    const isDga = key === 'dga-callback'
    const isPort = key === 'nonstd-port'
    const isWorm = key === 'smb-worm'
    const bo = parseInt(/bytes_out=(\d+)/.exec(a.rawLog)?.[1] ?? '0', 10)
    const bi = parseInt(/bytes_in=(\d+)/.exec(a.rawLog)?.[1] ?? '0', 10)
    network = {
      connections: isExfil
        ? [{ ts: after(120), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 8443, info: `bulk upload session — ${(bo / 1_000_000_000).toFixed(1)} GB out vs ${(bi / 1_000_000).toFixed(0)} MB in, 02:04-02:31 local`, verdict: 'exfil-shaped volume skew' }]
        : isTiDom
          ? [{ ts: after(60), proto: 'HTTPS', src: ctx?.intIP ?? s, dst, dstPort: 443, info: `GET https://${d}/auth — ALLOWED once before category feed updated`, verdict: 'TI-listed infrastructure' },
             { ts: after(20), proto: 'HTTPS', src: ctx?.intIP ?? s, dst, dstPort: 443, info: '14 further attempts BLOCKED at proxy', verdict: 'blocked at edge' }]
          : isDga
            ? [{ ts: after(90), proto: 'DNS', src: ctx?.intIP ?? s, dst: '10.0.1.1', dstPort: 53, info: `${rr(280, 520)} queries in ${rr(12, 25)} min — ${rr(88, 97)}% NXDOMAIN, high-entropy qnames`, verdict: 'DGA callback storm' }]
            : isPort
              ? [{ ts: after(150), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 6666, info: `ESTABLISHED ${rr(25, 180)} min — keystroke-sized bidirectional bursts, no encryption`, verdict: 'interactive C2 channel' }]
              : isWorm
                ? [{ ts: after(40), proto: 'SMB', src: ctx?.intIP ?? s, dst: '10.0.2.10', dstPort: 445, info: 'MS17-010 probe + payload write (identical file size)', verdict: 'propagation attempt' },
                   { ts: after(80), proto: 'SMB', src: ctx?.intIP ?? s, dst: '192.168.1.50', dstPort: 445, info: 'session established, payload written', verdict: 'INFECTED' },
                   { ts: after(140), proto: 'SMB', src: ctx?.intIP ?? s, dst: '10.0.3.100', dstPort: 445, info: 'session established, payload written', verdict: 'INFECTED' },
                   { ts: after(220), proto: 'SMB', src: ctx?.intIP ?? s, dst: '172.16.0.10', dstPort: 445, info: 'session established, payload written', verdict: 'INFECTED' },
                   { ts: after(260), proto: 'TCP', src: ctx?.intIP ?? s, dst: '10.0.2.55', dstPort: 445, info: `445 sweep continues — ${rr(40, 120)} targets probed in window`, verdict: 'active sweep' }]
                : [{ ts: after(60), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 443, info: `outbound to TI-listed C2 — ${rr(40, 900)} connections over ${rr(2, 5)} days`, verdict: 'known C2 infrastructure' }],
      ...(isDga ? {
        dns: [
          { ts: after(95), query: d, qtype: 'A', answer: 'NXDOMAIN', verdict: 'generated — unregistered' },
          { ts: after(75), query: `${hex(11)}.top`, qtype: 'A', answer: 'NXDOMAIN', verdict: 'generated — unregistered' },
          { ts: after(60), query: `${hex(12)}.xyz`, qtype: 'A', answer: 'NXDOMAIN', verdict: 'generated — unregistered' },
          { ts: after(45), query: d, qtype: 'A', answer: dst, verdict: 'RESOLVED — fresh registration, live C2' },
        ],
      } : {}),
      ...(isExfil ? { bytesOut: bo, bytesIn: bi } : {}),
      ...(isTiDom ? { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } : {}),
      ...(isPort ? { ja3: 'unencrypted — no TLS handshake on channel' } : {}),
      ...(key === 'ti-ip-match' ? { beacon: { intervalSec: rr(120, 600), jitterPct: rr(3, 9), count: rr(40, 900) } } : {}),
    }
    logs.push(
      log(a.source, 1, createdAt, `${isoMinus(createdAt, 1)} ${isExfil ? 'fw' : isDga ? 'dns' : isWorm ? 'ndr' : 'ndr'} ${isExfil ? `action=allow src=${s} dst=${dst}:${a.dstPort ?? 8443} bytes_out=${bo} bytes_in=${bi} dst_asn="AS24940 Hetzner"` : isDga ? `src=${s} qname="${d}" rcode=NXDOMAIN nxdomain_pct=${rr(88, 97)} entropy=4.9 resolved_to=${dst}` : isWorm ? `src=${s} dst_port=445 targets_scanned=${rr(40, 120)} infected=${rr(4, 8)} spread=ACTIVE exploit_sig="MS17-010"` : isTiDom ? `src=${s} url="https://${d}/auth" action=allowed(1)/blocked(14) ti=[PhishTank; OpenPhish] whois_age="${rr(1, 4)} days"` : isPort ? `src=${s} dst=${dst}:6666 state=ESTABLISHED burst_pattern="keystroke-sized" dst_asn="AS9009 M247 (bulletproof)"` : `src=${s} dst=${dst}:${a.dstPort ?? 443} direction=outbound ti=[EmergingThreats:known C2 infrastructure] first_seen="${rr(2, 5)}d ago"`} verdict=${isExfil ? 'exfil_suspected' : 'malicious'}`),
      ...(isTiDom || key === 'ti-ip-match' ? [log('Threat Intel', 2, createdAt, `${isoMinus(createdAt, 2)} ti_join indicator=${isTiDom ? d : dst} source=${isTiDom ? 'PhishTank + OpenPhish' : 'EmergingThreats + AlienVault OTX'} verdict=malicious confidence=High last_listed="${rr(3, 40)}d ago" internal_matches=${isTiDom ? rr(6, 30) : 1}`)] : []),
    )
    events.push(
      { id: 'NET-9100', ts: after(45), name: isExfil ? 'Egress volume anomaly' : isWorm ? 'Internal propagation event' : 'Suspicious egress connection', details: isExfil ? `Volume baseline exceeded 30x — ${(bo / 1_000_000_000).toFixed(1)} GB to unseen destination outside backup windows.` : isWorm ? `${rr(4, 8)} hosts received identical payload writes over SMB in minutes.` : `Connection to ${dst} matched threat-intel list; session details in NDR flow record.` },
      { id: 'NET-9110', ts: after(20), name: isExfil ? 'Firewall session telemetry' : isDga ? 'Resolver analytics flag' : isWorm ? 'SMB sweep telemetry' : 'Proxy/NDR block action', details: isExfil ? 'Session ran 02:04-02:31 local; unidentified application; no business owner on record.' : isDga ? 'NXDOMAIN storm signature — DGA family; one qname resolved to fresh registration.' : isWorm ? 'Source host sweeping 445 across multiple subnets.' : isTiDom ? '1 request allowed pre-feed-update, 14 blocked after — check what the allowed one returned.' : 'Bulletproof-host ASN destination; unencrypted interactive bursts.' },
      { id: 'NET-9120', ts: after(10), name: 'Correlation enrichment', details: isTiDom ? `${rr(6, 30)} other internal hosts requested the same domain — estate pivot required.` : isDga ? 'Pivot: Sysmon EID 22 on source host will name the querying process.' : 'Destination added to watchlist for estate-wide retro-hunt.' },
    )
    attackTimeline.push(
      tl(7200, createdAt, 'attacker', isExfil ? 'Data staged on the workstation (archiver activity suspected)' : isWorm ? 'Patient zero infected' : 'Implant / stager activated on host', 'Pre-detection'),
      tl(3600, createdAt, 'attacker', isExfil ? 'Reconnaissance of egress rules (slow probing)' : isDga ? 'DGA domain list generation began' : isWorm ? '445 sweep of adjacent subnets started' : isTiDom ? 'First resolution of attacker domain' : 'First C2 check-in to listed infrastructure', 'Preparation'),
      tl(120, createdAt, 'attacker', isExfil ? 'Bulk upload started (02:04 local)' : isWorm ? 'Payload written to first share' : isDga ? 'Query storm — 1 domain resolved' : isTiDom ? 'Allowed request reached credential page' : 'Ongoing interactive channel', 'Main event'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'network rule'),
    )
    mitre.push(
      ...(isExfil ? [{ id: 'T1567', name: 'Exfiltration Over Web Service', tactic: 'Exfiltration', explanation: 'Bulk push to cloud-hosted destination could be an upload endpoint; volume analysis is the confirmation path.' }] : []),
      ...(isDga ? [{ id: 'T1568.002', name: 'Dynamic Resolution: Domain Generation Algorithms', tactic: 'Command and Control', explanation: 'NXDOMAIN storm + entropy = algorithmically generated C2 rotation.' }] : []),
      ...(isPort ? [{ id: 'T1090', name: 'Proxy', tactic: 'Command and Control', explanation: 'Bulletproof-host ASN destination is attacker-owned relay infrastructure.' }] : []),
      ...(isWorm ? [{ id: 'T1210', name: 'Exploitation of Remote Services', tactic: 'Lateral Movement', explanation: 'MS17-010 probe pattern = remote service exploitation for propagation.' }] : []),
      ...(isTiDom ? [{ id: 'T1583.001', name: 'Acquire Infrastructure: Domains', tactic: 'Resource Development', explanation: 'Freshly-registered domain on blocklists — attacker-owned infrastructure.' }] : []),
    )
    relatedAssets = isWorm ? [h, '10.0.2.10', '192.168.1.50', '10.0.3.100', '172.16.0.10'] : [h]
    if (isExfil || isTiDom || key === 'ti-ip-match' || isPort || isDga) relatedUsers = [u]
  }

  // ============ v14 IDENTITY PLAYBOOK COVERAGE ============
  // vpn-takeover · rdp-unusual-source
  if (key === 'vpn-takeover' || key === 'rdp-unusual-source') {
    const isVpn = key === 'vpn-takeover'
    const geo = a.enrichment.srcGeo
    identity = {
      accountType: u.startsWith('svc_') ? 'service account' : u === 'admin' ? 'privileged admin' : 'standard user',
      privilegeLevel: isVpn ? 'standard user + VPN remote-access entitlement' : 'DOMAIN ADMIN — Tier-0',
      authHistory: [
        { ts: isoMinus(createdAt, 86400), user: u, result: 'success', method: isVpn ? 'VPN (AnyConnect, MFA-enforced profile)' : 'interactive (LogonType 2, corp device)', src: '10.0.1.15', geo: 'Ashburn, US (HQ)', note: 'baseline — normal pattern' },
        ...(isVpn ? [
          { ts: isoMinus(createdAt, 360), user: u, result: 'failure' as const, method: 'VPN legacy profile — password', src: s, geo, note: `${rr(9, 16)} failures in ${rr(3, 6)} min — automated guessing` },
          { ts: isoMinus(createdAt, 240), user: u, result: 'success' as const, method: 'VPN legacy profile — password (NO MFA)', src: s, geo, note: 'tunnel established; internal IP assigned' },
        ] : [
          { ts: isoMinus(createdAt, 360), user: u, result: 'success' as const, method: 'network logon (LogonType 3) — anomalous', src: s, geo: 'internal', note: 'auth anomaly on the source workstation minutes earlier' },
          { ts: isoMinus(createdAt, 60), user: u, result: 'success' as const, method: 'remote interactive (LogonType 10 — RDP)', src: s, geo: 'internal', note: `RDP session on ${h} from non-jump-box workstation` },
        ]),
      ],
      sessions: isVpn
        ? [{ id: `VPN-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 240), status: 'active', src: s, geo, device: 'AnyConnect 4.10 (linux) — unmanaged', trust: 'untrusted — legacy profile, no MFA, no posture check' }]
        : [{ id: `RDP-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 60), status: 'active', src: s, geo: 'internal (from workstation)', device: 'RDP session on dc-01', trust: 'off-policy source — outside jump-box subnet' }],
      mfa: {
        method: isVpn ? 'NONE — legacy split-tunnel profile lacks MFA enforcement' : 'n/a — interactive Kerberos (no IdP MFA path)',
        registered: isoMinus(createdAt, 15552000),
        events: isVpn
          ? [{ ts: isoMinus(createdAt, 240), method: 'none', result: 'MFA NOT ENFORCED — profile gap', note: 'conditional access did not cover the legacy VPN profile' }]
          : [{ ts: isoMinus(createdAt, 60), method: 'Kerberos PKINIT', result: 'no MFA — direct DC interactive logon', note: 'tiering policy bypassed' }],
      },
      riskSignals: isVpn
        ? ['failures-then-success from a single anonymizer ASN', 'geo never seen for this account', 'MFA not enforced on legacy profile', 'post-auth SMB toward file servers within minutes']
        : ['LogonType 10 to a domain controller', 'source outside jump-box subnet 10.0.9.0/24', 'Tier-0 account exposed to workstation credentials', 'prior auth anomaly on the same source host'],
      privilegedActivity: isVpn ? undefined : ['Interactive session on dc-01 — audit 4720/4732/7045 during session window'],
      passwordChangedAt: isoMinus(createdAt, 86400 * 60),
    }
    logs.push(
      log(isVpn ? 'VPN Gateway' : 'Windows Security', 1, createdAt, `${isoMinus(createdAt, 1)} ${isVpn ? `vpngw event=tunnel_auth user="${u}" attempts_failed=${rr(9, 16)} result=SUCCESS src=${s} geo="${geo}" asn="AS9009 M247 (anonymizer)" mfa=NOT_ENFORCED assigned_ip=${ctx?.intIP ?? s}` : `SecurityEvent eid=4624 logon_type=10 dst_host=${h} user=${u} src=${s} src_class=workstation dst_class=domain_controller auth=Kerberos`} verdict=compromise_suspected`),
      ...(isVpn ? [log('Firewall', 2, createdAt, `${isoMinus(createdAt, 2)} fw src=${ctx?.intIP ?? s} dst="file-server-01:445" action=allow note="post-tunnel SMB — first internal target reached"`)] : []),
    )
    events.push(
      { id: isVpn ? 'VPN-8810' : 'DIR-4624', ts: after(4), name: isVpn ? 'VPN tunnel established' : 'RDP session established', details: isVpn ? 'Legacy profile accepted password-only auth from anonymizer ASN — session ACTIVE until terminated.' : 'LogonType 10 (RemoteInteractive) on a domain controller from a standard workstation — policy violation.' },
      { id: isVpn ? 'VPN-8820' : 'DIR-4688', ts: after(15), name: isVpn ? 'Post-auth internal activity' : 'Session activity audit', details: isVpn ? 'Assigned internal IP began SMB sessions toward two file servers — treat as attacker reconnaissance.' : 'Review 4720/4728/7045 events on the DC during the session window — assume persistence attempts.' },
      { id: 'EID-8610', ts: after(25), name: 'Risk detection', details: isVpn ? 'Credential-guessing pattern on legacy profile; MFA gap flagged for conditional-access remediation.' : 'Tiering violation: Tier-0 interactive session from user subnet — cached credential exposure risk.' },
    )
    attackTimeline.push(
      tl(86400, createdAt, 'user', isVpn ? 'Last normal VPN sign-in from HQ' : 'Last normal interactive use of the account', 'Baseline'),
      tl(360, createdAt, 'attacker', isVpn ? 'Failure burst begins (credential stuffing)' : 'Auth anomaly on source workstation (earlier alert)', 'Attack phase 1'),
      tl(120, createdAt, 'attacker', isVpn ? 'Tunnel established — attacker inside the network' : 'RDP session to domain controller opened', 'Attack phase 2 — foothold'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'identity rule'),
    )
    mitre.push(
      ...(isVpn ? [{ id: 'T1110.001', name: 'Brute Force: Password Guessing', tactic: 'Credential Access', explanation: 'Failure burst then success = automated guessing that landed.' }] : []),
      ...(!isVpn ? [{ id: 'T1550.002', name: 'Pass the Hash', tactic: 'Lateral Movement', explanation: 'Interactive access from a possibly-infected workstation exposes domain creds to extraction.' }] : []),
    )
    relatedUsers = [u]
    relatedAssets = isVpn ? ['vpn-gateway', 'file-server-01'] : ['dc-01', h]
  }

  // ============ v14 EMAIL CAMPAIGN (blast radius) ============
  if (key === 'phish-campaign') {
    const recipients: string[] = []
    // v79 data-quality fix: the count is parsed from the raw log — the
    // template draws its OWN rr(28,40) for recipients=<N>, and this second
    // independent draw made the Email tab's purge list disagree with the
    // raw log (log=31 vs evidence=37) on every build.
    const n = parseInt(/recipients=(\d+)/.exec(a.rawLog)?.[1] ?? '31', 10)
    const pool = [...USERNAMES]
    for (let i = 0; i < Math.min(n, pool.length); i++) recipients.push(pool.splice(rr(0, pool.length - 1), 1)[0] + '@corp.example')
    for (let i = recipients.length; i < n; i++) recipients.push(`user${String(i + 1).padStart(2, '0')}@corp.example`)
    const clickers = recipients.slice(0, rr(3, 7))
    email = {
      from: `it-notifications@${d}`,
      replyTo: `helpdesk-verify@${d}`,
      subject: 'Urgent: verify your mailbox',
      messageId: `<${hex(12)}.${hex(8)}@${d}>`,
      recipients,
      spf: 'fail (sending IP not in SPF)',
      dkim: 'none — no signature present',
      dmarc: 'fail — policy p=none',
      deliveryStatus: `delivered to ${n} mailboxes before verdict; purge in progress`,
      attachments: [],
      urls: [{ url: `https://${d}/login`, verdict: 'credential harvesting (OpenPhish-listed)' }],
    }
    logs.push(
      log('Email Gateway', 2, createdAt, `${isoMinus(createdAt, 2)} SEG campaign_sweep sender=<it-notifications@${d}> subject="Urgent: verify your mailbox" recipients=${n} delivered_before_verdict=true spf=fail dmarc=fail purge="in progress" queue_ids=${rr(20, 40)}`),
      log('Web Proxy', 3, createdAt, `${isoMinus(createdAt, 3)} proxy url="https://${d}/login" clickers=${clickers.length} cred_submit=1 (user=${u}) verdict="credential harvesting — page rendered, POST captured"`),
    )
    events.push(
      { id: 'SEG-5100', ts: after(4), name: 'Gateway retrospective sweep', details: `${n} mailboxes received the same lure from single sender infrastructure; purge running.` },
      { id: 'SEG-5110', ts: after(2), name: 'Proxy correlation — blast radius', details: `${clickers.length} users navigated to the credential page; 1 session submitted credentials (${u}) — password must be treated as burned.` },
      { id: 'EID-8610', ts: after(1), name: 'Identity watch', details: 'Clickers placed under 72h sign-in anomaly watch; cred submitter sessions being revoked.' },
    )
    attackTimeline.push(
      tl(5400, createdAt, 'attacker', 'Campaign sent from single sender infrastructure', `${n} recipients`),
      tl(4800, createdAt, 'user', 'First clicks land on credential page', `${clickers.length} users rendered the page`),
      tl(4200, createdAt, 'attacker', 'Credential POST captured from one session', `${u} — password burned`),
      tl(0, createdAt, 'system', 'Detection fired (retrospective sweep)', meta?.rule ?? 'EGW campaign rule'),
    )
    mitre.push({ id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Credential-harvesting link delivered at campaign scale; blast radius is the analysis objective.' })
    relatedUsers = [u, `${clickers.length - 1} other clickers (see proxy log)`]
    relatedAssets = ['mail-gateway']
  }

  // ============ v14 SIEM HEALTH / LOG TAMPERING ============
  // log-gap · log-cleared
  if (key === 'log-gap' || key === 'log-cleared') {
    const isGap = key === 'log-gap'
    events.push(
      { id: isGap ? 'SIEM-HB' : 'WIN-1102', ts: after(30), name: isGap ? 'Ingestion heartbeat lost' : 'Audit log cleared', details: isGap ? `${h} stopped forwarding — expected ${rr(40, 140)} EPS, current 0. Network path verified OK (udp/514 reachable), so the source stopped SENDING.` : `Event 1102 "The audit log was cleared" on ${h} — issued by ${u}. Humans rarely have a legitimate reason to clear the Security log.` },
      { id: 'WIN-7040', ts: after(60), name: isGap ? 'Forwarder service disabled' : 'Prior service tampering check', details: isGap ? 'Event 7040: SplunkUniversalForwarder start type → disabled, actor = the account in this alert. Manual stop, not a crash.' : 'No forwarder tampering found — the clearance was direct (wevtutil cl Security / clear-log), which the 1102 event records.' },
      { id: 'SIEM-GAP', ts: after(5), name: 'Visibility gap opened', details: isGap ? `Blackout window ${rr(38, 90)} min and counting — all host activity in the gap is UNRECORDED. Treat as intrusion window.` : `Audit trail on ${h} is broken from the clearance instant — backfill from intermediate forwarders / EDR telemetry.` },
    )
    attackTimeline.push(
      tl(7200, createdAt, 'attacker', isGap ? 'Payload / staging activity begins (pre-silence)' : 'Primary payload executed or data staged', 'Suspected — visibility degrades from here'),
      tl(3600, createdAt, 'attacker', isGap ? 'Log forwarder stopped (Event 7040)' : 'wevtutil cl Security executed (Event 1102)', 'Evidence suppression'),
      tl(1800, createdAt, 'attacker', isGap ? 'Host activity continues UNRECORDED' : 'Trail now blank on the host', 'Gap active'),
      tl(0, createdAt, 'system', 'Detection fired', isGap ? 'heartbeat monitor' : meta?.rule ?? 'SIEM rule'),
    )
    logs.push(
      log('Windows Security', 55, createdAt, `${isoMinus(createdAt, 55)} SecurityEvent eid=${isGap ? '7040 service=SplunkUniversalForwarder start_type=disabled actor=' + u : '1102 "The audit log was cleared" actor=' + u} host=${h} — LAST EVENT BEFORE ${isGap ? 'BLACKOUT' : 'CLEARANCE'}`),
      log('SIEM Health', 1, createdAt, `${isoMinus(createdAt, 1)} siem health=${isGap ? 'source_silent' : 'clearance_event'} host=${h} expected_eps=${rr(40, 140)} current_eps=${isGap ? 0 : 'n/a'} alert="${meta?.rule}"`),
    )
    mitre.push({ id: 'T1685.005', name: 'Clear Windows Event Logs', tactic: 'Defense Impairment', explanation: isGap ? 'Stopping the forwarder achieves the same blindness as clearing logs, without the 1102 event — check for both.' : 'Manual clearance of the Security log is a hallmark anti-forensic action.' })
    relatedAssets = [h]
  }

  // Category-aware structured fallback so every alert carries correlated events, timeline, and domain tab data
  if (events.length === 0) {
    const ruleLabel = meta?.rule ?? a.type
    if (category === 'Identity Security') {
      identity ??= {
        accountType: u.startsWith('svc') ? 'service account' : 'corporate user',
        privilegeLevel: /admin|root|priv|dc/i.test(a.title + ' ' + u) ? 'elevated' : 'standard',
        authHistory: [
          { ts: evt(1800), user: u, result: 'success', method: 'SSO / MFA', src: s, geo: a.enrichment?.srcGeo ?? 'unknown', note: 'observed in triggering window' },
          { ts: evt(86400), user: u, result: 'success', method: 'SSO / MFA', src: '10.0.1.15', geo: 'Ashburn, US (HQ)', note: '30-day baseline reference' },
        ],
        sessions: [{ id: `SES-${hex(6).toUpperCase()}`, startedAt: evt(1800), status: 'active', src: s, geo: a.enrichment?.srcGeo ?? 'unknown', device: h, trust: 'verify in Intune/MDM' }],
        mfa: { method: 'check IdP method log', registered: evt(7776000), events: [{ ts: evt(1800), method: 'token/claim', result: 'inspect SignInLogs' }] },
        riskSignals: [`Rule ${ruleLabel} triggered on ${u}`, `Compare source IP ${s} against 30d sign-in history`],
      }
      events.push(
        ev('IDP-1102', 1800, createdAt, 'Baseline sign-in check', `Prior session for ${u} logged before rule ${ruleLabel} fired from ${s}.`),
        ev('IDP-1108', 30, createdAt, 'Identity detection fired', `${a.source} flagged ${a.type} on ${u} / ${h}. Pivot to conditional access and token grants.`),
      )
    } else if (category === 'Cloud Security' || /k8s|kubernetes|container|gcp|azure|cloud|terraform/i.test(a.source + ' ' + a.type)) {
      const isK8s = /k8s|kubernetes|container|pod|etcd/i.test(a.source + ' ' + a.title)
      cloud ??= {
        provider: isK8s ? 'Kubernetes (audit.k8s.io/v1)' : /gcp/i.test(a.source + ' ' + a.rawLog) ? 'GCP Cloud Audit Logs' : 'Cloud Control Plane',
        account: `${u} @ ${h}`,
        apiCalls: [
          { ts: evt(600), call: a.type, resource: h, verdict: 'review' },
          { ts: evt(180), call: 'audit.lookup', resource: `src:${s}`, verdict: 'review' },
        ],
        resources: [h, `principal:${u}`],
      }
      events.push(
        ev(isK8s ? 'K8S-4001' : 'CLD-4001', 600, createdAt, 'Control-plane event observed', `Principal ${u} performed activity touching ${h} from ${s}.`),
        ev(isK8s ? 'K8S-4009' : 'CLD-4009', 20, createdAt, 'Policy / drift rule triggered', `Rule ${ruleLabel} fired — check IAM binding, CI/CD runner IP, and change window.`),
      )
    } else if (category === 'Endpoint Security' || category === 'Persistence') {
      endpoint ??= {
        deviceId: `HOST-${hex(6).toUpperCase()}`,
        os: /mac|dmg|launchagent/i.test(a.title + ' ' + a.rawLog) ? 'macOS 15' : /linux|ssh|sudo|cron/i.test(a.title + ' ' + a.rawLog) ? 'Ubuntu 24.04 LTS' : 'Windows 11 Enterprise',
        agentVersion: 'EDR 7.5.1',
        loggedInUser: u,
        processTree: [
          { pid: '2104', name: 'parent-proc', cmd: `context for ${h}`, user: u, note: 'inspect parent lineage in EDR' },
          { pid: '4188', name: 'flagged-proc', cmd: a.rawLog.split('\n').pop()?.slice(0, 140) ?? a.type, parent: 'parent-proc (2104)', user: u },
        ],
        files: [],
      }
      events.push(
        ev('EDR-4688', 300, createdAt, 'Endpoint telemetry captured', `Host ${h} (${u}) generated precursor process/persistence event matching ${ruleLabel}.`),
        ev('EDR-4690', 15, createdAt, 'Behaviour rule fired', `Check signer, prevalence, and parent/child lineage before containment.`),
      )
    } else if (category === 'Network Security' || category === 'Web Security' || category === 'Application & API Security') {
      network ??= {
        connections: [
          { ts: evt(240), proto: a.protocol ?? 'TCP', src: s, dst: dst ?? h, dstPort: a.dstPort ?? 443, info: `${a.source} flow context (${ruleLabel})` },
          { ts: evt(30), proto: a.protocol ?? 'TCP', src: s, dst: dst ?? h, dstPort: a.dstPort ?? 443, info: `triggering session — inspect volume, headers, and baseline` },
        ],
        ...(d ? { dns: [{ ts: evt(260), query: d, qtype: 'A', answer: dst ?? s }] } : {}),
      }
      events.push(
        ev('NET-3001', 240, createdAt, 'Precursor flow observed', `${a.source} logged traffic between ${s} and ${dst ?? h}:${a.dstPort ?? 443}.`),
        ev('NET-3009', 15, createdAt, 'Detection rule fired', `${ruleLabel} triggered — validate authz, request rate, and peer baseline.`),
      )
    } else {
      events.push(
        ev('SIEM-1001', 300, createdAt, 'Supporting telemetry event', `${a.source} recorded context for ${h} / ${u} (${s}) prior to ${ruleLabel}.`),
        ev('SIEM-1009', 15, createdAt, 'Rule triggered', `Verify scope, asset criticality, and adjacent sensor pivots before classifying.`),
      )
    }
    if (attackTimeline.length === 0) {
      attackTimeline.push(
        tl(600, createdAt, 'system', 'Precursor window opened', `Baseline check for ${h} / ${u}`),
        tl(120, createdAt, 'unattributed', 'Flagged activity observed', `${a.source} · ${a.type}`),
        tl(0, createdAt, 'system', 'Detection fired', ruleLabel),
      )
    }
    if (!relatedUsers.length && u && u !== 'n/a' && u !== 'N/A') relatedUsers = [u]
    if (!relatedAssets.length && h) relatedAssets = [h]
  }

  // correlation evidence for chains
  const correlation = chainId ? chainCorrelation(a, ctx, chainLabel) : undefined

  // v77 — corporate context: HR, change tickets, CMDB asset record and prior
  // activity, derived from the alert's own entities + ground truth so the
  // records always agree with the story the evidence tabs tell.
  const corp = buildCorpContext({
    key, hostname: h, username: u, srcIP: s,
    zone: meta?.zone, role: meta?.role,
    groundTruth: a.groundTruth,
  })

  // defensive chronology guarantees (gold-standard data-quality rule): no
  // artifact may be timestamped after the detection instant, and every
  // chronology reads in order regardless of builder branch order
  attackTimeline.sort((x, y) => x.ts.localeCompare(y.ts))
  events.sort((x, y) => x.ts.localeCompare(y.ts))
  logs.sort((x, y) => x.ts.localeCompare(y.ts))

  return {
    logs, events, attackTimeline, mitre, response, checklist,
    email, identity, endpoint, network, file, cloud,
    ...(correlation ? { correlation } : {}),
    ...(corp ? { corp } : {}),
  }
}

// ---------------- meta resolver (used by buildAlert) ----------------

export function metaForKey(key: string): KeyMeta | undefined {
  return KEY_META[key]
}

/** v60.1 P1B: register KEY_META for catalogue batches (called from the
 *  batch meta modules at import time — keeps the registry the single
 *  source templates.ts pulls in). Later explicit keys win. */
export function mergeKeyMeta(extra: Record<string, KeyMeta>): void {
  Object.assign(KEY_META, extra)
}
