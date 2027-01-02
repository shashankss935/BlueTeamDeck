// ============================================================
// BATCH 8 (v219) — the Network Monitor's client parsers, extracted
// VERBATIM from the view (components/soc/network-view.tsx) so the
// audit's "client regex parsers untested" gap can be closed with
// direct tests (tests/batch8b-network-parsers.test.ts). Pure logic:
// zero React, zero I/O — a log line in, a typed record out.
// ============================================================

import { IOCS } from '@/lib/soc/intel'

export function isPrivate(ip: string): boolean {
  return /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|127\./.test(ip)
}

// IOC index for O(1) lookups against parsed flow values
const IOC_BY_VALUE = new Map(IOCS.map((i) => [i.value.toLowerCase(), i]))
export function iocFor(ipOrDomain: string): (typeof IOCS)[number] | undefined {
  const norm = ipOrDomain.trim().toLowerCase()
  if (!norm) return undefined
  const exact = IOC_BY_VALUE.get(norm)
  if (exact) return exact
  // exact or label-boundary suffix match for domains / URLs in IOC values
  for (const i of IOCS) {
    if (i.type !== 'Domain' && i.type !== 'URL') continue
    const d = i.value.replace(/^https?:\/\//i, '').split('/')[0]!.toLowerCase()
    if (!d) continue
    if (norm === d || norm.endsWith(`.${d}`)) return i
  }
  return undefined
}

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/

export interface Flow {
  t: number
  src: string
  sport: string
  dst: string
  dport: string
  action: 'DENY' | 'ALLOW' | 'INFO'
  source: string
  external: boolean
  ioc?: (typeof IOCS)[number]
  rule?: string
  count?: number
}

export function parseFlow(line: { t: number; source: string; text: string }): Flow | null {
  const text = line.text
  const deny = /\b(?:DENY|BLOCK)\b/.test(text)
  const action: Flow['action'] = deny ? 'DENY' : /\bALLOW\b/.test(text) ? 'ALLOW' : 'INFO'
  const rule = /\brule=([\w-]+)/.exec(text)?.[1]
  const count = Number(/\bcount=(\d+)/.exec(text)?.[1] ?? 1)
  const explicitDport = /\b(?:dport|dst_port|port)=(\d+)/.exec(text)?.[1]

  const m = text.match(/\b(?:src|client)=([\w.-]+)(?::(\d+))?[\s\S]*?\bdst=([\w.-]+)(?::(\d+))?/)
  if (m) {
    const src = m[1]!
    const sport = m[2] ?? '—'
    const dst = m[3]!
    const dport = m[4] ?? explicitDport ?? '—'
    return {
      t: line.t,
      src,
      sport,
      dst,
      dport,
      action,
      source: line.source,
      external: IPV4_RE.test(src) ? !isPrivate(src) : false,
      ioc: iocFor(src) ?? iocFor(dst),
      rule,
      count,
    }
  }

  // Hostname-only proxy lines: e.g. `host=FIN-WS-01 url=https://bad.tld/path`
  const proxyHost = /\bhost=([\w.-]+)/.exec(text)?.[1]
  const urlMatch = /\burl=(https?):\/\/([\w.-]+)(?::(\d+))?/i.exec(text)
  if (proxyHost && urlMatch) {
    const src = proxyHost
    const scheme = urlMatch[1]!.toLowerCase()
    const dst = urlMatch[2]!
    const dport = urlMatch[3] ?? explicitDport ?? (scheme === 'https' ? '443' : '80')
    return {
      t: line.t,
      src,
      sport: '—',
      dst,
      dport,
      action,
      source: line.source,
      external: IPV4_RE.test(src) ? !isPrivate(src) : false,
      ioc: iocFor(src) ?? iocFor(dst),
      rule,
      count,
    }
  }

  return null
}

export interface DnsQuery {
  t: number
  qname: string
  qtype: string
  client: string
  malicious: boolean
  ioc?: (typeof IOCS)[number]
}

export function parseDns(line: { t: number; source: string; text: string }): DnsQuery | null {
  if (line.source !== 'dns') return null
  const qname = /qname=([\w.-]+)/.exec(line.text)?.[1] ?? ''
  if (!qname) return null
  const ioc = iocFor(qname)
  return {
    t: line.t,
    qname,
    qtype: /qtype=(\w+)/.exec(line.text)?.[1] ?? 'A',
    client: /client=([\d.]+)/.exec(line.text)?.[1] ?? '—',
    malicious: Boolean(ioc),
    ioc,
  }
}

export interface IdsHit {
  t: number
  sigId: string
  msg: string
  extIp: string
  intIp: string
  severity?: string
  classification?: string
}

export function parseIds(line: { t: number; source: string; text: string }): IdsHit | null {
  if (line.source !== 'ids') return null
  const m = line.text.match(/\[1:(\d+):(\d+)\]\s+(.*?)\s+([\d.]+)(?::\d+)?\s+->\s+([\d.]+)(?::\d+)?/)
  if (!m) return null
  const classification = /\[Classification:\s*([^\]]+)\]/i.exec(line.text)?.[1]?.trim()
    ?? /\bclass(?:ification)?=([\w-]+)/i.exec(line.text)?.[1]?.trim()
  const prio = /\[Priority:\s*(\d+)\]/i.exec(line.text)?.[1]
  const sevField = /\bsev(?:erity)?=([\w-]+)/i.exec(line.text)?.[1]
  const severity = sevField ?? (prio === '1' ? 'Critical' : prio === '2' ? 'High' : prio === '3' ? 'Medium' : prio === '4' ? 'Low' : undefined)
  const msg = m[3]!.replace(/\s*\[(?:Classification|Priority):[^\]]*\]/gi, '').trim()
  return {
    t: line.t,
    sigId: `1:${m[1]}:${m[2]}`,
    msg,
    extIp: m[4]!,
    intIp: m[5]!,
    ...(severity ? { severity } : {}),
    ...(classification ? { classification } : {}),
  }
}
