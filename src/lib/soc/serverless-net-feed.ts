// ============================================================
// v205 — serverless net+log feed (the "network monitor dead" fix).
//
// WHY THIS EXISTS: Network Monitor reads `netHistory` and
// `logLines` from the zustand store — fields written ONLY by the
// engine's WebSocket (`net:tick` / `log:line`). On engineless hosts
// (Vercel sets VERCEL; any host may set SOC_ENGINE_DISABLED=1) the
// socket is never created (see soc-client init →
// probeEngineUnavailable → startSocket never runs), so both fields
// stay `[]` forever and every panel in network-view.tsx sits in its
// empty state — the exact bug class the v204 alert feed fixed for
// alerts, unfixed for network telemetry.
//
// DESIGN — stateless deterministic snapshot (differs from v204's
// serverless-feed.ts on purpose):
//   • v204's feed keeps module-global generation state (lastGenAt,
//     pending queue, rng stream). That is correct for ALERTS because
//     alert identity/ingest order must persist across polls. Network
//     telemetry is a RING BUFFER view — the client only ever renders
//     the newest ~90 ticks / ~120 lines, so the cheapest correct
//     serverless shape is a pure function of TIME:
//       snapshot(now) = deterministic walk over the last N minutes
//     Any isolate (or a cold-booted one) computes the IDENTICAL ring
//     for the same wall-clock window — no per-instance state, no
//     cold-boot backfill step, no drift between Vercel lambdas, and
//     every poll returns a fresh, slightly-advanced window.
//   • The walk itself is v164's traffic-profile.ts math (finally
//     wired into the live path — it was written to replace the
//     engine's unbounded walk but only tests imported it): bps/pps
//     identity, mean reversion, bounded jitter, no ratcheting.
//   • Log lines mirror the ENGINE's formats verbatim (firewall /
//     dns / proxy / windows / edr / ids) because network-view's
//     parsers (parseFlow / parseDns / parseIds) regex-match those
//     exact shapes (`src=…dst=…`, `qname=`, `[1:…:…] … -> …`).
//   • Deterministic per-tick rng: hash(seed, tickIndex) → mulberry32
//     — same window ⇒ same values on every isolate, seeded by
//     SOC_SESSION_SEED (falls back to a constant, NOT Date.now:
//     telemetry must not differ between isolates computing the same
//     window).
//   • Anomaly windows are derived from the intensity lane's attack
//     cadence (time-hash driven), so the "Traffic anomaly in
//     progress" chip lights up periodically the way the engine's
//     ddos stories do (engine: anomalyUntil = now + 60s on story
//     events).
//
// Honesty rules (v204 lineage): the feed activates ONLY where the
// engine cannot exist (same FEED_ENABLED gate). When a real engine
// is attached (SOC_ENGINE_URL) or SOC_AUTO_FEED=0, this module
// returns null and the socket path stays authoritative.
//
// Config:
//   SOC_INTENSITY     tier key (calm|normal|busy|advance|storm)
//   SOC_SESSION_SEED  window-seed base (same as the engine's)
//   SOC_AUTO_FEED=0   hard kill-switch
//   SOC_ENGINE_URL    attaching a real engine disables this feed
//
// Server-only. Pure module — safe to unit-test directly.
// ============================================================

import {
  LAB_TRAFFIC_PROFILE, baselineSample, stepTraffic,
} from '@/lib/soc/traffic-profile'
import {
  EXTERNAL_IPS, INTERNAL_IPS, WORKSTATIONS, USERNAMES, MALICIOUS_DOMAINS,
} from '@/lib/soc/shared/ids'

/** Same enablement condition as serverless-feed.ts — the network feed
 *  exists exactly where the companion engine cannot. Evaluated at CALL
 *  time (not module load) so probes and tests can toggle the gate. */
function feedEnabled(): boolean {
  return ((!!process.env.VERCEL || process.env.SOC_ENGINE_DISABLED === '1') &&
    !process.env.SOC_ENGINE_URL) &&
    process.env.SOC_AUTO_FEED !== '0'
}

/** Telemetry window-seed base. Constant fallback (NOT Date.now) — the
 *  same time window must produce the same values on every isolate. */
const WINDOW_SEED = Number(process.env.SOC_SESSION_SEED) >>> 0 || 0x50c204

// ---- ring caps: mirror the client-side caps exactly (soc-client
// net:tick caps 90, log:line caps 120) so the payload is already
// trimmed to what the view can render ----
export const NET_RING_CAP = 90
export const LOG_RING_CAP = 120

/** Net tick cadence — engine parity (setInterval 1000ms). */
export const NET_TICK_MS = 1000
/** Log line cadence — engine parity (setInterval 1100ms). */
export const LOG_TICK_MS = 1100

/** How much history the snapshot covers (ms). ≥ the ring's render
 *  window so the chart and tables have full depth. */
const NET_WINDOW_MS = NET_TICK_MS * (NET_RING_CAP + 30)
const LOG_WINDOW_MS = LOG_TICK_MS * (LOG_RING_CAP + 30)

/** Anomaly windows: one per ~6 minutes of wall time, lasting 60s —
 *  engine parity (anomalyUntil = now + 60_000 on ddos stories, a
 *  cadence the advance tier reaches every few minutes). */
const ANOMALY_EVERY_MS = 6 * 60_000
const ANOMALY_LEN_MS = 60_000

/** Shared telemetry types — same shapes the engine emits and the
 *  client store declares (soc-client.ts NetTick/LogLine). Declared
 *  here (server side) so the API layer never imports client code. */
export interface NetTickWire { t: number; inMbps: number; outMbps: number; pps: number; conns: number; anomaly: boolean }
export interface LogLineWire { t: number; source: string; level: string; text: string }

export interface NetFeedSnapshot {
  netHistory: NetTickWire[]
  logLines: LogLineWire[]
  /** window metadata for the footer honesty state */
  window: { netTickMs: number; logTickMs: number }
}

// ---------------- deterministic per-tick rng ----------------

/** 32-bit string hash (FNV-1a variant, seeded) — cheap, stable. */
function hash32(a: number, b: number): number {
  let h = (WINDOW_SEED ^ a) >>> 0
  h = Math.imul(h ^ b, 0x01000193) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x2545f491) >>> 0
  h ^= h >>> 13
  return h >>> 0
}

/** Deterministic pseudo-random float in [0,1) for a tick slot. */
function tickRand(kind: number, tickIndex: number, salt: number): number {
  return hash32(kind + tickIndex * 2654435761, salt) / 4294967296
}

/** Deterministic integer in [min,max] for a tick slot. */
function tickRR(kind: number, tickIndex: number, salt: number, min: number, max: number): number {
  if (max <= min) return min
  return min + Math.floor(tickRand(kind, tickIndex, salt) * (max - min + 1))
}

/** Deterministic pick from a readonly array for a tick slot. */
function tickPick<T>(kind: number, tickIndex: number, salt: number, arr: readonly T[]): T {
  return arr[tickRR(kind, tickIndex, salt, 0, arr.length - 1)]
}

/** Deterministic hex string for a tick slot. */
function tickHex(kind: number, tickIndex: number, salt: number, len: number): string {
  let s = ''
  for (let i = 0; i < len; i++) s += '0123456789abcdef'[tickRR(kind, tickIndex, salt + i, 0, 15)]
  return s
}

// ---------------- anomaly windows (time-derived) ----------------

type AnomalyFlavor = 'ddos-syn' | 'egress-exfil' | 'beacon-pulse'

/** Hash-jittered anomaly window inside each 6-minute bucket, cycling 3
 *  distinct network anomaly behaviors so graphs aren't robotic clocks. */
function anomalyAt(t: number): { active: boolean; flavor: AnomalyFlavor } {
  const bucket = Math.floor(t / ANOMALY_EVERY_MS)
  const startOffset = tickRR(3, bucket, 7, 30_000, ANOMALY_EVERY_MS - ANOMALY_LEN_MS - 15_000)
  const phase = t - bucket * ANOMALY_EVERY_MS
  const active = phase >= startOffset && phase < startOffset + ANOMALY_LEN_MS
  const flavor: AnomalyFlavor = (['ddos-syn', 'egress-exfil', 'beacon-pulse'] as const)[((bucket % 3) + 3) % 3]
  return { active, flavor }
}

// ---------------- log lines (engine formats, deterministic) ----------------

const LOG_SOURCES = ['firewall', 'dns', 'proxy', 'windows', 'edr', 'ids'] as const
const CORP_DNS = [
  'cdn.jsdelivr.net', 'fonts.gstatic.com', 'api.github.com', 's3.amazonaws.com',
  'update.microsoft.com', 'login.microsoftonline.com', 'graph.microsoft.com',
  'ocsp.digicert.com', 'ntp.ubuntu.com', 'api.datadoghq.com', 'slack.com',
  'okta.corp.example', 'confluence.corp.example', 'git.corp.example', 'artifacts.corp.example',
] as const
const EDR_PROCS = [
  'chrome.exe', 'msedge.exe', 'Code.exe', 'outlook.exe', 'OneDrive.exe',
  'node.exe', 'python3', 'git.exe', 'svchost.exe', 'conhost.exe', 'Teams.exe',
] as const

/** Deterministic log line for a tick slot — preserves the ENGINE's exact
 *  parser shapes (`src=…dst=…`, `qname=`, `[1:…:…] … -> …`) with realistic
 *  corporate baseline ratios (97% benign DNS, varied egress/east-west). */
function logLineAt(tickIndex: number, t: number): LogLineWire {
  const src = tickPick(2, tickIndex, 21, LOG_SOURCES)
  const ts = new Date(t).toISOString().replace('T', ' ').substring(11, 19)
  const anom = anomalyAt(t)
  let text = ''
  let level = 'info'
  switch (src) {
    case 'firewall': {
      const mode = tickRR(2, tickIndex, 22, 1, 10)
      if (mode <= 4 || (anom.active && anom.flavor === 'ddos-syn' && mode <= 7)) {
        text = `${ts} fw-edge-${tickRR(2, tickIndex, 220, 1, 2)} DENY src=${tickPick(2, tickIndex, 23, EXTERNAL_IPS)}:${tickRR(2, tickIndex, 24, 40000, 65000)} dst=${tickPick(2, tickIndex, 25, INTERNAL_IPS)}:${tickPick(2, tickIndex, 26, [22, 23, 445, 3389, 5900, 8443])} proto=tcp rule=${tickPick(2, tickIndex, 260, ['BLOCK-INBOUND-SCAN', 'BLOCK-INBOUND-BAD-GEO', 'DENY-EDGE-ADMIN'])} count=${anom.active && anom.flavor === 'ddos-syn' ? tickRR(2, tickIndex, 27, 45, 220) : tickRR(2, tickIndex, 27, 1, 30)}`
      } else if (mode <= 8) {
        const port = tickPick(2, tickIndex, 261, [443, 53, 123, 587])
        const proto = port === 443 ? tickPick(2, tickIndex, 262, ['tcp', 'udp']) : port === 587 ? 'tcp' : 'udp'
        text = `${ts} fw-edge-${tickRR(2, tickIndex, 220, 1, 2)} ALLOW src=${tickPick(2, tickIndex, 25, INTERNAL_IPS)}:${tickRR(2, tickIndex, 24, 40000, 65000)} dst=${tickPick(2, tickIndex, 23, EXTERNAL_IPS)}:${port} proto=${proto} rule=ALLOW-CORP-EGRESS count=${tickRR(2, tickIndex, 27, 1, 12)}`
      } else {
        const act = tickRR(2, tickIndex, 263, 1, 4) === 1 ? 'DENY' : 'ALLOW'
        text = `${ts} fw-core-1 ${act} src=${tickPick(2, tickIndex, 25, INTERNAL_IPS)}:${tickRR(2, tickIndex, 24, 49152, 65000)} dst=${tickPick(2, tickIndex, 250, INTERNAL_IPS)}:${tickPick(2, tickIndex, 264, [445, 5985, 3389, 22, 5432, 6379])} proto=tcp rule=EAST-WEST-SEG count=${tickRR(2, tickIndex, 27, 1, 8)}`
      }
      break
    }
    case 'dns': {
      const suspiciousPct = anom.active && anom.flavor !== 'ddos-syn' ? 18 : 3
      const suspicious = tickRR(2, tickIndex, 280, 1, 100) <= suspiciousPct
      const qname = suspicious ? tickPick(2, tickIndex, 28, MALICIOUS_DOMAINS) : tickPick(2, tickIndex, 28, CORP_DNS)
      const qtype = suspicious ? tickPick(2, tickIndex, 29, ['A', 'TXT', 'AAAA']) : tickPick(2, tickIndex, 29, ['A', 'AAAA', 'HTTPS', 'SRV', 'PTR', 'TXT'])
      const rcode = suspicious ? tickPick(2, tickIndex, 290, ['NOERROR', 'NXDOMAIN']) : (tickRR(2, tickIndex, 291, 1, 100) <= 6 ? 'NXDOMAIN' : 'NOERROR')
      if (suspicious) level = 'warn'
      text = `${ts} resolver qname=${qname} qtype=${qtype} rcode=${rcode} client=${tickPick(2, tickIndex, 30, INTERNAL_IPS)}`
      break
    }
    case 'proxy': {
      const cat = anom.active && anom.flavor === 'egress-exfil' && tickRR(2, tickIndex, 330, 1, 10) <= 3
        ? tickPick(2, tickIndex, 331, ['newly-registered-domain', 'cloud-storage'])
        : tickPick(2, tickIndex, 332, ['productive', 'cdn', 'software-update', 'ai-assistant', 'cloud-storage'])
      const action = cat === 'newly-registered-domain' ? 'DENY' : 'ALLOW'
      const status = action === 'DENY' ? 403 : tickPick(2, tickIndex, 333, [200, 200, 204, 302, 429])
      const risk = cat === 'newly-registered-domain' ? 'high' : cat === 'ai-assistant' || cat === 'cloud-storage' ? 'medium' : 'low'
      const method = tickPick(2, tickIndex, 334, ['GET', 'GET', 'POST', 'PUT', 'CONNECT'])
      const host = cat === 'newly-registered-domain'
        ? tickPick(2, tickIndex, 33, MALICIOUS_DOMAINS)
        : tickPick(2, tickIndex, 33, ['teams.microsoft.com', 'slack.com', 'figma.com', 'confluence.corp.example', 'jenkins.corp.example', 'api.github.com', 'chatgpt.com'])
      const bytes = anom.active && anom.flavor === 'egress-exfil' && method === 'POST'
        ? tickRR(2, tickIndex, 35, 8_000_000, 65_000_000)
        : tickRR(2, tickIndex, 35, 1200, 950000)
      if (risk === 'high') level = 'warn'
      text = `${ts} proxy ${action} method=${method} status=${status} user=${tickPick(2, tickIndex, 31, USERNAMES)} host=${tickPick(2, tickIndex, 32, WORKSTATIONS)} url=https://${host}/${tickHex(2, tickIndex, 34, 4)} cat=${cat} risk=${risk} bytes=${bytes}`
      break
    }
    case 'windows': {
      const variants = [
        `${ts} 4624 An account logged on: ${tickPick(2, tickIndex, 36, USERNAMES)} logon=${tickPick(2, tickIndex, 360, ['Interactive', 'Network', 'RemoteInteractive', 'Unlock'])} src=${tickPick(2, tickIndex, 37, INTERNAL_IPS)} proc=winlogon.exe`,
        `${ts} 4634 Logoff: ${tickPick(2, tickIndex, 38, USERNAMES)}`,
        `${ts} 4688 New process: C:\\Windows\\System32\\${tickPick(2, tickIndex, 380, ['svchost.exe -k netsvcs', 'conhost.exe 0xffffffff', 'taskhostw.exe', 'backgroundTaskHost.exe'])} by ${tickPick(2, tickIndex, 381, ['SYSTEM', tickPick(2, tickIndex, 382, USERNAMES)])}`,
        `${ts} 4776 Computer attempted to validate credentials ${tickPick(2, tickIndex, 39, USERNAMES)} NTLM`,
        `${ts} 4769 Kerberos service ticket requested: ${tickPick(2, tickIndex, 390, USERNAMES)} enc=${tickPick(2, tickIndex, 391, ['0x12', '0x17'])}`,
      ]
      text = tickPick(2, tickIndex, 40, variants)
      break
    }
    case 'edr': {
      const proc = tickPick(2, tickIndex, 410, EDR_PROCS)
      const isAudit = tickRR(2, tickIndex, 411, 1, 20) === 1
      const action = isAudit ? 'audit' : 'allow'
      const sig = isAudit ? 'ScriptPolicyCheck' : 'BehavioralIdle'
      text = `${ts} edr host=${tickPick(2, tickIndex, 41, WORKSTATIONS)} sig=${sig} risk=${isAudit ? 'medium' : 'low'} hash=${tickHex(2, tickIndex, 42, 32)} proc=${proc} action=${action} score=${isAudit ? tickRR(2, tickIndex, 43, 30, 58) : tickRR(2, tickIndex, 43, 1, 24)}`
      break
    }
    case 'ids':
      text = `${ts} ids [1:${tickRR(2, tickIndex, 44, 2000000, 2300000)}:${tickRR(2, tickIndex, 45, 1, 9)}] ET INFO ${tickPick(2, tickIndex, 46, ['TLS SNI observed', 'JA3 hash observed', 'User-Agent observed', 'QUIC initial packet'])} ${tickPick(2, tickIndex, 47, EXTERNAL_IPS)} -> ${tickPick(2, tickIndex, 48, INTERNAL_IPS)}`
      level = 'info'
      break
  }
  return { t, source: src, level, text }
}

// ---------------- the snapshot ----------------

/** The walk is ANCHORED to the absolute tick grid: tick i's sample is
 *  always "baseline advanced WALK_ANCHOR deterministic steps keyed to
 *  i" — a pure function of the tick index, never of when the caller
 *  asked. */
const WALK_ANCHOR = 240

/** Pure: the net sample + conns for absolute tick index i. */
function netTickAt(i: number): NetTickWire {
  const t = i * NET_TICK_MS
  const anom = anomalyAt(t)
  const anomaly = anom.active
  const profile = anomaly
    ? {
        ...LAB_TRAFFIC_PROFILE,
        attackMultiplier: anom.flavor === 'ddos-syn' ? 6 : anom.flavor === 'egress-exfil' ? 3 : 2,
      }
    : LAB_TRAFFIC_PROFILE
  let cur = baselineSample(LAB_TRAFFIC_PROFILE)
  let conns = anomaly && anom.flavor === 'ddos-syn' ? 3600 : anomaly && anom.flavor === 'egress-exfil' ? 2150 : 1800
  for (let k = 0; k < WALK_ANCHOR; k++) {
    const driftIn = anomaly && anom.flavor === 'egress-exfil' ? tickRR(1, i, 100 + k, -40, 40) : tickRR(1, i, 100 + k, -80, 80)
    const driftOut = anomaly && anom.flavor === 'egress-exfil' ? tickRR(1, i, 200 + k, 20, 140) : tickRR(1, i, 200 + k, -60, 60)
    cur = stepTraffic(cur, profile, anomaly, { in: driftIn, out: driftOut })
    const cap = anomaly && anom.flavor === 'ddos-syn' ? 6200 : 2600
    const floor = anomaly && anom.flavor === 'ddos-syn' ? 2400 : 900
    conns = Math.max(floor, Math.min(cap, Math.round(conns + tickRR(1, i, 300 + k, -140, 140))))
  }
  return { t, inMbps: cur.inMbps, outMbps: cur.outMbps, pps: cur.pps, conns, anomaly }
}

/** Deterministic telemetry snapshot for `now` — the ring the client
 *  would have accumulated had the engine been streaming for the
 *  last ~90 ticks / ~120 lines. Pure: same now ⇒ same output.
 *
 *  v211 MEMOIZED per tick grid: the walk is ~90 anchored ticks × 240
 *  steps (~150k hash ops) and it used to run on EVERY caller — the
 *  2.5 s SSE tick, the ~10 s state poll and the 3 s net heartbeat
 *  all re-walked the identical window inside the same tick. The
 *  snapshot is a pure function of the tick indices, so a per-isolate
 *  memo on (firstTick:lastTick:firstLog:lastLog) is bit-identical to
 *  recomputing — and cuts the hottest hidden CPU cost on the platform
 *  to one walk per ~3 s window. */
let snapCache: { key: string; snap: NetFeedSnapshot } | null = null

export function netFeedSnapshot(now = Date.now()): NetFeedSnapshot | null {
  if (!feedEnabled()) return null
  try {
    const firstTick = Math.floor((now - NET_WINDOW_MS) / NET_TICK_MS)
    const lastTick = Math.floor(now / NET_TICK_MS)
    const firstLog = Math.floor((now - LOG_WINDOW_MS) / LOG_TICK_MS)
    const lastLog = Math.floor(now / LOG_TICK_MS)
    const key = `${firstTick}:${lastTick}:${firstLog}:${lastLog}`
    if (snapCache?.key === key) return snapCache.snap

    // ---- net walk (anchored — see netTickAt) ----
    const netHistory: NetTickWire[] = []
    for (let i = firstTick; i <= lastTick; i++) netHistory.push(netTickAt(i))
    // trim to the render cap (newest kept)
    if (netHistory.length > NET_RING_CAP) netHistory.splice(0, netHistory.length - NET_RING_CAP)

    // ---- log lines ----
    const logLines: LogLineWire[] = []
    for (let i = firstLog; i <= lastLog; i++) {
      logLines.push(logLineAt(i, i * LOG_TICK_MS))
    }
    if (logLines.length > LOG_RING_CAP) logLines.splice(0, logLines.length - LOG_RING_CAP)

    const snap: NetFeedSnapshot = { netHistory, logLines, window: { netTickMs: NET_TICK_MS, logTickMs: LOG_TICK_MS } }
    snapCache = { key, snap }
    return snap
  } catch (e) {
    // best-effort: a broken snapshot must never break /api/soc/state
    console.warn('[net-feed] snapshot failed (suppressed):', e)
    return null
  }
}

/** Footer honesty: same contract as feedStatus() — false when the
 *  network feed is off (engine path is authoritative). */
export function netFeedActive(): boolean {
  return feedEnabled()
}
