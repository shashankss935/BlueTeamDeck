// v110 — homelab bridge: maps the platform's simulated scenarios to the
// standard free self-hosted projects a trainee can build at home (the
// "one skill = one project" pedagogy — VirtualBox + free SIEM licenses).
// All wording is original; the topics are the community-standard homelab
// set (Splunk/Wazuh SIEM, honeypot, Sigma, Juice Shop, pfSense, …).
// Ethics is non-negotiable: only systems you own or have permission to test.

export interface HomeLabProject {
  id: string
  title: string
  skill: string               // the one skill this build teaches
  tier: 'L1' | 'L2' | 'L3'    // platform tier it best follows
  estHours: number            // realistic first-build estimate
  needs: string[]             // hardware/software you must gather
  steps: string[]             // build order, 4-6 concrete steps
  doneWhen: string            // observable finish criterion
  resumeLine: string          // how to phrase it on a CV
  kinds: string[]             // platform scenario kinds this practices
}

export const HOME_LAB_PROJECTS: HomeLabProject[] = [
  {
    id: 'ssh-bruteforce-dashboard',
    title: 'SSH brute-force detection dashboard',
    skill: 'Log analysis',
    tier: 'L1',
    estHours: 6,
    needs: ['VirtualBox', 'Ubuntu Server VM', 'Kali VM (attacker)', 'Splunk free license'],
    steps: [
      'Put both VMs on an isolated host-only network; on Ubuntu install openssh-server and a disposable test account with a weak password.',
      'From Kali run a Hydra dictionary attack against your own SSH service (rockyou wordlist).',
      'Install Splunk free on Ubuntu and monitor /var/log/auth.log as source type linux_secure.',
      'Build a search counting failed Password / Invalid user events grouped by source IP over time.',
      'Save it as a dashboard panel and re-run the attack to see the spike.',
    ],
    doneWhen: 'The dashboard shows a clear spike from the attacker VM\'s IP at the time of the attack.',
    resumeLine: 'Built a Splunk dashboard detecting SSH brute-force from Linux auth logs.',
    kinds: ['bruteforce', 'auth'],
  },
  {
    id: 'wazuh-home-soc',
    title: 'Home SOC lab with Wazuh',
    skill: 'Threat detection',
    tier: 'L1',
    estHours: 8,
    needs: ['VirtualBox', 'Ubuntu VM (Wazuh all-in-one)', 'Windows VM with Sysmon'],
    steps: [
      'Deploy Wazuh all-in-one on the Ubuntu VM; onboard the Windows VM as an agent.',
      'Install Sysmon with the SwiftOnSecurity config on the Windows VM.',
      'Simulate a handful of MITRE ATT&CK techniques inside the lab (PowerShell download cradle, registry run-key, pass-the-hash attempt) — on your own VMs only.',
      'Watch the alerts land in the Wazuh dashboard, then write two custom rules for a technique the defaults missed.',
    ],
    doneWhen: 'A technique that was silent before now raises your own custom alert.',
    resumeLine: 'Deployed a Wazuh SIEM with Sysmon and wrote custom MITRE-mapped detection rules.',
    kinds: ['detection', 'siem', 'endpoint'],
  },
  {
    id: 'malware-ir-pcap',
    title: 'Malware infection investigation',
    skill: 'Incident response',
    tier: 'L2',
    estHours: 7,
    needs: ['Isolated Windows VM (snapshot + no shared folders)', 'Wireshark', 'A controlled test sample (e.g. EICAR) or known test suite'],
    steps: [
      'Snapshot the VM, cut it off from your real network, start Wireshark capture.',
      'Detonate the controlled test sample and let it run for a few minutes.',
      'Stop the capture; identify DNS queries, beacon cadence and downloaded payloads.',
      'Hash every artifact, extract IOCs (domains, IPs, file names) and note persistence.',
      'Write a one-page IR report: timeline, IOCs, containment steps you would take.',
    ],
    doneWhen: 'An investigation write-up exists, with IOCs, that another analyst could follow.',
    resumeLine: 'Investigated a malware infection from packet capture and wrote the IOC report.',
    kinds: ['malware', 'ir'],
  },
  {
    id: 'vulnerable-vm-pentest',
    title: 'Pentest of a deliberately vulnerable machine',
    skill: 'Penetration testing',
    tier: 'L2',
    estHours: 8,
    needs: ['VirtualBox', 'Metasploitable 2 or a VulnHub image', 'Kali VM'],
    steps: [
      'Isolate the target VM on host-only networking — it must never reach the internet.',
      'Full nmap sweep: ports, versions, service scripts.',
      'Enumerate the weakest service, find a matching public exploit, gain the shell.',
      'Escalate where possible, capture the flag file.',
      'Write the report: findings ranked by severity, evidence, and the fix for each.',
    ],
    doneWhen: 'Root shell obtained on your own lab target and a remediation report written.',
    resumeLine: 'Executed a full-cycle pentest of a vulnerable VM and documented remediations.',
    kinds: ['pentest', 'web'],
  },
  {
    id: 'aws-hardening',
    title: 'Hardened cloud account from scratch',
    skill: 'Cloud security',
    tier: 'L2',
    estHours: 6,
    needs: ['AWS free tier account you own', 'Authenticator app for MFA', 'IAM policy matrix (ops vs read-only)'],
    steps: [
      'Enable MFA on root, lock away root credentials, create an admin IAM user for daily use.',
      'Apply least-privilege IAM policies to two role personas (ops + read-only auditor).',
      'Turn on CloudTrail (multi-region) and GuardDuty.',
      'Block public S3 access at the account level; bucket policy allows TLS only.',
      'Trigger a noisy action and confirm the audit trail catches it.',
    ],
    doneWhen: 'GuardDuty/CloudTrail show a traceable, least-privilege account with public access blocked.',
    resumeLine: 'Hardened an AWS account: MFA, least-privilege IAM, CloudTrail and S3 public-access controls.',
    kinds: ['cloud'],
  },
  {
    id: 'ti-enrichment-bot',
    title: 'Threat-intel enrichment bot',
    skill: 'Security automation',
    tier: 'L2',
    estHours: 5,
    needs: ['Python 3', 'Free VirusTotal + AbuseIPDB API keys', 'A webhook target (e.g. your own chat channel)'],
    steps: [
      'Store API keys in environment variables — never in the code.',
      'Keep a watchlist of suspicious IPs/domains in a text file, one per line.',
      'Query VirusTotal (mind the free-tier rate limit) and AbuseIPDB for each indicator; parse the malicious-vote counts and abuse-confidence score.',
      'Post a formatted alert to the webhook only for indicators above your threshold.',
      'Schedule it with cron and test with a known-benign and a known-listed indicator (e.g. a documentation-range IP) to check both paths.',
    ],
    doneWhen: 'A listed indicator produces an alert without you touching anything.',
    resumeLine: 'Wrote a Python bot enriching indicators via VirusTotal/AbuseIPDB with webhook alerting.',
    kinds: ['c2', 'malicious', 'tor', 'scanner', 'phishing'],
  },
  {
    id: 'phish-analyzer',
    title: 'Phishing email analyzer',
    skill: 'Email security',
    tier: 'L1',
    estHours: 5,
    needs: ['Python 3', 'The stdlib email module (or a parser lib)', 'A folder of .eml samples — safe test mails, never live campaigns'],
    steps: [
      'Parse the raw headers: Received chain, return-path, message-id mismatches.',
      'Check authentication results: SPF, DKIM, DMARC verdicts and alignment.',
      'Extract URLs and attachment names; score the risk signals you find.',
      'Print a phish-or-safe verdict with the evidence lines that justify it.',
      'Test against both a clean newsletter and an obvious spoof to calibrate.',
    ],
    doneWhen: 'Feeding a sample .eml prints a justified verdict with header evidence.',
    resumeLine: 'Built a Python tool analyzing email headers, auth results and links to flag phishing.',
    kinds: ['phishing', 'email'],
  },
  {
    id: 'ssh-honeypot',
    title: 'SSH honeypot',
    skill: 'Threat collection',
    tier: 'L2',
    estHours: 4,
    needs: ['Cheap VPS or spare VM', 'Cowrie (medium-interaction SSH honeypot)', 'Dedicated low-privilege user for the service', 'IP-intel feeds for the cross-check'],
    steps: [
      'Deploy Cowrie on a host you own; bind it to a dedicated low-privilege user.',
      'Harden the real SSH port (key-only, non-standard port) so the honeypot is the only thing the default port exposes.',
      'Let it collect sessions for a few days.',
      'Summarize: top source countries/ASNs, most-typed commands, credential pairs tried.',
      'Cross-check the noisiest source IP against open TI feeds and note whether they agree.',
    ],
    doneWhen: 'A week of real attacker sessions collected and summarized into a short threat note.',
    resumeLine: 'Ran an internet-facing Cowrie honeypot and analyzed real-world attacker tradecraft.',
    kinds: ['scanner', 'bruteforce'],
  },
  {
    id: 'vuln-scan-report',
    title: 'Vulnerability scan + fix report',
    skill: 'Vulnerability management',
    tier: 'L1',
    estHours: 5,
    needs: ['Greenbone/OpenVAS community edition (or Nessus Essentials)', 'Your own lab VMs as targets', 'Scan credentials for authenticated scanning', 'Report template for the fix write-up'],
    steps: [
      'Scan your lab VMs with an authenticated credentialed scan.',
      'Sort findings by CVSS and exploitability; drop the false positives with evidence.',
      'Remediate the top three (patch, config change, service removal).',
      'Re-scan and show the delta.',
      'Write the fix report in business language: what was exposed, what you did, what remains.',
    ],
    doneWhen: 'A before/after scan pair plus a remediation report a manager could read.',
    resumeLine: 'Ran authenticated vulnerability scans and drove remediation with a before/after report.',
    kinds: ['vuln'],
  },
  {
    id: 'ad-lab',
    title: 'Active Directory lab (and how it gets attacked)',
    skill: 'Identity security',
    tier: 'L2',
    estHours: 10,
    needs: ['VirtualBox', 'Windows Server eval VM (DC)', 'Windows 10/11 eval VM (client)'],
    steps: [
      'Promote the server to a domain controller; join the client to the domain.',
      'Create a few OUs, users and a service account with an SPN.',
      'Enable the audit policy and install Sysmon on the client.',
      'Read-only enumeration from the client (LDAP queries, BloodHound collector) to see what a recon step looks like in the logs.',
      'Write down which log events betray each enumeration technique.',
    ],
    doneWhen: 'A working domain plus a cheat-sheet of the log events that reveal AD reconnaissance.',
    resumeLine: 'Built a two-VM Active Directory lab and mapped the telemetry of common recon techniques.',
    kinds: ['identity', 'ad'],
  },
  {
    id: 'firewall-ids',
    title: 'Home firewall + IDS',
    skill: 'Network defense',
    tier: 'L1',
    estHours: 7,
    needs: ['pfSense VM (or an old box)', 'Suricata package', 'A second VM to generate traffic'],
    steps: [
      'Stand up pfSense between two host-only segments.',
      'Install the Suricata package in inline or IDS mode with the ET open ruleset.',
      'Write one custom rule (e.g. alert on traffic to a documentation-range IP you control).',
      'Fire that traffic at it and confirm the alert fires.',
      'Tune one noisy default rule and document why.',
    ],
    doneWhen: 'Your custom rule fires on demand and a noisy rule is tuned, not just disabled.',
    resumeLine: 'Deployed pfSense with Suricata, authored custom IDS rules and tuned false positives.',
    kinds: ['network'],
  },
  {
    id: 'password-cracking',
    title: 'Password cracking lab (on your own hashes)',
    skill: 'Credential security',
    tier: 'L1',
    estHours: 4,
    needs: ['Kali VM', 'hashcat', 'GPU or CPU-only patience', 'Hashes you created yourself'],
    steps: [
      'Create test hashes yourself (md5, sha512, a Windows NTLM from your own lab user) — never someone else\'s.',
      'Benchmark hashcat against each format.',
      'Crack with three dictionary/mask strategies and record hit rates per strategy.',
      'Measure how length and character mix change the crack time.',
      'Write the takeaway: which password policy actually buys resistance.',
    ],
    doneWhen: 'A results table showing crack time versus password policy choices.',
    resumeLine: 'Benchmarked hashcat cracking strategies and quantified password-policy resistance.',
    kinds: ['bruteforce'],
  },
  {
    id: 'webapp-hacking',
    title: 'Web app hacking (jurisdiction-safe)',
    skill: 'AppSec',
    tier: 'L2',
    estHours: 8,
    needs: ['OWASP Juice Shop (Docker)', 'Burp Suite Community', 'Docker or Node to host the app locally'],
    steps: [
      'Run Juice Shop locally — it is designed to be attacked legally.',
      'Work the OWASP Top 10 in order: injection, broken auth, XSS, IDOR, misconfig.',
      'Drive every test through Burp so you learn the proxy workflow.',
      'For each finding, write the exploit request and the code-level fix.',
      'Finish by finding at least one challenge you solved without the walkthrough.',
    ],
    doneWhen: 'Top-10 findings documented with exploit requests and fixes.',
    resumeLine: 'Completed an OWASP Top 10 assessment of Juice Shop with Burp-driven evidence.',
    kinds: ['web', 'pentest'],
  },
  {
    id: 'malware-analysis',
    title: 'Malware analysis lab',
    skill: 'Reverse engineering',
    tier: 'L3',
    estHours: 10,
    needs: ['REMnux VM (analysis tools preloaded)', 'Isolated Windows VM (snapshot)', 'Controlled test samples only'],
    steps: [
      'Static pass first: hashes, strings, imports, PE headers, resource section.',
      'Network indications: extract domains/IPs without executing anything.',
      'Dynamic pass in the snapshot VM: process, file and registry changes (Procmon), network with INetSim faked.',
      'Diff static predictions against dynamic behavior.',
      'Write the report: capabilities, persistence, IOCs, and a YARA rule for the family.',
    ],
    doneWhen: 'A family write-up with IOCs and a YARA rule that matches your sample.',
    resumeLine: 'Performed static and dynamic malware analysis and authored a detection YARA rule.',
    kinds: ['malware'],
  },
  {
    id: 'risk-assessment',
    title: 'Risk assessment for a small business',
    skill: 'GRC / risk',
    tier: 'L3',
    estHours: 6,
    needs: ['A real or fictional small-org scenario', 'Spreadsheet for the risk register', 'A control framework to score against (e.g. CIS Controls v8)'],
    steps: [
      'Inventory assets and owners; classify data sensitivity.',
      'List threats per asset and score likelihood × impact (5×5).',
      'Map existing controls and re-score the residual risk.',
      'Write the top-10 risk register with recommended treatments and owners.',
      'Present it as a one-page executive summary first, detail behind.',
    ],
    doneWhen: 'A defensible top-10 register with residual scores and treatments.',
    resumeLine: 'Produced a scored risk assessment with a top-10 register and treatment plan.',
    kinds: ['risk', 'grc'],
  },
  {
    id: 'sigma-rules',
    title: 'Detection rules with Sigma',
    skill: 'Detection engineering',
    tier: 'L3',
    estHours: 6,
    needs: ['Python 3 + sigma-cli', 'Your Splunk or Wazuh lab', 'Atomic Red Team tests'],
    steps: [
      'Install sigma-cli and the backend plugin for your SIEM.',
      'Pick three ATT&CK techniques you can safely run in your own lab.',
      'Read a few SigmaHQ rules, then author your own .yml (title, logsource, detection, level, ATT&CK tag).',
      'Run the technique (e.g. an Atomic test), convert and execute the search.',
      'Confirm it fires on the test AND stays quiet on normal activity; document both.',
    ],
    doneWhen: 'Three rules, each firing on your own test, with false-positive notes.',
    resumeLine: 'Wrote and tested Sigma rules mapped to MITRE ATT&CK and converted them for Splunk.',
    kinds: ['detection', 'siem'],
  },
  {
    id: 'evtx-triage-toolkit',
    title: 'Offline log triage with Chainsaw + DeepBlueCLI',
    skill: 'Log triage without a SIEM',
    tier: 'L1',
    estHours: 5,
    needs: ['Windows VM with Sysmon installed (any of the labs above)', 'Chainsaw (WithSecure, free)', 'DeepBlueCLI (SANS, PowerShell module)', 'SigmaHQ rule set (optional)'],
    steps: [
      'Generate log activity on the Windows VM: logons, service installs, a few PowerShell events — then export C:\\\\Windows\\\\System32\\\\winevt\\\\Logs\\\\Security.evtx and Sysmon.evtx.',
      'Install Chainsaw and run it against the exported .evtx files with the built-in Sigma rule set; note what it flags and how fast raw files are searched without any SIEM.',
      'Run DeepBlueCLI on the same logs (Security and System channels) and compare its findings — logon anomalies, account activity, patch-level warnings.',
      'Re-run one deliberate action (e.g. a failed admin logon burst) and verify both tools catch it, and compare which one gives you the clearer timeline.',
      'Write a one-page triage runbook: which tool for which question, command lines that worked, and what neither tool can see.',
    ],
    doneWhen: 'A triage runbook showing Chainsaw and DeepBlueCLI results on the same evidence, with strengths and blind spots named.',
    resumeLine: 'Triaged exported Windows event logs with Chainsaw and DeepBlueCLI and wrote the comparison runbook.',
    kinds: ['detection', 'log'],
  },
  {
    id: 'security-onion-soc',
    title: 'Build a SOC stack with Security Onion',
    skill: 'SIEM + sensor stack operations',
    tier: 'L2',
    estHours: 10,
    needs: ['A machine with 16 GB RAM (or nested virtualization headroom)', 'Security Onion 2.x ISO (free, open-source)', 'A monitoring NIC on an isolated lab network', 'Any Windows/Linux VMs as log sources'],
    steps: [
      'Install Security Onion 2.x in standalone mode; during setup choose Suricata + Zeek as network sensors.',
      'Onboard a Windows VM via Elastic agent with Sysmon, and a Linux VM via syslog — both feeding the built-in Elasticsearch/Kibana stack.',
      'Generate test traffic on the lab network (scans, benign detonations of Atomic Red Team tests) and watch Suricata/Zeek detections and dashboards populate.',
      'Use the built-in SOC case management to work one alert end to end — notes, notes, escalation — the way a real SOC does.',
      'Do one hunt: query the dashboards for a behavior no alert fired on, and document what you found by hand.',
    ],
    doneWhen: 'A working all-in-one SOC stack with alerts, dashboards, one worked case, and one documented manual hunt.',
    resumeLine: 'Deployed Security Onion (Suricata + Zeek + Elastic) and operated it as a full SOC stack in a home lab.',
    kinds: ['detection', 'siem', 'network'],
  },
]

/** Projects the lab tab surfaces by default — the four closest to the
 *  skills the platform grades (intel, SIEM, phishing, detection rules). */
export const CORE_HOME_LAB_IDS = ['ti-enrichment-bot', 'wazuh-home-soc', 'phish-analyzer', 'sigma-rules'] as const

const KIND_KEYWORDS: Array<[RegExp, string]> = [
  [/brute|auth|password|spray|credential/i, 'bruteforce'],
  [/phish|email|spoof/i, 'phishing'],
  [/malware|ransom|trojan|infostealer|macro|attachment/i, 'malware'],
  [/c2|beacon|command.?and.?control|exfil/i, 'c2'],
  [/scan|recon/i, 'scanner'],
  [/tor|anonym/i, 'tor'],
  [/cloud|aws|azure|m365|entra/i, 'cloud'],
  [/identity|ad\b|active.?directory|sso/i, 'identity'],
  [/detect|rule|sigma|engineering/i, 'detection'],
  [/web|inject|xss/i, 'web'],
  [/risk|grc|compliance/i, 'risk'],
  [/firewall|ids|network|ddos/i, 'network'],
  [/vuln|patch/i, 'vuln'],
]

/** Map a platform scenario (template key + title) to matching homelab
 *  builds. Falls back to the core set so the bridge never renders empty. */
export function projectsForScenario(key: string, title = ''): HomeLabProject[] {
  const hay = `${key} ${title}`
  const kinds = KIND_KEYWORDS.filter(([re]) => re.test(hay)).map(([, k]) => k)
  const matched = kinds
    .flatMap((k) => HOME_LAB_PROJECTS.filter((p) => p.kinds.includes(k)))
  return matched.length ? [...new Set(matched)].slice(0, 4)
    : CORE_HOME_LAB_IDS.map((id) => HOME_LAB_PROJECTS.find((p) => p.id === id)!).filter(Boolean)
}

export function coreHomeLab(): HomeLabProject[] {
  return CORE_HOME_LAB_IDS.map((id) => HOME_LAB_PROJECTS.find((p) => p.id === id)!).filter(Boolean)
}
