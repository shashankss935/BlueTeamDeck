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
const IOC_BY_VALUE = new Map(IOCS.map((i) => [i.value, i]))
export function iocFor(ipOrDomain: string): (typeof IOCS)[number] | undefined {
  const exact = IOC_BY_VALUE.get(ipOrDomain)
  if (exact) return exact
  // suffix match for domains / URLs in IOC values
  for (const i of IOCS) {
    if ((i.type === 'Domain' || i.type === 'URL') && ipOrDomain.includes(i.value.replace(/^https?:\/\//, '').split('/')[0])) return i
  }
  return undefined
}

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
  const m = line.text.match(/(?:src|client)=([\d.]+)(?::(\d+))?[\s\S]*?dst=([\d.]+)(?::(\d+))?/)
  if (!m) return null
  const deny = /DENY|BLOCK/.test(line.text)
  const rule = /rule=([\w-]+)/.exec(line.text)?.[1]
  const count = Number(/count=(\d+)/.exec(line.text)?.[1] ?? 1)
  return {
    t: line.t,
    src: m[1], sport: m[2] ?? '—',
    dst: m[3] ?? '', dport: m[4] ?? (/:(\d+)\s/.exec(line.text)?.[1] ?? '—'),
    action: deny ? 'DENY' : /ALLOW/.test(line.text) ? 'ALLOW' : 'INFO',
    source: line.source,
    external: !isPrivate(m[1]),
    rule,
    count,
  }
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
}

export function parseIds(line: { t: number; source: string; text: string }): IdsHit | null {
  if (line.source !== 'ids') return null
  const m = line.text.match(/\[1:(\d+):(\d+)\]\s+(.*?)\s+([\d.]+)\s+->\s+([\d.]+)/)
  if (!m) return null
  return { t: line.t, sigId: `1:${m[1]}:${m[2]}`, msg: m[3], extIp: m[4], intIp: m[5] }
}
