// ============================================================
// SOC Simulator — Playbook / Runbook library
// Interactive + amendable (amendments persist to the database)
// ============================================================

export interface PlaybookStep {
  id: string
  title: string
  description: string
  amended?: boolean
}

export interface Playbook {
  id: string
  title: string
  description: string
  icon: string
  severity: 'Critical' | 'High' | 'Medium'
  appliesTo: string[]
  steps: PlaybookStep[]
}

export const PLAYBOOKS: Playbook[] = [
  {
    id: 'pb-bruteforce', title: 'Brute Force / Password Spray Response', icon: 'key',
    description: 'Handle credential-guessing attacks against SSH, VPN or identity providers.',
    severity: 'High', appliesTo: ['Brute Force', 'Password Spraying'],
    steps: [
      { id: 'pb-bf-1', title: 'Scope the attack', description: 'Determine targeted accounts, source IP(s), duration and volume. Distinguish brute force (many attempts, one account) from spraying (few attempts, many accounts).' },
      { id: 'pb-bf-2', title: 'Enrich the source', description: 'Check threat intel for the source IP: known-bad? Tor exit? VPN/proxy? Check past 30-day history for the same actor.' },
      { id: 'pb-bf-3', title: 'Check for success', description: 'THE decisive question: search auth logs for any SUCCESSFUL login from the attacking source or against targeted accounts. Success converts this from noise to an intrusion.' },
      { id: 'pb-bf-4', title: 'Contain', description: 'Block the source at the edge (firewall/WAF/IdP conditional access). Enable or verify account lockout / smart lockout policies.' },
      { id: 'pb-bf-5', title: 'Protect accounts', description: 'Force resets on targeted accounts, verify MFA enrollment, and review sign-in risk policies for the tenant.' },
      { id: 'pb-bf-6', title: 'Monitor and document', description: 'Watchlist the IP for recurrence. Document disposition, evidence and any rule-tuning decisions in the ticket.' },
    ],
  },
  {
    id: 'pb-malware', title: 'Endpoint Malware / Dropper Response', icon: 'bug',
    description: 'Contain and investigate EDR malware detections on workstations and servers.',
    severity: 'Critical', appliesTo: ['Malware'],
    steps: [
      { id: 'pb-mw-1', title: 'Isolate — do not power off', description: 'Network-isolate the endpoint via EDR. Powering off destroys memory evidence and may trigger lost-key encryption. Isolation keeps forensics alive.' },
      { id: 'pb-mw-2', title: 'Preserve evidence', description: 'Capture a triage package: memory, processes, network connections, persistence locations, file hashes. BEFORE any remediation changes the host.' },
      { id: 'pb-mw-3', title: 'Identify the family', description: 'Hash lookup, behavioral match, C2 infrastructure — identify the malware family to predict its next moves (persistence, lateral spread).' },
      { id: 'pb-mw-4', title: 'Block IOCs estate-wide', description: 'Block file hash, C2 IPs/domains and dropped-file paths across EDR, proxy and DNS — protect the rest of the fleet, not just this host.' },
      { id: 'pb-mw-5', title: 'Hunt patient zero + spread', description: 'Find the entry point (phish? USB? exploit?) and search all endpoints for the same IOCs. Determine if other hosts are infected.' },
      { id: 'pb-mw-6', title: 'Recover', description: 'Clean or rebuild the endpoint. Only reconnect after re-imaging, patching, and credential rotation for users active on the host.' },
      { id: 'pb-mw-7', title: 'Post-incident review', description: 'Timeline, root cause, detection gaps, new detections to write. Feed lessons back into playbooks and rules — this is how the SOC improves.' },
    ],
  },
  {
    id: 'pb-phishing', title: 'Phishing Campaign Response', icon: 'mail',
    description: 'Process phishing reports, sandbox verdicts and clicked links end-to-end.',
    severity: 'High', appliesTo: ['Phishing'],
    steps: [
      { id: 'pb-ph-1', title: 'Purge the campaign', description: 'Search-and-destroy ALL copies across mailboxes (gateway + tenant). Speed matters more than perfect forensics — every minute risks another open.' },
      { id: 'pb-ph-2', title: 'Map the blast radius', description: 'Full recipient list, delivery status, and — critically — who OPENED, CLICKED or SUBMITTED credentials. Proxy/DNS logs confirm clicks.' },
      { id: 'pb-ph-3', title: 'Contain compromised users', description: 'Reset passwords + revoke sessions for submitters. If tokens were stolen (AiTM), also revoke OAuth grants — password resets alone do not evict token thieves.' },
      { id: 'pb-ph-4', title: 'Block the infrastructure', description: 'Block sender domain, URLs and attachment hashes at gateway, proxy and DNS. Submit IOCs to intel feeds.' },
      { id: 'pb-ph-5', title: 'Scan affected endpoints', description: 'Run EDR scans on machines belonging to openers/clickers — phishing frequently drops loaders.' },
      { id: 'pb-ph-6', title: 'Communicate and close', description: 'Targeted user awareness note (no blame), ticket documentation, and detection improvements: URL rewriting, sandbox rules, user-report culture.' },
    ],
  },
  {
    id: 'pb-ransomware', title: 'Ransomware Incident (SEV-1)', icon: 'lock',
    description: 'The worst day: active encryption. Minutes matter, evidence matters, backups matter most.',
    severity: 'Critical', appliesTo: ['Ransomware'],
    steps: [
      { id: 'pb-rw-1', title: 'Declare SEV-1 immediately', description: 'Activate the IR plan: incident commander, bridge call, management + legal notification. Do not wait for perfect information.' },
      { id: 'pb-rw-2', title: 'Stop the spread', description: 'Isolate affected hosts via EDR and, if needed, switch ports/VLANs. Kill encryption process trees remotely. Do NOT power off (evidence + lost keys).' },
      { id: 'pb-rw-3', title: 'Protect backups NOW', description: 'Take backup systems offline / immutable snapshots. Ransomware operators deliberately destroy backups first — this decides whether you can recover.' },
      { id: 'pb-rw-4', title: 'Preserve evidence', description: 'Memory, ransom note, sample binaries, all logs. Needed for negotiation decisions, forensics, insurance and law enforcement.' },
      { id: 'pb-rw-5', title: 'Scope the compromise', description: 'Which systems encrypted? What data was STOLEN (double extortion)? Find initial access and dwell time — usually days before detonation.' },
      { id: 'pb-rw-6', title: 'Eradicate and rebuild', description: 'Rebuild from clean images, rotate ALL potentially exposed credentials, patch the entry vector. Assume persistence until proven otherwise.' },
      { id: 'pb-rw-7', title: 'Recover carefully', description: 'Restore from verified-clean backups, stage reconnects, monitor aggressively for re-infection — attackers often retain access.' },
      { id: 'pb-rw-8', title: 'Post-incident', description: 'Executive report, regulatory notifications, lessons learned, detection/prevention backlog. Make the next attack fail earlier.' },
    ],
  },
  {
    id: 'pb-c2', title: 'C2 Beacon Detection Response', icon: 'radio',
    description: 'Respond to command-and-control beaconing — the moment an intrusion becomes observable.',
    severity: 'Critical', appliesTo: ['C2 Communication'],
    steps: [
      { id: 'pb-c2-1', title: 'Confirm the beacon', description: 'Regularity + jitter, size asymmetry, JA3/UA match, domain age. Rule out software updaters (they also poll) — but never rule out without proof.' },
      { id: 'pb-c2-2', title: 'Capture, then block', description: 'Get a PCAP of the session BEFORE blocking the IP — once blocked, the evidence stream ends and the implant may switch channels.' },
      { id: 'pb-c2-3', title: 'Isolate the host', description: 'EDR containment. The implant is running as a process — find it (established connections, signed-but-suspicious binaries, scheduled tasks).' },
      { id: 'pb-c2-4', title: 'Open an incident', description: 'C2 = confirmed compromise (SEV-1/2). Full IR process: preserve, investigate scope, hunt lateral movement with the same TTPs.' },
      { id: 'pb-c2-5', title: 'Hunt the fleet', description: 'Search the JA3, domain, and implant hash across all telemetry. Infra reuse means one beacon often means several.' },
      { id: 'pb-c2-6', title: 'Block and harden', description: 'Sinkhole/block the C2 infra; review egress rules (default-deny would have prevented this); add detections for the profile.' },
    ],
  },
  {
    id: 'pb-insider', title: 'Insider Data Theft Response', icon: 'user-x',
    description: 'Departing-employee and malicious-insider data loss — HR/legal coordination is part of the playbook.',
    severity: 'High', appliesTo: ['Insider Threat'],
    steps: [
      { id: 'pb-in-1', title: 'Verify the indicators', description: 'DLP classifier hits, USB activity, cloud sync patterns. False positives are common (legitimate work transfers) — establish intent signals (resignation, access without business need).' },
      { id: 'pb-in-2', title: 'Loop in HR + Legal FIRST', description: 'Before ANY user-facing action. Employment law, evidence handling and privacy rules apply. Work the case quietly to avoid tipping off the insider.' },
      { id: 'pb-in-3', title: 'Quantify the loss', description: 'Exactly which files/records, copied where, when. This determines breach-notification obligations and legal options.' },
      { id: 'pb-in-4', title: 'Contain carefully', description: 'Quiet access restriction, USB policy, DLP enforcement — coordinated with HR timing so evidence is not destroyed.' },
      { id: 'pb-in-5', title: 'Preserve evidence', description: 'Endpoint artifacts, DLP logs, USB serials, cloud audit trails — to forensic standards, for potential legal action.' },
      { id: 'pb-in-6', title: 'Close out', description: 'Legal outcome documentation, control improvements (leaver process, USB policy), and lessons for detection rules.' },
    ],
  },
  {
    id: 'pb-cloud', title: 'Cloud Key / Session Compromise', icon: 'cloud',
    description: 'Exposed API keys, stolen tokens and OAuth abuse in cloud identity.',
    severity: 'High', appliesTo: ['Cloud Compromise', 'Account Compromise'],
    steps: [
      { id: 'pb-cl-1', title: 'Kill the credential', description: 'Deactivate/rotate the key or revoke the token/grant — the single fastest containment action in cloud incidents.' },
      { id: 'pb-cl-2', title: 'Audit the blast radius', description: 'CloudTrail/audit logs: EVERY action under that identity since first unfamiliar use. Look for persistence: new users, roles, keys, federation trusts.' },
      { id: 'pb-cl-3', title: 'Find the leak source', description: 'Public repos, CI logs, container images, laptop malware. If you do not fix the source, the replacement key leaks too.' },
      { id: 'pb-cl-4', title: 'Harden the identity', description: 'Source-IP/region conditions, short-lived credentials (IRSA/OIDC), no long-lived keys in CI, secret scanning in pipelines.' },
      { id: 'pb-cl-5', title: 'Document', description: 'Timeline, actions, root cause — cloud incidents feed directly into posture improvements.' },
    ],
  },
  {
    id: 'pb-ddos', title: 'DDoS / Availability Attack', icon: 'zap',
    description: 'Volumetric and application-layer denial of service coordination.',
    severity: 'Critical', appliesTo: ['DDoS'],
    steps: [
      { id: 'pb-dd-1', title: 'Characterize the attack', description: 'Vectors (SYN, GET, DNS amplification), volume, source geography, target ports. Determines the mitigation route.' },
      { id: 'pb-dd-2', title: 'Engage upstream mitigation', description: 'Activate scrubbing (provider on-call) / contact ISP. Host-level blocking cannot absorb link saturation — upstream is the only lever for volumetric floods.' },
      { id: 'pb-dd-3', title: 'Apply edge defenses', description: 'Rate-limits, SYN cookies, challenge pages, cache-first routing for static assets.' },
      { id: 'pb-dd-4', title: 'Protect the origin', description: 'Verify origin health, shed load (queue, degrade gracefully), keep application monitoring distinct from attack noise.' },
      { id: 'pb-dd-5', title: 'Communicate', description: 'Incident bridge, status page, customer comms. Availability incidents are PUBLIC — comms discipline matters as much as mitigation.' },
      { id: 'pb-dd-6', title: 'Aftermath', description: 'Provider reports, cost of attack, permanent always-on vs on-demand mitigation decision.' },
    ],
  },
]

// BATCH 6 (v219) — merge semantics REPAIRED: canonical steps stay,
// amendments append by order. The v14 contract silently REPLACED the
// whole step list with the amendment rows the moment ONE custom step
// existed (playbookStepsFor returned the amended array alone), so
// adding step 1 to a 6-step runbook made the UI show 1 step. Pinned
// by tests/batch6-playbooks-career.test.ts.
export function playbookStepsFor(pb: Playbook, amended: Array<{ id: string; order: number; title: string; description: string; amended: boolean }>): PlaybookStep[] {
  if (!amended.length) return pb.steps
  const custom = amended
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((a) => ({ id: a.id, title: a.title, description: a.description, amended: true }))
  return [...pb.steps, ...custom]
}

/** BATCH 6 — metadata for a runbook the analyst authored in the UI.
 * Base runbooks resolve their metadata from PLAYBOOKS; only custom
 * ones carry this slice. `custom: true` marks an authored runbook
 * (deletable, fully reorderable). */
export interface CustomPlaybookMeta {
  title: string
  description: string
  icon: string
  severity: 'Critical' | 'High' | 'Medium'
  appliesTo: string[]
}

/** The runbook slice the state wire ships (additive: `custom` only
 * exists on authored runbooks). */
export interface PlaybookSlice {
  id: string
  steps: PlaybookStep[]
  custom?: CustomPlaybookMeta
}
