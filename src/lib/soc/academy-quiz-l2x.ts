// ============================================================
// CyberRange SOC — Academy 4.0 quiz bank expansion · SOC-201
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the new lesson content.
// ============================================================
import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 5 questions per new lesson; ids = lesson ids. */
export const L2X_KC: QuizBankEntry[] = [
  // ----------------------------------------------------------
  // l2-15 — Windows artifacts deep-dive
  // ----------------------------------------------------------
  {
    id: 'l2-15',
    questions: [
      {
        q: 'The prefetch folder on WS-OPS-117 contains SYSMONCHECK.EXE-7D41A9C2.pf with a run count of 3 and a last-run time of 02:31:04 UTC. What does this artifact actually establish?',
        options: [
          'The executable started on that host, ran three times, last at 02:31:04 — with the suffix tying the name to one specific path',
          'The executable completed its task successfully on the third run',
          'The user a.osei deliberately launched the executable by double-clicking it',
          'The executable was installed persistently and will run again at boot',
        ],
        answer: 0,
        explain: 'Prefetch is execution evidence: the .pf proves the binary started, how many times, and when it last ran, and the 8-character suffix is derived from the full path so the same filename in two locations produces two entries. It says nothing about success, user intent or persistence — those need other artifacts.',
        hint: 'The prefetch section is blunt: proof it ran, not proof it worked.',
      },
      {
        q: 'Amcache on the same host lists C:\\Users\\a.osei\\AppData\\Roaming\\sysmoncheck.exe with a SHA1 matching a known stager family. A draft report says "amcache proves the malware executed its payload". Which correction does the lesson require?',
        options: [
          'No correction — amcache records execution evidence for every run of the program',
          'Amcache is a first-seen inventory with hashes — it identifies the program but proves nothing about abuse or repeated execution',
          'Amcache should be replaced with SRUM, which records program behavior directly',
          'Amcache only records digitally signed programs, so the hash match is questionable',
        ],
        answer: 1,
        explain: 'Amcache answers identity — first-seen programs with file path and SHA1, which is how a renamed tool gets unmasked — but it is an inventory, not a behavior log. The abuse interpretation needs prefetch for confirmed runs or SRUM for network volume stacked on the identity.',
        hint: 'The Amcache and Shimcache section separates the inventory from the abuse.',
      },
      {
        q: 'SRUM tables show sysmoncheck.exe sent 180 MB during the 02:00–03:00 window on WS-OPS-117. Which report line is defensible?',
        options: [
          'sysmoncheck.exe exfiltrated 180 MB to its C2 server between 02:00 and 03:00',
          'The user transferred 180 MB of company data overnight',
          '180 MB left the host in that hourly window attributed to sysmoncheck.exe — the destination needs a second source such as proxy',
          'The 180 MB transfer failed because SRUM recorded no destination',
        ],
        answer: 2,
        explain: 'SRUM records bytes per application per hourly window — program, volume and timing — but the core network tables carry no destination column. The defensible line states what SRUM proves and pairs it with proxy or DNS evidence for the destination rather than smuggling one in.',
        hint: 'The SRUM section names it the exfil historian — and lists what it never records.',
      },
      {
        q: 'A suspect binary ran on a Windows Server 2019 host overnight, yet the Prefetch folder contains no .pf for it. What is the correct interpretation?',
        options: [
          'The binary never executed — an empty prefetch folder is proof of non-execution',
          'The attacker deleted the prefetch file and left no other trace on the host',
          'Prefetch files are stored per user, so the file sits in the user profile folder',
          'Prefetching is disabled by default on Server SKUs, so absence there proves nothing either way',
        ],
        answer: 3,
        explain: 'Server SKUs ship with prefetching disabled, so a missing .pf on a server is expected and meaningless as evidence — the lesson pairs this with the rotation cap on client builds, where busy hosts age entries out. On any Windows host, prefetch absence is weak; the case needs amcache, SRUM or event evidence instead.',
        hint: 'The prefetch section covers the Server SKU limit alongside the rotation cap.',
      },
      {
        q: 'Security and Sysmon logs are gone from a compromised workstation, but the full artifact triage set from the lesson was collected. Which assembly method builds the timeline?',
        options: [
          'UserAssist counts alone, since GUI launches cover most activity',
          'Triangulate amcache first-seen, prefetch run counts and last-run, SRUM hourly windows and registry MRU — with the precision of each stated per line',
          'Wait for EDR retention to repopulate, then rebuild the timeline from the agent',
          'Shimcache execution order alone, since it is the only artifact with sequence information',
        ],
        answer: 1,
        explain: 'When event logs die, the surviving artifacts triangulate: amcache dates first appearance, prefetch dates executions to the second, SRUM dates network volume by hour, and registry MRU places users roughly. Single-artifact times are leads; two agreeing is a defensible line, and each line carries its own precision.',
        hint: 'The timeline section is built on triangulation with per-line precision.',
      },
    ],
  },
  // ----------------------------------------------------------
  // l2-16 — Anti-forensics and log tampering
  // ----------------------------------------------------------
  {
    id: 'l2-16',
    questions: [
      {
        q: 'On SRV-FIN-DB-03 the Security log shows record 118234 at 02:10:12, then nothing until record 118741 at 02:50:47. The forwarder heartbeat was continuous. What does the math support?',
        options: [
          'Roughly 506 records were written and then removed — the gap is deletion, not quiet',
          'The host was legitimately quiet for 40 minutes overnight',
          'The forwarder dropped 506 events during a collection outage',
          'The log rolled over and archived the older records automatically',
        ],
        answer: 0,
        explain: 'Record numbers are monotonically increasing and never reused: a genuine quiet period would show contiguous numbering, but records 118235 through 118740 are unaccounted for. With the forwarder healthy, those events existed and were removed — the gap math is what converts a visual silence into a proven deletion.',
        hint: 'The gap math section turns record numbers into proof of deletion.',
      },
      {
        q: 'An attacker holding admin rights runs wevtutil cl Security on a host. Which receipt survives, and what does it carry?',
        options: [
          'Event 1102 in the Security log itself, recording the clear with the subject account',
          'Event 104 in the Sysmon operational channel, with the full process command line',
          'Nothing survives — clearing the channel is designed to leave no trace at all',
          'A 4625 failed-logon entry naming the clearing process and its hash',
        ],
        answer: 0,
        explain: 'The clear writes Event 1102 into the Security log just before the wipe — the loudest quiet signal in Windows forensics — carrying the subject account and machine, which opens the who-and-where mini-investigation. Clears of non-Security channels instead leave Event 104 in the System channel naming the channel.',
        hint: 'The 1102 section calls it the loudest quiet signal for a reason.',
      },
      {
        q: 'The Sysmon operational channel is empty from 02:20 onward, and the System channel shows Event 104 naming the Sysmon channel. What happened?',
        options: [
          'The Sysmon service crashed and stopped writing events to the channel',
          'The forwarder stopped collecting the Sysmon sourcetype before indexing',
          'The Sysmon channel was cleared — Event 104 in the System log is the receipt for non-Security channel clears',
          'Selective single-record deletion removed every Sysmon event one by one',
        ],
        answer: 2,
        explain: 'Clearing any channel other than Security produces Event 104 from the Microsoft-Windows-Eventlog provider in the System channel, naming the channel that was cleared and by whom — the cousin receipt to 1102. A service crash or forwarder stop writes no 104, and record-level deletion leaves numbering gaps rather than an empty channel.',
        hint: 'The 1102-and-104 section covers the Sysmon cousin receipt.',
      },
      {
        q: 'A payload file shows a $STANDARD_INFORMATION creation date of March 2019, but its $FILE_NAME timestamps and the parent folder history say the file arrived last Tuesday. What is the finding?',
        options: [
          'Clock skew on the host corrupted the SI timestamps during a time sync',
          'The file was restored from an old backup archive with preserved metadata',
          'Volume shadow copy preserved stale metadata from a previous file version',
          'Timestomping — SI timestamps are user-writable while FN timestamps are kernel-maintained, so their disagreement is the tell',
        ],
        answer: 3,
        explain: 'Any process with the right access can call SetFileTime and rewrite the $STANDARD_INFORMATION dates — the entire mechanics of backdating — but $FILE_NAME timestamps live in the MFT and are kernel-maintained, so the disagreement between the two sets is the classic timestomping signature, corroborated by the USN journal that recorded the real creation.',
        hint: 'The timestomping section is titled two clocks inside every file.',
      },
      {
        q: 'How should the erased 02:10–02:50 window on SRV-FIN-DB-03 be written up, per the lesson?',
        options: [
          'As a finding with the record-number math, the excluded alternatives, and an assessed-conclusion label on the deletion itself',
          'Omitted from the report entirely, since absence is not evidence of anything',
          'As a one-line assertion that the attacker cleared the logs overnight',
          'As a footnote for the detection team to consider in the next quarterly review',
        ],
        answer: 0,
        explain: 'Absence documented with math is evidence: the window, the unaccounted record numbers, the excluded alternatives — forwarder, suspension, rollover, no 1102 or 104 — and the conclusion labeled as assessed. That paragraph feeds severity, dates the admin access and gives detection engineering the coverage gap; an undocumented silence is just a hole.',
        hint: 'The documenting-absence section shows the paragraph format built on math.',
      },
    ],
  },
  // ----------------------------------------------------------
  // l2-17 — Memory forensics for responders
  // ----------------------------------------------------------
  {
    id: 'l2-17',
    questions: [
      {
        q: 'WS-HR-214 shows signs of a fileless PowerShell intrusion — clean disk, clean Defender scan — and the IR lead wants the host powered off immediately. What does the lesson direct?',
        options: [
          'Power off immediately; a clean scan means nothing volatile matters',
          'Reboot into safe mode first, then capture whatever survives the restart',
          'Isolate at the network layer and acquire a raw memory image before any power-down decision',
          'Run a full offline antivirus scan to capture the payload before shutdown',
        ],
        answer: 2,
        explain: 'A fileless payload exists in exactly one place — RAM — and memory dies at power-off or reboot. The containment-evidence reconciliation is network isolation: the host stays running (evidence preserved) while the attacker loses the channel. Pulling the plug destroys the only copy of the evidence the case needs.',
        hint: 'The capture-decision section: isolate at the switch, never the power button.',
      },
      {
        q: 'Why does a raw physical-memory image beat an API-based memory dump against a rootkit?',
        options: [
          'Raw images are smaller and hash faster for chain-of-custody purposes',
          'API dumpers ask the operating system to read its own memory, and a rootkit can filter what it reports — a raw image copies RAM as data',
          'API dumps cannot be parsed by the Volatility 3 plugin framework',
          'Raw images automatically include the page file and swap artifacts',
        ],
        answer: 1,
        explain: 'An API-based dump goes through the operating system, where a rootkit with hooked APIs can quietly curate the pages it hands over. A raw physical image copies memory as data, bypassing the OS entirely — the same anti-filtering logic attackers use, turned around for the responder. Size, hashing and page files are unrelated to the trust question.',
        hint: 'The acquisition section explains why raw beats asking the OS politely.',
      },
      {
        q: 'Volatility 3 windows.malfind flags an RWX region with no backing file inside powershell.exe PID 4812. What is the disciplined interpretation?',
        options: [
          'A paging artifact of the compressed memory store — ignore it safely',
          'Proof the process was hollowed and the on-disk file was replaced',
          'Automatic proof of injected shellcode — report it immediately without further checks',
          'A strong injection indicator — dump the region and validate strings, entropy and hash before reporting, since legitimate runtime code can flag similarly',
        ],
        answer: 3,
        explain: 'malfind surfaces protection anomalies — executable pages where no file-backed code should be — which is a strong indicator of injected or reflectively loaded code, but .NET JIT regions can look similar. The defensible path is dump-then-validate: strings, imports, entropy and a hash match against known tooling turn the indicator into a finding.',
        hint: 'The injection section insists on dump-and-validate before the word malware.',
      },
      {
        q: 'windows.netscan shows PID 4812 holding an established connection to 203.0.113.40:443, and windows.cmdline shows the decoded cradle. What is the correct scoping move?',
        options: [
          'Block the IP at the firewall, mark the case contained, and close it',
          'Delete the process from memory to sever the channel before analysis',
          'Wait for the next beacon interval to confirm the connection is really C2',
          'Preserve the finding, block the destination, and sweep the estate for it plus the stager pattern — the socket is the live C2 lead',
        ],
        answer: 3,
        explain: 'The live socket plus the decoded command line attribute the C2 channel to the process — the highest-value scoping fact in the image. Blocking only the IP and closing misses the siblings: the destination domain behind the front, the estate-wide sweep for both, and the credential reset for the context the cradle ran under.',
        hint: 'The correlation section turns the socket into a fleet-wide scoping lead.',
      },
      {
        q: 'Why do both attackers and defenders care about the contents of LSASS memory?',
        options: [
          'LSASS holds the SRUM database and the prefetch index in RAM',
          'LSASS holds plaintext credentials, keys and tickets — attackers dump it for access, defenders use the same contents to scope exposure',
          'LSASS is where Windows stores the registry hives at runtime',
          'LSASS contains the beacon configurations of all loaded implants',
        ],
        answer: 1,
        explain: 'LSASS is the crown-jewel process because of what it holds: credentials, keys and tickets in plaintext. Attackers target it (T1003.001) for exactly that reason, unusual parents opening it are a hunt signal, and defenders can enumerate the same contents to scope what an attacker could have harvested — a privileged, logged, case-chartered activity, never casual.',
        hint: 'The LSASS question section answers exactly this — both sides, same contents.',
      },
    ],
  },
  // ----------------------------------------------------------
  // l2-18 — BEC and payment fraud investigation
  // ----------------------------------------------------------
  {
    id: 'l2-18',
    questions: [
      {
        q: 'An AP clerk paid 220,000 EUR after a bank-details email that came from the genuine mailbox of AP manager e.brandt, sent inside a real Northgate vendor thread. Which variant is this?',
        options: [
          'CEO fraud impersonating the manager with display-name spoofing',
          'Invoice fraud via reply-chain hijack from a compromised internal mailbox',
          'Payroll diversion targeting the clerk directly',
          'Vendor email compromise on the Northgate tenant',
        ],
        answer: 1,
        explain: 'The fraudulent message originated from the real internal mailbox inside a genuine thread — reply-chain hijack executing invoice fraud from a compromised account. It is not CEO fraud (no impersonated executive), and it is not vendor email compromise, because the mailbox that was taken over was internal, not the vendor tenant.',
        hint: 'The taxonomy section separates the four variants by where the mailbox sits.',
      },
      {
        q: 'The audit log for the e.brandt mailbox shows three weeks of MailItemsAccessed Bind events between 02:00 and 04:00 UTC from a hosting-ASN IP. What do these records establish?',
        options: [
          'The mailbox owner working late from a newly enrolled device',
          'A sync of the full mailbox by a legitimate mobile client',
          'Attacker-side reconnaissance reading — session context separates these binds from owner activity',
          'Failed logon attempts that were blocked before any message was read',
        ],
        answer: 2,
        explain: 'Bind events are individual message reads; hundreds of them, nightly, from a hosting ASN at hours the owner never works, are the silent-reconnaissance pattern in its purest form. The IP, ASN and hour are what separate attacker-side from victim-side lines in the same mailbox — the discipline that keeps the report from accusing the victim.',
        hint: 'The audit log section splits attacker-side from victim-side by session context.',
      },
      {
        q: 'An inbox rule moves messages containing invoice or bank, or from one vendor sender, into a subfolder named with two dots. What is the purpose of this construction?',
        options: [
          'It hides the victim replies from the owner view — the fraud stays undiscovered while the real vendor chases its money',
          'Mailbox organization preferred by the mail client vendor defaults',
          'A legal-hold retention rule created by compliance tooling',
          'A performance optimization for large mailboxes with many folders',
        ],
        answer: 0,
        explain: 'The dot-named folder trick exists to make the moved messages effectively invisible — some clients render the folder awkwardly or hide it entirely — so the genuine replies from the bank or the vendor never appear where the owner looks. Combined with keyword matching on the fraud terms, the rule is the structural hiding mechanism of the entire scheme.',
        hint: 'The detection signals section covers the dot-named folder hiding trick.',
      },
      {
        q: 'Fraud is confirmed from a mailbox taken over via stolen session cookies. What is the correct containment order?',
        options: [
          'Investigate the audit log fully, then contain once the picture is complete',
          'Revoke all sessions, then reset the password, then re-enroll MFA — eviction order matters against cookie theft',
          'Reset the password first; sessions will terminate at next authentication',
          'Notify the vendor and the bank first; containment can wait for legal review',
        ],
        answer: 1,
        explain: 'Resetting the password without revoking sessions leaves the attacker riding the stolen session cookie straight back in — the session does not care about the new password. Eviction is revocation first, then password, then MFA re-enrollment; the audit-log investigation proceeds after the bleeding is stopped, and the bank contact runs in parallel because the recall clock is hours.',
        hint: 'The response playbook section: revocation before reset, order is everything.',
      },
      {
        q: 'The fraudulent 220,000 EUR payment left the account eleven days before detection. What does the lesson say about the bank recall window?',
        options: [
          'Banks auto-reverse confirmed fraud within 30 days, so timing is comfortable',
          'The recall window is irrelevant once the payment has fully settled',
          'Recall is only possible within 24 hours, so no attempt should be made',
          'The window is measured in hours, not days — at eleven days the chances are honestly poor, but the attempt and its paper trail still matter for the insurer and law enforcement',
        ],
        answer: 3,
        explain: 'Wire recall chances decay within hours as funds hop mule accounts — which is why the playbook puts the bank contact in parallel with the technical response, not after it. Eleven days late means the honest assessment is poor odds, and the attempt is still made for the paper trail, the insurer and the law-enforcement report.',
        hint: 'The response playbook section times the recall window in hours.',
      },
    ],
  },
  // ----------------------------------------------------------
  // l2-19 — Ransomware incident response
  // ----------------------------------------------------------
  {
    id: 'l2-19',
    questions: [
      {
        q: 'At 01:47 UTC on a Saturday, encryption alerts erupt on 61 manufacturing hosts within 23 minutes while the office site shows early-stage encryption on two hosts and climbing. The on-call L1 proposes quarantining only the machines that have already encrypted. What does the playbook direct?',
        options: [
          'Quarantine only the alerted hosts — unencrypted machines are proven clean by the absence of alerts',
          'Wait for strain identification before any containment, since isolation can destroy strain evidence',
          'Isolate at the segment and site level, including still-healthy segments, because the actor has domain reach and the quiet hosts are where the next wave is staging',
          'Power off every encrypted host immediately to stop the encryption process',
        ],
        answer: 2,
        explain: 'Ransomware that has crossed hosts means domain-level credentials in attacker hands, so the quarantine unit is the segment and the site, not the screaming machine — the quiet hosts are where the actor is staging the next wave. Powering off destroys the memory that names the entry point, and waiting for strain identification lets the encryption continue through the delay.',
        hint: 'The first-thirty-minutes section: one encrypted host means domain reach — isolate segments, not symptoms.',
      },
      {
        q: 'During the same first hour, the IR lead wants mass remediation started immediately on the two patient-zero candidates — the earliest encrypting host and the suspected staging server. What does the lesson say about the ninety minutes of preservation delay?',
        options: [
          'Skip preservation entirely — every minute of delay is paid in newly encrypted gigabytes, so remediation wins every trade',
          'Take the minutes anyway: memory images and EDR exports from the patient-zero candidates before mass remediation, and VM snapshots preserving both encrypted and pre-states — because the entry point lives in that evidence',
          'Reimage the two candidates at once, since encryptors finish their work on reboot and reboots stop them',
          'Preserve only after the business owner signs a written evidence-preservation waiver',
        ],
        answer: 1,
        explain: 'Preservation inside the shrinking window is the eternal tension of ransomware response: every minute of delay is paid in newly encrypted gigabytes, and the minutes are taken anyway, because the entry point, the strain identification and the eventual root cause all live in that evidence. VM snapshots preserve both the encrypted state and the pre-state that legal and insurance will want.',
        hint: 'The preservation section calls the delay a conscious trade: ninety minutes that buy the root cause.',
      },
      {
        q: 'Within the first hour, responders note the appended extension is per-victim random, the note carries a support portal URL and a TOX ID, and the encryptor hash matches a known RaaS family whose affiliates favor edge-service entry and exfiltrate before encryption as standard tradecraft. What is the payoff of this strain identification?',
        options: [
          'It names the individual affiliate operator, closing the attribution question early',
          'It selects a public decryptor, which always follows within days of a new family version',
          'It predicts case behavior — the exfiltration check moves to the critical path and the entry-point hunt starts at the external edge',
          'It proves the encryption was automated rather than hands-on-keyboard',
        ],
        answer: 2,
        explain: 'Strain identification from extension patterns, note fingerprints, TTP matching and hash lookups is the first-hour activity with the longest case consequences, because it predicts: a family known to exfiltrate converts the case into a disclosure event, and a known entry preference tells the entry-point hunt where to look. It never names the operator, and a public decryptor is possible, never assumed.',
        hint: 'The strain section: identification is prediction — behavior, entry preference, decryptor math.',
      },
      {
        q: 'Backup triage on the same case finds the online replicas encrypted along with everything else, while an immutable offsite tier that was never reachable from the domain survived untouched. Before any restore timeline is promised, what must happen?',
        options: [
          'Announce the recovery timeline immediately — the immutable tier is by definition clean',
          'Restore immediately from the immutable tier in parallel with the entry-point investigation, to save downtime',
          'Decrypt the online replicas instead, since restoring from them preserves the most recent data',
          'A test restore of at least one system validates the immutable tier first — and only immutable or offline copies earn trust in the first hours',
        ],
        answer: 3,
        explain: 'Attackers delete backups first because the backup is the leverage against their extortion: expect vssadmin delete shadows, wbadmin catalog deletion, and storage holding the copies encrypted alongside everything else. The only class to trust in the first hours is immutable or offline copies never reachable from the domain, and even that class gets a test restore before the recovery bets on it — a timeline promised before verification is the promise the backup destruction was designed to break.',
        hint: 'The backups section: trust one class of copy, and test it before any timeline leaves your mouth.',
      },
      {
        q: 'The ransom note lists a support portal and a TOX ID. The CEO wants to open negotiations directly and reply from his mailbox tonight to buy time, and the plant manager suggests coordinating the response over the normal incident email thread. What does the lesson direct?',
        options: [
          'Legal owns the extortion contact — nobody else replies to the note, ever — and coordination moves out-of-band, because attackers read the mailboxes they own',
          'The SOC replies with a holding message while legal drafts the negotiation strategy in parallel',
          'Reply from a shared compliance mailbox so the negotiation is documented for the insurer',
          'Ignore the note entirely — acknowledging extortion contact weakens the legal position in every jurisdiction',
        ],
        answer: 0,
        explain: 'The extortion contact belongs to legal alone, because negotiation, evidence spoliation and regulator posture are legal questions, and nobody else replies to the note. Attackers read the mailboxes they own, so incident coordination moves out-of-band — a bridge, a clean chat, a war room — from the first hour, while the regulator clock runs from awareness, not containment.',
        hint: 'The communication section: one owner for the extortion contact, and no case talk over compromised mail.',
      },
    ],
  },
  // ----------------------------------------------------------
  // l2-20 — Insider threat investigation
  // ----------------------------------------------------------
  {
    id: 'l2-20',
    questions: [
      {
        q: 'At 23:40 on the corporate laptop, DLP flags senior engineer d.marchetti writing a 4.1 GB archive of the core design repository, uploaded to a personal cloud-storage account by 00:52. d.marchetti resigned two weeks ago. Before the word insider goes in a ticket, what must happen?',
        options: [
          'A compromise-first sweep — session origins, impossible travel, device fingerprints, stealer-log exposure, host malware — excluded on evidence before any insider framing',
          'An immediate confrontation with the engineer while the evidence window is still open',
          'Account disablement tonight, since the resignation supplies the motive and the archive supplies the act',
          'A manager-led interview scheduled after the notice period ends, to avoid tipping off',
        ],
        answer: 0,
        explain: 'Compromised credentials masquerading as an insider demand containment and hunting, not HR process, so the compromise-first rule orders everything: check impossible travel, session anomalies, device fingerprints, stealer-log exposure and malware on the host, and only when those come back clean on evidence does the case proceed as insider casework. An insider case opened on a compromised account destroys trust twice — once at the wrong frame, again at the correction.',
        hint: 'The typology section: compromise first, on evidence — the word insider waits for a clean sweep.',
      },
      {
        q: 'The compromise sweep comes back clean and the insider case proceeds. Which structure does the lesson require before deep monitoring of d.marchetti starts, and why is the manager included strictly on a need-to-know basis?',
        options: [
          'A case team — HR owning the employment process, legal owning privilege and boundaries, the manager owning context, security owning evidence — with a written charter approved by legal before deep monitoring',
          'Security-led monitoring with HR notified only when dismissal is being drafted, to keep the circle small',
          'The manager runs the case with security support, since employment context outranks technical evidence',
          'An all-hands working group including team peers, so suspicious activity can be corroborated from multiple recollections',
        ],
        answer: 0,
        explain: 'Insider casework runs inside employment law, so it needs the case team with divided ownership and a charter approved by legal before deep monitoring: what is being investigated, on what suspicion, with what data, for how long. The manager owns context but is also the leak risk, so inclusion is strictly need-to-know — and the lawful scope of investigation is the suspected activity, never the life of the person around it.',
        hint: 'The boundaries section builds the case team and the charter before any deep monitoring begins.',
      },
      {
        q: 'Two weeks into charter-scoped monitoring, the manager asks the case team to disable the account and walk d.marchetti out tomorrow morning, arguing the archive upload is proof enough. The case team declines. What is the reasoning?',
        options: [
          'The request is granted in modified form: disable after hours, when the engineer is off the network',
          'Disabling now is premature tipping-off — it destroys the evidence window, hands the subject the playbook, and creates employment-law exposure the case never recovers from',
          'The decision is deferred to the works council, which must approve any account change during a notice period',
          'The account is disabled only if a second bulk transfer is observed in real time',
        ],
        answer: 1,
        explain: 'Premature confrontation or visible containment destroys the evidence window and can create liability: the subject learns, the data disappears, and the case weakens. The charter instead supports enhanced-but-lawful monitoring of the remaining notice-period channels — USB, print, email forwarding, further cloud uploads — with the same evidence standards as any insider case, while the employment decision waits for the assembled facts.',
        hint: 'The no-tipping-off rule: the evidence window dies the moment the subject sees the case.',
      },
      {
        q: 'A draft report line reads: d.marchetti stole 4.1 GB of design IP with intent to harm the employer. Per the lesson, what is the defensible output of the security investigation instead?',
        options: [
          'A pattern of facts across what, when, how much, authorization and behavior around it — supporting an intent assessment whose conclusion belongs to HR and legal',
          'An intent determination, since volume plus resignation plus off-hours timing proves motive beyond reasonable doubt',
          'A psychological profile assembled from the monitoring record, to assist the employment decision',
          'A recommendation on dismissal drafted jointly by security and the manager, for the case team to ratify',
        ],
        answer: 0,
        explain: 'The cardinal error in insider work is reading intent into volume: a 4.1 GB archive is an indicator, and the first job is to retire the innocent explanations with evidence — the sanctioned backup program, the sync-tool misconfiguration, the offline-work pattern, the peer baselines. Even fully assembled, the honest output is a pattern of facts that supports an intent assessment; the conclusion that intent existed belongs to HR and legal, never pre-decided in a security report.',
        hint: 'The intent section: enumerate the dimensions, retire the innocents, hand intent to HR and legal.',
      },
      {
        q: 'The final package goes to the case team. Which assembly does the lesson require for the report to survive an employment tribunal?',
        options: [
          'A findings-only report — observations with timestamps, sources, volumes and policy references — backed by hashed artifacts, logged custody, contemporaneous dated notes, and a chain of review',
          'A character assessment of the subject so the tribunal understands the person behind the activity',
          'A summary memorandum written after the case closes, when the full picture is finally clear',
          'An intent conclusion with a recommended employment outcome, drafted by security and countersigned by the manager',
        ],
        answer: 0,
        explain: 'Evidence that would close a security incident can fail an employment tribunal, so the standard is higher: every export hashed and every transfer custody-recorded, findings written as they are found — dated, sourced and signed, since notes reconstructed after the fact are memory and memory is not evidence — a chain of review for every access, and a findings-only report with no recommendations on outcomes, no characterizations of the person, and no conclusions about intent.',
        hint: 'The employment-action section: tamper-evident, contemporaneous, findings-only — facts, not verdicts.',
      },
    ],
  },
  // ----------------------------------------------------------
  // l2-21 — Data exfiltration analysis
  // ----------------------------------------------------------
  {
    id: 'l2-21',
    questions: [
      {
        q: 'A DLP escalation lands on your queue: PAR-WS-019, a legal department workstation, moved 4.2 GB outbound to a file-sharing domain over six hours, 21:00 to 03:00. The department manager writes major data loss in the ticket and wants the user suspended. What is the first analytical move?',
        options: [
          'Suspend the user account while the transfer is investigated, as DLP policy requires for 4 GB events',
          'Accept the number as the finding — 4.2 GB outbound to a file-sharing domain speaks for itself',
          'Decompose the sessions, attribute each to an owning process, and compare the volume against the 90-day entity baseline before calling anything anomalous',
          'Open an insider case immediately, since only employees use file-sharing domains from legal workstations',
        ],
        answer: 2,
        explain: 'A number is not a finding until it is decomposed, attributed and baselined: hundreds of steady 100-to-200 MB hourly sessions argue machinery rather than a human dragging folders into a browser, the EDR join on the process GUID attributes the traffic to the sanctioned backup agent, and the 90-day history shows nightly outbound of 3.8 to 4.6 GB to the same destination class. Against the entity baseline, the headline number dissolves entirely.',
        hint: 'The quantification section: entity baselines, not raw bytes — decompose, attribute, then judge.',
      },
      {
        q: 'On the same host, the disciplined sweep finds one session that is not the backup agent: a 300 MB 7z archive named contracts-archive written to %TEMP% at 02:08, uploaded at 02:11 to a personal-account path on the same file-sharing domain, and deleted by 02:26. Why did the gigabyte-scale DLP threshold never see it?',
        options: [
          'The archive was encrypted by the 7z format, which the DLP sensor cannot inspect',
          'Compression changes the math — gigabytes of documents become a 300 MB archive that slips under volume alerts, which is why staging detection outranks upload thresholds',
          'The upload happened during a DLP sensor maintenance window',
          'Personal-account paths are exempt from DLP policy under the cloud acceptable-use standard',
        ],
        answer: 1,
        explain: 'The canonical exfiltration pattern is archive-then-upload, and compression is the threat model for thresholds: gigabytes of Office documents become a few hundred megabytes that slide comfortably under burst alerts, which is precisely why actors compress. The counter is the archive fingerprint — the write event with its name, size and timestamp, the upload shortly after, and the deletion that follows — which reconstructs the entire exfil event from three events a volume threshold never saw.',
        hint: 'The archive section: compression rewrites every number — hunt the write, the upload, the delete.',
      },
      {
        q: 'A DNS analytics view shows PAR-EXF-042 making 41,000 queries in one night to a single domain, with TXT record responses and subdomains of steadily increasing length and high entropy. Which channel is in play, and what is the correct comparison?',
        options: [
          'A misconfigured backup agent using DNS for service discovery — compare against the vendor documentation',
          'Fast-flux C2 resolution, to be confirmed by passive DNS history for the domain',
          'Print spooler malfunction causing hostname lookups to fail and retry — compare against the print server baseline',
          'DNS tunneling — per-host query counts, TXT volumes and subdomain entropy compared against the DNS baseline for that host',
        ],
        answer: 3,
        explain: 'DNS tunneling encodes data inside query names, so the evidence is shape rather than raw bytes: query volume far above the per-host baseline, TXT records carrying responses, and subdomains whose length and entropy serve encoding rather than naming. The pivot is per-host query counts against the DNS baseline, because tunnels hide inside a protocol every host legitimately uses.',
        hint: 'The channels table: query volume, TXT records and subdomain entropy against the per-host DNS baseline.',
      },
      {
        q: 'A second host from the same department, LEG-WS-207, shows no anomalies at all after a full channel review. The draft report line reads: no exfiltration occurred from LEG-WS-207. Which rewrite does the lesson demand?',
        options: [
          'No exfiltration evidenced across the following checked channels for this entity in this window — each channel compared to its baseline, with the unmonitored channels explicitly listed',
          'No exfiltration occurred, confirmed by a full review of all available telemetry',
          'Exfiltration cannot be ruled out, so the host should be quarantined pending manual review',
          'No exfiltration detected by current tooling, with improvements to DLP thresholds recommended',
        ],
        answer: 0,
        explain: 'You can never prove that nothing left, and the report that claims it has overreached; what you can prove is that you checked, per channel, against baselines, within a stated window. The scoped negative names proxy destinations and categories, DNS volumes, USB events, print jobs and rare protocols — and lists photos of screens and the other unmonitored channels as the bound on residual risk, which is exactly why reviewers can weigh it.',
        hint: 'The honest-negative section: channels, baselines, window, unmonitored gaps — then the sentence.',
      },
      {
        q: 'A ransomware crew is identified as a family that exfiltrates before encrypting as standard tradecraft. In the extortion case, where does the exfiltration analysis look, and what does a confirmed finding decide?',
        options: [
          'The 48 hours before the encryption event — and confirmation converts the case into a disclosure event with regulator clocks and notification obligations',
          'The 48 hours after encryption, since archives are staged once the encryption provides cover',
          'The first console session of the intrusion, since collection always precedes credential theft',
          'Only the backup server, since modern crews exfiltrate nothing but backup catalogs',
        ],
        answer: 0,
        explain: 'Exfiltration before encryption is the standard modern pattern, so the upload window in every extortion case is the 48 hours before the encryption event: proxy and netflow, large outbound transfers, archive-then-upload shapes, SRUM on key hosts where flow detail has rolled off. Confirmation changes the legal character of the case — personal data leaving triggers regulator clocks and notification obligations, and the extortion timeline acquires a legal owner it did not have before.',
        hint: 'The timing section: exfil precedes extortion — look backwards 48 hours from the encryption.',
      },
    ],
  },
  // ----------------------------------------------------------
  // l2-22 — C2 frameworks and post-exploitation tooling
  // ----------------------------------------------------------
  {
    id: 'l2-22',
    questions: [
      {
        q: 'Proxy records for WS-FIN-091 show 119 HTTPS connections over two hours to a CDN-fronted domain, mean interval 60.4 seconds with a coefficient of variation around 0.04, a fixed URI path of /api/ and a POST following each GET. What does this establish before any host work?',
        options: [
          'A misconfigured monitoring agent polling a health endpoint on the CDN',
          'Normal browsing behavior from a busy finance user, since one connection per minute is modest volume',
          'Assessed C2 on cadence evidence — low-variance intervals plus the task-check GET-then-POST shape are too regular for human-driven browsing',
          'A compromised CDN edge node, to be escalated to the CDN provider before any internal action',
        ],
        answer: 2,
        explain: 'The beaconing math applies to framework traffic exactly as it does to custom malware: 119 connections at a 60.4-second mean with CV 0.04 is machinery, not a human, and the fixed URI with a POST after each GET is a task-check pattern rather than a content fetch. That upgrades the ticket from anomaly to assessed C2 on cadence evidence alone, before memory or host work begins.',
        hint: 'The detection-surface section: beaconing means low-variance intervals — run the math first.',
      },
      {
        q: 'The beacon configuration extracted from a dumped region on the same host reads sleep 60, jitter 20 percent. Detection engineering asks how to retune the interval-based beaconing rule. What is the correct guidance?',
        options: [
          'Keep the exact 60-second interval match — jitter averages out over long windows',
          'Widen interval tolerance to absorb the distribution — 20 percent jitter lands callbacks between roughly 48 and 72 seconds, and exact-interval rules are precisely what jitter exists to defeat',
          'Shorten the detection window so jitter has less room to accumulate',
          'Switch the rule to byte-volume thresholds, since jitter affects only timing',
        ],
        answer: 1,
        explain: 'Jitter randomizes each sleep by a configured percentage so callbacks scatter around the configured interval — 60 seconds with 20 percent jitter means roughly 48 to 72 seconds — and it exists specifically to defeat interval-based detection. The config tells you how wide the tolerance must be, which is one of the concrete ways an extracted configuration retunes the hunt for the sibling beacons you have not found yet.',
        hint: 'The anatomy section: sleep plus jitter is a distribution, and the config states its width.',
      },
      {
        q: 'The config parse completes: sleep 60, jitter 20, URI /api/, one CDN-fronted C2 domain, stock malleable settings untouched, watermark 0x12345678. The draft report concludes an advanced persistent threat conducted the intrusion. What correction does the lesson require?',
        options: [
          'No correction — the watermark proves a state-sponsored license of the framework',
          'The watermark is only provenance metadata with no tier significance, so the tier question stays open',
          'Assess commodity-to-mid tier from the cracked-build watermark plus untouched defaults — labeled as an assessment, with the caveat that sophisticated actors use commodity kits deliberately for cover',
          'Delete the tier language entirely — tooling evidence can never support any sophistication inference',
        ],
        answer: 2,
        explain: 'The famous cracked-build watermark plus stock malleable settings and default behavior support a commodity-to-mid tier assessment, used carefully: cracked and default suggests commodity, licensed with custom malleability suggests a professional crew or red team, and genuinely custom malware implies development resources. But the toolkit estimates budget and intent, not identity — the assessment carries its config evidence and its caveat in the same sentence.',
        hint: 'The watermarks section grades actor tier from the config — with the caveat built in.',
      },
      {
        q: 'A different intrusion yields memory evidence of an implant that no public config parser recognizes. Investigation shows every sample in the campaign was compiled uniquely and the channel is mutual TLS. Which consequence for detection follows?',
        options: [
          'Hash-based detection remains primary, since unique builds still share import tables',
          'Behavioral signals become the enduring detectors — beacon shape on the wire, injection patterns in memory, process lineage anomalies — because per-implant builds quietly murder hash-based detection',
          'The campaign must be a red team, since only licensed frameworks compile per-build implants',
          'Block the mTLS cipher suites at the proxy to sever the channel estate-wide',
        ],
        answer: 1,
        explain: 'Sliver-class frameworks generate per-implant builds — every implant compiled uniquely — and speak mTLS, so no two samples share a hash and file-based detection dies by design. The enduring signals are behavioral: the beaconing shape on the wire, the injection patterns in memory, the process lineage anomalies. Framework diversity is a coverage question a mature program tests against its own stack before an attacker runs the test for free.',
        hint: 'The open-bench section: unique builds kill hashes — the survivors are behavioral.',
      },
      {
        q: 'After the config extraction on WS-FIN-091, the artifacts go operational. Which pairing is correct, and which artifact is the most durable for the estate-wide hunt?',
        options: [
          'The C2 IP goes to blocklists and is the most durable hunt pattern, since addresses outlive configurations',
          'The watermark retunes interval tolerance, and the sleep setting clusters the incident against public reporting',
          'The malleable settings replace the blocklists, since profile traffic is indistinguishable from legitimate CDN traffic',
          'The C2 domain goes to the blocklist, sleep and jitter retune the detection windows, the watermark clusters against public reporting — and the URI paths are the most durable hunt patterns, because IPs churn in minutes while the config travels with the build',
        ],
        answer: 3,
        explain: 'The config is the campaign package: the C2 list feeds blocklists and proxy sweeps, the sleep and jitter retune the detection windows to catch unfound siblings, and the watermark clusters the incident against public reporting and partner telemetry. The URI paths are the durable hunt patterns — attackers re-provision IPs in minutes while the config travels with every sibling beacon — and the hunt then sweeps for the loader, the persistence and any SMB beacons beside it.',
        hint: 'The response section: blocklist, retune, cluster, sweep — and trust the URIs over the IPs.',
      },
    ],
  },
  // ----------------------------------------------------------
  // l2-23 — Attacker infrastructure
  // ----------------------------------------------------------
  {
    id: 'l2-23',
    questions: [
      {
        q: 'Triage of a phishing landing domain shows it was registered nine months ago and sat parked with no resolution history until it activated last week. A teammate proposes closing the lead, arguing that a domain that old must be legitimate. What does the lesson say?',
        options: [
          'Aging is a known and practiced countermeasure — a parked domain gathers no reputation damage and defeats naive age-based filtering, so age alone proves nothing in either direction',
          'The teammate is right — fresh registration is the hostile signal, and nine months of parking clears the domain',
          'Parked domains are safe until they resolve, and this one activated only last week',
          'Age matters only when combined with a privacy registration, which the record here lacks',
        ],
        answer: 0,
        explain: 'The infrastructure lifecycle is register, age, use, burn: domains are bulk-registered and deliberately parked for weeks or months precisely because aging defeats naive freshness filters. A three-day-old domain contacting the estate is hot and worth escalation, and a two-year-old domain can be just as hostile — registration age is a weighted signal with a shelf life, never a verdict in either direction.',
        hint: 'The lifecycle section: aging is tradecraft, not innocence — freshness proves nothing either way.',
      },
      {
        q: 'A C2 candidate domain shows: registered six days ago through a privacy service, a 300-second TTL, a cheap lightly-verified TLD, and a punycode xn-- prefix rendering as a lookalike of a vendor name. How should these traits be read?',
        options: [
          'Each trait independently proves hostile infrastructure, so the domain can be blocklisted on any one of them',
          'The punycode alone is decisive, since visual confusables appear only in phishing',
          'As a weighted portfolio of weak signals that add — a strong lead for investigation, never a verdict, with the short TTL mattering because the block and the re-point are racing',
          'The traits are contradictory: real attackers avoid privacy services and short TTLs to blend in',
        ],
        answer: 2,
        explain: 'The domain traits are cheap to read and individually prove nothing: fresh registration, hostile TLD habits, punycode confusables built to defeat the human eyeball, privacy WHOIS that is now near-universal, and 300-second TTLs engineered for fast re-pointing. Read the portfolio, not the items — a domain with all five traits is a strong lead, and a domain with one trait is just a domain with properties.',
        hint: 'The traits section: weak signals that add — the portfolio is the lead, never the verdict.',
      },
      {
        q: 'A beacon from WS-FIN-091 talks HTTPS to a domain whose visible TLS SNI is a mainstream, reputable CDN hostname, while the routed destination inside the channel is the attacker origin. A responder proposes blocking the visible hostname estate-wide. Why is that wrong?',
        options: [
          'Blocking the visible name is futile and usually harmful — it is a legitimate company being abused as a costume, and the visible destination is the outermost layer, so the correct move is to pivot: extract the beacon config for the real C2 list, follow redirect chains, use passive DNS and certificate data',
          'The block is correct but must be timed for the next beacon interval to avoid alerting the operator',
          'The block is correct, provided the CDN is notified in parallel so the origin can be shut down',
          'The visible hostname is attacker-owned, so blocking it severs the channel permanently',
        ],
        answer: 0,
        explain: 'Domain fronting and its surviving variants put a real, reputable hostname in the SNI your proxy sees while the attacker origin rides behind it — the visible indicator is a company that has done nothing wrong, so blocking it harms the innocent party while barely inconveniencing the actor. The first thing you see is the thing the attacker most expected you to see, so the response is pivoting through the layers: config extraction, redirect-chain analysis, passive DNS and certificate transparency.',
        hint: 'The fronting section: the visible name is the costume — pivot through the layers instead of blocking.',
      },
      {
        q: 'Passive DNS shows the beacon domain resolved to two commercial-cloud VPS addresses in its short life. Certificate transparency then reveals a TLS certificate whose SAN list covers eleven domains, plus a second certificate from the same issuer period covering twenty-nine more with an identical naming pattern — all forty registered within nine days through one registrar, delegating to the same two name servers. What does the cluster prove?',
        options: [
          'Forty domains of one named adversary crew, sufficient for attribution to a single organization',
          'A single provisioning operation — certificate reuse proves the session, not the team, because clusters are shared, resold and brokered between crews',
          'Nothing beyond coincidence — SAN lists routinely cover unrelated domains on shared certificates',
          'That all forty domains are currently active C2, since certificates are only issued for live infrastructure',
        ],
        answer: 1,
        explain: 'One reused certificate maps a whole cluster from a single starting point, and the registrar, delegation, TTL and privacy patterns stacked on the exact SAN reuse upgrade it: same operator, same provisioning session, same tooling, same week. But the certificate proves a provisioning session, not a human crew — infrastructure clusters are shared, resold and brokered — so members are tiered by confidence and reported as shared operational infrastructure, never a named adversary.',
        hint: 'The pivoting section: one reused SAN list beats an afternoon of WHOIS — and proves a session, not a crew.',
      },
      {
        q: 'The estate sweep for the forty-domain cluster finds two more internal hosts beaconing, and the resolved addresses include one commercial-cloud VPS and one exit inside a residential-proxy pool. What do the ASN view and the IP-versus-domain economics direct?',
        options: [
          'Block both addresses — a residential proxy exit used by malware is forfeit infrastructure',
          'Block the cloud VPS, monitor the residential exit as a shared crowd, and weight domain-level detection over IPs, because a VPS is re-provisioned in minutes while domain registration is a persistent commitment',
          'Block neither, since proxy exits and cloud VPS addresses are both shared by thousands of unrelated users',
          'Escalate to the registrar of the residential proxy for an abuse takedown before any blocking',
        ],
        answer: 1,
        explain: 'The ASN view asks who actually announces the prefix before any IP action: the commercial cloud address is cheap to re-provision and safe to block, while the residential-proxy exit is a crowd — thousands of unrelated users behind one address — so it gets monitored rather than blocked. And an IP is rented infrastructure that churns in minutes, whereas a domain is a persistent commitment of money, time and reputation, which is why domain-level detection hurts more and decays slower.',
        hint: 'The hosting-stack section: the ASN view sorts the crowd from the blockable — domains outlast IPs.',
      },
    ],
  },
  // ----------------------------------------------------------
  // l2-24 — KQL and SPL query craft
  // ----------------------------------------------------------
  {
    id: 'l2-24',
    questions: [
      {
        q: 'At 03:41 UTC a single EDR alert lands: on WS-ENG-318, excel.exe spawned powershell.exe with an encoded command. The host is quarantined and the on-call closes it as contained. You inherit the ticket at 09:00. What does the lesson say the first query must be?',
        options: [
          'A 60-minute timeline window on WS-ENG-318 around 03:41 — the alert hour holds the entire event',
          'A by-user pull on the logged-on account for the last 24 hours, since user activity outranks host activity',
          'A timeline-window pattern on the host pulled 72 hours wide — dwell time hides in the wide window, and the wide pull is what surfaces the identical 01:15 spawn two nights earlier',
          'An estate-wide by-indicator sweep on the powershell.exe hash before any host-specific work',
        ],
        answer: 2,
        explain: 'Querying the last 24 hours because the alert is from today is the classic error: the alert date is metadata about your detection, not the intrusion. The first pull is the timeline-window pattern — every process, network and file event for the device, sorted by time, 72 hours wide — and in the worked case that wide window surfaced an identical excel-to-powershell spawn at 01:15 two nights before the alerted execution, changing the case from single event to recurring behavior.',
        hint: 'The time-discipline section: wide first, then narrow — the alert hour is not the intrusion.',
      },
      {
        q: 'To prove which process talked to the C2 domain on three infected hosts, you join process-create events to network-connect events. One candidate join key is the process name; the raw counts show 40 process events and 50 network events per host for the key range. What does the lesson direct?',
        options: [
          'Join on the process name — names are human-readable and stable across both tables',
          'Join on the process GUID, and sanity-check every join with raw counts of each input first, because fan-out multiplies silently — 40 by 50 can yield 2,000 rows an unwary analyst reports as activity volume',
          'Join on the timestamp rounded to the second, which both tables share exactly',
          'Join on the destination IP, since every network event carries it and most process events do too',
        ],
        answer: 1,
        explain: 'Join on the most specific shared key the data offers: the process GUID beats the process name, because names repeat; the SID beats the username, because users rename; the session ID beats the timestamp, because timestamps collide. Then count each input before the join — joining two tables with multiple rows per key multiplies results silently, and the inflated count gets reported as activity. Suspiciously few rows mean key mismatch: case differences, truncated fields, or a key the tables never shared.',
        hint: 'The joins section: GUID over name, count before join — fan-out multiplies in silence.',
      },
      {
        q: 'Your verified KQL sweep reads: DeviceProcessEvents | where ProcessCommandLine has "certutil" | project TimeGenerated, DeviceName, ProcessCommandLine | summarize cnt=count() by DeviceName | sort by cnt. A Splunk shop asks for the same logic. Which SPL translation is faithful?',
        options: [
          'index=edr "certutil" | table _time, host, CommandLine | stats count by host | sort -count',
          'index=edr | dedup host | search "certutil" | top limit=10 host',
          'index=edr "certutil" | fields _time, host, CommandLine | dedup CommandLine | sort _time | head 100',
          'index=edr certutil=true | stats dc(CommandLine) by host | sort host',
        ],
        answer: 0,
        explain: 'The verb map between the dialects is small enough to memorize: filter is where in KQL and search or where in SPL, choosing columns is project against table or fields, aggregation per group is summarize by against stats by, ordering is sort by or top against sort or top, and the quick look is take against head. The faithful translation keeps the shape — source, filter, columns, aggregate, order — so the platform never decides what you can ask.',
        hint: 'The fluency section: one verb map, two dialects — filter, project, aggregate, order.',
      },
      {
        q: 'An estate-wide sweep for a payload hash returns zero hits outside the three known hosts, and the scope statement draft claims an isolated incident. What must happen before that zero is believed?',
        options: [
          'Nothing — a zero-hit indicator sweep is a clean estate by definition',
          'The distrust ritual: check ingestion with per-host heartbeats or event counts, confirm the parsing coverage actually extracts the filtered field for that sourcetype, and check for sourcetype drift from agent upgrades — absence is only evidence when the sensor was alive to see it',
          'Re-run the sweep with a wider time window only, since retention limits are the sole cause of false zeros',
          'Escalate to the EDR vendor, since zero hits outside known hosts indicates a sensor defect',
        ],
        answer: 1,
        explain: 'Before trusting any result, especially a zero: check ingestion — heartbeat or event-count per host per day, did the forwarder actually send; check parsing coverage — does the sourcetype version actually extract the field you filtered on, or does it silently return nothing; and check sourcetype drift — an agent upgrade changed the log format and the extraction broke, zero hits dressed as innocence. A zero with no heartbeat behind it is not a clean estate, it is an unproven one.',
        hint: 'The distrust discipline: heartbeat, parsing coverage, sourcetype drift — before any zero means clean.',
      },
      {
        q: 'A suspicious event is logged at 03:41 UTC and reaches the index at 03:47. A teammate writes no events since 03:45 in the case notes, using local time for the window because the customer is in Chicago. What are the two errors?',
        options: [
          'The claim confuses event time with ingestion time — the last minutes may not have landed yet — and the mixed clocks break the discipline of one clock, UTC, across every query and report line',
          'There are no errors: ingestion delay is negligible and analysts should work in customer local time',
          'The window is too narrow, but the clock choice is a style matter with no evidentiary consequence',
          'The teammate should have waited for the 04:00 snapshot instead of querying a live index',
        ],
        answer: 0,
        explain: 'Learn the difference between event time and ingestion time: an event logged at 03:41 may reach the index at 03:47, so zero events since 03:45 can mean nothing happened or that the last few minutes have not landed yet — know which before you swear to either. And UTC, always: one clock across every query and every report line, converted at collection, so a mixed-clock timeline cannot shred the chronology the case depends on.',
        hint: 'The time section: event time is not ingestion time, and the clock is UTC, always.',
      },
    ],
  },
]

/** Module assessments — 5 questions per new module; ids = module ids. */
export const L2X_REWIND: QuizBankEntry[] = [
  {
    // soc201-m15 · Ransomware and Extortion Response (l2-19)
    id: 'soc201-m15',
    questions: [
      {
        q: 'An incident bridge opens at 01:47 UTC with one encrypted file server and ransom notes on every share. The on-call asks whether this looks like the start of the intrusion. Per the kill chain, what does the encryption event actually represent?',
        options: [
          'The start of the intrusion — encryption is typically the first attacker action, and the case begins there',
          'The last scene of a movie that started weeks earlier — initial access through an access broker, reconnaissance, credential theft, lateral movement, exfiltration of leverage data and backup destruction have all preceded it',
          'An automated commodity infection with no operator behind it, since real intrusions encrypt slowly',
          'A failed backup job that corrupted the volume, which ransom notes then mimic',
        ],
        answer: 1,
        explain: 'The modern chain runs initial access, often purchased from an access broker, then reconnaissance, credential theft, lateral movement, exfiltration of the data that becomes leverage, backup destruction, encryption at scale, and extortion. Seeing encryption at 01:47 means inheriting an intrusion with weeks of dwell behind it, domain-level credentials in attacker hands, and data that may already be gone — one encrypted host is the announcement of the case, never the case itself.',
        hint: 'The kill-chain section: encryption is the final scene — the case started weeks earlier.',
      },
      {
        q: 'The strain is identified as a family that exfiltrates before encrypting. Proxy history shows 96 GB outbound from the backup server to a file-hosting domain in the 48 hours before encryption, in archive-then-upload shape, with SRUM corroborating volume on hosts where flow detail rolled off. What does confirmation change?',
        options: [
          'Nothing operationally — the encryption already justified full severity, so the exfil finding is redundant',
          'The case changes legal character: personal data leaving triggers regulator clocks measured from awareness, notification obligations to customers and partners, and the extortion timeline acquires a legal owner — while the SOC owns the facts of volume, window, source systems and destination',
          'The report is reclassified from security incident to law-enforcement matter and the SOC steps off the bridge',
          'The recall window for the data opens, mirroring the wire recall process from fraud cases',
        ],
        answer: 1,
        explain: 'Exfiltration confirmation is the disclosure pivot: the case acquires regulator clocks — GDPR-class 72-hour windows from awareness, sector rules vary — plus customer and partner notification obligations, and legal ownership of the extortion timeline. The SOC job is the evidence package: confirmed, with volume, window, source systems and destination, or excluded-with-scope with the channels checked and honestly bounded — legal owns the interpretation of the obligations those facts are read against.',
        hint: 'The disclosure-pivot section: legal owns the interpretation, you own the facts it is read against.',
      },
      {
        q: 'Backup triage completes: online replicas were encrypted, but the immutable offsite tier survived, and a test restore of one file server validates it. The entry point — an internet-exposed remote-access service without MFA — is identified but not yet fixed. Leadership wants restoration to start immediately. What does the decision tree say?',
        options: [
          'Restore now from the immutable tier — a validated backup is safe to restore regardless of the entry point',
          'Restore by business priority, since the validated immutable tier plus a known entry point is sufficient gating',
          'Restoring into a broken environment means re-encryption within hours — the entry point must be fixed and verified before reconnection, recovery runs by business priority with identity restored carefully, and every restored host gets canary files and confirmed EDR coverage',
          'Decrypt with the public decryptor for this strain instead of restoring, since decryptors always follow RaaS releases',
        ],
        answer: 2,
        explain: 'The restore decision tree — rebuild from clean images, restore from verified backups, decrypt with a validated decryptor — is gated on two conditions: backup integrity verified by test restore, and the entry point fixed, not just patched but verified. Restored-into-a-broken-environment means re-encryption within hours, doubling downtime while halving credibility; payment decisions belong to legal and executives, never the SOC; and validation on every restored host closes the loop.',
        hint: 'The decision tree: verified backups plus a fixed entry point — then priority order, with validation.',
      },
      {
        q: 'At 02:10, forty minutes into the incident, a well-meaning engineer reimaged two encrypted hosts to stop the encryption and free up the bridge. What did that decision cost the investigation?',
        options: [
          'Nothing — encrypted hosts hold no forensic value once the notes are photographed',
          'The memory and disk state that named the entry point — reimaging in the first hour destroys the evidence the root cause depends on, and some strains finish their work on reboot',
          'Only the ransom notes, which intel platforms index anyway from public submissions',
          'The strain identification, which required the encrypted extensions to remain on disk',
        ],
        answer: 1,
        explain: 'Rebooting or reimaging encrypted hosts in the first hour is the first mistake in the lesson: it destroys the memory that names the entry point, and some strains complete their work on reboot. The preservation window — memory from patient-zero candidates, EDR exports, VM snapshots of both encrypted and pre-states — is taken consciously even as gigabytes encrypt, because the alternative is a clean restore with no idea how to prevent the sequel.',
        hint: 'The mistakes section: reimage early and the root cause dies with the memory.',
      },
      {
        q: 'The case closes with the entry point fixed — MFA enforced on every external entry, not just the one abused — and an eleven-day dwell window between the edge-service logon and the encryption. What do the remaining close-out items require, per the lesson?',
        options: [
          'A quarterly re-run of the same playbook, since dwell time is expected in targeted intrusions',
          'A dwell-time review decomposing every week between initial access and encryption into the missed detections that owed alerts, and scheduled backup restore testing — a backup never test-restored is a hope with a RAID controller, not a control',
          'A firewall rule review only, since the entry point fix already closed the exposure',
          'Deletion of the preserved memory images, since the case is closed and storage costs money',
        ],
        answer: 1,
        explain: 'The ransomware close-out is specific: the entry point fix verified rather than merely patched, the dwell-time review decomposed into the detection failures that owed alerts — every week between initial access and encryption is a miss to explain and remediate — and backup restore testing put on a schedule, because the immutable tier that saved this recovery is only a control if it is tested.',
        hint: 'The close-out section: dwell decomposed, backups tested — the items the review must land.',
      },
    ],
  },
  {
    // soc201-m16 · Insider Threat and Data Theft (l2-20, l2-21)
    id: 'soc201-m16',
    questions: [
      {
        q: 'On PAR-WS-019 the exfiltration analysis confirms a 300 MB contracts-named archive uploaded to a personal account on a file-sharing domain, staged and deleted within twelve minutes. Before any insider framing begins, which open question routes the case, and how?',
        options: [
          'Whether the destination account is user-owned or attacker-accessed — the compromise-first framing, because a session-riding outsider in a legitimate account demands hunting, not HR process',
          'Whether the user has a performance review scheduled — the HR framing that precedes any technical work',
          'Whether the file-sharing domain is on the corporate sanctioned list — a policy question the manager can answer directly',
          'Whether the 300 MB exceeds the DLP threshold configuration — a tuning matter that decides case severity',
        ],
        answer: 0,
        explain: 'The exfiltration lesson hands its confirmed finding to the insider lesson with the discipline attached: the destination account identity is the open question, and compromise is ruled out first — session origins, impossible travel, device fingerprints, stealer-log exposure, host malware — before the word insider goes anywhere. An insider case opened on a compromised account runs the wrong response and destroys trust twice: once at the wrong frame, again at the correction.',
        hint: 'The two lessons meet at one question: user-owned account or attacker-accessed — compromise first.',
      },
      {
        q: 'A sweep of insider-flagged activity finds engineer k.ferreira, who synced a work folder to a personal cloud drive for cross-device backup, with no attempt to hide the sync and no access outside his normal projects. Which typology fits, and what response does the lesson assign?',
        options: [
          'Malicious insider — the destination is personal storage, and intent follows the data',
          'Compromised masquerade — a personal-drive sync is the classic outsider staging pattern',
          'Negligent insider — policy broken without malice, the most common insider-flagged activity, which wants education and controls rather than surveillance or employment process',
          'Dual classification: negligent for the sync, malicious for the volume',
        ],
        answer: 2,
        explain: 'Most insider-flagged activity is negligence: the shadow-IT sync, the personal-drive backup of a work folder, the password on a sticky note — policy broken without malice, and the response is education and controls, not a case team. Malicious insiders intend harm or theft and are the rarest case everyone pictures; the compromised masquerade is the one to exclude first, on evidence, because its response is containment and hunting.',
        hint: 'The typology section: negligence is the majority of flags — education and controls, not surveillance.',
      },
      {
        q: 'A departing sales director, r.okafor, is under charter-scoped monitoring during the notice period. Which evidence set covers the physical copy channels, and what does the lesson say about print?',
        options: [
          'Print is out of scope for insider cases, since paper cannot be quantified',
          'Registry USBSTOR and MountPoints2 plus EDR file operations give written counts and volumes per device serial — and print belongs in the channel checklist, because paper is exfiltration: small, deniable, and invisible to every byte-based control',
          'Network proxy logs alone cover both channels, since USB and print traffic traverse the proxy',
          'Badge and door logs, which record every removable device carried through the exit',
        ],
        answer: 1,
        explain: 'The honest exfiltration taxonomy is wider than the network graph: USB and external drives leave registry USBSTOR and MountPoints2 history plus EDR file-operation evidence — written counts and volumes per device serial, not just plug events — while print leaves server logs with page counts and job times per user. Paper is exfiltration, small and deniable and invisible to byte-based controls, so print-volume anomalies belong in every channel checklist and every scoped negative.',
        hint: 'The channels table: serial-level USB evidence, page-level print evidence — paper counts as leaving.',
      },
      {
        q: 'During the final notice week, r.okafor shows contact-export activity at 23:40 on the corporate laptop. In building the case, the analyst also reviews her personal browsing history from the same monitoring window. What does the lesson say about that extra material?',
        options: [
          'It is admissible context if the case team approves its inclusion after the fact',
          'It is case-poisoning: the investigation targets the activity — downloads, uploads, access patterns — never the life of the person, and personal material that leaks into the report can void the case and the monitoring authority with it',
          'It is required evidence, since personal context proves or disproves intent',
          'It is harmless if hashed and stored separately from the case file',
        ],
        answer: 1,
        explain: 'The notice period is the highest-risk staging window — departing employees copy work product and contact exports at rates far above baseline, often believing they built it and it is theirs, which is an IP-ownership question for legal, not the SOC — so the window gets enhanced-but-lawful monitoring scoped by the charter. Scope discipline holds throughout: personal browsing, health searches, union activity, relationships are out of scope, unlawful to have collected in many jurisdictions, and case-poisoning if they leak into the report.',
        hint: 'The scope section: the activity, never the life — the report that wandered loses the case.',
      },
      {
        q: 'The final write-up for the worked PAR-WS-019 case contains two findings: 3.9 GB of nightly backup-agent traffic to the vendor CDN, and the 300 MB personal-account archive upload. Which phrasing discipline does the verdict follow?',
        options: [
          'Both findings are labeled confirmed, since both transfers were observed on the wire',
          'The backup traffic is excluded as sanctioned agent activity against the entity baseline with a DLP tuning note attached, while the archive upload is confirmed as an unexplained transfer — confirmed transfer, assessed intent',
          'The whole 4.2 GB is reported as a single confirmed exfiltration, since decomposition weakens the headline finding',
          'Both findings are deferred to HR for interpretation, since volume analysis belongs to the employment process',
        ],
        answer: 1,
        explain: 'The calibrated confidence levels do the work: confirmed means a transfer was observed and evidenced; assessed means a strong pattern without direct observation of the transfer itself; excluded-with-scope means named channels checked against baselines in a named window. The backup majority is excluded against the 90-day baseline — with the DLP rule tuned so it stops crying wolf — while the archive upload is a confirmed transfer with intent left assessed, and the split is what makes the report auditable.',
        hint: 'The honest-negative section: confirmed, assessed, excluded-with-scope — and the split verdict.',
      },
    ],
  },
  {
    // soc201-m11 · Advanced Host Forensics (l2-15, l2-16, l2-17)
    id: 'soc201-m11',
    questions: [
      {
        q: 'On SRV-JUMP-04 the Security log is gone, and the question is which hosts departing admin v.hartmann touched over RDP and what she typed into the Explorer address bar. Which registry evidence answers those questions, and what does UserAssist add?',
        options: [
          'The Terminal Server Client MRU list in each user hive records RDP targets — the closest thing to a written confession of lateral intent — while TypedPaths records Explorer address-bar entries, and UserAssist counts GUI launches, separating user action from execution under the session',
          'Run keys record the RDP history, and MountPoints2 records the typed paths, since both artifacts live in the user hive',
          'SAM hive entries map RDP sessions to targets, and the SOFTWARE hive stores address-bar history for all users',
          'USBSTOR serial history answers both questions, since RDP sessions and typed paths both mount remote shares',
        ],
        answer: 0,
        explain: 'Registry evidence beyond Run keys is evidence of presence and movement: the Terminal Server Client MRU keeps the list of hosts connected over RDP, TypedPaths records paths typed into the Explorer address bar — a user manually walking to a share they were never taught about — UserAssist counts GUI launches in ROT13 encoding, and MountPoints2 and USBSTOR map volumes and device serials. Collect whole hives, not just keys: deleted keys survive in hive slack.',
        hint: 'The registry section: RDP MRU, TypedPaths, UserAssist — a hundred small witnesses.',
      },
      {
        q: 'Three hosts show suspicious silences. Host A: contiguous record numbers across the window. Host B: a 400-record numbering gap with Event 1102 at the end of the gap. Host C: a 400-record gap with no 1102 and no 104 in any channel, on a forwarder proven healthy. How are they classified?',
        options: [
          'A is quiet, B is selective deletion, C is a forwarder outage',
          'A is quiet, B is selective deletion, C is a rollover',
          'A is quiet, B is a cleared channel, C is selective record deletion — a real numbering gap with no clear receipt anywhere is the surgical tampering signature',
          'All three are quiet periods on hosts with different event baselines',
        ],
        answer: 2,
        explain: 'Record numbers are monotonically increasing and never reused: contiguous numbering means genuine quiet; a gap closed by Event 1102 means the Security channel was cleared, with the receipt written just before the wipe; and a real numbering gap with no clear receipt in any channel — forwarder healthy, rollover and suspension excluded — is record-level deletion, the tradecraft of an actor who knew a channel-wide clear would page the SOC and chose the quieter weapon.',
        hint: 'The gap-math section: the numbers plus the receipts separate quiet, cleared and excised.',
      },
      {
        q: 'WS-HR-214 shows repeated TLS connections to an unclassified domain, a clean Defender scan, nothing suspicious on disk, and a week of degraded EDR process telemetry from a known sensor bug. The IR lead wants the host rebuilt this morning. What sequencing decision makes everything after it possible?',
        options: [
          'Power off the host to stop the C2 channel, then collect whatever the disk retains for the rebuild',
          'Isolate at the network layer and acquire a raw, hashed memory image before any rebuild — a fileless payload exists in exactly one place, RAM, and the rebuild erases it',
          'Run a full offline scan first, since fileless payloads always leave loader traces on disk',
          'Reset the user password and revoke sessions, which evicts any implant without a capture',
        ],
        answer: 1,
        explain: 'The capture decision comes before the containment decision, and network isolation reconciles them: the host stays running — evidence preserved — while the attacker loses the channel. A fileless payload, injected code, plaintext credentials and the live C2 socket exist in memory and nowhere else, so power-off or rebuild destroys the only copy. The image is acquired raw rather than through OS APIs — a rootkit can curate what an API dump reports — hashed at creation, and logged with tool and version for custody.',
        hint: 'The capture-decision section: isolate at the switch, image RAM, then argue about the rebuild.',
      },
      {
        q: 'A payload file shows $STANDARD_INFORMATION creation dates of March 2019, while its $FILE_NAME timestamps and the USN journal record the arrival last Tuesday, inside a directory created last week. What is the finding and the corroboration chain?',
        options: [
          'Clock skew from a failed domain time sync — the USN journal entry is the artifact to distrust',
          'Timestomping: SI timestamps are user-writable through SetFileTime while FN timestamps are kernel-maintained, so their disagreement is the signature, and the USN journal corroborates because it recorded the real creation before the lie was written',
          'A file restored from a 2019 backup archive with metadata preserved by the backup software',
          'Volume shadow copy presenting stale metadata from a previous file version',
        ],
        answer: 1,
        explain: 'Any process with the right access can rewrite the $STANDARD_INFORMATION dates — the entire mechanics of backdating — but $FILE_NAME timestamps live in the MFT and are kernel-maintained, so the disagreement between the two sets is the classic timestomping signature. The USN journal corroborates the real creation event, because it was there before the lie was written and does not know how to forget; a years-old file inside a week-old directory is backdated by definition.',
        hint: 'The timestomping section: two clocks inside every file, and the journal that cannot forget.',
      },
      {
        q: 'The overnight window on SRV-FIN-DB-03 is blank — 506 record numbers unaccounted for, forwarder healthy, no clear receipt anywhere. Where does the rebuild of the erased 40 minutes come from, and what did it find in the worked case?',
        options: [
          'The neighboring records in the same log, interpolated across the gap from event patterns before and after',
          'Adjacent sources — EDR from its independent pipeline, proxy and netflow from the wire, identity systems for sessions — which surfaced WmiPrvSE-spawned encoded PowerShell at 02:44:10 and a first-seen C2 domain contact at 02:46',
          'The backup snapshot of the log taken by the nightly archival job, restored from tape',
          'Memory forensics on the database server, since RAM retains deleted event records until reboot',
        ],
        answer: 1,
        explain: 'A deleted window is not unknowable until the neighbors are interrogated: EDR telemetry survives on its own pipeline, proxy and netflow reconstruct the wire side independent of the host, identity systems place accounts in time, and the host artifacts reconstruct execution on the box itself. Build from at least two independent sources before declaring any part unknowable — and in the worked case the rebuild recovered the WmiPrvSE-to-encoded-PowerShell execution and the fresh C2 domain someone paid effort to hide.',
        hint: 'The adjacent-sources section: EDR, proxy, identity, artifacts — rebuild before declaring unknowable.',
      },
    ],
  },
  {
    // soc201-m12 · Investigation Query Craft (l2-24)
    id: 'soc201-m12',
    questions: [
      {
        q: 'The worked chain runs five queries: all events for one device over 72 hours; account fields across tables joined on the SID; a payload hash swept across every EDR table estate-wide; process-create joined to network-connect on the process GUID; and all events for one entity between two timestamps, sorted. Which pattern naming is correct in order?',
        options: [
          'By-host, by-user, by-indicator, by-behavior, timeline window',
          'Timeline window, by-user, by-host, by-indicator, by-behavior',
          'By-behavior, by-indicator, by-user, timeline window, by-host',
          'By-host, by-indicator, by-user, timeline window, by-behavior',
        ],
        answer: 0,
        explain: 'The five case patterns give every investigation its structure: by-host is everything a device did across all tables; by-user is everything an identity touched, joined on the SID so renames do not split the story; by-indicator is one hash, IP, domain or file name swept fleet-wide — the scoping workhorse that must run before any isolated-incident claim survives; by-behavior is the join that proves which process talked to which destination; and the timeline window is the chronology backbone of the report.',
        hint: 'The five-patterns section: host, user, indicator, behavior, window — name the pattern first.',
      },
      {
        q: 'A by-user investigation follows the service account svc-report, which changed its display name twice during the case window. What join-key discipline keeps the story whole, and why does the display name fail?',
        options: [
          'Join on the display name, converting case to uppercase to normalize the variants',
          'Join on the SID — usernames rename, so display-name joins split the story, while the SID carries every event across renames',
          'Join on the email address, which the identity provider keeps stable through display-name changes',
          'Join on the department field, which groups all activity for the team regardless of name changes',
        ],
        answer: 1,
        explain: 'Join on the most specific shared key the data offers, and for identities that is the SID: users rename, so a display-name join splits one story into fragments that look like different actors, while the SID carries every event across the change. The same discipline picks the process GUID over the process name — names repeat — and the session ID over the timestamp — timestamps collide. Display-name joins with case normalization still shred on renames and name collisions.',
        hint: 'The join-key rule: SID beats username, GUID beats name — renames do not split the story.',
      },
      {
        q: 'Before collapsing rows in a results table that may hold near-duplicate evidence, an analyst must choose between distinct and dedup. What is the operational difference, and what is the risk of choosing wrong?',
        options: [
          'Distinct removes exact duplicate rows; dedup keeps one row per key value, first or last — and the wrong choice either leaves noise mistaken for activity or silently deletes evidence that differed in exactly one field',
          'The two verbs are synonyms across platforms, so the choice is stylistic only',
          'Dedup removes exact duplicates while distinct keeps one row per key, and both are always safe on evidence tables',
          'Both verbs operate only on sorted input, so the sort order decides the semantics',
        ],
        answer: 0,
        explain: 'Choose the row-collapsing verb deliberately: distinct removes exact duplicate rows, while dedup keeps one row per key value with a first-or-last choice — and the failure modes cut both ways. Distinct on near-duplicates leaves noise that inflates activity counts; dedup on rows that differ in exactly one field silently deletes evidence, because the differing field may be the one that mattered. Picking knowingly is what keeps either verb from dropping the case.',
        hint: 'The time-and-verbs section: distinct for exact rows, dedup per key — evidence dies quietly.',
      },
      {
        q: 'A hunter leaves the team, and the 40-minute ad-hoc chain that cracked last quarter case cannot be re-run: nobody knows which query produced which table. What does the lesson say a library entry must record to prevent this?',
        options: [
          'The query text with a version number, sufficient for the next analyst to re-run it verbatim',
          'The question it answers — not the syntax — plus the tables and time assumptions, the known gotchas, and the last date it was verified, because platforms upgrade and queries rot',
          'A link to the ticket that motivated the query, from which the intent can be reconstructed',
          'The raw result exports, archived so the tables survive even if the query is lost',
        ],
        answer: 1,
        explain: 'Queries are a professional asset that outlives any single case — if they can be found again. Every library entry records the question it answers rather than the syntax, the tables and time assumptions it depends on, the known gotchas, and the last verified date, because platform upgrades and sourcetype drift quietly rot queries. The library is how a 40-minute chain tonight becomes a 10-minute rerun next quarter, and how a successor inherits instincts instead of a blank stare.',
        hint: 'The library section: record the question, the assumptions, the gotchas, the verified date.',
      },
      {
        q: 'The worked chain ends with a scope statement: five hosts proven, earliest activity 11 days before the alert, one laptop showing an archive-and-upload pattern and one a dormant implant. Which caveat belongs in the same statement, per the verdict discipline?',
        options: [
          'That the earliest contact is a floor, not an origin — retention limits the 30-day sweep, so activity before the floor is unexcluded rather than absent',
          'That the scope statement is provisional until the EDR vendor certifies the agent coverage',
          'That five hosts is statistically sufficient to declare the intrusion fully scoped',
          'That the mail entry vector was confirmed during the final query of the chain',
        ],
        answer: 0,
        explain: 'Unknowns are stated with the same discipline that produced the findings: whether any host predates the 30-day sweep floor is retention-limited, so the earliest contact is a floor, not an origin — and the mail entry vector had not been pulled when containment pressure ended the collection window. The scope line earns its authority precisely because its boundaries are named; a scope statement without its caveats is a guess wearing a table.',
        hint: 'The verdict discipline: findings and unknowns get the same care — a floor is not an origin.',
      },
    ],
  },
  {
    // soc201-m13 · Attacker Tooling and Infrastructure (l2-22, l2-23)
    id: 'soc201-m13',
    questions: [
      {
        q: 'A memory image from WS-FIN-091 yields a beacon whose channel traffic, per its malleable profile, looks like a jQuery fetch from a CDN, with callbacks sleeping 60 seconds at 20 percent jitter and SMB lateral movement over named pipes. Which architecture description fits?',
        options: [
          'A single-purpose custom implant — CDN mimicry requires bespoke development resources',
          'A Cobalt Strike-class framework: a team server hosting listeners, beacons as callback implants with sleep and jitter, a Malleable C2 profile as the masquerade layer, and named pipes for SMB lateral movement',
          'A commercial remote monitoring tool abused by an insider, since jQuery traffic is management-plane noise',
          'A wormable ransomware loader in its pre-encryption staging phase',
        ],
        answer: 1,
        explain: 'The architecture is three pieces: the team server as the operator console and listener host, the beacon as the implant sleeping for a configured interval with jitter to defeat interval-based detection, and the Malleable C2 profile that rewrites every byte of the channel so the beacon looks like a legitimate transaction — the operations identical, the costume changed. SMB beacons talk over named pipes for lateral movement, and default installations ship well-known pipe name prefixes that blue teams sweep for.',
        hint: 'The anatomy section: team server, beacon, malleable costume — three pieces, one framework.',
      },
      {
        q: 'A C2 domain from a case closed three months ago has stopped resolving, and a teammate marks the infrastructure record dead. What does the lifecycle section say about burned domains?',
        options: [
          'A burned domain is not a dead domain — infrastructure is reused, resold and brokered between crews, so an incident from yesterday is not automatically closed when its domain stops resolving today',
          'The teammate is right: attackers abandon burned domains permanently to avoid blocklist association',
          'A stopped resolution means the domain was sinkholed and is now safe to ignore',
          'The record should be deleted, since stale indicators pollute the blocklist',
        ],
        answer: 0,
        explain: 'The lifecycle runs register, age, use, burn — and the burn stage is not a funeral: infrastructure is reused, resold and brokered between crews, which is the same caution that stops a certificate-mapped cluster from becoming an attribution. A burned domain that stops resolving is dormant or re-pointed, not gone, and the record keeps its history so the next appearance connects the cases it should.',
        hint: 'The lifecycle section: burned is not dead — clusters are reused, resold and brokered.',
      },
      {
        q: 'The extracted beacon config lists one C2 domain. When the blocklist and proxy sweeps go out, what does the tooling-and-infrastructure crossover warn the response to expect behind that first domain?',
        options: [
          'A single hardened origin server, since framework operators centralize their infrastructure by default',
          'CDN fronts and redirector chains — the visible domain is the outermost layer, so the sweep should expect disposable redirectors in front of the real C2 and pivot through passive DNS and certificate data for the layers telemetry cannot see',
          'Only cloud VPS addresses in one bulletproof ASN, per the standard RaaS hosting model',
          'Residential proxies exclusively, since beacons avoid commercial hosting to defeat reputation logic',
        ],
        answer: 1,
        explain: 'The response implications of a config extraction meet the infrastructure stack: the C2 list feeds blocklists and proxy sweeps, and the first domain seen is usually a costume over a CDN front or the first link of a redirector chain forwarding to the real C2. The operator re-points a disposable redirector in minutes, so the analysis pivots — passive DNS for resolution history, certificate transparency for SAN siblings — and the first thing seen is treated as exactly what the attacker expected you to see.',
        hint: 'The fronting section meets the config: the visible layer is disposable — pivot, do not stop.',
      },
      {
        q: 'During a proactive sweep, three internal hosts are found connecting to a domain from an old incident — which now resolves to a research organization address that took it over after a takedown. What do those connections indicate, and what is the correct action?',
        options: [
          'Active C2 to a re-provisioned attacker server — block the address and isolate the three hosts',
          'Victims worth counting — a sinkholed domain is a monitoring asset now owned by researchers, so the connections indicate previously unknown infections that get remediated, not live channels to block',
          'Benign DNS behavior from operating-system telemetry, safe to suppress from the hunt',
          'A certificate transparency artifact, since sinkholed domains retain the original TLS certificates',
        ],
        answer: 1,
        explain: 'A domain that resolves to a research organization post-takedown is no longer attacker infrastructure — it is a monitoring asset, and connections to it indicate victims, potentially undiscovered ones inside the estate. The correct action is counting and remediating those hosts, not blocking a sinkhole address that researchers control; the honest-limits section exists precisely so infrastructure categories do not get flattened into one blocklist reflex.',
        hint: 'The honest-limits section: sinkholed means researchers own it now — connections are victims, not C2.',
      },
      {
        q: 'A draft incident report states that a Cobalt Strike group conducted the intrusion, citing the extracted beacon and default pipe names as the sole basis. Which correction does the tooling lesson require?',
        options: [
          'The report should name the framework customer instead, since the watermark identifies the license holder',
          'No correction — framework identification has equals actor attribution across public reporting',
          'Drop the framework name entirely — tooling evidence is inadmissible in incident reports',
          'The framework is the what, not the who: detecting Cobalt Strike means detecting a shared platform used by thousands of distinct actors, and every attribution claim based on toolkit alone is a claim the evidence cannot support',
        ],
        answer: 3,
        explain: 'Off-the-shelf frameworks buy attackers deniability precisely because the traffic and tradecraft look like ten thousand other actors using the same toolkit — which cuts both ways: every detection built against the framework pays off across hundreds of adversaries, and every attribution claim built on the framework alone is unsupported. The config evidence grades budget and intent as an assessment; identity comes from infrastructure clusters, tradecraft overlap and intel, never the toolkit by itself.',
        hint: 'The off-the-shelf section: the framework names the what — attribution needs more than the toolkit.',
      },
    ],
  },
  {
    // soc201-m14 · Fraud and BEC Investigations (l2-18)
    id: 'soc201-m14',
    questions: [
      {
        q: 'Finance dates the BEC fraud to the payment eleven days ago, but the 120-day audit pull for the e.brandt mailbox shows attacker sessions from a hosting-ASN IP beginning five weeks back, with nightly reads including the Northgate thread four nights before the send. Where does the case timeline start, and what is the leading initial-access candidate?',
        options: [
          'At the first suspicious session, not the send — preparation windows run weeks, and the leading candidate is infostealer cookie theft, to be confirmed by a stealer-log check on the owner laptop',
          'At the payment date, since mailbox reads become evidence only when money moves',
          'At the vendor thread creation, with vendor-side compromise as the assessed initial access',
          'At the mail retention boundary, since earlier sessions cannot be evidenced',
        ],
        answer: 0,
        explain: 'The convincing fraud is rehearsed: credentials and session cookies arrive via infostealer logs, then weeks of silent reading learn the tone, the approval chain, the invoice cycle and which clerk is responsive at quarter-end. The preparation window is far longer than the fraud window, so the case timeline starts at the first suspicious session — and a corporate credential appearing in a stealer log is the leading indicator nobody watched.',
        hint: 'The preparation section: weeks of silent reading precede the strike — and stealer logs open the door.',
      },
      {
        q: 'Which set of Unified Audit Log operations carries a BEC case, and what is the very first check before any of them can be read?',
        options: [
          'Whether mailbox auditing was even on — audit defaults have changed more than once, and a mailbox with logging disabled is a mailbox that cannot be investigated',
          'Whether the license tier includes eDiscovery, since the UAL requires a legal hold before export',
          'Whether the attacker deleted the audit log, which is the first move in every takeover',
          'Whether the mail gateway archived the mailbox, since the UAL only reflects gateway events',
        ],
        answer: 0,
        explain: 'The first check in every BEC case is whether the audit log was on, because a mailbox with logging disabled is a mailbox you cannot investigate. Then the operations carry the case: MailItemsAccessed reads split into Bind and Sync, SendAs and SendOnBehalf for the malicious send, New-InboxRule and its siblings for the hiding infrastructure, and SoftDelete and HardDelete bursts for the cleanup — each separated into attacker-side and victim-side lines by IP, ASN, device and hour.',
        hint: 'The audit-log section: audit on, then the four operation families — reads, sends, rules, deletes.',
      },
      {
        q: 'The strongest BEC variant is described as one where every verification a clerk can perform from the email itself will pass. Which variant is it, and what control does the prevention handoff put in its path?',
        options: [
          'CEO fraud — defeated by external-sender banners on executive display names',
          'Invoice fraud with doctored attachments — defeated by attachment sandboxing at the gateway',
          'Payroll diversion — defeated by HR callback verification to the employee phone number on file',
          'Vendor email compromise — the attacker sits inside a real vendor mailbox sending from the genuine address inside genuine threads — defeated by payment-change verification that callbacks to a number already on file, never a number from the email',
        ],
        answer: 3,
        explain: 'Vendor email compromise is the strongest variant because the sending mailbox, the address and the thread are all genuine — every in-email verification passes, and the counterparty may be the compromised side, which is why the response includes contacting them. The control that actually stops the fraud is out-of-band: any change to bank details, or any urgent payment request, is confirmed by callback to a number already on file — never a number from the email, which reaches the attacker.',
        hint: 'The prevention handoff: callback to a number on file — the email itself is the costume.',
      },
      {
        q: 'A review board asks how the fraudulent payment email passed inspection when it came from the genuine internal mailbox address of e.brandt, inside the real Northgate thread. What is the lesson-correct answer?',
        options: [
          'The clerks were negligent — a careful reader would have spotted the header irregularities in the message',
          'The real address being compromised is the entire mechanism of the fraud — treating the genuine internal address as evidence of legitimacy is the mistake the variant is built to exploit, and the process control, not reader vigilance, is the fix',
          'The mail gateway failed to apply the DMARC policy that would have rejected the message',
          'The email was a display-name spoof that only superficially resembled the internal address',
        ],
        answer: 1,
        explain: 'Reply-chain hijack from a compromised internal mailbox inherits the subject, the history and the trust of a genuine thread — the address being real is the attack, not the alibi. That is why the prevention handoff is process rather than vigilance: callback verification on numbers already on file, external-sender banners, and mailbox-rule alerting, because AP clerks who have been credibly told that verifying a payment will never be punished are the human loop the manufactured urgency cannot defeat.',
        hint: 'The mistakes section: the real address is the mechanism — process controls, not reader heroics.',
      },
      {
        q: 'Containment of the e.brandt takeover is complete in the eviction order. Which of the remaining playbook steps run in parallel, and what does the exposure assessment feed?',
        options: [
          'The exposure assessment feeds the disclosure decision — which threads were read, for how long, and what data that disclosed — while finance and the bank enter the loop in parallel because the recall window is hours, Northgate is contacted since their side may be the compromised one, and law-enforcement and insurer reporting run with legal',
          'The audit-log investigation runs to completion first, and the bank is contacted only once the full read history is documented',
          'The exposure assessment is deferred to legal, and the bank contact waits for the insurer to assign a claim number',
          'The vendor contact is unnecessary, since the compromise was entirely internal to the organization',
        ],
        answer: 0,
        explain: 'After eviction and rule purge, the playbook runs on parallel clocks: assess exposure — which threads were read, for how long, what data that disclosed — because that feeds the disclosure decision; chase the payment with finance and the bank immediately, since the recall window is measured in hours and every investigation-first hour is paid in unrecoverable funds; contact the counterparty because their side may be the compromised one; and report to law enforcement and the insurer with legal, on the clock the regulator started.',
        hint: 'The playbook: exposure feeds disclosure, the bank races the clock, the counterparty coordinates.',
      },
    ],
  },
]
