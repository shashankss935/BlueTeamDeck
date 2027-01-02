// ============================================================
// SOC Simulator — Detection & Telemetry Engine (mini-service)
// Port 3004. Streams to the browser via socket.io and pushes
// generated alerts into the Next.js platform ingest API.
// ============================================================
import { createServer } from 'http'
import { readFileSync, writeFileSync, renameSync, existsSync } from 'fs'
import { Server } from 'socket.io'
import {
  rr, pick, hex, makeAlertId, mulberry32, setSeed,
  telRR, telPick, telHex,
  EXTERNAL_IPS, INTERNAL_IPS, WORKSTATIONS, USERNAMES,
  MALICIOUS_DOMAINS, type EngineAlert, type ChainContext, type GradingRecord, type Difficulty,
  toPublicAlert, toGradingRecord, visibilityPolicy, stripGuideMaterial,
} from '../../src/lib/soc/shared/ids'
import {
  ALERT_TEMPLATES, CHAINS, weightedTemplate, buildAlert, templateByKey, TEMPLATE_BY_KEY,
} from '../../src/lib/soc/shared/templates'
import {
  emptyMemory, rememberEncounter, pickReturningAdversary, memoryNote,
  type AdversaryMemory,
} from '../../src/lib/soc/shared/adversary-memory'
import {
  recordInterruption, duePlans, consumePlan, planNote,
  readExtension, writeExtension, type CampaignPlan,
} from '../../src/lib/soc/shared/campaign-plan'
import {
  INTENSITIES, DEFAULT_INTENSITY, resolveIntensityKey, resolveLaneTier,
  advanceChainPick, ADVANCE_RETURN_CHANCE, allNoiseTemplates,
  decideNextAlert, pickNoiseTemplate, companyClock, resolveRhythm, withRhythm, REPEAT_EVERY_MS,
  type IntensitySpec, type BurstFamily,
} from '../../src/lib/soc/shared/intensity'
import { LAB_TRAFFIC_PROFILE, baselineSample, stepTraffic } from '../../src/lib/soc/traffic-profile'
// v215 BATCH 1 (A2/A3): the SAME shared sampler/estate modules as the
// serverless feed — engine parity for seat-based queues.
import {
  drawSeatTemplate, freshSamplerState, chainEligibleForSeat, seatFilterBurstKeys, resolveSeatMode,
} from '../../src/lib/soc/shared/seats'
import { chainBandOf } from '../../src/lib/soc/shared/templates'
import { ESTATES } from '../../src/lib/soc/shared/estates'
import { verifyEngineTicket, roleAtLeast, INSECURE_DEV_SECRET, type EngineRole } from '../../src/lib/soc/shared/engine-ticket'
import { IngestOutbox } from './outbox'

const PORT = process.env.SOC_ENGINE_PORT ? Number(process.env.SOC_ENGINE_PORT) : 3004
const NEXT_INGEST = process.env.SOC_PLATFORM_URL || 'http://localhost:3000/api/soc/ingest'
// R3: shared secret with the platform ingest route. Set the SAME value in the
// platform's env (SOC_INGEST_TOKEN) to close anonymous alert injection.
const INGEST_TOKEN = process.env.SOC_INGEST_TOKEN

// ------------------------------------------------------------
// v60 P1.2 — security posture. The engine REFUSES to start in an
// open configuration: a production boot needs SOC_INGEST_TOKEN and
// SOC_ENGINE_SECRET; SOC_ALLOW_INSECURE_DEV=1 explicitly re-opens
// local development (loud warning). Handshake tickets carry the
// caller's role; control events are role-gated server-side.
// ------------------------------------------------------------
const INSECURE_DEV = process.env.SOC_ALLOW_INSECURE_DEV === '1'
const ENGINE_SECRET = process.env.SOC_ENGINE_SECRET
if (!INGEST_TOKEN && !INSECURE_DEV) {
  console.error('[engine] REFUSING TO START: SOC_INGEST_TOKEN is not set. The ingest path would inject unauthenticated alerts into the platform. Set SOC_INGEST_TOKEN (same value on the platform), or SOC_ALLOW_INSECURE_DEV=1 for explicit local development.')
  process.exit(1)
}
if (!ENGINE_SECRET && !INSECURE_DEV) {
  console.error('[engine] REFUSING TO START: SOC_ENGINE_SECRET is not set. Socket control events would be unauthenticated. Set SOC_ENGINE_SECRET (same value on the platform), or SOC_ALLOW_INSECURE_DEV=1 for explicit local development.')
  process.exit(1)
}
if (INSECURE_DEV) {
  console.warn('[engine] *** SOC_ALLOW_INSECURE_DEV=1 — ingest and socket auth are OPEN. Local development ONLY; never run this configuration shared or exposed. ***')
}

/** browser origins allowed to open a socket. Absent Origin header (server
 *  probes) passes; present-but-unlisted origins are rejected. */
const ALLOWED_ORIGINS = (process.env.SOC_ALLOWED_ORIGINS
  ?? (INSECURE_DEV ? '*' : 'http://localhost:3000'))
  .split(',').map((s) => s.trim()).filter(Boolean)
function originAllowed(origin: string): boolean {
  if (ALLOWED_ORIGINS.includes('*')) return true
  return ALLOWED_ORIGINS.includes(origin)
}

const httpServer = createServer()
const io = new Server(httpServer, {
  path: '/',
  cors: { origin: ALLOWED_ORIGINS.includes('*') ? true : ALLOWED_ORIGINS, methods: ['GET', 'POST'] },
  pingTimeout: 60000,
  pingInterval: 25000,
})

// v63 core-subset (shipped v84): Prometheus-style /metrics endpoint —
// the v63 expansion shipped structured JSON logging but no scrape
// target. Emits the text exposition format from the SAME counters
// statusPayload() serves, so a scrape can never disagree with the
// sidebar telemetry. GET-only, no secrets, unauthenticated by design
// (same posture as the socket endpoint on a private network; put the
// port behind the proxy/firewall in shared deployments).
//
// Wiring note: socket.io with path:'/' attaches its own request
// listener that answers EVERY url (a plain createServer callback never
// runs — /metrics got "Transport unknown"). The fix: AFTER io attaches,
// swap in a metrics-first listener that defers everything else to the
// listeners socket.io installed. Socket handshake + polling stay intact.
let shuttingDown = false
function escapePromLabel(v: string): string {
  return String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')
}
function writeJsonAtomic(file: string, data: unknown): void {
  const tmp = `${file}.tmp`
  writeFileSync(tmp, JSON.stringify(data))
  renameSync(tmp, file)
}

{
  const stored = httpServer.listeners('request').slice()
  httpServer.removeAllListeners('request')
  httpServer.on('request', (req, res) => {
    const url = (req.url ?? '').split('?')[0]
    if (req.method === 'GET' && (url === '/health' || url === '/health/' || url === '/healthz')) {
      try {
        const s = statusPayload()
        const body = {
          status: shuttingDown ? 'shutting_down' : 'ok',
          service: 'soc-engine',
          uptimeSec: s.uptimeSec,
          intensity: s.intensity,
          effectiveTier: s.effectiveTier,
          generated: s.generated,
          pendingSteps: s.pendingSteps,
          activeChains: s.activeChains,
          resumedPlans: s.resumedPlans,
          clients: s.clients,
          sessions: s.sessions,
          delivery: s.delivery,
        }
        res.writeHead(shuttingDown ? 503 : 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify(body))
      } catch (err) {
        console.error('[engine] /health error (suppressed):', err)
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ status: 'error', service: 'soc-engine' }))
      }
      return
    }
    if (req.method === 'GET' && (url === '/metrics' || url === '/metrics/')) {
      try {
        const s = statusPayload()
        const lines: string[] = [
          '# HELP soc_engine_generated_total Alerts generated since boot.',
          '# TYPE soc_engine_generated_total counter',
          `soc_engine_generated_total ${s.generated}`,
          '# HELP soc_engine_uptime_seconds Engine uptime in seconds.',
          '# TYPE soc_engine_uptime_seconds gauge',
          `soc_engine_uptime_seconds ${s.uptimeSec}`,
          '# HELP soc_engine_clients_connected Socket clients currently connected.',
          '# TYPE soc_engine_clients_connected gauge',
          `soc_engine_clients_connected ${s.clients}`,
          '# HELP soc_engine_sessions_active Distinct analyst sessions.',
          '# TYPE soc_engine_sessions_active gauge',
          `soc_engine_sessions_active ${s.sessions}`,
          '# HELP soc_engine_pending_chain_steps Scheduled campaign steps awaiting emission.',
          '# TYPE soc_engine_pending_chain_steps gauge',
          `soc_engine_pending_chain_steps ${s.pendingSteps}`,
          '# HELP soc_engine_active_chains Campaigns with active metadata tracked in memory.',
          '# TYPE soc_engine_active_chains gauge',
          `soc_engine_active_chains ${s.activeChains}`,
          '# HELP soc_engine_resumed_plans_pending Durable multi-day campaign plans waiting to resume.',
          '# TYPE soc_engine_resumed_plans_pending gauge',
          `soc_engine_resumed_plans_pending ${s.resumedPlans}`,
          '# HELP soc_engine_alerts_by_lane Alerts generated per queue lane.',
          '# TYPE soc_engine_alerts_by_lane counter',
          ...Object.entries(s.queueMix).map(([lane, n]) => `soc_engine_alerts_by_lane{lane="${escapePromLabel(lane)}"} ${n}`),
          '# HELP soc_engine_alerts_by_severity Alerts generated per severity.',
          '# TYPE soc_engine_alerts_by_severity counter',
          ...Object.entries(s.severityCounts).map(([sev, n]) => `soc_engine_alerts_by_severity{severity="${escapePromLabel(sev)}"} ${n}`),
          '# HELP soc_engine_tier_fit Alerts suitable per analyst tier.',
          '# TYPE soc_engine_tier_fit counter',
          ...Object.entries(s.levelMix).map(([tier, n]) => `soc_engine_tier_fit{tier="${escapePromLabel(tier)}"} ${n}`),
          '# HELP soc_engine_intensity_tier Effective intensity tier (calm=0..storm=4).',
          '# TYPE soc_engine_intensity_tier gauge',
          `soc_engine_intensity_tier ${['calm', 'normal', 'busy', 'advance', 'storm'].indexOf(s.effectiveTier.key)}`,
          '# HELP soc_engine_outbox_pending Durable ingest outbox records pending delivery.',
          '# TYPE soc_engine_outbox_pending gauge',
          `soc_engine_outbox_pending ${s.delivery.pending}`,
          '# HELP soc_engine_outbox_dead Dead-lettered ingest records.',
          '# TYPE soc_engine_outbox_dead gauge',
          `soc_engine_outbox_dead ${s.delivery.deadLettered}`,
          '# HELP soc_engine_outbox_dropped_total Oldest pending records shed after maxPending cap.',
          '# TYPE soc_engine_outbox_dropped_total counter',
          `soc_engine_outbox_dropped_total ${s.delivery.dropped}`,
          '# HELP soc_engine_outbox_oldest_age_seconds Age in seconds of the oldest pending outbox record.',
          '# TYPE soc_engine_outbox_oldest_age_seconds gauge',
          `soc_engine_outbox_oldest_age_seconds ${(s.delivery.oldestPendingAgeMs / 1000).toFixed(2)}`,
          '# HELP soc_engine_outbox_delivered_total Ingest records delivered.',
          '# TYPE soc_engine_outbox_delivered_total counter',
          `soc_engine_outbox_delivered_total ${s.delivery.delivered}`,
        ]
        res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(lines.join('\n') + '\n')
      } catch (err) {
        console.error('[engine] /metrics error (suppressed):', err)
        res.writeHead(500, { 'Content-Type': 'text/plain' })
        res.end('# metrics render failed\n')
      }
      return
    }
    for (const l of stored) l.call(httpServer, req, res)
  })
}

// ------------------------------------------------------------
// v60 P1.2 — handshake gate: origin allowlist + role ticket.
// Analysts are the default role (minimal identity, see report);
// admin/instructor require a ticket the platform issued after an
// env-token check. In insecure dev, anonymous = analyst.
// ------------------------------------------------------------
let insecureWarned = false
io.use((socket, next) => {
  const origin = (socket.handshake.headers.origin as string | undefined) ?? ''
  if (origin && !originAllowed(origin)) {
    return next(new Error(`origin not allowed: ${origin}`))
  }
  const auth = (socket.handshake.auth ?? {}) as { ticket?: string; token?: string; sessionId?: string; guideMode?: string }
  // Guide-OFF gate (quality-fix Pass 1): remember the client's guide
  // mode per socket so alert:new can strip guide/why/actions for
  // solo/certification/off connections instead of broadcasting the
  // training-policy payload to everyone.
  socket.data.guideMode = typeof auth.guideMode === 'string' ? auth.guideMode : undefined
  // v67: insecure-dev tickets verify against the SAME fallback secret the
  // platform's engine-ticket route signs with (INSECURE_DEV_SECRET in
  // shared/engine-ticket.ts). The engine used to verify against '' here,
  // so every platform-issued ticket failed verification locally and the
  // role-gated control events (intensity, containment, force-return)
  // silently degraded to anonymous analyst.
  const payload = verifyEngineTicket(auth.ticket ?? auth.token, ENGINE_SECRET ?? (INSECURE_DEV ? INSECURE_DEV_SECRET : ''))
  if (payload) {
    socket.data.role = payload.role
    socket.data.sessionId = payload.sid ?? auth.sessionId
    return next()
  }
  if (INSECURE_DEV) {
    if (!insecureWarned) {
      insecureWarned = true
      console.warn('[engine] accepting UNAUTHENTICATED socket connections as analyst (SOC_ALLOW_INSECURE_DEV=1)')
    }
    socket.data.role = 'analyst'
    socket.data.sessionId = auth.sessionId
    return next()
  }
  return next(new Error('unauthorized: missing or invalid engine ticket (POST /api/soc/engine-ticket)'))
})

// ------------------------------------------------------------
// v58 — intensity: shared 5-tier ladder (calm/normal/busy/advance/
// storm) with ADVANCE as the default, persisted next to this file
// so the choice survives restarts ("from now" means from now).
// Resolution order: env SOC_ENGINE_INTENSITY → intensity.json →
// default advance. The file only stores the key; unknown keys or a
// corrupt file degrade to the default, never to a crash.
// ------------------------------------------------------------
// ------------------------------------------------------------
// v60 P1.9 — state directory. All runtime state files (intensity.json,
// memory.json, pending.jsonl, dead.jsonl) default to sitting next to
// this source file, but SOC_ENGINE_STATE_DIR moves them elsewhere —
// the Docker image points it at a named volume so tier choice,
// adversary memory and outbox delivery state survive rebuilds.
// ------------------------------------------------------------
const STATE_DIR = process.env.SOC_ENGINE_STATE_DIR
  ?? new URL('./', import.meta.url).pathname

const INTENSITY_FILE = `${STATE_DIR.replace(/\/$/, '')}/intensity.json`
function loadIntensity(): IntensitySpec {
  const fromEnv = process.env.SOC_ENGINE_INTENSITY
  if (fromEnv && resolveIntensityKey(fromEnv) !== fromEnv.trim().toLowerCase()) {
    console.warn(`[engine] SOC_ENGINE_INTENSITY="${fromEnv}" is not a tier (calm|normal|busy|advance|storm) — ignoring`)
  }
  if (fromEnv && resolveIntensityKey(fromEnv) === fromEnv.trim().toLowerCase()) {
    return INTENSITIES[fromEnv.trim().toLowerCase()]
  }
  try {
    if (existsSync(INTENSITY_FILE)) {
      const key = resolveIntensityKey(JSON.parse(readFileSync(INTENSITY_FILE, 'utf8'))?.key)
      console.log(`[engine] restored intensity=${key} (persisted)`)
      return INTENSITIES[key]
    }
  } catch { /* corrupt file — fall through to default */ }
  return INTENSITIES[DEFAULT_INTENSITY]
}

// ------------------------------------------------------------
// v200 — boot-time self-check. A bad build or a drifted templates
// module would otherwise surface hours later as an engine that
// generates nothing (or generates garbage). One pass at startup:
// the template index is total over the catalogue, every CHAINS step
// template resolves, and every intensity tier exists. Degrade loudly
// with a full list — never a runtime crash (the guarded emitters skip
// unresolvable steps either way).
// ------------------------------------------------------------
function bootSelfCheck(): void {
  const problems: string[] = []
  const catalogueSize = ALERT_TEMPLATES.length
  if (TEMPLATE_BY_KEY.size !== catalogueSize) {
    problems.push(`template index incomplete: ${TEMPLATE_BY_KEY.size}/${catalogueSize} keys`)
  }
  for (const chain of CHAINS) {
    for (const step of chain.steps) {
      if (!TEMPLATE_BY_KEY.has(step.template)) problems.push(`chain "${chain.key}" step template "${step.template}" missing from the catalogue`)
    }
  }
  for (const key of Object.keys(INTENSITIES)) {
    if (!INTENSITIES[key as keyof typeof INTENSITIES]) problems.push(`intensity tier "${key}" resolves to nothing`)
  }
  if (problems.length) {
    console.error(`[engine] BOOT SELF-CHECK FAILED (${problems.length}):\n  - ${problems.join('\n  - ')}\n[engine] continuing — guarded emitters will skip unresolvable steps, but fix the source.`)
  } else {
    console.log(`[engine] boot self-check ok: ${catalogueSize} templates, ${CHAINS.length} chains, ${Object.keys(INTENSITIES).length} tiers`)
  }
}

bootSelfCheck()
let intensity: IntensitySpec = loadIntensity()
let generated = 0
const startedAt = Date.now()
const logBuffer: Array<{ t: number; source: string; level: string; text: string }> = []

// ------------------------------------------------------------
// v60 P1.3 — seeded session. One seed drives BOTH randomness
// layers: the explicit decision rng (decideNextAlert & picks) and
// the content stream (setSeed → rr/pick/hex/rand). Same seed +
// same synthetic clock reproduces the same run (replays, tests).
// SOC_SESSION_SEED pins the seed; otherwise crypto-random.
// ------------------------------------------------------------
const SESSION_SEED = process.env.SOC_SESSION_SEED
  ? (Number(process.env.SOC_SESSION_SEED) >>> 0 || 1)
  : new Uint32Array(crypto.getRandomValues(new Uint32Array(1)))[0] || 1
setSeed(SESSION_SEED)
const sessionRng = mulberry32(SESSION_SEED)

// v215: seat + estate lane (env-configured; the engine is a local component)
const SEAT_LANE = resolveSeatMode(process.env.SOC_SEAT)
const ESTATE_LANE_RAW = (process.env.SOC_ESTATE ?? 'all_rotating').trim().toLowerCase()
const ESTATE_LANE = ['bfsi', 'bigtech', 'startup', 'scaleup', 'mnc', 'legacy_ot', 'all_rotating'].includes(ESTATE_LANE_RAW)
  ? (ESTATE_LANE_RAW as 'bfsi' | 'bigtech' | 'startup' | 'scaleup' | 'mnc' | 'legacy_ot' | 'all_rotating')
  : 'all_rotating'
const seatSampler = freshSamplerState()
// estate-pooled ctx helper (mirrors the feed's ctxFor)
function estateCtx(): ChainContext | undefined {
  if (ESTATE_LANE === 'all_rotating') return undefined
  const p = ESTATES[ESTATE_LANE]
  return {
    extIP: pick(EXTERNAL_IPS), intIP: pick(INTERNAL_IPS),
    host: pick(p.hosts as unknown as string[]), user: sessionRng.next() < 0.2 ? pick(p.serviceAccounts) : pick(p.users),
    domain: pick(MALICIOUS_DOMAINS), estate: ESTATE_LANE,
  }
}

// v60 P1.3 (revised): anti-repeat window — the last K single-alert template
// keys. Passed into weightedTemplate()/pickNoiseTemplate() so recent picks
// are down-weighted and learners meet the whole catalogue. Part of engine
// state, derived only from the seeded draws -> replays stay identical.
const RECENT_K = 15
const recentKeys: string[] = []
function rememberKey(key: string): void {
  recentKeys.push(key)
  if (recentKeys.length > RECENT_K) recentKeys.shift()
}

// v60 P1.4 (revised spec) — flat tempo by default. The business-day
// rhythm is OPT-IN via SOC_ACTIVITY_RHYTHM=on (off by default, unknown
// values degrade to off). No COMPANY_TZ: when the rhythm is on it
// follows the host clock; off means factor 1.0, tier intervals apply
// as written, and noise draws from the whole FP/benign slice.
const RHYTHM = resolveRhythm(process.env.SOC_ACTIVITY_RHYTHM)

// ------------------------------------------------------------
// v60 P1.1 — the public / grading split. The socket feed carries
// ONLY toPublicAlert() output (allowlist): grading keys never travel
// to a browser, and the investigation-difficulty dial withholds
// guidance / response / timeline / chain linkage from the live feed
// for non-training policies. The full alert + its GradingRecord go
// to the platform over the authenticated ingest path.
// ------------------------------------------------------------
const DIFFICULTY: Difficulty = (['training', 'standard', 'realistic', 'interview'] as const)
  .includes(process.env.SOC_DIFFICULTY as Difficulty)
  ? (process.env.SOC_DIFFICULTY as Difficulty)
  : 'training'
const POLICY = visibilityPolicy(DIFFICULTY)
let alertOrdinal = 0

// ------------------------------------------------------------
// v52 campaign memory — the adversary remembers.
// Every staged chain records its infrastructure (extIP + domain);
// with chance RETURN_CHANCE the next campaign is a RETURNING
// adversary reusing recorded infrastructure (escalating story,
// analyst-visible annotation, cross-day link-analysis clusters).
// Memory persists in memory.json next to this file (survives
// restarts — the campaign spans days, not process lifetimes).
// ------------------------------------------------------------
const MEMORY_FILE = `${STATE_DIR.replace(/\/$/, '')}/memory.json`
const RETURN_CHANCE = 0.3
const RETURN_MIN_AGE_MS = 8 * 60_000 // the actor went quiet before returning
let memory: AdversaryMemory = emptyMemory()
try {
  if (existsSync(MEMORY_FILE)) memory = JSON.parse(readFileSync(MEMORY_FILE, 'utf8')) as AdversaryMemory
} catch { memory = emptyMemory() }
// v64-D: the durable campaign plans ride in the SAME file (plans key)
let plans: CampaignPlan[] = readExtension(memory as never).plans
function saveMemory() {
  try { writeJsonAtomic(MEMORY_FILE, writeExtension(memory, { plans })) } catch { /* transient */ }
}
let forceReturnNext = false

// ------------------------------------------------------------
// Network telemetry state (smoothed random walk)
// ------------------------------------------------------------
let netSample = baselineSample(LAB_TRAFFIC_PROFILE)
let netConns = 1840
let anomalyUntil = 0

function netTick() {
  // telemetry draws use telRR/telPick (Math.random, NEVER the seeded stream)
  // — see the determinism note in shared/ids.ts
  const now = Date.now()
  const anomaly = now < anomalyUntil
  const profile = anomaly
    ? { ...LAB_TRAFFIC_PROFILE, attackMultiplier: 5 }
    : LAB_TRAFFIC_PROFILE
  netSample = stepTraffic(netSample, profile, anomaly, { in: telRR(-80, 80), out: telRR(-60, 60) })
  const targetConns = anomaly ? 3400 : 1840
  netConns = Math.max(900, Math.min(6500, Math.round(netConns + (targetConns - netConns) * 0.15 + telRR(-120, 120))))
  io.emit('net:tick', {
    t: now,
    inMbps: netSample.inMbps,
    outMbps: netSample.outMbps,
    pps: netSample.pps,
    conns: netConns,
    anomaly,
  })
}

// ------------------------------------------------------------
// Log stream lines (firewall / dns / proxy / windows / edr / ids)
// ------------------------------------------------------------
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

function makeLogLine(): { t: number; source: string; level: string; text: string } {
  // telemetry draws use telRR/telPick/telHex (Math.random, NEVER the
  // seeded stream) — ambient noise is not part of the replayable scenario
  const src = telPick(LOG_SOURCES)
  const t = Date.now()
  const ts = new Date(t).toISOString().replace('T', ' ').substring(11, 19)
  const anomaly = t < anomalyUntil
  let text = ''
  let level = 'info'
  switch (src) {
    case 'firewall': {
      const mode = telRR(1, 10)
      if (mode <= 4) {
        text = `${ts} fw-edge-${telRR(1, 2)} DENY src=${telPick(EXTERNAL_IPS)}:${telRR(40000, 65000)} dst=${telPick(INTERNAL_IPS)}:${telPick([22, 23, 445, 3389, 5900, 8443])} proto=tcp rule=${telPick(['BLOCK-INBOUND-SCAN', 'BLOCK-INBOUND-BAD-GEO', 'DENY-EDGE-ADMIN'])} count=${telRR(1, 30)}`
      } else if (mode <= 8) {
        const port = telPick([443, 53, 123, 587])
        const proto = port === 443 ? telPick(['tcp', 'udp']) : port === 587 ? 'tcp' : 'udp'
        text = `${ts} fw-edge-${telRR(1, 2)} ALLOW src=${telPick(INTERNAL_IPS)}:${telRR(40000, 65000)} dst=${telPick(EXTERNAL_IPS)}:${port} proto=${proto} rule=ALLOW-CORP-EGRESS count=${telRR(1, 12)}`
      } else {
        text = `${ts} fw-core-1 ${telRR(1, 4) === 1 ? 'DENY' : 'ALLOW'} src=${telPick(INTERNAL_IPS)}:${telRR(49152, 65000)} dst=${telPick(INTERNAL_IPS)}:${telPick([445, 5985, 3389, 22, 5432, 6379])} proto=tcp rule=EAST-WEST-SEG count=${telRR(1, 8)}`
      }
      break
    }
    case 'dns': {
      const suspicious = anomaly ? telRR(1, 100) <= 18 : telRR(1, 100) <= 3
      const qname = suspicious ? telPick(MALICIOUS_DOMAINS) : telPick(CORP_DNS)
      const qtype = suspicious ? telPick(['A', 'TXT', 'AAAA']) : telPick(['A', 'AAAA', 'HTTPS', 'SRV', 'PTR', 'TXT'])
      const rcode = suspicious ? telPick(['NOERROR', 'NXDOMAIN']) : (telRR(1, 100) <= 6 ? 'NXDOMAIN' : 'NOERROR')
      if (suspicious) level = 'warn'
      text = `${ts} resolver qname=${qname} qtype=${qtype} rcode=${rcode} client=${telPick(INTERNAL_IPS)}`
      break
    }
    case 'proxy': {
      const cat = anomaly && telRR(1, 10) <= 2 ? telPick(['newly-registered-domain', 'cloud-storage']) : telPick(['productive', 'cdn', 'software-update', 'ai-assistant', 'cloud-storage'])
      const action = cat === 'newly-registered-domain' ? 'DENY' : 'ALLOW'
      const status = action === 'DENY' ? 403 : telPick([200, 200, 204, 302, 429])
      const risk = cat === 'newly-registered-domain' ? 'high' : cat === 'ai-assistant' || cat === 'cloud-storage' ? 'medium' : 'low'
      const method = telPick(['GET', 'GET', 'POST', 'PUT', 'CONNECT'])
      const host = cat === 'newly-registered-domain' ? telPick(MALICIOUS_DOMAINS) : telPick(['teams.microsoft.com', 'slack.com', 'figma.com', 'confluence.corp.example', 'jenkins.corp.example', 'api.github.com', 'chatgpt.com'])
      if (risk === 'high') level = 'warn'
      text = `${ts} proxy ${action} method=${method} status=${status} user=${telPick(USERNAMES)} host=${telPick(WORKSTATIONS)} url=https://${host}/${telHex(4)} cat=${cat} risk=${risk} bytes=${telRR(1200, 950000)}`
      break
    }
    case 'windows': {
      text = telPick([
        `${ts} 4624 An account logged on: ${telPick(USERNAMES)} logon=${telPick(['Interactive', 'Network', 'RemoteInteractive', 'Unlock'])} src=${telPick(INTERNAL_IPS)} proc=winlogon.exe`,
        `${ts} 4634 Logoff: ${telPick(USERNAMES)}`,
        `${ts} 4688 New process: C:\\Windows\\System32\\${telPick(['svchost.exe -k netsvcs', 'conhost.exe 0xffffffff', 'taskhostw.exe', 'backgroundTaskHost.exe'])} by ${telPick(['SYSTEM', telPick(USERNAMES)])}`,
        `${ts} 4776 Computer attempted to validate credentials ${telPick(USERNAMES)} NTLM`,
        `${ts} 4769 Kerberos service ticket requested: ${telPick(USERNAMES)} enc=${telPick(['0x12', '0x17'])}`,
      ])
      break
    }
    case 'edr': {
      const proc = telPick(EDR_PROCS)
      const action = telRR(1, 20) === 1 ? 'audit' : 'allow'
      const sig = action === 'audit' ? 'ScriptPolicyCheck' : 'BehavioralIdle'
      text = `${ts} edr host=${telPick(WORKSTATIONS)} sig=${sig} risk=${action === 'audit' ? 'medium' : 'low'} hash=${telHex(32)} proc=${proc} action=${action} score=${action === 'audit' ? telRR(30, 58) : telRR(1, 24)}`
      break
    }
    case 'ids':
      text = `${ts} ids [1:${telRR(2000000, 2300000)}:${telRR(1, 9)}] ET INFO ${telPick(['TLS SNI observed', 'JA3 hash observed', 'User-Agent observed', 'QUIC initial packet'])} ${telPick(EXTERNAL_IPS)} -> ${telPick(INTERNAL_IPS)}`
      level = 'info'
      break
  }
  return { t, source: src, level, text }
}

function logTick() {
  const line = makeLogLine()
  logBuffer.push(line)
  if (logBuffer.length > 100) logBuffer.shift()
  io.emit('log:line', line)
}

// ------------------------------------------------------------
// Alert generation (single + chains)
// ------------------------------------------------------------
async function pushToPlatform(alert: EngineAlert, grading: GradingRecord) {
  // v60 P1.6: the durable outbox owns delivery (retry + backoff + dead-letter)
  outbox.enqueue(alert, grading)
}

// ------------------------------------------------------------
// v60 P1.6 — durable ingest outbox. The platform push is no longer
// fire-and-forget: every alert is appended to pending.jsonl first,
// retried with exponential backoff + jitter, dead-lettered after 8
// attempts, and delivery health ships in engine:status. The live
// socket feed never waits on delivery.
// ------------------------------------------------------------
const outbox = new IngestOutbox({
  url: NEXT_INGEST,
  token: INGEST_TOKEN,
  dir: STATE_DIR,
})

/** meta describing which pipeline lane produced this alert */
interface EmitMeta {
  eventKind: NonNullable<EngineAlert['eventKind']>
  burstId?: string
  duplicateOf?: string
}

function emitAlert(alert: EngineAlert, meta: EmitMeta) {
  generated += 1
  alertOrdinal += 1
  // v60 P1.1: stamp the non-grading pipeline telemetry, build the grading
  // record, then emit the PUBLIC projection to browsers
  alert.eventKind = meta.eventKind
  if (meta.burstId) alert.burstId = meta.burstId
  if (meta.duplicateOf) alert.duplicateOf = meta.duplicateOf
  const grading = toGradingRecord(alert, { seed: SESSION_SEED, ordinal: alertOrdinal, eventKind: meta.eventKind })
  const publicAlert = toPublicAlert(alert, POLICY)
  // v59 queue-mix telemetry: count what the queue is made of (computed on
  // the FULL alert — the browser's copy carries no grading material)
  if (alert.chainId) mix.campaign += 1
  else if (alert.groundTruth === 'True Positive') mix.attack += 1
  else mix.noise += 1
  // v60 P1.8: per-lane counters + severity distribution
  const lane = meta.eventKind === 'attack-single' ? 'attackSingle' : meta.eventKind
  if (lane && lane in queueMix) queueMix[lane as keyof typeof queueMix] += 1
  severityCounts[alert.severity] = (severityCounts[alert.severity] ?? 0) + 1
  // v73d: per-level counters (v58/v59 spirit — the tiered queue should be
  // observable). Levels are the alert's L1/L2/L3 fit from level-fit.ts.
  for (const lv of alert.levels ?? []) {
    if (lv === 'L1' || lv === 'L2' || lv === 'L3') levelMix[lv] += 1
  }
  // Per-socket emit: Guide-OFF connections get zero guide material.
  // Fail-closed: an unrecognised/absent mode on a non-training policy
  // is already stripped by POLICY; solo/off/cert always strip.
  for (const [, sock] of io.sockets.sockets) {
    const gm = String(sock.data.guideMode ?? '').toLowerCase()
    const guideOff = ['solo', 'off', 'guide-off', 'global-off', 'certification', 'cert', 'exam', 'review'].includes(gm)
    sock.emit('alert:new', guideOff ? stripGuideMaterial({ ...(publicAlert as unknown as Record<string, unknown>) }) : publicAlert)
  }
  void pushToPlatform(alert, grading)
}

// v59 — what the queue is made of (mirrored into engine:status)
const mix = { noise: 0, attack: 0, campaign: 0 }
// v60 P1.8 — HONEST queue telemetry: the five pipeline lanes (not three)
// plus the severity distribution, so probes and dashboards can assert the
// real queue shape. Legacy `mix` stays for older consumers.
const queueMix = { noise: 0, attackSingle: 0, campaign: 0, burst: 0, duplicate: 0 }
const severityCounts: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 }
// v73d — L1/L2/L3 fit counters (an alert can fit several levels), mirrored
// into engine:status so the tiered triage lanes stay observable.
const levelMix = { L1: 0, L2: 0, L3: 0 }
/** spacing state for the decision model — burst/campaign cooldowns */
let lastCampaignAt = 0
let lastBurstAt = 0

function startChain(opts?: { returning?: ReturnType<typeof pickReturningAdversary> }) {
  // v58 advance: campaigns prefer the longest, most multi-step chains —
  // an advanced adversary runs the full kill chain (rng injected, v60 P1.3)
  // v215 (A2): seat-budgeted chains — an L1 seat never draws L3-only chains
  const eligibleChains = CHAINS.filter((c) => chainEligibleForSeat(chainBandOf(c), SEAT_LANE))
  const chain = effectiveIntensity().key === 'advance'
    ? advanceChainPick(eligibleChains.length ? eligibleChains : CHAINS, sessionRng)
    : pick(eligibleChains.length ? eligibleChains : CHAINS)
  const ret = opts?.returning
  const ctx: ChainContext = {
    // v52: a returning adversary REUSES its recorded infrastructure — every
    // alert in this campaign links to the older one through shared entities
    extIP: ret ? ret.adversary.extIP : pick(EXTERNAL_IPS),
    intIP: pick(INTERNAL_IPS),
    host: pick(WORKSTATIONS),
    user: pick(USERNAMES),
    domain: ret ? ret.adversary.domain : pick(MALICIOUS_DOMAINS),
    ...(ret ? { campaignNote: memoryNote(ret) } : {}),
    // v215 (A3): estate-pooled entities when a concrete estate is pinned
    ...(ESTATE_LANE !== 'all_rotating' && !ret ? (estateCtx() as Partial<ChainContext>) : {}),
  }
  const chainId = ret ? `RETURN-${hex(4).toUpperCase()}` : `CHAIN-${hex(4).toUpperCase()}`
  const label = ret
    ? `${chain.label} — returning adversary (encounter ${ret.encounterNumber})`
    : chain.label
  anomalyUntil = Date.now() + 60_000 // telemetry follows the story
  console.log(`[engine] starting ${ret ? 'RETURNING' : 'fresh'} chain ${chain.key} (${label})`)
  // v52: remember the encounter BEFORE the alerts land — memory spans restarts
  rememberEncounter(memory, {
    extIP: ctx.extIP, domain: ctx.domain,
    chainId, label, mitreIds: chain.steps.map((s) => templateByKey(s.template)?.gen().mitreId ?? '').filter(Boolean),
  })
  saveMemory()
  let delay = 0
  const stepTemplates: string[] = []
  const stepDelays: number[] = []
  for (const step of chain.steps) {
    const stepDelay = step.delaySec[0] === 0 && delay === 0 ? 0 : rr(step.delaySec[0], step.delaySec[1]) * 1000
    delay += stepDelay
    const tmpl = templateByKey(step.template)
    if (!tmpl) continue
    stepTemplates.push(step.template)
    stepDelays.push(delay / 1000)
    // v60 P1.10 determinism: build at SCHEDULING time (draw order follows
    // the seed, not wall-clock timer interleaving — see startBurst note)
    const stepAlert = buildAlert(tmpl, ctx, chainId, label)
    // v62 closed loop: keep the timer handle so a verified containment can
    // CANCEL the pending step (isolate the host / block the C2 IP). Fired
    // steps are history; pending steps are stoppable.
    const handle = setTimeout(() => {
      try { emitAlert(stepAlert, { eventKind: 'campaign' }) }
      catch (err) { console.error('[engine] alert generation failed (suppressed):', err) }
      finally { pendingSteps.delete(handle); pruneChainMeta(chainId) }
    }, delay)
    pendingSteps.set(handle, { chainId, host: ctx.host, extIP: ctx.extIP, firesAt: Date.now() + delay, template: step.template, firesInSec: delay / 1000 })
  }
  // v67 leak fix: only register meta for chains that actually scheduled
  // steps — a fully-unschedulable chain would otherwise sit in
  // activeChainMeta forever with nothing to prune it.
  if (stepTemplates.length) activeChainMeta.set(chainId, { chainKey: chain.key, label, ctx: { extIP: ctx.extIP, intIP: ctx.intIP, host: ctx.host, user: ctx.user, domain: ctx.domain }, stepTemplates, stepDelays })
}

// v62 closed loop — pending campaign steps, stoppable by containment.
const pendingSteps = new Map<ReturnType<typeof setTimeout>, { chainId: string; host: string; extIP: string; firesAt: number; template?: string; firesInSec?: number }>()
// v64-D: chain registry for interruption records (chain meta by id)
const activeChainMeta = new Map<string, { chainKey: string; label: string; ctx: { extIP: string; intIP: string; host: string; user: string; domain: string }; stepTemplates: string[]; stepDelays: number[] }>()
// v67: resumed-chain bookkeeping — which durable plan a resumed chainId
// came from (so an interruption before its first fire drops the
// unconsumed source plan) and which campaign day the resumed run is on
// (so a re-interruption keeps the furthest day, not day 1).
const resumedPlans = new Map<string, { planId: string; day: number }>()

/** v67 leak fix: activeChainMeta grew forever — completed chains were never
 *  pruned. The meta is only needed while the chain has pending steps (or is
 *  being recorded as interrupted); drop it once the last step fired or was
 *  cancelled. */
function pruneChainMeta(chainId: string): void {
  for (const m of pendingSteps.values()) {
    if (m.chainId === chainId) return
  }
  activeChainMeta.delete(chainId)
}

/** v64-D: an interrupted chain's unfired steps become a durable plan. */
function recordCampaignInterruption(chainId: string, reason: string, cancelledSteps: number): void {
  const meta = activeChainMeta.get(chainId)
  if (!meta) return
  // which templates are still pending for this chain (in fire order)?
  const pending = [...pendingSteps.values()].filter((m) => m.chainId === chainId && m.template)
  const steps = (pending.length ? pending : []).map((m) => ({ template: m.template!, delaySec: m.firesInSec ?? 0 }))
  if (!steps.length) { pruneChainMeta(chainId); return }
  const [reasonKind, containedBy] = reason.split(':') as ['containment', string | undefined]
  plans = recordInterruption(plans, {
    id: chainId, chainKey: meta.chainKey, label: meta.label, steps,
    ctx: meta.ctx,
    // v67 day-counter fix: a re-interruption of a resumed (DAY2+) campaign
    // reset the plan's day back to 1, so the next resume replayed "day 2"
    // forever. Carry the resumed day; recordInterruption keeps the max for
    // a re-recorded id.
    day: resumedPlans.get(chainId)?.day,
    interrupted: { at: new Date().toISOString(), reason: reasonKind, containedBy, firedSteps: meta.stepTemplates.length - steps.length, cancelledSteps },
  }, new Date())
  // v67 deferred-consume fix: an interruption before this resumed chain's
  // first step fired leaves the SOURCE plan unconsumed on disk — drop it,
  // the record above is now the plan of record (or the campaign would
  // resume twice from two plans).
  const src = resumedPlans.get(chainId)
  if (src) {
    plans = plans.filter((p) => p.id !== src.planId)
    resumedPlans.delete(chainId)
  }
  saveMemory()
  pruneChainMeta(chainId)
  console.log(`[engine] multi-day: ${steps.length} unfired step(s) of ${chainId} recorded as a durable campaign plan (day 2+ resume)`)
}

/** Instructor/admin applies a containment to the LIVE engine: verified
 *  actions only (the platform emits this after its Phase-3 lifecycle
 *  reached verified). Isolating the campaign host cancels its pending
 *  steps; blocking the C2 IP cancels beacon steps — and 40% of the
 *  time the adversary rolls fresh infrastructure and starts a new
 *  chain, because that is what real actors do. */
function applyContainment(kind: 'isolate-host' | 'block-ip', target: string): { cancelled: number; adversaryAdapted: boolean } {
  let cancelled = 0
  // v67 fix: capture the victims BEFORE deleting their pending steps. The
  // loop below used to delete first, so the later victim lookup over an
  // already-emptied pendingSteps never found the chain and
  // recordCampaignInterruption silently never fired — a contained
  // campaign left NO durable day-2 plan (campaign lost on restart).
  const victims: Array<{ handle: ReturnType<typeof setTimeout>; meta: { chainId: string; host: string; extIP: string } }> = []
  for (const [handle, meta] of [...pendingSteps]) {
    const hit = kind === 'isolate-host' ? meta.host === target : meta.extIP === target
    if (hit) victims.push({ handle, meta })
  }
  for (const v of victims) {
    clearTimeout(v.handle)
    pendingSteps.delete(v.handle)
    cancelled++
  }
  let adversaryAdapted = false
  if (cancelled > 0) {
    // v64-D multi-day: the cancelled remainder becomes a DURABLE plan —
    // the campaign resumes on a later day (next boot) on the same infra
    const interruptedChainId = victims[victims.length - 1]!.meta.chainId
    recordCampaignInterruption(interruptedChainId, `containment:${kind} ${target}`, cancelled)
    adversaryAdapted = sessionRng.next() < 0.4
    if (adversaryAdapted) {
      console.log(`[engine] containment (${kind} ${target}) cancelled ${cancelled} steps — adversary adapting, rolling fresh infrastructure`)
      startChain({ returning: undefined }) // fresh infra: the actor returns with a new chain
    } else {
      console.log(`[engine] containment (${kind} ${target}) cancelled ${cancelled} steps — chain suppressed`)
    }
  }
  return { cancelled, adversaryAdapted }
}

/** v59 — burst family: an alert storm the way real queues produce them
 *  (phishing wave, patch storm, scanner sweep, commodity cluster, mail
 *  storm). Alerts spread over a window; shared-infrastructure families
 *  pin extIP + domain so link-analysis clusters the storm like one
 *  campaign — the analyst sees a wave, not N unrelated alerts. */
const ephemeralTimers = new Set<ReturnType<typeof setTimeout>>()

function startBurst(family: BurstFamily) {
  const count = rr(family.count[0], family.count[1])
  const windowMs = rr(family.windowSec[0], family.windowSec[1]) * 1000
  const burstId = `BURST-${hex(4).toUpperCase()}`
  const shared: { extIP: string; domain: string } | null = family.sharedInfrastructure
    ? { extIP: pick(EXTERNAL_IPS), domain: pick(MALICIOUS_DOMAINS) }
    : null
  console.log(`[engine] burst ${family.key} (${family.label}) — ${count} alerts over ${(windowMs / 1000).toFixed(0)}s`)
  for (let i = 0; i < count; i++) {
    const seatKeys = seatFilterBurstKeys(family.templateKeys, SEAT_LANE)
    const tmplKey = (seatKeys.length ? seatKeys : family.templateKeys)[Math.floor(sessionRng.next() * (seatKeys.length ? seatKeys.length : family.templateKeys.length))]
    const tmpl = templateByKey(tmplKey)
    if (!tmpl) continue
    const at = sessionRng.next() * windowMs
    const ctx = shared
      ? { extIP: shared.extIP, intIP: pick(INTERNAL_IPS), host: pick(WORKSTATIONS), user: pick(USERNAMES), domain: shared.domain }
      : undefined
    const alert = buildAlert(tmpl, ctx)
    const handle = setTimeout(() => {
      ephemeralTimers.delete(handle)
      if (shuttingDown) return
      try {
        emitAlert(alert, { eventKind: 'burst', burstId })
      } catch (err) { console.error('[engine] burst alert generation failed (suppressed):', err) }
    }, at)
    ephemeralTimers.add(handle)
  }
}

/** v59 — near-duplicate refires: the same rule re-triggering on the same
 *  entity minutes later — the most recognizable trait of a real queue. */
function scheduleRefires(alert: EngineAlert, repeats: number) {
  for (let i = 1; i <= repeats; i++) {
    const refireId = `${makeAlertId()}-${hex(3)}`
    const gap = rr(REPEAT_EVERY_MS[0], REPEAT_EVERY_MS[1])
    const handle = setTimeout(() => {
      ephemeralTimers.delete(handle)
      if (shuttingDown) return
      try {
        emitAlert(
          { ...alert, id: refireId, createdAt: new Date().toISOString() },
          { eventKind: 'duplicate', duplicateOf: alert.id },
        )
      } catch (err) { console.error('[engine] refire generation failed (suppressed):', err) }
    }, i * gap)
    ephemeralTimers.add(handle)
  }
}

let alertTimer: ReturnType<typeof setTimeout> | null = null
function scheduleNextAlert() {
  const active = effectiveIntensity() // v60 P1.7: session tier can drive the lane
  const [min, max] = active.alertEvery
  alertTimer = setTimeout(() => {
    // guarded: the loop ALWAYS re-arms — a throw in generation logic must
    // degrade to a skipped alert, never a silent stop of the whole feed
    try {
      const now = Date.now()
      // v60 P1.4 (revised): flat tempo by default. The rhythm (if on)
      // follows the host clock; off means factor 1.0 and whole-slice noise.
      const { hour, weekend } = companyClock(now)
      const decision = decideNextAlert(active, {
        now,
        hour,
        weekend,
        lastCampaignAt, lastBurstAt,
      }, sessionRng, RHYTHM === 'on')
      if (decision.kind === 'campaign') {
        lastCampaignAt = now
        // v52: ~30% of chains are a returning adversary; v58 advance
        // doubles that — a persistent cast of actors, not random noise
        const returnChance = active.key === 'advance' ? ADVANCE_RETURN_CHANCE : RETURN_CHANCE
        const ret = forceReturnNext
          ? (forceReturnNext = false, pickReturningAdversary(memory, now, 5_000))
          : (sessionRng.next() < returnChance ? pickReturningAdversary(memory, now, RETURN_MIN_AGE_MS) : null)
        startChain(ret ? { returning: ret } : undefined)
      } else if (decision.kind === 'burst') {
        lastBurstAt = now
        startBurst(decision.burstFamily!)
      } else if (decision.kind === 'noise-single') {
        // v60 P1.10: rng threaded — without it the pick fell back to
        // Math.random and seeded boots diverged on the first noise alert.
        // v60 P1.3 (revised): the recent-history window down-weights the
        // last K singles so the learner meets the whole catalogue.
        const t = pickNoiseTemplate(decision.prefer, sessionRng, recentKeys)
        rememberKey(t.key)
        const a = buildAlert(t)
        emitAlert(a, { eventKind: 'noise' })
        if (decision.repeats) scheduleRefires(a, decision.repeats)
      } else {
        // v215 (A2): the seat lane draws through the shared sampler directly
        // (avoids wasting RNG/buildAlert work when SEAT_LANE !== 'MIXED').
        let t: ReturnType<typeof weightedTemplate>
        let a: EngineAlert
        if (SEAT_LANE !== 'MIXED') {
          const draw = drawSeatTemplate({
            seat: SEAT_LANE, estateMode: ESTATE_LANE, seed: SESSION_SEED,
            slotIndex: generated, noiseShare: active.noiseShare, noiseTemplates: allNoiseTemplates(),
            state: seatSampler, rng: sessionRng,
          })
          t = draw.template
          a = buildAlert(t, estateCtx())
        } else {
          t = weightedTemplate(sessionRng, recentKeys)
          a = buildAlert(t)
        }
        rememberKey(t.key)
        emitAlert(a, { eventKind: 'attack-single' })
        if (decision.repeats) scheduleRefires(a, decision.repeats)
      }
    } catch (err) {
      console.error('[engine] alert scheduling error (suppressed):', err)
    } finally {
      if (!shuttingDown) scheduleNextAlert()
    }
  }, Math.max(50, Math.round(rr(min, max) / activityFactorNow())))
}

/** current activity factor for the re-arm delay — 1.0 unless the
 *  rhythm is explicitly on (v60 P1.4: flat tempo by default) */
function activityFactorNow(): number {
  const { hour, weekend } = companyClock(Date.now())
  return withRhythm(RHYTHM, effectiveIntensity().activityBias)(hour, weekend)
}

function setIntensity(key: string): boolean {
  const spec = INTENSITIES[key]
  if (!spec) return false
  intensity = spec
  // v58: persist the choice — "advance from now" survives restarts (atomic)
  try { writeJsonAtomic(INTENSITY_FILE, { key: spec.key, at: new Date().toISOString() }) } catch { /* transient */ }
  // v69: an admin global set is the latest write — the lane follows the
  // global tier again (any session tiers stay stored but stop driving)
  laneSessionId = null
  io.emit('engine:status', statusPayload())
  return true
}

// ------------------------------------------------------------
// v60 P1.7 — per-session tier state. Tier selection becomes
// per-session: an authenticated analyst may retune THEIR session.
// v69: the solo rule (sessions.size === 1) never fired in practice —
// every browser tab minted its own sessionStorage id, so the user's
// three open tabs meant "multiple sessions" and the stored tier
// never drove the lane (the sidebar selector looked dead). Now the
// LAST tier write owns the lane: a session retune makes that session
// the driver, an admin global set takes the wheel back, and the
// driver leaving reverts to global. Resolution is shared and
// unit-tested (resolveLaneTier in shared/intensity.ts).
// ------------------------------------------------------------
interface SessionState { tier?: string; sockets: Set<string> }
const sessions = new Map<string, SessionState>()
/** v69: the session whose tier write last drove the lane (null = global) */
let laneSessionId: string | null = null

function sessionTierMap(): Record<string, string | undefined> {
  const map: Record<string, string | undefined> = {}
  for (const [sid, st] of sessions) if (st.tier) map[sid] = st.tier
  return map
}

function effectiveIntensity(): IntensitySpec {
  const lane = resolveLaneTier(intensity.key, laneSessionId, sessionTierMap())
  return INTENSITIES[lane.key]
}

function setSessionTier(sessionId: string, key: string): boolean {
  const spec = INTENSITIES[resolveIntensityKey(key)]
  if (!spec || spec.key !== key) return false
  const st = sessions.get(sessionId)
  if (!st) return false
  st.tier = spec.key
  // v69: this session's write is the latest — it drives the lane
  laneSessionId = sessionId
  io.emit('engine:status', statusPayload())
  return true
}

function statusPayload() {
  const lane = resolveLaneTier(intensity.key, laneSessionId, sessionTierMap())
  return {
    intensity: intensity.key,
    intensityLabel: intensity.label,
    intensities: Object.values(INTENSITIES).map((i) => ({ key: i.key, label: i.label, desc: i.desc })),
    generated,
    // v59: what the queue is made of — noise vs attack singles vs campaigns
    mix: { ...mix },
    // v60 P1.8: the honest five-lane mix + severity distribution
    queueMix: { ...queueMix },
    // v73d: L1/L2/L3 tier fit distribution (how many alerts suit each lane)
    levelMix: { ...levelMix },
    severityCounts: { ...severityCounts },
    // v60: the tier actually driving generation right now (v69: last
    // tier write owns the lane — session or global)
    effectiveTier: { key: lane.key, label: INTENSITIES[lane.key].label, source: lane.source },
    sessions: sessions.size,
    pendingSteps: pendingSteps.size,
    activeChains: activeChainMeta.size,
    resumedPlans: plans.length,
    // v60 P1.6: durable delivery health (pending / dead-lettered / delivered)
    delivery: outbox.health(),
    // v60 P1.10: the difficulty policy shaping the live feed (guidance /
    // response / timeline / chain linkage visibility) — consumers and the
    // V1 leak probe assert against what this says
    difficulty: DIFFICULTY,
    uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
    clients: io.engine.clientsCount,
  }
}

// ------------------------------------------------------------
// Socket wiring
// ------------------------------------------------------------
io.on('connection', (socket) => {
  const role = (socket.data.role ?? 'analyst') as EngineRole
  const sid = (socket.data.sessionId ?? `sock:${socket.id}`) as string
  {
    const st = sessions.get(sid) ?? { sockets: new Set<string>() }
    st.sockets.add(socket.id)
    sessions.set(sid, st)
  }
  console.log(`[engine] client connected (${socket.id}, role=${role}, session=${sid.slice(0, 8)}), total=${io.engine.clientsCount}`)
  socket.emit('log:backlog', logBuffer.slice(-40))
  // v69: broadcast to everyone (includes this socket) so all sidebars
  // stay honest when peers come and go
  io.emit('engine:status', statusPayload())
  // v60 P1.2 — RBAC on control events, enforced here (the client never decides):
  //   global tier change      -> admin only (per-session retune = P1.7, analyst OK)
  //   adversary:force-return  -> instructor/admin AND the dev-tools flag
  //   status:req              -> any authenticated connection
  socket.on('intensity:set', (payload: string | { key?: string; sessionId?: string }) => {
    const key = typeof payload === 'string' ? payload : payload?.key ?? ''
    const wantedSession = typeof payload === 'object' ? payload?.sessionId : undefined
    if (wantedSession) {
      if (wantedSession !== sid && !roleAtLeast(role, 'admin')) {
        socket.emit('engine:error', { code: 'forbidden', message: 'per-session tier: only your own session (analyst) or admin' })
        return
      }
      if (setSessionTier(wantedSession, key)) console.log(`[engine] session ${wantedSession.slice(0, 8)} intensity -> ${key}`)
      else socket.emit('engine:error', { code: 'bad-request', message: `unknown tier "${key}" or session not connected` })
      return
    }
    if (!roleAtLeast(role, 'admin')) {
      socket.emit('engine:error', { code: 'forbidden', message: 'global intensity requires an admin ticket (POST /api/soc/engine-ticket with SOC_ADMIN_TOKEN)' })
      return
    }
    if (setIntensity(key)) console.log(`[engine] intensity -> ${key}`)
    else socket.emit('engine:error', { code: 'bad-request', message: `unknown tier "${key}"` })
  })
  socket.on('status:req', () => socket.emit('engine:status', statusPayload()))
  // Client guide-mode changes apply to subsequent alerts on this socket.
  socket.on('guide:set', (mode: unknown) => {
    if (typeof mode === 'string') socket.data.guideMode = mode
  })
  // v62 closed loop: the platform emits containment:applied when its
  // Phase-3 lifecycle reaches VERIFIED. Instructor/admin ticket required —
  // an analyst must not be able to mute the engine's pending chain steps
  // directly; they earn it through the platform's approval gates.
  socket.on('containment:applied', (payload: { kind?: string; target?: string }) => {
    const kind = payload?.kind
    const target = payload?.target
    if (kind !== 'isolate-host' && kind !== 'block-ip') {
      socket.emit('engine:error', { code: 'bad-request', message: 'containment:applied needs { kind: isolate-host | block-ip, target }' })
      return
    }
    if (!roleAtLeast(role, 'instructor')) {
      socket.emit('engine:error', { code: 'forbidden', message: 'containment:applied requires an instructor/admin ticket (platform emits it after its verification gate)' })
      return
    }
    const result = applyContainment(kind, target ?? '')
    socket.emit('containment:result', result)
  })
  // v52 dev/demo hook: force the next campaign to be a returning adversary
  socket.on('adversary:force-return', () => {
    if (!roleAtLeast(role, 'instructor') || process.env.SOC_ALLOW_DEV_TOOLS !== '1') {
      socket.emit('engine:error', { code: 'forbidden', message: 'adversary:force-return needs an instructor/admin ticket AND SOC_ALLOW_DEV_TOOLS=1' })
      return
    }
    forceReturnNext = true
    socket.emit('engine:status', statusPayload())
    console.log('[engine] next campaign will be a RETURNING adversary')
  })
  socket.on('disconnect', () => {
    const st = sessions.get(sid)
    if (st) {
      st.sockets.delete(socket.id)
      if (!st.sockets.size) sessions.delete(sid) // the session's tier dies with its last socket
    }
    // v69: the driver leaving reverts the lane to the global tier — and
    // every remaining client must hear about it (session counts too)
    if (laneSessionId && !sessions.has(laneSessionId)) laneSessionId = null
    io.emit('engine:status', statusPayload())
    console.log(`[engine] client left, total=${io.engine.clientsCount}`)
  })
})

// ------------------------------------------------------------
// Boot
// ------------------------------------------------------------
// guarded ticks: a one-off throw inside a 1-second loop must degrade to a
// skipped tick, never take down the engine (and with it the live feed)
const guarded = (fn: () => void) => () => {
  try { fn() } catch (err) { console.error('[engine] tick error (suppressed):', err) }
}
netTick()
const netTimer = setInterval(guarded(netTick), 1000)
const logTimer = setInterval(guarded(logTick), 1100)
outbox.start() // v60 P1.6: durable delivery loop
scheduleNextAlert()

// Graceful shutdown: persist unfired campaign steps as durable day-2+ plans,
// clear timers, drain outbox, close Socket.IO and HTTP server cleanly.
function gracefulShutdown(signal: string): void {
  if (shuttingDown) return
  shuttingDown = true
  console.log(`[engine] ${signal} received — shutting down gracefully`)
  clearInterval(netTimer)
  clearInterval(logTimer)
  if (alertTimer) { clearTimeout(alertTimer); alertTimer = null }
  for (const h of ephemeralTimers) clearTimeout(h)
  ephemeralTimers.clear()
  const byChain = new Map<string, number>()
  for (const m of pendingSteps.values()) byChain.set(m.chainId, (byChain.get(m.chainId) ?? 0) + 1)
  for (const [chainId, n] of byChain) recordCampaignInterruption(chainId, 'containment:engine-restart', n)
  for (const h of pendingSteps.keys()) clearTimeout(h)
  pendingSteps.clear()
  saveMemory()
  const forceExit = setTimeout(() => {
    console.warn('[engine] forced exit after shutdown timeout')
    process.exit(0)
  }, 4_000)
  forceExit.unref?.()
  void outbox.drain(2_500).finally(() => {
    io.close(() => {
      httpServer.close(() => process.exit(0))
    })
  })
}
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => gracefulShutdown(sig))
}

// v64-D MULTI-DAY: resume campaigns whose plans came due (>= 1 day since
// interruption, not expired). Day 2+ stages the SAME infra with a day-scale
// gap — the adversary comes back, and the analyst's link analysis connects
// the days through the shared IP/domain.
{
  const due = duePlans(plans, new Date())
  for (const plan of due) {
    const ctx: ChainContext = {
      extIP: plan.ctx.extIP, intIP: plan.ctx.intIP, host: plan.ctx.host,
      user: plan.ctx.user, domain: plan.ctx.domain,
      campaignNote: planNote(plan),
    }
    const chainId = `DAY${plan.day + 1}-${plan.id.replace(/^(CHAIN|RETURN|DAY\d+)-/, '')}`
    const label = `${plan.label} — day ${plan.day + 1} (resumed campaign)`
    console.log(`[engine] multi-day: resuming ${plan.id} as ${chainId} (${label}) — ${plan.steps.length} step(s)`)
    const stepTemplates: string[] = []
    const stepDelays: number[] = []
    for (const step of plan.steps) {
      const d = Math.max(0, step.delaySec * 1000)
      const tmpl = templateByKey(step.template)
      if (!tmpl) continue
      stepTemplates.push(step.template)
      stepDelays.push(step.delaySec)
      const stepAlert = buildAlert(tmpl, ctx, chainId, label)
      const handle = setTimeout(() => {
        try { if (!shuttingDown) emitAlert(stepAlert, { eventKind: 'campaign' }) }
        catch (err) { console.error('[engine] alert generation failed (suppressed):', err) }
        finally { pendingSteps.delete(handle); pruneChainMeta(chainId) }
      }, d)
      pendingSteps.set(handle, { chainId, host: ctx.host, extIP: ctx.extIP, firesAt: Date.now() + d, template: step.template, firesInSec: step.delaySec })
    }
    if (stepTemplates.length) {
      activeChainMeta.set(chainId, { chainKey: plan.chainKey, label, ctx: plan.ctx, stepTemplates, stepDelays })
      resumedPlans.set(chainId, { planId: plan.id, day: plan.day + 1 })
    }
    plans = consumePlan(plans, plan.id)
  }
  if (due.length) saveMemory()
}

// v202 security: bind the loopback ONLY. The engine used to bind all
// interfaces (default host) — in the cloud stage that would expose the
// socket + /metrics on the container's external address. The web app is
// its only legitimate client, via the same-origin /engine/ proxy.
// SOC_ENGINE_BIND can override (a multi-box dev topology), default 127.0.0.1.
const BIND_HOST = process.env.SOC_ENGINE_BIND ?? '127.0.0.1'
httpServer.listen(PORT, BIND_HOST, () => {
  console.log(`[engine] SOC detection engine listening on ${BIND_HOST}:${PORT}`)
  console.log(`[engine] intensity=${intensity.key} pushing alerts to ${NEXT_INGEST}`)
})
