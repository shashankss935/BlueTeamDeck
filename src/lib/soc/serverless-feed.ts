// ============================================================
// v209 — serverless auto feed, DETERMINISTIC ACROSS INSTANCES.
//
// WHY v209: the v204 feed seeded each isolate with Date.now() at boot
// and minted ids from a per-process random counter. On Vercel every
// warm isolate was its own little universe: one poll landed on
// isolate A (74 alerts), the next poll on isolate B (a *different*
// 74), and /api/soc/alert/<id> on isolate C answered 404 for an alert
// the UI was actively showing. The queue visibly swapped between
// polls and alert details failed more often than they opened.
//
// WHAT CHANGED: the queue is now a PURE FUNCTION OF WALL-CLOCK.
//   • one absolute 30 s slot grid; every slot is derived from
//     hash(SESSION_SEED, slot) — the seed comes from the secret env
//     (SOC_SESSION_SEED / SOC_SESSION_SALT), never a public constant,
//     so all isolates agree without the queue being precomputable
//     from this public repo;
//   • alert ids are POSITION-derived (ALR-yymmdd-HHMM-<slot hash>),
//     minted AFTER buildAlert: re-deriving a slot always mints the
//     same id, and ingestAlert()'s by-id dedupe makes the whole
//     replay idempotent — every tick re-derives the window and only
//     NEW slots actually land;
//   • content is deterministic too: the shared module rand stream is
//     pinned per slot via setSeed() before each buildAlert, so every
//     isolate builds byte-identical evidence, entities and grading
//     records for the same slot;
//   • detail/search/intel routes tick the feed before reading the
//     pool, so even a COLD isolate can answer for any alert in the
//     current window (see the v209 route patches).
//
// Honesty rules kept from v203.3/v204: the /engine/ probe still says
// "no companion engine", the socket never starts, and the badge stays
// truthful ("Auto Feed · Live", or "Online-Live" while the SSE stream
// is connected). The engine itself is untouched: on hosts with a real
// engine (SOC_ENGINE_URL) this feed stays disabled, and
// makeAlertId()'s anti-replay design keeps its exact semantics there.
//
// Config:
//   SOC_INTENSITY     tier key (calm|normal|busy|advance|storm; default advance)
//   SOC_SESSION_SEED  secret seed (numeric or string); else derived
//                     from SOC_SESSION_SALT; else random per process
//                     (isolates then disagree — set one of the two)
//   SOC_AUTO_FEED=0   hard kill-switch (queue stays as-seeded)
//   SOC_ENGINE_URL    attaching a real engine disables the auto feed
//
// Server-only. Best-effort: a throw inside a tick degrades to a
// skipped alert, never a broken /api/soc/state response.
// ============================================================

import {
  mulberry32, pick, setSeed, toGradingRecord, hash32,
  EXTERNAL_IPS, INTERNAL_IPS, WORKSTATIONS, USERNAMES, MALICIOUS_DOMAINS,
  type Rng, type EngineAlert, type ChainContext, type GradingRecord,
} from '@/lib/soc/shared/ids'
import { buildAlert, templateByKey, CHAINS, chainBandOf, type AlertTemplate } from '@/lib/soc/shared/templates'
import {
  INTENSITIES, resolveIntensityKey, pickNoiseTemplate, pickBurstFamily,
  REPEAT_EVERY_MS, type IntensitySpec,
} from '@/lib/soc/shared/intensity'
import { ingestAlert } from '@/lib/soc/store'
import { allNoiseTemplates } from '@/lib/soc/shared/intensity'
// v215 BATCH 1: seat + estate lane (A2/A3)
import {
  drawSeatTemplate, freshSamplerState, chainEligibleForSeat, seatFilterBurstKeys,
  resolveSeatMode, type SeatMode,
} from '@/lib/soc/shared/seats'
import { resolveEstateMode, ESTATES, estateForSlot, type EstateMode, type EstateKey } from '@/lib/soc/shared/estates'

/** Same enablement condition as the /engine/ proxy short-circuit —
 *  the feed exists exactly where the companion engine cannot. */
const FEED_ENABLED =
  ((!!process.env.VERCEL || process.env.SOC_ENGINE_DISABLED === '1') &&
    !process.env.SOC_ENGINE_URL) &&
  process.env.SOC_AUTO_FEED !== '0'

/** Quality-fix Pass 1: NO public default seed. The old public
 *  constant made the whole queue (incl. truths) a pure function of
 *  wall-clock slot in a public repo. Resolution: SOC_SESSION_SEED
 *  (numeric used directly, string hashed) → SOC_SESSION_SALT hashed
 *  with a feed-specific label → crypto-random per process (fail-safe:
 *  unpredictable, but isolates disagree until a secret is set). */
export function deriveSessionSeed(env: Record<string, string | undefined>): number | null {
  const raw = env.SOC_SESSION_SEED?.trim()
  if (raw) {
    const n = Number(raw)
    if (Number.isFinite(n) && n !== 0) return n >>> 0
    return hash32(0x51ab3, [...raw].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7))
  }
  const salt = env.SOC_SESSION_SALT?.trim()
  if (salt) {
    const label = `btd-serverless-feed:${salt}`
    return hash32(0x51ab3, [...label].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7))
  }
  return null
}
const SESSION_SEED = (() => {
  const derived = deriveSessionSeed(process.env)
  if (derived !== null) return derived
  const gseed = globalThis as unknown as { __socFeedSeed?: number }
  if (!gseed.__socFeedSeed) {
    const buf = new Uint32Array(1)
    globalThis.crypto?.getRandomValues(buf)
    gseed.__socFeedSeed = (buf[0] || Math.floor(Math.random() * 0xffffffff)) >>> 0 || 1
    console.warn('[auto-feed] SOC_SESSION_SEED/SOC_SESSION_SALT unset — using a random per-process seed; isolates will disagree. Set SOC_SESSION_SALT in Vercel.')
  }
  return gseed.__socFeedSeed
})()

const lane: IntensitySpec = INTENSITIES[resolveIntensityKey(process.env.SOC_INTENSITY)]

/** absolute slot grid: one slot = 30 s of wall-clock */
const SLOT_MS = 30_000
/** the queue always shows this much history */
const WINDOW_MS = 36 * 60_000
/** keep the newest ~90 s "in flight" (they land as the grid advances) */
const TAIL_MS = 90_000
/** narrative pacing per window (close to the v204 backfill mix) */
const P_CAMPAIGN = 0.015 // ~1 campaign start per window
const P_BURST = 0.015    // ~1 burst start per window
const P_REFIRE = 0.03    // restrained near-duplicate refires of recent singles
/** chain/burst cost valve — same serverless budget as v204 */
const BURST_COUNT_CAP = 8
/** refires clone one of the newest N singles in the window */
const REFIRE_POOL = 12

// ---------------- per-instance state (module-global) ----------------
const g = globalThis as unknown as {
  __socAutoFeed?: {
    sinceBoot: string
    /** lastSlot of the last completed derivation (memo key) */
    memoKey: number
    /** alerts in the current derived window */
    generated: number
    mix: { noise: number; attack: number; campaign: number }
    queueMix: { noise: number; attackSingle: number; campaign: number; burst: number; duplicate: number }
    levelMix: { L1: number; L2: number; L3: number }
    severityCounts: Record<string, number>
    ticking: boolean
  }
  __socFeedLane?: { seat: SeatMode; estate: EstateMode }
}

/** v215: the seat/estate lane driving generation. LAST WRITE WINS (the
 * v69 tier precedent): /api/soc/state stores the newest seat/estate
 * request params here; every isolate derives the same window once the
 * same lane reaches it (stateless requests carry the lane explicitly).
 * Defaults: MIXED seat + all_rotating — the v214 behavior. */
export function setFeedLane(seat: string | undefined | null, estate: string | undefined | null): void {
  const nextSeat = resolveSeatMode(seat ?? g.__socFeedLane?.seat)
  const nextEstate = resolveEstateMode(estate ?? g.__socFeedLane?.estate)
  if (g.__socFeedLane?.seat !== nextSeat || g.__socFeedLane?.estate !== nextEstate) {
    g.__socFeedLane = { seat: nextSeat, estate: nextEstate }
    // a lane change = a new queue character: force re-derivation so the
    // very next poll reflects the lane (the memo key guards the grid)
    const st = state()
    st.memoKey = -1
  }
}

export function feedLane(): { seat: SeatMode; estate: EstateMode } {
  return g.__socFeedLane ?? { seat: resolveSeatMode(null), estate: resolveEstateMode(null) }
}

function state() {
  if (!g.__socAutoFeed) {
    g.__socAutoFeed = {
      sinceBoot: new Date().toISOString(),
      memoKey: -1,
      generated: 0,
      mix: { noise: 0, attack: 0, campaign: 0 },
      queueMix: { noise: 0, attackSingle: 0, campaign: 0, burst: 0, duplicate: 0 },
      levelMix: { L1: 0, L2: 0, L3: 0 },
      severityCounts: { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 },
      ticking: false,
    }
  }
  return g.__socAutoFeed
}

/** Served inside FullState so the client can render the green
 *  "Auto Feed · Live" / "Online-Live" badge (v204/v206 semantics).
 *  Null when the feed is disabled — the badge falls back to the
 *  v203.3 states. `generated` now reads as "alerts in the current
 *  derived window" (the window is a pure function of wall-clock,
 *  so every isolate reports the same number). */
export interface ServerlessFeedStatus {
  active: true
  generated: number
  sinceBoot: string
  intensity: string
  /** v215: the ACTIVE seat/estate lane (last write wins) so the client
   * renders the truth, not its own wish */
  seat?: string
  estate?: string
  queueMix?: { noise: number; attackSingle: number; campaign: number; burst: number; duplicate: number }
  levelMix?: { L1: number; L2: number; L3: number }
  severityCounts?: Record<string, number>
}

export function feedStatus(): ServerlessFeedStatus | null {
  if (!FEED_ENABLED) return null
  const st = state()
  const fl = feedLane()
  return {
    active: true,
    generated: st.generated,
    sinceBoot: st.sinceBoot,
    intensity: lane.key,
    seat: fl.seat,
    estate: fl.estate,
    queueMix: { ...st.queueMix },
    levelMix: { ...st.levelMix },
    severityCounts: { ...st.severityCounts },
  }
}

// ---------------- deterministic helpers ----------------

/** draw an integer in [min,max] from an EXPLICIT rng (never the module
 *  stream — decisions stay slot-derived even when content is seeded). */
function rrR(rng: Rng, min: number, max: number): number {
  return Math.floor(rng.next() * (max - min + 1)) + min
}

/** v209 deterministic alert id: ALR-yymmdd-HHMM-<3 hex from
 *  (seed, slot, n)>. Position-derived, content-independent: a slot
 *  re-derivation mints the SAME id, so the ingest dedupe keeps the
 *  first-built content stable. Cannot collide with engine ids — the
 *  engine only runs on hosts where this feed is disabled, and vice
 *  versa; within a day the (HHMM, slot-salt) pair is unique. */
function slotId(slot: number, n: number): string {
  const at = new Date(slot * SLOT_MS)
  const ymd = `${String(at.getUTCFullYear()).slice(2)}${String(at.getUTCMonth() + 1).padStart(2, '0')}${String(at.getUTCDate()).padStart(2, '0')}`
  const hm = `${String(at.getUTCHours()).padStart(2, '0')}${String(at.getUTCMinutes()).padStart(2, '0')}`
  const salt = hash32(SESSION_SEED ^ 0xA5A5A5A5, Math.imul(slot, 131) + n).toString(16).slice(-3).padStart(3, '0')
  return `ALR-${ymd}-${hm}-${salt}`
}

/** deterministic 4-hex tag (chain/burst ids) from (saltSeed, slot). */
function slotTag(saltSeed: number, slot: number): string {
  return hash32(saltSeed, slot).toString(16).slice(-4).padStart(4, '0').toUpperCase()
}

const ISO_TS = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g

/** Shift EVERY ISO timestamp embedded in a built alert (createdAt,
 *  eventTime, evidence log/timeline entries, enrichment stamps …) to
 *  the given time, then override the id with the position-derived one.
 *  All evidence anchors are relative offsets from createdAt, so one
 *  uniform delta keeps the whole story chronologically coherent. */
function stamp<T extends EngineAlert>(a: T, atMs: number, slot: number, n: number): T {
  const iso = new Date(atMs).toISOString()
  const delta = Date.parse(iso) - Date.parse(a.createdAt)
  let out = a
  if (Number.isFinite(delta) && delta !== 0) {
    const walk = (v: unknown): unknown => {
      if (typeof v === 'string') return v.replace(ISO_TS, (m) => new Date(Date.parse(m) + delta).toISOString())
      if (Array.isArray(v)) return v.map(walk)
      if (v && typeof v === 'object') {
        const o: Record<string, unknown> = {}
        for (const [k, x] of Object.entries(v as Record<string, unknown>)) o[k] = walk(x)
        return o
      }
      return v
    }
    out = walk(a) as T
  }
  out.id = slotId(slot, n)
  return out
}

// ---------------- the window derivation (pure) ----------------

interface DerivedItem {
  alert: EngineAlert
  eventKind: NonNullable<EngineAlert['eventKind']>
  burstId?: string
  duplicateOf?: string
  ordinal: number
}

/** Derive the full alert window ending at `lastSlot`. PURE: given the
 *  same wall-clock grid index, every isolate produces the byte-identical
 *  item list (ids, content, grading) — the cross-instance contract. */
function deriveWindow(lastSlot: number): DerivedItem[] {
  const socLane = feedLane()
  const seat = socLane.seat
  const estateMode = socLane.estate
  const firstSlot = lastSlot - Math.floor((WINDOW_MS - TAIL_MS) / SLOT_MS)
  const endAt = (lastSlot + 1) * SLOT_MS
  const items: DerivedItem[] = []
  const singles: Array<{ at: number; alert: EngineAlert }> = []
  // v215: the seat sampler state is reconstructed with the window — the
  // same (seed, seat, estate, grid) replay reproduces the same quota
  // cycle position, recent list and cooldown on every isolate.
  const sampler = freshSamplerState()
  const noiseTemplates = allNoiseTemplates()
  const noiseSet = new Set(noiseTemplates)
  let ord = 0

  /** estate-pooled ChainContext for the slot's concrete estate: hosts,
   * users, service principals and the corp domain come from the estate
   * profile (A3), attacker infrastructure keeps the shared pools. */
  const ctxFor = (estate: EstateKey, rng: Rng): ChainContext => {
    const p = ESTATES[estate]
    const infra = p.attackerInfra[Math.floor(rng.next() * p.attackerInfra.length)]
    return {
      extIP: pick(EXTERNAL_IPS),
      intIP: pick(INTERNAL_IPS),
      host: p.hosts[Math.floor(rng.next() * p.hosts.length)],
      user: rng.next() < 0.2
        ? p.serviceAccounts[Math.floor(rng.next() * p.serviceAccounts.length)]
        : p.users[Math.floor(rng.next() * p.users.length)],
      domain: rng.next() < 0.5 ? MALICIOUS_DOMAINS[Math.floor(rng.next() * MALICIOUS_DOMAINS.length)] : (infra.asn.split(' ')[0].toLowerCase() + '.example'),
      estate,
    }
  }

  for (let slot = firstSlot; slot <= lastSlot; slot++) {
    const rng = mulberry32(hash32(SESSION_SEED ^ 0x9E3779B9, slot))
    // pin the SHARED content stream for this slot: buildAlert/variants/
    // entities/ids draw from it; a later re-derivation replays it exactly.
    setSeed(hash32(SESSION_SEED ^ 0x85EBCA6B, slot))
    const slotAt = slot * SLOT_MS
    const roll = rng.next()
    let n = 0

    const kind: 'campaign' | 'burst' | 'refire' | 'single' =
      roll < P_CAMPAIGN ? 'campaign'
      : roll < P_CAMPAIGN + P_BURST ? 'burst'
      : roll < P_CAMPAIGN + P_BURST + P_REFIRE && singles.length ? 'refire'
      : 'single'

    if (kind === 'campaign') {
      // ---- campaign start: the whole chain is prebuilt at scheduling
      // time (engine parity), spread over the chain's own delay windows.
      // v215 (A2): chains are SEAT-BUDGETED — an L1 seat only ever draws
      // L1-eligible chains; L3 chains live inside the L3 80% budget.
      const eligible = CHAINS.filter((c) => chainEligibleForSeat(chainBandOf(c), seat))
      if (!eligible.length) continue
      const chain = eligible[rrR(rng, 0, eligible.length - 1)]!
      const estate = estateForSlot(estateMode, slot)
      const ctx = ctxFor(estate, rng)
      const chainId = `CHAIN-${slotTag(SESSION_SEED ^ 0x51ED270B, slot)}`
      let delay = 0
      for (const step of chain.steps) {
        const stepDelay = step.delaySec[0] === 0 && delay === 0 ? 0 : rrR(rng, step.delaySec[0], step.delaySec[1]) * 1000
        delay += stepDelay
        const tmpl = templateByKey(step.template)
        if (!tmpl) continue
        const at = slotAt + delay
        if (at > endAt) break // window edge — every isolate clips the same way
        const alert = stamp(buildAlert(tmpl, ctx, chainId, chain.label), at, slot, n++)
        items.push({ alert, eventKind: 'campaign', ordinal: ord++ })
      }
    } else if (kind === 'burst') {
      // ---- burst start: capped family, prebuilt singles in the window.
      // v215 (A2): burst member keys are SEAT-FILTERED (zero L3_DEEP in
      // an L1 seat) and estate-filtered; an emptied family skips.
      const family = pickBurstFamily(rng)
      const estate = estateForSlot(estateMode, slot)
      const keys = seatFilterBurstKeys(family.templateKeys, seat)
        .filter((k) => {
          const t = templateByKey(k)
          return !!t && (!t.estates || t.estates.includes(estate))
        })
      if (!keys.length) continue
      const count = Math.min(rrR(rng, family.count[0], family.count[1]), BURST_COUNT_CAP)
      const windowMs = rrR(rng, family.windowSec[0], family.windowSec[1]) * 1000
      const burstId = `BURST-${slotTag(SESSION_SEED ^ 0x9E3779B9, slot)}`
      const shared = family.sharedInfrastructure
        ? { extIP: pick(EXTERNAL_IPS), domain: pick(MALICIOUS_DOMAINS) }
        : null
      const estateCtx = ctxFor(estate, rng)
      // Draw without replacement first so burst members cover distinct templates before repeating.
      const deck = [...keys]
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1))
        ;[deck[i], deck[j]] = [deck[j]!, deck[i]!]
      }
      for (let i = 0; i < count; i++) {
        const tmplKey = i < deck.length ? deck[i]! : keys[Math.floor(rng.next() * keys.length)]!
        const tmpl = templateByKey(tmplKey)
        if (!tmpl) continue
        const at = Math.min(slotAt + rng.next() * windowMs, endAt)
        const ctx: ChainContext | undefined = shared
          ? { ...estateCtx, extIP: shared.extIP, domain: shared.domain, host: ESTATES[estate].hosts[Math.floor(rng.next() * ESTATES[estate].hosts.length)] }
          : { ...estateCtx, host: ESTATES[estate].hosts[Math.floor(rng.next() * ESTATES[estate].hosts.length)] }
        const alert = stamp(buildAlert(tmpl, ctx), at, slot, n++)
        items.push({ alert, eventKind: 'burst', burstId, ordinal: ord++ })
      }
    } else if (kind === 'refire') {
      // ---- near-duplicate refire: the same rule re-triggering on the
      // same entity shortly after a RECENT single (never stale start-of-window
      // singles, and skipped rather than piled at endAt).
      const recentSingles = singles.slice(-REFIRE_POOL)
      const base = recentSingles[Math.floor(rng.next() * recentSingles.length)]!
      const gap = rrR(rng, REPEAT_EVERY_MS[0], REPEAT_EVERY_MS[1])
      const at = base.at + gap
      if (at <= endAt) {
        const iso = new Date(at).toISOString()
        const alert = { ...base.alert, id: slotId(slot, n++), createdAt: iso, lastUpdated: iso }
        items.push({ alert, eventKind: 'duplicate', duplicateOf: base.alert.id, ordinal: ord++ })
      }
    } else {
      // ---- single: v215 (A2) the SeatRatioSampler draws the band for
      // this unique single (quota cycle pinned to the seed), then the
      // estate-eligible pool with anti-repeat + the hard 15-cooldown.
      const draw = drawSeatTemplate({
        seat,
        estateMode,
        seed: SESSION_SEED,
        slotIndex: slot,
        noiseShare: lane.noiseShare,
        noiseTemplates,
        state: sampler,
        rng,
      })
      const t = draw.template
      const isNoise = noiseSet.has(t)
      const estate = draw.estate
      const at = slotAt + Math.floor(rng.next() * SLOT_MS)
      const alert = stamp(buildAlert(t, ctxFor(estate, rng)), at, slot, n++)
      items.push({ alert, eventKind: isNoise ? 'noise' : 'attack-single', ordinal: ord++ })
      singles.push({ at, alert })
    }
  }
  return items
}

// ---------------- the poll-driven heartbeat ----------------

/** The poll-driven heartbeat — called from /api/soc/state, the SSE
 *  stream ticks, and (v209) the detail/search/intel routes' cold-boot
 *  path. Re-derives the window whenever the slot grid advanced; the
 *  ingest's by-id dedupe makes it a no-op for already-derived slots. */
export function maybeAutoFeedTick(): void {
  if (!FEED_ENABLED) return
  const st = state()
  if (st.ticking) return // one concurrent tick per isolate is plenty
  st.ticking = true
  try {
    const lastSlot = Math.floor((Date.now() - TAIL_MS) / SLOT_MS)
    if (st.memoKey === lastSlot) return // grid unchanged — nothing new
    const items = deriveWindow(lastSlot)
    const mix = { noise: 0, attack: 0, campaign: 0 }
    const queueMix = { noise: 0, attackSingle: 0, campaign: 0, burst: 0, duplicate: 0 }
    const levelMix = { L1: 0, L2: 0, L3: 0 }
    const severityCounts: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 }
    // oldest-first ingest → the store's newest-first order comes out
    // right; already-known ids bounce off ingestAlert's dedupe.
    for (const it of items) {
      try {
        it.alert.eventKind = it.eventKind
        if (it.burstId) it.alert.burstId = it.burstId
        if (it.duplicateOf) it.alert.duplicateOf = it.duplicateOf
        // grading record travels with the alert — same payload the
        // engine posts to /api/soc/ingest, minus the HTTP hop
        const grading: GradingRecord = toGradingRecord(it.alert, {
          seed: SESSION_SEED, ordinal: it.ordinal, eventKind: it.eventKind,
        })
        ingestAlert(it.alert, grading)
        if (it.alert.chainId) mix.campaign += 1
        else if (it.alert.groundTruth === 'True Positive') mix.attack += 1
        else mix.noise += 1
        const laneKey = it.eventKind === 'attack-single' ? 'attackSingle' : it.eventKind
        if (laneKey in queueMix) queueMix[laneKey as keyof typeof queueMix] += 1
        for (const lv of it.alert.levels ?? []) {
          if (lv === 'L1' || lv === 'L2' || lv === 'L3') levelMix[lv] += 1
        }
        severityCounts[it.alert.severity] = (severityCounts[it.alert.severity] ?? 0) + 1
      } catch { /* one bad alert never breaks the feed */ }
    }
    st.mix = mix
    st.queueMix = queueMix
    st.levelMix = levelMix
    st.severityCounts = severityCounts
    st.memoKey = lastSlot
    st.generated = items.length
  } catch (e) {
    // guarded: a broken tick degrades to "this poll generated nothing"
    console.warn('[auto-feed] tick failed (suppressed):', e)
  } finally {
    st.ticking = false
  }
}
