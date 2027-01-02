// ============================================================
// BlueTeamDeck SOC Academy — Exam-Readiness Mastery Overlay
// Client-safe, answer-free study sections appended to each
// track's designated anchor lesson (entry.lessonId) so every exam
// learning requirement tested by Microsoft SC-200 (Oct 2026
// blueprint), CompTIA CySA+ (CS0-004), CompTIA Security+ SY0-801 (V8, the
// current blueprint since 17 Nov 2026; SY0-701 remains available
// until 11 Jun 2027), BTL1/BTL2, and GIAC
// (GCIH / GCFA / GCIA / GCTI) is explicitly taught inside the
// lessons themselves — with tables, real syntax, and exam traps.
// Blueprint claims follow academy-standards.ts (SC-200 / CySA+ /
// Security+ entries verified 2026-12-31; ATT&CK baseline v20).
// Anything the register does not verify is phrased as a dated or
// verify-per-release claim, never as fact (2027-01-02 fix).
// ============================================================
import type { AcademyTrack, TrackSection } from './academy-types'

export const EXAM_READINESS_SECTIONS: Record<string, { lessonId: string; section: TrackSection }> = {
  'SOC-101': {
    lessonId: 'l1u-02',
    section: {
      h: 'Exam-Readiness Mastery: Security+ (SY0-801) & SC-200 Foundations',
      md: `Before sitting the **SOC Foundations Certification**, confirm you can answer every item in this table cold — without guessing. Blueprint note: **SY0-801 (V8)** is the current Security+ exam (General Security Concepts 16% · Threats, Vulnerabilities and Attacks 24% · Security Architecture 19% · Security Operations 27% · Security Program Management and Oversight 14%); the older **SY0-701** remains available until 11 June 2027, and the concepts below serve both.

| Concept / Exam Focus | What to Remember on Shift & Exam Day |
| --- | --- |
| **TLP 2.0 (FIRST)** | Five levels: \`RED\`, \`AMBER+STRICT\`, \`AMBER\`, \`GREEN\`, \`CLEAR\` (\`WHITE\` is retired). \`AMBER+STRICT\` = own organization only, no external clients. |
| **Windows Logon Types (4624)** | **Logon Type 2** = Interactive · **Logon Type 3** = Network (SMB/WinRM/RPC) · **Logon Type 9** = \`NewCredentials\` (\`runas /netonly\`, Pass-the-Hash clue) · **Logon Type 10** = RemoteInteractive (RDP). |
| **Service Install Channels** | **Event 7045** logs in the **System** channel by default; **Event 4697** logs in **Security** only when *Audit Security System Extension* is enabled. |
| **Email Auth Alignment** | **DMARC** passes only when \`SPF\` OR \`DKIM\` passes **and aligns** with the visible \`From:\` header domain. |
| **ClickFix & Token Theft** | \`explorer.exe → powershell.exe/mshta.exe\` after a fake CAPTCHA lure signals manual paste-and-run. Always **revoke active sessions/refresh tokens before resetting passwords**. |
| **NIST SP 800-61 Rev. 3** | CSF 2.0-aligned functions: *Govern, Identify, Protect, Detect, Respond, Recover*. Separate **OBSERVED**, **INFERRED**, and **UNKNOWN** in every ticket. |
| **AI & Public Tool OPSEC** | Never paste raw internal logs, PII, or active URLs with session tokens into public AI chatbots or unapproved free sandboxes. |

**Quick KQL check (Defender XDR):**
\`\`\`kql
DeviceProcessEvents
| where Timestamp > ago(24h)
| where FolderPath has "\\\\AppData\\\\Local\\\\Temp\\\\"
| project Timestamp, DeviceName, FileName, ProcessCommandLine, InitiatingProcessFileName
\`\`\``,
    },
  },

  'SOC-201': {
    lessonId: 'l2u-02',
    section: {
      h: 'Exam-Readiness Mastery: CySA+ V4 (CS0-004) & SC-200 Incident Response',
      md: `This section closes the exact late-2026 gaps tested on **CompTIA CySA+ V4 (CS0-004)** (*SecOps 34% · Vuln Mgmt 26% · IR 24% · Reporting 16%*) and **Microsoft SC-200 Respond (35–40%)**.

| Topic | Operational & Exam Rule |
| --- | --- |
| **Sysmon \`ProcessGuid\` vs \`PID\`** | Windows recycles numeric PIDs rapidly. Always join Sysmon Event ID 1 ↔ Event ID 3 / 10 on the unique \`ProcessGuid\`. |
| **MDE ASR Rules: Audit vs Block** | **Audit mode** only logs matching events for false-positive measurement — it does **NOT** stop execution. Only **Block mode** prevents the child process or injection. |
| **Automatic Attack Disruption** | Defender XDR correlates cross-workload signals (Endpoint, Identity, Email, Cloud Apps) to automatically contain accounts (\`DisableUser\`) and isolate hosts (\`ContainDevice\`). |
| **Microsoft Purview & Graph Logs** | Mailbox rules (\`New-InboxRule\`), SharePoint downloads, and Teams edits live in **Microsoft Purview Audit (Unified Audit Log)**, paired with **\`MicrosoftGraphActivityLogs\`** for API-level exfiltration. |
| **Risk-Based Vuln Triage (SBOM/EPSS/KEV)** | Prioritize **CISA KEV** + **high EPSS** + **internet-facing exposure** + **SBOM** component reachability ahead of isolated higher-CVSS hosts. |
| **ATT&CK v20 Defense Impairment** | Kernel/BYOVD disabling of EDR is defense-impairment behaviour under **Defense Evasion (\`TA0005\`)** / **\`T1070\`** (verify technique ids against the current ATT&CK release) (check System 7045, Security 4697, and Sysmon Event ID 6 against LOLDrivers). |
| **ELK/Kibana, Splunk & Get-WinEvent** | CDSA & BTL1/BTL2 expect fluency across **Splunk SPL**, **ELK/Kibana KQL**, and PowerShell **\`Get-WinEvent\`** + **ETW** providers for raw Windows host forensics. |
| **CySA+ V4 Obj 1.6 — AI in the SOC** | AI accelerates triage and correlation, yet introduces **hallucinations**, prompt injection, data exposure, and model poisoning. Verify every AI-generated claim against raw logs before escalating. |

**Commercial-Grade Incident Report Template (SAL2 · BTL2 · HTB CDSA):**

| Report Section | What Grader / Lead Checks |
| --- | --- |
| **Executive Summary** | 2–4 plain-English sentences: verdict, business impact, blast radius, containment status. |
| **UTC Timeline** | Strictly chronological events anchored to exact sensor/table + Event ID (no mixed time zones). |
| **Scope & Affected Entities** | Every impacted user, host, cloud role, OAuth app, IP, domain, and SHA-256 (defanged). |
| **ATT&CK v20 Mapping** | Concrete technique IDs tied to observed evidence (never guesswork). |
| **Containment & Eradication** | Session revocation order, host isolation, persistence removal, recovery verification. |
| **Blind Spots & Unknowns** | Retention limits, missing sensors (same-VLAN SPAN, unenrolled Data Access), next steps. |`,
    },
  },

  'SOC-301': {
    lessonId: 'l3u-02',
    section: {
      h: 'Exam-Readiness Mastery: SC-200 (Oct 2026 blueprint), BTL2 & CDSA Specialist Ops',
      md: `Master these exact **Microsoft SC-200 (Oct 2026 blueprint)** platform limits, **Centri BTL2** forensic/hunting workflows, and **HTB CDSA** investigation standards before sitting the **SOC Specialist Certification**.

| Capability / Limit | What SC-200, BTL2 & CDSA Expect |
| --- | --- |
| **NRT vs Scheduled Rules** | **Near-Real-Time (NRT)** rules optimize for sub-minute alerting on a single table — they **CANNOT** use \`join\`, \`union\`, \`_GetWatchlist()\`, or multi-day lookbacks. Use **Scheduled** rules for cross-table joins and watchlists. |
| **Automation Rules vs Playbooks** | **Automation Rules** handle fast, native triage inside Sentinel (assign owner, add tags, change severity, close, order). **Logic App Playbooks** call external APIs (Teams, Jira, Entra session revocation). |
| **Sentinel Data Lake, Tiers & MCP** | Keep hot **Analytics tier** for live alerts; run **Data Lake KQL jobs**, **summary rule** tables, and **Notebooks connected to Sentinel MCP Server** for long-retention retrospective hunting at lower cost. |
| **Sentinel Graph & Hunting Graphs** | Use hunting graphs and **Sentinel Graph** to trace multi-hop blast radius across identities, OAuth apps, endpoints, and cloud resources before containment. |
| **BTL2 Scale Forensics & Emulation** | Pair **Velociraptor** (fleet VQL collection), **Chainsaw** (fast EVTX + Sigma hunting), **Volatility** (memory), **YARA/yarGen**, **RITA** (beaconing), **DeTTECT**, and **CALDERA** adversary emulation. |
| **Heavy-Tailed Statistics** | Egress bytes and process counts break \`mean + 4σ\` z-scores. Use robust **median / MAD** or percentiles segmented by peer role cohort. |
| **BYOVD Blind-Window Reconstruction** | When EDR drops dark, combine **7045/4697 + Sysmon Event 6**, DC auth (**4624/4769/4662**), NetFlow, and disk artifacts (**Amcache, SRUM, USN journal**). |
| **Security Copilot & prompt injection** | Treat **Security Copilot** / agentic AI summaries as unverified hypotheses. Guard connected tools against **indirect prompt injection** and MCP tool poisoning by stripping untrusted external text from privileged actions. |`,
    },
  },

  'NET-401': {
    lessonId: 'netu-02',
    section: {
      h: 'Exam-Readiness Mastery: GCIA / WCNA Packet & Encrypted-Traffic Traps',
      md: `Keep these high-yield wire rules sharp for the **NET-401 Network Security Certification** and comparable exams (GIAC GCIA / Wireshark WCNA):

| Wire Scenario | High-Yield Diagnostic Rule |
| --- | --- |
| **Core SPAN & Same-VLAN Traffic** | Same-subnet east-west frames switch locally at Layer 2 and never cross the routed core uplink. Absence from a core SPAN is topology, not tampering. |
| **Kerberoasting on the Wire** | Bursts of Kerberos \`TGS-REQ\` requesting **\`rc4-hmac\`** (\`etype 0x17\`) service tickets paired with LDAP \`(servicePrincipalName=*)\` enumeration. **\`KDC_ERR_S_PRINCIPAL_UNKNOWN\`** signals missing-SPN conditions that often fall back to NTLM. |
| **Sampled vs Full NetFlow** | **1:100** sampled NetFlow silently drops tiny 48-byte periodic C2 beacons, breaking Coefficient-of-Variation (CoV) checks. Require **1:1** flow metadata for beacon hunting. |
| **Dual-Stack IPv6 & Happy Eyeballs** | **Happy Eyeballs (RFC 8305)** races IPv4 and IPv6 connections. Blocking only the A-record IPv4 leaves AAAA/IPv6 open. Pivot on the stable **/64 prefix** + MAC/DHCPv6 rather than randomized privacy IIDs. |
| **BPF vs Display Filters** | Kernel **BPF capture filters** (\`host 203.0.113.55\`) drop non-matching packets *before* disk write. Wireshark display filters only hide frames already captured. |
| **TLS 1.3, JA4+ & QUIC** | Ciphertext defeats HTTP payload content matches. Rely on **JA4+**, pre-encryption handshakes, SNI/host alignment, and Zeek **\`quic.log\`** (tracking connection ID migration). Always disclose **split-tunnel VPN** visibility gaps. |
| **Suricata, Snort & RITA (CDSA/BTL2)** | Match **Suricata/Snort** IDS alerts with **Zeek** protocol logs and **RITA** beacon scoring (interval regularity + jitter + long connections + session size) before blaming ciphertext. |`,
    },
  },

  'CLOUD-401': {
    lessonId: 'cloudu-02',
    section: {
      h: 'Exam-Readiness Mastery: SC-200 Cloud (Jan 2027), SC-300 & SAL2 Multi-Cloud',
      md: `Every **CLOUD-401** question (aligned to **Microsoft SC-200 Oct 2026 blueprint**, **TryHackMe SAL2**, **SC-300**, and **AWS SCS-C02**) tests whether you can name the exact cloud plane and table *before* concluding.

| Cloud / Identity Surface | Exact Log Family & High-Yield Rule |
| --- | --- |
| **Non-Human / App Identities** | Standard \`SigninLogs\` covers interactive users. Monitor **\`AADServicePrincipalSignInLogs\`** + \`AuditLogs\` (new secrets/certs/federated creds) for workload & OAuth token abuse. |
| **M365, Purview & eDiscovery** | Pivot into **Microsoft Purview Audit (Unified Audit Log)** and **eDiscovery Content search** for \`New-InboxRule\` / \`FileDownloaded\`, paired with **\`MicrosoftGraphActivityLogs\`** for bulk API reads. |
| **Defender XDR Collection & Alerts** | SC-200 (Oct 2026 blueprint) covers **custom data collection**, **email notifications in Defender XDR**, and least-privilege **Sentinel roles**. |
| **Hybrid Tier-0 Bridges** | Monitor exhaustively (not statistically): Entra Connect sync account, **\`AZUREADSSOACC\`** (Seamless SSO), and **ADFS** token-signing certificates. |
| **Conditional Access Rollout** | Always deploy new CA policies in **Report-only** mode first and run a **would-block census** covering break-glass accounts and legacy-auth dependencies before enforcing. |
| **XDR Containment Speed** | **Automatic Attack Disruption** correlates multi-workload signals across Defender XDR to halt compromised accounts and isolate devices in seconds. |
| **AWS SCP vs IAM** | An Organization **SCP explicit Deny** always overrides an account-level IAM Allow. Management events (\`PutBucketPolicy\`) never log object reads — require **S3 Data Events**. |
| **GCP Audit Planes** | **Admin Activity** is always-on (free, 400-day retention). **Data Access** is opt-in per service and priced — zero rows on an unenrolled service proves nothing. |
| **CI/CD poisoned pipeline execution** | Workflows using \`pull_request_target\` checking out an external PR head SHA execute untrusted fork code with privileged base-repo secrets and tokens. |`,
    },
  },

  'DET-401': {
    lessonId: 'detu-02',
    section: {
      h: 'Exam-Readiness Mastery: SC-200 Manage (40–45%), BTL2 & CDEA Engineering',
      md: `This checklist aligns **DET-401** directly to the heaviest domain of **Microsoft SC-200 — Manage a Security Operations Environment (40–45%)** plus **Centri BTL2 / CDEA** and **GIAC GCDA**.

| Engineering Surface | SC-200 / Production Rule |
| --- | --- |
| **AMA + DCR + WEF + Syslog/CEF** | Replace legacy MMA with **Azure Monitor Agent (AMA)** and **Data Collection Rules (DCRs)** for Windows Security Events (Event Filter Sets / custom **XPath**), **WEF**, **Syslog/CEF**, **custom log tables**, and **Azure Policy diagnostic settings**. |
| **Automation Rule vs Playbook** | **Automation Rules** run native, fast Sentinel triage (assign, tag, close, severity, trigger order). **Playbooks (Azure Logic Apps)** handle external API calls (Teams, Jira, Entra ID session revoke). |
| **NRT Rules & Ingestion Lag** | **Near-Real-Time (NRT)** rules forbid \`join\`, \`union\`, and \`_GetWatchlist()\`. On scheduled rules, account for real **ingestion lag** (3–10 min) so tight \`ago(5m)\` windows do not silently drop delayed events. |
| **Field-Population Gate & Tiers** | **>95%** ship · **70–95%** scope explicitly · **<70%** fix upstream sensor/parser first. Use **SOC optimization recommendations** to tune Analytics vs Auxiliary/Data Lake retention tiers. |
| **Sigma, YARA-X & yarGen** | Run positive **variant** tests AND negative **benign-corpus** CI tests (backups, CI runners, scanners). Anchor YARA rules on magic bytes (e.g. **\`uint16(0) == 0x5A4D\`**), rare byte/API patterns, and file-size bounds. |
| **DeTTECT, CALDERA & ATT&CK v20** | Map data-source quality and defense-impairment content (**\`TA0005\` / \`T1070\`**, ids verified per ATT&CK release) using **DeTTECT**, **ATT&CK Navigator**, **\`DETxxxx\` / \`ANxxxx\`**, and validate end-to-end firing with **CALDERA** adversary emulation. |
| **Linux Telemetry Depth** | **eBPF** captures kernel syscalls, \`execve\`, sockets, and container context directly — surviving userspace log truncation (such as cleared \`~/.bash_history\`). |`,
    },
  },

  'CTI-401': {
    lessonId: 'ctiu-02',
    section: {
      h: 'Exam-Readiness Mastery: GCTI, CySA+ V4 Intel & Operational Rigor',
      md: `Confirm mastery of these core **CTI-401 / GIAC GCTI / CREST CCTIM** standards before taking the certification exam:

| CTI Standard / Method | Analytical & Exam Rule |
| --- | --- |
| **Admiralty Code (\`A1–F6\`)** | Letters grade **source reliability** (\`A\` reliable → \`E\` unreliable → \`F\` cannot judge). Numbers grade **info credibility** (\`1\` confirmed → \`4\` doubtful → \`6\` cannot judge). An **\`E4\`** forum post requires independent corroboration before action. |
| **PIRs & Closed-Loop Cycle** | Priority Intelligence Requirements must be specific, decision-linked, time-bounded, and tied to your stack — converting news into action and feedback. |
| **Analysis of Competing Hypotheses (ACH)** | Weight **diagnostic evidence that disproves** rival hypotheses above piles of consistent details that fit every explanation. |
| **Behavioral Envelope Tracking** | Anchor internal actor dossiers on immutable cluster IDs and a **behavioral envelope** (TTPs + rare infra such as shared TLS certs), mapping vendor rebrands as aliases. |
| **Observed / Assessed / Unknown** | Keep raw telemetry (**observed**), analytic attribution with calibrated confidence (**assessed**), and stated gaps (**unknown**) rigorously separated in every brief. |
| **TLP 2.0 Sharing Boundaries** | \`TLP:RED\` (named only) · \`TLP:AMBER+STRICT\` (org only) · \`TLP:AMBER\` (org + clients) · \`TLP:GREEN\` (community) · **\`TLP:CLEAR\`** (public — replaces retired \`WHITE\`). |
| **STIX 2.1 Operationalization** | Bare IPs create noise. Ship indicators with \`valid_until\` expiry, confidence, and \`relationship\` edges linking to \`attack-pattern\` / \`campaign\`. |
| **Deception & Post-Takedown** | Pair **stealer-log watches** (earlier harvest signal) with **honeytoken** tripwires (page-on-use). Post-takedown disruptions raise cost temporarily — keep behavioral tripwires armed for resurgence. |
| **BLUF & AI Provenance** | Lead executive briefs with **Bottom Line Up Front (BLUF)** (impact, confidence, decision needed). In AI-assisted CTI, trace primary sources to prevent LLM **confidence laundering**. |`,
    },
  },
}

/**
 * Append the Exam-Readiness Mastery section to the designated anchor
 * lesson (entry.lessonId) of each track. Throws loudly if a track or
 * target lesson id drifts.
 *
 * QUALITY FIX (2027-01-02 counts audit, §2): this used to append to
 * the track's LAST lesson, ignoring entry.lessonId entirely. Once
 * the depth lessons were appended after the core curriculum, the
 * "final lesson" became a depth lesson on an unrelated topic — the
 * Security+/SC-200 table landed on a vulnerability-language lesson.
 * The anchor ids name the intended capstone lesson of each track;
 * honour them, and fail loudly (as this docstring always promised)
 * if an anchor disappears, instead of silently misplacing the
 * section again.
 */
export function applyExamReadinessSections(tracks: AcademyTrack[]): AcademyTrack[] {
  return tracks.map((t) => {
    const entry = EXAM_READINESS_SECTIONS[t.code]
    if (!entry) return t
    if (!t.lessons.some((l) => l.id === entry.lessonId)) {
      throw new Error(
        `exam-readiness overlay: anchor lesson ${entry.lessonId} not found in track ${t.code}`,
      )
    }
    const lessons = t.lessons.map((l) => {
      if (l.id !== entry.lessonId) return l
      if (l.sections.some((s) => s.h === entry.section.h)) return l
      return { ...l, sections: [...l.sections, entry.section] }
    })
    return { ...t, lessons }
  })
}
