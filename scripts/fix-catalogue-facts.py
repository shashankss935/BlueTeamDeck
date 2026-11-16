# Task 1 (catalogues b1-b4) + Task 3 (b1 timeline contradictions) — exact-string replacements
import sys

EDITS = {
  '/home/z/my-project/src/lib/soc/shared/catalogue-v601-b1.ts': [
    # --- Task 3: aitm-session-theft — rawLog token_issued_at=logTs(600), replay ts=logTs(6)
    #     → 594 s gap ≈ 10 minutes; description said rr(3, 12) minutes. Fix the STATED number.
    ("    const extIp = extPick(ctx)\n    const victimUser = intUser(ctx)\n    return {\n    type: 'Session Theft'",
     "    const extIp = extPick(ctx)\n    const victimUser = intUser(ctx)\n    const tokenAgeMin = 10 // token issued logTs(600) → replayed logTs(6): 594 s ≈ 10 min\n    return {\n    type: 'Session Theft'"),
    ("using a VALID session token issued only ${rr(3, 12)} minutes earlier",
     "using a VALID session token issued only ${tokenAgeMin} minutes earlier"),
    # --- Task 3: mfa-new-device-after-risk — risky sign-in logTs(28), MFA register logTs(20)
    #     → 8 SECONDS gap; description/rawLog said 3-11 MINUTES. Fix the STATED number.
    ("    const smallCount = rr(3,11)\n",
     "    const gapSec = 8 // risky sign-in logTs(28) → MFA method added logTs(20): 8 seconds\n"),
    ("${smallCount} minutes later a NEW MFA authenticator was registered",
     "${gapSec} seconds later a NEW MFA authenticator was registered"),
    ('"minutes_after_risky_signin":${smallCount}',
     '"seconds_after_risky_signin":${gapSec}'),
    # --- Task 1: noise-newsletter-trackers — hoist extPick (srcIP) + intUser (username)
    ("  mk('noise-newsletter-trackers', 'Email Hygiene', 'Email Gateway', 'Low', 7, (ctx) => {\n    const hitCount = rr(30,200)\n    return {",
     "  mk('noise-newsletter-trackers', 'Email Hygiene', 'Email Gateway', 'Low', 7, (ctx) => {\n    const hitCount = rr(30,200)\n    const extIp = extPick(ctx)\n    const victimUser = intUser(ctx)\n    return {"),
    ("srcIP: extPick(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',\n    hostname: 'mail-gateway', username: intUser(ctx),\n    rawLog: `ts=${logTs(45)}",
     "srcIP: extIp, dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',\n    hostname: 'mail-gateway', username: victimUser,\n    rawLog: `ts=${logTs(45)}"),
    # --- Task 1: noise-phish-sim-click — hoist extPick (dstIP)
    ("  mk('noise-phish-sim-click', 'Security Operations', 'Email Gateway', 'Low', 6, (ctx) => {\n    const victimUser = intUser(ctx)\n    const attackerDomain = domPick(ctx)\n    return {",
     "  mk('noise-phish-sim-click', 'Security Operations', 'Email Gateway', 'Low', 6, (ctx) => {\n    const victimUser = intUser(ctx)\n    const attackerDomain = domPick(ctx)\n    const extIp = extPick(ctx)\n    return {"),
    ("srcIP: '10.0.2.10', dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'proxy-01', username: victimUser,",
     "srcIP: '10.0.2.10', dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'proxy-01', username: victimUser,"),
  ],
  '/home/z/my-project/src/lib/soc/shared/catalogue-v601-b2.ts': [
    # --- web-cmd-injection — hoist intIp (dstIP)
    ("  mk('web-cmd-injection', 'Execution', 'WAF', 'Critical', 6, (ctx) => {\n    const extIp = extPick(ctx)\n    return {",
     "  mk('web-cmd-injection', 'Execution', 'WAF', 'Critical', 6, (ctx) => {\n    const extIp = extPick(ctx)\n    const intIp = intIp(ctx)\n    return {"),
    ("srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'support-portal', username: 'anonymous',",
     "srcIP: extIp, dstIP: intIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'support-portal', username: 'anonymous',"),
    # --- web-path-traversal — hoist intIp (dstIP)
    ("  mk('web-path-traversal', 'Collection', 'WAF', 'High', 5, (ctx) => {\n    const extIp = extPick(ctx)\n    const smallCount = rr(4,30)\n    return {",
     "  mk('web-path-traversal', 'Collection', 'WAF', 'High', 5, (ctx) => {\n    const extIp = extPick(ctx)\n    const intIp = intIp(ctx)\n    const smallCount = rr(4,30)\n    return {"),
    ("srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'files-prod', username: 'anonymous',",
     "srcIP: extIp, dstIP: intIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'files-prod', username: 'anonymous',"),
  ],
  '/home/z/my-project/src/lib/soc/shared/catalogue-v601-b3.ts': [
    # --- cloud-crypto-mining — hoist extPick (srcIP)
    ("  mk('cloud-crypto-mining', 'Impact', 'Cloud Security', 'High', 6, (ctx) => {\n    const count = rr(3,40)\n    const eventCount = rr(2000,9000)\n    return {",
     "  mk('cloud-crypto-mining', 'Impact', 'Cloud Security', 'High', 6, (ctx) => {\n    const count = rr(3,40)\n    const eventCount = rr(2000,9000)\n    const extIp = extPick(ctx)\n    return {"),
    ("srcIP: extPick(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'cloud-api', username: 'role-ci-runner',",
     "srcIP: extIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'cloud-api', username: 'role-ci-runner',"),
    # --- cloud-k8s-pod-exec — hoist intIp (dstIP)
    ("  mk('cloud-k8s-pod-exec', 'Execution', 'Cloud Security', 'High', 5, (ctx) => {\n    const extIp = extPick(ctx)\n    const pickVal = pick(['break-glass-admin', 'external-contributor-sso'])\n    return {",
     "  mk('cloud-k8s-pod-exec', 'Execution', 'Cloud Security', 'High', 5, (ctx) => {\n    const extIp = extPick(ctx)\n    const intIp = intIp(ctx)\n    const pickVal = pick(['break-glass-admin', 'external-contributor-sso'])\n    return {"),
    ("srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 6443, protocol: 'TCP',",
     "srcIP: extIp, dstIP: intIp, srcPort: eport(), dstPort: 6443, protocol: 'TCP',"),
    # --- noise-iac-deploy — hoist intIp (srcIP)
    ("  mk('noise-iac-deploy', 'Operations', 'Cloud Security', 'Low', 6, (ctx) => {\n    const smallCount = rr(2,9)\n    const ticketNo = rr(10000,99999)\n    return {",
     "  mk('noise-iac-deploy', 'Operations', 'Cloud Security', 'Low', 6, (ctx) => {\n    const smallCount = rr(2,9)\n    const ticketNo = rr(10000,99999)\n    const intIp = intIp(ctx)\n    return {"),
    ("srcIP: intIp(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'cloud-api', username: 'role-deploy-bot',",
     "srcIP: intIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'cloud-api', username: 'role-deploy-bot',"),
    # --- noise-autoscaling — hoist intIp (srcIP)
    ("  mk('noise-autoscaling', 'Operations', 'Cloud Security', 'Low', 6, (ctx) => {\n    const smallCount = rr(2,20)\n    const tinyCount = rr(2,3)\n    const smallCount2 = rr(2,8)\n    return {",
     "  mk('noise-autoscaling', 'Operations', 'Cloud Security', 'Low', 6, (ctx) => {\n    const smallCount = rr(2,20)\n    const tinyCount = rr(2,3)\n    const smallCount2 = rr(2,8)\n    const intIp = intIp(ctx)\n    return {"),
    ("srcIP: intIp(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'cloud-api', username: 'asg-web-prod',",
     "srcIP: intIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n    hostname: 'cloud-api', username: 'asg-web-prod',"),
  ],
  '/home/z/my-project/src/lib/soc/shared/catalogue-v601-b4.ts': [
    # --- noise-it-bulk-gpo — hoist intIp (srcIP)
    ("  mk('noise-it-bulk-gpo', 'Operations', 'SIEM', 'Low', 5, (ctx) => {\n    const tinyCount = rr(1,4)\n    return {",
     "  mk('noise-it-bulk-gpo', 'Operations', 'SIEM', 'Low', 5, (ctx) => {\n    const tinyCount = rr(1,4)\n    const intIp = intIp(ctx)\n    return {"),
    ("srcIP: intIp(ctx), dstIP: '10.0.1.5', srcPort: eport(), dstPort: 389, protocol: 'LDAP',",
     "srcIP: intIp, dstIP: '10.0.1.5', srcPort: eport(), dstPort: 389, protocol: 'LDAP',"),
  ],
}

total = 0
fail = 0
for path, reps in EDITS.items():
    src = open(path, encoding='utf-8').read()
    for i, (old, new) in enumerate(reps):
        n = src.count(old)
        if n != 1:
            print(f'FAIL {path} #{i}: matches={n} for: {old[:80]!r}')
            fail += 1
            continue
        src = src.replace(old, new)
        total += 1
    if fail == 0:
        open(path, 'w', encoding='utf-8').write(src)

if fail:
    print(f'{fail} FAILED — files with failures NOT written (files without failures were written)')
    sys.exit(1)
print(f'OK: {total} replacements applied across {len(EDITS)} catalogue files')
