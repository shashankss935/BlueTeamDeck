#!/usr/bin/env python3
"""v66 — title variety: swap the 13 highest-weight templates' static
`title:` strings for anti-repeat pools (pickBag) with fact-parameterized
phrasings. The canonical title stays in every pool (grading identity)."""
import re, sys

P = 'src/lib/soc/shared/templates.ts'
s = open(P).read()

# 1. import pickBag
s = s.replace("""  rr, pick, hex, logTs, isoMinus, rand, EXTERNAL_IPS, INTERNAL_IPS, HOSTNAMES, WORKSTATIONS,
  USERNAMES, MALICIOUS_DOMAINS, enrichmentFor, makeAlertId,
} from './ids'""",
"""  rr, pick, hex, logTs, isoMinus, rand, pickBag, EXTERNAL_IPS, INTERNAL_IPS, HOSTNAMES, WORKSTATIONS,
  USERNAMES, MALICIOUS_DOMAINS, enrichmentFor, makeAlertId,
} from './ids'""")

# 2. version bump (content change)
s = s.replace("export const TEMPLATE_VERSION = '2026-11-13.2'",
              "export const TEMPLATE_VERSION = '2026-11-14.1'")

def swap(old_title, key, pool_lines):
    global s
    old = f"title: '{old_title}',"
    assert s.count(old) == 1, f"not unique/missing: {old_title} (count={s.count(old)})"
    pool = ",\n      ".join(pool_lines)
    s = s.replace(old, f"title: pickBag('{key}', [\n      {pool},\n    ]),")

# ---- ssh-bruteforce (weight 10) ----
swap('Multiple failed SSH logins from external IP', 'ssh-bruteforce', [
    "'Multiple failed SSH logins from external IP'",
    "'SSH brute-force burst from a single external source'",
    "'Automated SSH credential guessing against a server'",
    "'Password-guessing flood on the SSH service'",
    "'Repeated SSH authentication failures — brute-force pattern'",
    "'External host hammering SSH logins with a wordlist'",
])

# ---- password-spray (7) ----
swap('One password tried against many accounts (password spray)', 'password-spray', [
    "'One password tried against many accounts (password spray)'",
    "'Password spray detected across the identity provider'",
    "'Low-and-slow credential spray against many accounts'",
    "'Same password rotating across multiple usernames'",
    "'Identity provider flags coordinated password spraying'",
    "'Spray pattern: single password, many distinct accounts'",
])

# ---- phishing-attachment (9) — reuses the recipientCount source of truth ----
swap('Phishing email with macro attachment delivered to users', 'phishing-attachment', [
    "'Phishing email with macro attachment delivered to users'",
    "`Sandbox-detonated macro phish delivered to ${recipientCount} inboxes`",
    "`Macro attachment (PasswordReset.docm) phish reached ${recipientCount} mailboxes`",
    "'IT-helpdesk impersonation phish with weaponized attachment'",
    "'Email gateway catches macro-laden phishing after delivery'",
    "`Weaponized document phish — ${recipientCount} recipients before purge`",
])

# ---- phishing-url-click (7) ----
swap('User clicked credential-phishing link', 'phishing-url-click', [
    "'User clicked credential-phishing link'",
    "'Credentials submitted to a look-alike login page'",
    "'Proxy flags form POST to known phishing domain'",
    "'Employee entered credentials on a fake Microsoft login'",
    "'Freshly-registered domain serving credential-theft page'",
    "'Phishing link click with credential submission (proxy telemetry)'",
])

# ---- malware-dropper (8) ----
swap('Trojan dropper executed on endpoint', 'malware-dropper', [
    "'Trojan dropper executed on endpoint'",
    "'Office document spawned dropper from a Temp path'",
    "'EDR halts trojan showing injection + persistence behaviors'",
    "'Word-parented payload executing on a workstation'",
    "'Emotet-class dropper detected mid-execution'",
    "'Malware beacon + Run-key persistence on endpoint'",
])

# ---- c2-beacon (8) ----
swap('Periodic C2 beaconing consistent with Cobalt Strike', 'c2-beacon', [
    "'Periodic C2 beaconing consistent with Cobalt Strike'",
    "'Regular-interval outbound beaconing (Cobalt Strike profile)'",
    "'JA3 fingerprint matches known C2 framework'",
    "'Malleable C2 traffic from workstation to external host'",
    "'Endpoint beaconing to C2 on a fixed 60s cadence'",
    "'NDR flags repeating check-in traffic to attacker infrastructure'",
])

# ---- impossible-travel (7) — reuses the geo source of truth ----
swap('Impossible travel — privileged account used from two countries', 'impossible-travel', [
    "'Impossible travel — privileged account used from two countries'",
    "`Privileged sign-in from ${geo} minutes after the HQ session`",
    "'Two simultaneous sessions from distant geographies'",
    "'Account used from two countries within minutes'",
    "'Foreign sign-in with no travel history (impossible travel)'",
    "'Concurrent HQ + overseas sessions on a privileged account'",
])

# ---- port-scan (8) ----
swap('External port scan against internet-facing range', 'port-scan', [
    "'External port scan against internet-facing range'",
    "'SYN scan sweeping the perimeter range'",
    "'Sequential port probing from an external IP (Nmap pattern)'",
    "'Half-open scan touching many hosts and ports'",
    "'Pre-attack reconnaissance: wide port sweep'",
    "'External host mapping the network edge'",
])

# ---- authorized-scan (8, noise) ----
swap('Vulnerability scanner traffic from security team', 'authorized-scan', [
    "'Vulnerability scanner traffic from security team'",
    "'Nessus scan from the allowlisted vulnerability-management subnet'",
    "'Scheduled vulnerability scan matched an IDS signature'",
    "'Approved scanner probing internal hosts'",
    "'Security-team scan job running on the network (allowlisted)'",
])

# ---- batch-logins (7, noise) ----
swap('Anomalous authentication volume from service account', 'batch-logins', [
    "'Anomalous authentication volume from service account'",
    "'LDAP bind spike from the batch-processing server'",
    "'High service-account auth volume during the ETL window'",
    "'Batch job tripping the auth-volume threshold'",
    "'svc_batch LDAP surge (scheduled job, all binds successful)'",
])

# ---- vpn-mfa-flaky (8, noise) ----
swap('Repeated VPN MFA push fatigue pattern', 'vpn-mfa-flaky', [
    "'Repeated VPN MFA push fatigue pattern'",
    "'MFA pushes auto-approved from a pocket after travel'",
    "'Cluster of MFA prompts approved while commuting'",
    "'VPN MFA prompt storm (device matches registered profile)'",
    "'Fatigue-like MFA pattern from a returning traveler'",
])

# ---- usb-charge-mount (7, noise) ----
swap('USB mass-storage mount on workstation', 'usb-charge-mount', [
    "'USB mass-storage mount on workstation'",
    "'Unencrypted USB drive mounted on a corporate workstation'",
    "'Personal USB stick used on a managed endpoint'",
    "'DLP flags USB storage mount (photos inbound, no corporate data)'",
    "'USB device-control policy hit on a workstation'",
])

# ---- patch-wave-fleet (7, noise) ----
swap('Fleet-wide deployment pipeline execution', 'patch-wave-fleet', [
    "'Fleet-wide deployment pipeline execution'",
    "'SCCM patch ring executing PowerShell across the fleet'",
    "'Mass PowerShell wave from the software-deployment service'",
    "'Deployment-service script wave during the maintenance window'",
    "'Software pipeline running scripts on many endpoints'",
])

open(P, 'w').write(s)
print('13 pools applied')
