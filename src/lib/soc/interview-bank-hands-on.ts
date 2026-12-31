// ============================================================
// CyberRange SOC — v32 Interview Room: HANDS-ON INVESTIGATION BANK
// The practical round of the interview. Instead of asking what
// something IS, the interviewer hands the candidate a live alert,
// case or incident and asks them to walk through the actual
// hands-on investigation out loud: the queries they would run,
// the log sources and event IDs they would pull, the pivots in
// order, the artifacts they would collect, and the containment
// and escalation calls — with the why at every step.
//
// Same contract as the knowledge bank (BankQuestion) so the room
// route, personas, grading and follow-up machinery stay shared.
// Ten questions per level (L1 triage walk-throughs / L2 case
// investigations / L3 hunt and detection builds). Server-side
// only: prompts cross the API, goodAnswer/rubric NEVER do.
// ============================================================

import type { BankQuestion, InterviewLevel } from './interview-bank'

export const L1_HANDS_ON: BankQuestion[] = [
  {
    id: 'l1-ho-phish-001',
    level: 'L1',
    track: 'ho-phishing',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Let us go hands-on. It is 09:14 on a Monday. A finance user forwards you an email that looks like a DocuSign invoice, with a link pointing at docusign-auth.example.co. They did NOT click it. You have your SIEM, the mail console and a URL sandbox. Walk me through your investigation, step by step, from this email to a disposition.',
    goodAnswer:
      'A structured walk-through: pull the full internet headers and check the sender domain, the SPF/DKIM/DMARC results and the real sending infrastructure; detonate the URL in a sandbox (never from a production host) and capture the final redirect, payload and IOCs; tenant-wide search for the same sender domain, subject and attachment hash to find every other recipient; check whether anyone clicked — proxy/web logs for hits on that domain; disposition — if clicked and the payload executed, escalate as an incident with the affected hosts; if nobody clicked, purge the message from all mailboxes, block the sender domain, and document the verdict with evidence in the ticket.',
    rubric: ['header', 'spf', 'dmarc', 'sandbox', 'detonat', 'search', 'tenant', 'click', 'purge', 'block', 'ticket'],
    probe: 'Now you find three other users got the same email. What exactly do you do next, and in what order?',
  },
  {
    id: 'l1-ho-triage-001',
    level: 'L1',
    track: 'ho-triage',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'An alert fires: 4625 failed-logon burst — 38 failures in 4 minutes — on the service account svc_backup, source 10.2.4.17. That alert is yours now. Walk me through exactly what you do, hands on, from opening the ticket to closing it.',
    goodAnswer:
      'Hands-on walk-through: confirm the alert in the SIEM by pulling the raw 4625 events for that account and source, and read the failure reasons — wrong password, locked out, or account does not exist; then check whether ANY 4624 success followed from the same source for that account — a success changes everything; enrich the source IP — known jump host or backup server, or an unknown subnet; if a success exists, treat it as possible compromise: reset the password, notify the service owner, escalate to Tier 2 with the evidence timeline; if no success and the source is a known internal host with a stale credential (an old password on a scheduled task), disposition as a benign true positive, recommend tuning, and document every step in the ticket.',
    rubric: ['4625', '4624', 'success', 'source', 'enrich', 'reset', 'escalate', 'ticket', 'document', 'tuning'],
    probe: 'The source IP turns out to be a backup server you have never seen run on that schedule. Does that change your call — what do you check?',
  },
  {
    id: 'l1-ho-siem-001',
    level: 'L1',
    track: 'ho-siem',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Hands-on console work. Threat intel just flagged 203.0.113.87 as malicious. In your SIEM: which log sources do you query, what is your actual search for each one, and what question does each log source answer for you?',
    goodAnswer:
      'A concrete multi-source search plan, each source with its question: proxy/web logs — which internal hosts talked to that IP, on what ports and URLs, did the traffic succeed; firewall logs — allowed versus denied, first and last seen, volume trend; DNS logs — which domains resolved to the IP, so you can pivot from the infrastructure to domains and hunt the domains everywhere; EDR/network logs — which PROCESS made the connections, not just which host; then time-correlate the internal hosts that hit it, and search the other direction — anything else in the environment resolving to the same IP or touching the same domains in the same window. Every step names the log source AND the question it answers.',
    rubric: ['proxy', 'firewall', 'dns', 'domain', 'edr', 'process', 'host', 'correlat', 'pivot', 'search'],
    probe: 'The IP shows nothing in your logs — but a domain from its passive DNS history does. What do you do with that?',
  },
  {
    id: 'l1-ho-edr-001',
    level: 'L1',
    track: 'ho-edr',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'EDR alert on your console right now: suspicious PowerShell with an encoded command on a marketing workstation, and the process tree shows WINWORD.EXE spawning powershell.exe. Walk me through your hands-on response, in order, and the decision that ends it.',
    goodAnswer:
      'In order: read the full command line and decode the base64 with CyberChef to see what it actually does — the decoded string decides everything downstream; identify the parent — WINWORD means a document and probably a macro, so find which document (recent file opens, email attachments in the mail logs, file telemetry); check what the payload DID — network connections from powershell (Sysmon 3), files written (Sysmon 11), persistence created (run keys, scheduled tasks, services); check the user context and what else that account did; then the call: if the payload executed and reached out, isolate the host in the EDR preserving live state, notify the user and their manager, and escalate as an incident; if it was blocked before execution, close as a true positive contained — and still hunt the same document hash tenant-wide so the same attachment does not succeed elsewhere.',
    rubric: ['decode', 'base64', 'cyberchef', 'winword', 'macro', 'sysmon', 'network', 'persistence', 'isolate', 'escalate', 'hash'],
    probe: 'Decoded, the command pulls a second stage from a pastebin URL and you can see it succeeded. What changes?',
  },
  {
    id: 'l1-ho-triage-002',
    level: 'L1',
    track: 'ho-triage',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Ransomware canary: a readme_for_decrypt.txt appeared on a finance share and the canary-file alert is yours. It is 23:40 and you are the only analyst on shift. Walk me through your first ten minutes, hands on, and why each step comes where it does.',
    goodAnswer:
      'First ten minutes in order: verify on the console that encryption is actively running right now — file extensions changing, write volume, CPU; if yes, isolate that host at the EDR or network level FIRST — that single call stops the spread and buys every later step; identify reach — which other hosts have that share mapped, so you know what else can start encrypting; check backup integrity and whether backups are reachable from the affected network; page the on-call incident commander and open a major incident — ransomware is never a solo Tier 1 ticket; collect what the console already shows (accounts that ran on the host, processes, the first-write time) and hand it up; and do NOT power off or delete anything — preserve state for forensics. Every step named with its reason: the isolation is first because minutes of spread cost more than minutes of analysis.',
    rubric: ['verify', 'isolate', 'first', 'share', 'backup', 'page', 'incident', 'preserve', 'power', 'timeline'],
    probe: 'Second workstation on the same share starts renaming files while you work. What is your immediate action and what do you tell the incident commander?',
  },
  {
    id: 'l1-ho-siem-002',
    level: 'L1',
    track: 'ho-siem',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Impossible-travel alert: a user signed in from Lagos at 14:02 and from Toronto at 14:20, and MFA was satisfied on both. Walk me through the hands-on investigation in your actual consoles, and what evidence decides it.',
    goodAnswer:
      'Pull both sign-in events with full detail — client IP, user agent, device compliance state, auth protocol and which MFA method satisfied each; enrich both IPs — VPN exit, ISP, datacenter or residential; correlate with the VPN logs — if the Toronto sign-in is the user on the corporate VPN from a compliant device, Lagos is the anomaly; check WHAT the account did after each sign-in — inbox rules, OAuth consents, file downloads, email deletes — the post-auth activity is the real verdict material; if the suspicious session looks real: revoke all sessions and tokens, force a password reset, check for inbox rules, and escalate. The disposition comes from the evidence chain — device posture, MFA method and post-auth behavior — not from the alert name.',
    rubric: ['sign-in', 'ip', 'user agent', 'vpn', 'mfa', 'device', 'post', 'inbox', 'revoke', 'reset', 'escalate'],
    probe: 'Both MFA prompts were push approvals the user says they never saw. What does that tell you about the attacker, and what do you revoke first?',
  },
  {
    id: 'l1-ho-edr-002',
    level: 'L1',
    track: 'ho-edr',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Network anomaly alert: a server beaconing to 185.x.x.x every 60 seconds with about 4 seconds of jitter, HTTPS, and the pattern has fourteen days of history. You have EDR, proxy and DNS logs. Walk me through proving or disproving C2, hands on.',
    goodAnswer:
      'Rigorous beacon validation: proxy logs — pull all connections to that IP and domain, confirm the periodicity (count the intervals, measure the jitter) and the volume per beacon; DNS — which domain resolves there, when was it registered, does it rotate; EDR — attribute the owning process with Sysmon 3 and the process GUID: when did it start, what is its parent, is it a legitimate service or an injected process; look for a matching schedule — task, service restart or script that fires on the same cadence; hash the binary and check prevalence — one host or many; if C2 is confirmed this stops being a Tier 1 ticket: isolate the server, preserve memory, and escalate immediately with the full timeline; if it is a licensed telemetry agent hitting a vendor endpoint, disposition benign with the exact evidence that proves the schedule and the process — and note the intel false positive.',
    rubric: ['proxy', 'interval', 'jitter', 'dns', 'domain', 'process', 'sysmon', 'schedule', 'hash', 'prevalence', 'isolate', 'escalate'],
    probe: 'The process turns out to be signed, from a vendor you actually use — but on a schedule the vendor cannot explain. Where do you take it next?',
  },
  {
    id: 'l1-ho-esc-001',
    level: 'L1',
    track: 'ho-escalation',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'You have confirmed malware actively executing on an application server — not blocked, running right now. Walk me through exactly what you hand to Tier 2: what goes in the escalation, which artifacts you attach, and what you do with the host while you wait.',
    goodAnswer:
      'The escalation package: a one-line summary — what, where, when, current state; the timeline — first execution, first egress, persistence created, with event IDs and timestamps; attached artifacts — the process tree, the binary path and hash, decoded command lines, network connections with destinations, and the specific events (4688, Sysmon 1 and 3, DNS queries); actions already taken — isolated at the EDR, memory preserved, host status; what you deliberately did NOT do and why — no deletion, no power off, nothing that destroys state; and open questions for L2 — which shares the server touches, which credentials are on it. While you wait: keep the host isolated, watch for anti-isolation behavior, and keep writing the ticket as facts arrive — the escalation is built as you work, not reconstructed afterwards.',
    rubric: ['summary', 'timeline', 'artifact', 'hash', 'process tree', 'isolat', 'memory', 'ticket', 'not', 'question'],
    probe: 'Tier 2 asks you to also pull a memory image before they take over. Do you know how — and what do you do if you do not?',
  },
  {
    id: 'l1-ho-phish-002',
    level: 'L1',
    track: 'ho-phishing',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Worse Monday: the finance user DID click the DocuSign link at 09:31 and entered their credentials on the fake page. Same consoles, and the clock is running. Walk me through the full hands-on response for a confirmed credential capture.',
    goodAnswer:
      'Credential capture means the account is compromised until proven otherwise, and the order matters: revoke all active sessions and refresh tokens for the user FIRST — tokens survive a password reset, so revocation before reset, not after; force a password reset and re-check the MFA registration was not tampered; hunt what the attacker did in the hour they owned the account — mailbox audit logs for inbox rules created, forwarding set, other mailboxes opened, OAuth app consents granted, and phishing replies sent from the account; check for follow-on campaigns — emails to finance and HR with payment-change or payroll themes; purge the original phish tenant-wide and block the domain; check proxy logs for whether anyone ELSE visited the phishing domain; document the timeline and escalate — credential compromise with mailbox access is an incident, not a Tier 1 close.',
    rubric: ['session', 'token', 'revoke', 'reset', 'mfa', 'mailbox', 'rule', 'forward', 'consent', 'purge', 'proxy', 'escalate'],
    probe: 'You find an inbox rule hiding security alerts and a consent granted to an unknown OAuth app. What is the attacker still holding after your reset — and how do you cut it?',
  },
  {
    id: 'l1-ho-triage-003',
    level: 'L1',
    track: 'ho-triage',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Last hands-on before we wrap. Your queue: one Critical possible-C2 alert on a domain controller, three High phishing reports from the same department, eight Medium password-spray warnings on one account, five Low informational hits — and 40 minutes left in your shift. Walk me through your hands-on queue work and the reasoning for the order.',
    goodAnswer:
      'Order with reasons: the DC Critical first — identity infrastructure has the largest blast radius and it either becomes an incident in minutes or closes in ten; the three same-department phishes are ONE investigation — search once by sender, domain and subject and disposition all three together; the password-spray warnings — check whether the spraying source IPs overlap the phishing infrastructure, one query covers all eight and may link the campaigns; the Low informational items — batch-close with documented reasoning, never bulk-close unread; everything unfinished gets a written handover with the exact query results so the next analyst does not start cold. The reasoning — blast radius, batching, correlation, honest documentation — is what the panel grades, not a memorized order.',
    rubric: ['critical', 'domain controller', 'first', 'batch', 'same', 'correlat', 'source', 'handover', 'document', 'reason'],
    probe: 'Halfway through, the DC alert turns out to be a new scheduled task created by a service account at 03:00. What is your next query?',
  },
  {
    id: 'l1-ho-siem-003',
    level: 'L1',
    track: 'ho-siem',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Your authentication dashboard lights up: one external IP just failed logons for 61 different usernames against the VPN portal in nine minutes. You have the VPN auth logs, the domain controller logs and the SIEM. Walk me through the hands-on work in order — and the exact query that decides whether this is over or just starting.',
    goodAnswer:
      'In order: confirm the pattern — pull the VPN auth failures grouped by source IP and username, so you can see the spray shape for yourself; then run the deciding query — did ANY of those 61 usernames get a SUCCESSFUL authentication from that source, inside the spray window or the 48 hours after — cross-referenced with 4624 events on the internal side to catch what the account did next. That one success check is the hinge of the whole incident. If a success exists: disable the account and kill its active session immediately, then treat the host it landed on as in-scope and escalate with the timeline. If none: block the IP at the firewall, check which target accounts were locked out by the spray — that is a helpdesk impact you own — and put a watch on the roster. Document all 61 usernames: a spray list is reconnaissance, and the next campaign will reuse it.',
    rubric: ['group', 'source ip', 'success', '4624', 'window', 'disable', 'session', 'block', 'lockout', 'roster', 'watch', 'escalate'],
    probe: 'One of the 61 accounts shows a success from the same IP six hours AFTER you blocked it. What does that tell you — and what do you do first?',
  },
  {
    id: 'l1-ho-edr-003',
    level: 'L1',
    track: 'ho-edr',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'You cleaned a workstation this morning — AV is green, processes look normal. Before you close the ticket, the EDR shows a scheduled task named "SysTelemetryCheck" firing every 30 minutes that nobody can attribute. Walk me through the hands-on work, and what has to be true before you call this host clean.',
    goodAnswer:
      'Hands-on in order: read the task XML first — the action it runs, the binary path, the trigger, the author field; pull the binary and hash it, check prevalence across the estate and signature status, and detonate it in a sandbox if it is unsigned and rare; then the task history — 4698 and 4702 event logs show when the task was CREATED and MODIFIED, by which account, from which host, and a modification timestamp inside the compromise window is the smoking gun that ties persistence to the incident; then hunt the same task name, binary hash and author tenant-wide, because persistence rarely lives on one host. Before you call it clean: the task is deleted and its creation event is explained, the binary is gone everywhere it landed, the account that created it is identified with its access accounted for, and the tenant-wide hunt for the same tradecraft comes back empty. Closing on "AV is green" is closing on nothing.',
    rubric: ['task', 'xml', 'action', 'binary', 'hash', 'prevalence', 'sandbox', '4698', '4702', 'created', 'tenant', 'hunt', 'account', 'clean'],
    probe: 'The task was created two days BEFORE your compromise window by an account that left the company last month. Does that change your scope?',
  },
  {
    id: 'l1-ho-triage-004',
    level: 'L1',
    track: 'ho-triage',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'New alert, your queue: 4625 failed logons for 14 DIFFERENT user accounts in six minutes — but the source is an internal shared workstation, KIOSK-03, not the VPN. Spray attack, broken kiosk, or something else? Walk me through the hands-on triage and the query that decides it.',
    goodAnswer:
      'The source changes the first question: before treating it as an attack, characterize KIOSK-03 — who logs on there, what runs at startup, did anything change this morning. Hands-on: pull the 4625 events and READ the failure sub-status — C0000064 means usernames do not exist, which no kiosk misconfiguration produces; C000006A wrong-password bursts for usernames that DO exist, all at the same cadence, smells like one stale stored credential cycling through an app’s recipient or contact list — a broken service or kiosk app retrying with an old password against many local accounts; check for ANY 4624 success from that source, and what account the kiosk last authenticated as successfully; compare timestamps — machine-regular intervals say software, irregular and fast say a human with a tool. The deciding query: failures per account with sub-status and timing from that one source. Disposition either way is documented: a broken app goes to IT with the evidence, a spray from an internal host goes straight to escalation — different doors, and the evidence picks the door.',
    rubric: ['4625', 'sub-status', 'c0000064', 'c000006a', 'cadence', '4624', 'success', 'kiosk', 'query', 'document', 'escalate'],
    probe: 'The sub-status says wrong password for all 14, and account number 15 just succeeded. What is your very next action?',
  },
  {
    id: 'l1-ho-phish-003',
    level: 'L1',
    track: 'ho-phishing',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'The phishing sender you purged yesterday is back — same domain, new subject, and this time the attachment is a password-protected ZIP with the password in the email body. Hands-on: walk me through your work and why the password changes your sandbox routine.',
    goodAnswer:
      'The password changes the routine because sandboxes detonate the archive WITHOUT the password and see nothing — that clean result is the attacker’s design, not an all-clear. Hands-on: extract the archive in an isolated detonation environment using the password from the body — never on a production host; capture what exits — the real payload, its behavior, the IOCs; pull headers to confirm the sender infrastructure is the same or rotated; then the tenant-wide sweep matters more than yesterday’s: same sender domain, same subject template, same archive hash AND same attachment-naming pattern — because the password trick usually means the campaign is targeting people who ignored round one; check clicks and submissions for round one recipients; block the sender domain and the archive hash, purge the new wave, and add the naming pattern to mail-rule detection so round three trips a wire. Document the full chain — the password-protected archive is itself the escalation indicator: this campaign is now actively evading controls.',
    rubric: ['password', 'sandbox', 'detonat', 'isolated', 'headers', 'tenant', 'sweep', 'click', 'purge', 'block', 'pattern', 'evade'],
    probe: 'Two users already extracted the archive with the password before you saw it. What is your first console, and what are you looking for?',
  },
]

export const L2_HANDS_ON: BankQuestion[] = [
  {
    id: 'l2-ho-scope-001',
    level: 'L2',
    track: 'ho-scope',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'You take over a case: workstation DESK-114 beaconed to a known-bad IP for three days and L1 has already isolated it. This investigation is yours now. Walk me through how you scope it hands on — what you pull, in what order, and what question each artifact answers.',
    goodAnswer:
      'Scoping discipline, wide before deep: the identity — which user or users logged on to DESK-114 in the window (4624 types 2, 3 and 10), their recent authentication anywhere in the domain, any 4648 explicit-credential use; the network — the full egress list for the host from proxy and NetFlow, not just the flagged IP (real C2 has fallbacks), plus DNS for domains; the host — full process tree timeline from the EDR, first execution of the implant, persistence mechanisms, local group changes; the reach — file shares the host touched (5140/5145) and other hosts talking to the same destinations in the same window; deliverable — a scoped timeline answering who, entered how, ran what, reached where, touched what else. Order: identity and network first because they are fast, cheap and wide; deep host forensics second.',
    rubric: ['4624', 'user', 'proxy', 'netflow', 'dns', 'process tree', 'persistence', 'share', 'timeline', 'scope'],
    probe: 'The proxy shows a second destination IP, on a different ASN, same beacon cadence. What does that tell you about the implant and what is your next query?',
  },
  {
    id: 'l2-ho-lateral-001',
    level: 'L2',
    track: 'ho-lateral',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Hands-on: DESK-114 had domain credentials exposed in LSASS. Walk me through proving or ruling out lateral movement with those credentials — the exact log sources, event IDs and pivots you run, in order, and what closes each host as touched or clean.',
    goodAnswer:
      'The pivot chain: anchor on the user SID and DESK-114; 4624 across the domain filtered to that SID — logon type 3 network and type 9 NewCredentials from hosts OTHER than DESK-114 are the lateral signature; 4648 explicit-credential logons where the target user matches; 4688 process creations on candidate targets running under that account; network evidence — 5140/5145 admin share access (ADMIN$, C$) and remote-management ports (5985/5986 WinRM, 135, 3389) from DESK-114 in the window; correlate timing — a successful network logon followed by remote process creation on the same host is the confirmation; check 4720/4728 for privilege changes made with those credentials. Deliverable: a list of confirmed touched hosts with evidence per host — not a suspicion list.',
    rubric: ['sid', '4624', 'logon type', '4648', '4688', 'admin$', 'winrm', '5145', 'timing', 'evidence'],
    probe: 'You find one type-3 logon on FILESRV-07 with no process creation afterwards. Clean or not — what artifact decides it for you?',
  },
  {
    id: 'l2-ho-contain-001',
    level: 'L2',
    track: 'ho-contain',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Confirmed: an active Cobalt Strike beacon on APPSRV-02 with an interactive service account logged on, and leadership approves containment. Walk me through your hands-on containment — the exact order, what you verify after each step, and what you deliberately delay.',
    goodAnswer:
      'Containment order with verification at every step: isolate the host at the EDR first — cuts C2 while keeping the forensic agents alive; VERIFY isolation actually holds — check egress attempts from the host in firewall and EDR telemetry, because implants with alternate channels can survive naive isolation; freeze the identity — disable the service account (document what breaks first if minutes allow), force a reset, revoke its Kerberos tickets; kill the implant process tree only if the IR lead calls for it — otherwise preserve memory for forensics; work the persistence on the host — services, scheduled tasks, WMI subscriptions, run keys — removing per the IR plan; then scope outward: did that service account authenticate anywhere else in the last 30 days (4624, 4769)? What you delay: eradication and reimage until evidence is preserved. The senior part is the verification after each step — silent containment failure is how incidents spread during the fix.',
    rubric: ['isolate', 'verify', 'egress', 'disable', 'reset', 'ticket', 'memory', 'persistence', 'wmi', 'scope', '4624'],
    probe: 'After isolation, the host still shows successful DNS lookups through a second resolver path. What is happening and what do you change?',
  },
  {
    id: 'l2-ho-forensics-001',
    level: 'L2',
    track: 'ho-forensics',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Practical forensics: you get 30 minutes of live access to a suspect host before it is reimaged. Walk me through your live-response collection — what you capture, in what order, with what tools, and why that order.',
    goodAnswer:
      'Order of volatility drives the sequence: memory first — full capture with WinPMEM or an equivalent, because injected code, encryption keys and process context die with power; then live state — process list with hashes and command lines, netstat with owning PIDs, established connections, logged-in sessions; then credential-adjacent artifacts if authorized — registry hives, LSASS access indicators; then disk-adjacent volatile data — Prefetch, Amcache and Shimcache for execution evidence, SRUM for per-process network usage, a recent MFT slice and the USN journal; then targeted event log exports — Security, Sysmon, PowerShell 4104, RDP; chain of custody throughout — hash every capture, log who and when, write to a sanitized external drive, never to the suspect disk. The why: the reimage destroys everything you skip, so the order is set by how fast each artifact self-destructs, not by convenience.',
    rubric: ['memory', 'first', 'process', 'netstat', 'prefetch', 'amcache', 'shimcache', 'srum', 'mft', 'event log', 'hash', 'chain of custody'],
    probe: 'At minute 25 you must choose: Amcache or the full Security event log — you have time for one. Which and why?',
  },
  {
    id: 'l2-ho-cloud-001',
    level: 'L2',
    track: 'ho-cloud',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Cloud identity case, hands on: a user mailbox shows a rule named RSS Feeds created at 03:11 and new IMAP sign-ins from a datacenter ASN. Walk me through your investigation across the M365 and Entra consoles — what you pull in each, and what the eradication looks like.',
    goodAnswer:
      'Console by console: Entra sign-in logs — all successful sign-ins for the account over 30 days, filtered by ASN, location and client app; IMAP or POP sign-ins alongside interactive ones mean token or password abuse; check MFA registration changes and any NEW admin-consented OAuth applications — a malicious consent is persistence that survives password resets; Exchange admin — audit the mailbox: the rule itself, forwarding addresses, purged items, sent items in the attacker window; Unified Audit Log — search the principal for MailboxLogin, New-InboxRule, Add-MailboxPermission and consent events; eradication in order — revoke sessions and tokens, reset, remove the rule and any forwarding, revoke the malicious OAuth grant, then scope outward: who received mail from this account, which finance or HR staff got reply-to-changed invoices, and is the same ASN touching other accounts.',
    rubric: ['entra', 'sign-in', 'asn', 'imap', 'oauth', 'consent', 'inbox rule', 'forward', 'audit', 'revoke', 'scope'],
    probe: 'You find a consented OAuth app with Mail.Read and Mail.Send granted three weeks ago. Why is that worse than the rule — and what exactly do you revoke?',
  },
  {
    id: 'l2-ho-lateral-002',
    level: 'L2',
    track: 'ho-lateral',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Hands-on Kerberoasting: your new SIEM rule fires on 4769 service-ticket requests with RC4 encryption — 400 requests from one workstation in 90 seconds. Walk me through validating it hands on and working the case if it is real.',
    goodAnswer:
      'Validation on the raw events: pull the 4769s and confirm the encryption type 0x17, the service list being swept — high-value SPNs like sqlsvc and backupsvc versus a handful from one application — and the requester account and host; rule out the false positives — legacy apps that legitimately request many tickets, service-discovery scanners, mass reporting jobs; true-positive signals — admin-tier SPNs, empty SPN fields, odd hours, a normal user workstation as requester; then pivot: tool evidence on the host (Rubeus or Kekeo process artifacts, PowerShell SPN enumeration), what the requester did NEXT — new 4769 requests after a gap, 4720 and 4728 privilege changes; escalate on true positive: those service accounts are now crackable, so the response is credential triage — gMSA conversion, rotation, password length floors — and the requesting host is compromised until proven otherwise.',
    rubric: ['4769', 'rc4', '0x17', 'spn', 'requester', 'false positive', 'rubeus', 'pivot', 'gmsa', 'escalate'],
    probe: 'The sweep hit sqlsvc and backupsvc — both service accounts, both crackable offline. Walk me through your credential-triage order tonight.',
  },
  {
    id: 'l2-ho-rans-001',
    level: 'L2',
    track: 'ho-ransomware',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Mid-incident, hands on: encryption is confirmed on three file-tier servers, your earlier isolation calls stopped the spread, the IR lead is en route, and the next 20 minutes are yours. Walk me through what you actually do in those 20 minutes.',
    goodAnswer:
      'The 20 minutes, in order: identify the family from the note and file extensions — it determines decryptor availability and known actor TTPs; find patient zero and entry — earliest encrypted-file timestamp, the account that started encryption (4663/4656 file audit, 4688), and the initial access path — RDP type 10, VPN, or an exploited service; map the spread path — which shares and hosts were reachable from patient zero and whether any are starting now, watching file telemetry live; verify backups NOW — are they isolated from the domain, immutable, what is the last good restore point, and are the backup credentials safe; protect evidence — no deleting the note, no reimaging, preserve the encrypting process memory if it is still live; start the stakeholder log — known, assumed, next update time. Everything you do feeds the IR lead first briefing — that is the deliverable.',
    rubric: ['family', 'note', 'patient zero', '4663', '4688', 'entry', 'spread', 'backup', 'isolat', 'preserve', 'stakeholder'],
    probe: 'Backup check: last good restore point is 22 hours old AND the backup server is domain-joined. What does that change about your next 10 minutes?',
  },
  {
    id: 'l2-ho-forensics-002',
    level: 'L2',
    track: 'ho-forensics',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Deep hands-on: build the execution timeline for a compromised server from disk artifacts alone — the EDR agent was broken, so no EDR history exists. Walk me through the artifacts you process, in what order, and what each one contributes to the timeline.',
    goodAnswer:
      'The artifact stack with each contribution: $MFT plus the USN journal — filesystem truth: when the implant binary was created, modified, and where it lived; SRUM from the SOFTWARE hive — per-process network usage by day, which proves the beacon window even with no network logs; Amcache — first-execution evidence with SHA1s for the binaries; Shimcache — execution-order markers that prove presence in load order (pair it with Prefetch for actual proof); Prefetch — run counts and last-run times with referenced files; event logs — Security (4688 if audit policy allowed it, 4624s, 7045 service installs), System, PowerShell 4104, whatever Sysmon partial data exists; persistence sweep — Run keys, services in SYSTEM, scheduled task XML, WMI OBJECTS.DATA; correlate everything onto one timeline and note the confidence and bias of each entry — the deliverable is a defensible sequence with confidence levels, not an artifact dump.',
    rubric: ['mft', 'usn', 'srum', 'amcache', 'shimcache', 'prefetch', '7045', '4104', 'persistence', 'wmi', 'timeline', 'confidence'],
    probe: 'Shimcache shows the implant, Prefetch does not. Explain what that combination means and how you state it in the report.',
  },
  {
    id: 'l2-ho-scope-002',
    level: 'L2',
    track: 'ho-scope',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Insider case, hands on, from zero: finance shared-drive files turned up watermarked on a public paste site, posted two days ago, and you do not know the user. Walk me through your investigation end to end — the queries, the pivots, and where HR and legal change your process.',
    goodAnswer:
      'From zero: fingerprint first — exact file names, watermark strings, creation dates, then file-share audit history (5145 detailed access) for those specific files — WHO read them, from which host, when; build the reader list and narrow it — access in the days before the post, unusual volume, off-hours or personal-device access; correlate egress — proxy logs for paste and file-sharing sites per candidate, removable-storage history (USBSTOR registry, device serials), personal cloud sync agents (OneDrive personal, Dropbox processes); mailbox and cloud-drive audit if the files could move as attachments; the paste-site account is usually a burner — the pin comes from timing correlation between access events and the post; bring HR and legal in BEFORE interviewing anyone, because evidence handling rules change the moment it is an insider matter; deliverable — an evidence-backed access-to-post chain, or an honest candidate list with confidence levels.',
    rubric: ['5145', 'file access', 'who', 'proxy', 'usb', 'usbstor', 'cloud sync', 'timing', 'hr', 'evidence', 'watermark'],
    probe: 'Two candidates remain and both had legitimate access. What evidence separates a legitimate read from a collection — name the exact artifacts.',
  },
  {
    id: 'l2-ho-contain-002',
    level: 'L2',
    track: 'ho-contain',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Worst-case hands on: domain persistence is suspected — a golden-ticket pattern, TGTs with 10-year lifetimes, flagged on two domain controllers. Walk me through the hands-on eradication in order, with the reasoning for every step and what failure looks like if you skip one.',
    goodAnswer:
      'Golden-ticket eradication is a sequence where skipping a step re-compromises you: confirm first — pull the 4768/4769 evidence, compare the anomalous TGT lifetimes to domain policy, which accounts, from where; assume the krbtgt hash is stolen, because that is what a golden ticket means; plan the domain-wide window — this cannot be a quiet fix; reset the krbtgt password TWICE with the domain replication interval between resets — twice because old hashes stay valid within the ticket lifetime and the second reset invalidates the first generation; in the same window, flush ticket caches on high-value hosts (reboot or klist purge) and reset ALL privileged accounts; audit who could have harvested the hash — 4662 DS-Replication-Get-Changes-All abuse and a year of DA group membership; verify afterwards — no new 10-year TGTs post-reset; document the whole sequence for the board. Skip the second reset or the cache flush and the attacker is back in by Monday.',
    rubric: ['4768', 'tgt', 'krbtgt', 'twice', 'reset', 'interval', 'klist', 'flush', '4662', 'verify', 'document'],
    probe: 'CFO asks why the domain will be degraded for a maintenance window over a suspicion. Give me the 30-second answer you actually give.',
  },
  {
    id: 'l2-ho-cloud-002',
    level: 'L2',
    track: 'ho-cloud',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Cloud identity case on your bench: Microsoft Entra ID audit logs show a service principal nobody recognizes — "Finance Reporting Sync" — granted Mail.Read and Files.ReadWrite.All application consent at 02:11, from a country you do not operate in. Walk me through the investigation in order — the logs, the pivots — and the containment sequence with its reasons.',
    goodAnswer:
      'In order: pull the consent event itself — AuditLogs, operation "Consent to application" — and read WHO consented: a user account, almost certainly phished, plus the app client ID, its reply URLs and publisher; pivot on the client ID: service-principal sign-in logs — every mailbox and file the app actually touched since 02:11, volume and targets; check for persistence — new credentials or owners added to the service principal, extra consent grants from the same victim, inbox rules on the victim mailbox; then containment in order, each step with its reason: remove the consent grant first — that kills the app access instantly without touching the user; disable the victim account and revoke sessions AND refresh tokens — tokens outlive a password reset; block the client ID tenant-wide so it cannot be re-consented; then sweep every user the victim emailed for the same lure, because consent phishing never stops at one victim. Close with recovery: review what was read or modified, notify the data owners, file the client ID and infrastructure as IOCs.',
    rubric: ['consent', 'audit', 'client id', 'service principal', 'sign-in', 'touched', 'persistence', 'credential', 'revoke', 'disable', 'block', 'sweep', 'mailbox'],
    probe: 'You revoke everything, then find the same client ID consented by a SECOND user an hour ago. What does that change about the campaign — and about your sweep?',
  },
  {
    id: 'l2-ho-lateral-003',
    level: 'L2',
    track: 'ho-lateral',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Lateral movement, hands on: you have a confirmed-compromised analyst workstation, and the EDR process tree shows the operator ran "net group /domain" then reached two file servers over SMB within four minutes. Nothing else has alerted. Walk me through scoping the movement hands-on — your queries in order — and how you decide the containment reach.',
    goodAnswer:
      'Scope in order: first, 4624 Type 3 logons for the workstation account across every domain controller — which OTHER hosts did that account authenticate to, and at what times; for each hit, pull 4688 process creation around the logon — what RAN there: net commands, scheduled task creation 4698, service installs 7045, WMI activity Sysmon 19–21; pull 4769 Kerberos ticket requests for the account — service tickets reveal access beyond file shares, and a request for a DC service ticket changes everything; check whether lsass access or dumping tooling appears anywhere — if credentials were harvested, the ACCOUNT is burned, not just the workstation. The containment reach is evidence-driven but asymmetric: every host where the account authenticated AND ran anything unknown gets isolated at the EDR in the same pass — not sequentially, because a contained attacker pivots again with the time you give them — and if dumping is even suspected, reset the account and every account that authenticated from the touched hosts. When the evidence runs out, the reach goes WIDER than what you can prove, never narrower.',
    rubric: ['4624', 'type 3', '4688', '4769', 'kerberos', '7045', '4698', 'wmi', 'scope', 'isolate', 'same pass', 'reset', 'lsass', 'reach'],
    probe: 'You find a 4769 for the domain controller service on one of the two file servers, one minute before the SMB contact. What does that sequence mean — and what does it do to your containment plan?',
  },
  {
    id: 'l2-ho-rans-002',
    level: 'L2',
    track: 'ho-ransomware',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Containment call, live: encryption just started on the finance file server — 200 shares, 400 users, quarter-end close in six hours. Isolating it now stops the spread but takes finance offline at their worst moment. You are the senior on the floor. Walk me through the decision and the execution, out loud.',
    goodAnswer:
      'The call: isolate FIRST, and say the reason out loud — data that is already encrypted is already lost; the only thing still saveable is everything the encryption has NOT reached, and every minute of access risks the backups. A business outage is recoverable; a backup farm encrypted overnight is not. Execution in order: isolate the server at the network layer — EDR isolation or the switch port; immediately check the REACH — which other hosts have that share mounted, is encryption already moving to a second host, hit the canary files to confirm the spread state; preserve the ransom note and a few encrypted file names for family identification; verify the backups are NOT reachable from the infected segment — check that before anyone asks; then page the incident commander with the business framing — what is down, what is lost, what is preserved, the quarter-end impact stated plainly — so leadership can make the negotiation or restoration call with real numbers. Your job is the spread; theirs is the business decision. And no partial containment: rate-limiting SMB instead of isolating is how half the estate dies while everyone watches.',
    rubric: ['isolate', 'first', 'spread', 'reach', 'canary', 'backup', 'reachable', 'family', 'incident commander', 'business', 'restore', 'order', 'partial'],
    probe: 'The CFO says the quarter-end close is non-negotiable and asks for one hour before isolation. Give me the exact answer you give them — and what you do during that hour either way.',
  },
  {
    id: 'l2-ho-cloud-003',
    level: 'L2',
    track: 'ho-cloud',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Cloud bench case: a user consented to an OAuth application called "Mail Metrics Lite" from a lookalike publisher, and it now holds Mail.Read and Mail.Send via Graph API. Password reset will not evict it. Walk me through the hands-on investigation and remediation, in order, and the tenant-level fix that stops the sequel.',
    goodAnswer:
      'In order: pull the consent grant — when it was granted, by whom, from where, and the exact permissions — Mail.Send turns this from snooping into campaign infrastructure; audit the app’s activity — Graph sign-in service principals and Exchange mailbox audit logs show what it read and, worse, what it SENT: a consent-phishing app that mails itself to the victim’s contacts replicates by design; enumerate every other user who consented to the same app ID or publisher — one consent is rarely alone; remediate: revoke the app’s service-principal grants tenant-wide, revoke the affected users’ consent tokens and sessions, sweep for inbox rules the app or its operators created, and check for mail forwarded or sent from the compromised mailboxes. Tenant fix: block user consent to unverified apps — admin consent workflow instead — and alert on new consent grants to unverified publishers. Strong answers close the loop with the users: the contact list was the distribution channel, so the notification list is inside the mailbox audit trail.',
    rubric: ['consent', 'oauth', 'graph', 'mail.read', 'mail.send', 'service principal', 'audit', 'revoke', 'inbox rule', 'tenant', 'admin consent', 'unverified'],
    probe: 'The audit shows the app sent mail from 40 mailboxes in two hours. What does that do to your case classification and your next three actions?',
  },
  {
    id: 'l2-ho-for-005',
    level: 'L2',
    track: 'ho-forensics',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Timeline bench: at 02:10 an HR file server shows mass file reads, at 02:12 an admin account you do not recognize logged in via 4648-style explicit credentials, at 02:20 the proxy logged 1.1 GB outbound to a file-sharing site. You have Sysmon, Security event logs and proxy logs for three hosts. Build the timeline hands-on — your method, your artifacts, and the one gap that would embarrass you at the debrief.',
    goodAnswer:
      'Method: one timeline, all sources, normalized clock — the first discipline is checking time sync across the three hosts, because a five-minute skew rewrites the story. Pull in parallel: Security — 4624/4648 for the admin account’s appearance and origin, 4672 special privileges assigned, 4688 process creation on the server around 02:10-02:20 — what executed and under which account; Sysmon — event 1 process lineage with command lines, event 3 network per process — tie the 1.1 GB to a PROCESS, not just a host; event 11 file writes for staging artifacts like archives; proxy — the exact destination, account context if the proxy authenticates, and the full session window, not just the peak. The deliverable: entry, escalation, access, staging, exfiltration — each step with artifact and timestamp. The gap that embarrasses: declaring the exfiltration contents without file-access evidence — 4663/4656 object access or Sysmon file events on the read share — because "1.1 GB left" without "which files" is the question legal will ask and the log you did not enable is the answer you cannot give.',
    rubric: ['timeline', 'clock skew', '4624', '4648', '4672', '4688', 'sysmon', 'process', 'proxy', 'staging', '4663', 'file access', 'gap'],
    probe: 'The proxy window extends forty minutes past your last server event. What does that gap mean — and which artifact closes or confirms it?',
  },
]

export const L3_HANDS_ON: BankQuestion[] = [
  {
    id: 'l3-ho-hunt-001',
    level: 'L3',
    track: 'ho-hunt-design',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Hands-on hunt design: leadership gives you one week and one analyst to hunt living-off-the-land abuse that your detection rules miss. Walk me through the hunt you run — hypothesis, data stack, analytics, and how you know when you are done.',
    goodAnswer:
      'A methodical hunt: hypothesis — attackers use trusted Windows binaries (rundll32, mshta, regsvr32) with unusual command lines or egress, and signature rules miss it; data stack — 4688 or Sysmon 1 with FULL command lines (without them the hunt is dead on arrival), Sysmon 3 network events mapped to process GUIDs, proxy logs joinable to hosts; analytics — statistical outliers: command-line length and entropy per binary, rare parent-child pairs (rundll32 spawned by winword instead of explorer), egress-per-process baselines, run over 30 to 90 days of telemetry; outcome discipline — every anomaly resolves to benign (documented as a candidate detection) or malicious (escalated immediately), and the hunt retires into at least one new detection or tuning change; done means the hypothesis was tested across the full window, every finding is dispositioned, and the detection backlog moved — a hunt that produces a rule is a success even with no attacker.',
    rubric: ['hypothesis', 'command line', 'sysmon', 'outlier', 'parent', 'baseline', '30', 'disposition', 'detection', 'done'],
    probe: 'Your parent-child analytics light up on one binary every Tuesday 02:00. Walk me through what you look at in the first five minutes.',
  },
  {
    id: 'l3-ho-det-001',
    level: 'L3',
    track: 'ho-detection-build',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Build a detection hands on: suspicious scheduled-task creation, T1053.005 — from telemetry check to production rule to validation. Walk me through your build end to end, including what stops it shipping.',
    goodAnswer:
      'End to end: telemetry first — confirm the fleet captures 4698 and 4699 plus Sysmon 19/20/21; gaps get fixed before the rule exists, because a rule over missing data is a false-negative machine; logic — flag task creation where the action binary lives in a user-writable path, or the command line carries obfuscation markers (encoded commands, certutil or bitsadmin downloaders), or the creator context is a non-admin user, or the task runs at logon or boot and then performs network actions; whitelists — known scheduler jobs (Intune, SCCM, update mechanisms) by path AND publisher, maintained as a reviewed list, never a wildcard; metadata — ATT&CK mapping, severity by context (server versus workstation, account tier); validation — replay known-bad with Atomic Red Team T1053.005 in a test OU and confirm firing, then two weeks in monitoring mode reviewing every alert before promotion; production — documented thresholds, an owner, a quarterly review date. The build is not done when the rule fires — it is done when it is validated, owned and scheduled for review.',
    rubric: ['4698', 'sysmon', 'user-writable', 'obfuscat', 'whitelist', 'publisher', 'atomic', 'validation', 'monitoring', 'owner', 'review'],
    probe: 'Monitoring week produces 40 alerts, 39 of them SCCM. Show me exactly how you tune without killing the one real catch.',
  },
  {
    id: 'l3-ho-tel-001',
    level: 'L3',
    track: 'ho-telemetry',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Practical coverage work: your CISO asks how well you can actually see ATT&CK T1003 credential dumping today. Walk me through producing an honest, measured answer — the tests you run, the numbers you produce, and the deliverable.',
    goodAnswer:
      'From assumption to measurement: enumerate the sub-techniques — LSASS access, SAM registry reads, ntds.dit theft, and the Linux equivalents — and for each one answer three questions: does telemetry exist (Sysmon 10 LSASS access, handle events), does a detection exist on that telemetry, and has that detection ever fired and been validated; test empirically — run the techniques in a lab range or a purple-team exercise and record what fired, what logged silently, and what was invisible; quantify into a coverage matrix per sub-technique — detected, logged-only, blind — with DeTTECT or a maintained spreadsheet, the discipline matters more than the tool; deliver the gap plan ranked by how often the technique appears in real intrusions — LSASS access first; then close the loop: after the fixes, re-run the same tests and show the delta. The honest answer usually embarrasses the tool vendors, and that is exactly the point of measuring.',
    rubric: ['sub-technique', 'sysmon', 'lsass', 'ntds', 'purple', 'range', 'coverage', 'matrix', 'gap', 're-run', 'delta'],
    probe: 'Your matrix says LSASS access is blind on 20 percent of servers — legacy OS, agent incompatible. What is your interim compensating play?',
  },
  {
    id: 'l3-ho-c2-001',
    level: 'L3',
    track: 'ho-c2',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Hands-on C2 investigation: DNS telemetry shows a workstation querying ab4f91cd.example-logs.net every 5 minutes, subdomains of 30 to 40 base32 characters, mostly NXDOMAIN, with one resolving and holding a small HTTPS session. Walk me through the investigation hands on AND the detection you ship from it.',
    goodAnswer:
      'The walk-through: confirm the pattern statistically — query periodicity, subdomain entropy in the high band, NXDOMAIN ratio against the fleet baseline, because one weird host means nothing without a baseline; attribute the process — correlate the DNS client with Sysmon 3 and the process GUID to name the binary, its parent, and when it first ran; determine direction — resolve the responsive subdomain, check registrar and whois age, pull the HTTPS session from the proxy and fingerprint it (JA3/JA4, certificate details — self-signed with a random CN is a strong C2 signal); scope — fleet-wide search for the same domain, the same entropy pattern against other candidate domains, and the same binary hash anywhere else; respond — isolate the host, block and sink the domain, preserve the implant for analysis; the shipped detection — stacked analytics on DNS logs (entropy plus periodicity plus NXDOMAIN ratio) with the fleet baseline attached, plus a Sigma on the binary TTPs; then measure after 30 days — what it caught, what it false-positived, tune from evidence.',
    rubric: ['periodicity', 'entropy', 'nxdomain', 'baseline', 'process', 'sysmon', 'ja3', 'cert', 'scope', 'isolate', 'sigma', 'measure'],
    probe: 'Six weeks later the same host starts beaconing with 90-second intervals and NO NXDOMAIN pattern. Why does your detection miss it and what do you add?',
  },
  {
    id: 'l3-ho-det-002',
    level: 'L3',
    track: 'ho-detection-build',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'The hard detection build, hands on: detect Pass-the-Hash and NTLM relay in your environment — the exact log anatomy you build on, the false-positive war you will fight, and how you tune without killing the signal.',
    goodAnswer:
      'Built on logon anatomy: 4624 with logon type 9 (NewCredentials) and the NtLmSsp process, type 3 logons with NTLM-only key-length anomalies, Sysmon 10 LSASS handle access by a non-system binary joined to subsequent type-3 logons from the same source, and 4648 explicit-credential events where NTLM was the package; the false-positive war — legacy service accounts that legitimately relay NTLM, backup agents, authenticated vulnerability scanners; the senior move is tuning by reference data, not thresholds: allow-list the exact account-times-source-times-target triples that are architecturally NTLM and alert everything else at high severity; then fix the environment, not just the rule — audit NTLM usage site-wide, drive application owners off NTLM, and shrink the allow-list every quarter; validate with purple-team passes (sekurlsa::pth in the range) and ship with an ATT&CK map to T1550.002 and a documented suppression rationale per allow-list entry — an unexplained suppression is a future breach finding.',
    rubric: ['4624', 'logon type 9', 'ntlm', '4648', 'sysmon 10', 'lsass', 'allow-list', 'reference', 'audit', 'purple', 't1550', 'suppression'],
    probe: 'Six months in, the allow-list has grown to 200 entries and someone proposes raising the score threshold instead. Argue the case.',
  },
  {
    id: 'l3-ho-hunt-002',
    level: 'L3',
    track: 'ho-hunt-design',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Hunt design, hands on: build and run a hunt for data staging before exfiltration — archive creation, mass file collection, staging shares. Walk me through the hypothesis, the data, the analytics, and your decision framework when something lights up.',
    goodAnswer:
      'The hunt: hypothesis — exfiltration is preceded by staging: archives created outside backup windows, mass file reads followed by a single large write, or collection onto a staging host; data — 4663 file audit with detailed handles on high-value shares, Sysmon 11 file writes with extension tracking, 4688 for archiver processes (rar, 7z, zip with switches like -p or -m0), proxy and egress volume per host; analytics — ratio analytics (reads-to-writes per user-share per day), rare-archiver execution, archive creation into a directory with zero further access — write-and-abandon is a staging signature — and size outliers against 90-day baselines; decision framework on a hit: identity first (whose context ran it), then intent artifacts (command lines, destinations, timing against shift patterns), then severity — personal-backup behavior is benign and gets tuned, role-inconsistent access with egress preparation escalates immediately; outputs — a documented disposition for every anomaly plus at least one new detection or an audit-log expansion. Hunting is a process with a paper trail, not a feeling.',
    rubric: ['hypothesis', '4663', 'archive', '7z', 'ratio', 'baseline', 'staging', 'identity', 'disposition', 'detection', 'paper trail'],
    probe: 'Your ratio analytics flag a developer archiving 40 GB to a personal cloud drive — off-hours but low sensitivity files. Disposition it for me out loud.',
  },
  {
    id: 'l3-ho-c2-002',
    level: 'L3',
    track: 'ho-c2',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Advanced hands-on C2: your adversary uses domain fronting with TLS fingerprints rotating every session — JA3 changes per connection and your proxy rules keep losing them. Walk me through how you re-architect the telemetry and detections hands on, and where you concede the limit.',
    goodAnswer:
      'Attack the infrastructure from the data side: fronted domains defeat SNI and domain blocking, so pivot to what they cannot rotate cheaply — destination IP reputation clusters, CDN edge behavior, and above all the beacon math: session periodicity and jitter distribution survive fingerprint rotation, so build streaming analytics that score host-times-destination pairs on interval regularity regardless of identity; JA3 rotation is itself the signal — fingerprint the churn: a process whose JA3 set has high entropy is anomalous, because legitimate browsers rotate rarely and predictably; bind egress to process — Sysmon 3 joined to proxy identity pins every session to a binary, and unattributed egress becomes an alert class of its own; when the actor moves to residential proxies, the asymmetry is ASN versus device posture — corporate credentials on consumer ASNs; operationalize all four detections, share infrastructure indicators with your ISAC, and concede the honest limit: a determined actor beats pure network analytics, so the architecture pairs it with endpoint truth and a hunt cadence — defense in depth across identity, endpoint and network.',
    rubric: ['domain fronting', 'sni', 'ip reputation', 'periodicity', 'jitter', 'ja3', 'churn', 'process', 'join', 'residential', 'endpoint', 'limit'],
    probe: 'The actor adapts: they now mimic your backup agent exactly — cadence, JA3, bytes. What breaks the tie for you?',
  },
  {
    id: 'l3-ho-mal-001',
    level: 'L3',
    track: 'ho-malware',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Hands-on malware triage: a first-stage loader arrives from a real phish — a 4 MB ISO with an LNK inside — and nobody hands you a sandbox report. Walk me through your triage workflow tool by tool and decision by decision, ending in the detections you ship.',
    goodAnswer:
      'The workflow in order and safety: static first inside an isolated VM — dump the LNK targets and arguments, parse the ISO layout, strings with FLOSS for stacked and encoded content, PE header triage — imports tell capabilities (WinINet plus CryptStringToBinary means downloader plus decode), check the signature and compile-timestamp lies; controlled detonation — REMnux VM with no host network, INetSim or FakeNet on the first run to capture the C2 attempt domains and URIs, Wireshark review, then a second run with a TLS MITM (mitmproxy) to read and capture the follow-on payload; behavioral evidence — Sysmon on the VM for process tree, file writes and persistence, API monitoring for evasion checks; intel loop — hashes, C2 infrastructure, mutexes, victim-adaptive values; detection artifacts — YARA on the loader family, Sigma for the observed TTPs (parent-child, command lines), and push the IOCs into the SIEM for a 30-to-90-day retro-hunt; document for reproducibility — another analyst must be able to repeat the run from your notes, and every claim in the report traces to an observable you captured.',
    rubric: ['static', 'lnk', 'strings', 'floss', 'imports', 'detonation', 'remnux', 'fakenet', 'mitm', 'sysmon', 'yara', 'sigma', 'retro', 'reproduc'],
    probe: 'The loader sleeps 20 minutes before its first beacon — your sandbox verdict is clean. How do you build triage to stop missing sleepers?',
  },
  {
    id: 'l3-ho-tel-002',
    level: 'L3',
    track: 'ho-telemetry',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Post-red-team, hands on: the red team reached domain admin and your EDR never alerted — they hand you only the final TTP list. Walk me through your hands-on gap analysis and remediation build, and how you prove the gap actually closed.',
    goodAnswer:
      'Reconstruct, do not theorize: for each TTP on their list, pull the raw telemetry captured during the exercise window and ask three questions per step — was it logged, was it detectable from what was logged, and did it alert; if it alerted and nobody responded, the problem is routing and queue latency, not detection; rebuild the attack path from the logs to find the silent links — that exposes the exact missing Sysmon events or log sources; prioritize by chokepoint — the earliest silent step that blocks the most downstream paths, usually credential access or the initial execution chain; build the fixes hands on — extend the Sysmon config for the missing events, write the detections with the red team replaying their steps as the validation pass, and fix the routing hole if one swallowed a firing rule; re-run the exercise or an atomic subset and produce the before/after coverage matrix as the measured delta; institutionalize — the Sysmon config and detection set go under version control with review dates, and every future exercise replays against them. Blame the pipeline, not the analysts — unless the pipeline was fine and the analysts were not watching it.',
    rubric: ['reconstruct', 'logged', 'detectable', 'alerted', 'silent', 'sysmon', 'chokepoint', 'validation', 're-run', 'delta', 'version control', 'routing'],
    probe: 'Your analysis shows one rule fired correctly 40 minutes into the exercise and nobody touched it. Where does that failure actually live — and what do you change?',
  },
  {
    id: 'l3-ho-det-003',
    level: 'L3',
    track: 'ho-detection-build',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Final hands-on: you are asked to stand up the detection-engineering lifecycle for a SOC that currently ships rules straight to production with no validation. Walk me through the pipeline you build end to end — gates, measurement, hygiene — and the pitch that gets it funded.',
    goodAnswer:
      'The lifecycle: source control — every rule in a repository, Sigma as the portable format, changes by pull request, no direct production edits; validation gates — technique replay (Atomic-style) in a test range where the rule must fire on the technique, a false-positive corpus replay where it must stay silent on the benign corpus, lint and schema checks, peer review with an ATT&CK mapping; staging — two weeks in alert-only monitoring with daily review and measured precision before promotion; deployment — versioned rollout through CI with instant rollback, detection-as-code to the SIEM and EDR; measurement — per-rule precision and recall over time, MTTD contribution, alert-volume dashboards that retire noisy rules loudly rather than silently; hygiene — quarterly technique-coverage review against the DeTTECT matrix, explicit retirement criteria (no fire in six months AND technique untested means archive, not decay), and a suppression policy with expiry dates; the pitch to leadership — this pipeline turns detection quality from vibes into numbers: precision, coverage and MTTD per rule, which is also the pitch that funds it.',
    rubric: ['source control', 'sigma', 'pr', 'atomic', 'validation', 'false positive', 'corpus', 'staging', 'monitoring', 'precision', 'rollout', 'mttd', 'quarterly', 'retirement'],
    probe: 'The SOC lead says validation weeks will cost them a product launch window. Give me the counter-argument you actually make — with numbers.',
  },
  {
    id: 'l3-ho-hunt-003',
    level: 'L3',
    track: 'ho-hunt-design',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Hunt brief, live: your CI/CD runners build the software that ships to every customer, and intel says your sector is being targeted through build-system implants. Design the hunt with me — hypothesis, telemetry, the actual queries, validation — and tell me what a negative result still buys you.',
    goodAnswer:
      'Hypothesis, one falsifiable sentence: a compromised runner beacons or exfiltrates source and artifacts to infrastructure outside the approved set — SCM, package registries, artifact stores. Telemetry first, because runners are a telemetry desert in most estates: process creation, network connections and DNS from runner hosts, plus pipeline audit logs — who added a build step, when, from where. The queries: egress from runner subnets stacked against the destination allowlist — the residual is short and readable; new build-step insertions correlated with unusual actors or hours; child processes of build tools that should never spawn shells or curl to raw IPs. Validation: every anomaly gets provenance — a runner pulling a maintainer image is baseline, a curl to a pastebin is finding-grade — and the surviving query replays against 90 days to measure the base rate before anyone calls it a detection. The negative result still ships two things: the telemetry gaps you hit become the detection-engineering backlog with named owners, and the allowlist you built becomes a standing detection — a hunt that finds nothing is not a wasted hunt, it is a documented coverage line.',
    rubric: ['hypothesis', 'falsifiable', 'runner', 'telemetry', 'audit', 'build step', 'egress', 'allowlist', 'stack', 'provenance', 'base rate', 'negative', 'gap', 'backlog'],
    probe: 'Your residual egress list has one entry: a runner pulling from an IP that resolves to your own CDN — except the DNS answer changed two weeks ago. What do you do with it?',
  },
  {
    id: 'l3-ho-mal-002',
    level: 'L3',
    track: 'ho-malware',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Senior malware triage, no sample: EDR killed a process on a domain-joined server, the binary self-deleted, and what you hold is a memory capture and the Sysmon logs. Walk me through the triage — what you extract, in what order — and how you turn it into a detection that survives the next recompile.',
    goodAnswer:
      'Order of extraction: memory first — volatility pslist and pstree against Sysmon 1 to find the injection topology, then the malicious process memory region: strings, injected shellcode markers, and above all the CONFIG — C2 addresses, rotation schedules, campaign IDs, exclusions; Sysmon corroborates and extends: event 3 network connections give the C2 with timestamps and process attribution, events 10 and 8 give process access and remote-thread injection, events 11 and 13 give the file writes and registry keys for persistence you have not found yet; rebuild the family identity from the config, not the hash — a hash you can never detonate is one IOC, a config is the whole campaign. Into a detection: behavioral, never atomic — the injection pattern (process access to a remote process plus a thread create) and the protocol fingerprint from the C2 conversation, validated by replaying the captured artifacts against the rule in the range until it fires on the technique and stays silent on the corpus. The hash goes to intel and expires; the behavior goes to the rule and survives the recompile — that is the whole point of senior triage.',
    rubric: ['memory', 'volatility', 'pstree', 'strings', 'config', 'c2', 'sysmon', 'injection', 'persistence', 'family', 'behavior', 'fingerprint', 'replay', 'rule'],
    probe: 'The config decodes to three C2s, all behind the same ASN, all registered within a day of each other. How do you weaponize that pattern without alerting the operator?',
  },
  {
    id: 'l3-ho-de-004',
    level: 'L3',
    track: 'ho-detection-build',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Detection build, live: pass-the-hash in a Windows estate. Build the detection with me right now — the event, the fields, the logic, the baseline you need, and the atomic test that proves it fires.',
    goodAnswer:
      'The mechanics first: PtH authenticates with the NT hash, no plaintext — so the event is 4624 logon type 3 or 9 where LogonProcessName is NTLM, with the giveaway fields: KeyLength 0 in older stacks — no session key for hash-based auth — and the account authenticating from hosts it has no business touching. The build: SecurityEvent | where EventID == 4624 | where LogonType in (3, 9) | where LmPackageName has "NTLM" — then the disciplines that make it survive production: baseline per account — every service account authenticates by NTLM somewhere, so the rule is a DELTA from the account’s known source-host set, not an absolute allow-list; join the target host tier — logons to Tier-0 assets by non-admin sources escalate regardless of baseline; and state the data dependency — 4688 and 4776 would sharpen it, and without DC log telemetry the rule is fiction. The atomic: run a controlled PtH — mimikatz sekurlsa::pth or an Impacket wmiexec with the hash — in the range, assert the rule fires with the right fields, and the negative corpus: normal SMB and service traffic stays quiet. Strong answers name the miss unprompted: AES-only Kerberos environments and pass-the-ticket bypass NTLM telemetry entirely — the PtH rule is one lane of identity detection, not the highway.',
    rubric: ['4624', 'logon type', 'ntlm', 'keylength', 'baseline', 'delta', 'tier', 'dependency', 'mimikatz', 'impacket', 'atomic', 'negative', 'miss'],
    probe: 'Two weeks in production, the rule fires exclusively on a monitoring suite’s service account. Tune it live — what exactly changes and what proof ships with the change?',
  },
  {
    id: 'l3-ho-hunt-004',
    level: 'L3',
    track: 'ho-hunt-design',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Hunt design, live: DLL search-order hijacking used for persistence. Give me the hypothesis, the exact data stack, the query shape, and what a positive and a negative finding each produce.',
    goodAnswer:
      'Hypothesis, falsifiable: an adversary is loading malicious DLLs by placing them where a legitimate, auto-elevating or service-hosted executable resolves them first — so somewhere in the estate, a signed binary is importing code from a non-signed DLL in an application directory. Data stack: Sysmon event 7 — image loads, with Signed and Signature fields; event 11 — file creates, for the drop that preceded the load; event 1 — process lineage, because the loader’s parent matters; event 13 — registry persistence adjacent to the known abuse, the Run keys and KnownDLLs paths. Query shape: image loads where the loaded module is UNSIGNED while the parent process is SIGNED, joined to module names whose legitimate copies live in System32 — the mismatch — clustered by host, parent binary and dropped-file path; sharpen with prevalence — an unsigned dll32.dll seen on one host out of four thousand is the finding, the same shape on a thousand hosts running one internal app is a bad developer. Positive finding: the host, the loader, the dropped DLL — into containment and a new detection with the exact signature. Negative finding: the baseline itself — the table of legitimate unsigned module loads per application, which becomes the reference set that makes next quarter’s hunt one query. Strong answers say the falsifier out loud: if every unsigned load resolves to an accounted-for application, the hypothesis dies this cycle and the document proves it.',
    rubric: ['hypothesis', 'falsifiable', 'sysmon 7', 'image load', 'unsigned', 'signed', 'prevalence', 'cluster', 'baseline', 'detection', 'negative', 'document'],
    probe: 'Marketing says they found the same hijack pattern blogged about last week. How do you keep this hunt hypothesis-driven and not blog-driven?',
  },
]

/* ---------------- canned follow-up probes for hands-on tracks ---------------- */

export const HANDS_ON_PROBES: Record<InterviewLevel, Record<string, string[]>> = {
  L1: {
    'ho-phishing': [
      'That is the outline — now the exact order: which single step, done first, saves you the most work if the email turns out to be a mass campaign?',
      'Your sandbox says the URL redirects twice before landing. What do you check on each hop?',
    ],
    'ho-triage': [
      'Good skeleton. Now name the exact event IDs you would pull first and the one query that separates noise from compromise.',
      'If everything you check comes back clean, what evidence still goes in the ticket before you close it?',
    ],
    'ho-siem': [
      'Name the actual log sources and at least two fields in each one — the panel wants your real query shape, not the theory.',
      'What does your search miss — name one activity pattern that would not show up in any of those sources?',
    ],
    'ho-edr': [
      'Walk me through the exact first click — which view, which fields — and what single value decides whether you isolate.',
      'The user needs the laptop for a demo in ten minutes. Isolation waits or not — how do you make and document that call?',
    ],
    'ho-escalation': [
      'A senior would hand over in one message. Draft the first three lines of that escalation for me right now.',
      'What is the one artifact Tier 2 always asks for that analysts forget to attach?',
    ],
  },
  L2: {
    'ho-scope': [
      'Good order — now defend it: why identity before host forensics, and what costs you if you flip it?',
      'Which two pivots run in parallel, and which one MUST complete before you touch the host?',
    ],
    'ho-lateral': [
      'Name the exact event IDs and logon types in your chain — and the one combination that confirms lateral movement beyond doubt.',
      'Your chain finds nothing. What benign explanations do you rule out before you call it clean?',
    ],
    'ho-contain': [
      'What is the single verification after isolation that most responders skip — and what does its failure look like two hours later?',
      'The service account runs three production jobs. Disable now or negotiate — walk me through the real call.',
    ],
    'ho-forensics': [
      'Order of volatility: defend your first two captures and name the tool for each.',
      'What artifact do you take that people usually forget — and what question does it answer that nothing else can?',
    ],
    'ho-cloud': [
      'Name the exact audit tables or logs you query, in order, and what each one rules in or out.',
      'The attacker is still in via an app consent. Password resets are useless — walk me through cutting them out.',
    ],
    'ho-ransomware': [
      'Which decision in your first ten minutes has the highest cost if you get it wrong — and why?',
      'Leadership wants the network back up in an hour. Walk me through what you refuse to shortcut and how you say it.',
    ],
  },
  L3: {
    'ho-hunt-design': [
      'State your hunt hypothesis in one sentence with the exact data stack — then tell me what result would falsify it.',
      'Your hunt finds nothing over 90 days. What do you ship anyway, and why does that still count?',
    ],
    'ho-detection-build': [
      'Walk me through your validation harness — how does this rule prove it fires before it ever touches production?',
      'Precision is 62 percent after two weeks. Do you tune, suppress or retire — walk me through the decision.',
    ],
    'ho-telemetry': [
      'Name the exact events or log sources you would test first, and the lab setup that makes the test honest.',
      'Your coverage number improves but MTTD does not. What is actually broken?',
    ],
    'ho-c2': [
      'Which single telemetry source carries this hunt, and what exactly do you stack on top of it to kill the false positives?',
      'The actor rotates infrastructure weekly but keeps the tradecraft. What survives rotation that you can hunt?',
    ],
    'ho-malware': [
      'First five minutes on the sample: which three tools, in what order, and what decision does each one feed?',
      'The sample detects your VM and exits. Walk me through adapting the environment — and what you never change.',
    ],
  },
}
