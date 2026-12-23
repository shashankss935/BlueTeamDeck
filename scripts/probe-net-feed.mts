// v205 probe — serverless-net-feed.ts verification (run with tsx/ts-node).
// Checks: determinism, ring caps, format compatibility with network-view
// parsers (parseFlow/parseDns/parseIds), pps/bps identity, anomaly windows,
// and the engineless-gate behavior.
// NOTE: FEED_ENABLED evaluates at module load, so env vars are set BEFORE
// the dynamic import below.

let fails = 0
const ok = (name: string, cond: boolean, extra = '') => {
  if (!cond) fails++
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}

// Force the engineless-host gate on for this probe run
process.env.VERCEL = '1'
delete process.env.SOC_ENGINE_URL

const { netFeedSnapshot, NET_RING_CAP, LOG_RING_CAP } = await import('../src/lib/soc/serverless-net-feed')

// 1. snapshot exists and is non-empty
const now = Date.now()
const snap1 = netFeedSnapshot(now)
ok('snapshot non-null on engineless host', !!snap1)
if (!snap1) { console.log('FATAL: no snapshot'); process.exit(1) }

// 2. ring caps
ok(`netHistory cap ≤ ${NET_RING_CAP}`, snap1.netHistory.length <= NET_RING_CAP && snap1.netHistory.length > 80, `got ${snap1.netHistory.length}`)
ok(`logLines cap ≤ ${LOG_RING_CAP}`, snap1.logLines.length <= LOG_RING_CAP && snap1.logLines.length > 100, `got ${snap1.logLines.length}`)

// 3. determinism — same now, same output
const snap1b = netFeedSnapshot(now)
ok('deterministic (same now ⇒ same ring)', JSON.stringify(snap1) === JSON.stringify(snap1b))

// 4. advancing window — a later snapshot's ring is newer
const snap2 = netFeedSnapshot(now + 10_000)
const lastT1 = snap1.netHistory[snap1.netHistory.length - 1].t
const lastT2 = snap2.netHistory[snap2.netHistory.length - 1].t
ok('window advances with now', lastT2 > lastT1, `${new Date(lastT1).toISOString()} → ${new Date(lastT2).toISOString()}`)
// overlapping ticks identical (deterministic walk)
const byT1 = new Map(snap1.netHistory.map((n) => [n.t, n]))
const overlapSame = snap2.netHistory.filter((n) => byT1.has(n.t)).every((n) => JSON.stringify(n) === JSON.stringify(byT1.get(n.t)))
ok('overlapping ticks identical across snapshots', overlapSame, `${snap2.netHistory.filter((n) => byT1.has(n.t)).length} shared ticks`)

// 5. bps/pps identity (v164 contract) on every tick
const AVG_BYTES = 900
const identityOk = snap1.netHistory.every((n) => Math.abs(n.pps - Math.round(((n.inMbps + n.outMbps) * 1e6 / 8) / AVG_BYTES)) <= 1)
ok('pps/bps identity (900-byte avg packet)', identityOk)

// 6. anomaly windows appear across a longer horizon
let anomalies = 0
for (let m = 0; m < 30; m++) {
  const s = netFeedSnapshot(now + m * 60_000)
  if (s?.netHistory.some((n) => n.anomaly)) anomalies++
}
ok('anomaly windows light up periodically', anomalies >= 5, `${anomalies}/30 minutes had an anomaly window`)

// 7. format compatibility — port network-view's parsers
const parseFlow = (line: { t: number; source: string; text: string }) => {
  const m = line.text.match(/(?:src|client)=([\d.]+)(?::(\d+))?[\s\S]*?dst=([\d.]+)(?::(\d+))?/)
  return !!m
}
const parseDns = (line: { t: number; source: string; text: string }) =>
  line.source === 'dns' && !!/qname=([\w.-]+)/.exec(line.text)
const parseIds = (line: { t: number; source: string; text: string }) =>
  line.source === 'ids' && !!line.text.match(/\[1:(\d+):(\d+)\]\s+(.*?)\s+([\d.]+)\s+->\s+([\d.]+)/)

const flows = snap1.logLines.filter(parseFlow)
const dns = snap1.logLines.filter(parseDns)
const ids = snap1.logLines.filter(parseIds)
ok('firewall lines parse as flows', flows.length >= 10, `${flows.length} flows`)
ok('dns lines parse (qname=)', dns.length >= 3, `${dns.length} dns`)
ok('ids lines parse ([1:x:y])', ids.length >= 2, `${ids.length} ids`)

// 8. all six log sources present in a long window
const sources = new Set(snap1.logLines.map((l) => l.source))
ok('all 6 log sources present', ['firewall', 'dns', 'proxy', 'windows', 'edr', 'ids'].every((s) => sources.has(s)), [...sources].join(','))

// 9. values sane (no ratchet: within 8× capacity)
const cap = 1000
const sane = snap1.netHistory.every((n) => n.inMbps + n.outMbps <= cap * 8.05 && n.inMbps > 0 && n.outMbps > 0)
ok('values within physical bounds (≤ 8× 1 Gbps)', sane,
  `max in/out: ${Math.max(...snap1.netHistory.map((n) => n.inMbps))}/${Math.max(...snap1.netHistory.map((n) => n.outMbps))} Mbps`)

// 10. gate off — engine attached ⇒ null
process.env.SOC_ENGINE_URL = 'http://127.0.0.1:3004'
delete process.env.VERCEL
ok('null when engine attached (SOC_ENGINE_URL)', netFeedSnapshot(now) === null)
delete process.env.SOC_ENGINE_URL
process.env.SOC_AUTO_FEED = '0'
process.env.VERCEL = '1'
ok('null when SOC_AUTO_FEED=0', netFeedSnapshot(now) === null)
delete process.env.SOC_AUTO_FEED

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILURES`)
process.exit(fails === 0 ? 0 : 1)
