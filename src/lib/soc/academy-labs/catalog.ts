// ============================================================
// Academy Labs & Capstones — client-safe catalog.
// Briefs, objectives, syllabus weights and rubric *criteria*
// live here (learners should see what good looks like).
// Hints, grading checks and evidence keywords live ONLY in
// server.ts and never ship in the client bundle.
// All evidence is simulated training data.
// ============================================================

import type { LabTool } from './engine'
import { ENTERPRISE_LABS } from './catalog-enterprise'

export type LabLevel = 'Level 1' | 'Level 2' | 'Level 3' | 'Specialist'

export interface AcademyLab {
  id: string
  title: string
  course: string
  level: LabLevel
  tool: LabTool
  toolLabel: string
  datasetId: string
  minutes: number
  brief: string
  objectives: string[]
  starter: string
  findingsPrompt: string
}

export const ACADEMY_LABS: AcademyLab[] = [
  {
    id: 'terminal-log-triage', title: 'Terminal Log Triage', course: 'SOC Analyst Level 1 — Foundations',
    level: 'Level 1', tool: 'terminal', toolLabel: 'Lab VM terminal', datasetId: 'auth', minutes: 25,
    brief: 'You are on shift in the simulated lab VM. Explore /cases, read the shift notes, and pull the failed logons out of auth.log with grep. Submit the commands you ran plus your findings.',
    objectives: ['Navigate the filesystem with ls/cd/cat', 'Filter a log with grep', 'Name the account, source and outcome you found'],
    starter: 'ls /cases\ncat /cases/notes.txt\ngrep failure /cases/auth.log',
    findingsPrompt: 'Which account was targeted, from where, and did any attempt succeed?',
  },
  {
    id: 'spl-password-spray', title: 'Splunk SPL: Password Spray Hunt', course: 'SOC Analyst Level 1 — Foundations',
    level: 'Level 1', tool: 'spl', toolLabel: 'Splunk SPL (simulated)', datasetId: 'auth', minutes: 30,
    brief: 'The VPN gateway reported repeated failures overnight. Search index=auth for failures, then aggregate by user so the targeted account stands out from normal noise.',
    objectives: ['Filter with field=value terms', 'Aggregate with stats count by', 'Sort the noisiest account first'],
    starter: 'index=auth action=failure | stats count by user | sort -count',
    findingsPrompt: 'Which account and source IP, how many failures, and why is this not normal user error?',
  },
  {
    id: 'spl-proxy-exfil', title: 'Splunk SPL: Proxy Exfiltration', course: 'SOC Analyst Level 2 — Investigation & Response',
    level: 'Level 2', tool: 'spl', toolLabel: 'Splunk SPL (simulated)', datasetId: 'proxy', minutes: 35,
    brief: 'A DLP sensor flagged large outbound transfers. In index=proxy, isolate POST traffic with large bytes_out and identify the user and destination.',
    objectives: ['Combine method and numeric filters', 'Use where after stats or before it', 'Quantify total volume in findings'],
    starter: 'index=proxy method=POST | stats count by user',
    findingsPrompt: 'Who sent data out, to which host, roughly how much, and what would you do next?',
  },
  {
    id: 'kql-impossible-travel', title: 'KQL: Impossible Travel Sign-ins', course: 'Cloud & Identity Security Operations',
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / Sentinel (simulated)', datasetId: 'signin', minutes: 35,
    brief: 'One user appears to sign in from two continents within the hour. Query SigninLogs for high-risk successful sign-ins and identify the account and country.',
    objectives: ['Filter with where and ==', 'Combine conditions with and', 'Project only the fields an analyst needs'],
    starter: 'SigninLogs | where RiskLevel == "high"',
    findingsPrompt: 'Which user, which country/IP, and what containment do you recommend?',
  },
  {
    id: 'kql-process-tree', title: 'KQL: Office-Spawns-Shell Process Tree', course: 'SOC Analyst Level 2 — Investigation & Response',
    level: 'Level 2', tool: 'kql', toolLabel: 'KQL / Defender (simulated)', datasetId: 'process', minutes: 40,
    brief: 'A finance user opened an invoice and the laptop slowed down. In DeviceProcessEvents, find PowerShell whose parent is not Explorer, then trace what it launched.',
    objectives: ['Filter on Image and ParentImage with contains', 'Read a parent-child chain', 'Separate the malicious chain from admin scripting'],
    starter: 'DeviceProcessEvents | where Image contains "powershell"',
    findingsPrompt: 'Describe the full chain from document to download, with host and user.',
  },
  {
    id: 'pcap-dns-tunnel', title: 'Wireshark/tshark: DNS Tunnelling', course: 'Networking Mastery for SOC Analysts',
    level: 'Specialist', tool: 'pcap', toolLabel: 'tshark display filter (simulated capture)', datasetId: 'packets', minutes: 40,
    brief: 'Egress monitoring saw oversized DNS queries. Write a display filter that isolates the tunnelling queries from normal lookups — by name, size, or both.',
    objectives: ['Use dns.qry.name contains', 'Combine conditions with &&', 'Use frame.len to separate bulk transfer from lookups'],
    starter: 'dns.qry.name contains "example"',
    findingsPrompt: 'Which domain, which internal host, and what makes these queries tunnelling rather than browsing?',
  },
  {
    id: 'pcap-http-post', title: 'Wireshark/tshark: Cleartext POST Exfiltration', course: 'Networking Mastery for SOC Analysts',
    level: 'Specialist', tool: 'pcap', toolLabel: 'tshark display filter (simulated capture)', datasetId: 'packets', minutes: 30,
    brief: 'The same host may also be posting data over plain HTTP. Filter the capture to HTTP POST requests and identify the destination.',
    objectives: ['Filter on http.request.method', 'Correlate source host with the DNS lab', 'Explain why cleartext POST matters'],
    starter: 'http.request.method == "POST"',
    findingsPrompt: 'Destination, source host, packet sizes, and your immediate network action?',
  },
  {
    id: 'sigma-encoded-powershell', title: 'Sigma: Encoded PowerShell', course: 'Detection Engineering & Threat Content',
    level: 'Specialist', tool: 'sigma', toolLabel: 'Sigma rule (simulated matching)', datasetId: 'process', minutes: 45,
    brief: 'Write a Sigma rule that fires on PowerShell with an encoded command, without firing on the engineers\u2019 build script or a plain Get-Service.',
    objectives: ['Structure title/logsource/detection/condition', 'Use |contains / |endswith modifiers', 'Test against true and false positives in the dataset'],
    starter: 'title: Encoded PowerShell Execution\nlogsource:\n    product: windows\n    category: process_creation\ndetection:\n    selection:\n        Image|endswith: \'\\powershell.exe\'\n        CommandLine|contains: \'-enc\'\n    condition: selection\nlevel: high',
    findingsPrompt: 'Which event matched, why did the benign PowerShell not match, and one tuning idea?',
  },
  {
    id: 'sigma-certutil-download', title: 'Sigma: Certutil Download (LOLBin)', course: 'Detection Engineering & Threat Content',
    level: 'Specialist', tool: 'sigma', toolLabel: 'Sigma rule (simulated matching)', datasetId: 'process', minutes: 40,
    brief: 'Living-off-the-land downloads are in scope. Write a Sigma rule for certutil fetching a remote file, and verify it matches only the malicious event.',
    objectives: ['Match Image and CommandLine together', 'Use list values or multiple contains fields', 'State false-positive sources honestly'],
    starter: 'title: Certutil Remote Download\nlogsource:\n    product: windows\n    category: process_creation\ndetection:\n    selection:\n        Image|endswith: \'\\certutil.exe\'\n        CommandLine|contains: \'-urlcache\'\n    condition: selection\nlevel: high',
    findingsPrompt: 'Matched host/user/URL, and where else would you hunt for this technique?',
  },
  {
    id: 'yara-webshell', title: 'YARA: PHP Webshell Sweep', course: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering',
    level: 'Level 3', tool: 'yara', toolLabel: 'YARA rule (simulated matching)', datasetId: 'files', minutes: 40,
    brief: 'Recovered files from a web server need a content sweep. Write a YARA rule that matches the webshell and nothing else in the set.',
    objectives: ['Define $strings with nocase where useful', 'Choose any/all/N of them deliberately', 'Avoid matching the benign installer and documents'],
    starter: 'rule PhpWebshell {\n    strings:\n        $a = "system(" nocase\n        $b = "$_REQUEST" nocase\n    condition:\n        all of them\n}',
    findingsPrompt: 'Which file matched, which strings, and what would you collect from the server next?',
  },
  {
    id: 'yara-loader', title: 'YARA: Loader Downloader Strings', course: 'Cyber Threat Intelligence Analyst',
    level: 'Specialist', tool: 'yara', toolLabel: 'YARA rule (simulated matching)', datasetId: 'files', minutes: 40,
    brief: 'Intel says the loader resolves VirtualAlloc and downloads a payload. Write a YARA rule keyed on those behaviours, not on the filename.',
    objectives: ['Key on behaviour strings, not names', 'Combine strings with and/or', 'Explain how an actor could evade the rule'],
    starter: 'rule LoaderDownloader {\n    strings:\n        $a = "virtualalloc" nocase\n        $b = "payload.bin" nocase\n    condition:\n        all of them\n}',
    findingsPrompt: 'Matched file, indicator URL, and one evasion plus one hardening idea?',
  },
  {
    id: 'dfir-persistence', title: 'DFIR: Persistence & Execution Artifacts', course: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering',
    level: 'Level 3', tool: 'dfir', toolLabel: 'DFIR artifact lab (simulated VM)', datasetId: 'dfir', minutes: 50,
    brief: 'Triage the artifact collection in the VM: /cases/artifacts holds persistence and browser evidence. Prove execution and persistence, and separate the legitimate scheduled task.',
    objectives: ['Read RunKey, Prefetch and ShimCache evidence', 'Prove a file ran, not just existed', 'Call out the benign artifact explicitly'],
    starter: 'ls /cases/artifacts\ncat /cases/artifacts/persistence.txt\ngrep -i rundll32 /cases/artifacts/persistence.txt',
    findingsPrompt: 'Persistence mechanism, executed file, timestamps, and which artifact is benign and why?',
  },
  {
    id: 'dfir-timeline', title: 'DFIR: Build the Intrusion Timeline', course: 'SOC Analyst Level 2 — Investigation & Response',
    level: 'Level 2', tool: 'dfir', toolLabel: 'DFIR artifact lab (simulated VM)', datasetId: 'dfir', minutes: 50,
    brief: 'Reconstruct the morning: browser download, document open, shell, download, persistence. Use the VM files and hash the IOC list for your report.',
    objectives: ['Order download → execution → persistence', 'Use sha256sum on evidence you cite', 'Write a timeline another analyst can follow'],
    starter: 'cat /cases/artifacts/browser.txt\ncat /cases/process-tree.txt\nsha256sum /cases/iocs.txt',
    findingsPrompt: 'Give the timeline with times, the initial access vector, and the IOCs you would block.',
  },
  {
    id: "spl-email-campaign", title: "Splunk SPL: Phishing Campaign Scope", course: "SOC Analyst Level 1 — Foundations",
    level: "Level 1", tool: "spl", toolLabel: "Splunk SPL (simulated)", datasetId: "email", minutes: 30,
    brief: "A payroll lure reached several inboxes. In index=email, isolate the lookalike sender domain, count recipients, and separate delivered, clicked and reported outcomes.",
    objectives: ["Filter on sender_domain", "Aggregate outcomes with stats", "Scope who clicked vs who reported"],
    starter: "index=email sender_domain=payroll-verify.example | stats count by action | sort -count",
    findingsPrompt: "Which domain, how many recipients, who clicked, and what do you do for the clickers first?",
  },
  {
    id: "terminal-email-headers", title: "Terminal: Email Header Authentication", course: "SOC Analyst Level 1 — Foundations",
    level: "Level 1", tool: "terminal", toolLabel: "Lab VM terminal", datasetId: "email", minutes: 25,
    brief: "The reported phish is saved in the VM. Read /cases/email-headers.txt and decide which authentication checks failed and why the message still landed.",
    objectives: ["Read raw headers in the terminal", "Separate SPF, DKIM and DMARC results", "Explain alignment in plain words"],
    starter: "cat /cases/email-headers.txt\ngrep -i dmarc /cases/email-headers.txt\ngrep -i authentication-results /cases/email-headers.txt",
    findingsPrompt: "Which checks failed, what domain was spoofed/lookalike, and why did it deliver?",
  },
  {
    id: "spl-auth-success", title: "Splunk SPL: Success After Spray", course: "SOC Analyst Level 1 — Foundations",
    level: "Level 1", tool: "spl", toolLabel: "Splunk SPL (simulated)", datasetId: "auth", minutes: 25,
    brief: "Failures are noise until one succeeds. In index=auth, find successful logons from the external spray source and prove the account was compromised.",
    objectives: ["Filter action and source together", "Use logon_type as context", "State compromise clearly"],
    starter: "index=auth action=success src_ip=203.0.113.77",
    findingsPrompt: "Which account succeeded, from where, at what logon type, and your first action?",
  },
  {
    id: "kql-signin-failures", title: "KQL: Sign-in Failure Patterns", course: "Cloud & Identity Security Operations",
    level: "Specialist", tool: "kql", toolLabel: "KQL / Sentinel (simulated)", datasetId: "signin", minutes: 30,
    brief: "Sentinel sign-ins include failures most analysts ignore. Summarize failed SigninLogs by user and decide whether this is spraying, MFA fatigue, or user error.",
    objectives: ["Filter ResultType != 0", "Summarize count() by user", "Interpret failure codes"],
    starter: "SigninLogs | where ResultType != 0 | summarize count() by UserPrincipalName | sort by count_ desc",
    findingsPrompt: "Who failed most, what does ResultType 50126 mean, and is this an attack?",
  },
  {
    id: "pcap-tls-sni", title: "Wireshark/tshark: TLS SNI Baseline", course: "Networking Mastery for SOC Analysts",
    level: "Specialist", tool: "pcap", toolLabel: "tshark display filter (simulated capture)", datasetId: "packets", minutes: 25,
    brief: "Encrypted traffic still leaks names. Filter the capture to TLS handshakes with a server name and establish the benign baseline before hunting anomalies.",
    objectives: ["Filter tls.handshake.extensions_server_name", "Separate SNI from DNS names", "Build a baseline"],
    starter: "tls.handshake.extensions_server_name == \"docs.example.org\"",
    findingsPrompt: "Which SNI appears, from which host, and why is SNI useful when payloads are encrypted?",
  },
  {
    id: "terminal-ioc-pack", title: "Terminal: IOC Pack and Hashing", course: "SOC Analyst Level 1 — Foundations",
    level: "Level 1", tool: "terminal", toolLabel: "Lab VM terminal", datasetId: "auth", minutes: 20,
    brief: "Handover needs an IOC pack another analyst can verify. Inspect /cases/iocs.txt, count it, and hash it so the pack can be checked later.",
    objectives: ["List and count IOCs", "Hash evidence with sha256sum", "Explain why hashing a pack matters"],
    starter: "cat /cases/iocs.txt\nwc -l /cases/iocs.txt\nsha256sum /cases/iocs.txt",
    findingsPrompt: "List the IOCs, the count, and why the hash belongs in the handover.",
  },
  {
    id: "spl-vuln-kev", title: "Splunk SPL: KEV-First Vulnerability Queue", course: "SOC Analyst Level 2 — Investigation & Response",
    level: "Level 2", tool: "spl", toolLabel: "Splunk SPL (simulated)", datasetId: "vuln", minutes: 35,
    brief: "CVSS alone misranks the queue. In index=vuln, isolate known-exploited (kev=yes) findings and order the patch queue by exposure and criticality.",
    objectives: ["Filter kev=yes", "Weigh EPSS, exposure and asset criticality", "Defend a patch order"],
    starter: "index=vuln kev=yes | sort -cvss",
    findingsPrompt: "Which host/CVE patches first and why — KEV, EPSS, exposure or CVSS?",
  },
  {
    id: "kql-mailbox-rule", title: "KQL: Mailbox Forwarding Rule (BEC)", course: "Cloud & Identity Security Operations",
    level: "Specialist", tool: "kql", toolLabel: "KQL / Sentinel (simulated)", datasetId: "mailbox", minutes: 35,
    brief: "After the identity compromise, mail may be silently copied out. Query OfficeActivity for inbox-rule creation and identify the external forwarding target.",
    objectives: ["Filter Operation contains InboxRule", "Read forwarding parameters", "Contain the mailbox"],
    starter: "OfficeActivity | where Operation contains \"InboxRule\" | project TimeGenerated, UserId, Operation, ClientIP",
    findingsPrompt: "Who created the rule, where does mail go, and what do you remove/revoke first?",
  },
  {
    id: "spl-flow-beacon", title: "Splunk SPL: Beaconing in Flow Data", course: "Networking Mastery for SOC Analysts",
    level: "Specialist", tool: "spl", toolLabel: "Splunk SPL (simulated)", datasetId: "flow", minutes: 35,
    brief: "Flow records hide C2 in plain sight: small, regular, one destination. In index=flow, isolate the repeating small flows to the external collector.",
    objectives: ["Filter by destination and size", "Use duration/packet regularity", "Separate beacon from browsing"],
    starter: "index=flow dst_ip=198.51.100.77 | stats count by src_ip",
    findingsPrompt: "Which host beacons, how regular/small are the flows, and why is that C2-shaped?",
  },
  {
    id: "spl-flow-exfil", title: "Splunk SPL: Flow Exfiltration Volume", course: "Networking Mastery for SOC Analysts",
    level: "Specialist", tool: "spl", toolLabel: "Splunk SPL (simulated)", datasetId: "flow", minutes: 30,
    brief: "Quantify egress like an incident report needs: in index=flow find the large outbound transfers and estimate total volume per destination.",
    objectives: ["Numeric bytes_out filter", "Aggregate by destination", "Estimate volume honestly"],
    starter: "index=flow bytes_out>1000000 | stats count by dst_ip | sort -count",
    findingsPrompt: "Which destination took the bulk, roughly how much, and what else must you check?",
  },
  {
    id: "sigma-rundll-temp", title: "Sigma: Rundll32 from Temp", course: "Detection Engineering & Threat Content",
    level: "Specialist", tool: "sigma", toolLabel: "Sigma rule (simulated matching)", datasetId: "process", minutes: 40,
    brief: "Persistence often runs a DLL from a user-writable path. Write Sigma for rundll32 loading from Temp/AppData and prove benign rundll32 is absent here.",
    objectives: ["Match Image + CommandLine path", "Use |contains on Temp", "State FP sources"],
    starter: "title: Rundll32 Loading DLL From Temp\nlogsource:\n    product: windows\n    category: process_creation\ndetection:\n    selection:\n        Image|endswith: '\\rundll32.exe'\n        CommandLine|contains: 'Temp'\n    condition: selection\nlevel: high",
    findingsPrompt: "Matched event, why Temp matters, and one legitimate rundll32 pattern to allowlist carefully?",
  },
  {
    id: "sigma-office-shell", title: "Sigma: Office Spawns Shell", course: "Detection Engineering & Threat Content",
    level: "Specialist", tool: "sigma", toolLabel: "Sigma rule (simulated matching)", datasetId: "process", minutes: 40,
    brief: "The classic macro chain: Office parent, shell child. Write Sigma keyed on ParentImage so admin PowerShell from Explorer stays quiet.",
    objectives: ["Use ParentImage selection", "Combine parent + child", "Prove precision"],
    starter: "title: Office Application Spawns PowerShell\nlogsource:\n    product: windows\n    category: process_creation\ndetection:\n    selection:\n        ParentImage|contains: 'WINWORD'\n        Image|endswith: '\\powershell.exe'\n    condition: selection\nlevel: high",
    findingsPrompt: "Which chain matched, why parent-keying is precise, and where macros still evade it?",
  },
  {
    id: "yara-ps1-downloader", title: "YARA: PowerShell Downloader", course: "Detection Engineering & Threat Content",
    level: "Specialist", tool: "yara", toolLabel: "YARA rule (simulated matching)", datasetId: "files", minutes: 35,
    brief: "A recovered script downloads and executes in memory. Write YARA for the download-cradle pattern without matching the benign updater text alone.",
    objectives: ["Combine download + execute strings", "Use nocase deliberately", "Discuss cradle variants"],
    starter: "rule PsDownloader {\n    strings:\n        $a = \"DownloadString\" nocase\n        $b = \"Invoke-Expression\" nocase\n    condition:\n        all of them\n}",
    findingsPrompt: "Matched file, the cradle pattern, and one variant your rule would miss?",
  },
  {
    id: "kql-certutil-hunt", title: "KQL: Certutil Fleet Hunt", course: "SOC Analyst Level 2 — Investigation & Response",
    level: "Level 2", tool: "kql", toolLabel: "KQL / Defender (simulated)", datasetId: "process", minutes: 30,
    brief: "One certutil download means hunt the fleet. Query DeviceProcessEvents for certutil with download flags and scope every host/user touched.",
    objectives: ["Filter Image + CommandLine", "Project host/user/time", "Scope before containing"],
    starter: "DeviceProcessEvents | where Image contains \"certutil\" and CommandLine contains \"urlcache\" | project TimeGenerated, Computer, Account, CommandLine",
    findingsPrompt: "Which hosts/users, what URL, and how do you prove no other host ran it?",
  },
  {
    id: "dfir-browser-download", title: "DFIR: Browser Download Provenance", course: "SOC Analyst Level 2 — Investigation & Response",
    level: "Level 2", tool: "dfir", toolLabel: "DFIR artifact lab (simulated VM)", datasetId: "dfir", minutes: 35,
    brief: "Initial access lives in the browser history. Use the VM browser artifact to prove what was downloaded, from where, and what ran next.",
    objectives: ["Read browser.txt", "Correlate download to process tree", "Separate visit from download"],
    starter: "cat /cases/artifacts/browser.txt\ngrep -i invoice /cases/artifacts/browser.txt\ncat /cases/process-tree.txt",
    findingsPrompt: "Downloaded file, source, time, and the next process — with the benign visit cleared.",
  },
  {
    id: "spl-proxy-top", title: "Splunk SPL: Proxy Top Talkers", course: "SOC Analyst Level 2 — Investigation & Response",
    level: "Level 2", tool: "spl", toolLabel: "Splunk SPL (simulated)", datasetId: "proxy", minutes: 30,
    brief: "Baseline the proxy before accusing anyone: aggregate index=proxy by user and destination, then explain why the top talker is or is not exfiltration.",
    objectives: ["Stats by user/destination", "Compare GET baseline vs POST bulk", "Avoid volume-only verdicts"],
    starter: "index=proxy | stats count by dest_host | sort -count",
    findingsPrompt: "Top destination/user, and what extra field turns volume into an exfil call?",
  },
  {
    id: "kql-cloud-role", title: "KQL: Cloud Role Assignment Abuse", course: "Cloud & Identity Security Operations",
    level: "Specialist", tool: "kql", toolLabel: "KQL / Sentinel (simulated)", datasetId: "cloud", minutes: 40,
    brief: "Control-plane abuse grants persistence. Query AzureActivity for role assignments and identify who granted what to whom, from which IP.",
    objectives: ["Filter OperationName", "Read caller vs target", "Contain identity + assignment"],
    starter: "AzureActivity | where OperationName contains \"roleAssignments\" | project TimeGenerated, Caller, OperationName, IpAddress, Status",
    findingsPrompt: "Who granted the role, to whom, from where, and your containment order?",
  },
  {
    id: "kql-cloud-nsg", title: "KQL: NSG Opened to the Internet", course: "Cloud & Identity Security Operations",
    level: "Specialist", tool: "kql", toolLabel: "KQL / Sentinel (simulated)", datasetId: "cloud", minutes: 35,
    brief: "A network security group change exposed RDP. Query AzureActivity for NSG writes and assess blast radius before the scanners find it.",
    objectives: ["Filter NSG operation", "Identify port/source exposure", "Prioritise closure vs forensics"],
    starter: "AzureActivity | where OperationName contains \"networkSecurityGroups\" | project TimeGenerated, Caller, OperationName, ResourceGroup, IpAddress",
    findingsPrompt: "What was opened, by whom, and what do you close/check first?",
  },
  {
    id: "kql-identity-risk", title: "KQL: Identity Risk Events", course: "Cloud & Identity Security Operations",
    level: "Specialist", tool: "kql", toolLabel: "KQL / Sentinel (simulated)", datasetId: "identity", minutes: 35,
    brief: "Risk detections are leads, not verdicts. Query IdentityRiskEvents for high-risk events and decide which user needs immediate session revocation.",
    objectives: ["Filter RiskLevel high", "Read risk event types", "Act proportionately"],
    starter: "IdentityRiskEvents | where RiskLevel == \"high\" | project TimeGenerated, UserPrincipalName, RiskEventType, IpAddress, Country",
    findingsPrompt: "Which user/event, and why revoke now vs monitor?",
  },
  {
    id: "terminal-cloud-audit", title: "Terminal: Cloud Audit Trail", course: "Cloud & Identity Security Operations",
    level: "Specialist", tool: "terminal", toolLabel: "Lab VM terminal", datasetId: "cloud", minutes: 35,
    brief: "The cloud audit extract is in the VM. Read /cases/cloud-audit.txt and reconstruct the control-plane sequence in order.",
    objectives: ["Read audit extract", "Order operations by time", "Spot defence-evasion step"],
    starter: "cat /cases/cloud-audit.txt\ngrep -i roleassignments /cases/cloud-audit.txt\ngrep -i diagnostic /cases/cloud-audit.txt",
    findingsPrompt: "Sequence the actions, name the defence-evasion step, and the actor/IP.",
  },
  {
    id: "dfir-usb-lnk", title: "DFIR: USB and LNK Artefacts", course: "SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering",
    level: "Level 3", tool: "dfir", toolLabel: "DFIR artifact lab (simulated VM)", datasetId: "dfir", minutes: 40,
    brief: "Removable media and shortcuts tell a side story. Read /cases/artifacts/usb-lnk.txt and decide whether USB is in scope for this intrusion.",
    objectives: ["Read USB/LNK evidence", "Date artefacts against intrusion", "Rule in/out with reasons"],
    starter: "cat /cases/artifacts/usb-lnk.txt\ngrep -i usb /cases/artifacts/usb-lnk.txt\ngrep -i lnk /cases/artifacts/usb-lnk.txt",
    findingsPrompt: "Is USB part of this intrusion? Cite dates/users and the LNK target.",
  },
  {
    id: "yara-mz-loader", title: "YARA: MZ + Behaviour Strings", course: "SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering",
    level: "Level 3", tool: "yara", toolLabel: "YARA rule (simulated matching)", datasetId: "files", minutes: 40,
    brief: "Harden the loader rule: require the MZ header hex plus a behaviour string so renamed copies still match and text files do not.",
    objectives: ["Use hex string { 4D 5A }", "Combine header + behaviour", "Explain rename resistance"],
    starter: "rule MzLoader {\n    strings:\n        $mz = { 4D 5A }\n        $a = \"virtualalloc\" nocase\n    condition:\n        all of them\n}",
    findingsPrompt: "Matched file(s), why header+behaviour beats filename, and a false-positive risk?",
  },
  {
    id: "spl-cti-confidence", title: "Splunk SPL: CTI Confidence Triage", course: "Cyber Threat Intelligence Analyst",
    level: "Specialist", tool: "spl", toolLabel: "Splunk SPL (simulated)", datasetId: "cti", minutes: 30,
    brief: "Feeds drown SOCs in low-confidence indicators. In index=cti, isolate high-confidence fresh indicators worth blocking today.",
    objectives: ["Filter confidence + expiry", "Separate block vs hunt indicators", "Respect TLP"],
    starter: "index=cti confidence>=80 | sort -confidence",
    findingsPrompt: "Which indicators block today, which only hunt, and why confidence+freshness?",
  },
  {
    id: "spl-cti-expiry", title: "Splunk SPL: Indicator Decay and Expiry", course: "Cyber Threat Intelligence Analyst",
    level: "Specialist", tool: "spl", toolLabel: "Splunk SPL (simulated)", datasetId: "cti", minutes: 30,
    brief: "Yesterday’s IP is today’s innocent tenant. Find indicators past expiry in index=cti and design the decay policy per type.",
    objectives: ["Filter expires_days<0", "Decay by indicator type", "Keep history, drop enforcement"],
    starter: "index=cti expires_days<0 | stats count by type",
    findingsPrompt: "Which types expired, and your decay policy for IP vs domain vs hash?",
  },
  {
    id: "terminal-cti-feed", title: "Terminal: CTI Feed Quality Gate", course: "Cyber Threat Intelligence Analyst",
    level: "Specialist", tool: "terminal", toolLabel: "Lab VM terminal", datasetId: "cti", minutes: 30,
    brief: "A partner feed landed in the VM. Read /cases/cti-feed.txt and grade it before it touches a blocklist: provenance, TLP, confidence, expiry.",
    objectives: ["Read feed extract", "Grade provenance/TLP", "Decide ingest lane"],
    starter: "cat /cases/cti-feed.txt\ngrep -i tlp /cases/cti-feed.txt\ngrep -i confidence /cases/cti-feed.txt",
    findingsPrompt: "Ingest, hunt-only, or reject — with provenance/TLP/confidence reasons.",
  },
  {
    id: "pcap-dns-resolver", title: "Wireshark/tshark: Rogue DNS Resolver", course: "Networking Mastery for SOC Analysts",
    level: "Specialist", tool: "pcap", toolLabel: "tshark display filter (simulated capture)", datasetId: "packets", minutes: 30,
    brief: "Hosts should ask the internal resolver, not the internet. Filter DNS traffic and identify queries bypassing 10.20.0.53.",
    objectives: ["Filter udp.port 53", "Compare ip.dst resolver", "Explain egress DNS policy"],
    starter: "udp.port == 53 && ip.dst == 198.51.100.53",
    findingsPrompt: "Which host bypasses the resolver, to where, and the control that stops it?",
  },
  {
    id: "pcap-large-frames", title: "Wireshark/tshark: Oversized Frames", course: "Networking Mastery for SOC Analysts",
    level: "Specialist", tool: "pcap", toolLabel: "tshark display filter (simulated capture)", datasetId: "packets", minutes: 25,
    brief: "Bulk transfer hides in frame size. Filter frames over 1400 bytes and separate HTTP exfiltration from DNS tunnelling by protocol.",
    objectives: ["Use frame.len threshold", "Read _ws_col_Protocol", "Correlate channels"],
    starter: "frame.len > 1400",
    findingsPrompt: "Which protocols/hosts carry oversized frames, and are they one intrusion?",
  },
  {
    id: "spl-detection-tuning", title: "Splunk SPL: Detection Threshold Tuning", course: "Detection Engineering & Threat Content",
    level: "Specialist", tool: "spl", toolLabel: "Splunk SPL (simulated)", datasetId: "proxy", minutes: 40,
    brief: "Tune like an engineer: use proxy stats to set a POST-volume threshold that catches exfiltration and spares normal browsing, with numbers.",
    objectives: ["Aggregate before thresholding", "Quantify benign vs malicious", "Write the tuning rationale"],
    starter: "index=proxy method=POST | stats count by user | sort -count",
    findingsPrompt: "Your threshold, the benign/malicious numbers behind it, and review cadence?",
  },
  {
    id: "kql-process-baseline", title: "KQL: Process Baseline Distinct", course: "Detection Engineering & Threat Content",
    level: "Specialist", tool: "kql", toolLabel: "KQL / Defender (simulated)", datasetId: "process", minutes: 35,
    brief: "Detection starts with knowing normal. List distinct process images in DeviceProcessEvents and pick which deserve parent-aware rules.",
    objectives: ["Use distinct", "Read the normal set", "Prioritise LOLBins"],
    starter: "DeviceProcessEvents | distinct Image",
    findingsPrompt: "Normal image set, which LOLBins get rules first, and why parent context?",
  },
  {
    id: "sigma-ps-filter", title: "Sigma: Selection With Benign Filter", course: "Detection Engineering & Threat Content",
    level: "Specialist", tool: "sigma", toolLabel: "Sigma rule (simulated matching)", datasetId: "process", minutes: 45,
    brief: "Precision pattern: select PowerShell, filter the signed build script path. Write selection + filter + condition and prove both sides.",
    objectives: ["Structure selection/filter", "Use condition selection and not filter", "Test true/false positives"],
    starter: "title: PowerShell Outside Build Automation\nlogsource:\n    product: windows\n    category: process_creation\ndetection:\n    selection:\n        Image|endswith: '\\powershell.exe'\n    filter:\n        CommandLine|contains: 'build.ps1'\n    condition: selection and not filter\nlevel: medium",
    findingsPrompt: "What matched, what the filter spared, and how an actor abuses a broad filter?",
  },
  ...ENTERPRISE_LABS,
]

export const labById = (id: string) => ACADEMY_LABS.find((l) => l.id === id)

// ------------------------------------------------------------------
// Capstones — one practical, multi-stage report-graded capstone per course
// ------------------------------------------------------------------

export interface RubricCriterion {
  id: string
  label: string
  weight: number
  guidance: string
}

export interface CapstoneStage {
  id: string
  title: string
  focus: string
}

export interface AcademyCapstone {
  id: string
  title: string
  course: string
  /** course code this capstone gates for certification */
  trackCode: string
  level: LabLevel
  hours: number
  /** timed practical window for the certification-gate attempt */
  timedMinutes: number
  /** passing the timed, Guide-OFF attempt satisfies the course capstone gate */
  certGate: true
  brief: string
  evidence: string[]
  deliverable: string[]
  /** structured multi-stage investigation roadmap */
  stages?: CapstoneStage[]
  rubric: RubricCriterion[]
  passMark: number
}

const rubric = (rows: Array<[string, string, number, string]>): RubricCriterion[] =>
  rows.map(([id, label, weight, guidance]) => ({ id, label, weight, guidance }))

export const ACADEMY_CAPSTONES: AcademyCapstone[] = [
  {
    id: 'capstone-l1-shift', title: 'Capstone: First Shift Triage', course: 'SOC Analyst Level 1 — Foundations',
    level: 'Level 1', hours: 3,
    trackCode: 'SOC-101', timedMinutes: 90, certGate: true,
    brief: 'Work a simulated shift: a password spray against svc.backup from 203.0.113.77 (one success), a finance user who opened invoice.docm, and normal morning logons. Triage, classify, escalate what matters, and write the handover.',
    evidence: ['Authentication events dataset', 'Lab VM /cases/auth.log and notes.txt', 'Process tree file'],
    deliverable: ['Executive summary', 'Timeline', 'Evidence per alert with true/false positive call', 'Escalation decision', 'Handover notes'],
    rubric: rubric([
      ['summary', 'Clear summary and severity call', 15, 'One paragraph a shift lead can act on.'],
      ['evidence', 'Evidence cited for every claim', 25, 'Accounts, IPs, hosts, counts, timestamps.'],
      ['classification', 'Correct true/false positive classification', 25, 'Spray and document chain are real; morning logons are noise.'],
      ['escalation', 'Sound escalation and containment', 20, 'Disable/reset, isolate, block — proportionate to Level 1 authority.'],
      ['handover', 'Usable handover', 15, 'Open questions and next checks named.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-l2-intrusion', title: 'Capstone: Finance Workstation Intrusion', course: 'SOC Analyst Level 2 — Investigation & Response',
    level: 'Level 2', hours: 5,
    trackCode: 'SOC-201', timedMinutes: 120, certGate: true,
    brief: 'Own the WS-FIN-014 intrusion end to end: invoice.docm → encoded PowerShell → rundll32 persistence → certutil download → proxy POST exfiltration. Scope it, contain it, and report it.',
    evidence: ['Process creation dataset', 'Proxy dataset', 'DFIR artifact collection', 'Packet capture summary'],
    deliverable: ['Executive summary', 'Kill-chain timeline', 'Scope: hosts, users, data', 'Containment and eradication plan', 'Detection gaps and fixes'],
    rubric: rubric([
      ['timeline', 'Complete, ordered kill-chain timeline', 25, 'Download, execution, persistence, C2/download, exfiltration.'],
      ['scope', 'Scope proven, not assumed', 20, 'Who/what else was touched, with searches named.'],
      ['containment', 'Containment and eradication', 20, 'Isolate, kill persistence, reset credentials, block IOCs.'],
      ['impact', 'Data impact assessed', 15, 'Proxy volume and destination addressed honestly.'],
      ['detection', 'Detection improvements', 20, 'Concrete rules/queries, not "monitor more".'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-l3-hunt', title: 'Capstone: Hunt and Detection Package', course: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering',
    level: 'Level 3', hours: 6,
    trackCode: 'SOC-301', timedMinutes: 150, certGate: true,
    brief: 'Hypothesis-led hunt for LOLBin downloads and DNS tunnelling across the simulated estate. Deliver the hunt, the forensic proof, and production-ready Sigma/YARA content with tuning notes.',
    evidence: ['Process, packet, file and artifact datasets', 'Your Sigma and YARA lab rules'],
    deliverable: ['Hypothesis and data sources', 'Hunt queries and results', 'Forensic findings', 'Detection package with false-positive analysis', 'Residual risk'],
    rubric: rubric([
      ['hypothesis', 'Testable hypothesis and coverage', 15, 'What would prove or refute it, where you looked.'],
      ['hunt', 'Hunt execution and pivots', 25, 'Queries shown, pivots followed, negatives reported.'],
      ['forensics', 'Forensic proof of execution/persistence', 20, 'Artifacts cited correctly.'],
      ['detection', 'Detection quality and tuning', 25, 'Rules match evil, spare benign, tuning explained.'],
      ['risk', 'Residual risk and next hunt', 15, 'Honest limits.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-networking', title: 'Capstone: Egress Investigation', course: 'Networking Mastery for SOC Analysts',
    level: 'Specialist', hours: 4,
    trackCode: 'NET-401', timedMinutes: 120, certGate: true,
    brief: 'Two egress channels from 10.20.4.31: DNS tunnelling to tunnel.example.net and cleartext HTTP POSTs to 198.51.100.77. Prove both from the capture and design the network controls.',
    evidence: ['Packet capture summary', 'Proxy dataset'],
    deliverable: ['Capture analysis with filters used', 'Channel comparison', 'Volume estimate', 'Blocking and monitoring design'],
    rubric: rubric([
      ['dns', 'DNS tunnelling proven from packets', 25, 'Names, sizes, resolver, query pattern.'],
      ['http', 'HTTP exfiltration proven', 25, 'Method, destination, sizes, cleartext risk.'],
      ['correlation', 'Host correlation across channels', 20, 'Same source, timing, likely same intrusion.'],
      ['controls', 'Network controls', 30, 'DNS egress policy, proxy enforcement, alerting thresholds.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-cloud-identity', title: 'Capstone: Cloud Identity Compromise', course: 'Cloud & Identity Security Operations',
    level: 'Specialist', hours: 4,
    trackCode: 'CLOUD-401', timedMinutes: 120, certGate: true,
    brief: 'm.petrova signed in from Brazil at high risk minutes after normal German activity, then touched Exchange Online. Investigate the identity compromise and design the conditional-access response.',
    evidence: ['Cloud sign-in logs', 'Authentication events dataset'],
    deliverable: ['Identity timeline', 'Compromise assessment', 'Immediate containment', 'Conditional access and MFA policy design', 'Hunt for related abuse'],
    rubric: rubric([
      ['timeline', 'Identity timeline', 20, 'Normal vs anomalous sign-ins separated.'],
      ['assessment', 'Compromise assessment', 25, 'Impossible travel, risk level, app access weighed.'],
      ['containment', 'Containment', 25, 'Revoke sessions, reset, re-register MFA, check rules/forwarding.'],
      ['policy', 'Preventive policy design', 30, 'Risk-based CA, compliant device, legacy auth blocked.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-detection', title: 'Capstone: Detection-as-Code Rule Pack', course: 'Detection Engineering & Threat Content',
    level: 'Specialist', hours: 5,
    trackCode: 'DET-401', timedMinutes: 150, certGate: true,
    brief: 'Ship a small rule pack for this intrusion pattern: encoded PowerShell, certutil download, Office-spawns-shell, DNS tunnelling. Each rule needs tests against the simulated datasets and a tuning plan.',
    evidence: ['Process and packet datasets', 'Sigma/YARA labs'],
    deliverable: ['Rule pack (Sigma/YARA/SPL/KQL)', 'Test evidence: true and false positives', 'Severity and triage guidance per rule', 'Tuning and lifecycle plan'],
    rubric: rubric([
      ['coverage', 'Coverage of the intrusion pattern', 25, 'At least three stages detected.'],
      ['precision', 'Precision proven by tests', 30, 'Benign build script and normal DNS spared, shown.'],
      ['triage', 'Analyst triage guidance', 20, 'What Level 1 does in the first ten minutes.'],
      ['lifecycle', 'Tuning and lifecycle', 25, 'Ownership, review cadence, drift checks.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-cti', title: 'Capstone: Threat Actor Profile', course: 'Cyber Threat Intelligence Analyst',
    level: 'Specialist', hours: 4,
    trackCode: 'CTI-401', timedMinutes: 120, certGate: true,
    brief: 'Profile the actor behind the simulated intrusion from observed TTPs only: invoice lure, encoded PowerShell, rundll32 persistence, certutil download, DNS tunnelling, proxy exfiltration. Separate observation from inference.',
    evidence: ['All lab datasets', 'IOC list in the lab VM'],
    deliverable: ['Executive summary', 'Observed TTPs mapped to ATT&CK', 'Indicators with confidence and expiry', 'Inference vs observation', 'Collection requirements'],
    rubric: rubric([
      ['ttps', 'TTPs mapped accurately', 30, 'Techniques named from evidence, not guessed.'],
      ['indicators', 'Indicators handled professionally', 25, 'Confidence, expiry, blocking value.'],
      ['inference', 'Observation vs inference separated', 25, 'No attribution beyond the evidence.'],
      ['collection', 'Collection requirements', 20, 'What to collect next and why.'],
    ]),
    passMark: 70,
  },
]

const CAPSTONE_STAGE_MAP: Record<string, CapstoneStage[]> = {
  'capstone-l1-shift': [
    { id: 's1', title: 'Stage 1: Queue Triage & Noise Separation', focus: 'Review auth.log, EVTX 4624/4625 logon types, and separate morning noise from spray failures.' },
    { id: 's2', title: 'Stage 2: Document & Endpoint Proof', focus: 'Pivot into process tree, browser history, and phishing .eml headers without clicking links.' },
    { id: 's3', title: 'Stage 3: Proportionate L1 Containment', focus: 'Document reset/isolate/block requests within L1 authority and prepare L2 escalation packet.' },
    { id: 's4', title: 'Stage 4: Shift Handover & Open Questions', focus: 'Write shift-ready timeline, FP/TP calls, and concrete next checks for incoming shift.' },
  ],
  'capstone-l2-intrusion': [
    { id: 's1', title: 'Stage 1: Initial Access & Process Chain', focus: 'Verify invoice.docm delivery, WINWORD -> PowerShell -> rundll32 -> certutil lineage.' },
    { id: 's2', title: 'Stage 2: Persistence, Memory & AD Pivot', focus: 'Correlate EVTX 4698, Volatility3 malfind/cmdline, and any Kerberos/ADCS exposure.' },
    { id: 's3', title: 'Stage 3: Egress Impact & Eradication Plan', focus: 'Quantify proxy POST exfiltration and order isolation, persistence removal, and rotation.' },
    { id: 's4', title: 'Stage 4: Detection Improvements & Report', focus: 'Deliver concrete SPL/KQL/Sigma detection fixes with expected false-positive notes.' },
  ],
  'capstone-l3-hunt': [
    { id: 's1', title: 'Stage 1: Testable Hypothesis & Telemetry Check', focus: 'Define falsifiable hypothesis and verify connector/EVTX coverage before hunting.' },
    { id: 's2', title: 'Stage 2: Multi-Plane Hunt & Negative Results', focus: 'Pivot across EVTX 4104/1102, Sysmon 10, Volatility3 malfind, AD 4662, and PCAP.' },
    { id: 's3', title: 'Stage 3: Production Sigma & YARA Pack', focus: 'Validate PE/wildcard YARA and tuned Sigma rules against both malicious and benign noise.' },
    { id: 's4', title: 'Stage 4: Residual Risk & Next Hunt', focus: 'Document visibility gaps, blind spots, and follow-on hunt recommendations honestly.' },
  ],
  'capstone-networking': [
    { id: 's1', title: 'Stage 1: DNS TXT Tunnel Proof', focus: 'Isolate oversized DNS TXT queries and hex-encoded subdomains to tunnel.example.net.' },
    { id: 's2', title: 'Stage 2: Cleartext HTTP & TLS JA4 Pivot', focus: 'Correlate curl HTTP POSTs and JA4/SNI fingerprints against 198.51.100.77.' },
    { id: 's3', title: 'Stage 3: Host Socket Correlation', focus: 'Tie network flows to endpoint Sysmon EventID 3 and memory netscan PID.' },
    { id: 's4', title: 'Stage 4: Egress Controls & Monitoring Design', focus: 'Specify DNS egress policy, proxy enforcement, JA4 hunting, and alert thresholds.' },
  ],
  'capstone-cloud-identity': [
    { id: 's1', title: 'Stage 1: Sign-in & Impossible Travel Timeline', focus: 'Separate routine home sign-ins from high-risk foreign access and MFA anomalies.' },
    { id: 's2', title: 'Stage 2: Hybrid AD/Cloud & Telemetry Audit', focus: 'Check GPO 5136, Entra Connect sync risk, and Sentinel connector lag/blind spots.' },
    { id: 's3', title: 'Stage 3: Immediate Identity Containment', focus: 'Revoke sessions, reset creds, re-register phishing-resistant MFA, audit inbox rules.' },
    { id: 's4', title: 'Stage 4: Conditional Access & Prevention', focus: 'Design risk-based CA, compliant-device enforcement, and legacy auth blocking.' },
  ],
  'capstone-detection': [
    { id: 's1', title: 'Stage 1: Threat Coverage Matrix', focus: 'Map encoded PowerShell, certutil, ADCS ESC1, log clearing, and DNS tunnelling.' },
    { id: 's2', title: 'Stage 2: Rule Authoring & CI Fixture Tests', focus: 'Build Sigma/YARA/SPL/KQL rules and transpile Sigma to target SIEM dialects.' },
    { id: 's3', title: 'Stage 3: False-Positive Tuning & Pipeline Gates', focus: 'Prove benign build scripts and normal DNS pass cleanly with zero regressions.' },
    { id: 's4', title: 'Stage 4: Triage Playbook & Lifecycle Plan', focus: 'Document L1 first-10-minutes steps, owners, drift checks, and review cadence.' },
  ],
  'capstone-cti': [
    { id: 's1', title: 'Stage 1: MISP Hygiene & Warninglist Scrub', focus: 'Filter private IPs, public DNS, empty hashes, expired IOCs, and victim-data leaks.' },
    { id: 's2', title: 'Stage 2: OpenCTI STIX Graph & TTP Mapping', focus: 'Link intrusion-set, malware, and observed ATT&CK techniques; drop revoked rumors.' },
    { id: 's3', title: 'Stage 3: Diamond Model & Observation vs Inference', focus: 'Separate confirmed facts from analytical assessments with calibrated confidence.' },
    { id: 's4', title: 'Stage 4: Collection Requirements & Dissemination', focus: 'Assign TLP markings, expiry dates, and prioritized intelligence gaps to close next.' },
  ],
}

for (const c of ACADEMY_CAPSTONES) {
  c.stages = CAPSTONE_STAGE_MAP[c.id] ?? []
}

export const capstoneById = (id: string) => ACADEMY_CAPSTONES.find((c) => c.id === id)

// ------------------------------------------------------------------
// Syllabus weights, lab hours and certification mapping.
// "Aligned practice" means the skills overlap the named exam's
// published objectives; BlueTeamDeck is not the exam vendor and
// passing here does not award any external certification.
// ------------------------------------------------------------------

export interface SyllabusRow {
  course: string
  level: LabLevel
  lessonWeight: number
  labWeight: number
  capstoneWeight: number
  examWeight: number
  labHours: number
  capstoneHours: number
  certMapping: string[]
}

const labHoursFor = (course: string, packAndDrillHours: number) =>
  Math.round((ACADEMY_LABS.filter((l) => l.course === course).reduce((s, l) => s + l.minutes, 0) / 60) + packAndDrillHours)

export const SYLLABUS: SyllabusRow[] = [
  { course: 'SOC Analyst Level 1 — Foundations', level: 'Level 1', lessonWeight: 40, labWeight: 30, capstoneWeight: 10, examWeight: 20, labHours: labHoursFor('SOC Analyst Level 1 — Foundations', 5), capstoneHours: 3, certMapping: ['CompTIA Security+ (aligned practice)', 'CompTIA CySA+ foundations (aligned practice)'] },
  { course: 'SOC Analyst Level 2 — Investigation & Response', level: 'Level 2', lessonWeight: 35, labWeight: 35, capstoneWeight: 15, examWeight: 15, labHours: labHoursFor('SOC Analyst Level 2 — Investigation & Response', 6), capstoneHours: 5, certMapping: ['CompTIA CySA+ (aligned practice)', 'Microsoft SC-200 (aligned practice)'] },
  { course: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering', level: 'Level 3', lessonWeight: 30, labWeight: 35, capstoneWeight: 20, examWeight: 15, labHours: labHoursFor('SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering', 8), capstoneHours: 6, certMapping: ['GIAC GCIA/GCIH skills (aligned practice)', 'BTL2 DFIR & Threat Hunting (aligned practice)'] },
  { course: 'Networking Mastery for SOC Analysts', level: 'Specialist', lessonWeight: 35, labWeight: 40, capstoneWeight: 10, examWeight: 15, labHours: labHoursFor('Networking Mastery for SOC Analysts', 6), capstoneHours: 4, certMapping: ['CompTIA Network+ security (aligned practice)', 'GIAC GCIA skills (aligned practice)'] },
  { course: 'Cloud & Identity Security Operations', level: 'Specialist', lessonWeight: 35, labWeight: 35, capstoneWeight: 15, examWeight: 15, labHours: labHoursFor('Cloud & Identity Security Operations', 8), capstoneHours: 4, certMapping: ['Microsoft SC-200 (aligned practice)', 'Microsoft SC-300 identity (aligned practice)'] },
  { course: 'Detection Engineering & Threat Content', level: 'Specialist', lessonWeight: 30, labWeight: 40, capstoneWeight: 20, examWeight: 10, labHours: labHoursFor('Detection Engineering & Threat Content', 8), capstoneHours: 5, certMapping: ['CompTIA CySA+ detection (aligned practice)', 'Splunk Core Certified Power User skills (aligned practice)'] },
  { course: 'Cyber Threat Intelligence Analyst', level: 'Specialist', lessonWeight: 40, labWeight: 30, capstoneWeight: 20, examWeight: 10, labHours: labHoursFor('Cyber Threat Intelligence Analyst', 6), capstoneHours: 4, certMapping: ['CompTIA CySA+ threat intelligence (aligned practice)', 'GIAC GCTI skills (aligned practice)'] },
]

export const LAB_TOTALS = {
  labs: ACADEMY_LABS.length,
  capstones: ACADEMY_CAPSTONES.length,
  labMinutes: ACADEMY_LABS.reduce((s, l) => s + l.minutes, 0),
  capstoneHours: ACADEMY_CAPSTONES.reduce((s, c) => s + c.hours, 0),
  coursesWithLabs: new Set(ACADEMY_LABS.map((l) => l.course)).size,
}
