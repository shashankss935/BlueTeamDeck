#!/usr/bin/env python3
"""Lengthen the 8 M0 currency blocks to the v56 bar (>=400 chars each)."""
import re

p = '/home/z/my-project/src/lib/soc/academy-upgrade/soc-101.ts'
src = open(p).read()

new_md_map = {'m0-01': 'Hardware is still the floor under every investigation: the 2026 '
          'shift is WHERE the machine lives (cloud instance, managed laptop, '
          'container) — but CPU, RAM, disk and NIC remain how you read '
          'performance evidence. A slow log forwarder is still a disk or a CPU '
          'story before it is anything else. The practical tell that survives '
          'every generation of infrastructure: when an alert says a host is '
          '"slow", you still ask which resource ran out, and the answer is '
          'still one of the four you met in this lesson. Cloud vendors '
          'rebranded the disk as "instance store" and the NIC as "enhanced '
          'networking", but the physics did not move. Learn the four resources '
          'here and every capacity alert you ever triage decomposes into them.',
 'm0-02': "Operating systems still rule the SOC's home turf. Windows 11 and "
          'Server 2025 changed logging defaults, and RHEL 9 / Ubuntu LTS '
          'changed service management — but the constant matters more: files, '
          'users, services and permissions are how malware actually persists, '
          'and that has not moved in a decade and will not. The 2026 '
          'ransomware story is still "a service was created, a file landed in '
          'TEMP, a Run key points at it". Every one of those is a concept from '
          'this lesson. When a detection fires, the first three questions you '
          'ask are still OS questions: what process, what file, what account.',
 'm0-03': 'The Internet still runs on DNS, HTTP and certificates. In 2026 more '
          'of it is encrypted DNS (DoH/DoT) and HTTP/3 (QUIC), which changes '
          'what your proxy and sensor see but not what DNS fundamentally is — '
          'a phone book you query with cache. The triage impact is real '
          'though: a host doing DoH to a public resolver hides its queries '
          'from your DNS sensor, so "no DNS logs for this host" is itself a '
          'finding now. Learn the plain model first; the encrypted variants '
          'are the same machine wearing a coat. Certificate lifetimes '
          'shortened (90-day certs are the norm) — a cert with a 10-year '
          'lifetime is now itself suspicious.',
 'm0-04': 'Addresses, ports and protocols remain the coordinates of every '
          'network investigation. IPv6 adoption crossed the mainstream line in '
          '2025-26 — dual-stack estates are the norm now, and reading a mixed '
          'IPv4/IPv6 log pair without panic is a baseline skill. The port '
          'numbers you memorized are unchanged: 22, 53, 80, 443, 3389 still '
          'tell the same stories. What is new is QUIC/UDP-443 hiding classic '
          'TCP signatures, and NAT making "the source IP" a shared lie on '
          'egress — the 2026 analyst says "the egress IP AND the internal '
          'host" or the ticket is incomplete.',
 'm0-05': 'Authentication moved fully to phishing-resistant factors — FIDO2 '
          'passkeys shipped at the big platforms through 2025-26 — but the '
          'model is unchanged: who are you, what can you do, what did you '
          'actually do. Every MFA-fatigue, AiTM-session-theft and OAuth-abuse '
          'story you will triage is still this lesson wearing new hardware. '
          'The 2026 twist worth knowing now: passkey registration itself '
          'became an attack surface (registering an attacker key on a victim '
          'account), so "MFA was added" is a security event, not automatically '
          'good news. The three questions — identity, authorization, audit — '
          'still structure every identity alert.',
 'm0-06': 'The command line is having a renaissance. AI-assisted shells now '
          'suggest and draft commands, but CMD, PowerShell and bash remain how '
          'automation actually touches systems — and how attackers script '
          'persistence. In 2026 the analyst who can read a one-liner still '
          "reads the attacker's exact intent: the encoded PowerShell, the "
          'curl-and-chmod bash chain, the wmic fallback. One practical note: '
          'wmic is deprecated and being removed; Get-CimInstance is the modern '
          'read. The discipline from this lesson scales straight to "read the '
          'command line before the alert\'s description".',
 'm0-07': 'Files and folders still carry every artifact you will preserve. The '
          'formats evolved — containers, config-as-code, cloud object storage '
          '— but hashes, timestamps and paths are the same evidence and the '
          'same chain of custody. The 2026 change that matters for you: '
          'ransomware now touches cloud sync folders and network shares, so '
          '"which paths changed" spans machines, and the file timeline is '
          'still how you prove scope. Hashing a file and recording when you '
          'hashed it — that habit is timeless, and this lesson is where it '
          'starts.',
 'm0-08': 'Permissions and access control are the whole story of cloud IAM in '
          '2026 — the exact concepts of this lesson (who, what, allow, deny) '
          'scaled to API granularity. The overshoot you will trip over later: '
          'an S3 bucket policy, an IAM role trust relationship and a '
          'Kubernetes RBAC binding are all "the permissions tab" of a system '
          'you cannot see. Learn it small here; you will meet it enormous '
          'later. The principle that survives every scale: least privilege '
          'fails open unless someone reviews it — which is why access reviews '
          'became the 2026 audit finding that never goes away.'}

for lid, new_md in new_md_map.items():
    pattern = re.compile(r"('" + lid + r"': \{ h: '2026 reality check', md: `)([^`]+)(` \},)")
    m = pattern.search(src)
    assert m, lid
    src = src[:m.start(2)] + new_md + src[m.end(2):]

open(p, 'w').write(src)
print('8 M0 currency blocks lengthened')
