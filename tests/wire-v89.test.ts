// v89 — packet wire model + capture pane logic tests.
// Byte-level guarantees for the synthesizers (a wrong offset would put a
// lying hex dump in front of a student), the display-filter grammar, the
// beacon / DNS-anomaly detectors, and the pcap export header.
import { describe, test, expect } from 'bun:test'
import {
  synthTcpFrame, synthUdpFrame, tlsRecordPayload, httpPayload, dnsQueryPayload, icmpEchoPayload,
  hexToBytes, ipChecksum, toBytes2, toBytes4,
} from '../src/lib/soc/wire'
import {
  filterPackets, beaconCandidates, dnsAnomaly, dnsQname, shannonEntropy, buildPcap,
} from '../src/components/soc/packet-capture'
import type { WirePacket } from '../src/lib/soc/wire'

const pick0 = <T,>(a: readonly T[]): T => a[0]

describe('v89 wire synthesizers — byte layout', () => {
  test('TCP frame: eth → ipv4 → tcp headers at the right offsets', () => {
    const tls = tlsRecordPayload(pick0)
    const b = hexToBytes(synthTcpFrame({ src: '10.0.1.15', dst: '45.155.205.99', sport: 50000, dport: 443 }, 'PA', tls.hex))
    expect(b[12]).toBe(0x08); expect(b[13]).toBe(0x00) // ethertype IPv4
    expect(b[14] >> 4).toBe(4); expect(b[14] & 0x0f).toBe(5) // IPv4, IHL 5
    expect(b[23]).toBe(6) // proto TCP
    expect(((b[16] << 8) | b[17])).toBe(b.length - 14) // ip total length
    expect(b.slice(26, 30).join('.')).toBe('10.0.1.15')
    expect(b.slice(30, 34).join('.')).toBe('45.155.205.99')
    expect(((b[34] << 8) | b[35])).toBe(50000)
    expect(((b[36] << 8) | b[37])).toBe(443)
    expect((b[47] & 0x10) !== 0).toBe(true) // ACK flag set
  })

  test('TCP frame: IP and pseudo-header checksums fold to zero', () => {
    const tls = tlsRecordPayload(pick0)
    const b = hexToBytes(synthTcpFrame({ src: '10.0.1.15', dst: '45.155.205.99', sport: 50000, dport: 443 }, 'PA', tls.hex))
    expect(ipChecksum(new Uint8Array(b.slice(14, 34)))).toBe(0)
    const ph = [10, 0, 1, 15, 45, 155, 205, 99, 0, 6, ...toBytes2(b.length - 34)]
    expect(ipChecksum(new Uint8Array([...ph, ...b.slice(34)]))).toBe(0)
  })

  test('UDP/DNS frame: ports, length, checksum', () => {
    const d = dnsQueryPayload('evil.example.com', 'A')
    const b = hexToBytes(synthUdpFrame({ src: '10.0.1.15', dst: '10.0.0.53', sport: 53000, dport: 53 }, d.hex))
    expect(b[23]).toBe(17)
    expect(((b[34] << 8) | b[35])).toBe(53000)
    expect(((b[36] << 8) | b[37])).toBe(53)
    expect(((b[38] << 8) | b[39])).toBe(b.length - 34)
    const ph = [10, 0, 1, 15, 10, 0, 0, 53, 0, 17, ...toBytes2(b.length - 34)]
    expect(ipChecksum(new Uint8Array([...ph, ...b.slice(34)]))).toBe(0)
  })

  test('DNS payload decodes back to the queried name', () => {
    const d = dnsQueryPayload('a.b.example.com', 'TXT')
    const bytes = hexToBytes(d.hex)
    let i = 12
    const labels: string[] = []
    while (bytes[i] !== 0) {
      const len = bytes[i]
      labels.push(String.fromCharCode(...bytes.slice(i + 1, i + 1 + len)))
      i += 1 + len
    }
    expect(labels.join('.')).toBe('a.b.example.com')
    expect(d.info).toContain('TXT')
  })

  test('ICMP echo checksum self-validates; helpers round-trip', () => {
    const i = icmpEchoPayload(9)
    expect(ipChecksum(new Uint8Array(hexToBytes(i.hex)))).toBe(0)
    expect(toBytes4(0x12345678)).toEqual([0x12, 0x34, 0x56, 0x78])
    expect(toBytes2(0xbeef)).toEqual([0xbe, 0xef])
    expect(httpPayload(pick0).info).toContain('POST')
  })
})

describe('v89 display filter', () => {
  const mk = (over: Partial<WirePacket>): WirePacket => ({
    t: Date.now(), no: 1, len: 100, proto: 'TCP', src: '10.0.1.15', dst: '45.155.205.99',
    sport: 50000, dport: 443, flags: 'PA', info: 'synthetic', hex: '00'.repeat(60), ioc: false, ...over,
  })
  const pkts = [
    mk({ no: 1, proto: 'TLS', info: 'Client Hello (SNI=bad.example)' }),
    mk({ no: 2, proto: 'DNS', src: '10.0.1.22', dst: '10.0.0.53', sport: 53000, dport: 53, info: 'Standard query TXT abcdefghij.data.metrics-x.xyz' }),
    mk({ no: 3, proto: 'TCP', flags: 'S', dport: 445, info: 'scan-ish', note: 'scan' }),
    mk({ no: 4, proto: 'TLS', src: '10.0.2.10', dst: '91.243.44.17', info: 'beacon #3', note: 'beacon', ioc: true }),
  ]

  test('protocol terms', () => {
    expect(filterPackets(pkts, 'dns').list.map((p) => p.no)).toEqual([2])
    expect(filterPackets(pkts, 'tls').list.map((p) => p.no)).toEqual([1, 4])
    expect(filterPackets(pkts, 'icmp').list).toEqual([])
  })
  test('field comparisons', () => {
    expect(filterPackets(pkts, 'ip.addr == 10.0.0.53').list.map((p) => p.no)).toEqual([2])
    expect(filterPackets(pkts, 'ip.src == 10.0.2.10').list.map((p) => p.no)).toEqual([4])
    expect(filterPackets(pkts, 'tcp.port == 445').list.map((p) => p.no)).toEqual([3])
    expect(filterPackets(pkts, 'udp.port == 53').list.map((p) => p.no)).toEqual([2])
  })
  test('boolean composition and negation', () => {
    expect(filterPackets(pkts, 'tls && ioc').list.map((p) => p.no)).toEqual([4])
    expect(filterPackets(pkts, '!dns').list.map((p) => p.no)).toEqual([1, 3, 4])
    expect(filterPackets(pkts, 'dns || scan').list.map((p) => p.no)).toEqual([2, 3])
    expect(filterPackets(pkts, '!(tcp.port == 443)').list.map((p) => p.no)).toEqual([2, 3])
  })
  test('contains and the note terms', () => {
    expect(filterPackets(pkts, 'dns.qname contains metrics-x').list.map((p) => p.no)).toEqual([2])
    expect(filterPackets(pkts, 'beacon').list.map((p) => p.no)).toEqual([4])
    expect(filterPackets(pkts, 'dns-tunnel').list.map((p) => p.no)).toEqual([2])
  })
  test('garbage input reports an error instead of matching everything', () => {
    const r = filterPackets(pkts, 'ip.addr ==') // missing value
    expect(r.error).toBeTruthy()
    expect(r.list).toEqual([])
  })
})

describe('v89 detectors', () => {
  test('beaconCandidates flags low-jitter tuples and ignores jittery ones', () => {
    const t0 = 1_000_000
    const mk = (no: number, t: number, src: string, dport: number): WirePacket => ({
      t, no, len: 120, proto: 'TLS', src, dst: '91.243.44.17', sport: 8001, dport, flags: 'PA',
      info: 'Client Hello', hex: '00'.repeat(60), ioc: false,
    })
    const steady = Array.from({ length: 8 }, (_, i) => mk(i + 1, t0 + i * 3000, '10.0.2.10', 443))
    const jittery = Array.from({ length: 8 }, (_, i) => mk(20 + i, t0 + i * (i * 900 + 500), '10.0.1.15', 443))
    const out = beaconCandidates([...steady, ...jittery])
    const hit = out.find((b) => b.src === '10.0.2.10')
    expect(hit).toBeTruthy()
    expect(hit!.count).toBe(8)
    expect(hit!.interval).toBe(3000)
    expect(hit!.jitter).toBeLessThan(0.05)
    expect(out.find((b) => b.src === '10.0.1.15')).toBeUndefined()
  })

  test('dnsAnomaly: TXT, entropy, length; dnsQname extraction', () => {
    const mk = (info: string): WirePacket => ({
      t: 0, no: 1, len: 90, proto: 'DNS', src: '10.0.1.22', dst: '10.0.0.53', sport: 53000, dport: 53,
      flags: '', info, hex: '00'.repeat(60), ioc: false,
    })
    expect(dnsAnomaly(mk('Standard query TXT abcdefghijklmnop.data.metrics-x.xyz'))?.kind).toBe('TXT')
    expect(dnsAnomaly(mk('Standard query A qhw8zksm4tpvz2re0d8s.sync-backup.top'))?.kind).toBe('entropy')
    expect(dnsAnomaly(mk('Standard query A aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.bbbb.cccc.example'))?.kind).toBe('length')
    expect(dnsAnomaly(mk('Standard query A www.example.com'))).toBeNull()
    expect(dnsQname(mk('Standard query A www.example.com'))).toBe('www.example.com')
    expect(dnsQname(mk('Standard query response A cdn.jsdelivr.net'))).toBe('cdn.jsdelivr.net')
  })

  test('shannonEntropy sanity', () => {
    expect(shannonEntropy('')).toBe(0)
    expect(shannonEntropy('aaaa')).toBeCloseTo(0)
    expect(shannonEntropy('abcd')).toBeCloseTo(2)
    expect(shannonEntropy('abcdefghijklmnopqrstuvwxyz')).toBeCloseTo(Math.log2(26), 5)
  })
})

describe('v89 pcap export', () => {
  test('classic pcap: header magic, linktype ethernet, per-record framing', () => {
    const mk = (no: number, t: number): WirePacket => ({
      t, no, len: 8, proto: 'ICMP', src: '203.0.113.45', dst: '10.0.1.15', sport: 0, dport: 0,
      flags: '', info: 'echo', hex: 'a1b2c3d4e5f60708'.repeat(2), ioc: false,
    })
    const pcap = buildPcap([mk(1, 1700000000123), mk(2, 1700000003456)])
    const dv = new DataView(pcap.buffer as ArrayBuffer)
    expect(dv.getUint32(0, true)).toBe(0xa1b2c3d4) // LE magic
    expect(dv.getUint16(4, true)).toBe(2) // major
    expect(dv.getUint16(6, true)).toBe(4) // minor
    expect(dv.getUint32(20, true)).toBe(1) // LINKTYPE_ETHERNET
    expect(dv.getUint32(24, true)).toBe(1700000000) // ts sec
    expect(dv.getUint32(28, true)).toBe(123) // ts usec
    expect(dv.getUint32(32, true)).toBe(16) // incl_len = frame bytes
    expect(pcap.length).toBe(24 + 2 * (16 + 16))
  })
})
