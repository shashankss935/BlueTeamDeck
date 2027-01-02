// ============================================================
// Academy Labs — SERVER-ONLY grading, hints and AI feedback.
// Never import this from a client component: hints, checks and
// rubric evidence keywords must not ship in the browser bundle.
//
// Guide contract (enforced by the route via serverGuideGate):
//   Guide ON  (learn/guided) — hints + AI feedback available.
//   Guide OFF / Solo / live certification — zero hints, zero
//   AI coaching. Grading still runs (a score is not coaching)
//   and the debrief is the per-check pass/fail after submit.
// AI feedback rides the existing provider ladder
// (NVIDIA → GLM → Kimi → MiniMax) through aiChatDetailed and
// always falls back to deterministic feedback, labelled honestly.
// ============================================================

import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { ACADEMY_CAPSTONES, ACADEMY_LABS, capstoneById, labById } from './catalog'
import { LAB_DATASETS, runLabTool, type RunResult } from './engine'
import { ENTERPRISE_LAB_GRADING } from './server-enterprise'

export interface LabCheck {
  id: string
  label: string
  weight: number
  kind: 'resultContains' | 'resultExcludes' | 'resultCountAtLeast' | 'resultCountAtMost' | 'inputUses' | 'findingsMention'
  /** any-of needles (case-insensitive) */
  needles?: string[]
  count?: number
}

export interface LabGrading {
  hints: string[]
  checks: LabCheck[]
}

const c = (id: string, label: string, weight: number, kind: LabCheck['kind'], needles?: string[], count?: number): LabCheck =>
  ({ id, label, weight, kind, needles, count })

export const LAB_GRADING: Record<string, LabGrading> = {
  'terminal-log-triage': {
    hints: [
      'Start with ls /cases, then read notes.txt before touching the log.',
      'grep failure /cases/auth.log pulls every failed logon in one command.',
      'Look at the last svc.backup line — check its action field carefully.',
    ],
    checks: [
      c('explored', 'Explored the case files', 20, 'resultContains', ['notes.txt', 'auth.log']),
      c('grepped', 'Filtered failures with grep', 25, 'inputUses', ['grep']),
      c('account', 'Findings name the targeted account', 20, 'findingsMention', ['svc.backup']),
      c('source', 'Findings name the source address', 15, 'findingsMention', ['203.0.113.77']),
      c('success', 'Findings state an attempt eventually succeeded', 20, 'findingsMention', ['success', 'succeeded', 'eventually']),
    ],
  },
  'spl-password-spray': {
    hints: [
      'Filter first: index=auth action=failure narrows to the noise you care about.',
      'stats count by user turns 60 events into one row per account.',
      'sort -count puts the sprayed account on top; check src_ip next.',
    ],
    checks: [
      c('ran', 'Search returned the sprayed account', 30, 'resultContains', ['svc.backup']),
      c('stats', 'Used stats aggregation', 20, 'inputUses', ['stats']),
      c('account', 'Findings name the account', 15, 'findingsMention', ['svc.backup']),
      c('source', 'Findings name the source', 15, 'findingsMention', ['203.0.113.77', 'vpn']),
      c('reasoning', 'Findings explain why it is not user error', 20, 'findingsMention', ['spray', 'brute', 'repeated', 'many failures', '17', '18']),
    ],
  },
  'spl-proxy-exfil': {
    hints: [
      'method=POST is the first cut — normal browsing here is GET.',
      'Add bytes_out>100000 to drop anything small, or stats by user.',
      'One user, one destination, megabytes — quantify it in findings.',
    ],
    checks: [
      c('ran', 'Search isolated the exfiltration traffic', 30, 'resultContains', ['pastebin-mirror', 's.nguyen']),
      c('filtered', 'Filtered on method or volume', 20, 'inputUses', ['post', 'bytes_out']),
      c('user', 'Findings name the user', 15, 'findingsMention', ['s.nguyen']),
      c('dest', 'Findings name the destination', 15, 'findingsMention', ['pastebin-mirror']),
      c('next', 'Findings give a next action', 20, 'findingsMention', ['isolate', 'block', 'disable', 'escalate', 'contain', 'interview']),
    ],
  },
  'kql-impossible-travel': {
    hints: [
      'SigninLogs | where RiskLevelDuringSignIn == "high" is the fastest cut (== is case-sensitive in KQL).',
      'Add and ResultType == 0 to keep only successful sign-ins.',
      'Project UserPrincipalName, Location, IPAddress for the report.',
    ],
    checks: [
      c('ran', 'Query returned the high-risk sign-ins', 30, 'resultContains', ['m.petrova']),
      c('where', 'Used a where filter', 15, 'inputUses', ['where']),
      c('user', 'Findings name the user', 15, 'findingsMention', ['m.petrova']),
      c('geo', 'Findings name the anomalous country or IP', 20, 'findingsMention', ['brazil', 'br', '203.0.113.201']),
      c('contain', 'Findings recommend containment', 20, 'findingsMention', ['revoke', 'reset', 'disable', 'mfa', 'block']),
    ],
  },
  'kql-process-tree': {
    hints: [
      'where FolderPath contains "powershell" shows three PowerShells — only one is evil.',
      'Add and InitiatingProcessFolderPath contains "WINWORD" to isolate the document-spawned shell.',
      'Then search InitiatingProcessFolderPath contains "powershell" to see what it launched.',
    ],
    checks: [
      c('ran', 'Query found the malicious PowerShell', 30, 'resultContains', ['-enc', 'winword']),
      c('parent', 'Used parent-process reasoning', 20, 'inputUses', ['initiatingprocessfolderpath', 'initiatingprocessfilename', 'parentimage']),
      c('chain', 'Findings describe the chain', 25, 'findingsMention', ['winword', 'invoice', 'rundll32', 'certutil']),
      c('host', 'Findings name host and user', 25, 'findingsMention', ['ws-fin-014', 'a.rahman']),
    ],
  },
  'pcap-dns-tunnel': {
    hints: [
      'dns.qry.name contains "tunnel" isolates the encoded subdomains.',
      'frame.len > 500 separates bulk DNS from ordinary lookups.',
      'Combine them: dns.qry.name contains "tunnel" && frame.len > 500.',
    ],
    checks: [
      c('ran', 'Filter isolated tunnelling queries', 35, 'resultContains', ['tunnel.example.net']),
      c('precise', 'Filter excluded normal lookups', 15, 'resultExcludes', ['updates.example.net', 'docs.example.org']),
      c('domain', 'Findings name the domain', 15, 'findingsMention', ['tunnel.example.net']),
      c('host', 'Findings name the internal host', 15, 'findingsMention', ['10.20.4.31']),
      c('why', 'Findings explain the tunnelling signal', 20, 'findingsMention', ['encoded', 'long subdomain', 'large', 'txt', 'exfil']),
    ],
  },
  'pcap-http-post': {
    hints: [
      'http.request.method == "POST" is the whole first cut.',
      'Check frame.len — these are not small form posts.',
      'Compare ip.src with the DNS tunnelling host.',
    ],
    checks: [
      c('ran', 'Filter isolated the POSTs', 35, 'resultContains', ['198.51.100.77']),
      c('method', 'Filtered on the HTTP method', 15, 'inputUses', ['http.request.method']),
      c('dest', 'Findings name the destination', 15, 'findingsMention', ['198.51.100.77']),
      c('host', 'Findings name the source host', 15, 'findingsMention', ['10.20.4.31']),
      c('action', 'Findings give a network action', 20, 'findingsMention', ['block', 'isolate', 'proxy', 'firewall', 'quarantine']),
    ],
  },
  'sigma-encoded-powershell': {
    hints: [
      'Standard Sigma YAML: 2-space indent — selection: under detection:, fields one level deeper (any consistent indent works here).',
      'Image|endswith: \'\\powershell.exe\' plus CommandLine|contains: \'-enc\'.',
      'The build script uses -File and Get-Service has no flags — your rule should spare both.',
    ],
    checks: [
      c('matched', 'Rule matched the encoded PowerShell', 40, 'resultContains', ['ws-fin-014', '-enc']),
      c('precise', 'Rule spared benign PowerShell', 25, 'resultExcludes', ['build.ps1', 'get-service']),
      c('count', 'Rule matched exactly the malicious event', 15, 'resultCountAtMost', undefined, 1),
      c('tuning', 'Findings include a tuning idea', 20, 'findingsMention', ['tuning', 'allowlist', 'filter', 'false positive', 'parent']),
    ],
  },
  'sigma-certutil-download': {
    hints: [
      'Image|endswith: \'\\certutil.exe\' anchors the LOLBin.',
      'CommandLine|contains: \'-urlcache\' is the download flag; -split and -f help too.',
      'Only one event in the dataset should match.',
    ],
    checks: [
      c('matched', 'Rule matched the certutil download', 40, 'resultContains', ['certutil', '198.51.100.77']),
      c('count', 'Rule matched exactly one event', 20, 'resultCountAtMost', undefined, 1),
      c('context', 'Findings name host, user or URL', 20, 'findingsMention', ['ws-fin-014', 'a.rahman', '198.51.100.77']),
      c('hunt', 'Findings say where else to hunt', 20, 'findingsMention', ['hunt', 'proxy', 'dns', 'other hosts', 'fleet', 'estate']),
    ],
  },
  'yara-webshell': {
    hints: [
      'The shell reads $_REQUEST and passes it to system( — key on both.',
      'all of them is stricter than any of them; strict wins here.',
      'nocase keeps the rule working if the actor changes capitalisation.',
    ],
    checks: [
      c('matched', 'Rule matched the webshell', 40, 'resultContains', ['shell.php']),
      c('precise', 'Rule spared benign files', 25, 'resultExcludes', ['invoice_viewer', 'readme', 'photo']),
      c('count', 'Rule matched exactly one file', 15, 'resultCountAtMost', undefined, 1),
      c('next', 'Findings give a collection next step', 20, 'findingsMention', ['collect', 'logs', 'image', 'preserve', 'hunt', 'web root', 'access log']),
    ],
  },
  'yara-loader': {
    hints: [
      'virtualalloc + payload.bin describes behaviour, not a filename.',
      'The download URL is a strong string but easy for an actor to rotate.',
      'all of them avoids matching the PowerShell updater by accident.',
    ],
    checks: [
      c('matched', 'Rule matched the loader', 40, 'resultContains', ['loader.bin']),
      c('precise', 'Rule spared other files', 20, 'resultExcludes', ['shell.php', 'update.ps1', 'invoice_viewer']),
      c('ioc', 'Findings name the indicator', 20, 'findingsMention', ['198.51.100.77', 'payload.bin']),
      c('evasion', 'Findings discuss evasion or hardening', 20, 'findingsMention', ['evade', 'evasion', 'obfuscat', 'rotate', 'harden', 'hex', 'import']),
    ],
  },
  'dfir-persistence': {
    hints: [
      'cat /cases/artifacts/persistence.txt holds four artifacts — one is legitimate.',
      'The RunKey value points into %TEMP% — that is the persistence.',
      'Prefetch and ShimCache prove execution; existence alone does not.',
    ],
    checks: [
      c('read', 'Read the persistence evidence', 25, 'resultContains', ['runkey', 'rundll32']),
      c('mechanism', 'Findings name the persistence mechanism', 25, 'findingsMention', ['run key', 'runkey', 'registry', 'hkcu']),
      c('executed', 'Findings prove execution', 25, 'findingsMention', ['prefetch', 'shimcache', 'executed', 'run count']),
      c('benign', 'Findings clear the legitimate task', 25, 'findingsMention', ['defrag', 'legitimate', 'benign', 'scheduleddefrag']),
    ],
  },
  'dfir-timeline': {
    hints: [
      'browser.txt gives the download time; process-tree.txt gives the chain.',
      'sha256sum /cases/iocs.txt produces the hash your report should cite.',
      'Order matters: download 09:01, shell 09:03, persistence 09:04, certutil 09:09.',
    ],
    checks: [
      c('evidence', 'Pulled browser and process evidence', 25, 'resultContains', ['invoice.docm']),
      c('hash', 'Hashed the IOC list', 20, 'inputUses', ['sha256sum']),
      c('timeline', 'Findings give an ordered timeline', 30, 'findingsMention', ['09:01', '09:03', 'download', 'powershell']),
      c('iocs', 'Findings list IOCs to block', 25, 'findingsMention', ['198.51.100.77', 'upd.dll', 'invoice.docm', 'tunnel']),
    ],
  },
  "spl-email-campaign": {
    hints: ["sender_domain is the campaign key — start there, not the subject.", "stats count by action separates delivered/clicked/reported.", "Then filter action=clicked to name the users needing resets."],
    checks: [
      c("ran", "Search isolated the campaign", 30, "resultContains", ["clicked"]),
      c("stats", "Aggregated by outcome", 20, "inputUses", ["stats"]),
      c("domain", "Findings name the lookalike domain", 20, "findingsMention", ["payroll-verify"]),
      c("scope", "Findings scope clickers", 15, "findingsMention", ["a.rahman", "clicked", "click"]),
      c("next", "Findings give containment", 15, "findingsMention", ["reset", "revoke", "block", "purge", "quarantine"]),
    ],
  },
  "terminal-email-headers": {
    hints: ["Authentication-Results is the one line that summarises SPF/DKIM/DMARC.", "Compare From domain with Return-Path domain — alignment is the story.", "A lookalike domain can pass its own SPF; that is not legitimacy."],
    checks: [
      c("read", "Read the header evidence", 30, "resultContains", ["payroll-verify"]),
      c("grep", "Grepped authentication results", 20, "inputUses", ["grep"]),
      c("fail", "Findings name the failed check", 25, "findingsMention", ["dmarc", "spf", "dkim"]),
      c("why", "Findings explain delivery", 25, "findingsMention", ["lookalike", "alignment", "own domain", "passes"]),
    ],
  },
  "spl-auth-success": {
    hints: ["Filter action=success first, then the external src_ip.", "logon_type=10 is remote interactive — VPN/RDP style access.", "One success after 17 failures is compromise until proven otherwise."],
    checks: [
      c("ran", "Found the external success", 35, "resultContains", ["svc.backup"]),
      c("filter", "Filtered on success/source", 15, "inputUses", ["success"]),
      c("account", "Findings name account and source", 25, "findingsMention", ["svc.backup"]),
      c("next", "Findings give first action", 25, "findingsMention", ["disable", "reset", "revoke", "lock"]),
    ],
  },
  "kql-signin-failures": {
    hints: ["ResultType 0 is success; everything else needs reading.", "50126 is invalid username/password — credential guessing territory.", "Compare failure volume per user against the spray pattern."],
    checks: [
      c("ran", "Query returned failure pattern", 30, "resultContains", ["count_"]),
      c("summarize", "Used summarize", 20, "inputUses", ["summarize"]),
      c("code", "Findings interpret the code", 25, "findingsMention", ["50126", "invalid", "password"]),
      c("call", "Findings make a call", 25, "findingsMention", ["spray", "user error", "not", "monitor", "attack"]),
    ],
  },
  "pcap-tls-sni": {
    hints: ["The SNI field name is long — copy it exactly.", "SNI is cleartext in most TLS handshakes, so proxy/DNS correlation works.", "Baseline first: this SNI matches normal docs traffic."],
    checks: [
      c("ran", "Filter isolated TLS SNI", 35, "resultContains", ["docs.example.org"]),
      c("field", "Filtered on SNI field", 15, "inputUses", ["tls.handshake"]),
      c("host", "Findings name host/SNI", 25, "findingsMention", ["docs.example.org", "10.20.4.44"]),
      c("why", "Findings explain SNI value", 25, "findingsMention", ["cleartext", "encrypted", "baseline", "name"]),
    ],
  },
  "terminal-ioc-pack": {
    hints: ["wc -l counts the indicators.", "sha256sum proves the pack was not altered after handover.", "Name each IOC type: IP, domain, file."],
    checks: [
      c("read", "Read the IOC list", 30, "resultContains", ["tunnel.example.net"]),
      c("hash", "Hashed the pack", 25, "inputUses", ["sha256sum"]),
      c("iocs", "Findings list indicators", 25, "findingsMention", ["198.51.100.77", "tunnel"]),
      c("why", "Findings explain hashing", 20, "findingsMention", ["hash", "verify", "altered", "integrity"]),
    ],
  },
  "spl-vuln-kev": {
    hints: ["kev=yes means exploited in the wild — that outranks a higher CVSS nobody uses.", "Internet-facing plus KEV is the emergency lane.", "Check patch_age_days: old KEV on the edge is a finding about process too."],
    checks: [
      c("ran", "Isolated KEV findings", 30, "resultContains", ["vpn-gw-01"]),
      c("filter", "Filtered on KEV", 15, "inputUses", ["kev"]),
      c("first", "Findings name first patch", 30, "findingsMention", ["vpn-gw-01", "cve-2027-1001"]),
      c("why", "Findings justify order", 25, "findingsMention", ["kev", "exploited", "internet", "epss", "exposure"]),
    ],
  },
  "kql-mailbox-rule": {
    hints: ["New-InboxRule and Set-InboxRule are the BEC persistence operations.", "The rule name is often bland — the forwarding address is the tell.", "Revoke sessions and delete the rule; check sent items for fraud."],
    checks: [
      c("ran", "Found inbox-rule creation", 35, "resultContains", ["m.petrova"]),
      c("op", "Filtered on operation", 15, "inputUses", ["inboxrule"]),
      c("target", "Findings name forwarding target", 25, "findingsMention", ["external", "forward", "gmail", "collector"]),
      c("next", "Findings contain mailbox", 25, "findingsMention", ["revoke", "delete", "remove", "reset", "rule"]),
    ],
  },
  "spl-flow-beacon": {
    hints: ["Count flows per source to the collector first.", "Beacons are small and periodic; browsing is bursty and varied.", "Correlate the source with the DNS/POST host."],
    checks: [
      c("ran", "Isolated beacon flows", 30, "resultContains", ["10.20.4.31"]),
      c("stats", "Aggregated flows", 20, "inputUses", ["stats"]),
      c("host", "Findings name beaconing host", 25, "findingsMention", ["10.20.4.31"]),
      c("why", "Findings explain beacon shape", 25, "findingsMention", ["regular", "periodic", "small", "beacon", "interval"]),
    ],
  },
  "spl-flow-exfil": {
    hints: ["bytes_out>1000000 cuts browsing noise.", "Count is not volume — read the raw rows for sizes.", "Check whether the destination is sanctioned backup before calling theft."],
    checks: [
      c("ran", "Found bulk egress", 30, "resultContains", ["203.0.113.90"]),
      c("numeric", "Used numeric filter", 20, "inputUses", ["bytes_out"]),
      c("dest", "Findings name destination", 25, "findingsMention", ["203.0.113.90", "backup", "exfil"]),
      c("check", "Findings name a check", 25, "findingsMention", ["sanctioned", "backup", "owner", "ticket", "dlp"]),
    ],
  },
  "sigma-rundll-temp": {
    hints: ["Image anchors the LOLBin; CommandLine carries the path.", "User-writable paths (Temp, AppData, Downloads) raise severity.", "Allowlist by signer/path pair, never by rundll32 alone."],
    checks: [
      c("matched", "Rule matched Temp rundll32", 40, "resultContains", ["upd.dll"]),
      c("count", "Exactly one match", 20, "resultCountAtMost", undefined, 1),
      c("why", "Findings explain Temp risk", 20, "findingsMention", ["temp", "user-writable", "appdata"]),
      c("tuning", "Findings give tuning", 20, "findingsMention", ["allowlist", "signer", "filter", "false positive"]),
    ],
  },
  "sigma-office-shell": {
    hints: ["ParentImage is the discriminator — Explorer-spawned shells are normal.", "WINWORD/EXCEL parents plus script interpreters is the macro signature.", "Evasion: WMI, mshta, or dropping a binary first."],
    checks: [
      c("matched", "Rule matched Office shell", 40, "resultContains", ["winword"]),
      c("precise", "Spared Explorer shells", 25, "resultExcludes", ["build.ps1", "get-service"]),
      c("count", "Exactly one match", 15, "resultCountAtMost", undefined, 1),
      c("evasion", "Findings discuss evasion", 20, "findingsMention", ["wmi", "mshta", "evade", "macro", "child"]),
    ],
  },
  "yara-ps1-downloader": {
    hints: ["DownloadString + Invoke-Expression together is the cradle.", "Either string alone appears in admin scripts — all of them is the precision.", "Variants: DownloadFile, WebClient, iex alias, encoded command."],
    checks: [
      c("matched", "Rule matched downloader", 40, "resultContains", ["update.ps1"]),
      c("precise", "Spared other files", 20, "resultExcludes", ["shell.php", "loader.bin"]),
      c("pattern", "Findings name cradle", 20, "findingsMention", ["downloadstring", "invoke-expression", "cradle"]),
      c("variant", "Findings name a variant", 20, "findingsMention", ["downloadfile", "webclient", "iex", "encoded", "variant"]),
    ],
  },
  "kql-certutil-hunt": {
    hints: ["FolderPath contains certutil is broad; urlcache in ProcessCommandLine narrows to download.", "Project DeviceName/AccountName — scoping fields, not raw dumps.", "A negative hunt needs the same query across the fleet window."],
    checks: [
      c("ran", "Hunt found certutil download", 35, "resultContains", ["ws-fin-014"]),
      c("filter", "Filtered download flags", 15, "inputUses", ["urlcache"]),
      c("scope", "Findings scope host/user", 25, "findingsMention", ["ws-fin-014", "a.rahman"]),
      c("negative", "Findings prove negative", 25, "findingsMention", ["fleet", "no other", "only", "estate", "search"]),
    ],
  },
  "dfir-browser-download": {
    hints: ["Download lines carry file, URL and time; visits are context.", "Process tree shows WINWORD opening the downloaded invoice.", "The policy-page visit is the benign control."],
    checks: [
      c("read", "Read browser evidence", 30, "resultContains", ["invoice.docm"]),
      c("source", "Findings name source", 25, "findingsMention", ["198.51.100.77"]),
      c("chain", "Findings link next process", 25, "findingsMention", ["winword", "powershell"]),
      c("benign", "Findings clear benign visit", 20, "findingsMention", ["policy", "benign", "docs.example"]),
    ],
  },
  "spl-proxy-top": {
    hints: ["dest_host aggregation shows the pastebin-mirror outlier.", "Method + bytes_out separate uploads from browsing.", "Sanctioned destinations need owner/ticket checks."],
    checks: [
      c("ran", "Aggregated proxy talkers", 30, "resultContains", ["pastebin-mirror"]),
      c("stats", "Used stats", 20, "inputUses", ["stats"]),
      c("top", "Findings name top talker", 25, "findingsMention", ["pastebin-mirror", "s.nguyen"]),
      c("field", "Findings name deciding field", 25, "findingsMention", ["bytes_out", "post", "method", "volume"]),
    ],
  },
  "kql-cloud-role": {
    hints: ["Microsoft.Authorization/roleAssignments/write is the persistence operation.", "Caller is the actor; check the target principal in raw rows.", "Remove assignment, revoke sessions, review prior grants."],
    checks: [
      c("ran", "Found role assignment", 35, "resultContains", ["cloud.admin"]),
      c("op", "Filtered operation", 15, "inputUses", ["roleassignments"]),
      c("actor", "Findings name actor/IP", 25, "findingsMention", ["cloud.admin", "203.0.113.201"]),
      c("next", "Findings contain", 25, "findingsMention", ["remove", "revoke", "disable", "review"]),
    ],
  },
  "kql-cloud-nsg": {
    hints: ["networkSecurityGroups/securityRules/write changes exposure.", "3389 from 0.0.0.0/0 is internet RDP — close first, then hunt logons.", "Check flow/auth logs for hits during the open window."],
    checks: [
      c("ran", "Found NSG change", 35, "resultContains", ["cloud.admin"]),
      c("op", "Filtered NSG operation", 15, "inputUses", ["networksecuritygroups"]),
      c("exposure", "Findings name exposure", 25, "findingsMention", ["3389", "rdp", "internet", "0.0.0.0"]),
      c("next", "Findings prioritise", 25, "findingsMention", ["close", "remove", "block", "hunt", "logon"]),
    ],
  },
  "kql-identity-risk": {
    hints: ["anonymizedIPAddress + unfamiliarFeatures together raise confidence.", "High risk + successful sign-in is the revoke trigger.", "Risk alone without success can be monitored with step-up auth."],
    checks: [
      c("ran", "Found high-risk events", 35, "resultContains", ["m.petrova"]),
      c("filter", "Filtered risk level", 15, "inputUses", ["risklevel"]),
      c("event", "Findings name event type", 25, "findingsMention", ["anonymized", "unfamiliar", "token", "risk"]),
      c("act", "Findings act proportionately", 25, "findingsMention", ["revoke", "reset", "step-up", "mfa", "monitor"]),
    ],
  },
  "terminal-cloud-audit": {
    hints: ["Role assignment, key listing, NSG change, diagnostic deletion — order matters.", "Deleting diagnostic settings is defence evasion, not housekeeping.", "Same caller/IP across steps ties the sequence together."],
    checks: [
      c("read", "Read cloud audit", 30, "resultContains", ["cloud.admin"]),
      c("grep", "Grepped key operations", 20, "inputUses", ["grep"]),
      c("evasion", "Findings name evasion", 25, "findingsMention", ["diagnostic", "logging", "evasion", "deleted"]),
      c("actor", "Findings name actor/IP", 25, "findingsMention", ["cloud.admin", "203.0.113.201"]),
    ],
  },
  "dfir-usb-lnk": {
    hints: ["USB first-connected predates the intrusion and belongs to another user.", "The LNK target points at the downloaded invoice — recent-file evidence.", "Ruling out is a finding; state it with dates."],
    checks: [
      c("read", "Read USB/LNK evidence", 30, "resultContains", ["invoice.lnk"]),
      c("usb", "Findings judge USB scope", 35, "findingsMention", ["usb", "j.okafor", "predates", "not", "earlier"]),
      c("lnk", "Findings use LNK target", 35, "findingsMention", ["lnk", "invoice.docm", "recent"]),
    ],
  },
  "yara-mz-loader": {
    hints: ["{ 4D 5A } is the DOS/MZ header every PE carries.", "Header alone matches every exe — behaviour string adds precision.", "Packed/encrypted loaders hide strings; imports/entropy help."],
    checks: [
      c("matched", "Rule matched loader", 40, "resultContains", ["loader.bin"]),
      c("hex", "Used hex string", 20, "inputUses", ["4d 5a"]),
      c("why", "Findings explain design", 20, "findingsMention", ["header", "rename", "filename", "mz"]),
      c("fp", "Findings name FP risk", 20, "findingsMention", ["packed", "false positive", "every", "exe", "entropy"]),
    ],
  },
  "spl-cti-confidence": {
    hints: ["confidence>=80 plus unexpired is the block lane.", "Low confidence or stale indicators are hunt-only.", "TLP governs sharing, not blocking internally."],
    checks: [
      c("ran", "Isolated high-confidence IOCs", 30, "resultContains", ["198.51.100.77"]),
      c("filter", "Filtered confidence", 20, "inputUses", ["confidence"]),
      c("block", "Findings choose block set", 25, "findingsMention", ["block", "198.51.100.77", "tunnel"]),
      c("why", "Findings explain lanes", 25, "findingsMention", ["confidence", "fresh", "stale", "hunt", "expiry"]),
    ],
  },
  "spl-cti-expiry": {
    hints: ["Negative expires_days means enforcement should already have stopped.", "IPs decay in days, domains weeks, hashes persist.", "Expired stays in the graph for history, out of blocklists."],
    checks: [
      c("ran", "Found expired indicators", 30, "resultContains", ["count"]),
      c("filter", "Filtered expiry", 20, "inputUses", ["expires_days"]),
      c("policy", "Findings give decay policy", 30, "findingsMention", ["decay", "expire", "days", "weeks", "hash"]),
      c("risk", "Findings name stale-block risk", 20, "findingsMention", ["innocent", "reassigned", "stale", "tenant"]),
    ],
  },
  "terminal-cti-feed": {
    hints: ["No provenance or TLP means no automated blocking.", "Confidence without source context is a number, not intelligence.", "Sanitise victim identifiers before any sharing."],
    checks: [
      c("read", "Read feed evidence", 30, "resultContains", ["tlp"]),
      c("grep", "Grepped TLP/confidence", 20, "inputUses", ["grep"]),
      c("grade", "Findings grade the feed", 25, "findingsMention", ["provenance", "confidence", "tlp", "source"]),
      c("lane", "Findings choose a lane", 25, "findingsMention", ["hunt-only", "reject", "ingest", "block"]),
    ],
  },
  "pcap-dns-resolver": {
    hints: ["udp.port == 53 finds DNS; ip.dst separates internal vs external resolver.", "Direct external DNS defeats RPZ/logging controls.", "Force resolver via firewall egress policy + alert on bypass."],
    checks: [
      c("ran", "Found resolver bypass", 35, "resultContains", ["198.51.100.53"]),
      c("filter", "Filtered DNS port/dst", 15, "inputUses", ["udp.port"]),
      c("host", "Findings name host/resolver", 25, "findingsMention", ["10.20.4.31", "198.51.100.53"]),
      c("control", "Findings give control", 25, "findingsMention", ["egress", "firewall", "force", "block", "resolver"]),
    ],
  },
  "pcap-large-frames": {
    hints: ["frame.len > 1400 isolates bulk POSTs first.", "Lower the threshold to catch DNS tunnel frames too.", "Same source host across channels suggests one intrusion."],
    checks: [
      c("ran", "Found oversized frames", 35, "resultContains", ["198.51.100.77"]),
      c("filter", "Filtered frame length", 15, "inputUses", ["frame.len"]),
      c("proto", "Findings separate protocols", 25, "findingsMention", ["http", "post", "dns"]),
      c("corr", "Findings correlate host", 25, "findingsMention", ["10.20.4.31", "same host", "both"]),
    ],
  },
  "spl-detection-tuning": {
    hints: ["POST count per user shows one outlier against GET-heavy baseline.", "Thresholds need benign distribution, not just the attack value.", "Review after business changes; track FP rate per rule."],
    checks: [
      c("ran", "Aggregated POST volume", 30, "resultContains", ["s.nguyen"]),
      c("stats", "Used stats", 20, "inputUses", ["stats"]),
      c("threshold", "Findings set threshold", 25, "findingsMention", ["threshold", "bytes_out", "post", "count"]),
      c("review", "Findings give review", 25, "findingsMention", ["review", "false positive", "fp", "cadence", "tuning"]),
    ],
  },
  "kql-process-baseline": {
    hints: ["distinct FolderPath is the baseline inventory.", "powershell/certutil/rundll32 are dual-use — parent+commandline decides.", "Rare images on finance hosts deserve first-seen alerting."],
    checks: [
      c("ran", "Listed distinct images", 30, "resultContains", ["powershell"]),
      c("distinct", "Used distinct", 20, "inputUses", ["distinct"]),
      c("lolbin", "Findings prioritise LOLBins", 25, "findingsMention", ["powershell", "certutil", "rundll32"]),
      c("parent", "Findings use parent context", 25, "findingsMention", ["parent", "commandline", "context"]),
    ],
  },
  "sigma-ps-filter": {
    hints: ["filter blocks are named selections excluded by condition.", "selection and not filter is the standard precision shape.", "Broad filters are attacker allowlists — keep them narrow and signed."],
    checks: [
      c("matched", "Rule matched non-build PowerShell", 35, "resultContains", ["powershell"]),
      c("precise", "Filter spared build script", 25, "resultExcludes", ["build.ps1"]),
      c("filter", "Used filter condition", 20, "inputUses", ["not filter"]),
      c("abuse", "Findings warn on filter abuse", 20, "findingsMention", ["allowlist", "abuse", "narrow", "signed", "filter"]),
    ],
  },
  ...ENTERPRISE_LAB_GRADING,
}

export interface CheckOutcome { id: string; label: string; weight: number; passed: boolean; earnedRatio?: number }
export interface GradeOutcome {
  ok: boolean
  error?: string
  score: number
  passed: boolean
  /** capstone integrity/semantic signals (anti keyword-stuffing) */
  integrity?: CapstoneIntegrity
  /** timed cert-gate attempt facts, when graded as a cert attempt */
  certGate?: { trackCode: string; timedMinutes: number; elapsedSec: number | null; withinWindow: boolean }
  /** AI semantic judge outcome, when it ran (post-submission grading only) */
  aiJudge?: { adjustment: number; source: string; verdict: string }
  checks: CheckOutcome[]
  run: RunResult | null
  feedback: string
  feedbackSource: string
  /** anti-gaming gate reasons that capped a lab score, when any fired */
  gates?: string[]
}

/** Needle match. Short alphanumeric needles ('br', '10', '6', '3',
 *  'fp') must stand alone as a token — substring matching let them
 *  hit inside unrelated words/numbers ('br' in "branch", '6' in
 *  "16", '10' in "100"), which is how keyword findings gamed
 *  any-of checks. Longer / punctuated needles keep substring
 *  semantics so stems like 'obfuscat' still work. */
export function matchesNeedle(textLower: string, needle: string): boolean {
  const n = needle.toLowerCase()
  if (/^[a-z0-9]{1,3}$/.test(n)) {
    return new RegExp(`(^|[^a-z0-9])${n}([^a-z0-9]|$)`).test(textLower)
  }
  return textLower.includes(n)
}

function checkPassed(check: LabCheck, input: string, findings: string, run: RunResult): boolean {
  const resultText = JSON.stringify(run.rows).toLowerCase()
  const has = (text: string) => (check.needles ?? []).some((n) => matchesNeedle(text, n))
  switch (check.kind) {
    case 'resultContains': return run.ok && has(resultText)
    case 'resultExcludes': return run.ok && !has(resultText)
    case 'resultCountAtLeast': return run.ok && run.rows.length >= (check.count ?? 1)
    case 'resultCountAtMost': return run.ok && run.rows.length <= (check.count ?? 1) && run.rows.length >= 1
    case 'inputUses': return has(input.toLowerCase())
    case 'findingsMention': return has(findings.toLowerCase())
  }
}

export function deterministicFeedback(title: string, score: number, checks: CheckOutcome[]): string {
  const missed = checks.filter((x) => !x.passed)
  if (!missed.length) return `Strong work on ${title} — every check passed (${score}/100). Write up what you did while it is fresh; that note is your interview story.`
  const lines = missed.map((m) => `• ${m.label} (${m.weight} pts) — revisit this before resubmitting.`).join('\n')
  return `You scored ${score}/100 on ${title}. Still to earn:\n${lines}\nFix one check at a time, re-run, and resubmit — partial credit is kept per check.`
}

const CONTEXT_WORDS = [
  'because', 'therefore', 'observed', 'shows', 'showed', 'indicates', 'evidence', 'timeline',
  'before', 'after', 'during', 'first', 'then', 'next', 'recommend', 'action', 'risk',
  'impact', 'scope', 'contain', 'isolate', 'block', 'reset', 'revoke', 'escalate', 'hunt',
  'search', 'query', 'compared', 'baseline', 'however', 'although', 'likely', 'confidence',
]

export function gradeLab(labId: string, input: string, findings: string): GradeOutcome {
  const lab = labById(labId)
  const grading = LAB_GRADING[labId]
  if (!lab || !grading) return { ok: false, error: 'Unknown lab.', score: 0, passed: false, checks: [], run: null, feedback: '', feedbackSource: 'deterministic' }
  const run = runLabTool(lab.tool, input.slice(0, 8000), lab.datasetId)
  const checks = grading.checks.map((check) => ({
    id: check.id, label: check.label, weight: check.weight,
    passed: checkPassed(check, input, findings, run),
  }))
  const total = checks.reduce((s, x) => s + x.weight, 0) || 1
  const earned = checks.filter((x) => x.passed).reduce((s, x) => s + x.weight, 0)
  let score = Math.round((earned / total) * 100)

  // ---- Anti-gaming gates (2027-01-02 counts-quality audit §3) ----
  // Starters satisfy most result/input checks by design (they are
  // worked starting points), so a pass must additionally prove the
  // learner investigated: substantive findings, evidence that is
  // not copied from the brief, and a query/rule that actually
  // narrows the dataset instead of dumping it.
  const gates: string[] = []
  let cap = 100
  const findingsText = findings ?? ''
  const findingsLower = findingsText.toLowerCase()
  const findingsWords = findingsText.trim().split(/\s+/).filter(Boolean).length
  const findingsChecks = grading.checks.filter((x) => x.kind === 'findingsMention')
  const findingsPassed = findingsChecks.filter(
    (x) => checks.find((y) => y.id === x.id)?.passed,
  ).length
  const sentences = findingsText.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean)
  const semanticSentence = sentences.some((s) => {
    const sl = s.toLowerCase()
    return s.split(/\s+/).length >= 7 && (CONTEXT_WORDS.some((w) => sl.includes(w)) || /\d/.test(s))
  })
  if (findingsChecks.length && (findingsWords < 10 || findingsPassed * 2 < findingsChecks.length || !semanticSentence)) {
    cap = Math.min(cap, 59)
    gates.push('findings gate: write at least 10 words of findings in a real sentence and cover at least half the findings checks — a starter query alone cannot pass')
  }

  // Brief-copy cap: findings copied (or near-copied) from the brief
  // prove reading, not investigation. Trigram echo against the
  // brief, plus a novel-evidence requirement: at least one matched
  // findings needle or concrete indicator (IP/host/file/code/count)
  // that does not already appear in brief/objectives/prompt.
  const briefText = [lab.brief, ...lab.objectives, lab.findingsPrompt].join(' ')
  const briefLower = briefText.toLowerCase()
  const briefOverlap = briefEchoRatio(findingsText, lab.brief)
  if (briefOverlap >= 0.5) {
    cap = Math.min(cap, 49)
    gates.push(`brief-copy cap: findings echo ${Math.round(briefOverlap * 100)}% of the brief's phrasing — report what you found, not what the brief said`)
  } else if (briefOverlap >= 0.35) {
    cap = Math.min(cap, 59)
    gates.push(`brief-overlap cap: findings echo ${Math.round(briefOverlap * 100)}% of the brief's phrasing — cite the evidence you actually saw`)
  } else if (findingsWords >= 10) {
    const novelNeedle = findingsChecks.some((x) => (x.needles ?? []).some(
      (n) => matchesNeedle(findingsLower, n) && !briefLower.includes(n.toLowerCase()),
    ))
    const specificTokens = findingsText.match(
      /\b(?:\d{1,3}\.){3}\d{1,3}\b|\bCVE-\d{4}-\d+\b|\b[\w-]+\.(?:exe|dll|ps1|php|docm|html|png|bin|log|txt)\b|\b[A-Z]{2,}-[A-Z]+-\d+\b|\b\d{2,}\b/gi,
    ) ?? []
    const novelSpecific = specificTokens.some((t) => !briefLower.includes(t.toLowerCase()))
    if (!novelNeedle && !novelSpecific) {
      cap = Math.min(cap, 59)
      gates.push('evidence gate: findings cite nothing beyond the brief — name a concrete account, host, address, file, code or count from your results')
    }
  }

  // Precision/exclusion gate for broad queries: returning (nearly)
  // the whole dataset without aggregation is a dump, not an
  // isolation, even if the target row is somewhere inside it.
  // Shell labs are exempt (rows are commands, not dataset rows);
  // aggregation (stats/summarize/distinct/…) is analysis, exempt
  // from the ratio cap but not from returning every dataset row.
  const dataset = LAB_DATASETS[lab.datasetId]
  if (run.ok && dataset && lab.tool !== 'terminal' && lab.tool !== 'dfir' && dataset.rows.length >= 5) {
    const aggregated = /\b(stats|summarize|distinct|dedup|top)\b|count\(\)/i.test(input)
    const wholeDataset = run.rows.length >= dataset.rows.length
    const broadRatio = !aggregated && run.rows.length > dataset.rows.length * 0.6
    if (wholeDataset || broadRatio) {
      cap = Math.min(cap, 59)
      gates.push(`precision gate: your ${lab.tool === 'sigma' || lab.tool === 'yara' ? 'rule matched' : 'query returned'} ${run.rows.length} of ${dataset.rows.length} dataset records — narrow it until it isolates the signal and excludes the noise`)
    }
  }

  if (score > cap) score = cap
  const feedback = gates.length
    ? `${deterministicFeedback(lab.title, score, checks)}\nGate applied: ${gates.join('; ')}.`
    : deterministicFeedback(lab.title, score, checks)
  return {
    ok: true, score, passed: score >= 70, checks, run, feedback,
    feedbackSource: 'deterministic',
    ...(gates.length ? { gates } : {}),
  }
}

export function labHints(labId: string): string[] | null {
  return LAB_GRADING[labId]?.hints ?? null
}

// ------------------------------------------------------------------
// Capstone rubric grading — evidence-keyword scoring per criterion.
// Deterministic and auditable: a criterion earns its weight in
// proportion to the evidence groups the report actually covers.
// ------------------------------------------------------------------

/** criterion id → evidence groups; each group is any-of needles */
const CAPSTONE_EVIDENCE: Record<string, Record<string, string[][]>> = {
  'capstone-l1-shift': {
    summary: [['severity', 'critical', 'high'], ['escalat', 'handover', 'shift lead']],
    evidence: [['svc.backup'], ['203.0.113.77'], ['invoice.docm', 'winword'], ['4625', 'failures'], ['4624', 'logon type', 'type 10'], ['dmarc', 'return-path', 'reply-to', 'header']],
    classification: [['true positive', 'malicious', 'real attack'], ['false positive', 'benign', 'normal logon', 'noise']],
    escalation: [['disable', 'reset password', 'lock'], ['isolate', 'block'], ['escalate', 'level 2', 'l2'], ['authority', 'within l1', 'request', 'packet']],
    handover: [['open question', 'next check', 'follow up', 'pending'], ['timeline', 'times', 'overnight']],
  },
  'capstone-l2-intrusion': {
    timeline: [['invoice.docm', 'download'], ['powershell', '-enc', 'encoded'], ['rundll32', 'persistence', 'run key', '4698', 'scheduled task'], ['certutil'], ['proxy', 'post', 'exfil']],
    scope: [['ws-fin-014'], ['a.rahman'], ['other hosts', 'fleet', 'estate', 'search', 'hunt'], ['malfind', 'volatility', 'memory', 'rwx'], ['kerberos', '4769', 'adcs', '4662', 'active directory']],
    containment: [['isolate'], ['persistence', 'run key', 'remove'], ['reset', 'revoke'], ['block']],
    impact: [['bytes', 'mb', 'megabyte', 'volume'], ['pastebin-mirror', 'destination']],
    detection: [['sigma', 'yara', 'spl', 'kql', 'rule', 'query'], ['alert', 'detect', 'monitor']],
  },
  'capstone-l3-hunt': {
    hypothesis: [['hypothesis'], ['data source', 'telemetry', 'dataset', 'logs'], ['connector', 'coverage', 'ingestion', 'silent', 'lag']],
    hunt: [['query', 'filter', 'spl', 'kql'], ['pivot'], ['negative', 'no other', 'not found', 'ruled out'], ['4104', '1102', 'script block', 'log clear'], ['4662', 'dcsync', '4769', 'kerberoast']],
    forensics: [['prefetch', 'shimcache'], ['run key', 'persistence'], ['executed'], ['malfind', 'volatility', 'rwx', 'lsass', 'sysmon 10']],
    detection: [['sigma'], ['yara'], ['false positive', 'tuning', 'allowlist'], ['uint16', 'pe magic', 'wildcard', 'filesize']],
    risk: [['residual', 'remaining risk', 'limit'], ['next hunt', 'follow-up hunt', 'future']],
  },
  'capstone-networking': {
    dns: [['tunnel.example.net'], ['frame.len', 'large', 'oversized', '940'], ['dns.qry.name', 'subdomain', 'encoded'], ['txt', 'hex-encoded', 'hex encoded']],
    http: [['post'], ['198.51.100.77'], ['cleartext', 'plain http', 'unencrypted'], ['ja4', 'sni', 'tls fingerprint', 'curl']],
    correlation: [['10.20.4.31'], ['same host', 'same source', 'both channels'], ['sysmon 3', 'eventid 3', 'netscan', 'socket', 'pid']],
    controls: [['block'], ['dns', 'resolver', 'egress'], ['proxy', 'firewall'], ['alert', 'threshold', 'monitor'], ['ja4 hunt', 'fingerprint hunt', 'allowlist resolver', 'dns policy']],
  },
  'capstone-cloud-identity': {
    timeline: [['m.petrova'], ['brazil', 'br'], ['germany', 'de', 'normal']],
    assessment: [['impossible travel'], ['high risk', 'risklevel', 'risk level'], ['exchange', 'mailbox'], ['5136', 'gpo', 'group policy'], ['connector', 'lag', 'silent', 'blind spot', 'telemetry']],
    containment: [['revoke', 'sessions'], ['reset'], ['mfa'], ['forwarding', 'inbox rule', 'rules'], ['entra connect', 'sync isolation', 'isolate sync']],
    policy: [['conditional access'], ['mfa', 'multifactor', 'multi-factor'], ['legacy auth', 'compliant device', 'risk-based'], ['phishing-resistant', 'fido2', 'passkey', 'number matching']],
  },
  'capstone-detection': {
    coverage: [['powershell'], ['certutil'], ['dns', 'tunnel', 'office', 'winword'], ['adcs', 'esc1', '4887', 'enrollee_supplies_subject'], ['1102', 'log clear', 'wevtutil']],
    precision: [['false positive'], ['build.ps1', 'benign', 'get-service', 'normal dns'], ['test', 'matched', 'spared'], ['fixture', 'regression', 'ci gate', 'pipeline']],
    triage: [['level 1', 'l1', 'triage'], ['isolate', 'escalate', 'first'], ['transpile', 'spl', 'kql', 'sentinel', 'splunk']],
    lifecycle: [['tuning'], ['owner', 'review', 'cadence'], ['drift', 'version', 'test'], ['schema drift', 'column rename', 'breaking change']],
  },
  'capstone-cti': {
    ttps: [['phishing', 'lure', 'invoice'], ['powershell'], ['persistence'], ['dns tunnel', 'tunnelling', 'exfiltration'], ['att&ck', 'mitre', 'technique'], ['stix', 'opencti', 'intrusion-set']],
    indicators: [['198.51.100.77', '203.0.113.77'], ['confidence'], ['expiry', 'expire', 'shelf life'], ['warninglist', 'to_ids', 'decay', 'misp'], ['revoked', 'rumor', 'unverified']],
    inference: [['inference', 'assess', 'likely'], ['observed', 'observation'], ['attribution', 'cannot attribute', 'unknown actor'], ['diamond', 'adversary', 'capability', 'victim']],
    collection: [['collect', 'collection'], ['requirement', 'gap', 'next'], ['tlp', 'dissemination', 'sharing', 'sanitiz']],
  },
}

export interface CapstoneIntegrity {
  words: number
  sentences: number
  /** unique words / total words — stuffed reports collapse toward 0 */
  uniqueRatio: number
  /** share of sentences that repeat an earlier sentence */
  repeatedRatio: number
  /** evidence-needle hits per word — lists of keywords spike this */
  keywordDensity: number
  /** share of covered evidence groups backed by a real sentence */
  semanticRatio: number
  /** deliverable sections the report visibly structures */
  sections: number
  /** share of capstone brief substantive phrases copied verbatim */
  briefOverlap?: number
  /** true if a 300+ word cert-gate report arrived in under 90s */
  tooFast?: boolean
  stuffing: boolean
  reasons: string[]
}

function briefEchoRatio(report: string, brief?: string): number {
  if (!brief) return 0
  const tokenize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 4)
  const words = tokenize(brief)
  const trigrams: string[] = []
  for (let i = 0; i + 2 < words.length; i++) trigrams.push(`${words[i]} ${words[i + 1]} ${words[i + 2]}`)
  if (!trigrams.length) return 0
  const normReport = tokenize(report).join(' ')
  const hits = trigrams.filter((t) => normReport.includes(t)).length
  return Math.round((hits / trigrams.length) * 100) / 100
}

/** Semantic + anti-stuffing + anti-echo analysis. A keyword list or
 *  copied prompt brief is not a report: evidence only counts at full
 *  value inside a sentence that does analytical work (context words /
 *  numbers / real length), and repetition, keyword density, or brief
 *  copying caps the score below the pass line. */
export function capstoneIntegrity(
  report: string,
  evidence: Record<string, string[][]>,
  extra?: { briefText?: string; elapsedSec?: number | null; certGate?: boolean },
): CapstoneIntegrity {
  const words = report.trim().split(/\s+/).filter(Boolean)
  const lower = report.toLowerCase()
  const sentences = report.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 3)
  const unique = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z0-9@.:/-]/g, ''))).size
  const uniqueRatio = words.length ? unique / words.length : 0
  const seen = new Set<string>()
  let repeated = 0
  for (const s of sentences) {
    const key = s.toLowerCase().replace(/\s+/g, ' ')
    if (seen.has(key)) repeated++
    seen.add(key)
  }
  const repeatedRatio = sentences.length ? repeated / sentences.length : 0
  const needles = Object.values(evidence).flat(2)
  const hits = needles.reduce((n, needle) => n + (lower.split(needle).length - 1), 0)
  const keywordDensity = words.length ? hits / words.length : 0
  // semantic backing: covered groups whose needle sits in a working sentence
  let coveredGroups = 0
  let semanticGroups = 0
  for (const groups of Object.values(evidence)) {
    for (const group of groups) {
      const hitSentences = sentences.filter((s) => group.some((n) => s.toLowerCase().includes(n)))
      if (!hitSentences.length) continue
      coveredGroups++
      const semantic = hitSentences.some((s) => {
        const sl = s.toLowerCase()
        const wc = s.split(/\s+/).length
        return wc >= 7 && (CONTEXT_WORDS.some((w) => sl.includes(w)) || /\d/.test(s))
      })
      if (semantic) semanticGroups++
    }
  }
  const semanticRatio = coveredGroups ? semanticGroups / coveredGroups : 0
  const sectionSignals = ['summary', 'timeline', 'evidence', 'scope', 'containment', 'impact', 'detection', 'handover', 'recommend', 'risk', 'conclusion', 'assessment', 'controls', 'policy', 'collection', 'hypothesis', 'hunt', 'forensic', 'triage', 'lifecycle', 'inference', 'indicator']
  const sections = sectionSignals.filter((s) => lower.includes(s)).length
  const briefOverlap = briefEchoRatio(report, extra?.briefText)
  const tooFast = Boolean(extra?.certGate && typeof extra.elapsedSec === 'number' && words.length >= 300
    && (extra.elapsedSec < 90 || extra.elapsedSec < words.length / 3))
  const reasons: string[] = []
  if (words.length >= 150 && uniqueRatio < 0.32) reasons.push(`vocabulary collapse (unique-word ratio ${uniqueRatio.toFixed(2)})`)
  if (repeatedRatio > 0.25) reasons.push(`repeated sentences (${Math.round(repeatedRatio * 100)}%)`)
  if (keywordDensity > 0.3) reasons.push(`keyword density ${keywordDensity.toFixed(2)} — evidence terms without analysis`)
  if (coveredGroups >= 4 && semanticRatio < 0.4) reasons.push('evidence terms appear in lists, not analytical sentences')
  if (briefOverlap >= 0.65 && words.length >= 120) reasons.push(`high brief echo (${Math.round(briefOverlap * 100)}% copied phrasing)`)
  const hardStuffing = reasons.length > 0
  if (tooFast) reasons.push(`paste-speed submission (${extra!.elapsedSec}s for ${words.length} words — gated below the pass line, not just flagged)`)
  return {
    words: words.length, sentences: sentences.length,
    uniqueRatio: Math.round(uniqueRatio * 100) / 100,
    repeatedRatio: Math.round(repeatedRatio * 100) / 100,
    keywordDensity: Math.round(keywordDensity * 1000) / 1000,
    semanticRatio: Math.round(semanticRatio * 100) / 100,
    sections, briefOverlap, tooFast, stuffing: hardStuffing, reasons,
  }
}

export interface CapstoneGradeOptions {
  /** timed certification-gate attempt (Guide OFF, server-issued window) */
  certGate?: boolean
  elapsedSec?: number | null
  withinWindow?: boolean
}

export function gradeCapstone(capstoneId: string, report: string, opts: CapstoneGradeOptions = {}): GradeOutcome {
  const capstone = capstoneById(capstoneId)
  const evidence = CAPSTONE_EVIDENCE[capstoneId]
  if (!capstone || !evidence) return { ok: false, error: 'Unknown capstone.', score: 0, passed: false, checks: [], run: null, feedback: '', feedbackSource: 'deterministic' }
  const integrity = capstoneIntegrity(report, evidence, {
    briefText: capstone.brief,
    elapsedSec: opts.elapsedSec,
    certGate: opts.certGate,
  })
  const minWords = opts.certGate ? 300 : 150
  const sentences = report.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean)
  const checks: CheckOutcome[] = capstone.rubric.map((criterion) => {
    const groups = evidence[criterion.id] ?? []
    let covered = 0
    let semantic = 0
    for (const group of groups) {
      const hitSentences = sentences.filter((s) => group.some((n) => s.toLowerCase().includes(n)))
      if (!hitSentences.length) continue
      covered++
      if (hitSentences.some((s) => {
        const sl = s.toLowerCase()
        return s.split(/\s+/).length >= 7 && (CONTEXT_WORDS.some((w) => sl.includes(w)) || /\d/.test(s))
      })) semantic++
    }
    // Full credit needs semantic backing; bare mentions earn 40% of a group.
    const ratio = groups.length && integrity.words >= minWords
      ? (semantic + 0.4 * (covered - semantic)) / groups.length
      : 0
    return {
      id: criterion.id,
      label: `${criterion.label} — ${covered}/${groups.length} evidence groups covered (${semantic} in analytical sentences)`,
      weight: criterion.weight,
      passed: ratio >= 0.99,
      earnedRatio: ratio,
    }
  })
  const total = checks.reduce((s, x) => s + x.weight, 0) || 1
  const earned = checks.reduce((s, x) => s + x.weight * (x.earnedRatio ?? (x.passed ? 1 : 0)), 0)
  let score = Math.round((earned / total) * 100)
  // Anti-stuffing cap: a stuffed or copied-brief report cannot pass.
  if (integrity.stuffing) score = Math.min(score, 49)
  if (opts.certGate && integrity.sections < 3) score = Math.min(score, 59)
  // Too-fast paste gate: a 300+ word cert report arriving faster
  // than sustained human drafting (>180 wpm incl. thinking time,
  // or <90s outright) cannot pass this attempt, however good the
  // text is. It is gated, not merely flagged for review.
  const gates: string[] = []
  if (opts.certGate && integrity.tooFast) {
    score = Math.min(score, 49)
    gates.push('too-fast paste gate: report arrived faster than it could be drafted in the timed window — start a fresh attempt and write inside it')
  }
  const withinWindow = opts.withinWindow ?? true
  const passed = score >= capstone.passMark && !integrity.stuffing && !integrity.tooFast && withinWindow
  const feedback = integrity.words < minWords
    ? `Your report is ${integrity.words} words — ${opts.certGate ? 'a timed certification capstone needs at least 300' : 'a capstone report needs at least 150'} words of real analysis before evidence scoring applies. Use the deliverable sections as headings and cite evidence under each.`
    : integrity.stuffing
      ? `Integrity check: this reads as keyword-stuffed or prompt-echoed (${integrity.reasons.join('; ')}), so the score is capped below the pass line. Rewrite as analysis: one claim per sentence, evidence cited, reasoning shown.`
      : gates.length
        ? `Integrity gate: ${gates.join('; ')}. This attempt is capped below the pass line.`
        : !withinWindow
          ? 'Submitted outside the timed window, so this attempt cannot satisfy the certification gate. Start a fresh timed attempt and submit inside the window.'
          : deterministicFeedback(capstone.title, score, checks)
  return {
    ok: true, score, passed, checks, run: null, feedback, feedbackSource: 'deterministic',
    integrity,
    ...(gates.length ? { gates } : {}),
    ...(opts.certGate ? { certGate: { trackCode: capstone.trackCode, timedMinutes: capstone.timedMinutes, elapsedSec: opts.elapsedSec ?? null, withinWindow } } : {}),
  }
}

// ------------------------------------------------------------------
// Timed capstone attempts — server-issued, HMAC-signed, DB-persisted
// single-use windows (ExamAttempt with mode='capstone').
//   • Production REQUIRES SOC_SESSION_SALT (fail-closed; no public
//     hardcoded fallback secret). Outside production a process-local
//     CSPRNG secret is generated once at runtime.
//   • Persisting the row lets serverGuideGate() enforce Guide OFF
//     during any live capstone regardless of client flags/headers.
//   • Atomic status='open'→'submitted' transition prevents replay.
//   • Two consecutive failed attempts inside 24h trigger a cooldown.
// ------------------------------------------------------------------
let ephemeralDevCapstoneSecret: string | null = null

function capstoneSecret(): string {
  const configured = process.env.SOC_SESSION_SALT?.trim()
  if (configured && configured.length >= 16) return configured
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SOC_SESSION_SALT must be set (min 16 chars) in production to sign timed capstone tokens.')
  }
  if (!ephemeralDevCapstoneSecret) {
    ephemeralDevCapstoneSecret = randomBytes(32).toString('hex')
  }
  return ephemeralDevCapstoneSecret
}

function signCapstonePayload(payload: string): string {
  return createHmac('sha256', capstoneSecret()).update(payload).digest('base64url')
}

function makeCapstoneToken(actorId: string, capstoneId: string, startedAt: number, deadlineAt: number, jti: string, attemptId?: string): string {
  const parts = [actorId, capstoneId, startedAt, deadlineAt, jti, ...(attemptId ? [attemptId] : [])]
  const payload = parts.join('.')
  return `${Buffer.from(payload).toString('base64url')}.${signCapstonePayload(payload)}`
}

export interface CapstoneAttemptToken {
  token: string
  attemptId?: string
  capstoneId: string
  trackCode: string
  startedAt: number
  deadlineAt: number
  timedMinutes: number
  reused?: boolean
}

export function issueCapstoneAttempt(actorId: string, capstoneId: string, now = Date.now()): CapstoneAttemptToken | null {
  const capstone = capstoneById(capstoneId)
  if (!capstone) return null
  const startedAt = now
  const deadlineAt = now + capstone.timedMinutes * 60_000
  const jti = randomBytes(8).toString('hex')
  return {
    token: makeCapstoneToken(actorId, capstoneId, startedAt, deadlineAt, jti),
    capstoneId, trackCode: capstone.trackCode, startedAt, deadlineAt, timedMinutes: capstone.timedMinutes,
  }
}

export function verifyCapstoneAttempt(
  actorId: string, capstoneId: string, token: string, now = Date.now(),
): { ok: boolean; elapsedSec: number | null; withinWindow: boolean; jti?: string; attemptId?: string; error?: string } {
  const [body, sig] = token.split('.')
  if (!body || !sig) return { ok: false, elapsedSec: null, withinWindow: false, error: 'Missing timed-attempt token. Start the timed attempt first.' }
  let payload = ''
  try { payload = Buffer.from(body, 'base64url').toString('utf8') } catch { /* fall through */ }
  const expected = signCapstonePayload(payload)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, elapsedSec: null, withinWindow: false, error: 'Timed-attempt token failed verification.' }
  }
  const [tokenActor, tokenCapstone, startedRaw, deadlineRaw, jti, attemptId] = payload.split('.')
  if (tokenActor !== actorId || tokenCapstone !== capstoneId) {
    return { ok: false, elapsedSec: null, withinWindow: false, error: 'Timed-attempt token does not match this learner/capstone.' }
  }
  const startedAt = Number(startedRaw)
  const deadlineAt = Number(deadlineRaw)
  const elapsedSec = Math.max(0, Math.round((now - startedAt) / 1000))
  return { ok: true, elapsedSec, withinWindow: now <= deadlineAt, jti, ...(attemptId ? { attemptId } : {}) }
}

const CAPSTONE_COOLDOWN_MS = 24 * 60 * 60 * 1000
const CAPSTONE_FAILS_BEFORE_COOLDOWN = 2

export async function startCapstoneAttemptFor(
  actor: { id: string },
  capstoneId: string,
  now = Date.now(),
): Promise<{ ok: true; attempt: CapstoneAttemptToken } | { ok: false; status: number; error: string; cooldownUntil?: number }> {
  const capstone = capstoneById(capstoneId)
  if (!capstone) return { ok: false, status: 404, error: 'Unknown capstone.' }
  const { db } = await import('@/lib/db')
  const { isLiveCapstoneAttempt } = await import('../pbq/exam-shape')
  const rows = await db.examAttempt.findMany({
    where: { userId: actor.id, examId: capstoneId, mode: 'capstone' },
    orderBy: { startedAt: 'desc' },
  })
  // Reuse active live window if already running; expire any stale open rows.
  for (const r of rows) {
    if (r.status !== 'open') continue
    const live = isLiveCapstoneAttempt(r, now)
    if (live.live) {
      const startedAt = r.startedAt.getTime()
      const deadlineAt = startedAt + capstone.timedMinutes * 60_000
      return {
        ok: true,
        attempt: {
          token: makeCapstoneToken(actor.id, capstoneId, startedAt, deadlineAt, r.seed, r.id),
          attemptId: r.id, capstoneId, trackCode: capstone.trackCode,
          startedAt, deadlineAt, timedMinutes: capstone.timedMinutes, reused: true,
        },
      }
    }
    await db.examAttempt.updateMany({
      where: { id: r.id, userId: actor.id, status: 'open' },
      data: {
        status: 'submitted', score: 0, total: 100, passed: false,
        submittedAt: new Date(now), durationSec: Math.round((now - r.startedAt.getTime()) / 1000),
      },
    })
  }
  // Enforce cooldown: 2 consecutive failed submitted attempts inside 24h.
  const recentSubmitted = rows.filter((r) => r.status === 'submitted').slice(0, CAPSTONE_FAILS_BEFORE_COOLDOWN)
  if (recentSubmitted.length >= CAPSTONE_FAILS_BEFORE_COOLDOWN && recentSubmitted.every((r) => !r.passed)) {
    const newest = Math.max(...recentSubmitted.map((r) => (r.submittedAt ?? r.startedAt).getTime()))
    const until = newest + CAPSTONE_COOLDOWN_MS
    if (until > now) {
      return {
        ok: false, status: 429, cooldownUntil: until,
        error: `Capstone cooldown active until ${new Date(until).toISOString()} after ${CAPSTONE_FAILS_BEFORE_COOLDOWN} consecutive failed attempts.`,
      }
    }
  }
  const jti = randomBytes(12).toString('hex')
  const startedAt = now
  const deadlineAt = now + capstone.timedMinutes * 60_000
  const row = await db.examAttempt.create({
    data: {
      id: randomUUID(),
      userId: actor.id,
      examId: capstoneId,
      mode: 'capstone',
      seed: jti,
      served: JSON.stringify({ trackCode: capstone.trackCode, timedMinutes: capstone.timedMinutes }),
      startedAt: new Date(startedAt),
    },
  })
  return {
    ok: true,
    attempt: {
      token: makeCapstoneToken(actor.id, capstoneId, startedAt, deadlineAt, jti, row.id),
      attemptId: row.id, capstoneId, trackCode: capstone.trackCode,
      startedAt, deadlineAt, timedMinutes: capstone.timedMinutes,
    },
  }
}

export async function hasLiveCapstoneFor(actorId: string, capstoneId: string, now = Date.now()): Promise<boolean> {
  const { db } = await import('@/lib/db')
  const { isLiveCapstoneAttempt } = await import('../pbq/exam-shape')
  const rows = await db.examAttempt.findMany({
    where: { userId: actorId, examId: capstoneId, mode: 'capstone', status: 'open' },
  })
  return rows.some((r) => isLiveCapstoneAttempt(r, now).live)
}

export async function consumeCapstoneAttemptFor(
  actor: { id: string },
  capstoneId: string,
  token: string,
  now = Date.now(),
): Promise<{ ok: boolean; elapsedSec: number | null; withinWindow: boolean; attemptId?: string; error?: string }> {
  const verified = verifyCapstoneAttempt(actor.id, capstoneId, token, now)
  if (!verified.ok) return verified
  if (!verified.attemptId) {
    return { ok: false, elapsedSec: null, withinWindow: false, error: 'Timed-attempt token is not bound to a server attempt. Start a fresh timed attempt.' }
  }
  const { db } = await import('@/lib/db')
  const capstone = capstoneById(capstoneId)
  if (!capstone) return { ok: false, elapsedSec: null, withinWindow: false, error: 'Unknown capstone.' }
  const row = await db.examAttempt.findUnique({ where: { id: verified.attemptId } })
  if (!row || row.userId !== actor.id || row.examId !== capstoneId || row.mode !== 'capstone') {
    return { ok: false, elapsedSec: null, withinWindow: false, error: 'Timed capstone attempt not found for this learner.' }
  }
  if (row.seed !== verified.jti) {
    return { ok: false, elapsedSec: null, withinWindow: false, error: 'Timed-attempt token mismatch.' }
  }
  if (row.status !== 'open') {
    return { ok: false, elapsedSec: null, withinWindow: false, error: 'This timed-attempt token has already been used. Start a fresh attempt.' }
  }
  const startedMs = row.startedAt.getTime()
  const deadlineMs = startedMs + capstone.timedMinutes * 60_000
  const elapsedSec = Math.max(0, Math.round((now - startedMs) / 1000))
  const withinWindow = now <= deadlineMs + 60_000
  // Atomic single-use transition — concurrent replays fail here.
  const claimed = await db.examAttempt.updateMany({
    where: { id: row.id, userId: actor.id, status: 'open' },
    data: { status: 'submitted', submittedAt: new Date(now), durationSec: elapsedSec, total: 100, passed: false, score: 0 },
  })
  if (claimed.count === 0) {
    return { ok: false, elapsedSec: null, withinWindow: false, error: 'This timed-attempt token has already been used. Start a fresh attempt.' }
  }
  return { ok: true, elapsedSec, withinWindow, attemptId: row.id }
}

export async function finalizeCapstoneAttemptScore(actorId: string, attemptId: string, score: number, passed: boolean): Promise<void> {
  const { db } = await import('@/lib/db')
  await db.examAttempt.updateMany({
    where: { id: attemptId, userId: actorId, mode: 'capstone' },
    data: { score: Math.round(score), passed },
  }).catch(() => {})
}

// ------------------------------------------------------------------
// AI semantic judge — post-submission GRADING for the cert gate.
// This is assessment, not coaching: it runs only after submit,
// returns a bounded adjustment, and can never rescue a stuffed
// report or a deterministic score below 60. Guide OFF is preserved
// because nothing is revealed before submission.
// ------------------------------------------------------------------
export async function aiCapstoneJudge(args: {
  title: string
  report: string
  deterministicScore: number
  checks: CheckOutcome[]
  integrity: CapstoneIntegrity
  userId?: string
  userRole?: string | null
  isGuest?: boolean
  budgetChecked?: boolean
}): Promise<{ adjustment: number; source: string; verdict: string } | null> {
  if (args.integrity.stuffing || args.deterministicScore < 60) return null
  try {
    const { aiChatDetailed } = await import('../ai')
    const result = await aiChatDetailed({
      system: 'You are a strict SOC capstone examiner. Judge semantic quality only: are claims supported by cited evidence, is reasoning sound, are scope/containment/impact addressed? Keyword lists without analysis score low. Reply with ONLY JSON: {"adjustment": <integer -15..10>, "verdict": "<one sentence>"}',
      user: `Capstone: ${args.title}\nDeterministic rubric score: ${args.deterministicScore}/100\nChecks: ${args.checks.map((c) => `${c.label}=${c.passed ? 'pass' : 'partial'}`).join('; ')}\nReport:\n${args.report.slice(0, 6000)}`,
      prefer: 'nvidia',
      guideMode: 'guided',
      timeoutMs: 30_000,
      userId: args.userId,
      userRole: args.userRole,
      isGuest: args.isGuest,
      budgetChecked: args.budgetChecked,
    })
    const match = result.text?.match(/\{[\s\S]*\}/)
    if (!match) return null
    const parsed = JSON.parse(match[0]) as { adjustment?: unknown; verdict?: unknown }
    const adjustment = Math.max(-15, Math.min(10, Math.round(Number(parsed.adjustment) || 0)))
    const source = result.provider === 'zai' ? 'glm' : (result.provider ?? 'deterministic')
    return { adjustment, source, verdict: String(parsed.verdict ?? '').slice(0, 300) }
  } catch {
    return null
  }
}

// ------------------------------------------------------------------
// AI feedback — Guide ON only (route enforces), ladder + fallback
// ------------------------------------------------------------------

export async function aiFeedback(args: {
  title: string
  score: number
  checks: CheckOutcome[]
  submissionExcerpt: string
  userId?: string
  userRole?: string | null
  isGuest?: boolean
  budgetChecked?: boolean
}): Promise<{ feedback: string; source: string }> {
  const fallback = deterministicFeedback(args.title, args.score, args.checks)
  try {
    const { aiChatDetailed } = await import('../ai')
    const missed = args.checks.filter((x) => !x.passed).map((x) => x.label).join('; ') || 'none'
    const result = await aiChatDetailed({
      system: 'You are a SOC Academy tutor giving feedback on a simulated training lab. Be specific, kind and brief (under 180 words). Never invent evidence the learner did not cite. The deterministic score is final; do not re-grade.',
      user: `Lab/capstone: ${args.title}\nDeterministic score: ${args.score}/100\nChecks not yet earned: ${missed}\nLearner submission excerpt:\n${args.submissionExcerpt.slice(0, 3000)}\n\nGive feedback: what was strong, the single most valuable fix, and one concrete next step.`,
      prefer: 'nvidia',
      guideMode: 'guided',
      timeoutMs: 30_000,
      userId: args.userId,
      userRole: args.userRole,
      isGuest: args.isGuest,
      budgetChecked: args.budgetChecked,
    })
    if (result.text?.trim()) {
      const source = result.provider === 'zai' ? 'glm' : (result.provider ?? 'deterministic')
      return { feedback: result.text.trim().slice(0, 4000), source }
    }
  } catch {
    // fall through to deterministic — feedback must never hard-fail
  }
  return { feedback: fallback, source: 'deterministic' }
}

export const LAB_COUNTS = { labs: ACADEMY_LABS.length, capstones: ACADEMY_CAPSTONES.length }
