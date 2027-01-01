// ============================================================
// SOC Simulator — evidence builder (v10 investigation model)
// Part 2/2 of the wave-6 emission restructure (see
// docs/implementation/RESUME-PUSH-v603-S17.md): the buildEvidence
// engine plus the key-meta accessors (metaForKey / mergeKeyMeta).
// Shared types, helpers, response plans, KEY_META, chain
// correlation and the email v79 profile registry live in
// ./evidence-foundation.
// ============================================================

import {
  type AlertCategory, type AlertEvidence,
  type EventEntry, type LogEntry, type TimelineEvent,
  type MitreEntry, type EmailMeta,
  rr, pick, hex, isoMinus, USERNAMES,
} from './ids'
import { buildCorpContext } from './corp-context'
import {
  type EvidenceInput, type KeyMeta,
  domainFrom, hashFrom, sha, ev, tl, log, responseFor, checklistFor,
  KEY_META, chainCorrelation, EMAIL_V79_PROFILES, EMAIL_V79_KEYS,
} from './evidence-foundation'

export function buildEvidence(inp: EvidenceInput): AlertEvidence {
  const { key, a, ctx, chainId, chainLabel, createdAt } = inp
  const meta = KEY_META[key]
  const category: AlertCategory = meta?.category ?? 'Network Security'
  const d = domainFrom(a.rawLog)
  const h64 = hashFrom(a.rawLog)
  const u = a.username, h = a.hostname, s = a.srcIP, dst = a.dstIP

  /* ---- gold-standard campaign clock ----
   * For campaign-built alerts ctx.stageEventTs is the canonical time THIS
   * stage's main event happened (the training engine derives it from the
   * chain's step delays). Stage artifacts anchor on it, so every stage of a
   * campaign tells the same chronological story. Singles anchor on createdAt
   * exactly as before. evt(sec) = `sec` seconds before the stage event
   * (negative sec = after it). */
  const anchor = ctx?.stageEventTs ?? createdAt
  const stageOffsetSec = ctx?.stageEventTs
    ? Math.max(1, Math.round((Date.parse(createdAt) - Date.parse(ctx.stageEventTs)) / 1000))
    : null
  const evt = (sec: number): string => isoMinus(anchor, sec)
  // time `sec` AFTER the stage's canonical event (campaign alerts) — or `sec`
  // BEFORE detection for singles. Both always land in the past vs createdAt.
  const after = (sec: number): string => stageOffsetSec != null ? isoMinus(anchor, -sec) : isoMinus(createdAt, sec)
  // one sha256 per generated binary per alert — reused across every artifact
  // that references it (EDR log, file metadata) so hashes never contradict
  // each other. Campaign chains pin it via ctx.dropperSha so the SAME binary
  // hash appears in the phishing stage (dropped file) and the dropper stage.
  const fileSha = ctx?.dropperSha ?? h64 ?? sha()

  const logs: LogEntry[] = [log(a.source, 0, createdAt, a.rawLog)]
  const events: EventEntry[] = []
  const attackTimeline: TimelineEvent[] = []
  const mitre: MitreEntry[] = [{
    id: a.mitreId, name: a.mitreName, tactic: a.mitreTactic,
    explanation: `${a.source} rule "${meta?.rule ?? 'detection'}" maps to this technique: ${a.mitreName} under the ${a.mitreTactic} tactic.`,
  }]
  const response = responseFor(category, a)
  const checklist = checklistFor(category)
  let email: AlertEvidence['email']
  let identity: AlertEvidence['identity']
  let endpoint: AlertEvidence['endpoint']
  let network: AlertEvidence['network']
  let file: AlertEvidence['file']
  let cloud: AlertEvidence['cloud']
  let relatedUsers: string[] = []
  let relatedAssets: string[] = []

  // ============ EMAIL ============
  if (key === 'phishing-attachment' || key === 'bec' || key === 'email-spoofing' || key === 'marketing-blast') {
    const recipients: string[] = []
    // data quality: the Email tab is the authoritative purge list — it must
    // agree with the raw log's recipients=<N> field (the description points
    // analysts here). Real usernames first, synthetic extras beyond the pool.
    const rawCount = key === 'phishing-attachment'
      ? parseInt(/recipients=(\d+)/.exec(a.rawLog)?.[1] ?? '16', 10)
      : undefined
    const n = key === 'bec' ? 2 : key === 'email-spoofing' ? rr(6, 14) : key === 'marketing-blast' ? 40 : rawCount ?? 16
    const pool = [...USERNAMES]
    for (let i = 0; i < Math.min(n, pool.length); i++) recipients.push(pool.splice(rr(0, pool.length - 1), 1)[0] + '@corp.example')
    for (let i = recipients.length; i < n; i++) recipients.push(`user${String(i + 1).padStart(2, '0')}@corp.example`)
    const attachName = key === 'bec' ? 'Invoice_Q4-remittance.pdf' : key === 'email-spoofing' ? '—' : key === 'marketing-blast' ? 'newsletter-q3.pdf' : 'PasswordReset.docm'
    const atype = key === 'phishing-attachment' ? 'Macro-enabled document (OOXML)' : key === 'bec' ? 'PDF (embedded link)' : 'PDF'
    const sandbox = key === 'phishing-attachment' ? 'MALICIOUS — macro spawns powershell download' : key === 'bec' ? 'clean file, link points to look-alike domain' : key === 'marketing-blast' ? 'clean' : 'not executed (gateway stripped)'
    // v18: real SEG queues mix authentication outcomes. A phishing wave where
    // EVERY message fails SPF/DMARC identically reads like a broken record —
    // rotate three realistic sender setups instead:
    //   0 = full spoof failure (baseline case)
    //   1 = SPF pass over compromised infra + DKIM fail → alignment fail
    //   2 = softfail + aligned DKIM → DMARC pass (authenticated ≠ safe!)
    const authVar = key === 'marketing-blast' ? 9 : key === 'phishing-attachment' ? rr(0, 2) : 0
    const auth = authVar === 9
      ? { spf: 'pass (aligned: corp.example)', dkim: 'pass (d=corp.example)', dmarc: 'pass' }
      : authVar === 1
        ? { spf: 'pass (sending IP inside sender SPF range — compromised infra)', dkim: 'fail (body hash mismatch — headers replayed)', dmarc: 'fail — alignment: neither identifier aligned (QUARANTINE RECOMMENDED)' }
        : authVar === 2
          ? { spf: `softfail (domain owner suggests ~all)`, dkim: `pass (d=${d} — DKIM-aligned)`, dmarc: 'pass (aligned via DKIM) — authentication ≠ safe, see sandbox verdict' }
          : { spf: 'fail (sending IP not in SPF)', dkim: 'none — no signature present', dmarc: 'fail — policy p=none (QUARANTINE RECOMMENDED)' }
    const authShort = { spf: auth.spf.split(' ')[0], dkim: auth.dkim.split(' ')[0], dmarc: auth.dmarc.startsWith('fail') ? 'fail' : auth.dmarc.split(' ')[0] }
    // v79: from= comes from the raw log when the template logged one —
    // variants can rewrite the sender, and a hardcoded from contradicted
    // the log on variant builds
    const logFrom = /from="([^"]+)"/.exec(a.rawLog)?.[1]
    email = {
      from: logFrom ?? (key === 'bec' ? `"Jonathan Frasier (CEO)" <j.frasier@corp-ceo.net>` : key === 'email-spoofing' ? `it-support@${d}` : key === 'marketing-blast' ? 'marketing@corp.example' : `"IT-Helpdesk" <it-helpdesk@${d}>`),
      replyTo: key === 'bec' ? 'payments.urgent@proton.me' : key === 'email-spoofing' ? `helpdesk@${d}` : undefined,
      subject: key === 'bec' ? 'URGENT: Process this wire before 3PM — confidential' : key === 'email-spoofing' ? 'Action required: mailbox quota exceeded' : key === 'marketing-blast' ? 'Your Q3 newsletter' : 'Urgent: Password reset required within 24h',
      messageId: `<${hex(12)}.${hex(8)}@${key === 'marketing-blast' ? 'corp.example' : d}>`,
      recipients,
      cc: key === 'bec' ? ['accounts.payable@corp.example'] : undefined,
      spf: auth.spf,
      dkim: auth.dkim,
      dmarc: auth.dmarc,
      deliveryStatus: key === 'email-spoofing' ? 'quarantined by gateway, 1 user released it' : 'delivered to all recipients before verdict',
      attachments: key === 'email-spoofing' ? [] : [{
        name: attachName, type: atype, size: key === 'phishing-attachment' ? '48.2 KB' : '182.7 KB',
        sha256: h64 ?? sha(), sandboxVerdict: sandbox,
      }],
      urls: key === 'bec'
        ? [{ url: `hxxps://corp-ceo-verify.com/wire?id=${hex(6)}`, verdict: 'credential/transaction fraud page — newly registered' }]
        : key === 'marketing-blast'
          ? [{ url: 'https://go.corp.example/q3-news', verdict: 'benign — corporate UTM shortener' }]
          : [{ url: `hxxp://${d}/gate.php`, verdict: 'payload download / C2 gate — active phishing infra' }],
    }
    logs.push(log('Email Gateway', 2, createdAt, `${isoMinus(createdAt, 2)} SEG delivery: mailfrom=<${email.from}> rcpt_count=${recipients.length} auth_results="spf=${authShort.spf} dkim=${authShort.dkim} dmarc=${authShort.dmarc}" verdict=${key === 'marketing-blast' ? 'deliver' : key === 'email-spoofing' ? 'quarantine' : 'deliver(late-detect)'} queue_id="${hex(10).toUpperCase()}"`))
    events.push(ev('SEG-4471', 3, createdAt, 'Gateway verdict flip — retro detection', `Sandbox detonation completed AFTER delivery (typical 60-120s detonation delay). Retro verdict: ${sandbox}. Retro-purge task created for ${recipients.length} mailboxes.`))
    events.push(ev('DIR-2201', 40, createdAt, 'Directory: recipient resolution', `Distribution/expansion resolved ${recipients.length} unique mailboxes across 3 departments — purge list attached to this alert.`))
    attackTimeline.push(
      // gold-standard campaign clock: stage 1 = delivery. Sent → delivered
      // (the stage event) → retro verdict → alert. Singles keep legacy offsets.
      stageOffsetSec != null && ctx?.campaignBaseTs
        ? { ts: isoMinus(ctx.campaignBaseTs, 120), actor: 'attacker', event: 'Email sent from compromised/look-alike infrastructure', details: `SPF ${key === 'marketing-blast' ? 'aligned' : authShort.spf}; message passed perimeter on reputation score` }
        : tl(120, createdAt, 'attacker', 'Email sent from compromised/look-alike infrastructure', `SPF ${key === 'marketing-blast' ? 'aligned' : authShort.spf}; message passed perimeter on reputation score`),
      stageOffsetSec != null && ctx?.campaignBaseTs
        ? { ts: ctx.campaignBaseTs, actor: 'attacker', event: `Delivered to ${recipients.length} mailboxes (campaign stage ${ctx.campaignStep}/${ctx.campaignSteps})`, details: 'Purge list = Email evidence tab' }
        : tl(100, createdAt, 'system', 'Sandbox detonation started', 'Attachment queued for dynamic analysis'),
      tl(0, createdAt, 'system', 'Gateway detection alert raised', 'Sandbox verdict flipped to malicious; alert raised'),
    )
    if (key === 'phishing-attachment') {
      file = {
        name: 'PasswordReset.docm', type: 'Macro-enabled OOXML document', size: '48.2 KB', sha256: h64 ?? sha(),
        verdict: 'Malicious — drops second stage', droppedPath: `C:\\Users\\${u}\\AppData\\Roaming\\Microsoft\\Templates\\svchost_update.exe`,
        sandbox: { score: 98, behaviors: ['WMI query for AV product (anti-analysis)', 'Creates scheduled task for persistence', 'Downloads payload from hxxp://' + d + '/gate.php', 'Injects into regsvr32.exe'] },
      }
      endpoint = {
        deviceId: `WS-${hex(6).toUpperCase()}`, os: 'Windows 11 23H2 (build 22631)', agentVersion: 'EDR 7.4.2',
        loggedInUser: u,
        processTree: [
          { pid: '4108', name: 'WINWORD.EXE', cmd: '"C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE" /n "PasswordReset.docm"', user: u, note: 'Opened the malicious attachment' },
          { pid: '5212', name: 'powershell.exe', cmd: 'powershell -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3...', parent: 'WINWORD.EXE (4108)', user: u, note: 'Spawned by document macro — encoded downloader' },
          { pid: '3312', name: 'svchost_update.exe', cmd: '"C:\\Users\\...\\Templates\\svchost_update.exe"', parent: 'powershell.exe (5212)', user: u, note: 'Dropped payload — currently under analysis' },
        ],
        files: [{ path: `C:\\Users\\${u}\\AppData\\Roaming\\Microsoft\\Templates\\svchost_update.exe`, sha256: ctx?.dropperSha ?? sha(), verdict: 'Trojan.Dropper (ConfuserEx packed)', action: 'quarantined by EDR on 1 of 3 hosts' }],
        registry: [{ key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run\\OneDriveSyncUpdate', value: '"...\\svchost_update.exe"', verdict: 'persistence added by payload' }],
        persistence: ['HKCU Run key: OneDriveSyncUpdate', 'Scheduled task: \\Microsoft\\Windows\\DiskDiagnostic\\diag_update (created by macro)'],
        sandboxVerdict: 'Malicious (score 98/100)',
      }
      network = {
        connections: [
          // victim workstation (ctx.intIP — NOT a hardcoded IP) downloads the
          // payload AFTER delivery (campaign: delivery+35s; singles: pre-detection)
          { ts: after(20), proto: 'TCP', src: ctx?.intIP ?? '10.0.2.55', dst: a.srcIP, dstPort: 80, info: `HTTP GET /gate.php — payload download (${d})`, verdict: 'C2/payload — malicious' },
          { ts: after(35), proto: 'TCP', src: ctx?.intIP ?? '10.0.2.55', dst: a.srcIP, dstPort: 443, info: 'TLS beacon, JA3 matches Cobalt Strike default', verdict: 'C2 — confirmed by JA3+intel' },
        ],
        dns: [{ ts: after(5), query: d, qtype: 'A', answer: a.srcIP, verdict: 'malicious — freshly registered' }],
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) powershell/7.3',
        bytesIn: 2_411_904, bytesOut: 184_320,
      }
      mitre.push(
        { id: 'T1204.002', name: 'User Execution: Malicious File', tactic: 'Execution', subTechnique: '.002', explanation: 'Requires a user to open the macro document — check who actually opened it.' },
        { id: 'T1059.001', name: 'Command and Scripting Interpreter: PowerShell', tactic: 'Execution', subTechnique: '.001', explanation: 'Encoded PowerShell spawned by the macro performs the payload download.' },
        { id: 'T1547.001', name: 'Boot or Logon Autostart Execution: Registry Run Keys', tactic: 'Persistence', subTechnique: '.001', explanation: 'Payload wrote an HKCU Run key for persistence (see Endpoint evidence).' },
      )
      relatedUsers = [u, ...recipients.slice(0, 4).map((r) => r.split('@')[0])]
      relatedAssets = [h, '10.0.2.55 (executing host)']
    }
    if (key === 'bec') {
      mitre.push({ id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement', explanation: 'Display-name spoofing of an executive to exploit internal trust for payment fraud.' })
      attackTimeline.push(tl(45, createdAt, 'attacker', 'Follow-up email sent', 'Attacker replied to own thread pressuring urgency ("before 3PM")'))
      relatedUsers = recipients.map((r) => r.split('@')[0])
      relatedAssets = [h]
    }
    if (key === 'email-spoofing') {
      mitre.push({ id: 'T1656', name: 'Impersonation', tactic: 'Initial Access', explanation: 'Direct domain spoofing with SPF fail — no compromise of the real domain required.' })
    }
  }

  // ============ EMAIL v79 — the rest of the email channel ============
  // v79 fix: the mailbox (Mail & Malware Triage) renders alerts that carry
  // evidence.email, but only 5 of 22 email-channel templates produced it —
  // the other 17 put their email context into rawLog strings only, so the
  // mailbox was empty for long stretches at every tier (39% of pool samples
  // at the default advance tier; the "try BUSY or STORM" hint was wrong —
  // intensity barely moves the share). Every Email Gateway source template
  // now emits structured email evidence faithful to its own story.
  if (EMAIL_V79_KEYS.has(key)) {
    const vFrom = a.rawLog.match(/from="([^"]+)"/)?.[1]
    const vSubject = a.rawLog.match(/subject="([^"]+)"/)?.[1]
    const vSpf = a.rawLog.match(/\bspf=(\w+)/i)?.[1]
    const vDkim = a.rawLog.match(/\bdkim=(\w+)/i)?.[1]
    const vDmarc = a.rawLog.match(/\bdmarc=(\w+)/i)?.[1]
    const rawDom = domainFrom(a.rawLog)
    const rcptMatch = a.rawLog.match(/recipients=(\d+)/)?.[1]
    const nRcpt = rcptMatch ? parseInt(rcptMatch, 10) : 1
    const toMatch = a.rawLog.match(/to="([^"]+)"/)?.[1]
    // shared helpers for this block
    const manyRcpt = (n: number): string[] => {
      const out: string[] = []
      const pool = [...USERNAMES]
      for (let i = 0; i < Math.min(n, pool.length); i++) out.push(pool.splice(rr(0, pool.length - 1), 1)[0] + '@corp.example')
      for (let i = out.length; i < n; i++) out.push(`user${String(i + 1).padStart(2, '0')}@corp.example`)
      return out
    }
    const profile = EMAIL_V79_PROFILES[key]
    const authLine = {
      spf: vSpf ?? profile?.auth?.spf ?? 'fail',
      dkim: vDkim ?? profile?.auth?.dkim ?? 'none',
      dmarc: vDmarc ?? profile?.auth?.dmarc ?? 'fail',
    }
    if (profile) {
      const fill = (s: string) => s.replace(/\{d\}/g, rawDom || d).replace(/\{u\}/g, u)
      const built: EmailMeta = {
        from: vFrom ?? fill(profile.from),
        replyTo: profile.replyTo ? fill(profile.replyTo) : undefined,
        subject: vSubject ?? fill(profile.subject),
        messageId: `<${hex(12)}.${hex(8)}@${rawDom || d}>`,
        recipients: toMatch ? [toMatch] : manyRcpt(nRcpt),
        spf: authLine.spf === 'pass' ? 'pass (aligned)' : authLine.spf === 'fail' ? 'fail (sending IP not in SPF)' : `${authLine.spf} — see raw headers`,
        dkim: authLine.dkim === 'pass' ? 'pass (signed)' : authLine.dkim === 'fail' ? 'fail (body hash mismatch)' : 'none — no signature present',
        dmarc: authLine.dmarc === 'pass' ? 'pass (aligned)' : authLine.dmarc === 'fail' ? 'fail — policy p=none (QUARANTINE RECOMMENDED)' : `${authLine.dmarc} — see SEG verdict`,
        deliveryStatus: profile.delivery,
        attachments: profile.attach?.map((at) => ({ name: at.name, type: at.type, size: at.size, sha256: h64 ?? sha(), sandboxVerdict: at.verdict })) ?? [],
        urls: profile.urls?.map((uu) => ({ url: fill(uu.url), verdict: uu.verdict })) ?? [],
        envelopeFrom: profile.envelopeFrom,
      }
      email = built
      logs.push(log('Email Gateway', 2, createdAt, `${isoMinus(createdAt, 2)} SEG delivery: mailfrom=<${built.from}> rcpt_count=${built.recipients.length} auth_results="spf=${authLine.spf} dkim=${authLine.dkim} dmarc=${authLine.dmarc}" queue_id="${hex(10).toUpperCase()}"`))
      if (profile.mitre) mitre.push(profile.mitre)
      if (profile.note) events.push(ev('SEG-4471', 3, createdAt, 'Gateway message detail', profile.note))
    }
  } else if (a.source === 'Email Gateway' && !email) {
    const vFrom = a.rawLog.match(/from="([^"]+)"/)?.[1]
      ?? a.rawLog.match(/sender=([^\s]+)/)?.[1]?.replace(/^["<]|[">]$/g, '')
    const vSubject = a.rawLog.match(/subject="([^"]+)"/)?.[1]
    const vTo = a.rawLog.match(/to="([^"]+)"/)?.[1]
    const vSpf = a.rawLog.match(/\bspf=(\w+)/i)?.[1] ?? 'none'
    const vDkim = a.rawLog.match(/\bdkim=(\w+)/i)?.[1] ?? 'none'
    const vDmarc = a.rawLog.match(/\bdmarc=(\w+)/i)?.[1] ?? 'none'
    const rawDom = domainFrom(a.rawLog) || d || 'mail.corp.example'
    const fallbackFrom = vFrom && vFrom.includes('@') ? vFrom : `IT Notifications <notifications@${rawDom}>`
    const fallbackSubject = vSubject ?? a.type
    email = {
      from: fallbackFrom,
      subject: fallbackSubject,
      messageId: `<${hex(12)}.${hex(8)}@${rawDom}>`,
      recipients: [vTo ?? `${u}@corp.example`],
      spf: vSpf === 'pass' ? 'pass (aligned)' : vSpf === 'fail' ? 'fail (sending IP not in SPF)' : `${vSpf} — inspect raw headers`,
      dkim: vDkim === 'pass' ? 'pass (signed)' : vDkim === 'fail' ? 'fail (body hash mismatch)' : 'none — no signature present',
      dmarc: vDmarc === 'pass' ? 'pass (aligned)' : vDmarc === 'fail' ? 'fail — policy check required' : `${vDmarc} — inspect SEG headers`,
      deliveryStatus: 'delivered (awaiting analyst review)',
      attachments: [],
      urls: [],
    }
  }

  // ============ IDENTITY / IAM ============
  if (key === 'batch-logins') {
    identity = {
      accountType: 'service account (ETL / directory sync)',
      privilegeLevel: 'read-only directory bind',
      authHistory: [
        { ts: isoMinus(createdAt, 1800), user: u, result: 'success', method: 'LDAPS bind (kerberos)', src: s, geo: 'Ashburn, US (internal DC)', note: 'scheduled nightly sync window' },
        { ts: isoMinus(createdAt, 900), user: u, result: 'success', method: 'LDAPS bind (kerberos)', src: s, geo: 'Ashburn, US (internal DC)', note: 'burst bind volume during batch job' },
      ],
      sessions: [{ id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 1800), status: 'active', src: s, geo: 'internal', device: h, trust: 'domain-joined server' }],
      mfa: { method: 'non-interactive service principal', registered: isoMinus(createdAt, 7776000), events: [{ ts: isoMinus(createdAt, 900), method: 'kerberos', result: 'bound cleanly', note: 'matches registered ETL schedule' }] },
      riskSignals: ['authentication volume above 7-day rolling mean', 'zero failed password attempts', 'single registered internal source IP'],
    }
    events.push(
      ev('LDAP-2889', 900, createdAt, 'High-volume LDAPS binds', `${u} issued elevated bind count from ${s} inside scheduled sync window — zero failures.`),
      ev('EID-8601', 60, createdAt, 'Service-principal baseline check', `Check CMDB/change schedule to confirm whether ${u} owns this batch window.`),
    )
    attackTimeline.push(
      tl(1800, createdAt, 'user', 'Scheduled bind wave started', `${u} from ${s}`),
      tl(0, createdAt, 'system', 'Volume threshold fired', meta?.rule ?? 'IAM rule'),
    )
    relatedUsers = [u]
    relatedAssets = ['dc-01', h]
  } else if (key === 'impossible-travel' || key === 'mfa-fatigue' || key === 'password-spray' || key === 'oauth-abuse') {
    const geo = a.enrichment.srcGeo
    const homeGeo = 'Ashburn, US (HQ)'
    const isFatigue = key === 'mfa-fatigue'
    const isSpray = key === 'password-spray'
    const isOauth = key === 'oauth-abuse'
    identity = {
      accountType: isSpray ? 'multiple user accounts (spray)' : u.startsWith('svc_') ? 'service account' : u === 'admin' ? 'privileged admin' : 'standard user',
      privilegeLevel: u === 'admin' ? 'Tier-0 equivalent (Global Admin, VPN admin)' : isSpray ? 'mixed — 3 of 40 accounts are privileged' : 'standard user + mailbox owner',
      authHistory: [
        { ts: isoMinus(createdAt, 600), user: u, result: 'success', method: isFatigue ? 'password + push MFA' : 'password + Windows Hello', src: '10.0.1.15', geo: homeGeo, note: 'baseline — corp device, trusted location' },
        { ts: isoMinus(createdAt, 2592000 - 7200), user: u, result: 'success', method: 'password + push MFA', src: '10.0.1.22', geo: homeGeo, note: '30d history: 100% HQ or VPN egress until today' },
        { ts: isoMinus(createdAt, 432000), user: u, result: 'success', method: 'password + push MFA', src: 'vpn-gateway NAT', geo: 'Frankfurt, DE (VPN)', note: 'approved business trip — matches HR travel record' },
        ...(isSpray ? [
          { ts: isoMinus(createdAt, 300), user: 'multiple (40 users)', result: 'failure' as const, method: 'password', src: s, geo, note: '1-3 attempts per user — spray pattern below per-user lockout' },
          { ts: isoMinus(createdAt, 240), user: '3 users', result: 'success' as const, method: 'password (no MFA on legacy protocol)', src: s, geo, note: '3 accounts lacked MFA/CA enforcement — compromised' },
        ] : [
          { ts: isoMinus(createdAt, isFatigue ? 200 : 480), user: u, result: 'success' as const, method: isFatigue ? 'password (MFA push sent, user DENIED 6 times)' : 'password + satisfied_by_claim (AiTM token)', src: s, geo, note: isFatigue ? 'attacker knows the password — relies on MFA push fatigue' : 'MFA bypassed via stolen session token' },
        ]),
      ],
      sessions: isOauth ? [
        { id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 7200), status: 'active', src: s, geo, device: 'unknown (Graph API client)', trust: 'unmanaged' },
        { id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 600), status: 'active', src: '10.0.1.15', geo: homeGeo, device: 'CORP-LT-4411', trust: 'hybrid-joined, compliant' },
      ] : [
        { id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, isFatigue ? 900 : 480), status: 'active', src: s, geo, device: isFatigue ? 'iPhone (push target) — attacker-initiated' : 'unknown device, no device claim', trust: 'unmanaged / untrusted' },
        { id: `SES-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 600), status: 'active', src: '10.0.1.15', geo: homeGeo, device: 'CORP-LT-4411 (Windows 11, Intune compliant)', trust: 'hybrid-joined, compliant' },
      ],
      mfa: {
        method: isFatigue ? 'Push notification (Microsoft Authenticator)' : u === 'admin' ? 'FIDO2 key + Authenticator fallback' : 'Push notification',
        registered: isoMinus(createdAt, 7776000),
        events: isFatigue
          ? Array.from({ length: 8 }, (_, i) => ({ ts: isoMinus(createdAt, 600 - i * 30), method: 'push', result: i < 7 ? 'DENIED by user' : 'APPROVED (8th push — user fatigued)', note: i === 7 ? 'approval 30s after 7 denials — classic fatigue outcome' : undefined }))
          : isSpray
            ? [{ ts: isoMinus(createdAt, 240), method: 'n/a — legacy protocol', result: 'MFA NOT enforced on IMAP/basic auth', note: 'gap in conditional access' }]
            : [{ ts: isoMinus(createdAt, isFatigue ? 0 : 480), method: 'claim-based (AiTM token replay)', result: 'satisfied without interactive MFA', note: 'token minted from a real push the user approved elsewhere' }],
      },
      riskSignals: [
        isSpray ? 'distributed low-and-slow attempts across 40 accounts' : 'unfamiliar sign-in location (no 30-day history)',
        isSpray ? 'successes on legacy protocol without MFA' : 'new device_id + no device compliance claim',
        isSpray ? 'single source ASN across all attempts' : `${isFatigue ? '8 MFA pushes in 4 minutes, 7 denied then 1 approved' : 'MFA satisfied_by_claim — token replay pattern'}`,
        'sign-in risk score: HIGH (heuristic + ML ensemble)',
      ],
      oauthGrants: isOauth ? [
        { app: '"Mail Sync Backup" (unverified, single-tenant)', scope: 'Mail.ReadWrite, Mail.Send, Contacts.Read', grantedAt: isoMinus(createdAt, 5400), verdict: 'illicit consent — attacker-controlled app' },
        { app: 'Microsoft Teams (first-party)', scope: 'baseline', grantedAt: isoMinus(createdAt, 2592000), verdict: 'legitimate' },
      ] : undefined,
      privilegedActivity: u === 'admin' ? [
        'Created new admin account "svc_helper2" + assigned Global Reader',
        'Downloaded /audit/logs export (14 MB)',
        'Modified CA policy: excluded "svc_helper2" from MFA',
      ] : isOauth ? ['Mailbox inbox rule created: move messages from "finance" to RSS Feeds', 'Bulk message read via Graph API (2,341 items)'] : undefined,
      passwordChangedAt: isSpray ? undefined : isoMinus(createdAt, 86400 * 90),
      mfaChangedAt: isFatigue ? undefined : isoMinus(createdAt, 7776000),
    }
    logs.push(log('Identity Provider', 1, createdAt, `${isoMinus(createdAt, 1)} SignInLogs: user=${u} result=${isSpray ? 'spray (multi-user)' : 'success'} src=${s} geo="${geo}" device="${identity.sessions[0].device}" mfa="${identity.mfa.events[identity.mfa.events.length - 1].result}" risk=high tokens_active=2 correlation_id=${hex(12)}`))
    events.push(
      ev('EID-8610', 5, createdAt, 'Sign-in risk detection', `Entra ID Identity Protection flagged ${isSpray ? 'password spray across 40 accounts (3 succeeded)' : 'unfamiliar sign-in properties + atypical travel'} for ${u}. Risk level: HIGH.`),
      ev('EID-8615', 4, createdAt, 'Token issuance anomaly', isFatigue ? '8 push attempts in 4 minutes; approval followed 7 denials — MFA fatigue signature.' : 'Refresh token minted from AiTM replay — device claim absent. Sessions remain ACTIVE until revoked.'),
      ev('DIR-2245', 30, createdAt, 'Privileged activity (admin only)', u === 'admin' ? 'New account svc_helper2 created during suspicious session' : 'No privileged changes detected for this account'),
    )
    attackTimeline.push(
      tl(3600, createdAt, 'attacker', isSpray ? 'Spray campaign began from anonymizer ASN' : 'Initial access obtained (AiTM phish / leaked credential)', isSpray ? '40 accounts, 1-3 attempts each' : 'Credential + session token in attacker hands'),
      tl(600, createdAt, 'user', 'Legitimate sign-in from HQ', 'Baseline session — corp device, trusted network'),
      tl(isFatigue ? 200 : 480, createdAt, 'attacker', 'Suspicious sign-in from ' + geo, isFatigue ? 'Password correct; 7 MFA denials, then approval' : 'MFA bypassed via token replay'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'IAM rule'),
    )
    if (key === 'impossible-travel') {
      mitre.push(
        { id: 'T1078.004', name: 'Valid Accounts: Cloud Accounts', tactic: 'Stealth', subTechnique: '.004', explanation: 'Attacker is using the REAL account with a replayed session token — avoids tripping password checks.' },
        { id: 'T1621', name: 'Multi-Factor Authentication Request Generation', tactic: 'Credential Access', explanation: 'Applies to the MFA-fatigue variant: repeated push generation to wear the user down.' },
      )
    }
    relatedUsers = isSpray ? ['3 compromised users (see auth history)'] : [u]
    relatedAssets = ['azure-ad / SSO tenant', h]
  }

  // ============ ENDPOINT (EDR) ============
  if (key === 'malware-dropper' || key === 'ransomware' || key === 'lateral-psexec' || key === 'lateral-wmi' || key === 'priv-esc' || key === 'suspicious-powershell') {
    const isRw = key === 'ransomware'
    const isPs = key === 'suspicious-powershell'
    const isLat = key === 'lateral-wmi' || key === 'lateral-psexec'
    endpoint = {
      deviceId: `WS-${hex(6).toUpperCase()}`,
      os: isRw ? 'Windows Server 2022 (file server)' : 'Windows 11 23H2 (build 22631)',
      agentVersion: 'EDR 7.4.2',
      loggedInUser: u,
      processTree: isRw ? [
        { pid: '8120', name: 'svchost_update.exe', cmd: '"C:\\Users\\...\\Templates\\svchost_update.exe"', user: u, note: 'dropper from phishing campaign' },
        { pid: '8844', name: 'cmd.exe', cmd: 'cmd.exe /c vssadmin delete shadows /all /quiet', parent: 'svchost_update.exe (8120)', user: u, note: 'shadow copy deletion — ransomware staging' },
        { pid: '9012', name: 'encrypt_worker.exe', cmd: 'encrypt_worker.exe --mode fast --skip-docs C:\\Shares\\Finance', parent: 'cmd.exe (8844)', user: u, note: 'MASS FILE WRITE: 14,203 files modified in 4 min' },
      ] : isPs ? [
        { pid: '6220', name: 'explorer.exe', cmd: 'explorer.exe', user: u },
        { pid: '7014', name: 'WINWORD.EXE', cmd: 'WINWORD.EXE /n "QuarterlyReport.docm"', parent: 'explorer.exe (6220)', user: u, note: 'delivery vector' },
        { pid: '7288', name: 'powershell.exe', cmd: 'powershell -nop -w hidden -enc SQBFAFgAIAAo...', parent: 'WINWORD.EXE (7014)', user: u, note: 'encoded scriptblock — flag source' },
        { pid: '7312', name: 'net.exe', cmd: 'net group "Domain Admins" /domain', parent: 'powershell.exe (7288)', user: u, note: 'discovery — AD group enumeration' },
      ] : isLat ? [
        { pid: '3120', name: 'wmiexec/psexec pattern', cmd: key === 'lateral-wmi' ? 'wmiprvse.exe -Embedding (remote WMI exec from 10.0.2.55)' : 'PSEXESVC.exe installed as service by 10.0.2.55', user: 'SYSTEM', note: 'remote execution from compromised workstation' },
        { pid: '3400', name: 'cmd.exe', cmd: 'cmd.exe /c whoami >> \\\\filesrv-01\\admin$\\out.txt', parent: 'wmiprvse.exe (3120)', user: 'SYSTEM', note: 'command output exfil to admin share' },
      ] : [
        { pid: '4108', name: 'WINWORD.EXE', cmd: 'WINWORD.EXE /n "PasswordReset.docm"', user: u },
        { pid: '5212', name: 'powershell.exe', cmd: 'powershell -nop -w hidden -enc SQBFAFgA...', parent: 'WINWORD.EXE (4108)', user: u },
        { pid: '3312', name: 'svchost_update.exe', cmd: '"...\\Templates\\svchost_update.exe"', parent: 'powershell.exe (5212)', user: u, note: key === 'priv-esc' ? 'requested SeDebugPrivilege — token manipulation' : 'dropped payload' },
      ],
      files: isRw
        ? [{ path: 'C:\\Shares\\Finance\\*.xlsx → *.frsr', verdict: 'encrypted in place (AES-256 + RSA pub key)', action: 'EDR killed encrypt_worker at 23% share coverage' }]
        : [{ path: `C:\\Users\\${u}\\AppData\\Roaming\\Microsoft\\Templates\\svchost_update.exe`, sha256: fileSha, verdict: 'Trojan.Dropper (ConfuserEx)', action: 'quarantined' }],
      registry: [{ key: 'HKCU\\...\\Run\\OneDriveSyncUpdate', value: '"...\\svchost_update.exe"', verdict: 'persistence' }],
      persistence: isRw ? ['Scheduled task: \\Ransomware\\encrypt (created 09:41)', 'Volume shadow copies DELETED (vssadmin)'] : ['HKCU Run key: OneDriveSyncUpdate'],
      sandboxVerdict: isRw ? 'Ransomware (score 100/100 — canary file touched)' : 'Malicious (score 96/100)',
    }
    network = {
      connections: isRw
        ? [{ ts: after(120), proto: 'SMB', src: ctx?.intIP ?? h, dst: '10.0.2.10', dstPort: 445, info: 'lateral SMB touch on db-server-02 admin shares', verdict: 'lateral movement attempt' }]
        : [{ ts: after(30), proto: 'TCP', src: ctx?.intIP ?? h, dst, dstPort: 443, info: `TLS to ${d || 'C2 infrastructure'}`, verdict: 'C2 — pending confirmation' }],
      // data quality: the C2 domain resolves to the C2 IP (dst) — never to the victim
      dns: d ? [{ ts: after(45), query: d, qtype: 'A', answer: dst, verdict: 'malicious' }] : undefined,
    }
    logs.push(log('EDR', 1, createdAt, `${isoMinus(createdAt, 1)} edr host=${h} user=${u} detection=${meta?.rule} severity=${a.severity} proc=${isRw ? 'encrypt_worker.exe' : 'powershell.exe'} action=${isRw ? 'terminated' : 'monitored'} filehash=${fileSha} first_seen=${evt(0)}`))
    events.push(
      { id: 'SYS-4688', ts: after(5), name: 'Windows Event 4688 — process creation', details: `${isRw ? 'encrypt_worker.exe' : 'powershell.exe -enc …'} spawned by parent WINWORD.EXE on ${h} (Sysmon EID 1: hash, parent chain captured).` },
      { id: 'SYS-3', ts: after(30), name: 'Sysmon EID 3 — network connection', details: `Connection to ${isRw ? '10.0.2.10' : dst}:${isRw ? 445 : 443} initiated by ${u}.` },
      { id: 'SYS-11', ts: after(15), name: 'Sysmon EID 11 — file write', details: isRw ? 'Mass file modification: 14,203 writes/4min on C:\\Shares\\Finance (canary touched at 09:44:12)' : 'Payload written to AppData\\Roaming\\Microsoft\\Templates\\' },
      { id: 'SYS-13', ts: after(35), name: 'Sysmon EID 13 — registry set', details: 'Run key OneDriveSyncUpdate created (persistence).' },
    )
    attackTimeline.push(
      stageOffsetSec != null && ctx?.campaignBaseTs
        ? { ts: ctx.campaignBaseTs, actor: 'attacker', event: 'Initial access via phishing payload', details: `Campaign stage 1 delivery — correlated email alert (this is stage ${ctx.campaignStep}/${ctx.campaignSteps})` }
        : tl(3600, createdAt, 'attacker', isLat ? 'Initial foothold on workstation (from earlier phishing alert)' : 'Initial access via phishing payload', 'Prior chain alert references this host'),
      stageOffsetSec != null
        ? { ts: evt(0), actor: 'attacker', event: 'Payload execution on ' + h, details: isRw ? 'Dropper launched encrypt_worker' : 'Encoded PowerShell execution' }
        : tl(300, createdAt, 'attacker', 'Payload execution on ' + h, isRw ? 'Dropper launched encrypt_worker' : 'Encoded PowerShell execution'),
      stageOffsetSec != null
        ? { ts: after(40), actor: 'attacker', event: isRw ? 'Shadow copies deleted; encryption started' : 'Discovery + persistence established', details: 'vssadmin delete shadows /all' }
        : tl(240, createdAt, 'attacker', isRw ? 'Shadow copies deleted; encryption started' : 'Discovery + persistence established', 'vssadmin delete shadows /all'),
      tl(0, createdAt, 'system', 'EDR detection fired', meta?.rule ?? 'EDR rule'),
    )
    if (isRw) {
      mitre.push(
        { id: 'T1490', name: 'Inhibit System Recovery', tactic: 'Impact', explanation: 'vssadmin delete shadows — hallmark ransomware preparation.' },
        { id: 'T1486', name: 'Data Encrypted for Impact', tactic: 'Impact', explanation: 'Mass in-place encryption with extension change.' },
      )
    } else if (isPs) {
      mitre.push({ id: 'T1027', name: 'Obfuscated Files or Information', tactic: 'Stealth', explanation: 'Base64-encoded (-enc) scriptblock hides the payload from string-based detection.' })
    } else if (isLat) {
      mitre.push({ id: 'T1021.006', name: 'Remote Services: Windows Remote Management', tactic: 'Lateral Movement', subTechnique: isLat ? '.006' : undefined, explanation: 'WMI/PsExec remote execution to pivot from the initial foothold.' })
    } else if (key === 'priv-esc') {
      mitre.push({ id: 'T1134', name: 'Access Token Manipulation', tactic: 'Privilege Escalation', explanation: 'SeDebugPrivilege request + token duplication indicates privilege escalation tooling.' })
    }
    relatedUsers = [u]
    relatedAssets = [h, ...(isRw ? ['10.0.2.10 (db-server-02 — lateral SMB)'] : [])]
  }

  // ============ NETWORK / NDR / IDS / DNS ============
  if (key === 'c2-beacon' || key === 'port-scan' || key === 'dns-tunneling' || key === 'ddos' || key === 'ssh-bruteforce' || key === 'authorized-scan') {
    const isBeacon = key === 'c2-beacon'
    const isScan = key === 'port-scan' || key === 'authorized-scan'
    const isDns = key === 'dns-tunneling'
    const isBf = key === 'ssh-bruteforce'
    const isDdos = key === 'ddos'
    network = {
      connections: isBeacon
        ? Array.from({ length: 6 }, (_, i) => ({ ts: isoMinus(createdAt, (6 - i) * 60), proto: 'TCP', src: ctx?.intIP ?? h, dst, dstPort: 443, info: `TLS heartbeat #${i + 1}, ${rr(180, 220)}B up / ${rr(20, 60)}B down`, verdict: 'beacon pattern' }))
        : isBf
          ? Array.from({ length: 5 }, (_, i) => ({ ts: isoMinus(createdAt, (10 - i) * 12), proto: 'SSH', src: s, dst, dstPort: 22, info: `auth attempt ${i + 1}: ${i < 4 ? 'failure (invalid password)' : 'SUCCESS as root'}`, verdict: i === 4 ? 'compromise confirmed' : 'brute force' }))
          : isDdos
            ? [{ ts: isoMinus(createdAt, 60), proto: 'TCP', src: 'multi-source (48,112 unique)', dst, dstPort: 443, info: 'SYN flood: 3.4 Mpps, 41 Gbps aggregate', verdict: 'volumetric DDoS' }]
            : [{ ts: isoMinus(createdAt, 60), proto: 'TCP', src: s, dst, dstPort: rr(20, 9000), info: isDns ? 'DNS over TCP — oversized TXT responses' : `probe/sweep traffic (${isScan ? 'allowlisted scanner' : 'unknown scanner'})`, verdict: isScan ? 'benign — authorized scanner' : 'suspicious' }],
      dns: isDns
        ? Array.from({ length: 4 }, (_, i) => ({ ts: isoMinus(createdAt, (5 - i) * 30), query: `${hex(24)}.data.${d}`, qtype: 'TXT', answer: `TXT len=${rr(180, 253)}`, verdict: 'high-entropy subdomains — tunneling' }))
        : isBeacon ? [{ ts: after(0), query: d, qtype: 'A', answer: dst, verdict: 'known C2' }] : undefined,
      ja3: isBeacon ? 'a0e9f5b6c2d1e8f7a3b2c1d0e9f8a7b6 (Cobalt Strike default profile)' : undefined,
      beacon: isBeacon ? { intervalSec: 60, jitterPct: rr(2, 8), count: rr(14, 90) } : undefined,
      bytesIn: isBeacon ? 84_224 : isDdos ? 0 : rr(900_000, 42_000_000),
      bytesOut: isBeacon ? 1_203_200 : isDdos ? 0 : rr(120_000, 4_200_000),
    }
    if (isBf) {
      logs.push(log('SSH daemon (target)', 0, createdAt, `${isoMinus(createdAt, 0)} sshd[1321]: Failed password for root from ${s} port ${rr(40000, 60000)} ssh2 — 214 failures in 6m, then: Accepted password for root from ${s}`))
      events.push(
        ev('AUTH-4768', 360, createdAt, 'Kerberos/SSH auth storm', `214 SSH failures from ${s} against root/admin/deploy within 6 minutes — threshold rule fired on #180.`),
        ev('AUTH-4624', 12, createdAt, 'Successful logon AFTER failures', `Accepted password for ROOT from ${s} — brute force succeeded. This escalates the alert from noise to confirmed compromise.`),
      )
      attackTimeline.push(
        tl(420, createdAt, 'attacker', 'SSH brute force started', 'Password list against root/admin/deploy'),
        tl(12, createdAt, 'attacker', 'Successful root authentication', 'Compromise of internet-facing server'),
        tl(0, createdAt, 'system', 'SIEM correlation fired', meta?.rule ?? 'auth threshold'),
      )
      mitre.push({ id: 'T1110.001', name: 'Brute Force: Password Guessing', tactic: 'Credential Access', subTechnique: '.001', explanation: 'Repeated password guesses over SSH; the successful logon is the critical escalation signal.' })
      relatedAssets = [dst]
    }
    if (isBeacon) {
      const dwellMin = Math.max(2, Math.round((stageOffsetSec ?? 5400) / 60))
      events.push(
        ev('NDR-3311', 300, createdAt, 'Beacon model triggered', `Periodic TLS flows ${ctx?.intIP ?? h} → ${dst}:443 every ~60s ±${network.beacon?.jitterPct}% jitter over ${dwellMin} min. Model score 0.97.`),
        ev('PROXY-1182', 280, createdAt, 'Proxy corroboration', 'Egress to fresh domain (registered ' + a.enrichment.whoisAge + '), category uncategorized, no prior org history.'),
      )
      attackTimeline.push(
        stageOffsetSec != null
          ? { ts: anchor, actor: 'attacker', event: 'Implant beaconing started (post-exploitation)', details: `Follows dropper execution on ${h} — campaign stage ${ctx?.campaignStep}/${ctx?.campaignSteps}` }
          : tl(5400, createdAt, 'attacker', 'Implant beaconing started (post-exploitation)', 'Follows earlier dropper execution on ' + h),
        tl(300, createdAt, 'system', 'NDR beacon model fired', 'Low-jitter periodic pattern'),
        tl(0, createdAt, 'system', 'Alert raised', meta?.rule ?? 'NDR rule'),
      )
      mitre.push({ id: 'T1071.001', name: 'Application Layer Protocol: Web Protocols', tactic: 'Command and Control', subTechnique: '.001', explanation: 'HTTPS beaconing to C2 over TLS 443 blends with normal web traffic.' })
      relatedAssets = [h]
    }
    if (isScan) {
      attackTimeline.push(
        tl(300, createdAt, isScan && key === 'authorized-scan' ? 'scanner (authorized)' : 'attacker', 'Port sweep began', `${rr(20, 100)} ports probed`),
        tl(0, createdAt, 'system', 'IDS signature fired', meta?.rule ?? 'IDS rule'),
      )
      if (key === 'port-scan') mitre.push({ id: 'T1595', name: 'Active Scanning', tactic: 'Reconnaissance', explanation: 'External reconnaissance probing the internet-facing surface — often the first step of a chain.' })
      relatedAssets = [dst]
    }
    if (isDns) {
      events.push(ev('DNS-5510', 300, createdAt, 'Tunnel detection', 'TXT query entropy 4.7 bits/char; 1,842 unique subdomains under ' + d + ' in 90 min — encoded data channel.'))
      mitre.push({ id: 'T1071.004', name: 'Application Layer Protocol: DNS', tactic: 'Command and Control', subTechnique: '.004', explanation: 'DNS TXT queries carry encoded C2 traffic / exfil — classic tunneling.' })
      relatedAssets = [h]
    }
    if (isDdos) {
      attackTimeline.push(tl(120, createdAt, 'attacker', 'Volumetric attack started', '48k-source SYN flood'), tl(0, createdAt, 'system', 'Scrubbing engaged', 'Auto-mitigation at edge'))
    }
  }

  // ============ PHISHING CLICK (proxy) ============
  // Gold-standard stage 2: the credential-phish click. Ties the campaign
  // story together — the SAME victim user/host from the delivery stage now
  // submits credentials to the SAME attacker domain, which resolves to the
  // SAME external IP the later payload/C2 stages use.
  if (key === 'phishing-url-click') {
    const story = stageOffsetSec != null
    const clickBytesIn = parseInt(/bytes_in=(\d+)/.exec(a.rawLog)?.[1] ?? '900', 10)
    const clickBytesOut = parseInt(/bytes_out=(\d+)/.exec(a.rawLog)?.[1] ?? '2600', 10)
    network = {
      connections: [
        { ts: after(5), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: 443, info: `TLS POST https://${d}/login — form submission (${clickBytesIn}B up / ${clickBytesOut}B down)`, verdict: 'credential submission to look-alike page' },
      ],
      // the look-alike domain resolves to the attacker IP (dst) — one
      // infrastructure across the whole campaign
      dns: [{ ts: evt(10), query: d, qtype: 'A', answer: dst, verdict: 'newly registered look-alike domain' }],
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126',
      bytesIn: clickBytesOut, bytesOut: clickBytesIn,
    }
    logs.push(log('Web Proxy', 1, createdAt, `${isoMinus(createdAt, 1)} PROXY alert user=${u} host=${h} url="https://${d}/login" category="credential_theft" intel="PhishTank,OpenPhish" action=alert`))
    events.push(
      { id: 'PROXY-1140', ts: after(5), name: 'Proxy: credential-phish POST flagged', details: `POST to known phishing domain ${d} with a password field submitted from ${ctx?.intIP ?? s} (${h}).` },
      { id: 'DNS-2201', ts: evt(10), name: 'Resolver: look-alike domain resolved', details: `${d} → ${dst} (registered ${a.enrichment.whoisAge}, no prior org history).` },
    )
    attackTimeline.push(
      story && ctx?.campaignBaseTs
        ? { ts: ctx.campaignBaseTs, actor: 'attacker', event: 'Phishing email delivered (campaign stage 1)', details: `Look-alike sender reached user ${u}` }
        : tl(300, createdAt, 'attacker', 'Phishing email delivered', `Look-alike sender reached ${u}`),
      story
        ? { ts: anchor, actor: 'user', event: `User ${u} clicked the link and submitted credentials`, details: `POST to ${d}/login from ${ctx?.intIP ?? s} — credentials considered harvested` }
        : tl(60, createdAt, 'user', 'Link clicked, credentials submitted', `POST to ${d}/login`),
      tl(0, createdAt, 'system', 'Proxy detection raised', meta?.rule ?? 'proxy rule'),
    )
    relatedUsers = [u]
    relatedAssets = [h]
  }

  // ============ WEB / WAF ============
  if (key === 'sqli' || key === 'xss' || key === 'api-abuse' || key === 'pentest') {
    const isSqli = key === 'sqli'
    network = {
      connections: [{ ts: isoMinus(createdAt, 30), proto: 'HTTPS', src: s, dst, dstPort: 443, info: `${rr(20, 90)} malicious requests in ${rr(2, 9)} min`, verdict: key === 'pentest' ? 'authorized red team' : 'attack traffic' }],
      userAgent: isSqli ? 'sqlmap/1.8' : key === 'api-abuse' ? 'python-requests/2.31' : 'Mozilla/5.0 (X11; Linux x86_64) BurpSuite',
    }
    events.push(
      ev('WAF-9910', 60, createdAt, 'WAF rule matches', `${rr(20, 90)} requests matched ${meta?.rule}; blocked=${key === 'pentest' ? 'true' : isSqli ? 'true (2 slipped: 502 backend errors)' : 'true'}`),
      ev('APP-500', 40, createdAt, 'Backend errors', isSqli ? 'Two requests produced HTTP 500 + MySQL syntax error in app log — payload REACHED the database layer' : 'No backend errors — probes were blocked at edge'),
    )
    attackTimeline.push(
      tl(300, createdAt, 'attacker', 'Target enumeration', 'Directory brute-force / parameter mapping'),
      tl(60, createdAt, 'attacker', isSqli ? 'SQL injection attempts began' : 'Injection probes began', meta?.rule ?? 'WAF rule'),
      tl(0, createdAt, 'system', 'WAF alert fired', meta?.rule ?? 'WAF rule'),
    )
    if (isSqli) mitre.push({ id: 'T1190', name: 'Exploit Public-Facing Application', tactic: 'Initial Access', explanation: 'Direct exploitation attempt against the internet-facing app; 500 errors suggest partial success — verify with DB logs.' })
    relatedAssets = [h]
  }

  // ============ CLOUD ============
  if (key === 'container-escape') {
    cloud = {
      provider: 'Kubernetes (audit.k8s.io/v1)',
      account: `system:serviceaccount:prod:${u}`,
      apiCalls: [
        { ts: isoMinus(createdAt, 900), call: 'pods/create (privileged:true, hostPID:true)', resource: 'namespace/prod pod/diag-helper', verdict: 'review' },
        { ts: isoMinus(createdAt, 420), call: 'pods/exec (nsenter -t 1 -m -u -i -n)', resource: `node/${h}`, verdict: 'review' },
        { ts: isoMinus(createdAt, 180), call: 'secrets/list', resource: 'namespace/kube-system', verdict: 'review' },
      ],
      resources: [`node/${h}`, 'namespace/prod', 'namespace/kube-system'],
    }
    events.push(
      ev('K8S-6443', 900, createdAt, 'Privileged pod admitted', `Pod created with privileged=true and hostPID=true on node ${h} by ${u}.`),
      ev('K8S-6444', 420, createdAt, 'Namespace escape syscall', `nsenter targeting PID 1 observed inside container on ${h} — review kubelet audit and node runtime logs.`),
    )
    attackTimeline.push(
      tl(900, createdAt, 'unattributed', 'Privileged pod scheduled', `hostPID=true on ${h}`),
      tl(420, createdAt, 'unattributed', 'pods/exec nsenter invoked', 'host mount namespace targeted'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'k8s rule'),
    )
    mitre.push({ id: 'T1611', name: 'Escape to Host', tactic: 'Privilege Escalation', explanation: 'Privileged container with hostPID can enter the node mount namespace via nsenter.' })
    relatedAssets = [h, 'k8s-cluster-prod']
  } else if (key === 'cloud-key' || key === 'cloud-suspicious-login' || key === 'public-storage') {
    const isKey = key === 'cloud-key'
    const isStore = key === 'public-storage'
    cloud = {
      provider: isStore ? 'AWS S3 (CSPM)' : 'AWS (CloudTrail)',
      account: isKey ? 'ci-deploy-prod (access key AKIA…' + hex(4).toUpperCase() + ')' : isStore ? 'prod-data-lake' : 'corp-admin (IAM user)',
      apiCalls: isKey
        ? [
          { ts: isoMinus(createdAt, 3600), call: 'ListBuckets', resource: 'all regions', verdict: 'discovery — new ASN for this key' },
          { ts: isoMinus(createdAt, 3500), call: 'GetSecretValue', resource: 'prod/secrets/db-credentials', verdict: 'credential access — CRITICAL' },
          { ts: isoMinus(createdAt, 3400), call: 'PutBucketPolicy', resource: 'prod-data-lake', verdict: 'persistence/impact — attempted public grant' },
        ]
        : isStore
          ? [
            { ts: isoMinus(createdAt, 7200), call: 'PutBucketAcl public-read', resource: 'prod-data-lake/crm-exports/*', verdict: 'CRITICAL — 1.2M customer records exposed' },
            { ts: isoMinus(createdAt, 3600), call: 'ListObjects', resource: 'prod-data-lake/crm-exports/', verdict: 'unknown principal — external enumeration' },
          ]
          : [
            { ts: isoMinus(createdAt, 2400), call: 'ConsoleLogin', resource: 'corp-admin', verdict: 'from ' + a.enrichment.srcGeo + ' — new geo, no MFA' },
            { ts: isoMinus(createdAt, 2300), call: 'CreateAccessKey', resource: 'user/corp-admin', verdict: 'persistence — new key minted' },
            { ts: isoMinus(createdAt, 2200), call: 'AttachUserPolicy AdministratorAccess', resource: 'user/new-relic-monitor', verdict: 'privilege escalation' },
          ],
      resources: isStore ? ['s3://prod-data-lake/crm-exports/ (1.2M rows, PII)', 's3://prod-data-lake/finance/'] : ['secretsmanager:prod/*', 's3://prod-data-lake', 'iam:user/corp-admin'],
    }
    events.push(
      ev('CT-4410', 3500, createdAt, 'CloudTrail: anomaly', isKey ? 'Access key used from new ASN (AS' + rr(10000, 65000) + ') with no prior 90-day history — CI keys never call GetSecretValue.' : 'ConsoleLogin from new geo without MFA; CreateAccessKey within 2 min — takeover pattern.'),
      ev('CSPM-220', 60, createdAt, 'Posture drift detected', isStore ? 'Bucket ACL changed to public-read — CSPM auto-flagged within 60s.' : 'IAM drift: AdministratorAccess attached to monitoring role.'),
    )
    attackTimeline.push(
      tl(7200, createdAt, 'attacker', isKey ? 'Leaked CI key found (public repo commit)' : 'Initial cloud access', isKey ? 'Key committed to public GitHub 3 days ago' : 'Credential stuffing / session theft'),
      tl(3500, createdAt, 'attacker', isKey ? 'Discovery + secret access with stolen key' : 'Privilege escalation + persistence', 'GetSecretValue on prod DB credentials'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'cloud rule'),
    )
    if (isKey) mitre.push(
      { id: 'T1528', name: 'Steal Application Access Token', tactic: 'Credential Access', explanation: 'Static cloud keys committed to a public repo — attacker used them directly.' },
      { id: 'T1078.004', name: 'Valid Accounts: Cloud Accounts', tactic: 'Stealth', subTechnique: '.004', explanation: 'Valid key = legitimate-looking API calls; detection relies on behavior baselines.' },
    )
    relatedAssets = ['AWS account prod', ...(cloud.resources ?? []).slice(0, 2)]
  }

  // ============ DATA / DLP / INSIDER ============
  if (key === 'backup-exfil-lookalike') {
    const rawGbB = Number(/"bytes":"(\d+)GB"/.exec(a.rawLog)?.[1] ?? 0)
    const volGbB = rawGbB > 0 ? rawGbB : (100 + rr(0, 600))
    const rawJobB = /"job":"BACKUP-(\d+)"/.exec(a.rawLog)?.[1] ?? String(rr(100, 999))
    network = {
      connections: [{ ts: isoMinus(createdAt, 3600), proto: 'TCP', src: h, dst: '10.0.9.20', dstPort: 10000, info: `${volGbB} GB to internal vault — job BACKUP-${rawJobB}`, verdict: 'benign — internal vault' }],
      dns: [{ ts: isoMinus(createdAt, 3660), query: 'vault.internal.example', qtype: 'A', answer: '10.0.9.20' }],
      userAgent: 'backup-agent/4.12',
    }
    events.push(
      ev('BKP-1040', 3600, createdAt, 'Scheduled transfer started', `Job BACKUP-${rawJobB} initiated ${volGbB} GB transfer from ${h} to 10.0.9.20:10000.`),
      ev('DLP-8801', 60, createdAt, 'Volume heuristic triggered', `Verify job BACKUP-${rawJobB} against CMDB and the nightly backup change window.`),
    )
    attackTimeline.push(
      tl(3600, createdAt, 'system', 'Backup transfer started', `${volGbB} GB -> 10.0.9.20:10000`),
      tl(0, createdAt, 'system', 'Volume rule fired', meta?.rule ?? 'DLP rule'),
    )
    relatedUsers = [u]
    relatedAssets = [h, '10.0.9.20 (internal vault)']
  } else if (key === 'data-exfil' || key === 'insider-usb' || key === 'mass-download' || key === 'insider-privilege') {
    const isInsider = key === 'insider-usb' || key === 'insider-privilege'
    // v67(c): DLP volumes are PARSED from the alert's own rawLog, never
    // re-drawn — evidence must agree with the log the analyst reads.
    const rawBytes = Number(/"bytes":(\d+)/.exec(a.rawLog)?.[1] ?? 0)
    const rawGb = Number(/"bytes":"(\d+)GB"/.exec(a.rawLog)?.[1] ?? 0)
    const rawJob = /"job":"BACKUP-(\d+)"/.exec(a.rawLog)?.[1]
    // USB copy volume renders in GB (the DLP-USB log's bytes are GB-scale);
    // the cloud-exfil volume renders in MB.
    const volMb = rawBytes > 0 ? Math.round(rawBytes / 1_000_000) : rr(200, 900)
    const volGbTxt = rawBytes > 0 ? (Math.round(rawBytes / 1_000_000) / 1000).toFixed(1) : `${rr(1, 12)}.${rr(0, 9)}`
    const volGb = rawGb > 0 ? rawGb : (100 + rr(0, 899))
    const jobId = rawJob ?? String(rr(100, 999))
    network = {
      connections: String(key) === 'backup-exfil-lookalike'
        ? [{ ts: isoMinus(createdAt, 7200), proto: 'TCP', src: h, dst: '10.0.9.20', dstPort: 10000, info: `${volGb} GB to internal backup vault — job BACKUP-${jobId} OK`, verdict: 'benign — sanctioned vault' }]
        : [{ ts: isoMinus(createdAt, 600), proto: 'HTTPS', src: h, dst: s, dstPort: 443, info: `${volMb} MB ${isInsider ? 'to personal cloud drive' : 'outbound — no business justification on file'}`, verdict: 'suspected exfil channel' }],
      dns: [{ ts: isoMinus(createdAt, 660), query: isInsider ? 'sync.personal-drive.example' : d, qtype: 'A', answer: s, verdict: isInsider ? 'unsanctioned SaaS' : 'uncategorized' }],
      userAgent: isInsider ? 'Mozilla/5.0 personal-drive-sync/3.2' : 'curl/8.4',
    }
    endpoint = {
      deviceId: `WS-${hex(6).toUpperCase()}`, os: 'Windows 11 23H2', agentVersion: 'EDR 7.4.2 + DLP 5.1', loggedInUser: u,
      processTree: key === 'insider-privilege'
        ? [
          { pid: '5120', name: 'powershell.exe', cmd: `Add-ADGroupMember -Identity "Domain Admins" -Members ${u}`, user: u, note: 'self-granted Domain Admin — outside change process' },
          { pid: '5150', name: 'mmc.exe', cmd: 'dsa.msc (ADUC)', parent: 'powershell.exe (5120)', user: u, note: 'admin console from workstation (tiering violation)' },
        ]
        : [
          { pid: '4402', name: 'explorer.exe', cmd: 'explorer.exe', user: u },
          { pid: '4510', name: 'robocopy.exe', cmd: 'robocopy \\\\file-server-01\\Finance E:\\PersonalBackup /E /Z', parent: 'explorer.exe (4402)', user: u, note: `${volGbTxt} GB copied to USB volume — DLP flagged` },
        ],
      files: [{ path: 'E:\\PersonalBackup\\Finance\\', verdict: `sensitive: ${(/dlp_classifiers":\["([^"]+)"/.exec(a.rawLog)?.[1] ?? 'payroll, M&A drafts')} (classification: CONFIDENTIAL)`, action: `DLP blocked further copies; ${volGbTxt} GB already moved` }],
      registry: undefined,
      persistence: undefined,
    }
    events.push(
      ev('DLP-8810', 600, createdAt, 'DLP rule match', `${isInsider ? 'USB mass-copy' : 'Cloud upload'} of CONFIDENTIAL data by ${u}: ${volMb} MB. Policy: DATA-EXFIL-VOL. Action: ${isInsider ? 'block + alert' : 'alert only (monitor mode)'}.`),
      ev('UEBA-2210', 540, createdAt, 'UEBA anomaly', isInsider ? 'User activity 8.2σ above personal baseline; HR notice-period flag active (via SOC manager channel).' : 'Volume 6.1σ above host baseline; destination has no business record.'),
      ...(key === 'insider-privilege' ? [ev('DIR-4728', 520, createdAt, 'AD group membership change', `${u} added to Domain Admins by ${u} (self-service — no change ticket CHG-* found)`)] : []),
    )
    attackTimeline.push(
      tl(86400 * 7, createdAt, 'insider', 'Behavior drift begins', isInsider ? 'Late-night logins, access outside role (30-day UEBA window)' : 'Reconnaissance of file shares'),
      tl(900, createdAt, 'insider', 'Bulk data staged', isInsider ? `${volGbTxt} GB to USB` : 'Archive created on disk'),
      tl(600, createdAt, 'insider', 'Transfer initiated', isInsider ? 'USB copy' : 'Upload to external destination'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'DLP rule'),
    )
    relatedUsers = [u]
    relatedAssets = [h, 'file-server-01 (source share)']
    if (key === 'insider-privilege') mitre.push({ id: 'T1098', name: 'Account Manipulation', tactic: 'Persistence', explanation: 'Self-added group membership is both privilege escalation and persistence.' })
  }

  // ============ VULNERABILITY / SCA ============
  if (key === 'supply-chain') {
    events.push(
      ev('SCA-1102', 300, createdAt, 'SCA scan finding', `Dependency "${pick(['event-source-polyfill', 'node-ipc-like', 'colors-hex'])}@${rr(1, 9)}.${rr(0, 9)}.${rr(0, 9)}" matches malicious-package feed; build ${rr(1000, 9999)} quarantined.`),
      ev('CI-8870', 240, createdAt, 'Pipeline containment', 'Artifact promotion BLOCKED at staging gate; artifact digest recorded for estate hunt.'),
    )
    attackTimeline.push(
      tl(259200, createdAt, 'attacker', 'Package published / account takeover of maintainer', 'Typosquat or hijacked publish token'),
      tl(3600, createdAt, 'system', 'SCA scan during build', 'Dependency resolved from registry'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'SCA rule'),
    )
  }

  // ============ v14 ENDPOINT PLAYBOOK COVERAGE ============
  // cryptojacking · av-disabled · service-install · malware-outbreak
  if (key === 'cryptojacking' || key === 'av-disabled' || key === 'service-install' || key === 'malware-outbreak') {
    const isMiner = key === 'cryptojacking'
    const isAv = key === 'av-disabled'
    const isSvc = key === 'service-install'
    const isOutbreak = key === 'malware-outbreak'
    const binName = isMiner ? `${hex(6)}.exe` : isSvc ? `${hex(7)}.exe` : `${hex(8)}.exe`
    const binPath = isMiner
      ? `C:\\Users\\${u}\\AppData\\Local\\Temp\\${binName}`
      : isSvc ? `C:\\Windows\\Temp\\${binName}`
      : `C:\\Windows\\Temp\\${binName}`
    endpoint = {
      deviceId: `WS-${hex(6).toUpperCase()}`,
      os: h.startsWith('hr-') || h.startsWith('fin-') || h.startsWith('sales-') || h.includes('wks') ? 'Windows 11 23H2 (build 22631)' : 'Windows Server 2022 (build 20348)',
      agentVersion: 'EDR 7.4.2',
      loggedInUser: u,
      processTree: isMiner ? [
        { pid: '5104', name: 'explorer.exe', cmd: 'explorer.exe', user: u },
        { pid: '6208', name: 'msedge.exe', cmd: 'msedge.exe --inprivate', parent: 'explorer.exe (5104)', user: u, note: 'delivery — bundled "PC-Booster" installer downloaded' },
        { pid: '7312', name: 'installer.exe', cmd: `"C:\\Users\\${u}\\Downloads\\pc-booster-setup.exe" /silent`, parent: 'explorer.exe (5104)', user: u, note: 'bundle drops the miner' },
        { pid: '7480', name: binName, cmd: `"${binPath}" --pool=xmr.pool.support:${a.dstPort ?? 3333} --donate-level=1`, parent: 'installer.exe (7312)', user: u, note: 'XMRig-family miner — CPU 94-99% sustained' },
      ] : isAv ? [
        { pid: '2044', name: 'explorer.exe', cmd: 'explorer.exe', user: u },
        { pid: '3180', name: 'WINWORD.EXE', cmd: 'WINWORD.EXE /n "Invoice_2331.docm"', parent: 'explorer.exe (2044)', user: u, note: 'delivery vector — macro document' },
        { pid: '3316', name: 'powershell.exe', cmd: 'powershell -nop -c "Set-MpPreference -DisableRealtimeMonitoring $true; Add-MpPreference -ExclusionPath C:\\Windows\\Temp"', parent: 'WINWORD.EXE (3180)', user: u, note: 'AV disable + Temp exclusion added' },
        { pid: '3350', name: binName, cmd: `"${binPath}"`, parent: 'powershell.exe (3316)', user: u, note: 'payload staged while protection was OFF' },
      ] : isSvc ? [
        { pid: '4120', name: 'cmd.exe', cmd: 'cmd.exe /c sc.exe create WinMonSvc binPath= "C:\\Windows\\Temp\\WinMonSvc.exe" start= auto', user: u, note: 'service installed from user session — not deployment tooling' },
        { pid: '4132', name: 'services.exe', cmd: 'services.exe (service control manager)', user: 'SYSTEM', note: 'Event 7045: WinMonSvc registered, auto-start, LocalSystem' },
        { pid: '4144', name: 'WinMonSvc.exe', cmd: `"${binPath}"`, parent: 'services.exe (4132)', user: 'SYSTEM', note: 'unsigned binary executing as SYSTEM' },
      ] : [
        { pid: '2210', name: 'sccm-client.exe', cmd: 'ccmexec.exe (hijacked deployment job — under investigation)', user: 'SYSTEM', note: 'patient-zero vector hypothesis' },
        { pid: '2224', name: binName, cmd: `"${binPath}"`, parent: 'sccm-client.exe (2210)', user: 'SYSTEM', note: `loader executed on ${rr(5, 9)} hosts — same SHA256 everywhere` },
        { pid: '2236', name: 'powershell.exe', cmd: 'powershell -c "IEX (New-Object Net.WebClient).DownloadString(...)"', parent: `${binName} (2224)`, user: 'SYSTEM', note: `beacon to ${dst}:${a.dstPort ?? 443}` },
      ],
      files: [{
        path: binPath,
        sha256: fileSha,
        verdict: isMiner ? 'XMRig cryptominer (masquerading)' : isAv ? 'Trojan staged post-AV-disable' : isSvc ? 'Unsigned SYSTEM persistence binary' : 'Trojan.Loader (ConfuserEx)',
        action: isMiner ? 'monitored — quarantine pending' : isOutbreak ? 'hash pushed to GLOBAL blocklist' : 'quarantined',
      }],
      registry: isMiner ? [{ key: 'HKCU\\...\\Run', value: `"${binPath}"`, verdict: 'persistence — survives reboot' }]
        : isSvc ? [{ key: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\WinMonSvc', value: `ImagePath = ${binPath}`, verdict: 'SYSTEM service persistence' }]
        : isAv ? [{ key: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows Defender', value: 'DisableAntiSpyware = 1', verdict: 'defense tampering' }]
        : undefined,
      persistence: isMiner ? ['HKCU Run key → Temp binary', 'Miner respawns on reboot until key removed']
        : isSvc ? ['Service "WinMonSvc" (auto, LocalSystem)', 'Survives reboot + runs before user logon']
        : isAv ? ['Defender RT protection OFF + Temp exclusion path']
        : [`Same SHA256 on ${rr(5, 9)} hosts — fleet delivery`, 'Beacon destination shared across hosts'],
      sandboxVerdict: isMiner ? 'Cryptominer (score 91/100 — stratum protocol, high CPU)' : isOutbreak ? 'Malicious loader (score 97/100 — VT 53/70)' : 'Malicious (score 93/100)',
    }
    network = isMiner || isOutbreak ? {
      connections: isMiner
        ? [{ ts: after(45), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 3333, info: 'stratum mining protocol — steady hashrate share submits', verdict: 'mining pool traffic' }]
        : [{ ts: after(30), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 443, info: `loader beacon to ${dst} — shared across all infected hosts`, verdict: 'C2 — pending confirmation' }],
    } : undefined
    logs.push(
      log('EDR', 1, createdAt, `${isoMinus(createdAt, 1)} edr host=${h} user=${u} detection=${meta?.rule} severity=${a.severity} proc=${binName} action=${isOutbreak ? 'blocked' : 'monitored'} filehash=${fileSha} first_seen=${evt(0)}`),
      ...(isOutbreak ? [log('EDR', 12, createdAt, `${isoMinus(createdAt, 12)} edr hash_hunt sha256=${fileSha} hosts_matched=${rr(5, 9)} earliest=eng-wks-08 (${isoMinus(createdAt, 12600)}) latest=${h} (${isoMinus(createdAt, 120)}) — SPREADING`)] : []),
      ...(isAv ? [log('Windows Security', 8, createdAt, `${isoMinus(createdAt, 8)} SecurityEvent eid=5001 "Real-time protection is disabled" host=${h} actor=${u} | eid=7040 service=WinDefend start_type=disabled`)] : []),
      ...(isSvc ? [log('Windows System', 6, createdAt, `${isoMinus(createdAt, 6)} SystemLog eid=7045 "Service Name: WinMonSvc, Image Path: ${binPath}, Start Type: auto start, Account: LocalSystem" installed_by=${u}`)] : []),
    )
    events.push(
      { id: 'SYS-4688', ts: after(5), name: 'Windows Event 4688 — process creation', details: isMiner ? `${binName} spawned by bundle installer (Sysmon EID 1: unsigned, user-writable path).` : isAv ? 'powershell.exe executed Set-MpPreference -DisableRealtimeMonitoring under user context.' : isSvc ? 'sc.exe create executed from an interactive user session (not a deployment account).' : 'Loader binary spawned by ccmexec — hijacked deployment job hypothesis.' },
      { id: 'SYS-3', ts: after(30), name: 'Sysmon EID 3 — network connection', details: isMiner ? `Outbound ${a.dstPort ?? 3333}/TCP to ${dst} (stratum) initiated by ${binName}.` : `Outbound ${a.dstPort ?? 443}/TCP to ${dst} initiated by ${binName}.` },
      ...(isAv ? [{ id: 'SYS-1', ts: after(9), name: 'Windows Event 5001/7040', details: 'Defender real-time protection disabled; WinDefend start type changed to disabled. Tamper protection bypassed via admin path.' }] : []),
      ...(isSvc ? [{ id: 'SYS-7045', ts: after(6), name: 'Windows Event 7045 — new service installed', details: 'WinMonSvc → C:\\Windows\\Temp binary, auto-start, LocalSystem, no change ticket.' }] : []),
      ...(isOutbreak ? [{ id: 'EDR-HUNT', ts: after(12), name: 'EDR estate hash-hunt', details: `${rr(5, 9)} hosts executed the identical SHA256 within the window — global quarantine recommended, not per-host.` }] : []),
    )
    attackTimeline.push(
      tl(7200, createdAt, 'attacker', isMiner ? 'User downloads bundled installer ("PC booster")' : isAv ? 'Macro document opened (Invoice_2331.docm)' : isOutbreak ? 'Delivery into fleet (deployment tool / worm)' : 'Initial access / installer executed', 'Pre-detection activity'),
      tl(3600, createdAt, 'attacker', isAv ? 'AV disable command executed — protection OFF' : isOutbreak ? 'First execution of the loader (patient zero)' : isSvc ? 'sc.exe create run from user session' : 'Miner deployed with persistence', 'Stage preparation'),
      tl(300, createdAt, 'attacker', isOutbreak ? 'Staggered executions across hosts' : isAv ? 'Payload staged in Temp while protection off' : isSvc ? 'WinMonSvc auto-started as SYSTEM' : 'CPU saturation begins — user notices "slow PC"', 'Payload active'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'EDR rule'),
    )
    mitre.push(
      ...(isMiner ? [{ id: 'T1036', name: 'Masquerading', tactic: 'Stealth', explanation: 'Random-named unsigned binary in Temp impersonating a helper process.' }] : []),
      ...(isAv ? [
        { id: 'T1685', name: 'Disable or Modify Tools', tactic: 'Defense Impairment', explanation: 'Real-time protection disabled via Set-MpPreference before payload staging.' },
        { id: 'T1059.001', name: 'PowerShell', tactic: 'Execution', explanation: 'AV disable delivered through a PowerShell one-liner spawned by the document.' },
      ] : []),
      ...(isSvc ? [{ id: 'T1569.002', name: 'System Services: Service Execution', tactic: 'Execution', explanation: 'Payload launched via a registered service running as LOCAL SYSTEM.' }] : []),
      ...(isOutbreak ? [{ id: 'T1021.002', name: 'SMB/Windows Admin Shares', tactic: 'Lateral Movement', explanation: 'Staggered spread pattern indicates share-to-share copying between executions.' }] : []),
    )
    relatedUsers = [u]
    relatedAssets = isOutbreak ? [h, 'eng-wks-08 (patient zero)', `+${rr(3, 7)} hosts (see hash-hunt log)`] : [h]
  }

  // ============ v14 NETWORK PLAYBOOK COVERAGE ============
  // fw-exfil-volume · ti-domain-hit · dga-callback · nonstd-port · ti-ip-match · smb-worm
  if (key === 'fw-exfil-volume' || key === 'ti-domain-hit' || key === 'dga-callback' || key === 'nonstd-port' || key === 'ti-ip-match' || key === 'smb-worm') {
    const isExfil = key === 'fw-exfil-volume'
    const isTiDom = key === 'ti-domain-hit'
    const isDga = key === 'dga-callback'
    const isPort = key === 'nonstd-port'
    const isWorm = key === 'smb-worm'
    const bo = parseInt(/bytes_out=(\d+)/.exec(a.rawLog)?.[1] ?? '0', 10)
    const bi = parseInt(/bytes_in=(\d+)/.exec(a.rawLog)?.[1] ?? '0', 10)
    network = {
      connections: isExfil
        ? [{ ts: after(120), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 8443, info: `bulk upload session — ${(bo / 1_000_000_000).toFixed(1)} GB out vs ${(bi / 1_000_000).toFixed(0)} MB in, 02:04-02:31 local`, verdict: 'exfil-shaped volume skew' }]
        : isTiDom
          ? [{ ts: after(60), proto: 'HTTPS', src: ctx?.intIP ?? s, dst, dstPort: 443, info: `GET https://${d}/auth — ALLOWED once before category feed updated`, verdict: 'TI-listed infrastructure' },
             { ts: after(20), proto: 'HTTPS', src: ctx?.intIP ?? s, dst, dstPort: 443, info: '14 further attempts BLOCKED at proxy', verdict: 'blocked at edge' }]
          : isDga
            ? [{ ts: after(90), proto: 'DNS', src: ctx?.intIP ?? s, dst: '10.0.1.1', dstPort: 53, info: `${rr(280, 520)} queries in ${rr(12, 25)} min — ${rr(88, 97)}% NXDOMAIN, high-entropy qnames`, verdict: 'DGA callback storm' }]
            : isPort
              ? [{ ts: after(150), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 6666, info: `ESTABLISHED ${rr(25, 180)} min — keystroke-sized bidirectional bursts, no encryption`, verdict: 'interactive C2 channel' }]
              : isWorm
                ? [{ ts: after(40), proto: 'SMB', src: ctx?.intIP ?? s, dst: '10.0.2.10', dstPort: 445, info: 'MS17-010 probe + payload write (identical file size)', verdict: 'propagation attempt' },
                   { ts: after(80), proto: 'SMB', src: ctx?.intIP ?? s, dst: '192.168.1.50', dstPort: 445, info: 'session established, payload written', verdict: 'INFECTED' },
                   { ts: after(140), proto: 'SMB', src: ctx?.intIP ?? s, dst: '10.0.3.100', dstPort: 445, info: 'session established, payload written', verdict: 'INFECTED' },
                   { ts: after(220), proto: 'SMB', src: ctx?.intIP ?? s, dst: '172.16.0.10', dstPort: 445, info: 'session established, payload written', verdict: 'INFECTED' },
                   { ts: after(260), proto: 'TCP', src: ctx?.intIP ?? s, dst: '10.0.2.55', dstPort: 445, info: `445 sweep continues — ${rr(40, 120)} targets probed in window`, verdict: 'active sweep' }]
                : [{ ts: after(60), proto: 'TCP', src: ctx?.intIP ?? s, dst, dstPort: a.dstPort ?? 443, info: `outbound to TI-listed C2 — ${rr(40, 900)} connections over ${rr(2, 5)} days`, verdict: 'known C2 infrastructure' }],
      ...(isDga ? {
        dns: [
          { ts: after(95), query: d, qtype: 'A', answer: 'NXDOMAIN', verdict: 'generated — unregistered' },
          { ts: after(75), query: `${hex(11)}.top`, qtype: 'A', answer: 'NXDOMAIN', verdict: 'generated — unregistered' },
          { ts: after(60), query: `${hex(12)}.xyz`, qtype: 'A', answer: 'NXDOMAIN', verdict: 'generated — unregistered' },
          { ts: after(45), query: d, qtype: 'A', answer: dst, verdict: 'RESOLVED — fresh registration, live C2' },
        ],
      } : {}),
      ...(isExfil ? { bytesOut: bo, bytesIn: bi } : {}),
      ...(isTiDom ? { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } : {}),
      ...(isPort ? { ja3: 'unencrypted — no TLS handshake on channel' } : {}),
      ...(key === 'ti-ip-match' ? { beacon: { intervalSec: rr(120, 600), jitterPct: rr(3, 9), count: rr(40, 900) } } : {}),
    }
    logs.push(
      log(a.source, 1, createdAt, `${isoMinus(createdAt, 1)} ${isExfil ? 'fw' : isDga ? 'dns' : isWorm ? 'ndr' : 'ndr'} ${isExfil ? `action=allow src=${s} dst=${dst}:${a.dstPort ?? 8443} bytes_out=${bo} bytes_in=${bi} dst_asn="AS24940 Hetzner"` : isDga ? `src=${s} qname="${d}" rcode=NXDOMAIN nxdomain_pct=${rr(88, 97)} entropy=4.9 resolved_to=${dst}` : isWorm ? `src=${s} dst_port=445 targets_scanned=${rr(40, 120)} infected=${rr(4, 8)} spread=ACTIVE exploit_sig="MS17-010"` : isTiDom ? `src=${s} url="https://${d}/auth" action=allowed(1)/blocked(14) ti=[PhishTank; OpenPhish] whois_age="${rr(1, 4)} days"` : isPort ? `src=${s} dst=${dst}:6666 state=ESTABLISHED burst_pattern="keystroke-sized" dst_asn="AS9009 M247 (bulletproof)"` : `src=${s} dst=${dst}:${a.dstPort ?? 443} direction=outbound ti=[EmergingThreats:known C2 infrastructure] first_seen="${rr(2, 5)}d ago"`} verdict=${isExfil ? 'exfil_suspected' : 'malicious'}`),
      ...(isTiDom || key === 'ti-ip-match' ? [log('Threat Intel', 2, createdAt, `${isoMinus(createdAt, 2)} ti_join indicator=${isTiDom ? d : dst} source=${isTiDom ? 'PhishTank + OpenPhish' : 'EmergingThreats + AlienVault OTX'} verdict=malicious confidence=High last_listed="${rr(3, 40)}d ago" internal_matches=${isTiDom ? rr(6, 30) : 1}`)] : []),
    )
    events.push(
      { id: 'NET-9100', ts: after(45), name: isExfil ? 'Egress volume anomaly' : isWorm ? 'Internal propagation event' : 'Suspicious egress connection', details: isExfil ? `Volume baseline exceeded 30x — ${(bo / 1_000_000_000).toFixed(1)} GB to unseen destination outside backup windows.` : isWorm ? `${rr(4, 8)} hosts received identical payload writes over SMB in minutes.` : `Connection to ${dst} matched threat-intel list; session details in NDR flow record.` },
      { id: 'NET-9110', ts: after(20), name: isExfil ? 'Firewall session telemetry' : isDga ? 'Resolver analytics flag' : isWorm ? 'SMB sweep telemetry' : 'Proxy/NDR block action', details: isExfil ? 'Session ran 02:04-02:31 local; unidentified application; no business owner on record.' : isDga ? 'NXDOMAIN storm signature — DGA family; one qname resolved to fresh registration.' : isWorm ? 'Source host sweeping 445 across multiple subnets.' : isTiDom ? '1 request allowed pre-feed-update, 14 blocked after — check what the allowed one returned.' : 'Bulletproof-host ASN destination; unencrypted interactive bursts.' },
      { id: 'NET-9120', ts: after(10), name: 'Correlation enrichment', details: isTiDom ? `${rr(6, 30)} other internal hosts requested the same domain — estate pivot required.` : isDga ? 'Pivot: Sysmon EID 22 on source host will name the querying process.' : 'Destination added to watchlist for estate-wide retro-hunt.' },
    )
    attackTimeline.push(
      tl(7200, createdAt, 'attacker', isExfil ? 'Data staged on the workstation (archiver activity suspected)' : isWorm ? 'Patient zero infected' : 'Implant / stager activated on host', 'Pre-detection'),
      tl(3600, createdAt, 'attacker', isExfil ? 'Reconnaissance of egress rules (slow probing)' : isDga ? 'DGA domain list generation began' : isWorm ? '445 sweep of adjacent subnets started' : isTiDom ? 'First resolution of attacker domain' : 'First C2 check-in to listed infrastructure', 'Preparation'),
      tl(120, createdAt, 'attacker', isExfil ? 'Bulk upload started (02:04 local)' : isWorm ? 'Payload written to first share' : isDga ? 'Query storm — 1 domain resolved' : isTiDom ? 'Allowed request reached credential page' : 'Ongoing interactive channel', 'Main event'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'network rule'),
    )
    mitre.push(
      ...(isExfil ? [{ id: 'T1567', name: 'Exfiltration Over Web Service', tactic: 'Exfiltration', explanation: 'Bulk push to cloud-hosted destination could be an upload endpoint; volume analysis is the confirmation path.' }] : []),
      ...(isDga ? [{ id: 'T1568.002', name: 'Dynamic Resolution: Domain Generation Algorithms', tactic: 'Command and Control', explanation: 'NXDOMAIN storm + entropy = algorithmatically generated C2 rotation.' }] : []),
      ...(isPort ? [{ id: 'T1090', name: 'Proxy', tactic: 'Command and Control', explanation: 'Bulletproof-host ASN destination is attacker-owned relay infrastructure.' }] : []),
      ...(isWorm ? [{ id: 'T1210', name: 'Exploitation of Remote Services', tactic: 'Lateral Movement', explanation: 'MS17-010 probe pattern = remote service exploitation for propagation.' }] : []),
      ...(isTiDom ? [{ id: 'T1583.001', name: 'Acquire Infrastructure: Domains', tactic: 'Resource Development', explanation: 'Freshly-registered domain on blocklists — attacker-owned infrastructure.' }] : []),
    )
    relatedAssets = isWorm ? [h, '10.0.2.10', '192.168.1.50', '10.0.3.100', '172.16.0.10'] : [h]
    if (isExfil || isTiDom || key === 'ti-ip-match' || isPort || isDga) relatedUsers = [u]
  }

  // ============ v14 IDENTITY PLAYBOOK COVERAGE ============
  // vpn-takeover · rdp-unusual-source
  if (key === 'vpn-takeover' || key === 'rdp-unusual-source') {
    const isVpn = key === 'vpn-takeover'
    const geo = a.enrichment.srcGeo
    identity = {
      accountType: u.startsWith('svc_') ? 'service account' : u === 'admin' ? 'privileged admin' : 'standard user',
      privilegeLevel: isVpn ? 'standard user + VPN remote-access entitlement' : 'DOMAIN ADMIN — Tier-0',
      authHistory: [
        { ts: isoMinus(createdAt, 86400), user: u, result: 'success', method: isVpn ? 'VPN (AnyConnect, MFA-enforced profile)' : 'interactive (LogonType 2, corp device)', src: '10.0.1.15', geo: 'Ashburn, US (HQ)', note: 'baseline — normal pattern' },
        ...(isVpn ? [
          { ts: isoMinus(createdAt, 360), user: u, result: 'failure' as const, method: 'VPN legacy profile — password', src: s, geo, note: `${rr(9, 16)} failures in ${rr(3, 6)} min — automated guessing` },
          { ts: isoMinus(createdAt, 240), user: u, result: 'success' as const, method: 'VPN legacy profile — password (NO MFA)', src: s, geo, note: 'tunnel established; internal IP assigned' },
        ] : [
          { ts: isoMinus(createdAt, 360), user: u, result: 'success' as const, method: 'network logon (LogonType 3) — anomalous', src: s, geo: 'internal', note: 'auth anomaly on the source workstation minutes earlier' },
          { ts: isoMinus(createdAt, 60), user: u, result: 'success' as const, method: 'remote interactive (LogonType 10 — RDP)', src: s, geo: 'internal', note: `RDP session on ${h} from non-jump-box workstation` },
        ]),
      ],
      sessions: isVpn
        ? [{ id: `VPN-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 240), status: 'active', src: s, geo, device: 'AnyConnect 4.10 (linux) — unmanaged', trust: 'untrusted — legacy profile, no MFA, no posture check' }]
        : [{ id: `RDP-${hex(6).toUpperCase()}`, startedAt: isoMinus(createdAt, 60), status: 'active', src: s, geo: 'internal (from workstation)', device: 'RDP session on dc-01', trust: 'off-policy source — outside jump-box subnet' }],
      mfa: {
        method: isVpn ? 'NONE — legacy split-tunnel profile lacks MFA enforcement' : 'n/a — interactive Kerberos (no IdP MFA path)',
        registered: isoMinus(createdAt, 15552000),
        events: isVpn
          ? [{ ts: isoMinus(createdAt, 240), method: 'none', result: 'MFA NOT ENFORCED — profile gap', note: 'conditional access did not cover the legacy VPN profile' }]
          : [{ ts: isoMinus(createdAt, 60), method: 'Kerberos PKINIT', result: 'no MFA — direct DC interactive logon', note: 'tiering policy bypassed' }],
      },
      riskSignals: isVpn
        ? ['failures-then-success from a single anonymizer ASN', 'geo never seen for this account', 'MFA not enforced on legacy profile', 'post-auth SMB toward file servers within minutes']
        : ['LogonType 10 to a domain controller', 'source outside jump-box subnet 10.0.9.0/24', 'Tier-0 account exposed to workstation credentials', 'prior auth anomaly on the same source host'],
      privilegedActivity: isVpn ? undefined : ['Interactive session on dc-01 — audit 4720/4732/7045 during session window'],
      passwordChangedAt: isoMinus(createdAt, 86400 * 60),
    }
    logs.push(
      log(isVpn ? 'VPN Gateway' : 'Windows Security', 1, createdAt, `${isoMinus(createdAt, 1)} ${isVpn ? `vpngw event=tunnel_auth user="${u}" attempts_failed=${rr(9, 16)} result=SUCCESS src=${s} geo="${geo}" asn="AS9009 M247 (anonymizer)" mfa=NOT_ENFORCED assigned_ip=${ctx?.intIP ?? s}` : `SecurityEvent eid=4624 logon_type=10 dst_host=${h} user=${u} src=${s} src_class=workstation dst_class=domain_controller auth=Kerberos`} verdict=compromise_suspected`),
      ...(isVpn ? [log('Firewall', 2, createdAt, `${isoMinus(createdAt, 2)} fw src=${ctx?.intIP ?? s} dst="file-server-01:445" action=allow note="post-tunnel SMB — first internal target reached"`)] : []),
    )
    events.push(
      { id: isVpn ? 'VPN-8810' : 'DIR-4624', ts: after(4), name: isVpn ? 'VPN tunnel established' : 'RDP session established', details: isVpn ? 'Legacy profile accepted password-only auth from anonymizer ASN — session ACTIVE until terminated.' : 'LogonType 10 (RemoteInteractive) on a domain controller from a standard workstation — policy violation.' },
      { id: isVpn ? 'VPN-8820' : 'DIR-4688', ts: after(15), name: isVpn ? 'Post-auth internal activity' : 'Session activity audit', details: isVpn ? 'Assigned internal IP began SMB sessions toward two file servers — treat as attacker reconnaissance.' : 'Review 4720/4728/7045 events on the DC during the session window — assume persistence attempts.' },
      { id: 'EID-8610', ts: after(25), name: 'Risk detection', details: isVpn ? 'Credential-guessing pattern on legacy profile; MFA gap flagged for conditional-access remediation.' : 'Tiering violation: Tier-0 interactive session from user subnet — cached credential exposure risk.' },
    )
    attackTimeline.push(
      tl(86400, createdAt, 'user', isVpn ? 'Last normal VPN sign-in from HQ' : 'Last normal interactive use of the account', 'Baseline'),
      tl(360, createdAt, 'attacker', isVpn ? 'Failure burst begins (credential stuffing)' : 'Auth anomaly on source workstation (earlier alert)', 'Attack phase 1'),
      tl(120, createdAt, 'attacker', isVpn ? 'Tunnel established — attacker inside the network' : 'RDP session to domain controller opened', 'Attack phase 2 — foothold'),
      tl(0, createdAt, 'system', 'Detection fired', meta?.rule ?? 'identity rule'),
    )
    mitre.push(
      ...(isVpn ? [{ id: 'T1110.001', name: 'Brute Force: Password Guessing', tactic: 'Credential Access', explanation: 'Failure burst then success = automated guessing that landed.' }] : []),
      ...(!isVpn ? [{ id: 'T1550.002', name: 'Pass the Hash', tactic: 'Lateral Movement', explanation: 'Interactive access from a possibly-infected workstation exposes domain creds to extraction.' }] : []),
    )
    relatedUsers = [u]
    relatedAssets = isVpn ? ['vpn-gateway', 'file-server-01'] : ['dc-01', h]
  }

  // ============ v14 EMAIL CAMPAIGN (blast radius) ============
  if (key === 'phish-campaign') {
    const recipients: string[] = []
    // v79 data-quality fix: the count is parsed from the raw log — the
    // template draws its OWN rr(28,40) for recipients=<N>, and this second
    // independent draw made the Email tab's purge list disagree with the
    // raw log (log=31 vs evidence=37) on every build.
    const n = parseInt(/recipients=(\d+)/.exec(a.rawLog)?.[1] ?? '31', 10)
    const pool = [...USERNAMES]
    for (let i = 0; i < Math.min(n, pool.length); i++) recipients.push(pool.splice(rr(0, pool.length - 1), 1)[0] + '@corp.example')
    for (let i = recipients.length; i < n; i++) recipients.push(`user${String(i + 1).padStart(2, '0')}@corp.example`)
    const clickers = recipients.slice(0, rr(3, 7))
    email = {
      from: `it-notifications@${d}`,
      replyTo: `helpdesk-verify@${d}`,
      subject: 'Urgent: verify your mailbox',
      messageId: `<${hex(12)}.${hex(8)}@${d}>`,
      recipients,
      spf: 'fail (sending IP not in SPF)',
      dkim: 'none — no signature present',
      dmarc: 'fail — policy p=none',
      deliveryStatus: `delivered to ${n} mailboxes before verdict; purge in progress`,
      attachments: [],
      urls: [{ url: `https://${d}/login`, verdict: 'credential harvesting (OpenPhish-listed)' }],
    }
    logs.push(
      log('Email Gateway', 2, createdAt, `${isoMinus(createdAt, 2)} SEG campaign_sweep sender=<it-notifications@${d}> subject="Urgent: verify your mailbox" recipients=${n} delivered_pre_quarantine=true spf=fail dmarc=fail purge="in progress" queue_ids=${rr(20, 40)}`),
      log('Web Proxy', 3, createdAt, `${isoMinus(createdAt, 3)} proxy url="https://${d}/login" clickers=${clickers.length} cred_submit=1 (user=${u}) verdict="credential harvesting — page rendered, POST captured"`),
    )
    events.push(
      { id: 'SEG-5100', ts: after(4), name: 'Gateway retrospective sweep', details: `${n} mailboxes received the same lure from single sender infrastructure; purge running.` },
      { id: 'SEG-5110', ts: after(2), name: 'Proxy correlation — blast radius', details: `${clickers.length} users navigated to the credential page; 1 session submitted credentials (${u}) — password must be treated as burned.` },
      { id: 'EID-8610', ts: after(1), name: 'Identity watch', details: 'Clickers placed under 72h sign-in anomaly watch; cred submitter sessions being revoked.' },
    )
    attackTimeline.push(
      tl(5400, createdAt, 'attacker', 'Campaign sent from single sender infrastructure', `${n} recipients`),
      tl(4800, createdAt, 'user', 'First clicks land on credential page', `${clickers.length} users rendered the page`),
      tl(4200, createdAt, 'attacker', 'Credential POST captured from one session', `${u} — password burned`),
      tl(0, createdAt, 'system', 'Detection fired (retrospective sweep)', meta?.rule ?? 'EGW campaign rule'),
    )
    mitre.push({ id: 'T1566.002', name: 'Phishing: Spearphishing Link', tactic: 'Initial Access', explanation: 'Credential-harvesting link delivered at campaign scale; blast radius is the analysis objective.' })
    relatedUsers = [u, `${clickers.length - 1} other clickers (see proxy log)`]
    relatedAssets = ['mail-gateway']
  }

  // ============ v14 SIEM HEALTH / LOG TAMPERING ============
  // log-gap · log-cleared
  if (key === 'log-gap' || key === 'log-cleared') {
    const isGap = key === 'log-gap'
    events.push(
      { id: isGap ? 'SIEM-HB' : 'WIN-1102', ts: after(30), name: isGap ? 'Ingestion heartbeat lost' : 'Audit log cleared', details: isGap ? `${h} stopped forwarding — expected ${rr(40, 140)} EPS, current 0. Network path verified OK (udp/514 reachable), so the source stopped SENDING.` : `Event 1102 "The audit log was cleared" on ${h} — issued by ${u}. Humans rarely have a legitimate reason to clear the Security log.` },
      { id: 'WIN-7040', ts: after(60), name: isGap ? 'Forwarder service disabled' : 'Prior service tampering check', details: isGap ? 'Event 7040: SplunkUniversalForwarder start type → disabled, actor = the account in this alert. Manual stop, not a crash.' : 'No forwarder tampering found — the clearance was direct (wevtutil cl Security / clear-log), which the 1102 event records.' },
      { id: 'SIEM-GAP', ts: after(5), name: 'Visibility gap opened', details: isGap ? `Blackout window ${rr(38, 90)} min and counting — all host activity in the gap is UNRECORDED. Treat as intrusion window.` : `Audit trail on ${h} is broken from the clearance instant — backfill from intermediate forwarders / EDR telemetry.` },
    )
    attackTimeline.push(
      tl(7200, createdAt, 'attacker', isGap ? 'Payload / staging activity begins (pre-silence)' : 'Primary payload executed or data staged', 'Suspected — visibility degrades from here'),
      tl(3600, createdAt, 'attacker', isGap ? 'Log forwarder stopped (Event 7040)' : 'wevtutil cl Security executed (Event 1102)', 'Evidence suppression'),
      tl(1800, createdAt, 'attacker', isGap ? 'Host activity continues UNRECORDED' : 'Trail now blank on the host', 'Gap active'),
      tl(0, createdAt, 'system', 'Detection fired', isGap ? 'heartbeat monitor' : meta?.rule ?? 'SIEM rule'),
    )
    logs.push(
      log('Windows Security', 55, createdAt, `${isoMinus(createdAt, 55)} SecurityEvent eid=${isGap ? '7040 service=SplunkUniversalForwarder start_type=disabled actor=' + u : '1102 "The audit log was cleared" actor=' + u} host=${h} — LAST EVENT BEFORE ${isGap ? 'BLACKOUT' : 'CLEARANCE'}`),
      log('SIEM Health', 1, createdAt, `${isoMinus(createdAt, 1)} siem health=${isGap ? 'source_silent' : 'clearance_event'} host=${h} expected_eps=${rr(40, 140)} current_eps=${isGap ? 0 : 'n/a'} alert="${meta?.rule}"`),
    )
    mitre.push({ id: 'T1685.005', name: 'Clear Windows Event Logs', tactic: 'Defense Impairment', explanation: isGap ? 'Stopping the forwarder achieves the same blindness as clearing logs, without the 1102 event — check for both.' : 'Manual clearance of the Security log is a hallmark anti-forensic action.' })
    relatedAssets = [h]
  }

  // Category-aware structured fallback so every alert carries correlated events, timeline, and domain tab data
  if (events.length === 0) {
    const ruleLabel = meta?.rule ?? a.type
    if (category === 'Identity Security') {
      identity ??= {
        accountType: u.startsWith('svc') ? 'service account' : 'corporate user',
        privilegeLevel: /admin|root|priv|dc/i.test(a.title + ' ' + u) ? 'elevated' : 'standard',
        authHistory: [
          { ts: evt(1800), user: u, result: 'success', method: 'SSO / MFA', src: s, geo: a.enrichment?.srcGeo ?? 'unknown', note: 'observed in triggering window' },
          { ts: evt(86400), user: u, result: 'success', method: 'SSO / MFA', src: '10.0.1.15', geo: 'Ashburn, US (HQ)', note: '30-day baseline reference' },
        ],
        sessions: [{ id: `SES-${hex(6).toUpperCase()}`, startedAt: evt(1800), status: 'active', src: s, geo: a.enrichment?.srcGeo ?? 'unknown', device: h, trust: 'verify in Intune/MDM' }],
        mfa: { method: 'check IdP method log', registered: evt(7776000), events: [{ ts: evt(1800), method: 'token/claim', result: 'inspect SignInLogs' }] },
        riskSignals: [`Rule ${ruleLabel} triggered on ${u}`, `Compare source IP ${s} against 30d sign-in history`],
      }
      events.push(
        ev('IDP-1102', 1800, createdAt, 'Baseline sign-in check', `Prior session for ${u} logged before rule ${ruleLabel} fired from ${s}.`),
        ev('IDP-1108', 30, createdAt, 'Identity detection fired', `${a.source} flagged ${a.type} on ${u} / ${h}. Pivot to conditional access and token grants.`),
      )
    } else if (category === 'Cloud Security' || /k8s|kubernetes|container|gcp|azure|cloud|terraform/i.test(a.source + ' ' + a.type)) {
      const isK8s = /k8s|kubernetes|container|pod|etcd/i.test(a.source + ' ' + a.title)
      cloud ??= {
        provider: isK8s ? 'Kubernetes (audit.k8s.io/v1)' : /gcp/i.test(a.source + ' ' + a.rawLog) ? 'GCP Cloud Audit Logs' : 'Cloud Control Plane',
        account: `${u} @ ${h}`,
        apiCalls: [
          { ts: evt(600), call: a.type, resource: h, verdict: 'review' },
          { ts: evt(180), call: 'audit.lookup', resource: `src:${s}`, verdict: 'review' },
        ],
        resources: [h, `principal:${u}`],
      }
      events.push(
        ev(isK8s ? 'K8S-4001' : 'CLD-4001', 600, createdAt, 'Control-plane event observed', `Principal ${u} performed activity touching ${h} from ${s}.`),
        ev(isK8s ? 'K8S-4009' : 'CLD-4009', 20, createdAt, 'Policy / drift rule triggered', `Rule ${ruleLabel} fired — check IAM binding, CI/CD runner IP, and change window.`),
      )
    } else if (category === 'Endpoint Security' || category === 'Persistence') {
      const sig = `${a.title} ${a.type} ${a.rawLog}`.toLowerCase()
      const isMac = /macos|darwin|launchagent|keychain|osascript|\.dmg\b/.test(sig)
      const isLinux = !isMac && /linux|ubuntu|ssh|sudo|cron|auditd|authorized_keys|systemd|\/etc\/|\/tmp\/|bash|kernel/.test(sig)
      const osLabel = isMac ? 'macOS 15.2 (Sequoia)' : isLinux ? 'Ubuntu 24.04 LTS' : /server|dc-|domain controller|sccm|wsus/.test(sig) ? 'Windows Server 2022 (build 20348)' : 'Windows 11 Enterprise (build 22631)'

      const winProc = (() => {
        if (/certutil/.test(sig)) return { parent: 'cmd.exe', pcmd: 'cmd.exe /c certutil.exe -verifyctl -split', child: 'certutil.exe', cpath: 'C:\\Windows\\System32\\certutil.exe' }
        if (/rundll32/.test(sig)) return { parent: 'explorer.exe', pcmd: 'C:\\Windows\\explorer.exe', child: 'rundll32.exe', cpath: 'C:\\Windows\\System32\\rundll32.exe' }
        if (/mshta/.test(sig)) return { parent: 'explorer.exe', pcmd: 'C:\\Windows\\explorer.exe', child: 'mshta.exe', cpath: 'C:\\Windows\\System32\\mshta.exe' }
        if (/regsvr32/.test(sig)) return { parent: 'cmd.exe', pcmd: 'C:\\Windows\\System32\\cmd.exe', child: 'regsvr32.exe', cpath: 'C:\\Windows\\System32\\regsvr32.exe' }
        if (/bitsadmin/.test(sig)) return { parent: 'cmd.exe', pcmd: 'C:\\Windows\\System32\\cmd.exe', child: 'bitsadmin.exe', cpath: 'C:\\Windows\\System32\\bitsadmin.exe' }
        if (/vssadmin|wbadmin|shadow/.test(sig)) return { parent: 'cmd.exe', pcmd: 'C:\\Windows\\System32\\cmd.exe', child: 'vssadmin.exe', cpath: 'C:\\Windows\\System32\\vssadmin.exe' }
        if (/schtasks|scheduled task/.test(sig)) return { parent: 'services.exe', pcmd: 'C:\\Windows\\System32\\services.exe', child: 'schtasks.exe', cpath: 'C:\\Windows\\System32\\schtasks.exe' }
        if (/wmi|ccmexec|sccm/.test(sig)) return { parent: 'svchost.exe', pcmd: 'C:\\Windows\\System32\\svchost.exe -k DcomLaunch', child: 'wmiprvse.exe', cpath: 'C:\\Windows\\System32\\wbem\\wmiprvse.exe' }
        if (/psexec|remote svc|service install/.test(sig)) return { parent: 'services.exe', pcmd: 'C:\\Windows\\System32\\services.exe', child: 'PSEXESVC.exe', cpath: 'C:\\Windows\\PSEXESVC.exe' }
        if (/fodhelper|uac/.test(sig)) return { parent: 'explorer.exe', pcmd: 'C:\\Windows\\explorer.exe', child: 'fodhelper.exe', cpath: 'C:\\Windows\\System32\\fodhelper.exe' }
        if (/msiexec|\.msi\b/.test(sig)) return { parent: 'services.exe', pcmd: 'C:\\Windows\\System32\\services.exe', child: 'msiexec.exe', cpath: 'C:\\Windows\\System32\\msiexec.exe' }
        if (/lsass|minidump|credential/.test(sig)) return { parent: 'wininit.exe', pcmd: 'C:\\Windows\\System32\\wininit.exe', child: 'rundll32.exe', cpath: 'C:\\Windows\\System32\\rundll32.exe' }
        if (/powershell|win\+r|bootstrap|scriptblock/.test(sig)) return { parent: 'explorer.exe', pcmd: 'C:\\Windows\\explorer.exe', child: 'powershell.exe', cpath: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe' }
        if (/chrome|edge|browser|extension|download/.test(sig)) return { parent: 'explorer.exe', pcmd: 'C:\\Windows\\explorer.exe', child: 'msedge.exe', cpath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }
        if (/whoami|nltest|net\.exe|enum/.test(sig)) return { parent: 'WINWORD.EXE', pcmd: '"C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE"', child: 'whoami.exe', cpath: 'C:\\Windows\\System32\\whoami.exe' }
        if (/driver|\.sys\b|byovd/.test(sig)) return { parent: 'services.exe', pcmd: 'C:\\Windows\\System32\\services.exe', child: 'sc.exe', cpath: 'C:\\Windows\\System32\\sc.exe' }
        if (/rmm|remote support|screen-share|teamviewer/.test(sig)) return { parent: 'explorer.exe', pcmd: 'C:\\Windows\\explorer.exe', child: 'rmm-agent.exe', cpath: `C:\\Users\\${u}\\AppData\\Local\\Temp\\rmm-agent.exe` }
        return { parent: 'explorer.exe', pcmd: 'C:\\Windows\\explorer.exe', child: 'powershell.exe', cpath: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe' }
      })()
      const nixProc = isMac
        ? (/keychain|chrome|infostealer/.test(sig)
          ? { parent: 'launchd', pcmd: '/sbin/launchd', child: 'security', cpath: '/usr/bin/security' }
          : { parent: 'Terminal', pcmd: '/System/Applications/Utilities/Terminal.app', child: 'osascript', cpath: '/usr/bin/osascript' })
        : /ssh|authorized_keys/.test(sig)
          ? { parent: 'sshd', pcmd: 'sshd: ' + u + ' [priv]', child: 'bash', cpath: '/bin/bash' }
          : /cron/.test(sig)
            ? { parent: 'cron', pcmd: '/usr/sbin/cron -f', child: 'crontab', cpath: '/usr/bin/crontab' }
            : /sudo/.test(sig)
              ? { parent: 'sshd', pcmd: 'sshd: ' + u + '@pts/0', child: 'sudo', cpath: '/usr/bin/sudo' }
              : /python/.test(sig)
                ? { parent: 'bash', pcmd: '/bin/bash', child: 'python3', cpath: '/usr/bin/python3' }
                : { parent: 'systemd', pcmd: '/sbin/init', child: 'curl', cpath: '/usr/bin/curl' }
      const proc = isMac || isLinux ? nixProc : winProc
      const parentPid = String(rr(800, 3200))
      const childPid = String(rr(3400, 9800))
      const cmdLine = a.rawLog.split('\n').pop()?.trim().slice(0, 180) || `${proc.cpath} (telemetry event)`
      const hasFileArtifact = /file|binary|driver|msi|exe|dll|zip|script|drop|download|hash|sha|payload|archive|efi|sudoers|authorized_keys|cron|postinstall/.test(sig)
      const inferredPath = isMac
        ? `/Users/${u}/Library/Application Support/agent_${fileSha.slice(0, 6)}`
        : isLinux
          ? (/authorized_keys/.test(sig) ? `/home/${u}/.ssh/authorized_keys` : /sudoers/.test(sig) ? '/etc/sudoers.d/90-local' : `/tmp/.cache_${fileSha.slice(0, 6)}`)
          : (/driver|\.sys\b/.test(sig) ? `C:\\Windows\\System32\\drivers\\drv_${fileSha.slice(0, 6)}.sys`
            : /\.msi\b/.test(sig) ? `C:\\Windows\\Temp\\pkg_${fileSha.slice(0, 6)}.msi`
            : /\.efi\b/.test(sig) ? `C:\\EFI\\Microsoft\\Boot\\boot_${fileSha.slice(0, 6)}.efi`
            : /\.dll\b|clsid|com object/.test(sig) ? `C:\\Users\\${u}\\AppData\\Local\\Temp\\ext_${fileSha.slice(0, 6)}.dll`
            : `C:\\Users\\${u}\\AppData\\Local\\Temp\\upd_${fileSha.slice(0, 6)}.exe`)
      const regItems = !isMac && !isLinux && /runonce|run key|autorun/.test(sig)
        ? [{ key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce', value: inferredPath, verdict: 'review signer and creation context' }]
        : !isMac && !isLinux && /clsid|com object|inprocserver32/.test(sig)
          ? [{ key: 'HKCU\\Software\\Classes\\CLSID\\{A1B2C3D4-0000-4000-8000-000000000001}\\InprocServer32', value: inferredPath, verdict: 'verify publisher signature' }]
          : undefined
      const persItems = /runonce|run key|autorun/.test(sig)
        ? [`Registry autostart reference targeting ${inferredPath}`]
        : /authorized_keys/.test(sig)
          ? [`SSH authorized_keys updated for ${u} on ${h}`]
          : /cron/.test(sig)
            ? [`User crontab entry modified on ${h}`]
            : /wmi|consumer/.test(sig)
              ? [`WMI permanent event subscription registered on ${h}`]
              : /schtasks|scheduled task/.test(sig)
                ? [`Scheduled task registration observed on ${h}`]
                : undefined

      endpoint ??= {
        deviceId: `EP-${hex(6).toUpperCase()}`,
        os: osLabel,
        agentVersion: 'EDR 7.5.1',
        loggedInUser: u,
        processTree: [
          { pid: parentPid, name: proc.parent, cmd: proc.pcmd, user: isLinux || isMac ? 'root' : u, note: 'Initiating parent process captured by EDR' },
          { pid: childPid, name: proc.child, cmd: cmdLine, parent: `${proc.parent} (${parentPid})`, user: u, note: `Binary path: ${proc.cpath}` },
        ],
        files: hasFileArtifact
          ? [{ path: inferredPath, sha256: fileSha, verdict: 'unclassified — verify signer & prevalence', action: 'telemetry captured' }]
          : [],
        ...(regItems ? { registry: regItems } : {}),
        ...(persItems ? { persistence: persItems } : {}),
      }
      events.push(
        ev('EDR-4688', 300, createdAt, 'Endpoint telemetry captured', `Host ${h} (${u}) recorded ${proc.parent} → ${proc.child} matching ${ruleLabel}.`),
        ev('EDR-4690', 15, createdAt, 'Behaviour rule fired', `Verify Authenticode/package signer, fleet prevalence, and parent lineage before containment.`),
      )
    } else if (category === 'Network Security' || category === 'Web Security' || category === 'Application & API Security') {
      network ??= {
        connections: [
          { ts: evt(240), proto: a.protocol ?? 'TCP', src: s, dst: dst ?? h, dstPort: a.dstPort ?? 443, info: `${a.source} flow context (${ruleLabel})` },
          { ts: evt(30), proto: a.protocol ?? 'TCP', src: s, dst: dst ?? h, dstPort: a.dstPort ?? 443, info: `triggering session — inspect volume, headers, and baseline` },
        ],
        ...(d ? { dns: [{ ts: evt(260), query: d, qtype: 'A', answer: dst ?? s }] } : {}),
      }
      events.push(
        ev('NET-3001', 240, createdAt, 'Precursor flow observed', `${a.source} logged traffic between ${s} and ${dst ?? h}:${a.dstPort ?? 443}.`),
        ev('NET-3009', 15, createdAt, 'Detection rule fired', `${ruleLabel} triggered — validate authz, request rate, and peer baseline.`),
      )
    } else {
      events.push(
        ev('SIEM-1001', 300, createdAt, 'Supporting telemetry event', `${a.source} recorded context for ${h} / ${u} (${s}) prior to ${ruleLabel}.`),
        ev('SIEM-1009', 15, createdAt, 'Rule triggered', `Verify scope, asset criticality, and adjacent sensor pivots before classifying.`),
      )
    }
    if (attackTimeline.length === 0) {
      attackTimeline.push(
        tl(600, createdAt, 'system', 'Precursor window opened', `Baseline check for ${h} / ${u}`),
        tl(120, createdAt, 'unattributed', 'Flagged activity observed', `${a.source} · ${a.type}`),
        tl(0, createdAt, 'system', 'Detection fired', ruleLabel),
      )
    }
    if (!relatedUsers.length && u && u !== 'n/a' && u !== 'N/A') relatedUsers = [u]
    if (!relatedAssets.length && h) relatedAssets = [h]
  }

  // correlation evidence for chains
  const correlation = chainId ? chainCorrelation(a, ctx, chainLabel) : undefined

  // v77 — corporate context: HR, change tickets, CMDB asset record and prior
  // activity, derived from the alert's own entities + ground truth so the
  // records always agree with the story the evidence tabs tell.
  const corp = buildCorpContext({
    key, hostname: h, username: u, srcIP: s,
    zone: meta?.zone, role: meta?.role,
    groundTruth: a.groundTruth,
  })

  // defensive chronology guarantees (gold-standard data-quality rule): no
  // artifact may be timestamped after the detection instant, and every
  // chronology reads in order regardless of builder branch order
  attackTimeline.sort((x, y) => x.ts.localeCompare(y.ts))
  events.sort((x, y) => x.ts.localeCompare(y.ts))
  logs.sort((x, y) => x.ts.localeCompare(y.ts))

  return {
    logs, events, attackTimeline, mitre, response, checklist,
    email, identity, endpoint, network, file, cloud,
    ...(correlation ? { correlation } : {}),
    ...(corp ? { corp } : {}),
  }
}

// ---------------- meta resolver (used by buildAlert) ----------------

export function metaForKey(key: string): KeyMeta | undefined {
  return KEY_META[key]
}

/** v60.1 P1B: register KEY_META for catalogue batches (called from the
 *  batch meta modules at import time — keeps the registry the single
 *  source templates.ts pulls in). Later explicit keys win. */
export function mergeKeyMeta(extra: Record<string, KeyMeta>): void {
  Object.assign(KEY_META, extra)
}
