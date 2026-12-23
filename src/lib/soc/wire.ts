// ============================================================
// BlueTeamDeck SOC Simulator — packet-level wire model (v89)
// Shared between the detection engine (emitter) and the client
// (capture UI): one type + synthesizer helpers so the Wireshark-style
// packet list, the protocol detail tree, the hex dump and the exported
// .pcap are all derived from the SAME frame bytes.
//
// Design rule: this module is pure (no imports, Math.random only via
// the injected rand — the engine passes the telemetry helpers so
// ambient noise never touches the seeded scenario stream).
// ============================================================

export type PacketProtocol = 'TCP' | 'TLS' | 'HTTP' | 'DNS' | 'UDP' | 'ICMP' | 'ARP'

export interface WirePacket {
  /** ms epoch, engine clock */
  t: number
  no: number
  /** link + network + transport + payload bytes */
  len: number
  proto: PacketProtocol
  src: string
  dst: string
  sport: number
  dport: number
  /** tcp flags string subset of 'FSRPAU' ('' for non-tcp) */
  flags: string
  /** short wireshark-style info line */
  info: string
  /** hex bytes of the FULL frame, lowercase, no separators */
  hex: string
  /** true when the 5-tuple+direction is tracked intel */
  ioc: boolean
  /** highlight class hints for the capture UI */
  note?: 'beacon' | 'dns-tunnel' | 'scan' | 'anomaly'
}

// ---------------- IPv4 / TCP / UDP / ICMP checksums ----------------

export function ipChecksum(bytes: Uint8Array): number {
  let sum = 0
  for (let i = 0; i < bytes.length; i += 2) {
    sum += (bytes[i] << 8) | (i + 1 < bytes.length ? bytes[i + 1] : 0)
  }
  while (sum >> 16) sum = (sum & 0xffff) + (sum >> 16)
  return (~sum) & 0xffff
}

export function ipv4ToBytes(ip: string): number[] {
  return ip.split('.').map((o) => Number(o) & 0xff)
}

export function hex(n: number, pad = 2): string {
  return n.toString(16).padStart(pad, '0')
}

// ---------------- frame synthesizer ----------------

interface SynthCtx {
  src: string
  dst: string
  sport: number
  dport: number
  ttl?: number
  ipId?: number
  /** v90: real sequence number (default 0 keeps v89 frames byte-identical) */
  seq?: number
  /** v90: real acknowledgment number */
  ack?: number
}

/** Build Ethernet + IPv4 + TCP + payload; returns the full frame hex with a
 *  valid pseudo-header TCP checksum. Payload is padded to an even byte count. */
export function synthTcpFrame(ctx: SynthCtx, flags: string, payloadHex: string): string {
  const { src, dst } = ctx
  const payload = payloadHex.length % 4 === 0 ? payloadHex : payloadHex + '00' // pad to 16-bit
  const payLen = payload.length / 2

  // --- TCP header (20 bytes, checksum 0 for now) ---
  // v90: callers pass real seq/ack so handshakes decode like Wireshark
  // shows them (SYN consumes one sequence number; data advances seq).
  const seq = ctx.seq ?? 0x00000000
  const ack = ctx.ack ?? 0x00000000
  const dataOffset = 5 // 20 bytes / 4
  const flagBits: Record<string, number> = { F: 0x01, S: 0x02, R: 0x04, P: 0x08, A: 0x10, U: 0x20 }
  let fval = 0
  for (const f of flags) fval |= flagBits[f] ?? 0
  const win = 0x2000
  const tcp = [
    ...toBytes2(ctx.sport), ...toBytes2(ctx.dport),
    ...toBytes4(seq), ...toBytes4(ack),
    (dataOffset << 4), fval,
    ...toBytes2(win),
    0x00, 0x00, // checksum placeholder
    0x00, 0x00, // urgent
  ]
  const payloadBytes = hexToBytes(payload)
  const pseudo = [...ipv4ToBytes(src), ...ipv4ToBytes(dst), 0x00, 0x06, ...toBytes2(20 + payLen)]
  const tsum = ipChecksum(new Uint8Array([...pseudo, ...tcp, ...payloadBytes]))
  tcp[16] = (tsum >> 8) & 0xff
  tcp[17] = tsum & 0xff

  // --- IPv4 header (20 bytes) ---
  const ipTotal = 20 + 20 + payLen
  const ihl = 5
  const tos = 0x00
  const id = ctx.ipId ?? 0x1234
  const frag = 0x4000 // don't fragment
  const proto = 0x06
  const ttl = ctx.ttl ?? 64
  const iph = [0x45, tos, ...toBytes2(ipTotal), ...toBytes2(id), ...toBytes2(frag), ttl, proto, 0x00, 0x00, ...ipv4ToBytes(src), ...ipv4ToBytes(dst)]
  const isum = ipChecksum(new Uint8Array(iph))
  iph[10] = (isum >> 8) & 0xff
  iph[11] = isum & 0xff

  // --- Ethernet (deterministic MACs: 02:00 + last 3 ip octets — locally
  //     administered unicast, stable per host so conversations group) ---
  const mac = (ip: string) => [0x02, 0x00, 0x5e, ...ipv4ToBytes(ip).slice(1)] // 3-byte prefix + last 3 octets = 6-byte local MAC
  const ethHdr = [...mac(dst), ...mac(src), 0x08, 0x00]

  return [...ethHdr, ...iph, ...tcp, ...payloadBytes].map((b) => hex(b)).join('')
}

/** Build Ethernet + IPv4 + UDP + payload (DNS rides here). */
export function synthUdpFrame(ctx: SynthCtx, payloadHex: string): string {
  const payload = payloadHex.length % 4 === 0 ? payloadHex : payloadHex + '00'
  const payloadBytes = hexToBytes(payload)
  const payLen = payloadBytes.length
  const udp = [...toBytes2(ctx.sport), ...toBytes2(ctx.dport), ...toBytes2(8 + payLen), 0x00, 0x00]
  const pseudo = [...ipv4ToBytes(ctx.src), ...ipv4ToBytes(ctx.dst), 0x00, 0x11, ...toBytes2(8 + payLen)]
  const usum = ipChecksum(new Uint8Array([...pseudo, ...udp, ...payloadBytes]))
  udp[6] = (usum >> 8) & 0xff
  udp[7] = usum & 0xff
  const ipTotal = 20 + 8 + payLen
  const iph = [0x45, 0x00, ...toBytes2(ipTotal), ...toBytes2(ctx.ipId ?? 0x1234), 0x40, 0x00, ctx.ttl ?? 64, 0x11, 0x00, 0x00, ...ipv4ToBytes(ctx.src), ...ipv4ToBytes(ctx.dst)]
  const isum = ipChecksum(new Uint8Array(iph))
  iph[10] = (isum >> 8) & 0xff
  iph[11] = isum & 0xff
  const mac = (ip: string) => [0x02, 0x00, 0x5e, ...ipv4ToBytes(ip).slice(1)] // 3-byte prefix + last 3 octets = 6-byte local MAC
  return [...mac(ctx.dst), ...mac(ctx.src), 0x08, 0x00, ...iph, ...udp, ...payloadBytes].map((b) => hex(b)).join('')
}

// ---------------- payload builders (each returns {hex, info}) ----------------

export function tlsRecordPayload(pick: <T>(a: readonly T[]) => T): { hex: string; info: string } {
  const sni = pick(['cdn.telemetry-cdn.net', 'update-service.example', 'metrics.example.net', 'cdn.jsdelivr.net', 'fonts.gstatic.com', 'api.github.com'])
  const sniHex = [...sni].map((c) => hex(c.charCodeAt(0))).join('')
  const len = Math.min(0x1ff, 0x60 + sni.length)
  const handshake = [
    0x16, 0x03, 0x01, ...toBytes2(len), // TLS record: handshake, TLS 1.0 compat
    0x01, 0x00, ...toBytes2(len - 4), // client hello
    0x03, 0x03, // client version TLS 1.2
    ...Array.from({ length: 32 }, (_, i) => (i * 7 + 0x2a) & 0xff), // random
    0x00, // session id len
    0x00, 0x02, 0xc0, 0x2b, // one cipher suite: TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256
    0x01, 0x00, // compression null
    ...toBytes2(sni.length + 5), 0x00, ...toBytes2(sni.length + 3), 0x00, // ext header
    ...toBytes2(sni.length), ...hexToBytes(sniHex),
  ]
  return { hex: handshake.map((b) => hex(b)).join(''), info: `Client Hello (SNI=${sni})` }
}

export function httpPayload(pick: <T>(a: readonly T[]) => T): { hex: string; info: string } {
  const host = pick(['updates.example-corp.com', 'internal-wiki.corp', 'jenkins.corp.example', 'cloud.example'])
  const path = pick(['/api/v2/telemetry', '/report/upload', '/health', '/feed.json'])
  const req = `POST ${path} HTTP/1.1\r\nHost: ${host}\r\nUser-Agent: corp-agent/2.1\r\nContent-Type: application/octet-stream\r\nContent-Length: 16\r\n\r\n` + 'A'.repeat(16)
  return { hex: [...req].map((c) => hex(c.charCodeAt(0))).join(''), info: `POST ${path} → ${host}` }
}

/** DNS query for name; label-cased wire format. v90: txid derives from the
 *  name so a query and its response carry the same id, but different
 *  lookups don't collide (a fixed 0x9e32 made every pair identical). */
export function dnsTxid(name: string): number {
  let h = 0x9e32
  for (let i = 0; i < name.length; i++) h = ((h << 5) - h + name.charCodeAt(i)) & 0xffff
  return h
}

export function dnsQueryPayload(name: string, qtype: string, isResponse = false): { hex: string; info: string } {
  const qtypeMap: Record<string, number> = { A: 1, AAAA: 28, TXT: 16, HTTPS: 64, CNAME: 5 }
  const labels = name.split('.').map((l) => hex(l.length) + [...l].map((c) => hex(c.charCodeAt(0))).join('')).join('') + '00'
  const msg = [
    ...toBytes2(dnsTxid(name)),
    isResponse ? 0x81 : 0x01, 0x00, // flags: RD (query) / QR+RD+AA (response)
    0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, // qd=1
    ...hexToBytes(labels),
    ...toBytes2(qtypeMap[qtype] ?? 1), 0x00, 0x01, // class IN
  ]
  return { hex: msg.map((b) => hex(b)).join(''), info: `Standard query ${isResponse ? 'response' : ''} ${qtype} ${name}`.replace('  ', ' ') }
}

/** v90: DNS response echoing the query with an answer section.
 *  rcode 0 = NOERROR (with A record + TTL), 3 = NXDOMAIN (no answers).
 *  The answer uses a compression pointer (0xc00c) to the question name —
 *  the standard resolver behavior Wireshark decodes as "Name: <qname>". */
export function dnsResponsePayload(name: string, qtype: string, rcode: 0 | 3, answerIp: string): { hex: string; info: string } {
  const qtypeMap: Record<string, number> = { A: 1, AAAA: 28, TXT: 16, HTTPS: 64, CNAME: 5 }
  const labels = name.split('.').map((l) => hex(l.length) + [...l].map((c) => hex(c.charCodeAt(0))).join('')).join('') + '00'
  const header = [
    ...toBytes2(dnsTxid(name)),
    0x81, rcode, // QR=1 RD=1, rcode
    0x00, 0x01, // qd=1
    0x00, rcode === 0 ? 0x01 : 0x00, // an=1 for NOERROR, 0 for NXDOMAIN
    0x00, 0x00, 0x00, 0x00, // ns=0 ar=0
  ]
  const question = [...hexToBytes(labels), ...toBytes2(qtypeMap[qtype] ?? 1), 0x00, 0x01]
  let answer: number[] = []
  if (rcode === 0) {
    answer = [
      0xc0, 0x0c, // pointer to the question name
      ...toBytes2(qtypeMap[qtype] ?? 1), 0x00, 0x01, // type, class IN
      0x00, 0x00, 0x00, 0x3c, // TTL 60s
      0x00, 0x04, // rdlength 4 (IPv4)
      ...ipv4ToBytes(answerIp),
    ]
  }
  const msg = [...header, ...question, ...answer]
  const info = rcode === 0
    ? `Standard query response ${qtype} ${name} A ${answerIp}`
    : `Standard query response ${qtype} ${name} No such name`
  return { hex: msg.map((b) => hex(b)).join(''), info }
}

/** v90: TLS Server Hello + certificate chain summary — the server half of
 *  the handshake. Self-reported issuer CN, no real crypto (teaching model). */
export function tlsServerHelloPayload(pick: <T>(a: readonly T[]) => T): { hex: string; info: string } {
  const issuer = pick(['Let\'s Encrypt R11', 'DigiCert TLS RSA SHA256 2020 CA1', 'Sectigo RSA Domain Validation Secure Server CA'])
  const cn = pick(['*.telemetry-cdn.net', '*.update-service.example', 'metrics.example.net'])
  const issuerHex = [...issuer].map((c) => hex(c.charCodeAt(0))).join('')
  const cnHex = [...cn].map((c) => hex(c.charCodeAt(0))).join('')
  const body = [
    0x02, 0x00, ...toBytes2(0x46), // server hello
    0x03, 0x03, // TLS 1.2
    ...Array.from({ length: 32 }, (_, i) => (i * 11 + 0x5b) & 0xff), // random
    0x20, ...Array.from({ length: 32 }, (_, i) => (i * 3 + 0x41) & 0xff), // session id
    0xc0, 0x2b, // chosen cipher
    0x00, // compression null
    // certificate handshake (abridged): issuer CN + subject CN as labels
    0x0b, 0x00, ...toBytes2(issuer.length + cn.length + 8),
    ...toBytes2(issuer.length + cn.length + 4),
    ...toBytes2(issuer.length + 2), ...hexToBytes(issuerHex),
    ...toBytes2(cn.length + 2), ...hexToBytes(cnHex),
  ]
  const len = Math.min(0x1ff, body.length)
  const record = [0x16, 0x03, 0x03, ...toBytes2(len), ...body.slice(0, len)]
  return { hex: record.map((b) => hex(b)).join(''), info: `Server Hello, Certificate (issuer=${issuer}, CN=${cn})` }
}

export function icmpEchoPayload(seq: number): { hex: string; info: string } {
  const body = Array.from({ length: 24 }, (_, i) => (i + 0x61) & 0xff) // classic abcdef… padding
  const msg = [0x08, 0x00, 0x00, 0x00, 0x00, 0x01, ...toBytes2(seq), ...body]
  const sum = ipChecksum(new Uint8Array(msg))
  msg[2] = (sum >> 8) & 0xff
  msg[3] = sum & 0xff
  return { hex: msg.map((b) => hex(b)).join(''), info: `Echo (ping) request id=0x0001, seq=${seq}, ttl data` }
}

// ---------------- hex helpers ----------------

export function hexToBytes(h: string): number[] {
  const out: number[] = []
  for (let i = 0; i + 1 < h.length; i += 2) out.push(parseInt(h.slice(i, i + 2), 16))
  return out
}

export function toBytes2(n: number): number[] { return [(n >> 8) & 0xff, n & 0xff] }
export function toBytes4(n: number): number[] { return [(n >> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff] }
