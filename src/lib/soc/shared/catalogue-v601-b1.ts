// ============================================================
// v60.1 P1B.2 — CATALOGUE BATCH 1: Identity & Access + Email
// (22 attack templates + 18 noise templates = 40)
//
// New-template recipe (same as the core catalogue): key, type,
// source, severity, weight, gen(ctx) with narrative description,
// 5-tuple network context, raw log, MITRE mapping, triageGuide,
// why, actions, enrichment. Metadata (category/rule/zone/role/
// confidence/device) lands in KEY_META_B1 below, exported and
// merged into the shared registry by templates.ts.
//
// Patterns only: no real victim or company names, no real IOCs.
// External IPs come from the RFC 5737 documentation ranges already
// pooled in ids.ts; domains are fictional.
// ============================================================
import type { AlertTemplate } from './templates'
import { rr, pick, hex, logTs, intHost, intUser, extPick, domPick, enrichmentFor } from './catalogue-v601-helpers'
import type { ChainContext } from './ids'
import type { AlertContent } from './templates'

const eport = () => rr(40000, 65000)

// helper: standard build with sensible defaults for identity/email alerts
function mk(
  key: string, type: string, source: string, severity: AlertContent['severity'], weight: number,
  gen: (ctx?: ChainContext) => AlertContent,
): AlertTemplate {
  return { key, type, source, severity, weight, gen }
}

export const BATCH1_TEMPLATES: AlertTemplate[] = [
  // ---------------- IDENTITY & ACCESS — ATTACK ----------------
  mk('aitm-session-theft', 'Session Theft', 'IAM', 'Critical', 6, (ctx) => {
    const extIp = extPick(ctx)
    const victimUser = intUser(ctx)
    // v67(b): the gap is drawn ONCE in [3,12] and shared by prose and log —
    // prose and rawLog can never disagree (the pre-merge fix over the zip's
    // fixed 600s log gap vs random prose gap).
    const gapMin = rr(3, 12)
    return {
    type: 'Session Theft', source: 'IAM', severity: 'Critical',
    title: 'Adversary-in-the-middle phishing stole a session token',
    description: `Identity provider flagged a sign-in from ${extIp} using a VALID session token issued only ${gapMin} minutes earlier from a different country and ASN. The token was replayed through an AiTM proxy — the user never entered credentials on the attacker page; the whole authenticated session was lifted.`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(6)}","event":"session_token_replay","upn":"${victimUser}@corp.example","token_issued_at":"${logTs(6 + gapMin * 60)}","issued_country":"DE","replay_country":"${pick(['SG', 'NL', 'US'])}","asn_diff":true,"mfa_satisfied":"yes (token inherits)","user_agent":"Mozilla/5.0 (Windows NT 10.0)","proxy_chain":"residential"}`,
    mitreId: 'T1557', mitreName: 'Adversary-in-the-Middle', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'Token replay means MFA was already satisfied — do not trust "MFA passed". Revoke ALL refresh tokens and session cookies for the account, then hunt for mailbox rules and OAuth grants created after the replay instant.',
    why: 'A session token minted in one country appearing from another ASN minutes later is a replay, not travel — the user cannot move that fast, and MFA does not re-challenge a stolen token. This is the modern phishing endgame: the credentials are irrelevant, the session is the prize.',
    actions: ['Revoke all sessions and refresh tokens for the account', 'Reset password and re-enroll MFA', 'Audit mailbox rules and OAuth app grants created since the replay', 'Block the replay ASN at the identity provider'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('asrep-roasting', 'Kerberos Abuse', 'SIEM', 'High', 5, (ctx) => {
    const victimUser = intUser(ctx)
    const smallCount = rr(4,18)
    return {
    type: 'Kerberos Abuse', source: 'SIEM', severity: 'High',
    title: 'AS-REP roastable accounts enumerated and cracked',
    description: `Kerberos AS-REP requests without pre-authentication against ${smallCount} accounts on dc-01. The responses (encrypted with crackable keys) were exfiltrated — offline password guessing follows. Accounts targeted: ${victimUser} and service principals with no pre-auth requirement.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.5', srcPort: eport(), dstPort: 88, protocol: 'Kerberos',
    hostname: 'dc-01', username: victimUser,
    rawLog: `${logTs(12)} KRB5 AS-REQ client="${victimUser}" preauth=NO etype=18 dc=dc-01 requests=${rr(40, 300)} distinct_principals=${smallCount} rc4_ratio=0.0 source_host="fin-ws-14" tool_hint="GetNPUsers"`,
    mitreId: 'T1558.004', mitreName: 'Steal or Forge Kerberos Tickets: AS-REP Roasting', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'AS-REP roasting requires accounts with "Do not require Kerberos preauthentication" set. Identify which accounts are roastable, force-reset them, and find the requesting host — it is either compromised or running attacker tooling.',
    why: 'Bulk AS-REQ traffic without pre-auth from a workstation is enumeration for offline cracking — the DC hands over encrypted material an attacker can guess at leisure. The accounts involved are misconfigured and the source host is hostile.',
    actions: ['Force password reset on all roastable accounts', 'Enable pre-authentication on the affected accounts', 'Isolate and triage the requesting workstation', 'Hunt for subsequent service-ticket requests with cracked credentials'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('golden-ticket', 'Kerberos Abuse', 'SIEM', 'Critical', 3, (ctx) => {
    const smallCount = rr(1,9)
    const smallCount2 = rr(2,10)
    return {
    type: 'Kerberos Abuse', source: 'SIEM', severity: 'Critical',
    title: 'Forged Kerberos ticket grants domain-admin privileges',
    description: `A TGT was presented for the non-existent administrator account "krbtgt-fake${smallCount}" with a lifetime of ${smallCount2} years and domain-admin group membership (SID 502 history injection) on dc-01. The ticket cannot have been minted by the KDC — the krbtgt key was used to forge it.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.5', srcPort: eport(), dstPort: 88, protocol: 'Kerberos',
    hostname: 'dc-01', username: `krbtgt-fake${smallCount}`,
    rawLog: `${logTs(3)} KRB5 TGS-REQ realm=CORP.EXAMPLE principal="krbtgt-fake${smallCount}" pac_logon_info={groups:[512,519]} ticket_lifetime=${smallCount2}y sid_history="S-1-5-21-...-502" rc4_requested=true kdc_verified=FAIL origin="10.0.2.30" note="principal does not exist in AD"`,
    mitreId: 'T1558.001', mitreName: 'Steal or Forge Kerberos Tickets: Golden Ticket', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'A golden ticket means the krbtgt account key is compromised — the ENTIRE domain trust fabric is broken. Password resets alone do not fix it; krbtgt must be reset twice (old key lingers in memory) per Microsoft guidance, and every DC must be treated as suspect.',
    why: 'Forged TGTs with impossible lifetimes and injected SID history grant unlimited persistence — attackers keep the key even after admin passwords change. Only a double krbtgt reset (with replication wait) invalidates the forgery.',
    actions: ['Reset krbtgt TWICE per MS guidance (once, wait for replication, again)', 'Seize and rebuild suspect DCs from clean media', 'Hunt all authentication using the forged principal', 'Treat every domain credential as compromised'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('dcsync', 'Kerberos Abuse', 'SIEM', 'Critical', 3, (ctx) => {
    const victimUser = intUser(ctx)
    return {
    type: 'Kerberos Abuse', source: 'SIEM', severity: 'Critical',
    title: 'Directory replication requested by non-DC account',
    description: `Dcsync replication of the domain was requested from ${intHost(ctx)} by ${victimUser} — an account that is NOT a domain controller. The replication stream includes the krbtgt key and all password hashes: full domain compromise in one RPC call.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.5', srcPort: eport(), dstPort: 135, protocol: 'RPC',
    hostname: 'dc-01', username: victimUser,
    rawLog: `${logTs(2)} DRSUAPI DsGetNCChanges from="10.0.2.30" user="${victimUser}" nc="DC=corp,DC=example" objects=["krbtgt","Domain Admins"] replication_credential_type=SECRETS_AND_PRIVLEGED requester_not_dc=true tool_hint="mimikatz lsadump::dcsync"`,
    mitreId: 'T1003.006', mitreName: 'OS Credential Dumping: DCSync', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'Only DCs and delegated sync accounts should ever issue DsGetNCChanges. The requesting host must be isolated immediately and the krbtgt path treated as burned (golden-ticket follow-up is standard).',
    why: 'Dcsync is the single highest-value credential theft in AD: it asks the DC to hand over the hash database as a legitimate replica. The requesting account already had replication rights — find how it got them.',
    actions: ['Isolate the requesting host for forensics', 'Reset krbtgt twice and audit replication rights (Replicating Directory Changes)', 'Review recent changes to privileged groups and delegations', 'Assume domain-wide credential exposure'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('pass-the-hash', 'Lateral Movement', 'SIEM', 'High', 6, (ctx) => {
    const victimHost = intHost(ctx)
    const victimUser = intUser(ctx)
    return {
    type: 'Lateral Movement', source: 'SIEM', severity: 'High',
    title: 'NTLM authentication with a stolen hash from a workstation',
    description: `NTLM logon on ${victimHost} as ${victimUser} with no preceding interactive logon on the source host and no keyboard entry — the NtProofStr was replayed. Source workstation has no record of the user typing credentials; the hash was lifted from elsewhere.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.22', srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: victimHost, username: victimUser,
    rawLog: `${logTs(5)} SecurityEvent eid=4624 logon_type=3 auth="NTLMv2" target="${victimHost}" user="${victimUser}" source_ws="fin-ws-14" interactive_logon_on_source=NONE hash_replay_suspected=true workstation_locked_at_time=true`,
    mitreId: 'T1550.002', mitreName: 'Use Alternate Authentication Material: Pass the Hash', mitreTactic: 'Lateral Movement',
    groundTruth: 'True Positive',
    triageGuide: 'Type-3 NTLM logons where the source workstation shows the account locked or absent mean the hash moved, not the user. Identify where the hash was captured (the true patient zero) and contain BOTH hosts.',
    why: 'Pass-the-hash proves credential theft upstream: attackers replay captured NTLM material to authenticate without knowing the password. The destination host is a lateral hop — the interesting compromise is where the hash came from.',
    actions: ['Isolate both the source and destination hosts', 'Hunt the source for LSASS access events (credential dumping)', 'Reset the account and disable NTLM where possible', 'Map all type-3 logons for this account in the last 24h'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('pass-the-ticket', 'Lateral Movement', 'SIEM', 'High', 5, (ctx) => {
    const victimHost = intHost(ctx)
    const smallCount = rr(2,9)
    return {
    type: 'Lateral Movement', source: 'SIEM', severity: 'High',
    title: 'Kerberos service ticket replayed from a second host',
    description: `A valid service ticket for cifs/fileserver-01, issued to ${victimHost}, was presented from a DIFFERENT host (${intHost(ctx, 'second')}) ${smallCount} minutes later. Tickets are bound to the requester — a second presenter means the ticket file was stolen.`,
    srcIP: '10.0.2.30', dstIP: '10.0.3.100', srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: 'fileserver-01', username: intUser(ctx),
    rawLog: `${logTs(4)} KRB5 AP-REQ service="cifs/fileserver-01" ticket_requester="${victimHost}" presented_from="${intHost(ctx, 'second')}" ticket_age_min=${smallCount} presenter_never_authed_to_kdc=true replay_window=PASS`,
    mitreId: 'T1550.003', mitreName: 'Use Alternate Authentication Material: Pass the Ticket', mitreTactic: 'Lateral Movement',
    groundTruth: 'True Positive',
    triageGuide: 'Ticket theft means the requester host was compromised (memory or disk cache scraped). Contain the presenter first (it is actively attacking), then triage the requester for the original compromise.',
    why: 'Kerberos tickets are bearer tokens: whoever holds the blob authenticates. A ticket presented from a host that never talked to the KDC is a stolen credential file — both endpoints of the theft are incident scope.',
    actions: ['Block the presenting host at the firewall immediately', 'Triage the original requester for credential dumping', 'Purge ticket caches and reset the account', 'Audit all resource access by the stolen ticket'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('privgroup-change', 'Privilege Escalation', 'SIEM', 'High', 5, (ctx) => {
    const victimUser = intUser(ctx)
    return {
    type: 'Privilege Escalation', source: 'SIEM', severity: 'High',
    title: 'User added to Domain Admins outside change control',
    description: `${victimUser} was added to "Domain Admins" on dc-01 by ${intUser(ctx, 'second')} at ${logTs(15)} — no change ticket exists for this window, and the requestor's own account shows no corresponding helpdesk or approval workflow event.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.5', srcPort: eport(), dstPort: 389, protocol: 'LDAP',
    hostname: 'dc-01', username: victimUser,
    rawLog: `${logTs(15)} SecurityEvent eid=4728 group="Domain Admins" member_added="${victimUser}" requester="${intUser(ctx, 'second')}" process="ldifde.exe" source="10.0.2.30" change_ticket=NONE approval_workflow=NONE requester_session_origin=vpn`,
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    groundTruth: 'True Positive',
    triageGuide: 'Escalation to Domain Admins without a ticket is malicious until proven otherwise. Check the REQUESTER session origin and whether the requester itself was recently compromised — attacker often uses one hijacked admin to mint another.',
    why: 'Adding accounts to privileged groups is the cheapest persistence in AD. The absence of change control is the discriminator: legitimate escalations leave ticket trails, attackers leave LDAP writes from VPN sessions.',
    actions: ['Remove the added account from the group immediately', 'Disable and triage both accounts', 'Review the requester session for AiTM/PtH indicators', 'Audit all group changes by the requester in the last 7 days'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('svc-interactive-logon', 'Account Abuse', 'SIEM', 'Medium', 6, (ctx) => {
    const victimHost = intHost(ctx)
    const pickVal = pick(['backup', 'sql', 'sync', 'reporting'])
    return {
    type: 'Account Abuse', source: 'SIEM', severity: 'Medium',
    title: 'Service account used for interactive desktop logon',
    description: `Service account "svc-${pickVal}" performed a type-2 (interactive) logon on ${victimHost} — service accounts authenticate as services, never at a keyboard. Someone is using the account as a person.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.22', srcPort: eport(), dstPort: 3389, protocol: 'RDP',
    hostname: victimHost, username: `svc-${pickVal}`,
    rawLog: `${logTs(8)} SecurityEvent eid=4624 logon_type=2 user="svc-${pick(['backup', 'sql', 'sync'])}" target="${victimHost}" logon_process="User32" source_process="winlogon.exe" last_service_auth="34d ago" interactive_history="never" rdp_session=true`,
    mitreId: 'T1078.002', mitreName: 'Valid Accounts: Domain Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'Interactive logons by service accounts are almost never legitimate — they are hijacked credentials being ridden. Check what ran in that session and reset the account password after containment.',
    why: 'Service accounts hold high privileges and never log in interactively in normal operation; a desktop session under one means the credential leaked (documentation, script, or dump) and is being abused.',
    actions: ['Terminate the interactive session and reset the service account', 'Audit processes run inside the session', 'Enforce logon-workstation restrictions on service accounts', 'Find where the credential was exposed'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('dormant-account-return', 'Account Abuse', 'IAM', 'High', 6, (ctx) => {
    const extIp = extPick(ctx)
    const victimUser = intUser(ctx)
    const hitCount = rr(90,400)
    return {
    type: 'Account Abuse', source: 'IAM', severity: 'High',
    title: 'Dormant account suddenly active after months of silence',
    description: `Account "${victimUser}" (no activity for ${hitCount} days, mailbox archived, leaver flag set by HR feed) authenticated successfully from ${extIp} at ${logTs(11)} and is now browsing SharePoint. Dormant accounts waking up are the classic backdoor.`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(11)}","event":"signin","upn":"${victimUser}@corp.example","last_seen":"${hitCount}d ago","leaver_flag":true,"result":"success","mfa":"push approved (device: iPhone reg 2024)","location":"${pick(['BR', 'VN', 'ZA'])}","app":"SharePoint"}`,
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'Dormant + leaver flag + success = account takeover or a planted backdoor. Disable the account FIRST (it is not a real user anymore — no business impact), then trace who approved the MFA push and where the device came from.',
    why: 'Attackers love dormant accounts: no user to notice, quotas and lockouts reset, and entitlements quietly rotted into over-privilege. The MFA approval means the attacker also controls the enrolled device or is fatiguing the real owner.',
    actions: ['Disable the account immediately', 'Revoke sessions; un-enroll unknown MFA devices', 'Review the MFA push approval trail', 'Audit what the account touched since reactivation'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('mfa-new-device-after-risk', 'Account Takeover', 'IAM', 'Critical', 6, (ctx) => {
    const extIp = extPick(ctx)
    const victimUser = intUser(ctx)
    // v67(b): the stated minutes == the log gap. The risky sign-in sits
    // smallCount MINUTES before the MFA-change event stamp, and the prose
    // quotes that same number, so both surfaces agree by construction.
    const smallCount = rr(3, 11)
    const riskyOffset = 20 + smallCount * 60
    return {
    type: 'Account Takeover', source: 'IAM', severity: 'Critical',
    title: 'New MFA method registered minutes after a risky sign-in',
    description: `${victimUser} had a "risky sign-in" (unfamiliar IP, password spray residue) at ${logTs(riskyOffset)}; ${smallCount} minutes later a NEW MFA authenticator was registered from a different IP and all other methods were REMOVED. The account lock is being changed from the inside.`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(20)}","event":"mfa_method_added","upn":"${victimUser}@corp.example","method":"authenticator_app","device":"Android; unknown model","ip":"${extIp}","risk_events":["atypical travel","password spray residue"],"minutes_after_risky_signin":${smallCount},"other_methods_removed":["phone_sms","backup_codes"]}`,
    mitreId: 'T1621', mitreName: 'Multi-Factor Authentication Request Generation', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'MFA re-enrollment right after a risk event is account takeover completing. Treat every authentication since the risky sign-in as attacker: reset, re-enroll from a verified device, and hunt for what the interim session did.',
    why: 'Adding an attacker-controlled MFA method converts a temporary compromise into durable ownership — password resets no longer evict them. The removal of other methods is the tell: users do not delete their own backup options.',
    actions: ['Force password reset + revoke all sessions', 'Remove the new MFA method; re-enroll in person', 'Investigate the interim session activity', 'Check the user for earlier phishing exposure'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('helpdesk-social-reset', 'Social Engineering', 'IAM', 'High', 9, (ctx) => {
    const extIp = extPick(ctx)
    const victimUser = intUser(ctx)
    return {
    type: 'Social Engineering', source: 'IAM', severity: 'High',
    title: 'Helpdesk password reset on an executive account — caller verification failed',
    description: `VIP account "${victimUser}" was reset by the helpdesk at ${logTs(40)} after a caller claiming to be the executive "on a flight, phone at 1%". The reset request came from a burner number; the follow-up sign-in originated from ${extIp} — not the executive's known geography. Verification answers were taken from LinkedIn data.`,
    srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(40)}","event":"helpdesk_password_reset","target":"${victimUser}@corp.example","agent":"hd-17","caller_id":"+1-555-0${rr(100, 199)}","verification":"security_questions (public-source answers)","vip_flag":true,"callback_declined":"caller in transit"}
{"ts":"${logTs(31)}","event":"signin","upn":"${victimUser}@corp.example","ip":"${extIp}","geo":"${pick(['NG', 'ID', 'RU'])}","result":"success"}`,
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'The helpdesk was the entry vector. Reset the account again (attacker knows the current password), require executive callback verification, and pull the helpdesk call recording — this caller profile repeats across victims.',
    why: 'Social-engineered resets bypass every technical control: the helpdesk legitimately mints the attacker a credential. The failed callback and geography mismatch after reset are the discriminators from a genuine locked-out exec.',
    actions: ['Reset the account; enforce in-person/executive-office verification', 'Revoke all sessions issued after the reset', 'Preserve the helpdesk call recording and ticket', 'Brief the helpdesk: callback verification is mandatory for VIP resets'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('mailbox-forward-rule', 'Persistence', 'Email Gateway', 'High', 9, (ctx) => {
    const extIp = extPick(ctx)
    const victimUser = intUser(ctx)
    const attackerDomain = domPick(ctx)
    return {
    type: 'Persistence', source: 'Email Gateway', severity: 'High',
    title: 'Inbox rule created to forward mail to an external address',
    description: `A mailbox rule on "${victimUser}@corp.example" now forwards all mail containing the words invoice|payment|bank to ${pick(['finance.recovery', 'mail.archive.backup', 'corp.mail.sync'])}@${attackerDomain} — an external domain. The rule was created from a session in ${pick(['SG', 'NL'])}, not the user's normal location.`,
    srcIP: extIp, dstIP: '10.0.1.5', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'mail-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(95)}","event":"new_inboxrule","mailbox":"${victimUser}@corp.example","conditions":{"subject_or_body":["invoice","payment","bank"]},"forward_to":"${pick(['finance.recovery'])}@${attackerDomain}","created_by":"OWA session","client_ip":"${extIp}","delete_forwarded":true,"mark_as_read":true}`,
    mitreId: 'T1114.003', mitreName: 'Email Collection: Email Forwarding Rule', mitreTactic: 'Collection',
    groundTruth: 'True Positive',
    triageGuide: 'Forwarding + mark-as-read + delete-traces rules are BEC persistence. Remove the rule, reset the account (the session that created it had the password), and inventory what already left the mailbox.',
    why: 'The rule quietly streams future payment conversations to the attacker even after the password changes — and deleting forwarded mail hides it from the victim. The offshore session origin separates it from a delegate assistant.',
    actions: ['Delete the forwarding rule; audit ALL rules on the mailbox', 'Reset the account and revoke sessions', 'Search audit logs for what mail already forwarded', 'Sweep all VIP mailboxes for identical rules'],
    enrichment: enrichmentFor('phishing'),
    }
  }),

  // ---------------- IDENTITY & ACCESS — NOISE ----------------
  mk('noise-exec-travel', 'Sign-in Anomaly', 'IAM', 'Low', 8, (ctx) => {
    const victimUser = intUser(ctx)
    const count = rr(20,60)
    return {
    type: 'Sign-in Anomaly', source: 'IAM', severity: 'Low',
    title: 'Executive sign-in from a new country (travel matches calendar)',
    description: `${victimUser} signed in from ${pick(['JP', 'CH', 'AE'])} for the first time. Travel context to verify: the executive calendar has an "APAC customer visit" entry filed last week; the device is the corporate MacBook enrolled in MDM, and the sign-in pattern (VPN immediately after hotel wifi) matches ${count} previous trips.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(9)}","event":"signin","upn":"${victimUser}@corp.example","geo":"${pick(['JP', 'CH'])}","first_time_country":true,"device":"MacBook corporate MDM","calendar_match":"APAC customer visit","historical_travel_pattern":"similar ${count} trips","risk":"low","mfa":"hardware key"}`,
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The alert is CORRECT (new country) and the activity is LEGITIMATE (calendar-matched travel, corporate device, hardware MFA). Close as benign-true-positive with the calendar reference — that is the evidence a supervisor wants to see in the closure note.',
    why: 'New-country sign-ins deserve the alert; travel patterns deserve the closure. The device being MDM-enrolled with a hardware key is what separates a routine trip from a compromise worth escalating.',
    actions: ['Verify against the travel calendar', 'Confirm device is MDM-enrolled corporate hardware', 'Close the alert citing the calendar + device evidence'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-reset-wave', 'Identity Operations', 'IAM', 'Low', 7, (ctx) => {
    const hitCount = rr(120,400)
    const tinyCount = rr(1,3)
    return {
    type: 'Identity Operations', source: 'IAM', severity: 'Low',
    title: 'Password-reset wave right after a policy change broadcast',
    description: `${hitCount} password resets within ${tinyCount} hours — all self-service, all from corporate IPs, all following the company-wide broadcast "New password policy effective Monday" (sent ${logTs(150)}). The wave correlates with the compliance broadcast timing — verify before escalating.`,
    srcIP: '10.0.2.10', dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: `${hitCount} users`,
    rawLog: `{"ts":"${logTs(30)}","event":"self_service_reset_wave","count":${hitCount},"window_h":${tinyCount},"sources":"corp VPN + office ranges","trigger_broadcast":"new password policy","failed":0,"lockouts":0,"helpdesk_calls":2}`,
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Correlate the wave with the policy broadcast — timing is the whole story. All-self-service + corporate IPs + zero failures is the compliance shape — verify, then close with the broadcast reference.',
    why: 'Reset storms look like attack telemetry until you find the internal cause. The broadcast email is the tell; its timestamp should precede the wave by minutes, not days.',
    actions: ['Verify the policy broadcast preceded the wave', 'Confirm all resets were self-service from corporate ranges', 'Close with the verification evidence attached'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-svc-lockout', 'Identity Operations', 'SIEM', 'Low', 7, (ctx) => {
    const victimHost = intHost(ctx)
    const pickVal = pick(['etl', 'monitor', 'queue'])
    const smallCount = rr(4,12)
    return {
    type: 'Identity Operations', source: 'SIEM', severity: 'Low',
    title: 'Service account lockouts from a stale credential after rotation',
    description: `Service account "svc-${pickVal}" locked out ${smallCount} times since ${logTs(180)}. The scheduled task on ${victimHost} still holds the PREVIOUS password — the credential was rotated last night by the automation pipeline, and the task definition was not updated.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.5', srcPort: eport(), dstPort: 389, protocol: 'LDAP',
    hostname: victimHost, username: `svc-${pickVal}`,
    rawLog: `${logTs(60)} SecurityEvent eid=4740 user="svc-etl" caller_computer="${victimHost}" lockouts=${smallCount} cause="stale credential in scheduled task" rotation_pipeline="ran ${logTs(400)}" task_owner="data-platform team" fix="update task credential"`,
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The lockout source is an internal host running an OWNED scheduled task with an outdated credential — check the task owner and the rotation pipeline log before assuming an attacker. Fix is operational (update the task), not security.',
    why: 'Credential rotation breaking unowned consumers is the most common lockout cause in real estates. The internal source IP + single-account pattern + rotation-pipeline timing is the triple tell.',
    actions: ['Verify the rotation pipeline ran before the lockouts', 'Have the task owner update the stored credential', 'Close as operational (stale task credential) with the pipeline log'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-admin-change-approved', 'Privilege Escalation', 'SIEM', 'Low', 6, (ctx) => {
    const victimUser = intUser(ctx)
    const ticketNo = rr(10000,99999)
    const tinyCount = rr(1,4)
    return {
    type: 'Privilege Escalation', source: 'SIEM', severity: 'Low',
    title: 'Admin group change under an approved change ticket',
    description: `${victimUser} was added to "Server Admins" — this time the change ticket CHG-${ticketNo} exists, was approved ${tinyCount} days ago, matches the requester and window, and the post-change validation note confirms the on-call handover.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.5', srcPort: eport(), dstPort: 389, protocol: 'LDAP',
    hostname: 'dc-01', username: victimUser,
    rawLog: `${logTs(25)} SecurityEvent eid=4728 group="Server Admins" member_added="${victimUser}" requester="it-ops automation" change_ticket="CHG-${ticketNo}" ticket_approved="true" approval_age_days=${tinyCount} window_match=true post_change_validation="on-call handover confirmed"`,
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The alert fired correctly (group changes should be watched) — verify the ticket exists, the approver is not the requester, and the window matches. Verify all three hold, then close with the ticket reference.',
    why: 'Privileged-group changes are high-signal rules that also catch routine operations. The discriminator is the paperwork: ticket + independent approver + matching window is the legitimate shape.',
    actions: ['Open the change ticket and verify approval chain', 'Confirm the window and requester match', 'Close citing the ticket id and approval chain'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-mfa-reenroll', 'Identity Operations', 'IAM', 'Low', 6, (ctx) => {
    const victimUser = intUser(ctx)
    const ticketNo = rr(1000,9999)
    return {
    type: 'Identity Operations', source: 'IAM', severity: 'Low',
    title: 'MFA re-enrollment after a phone upgrade',
    description: `${victimUser} removed the old authenticator and enrolled a new one within ${rr(2, 10)} minutes — from the corporate network, on the MDM-enrolled new device (phone upgrade ticket HD-${ticketNo}), with the old device retiring in the MDM inventory the same hour.`,
    srcIP: '10.0.2.10', dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(18)}","event":"mfa_reenroll","upn":"${victimUser}@corp.example","old_method":"authenticator (retired device)","new_method":"authenticator","source_ip":"10.0.2.10 (corp)","mdm_device":"new enrollment same hour","helpdesk_ticket":"HD-${ticketNo}","geo":"office","risk":"low"}`,
    mitreId: 'T1621', mitreName: 'Multi-Factor Authentication Request Generation', mitreTactic: 'Credential Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Contrast with the takeover pattern: here the re-enrollment comes from the corporate network, a freshly MDM-enrolled device, and a helpdesk ticket predates it. Verify those three, then close with the ticket + MDM evidence.',
    why: 'MFA re-enrollment rules must fire on every change; most changes are phone upgrades. Corporate source + MDM coherence + ticket trail is the benign signature, and it is exactly what the takeover alert lacks.',
    actions: ['Verify the helpdesk ticket and MDM enrollment timing', 'Confirm the enrollment came from the corporate network', 'Close with the verification evidence attached'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-bulk-onboarding', 'Identity Operations', 'IAM', 'Low', 6, (ctx) => {
    const count = rr(25,80)
    return {
    type: 'Identity Operations', source: 'IAM', severity: 'Low',
    title: 'Bulk account creation matching the graduate-onboarding intake',
    description: `${count} new accounts created in ${rr(20, 60)} minutes by the HR automation principal — naming pattern grad-firstname.lastname, all with the standard "Graduate 2027" group and start date ${logTs(-86400)}. The quarterly intake cohort is expected this week — verify against the schedule.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.5', srcPort: eport(), dstPort: 389, protocol: 'LDAP',
    hostname: 'dc-01', username: 'hr-automation',
    rawLog: `${logTs(45)} LDAP add_entries=${count} creator="hr-automation" pattern="grad-firstname.lastname" group="Graduate 2027" start_date="${logTs(-86400)}" ticket="quarterly intake (recurring)" manager_field="populated" license_assigned=true`,
    mitreId: 'T1136.002', mitreName: 'Create Account: Domain Account', mitreTactic: 'Persistence',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Bulk creation by a SERVICE principal (not a person) with a naming pattern, populated managers, and a recurring intake ticket is onboarding. Verify the automation principal and close.',
    why: 'Mass account creation is a rule worth having — attackers create account batches too. The automation principal + populated organizational fields + recurring schedule is the benign tell.',
    actions: ['Confirm the creator is the HR automation service principal', 'Check the recurring intake schedule', 'Close with the verification evidence attached'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-sso-outage', 'Identity Operations', 'IAM', 'Medium', 6, (ctx) => {
    const eventCount = rr(3000,20000)
    const hitCount = rr(200,900)
    return {
    type: 'Identity Operations', source: 'IAM', severity: 'Medium',
    title: 'Failed-login flood during the identity provider outage',
    description: `${eventCount} failed sign-ins in ${rr(10, 40)} minutes across ${hitCount} users from CORPORATE and home IPs — timing matches the identity provider outage window (status page: "elevated errors, token validation failing"). The failure profile matches users retry-looping during the outage — verify the error code before treating it as an attack.`,
    srcIP: '10.0.2.10', dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: `${hitCount} users`,
    rawLog: `{"ts":"${logTs(25)}","event":"signin_failure_flood","count":${eventCount},"distinct_users":${hitCount},"sources":"corp + residential ranges (known devices)","error":"token_validation_failed","idp_status":"degraded","retry_pattern":"user-driven (30-120s intervals)","spray_signature":"absent (no password guessing)"}`,
    mitreId: 'T1110.001', mitreName: 'Brute Force: Password Guessing', mitreTactic: 'Credential Access',
    groundTruth: 'False Positive',
    triageGuide: 'Check the error CODE: "token_validation_failed" is infrastructure, not "invalid credentials". Known devices + residential/corp sources + the status page is the closure triad. Watch for real attacks hiding in the flood.',
    why: 'Outage retry storms impersonate brute force in volume but not in shape: the error type differs, the sources are the users\' own devices, and the timing tracks the status page exactly.',
    actions: ['Verify the identity provider status page window', 'Confirm the error is token validation, not bad passwords', 'After recovery: rescan the window for genuine spray patterns'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-shared-mailbox-rule', 'Email Operations', 'Email Gateway', 'Low', 6, (ctx) => {
    const victimUser = intUser(ctx)
    return {
    type: 'Email Operations', source: 'Email Gateway', severity: 'Low',
    title: 'Assistant created a forwarding rule on the shared mailbox (delegated)',
    description: `A rule was added on shared mailbox "customer-invoices@corp.example" forwarding to assistant ${victimUser}'s personal WORK mailbox (assistant@corp.example). To verify: the creator should hold an explicit delegation for this mailbox; the action should come from the corporate network with an internal destination.`,
    srcIP: '10.0.2.10', dstIP: '10.0.1.5', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'mail-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(60)}","event":"new_inboxrule","mailbox":"customer-invoices@corp.example","rule":"forward to assistant@corp.example","creator":"${victimUser}","delegation":"explicit (granted 2024)","internal_destination":true,"source_ip":"10.0.2.10 (corp)","trigger":"monthly reconciliation ticket FIN-${rr(100, 999)}"}`,
    mitreId: 'T1114.003', mitreName: 'Email Collection: Email Forwarding Rule', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The rule engine must flag forwarding — but internal destination + explicit delegation + a finance ticket is a work arrangement, not exfiltration. Verify the delegation grant and close.',
    why: 'The discriminator from BEC persistence: destination is INTERNAL (the assistant\'s own corporate mailbox), the creator has documented delegation, and there is a business trigger. External destinations with offshore sessions are the malicious mirror.',
    actions: ['Verify the mailbox delegation record', 'Confirm the destination is internal', 'Close citing the ticket id and the delegation record'],
    enrichment: enrichmentFor('clean'),
    }
  }),

  // ---------------- EMAIL — ATTACK ----------------
  mk('qr-phishing', 'Phishing', 'Email Gateway', 'Medium', 6, (ctx) => {
    const attackerDomain = domPick(ctx)
    const count = rr(20,90)
    return {
    type: 'Phishing', source: 'Email Gateway', severity: 'Medium',
    title: 'Quishing: QR code in email routes to a credential harvester',
    description: `Email to ${count} recipients contains a QR code image (no clickable URL — URL filters see nothing). Decoded, it points to hxxps://${attackerDomain}/mfa — a Microsoft look-alike. Users scan with PHONES, which bypass corporate proxies entirely.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: intUser(ctx),
    rawLog: `ts=${logTs(14)} from="IT-Security <no-reply@${attackerDomain}>" recipients=${count} subject="Scan to re-verify your MFA" attachment="mfa-verify.png (QR)" decoded_url="hxxps://${attackerDomain}/mfa" url_reputation="new domain, 2d old" sandbox="QR payload = credential form (MS look-alike)" delivered=true`,
    mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Quishing evades link scanning because the URL lives in an image. Purge the mail, then check MOBILE device management telemetry for visits to the decoded domain — the phone never went through your proxy.',
    why: 'The QR moves the click from the monitored laptop to the unmonitored phone — that is the entire technique. Detection must decode the image, response must cover the mobile fleet.',
    actions: ['Purge all copies; block the decoded domain at DNS + MAM/MDM', 'Check mobile telemetry for connections to the domain', 'Reset credentials for anyone whose phone visited it', 'Add QR-decode to the mail sandbox pipeline'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('html-smuggling', 'Phishing', 'Email Gateway', 'High', 5, (ctx) => {
    const victimUser = intUser(ctx)
    return {
    type: 'Phishing', source: 'Email Gateway', severity: 'High',
    title: 'HTML smuggling: attachment assembles a payload on the client',
    description: `An HTML attachment on a mail to ${victimUser} contains a base64 blob that JavaScript decodes into an ISO download when opened. No URL, no attachment scanner hit — the payload never existed in transit, it is manufactured inside the browser.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: victimUser,
    rawLog: `ts=${logTs(9)} from="DHL Tracking <tracking@${domPick(ctx)}>" to="${victimUser}@corp.example" attachment="shipment.html" size=${rr(80, 300)}KB static_scan="clean (no url, no macro)" dynamic="JS base64->Blob->a[download]=shipment.iso" payload_sha256=${hex(64)} sandbox="ISO contains LNK -> powershell stager"`,
    mitreId: 'T1566.001', mitreName: 'Phishing: Spearphishing Attachment', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Smuggled payloads require the sandbox to EXECUTE the HTML. Find who opened the attachment, hunt the payload hash on endpoints, and treat any host with the ISO as compromised — the stager runs on open.',
    why: 'HTML smuggling defeats static filters by shipping parts instead of a payload: the browser assembles it locally. That is why the mail looked clean and the endpoint is now the only place the truth exists.',
    actions: ['Purge the mail; block sender + payload hash', 'Hunt endpoints for the ISO/LNK and powershell stager lineage', 'Isolate + reimage any host that opened the attachment', 'Enable HTML attachment isolation at the gateway'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('iso-lnk-loader', 'Malware', 'EDR', 'Critical', 5, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = intHost(ctx)
    return {
    type: 'Malware', source: 'EDR', severity: 'Critical',
    title: 'ISO-mounted LNK chain executed a loader on the endpoint',
    description: `On ${victimHost}, explorer.exe mounted "invoice-${rr(100, 999)}.iso", launched a disguised LNK, which spawned cmd.exe → powershell.exe with an encoded command loading a DLL from the mounted image. Initial access is almost certainly email (HTML smuggling or direct ISO attachment).`,
    srcIP: '10.0.2.30', dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(7)}","host":"${victimHost}","chain":"explorer.exe -> invoice.iso (mount) -> invoice.lnk -> cmd.exe -> powershell.exe -enc ${hex(24)}...","sha256":"${hex(64)}","technique":"ISO+LNK (Mark-of-the-Web bypass)","egress":"${extIp}:443","verdict":"loader (Qakbot lineage)"}`,
    mitreId: 'T1204.002', mitreName: 'User Execution: Malicious File', mitreTactic: 'Execution',
    groundTruth: 'True Positive',
    triageGuide: 'The ISO mount strips the Mark-of-the-Web — the chain runs with full user trust. Isolate the host, pull the ISO from the user\'s downloads, and rewind to find the delivery mail.',
    why: 'Container-file execution (ISO/IMG/VHD) is the standard commodity-loader delivery because Windows does not propagate zone identifiers into mounts. The LNK→cmd→powershell lineage with an encoded command is the behavioral signature.',
    actions: ['Network-isolate the host; preserve the ISO and memory', 'Hunt the loader hash and C2 across the estate', 'Find and purge the delivery email', 'Block ISO/IMG attachments at the gateway'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('callback-phishing', 'Phishing', 'Email Gateway', 'Medium', 5, (ctx) => {
    const hitCount = rr(50,300)
    const count = rr(10,99)
    return {
    type: 'Phishing', source: 'Email Gateway', severity: 'Medium',
    title: 'Callback phishing: "call this number to cancel a charge"',
    description: `Email to ${hitCount} staff claims a ${pick(['$349', '€289', '£259'])} "GeekSquad" renewal will be charged unless they call support at +1-555-01${count}. The number is a VoIP line run by vishing operators who talk victims into installing remote-access tools.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: intUser(ctx),
    rawLog: `ts=${logTs(22)} from="GeekSquad Support <renewals@${domPick(ctx)}>" recipients=${hitCount} subject="Your annual plan renews today" body_tells=["urgency to call","fake order id #GS${rr(100000, 999999)}","cancel-by-phone only"] callback_number="+1-555-01${count}" links="none (phone-only lure)" reputation="vishing operator VoIP"`,
    mitreId: 'T1566', mitreName: 'Phishing', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'No link to detonate — the payload is a phone call. Purge the mail, block the number in corporate telephony, and brief staff: the call center will ask for screen-sharing. Watch for remote-access tool installs in the following days.',
    why: 'Callback phishing moves the attack off every monitored channel (mail, web) onto the telephone, then returns through a legitimate remote-support tool the victim installs themselves. Mail telemetry can only see step one.',
    actions: ['Purge the mail; report the number to the VoIP abuse desk', 'Block known remote-access installers for non-IT staff', 'Monitor for RMM tool installs over the next 72h', 'User-awareness push: no vendor asks you to call to cancel'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('bec-bank-detail', 'Fraud', 'Email Gateway', 'Critical', 6, (ctx) => {
    const attackerDomain = domPick(ctx)
    const smallCount = rr(2,9)
    return {
    type: 'Fraud', source: 'Email Gateway', severity: 'Critical',
    title: 'BEC: vendor bank-detail change request with look-alike domain',
    description: `"Supplier" email asks AP to update remittance details for "Meridian Logistics" — from meridian-logistics${pick(['-uk', 's.co', 'group'])}.${attackerDomain}, a ${smallCount}-day-old look-alike of the real vendor domain. The thread REPLAYS a genuine invoice thread (hijacked mailbox) and the real Meridian domain differs by one character.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: intUser(ctx),
    rawLog: `ts=${logTs(16)} from="Meridian Logistics <billing@meridian-logistics${pick(['-uk', 's.co'])}.${attackerDomain}>" to="ap@corp.example" subject="RE: Invoice ${rr(10000, 99999)} — updated bank details" reply_chain="genuine thread replayed (message-id hijack)" requested_change="IBAN + account name" domain_age_days=${smallCount} real_domain="meridian-logistics.com" spf=fail dkim=none`,
    mitreId: 'T1534', mitreName: 'Internal Spearphishing', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Do not reply to the thread. Call the vendor on the number FROM THE CONTRACT (not the email). Freeze the payment run, then find the hijacked mailbox that supplied the genuine thread — that is the original compromise.',
    why: 'Bank-detail BEC is pure fraud engineering: no malware, no link, just authority and urgency on a real thread. The look-alike domain and the SPF failure are the only technical tells, and the money is gone in one wire.',
    actions: ['Freeze the payment; verify with the vendor via contract phone number', 'Block the look-alike domain', 'Trace which mailbox the hijacked thread came from and reset it', 'Alert AP: detail changes require out-of-band verification'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('vendor-impersonation', 'Fraud', 'Email Gateway', 'High', 5, (ctx) => {
    const attackerDomain = domPick(ctx)
    const smallCount = rr(3,14)
    return {
    type: 'Fraud', source: 'Email Gateway', severity: 'High',
    title: 'Fake "IT vendor" renewals invoice with a payment portal link',
    description: `Mail impersonating the company's MDM vendor: "annual license renewal, pay via portal". The portal at ${attackerDomain} is a card-skimming form. The mail arrives from a domain registered ${smallCount} days ago; the REAL vendor has never billed by unsolicited link.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: intUser(ctx),
    rawLog: `ts=${logTs(11)} from="VM-Cloud Licensing <renewals@${attackerDomain}>" to="finance@corp.example" subject="Action: license renewal ${rr(1000, 9999)}" link="hxxps://${attackerDomain}/portal/invoice/${rr(10000, 99999)}" portal_behavior="card capture (no SSO, no purchase-order field)" domain_age_days=${smallCount} real_vendor_billing="via ERP, never portal links"`,
    mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Check HOW this vendor actually bills (ERP/PO, never portal links) — that operational fact kills the request. Block the domain, purge the mail, and check who already entered card details.',
    why: 'Vendor impersonation trades on the fact that finance teams expect many vendors. The tells are the domain age, the portal that bypasses procurement, and the billing-channel mismatch with the real relationship.',
    actions: ['Block the portal domain; purge the mail', 'Verify the real vendor billing channel in the ERP', 'Check for staff who visited the portal; cards to be canceled', 'Brief finance: renewals arrive in the ERP, not by link'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('teams-slack-phishing', 'Phishing', 'Collaboration', 'Medium', 5, (ctx) => {
    const attackerDomain = domPick(ctx)
    const smallCount = rr(3,12)
    return {
    type: 'Phishing', source: 'Collaboration', severity: 'Medium',
    title: 'External guest in Teams/Slack pushing a "security update" link',
    description: `An external guest account (display name "IT Helpdesk Security") messaged ${smallCount} employees in Teams/Slack: "Your session will expire — re-authenticate now: hxxps://${attackerDomain}". The guest was admitted to a shared channel by a user who accepted a file-share request last week.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'collab-gateway', username: intUser(ctx),
    rawLog: `{"ts":"${logTs(6)}","platform":"Teams","event":"guest_message","guest":"IT Helpdesk Security (external)","channel":"Vendor Coordination","recipients":${smallCount},"message":"session expiry — re-auth: hxxps://${attackerDomain}","link_domain_age_days":${rr(1, 5)},"admission_path":"user accepted file-share request (07d ago)"}`,
    mitreId: 'T1566.003', mitreName: 'Phishing: Spearphishing via Service', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Remove the guest, purge the messages, and review everyone who clicked — collaboration platforms SSO the click into a browser with a live session. The admission path (file-share request) is a social-engineering foothold worth its own review.',
    why: 'Chat phishing inherits trust: the platform badge looks internal, and the link opens in a browser that may already hold a valid session cookie. Guest admission policies are the actual control gap.',
    actions: ['Remove the guest; revoke its invitations', 'Purge the messages channel-wide', 'Reset credentials for anyone who clicked', 'Restrict guest admission to moderated channels'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('calendar-invite-phish', 'Phishing', 'Email Gateway', 'Medium', 4, (ctx) => {
    const attackerDomain = domPick(ctx)
    const count = rr(20,120)
    return {
    type: 'Phishing', source: 'Email Gateway', severity: 'Medium',
    title: 'Calendar invite drops a phishing link as the meeting location',
    description: `Meeting invite "Mandatory: Security training re-enrollment" to ${count} staff, sent at ${logTs(20)} for a meeting starting in ${rr(5, 15)} minutes. The "location" is hxxps://${attackerDomain} — calendar renders it as a clean one-click join button. Auto-accepted by calendar policy.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: intUser(ctx),
    rawLog: `ts=${logTs(20)} from="HR Training <training@${attackerDomain}>" ical_method=REQUEST attendees=${count} subject="Mandatory: Security training re-enrollment" location="hxxps://${attackerDomain}/join" auto_accept="policy: internal-looking events" link_scan="calendar payloads not URL-wrapped" domain_age_days=${rr(1, 6)}`,
    mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Cancel the event org-wide, remove it from calendars (auto-accept already propagated it), and check proxy logs for the location URL. Fix the auto-accept policy for external senders.',
    why: 'The invite weaponizes the calendar itself: the link hides in the location field, the UI renders a trust-looking "join" button, and auto-accept delivers it into every inbox without user action.',
    actions: ['Cancel the event; force-remove from calendars', 'Block the domain; check proxy logs for clicks', 'Reset credentials for clickers', 'Disable auto-accept for external senders'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('phish-kit-mfa-bypass', 'Phishing', 'Web Proxy', 'High', 5, (ctx) => {
    const extIp = extPick(ctx)
    const victimUser = intUser(ctx)
    const attackerDomain = domPick(ctx)
    const count = rr(40,90)
    return {
    type: 'Phishing', source: 'Web Proxy', severity: 'High',
    title: 'AiTM phishing kit relays MFA in real time',
    description: `${victimUser} entered credentials AND approved the MFA push at hxxps://${attackerDomain} — a reverse-proxy kit that relays the corporate login page and the MFA prompt live, then replays the resulting session. Total capture time ${count} seconds; the session token was used from ${extIp} minutes later.`,
    srcIP: '10.0.2.10', dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'proxy-01', username: victimUser,
    rawLog: `${logTs(35)} PROXY user=${victimUser} url="https://${attackerDomain}/login" submitted=["email","password"] mfa_flow_rendered=true elapsed_s=${count} upstream="reverse proxy to sso.corp.example (cert mismatch on client, ignored)" ${logTs(28)} IAM session_token_issued_from="${extIp}" replay_detected=true`,
    mitreId: 'T1557', mitreName: 'Adversary-in-the-Middle', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'MFA was legitimately satisfied — the relay made the user their own second factor. Kill the session (revoke tokens, not just password reset), then sweep for the same kit domain across all proxy logs.',
    why: 'AiTM kits defeat MFA by standing between the user and the real login: every challenge is answered by the victim in real time. Only token revocation (or phishing-resistant hardware keys) breaks the pattern.',
    actions: ['Revoke all tokens/sessions for the user', 'Reset password + re-enroll MFA from a clean device', 'Hunt the kit domain across proxy logs for other victims', 'Accelerate hardware-key rollout for high-risk roles'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('exec-impersonation', 'Fraud', 'Email Gateway', 'High', 6, (ctx) => {
    const attackerDomain = domPick(ctx)
    const smallCount = rr(1,9)
    return {
    type: 'Fraud', source: 'Email Gateway', severity: 'High',
    title: 'CEO display-name impersonation pressuring a wire transfer',
    description: `Mail to finance: display name "Jon Frasier (CEO)", actual address ceo.personal.${smallCount}@${attackerDomain}, sent ${logTs(3)}: "I'm in a board meeting — wire ${pick(['$48,000', '€37,000', '£31,500'])} to close the supplier issue today, keep this between us." Free-mail adjacent domain, no reply-to on the corporate address, urgency + confidentiality tells.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: intUser(ctx),
    rawLog: `ts=${logTs(3)} from="Jon Frasier (CEO)" <ceo.personal.${smallCount}@${attackerDomain}> to="finance-lead@corp.example" subject="Time-sensitive — supplier settlement" body_tells=["board meeting (unreachable)","wire today","keep between us"] real_ceo_addr="j.frasier@corp.example" reply_to="external free-mail" no_prior_thread=true`,
    mitreId: 'T1566', mitreName: 'Phishing', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Verify with the CEO via a KNOWN channel (their office line) before anything else — the entire attack dies on one callback. Then block the sender domain and check whether finance processes have a wire-verification step at all.',
    why: 'Display-name impersonation needs no infrastructure beyond one look-alike address: the mail client shows the CEO, the payload is social pressure. The discriminator is simply that no real executive wires money by secret email.',
    actions: ['Verify with the CEO\'s office by known phone', 'Block the sender domain', 'Review the wire-request policy (callback verification)', 'Purge the mail org-wide'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('malvertising-download', 'Malware', 'Web Proxy', 'Medium', 5, (ctx) => {
    const extIp = extPick(ctx)
    const victimUser = intUser(ctx)
    const tinyCount = rr(1,5)
    return {
    type: 'Malware', source: 'Web Proxy', severity: 'Medium',
    title: 'Sponsored-search malvertising served a trojanized installer',
    description: `${victimUser} searched for a PDF tool, clicked the TOP sponsored result (ad domain, ${tinyCount} days old) and downloaded "installer.exe" (sha256 ${hex(16)}…). The real vendor domain is on page one organic; the ad clone serves a signed-but-malicious build.`,
    srcIP: '10.0.2.10', dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'proxy-01', username: victimUser,
    rawLog: `${logTs(13)} PROXY user=${victimUser} search="pdf merge tool" clicked="sponsored ad" landing="${extIp}" download="installer.exe" sha256=${hex(64)} file_age="ad campaign ${tinyCount}d" vendor_real_domain="organic result #1" signature="valid (compromised cert)" verdict="trojanized installer"`,
    mitreId: 'T1204.002', mitreName: 'User Execution: Malicious File', mitreTactic: 'Execution',
    groundTruth: 'True Positive',
    triageGuide: 'The user did everything "right" (searched, clicked the top result, ran a signed binary). Treat the host as suspect: block the hash, hunt the process lineage, and report the ad to the search platform.',
    why: 'Malvertising hijacks trust in the search results page itself — the malicious ad outranks the vendor. A valid code-signing certificate (bought or stolen) completes the disguise.',
    actions: ['Block the ad domain + file hash estate-wide', 'Isolate and triage the host that ran the installer', 'Report the campaign to the search engine', 'Push the real vendor domain to the allowlist'],
    enrichment: enrichmentFor('malicious'),
    }
  }),

  // ---------------- EMAIL — NOISE ----------------
  mk('noise-newsletter-trackers', 'Email Hygiene', 'Email Gateway', 'Low', 7, (ctx) => {
    const hitCount = rr(30,200)
    // v68 fact-hoist: one attacker-domain + one subscriber draw — the
    // structured fields, description and raw log must name the same entities
    const attackerDomain = domPick(ctx)
    const subscriber = intUser(ctx)
    // v68 fact-hoist: one newsletter-sender draw — srcIP field and story agree
    const senderIp = extPick(ctx)
    return {
    type: 'Email Hygiene', source: 'Email Gateway', severity: 'Low',
    title: 'Newsletter tracking pixels flagged as suspicious links',
    description: `Marketing newsletters (legitimate subscriptions) fire link-reputation alerts: every URL is a TRACKING REDIRECT (click.example-mail.com/track?…) to harmless destinations. ${hitCount} staff subscribe; the volume trips the "suspicious redirect" rule daily.`,
    srcIP: senderIp, dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: subscriber,
    rawLog: `ts=${logTs(45)} sender_ip=${senderIp} from="Tech Weekly <news@${attackerDomain}>" recipients=${hitCount} urls=${rr(5, 20)} pattern="tracking redirects (utm + click-tracker)" final_destinations="benign (news sites)" subscriptions="user-initiated (consent log, ${subscriber})" unsub_link="present" spf=pass dkim=pass dmarc=pass`,
    mitreId: 'T1566', mitreName: 'Phishing', mitreTactic: 'Initial Access',
    groundTruth: 'False Positive',
    triageGuide: 'SPF/DKIM/DMARC all pass and the sender honors unsubscribe — tracking redirects are marketing, not phishing. Consider a rule exception for the tracker domain rather than closing these one by one.',
    why: 'Link-reputation engines rightly distrust redirects, but marketing mail redirects everywhere. The authentication triad (SPF+DKIM+DMARC pass) plus consent logs is the benign fingerprint.',
    actions: ['Verify SPF/DKIM/DMARC all pass', 'Confirm subscriptions are user-initiated', 'Tune the rule: exception for authenticated tracker domains'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-phish-sim-click', 'Security Operations', 'Email Gateway', 'Low', 6, (ctx) => {
    const victimUser = intUser(ctx)
    const attackerDomain = domPick(ctx)
    // v68 fact-hoist: the dstIP is the SAME vendor platform the raw log's
    // URL points at — one draw for both
    const vendorIp = extPick(ctx)
    return {
    type: 'Security Operations', source: 'Email Gateway', severity: 'Low',
    title: 'Phishing-simulation click (the awareness program itself)',
    description: `${victimUser} clicked the "invoice" link in mail from ${pick(['phish-sim', 'awareness-test', 'security-quiz'])}.${attackerDomain} — the company's own simulation platform. The "harvest page" is the vendor's training redirect; the click is recorded for the awareness dashboard, not for IR.`,
    srcIP: '10.0.2.10', dstIP: vendorIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'proxy-01', username: victimUser,
    rawLog: `${logTs(20)} PROXY user=${victimUser} dst=${vendorIp} url="https://${attackerDomain}/invoice/sim" platform="corporate awareness vendor (contracted)" campaign="Q4 simulation" click_result="training redirect" ir_action="none — feeds awareness metrics" sender_spf=pass`,
    mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The domain belongs to the contracted simulation vendor — verify it against the awareness-program inventory and close. These SHOULD be excluded from SOC queues automatically; the ones that leak through are routing drift.',
    why: 'Simulation platforms deliberately imitate phishing perfectly, so alerting on them is CORRECT — the "benign" verdict comes from the vendor inventory, not the mail content. Route them to the awareness dashboard instead.',
    actions: ['Verify the domain is the contracted simulation vendor', 'Route to the awareness dashboard; tag as simulation', 'Fix routing so sim campaigns bypass the SOC queue'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-vendor-invoice-link', 'Business Operations', 'Email Gateway', 'Low', 6, (ctx) => ({
    type: 'Business Operations', source: 'Email Gateway', severity: 'Low',
    title: 'Legitimate vendor invoice with an external payment portal link',
    description: `Invoice from the CONTRACTED logistics vendor (domain 6 years old, SPF/DKIM pass, matches the ERP vendor master) contains a payment-portal link — check the portal against the ERP vendor record (recorded there for 4 years). Fires the "finance link" rule monthly.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: intUser(ctx),
    rawLog: `ts=${logTs(140)} from="Arrow Freight <billing@arrow-freight.example>" to="ap@corp.example" subject="Invoice AR-${rr(10000, 99999)}" link="https://pay.arrow-freight.example/invoice/${rr(10000, 99999)}" portal_in_erp_record="yes (since 2022)" domain_age="6y" spf=pass dkim=pass dmarc=pass amount="$${rr(1200, 8900)}" po_match=true`,
    mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Cross-check the portal URL against the ERP vendor master — it is the recorded one. Age + authentication + ERP match close this cleanly; the BEC look-alike fails all three.',
    why: 'Finance-link rules cannot distinguish "external link" from "malicious link" on content alone; the ERP vendor master is the authoritative reference. This is the look-alike twin of bec-bank-detail — same surface, opposite verdict.',
    actions: ['Match the portal URL against the ERP vendor record', 'Verify SPF/DKIM/DMARC and domain age', 'Close with the verification evidence attached'],
    enrichment: enrichmentFor('clean'),
  })),
  mk('noise-dmarc-report', 'Email Hygiene', 'Email Gateway', 'Low', 6, (ctx) => {
    const smallCount = rr(5,30)
    return {
    type: 'Email Hygiene', source: 'Email Gateway', severity: 'Low',
    title: 'DMARC aggregate report mails tripping the bulk-sender rule',
    description: `Automated DMARC feedback reports (from="dmarc-report@${pick(['google', 'yahoo', 'outlook'])}.com", XML attachments, no human text) arrive ${smallCount}x daily and trip the bulk-mail rule. They are the authentication reporting system — verify the recipient and payload shape.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: 'postmaster',
    rawLog: `ts=${logTs(60)} from="dmarc-report@google.com" to="postmaster@corp.example" subject="Report Domain: corp.example" attachment="corp.example!${domPick(ctx)}!${rr(1000000, 9999999)}!xml" mailer="auto-responder" volume="${smallCount}/day (expected)" content="aggregate feedback XML" human_readable=false`,
    mitreId: 'T1566', mitreName: 'Phishing', mitreTactic: 'Initial Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'DMARC reports are machine-to-machine by design (XML attachment, no body, postmaster recipient). Route them to the authentication mailbox and tune the bulk rule to exempt the known reporters.',
    why: 'The bulk rule fires on volume + attachments, which is exactly what a reporting stream looks like. The recipient (postmaster) and content (XML feedback) identify the system traffic.',
    actions: ['Confirm the recipient is postmaster and the payload is XML feedback', 'Route to the DMARC analysis mailbox', 'Tune the bulk rule to exempt known reporters'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-esign-service', 'Business Operations', 'Email Gateway', 'Low', 5, (ctx) => {
    const victimUser = intUser(ctx)
    const attackerDomain = domPick(ctx)
    return {
    type: 'Business Operations', source: 'Email Gateway', severity: 'Low',
    title: 'E-signature service mails flagged for embedded links',
    description: `"Please sign" mails from the contracted e-signature SaaS (domain 8 years old, SPF/DKIM/DMARC pass) trip the link rule: every envelope ID is a deep link. HR/legal close ${rr(10, 40)} contracts monthly through it — the links are the product feature, verify the workflow.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: victimUser,
    rawLog: `ts=${logTs(90)} from="DocuSeal <notifications@${attackerDomain}>" to="${victimUser}@corp.example" subject="Please sign: Employment agreement — ${intUser(ctx, 'second')}" link="https://${attackerDomain}/sign/envelope/${hex(12)}" spf=pass dkim=pass dmarc=pass envelope_legit="matches HR workflow #HR-${rr(100, 999)}" domain_age="8y"`,
    mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The signed envelope belongs to a live HR workflow — verify the envelope ID in the SaaS console if needed. Authentication passes + domain age + workflow match = benign; tune the rule for the contracted SaaS.',
    why: 'E-signature mail IS link-first mail from an external domain — content-wise a phishing twin. Only the authentication triad and the workflow context separate them, which is why the rule needs the vendor allowlist.',
    actions: ['Verify envelope ID in the e-signature console', 'Confirm the authentication triad passes', 'Allowlist the contracted SaaS notification domain'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-shorturl-internal', 'Business Operations', 'Web Proxy', 'Low', 5, (ctx) => {
    const victimUser = intUser(ctx)
    return {
    type: 'Business Operations', source: 'Web Proxy', severity: 'Low',
    title: 'Shortened URLs in internal comms hitting the redirect rule',
    description: `Internal comms team uses bit.ly-style shorteners in the weekly bulletin; ${rr(5, 25)} staff clicking them fire the "suspicious redirect" rule every Thursday. Destinations to verify: corporate news pages; the practice is documented in the comms guideline.`,
    srcIP: '10.0.2.10', dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'proxy-01', username: victimUser,
    rawLog: `${logTs(120)} PROXY user=${victimUser} url="https://short.example/${hex(4)}" redirect_to="https://intranet.corp.example/news/weekly-${rr(1, 52)}" click_context="weekly bulletin (internal comms)" guideline="comms doc §4.3 (shorteners allowed for tracking)" volume="recurs weekly"`,
    mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Follow the redirect: corporate intranet destinations with a documented comms practice are benign. The policy question (should internal comms shorten at all?) is for the comms team, not IR.',
    why: 'Redirect rules fire on STRUCTURE (shortener → somewhere) not intent; the destination is the verdict. Corporate-intranet endpoints from a documented practice close as benign.',
    actions: ['Follow the redirect to confirm the intranet destination', 'Note the documented comms practice', 'Suggest native long URLs to comms to cut the noise'],
    enrichment: enrichmentFor('clean'),
    }
  }),
]
