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

export function domainFrom(raw: string): string {
  for (const d of MALICIOUS_DOMAINS) if (raw.includes(d)) return d
  const m = /(?:hxxp:\/\/|https?:\/\/)?([a-z0-9][a-z0-9-]*\.(?:com|net|org|xyz|info|top))/.exec(raw)
  return m ? m[1] : pick(MALICIOUS_DOMAINS)
}

export function hashFrom(raw: string): string | null {
  const m = /[a-f0-9]{64}/.exec(raw)
  return m ? m[0] : null
}

export const sha = () => hex(64)

export function ev(id: string, offsetSec: number, createdAt: string, name: string, details: string): EventEntry {
  return { id, ts: isoMinus(createdAt, offsetSec), name, details }
}

export function tl(offsetSec: number, createdAt: string, actor: string, event: string, details?: string): TimelineEvent {
  return { ts: isoMinus(createdAt, offsetSec), actor, event, details }
}

export function log(source: string, offsetSec: number, createdAt: string, text: string, level?: string): LogEntry {
  return { source, ts: isoMinus(createdAt, offsetSec), text, level }
}

// ---------------- response plans per category ----------------

export function responseFor(cat: AlertCategory, a: AlertContentLite): ResponsePlan {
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

export function checklistFor(cat: AlertCategory): string[] {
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

export const KEY_META: Record<string, KeyMeta> = {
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

export function chainCorrelation(a: AlertContentLite, ctx: ChainContext | undefined, chainLabel: string | undefined): CorrelationEvidence[] {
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
  auth?: { spf?: 'pass' | 'fail' | 'softfail' | 'none'; dkim?: 'pass' | 'fail' | 'softfail' | 'none'; dmarc?: 'pass' | 'fail' | 'softfail' | 'none' }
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
  // v603 wave 6: the mail-flow lane (Mail Transport source) plus the EGW
  // DL-abuse pair — the v79/v80 email package deferred from wave 5.
  'p2-mtx-relay-connector-abuse', 'p1-mtx-relay-campaign-registered',
  'p2-mtx-transport-bcc-exfil', 'p1-mtx-transport-journal-rule',
  'p2-egw-dl-abuse', 'p1-egw-dl-planned-announce',
  // Wave 8 & Wave 9 email templates (previously fell through to notice@ + alert title)
  'p2-w8a-mail-header-xmailer-drift-tp', 'p1-info-ctrl32-approved-maint',
  'p2-w8b-saas-inbox-rss-forward-tp', 'p1-low-ctrl06-scheduled-ops',
  'p2-w8b-mail-homoglyph-reply-tp', 'p1-low-ctrl07-sig-quirk',
  'p2-w8c-mail-ceo-ransom-threat-tp', 'p1-crit-ctrl17-change-window',
  'p2-w9-phish-sim-multiuser',
  // Wave 10 benign mail lookalikes (aligned-auth expected mail)
  'p2-w10-bec-lookalike-exec-assistant', 'p2-w10-mail-forwarding-ooo',
  'p2-w10-attachment-macro-finance', 'p2-w10-dmarc-fail-forwarder',
  'p2-w10-qr-code-mail-it', 'p2-w10-bulk-mail-hr-benefits',
  'p2-w10-thread-hijack-lookalike', 'p2-w10-attachment-password-zip-legal',
])

export const EMAIL_V79_PROFILES: Record<string, EmailV79Profile> = {
  // Wave 10 benign mail lookalikes — authentic aligned mail.
  'p2-w10-bec-lookalike-exec-assistant': {
    from: 'Executive Assistant <assistant@exec-personal.example>',
    subject: 'Board schedule — updated timings for Thursday',
    delivery: 'delivered — external personal domain, assistant-sent schedule note',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    note: 'Display name matches an executive; sending domain is the assistant personal domain with aligned auth and no payment request in body.',
  },
  'p2-w10-mail-forwarding-ooo': {
    from: 'Mailbox Audit <audit@corp.example>',
    subject: 'Mailbox forwarding rule created (calendar only, expiring)',
    delivery: 'audit record — forwarding rule scoped to calendar invitations',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    note: 'Rule copies calendar invitations only, carries a two-week expiry, and matches a recorded leave period.',
  },
  'p2-w10-attachment-macro-finance': {
    from: 'External Audit Team <audit@meridian-audit.example>',
    subject: 'Q3 reconciliation workbook — figures for review',
    delivery: 'delivered — macro workbook from engaged auditor domain',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    attach: [{ name: 'Q3_Reconciliation.xlsm', type: 'application/vnd.ms-excel.sheet.macroEnabled.12', size: '412 KB', verdict: 'macro recalculates locally, no network calls in detonation' }],
    note: 'Sender domain aligns with the audit engagement; detonation shows local recalculation only.',
  },
  'p2-w10-dmarc-fail-forwarder': {
    from: 'Industry Working Group <list@sector-forum.example>',
    subject: '[forum] Threat-sharing digest — weekly roundup',
    delivery: 'delivered — mailing-list forwarded, DMARC alignment broken by list modification',
    auth: { spf: 'softfail', dkim: 'pass', dmarc: 'fail' },
    note: 'Original DKIM signature present; list footer modification breaks DMARC alignment.',
  },
  'p2-w10-qr-code-mail-it': {
    from: 'IT Service Desk <it@corp.example>',
    subject: 'Enrol your security key — scan to open the enrolment portal',
    delivery: 'delivered — internal IT mail with QR to corporate enrolment portal',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [{ url: 'https://enrol.corp.example/mfa', verdict: 'corporate domain — matches IT enrolment portal' }],
    note: 'QR decodes to the corporate enrolment domain; sender authentication aligned.',
  },
  'p2-w10-bulk-mail-hr-benefits': {
    from: 'Benefits Provider <enrolment@meridian-payroll.example>',
    subject: 'Open enrolment is live — review your benefits choices',
    delivery: 'delivered — bulk provider send announced by HR in advance',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [{ url: 'https://portal.meridian-payroll.example/enrol', verdict: 'provider portal — matches HR announcement' }],
    note: 'Aligned provider domain; links land on the announced provider portal.',
  },
  'p2-w10-thread-hijack-lookalike': {
    from: 'Vendor Account Team <accounts@northstar-logistics.example>',
    subject: 'RE: Contract renewal — countersigned copy attached',
    delivery: 'delivered — vendor reply inside dormant thread after renewal',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    note: 'Headers chain to the original message IDs; sender domain aligned.',
  },
  'p2-w10-attachment-password-zip-legal': {
    from: 'External Counsel <counsel@lawfirm.example>',
    subject: 'Case documents — encrypted archive (password by phone)',
    delivery: 'delivered — password-protected archive from engaged counsel',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    attach: [{ name: 'case-documents.zip', type: 'application/zip', size: '2.1 MB', verdict: 'clean after decryption with out-of-band password' }],
    note: 'Password delivered by phone per engagement protocol; post-decryption detonation clean.',
  },
  // Wave 8 & Wave 9 email stories — authentic email senders, subjects,
  // attachments, URLs, and auth triads matching each template's rawLog.
  'p2-w8a-mail-header-xmailer-drift-tp': {
    from: 'Accounts Receivable <billing@northstar-industrial.example>',
    envelopeFrom: 'bounce@{d}',
    replyTo: 'ar-remittance@{d}',
    subject: 'RE: Invoice #NS-4419 — Updated Payment Remittance Confirmation',
    delivery: 'delivered — threaded reply passed perimeter filter; X-Mailer shifted mid-thread',
    auth: { spf: 'softfail', dkim: 'none', dmarc: 'softfail' },
    urls: [{ url: 'hxxps://{d}/invoice/ns-4419', verdict: 'look-alike billing portal — domain mismatch vs ERP vendor master' }],
    note: 'Reply landed inside an established vendor billing thread while X-Mailer shifted to python-smtplib and Reply-To switched to an unregistered external domain.',
  },
  'p1-info-ctrl32-approved-maint': {
    from: 'Northstar Billing <billing@northstar-industrial.example>',
    envelopeFrom: 'support@northstar-industrial.example',
    replyTo: 'billing@northstar-industrial.example',
    subject: 'RE: Invoice #NS-4420 — Automated Billing Ticket Created',
    delivery: 'delivered — sender transitioned invoicing platform to Zendesk',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [{ url: 'https://northstar-industrial.example/tickets/4420', verdict: 'verified vendor domain — matches ERP master record' }],
    note: 'X-Mailer changed from Exchange to Zendesk Mailer; SPF, DKIM, and DMARC all aligned with the established supplier domain and Reply-To matches From.',
  },
  'p2-w8b-saas-inbox-rss-forward-tp': {
    from: 'Microsoft 365 Security <security-noreply@microsoft.com>',
    subject: 'Exchange Audit Notification: Inbox Rule Created ("Sync-RSS-Updates")',
    delivery: 'audit record — new Outlook inbox rule created via authenticated session',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    note: 'Rule moves messages matching "password", "MFA", or "wire" into the RSS Subscriptions folder and marks them read — check initiating IP and prior sign-in logs.',
  },
  'p1-low-ctrl06-scheduled-ops': {
    from: 'Microsoft 365 Security <security-noreply@microsoft.com>',
    subject: 'Exchange Audit Notification: Inbox Rule Created ("Jira Digest Archive")',
    delivery: 'audit record — inbox rule created from Intune-compliant corporate device',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    note: 'Rule files automated jira-digest emails into Archive/Jira from a compliant corporate laptop. Review scope against baseline mailbox rules.',
  },
  'p2-w8b-mail-homoglyph-reply-tp': {
    from: '"H. M\u00fcller — Executive Office" <approval@xn--payrll-direct-update-e7b.info>',
    envelopeFrom: 'mailer@{d}',
    replyTo: 'approval@{d}',
    subject: 'Quick Approval Needed — Urgent Supplier Settlement Before Close',
    delivery: 'delivered — internationalized display/domain bypassed exact-match blocklist',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    note: 'Sender uses mixed-script punycode substitution on a 4-day-old domain while targeting Finance with executive urgency.',
  },
  'p1-low-ctrl07-sig-quirk': {
    from: '"J\u00fcrgen M\u00fcller — M\u00fcller GmbH" <accounts@mueller-gmbh.example>',
    envelopeFrom: 'accounts@mueller-gmbh.example',
    subject: 'Rechnung #2027-0184 — Dezember Wartungsservices',
    delivery: 'delivered — established European partner with non-ASCII display name',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    attach: [{ name: 'Rechnung_2027-0184.pdf', type: 'PDF document', size: '118.4 KB', verdict: 'clean invoice — matches ERP vendor master' }],
    note: 'Non-ASCII umlaut characters appear only in the display name; underlying ASCII domain is an established supplier with full SPF/DKIM/DMARC pass.',
  },
  'p2-w8c-mail-ceo-ransom-threat-tp': {
    from: 'Press & Compliance Desk <disclosure@{d}>',
    replyTo: 'negotiation@{d}',
    subject: 'Urgent — Confidential Q3 Board Materials (48-Hour Deadline)',
    delivery: 'delivered to executive mailbox — attachment flagged for manual review',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    attach: [{ name: 'Q3_MA_Board_Pack_Draft.pdf', type: 'PDF document', size: '1.8 MB', verdict: 'internal restricted document — hash matches SharePoint M&A library' }],
    note: 'Attached PDF carries Restricted classification markers matching internal repository content — verify source exfiltration path and escalate immediately.',
  },
  'p1-crit-ctrl17-change-window': {
    from: 'Leak Notice <disclosure-alerts@{d}>',
    replyTo: 'recover@{d}',
    subject: 'FINAL WARNING: Your Internal Data Will Be Released in 48 Hours',
    delivery: 'delivered — bulk spray across multiple mailboxes, attachment hashed',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    attach: [{ name: 'Company_Release_Proof.pdf', type: 'PDF document', size: '312.6 KB', verdict: 'public marketing press release (published 2022) — not confidential data' }],
    note: 'Mass-spray extortion email reusing a publicly available 2022 press release as purported leak proof.',
  },
  'p2-w9-phish-sim-multiuser': {
    from: 'Payroll Operations <payroll-notice@digest.techweekly.example>',
    envelopeFrom: 'mailer@digest.techweekly.example',
    subject: 'Action Required: Verify Direct Deposit Details Before Friday Payroll',
    delivery: 'delivered — multi-recipient click burst detected by web proxy',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [{ url: 'https://digest.techweekly.example/payroll-check', verdict: 'redirects to awareness training acknowledgement page (no credential POST)' }],
    note: 'Inspect X-Sim-Campaign header, sender IP, and proxy POST telemetry before initiating incident response.',
  },
  // v603 wave 6 — the mail-flow lane + the DL-abuse pair. Transport-level
  // stories: the mailbox row shows ONE representative message the
  // transport moved, faithful to each story's own relay/rule record.
  'p2-mtx-relay-connector-abuse': {
    from: 'Billing Team <billing@corp.example>',
    subject: 'Unpaid invoice — remittance attached (act within 24h)',
    delivery: 'relayed outbound via connector smtp-relay-03 — one of the invoice-bait wave the transport pushed for a corporate identity',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    attach: [{ name: 'INV-8821_remittance.xlsm', type: 'Excel macro workbook', size: '234.8 KB', verdict: 'macro-enabled invoice form — same family as last week\'s quarantined campaign' }],
    note: 'The message rides the corporate relay legitimately authenticated with a per-team credential — the spam traps and external-only recipient list are in the transport record, not the headers.',
  },
  'p1-mtx-relay-campaign-registered': {
    from: 'Product Digest <newsletter@corp.example>',
    subject: 'Q4 product digest — what shipped this quarter',
    delivery: 'relayed outbound via the registered marketing connector (campaign plan on file)',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    note: 'A subscriber-only campaign message: the plan id, the opt-in recipient scope and the service-identity sender are all in the transport record.',
  },
  'p2-mtx-transport-bcc-exfil': {
    from: 'AP Team <ap@supplier-meridian.example>',
    subject: 'Q4 settlement file — please confirm receipt',
    delivery: 'delivered to the CFO inbox AND silently blind-copied to an external archive domain by transport rule TR-812 minutes after the rule was created',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [{ url: 'https://files.supplier-meridian.example/settlement-q4.xlsx', verdict: 'legitimate supplier link — the exfil channel is the transport rule, not the content' }],
    note: 'An ordinary supplier mail to the CFO — the collection happens at the transport layer: the blind copy is the story, the message itself is unremarkable by design.',
  },
  'p1-mtx-transport-journal-rule': {
    from: 'Finance Operations <finops@corp.example>',
    subject: 'Weekly treasury summary (internal)',
    delivery: 'delivered to the finance team and journaled to the internal compliance archive under rule LH-2101 / change CHG-4521',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    note: 'Internal mail under the retention program: the journaling rule, its change ticket and the internal destination are in the transport record.',
  },
  'p2-egw-dl-abuse': {
    from: 'Billing Team <billing.shared@corp.example>',
    subject: 'Outstanding invoice — balance due (statement attached)',
    delivery: 'sent from the shared mailbox to the customer-announcements list at 03:xx, ahead of the gateway recall',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    attach: [{ name: 'Statement_8821.docm', type: 'Macro-enabled document', size: '156.2 KB', verdict: 'macro invoice form — same family as last week\'s quarantined campaign' }],
    note: 'The message left with valid corporate authentication — the shared mailbox, the hour and the DL policy edit are the story, not the headers.',
  },
  'p1-egw-dl-planned-announce': {
    from: 'Product Team <product@corp.example>',
    subject: 'Product update: the March release is live',
    delivery: 'sent by the dedicated announcements service account inside the scheduled release hour',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    note: 'The scheduled customer notice: right sender, approved copy, no attachment.',
  },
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
    subject: 'Invoice #INV-4821 — Approval Required Before Friday',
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
    from: 'Microsoft 365 Security <security-noreply@microsoft.com>',
    subject: 'Exchange Audit Alert: New Inbox Rule Created on {u}@corp.example',
    delivery: 'rule active — mail exfiltration in progress until the rule is removed',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // rule via authenticated EWS session
    urls: [],
    mitre: { id: 'T1114.003', name: 'Email Collection: Email Forwarding Rule', tactic: 'Collection', explanation: 'Auto-forward to an external freemail address is silent, continuous collection.' },
    note: 'Rule created 1-12h after an impossible-travel sign-in on the same account — the rule IS the second stage.',
  },
  'mailbox-forward-rule': {
    from: 'Microsoft 365 Security <security-noreply@microsoft.com>',
    subject: 'Exchange Audit Alert: Keyword Forwarding Rule on {u}@corp.example',
    delivery: 'rule active — keyword-scoped forwarding to an external domain',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },  // compromised but authenticated session
    urls: [],
    mitre: { id: 'T1114.003', name: 'Email Collection: Email Forwarding Rule', tactic: 'Collection', explanation: 'Finance-keyword forwarding from a session in an unusual location — collection aimed at AP fraud.' },
    note: 'Creator session geo (SG/NL) does not match the user baseline; destination is external. Compare against delegation records.',
  },
  'noise-shared-mailbox-rule': {
    from: 'Microsoft 365 Security <security-noreply@microsoft.com>',
    subject: 'Exchange Audit Alert: Forwarding Rule on customer-invoices@corp.example',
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
    delivery: 'delivered — bulk sender, authenticated, list-unsubscribe present',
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
    from: 'm.patel@{d}',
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
    from: 'Townhall Planning <townhall-planning@corp.example>',
    subject: 'RE: All-staff town hall — logistics',
    delivery: 'delivered — 216 replies in 15 minutes across 49 senders',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    note: 'Classic reply-all cascade: an all-staff thread, one "reply-all" answer, 49 participants piling on. Two unsubscribe replies confirm nobody is malicious. Benign — close as noise; consider a transport rule capping all-staff reply-all.',
  },
  'p1-bounce-backscatter': {
    from: 'Mail Delivery System <MAILER-DAEMON@corp.example>',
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
    from: 'Microsoft Purview DLP <dlp-noreply@corp.example>',
    subject: 'DLP Policy Digest: External Auto-Forwarding Detected (22 Mailboxes)',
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
    from: 'Ops Monitoring <ops-monitor@corp.example>',
    subject: '[Warning] Mailbox Quota at 97% — ops-shared@corp.example',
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
    from: 'SMS Relay <sms-gateway@corp.example>',
    subject: 'Verification Code: 448172',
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
    from: 'Branch Fax Gateway <fax-gw-branch@corp.example>',
    subject: 'Scanned Fax Document Received — 4 Pages [Ref #FX-44109]',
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
    from: 'Mail Postmaster <postmaster@corp.example>',
    subject: 'Mail Delivery Status Notification (Delay): Queue Flush in Progress',
    delivery: 'delivered in burst — upstream outage recovery, timestamps predate the flush',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    note: 'A 44-minute upstream outage deferred 222 messages; the queue flushed as a burst when service returned. Original timestamps predate the flush — the burst shape is the outage, not a campaign. Benign; verify queue drains to zero.',
  },
  'p1-holiday-card-vendor': {
    from: 'cards@{d}',
    subject: 'Season\'s greetings from the Meridian team',
    delivery: 'released — recurring seasonal wave from verified partners',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [{ url: 'https://{d}/card', verdict: 'card-service redirect — marketing tracker, not malicious' }],
    note: '46 e-cards from genuine partner domains, recurring each season. Links route through a card-service with tracking pixels — a marketing pattern, not a lure. Benign with tracking caveats.',
  },
  'p1-smtp-open-relay-test': {
    from: 'Postmaster <postmaster@corp.example>',
    subject: 'SEG Postmaster Notice: Relay Access Denied Summary (203.0.113.88)',
    delivery: 'rejected at gateway — relay enumeration, source blacklisted',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [],
    note: 'A spammer probed for open-relay: 160 RCPT TO attempts for external domains, all denied. The gateway is NOT an open relay — this is the proof. Source blacklisted; watch for follow-on from adjacent IPs.',
  },
  'p1-mail-relay-internal-open': {
    from: 'Product Launch <launch@corp.example>',
    subject: 'Q1 Product Updates & Early Access Preview',
    delivery: 'restricted + host scanning — service credential used to relay marketing',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    note: 'A build server holds a VALID service credential but relays marketing-shaped mail at 190/hour — either a misconfigured pipeline mailing on every build, or a compromised service account. Credential is valid (auth passes), the SCOPE is wrong. Restrict the relay scope and scan the host.',
  },
  'p2-bec-deepfake-call': {
    from: 'Treasury Approvals <finance-approvals@corp.example>',
    subject: 'RE: Wire Authorization #W-15428 — Verbal Approval Pending Callback',
    delivery: 'held — synthetic-voice indicators on the approval call',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    mitre: { id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Audio deepfake of the CFO authorizing a high-value wire — the phone channel is the attack.' },
    note: 'The "CFO" called to approve wire #15; voice analysis shows synthetic indicators and the mandated callback verification FAILED (number mismatch). Payment held. This is vishing + voice cloning — the email is only the workflow record. Verify out-of-band via a known number.',
  },
  'p2-bec-vendor-bank-change': {
    from: 'Anna Kowalski <a.kowalski@meridian-services.example>',
    subject: 'RE: Statement #1482 — Updated Remittance Banking Details',
    delivery: 'held — payment stopped before disbursement',
    auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    urls: [],
    mitre: { id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Supplier thread hijack: a 7-month authentic thread carries a new bank-detail request.' },
    note: 'The reply chain is authentic — the vendor mailbox is COMPROMISED. The bank-change reply slid into a real 7-month thread; only the callback verification caught it (new account matches a mule network). Vendor-side incident: notify via phone, not the compromised thread.',
  },
  'p2-bec-tenant-email-spoof': {
    from: 'CEO <ceo@{d}>',
    subject: 'Quick favor — gift card purchases',
    delivery: 'quarantined + sender blocked — look-alike tenant domain',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [],
    mitre: { id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Tenant look-alike: the display name reads internal, the envelope domain is attacker-controlled.' },
    note: 'The signature is a cloned corporate template and the display name is the CEO — but the envelope domain is a look-alike tenant (teamviewer-support.info) with zero alignment. Classic gift-card BEC. Block the domain; the ask is the tell.',
  },
  'p2-mail-endpoint-clickchain': {
    from: 'IT Service Desk <it-alerts@{d}>',
    subject: 'Action Required: Review Pending Payroll Notice',
    delivery: 'correlated alert — phish delivered, EDR blocked payload, firewall blocked C2',
    auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
    urls: [{ url: 'hxxps://{d}/login', verdict: 'original phish link (stage 1) — delivered 31 minutes before the click' }],
    mitre: { id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Full chain: phish → user click → payload execution → C2 callback — blocked at stages 3-4.' },
    note: 'The mail gateway missed it, the user clicked from fin-ws-14, the EDR behavior-blocked the payload, and the firewall killed the C2 callback. Defensive layers held — but the USER CLICKED: reset the credential, hunt the host for persistence anyway, and train/report the click.',
  },
}

