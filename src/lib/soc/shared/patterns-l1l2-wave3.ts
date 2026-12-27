// ============================================================
// v603 wave 3 — L1/L2 ALERT WAVE 3 (the 1000-distinct-types mandate).
//
// 36 new PatternSpecs: 18 detection stories, each with a TP template
// AND a same-observable benign twin — the bank's pairing discipline.
// Every story was chosen against the FULL 743-template bank + the 641
// distinct behaviour fingerprints to occupy GENUINELY EMPTY detection
// space (the distinctness rule: detection logic + telemetry source +
// attacker/benign behaviour + evidence pivots + analyst decision all
// differ from every existing template).
//
// The 18 stories and why each is NEW (no existing lane shares the
// source + behaviour + decision):
//   1  uc-tollfraud-intl-transfer   VoIP CDR: calls to premium-intl
//                                  range minutes after a voice-phish
//                                  report (toll fraud, not BEC and
//                                  not the phone-pretext templates)
//   2  uc-voicemail-pin-brute       voicemail PIN guesses from an
//                                  off-hours session, mailbox holds
//                                  exec bridge details
//   3  ot-historian-write-spike     PI Historian receiving writes
//                                  from an ENGINEERING workstation
//                                  outside the SCADA control VLAN
//   4  ot-gateway-firmware-push     OT gateway firmware pushed from
//                                  the IT jump host, unsigned, off
//                                  maintenance window
//   5  db-bulk-select-pii           DAM: finance-app service account
//                                  SELECTs {n1}K customer rows at
//                                  02:xx — never SELECTed before
//   6  db-ddl-after-hours           schema change + new view + grant
//                                  executed by a human account at
//                                  03:xx (DBAs use change tickets)
//   7  vault-secret-read-flood      Vault: one token read {n1}
//                                  production secrets in {mins}
//                                  minutes across namespaces
//   8  vault-policy-delete          Vault ACL policy deleted then
//                                  a new token minted with the old
//                                  policy's scope
//   9  backup-immutability-off      S3 Object Lock / immutability
//                                  switched OFF on the nightly repo
//                                  then a retention drop
//  10  backup-restore-to-new-host   backup restore issued to a host
//                                  that never held the dataset (data
//                                  staging under a restore disguise)
//  11  pki-ca-selfsign-rogue        internal CA signed a cert for a
//                                  look-alike of the SSO domain
//                                  from a non-CA admin account
//  12  pki-cert-export-privkey      the wildcard TLS private key was
//                                  exported from the CA store by a
//                                  web-team account (never before)
//  13  print-hr-docs-offhours      print server: {n1} payroll-batch
//                                  documents printed by a contract
//                                  account at 01:xx to a visitor
//                                  floor printer
//  14  itsm-change-forged           change ticket CHG-{n2} approved
//                                  AFTER the firewall change it
//                                  "authorises" was already pushed
//                                  (backdated ticket)
//  15  scim-deprovision-lag        SCIM: terminated user kept 3
//                                  active SaaS entitlements {n1}
//                                  days past the HR termination date
//  16  flag-kill-switch-flicked    feature flag "mfa_stepup_bypass"
//                                  flipped ON for a tenant by an
//                                  account with no deploy record
//  17  pam-session-out-of-safe      PAM checkout of the break-glass
//                                  root safe without an incident
//                                  reference; session ran {mins} min
//  18  repo-branch-protection-drop  GitHub: branch protection on
//                                  release/* removed 4 minutes
//                                  before a force-push rewrote
//                                  CI workflow files
//
// Registration is automatic (compilePattern): LEVEL_FIT, KEY_META,
// frequency class and difficulty stamp at import time, exactly like
// waves 1-2. All stories are L1/L2 (easy|medium) — no L3 content.
// ============================================================
import type { PatternSpec } from './patterns'

export const L1L2_WAVE3_PATTERNS: PatternSpec[] = [

  // ---------------- 1. UC toll fraud after voice phish ----------------
  {
    key: 'p2-uc-tollfraud-intl-transfer', type: 'Toll Fraud', source: 'VoIP/PSTN', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'UC-TOLLFRAID-INTL-PREMIUM', zone: 'Voice edge', role: 'Session Border Controller + CDR', confidence: 'High', device: 'Cisco UC CDR fraud monitor' },
    titles: ['{mins} minutes of premium-international calls from {user}\'s extension', 'Toll-fraud burst: {n1} intl calls to one premium range after hours', 'Extension {user} forwarded then dialled premium-intl {n1} times', 'Voice-fraud pattern: reported phish call, then premium-intl dialling'],
    description: 'Extension {user} at {company} received a reported voice-phishing call, then the CDR shows call-forwarding enabled and {n1} international calls to a single premium range totalling {mins} minutes within the hour — the classic toll-fraud kill chain: social-engineer the pin, forward the extension, dial premium numbers.',
    rawLog: 'ts={sha8} uc_cdr rule=UC-TOLLFRAID-INTL-PREMIUM ext={user} site={host} fwd_enabled=true fwd_target={ext} calls={n1} dest_range="premium-intl-{n2}" total_min={mins} window_min=60 first_report="voice-phish ticket VT-{n3}" after_hours=yes pin_change=no',
    mitreId: 'T1566.004', mitreName: 'Phishing: Spearphishing Voice', mitreTactic: 'Initial Access',
    triageGuide: 'Toll fraud rides a social-engineered PIN plus unconditional forwarding. Check the reported voice-phish ticket first, kill the forward, reset the PIN from the console, and pull the CDR for the premium range — the money is per-minute and already spent.',
    why: 'The phish report and the dialling burst are one story: the reported call is the credential capture, the forward is the persistence, the premium range is the monetisation.',
    actions: ['Disable call forwarding on the extension from the UC console', 'Reset the voicemail/extension PIN', 'Correlate the voice-phish report ticket with the CDR window', 'Block the premium-intl range at the SBC', 'Total the minutes and hand the toll figure to finance'],
  },
  {
    key: 'p1-uc-roaming-test-call-batch', type: 'Toll Fraud', source: 'VoIP/PSTN', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'UC-TOLLFRAID-INTL-PREMIUM', zone: 'Voice edge', role: 'Session Border Controller + CDR', confidence: 'Low', device: 'Cisco UC CDR fraud monitor' },
    titles: ['Roaming SIM test-call batch to the intl lab range (WO-{n2})', 'Telecom lab dialling premium-range test numbers under change control', '{n1} intl test calls from the UC lab — work order attached', 'Premium-range calls from lab extension, all under WO-{n2}'],
    description: 'The toll-fraud rule fired on {n1} international calls from {company}\'s telecom lab extension {user} — but the destination is the carrier\'s own test range, the batch sits inside work order WO-{n2} (SBC forwarding test), and every call is under 2 minutes with the lab\'s historical test-call shape.',
    rawLog: 'ts={sha8} uc_cdr rule=UC-TOLLFRAID-INTL-PREMIUM ext={user} site={host} calls={n1} dest_range="carrier-test-{n2}" total_min={mins} window_min=240 work_order="WO-{n2}" after_hours=no pattern="matches prior quarterly test" fwd_enabled=yes fwd_target="lab-sbc-{n3}"',
    mitreId: 'T1566.004', mitreName: 'Phishing: Spearphishing Voice', mitreTactic: 'Initial Access',
    triageGuide: 'A lab extension dialling a carrier test range under a work order with the historical quarterly shape is the rule working on legitimate telecom testing. Verify the work order, confirm the destination is the carrier test range, close.',
    why: 'The discriminator: the destination is the carrier\'s own test block and the batch carries a work order — toll fraud dials premium ranges for minutes, tests dial for seconds.',
    actions: ['Verify work order WO-{n2} and its SBC test scope', 'Confirm the destination range is the carrier test block', 'Compare call durations against the quarterly test history', 'Close with the work-order reference'],
  },

  // ---------------- 2. Voicemail PIN brute ----------------
  {
    key: 'p2-uc-voicemail-pin-brute', type: 'Toll Fraud', source: 'VoIP/PSTN', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'scanner', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'UC-VM-PIN-BRUTE', zone: 'Voice edge', role: 'Voicemail system', confidence: 'High', device: 'Voicemail platform auth log' },
    titles: ['Voicemail PIN guesses on the exec-bridge mailbox from one number', '{n1} failed voicemail logins then a success on {user}\'s mailbox', 'Exec voicemail brute-force: {n1} PIN attempts, one success', 'Off-hours voicemail compromise on the executive-bridge mailbox'],
    description: 'The voicemail platform logged {n1} failed PIN attempts against {user}\'s mailbox from a single external number at {company}, then a success. The mailbox holds the standing executive bridge dial-in and PIN — a mailbox compromise here hands over the bridge, not just messages.',
    rawLog: 'ts={sha8} uc_vm rule=UC-VM-PIN-BRUTE mailbox={user} site={host} attempts={n1} failures={n1} success=yes src_number={ext} window_min={mins} after_hours=yes mailbox_role="exec-bridge-{n3}" pin_age=unchanged',
    mitreId: 'T1110.003', mitreName: 'Brute Force: Password Spraying', mitreTactic: 'Credential Access',
    triageGuide: 'The success after the guess burst is the compromise signal. Lock the mailbox, reset the PIN, force the bridge credentials to rotate, and check whether the bridge was dialled from the attacker number after the success.',
    why: 'Voicemail PINs are rarely rotated and the exec-bridge details turn a nuisance mailbox into an eavesdropping channel on leadership calls.',
    actions: ['Lock the mailbox and reset the voicemail PIN', 'Rotate the executive bridge dial-in credentials', 'Pull the CDR: any calls from the attacker number after the success?', 'Block the source number at the SBC', 'Check sibling exec mailboxes for the same source number'],
  },
  {
    key: 'p1-uc-vm-self-lockout-wave', type: 'Toll Fraud', source: 'VoIP/PSTN', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'False Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'UC-VM-PIN-BRUTE', zone: 'Voice edge', role: 'Voicemail system', confidence: 'Low', device: 'Voicemail platform auth log' },
    titles: ['Return-from-holiday voicemail PIN lockouts ({n1} mailboxes)', 'Monday voicemail lockout wave — users forgot new PINs', 'PIN-change rollout drove {n1} failed voicemail logins', 'Post-reset voicemail failures: PIN policy change, not brute force'],
    description: 'The PIN-brute rule fired on {n1} mailboxes at {company} — but every mailbox shows 3-4 failures and a lockout with NO success, all on the first business morning after the quarterly PIN-policy reset, all from the users\' own registered numbers. The platform\'s lockout at 3 did its job.',
    rawLog: 'ts={sha8} uc_vm rule=UC-VM-PIN-BRUTE wave=pin-policy-reset-{n2} mailboxes={n1} failures_avg=3.4 success=no src="registered numbers" window_min={mins} lockout=yes after_hours=no pin_age="reset 1d ago"',
    mitreId: 'T1110.003', mitreName: 'Brute Force: Password Spraying', mitreTactic: 'Credential Access',
    triageGuide: 'Three-and-four failure lockouts with zero successes, all from registered numbers, the morning after a forced PIN reset is the helpdesk-lockout pattern, not an attack. Confirm the PIN-policy change, confirm zero successes, close as noise and point users at the reset portal.',
    why: 'The discriminator: failures WITHOUT a success, from registered numbers, against a known policy reset — brute force ends in a success, forgetfulness ends in a lockout.',
    actions: ['Confirm the PIN-policy reset date against the failure wave', 'Verify zero successful logins across the wave', 'Confirm sources are the users\' registered numbers', 'Close as helpdesk-noise and notify the service desk of the lockout wave'],
  },

  // ---------------- 3. OT historian write spike ----------------
  {
    key: 'p2-ot-historian-write-spike', type: 'OT Process Anomaly', source: 'OT/Historian', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'OT-HIST-WRITE-NONSCADA', zone: 'OT/ICS segment', role: 'PI Historian (data archive)', confidence: 'High', device: 'Historian write-path anomaly watch' },
    titles: ['Historian accepting writes from an engineering VLAN host', 'Non-control-VLAN host wrote {n1} tags into the historian', 'Historian write spike from {host} — outside the SCADA boundary', 'Engineering workstation pushing {n1} tag writes to the OT archive'],
    description: 'The PI Historian at {company} accepted {n1} tag writes from {host} on the ENGINEERING VLAN — a segment with no business writing to the data archive. Only the SCADA control VLAN and the registered interfaces write tags; everything else on the write path is either a misconfiguration or a foothold.',
    rawLog: 'ts={sha8} historian rule=OT-HIST-WRITE-NONSCADA src={host} vlan="eng-workstations" writes={n1} tags="line-temp, batch-weight, valve-psi" window_min={mins} write_path="direct OPC bridge-{n3}" expected_writers="scada-vlan only" change_ticket=none',
    mitreId: 'T0883', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'An unregistered writer on the historian write path means someone bridged into OT. Isolate the host from the OT VLAN first, then find how it got write access — interface credentials, a forgotten bridge, or an exposed OPC endpoint. Preserve the tag list: falsified process data is an integrity incident.',
    why: 'The historian is the OT memory: writes from outside the control VLAN falsify the record every later investigation relies on, which is exactly why the write path is the monitored surface.',
    actions: ['Isolate {host} from the OT VLAN at the ICS firewall', 'Freeze the affected tag set and export the pre-write values', 'Trace the write path: which interface credentials did the host use?', 'Hunt the engineering VLAN for the initial access', 'Notify the control engineers — integrity of the batch record is now suspect'],
  },
  {
    key: 'p1-ot-historian-interface-cutover', type: 'OT Process Anomaly', source: 'OT/Historian', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'OT-HIST-WRITE-NONSCADA', zone: 'OT/ICS segment', role: 'PI Historian (data archive)', confidence: 'Low', device: 'Historian write-path anomaly watch' },
    titles: ['Historian writes from the standby interface during the cutover (CHG-{n2})', 'Interface failover: standby bridge wrote tags under change control', 'Documented interface cutover triggered the write-origin rule', 'Standby-to-active historian interface switch, CHG-{n2} attached'],
    description: 'The write-origin rule fired during {company}\'s historian interface cutover under change CHG-{n2}: the standby bridge (registered, on file with the historian admin) moved to active and wrote {n1} tags for {mins} minutes until the primary returned. The rule cannot see change windows — the origin is legitimate, the timing is the ticket.',
    rawLog: 'ts={sha8} historian rule=OT-HIST-WRITE-NONSCADA src={host} vlan="standby-interface" writes={n1} window_min={mins} change_ticket="CHG-{n2}" interface="registered bridge-{n3}" cutover="planned failover" post_cutover="primary active, writes returned"',
    mitreId: 'T0883', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'A registered standby interface writing during a planned cutover with a change ticket is the benign face of the write-origin rule. Verify the ticket names the standby interface, confirm the primary resumed, close with the CHG reference.',
    why: 'The discriminator: the writer is a REGISTERED interface (the rule alerts on unregistered origins), and the window matches a planned change — attackers do not file cutover tickets.',
    actions: ['Verify CHG-{n2} names the standby interface cutover', 'Confirm the interface is registered with the historian admin', 'Confirm the primary interface resumed writes', 'Close with the CHG reference'],
  },

  // ---------------- 4. OT gateway firmware push ----------------
  {
    key: 'p2-ot-gateway-firmware-push', type: 'OT Process Anomaly', source: 'OT/Historian', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Endpoint Security', rule: 'OT-GW-FIRMWARE-UNSIGNED', zone: 'OT/ICS segment', role: 'Protocol gateway (IT/OT boundary)', confidence: 'High', device: 'OT gateway integrity watch' },
    titles: ['Unsigned firmware pushed to protocol gateway {host} from the IT jump host', 'OT gateway firmware flash outside the maintenance window', 'Gateway {host}: firmware image signed by no vendor key, pushed at 02:xx', 'IT-to-OT firmware transfer with no signature and no change ticket'],
    description: 'Protocol gateway {host} — the device translating between {company}\'s IT and OT networks — received a firmware image from the IT jump host at 02:{n3}, signed by NO vendor key, with no change ticket and no vendor advisory referencing it. The gateway is the single most privileged device on the boundary: reflash it and you own the translation layer.',
    rawLog: 'ts={sha8} otgw rule=OT-GW-FIRMWARE-UNSIGNED target={host} pushed_from="it-jump-01" image="fw-{n2}.bin" vendor_signature=missing window="outside maintenance" change_ticket=none advisory=none flash_result=accepted',
    mitreId: 'T0867', mitreName: 'System Firmware', mitreTactic: 'Persistence',
    triageGuide: 'An unsigned firmware acceptance on the IT/OT boundary is a persistence play on the most trusted device in the plant. Sever the IT-to-OT path at the ICS firewall, capture the pushed image for diff against vendor firmware, and treat the jump host as compromised until proven otherwise.',
    why: 'Gateway firmware compromise survives reinstalls and hides inside the protocol translation — no IT-side EDR can see it, which is why the push itself is the alert.',
    actions: ['Block IT-to-OT push traffic at the ICS firewall', 'Capture fw-{n2}.bin and diff against the vendor-signed baseline', 'Quarantine and forensically image it-jump-01', 'Verify the gateway\'s running image against the vendor baseline', 'Notify plant operations before any restart — process safety first'],
  },
  {
    key: 'p1-ot-gateway-vendor-patch', type: 'OT Process Anomaly', source: 'OT/Historian', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'OT-GW-FIRMWARE-UNSIGNED', zone: 'OT/ICS segment', role: 'Protocol gateway (IT/OT boundary)', confidence: 'Low', device: 'OT gateway integrity watch' },
    titles: ['Vendor-signed gateway patch under maintenance window MW-{n2}', 'Protocol gateway patch: vendor signature valid, advisory ADV-{n3}', 'Scheduled OT patch push signed by the vendor key', 'Gateway firmware updated inside MW-{n2} — signature verified'],
    description: 'The firmware watch fired on gateway {host} at {company}: the image carries a VALID vendor signature, the push sits inside maintenance window MW-{n2} with the matching vendor advisory ADV-{n3}, and the engineering runbook references the patch train. The signature check is the rule\'s own discriminator.',
    rawLog: 'ts={sha8} otgw rule=OT-GW-FIRMWARE-UNSIGNED target={host} pushed_from="ot-patch-server" image="fw-{n2}.bin" vendor_signature="valid (vendor root)" advisory="ADV-{n3}" window="inside MW-{n2}" runbook="patch-train-{n3}" flash_result=accepted',
    mitreId: 'T0867', mitreName: 'System Firmware', mitreTactic: 'Persistence',
    triageGuide: 'Vendor-signed firmware inside the maintenance window with the advisory attached is the patch train doing exactly what the rule wants vendors to do. Verify the signature result, match the advisory, close with the MW reference.',
    why: 'The rule exists to force a signature check; when the signature is valid and the window is booked, the alert is the program verifying itself.',
    actions: ['Verify the vendor signature result in the flash record', 'Match ADV-{n3} against the vendor advisory feed', 'Confirm the push came from the OT patch server', 'Close with the MW-{n2} reference'],
  },

  // ---------------- 5. DAM bulk Pii SELECT ----------------
  {
    key: 'p2-db-bulk-select-pii', type: 'Database Anomaly', source: 'Database Audit', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'DAM-BULK-SELECT-PII-OFFHOURS', zone: 'Database tier', role: 'Customer-data warehouse', confidence: 'High', device: 'Database activity monitoring' },
    titles: ['Finance-app service account pulled {n1}K customer rows at 02:xx', 'Bulk PII SELECT by an account that never SELECTed before', '{n1}K-row customer export from the warehouse at 02:{n3}', 'Service account {user} read PAN/PII columns it never touches'],
    description: 'Service account {user} — the finance app\'s runtime identity — issued a SELECT touching {n1} thousand customer rows including PAN/PII columns at {company} at 02:{n3}. In 90 days of DAM history this account has never run a bulk SELECT: it does row-at-a-time lookups, never column scans. Someone is using the app credential for bulk extraction.',
    rawLog: 'ts={sha8} dam rule=DAM-BULK-SELECT-PII-OFFHOURS db="cust-wh-{n3}" principal={user} host={host} rows={n1} columns="pan,pii_phone,pii_email" window_min={mins} prior_90d="no bulk SELECT" query="SELECT ... FROM cust_master" session_source={int}',
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'A runtime identity suddenly doing bulk column scans means the credential left its process. Rotate the app secret immediately, kill the session, and diff the query shape against the app\'s ORM fingerprint — hand-written SELECTs from a service account are the tell.',
    why: 'Service accounts are trusted precisely because their behaviour is boring; the first bulk SELECT in 90 days is the loudest signal DAM can produce.',
    actions: ['Kill the database session and rotate the finance-app secret', 'Diff the query text against the app\'s ORM query fingerprint', 'Trace the session source: which host/IP held the credential?', 'Scope: did the account touch other namespaces in the window?', 'Count the rows: the figure feeds the breach assessment'],
  },
  {
    key: 'p1-db-quarterly-recon-query', type: 'Database Anomaly', source: 'Database Audit', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'DAM-BULK-SELECT-PII-OFFHOURS', zone: 'Database tier', role: 'Customer-data warehouse', confidence: 'Low', device: 'Database activity monitoring' },
    titles: ['Quarterly reconciliation sweep over customer master ({n1}K rows)', 'Finance recon job read the full customer table — ticket FIN-{n2}', 'Scheduled bulk SELECT under the quarterly-close ticket', 'Reconciliation read: {n1}K rows, FIN-{n2}, same shape as last quarter'],
    description: 'The bulk-SELECT rule fired on {user} at {company}: the read is the quarterly reconciliation sweep under ticket FIN-{n2}, the query shape matches the last four quarters exactly, the window is the finance-close calendar slot, and the job runs from the registered recon host {host}.',
    rawLog: 'ts={sha8} dam rule=DAM-BULK-SELECT-PII-OFFHOURS db="cust-wh-{n3}" principal={user} host={host} rows={n1} ticket="FIN-{n2}" window_min={mins} query="recon sweep (hash matches prior quarters)" shape="matches last 4 quarterly closes" source="registered recon host"',
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'The reconciliation sweep IS a bulk PII read — the rule cannot see finance calendars. Verify the ticket, hash-match the query against prior quarters, confirm the registered host, close as the designed quarterly read.',
    why: 'The discriminator: ticket + query-shape history + registered host. Attackers with a stolen credential do not reuse the exact query text of four prior quarters.',
    actions: ['Verify ticket FIN-{n2} against the finance-close calendar', 'Hash-compare the query against the prior four quarterly sweeps', 'Confirm the session came from the registered recon host', 'Close with the FIN ticket reference'],
  },

  // ---------------- 6. DB DDL after hours ----------------
  {
    key: 'p2-db-ddl-after-hours', type: 'Database Anomaly', source: 'Database Audit', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'DAM-DDL-HUMAN-AFTERHOURS', zone: 'Database tier', role: 'Production OLTP database', confidence: 'High', device: 'Database activity monitoring' },
    titles: ['03:xx schema change + grant by a HUMAN account on prod', 'After-hours DDL: new view, then a SELECT grant to an app role', 'Human principal ran CREATE VIEW + GRANT at 03:{n3} — no ticket', 'Prod schema change by {user}: DBAs use tickets, this has none'],
    description: 'Human account {user} executed CREATE VIEW and a SELECT GRANT on the production OLTP database at {company} at 03:{n3}. DBAs deploy DDL exclusively through the change pipeline (CI service identity + ticket); a HUMAN principal running DDL after hours with no ticket means either a rogue admin or a stolen admin session setting up a quieter read path.',
    rawLog: 'ts={sha8} dam rule=DAM-DDL-HUMAN-AFTERHOURS db="prod-oltp-{n3}" principal={user} host={host} ddl="CREATE VIEW v_{n2} AS SELECT ...; GRANT SELECT ON v_{n2} TO app_ro" after_hours=yes ticket=none prior="human DDL: 2 in 12 months (both ticketed)"',
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    triageGuide: 'The new view + grant pair is a backdoor read path: create a narrow view over interesting columns, grant it to a role nothing watches. Diff the view definition against the schema repo, revoke the grant, disable the account, and check the login path — stolen session or rogue credential.',
    why: 'After-hours human DDL is rare enough that every instance is worth a ticket; the view-then-grant shape is the classic low-noise exfil preparation.',
    actions: ['Capture and diff the view definition against the schema repo', 'Revoke the grant and drop the view', 'Disable {user} and revoke active sessions', 'Reconstruct the login: source IP, MFA state, jump host?', 'Check the app_ro role\'s membership for recent additions'],
  },
  {
    key: 'p1-db-emergency-hotfix-ddl', type: 'Database Anomaly', source: 'Database Audit', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'DAM-DDL-HUMAN-AFTERHOURS', zone: 'Database tier', role: 'Production OLTP database', confidence: 'Low', device: 'Database activity monitoring' },
    titles: ['Emergency hotfix DDL under INC-{n2} (Sev-1 index rebuild)', 'On-call DBA ran the Sev-1 hotfix change — INC-{n2} attached', 'After-hours DDL with the emergency incident ticket INC-{n2}', 'Human DDL under a Sev-1: index rebuild, change pre-approved verbally'],
    description: 'The after-hours DDL rule fired on {user} at {company} — the on-call DBA executing the emergency hotfix under incident INC-{n2} (Sev-1 query timeout storm): the DDL is the index rebuild the incident response approved, the incident ticket pre-dates the DDL by {mins} minutes, and the post-change verification query is in the log.',
    rawLog: 'ts={sha8} dam rule=DAM-DDL-HUMAN-AFTERHOURS db="prod-oltp-{n3}" principal={user} host={host} ddl="CREATE INDEX ... REBUILD" after_hours=yes ticket="INC-{n2} (Sev-1)" incident_age_min={mins} post_change="verification query in log" prior="on-call rotation account"',
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    triageGuide: 'Emergency DDL under a Sev-1 ticket opened BEFORE the change is the documented break-glass path. Verify the incident, confirm the DDL matches the incident\'s remediation note, confirm the verification query ran, close with the INC reference.',
    why: 'The discriminator: the ticket precedes the change and the DDL matches the incident remediation — backdated rogue DDL shows the ticket AFTER the change.',
    actions: ['Confirm INC-{n2} was opened before the DDL timestamp', 'Match the DDL text against the incident remediation note', 'Confirm the post-change verification query ran', 'Close with the INC reference'],
  },

  // ---------------- 7. Vault secret read flood ----------------
  {
    key: 'p2-vault-secret-read-flood', type: 'Secrets Anomaly', source: 'Secrets Vault', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'VAULT-READ-FLOOD-NAMESPACE', zone: 'Secrets plane', role: 'Production secrets namespaces', confidence: 'High', device: 'Vault audit log' },
    titles: ['One token read {n1} production secrets in {mins} minutes', 'Token swept prod/{app}, prod/db and prod/pay namespaces', 'Secrets enumeration: {n1} reads across namespaces by one token', 'Vault token read every secret in the prod tree — no app does that'],
    description: 'A single Vault token at {company} read {n1} production secrets across prod/{app}, prod/db and prod/pay in {mins} minutes. Legitimate app tokens read their OWN namespace paths at startup; a cross-namespace sweep by one token is credential harvesting — someone turned a leaked app token into an estate-wide secret dump.',
    rawLog: 'ts={sha8} vault rule=VAULT-READ-FLOOD-NAMESPACE token="hvs.{n2}..." principal={user} host={host} reads={n1} namespaces="prod/{app},prod/db,prod/pay" window_min={mins} prior_30d="single-namespace reads only" paths="kv2 sweep"',
    mitreId: 'T1555', mitreName: 'Credentials from Password Stores', mitreTactic: 'Credential Access',
    triageGuide: 'Revoke the token FIRST (it is actively harvesting), then find the leak: which app owned the token, where did its config live, what else holds tokens in the same place. Rotate every secret the token read — reads are already compromise.',
    why: 'The read flood is the credential-access endgame inside the secrets plane: one token crossing namespace boundaries has no application reason to exist.',
    actions: ['Revoke the token immediately (it is mid-sweep)', 'Rotate every secret in the read list — reads count as compromise', 'Identify the owning app and how its token leaked (config, CI var, image)', 'Sweep the leak location for sibling tokens', 'Export the read list for the blast-radius note'],
  },
  {
    key: 'p1-vault-seeder-bootstrap', type: 'Secrets Anomaly', source: 'Secrets Vault', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'VAULT-READ-FLOOD-NAMESPACE', zone: 'Secrets plane', role: 'Production secrets namespaces', confidence: 'Low', device: 'Vault audit log' },
    titles: ['Platform bootstrap-seeder read {n1} secrets (deploy DEP-{n2})', 'Namespace migration: seeder populated the new Vault tree', 'Vault bootstrap sweep under deploy DEP-{n2} — registered job', 'Disaster-recovery seed run: {n1} reads, deploy-train identity'],
    description: 'The read-flood rule fired on the bootstrap-seeder service identity at {company}: it read {n1} secrets across namespaces under deploy DEP-{n2} — the platform team\'s namespace migration seeding the new Vault tree from the old one. The seeder is registered for exactly this, the deploy ticket matches, and the reads stop at the deploy\'s end time.',
    rawLog: 'ts={sha8} vault rule=VAULT-READ-FLOOD-NAMESPACE token="hvs.seeder-{n2}" principal="bootstrap-seeder" host={host} reads={n1} namespaces="prod tree" window_min={mins} deploy="DEP-{n2} (namespace migration)" job="registered seeder" reads_stop="deploy end time"',
    mitreId: 'T1555', mitreName: 'Credentials from Password Stores', mitreTactic: 'Credential Access',
    triageGuide: 'A REGISTERED seeder identity doing a documented migration sweep is the rule\'s benign twin: same shape, registered actor. Verify the deploy, verify the seeder registration, confirm reads stopped at deploy end, close.',
    why: 'The discriminator: a registered job identity with a deploy ticket whose reads end on schedule — attacker sweeps end when the token is revoked, not on a calendar.',
    actions: ['Verify deploy DEP-{n2} and its migration scope', 'Confirm bootstrap-seeder is a registered Vault job identity', 'Confirm reads stopped at the deploy end time', 'Close with the DEP reference'],
  },

  // ---------------- 8. Vault policy delete ----------------
  {
    key: 'p2-vault-policy-delete', type: 'Secrets Anomaly', source: 'Secrets Vault', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'VAULT-POLICY-DELETE-TOKENMINT', zone: 'Secrets plane', role: 'Vault ACL policies', confidence: 'High', device: 'Vault audit log' },
    titles: ['ACL policy deleted, then a token minted with the old scope', 'Vault policy {n2}-prod-ro removed by {user}, new token in {mins} min', 'Policy-delete + token-mint pair on the Vault ACL', 'Someone deleted the audit-anchored policy and minted a scoped token'],
    description: 'Vault policy deletion by {user} at {company}, followed {mins} minutes later by a token mint carrying the deleted policy\'s exact capability set. The delete-then-mint pair is privilege laundering: remove the policy that names what it grants, mint a token that exercises the same capabilities with no policy left to audit against.',
    rawLog: 'ts={sha8} vault rule=VAULT-POLICY-DELETE-TOKENMINT policy="{n2}-prod-ro" deleted_by={user} host={host} gap_min={mins} token_minted=yes capabilities="read: prod/{app}/*" delete_source={int} approver=none ticket=none',
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    triageGuide: 'Restore the policy from the VCS source of truth, revoke the minted token, then answer the identity question: {user} has admin on the ACL namespace — stolen session or insider? The delete source and the mint source must both be traced.',
    why: 'Vault policies are the audit anchor for what a token may do; deleting one while minting a token with its shape erases the reference document for the grant.',
    actions: ['Restore the policy from the Terraform/VCS source of truth', 'Revoke the minted token by accessor', 'Trace both the delete and the mint to their session sources', 'Rotate the {user} credential and revoke its sessions', 'Diff the token capabilities against the deleted policy in the note'],
  },
  {
    key: 'p1-vault-policy-cleanup', type: 'Secrets Anomaly', source: 'Secrets Vault', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'VAULT-POLICY-DELETE-TOKENMINT', zone: 'Secrets plane', role: 'Vault ACL policies', confidence: 'Low', device: 'Vault audit log' },
    titles: ['Dead-policy cleanup sweep under CHG-{n2} ({n1} stale policies)', 'Quarterly Vault hygiene: unused policies removed, zero tokens minted', 'Policy-deprecation train CHG-{n2}: deletes only, VCS shows all unused', 'Vault policy cleanup — 90-day usage report attached, no mints'],
    description: 'The delete-then-mint rule fired on {user} at {company} during the quarterly Vault hygiene sweep CHG-{n2}: {n1} policies DELETED, zero tokens MINTED. The 90-day usage report shows every deleted policy with zero bindings, and the VCS commit removing them pre-dates the sweep.',
    rawLog: 'ts={sha8} vault rule=VAULT-POLICY-DELETE-TOKENMINT sweep="quarterly-hygiene-{n2}" policies_deleted={n1} tokens_minted=0 operator={user} host={host} change_ticket="CHG-{n2}" usage_report="all deleted: 0 bindings 90d" vcs_commit="pre-dates sweep"',
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    triageGuide: 'Deletes with ZERO mints under a change ticket whose VCS commit pre-dates the sweep is the hygiene pattern — the rule exists for the delete+mint PAIR. Verify the usage report, confirm zero mints, close with the CHG reference.',
    why: 'The discriminator: the mint half of the pair is absent. Cleanup deletes unused policies; laundering needs the token.',
    actions: ['Verify CHG-{n2} and its VCS commit precede the sweep', 'Confirm tokens_minted=0 in the window', 'Spot-check the 90-day usage report for the deleted set', 'Close with the CHG reference'],
  },

  // ---------------- 9. Backup immutability off ----------------
  {
    key: 'p2-backup-immutability-off', type: 'Backup Integrity', source: 'Backup Platform', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'BKP-IMMUTABLE-OFF-RETENTION-DROP', zone: 'Backup infrastructure', role: 'Nightly repository (immutable)', confidence: 'High', device: 'Backup platform audit + object-lock watch' },
    titles: ['Object Lock disabled on the nightly repo, retention cut {n1} days later', 'Immutability OFF on backup repo {host}, then the retention shrank', 'Ransomware staging: backup immutability dropped before anything else', 'Object Lock removed + retention 90->7 on the corporate backup tree'],
    description: 'The immutability watch fired at {company}: Object Lock was disabled on the nightly backup repository {host}, and {n1} days later the retention window shrank from 90 to 7. This is the documented ransomware pre-flight sequence — degrade the backups FIRST, encrypt the estate second. No change ticket covers either action.',
    rawLog: 'ts={sha8} bkp rule=BKP-IMMUTABLE-OFF-RETENTION-DROP repo={host} operator={user} object_lock="enabled->disabled" retention="90d->7d" gap_days={n1} change_ticket=none source={int} prior_90d="no immutability changes" alert_stage="pre-encryption staging"',
    mitreId: 'T1490', mitreName: 'Inhibit System Recovery', mitreTactic: 'Impact',
    triageGuide: 'Treat the estate as under pre-attack: re-enable Object Lock with COMPLIANCE mode immediately (that is the whole point of immutable backups), restore the 90-day retention, and assume the operator credential is compromised — the encryption wave is typically days behind the immutability change.',
    why: 'Every modern ransomware playbook starts by making backups deletable; the immutability watch is the earliest possible tripwire in the whole kill chain.',
    actions: ['Re-enable Object Lock in COMPLIANCE mode on every repository', 'Restore the 90-day retention window', 'Rotate the {user} credential and revoke its sessions', 'Hunt the estate for the encryption precursors (shadow copies, AV tampering)', 'Escalate to IR immediately — this is staging, not theory'],
  },
  {
    key: 'p1-backup-migration-objectlock', type: 'Backup Integrity', source: 'Backup Platform', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'BKP-IMMUTABLE-OFF-RETENTION-DROP', zone: 'Backup infrastructure', role: 'Nightly repository (immutable)', confidence: 'Low', device: 'Backup platform audit + object-lock watch' },
    titles: ['Provider migration CHG-{n2}: immutability moved to the new tree', 'Object Lock transition under the backup-provider change ticket', 'Backup migration: old repo unlocked, new repo locked COMPLIANCE', 'CHG-{n2} migration path — retention preserved on the destination'],
    description: 'The immutability watch fired during {company}\'s backup-provider migration under CHG-{n2}: the OLD repository\'s Object Lock was released as the final migration step AFTER the new tree verified locked in COMPLIANCE mode with the full 90-day retention. The ticket documents exactly this order of operations.',
    rawLog: 'ts={sha8} bkp rule=BKP-IMMUTABLE-OFF-RETENTION-DROP repo={host} operator={user} object_lock="old-repo: released post-migration" new_repo="locked COMPLIANCE, retention 90d verified" change_ticket="CHG-{n2}" order_of_ops="documented: new locked BEFORE old released" migration_verified=yes',
    mitreId: 'T1490', mitreName: 'Inhibit System Recovery', mitreTactic: 'Impact',
    triageGuide: 'Lock the NEW tree FIRST, release the old one SECOND is the only safe migration order — verify the ticket documents it and the new-repo lock is confirmed, then close. If the order were reversed, this would be a different conversation.',
    why: 'The discriminator: the new repository is already locked with full retention when the old one releases. Ransomware staging releases locks with nothing to replace them.',
    actions: ['Verify the new repo carries Object Lock COMPLIANCE + 90d retention', 'Confirm CHG-{n2} documents the new-first order of operations', 'Confirm the migration verification completed', 'Close with the CHG reference'],
  },

  // ---------------- 10. Backup restore to new host ----------------
  {
    key: 'p2-backup-restore-to-new-host', type: 'Backup Integrity', source: 'Backup Platform', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'BKP-RESTORE-UNREGISTERED-HOST', zone: 'Backup infrastructure', role: 'Restore operations', confidence: 'High', device: 'Backup platform audit' },
    titles: ['Full customer-dataset restore to a host that never held it', 'Restore of the {app} dataset landed on an unregistered host', 'Backup restore issued to {host} — no prior backup relationship', 'Dataset staging under a restore disguise: {n1}GB to a new host'],
    description: 'A full restore of the {app} production dataset ({n1} GB) was issued at {company} to host {host} — a machine with no prior backup relationship to that dataset, no change ticket, and a restore initiated from a session {mins} minutes after the operator logged in from an unusual source. Restores are the quietest bulk-data export channel: the platform does the moving.',
    rawLog: 'ts={sha8} bkp rule=BKP-RESTORE-UNREGISTERED-HOST dataset="{app}-prod-full" size_gb={n1} target={host} operator={user} prior_relationship=none change_ticket=none operator_login_min_ago={mins} session_source={int} restore_state=completed',
    mitreId: 'T1005', mitreName: 'Data from Local System', mitreTactic: 'Collection',
    triageGuide: 'Kill the restored dataset first (it is sitting on an unmanaged host), then work the operator identity: restore rights plus an unusual login is the stolen-credential pattern using the backup platform as the exfil pipe. The destination host must be treated as compromised.',
    why: 'Nobody watches restores — they look like recovery. An unregistered destination turns the most trusted data-moving operation into staging.',
    actions: ['Isolate {host} and quarantine the restored dataset', 'Revoke {user}\'s restore rights and rotate the credential', 'Trace the operator login: source, MFA state, geolocation', 'Check whether the restored dataset was archived or shipped onward', 'Review restore-audit history for other unregistered destinations'],
  },
  {
    key: 'p1-backup-dr-restore-drill', type: 'Backup Integrity', source: 'Backup Platform', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'BKP-RESTORE-UNREGISTERED-HOST', zone: 'Backup infrastructure', role: 'Restore operations', confidence: 'Low', device: 'Backup platform audit' },
    titles: ['DR drill restore to the sandbox host under RUN-{n2}', 'Quarterly disaster-recovery exercise: full restore to the DR target', 'Registered DR-restore of the {app} dataset (drill RUN-{n2})', 'DR drill: restore target is the documented recovery sandbox'],
    description: 'The unregistered-restore rule fired on {company}\'s quarterly DR drill: the full {app} dataset restored to the DR sandbox host {host} under drill run RUN-{n2}. The host is the DOCUMENTED DR recovery target (registered for exactly this), the drill schedule matches last quarter\'s, and the restore completed inside the drill window.',
    rawLog: 'ts={sha8} bkp rule=BKP-RESTORE-UNREGISTERED-HOST dataset="{app}-prod-full" size_gb={n1} target={host} operator="dr-drill-svc" run="RUN-{n2}" target_role="documented DR sandbox" drill_schedule="matches prior quarterly" restore_state=completed change_ticket="DR-PLAN-{n3}"',
    mitreId: 'T1005', mitreName: 'Data from Local System', mitreTactic: 'Collection',
    triageGuide: 'A restore to the DOCUMENTED DR sandbox under a registered drill identity with the DR plan ticket is the recovery exercise the platform exists for. Verify the host is the registered DR target, verify the drill identity, close with the RUN reference.',
    why: 'The discriminator: the destination is registered in the DR plan — the rule alerts on restore relationships, and DR targets have one by definition.',
    actions: ['Verify {host} is the DR-plan-registered recovery target', 'Verify the dr-drill service identity and drill schedule', 'Confirm the DR-PLAN-{n3} ticket covers the exercise', 'Close with the RUN reference'],
  },

  // ---------------- 11. Internal PKI rogue cert ----------------
  {
    key: 'p2-pki-ca-selfsign-rogue', type: 'Certificate Anomaly', source: 'Internal PKI', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'PKI-CA-SS-LOOKALIKE-SAN', zone: 'PKI plane', role: 'Internal certificate authority', confidence: 'High', device: 'CA audit + certificate-transparency watch' },
    titles: ['Internal CA signed a cert whose SAN is a look-alike of the SSO domain', 'Rogue issuance: sso-{n2}.corp look-alike signed by a non-CA account', 'CA issued a TLS cert for the off-by-one SSO hostname', 'Issuing-account anomaly: template ESC-{n3}, domain one character off'],
    description: 'The internal CA at {company} issued a TLS certificate whose subject-alternative name is sso-{n2}.corp.example — one character off the real SSO host — requested by account {user}, which holds NO CA-officer role and has never requested an issuance before. The look-alike SAN plus an unauthorised requester is the credential-harvesting setup: a corporate-trusted padlock on a fake login.',
    rawLog: 'ts={sha8} pki rule=PKI-CA-SS-LOOKALIKE-SAN template="TLS-ESC-{n3}" san="sso-{n2}.corp.example" requested_by={user} host={host} requester_role="no CA-officer role" prior_issuances=0 domain_distance="one character from real SSO host" signature="chained to internal root (browser-trusted)"',
    mitreId: 'T1656', mitreName: 'Impersonation', mitreTactic: 'Credential Access',
    triageGuide: 'Revoke the certificate at the CA immediately (trust chains live until revoked), then find the access path: {user} should never have reached the issuing template — an ESC-class AD-CS misconfiguration is the usual door. Every system that already trusted the cert needs the revocation pushed.',
    why: 'A CA-signed look-alike defeats every browser warning users are trained to fear; the issuance event is the only place this attack is visible.',
    actions: ['Revoke the certificate and push the CRL/delta to all trust stores', 'Trace how {user} reached the issuing template (ESC-class misconfig?)', 'Rotate the {user} credential and revoke its sessions', 'Hunt for prior issuances under the same path (there are rarely just one)', 'Check whether the look-alike host answered anywhere on the network'],
  },
  {
    key: 'p1-pki-service-cert-renewal', type: 'Certificate Anomaly', source: 'Internal PKI', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'PKI-CA-SS-LOOKALIKE-SAN', zone: 'PKI plane', role: 'Internal certificate authority', confidence: 'Low', device: 'CA audit + certificate-transparency watch' },
    titles: ['Renewal wave: {n1} service certs re-issued on the 2-year cycle', 'Scheduled PKI renewal train REN-{n2} — auto-enrolled identities', 'CA issued {n1} certs to the service renewal group (expected shape)', 'Two-year service-certificate renewals under REN-{n2}, no look-alikes'],
    description: 'The CA-issuance watch fired on {company}\'s scheduled renewal train REN-{n2}: {n1} service certificates re-issued to the auto-enrolment group on the standard two-year cycle. Every SAN matches an existing registered service host exactly, every requester is the auto-enrolment identity, and the issuance shape matches the previous train.',
    rawLog: 'ts={sha8} pki rule=PKI-CA-SS-LOOKALIKE-SAN train="REN-{n2}" certs={n1} requester="auto-enrolment (NT Authority)" sans="all exact-match registered hosts" shape="matches previous renewal train" cycle="2-year standard" lookalikes=0',
    mitreId: 'T1656', mitreName: 'Impersonation', mitreTactic: 'Credential Access',
    triageGuide: 'Exact-match SANs from the auto-enrolment identity on the standard cycle is the PKI working as designed — the rule watches for look-alike distances, and this wave has none. Spot-check a few SANs against the inventory, close with the REN reference.',
    why: 'The discriminator: SAN distance. Renewals re-issue the SAME names; rogue issuances mint near-miss names.',
    actions: ['Spot-check sample SANs against the service inventory', 'Confirm the requester is the auto-enrolment identity for all {n1}', 'Confirm zero look-alike-distance SANs in the train', 'Close with the REN reference'],
  },

  // ---------------- 12. PKI private key export ----------------
  {
    key: 'p2-pki-cert-export-privkey', type: 'Certificate Anomaly', source: 'Internal PKI', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'PKI-WILDCARD-KEY-EXPORT', zone: 'PKI plane', role: 'TLS key store (CA-managed)', confidence: 'High', device: 'Key-store export audit' },
    titles: ['Wildcard TLS private key exported from the managed store', '*.corp.example key export by a web-team account — first ever', 'Private-key export on the wildcard cert: {user}, no ticket', 'Key material left the CA store — *.corp.example is now portable'],
    description: 'The private key for the WILDCARD certificate *.corp.example was exported from the CA-managed key store at {company} by account {user} — a web-team identity with no prior export in the store\'s entire audit history and no change ticket. Whoever holds a wildcard key can impersonate ANY host in the domain over TLS.',
    rawLog: 'ts={sha8} pki rule=PKI-WILDCARD-KEY-EXPORT cert="*.corp.example" operator={user} host={host} export=allowed prior_exports="0 in store history" change_ticket=none session_source={int} key_usage="TLS server auth" note="key material now external to store"',
    mitreId: 'T1552.004', mitreName: 'Unsecured Credentials: Private Keys', mitreTactic: 'Credential Access',
    triageGuide: 'A wildcard key export is a domain-wide impersonation capability walking out the door: reissue the wildcard (new key pair), redeploy to every consumer, and treat every prior TLS session as suspect for interception. The operator account is compromised until proven otherwise.',
    why: 'One exported wildcard key collapses the trust of every *.corp hostname simultaneously — the highest-value single object in the store.',
    actions: ['Reissue the wildcard certificate with a NEW key pair', 'Redeploy to every consumer and confirm the old key is deleted', 'Rotate the {user} credential and revoke its sessions', 'Trace the session: where did the export land?', 'Assess interception exposure for TLS sessions in the export window'],
  },
  {
    key: 'p1-pki-keyceremony-export', type: 'Certificate Anomaly', source: 'Internal PKI', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'PKI-WILDCARD-KEY-EXPORT', zone: 'PKI plane', role: 'TLS key store (CA-managed)', confidence: 'Low', device: 'Key-store export audit' },
    titles: ['Key-ceremony KC-{n2}: escrow export to the HSM cluster', 'Documented key-escrow export under the dual-control ceremony', 'Wildcard key escrowed to the HSM pair (KC-{n2}, two officers)', 'Key export under dual control — escrow ceremony, ticket attached'],
    description: 'The key-export watch fired during {company}\'s key ceremony KC-{n2}: the wildcard private key was exported to the ESCROW HSM pair under dual control — two PKI officers, both present, the ceremony ticket pre-dating the export, and the destination being the registered escrow cluster.',
    rawLog: 'ts={sha8} pki rule=PKI-WILDCARD-KEY-EXPORT cert="*.corp.example" operator="pki-officer-1 + pki-officer-2 (dual control)" ceremony="KC-{n2}" destination="registered escrow HSM pair" ticket_precedes_export=yes audit_witnessed=yes key_material="store -> escrow HSM only"',
    mitreId: 'T1552.004', mitreName: 'Unsecured Credentials: Private Keys', mitreTactic: 'Credential Access',
    triageGuide: 'A dual-control export to the REGISTERED escrow HSMs under a pre-dated ceremony ticket is exactly what key governance requires. Verify the two officers, the ceremony ticket, and the escrow destination, close with the KC reference.',
    why: 'The discriminator: dual control + registered destination + ticket-before-export. Rogue exports are single-operator, unregistered, unticketed.',
    actions: ['Verify both PKI officers in the ceremony record', 'Confirm the destination is the registered escrow HSM pair', 'Confirm the KC-{n2} ticket pre-dates the export', 'Close with the KC reference'],
  },

  // ---------------- 13. Print server off-hours payroll ----------------
  {
    key: 'p2-print-hr-docs-offhours', type: 'Print Exfiltration', source: 'Print Server', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Insider Threat', rule: 'PRINT-HR-DOCS-VISITOR-FLOOR', zone: 'Print infrastructure', role: 'Payroll batch print lane', confidence: 'High', device: 'Print-management audit' },
    titles: ['{n1} payroll documents printed to a visitor-floor printer at 01:xx', 'Contract account printed the payroll batch off-hours', 'Payroll print job rerouted to lobby printer by {user}', 'HR-batch print to the visitor floor: {n1} docs, no approval'],
    description: 'Print audit at {company} shows account {user} — a contract/agency identity — printing {n1} payroll-batch documents at 01:{n3} to a printer on the VISITOR floor, a destination with no prior HR print history. Paper is the exfiltration channel DLP never sees: the payroll batch left the building in a bag.',
    rawLog: 'ts={sha8} print rule=PRINT-HR-DOCS-VISITOR-FLOOR operator={user} host={host} jobs={n1} doc_class="payroll-batch" destination="lobby-visitor-{n2}" after_hours=yes prior="no HR print history for this account or printer" approval=none badge_time="on-site during window"',
    mitreId: 'T1567', mitreName: 'Exfiltration Over Web Service', mitreTactic: 'Exfiltration',
    triageGuide: 'Paper exfiltration is insider-signal: coordinate with HR BEFORE contacting the worker (order of operations matters for evidence), recover or account for every printed page, and pull the badge record — the contract worker was physically present during the window.',
    why: 'The visitor-floor destination plus the contract identity plus the hour is the insider fingerprint: nobody prints payroll to a lobby at 01:00 for business reasons.',
    actions: ['Preserve the print audit and badge records (chain of custody)', 'Coordinate with HR/Legal before any contact with {user}', 'Account for or recover the printed pages', 'Suspend the contract account\'s payroll-lane entitlement', 'Check the visitor-floor printer for other after-hours jobs'],
  },
  {
    key: 'p1-print-onboarding-pack-wave', type: 'Print Exfiltration', source: 'Print Server', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Insider Threat', rule: 'PRINT-HR-DOCS-VISITOR-FLOOR', zone: 'Print infrastructure', role: 'Payroll batch print lane', confidence: 'Low', device: 'Print-management audit' },
    titles: ['New-starter document packs printed to the branch printer (HR batch)', 'Onboarding-day print wave: {n1} welcome packs, HR lane', 'HR printed {n1} onboarding documents to the branch floor', 'Onboarding print: registered HR operator, business hours, welcome packs'],
    description: 'The print rule fired on an onboarding-day wave at {company}: registered HR operator {user} printed {n1} new-starter welcome packs to the branch printer during business hours. The doc class is onboarding (not payroll), the operator is the registered HR lane identity, and the wave matches the quarterly intake calendar.',
    rawLog: 'ts={sha8} print rule=PRINT-HR-DOCS-VISITOR-FLOOR operator={user} host={host} jobs={n1} doc_class="onboarding-welcome" destination="branch-3 printer" after_hours=no prior="matches quarterly intake calendar" approval="HR manager sign-off" wave_shape="matches prior intakes"',
    mitreId: 'T1567', mitreName: 'Exfiltration Over Web Service', mitreTactic: 'Exfiltration',
    triageGuide: 'Onboarding packs (not payroll) by the REGISTERED HR operator in business hours matching the intake calendar is the benign face of the doc-class watch. Verify the doc class and the intake calendar, close.',
    why: 'The discriminator: document class + operator identity + hours. Insider prints pick payroll value at hostile hours; HR prints welcome packs on intake day.',
    actions: ['Verify the doc class is onboarding, not payroll', 'Confirm the operator is the registered HR lane identity', 'Match the wave against the quarterly intake calendar', 'Close as HR-normal'],
  },

  // ---------------- 14. ITSM backdated change ticket ----------------
  {
    key: 'p2-itsm-change-forged', type: 'Change Fraud', source: 'ITSM/Ticketing', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'ITSM-CHANGE-AFTER-ACTION', zone: 'Change management', role: 'ITSM change workflow', confidence: 'High', device: 'ITSM audit + firewall change feed join' },
    titles: ['Change ticket approved AFTER the firewall edit it "authorises"', 'Backdated CHG-{n2}: pushed rule exists before the ticket', 'Firewall change pre-dates its own authorisation by {mins} min', 'Ticket written after the fact: the rule was already live'],
    description: 'The change-integrity join at {company} found firewall object change (rule {n2} permitting {int} to the payroll VLAN) live on the device BEFORE the authorising ticket CHG-{n2} existed — the ticket was created and approved {mins} minutes AFTER the push. Legitimate change is ticket-first; ticket-after is someone laundering an unauthorised edit through the workflow.',
    rawLog: 'ts={sha8} itsm rule=ITSM-CHANGE-AFTER-ACTION ticket="CHG-{n2}" object="fw rule {n2}: src={int} dst=payroll-vlan action=permit" device_live_at="{sha8}" ticket_created_after_min={mins} author={user} approver="same author (self-approved)" cab_record=none prior_90d="no after-action tickets"',
    mitreId: 'T1685', mitreName: 'Disable or Modify Tools', mitreTactic: 'Defense Impairment',
    triageGuide: 'Pull the firewall rule NOW (it is live and unauthorised), then work the author: self-approved after-action tickets mean the {user} credential could do both change AND approval — rotate it and audit every ticket that identity ever touched.',
    why: 'The change system is the last thing defenders expect to lie; an after-action ticket turns the audit trail itself into the attacker\'s alibi.',
    actions: ['Remove the unauthorised firewall rule immediately', 'Rotate the {user} credential and revoke its sessions', 'Audit every ticket authored or approved by {user}', 'Diff the device config against the CAB-approved baseline', 'Escalate: change-laundering implies an insider or stolen privileged access'],
  },
  {
    key: 'p1-itsm-emergency-change-retro', type: 'Change Fraud', source: 'ITSM/Ticketing', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'ITSM-CHANGE-AFTER-ACTION', zone: 'Change management', role: 'ITSM change workflow', confidence: 'Low', device: 'ITSM audit + firewall change feed join' },
    titles: ['Emergency change retro-documented under Sev-1 INC-{n2} (documented path)', 'Break-glass firewall fix: ticket opened minutes after, per policy', 'Emergency lane: rule pushed during the outage, INC-{n2} attached', 'After-action ticket matches the documented Sev-1 break-glass policy'],
    description: 'The after-action join fired on {company}\'s documented emergency lane: the break-glass firewall fix went live DURING Sev-1 incident INC-{n2} (outage), and the change ticket was opened {mins} minutes later per the emergency policy (retro-documentation within the hour, incident-linked, CAB-reviewed afterwards). The incident pre-dates the change.',
    rawLog: 'ts={sha8} itsm rule=ITSM-CHANGE-AFTER-ACTION ticket="CHG-{n2} (emergency lane)" linked_incident="INC-{n2} opened BEFORE change" gap_min={mins} policy="retro-doc within 60min allowed" cab_review="scheduled next CAB" author={user} approver="incident commander (separate identity)" device_change="matches incident remediation note"',
    mitreId: 'T1685', mitreName: 'Disable or Modify Tools', mitreTactic: 'Defense Impairment',
    triageGuide: 'Emergency lanes exist precisely because tickets cannot precede an outage fix. The policy allows retro-documentation: verify the INCIDENT pre-dates the change, the approver is a separate identity, and the CAB review is scheduled — then close.',
    why: 'The discriminator: an incident (not the ticket) pre-dates the change, a SEPARATE identity approves, and the emergency policy covers the gap. Forgery has no incident and no second approver.',
    actions: ['Verify INC-{n2} was opened before the change went live', 'Confirm the approver is a separate identity (incident commander)', 'Confirm the CAB review is on the schedule', 'Close as the documented emergency lane'],
  },

  // ---------------- 15. SCIM deprovision lag ----------------
  {
    key: 'p2-scim-deprovision-lag', type: 'Entitlement Anomaly', source: 'SCIM/Directory Sync', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'SCIM-TERM-LAG-ENTITLEMENT', zone: 'Identity plane', role: 'SCIM provisioning to SaaS estate', confidence: 'High', device: 'SCIM sync log + HR feed join' },
    titles: ['Terminated user kept {n3} SaaS entitlements {n1} days past exit', 'Deprovision gap: HR exit date passed, entitlements live', 'SCIM lag: {user} still provisioned in finance + code + vault lanes', 'Ex-employee access survived the termination date by {n1} days'],
    description: 'The HR-join at {company} shows {user} terminated {n1} days ago, but SCIM still shows active entitlements in {n3} SaaS lanes — including the finance and code-hosting tenants. Worse, the account had a sign-in YESTERDAY. Deprovision lag plus post-termination access is either a broken sync or a deliberately preserved backdoor.',
    rawLog: 'ts={sha8} scim rule=SCIM-TERM-LAG-ENTITLEMENT principal={user} hr_exit="{n1}d ago" entitlements_active={n3} lanes="finance,code,vault" last_signin="yesterday" sync_state="SCIM healthy, no deprovision task ever queued" paused_by="hold flag set by {user} on own account" signins_post_term=1',
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Persistence',
    triageGuide: 'Disable everywhere NOW (all {n3} tenants plus the directory), then investigate the hold flag: someone set a deprovision hold on the account — who, when, from where? Post-termination sign-ins are unauthorised access, full stop.',
    why: 'Access that survives termination is the cheapest persistence an attacker (or a departing insider) can buy; the hold-flag audit answers whether it was a bug or a choice.',
    actions: ['Disable the account in all {n3} tenants and the directory', 'Revoke tokens and active sessions in every lane', 'Audit the hold flag: who set it, when, from where', 'Timeline the post-termination sign-in: source, geo, MFA state', 'Sweep for other exits with the same lag pattern'],
  },
  {
    key: 'p1-scim-notice-period-entitlement', type: 'Entitlement Anomaly', source: 'SCIM/Directory Sync', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'SCIM-TERM-LAG-ENTITLEMENT', zone: 'Identity plane', role: 'SCIM provisioning to SaaS estate', confidence: 'Low', device: 'SCIM sync log + HR feed join' },
    titles: ['Notice-period entitlements per policy NP-{n2} (handover window)', 'HR feed flags the exit date; entitlements ride the notice period', 'Deprovision scheduled for the last day — entitlements legitimate', 'Notice-period access under the documented handover policy NP-{n2}'],
    description: 'The HR-join flagged {user} at {company}: HR recorded the resignation {n1} days ago, but policy NP-{n2} keeps entitlements through the notice period with the deprovision task auto-queued for the last working day. The sign-ins in the window came from the office network, and the handover plan is on file.',
    rawLog: 'ts={sha8} scim rule=SCIM-TERM-LAG-ENTITLEMENT principal={user} hr_state="resigned, notice period" policy="NP-{n2}: entitlements until last day" deprovision_task="queued for last working day" signins="office network, business hours" handover_plan="on file" hold_flag=none',
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Persistence',
    triageGuide: 'A QUEUED deprovision task under the notice-period policy with office-hours sign-ins is the documented handover path. Verify the queued task date and the handover plan, close as policy-normal.',
    why: 'The discriminator: the deprovision is scheduled, not blocked — lag becomes risk when the task never gets queued or someone holds it.',
    actions: ['Verify the deprovision task is queued for the last working day', 'Confirm the notice-period policy NP-{n2} applies', 'Confirm sign-ins are office-hours from corporate sources', 'Close as entitlements-by-policy'],
  },

  // ---------------- 16. Feature flag MFA bypass flip ----------------
  {
    key: 'p2-flag-mfa-bypass-flicked', type: 'AppSec Anomaly', source: 'Feature Flags', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Application & API Security', rule: 'FLAGS-SEC-FLAG-UNDEPLOYED-FLIP', zone: 'App delivery', role: 'Auth-critical flag platform', confidence: 'High', device: 'Feature-flag platform audit' },
    titles: ['mfa_stepup_bypass flag flipped ON by an account with no deploy record', 'Security flag changed without a deploy: {user}, tenant {n2}', 'Auth-critical flag ON for tenant {n2} — outside any release', 'mfa_stepup_bypass enabled: no pipeline event, no approver'],
    description: 'The auth-critical feature flag mfa_stepup_bypass was flipped ON for tenant {n2} at {company} by account {user} — which has NO deployment record for the service and no approver chain. Security flags are supposed to move only through the pipeline; a direct production flip by an unauthorised identity is someone buying themselves an MFA bypass for the next credential-stuffing wave.',
    rawLog: 'ts={sha8} flags rule=FLAGS-SEC-FLAG-UNDEPLOYED-FLIP flag="mfa_stepup_bypass" target="tenant-{n2}" from=false to=true operator={user} host={host} deploy_record=none approver=none pipeline_event=none operator_role="support-tier, not deploy" flag_class="auth-critical (locked to pipeline)"',
    mitreId: 'T1556', mitreName: 'Modify Authentication Process', mitreTactic: 'Credential Access',
    triageGuide: 'Flip the flag OFF first (it is a live MFA bypass), then lock the flag class to pipeline-only changes, then work the operator: how did a support-tier account write an auth-critical flag? Check tenant {n2} for logins that relied on the bypass in the ON window.',
    why: 'Auth flags are the application-layer equivalent of a firewall rule into the vault — the flip is the whole attack, everything after it just looks like users logging in.',
    actions: ['Flip mfa_stepup_bypass OFF for tenant {n2} immediately', 'Enforce the pipeline-only lock on the auth-critical flag class', 'Rotate the {user} credential and revoke its sessions', 'Review tenant {n2} logins during the ON window for bypass-reliant auth', 'Audit all auth-critical flag writes for the last 90 days'],
  },
  {
    key: 'p1-flag-canary-test-flip', type: 'AppSec Anomaly', source: 'Feature Flags', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Application & API Security', rule: 'FLAGS-SEC-FLAG-UNDEPLOYED-FLIP', zone: 'App delivery', role: 'Auth-critical flag platform', confidence: 'Low', device: 'Feature-flag platform audit' },
    titles: ['Canary test flip of the auth flag on staging tenant STG-{n2}', 'Documented canary: flag ON for the staging tenant only', 'mfa_stepup_bypass tested on STG-{n2} under QA-{n3}', 'Staging-tenant flag test: registered QA identity, documented change'],
    description: 'The auth-flag watch fired on {company}\'s canary procedure: mfa_stepup_bypass flipped ON for staging tenant STG-{n2} ONLY, by the registered QA automation identity, under the documented QA-{n3} test change with the flip reverting on schedule. Production tenants were untouched.',
    rawLog: 'ts={sha8} flags rule=FLAGS-SEC-FLAG-UNDEPLOYED-FLIP flag="mfa_stepup_bypass" target="STG-{n2} (staging)" from=false to=true operator="qa-automation (registered)" change="QA-{n3}" revert="scheduled + executed" prod_tenants=untouched window_min={mins} pattern="matches prior canary cycles"',
    mitreId: 'T1556', mitreName: 'Modify Authentication Process', mitreTactic: 'Credential Access',
    triageGuide: 'A staging-tenant canary by a registered automation identity with scheduled revert is the test discipline the flag platform expects. Verify the revert executed and production stayed untouched, close with the QA reference.',
    why: 'The discriminator: STAGING scope + registered operator + revert. The attack flips the flag on PRODUCTION with no revert; the test flips it on STG and puts it back.',
    actions: ['Confirm the target was the staging tenant only', 'Verify the scheduled revert executed', 'Confirm the operator is the registered QA automation identity', 'Close with the QA-{n3} reference'],
  },

  // ---------------- 17. PAM break-glass checkout sans incident ----------------
  {
    key: 'p2-pam-session-out-of-safe', type: 'Privileged Access Anomaly', source: 'PAM Vault', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'PAM-BREAKGLASS-NO-INCIDENT', zone: 'Privileged access plane', role: 'Break-glass root safe', confidence: 'High', device: 'PAM session audit' },
    titles: ['Break-glass root checked out with no incident reference', 'PAM: {user} took the break-glass safe for {mins} min, no INC', 'Break-glass checkout outside any incident or change window', 'Root safe session with zero justification — recording present'],
    description: 'Account {user} checked out the break-glass root safe at {company} and held a {mins}-minute session with NO incident reference, no change ticket, and no second-party approval. Every prior break-glass checkout in the audit trail carries an INC reference. The session recording exists — the question is what was done with unrestricted root.',
    rawLog: 'ts={sha8} pam rule=PAM-BREAKGLASS-NO-INCIDENT safe="breakglass-root" operator={user} host={host} duration_min={mins} incident_ref=none change_ref=none dual_approval=none prior_90d="every checkout INC-referenced" session_recording=present commands="to review" checkout_path="standard (no break-glass override)"',
    mitreId: 'T1078.002', mitreName: 'Valid Accounts: Domain Accounts', mitreTactic: 'Privilege Escalation',
    triageGuide: 'Review the session recording FIRST — unrestricted root for {mins} minutes can change anything. Then answer the identity question: {user} holds checkout rights but no legitimate reason fired. Rotate the target credentials the safe holds (assume the contents are burned) and suspend the operator\'s checkout rights.',
    why: 'Break-glass exists for fires; using it without one means either an emergency nobody declared or an attacker who found the most privileged door.',
    actions: ['Review the {mins}-minute session recording', 'Rotate every credential the break-glass safe holds', 'Suspend {user}\'s checkout rights pending review', 'Diff the touched systems against the last known-good state', 'Check whether any OTHER safe was checked out in the window'],
  },
  {
    key: 'p1-pam-firecall-verified', type: 'Privileged Access Anomaly', source: 'PAM Vault', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'PAM-BREAKGLASS-NO-INCIDENT', zone: 'Privileged access plane', role: 'Break-glass root safe', confidence: 'Low', device: 'PAM session audit' },
    titles: ['Sev-1 fire call: break-glass under INC-{n2}, verified break-glass', 'PAM checkout with the incident reference attached (INC-{n2})', 'Break-glass used during the Sev-1 outage — INC-{n2} on file', 'Emergency checkout verified: incident, dual approval, recording reviewed'],
    description: 'The break-glass watch fired at {company} on a checkout that DOES carry its justification: incident INC-{n2} (Sev-1) references the session, the incident commander\'s dual approval is in the audit, and the recording was reviewed and closed with the incident. The rule alerts on ALL break-glass events; this one followed the fire procedure.',
    rawLog: 'ts={sha8} pam rule=PAM-BREAKGLASS-NO-INCIDENT safe="breakglass-root" operator={user} host={host} duration_min={mins} incident_ref="INC-{n2} (Sev-1)" dual_approval="incident commander" recording_reviewed=yes prior="matches the fire-call procedure" target_systems="incident-affected only"',
    mitreId: 'T1078.002', mitreName: 'Valid Accounts: Domain Accounts', mitreTactic: 'Privilege Escalation',
    triageGuide: 'Break-glass with the incident reference, dual approval, and a reviewed recording IS the procedure. Verify the INC reference and the commander approval, confirm the recording review closed, close with the INC number.',
    why: 'The discriminator: the justification fields the rogue checkout leaves empty — incident, approver, reviewed recording — are all filled.',
    actions: ['Verify INC-{n2} and its severity', 'Confirm the incident commander dual approval', 'Confirm the session recording was reviewed', 'Close with the INC reference'],
  },

  // ---------------- 18. Repo branch protection drop + force-push ----------------
  {
    key: 'p2-repo-branch-protection-drop', type: 'Supply Chain Anomaly', source: 'Code Hosting', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Vulnerability', rule: 'REPO-PROTECT-DROP-FORCEPUSH-CI', zone: 'Source control', role: 'Release branches + CI workflows', confidence: 'High', device: 'Repository audit log' },
    titles: ['Branch protection removed 4 min before a force-push rewrote CI', 'release/* unprotected, then workflow files force-pushed', 'Protection drop + history rewrite on the deploy pipeline files', 'Someone unguarded the branch and rewrote the CI chain'],
    description: 'At {company}, branch protection on release/* was removed by {user}, and 4 minutes later a force-push rewrote {n1} CI workflow files on the branch — the files that run in every deploy. Removing protection to rewrite build pipelines is supply-chain staging: the next release ships whatever the rewritten workflows do.',
    rawLog: 'ts={sha8} repo rule=REPO-PROTECT-DROP-FORCEPUSH-CI branch="release/*" protection="removed by {user}" gap_to_forcepush_min=4 force_push="rewrote {n1} workflow files" changed_paths=".github/workflows/*" admin_bypass="used admin rights (no change ticket)" ci_runners="would execute on next release" review_required=was_true',
    mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Persistence',
    triageGuide: 'Revert the force-push and restore protection IMMEDIATELY (the branch feeds releases), then diff the rewritten workflows against the last protected commit — the payload is usually a secrets-dump step or a runner change. Treat the {user} admin credential as compromised and audit everything else it touched.',
    why: 'The protection-drop is the attacker telling you the change could not survive review — that is why the 4-minute gap is the alert, not the push itself.',
    actions: ['Revert the force-push to the last protected commit', 'Restore branch protection (reviews + no force-push)', 'Diff the rewritten workflows against the pre-push state', 'Rotate the {user} credential and audit its admin actions', 'Sweep releases built since the push for the rewritten workflows'],
  },
  {
    key: 'p1-repo-history-scrub-authorized', type: 'Supply Chain Anomaly', source: 'Code Hosting', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Vulnerability', rule: 'REPO-PROTECT-DROP-FORCEPUSH-CI', zone: 'Source control', role: 'Release branches + CI workflows', confidence: 'Low', device: 'Repository audit log' },
    titles: ['Secret-scrub rewrite on the legacy repo (CHG-{n2}, GRC-mandated)', 'History rewrite under the secret-leak remediation ticket', 'Force-push scrubbing a leaked PAT — CHG-{n2}, workflows untouched', 'GRC-mandated history scrub: secrets removed, CI files byte-identical'],
    description: 'The protection-drop watch fired at {company} on a LEGITIMATE procedure: history rewrite CHG-{n2} (GRC-mandated secret-scrub of a leaked token in old commits) required a temporary protection lift on the legacy repo. The protection was restored within the ticket window, and the diff shows ONLY commit-message/secret changes — the {n1} workflow files are byte-identical.',
    rawLog: 'ts={sha8} repo rule=REPO-PROTECT-DROP-FORCEPUSH-CI branch="legacy/alpha" change="CHG-{n2} (GRC secret-scrub)" protection_lift_window_min={mins} protection_restored=yes force_push="secret-scrub only" workflow_diff="byte-identical" operator="platform-svc (registered)" approver="GRC + platform lead"',
    mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Persistence',
    triageGuide: 'A ticketed secret-scrub with restored protection and BYTE-IDENTICAL workflow files is the remediation the GRC process demands. Verify the diff shows no pipeline changes and the protection came back inside the window, close with the CHG reference.',
    why: 'The discriminator: the rewritten CONTENT. Secret scrubs touch commits; pipeline attacks touch workflows — and the workflow diff is empty here.',
    actions: ['Verify the workflow-file diff is byte-identical', 'Confirm protection was restored inside the CHG window', 'Verify the CHG-{n2} GRC mandate and dual approval', 'Close with the CHG reference'],
  },
]
