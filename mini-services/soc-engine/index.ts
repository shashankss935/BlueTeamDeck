// ============================================================
// SOC Simulator — Detection & Telemetry Engine (mini-service)
// Port 3004. Streams to the browser via socket.io and pushes
// generated alerts into the Next.js platform ingest API.
// ============================================================
import { createServer } from 'http'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { Server } from 'socket.io'
import {
  rr, pick, hex, makeAlertId, mulberry32, setSeed, EXTERNAL_IPS, INTERNAL_IPS, WORKSTATIONS, USERNAMES,
  MALICIOUS_DOMAINS, type EngineAlert, type ChainContext, type GradingRecord, type Difficulty,
  toPublicAlert, toGradingRecord, visibilityPolicy,
} from '../../src/lib/soc/shared/ids'
import {
  ALERT_TEMPLATES, CHAINS, weightedTemplate, buildAlert,
} from '../../src/lib/soc/shared/templates'
import {
  emptyMemory, rememberEncounter, pickReturningAdversary, memoryNote,
  type AdversaryMemory,
} from '../../src/lib/soc/shared/adversary-memory'
import {
  INTENSITIES, DEFAULT_INTENSITY, resolveIntensityKey,
  advanceChainPick, ADVANCE_RETURN_CHANCE,
  decideNextAlert, pickNoiseTemplate, activityFactor, companyClock, REPEAT_EVERY_MS,
  type IntensitySpec, type BurstFamily,
} from '../../src/lib/soc/shared/intensity'

const PORT = 3004
const NEXT_INGEST = 'http://localhost:3000/api/soc/ingest'
// R3: shared secret with the platform ingest route. Set the SAME value in the
// platform's env (SOC_INGEST_TOKEN) to close anonymous alert injection.
const INGEST_TOKEN = process.env.SOC_INGEST_TOKEN

const httpServer = createServer()
const io = new Server(httpServer, {
  path: '/',
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout: 60000,
  pingInterval: 25000,
})

// ------------------------------------------------------------
// v58 — intensity: shared 5-tier ladder (calm/normal/busy/advance/
// storm) with ADVANCE as the default, persisted next to this file
// so the choice survives restarts ("from now" means from now).
// Resolution order: env SOC_ENGINE_INTENSITY → intensity.json →
// default advance. The file only stores the key; unknown keys or a
// corrupt file degrade to the default, never to a crash.
// ------------------------------------------------------------
const INTENSITY_FILE = new URL('./intensity.json', import.meta.url).pathname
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

// v60 P1.4 — the business-day rhythm follows the COMPANY's clock
const COMPANY_TZ = process.env.COMPANY_TZ || undefined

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
const MEMORY_FILE = new URL('./memory.json', import.meta.url).pathname
const RETURN_CHANCE = 0.3
const RETURN_MIN_AGE_MS = 8 * 60_000 // the actor went quiet before returning
let memory: AdversaryMemory = emptyMemory()
try {
  if (existsSync(MEMORY_FILE)) memory = JSON.parse(readFileSync(MEMORY_FILE, 'utf8')) as AdversaryMemory
} catch { memory = emptyMemory() }
function saveMemory() {
  try { writeFileSync(MEMORY_FILE, JSON.stringify(memory)) } catch { /* transient */ }
}
let forceReturnNext = false

// ------------------------------------------------------------
// Network telemetry state (smoothed random walk)
// ------------------------------------------------------------
let netIn = 420
let netOut = 210
let netConns = 1840
let anomalyUntil = 0

function netTick() {
  const now = Date.now()
  const hourWave = Math.sin(now / 60000) * 60
  netIn = Math.max(120, netIn + rr(-45, 45) + hourWave * 0.05)
  netOut = Math.max(80, netOut + rr(-30, 30))
  netConns = Math.max(900, netConns + rr(-140, 140))
  const anomaly = now < anomalyUntil
  if (anomaly) { netIn += rr(180, 420); netOut += rr(60, 160) }
  io.emit('net:tick', {
    t: now,
    inMbps: Math.round(netIn),
    outMbps: Math.round(netOut),
    pps: Math.round((netIn + netOut) * 1024 / 8),
    conns: netConns,
    anomaly,
  })
}

// ------------------------------------------------------------
// Log stream lines (firewall / dns / proxy / windows / edr / ids)
// ------------------------------------------------------------
const LOG_SOURCES = ['firewall', 'dns', 'proxy', 'windows', 'edr', 'ids'] as const

function makeLogLine(): { t: number; source: string; level: string; text: string } {
  const src = pick(LOG_SOURCES)
  const t = Date.now()
  const ts = new Date(t).toISOString().replace('T', ' ').substring(11, 19)
  let text = ''
  let level = 'info'
  switch (src) {
    case 'firewall':
      text = `${ts} fw-edge-${rr(1, 2)} DENY src=${pick(EXTERNAL_IPS)}:${rr(40000, 65000)} dst=${pick(INTERNAL_IPS)}:${pick([22, 23, 445, 3389, 5900])} proto=tcp rule=BLOCK-INBOUND-BAD-GEO count=${rr(1, 30)}`
      break
    case 'dns':
      text = `${ts} resolver qname=${pick(['cdn.jsdelivr.net', 'fonts.gstatic.com', 'api.github.com', 's3.amazonaws.com', 'update.microsoft.com', 'ocsp.digicert.com', 'ntp.ubuntu.com', pick(MALICIOUS_DOMAINS)])} qtype=${pick(['A', 'AAAA', 'HTTPS'])} rcode=NOERROR client=${pick(INTERNAL_IPS)}`
      break
    case 'proxy':
      text = `${ts} proxy ALLOW user=${pick(USERNAMES)} host=${pick(WORKSTATIONS)} url=https://${pick(['teams.microsoft.com', 'slack.com', 'figma.com', 'confluence.corp.example', 'jenkins.corp.example', 'cloud.example'])}/${hex(4)} cat=productive risk=low bytes=${rr(2000, 900000)}`
      break
    case 'windows':
      text = pick([
        `${ts} 4624 An account logged on: ${pick(USERNAMES)} logon=Interactive src=${pick(INTERNAL_IPS)} proc=winlogon.exe`,
        `${ts} 4634 Logoff: ${pick(USERNAMES)}`,
        `${ts} 4688 New process: C:\\Windows\\System32\\svchost.exe -k netsvcs by SYSTEM`,
        `${ts} 4776 Computer attempted to validate credentials ${pick(USERNAMES)} NTLM`,
      ])
      break
    case 'edr':
      text = `${ts} edr host=${pick(WORKSTATIONS)} sig= BehavioralIdle low-risk hash=${hex(32)} proc=chrome.exe action=allow score=${rr(1, 29)}`
      break
    case 'ids':
      text = `${ts} ids [1:${rr(2000000, 2300000)}:${rr(1, 9)}] ET INFO ${pick(['TLS SNI observed', 'JA3 hash observed', 'User-Agent observed'])} ${pick(EXTERNAL_IPS)} -> ${pick(INTERNAL_IPS)}`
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
  try {
    await fetch(NEXT_INGEST, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(INGEST_TOKEN ? { 'x-soc-ingest-token': INGEST_TOKEN } : {}),
      },
      // v60 P1.1: the platform receives the FULL alert plus its grading
      // record over the authenticated path — the browser never does
      body: JSON.stringify({ alert, grading }),
      signal: AbortSignal.timeout(4000),
    })
  } catch {
    // Platform restarting / not ready — skip silently, WS clients still get it
  }
}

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
  io.emit('alert:new', publicAlert)
  void pushToPlatform(alert, grading)
}

// v59 — what the queue is made of (mirrored into engine:status)
const mix = { noise: 0, attack: 0, campaign: 0 }
/** spacing state for the decision model — burst/campaign cooldowns */
let lastCampaignAt = 0
let lastBurstAt = 0

function startChain(opts?: { returning?: ReturnType<typeof pickReturningAdversary> }) {
  // v58 advance: campaigns prefer the longest, most multi-step chains —
  // an advanced adversary runs the full kill chain (rng injected, v60 P1.3)
  const chain = intensity.key === 'advance' ? advanceChainPick(CHAINS, sessionRng) : pick(CHAINS)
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
    chainId, label, mitreIds: chain.steps.map((s) => ALERT_TEMPLATES.find((t) => t.key === s.template)?.gen().mitreId ?? '').filter(Boolean),
  })
  saveMemory()
  let delay = 0
  for (const step of chain.steps) {
    const stepDelay = step.delaySec[0] === 0 && delay === 0 ? 0 : rr(step.delaySec[0], step.delaySec[1]) * 1000
    delay += stepDelay
    const tmpl = ALERT_TEMPLATES.find((t) => t.key === step.template)
    if (!tmpl) continue
    setTimeout(() => {
      // guarded: a throwing template gen() must never kill the process —
      // the live feed outlives any single bad alert
      try { emitAlert(buildAlert(tmpl, ctx, chainId, label), { eventKind: 'campaign' }) }
      catch (err) { console.error('[engine] alert generation failed (suppressed):', err) }
    }, delay)
  }
}

/** v59 — burst family: an alert storm the way real queues produce them
 *  (phishing wave, patch storm, scanner sweep, commodity cluster, mail
 *  storm). Alerts spread over a window; shared-infrastructure families
 *  pin extIP + domain so link-analysis clusters the storm like one
 *  campaign — the analyst sees a wave, not N unrelated alerts. */
function startBurst(family: BurstFamily) {
  const count = rr(family.count[0], family.count[1])
  const windowMs = rr(family.windowSec[0], family.windowSec[1]) * 1000
  const burstId = `BURST-${hex(4).toUpperCase()}`
  const shared: { extIP: string; domain: string } | null = family.sharedInfrastructure
    ? { extIP: pick(EXTERNAL_IPS), domain: pick(MALICIOUS_DOMAINS) }
    : null
  console.log(`[engine] burst ${family.key} (${family.label}) — ${count} alerts over ${(windowMs / 1000).toFixed(0)}s`)
  for (let i = 0; i < count; i++) {
    const tmplKey = family.templateKeys[Math.floor(sessionRng.next() * family.templateKeys.length)]
    const tmpl = ALERT_TEMPLATES.find((t) => t.key === tmplKey)
    if (!tmpl) continue
    const at = sessionRng.next() * windowMs
    setTimeout(() => {
      // guarded: the live feed outlives any single bad alert
      try {
        const ctx = shared
          ? { extIP: shared.extIP, intIP: pick(INTERNAL_IPS), host: pick(WORKSTATIONS), user: pick(USERNAMES), domain: shared.domain }
          : undefined
        emitAlert(buildAlert(tmpl, ctx), { eventKind: 'burst', burstId })
      } catch (err) { console.error('[engine] burst alert generation failed (suppressed):', err) }
    }, at)
  }
}

/** v59 — near-duplicate refires: the same rule re-triggering on the same
 *  entity minutes later — the most recognizable trait of a real queue. */
function scheduleRefires(alert: EngineAlert, repeats: number) {
  for (let i = 1; i <= repeats; i++) {
    setTimeout(() => {
      try {
        emitAlert(
          { ...alert, id: `${makeAlertId()}-${hex(3)}`, createdAt: new Date().toISOString() },
          { eventKind: 'duplicate', duplicateOf: alert.id },
        )
      } catch (err) { console.error('[engine] refire generation failed (suppressed):', err) }
    }, i * rr(REPEAT_EVERY_MS[0], REPEAT_EVERY_MS[1]))
  }
}

let alertTimer: ReturnType<typeof setTimeout> | null = null
function scheduleNextAlert() {
  const [min, max] = intensity.alertEvery
  alertTimer = setTimeout(() => {
    // guarded: the loop ALWAYS re-arms — a throw in generation logic must
    // degrade to a skipped alert, never a silent stop of the whole feed
    try {
      const now = Date.now()
      // v60 P1.4: hour/weekend come from the COMPANY clock (COMPANY_TZ), not
      // the host clock — the rhythm follows the company, wherever it sits
      const { hour, weekend } = companyClock(now, COMPANY_TZ)
      const factor = activityFactor(hour, weekend, intensity.activityBias)
      const decision = decideNextAlert(intensity, {
        now,
        hour,
        weekend,
        lastCampaignAt, lastBurstAt,
      }, sessionRng)
      if (decision.kind === 'campaign') {
        lastCampaignAt = now
        // v52: ~30% of chains are a returning adversary; v58 advance
        // doubles that — a persistent cast of actors, not random noise
        const returnChance = intensity.key === 'advance' ? ADVANCE_RETURN_CHANCE : RETURN_CHANCE
        const ret = forceReturnNext
          ? (forceReturnNext = false, pickReturningAdversary(memory, now, 5_000))
          : (sessionRng.next() < returnChance ? pickReturningAdversary(memory, now, RETURN_MIN_AGE_MS) : null)
        startChain(ret ? { returning: ret } : undefined)
      } else if (decision.kind === 'burst') {
        lastBurstAt = now
        startBurst(decision.burstFamily!)
      } else if (decision.kind === 'noise-single') {
        const a = buildAlert(pickNoiseTemplate(decision.prefer))
        emitAlert(a, { eventKind: 'noise' })
        if (decision.repeats) scheduleRefires(a, decision.repeats)
      } else {
        const a = buildAlert(weightedTemplate())
        emitAlert(a, { eventKind: 'attack-single' })
        if (decision.repeats) scheduleRefires(a, decision.repeats)
      }
    } catch (err) {
      console.error('[engine] alert scheduling error (suppressed):', err)
    } finally {
      scheduleNextAlert()
    }
  }, rr(min, max) / activityFactorNow())
}

/** current activity factor for the re-arm delay */
function activityFactorNow(): number {
  const { hour, weekend } = companyClock(Date.now(), COMPANY_TZ)
  return activityFactor(hour, weekend, intensity.activityBias)
}

function setIntensity(key: string): boolean {
  const spec = INTENSITIES[key]
  if (!spec) return false
  intensity = spec
  // v58: persist the choice — "advance from now" survives restarts
  try { writeFileSync(INTENSITY_FILE, JSON.stringify({ key: spec.key, at: new Date().toISOString() })) } catch { /* transient */ }
  io.emit('engine:status', statusPayload())
  return true
}

function statusPayload() {
  return {
    intensity: intensity.key,
    intensityLabel: intensity.label,
    intensities: Object.values(INTENSITIES).map((i) => ({ key: i.key, label: i.label, desc: i.desc })),
    generated,
    // v59: what the queue is made of — noise vs attack singles vs campaigns
    mix: { ...mix },
    uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
    clients: io.engine.clientsCount,
  }
}

// ------------------------------------------------------------
// Socket wiring
// ------------------------------------------------------------
io.on('connection', (socket) => {
  console.log(`[engine] client connected (${socket.id}), total=${io.engine.clientsCount}`)
  socket.emit('engine:status', statusPayload())
  socket.emit('log:backlog', logBuffer.slice(-40))
  socket.on('intensity:set', (key: string) => {
    if (setIntensity(key)) console.log(`[engine] intensity -> ${key}`)
  })
  socket.on('status:req', () => socket.emit('engine:status', statusPayload()))
  // v52 dev/demo hook: force the next campaign to be a returning adversary
  socket.on('adversary:force-return', () => {
    forceReturnNext = true
    socket.emit('engine:status', statusPayload())
    console.log('[engine] next campaign will be a RETURNING adversary')
  })
  socket.on('disconnect', () => {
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
setInterval(guarded(netTick), 1000)
setInterval(guarded(logTick), 1100)
scheduleNextAlert()

httpServer.listen(PORT, () => {
  console.log(`[engine] SOC detection engine listening on :${PORT}`)
  console.log(`[engine] intensity=${intensity.key} pushing alerts to ${NEXT_INGEST}`)
})
