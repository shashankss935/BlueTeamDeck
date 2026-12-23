import { NextResponse } from 'next/server'
import { listAlertsNewestFirst } from '@/lib/soc/store'
import { maybeAutoFeedTick } from '@/lib/soc/serverless-feed'

export const dynamic = 'force-dynamic'
// v211: this is the heaviest data route on the platform (it materializes
// up to 100 full-evidence records + regex IOC extraction). Without an
// explicit maxDuration it ran on the 10 s serverless default and cold
// isolates 504'd — while the client swallowed the failure behind a
// spinner that can never error out.
export const maxDuration = 60

// Mail & Malware triage aggregator (v17 → v211): every live alert that
// carries email evidence becomes a mailbox row; every alert with
// endpoint/sandbox evidence becomes a malware case. Detail (headers,
// detonation, process tree) comes from the full alert record — the
// wire-diet state strips evidence blobs.
export async function GET() {
  try {
    // v211: cold-boot parity with every other pool-derived route
    // (/api/soc/state, alert/[id], search, intel/lookup all tick the
    // deterministic feed first — v209). This route never did, so a cold
    // isolate answered from the stale bundled snapshot only.
    maybeAutoFeedTick()

    // v211 PERF: single-pass full-fidelity pool read. The old path built
    // the ENTIRE platform state (the ~750 KB /api/soc/state payload —
    // metrics, VM, catalogue, playbooks — all discarded) and then ran
    // 100 individual getAlertById lookups on top. Strictly heavier than
    // the state route itself, on a fresh cold isolate: a guaranteed
    // timeout, and the #1 cause of the forever "Pulling mailbox…"
    // spinner on the deployed site.
    const full = listAlertsNewestFirst(100)

    const mail = full
      .filter((a) => a.evidence?.email)
      .slice(0, 60)
      .map((a) => {
        const e = a.evidence!.email!
        const peers = a.chainId
          ? full
              .filter((x) => x.chainId === a.chainId && x.id !== a.id)
              .map((x) => ({ id: x.id, title: x.title, severity: x.severity }))
          : []
        return {
          alertId: a.id,
          chainId: a.chainId,
          severity: a.severity,
          status: a.status,
          classification: a.classification,
          // v24: server truth for the "reported" chip — read from the timeline
          phishReported: a.timeline.some((t) => t.text.startsWith('Phish report submitted')),
          receivedAt: a.createdAt,
          from: e.from,
          replyTo: e.replyTo,
          subject: e.subject,
          messageId: e.messageId,
          recipients: e.recipients,
          spf: e.spf,
          dkim: e.dkim,
          dmarc: e.dmarc,
          deliveryStatus: e.deliveryStatus,
          // v25: real sender telemetry for the RFC 5322 header view — the raw
          // headers used to fabricate "gateway-logged" placeholders.
          senderIp: a.srcIP,
          senderGeo: a.enrichment?.srcGeo,
          senderAsn: a.enrichment?.srcASN,
          // v211: guarded — a hydrated-from-seed record missing the field
          // used to 500 the whole route.
          attachments: e.attachments ?? [],
          urls: e.urls,
          peers,
          // v18: inline detonation cross-link — phishing alerts that also carry
          // endpoint evidence expose their payload process tree right here.
          detonation: a.evidence?.endpoint
            ? {
                deviceId: a.evidence.endpoint.deviceId,
                os: a.evidence.endpoint.os,
                sandboxVerdict: a.evidence.endpoint.sandboxVerdict,
                processTree: a.evidence.endpoint.processTree,
              }
            : undefined,
        }
      })

    const malware = full
      .filter((a) => a.evidence?.endpoint && (a.evidence.endpoint.processTree.length > 0 || (a.evidence.endpoint.files?.length ?? 0) > 0))
      .slice(0, 24)
      .map((a) => {
        const ep = a.evidence!.endpoint!
        // v211: every collection access guarded — one malformed hydrated
        // record used to take the whole route down with a TypeError.
        const hashSet = new Set<string>([...(a.rawLog.match(/[a-f0-9]{64}/g) ?? []), ...(ep.files ?? []).map((f) => String(f.sha256))])
        // v18 fix: template placeholders ("—") used to leak into the IOC list —
        // only well-formed sha256 values are indicators.
        const hashes = Array.from(hashSet).filter((h) => /^[a-f0-9]{64}$/i.test(h))
        const domains = Array.from(
          new Set(
            (a.rawLog.toLowerCase().match(/(?:https?:\/\/|hxxp:\/\/|qname=")([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/g) ?? [])
              .map((m) => m.replace(/^(?:https?:\/\/|hxxp:\/\/|qname=")/, '')),
          ),
        )
        const ips = Array.from(
          new Set(
            (a.rawLog.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g) ?? []).filter(
              (ip) => !ip.startsWith('10.') && !ip.startsWith('192.168.') && !ip.startsWith('127.') && !ip.startsWith('172.'),
            ),
          ),
        )
        // v18: C2 / network indicators from the sandbox network evidence —
        // the malware bench previously showed only file/registry artifacts.
        const c2: string[] = []
        const net = a.evidence?.network
        if (net) {
          for (const c of net.connections ?? []) {
            if (/malicious|c2/i.test(c.verdict ?? '')) c2.push(`${c.proto} ${c.src} → ${c.dst}:${c.dstPort} — ${c.info} (${c.verdict ?? 'unverified'})`)
          }
          for (const d of net.dns ?? []) {
            if (/malicious/i.test(d.verdict ?? '')) c2.push(`DNS ${d.query} → ${d.answer} (${d.verdict ?? 'unverified'})`)
          }
        }
        return {
          alertId: a.id,
          severity: a.severity,
          title: a.title,
          type: a.type,
          status: a.status,
          // v25: the bench disposition gate reads this — status alone flips to
          // Escalated/Resolved after hand-off, which used to resurrect the
          // disposition buttons on an already-classified case (API rejection).
          classification: a.classification,
          hostname: a.hostname,
          user: a.username,
          createdAt: a.createdAt,
          deviceId: ep.deviceId,
          os: ep.os,
          loggedInUser: ep.loggedInUser,
          sandboxVerdict: ep.sandboxVerdict,
          attackId: a.mitreId,
          attackName: a.mitreName,
          processTree: ep.processTree,
          files: ep.files ?? [],
          registry: ep.registry ?? [],
          persistence: ep.persistence ?? [],
          c2,
          iocs: { hashes: hashes.slice(0, 4), domains: domains.slice(0, 6), ips: ips.slice(0, 6) },
        }
      })

    const authFails = mail.filter((m) => /fail/i.test(m.dmarc)).length
    const detonated = mail.reduce((n, m) => n + (m.attachments ?? []).filter((x) => /malicious|ransom|crypto/i.test(x.sandboxVerdict)).length, 0)
    // v22: newest mail first — the queue reads like a live mailbox
    mail.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    malware.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

    return NextResponse.json(
      { mail, malware, stats: { messages: mail.length, authFails, detonated, malwareCases: malware.length, pool: full.length } },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (e) {
    console.error('[api/soc/mail]', e)
    return NextResponse.json({ error: 'mail state unavailable' }, { status: 500 })
  }
}
