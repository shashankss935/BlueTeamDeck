'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — Packet Capture workspace (v100 VANTAGE layout)
// Wireshark-style three-pane capture tightened to v100 density:
// a .pane frame with two .toolrow bars (identity/capture controls,
// display-filter + time-mode + resolve), three sub-panes (packet
// list with sticky Wireshark column headers / protocol detail tree /
// raw bytes hex), mono tabular-nums throughout. Display-filter
// language, detectors, decode logic, Follow Stream, stats tabs and
// export are unchanged.
//   • packet list (Wireshark columns: No / Time / Source / Dest /
//     Protocol / Length / Info) with live tailing
//   • protocol detail tree (Ethernet → IPv4 → TCP/UDP → payload)
//   • hex dump (offsets, 16 per row, ASCII gutter)
// plus Follow Stream, capture pause/resume, protocol hierarchy
// stats, endpoints & conversations tables, beacon detector, DNS
// anomaly scoring and .pcap / CSV export — every pane derived from
// the SAME frame bytes.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { EmptyState } from './bits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Network, Pause, Play, Download, ChevronRight, ChevronDown, ArrowRightLeft,
  MonitorPlay, ListTree, Braces,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { WirePacket } from '@/lib/soc/wire'
import { zeekSessions, ndrVerdicts } from '@/lib/soc/shared/xdr'

// ---------------- display filter ----------------
// Grammar (subset of Wireshark's, enough for teaching):
//   expr   := term (('&' | '&&' | '|' | '||') term)*
//   term   := '!' term | '(' expr ')' | field op value | proto
//   field  := ip.src ip.dst ip.addr tcp.port tcp.srcport tcp.dstport
//             udp.port dns.qname frame.len
//   op     := == != contains
//   proto  := tcp udp tls http dns icmp ioc beacon scan dns-tunnel
export type FilterToken =
  | { type: 'field' | 'op' | 'value' | 'proto' | 'unknownfield'; v: string }
  | { type: 'and' | 'or' | 'not' | 'lparen' | 'rparen' }

// v153 P2-B (live-ops audit): Wireshark-canonical field names that this
// emulation does not implement natively previously lexed as bare VALUES —
// a filter like `dns.qry.name contains metrics` then parsed as
// value-op-value and silently matched ZERO frames with no error. Alias
// the canonical names onto the implemented fields so the grammar a learner
// already knows from Wireshark keeps working here.
const FIELD_ALIASES: Record<string, string> = {
  'dns.qry.name': 'dns.qname',
  'dns.qry.type': 'dns.rcode', // closest implemented DNS-typed field
  'frame.len': 'frame.len',
  'ip.proto': 'proto',        // canonical proto question → proto token below
  'tcp.flags': 'tcp.flags.syn',
  'http.host': 'dns.qname',   // the emulation folds hostname into info/qname
}

/** Fields the grammar KNOWS — used for the visible unknown-field error. */
export const KNOWN_FIELDS = ['ip.src', 'ip.dst', 'ip.addr', 'tcp.port', 'tcp.srcport', 'tcp.dstport', 'udp.port', 'dns.qname', 'frame.len', 'tcp.flags.syn', 'tcp.flags.ack', 'dns.rcode']

export function lexFilter(input: string): FilterToken[] {
  const toks: FilterToken[] = []
  let i = 0
  while (i < input.length) {
    const c = input[i]
    if (/\s/.test(c)) { i++; continue }
    if (c === '(') { toks.push({ type: 'lparen' }); i++; continue }
    if (c === ')') { toks.push({ type: 'rparen' }); i++; continue }
    if (c === '!' ) { toks.push({ type: 'not' }); i++; continue }
    if (input.startsWith('&&', i) || c === '&') { toks.push({ type: 'and' }); i += input.startsWith('&&', i) ? 2 : 1; continue }
    if (input.startsWith('||', i) || c === '|') { toks.push({ type: 'or' }); i += input.startsWith('||', i) ? 2 : 1; continue }
    // operators must be matched BEFORE the word regex — '=' is outside the
    // word charset, so a skipped '=' silently turned 'a == b' into 'a b'
    if (input.startsWith('==', i) || input.startsWith('!=', i)) { toks.push({ type: 'op', v: input.slice(i, i + 2) }); i += 2; continue }
    if (input.startsWith('contains', i) && !/[a-zA-Z0-9._:-]/.test(input[i + 8] ?? '')) { toks.push({ type: 'op', v: 'contains' }); i += 8; continue }
    const word = /^[a-zA-Z0-9._:-]+/.exec(input.slice(i))?.[0] ?? ''
    if (!word) { i++; continue } // unknown punctuation: skip (parser reports the error)
    i += word.length
    if (word === '==' || word === '!=' || word === 'contains') toks.push({ type: 'op', v: word })
    else if (KNOWN_FIELDS.includes(word)) toks.push({ type: 'field', v: word })
    // v153 P2-B: canonical Wireshark names alias onto implemented fields
    else if (FIELD_ALIASES[word] && FIELD_ALIASES[word] !== 'proto') toks.push({ type: 'field', v: FIELD_ALIASES[word] })
    // a dotted-but-unknown name is a FIELD ERROR, never a silent value —
    // this is what made `dns.qry.name` (pre-alias) match zero frames.
    // Field-shape only: alphabetic labels (tcp.bogus.field). IP literals
    // (10.0.0.53) and dotted quads carry digits and stay VALUES.
    else if (word.includes('.') && word !== 'dns-tunnel' && /^[a-z]+(\.[a-z0-9_-]+)+$/i.test(word)) toks.push({ type: 'unknownfield', v: word })
    else if (['tcp', 'udp', 'tls', 'http', 'dns', 'icmp', 'ioc', 'beacon', 'scan', 'dns-tunnel', 'exfil', 'nxdomain'].includes(word)) toks.push({ type: 'proto', v: word })
    else toks.push({ type: 'value', v: word.toLowerCase() })
  }
  return toks
}

export function evalFilter(p: WirePacket, tokens: FilterToken[]): boolean | null {
  // recursive descent: or → and → unary → primary
  let pos = 0
  const peek = () => tokens[pos]
  const parsePrimary = (): boolean | null => {
    const t = peek()
    if (!t) return null
    if (t.type === 'lparen') {
      pos++
      const v = parseOr()
      if (peek()?.type === 'rparen') pos++
      return v
    }
    if (t.type === 'not') {
      pos++
      const v = parsePrimary()
      return v === null ? null : !v
    }
    if (t.type === 'proto') {
      pos++
      const name = t.v
      switch (name) {
        case 'ioc': return p.ioc
        case 'beacon': return p.note === 'beacon' || isBeacon(p) === 'suspect'
        case 'scan': return p.note === 'scan' || p.flags === 'S' || p.flags === 'RA'
        case 'dns-tunnel': return p.note === 'dns-tunnel' || dnsAnomaly(p) !== null
        case 'nxdomain': return p.proto === 'DNS' && p.info.includes('No such name')
        case 'exfil': return p.note === 'anomaly' && p.len >= 512
        default: return p.proto.toLowerCase() === name
      }
    }
    if (t.type === 'unknownfield') {
      // v153 P2-B: a dotted name the grammar does not know must fail
      // VISIBLY, not silently match nothing.
      return null
    }
    if (t.type === 'field') {
      const field = t.v
      pos++
      const op = peek()
      if (op?.type !== 'op') return null
      pos++
      const val = peek()
      if (val?.type !== 'value') return null
      pos++
      const s = val.v
      let match = false
      switch (field) {
        case 'ip.src': match = p.src.toLowerCase() === s; break
        case 'ip.dst': match = p.dst.toLowerCase() === s; break
        case 'ip.addr': match = p.src.toLowerCase() === s || p.dst.toLowerCase() === s; break
        case 'tcp.port': match = p.proto !== 'ICMP' && (String(p.sport) === s || String(p.dport) === s); break
        case 'tcp.srcport': match = String(p.sport) === s; break
        case 'tcp.dstport': match = String(p.dport) === s; break
        case 'udp.port': match = (p.proto === 'DNS' || p.proto === 'UDP') && (String(p.sport) === s || String(p.dport) === s); break
        case 'tcp.flags.syn': match = (p.proto !== 'ICMP' && p.proto !== 'DNS' && p.proto !== 'UDP') && (p.flags.includes('S') === (s === '1')); break
        case 'tcp.flags.ack': match = (p.proto !== 'ICMP' && p.proto !== 'DNS' && p.proto !== 'UDP') && (p.flags.includes('A') === (s === '1')); break
        case 'dns.rcode': match = p.proto === 'DNS' && (p.info.includes('No such name') ? '3' : '0') === s; break
        case 'dns.qname': {
          const q = dnsQname(p)
          match = op.v === 'contains' ? q.includes(s) : q === s
          break
        }
        case 'frame.len': match = op.v === '==' ? p.len === Number(s) : p.len !== Number(s); break
      }
      // '==' keeps the match, '!=' negates it, 'contains' keeps it as-is
      // (containment was already folded into match above)
      return op.v === '!=' ? !match : match
    }
    return null
  }
  const parseAnd = (): boolean | null => {
    let left = parsePrimary()
    while (peek()?.type === 'and') {
      pos++
      const right = parsePrimary()
      if (left === null || right === null) return null
      left = left && right
    }
    return left
  }
  const parseOr = (): boolean | null => {
    let left = parseAnd()
    while (peek()?.type === 'or') {
      pos++
      const right = parseAnd()
      if (left === null || right === null) return null
      left = left || right
    }
    return left
  }
  const out = parseOr()
  return pos === tokens.length ? out : null
}

export function filterPackets(packets: WirePacket[], expr: string): { list: WirePacket[]; error: string | null } {
  const trimmed = expr.trim()
  if (!trimmed) return { list: packets, error: null }
  const toks = lexFilter(trimmed)
  if (!toks.length) return { list: packets, error: null }
  // v153 P2-B: validate the grammar BEFORE iterating packets — an invalid
  // filter must fail visibly even with an empty (or all-passing) capture,
  // and a zero-frame result must be distinguishable from a broken filter.
  const probe: WirePacket = {
    id: 0, t: 0, src: '0.0.0.0', dst: '0.0.0.0', proto: 'DNS',
    sport: 53, dport: 53, len: 0, flags: '', info: '',
  } as unknown as WirePacket
  if (evalFilter(probe, toks) === null) {
    return { list: [], error: 'invalid filter — fields: ip.addr tcp.port udp.port dns.qname (dns.qry.name) frame.len tcp.flags.syn dns.rcode; unknown dotted names fail visibly; protos: tcp udp tls http dns icmp ioc beacon scan dns-tunnel exfil nxdomain' }
  }
  const out: WirePacket[] = []
  for (const p of packets) {
    if (evalFilter(p, toks)) out.push(p)
  }
  return { list: out, error: null }
}

// ---------------- detectors (exported for tests) ----------------

/** Beacon candidate: same 5-tuple seen ≥5 times with low inter-arrival jitter. */
export function beaconCandidates(packets: WirePacket[]): Array<{ src: string; dst: string; dport: number; count: number; jitter: number; interval: number }> {
  const byTuple = new Map<string, number[]>()
  for (const p of packets) {
    if (p.proto !== 'TLS' && p.proto !== 'HTTP') continue
    const key = `${p.src}→${p.dst}:${p.dport}`
    const arr = byTuple.get(key) ?? []
    arr.push(p.t)
    byTuple.set(key, arr)
  }
  const out: Array<{ src: string; dst: string; dport: number; count: number; jitter: number; interval: number }> = []
  for (const [key, ts] of byTuple) {
    if (ts.length < 5) continue
    ts.sort((a, b) => a - b)
    const gaps: number[] = []
    for (let i = 1; i < ts.length; i++) gaps.push(ts[i] - ts[i - 1])
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
    const jitter = gaps.reduce((a, g) => a + Math.abs(g - mean), 0) / gaps.length / Math.max(1, mean)
    if (jitter < 0.35) {
      const [src, rest] = key.split('→')
      const [dst, dport] = rest.split(':')
      out.push({ src, dst, dport: Number(dport), count: ts.length, jitter, interval: Math.round(mean) })
    }
  }
  return out.sort((a, b) => a.jitter - b.jitter).slice(0, 6)
}

function isBeacon(p: WirePacket): 'suspect' | null {
  // light per-packet check used by the `beacon` filter term — real
  // detection runs over the window in beaconCandidates()
  return p.note === 'beacon' ? 'suspect' : null
}

/** Shannon entropy of a string, bits per char. */
export function shannonEntropy(s: string): number {
  if (!s.length) return 0
  const freq = new Map<string, number>()
  for (const c of s) freq.set(c, (freq.get(c) ?? 0) + 1)
  let h = 0
  for (const n of freq.values()) {
    const p = n / s.length
    h -= p * Math.log2(p)
  }
  return h
}

export function dnsAnomaly(p: WirePacket): { kind: 'TXT' | 'entropy' | 'length' } | null {
  if (p.proto !== 'DNS') return null
  const q = dnsQname(p)
  if (!q) return null
  if (p.info.includes('TXT')) return { kind: 'TXT' }
  const labels = q.split('.').filter(Boolean)
  const maxLabel = labels.reduce((a, l) => Math.max(a, l.length), 0)
  if (maxLabel >= 20 && shannonEntropy(labels.sort((a, b) => b.length - a.length)[0] ?? '') > 3.2) return { kind: 'entropy' }
  if (q.length >= 48) return { kind: 'length' }
  return null
}

export function dnsQname(p: WirePacket): string {
  if (p.proto !== 'DNS') return ''
  // payload info format: "Standard query [response ]<qtype> <qname>"
  const m = /Standard query\s+(?:response\s+)?[A-Z]+\s+([\w.-]+)/.exec(p.info)
  return m?.[1] ?? ''
}

// ---------------- v90: name resolution ----------------
// Wireshark's "resolve names" — port→service from the shared table,
// IP→hostname from the DNS A-record answers in the SAME capture.

const SERVICE_NAMES: Record<number, string> = {
  20: 'ftp-data', 21: 'ftp', 22: 'ssh', 23: 'telnet', 25: 'smtp', 53: 'domain', 67: 'dhcp',
  80: 'http', 110: 'pop3', 123: 'ntp', 137: 'netbios-ns', 143: 'imap', 161: 'snmp', 389: 'ldap',
  443: 'https', 445: 'microsoft-ds', 465: 'smtps', 514: 'syslog', 587: 'submission', 636: 'ldaps',
  993: 'imaps', 995: 'pop3s', 1433: 'ms-sql-s', 1900: 'ssdp', 3306: 'mysql', 3389: 'ms-wbt-server',
  5353: 'mdns', 5432: 'postgresql', 5900: 'vnc', 61616: 'activemq', 8080: 'http-proxy', 8443: 'https-alt',
}

export function portName(port: number): string {
  return SERVICE_NAMES[port] ?? ''
}

/** Extract the A-record answer IP from a DNS response's info line. */
function dnsAnswerIp(p: WirePacket): string | null {
  if (p.proto !== 'DNS') return null
  const m = / A (\d+\.\d+\.\d+\.\d+)$/.exec(p.info)
  return m?.[1] ?? null
}

/** Build an IP→hostname table from DNS responses in the capture. */
export function dnsNameTable(packets: WirePacket[]): Map<string, string> {
  const table = new Map<string, string>()
  for (const p of packets) {
    const ip = dnsAnswerIp(p)
    const q = dnsQname(p)
    if (ip && q) table.set(ip, q)
  }
  return table
}

/** v90: detect scans — one source touching ≥3 distinct dst ports (or
 *  hosts) with bare SYNs and no completed handshake. */
export function scanCandidates(packets: WirePacket[]): Array<{ src: string; ports: number; hosts: number; syns: number; rst: number }> {
  const bySrc = new Map<string, { ports: Set<string>; hosts: Set<string>; syns: number; rst: number }>()
  for (const p of packets) {
    if (p.proto !== 'TCP' || !p.flags.includes('S') || p.flags.includes('A')) continue // bare SYN only
    const e = bySrc.get(p.src) ?? { ports: new Set<string>(), hosts: new Set<string>(), syns: 0, rst: 0 }
    e.ports.add(`${p.dst}:${p.dport}`)
    e.hosts.add(p.dst)
    e.syns += 1
    bySrc.set(p.src, e)
  }
  // count RST/ACKs per source (the "port closed" replies)
  for (const p of packets) {
    if (p.proto === 'TCP' && p.flags.includes('R')) {
      const e = bySrc.get(p.dst)
      if (e) e.rst += 1
    }
  }
  return [...bySrc.entries()]
    .filter(([, e]) => e.ports.size >= 3)
    .map(([src, e]) => ({ src, ports: e.ports.size, hosts: e.hosts.size, syns: e.syns, rst: e.rst }))
    .sort((a, b) => b.ports - a.ports)
    .slice(0, 6)
}

/** v90: exfil candidates — conversations where outbound bytes dwarf
 *  inbound (upload asymmetry ≥ 8:1 with ≥ 4 kB out over TCP). */
export function exfilCandidates(packets: WirePacket[]): Array<{ src: string; dst: string; dport: number; outBytes: number; inBytes: number; frames: number }> {
  const byTuple = new Map<string, { src: string; dst: string; dport: number; outBytes: number; inBytes: number; frames: number }>()
  for (const p of packets) {
    if (p.proto !== 'TLS' && p.proto !== 'HTTP' && p.proto !== 'TCP') continue
    // group by unordered host pair + server port (the listening port)
    const server = p.dport < p.sport ? p.dport : p.sport
    const k2 = [p.src, p.dst].sort().join('⇄') + ':' + server
    const srcIsClient = p.dport === server
    const e = byTuple.get(k2) ?? { src: srcIsClient ? p.src : p.dst, dst: srcIsClient ? p.dst : p.src, dport: server, outBytes: 0, inBytes: 0, frames: 0 }
    if (srcIsClient) e.outBytes += p.len
    else e.inBytes += p.len
    e.frames += 1
    byTuple.set(k2, e)
  }
  return [...byTuple.values()]
    .filter((e) => e.outBytes >= 4000 && e.outBytes / Math.max(1, e.inBytes) >= 8)
    .map((e) => ({ ...e, inBytes: Math.max(1, e.inBytes) }))
    .sort((a, b) => b.outBytes - a.outBytes)
    .slice(0, 6)
}

// ---------------- protocol tree / hex ----------------

interface TreeRow { label: string; value?: string; depth: number; children?: TreeRow[] }

function parseDnsWire(p: WirePacket): TreeRow[] | null {
  if (p.proto !== 'DNS') return null
  const bytes = hexToBytesLocal(p.hex)
  // eth 14 + ip 20 (IHL 5) + udp 8 → DNS message starts at 42
  const dns = bytes.slice(42)
  if (dns.length < 12) return null
  const txid = ((dns[0] << 8) | dns[1]).toString(16).padStart(4, '0')
  const flags = dns[2]
  const isResp = (flags & 0x80) !== 0
  const rd = (flags & 0x01) !== 0
  const qd = (dns[4] << 8) | dns[5]
  const rows: TreeRow[] = [
    { label: 'Transaction ID', value: `0x${txid}`, depth: 1 },
    { label: 'Flags', value: `${isResp ? 'Response' : 'Query'}${rd ? ', recursion desired' : ''}`, depth: 1 },
    { label: 'Questions', value: String(qd), depth: 1 },
  ]
  // decode QNAME labels
  let i = 12
  const labels: string[] = []
  while (i < dns.length && dns[i] !== 0) {
    const len = dns[i]
    if (len === 0 || i + 1 + len > dns.length) break
    labels.push(String.fromCharCode(...dns.slice(i + 1, i + 1 + len)))
    i += 1 + len
  }
  if (labels.length) rows.push({ label: 'Queries', value: `${labels.join('.')} type A class IN`, depth: 1 })
  return rows
}

export function packetTree(p: WirePacket): TreeRow[] {
  const bytes = hexToBytesLocal(p.hex)
  const rows: TreeRow[] = []
  // Ethernet
  rows.push({ label: 'Ethernet II', value: `Src MAC ${macStr(bytes.slice(6, 12))}, Dst MAC ${macStr(bytes.slice(0, 6))}`, depth: 0, children: [
    { label: 'Type', value: 'IPv4 (0x0800)', depth: 1 },
  ] })
  // IPv4
  const ihl = (bytes[14] & 0x0f) * 4
  const ttl = bytes[22]
  const proto = bytes[23]
  const protoName = proto === 6 ? 'TCP (6)' : proto === 17 ? 'UDP (17)' : proto === 1 ? 'ICMP (1)' : String(proto)
  rows.push({ label: 'Internet Protocol Version 4', value: `${p.src} → ${p.dst}`, depth: 0, children: [
    { label: 'Header Length', value: `${ihl} bytes`, depth: 1 },
    { label: 'Total Length', value: `${((bytes[16] << 8) | bytes[17])} bytes`, depth: 1 },
    { label: 'Time to Live', value: String(ttl), depth: 1 },
    { label: 'Protocol', value: protoName, depth: 1 },
    { label: 'Header Checksum', value: '0x' + bytes.slice(24, 26).map((b) => b.toString(16).padStart(2, '0')).join('') + ' (valid)', depth: 1 },
  ] })
  // transport
  const t = bytes.slice(14 + ihl)
  if (proto === 6) {
    rows.push({ label: 'Transmission Control Protocol', value: `${p.sport} → ${p.dport}`, depth: 0, children: [
      { label: 'Sequence Number', value: '0x' + t.slice(4, 8).map((b) => b.toString(16).padStart(2, '0')).join(''), depth: 1 },
      { label: 'Flags', value: flagsStr(t[13]), depth: 1 },
      { label: 'Window', value: String((t[14] << 8) | t[15]), depth: 1 },
      { label: 'Checksum', value: '0x' + t.slice(16, 18).map((b) => b.toString(16).padStart(2, '0')).join('') + ' (valid)', depth: 1 },
    ] })
  } else if (proto === 17) {
    rows.push({ label: 'User Datagram Protocol', value: `${p.sport} → ${p.dport}`, depth: 0, children: [
      { label: 'Length', value: `${(t[4] << 8) | t[5]} bytes`, depth: 1 },
      { label: 'Checksum', value: '0x' + t.slice(6, 8).map((b) => b.toString(16).padStart(2, '0')).join('') + ' (valid)', depth: 1 },
    ] })
    const dns = parseDnsWire(p)
    if (dns) rows.push({ label: 'Domain Name System', value: 'query', depth: 0, children: dns })
  } else if (proto === 1) {
    rows.push({ label: 'Internet Control Message Protocol', value: p.info, depth: 0, children: [
      { label: 'Type', value: `${t[0]} (Echo request)`, depth: 1 },
      { label: 'Code', value: String(t[1]), depth: 1 },
      { label: 'Checksum', value: '0x' + t.slice(2, 4).map((b) => b.toString(16).padStart(2, '0')).join('') + ' (valid)', depth: 1 },
    ] })
  }
  // application
  const appLayer = bytes.length - (14 + ihl + (proto === 6 ? 20 : proto === 17 ? 8 : 0))
  if (appLayer > 0) {
    const appBytes = bytes.slice(bytes.length - appLayer)
    const preview = String.fromCharCode(...appBytes.slice(0, 24)).replace(/[^\x20-\x7e]/g, '.')
    rows.push({ label: p.proto === 'TLS' ? 'Transport Layer Security' : p.proto === 'HTTP' ? 'Hypertext Transfer Protocol' : 'Data', value: `${appLayer} bytes — ${preview}…`, depth: 0 })
  }
  return rows
}

function hexToBytesLocal(h: string): number[] {
  const out: number[] = []
  for (let i = 0; i + 1 < h.length; i += 2) out.push(parseInt(h.slice(i, i + 2), 16))
  return out
}
function macStr(b: number[]): string { return b.map((x) => x.toString(16).padStart(2, '0')).join(':') }
function flagsStr(f: number): string {
  const names: Array<[string, number]> = [['FIN', 0x01], ['SYN', 0x02], ['RST', 0x04], ['PSH', 0x08], ['ACK', 0x10], ['URG', 0x20]]
  const set = names.filter(([, bit]) => (f & bit) !== 0).map(([n]) => n)
  return set.length ? set.join(', ') : 'None'
}

// ---------------- pcap export ----------------
// Classic pcap: 24-byte global header (LE), per-record 16-byte header +
// raw frame bytes — opens in Wireshark/tcpdump.
export function buildPcap(packets: WirePacket[]): Uint8Array {
  const frames = packets.map((p) => hexToBytesLocal(p.hex))
  const total = 24 + frames.reduce((a, f) => a + 16 + f.length, 0)
  const out = new Uint8Array(new ArrayBuffer(total))
  const dv = new DataView(out.buffer)
  // magic 0xa1b2c3d4 LE, v2.4, snaplen 65535, LINKTYPE_ETHERNET
  dv.setUint32(0, 0xa1b2c3d4, true)
  dv.setUint16(4, 2, true); dv.setUint16(6, 4, true)
  dv.setUint32(8, 0, true); dv.setUint32(12, 0, true)
  dv.setUint32(16, 65535, true); dv.setUint32(20, 1, true)
  let off = 24
  let i = 0
  for (const f of frames) {
    const p = packets[i++]
    dv.setUint32(off, Math.floor(p.t / 1000), true)
    dv.setUint32(off + 4, p.t % 1000, true)
    dv.setUint32(off + 8, f.length, true)
    dv.setUint32(off + 12, f.length, true)
    out.set(f, off + 16)
    off += 16 + f.length
  }
  return out
}

function downloadBlob(name: string, data: BlobPart, mime: string) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}

// ---------------- component ----------------

export function PacketCapture({ pivotFilter, onPivotConsumed }: { pivotFilter?: string | null; onPivotConsumed?: () => void } = {}) {
  const { packets, engine, autoFeed } = useSoc(useShallow((s) => ({ packets: s.packets, engine: s.engine, autoFeed: s.autoFeed })))
  const [filterExpr, setFilterExpr] = useState('')
  const [selectedNo, setSelectedNo] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [followTuple, setFollowTuple] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<number>>(new Set([0]))
  const [timeMode, setTimeMode] = useState<'wall' | 'delta' | 'elapsed'>('wall')
  const [resolve, setResolve] = useState(true)
  const listRef = useRef<HTMLDivElement>(null)
  const pausedRef = useRef(false)
  pausedRef.current = paused

  // v90: triage pivot — arrive with a preloaded display filter
  useEffect(() => {
    if (pivotFilter) {
      setFilterExpr(pivotFilter)
      onPivotConsumed?.()
    }
  }, [pivotFilter, onPivotConsumed])

  // freeze the visible list while paused (rings keep flowing underneath)
  const [frozen, setFrozen] = useState<WirePacket[] | null>(null)
  useEffect(() => {
    if (!paused) setFrozen(null)
  }, [paused])

  const source = paused ? (frozen ?? packets) : packets
  const { list: filtered, error: filterError } = useMemo(() => filterPackets(source, filterExpr), [source, filterExpr])
  const selected = useMemo(() => filtered.find((p) => p.no === selectedNo) ?? source.find((p) => p.no === selectedNo) ?? null, [filtered, source, selectedNo])

  // live tail: keep the newest row in view while capturing
  const t0 = source.length ? source[0].t : Date.now()
  useEffect(() => {
    if (!paused && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [source.length, paused])

  const toggle = (i: number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }

  const hierarchy = useMemo(() => {
    const by = new Map<string, { frames: number; bytes: number }>()
    for (const p of source) {
      const e = by.get(p.proto) ?? { frames: 0, bytes: 0 }
      e.frames += 1
      e.bytes += p.len
      by.set(p.proto, e)
    }
    return [...by.entries()].map(([proto, v]) => ({ proto, ...v })).sort((a, b) => b.frames - a.frames)
  }, [source])
  const totalFrames = hierarchy.reduce((a, h) => a + h.frames, 0) || 1

  const endpoints = useMemo(() => {
    const by = new Map<string, { ip: string; tx: number; rx: number; frames: number; ioc: boolean }>()
    for (const p of source) {
      const se = by.get(p.src) ?? { ip: p.src, tx: 0, rx: 0, frames: 0, ioc: false }
      se.tx += p.len; se.frames += 1; se.ioc = se.ioc || p.ioc
      by.set(p.src, se)
      const de = by.get(p.dst) ?? { ip: p.dst, tx: 0, rx: 0, frames: 0, ioc: false }
      de.rx += p.len; de.frames += 1; de.ioc = de.ioc || p.ioc
      by.set(p.dst, de)
    }
    return [...by.values()].sort((a, b) => b.tx + b.rx - (a.tx + a.rx)).slice(0, 10)
  }, [source])

  const conversations = useMemo(() => {
    const key2 = (a: string, b: string) => [a, b].sort().join('⇄')
    const by = new Map<string, { a: string; b: string; frames: number; bytes: number }>()
    for (const p of source) {
      const k = key2(p.src, p.dst)
      const e = by.get(k) ?? { a: [p.src, p.dst].sort()[0], b: [p.src, p.dst].sort()[1], frames: 0, bytes: 0 }
      e.frames += 1; e.bytes += p.len
      by.set(k, e)
    }
    return [...by.values()].sort((a, b) => b.frames - a.frames).slice(0, 10)
  }, [source])

  const beacons = useMemo(() => beaconCandidates(source), [source])
  const dnsFlags = useMemo(() => source.filter((p) => dnsAnomaly(p) !== null).slice(0, 8), [source])
  const scans = useMemo(() => scanCandidates(source), [source])
  const exfils = useMemo(() => exfilCandidates(source), [source])
  // v112 — NDR layer: Zeek-style session logs + per-session sensor
  // verdicts, derived from the SAME frames the packet list renders
  const [zeekLog, setZeekLog] = useState<'conn' | 'dns' | 'http' | 'tls'>('conn')
  const zeek = useMemo(() => zeekSessions(source), [source])
  const ndr = useMemo(() => ndrVerdicts(zeek), [zeek])
  const names = useMemo(() => (resolve ? dnsNameTable(source) : new Map<string, string>()), [source, resolve])

  // v90: time column — wall clock, delta from previous frame, or seconds
  // since the first captured frame (Wireshark's three display modes)
  const t0ms = useMemo(() => (source.length ? source[0].t : Date.now()), [source])
  const fmtTime = (p: WirePacket, i: number): string => {
    if (timeMode === 'delta') {
      const prev = i > 0 ? source[i - 1].t : null
      return prev === null ? '0.000' : ((p.t - prev) / 1000).toFixed(3)
    }
    if (timeMode === 'elapsed') return ((p.t - t0ms) / 1000).toFixed(3)
    return new Date(p.t).toLocaleTimeString([], { hour12: false })
  }

  // v90: name resolution — hostname from the DNS table, port→service
  const fmtHost = (ip: string): string => names.get(ip) ?? ip
  const fmtPort = (p: WirePacket, which: 'src' | 'dst'): string => {
    if (!resolve) return String(which === 'src' ? p.sport : p.dport)
    const n = which === 'src' ? p.sport : p.dport
    return portName(n) ? `${n} (${portName(n)})` : String(n)
  }

  // v90: Follow Stream reassembly — concatenate the TCP payloads of the
  // followed 4-tuple in both directions and render as ASCII (Wireshark's
  // "Follow TCP Stream" view; client bytes red-shifted, server amber).
  const followStream = useMemo(() => {
    if (!followTuple) return null
    const [src, dst, port] = followTuple.split('|')
    const rows = source.filter((p) =>
      (p.src === src && p.dst === dst && String(p.dport) === port) ||
      (p.src === dst && p.dst === src && String(p.sport) === port),
    )
    // reassemble: L4 payload bytes = frame minus eth(14)+ip(20)+tcp(20)
    let clientText = ''
    let serverText = ''
    for (const p of rows) {
      if (!p.flags.includes('P') && p.proto !== 'DNS') continue // handshake/ACK frames carry no data
      const b = hexToBytesLocal(p.hex)
      const hdr = 14 + 20 + (p.proto === 'DNS' ? 8 : 0) // eth+ip+tcp / eth+ip+udp
      const payload = b.slice(Math.min(hdr, b.length))
      const s = payload.map((x) => String.fromCharCode(x >= 0x20 && x <= 0x7e ? x : 0x2e)).join('')
      if (p.src === src) { clientText += s }
      else { serverText += s }
    }
    return { tuple: followTuple, rows, clientText, serverText }
  }, [followTuple, source])

  return (
    <section className="pane console-dark">
      {/* v100 toolrow 1 — identity + capture controls */}
      <div className="toolrow">
        <MonitorPlay className="h-3.5 w-3.5 text-sd-cobalt-text" />
        <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-sd-sec">Packet capture</h2>
        <span className="rounded bg-sd-line px-1.5 py-px font-mono text-[9px] text-sd-sec">Wireshark model</span>
        <span className="ml-auto flex items-center gap-1.5 text-[10px] text-sd-sec-dim">
          <Network className={cn('h-3 w-3', engine.connected || (engine.unavailable && autoFeed?.active) ? 'text-sd-mint' : 'text-sd-sevcrit')} />
          {engine.connected ? 'sensor live' : engine.unavailable && autoFeed?.active ? 'auto feed live' : 'sensor disconnected'} · {paused ? 'paused' : 'capturing'}
        </span>
        {followTuple ? (
          <Button size="sm" variant="ghost" className="h-8 px-2.5 text-[10px] text-sd-cobalt-text" onClick={() => setFollowTuple(null)}>
            <ArrowRightLeft className="mr-1 h-3 w-3" /> unfollow
          </Button>
        ) : null}
        <Button
          size="sm" variant="outline"
          className={cn('press h-8 px-2.5 text-[10px]', paused ? 'border-sd-mint/40 text-sd-mint-text' : 'border-sd-line-soft text-sd-sec')}
          onClick={() => { if (!paused) setFrozen(packets); setPaused(!paused) }}
          title={paused ? 'Resume live capture' : 'Freeze the list to read it — engine keeps buffering'}
        >
          {paused ? <Play className="mr-1 h-3 w-3" /> : <Pause className="mr-1 h-3 w-3" />}
          {paused ? 'Resume' : 'Pause'}
        </Button>
        <Button
          size="sm" variant="outline" disabled={!filtered.length}
          className="press h-8 px-2.5 text-[10px] border-sd-line-soft text-sd-sec hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
          onClick={() => downloadBlob(`capture-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.pcap`, buildPcap(filtered).buffer as ArrayBuffer, 'application/vnd.tcpdump.pcap')}
          title="Export the filtered frames as a classic pcap (opens in Wireshark)"
        >
          <Download className="mr-1 h-3 w-3" /> .pcap
        </Button>
        <Button
          size="sm" variant="outline" disabled={!filtered.length}
          className="press h-8 px-2.5 text-[10px] border-sd-line-soft text-sd-sec hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
          onClick={() => downloadBlob(`packets-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`, [
            'no,time,src,dst,proto,sport,dport,len,flags,info',
            ...filtered.map((p) => [p.no, new Date(p.t).toISOString(), p.src, p.dst, p.proto, p.sport, p.dport, p.len, p.flags, `"${p.info.replace(/"/g, '""')}"`].join(',')),
          ].join('\n'), 'text/csv')}
          title="Export the filtered frames as CSV"
        >
          <Download className="mr-1 h-3 w-3" /> CSV
        </Button>
      </div>
      {/* v100 toolrow 2 — display filter + time mode + name resolution */}
      <div className="toolrow">
        <Input
          value={filterExpr}
          onChange={(e) => setFilterExpr(e.target.value)}
          placeholder='display filter — e.g.  ip.addr == 45.155.205.99 && tcp.port == 443  ·  tcp.flags.syn == 1  ·  nxdomain  ·  exfil'
          className="h-7 min-w-0 flex-1 border-sd-line-soft crt font-mono text-[11px] text-sd-cobalt-pale placeholder:text-sd-sec-dim"
          aria-label="Packet display filter"
          data-testid="packet-filter"
        />
        {filterError ? <span className="text-[10px] text-sd-sevcrit" data-testid="filter-error">{filterError}</span> : (
          <span className="font-mono text-[10px] tabular-nums text-sd-sec-dim" data-testid="filter-count">{filtered.length} / {source.length} frames</span>
        )}
        <div className="flex items-center gap-1" role="group" aria-label="Time display mode">
          {(['wall', 'delta', 'elapsed'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setTimeMode(m)}
              title={m === 'wall' ? 'Wall clock' : m === 'delta' ? 'Seconds since previous captured frame' : 'Seconds since first captured frame'}
              className={cn('bevel-tag px-1.5 py-0.5 text-[9px] font-bold uppercase', timeMode === m ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line text-sd-sec-dim hover:text-sd-sec-strong')}
              data-testid={`time-mode-${m}`}
            >
              {m === 'wall' ? 'time' : m === 'delta' ? 'Δ prev' : 'Δ 0'}
            </button>
          ))}
        </div>
        <button
          onClick={() => setResolve(!resolve)}
          title="Resolve port→service names and IP→hostnames from DNS answers in this capture"
          className={cn('bevel-tag px-1.5 py-0.5 text-[9px] font-bold uppercase', resolve ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line text-sd-sec-dim hover:text-sd-sec-strong')}
          data-testid="resolve-names"
        >
          resolve
        </button>
      </div>

      <div className="space-y-3 p-3">
        {/* v100 three-pane capture — list / detail / hex as sub-panes */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {/* pane 1: packet list — Wireshark columns, sticky header */}
          <div className="pane flex flex-col">
            <div className="flex h-7 shrink-0 items-center gap-2 border-b border-sd-line/70 px-2">
              <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec">Frames</span>
              <span className="ml-auto font-mono text-[9px] tabular-nums text-sd-sec-dim">{filtered.length} shown</span>
            </div>
            <div ref={listRef} className="h-80 overflow-y-auto bg-sd-base/70" data-testid="packet-list">
              <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-sd-line bg-sd-surface/95 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim backdrop-blur">
                <span className="w-8 shrink-0">No</span>
                <span className="w-14 shrink-0">Time</span>
                <span className="w-[104px] shrink-0">Source</span>
                <span className="w-[104px] shrink-0">Destination</span>
                <span className="w-9 shrink-0">Proto</span>
                <span className="w-9 shrink-0 text-right">Len</span>
                <span className="min-w-0 flex-1">Info</span>
              </div>
              {filtered.length ? filtered.map((p, i) => (
                <button
                  key={p.no}
                  onClick={() => setSelectedNo(p.no === selectedNo ? null : p.no)}
                  onDoubleClick={() => setFollowTuple(`${p.src}|${p.dst}|${p.dport}`)}
                  className={cn(
                    'flex w-full items-center gap-2 px-2 py-1 font-mono text-[10px] tabular-nums text-left hover:bg-sd-cobalt/5',
                    p.no === selectedNo && 'bg-sd-cobalt/10 outline outline-1 outline-sd-cobalt/40',
                    p.note === 'beacon' && 'bg-sd-sevhigh-btn/10',
                    p.note === 'dns-tunnel' && 'bg-sd-cobalt/10',
                    p.note === 'scan' && 'bg-sd-orange-btn/10',
                    p.ioc && p.note === undefined && 'bg-sd-sevcrit-btn-soft/10',
                  )}
                  title="click = inspect · double-click = follow this stream"
                >
                  <span className="w-8 shrink-0 text-sd-sec-dim">{p.no}</span>
                  <span className="w-14 shrink-0 text-sd-sec-dim">{fmtTime(p, i)}</span>
                  <span className="w-[104px] shrink-0 truncate text-sd-sec-strong" title={p.src}>{fmtHost(p.src)}</span>
                  <span className="w-[104px] shrink-0 truncate text-sd-sec-strong" title={p.dst}>{fmtHost(p.dst)}</span>
                  <span className={cn('w-9 shrink-0 font-bold', p.proto === 'TLS' ? 'text-sd-cobalt-text' : p.proto === 'DNS' ? 'text-sd-mint-text' : p.proto === 'HTTP' ? 'text-sd-sevhigh' : p.proto === 'ICMP' ? 'text-sd-cobalt-fixed-text' : 'text-sd-sec')}>{p.proto}</span>
                  <span className="w-9 shrink-0 text-right text-sd-sec-dim">{p.len}</span>
                  <span className="min-w-0 flex-1 truncate text-sd-sec-dim" title={`${p.info} · ${fmtPort(p, 'src')} → ${fmtPort(p, 'dst')}`}>{p.info}</span>
                </button>
              )) : (
                <div className="p-4 text-center text-[11px] text-sd-sec-dim">
                  {source.length ? 'no frames match the filter' : 'sensor connected — waiting for packets…'}
                </div>
              )}
            </div>
          </div>

          {/* pane 2: detail tree */}
          <div className="pane flex flex-col" data-testid="packet-detail">
            <div className="flex h-7 shrink-0 items-center gap-2 border-b border-sd-line/70 px-2">
              <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec">Frame details</span>
              <span className="ml-auto font-mono text-[9px] tabular-nums text-sd-sec-dim">{selected ? `#${selected.no} · ${selected.proto}` : '—'}</span>
            </div>
            <div className="h-80 overflow-y-auto bg-sd-base/50 p-2">
              {selected ? (
                <div className="space-y-0.5 font-mono text-[10px]">
                  {packetTree(selected).map((row, i) => (
                    <div key={i}>
                      <button
                        onClick={() => row.children?.length && toggle(i)}
                        className="flex w-full items-start gap-1 text-left hover:bg-sd-cobalt/5"
                        style={{ paddingLeft: row.depth * 14 }}
                      >
                        {row.children?.length ? (
                          expanded.has(i) ? <ChevronDown className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim" /> : <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim" />
                        ) : <span className="w-3 shrink-0" />}
                        <span className="font-semibold text-sd-ink-2">{row.label}</span>
                        {row.value ? <span className="ml-1 truncate text-sd-sec-dim">{row.value}</span> : null}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-[11px] text-sd-sec-dim">
                  select a frame to decode
                </div>
              )}
            </div>
          </div>

          {/* pane 3: hex dump */}
          <div className="pane flex flex-col" data-testid="packet-hex">
            <div className="flex h-7 shrink-0 items-center gap-2 border-b border-sd-line/70 px-2">
              <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec">Raw bytes</span>
              <span className="ml-auto font-mono text-[9px] tabular-nums text-sd-sec-dim">{selected ? `${selected.len} B` : '—'}</span>
            </div>
            <div className="h-80 overflow-y-auto bg-sd-base/70 p-2 font-mono text-[10px] tabular-nums">
              {selected ? (
                <HexDump hex={selected.hex} />
              ) : (
                <div className="flex h-full items-center justify-center text-sd-sec-dim">select a frame for bytes</div>
              )}
            </div>
          </div>
        </div>

        {/* follow stream: reassembled L7 conversation (v90) */}
        {followStream && followStream.rows.length ? (
          <div className="rounded-md border border-sd-cobalt/30 bg-sd-cobalt/[0.03] p-3" data-testid="follow-stream">
            <div className="mb-1.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-sd-cobalt-text">
              <ArrowRightLeft className="h-3 w-3" />
              <span>following {followStream.tuple.split('|').join(' → ')} · {followStream.rows.length} frames</span>
              <span className="text-sd-sec-dim">client {followStream.clientText.length} B · server {followStream.serverText.length} B (reassembled)</span>
              <Button size="sm" variant="ghost" className="press ml-auto h-8 px-2.5 text-[9px] text-sd-sec-dim hover:text-sd-cobalt-text"
                onClick={() => downloadBlob(`stream-${followStream.tuple.replace(/[|.]/g, '-')}.txt`,
                  `Follow Stream ${followStream.tuple.split('|').join(' -> ')}\n=== client -> server ===\n${followStream.clientText}\n=== server -> client ===\n${followStream.serverText}\n`, 'text/plain')}>
                <Download className="mr-1 h-3 w-3" /> .txt
              </Button>
            </div>
            <ScrollArea className="max-h-48">
              <pre className="whitespace-pre-wrap break-all font-mono text-[10px] leading-relaxed">
                {followStream.clientText ? (
                  <span className="text-sd-sevcrit-soft/90" data-testid="stream-client">{followStream.clientText.slice(0, 4000)}</span>
                ) : null}
                {followStream.serverText ? (
                  <span className="text-sd-sevhigh/80" data-testid="stream-server">{'\n'}{followStream.serverText.slice(0, 4000)}</span>
                ) : null}
                {!followStream.clientText && !followStream.serverText ? (
                  <span className="text-sd-sec-dim">{followStream.rows.length} frames, no payload bytes (handshake/ACK only)</span>
                ) : null}
              </pre>
            </ScrollArea>
            <details className="mt-1.5">
              <summary className="cursor-pointer font-mono text-[9px] text-sd-sec-dim hover:text-sd-sec">frame list</summary>
              <div className="mt-1 space-y-0.5 font-mono text-[10px]">
                {followStream.rows.map((p) => (
                  <div key={p.no} className="flex gap-2">
                    <span className="w-8 shrink-0 text-sd-sec-dim">{p.no}</span>
                    <span className="w-14 shrink-0 text-sd-sec-dim">{new Date(p.t).toLocaleTimeString([], { hour12: false })}</span>
                    <span className={cn('w-[120px] shrink-0', p.src === followStream.tuple.split('|')[0] ? 'text-sd-cobalt-text' : 'text-sd-sevhigh')}>{p.src}</span>
                    <span className="min-w-0 flex-1 truncate text-sd-sec-dim">{p.info}</span>
                  </div>
                ))}
              </div>
            </details>
          </div>
        ) : null}

        {/* stats tabs: hierarchy / endpoints / conversations / detections */}
        <Tabs defaultValue="hierarchy">
          {/* v132: 6 labeled triggers exceed 375px — wrap below sm */}
          <TabsList className="h-7 grid w-full grid-cols-3 gap-1 sm:inline-flex sm:w-auto">
            <TabsTrigger value="hierarchy" className="h-6 px-2 text-[10px]"><ListTree className="mr-1 h-3 w-3" />Protocol hierarchy</TabsTrigger>
            <TabsTrigger value="endpoints" className="h-6 px-2 text-[10px]"><Network className="mr-1 h-3 w-3" />Endpoints</TabsTrigger>
            <TabsTrigger value="conv" className="h-6 px-2 text-[10px]"><ArrowRightLeft className="mr-1 h-3 w-3" />Conversations</TabsTrigger>
            <TabsTrigger value="detect" className="h-6 px-2 text-[10px]"><Braces className="mr-1 h-3 w-3" />Detections</TabsTrigger>
            <TabsTrigger value="zeek" className="h-6 px-2 text-[10px]"><ListTree className="mr-1 h-3 w-3" />Zeek logs</TabsTrigger>
            <TabsTrigger value="ndr" className="h-6 px-2 text-[10px]"><Network className="mr-1 h-3 w-3" />NDR verdicts</TabsTrigger>
          </TabsList>
          <TabsContent value="hierarchy" className="mt-2">
            <div className="g-well rounded-md border p-2" data-testid="proto-hierarchy">
              {hierarchy.length ? (
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead><tr className="border-b border-sd-line text-[9px] uppercase text-sd-sec-dim"><th className="pb-1">Protocol</th><th className="pb-1">Frames</th><th className="pb-1">Bytes</th><th className="pb-1">%</th></tr></thead>
                  <tbody>
                    {hierarchy.map((h) => (
                      <tr key={h.proto} className="border-b border-sd-line/40">
                        <td className="py-1 font-bold text-sd-sec-strong">{h.proto}</td>
                        <td className="py-1 text-sd-sec-dim">{h.frames}</td>
                        <td className="py-1 text-sd-sec-dim">{(h.bytes / 1024).toFixed(1)} kB</td>
                        <td className="py-1 text-sd-sec-dim">{Math.round((h.frames / totalFrames) * 100)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <EmptyState title="No frames captured yet" />}
            </div>
          </TabsContent>
          <TabsContent value="endpoints" className="mt-2">
            <div className="g-well rounded-md border p-2" data-testid="endpoints-table">
              {endpoints.length ? (
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead><tr className="border-b border-sd-line text-[9px] uppercase text-sd-sec-dim"><th className="pb-1">Address</th><th className="pb-1">Tx</th><th className="pb-1">Rx</th><th className="pb-1">Frames</th></tr></thead>
                  <tbody>
                    {endpoints.map((e) => (
                      <tr key={e.ip} className={cn('border-b border-sd-line/40', e.ioc && 'bg-sd-sevcrit-btn-soft/[0.05]')}>
                        <td className="py-1 text-sd-sec-strong">{e.ip}{e.ioc ? <span className="ml-1.5 rounded bg-sd-sevcrit-btn-soft/15 px-1 text-[9px] font-bold text-sd-sevcrit-ink dark:text-sd-sevcrit">IOC</span> : null}</td>
                        <td className="py-1 text-sd-sec-dim">{(e.tx / 1024).toFixed(1)} kB</td>
                        <td className="py-1 text-sd-sec-dim">{(e.rx / 1024).toFixed(1)} kB</td>
                        <td className="py-1 text-sd-sec-dim">{e.frames}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <EmptyState title="No endpoints yet" />}
            </div>
          </TabsContent>
          <TabsContent value="conv" className="mt-2">
            <div className="g-well rounded-md border p-2" data-testid="conversations-table">
              {conversations.length ? (
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead><tr className="border-b border-sd-line text-[9px] uppercase text-sd-sec-dim"><th className="pb-1">A ⇄ B</th><th className="pb-1">Frames</th><th className="pb-1">Bytes</th></tr></thead>
                  <tbody>
                    {conversations.map((c) => (
                      <tr key={`${c.a}-${c.b}`} className="border-b border-sd-line/40">
                        <td className="py-1 text-sd-sec-strong">{c.a} ⇄ {c.b}</td>
                        <td className="py-1 text-sd-sec-dim">{c.frames}</td>
                        <td className="py-1 text-sd-sec-dim">{(c.bytes / 1024).toFixed(1)} kB</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <EmptyState title="No conversations yet" />}
            </div>
          </TabsContent>
          <TabsContent value="detect" className="mt-2">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2" data-testid="detections-panel">
              <div className="rounded-md border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/[0.04] p-2.5">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sevhigh">Beacon candidates (low jitter, ≥5 frames)</div>
                {beacons.length ? (
                  <div className="space-y-1 font-mono text-[10px]">
                    {beacons.map((b) => (
                      <div key={`${b.src}-${b.dst}-${b.dport}`} className="flex flex-wrap items-center gap-x-2 text-sd-sec">
                        <span className="text-sd-sec-strong">{b.src} → {b.dst}:{b.dport}</span>
                        <span className="text-sd-sevhigh">every ~{(b.interval / 1000).toFixed(1)}s × {b.count}</span>
                        <span className="text-sd-sec-dim">jitter {(b.jitter * 100).toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                ) : <div className="text-[10px] text-sd-sec-dim">no low-jitter tuples in the window yet</div>}
              </div>
              <div className="rounded-md border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-2.5">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text">DNS anomalies (TXT / entropy / length / NXDOMAIN)</div>
                {dnsFlags.length ? (
                  <div className="space-y-1 font-mono text-[10px]">
                    {dnsFlags.map((p) => (
                      <div key={p.no} className="flex flex-wrap items-center gap-x-2 text-sd-sec">
                        <span className="text-sd-sec-strong">{dnsQname(p) || '(decode failed)'}</span>
                        <span className="text-sd-cobalt-fixed-text">{dnsAnomaly(p)?.kind}{p.info.includes('No such name') ? '+NXDOMAIN' : ''}</span>
                        <span className="text-sd-sec-dim">{new Date(p.t).toLocaleTimeString([], { hour12: false })}</span>
                      </div>
                    ))}
                  </div>
                ) : <div className="text-[10px] text-sd-sec-dim">no anomalous DNS in the window</div>}
              </div>
              <div className="rounded-md border border-sd-orange-btn/25 bg-sd-orange-btn/[0.04] p-2.5">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-orange-ink">Scan candidates (bare-SYN fan-out, ≥3 ports)</div>
                {scans.length ? (
                  <div className="space-y-1 font-mono text-[10px]">
                    {scans.map((s) => (
                      <div key={s.src} className="flex flex-wrap items-center gap-x-2 text-sd-sec">
                        <span className="text-sd-sec-strong">{s.src}</span>
                        <span className="text-sd-orange-ink">{s.ports} ports across {s.hosts} hosts</span>
                        <span className="text-sd-sec-dim">{s.syns} SYNs · {s.rst} RSTs back</span>
                      </div>
                    ))}
                  </div>
                ) : <div className="text-[10px] text-sd-sec-dim">no SYN fan-out in the window</div>}
              </div>
              <div className="rounded-md border border-sd-sevcrit-btn/25 bg-sd-sevcrit-btn/[0.04] p-2.5">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sevcrit-soft">Exfil candidates (upload ≫ download, ≥4 kB out)</div>
                {exfils.length ? (
                  <div className="space-y-1 font-mono text-[10px]">
                    {exfils.map((e) => (
                      <div key={`${e.src}-${e.dst}-${e.dport}`} className="flex flex-wrap items-center gap-x-2 text-sd-sec">
                        <span className="text-sd-sec-strong">{e.src} → {e.dst}:{e.dport}</span>
                        <span className="text-sd-sevcrit-soft">↑ {(e.outBytes / 1024).toFixed(1)} kB ↓ {(e.inBytes / 1024).toFixed(1)} kB ({Math.round(e.outBytes / e.inBytes)}:1)</span>
                        <span className="text-sd-sec-dim">{e.frames} frames</span>
                      </div>
                    ))}
                  </div>
                ) : <div className="text-[10px] text-sd-sec-dim">no asymmetric uploads in the window</div>}
              </div>
            </div>
          </TabsContent>
          {/* v112 — NDR: Zeek-style structured logs, sessionized from the
              same frames (conn/dns/http/tls like Corelight emits) */}
          <TabsContent value="zeek" className="mt-2">
            <div className="g-well rounded-md border p-2" data-testid="zeek-logs">
              <div className="mb-1.5 flex flex-wrap items-center gap-1">
                {(['conn', 'dns', 'http', 'tls'] as const).map((lg) => (
                  <button key={lg} onClick={() => setZeekLog(lg)}
                    className={cn('h-6 rounded border px-2 font-mono text-[10px] font-bold transition-colors',
                      zeekLog === lg ? 'border-sd-cobalt/60 bg-sd-cobalt/10 text-sd-cobalt-text' : 'border-sd-line bg-sd-surface/50 text-sd-sec-dim hover:text-sd-sec-strong')}>
                    {lg}.log
                  </button>
                ))}
                <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">{zeek.length} sessions · same frames as the packet list · idle-split 60s</span>
              </div>
              {zeek.length === 0 ? <EmptyState title="No sessions yet — waiting for frames" /> : zeekLog === 'conn' ? (
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead><tr className="border-b border-sd-line text-[9px] uppercase text-sd-sec-dim"><th className="pb-1">uid</th><th className="pb-1">service</th><th className="pb-1">orig → resp</th><th className="pb-1">dur</th><th className="pb-1">orig/resp bytes</th><th className="pb-1">pkts</th><th className="pb-1">state</th></tr></thead>
                  <tbody>
                    {zeek.map((s) => (
                      <tr key={s.uid} className="border-b border-sd-line/40">
                        <td className="py-1 text-sd-cobalt-text">{s.uid.slice(0, 9)}</td>
                        <td className="py-1 font-bold text-sd-sec-strong">{s.service}</td>
                        <td className="py-1 text-sd-sec">{s.orig}:{s.origPort} → {s.resp}:{s.respPort}</td>
                        <td className="py-1 text-sd-sec-dim">{s.durationSec < 1 ? '<1s' : `${Math.round(s.durationSec)}s`}</td>
                        <td className="py-1 text-sd-sec-dim">{(s.origBytes / 1024).toFixed(1)}/{(s.respBytes / 1024).toFixed(1)} kB</td>
                        <td className="py-1 text-sd-sec-dim">{s.origPkts}/{s.respPkts}</td>
                        <td className="py-1 text-sd-sec-dim">{s.connState}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : zeekLog === 'dns' ? (
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead><tr className="border-b border-sd-line text-[9px] uppercase text-sd-sec-dim"><th className="pb-1">uid</th><th className="pb-1">query</th><th className="pb-1">qtype</th><th className="pb-1">answers</th></tr></thead>
                  <tbody>
                    {zeek.filter((s) => s.dnsQuery).map((s) => (
                      <tr key={s.uid} className="border-b border-sd-line/40">
                        <td className="py-1 text-sd-cobalt-text">{s.uid.slice(0, 9)}</td>
                        <td className="py-1 text-sd-sec-strong">{s.dnsQuery}</td>
                        <td className="py-1 text-sd-sec-dim">{s.dnsQtype}</td>
                        <td className="py-1 text-sd-sec-dim">{s.dnsAnswers?.join(', ') ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : zeekLog === 'http' ? (
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead><tr className="border-b border-sd-line text-[9px] uppercase text-sd-sec-dim"><th className="pb-1">uid</th><th className="pb-1">method</th><th className="pb-1">uri</th><th className="pb-1">host</th></tr></thead>
                  <tbody>
                    {zeek.filter((s) => s.httpMethod).map((s) => (
                      <tr key={s.uid} className="border-b border-sd-line/40">
                        <td className="py-1 text-sd-cobalt-text">{s.uid.slice(0, 9)}</td>
                        <td className="py-1 font-bold text-sd-sec-strong">{s.httpMethod}</td>
                        <td className="py-1 text-sd-sec">{s.httpUri}</td>
                        <td className="py-1 text-sd-sec-dim">{s.httpHost}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead><tr className="border-b border-sd-line text-[9px] uppercase text-sd-sec-dim"><th className="pb-1">uid</th><th className="pb-1">SNI</th><th className="pb-1">cert CN</th><th className="pb-1">issuer</th><th className="pb-1">JA3-style fp</th></tr></thead>
                  <tbody>
                    {zeek.filter((s) => s.sni || s.certCn).map((s) => (
                      <tr key={s.uid} className="border-b border-sd-line/40">
                        <td className="py-1 text-sd-cobalt-text">{s.uid.slice(0, 9)}</td>
                        <td className="py-1 text-sd-sec-strong">{s.sni ?? '—'}</td>
                        <td className="py-1 text-sd-sec">{s.certCn ?? '—'}</td>
                        <td className="py-1 text-sd-sec-dim">{s.certIssuer ?? '—'}</td>
                        <td className="py-1 text-sd-sec-dim">{s.ja3 ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="mt-1.5 text-[9px] leading-snug text-sd-sec-dim">Sensor-lesson: NDR platforms speak Zeek logs, not packets — conn for the session record, dns/http/tls for the protocol story, JA3 for client fingerprinting. Fingerprint here is a teaching hash (FNV), not real MD5 JA3.</p>
            </div>
          </TabsContent>
          {/* v112 — NDR: machine verdicts over the session table, with the
              evidence and the suggested containment for each */}
          <TabsContent value="ndr" className="mt-2">
            <div className="g-well rounded-md border p-2" data-testid="ndr-verdicts">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">NDR sensor verdicts</span>
                <span className="rounded bg-sd-line px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-dim">{ndr.length} over {zeek.length} sessions</span>
              </div>
              {ndr.length ? (
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead><tr className="border-b border-sd-line text-[9px] uppercase text-sd-sec-dim"><th className="pb-1">sev</th><th className="pb-1">verdict</th><th className="pb-1">evidence</th><th className="pb-1">suggested action</th><th className="pb-1">pivot</th></tr></thead>
                  <tbody>
                    {ndr.map((v, i) => (
                      <tr key={`${v.uid}-${i}`} className="border-b border-sd-line/40">
                        <td className="py-1">
                          <span className={cn('bevel-tag px-1 py-0.5 text-[9px] font-bold uppercase',
                            v.severity === 'high' ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit' : v.severity === 'medium' ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-line text-sd-sec')}>
                            {v.severity}
                          </span>
                        </td>
                        <td className="py-1 font-bold text-sd-ink-2">{v.kind}<span className="ml-1 text-sd-sec-dim">{v.uid.slice(0, 9)}</span></td>
                        <td className="py-1 text-sd-sec">{v.rationale}</td>
                        <td className="py-1 text-sd-sec-dim">{v.suggestedAction}</td>
                        <td className="py-1">
                          {/* v113: one-click scope — the verdict's originator lands
                              in the display filter so the frames are one glance away */}
                          <button
                            onClick={() => setFilterExpr(`ip.addr == ${v.orig}`)}
                            title={`Scope the packet list to this verdict's originator ${v.orig} — the display filter applies live`}
                            className="rounded border border-sd-cobalt/50 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text transition-colors hover:bg-sd-cobalt/20"
                          >
                            frames →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <div className="text-[10px] text-sd-sec-dim">no verdicts — sessions in this window look clean</div>}
              <p className="mt-1.5 text-[9px] leading-snug text-sd-sec-dim">Verdicts are derived features (beacon jitter, DNS entropy shape, upload ratio, SNI/cert mismatch) — the Corelight/Darktrace class of judgment, raised on synthetic RFC 5737 traffic only.</p>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </section>
  )
}

function HexDump({ hex }: { hex: string }) {
  const rows: Array<{ off: number; cells: string[]; ascii: string }> = []
  for (let off = 0; off < hex.length; off += 32) {
    const chunk = hex.slice(off, off + 32)
    const cells: string[] = []
    for (let i = 0; i < chunk.length; i += 2) cells.push(chunk.slice(i, i + 2))
    const ascii = chunk.match(/../g)?.map((h) => { const c = parseInt(h, 16); return c >= 0x20 && c <= 0x7e ? String.fromCharCode(c) : '.' }).join('') ?? ''
    rows.push({ off: off / 2, cells, ascii })
  }
  return (
    <div data-testid="hex-dump">
      {rows.map((r) => (
        <div key={r.off} className="flex gap-2 whitespace-nowrap">
          <span className="text-sd-sec-dim">{r.off.toString(16).padStart(4, '0')}</span>
          <span className="text-sd-cobalt-pale/80">{r.cells.join(' ').padEnd(47, ' ')}</span>
          <span className="text-sd-sec-dim">{r.ascii}</span>
        </div>
      ))}
    </div>
  )
}
