// v90 wire model + capture feature tests:
//   • TCP frames carry real seq/ack (handshake decode)
//   • DNS responses: NOERROR with A+TTL answer, NXDOMAIN with none
//   • TLS Server Hello builder produces a handshake record
//   • scanCandidates / exfilCandidates detectors
//   • display filter: tcp.flags.syn, dns.rcode, nxdomain, exfil terms
//   • dnsNameTable: IP→hostname from capture answers
import { describe, test, expect } from 'bun:test'
import {
  synthTcpFrame, dnsResponsePayload, tlsServerHelloPayload,
  hexToBytes, ipChecksum,
} from '../src/lib/soc/wire'
import {
  filterPackets, scanCandidates, exfilCandidates, dnsNameTable, portName,
} from '../src/components/soc/packet-capture'
import type { WirePacket } from '../src/lib/soc/wire'

function tcpFlagsOf(hexStr: string): string {
  const b = hexToBytes(hexStr)
  const f = b[14 + 20 + 13]
  const names: Array<[string, number]> = [['F', 0x01], ['S', 0x02], ['R', 0x04], ['P', 0x08], ['A', 0x10], ['U', 0x20]]
  return names.filter(([, bit]) => (f & bit) !== 0).map(([n]) => n).join('')
}
function seqOf(hexStr: string): number {
  const b = hexToBytes(hexStr)
  return ((b[38] << 24) | (b[39] << 16) | (b[40] << 8) | b[41]) >>> 0
}
function ackOf(hexStr: string): number {
  const b = hexToBytes(hexStr)
  return ((b[42] << 24) | (b[43] << 16) | (b[44] << 8) | b[45]) >>> 0
}
function fakePacket(over: Partial<WirePacket>): WirePacket {
  return {
    t: Date.now(), no: 1, len: 60, proto: 'TCP', src: '10.0.1.15', dst: '1.2.3.4',
    sport: 50000, dport: 443, flags: 'PA', info: 'x', hex: '', ioc: false, ...over,
  }
}

describe('v90 TCP seq/ack in frames', () => {
  test('SYN carries the ISN; SYN/ACK mirrors it as ack +1', () => {
    const syn = synthTcpFrame({ src: '10.0.1.15', dst: '45.155.205.99', sport: 50000, dport: 443, seq: 0x1234 }, 'S', '')
    const synack = synthTcpFrame({ src: '45.155.205.99', dst: '10.0.1.15', sport: 443, dport: 50000, seq: 0x9000, ack: 0x1235 }, 'SA', '')
    expect(tcpFlagsOf(syn)).toBe('S')
    expect(seqOf(syn)).toBe(0x1234)
    expect(ackOf(syn)).toBe(0)
    expect(tcpFlagsOf(synack)).toBe('SA')
    expect(seqOf(synack)).toBe(0x9000)
    expect(ackOf(synack)).toBe(0x1235)
    // checksums still fold to zero (pseudo-header includes the new numbers)
    expect(ipChecksum(new Uint8Array(hexToBytes(syn).slice(14, 34)))).toBe(0)
  })

  test('data frame: PA flag with seq past the handshake, payload advances', () => {
    const data = synthTcpFrame({ src: '10.0.1.15', dst: '45.155.205.99', sport: 50000, dport: 443, seq: 0x1235, ack: 0x9001 }, 'PA', '48656c6c6f')
    expect(tcpFlagsOf(data)).toBe('PA')
    expect(seqOf(data)).toBe(0x1235)
    expect(ackOf(data)).toBe(0x9001)
    // 5-byte payload is padded to 6 (16-bit alignment) → 14+20+20+6
    expect(hexToBytes(data).length).toBe(14 + 20 + 20 + 6)
  })
})

describe('v90 DNS responses', () => {
  test('NOERROR: one answer, compression pointer, TTL 60, A record bytes', () => {
    const { hex: h, info } = dnsResponsePayload('api.github.com', 'A', 0, '140.82.112.4')
    const b = hexToBytes(h)
    expect(info).toContain('A 140.82.112.4')
    expect(b[2] & 0x80).toBe(0x80) // QR=1 response
    expect(b[3]).toBe(0) // rcode NOERROR
    const an = (b[6] << 8) | b[7]
    expect(an).toBe(1)
    // answer starts after header(12)+question; find the pointer 0xc00c
    const qEnd = h.indexOf('00', 24) // rough: end of qname labels
    expect(qEnd).toBeGreaterThan(0)
    expect(h).toContain('c00c') // compression pointer present
    expect(h).toContain('0000003c') // TTL 60
    expect(h.endsWith(toHexStr([140, 82, 112, 4]))).toBe(true)
  })

  test('NXDOMAIN: rcode 3, zero answers, info says No such name', () => {
    const { hex: h, info } = dnsResponsePayload('deadbeef.metrics-x.xyz', 'TXT', 3, '0.0.0.0')
    const b = hexToBytes(h)
    expect(b[3]).toBe(3)
    expect(((b[6] << 8) | b[7])).toBe(0)
    expect(info).toContain('No such name')
    expect(info).toContain('deadbeef.metrics-x.xyz')
  })

  test('TLS server hello: handshake record, TLS 1.2 version bytes', () => {
    const pick = <T,>(a: readonly T[]): T => a[0]
    const { hex: h, info } = tlsServerHelloPayload(pick)
    const b = hexToBytes(h)
    expect(b[0]).toBe(0x16) // handshake
    expect(b[1]).toBe(0x03) // version major
    expect(info).toContain('Server Hello')
    expect(info).toContain('issuer=')
  })
})

function toHexStr(bytes: number[]): string {
  return bytes.map((x) => x.toString(16).padStart(2, '0')).join('')
}

describe('v90 detectors', () => {
  test('scanCandidates: bare-SYN fan-out ≥3 ports flagged; handshake SYNs excluded', () => {
    const scanner = '203.0.113.45'
    const pkts: WirePacket[] = [
      // scanner: 4 bare SYNs to 4 different host:port
      ...[22, 23, 445, 3389].map((dport, i) => fakePacket({ no: i + 1, src: scanner, dst: `10.0.1.${10 + i}`, sport: 41000 + i, dport, flags: 'S', proto: 'TCP' })),
      // honest client: SYN then SYN/ACK (part of handshake — not a scan)
      fakePacket({ no: 10, src: '10.0.1.15', dst: '1.1.1.1', sport: 5000, dport: 443, flags: 'S', proto: 'TLS' }),
      fakePacket({ no: 11, src: '1.1.1.1', dst: '10.0.1.15', sport: 443, dport: 5000, flags: 'SA', proto: 'TLS' }),
      // RST replies back to the scanner
      fakePacket({ no: 12, src: '10.0.1.10', dst: scanner, sport: 22, dport: 41000, flags: 'RA', proto: 'TCP' }),
    ]
    const scans = scanCandidates(pkts)
    expect(scans.length).toBe(1)
    expect(scans[0].src).toBe(scanner)
    expect(scans[0].ports).toBe(4)
    expect(scans[0].hosts).toBe(4)
    expect(scans[0].rst).toBe(1)
  })

  test('exfilCandidates: 8:1 upload asymmetry flagged; balanced traffic not', () => {
    const host = '10.0.2.55', dst = '45.83.66.201'
    const asym: WirePacket[] = [
      // 6 × 1kB client frames (len counts whole frame)
      ...Array.from({ length: 6 }, (_, i) => fakePacket({ no: i + 1, src: host, dst, sport: 44444, dport: 443, len: 1024, proto: 'TLS', flags: 'PA' })),
      // 1 × 200B server ACK
      fakePacket({ no: 20, src: dst, dst: host, sport: 443, dport: 44444, len: 200, proto: 'TCP', flags: 'A' }),
    ]
    const exfils = exfilCandidates(asym)
    expect(exfils.length).toBeGreaterThanOrEqual(1)
    const e = exfils.find((x) => x.src === host && x.dst === dst)
    expect(e).toBeDefined()
    expect(e!.outBytes).toBe(6 * 1024)
    expect(e!.inBytes).toBe(200)

    const balanced: WirePacket[] = [
      fakePacket({ no: 1, src: host, dst, sport: 44445, dport: 443, len: 2000, proto: 'TLS' }),
      fakePacket({ no: 2, src: dst, dst: host, sport: 443, dport: 44445, len: 1900, proto: 'TLS' }),
    ]
    expect(exfilCandidates(balanced).length).toBe(0)
  })

  test('dnsNameTable maps answer IPs to qnames; portName resolves services', () => {
    const pkts: WirePacket[] = [
      fakePacket({ no: 1, proto: 'DNS', src: '10.0.1.15', dst: '10.0.0.53', sport: 53000, dport: 53, flags: '', info: 'Standard query response A api.github.com A 140.82.112.4' }),
      fakePacket({ no: 2, proto: 'DNS', src: '10.0.0.53', dst: '10.0.1.15', sport: 53, dport: 53000, flags: '', info: 'Standard query response A cdn.jsdelivr.net A 104.16.132.229' }),
    ]
    const table = dnsNameTable(pkts)
    expect(table.get('140.82.112.4')).toBe('api.github.com')
    expect(table.get('104.16.132.229')).toBe('cdn.jsdelivr.net')
    expect(portName(443)).toBe('https')
    expect(portName(53)).toBe('domain')
    expect(portName(54321)).toBe('')
  })
})

describe('v90 display filter terms', () => {
  const pkts: WirePacket[] = [
    fakePacket({ no: 1, proto: 'TCP', src: '203.0.113.45', dst: '10.0.1.10', sport: 41000, dport: 445, flags: 'S' }),
    fakePacket({ no: 2, proto: 'TLS', src: '10.0.1.15', dst: '45.155.205.99', sport: 50000, dport: 443, flags: 'PA' }),
    fakePacket({ no: 3, proto: 'DNS', src: '10.0.0.53', dst: '10.0.1.15', sport: 53, dport: 53000, flags: '', info: 'Standard query response A deadbeef.metrics-x.xyz No such name' }),
    fakePacket({ no: 4, proto: 'TLS', src: '10.0.2.55', dst: '45.83.66.201', sport: 44444, dport: 443, flags: 'PA', len: 1500, info: 'Application Data (1500 bytes) [bulk upload #1]', note: 'anomaly' }),
  ]

  test('tcp.flags.syn == 1 matches only the bare SYN', () => {
    const { list, error } = filterPackets(pkts, 'tcp.flags.syn == 1')
    expect(error).toBeNull()
    expect(list.map((p) => p.no)).toEqual([1])
  })

  test('tcp.flags.ack == 1 matches frames with ACK set', () => {
    const { list } = filterPackets(pkts, 'tcp.flags.ack == 1')
    expect(list.map((p) => p.no)).toEqual([2, 4])
  })

  test('dns.rcode == 3 and nxdomain both find the NXDOMAIN response', () => {
    expect(filterPackets(pkts, 'dns.rcode == 3').list.map((p) => p.no)).toEqual([3])
    expect(filterPackets(pkts, 'nxdomain').list.map((p) => p.no)).toEqual([3])
    expect(filterPackets(pkts, 'dns.rcode == 0').list.length).toBe(0)
  })

  test('exfil term matches large bulk-upload frames', () => {
    expect(filterPackets(pkts, 'exfil').list.map((p) => p.no)).toEqual([4])
  })

  test('composition: syn && !ack still works with new fields', () => {
    const { list } = filterPackets(pkts, 'tcp.flags.syn == 1 && !tcp.flags.ack == 1')
    expect(list.map((p) => p.no)).toEqual([1])
  })
})
