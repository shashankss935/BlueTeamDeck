import { NextResponse } from 'next/server'
import { listAlertsNewestFirst, redactAlert } from '@/lib/soc/store'
import { maybeAutoFeedTick } from '@/lib/soc/serverless-feed'
import { guard } from '@/lib/soc/request-guard'
import { isInternalIp } from '@/lib/soc/intel-enrich'

export const dynamic = 'force-dynamic'

// Mail & Malware triage aggregator (v17 → v211): every live alert that
// carries email evidence becomes a mailbox row; every alert with
// endpoint/sandbox evidence becomes a malware case. Detail (headers,
// detonation, process tree) comes from the full alert record — the
// wire-diet state strips evidence blobs.
export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'mail', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    maybeAutoFeedTick()

    const full = listAlertsNewestFirst(300).map((a) => redactAlert(a))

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
          senderIp: a.srcIP,
          senderGeo: a.enrichment?.srcGeo,
          senderAsn: a.enrichment?.srcASN,
          attachments: e.attachments ?? [],
          urls: e.urls,
          peers,
          detonation: a.evidence?.endpoint
            ? {
                deviceId: a.evidence.endpoint.deviceId,
                os: a.evidence.endpoint.os,
                sandboxVerdict: a.classification ? a.evidence.endpoint.sandboxVerdict : 'pending analyst disposition',
                processTree: a.evidence.endpoint.processTree,
              }
            : undefined,
        }
      })

    const malware = full
      .filter((a) => {
        const ep = a.evidence?.endpoint
        if (!ep || (ep.processTree.length === 0 && (ep.files?.length ?? 0) === 0)) return false
        return (
          a.source === 'EDR' ||
          a.category === 'Endpoint Security' ||
          a.category === 'Persistence' ||
          !!ep.sandboxVerdict ||
          !!a.evidence?.file
        )
      })
      .slice(0, 24)
      .map((a) => {
        const ep = a.evidence!.endpoint!
        const hashSet = new Set<string>([...(a.rawLog.match(/[a-f0-9]{64}/g) ?? []), ...(ep.files ?? []).map((f) => String(f.sha256))])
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
              (ip) => !isInternalIp(ip),
            ),
          ),
        )
        // Neutral network indicators pre-verdict; verdicts revealed only after classification.
        const c2: string[] = []
        const net = a.evidence?.network
        if (net) {
          for (const c of (net.connections ?? []).slice(0, 6)) {
            if (a.classification) {
              if (/malicious|c2/i.test(c.verdict ?? '')) c2.push(`${c.proto} ${c.src} → ${c.dst}:${c.dstPort} — ${c.info} (${c.verdict ?? 'unverified'})`)
            } else {
              c2.push(`${c.proto} ${c.src} → ${c.dst}:${c.dstPort} — ${c.info}`)
            }
          }
          for (const d of (net.dns ?? []).slice(0, 6)) {
            if (a.classification) {
              if (/malicious/i.test(d.verdict ?? '')) c2.push(`DNS ${d.query} → ${d.answer} (${d.verdict ?? 'unverified'})`)
            } else {
              c2.push(`DNS ${d.query} → ${d.answer}`)
            }
          }
        }
        return {
          alertId: a.id,
          severity: a.severity,
          title: a.title,
          type: a.type,
          productVendor: a.productVendor,
          productName: a.productName,
          detectionRule: a.detectionRule,
          agentVersion: ep.agentVersion,
          status: a.status,
          classification: a.classification,
          hostname: a.hostname,
          user: a.username,
          createdAt: a.createdAt,
          deviceId: ep.deviceId,
          os: ep.os,
          loggedInUser: ep.loggedInUser,
          sandboxVerdict: a.classification ? ep.sandboxVerdict : 'pending analyst disposition',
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
    const attachmentsTotal = mail.reduce((n, m) => n + (m.attachments ?? []).length, 0)
    const sandboxedCount = mail.filter((m) => !!m.detonation).length
    const detonated = attachmentsTotal
    mail.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    malware.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

    return NextResponse.json(
      { mail, malware, stats: { messages: mail.length, authFails, detonated, attachmentsTotal, sandboxedCount, malwareCases: malware.length, pool: full.length } },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (e) {
    console.error('[api/soc/mail]', e)
    return NextResponse.json({ error: 'mail state unavailable' }, { status: 500 })
  }
}
