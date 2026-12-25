// ============================================================
// v59 — company-realistic queue model (the engine upgrade).
//
// v58 added the advance TIER; v59 upgrades the GENERATION MODEL
// itself so the queue looks like a company SOC environment:
//   • noise-dominated singles — most rules firing are FPs and
//     benign true positives (VPN/MFA quirks, scanners, patch
//     storms, stale intel, marketing mail), with attacks hiding
//     inside — not an attack firehose (the v58-and-earlier model
//     was 85% attack weight by template);
//   • burst families — alert storms the way real queues produce
//     them (mass phishing wave, patch-Tuesday change storm,
//     scanner sweep, commodity-malware cluster, bulk mail);
//   • near-duplicate refires — the same rule re-triggering on
//     the same entity within minutes (the most recognizable
//     trait of a real queue);
//   • business-day rhythm — tempo follows office hours and
//     weekends; at night the noise that remains is automation
//     (batch jobs, backups), not users.
//
// The tier ladder from v58 is kept (calm → normal → busy →
// advance → storm, advance still the default) but every tier now
// carries queue-model parameters instead of a single chainChance.
// Extracted from the engine service so all of it is testable.
// ============================================================
import { ALERT_TEMPLATES, weightedTemplate, type AlertTemplate } from './templates'
import type { Rng } from './ids'

export interface IntensitySpec {
  key: string
  label: string
  desc: string
  /** ms between generated single alerts, [min, max] (before the activity factor) */
  alertEvery: [number, number]
  /** share of SINGLE alerts that are noise / FP / benign — the company-queue signature */
  noiseShare: number
  /** chance a generation tick starts an attack campaign (multi-step chain) */
  campaignChance: number
  /** chance a generation tick starts a burst family (alert storm) */
  burstChance: number
  /** chance a single alert refires as a near-duplicate cluster (rule re-trigger) */
  repeatChance: number
  /** 0..1 — how strongly the business-day rhythm modulates tempo */
  activityBias: number
}

export const INTENSITIES: Record<string, IntensitySpec> = {
  calm:    { key: 'calm',    label: 'Calm',    desc: 'Quiet shift — mostly automation noise, rare campaigns',     alertEvery: [14000, 26000], noiseShare: 0.70, campaignChance: 0.045, burstChance: 0.030, repeatChance: 0.22, activityBias: 0.5 },
  normal:  { key: 'normal',  label: 'Normal',  desc: 'Standard operations tempo — noise-heavy queue',             alertEvery: [7000, 14000],  noiseShare: 0.64, campaignChance: 0.060, burstChance: 0.050, repeatChance: 0.20, activityBias: 0.6 },
  busy:    { key: 'busy',    label: 'Busy',    desc: 'High volume — prioritize ruthlessly through the noise',     alertEvery: [3500, 7000],   noiseShare: 0.56, campaignChance: 0.075, burstChance: 0.060, repeatChance: 0.18, activityBias: 0.7 },
  advance: { key: 'advance', label: 'Advance', desc: 'Advanced adversaries hiding in a company-realistic queue', alertEvery: [2600, 5200],  noiseShare: 0.52, campaignChance: 0.045, burstChance: 0.035, repeatChance: 0.16, activityBias: 0.8 },
  storm:   { key: 'storm',   label: 'Storm',   desc: 'Alert flood — incident-day conditions',                     alertEvery: [1600, 3600],   noiseShare: 0.40, campaignChance: 0.050, burstChance: 0.050, repeatChance: 0.14, activityBias: 0.4 },
}

/** v58: the tier a fresh installation trains at (unchanged by v59). */
export const DEFAULT_INTENSITY = 'advance'

/** Resolve any string to a valid intensity key: known keys pass
 *  through, anything else (including unset/empty) resolves to the
 *  default. Exported for the engine's env + file resolution. */
export function resolveIntensityKey(raw: string | undefined | null): string {
  const k = (raw ?? '').trim().toLowerCase()
  return k && INTENSITIES[k] ? k : DEFAULT_INTENSITY
}

/** Ordered tier list (UI select, docs). */
export function intensityLadder(): IntensitySpec[] {
  return Object.values(INTENSITIES)
}

// ------------------------------------------------------------
// v69 — lane tier resolution. The engine runs ONE generation lane,
// and a tier click must actually change what the learner sees. The
// v60 solo rule (sessions.size === 1) never fired in practice: every
// browser tab minted its own sessionStorage id, so two open tabs
// meant "multiple sessions" and the per-session tier was stored but
// never drove anything. New rule: the LAST tier write wins —
//   • a session retune (analyst, own session) makes that session
//     the lane driver;
//   • an admin global set takes the wheel back (latest write);
//   • the driver's last socket leaving reverts to the global tier.
// ------------------------------------------------------------

/** Pure lane resolution: which tier drives generation right now.
 *  `laneSessionId` is the last writer (a session id, or null after an
 *  admin global set); `sessionTiers` maps LIVE session ids to their
 *  chosen tier (absent = no tier). A driver that left, an unknown id
 *  or a vanished tier degrades to the global tier — never throws. */
export function resolveLaneTier(
  globalKey: string,
  laneSessionId: string | null,
  sessionTiers: Record<string, string | undefined>,
): { key: string; source: 'session' | 'global' } {
  const tier = laneSessionId ? sessionTiers[laneSessionId] : undefined
  if (tier && INTENSITIES[tier]) return { key: tier, source: 'session' }
  return { key: resolveIntensityKey(globalKey), source: 'global' }
}

// ------------------------------------------------------------
// v59 — the generation decision model (pure, testable)
// ------------------------------------------------------------

export type QueueEventKind = 'noise-single' | 'attack-single' | 'campaign' | 'burst'

export interface QueueDecision {
  kind: QueueEventKind
  /** for bursts: which family to run */
  burstFamily?: BurstFamily
  /** for noise singles: what flavor of noise fits the clock */
  prefer?: 'automation' | 'user'
  /** near-duplicate refires that follow the base alert (0 = none) */
  repeats: number
  /** v60 P1.5: set when the rolled band was cooldown-blocked and fell
   *  through to a single — honest telemetry for the queue-mix counters */
  blocked?: 'campaign' | 'burst'
}

export interface QueueModelState {
  now: number
  hour: number
  weekend: boolean
  /** engine feeds these so families/campaigns stay spaced */
  lastCampaignAt: number
  lastBurstAt: number
}

/** minimum spacing between campaign starts (ms) — v58 advance fired a
 *  chain every ~9 s; a company sees adversaries, not a conveyor belt */
export const CAMPAIGN_MIN_GAP_MS = 60_000
/** minimum spacing between burst families (ms) */
export const BURST_MIN_GAP_MS = 90_000
/** refire spacing window for near-duplicate clusters, [min, max] ms */
export const REPEAT_EVERY_MS: [number, number] = [8_000, 30_000]

/** Decide what the engine generates next. Pure: same inputs → same
 *  distribution, no I/O, no clock reads (the caller passes `now`).
 *  v60 P1.3: randomness is an injected `Rng` — same seed reproduces the
 *  same decision sequence. Omitted rng falls back to Math.random (the
 *  legacy behavior; the engine always injects).
 *  v60 P1.5 (V5 finding): bands are exclusive. A campaign-band roll
 *  blocked by the campaign cooldown falls through to a SINGLE — it can
 *  no longer start a burst on the same roll, and vice versa. The
 *  decision carries `blocked` so the telemetry can count it.
 *  v60 P1.4 (revised spec): `rhythm` (SOC_ACTIVITY_RHYTHM, default OFF)
 *  only affects the noise FLAVOR here — ON keeps the v59 night-automation
 *  / office-user preference; OFF draws noise from the whole FP/benign
 *  slice. Tempo shaping via activityFactor() is the caller's choice. */
export function decideNextAlert(spec: IntensitySpec, st: QueueModelState, rng?: Rng, rhythm = false): QueueDecision {
  const next = rng ? () => rng.next() : Math.random
  const roll = next()
  if (roll < spec.campaignChance) {
    if (st.now - st.lastCampaignAt > CAMPAIGN_MIN_GAP_MS) {
      return { kind: 'campaign', repeats: 0 }
    }
    return single(spec, st, next, rhythm, 'campaign')
  }
  if (roll < spec.campaignChance + spec.burstChance) {
    if (st.now - st.lastBurstAt > BURST_MIN_GAP_MS) {
      return { kind: 'burst', burstFamily: pickBurstFamily(rng), repeats: 0 }
    }
    return single(spec, st, next, rhythm, 'burst')
  }
  return single(spec, st, next, rhythm)
}

/** single-alert path: noise dominates at every tier; with the rhythm ON
 *  the night/day switch flavors the noise pool; OFF = whole slice */
function single(spec: IntensitySpec, st: QueueModelState, next: () => number, rhythm: boolean, blocked?: 'campaign' | 'burst'): QueueDecision {
  const night = st.hour >= 22 || st.hour < 7
  if (next() < spec.noiseShare) {
    const prefer = !rhythm ? undefined : (night ? 'automation' : 'user')
    return { kind: 'noise-single', prefer, repeats: refires(spec, next), blocked }
  }
  return { kind: 'attack-single', repeats: refires(spec, next), blocked }
}

function refires(spec: IntensitySpec, next: () => number): number {
  return next() < spec.repeatChance ? 1 + Math.floor(next() * 3) : 0
}

// ------------------------------------------------------------
// Burst families — alert storms the way real queues produce them
// ------------------------------------------------------------

export interface BurstFamily {
  key: string
  label: string
  /** templates drawn from during the storm */
  templateKeys: string[]
  count: [number, number]
  /** window the alerts spread over, seconds */
  windowSec: [number, number]
  /** share attacker infrastructure (extIP + domain) across the storm
   *  so link-analysis clusters it like one campaign */
  sharedInfrastructure: boolean
}

export const BURST_FAMILIES: BurstFamily[] = [
  { key: 'phish-wave',    label: 'Mass phishing wave',         templateKeys: ['phishing-attachment', 'phishing-url-click'],      count: [6, 14], windowSec: [40, 120], sharedInfrastructure: true },
  { key: 'patch-storm',   label: 'Patch-Tuesday change storm', templateKeys: ['software-update-powershell', 'patch-wave-fleet'], count: [8, 16], windowSec: [60, 240], sharedInfrastructure: false },
  { key: 'scanner-sweep', label: 'External scanner sweep',     templateKeys: ['port-scan', 'authorized-scan'],                   count: [4, 10], windowSec: [25, 70],  sharedInfrastructure: true },
  { key: 'av-commodity',  label: 'Commodity malware cluster',  templateKeys: ['malware-dropper'],                               count: [3, 8],  windowSec: [30, 90],  sharedInfrastructure: true },
  { key: 'mail-storm',    label: 'Bulk mail storm',            templateKeys: ['marketing-blast', 'mail-autoresponder-links'],    count: [5, 10], windowSec: [30, 80],  sharedInfrastructure: false },
  // ---- v60.1 P1B.2: new families (spec 1B.2; definitions mirrored from
  // catalogue-v601-b4-meta, which the intensity module cannot import
  // without a cycle — the b4 meta module is the authoring source, this
  // array is the runtime registry) ----
  { key: 'stuffing-wave', label: 'Credential-stuffing wave',   templateKeys: ['net-login-portal-stuffing', 'batch-logins', 'noise-sso-outage'], count: [6, 18], windowSec: [30, 120], sharedInfrastructure: true },
  { key: 'volumetric-ddos', label: 'Volumetric DDoS burst',    templateKeys: ['ddos', 'fw-block-flood'],                         count: [10, 24], windowSec: [20, 60], sharedInfrastructure: true },
  { key: 'vuln-scan-storm', label: 'Vulnerability-scan storm', templateKeys: ['port-scan', 'disc-lan-port-sweep', 'authorized-scan'], count: [8, 20], windowSec: [40, 150], sharedInfrastructure: true },
  { key: 'reset-wave',   label: 'Password-reset wave after policy change', templateKeys: ['noise-reset-wave', 'batch-logins', 'noise-sso-outage'], count: [10, 26], windowSec: [60, 240], sharedInfrastructure: false },
  { key: 'phish-qr-wave', label: 'QR phishing wave',           templateKeys: ['qr-phishing', 'phishing-attachment', 'phishing-url-click'], count: [6, 16], windowSec: [40, 140], sharedInfrastructure: true },
  { key: 'portal-brute-storm', label: 'Login-portal brute storm', templateKeys: ['net-rdp-bruteforce', 'net-login-portal-stuffing', 'ssh-bruteforce'], count: [8, 22], windowSec: [30, 100], sharedInfrastructure: true },
  // ---- v253: three more production-true storms (existing template keys
  // only — every family remains seat-filtered and estate-filtered by the
  // serverless feed, so an ineligible mix simply draws fewer members) ----
  { key: 'identity-risk-wave', label: 'Risky-sign-in wave (IOC list published)', templateKeys: ['impossible-travel', 'cloud-suspicious-login', 'mfa-fatigue'], count: [6, 16], windowSec: [40, 160], sharedInfrastructure: true },
  { key: 'c2-callback-cluster', label: 'C2 callback cluster (one infected host)', templateKeys: ['c2-beacon', 'dga-callback', 'nonstd-port'], count: [5, 14], windowSec: [30, 120], sharedInfrastructure: true },
  { key: 'exfil-rush', label: 'Staged exfiltration rush', templateKeys: ['data-exfil', 'fw-exfil-volume', 'mass-download'], count: [4, 10], windowSec: [30, 100], sharedInfrastructure: true },
]

export function pickBurstFamily(rng?: Rng): BurstFamily {
  const next = rng ? () => rng.next() : Math.random
  return BURST_FAMILIES[Math.floor(next() * BURST_FAMILIES.length)]
}

// ------------------------------------------------------------
// Noise flavor — what kind of noise fits the clock
// ------------------------------------------------------------

/** noise whose drivers run at 03:00 — batch jobs, backups, scheduled jobs */
export const NOISE_AUTOMATION_KEYS = new Set([
  'batch-logins', 'backup-exfil-lookalike', 'scheduled-egress-lookalike',
  'patch-wave-fleet', 'legacy-scanner-bug',
])

/** noise whose drivers need awake humans */
export const NOISE_USER_KEYS = new Set([
  'marketing-blast', 'new-hire-anomaly', 'vpn-geo-change', 'saas-oauth-approved',
  'devtools-api-testing', 'usb-charge-mount', 'onboarding-lockout',
  'crm-quarter-export', 'mail-autoresponder-links', 'vpn-mfa-flaky', 'pentest',
])

/** v215: the full noise/FP/benign pool, exported for the seat sampler
 *  (which needs the array, not a pick). Same filter as noisePool(). */
export function allNoiseTemplates(): AlertTemplate[] {
  return noisePool()
}

/** noise/FP/benign pool — templates are static, so the ground-truth filter
 *  runs once and is cached (v60: was 98 gen() calls per pick). */
let _noisePool: AlertTemplate[] | null = null
function noisePool(): AlertTemplate[] {
  if (!_noisePool) {
    _noisePool = ALERT_TEMPLATES.filter((t) => {
      const g = t.gen().groundTruth
      return g === 'False Positive' || g === 'Benign True Positive'
    })
  }
  return _noisePool
}

/** pick a noise/FP/benign template, optionally flavored for the clock.
 *  Weighted within the eligible subset; falls back to the full noise
 *  set when the preferred subset is empty. v60 P1.3: rng injected. */
/** v60 P1.3 (revised): anti-repeat sampling — `recent` (last K template
 *  keys, the caller's history window) down-weights window items to 1/8
 *  so noise picks spread across the whole FP/benign slice. When EVERY
 *  candidate is in the window (small pools saturate K=15 quickly) the
 *  relative weights are preserved as-is — the window then only shifts
 *  the draw, never blocks it. */
export function pickNoiseTemplate(prefer?: 'automation' | 'user', rng?: Rng, recent?: readonly string[]): AlertTemplate {
  const next = rng ? () => rng.next() : Math.random
  const noise = noisePool()
  const keys = prefer === 'automation' ? NOISE_AUTOMATION_KEYS : prefer === 'user' ? NOISE_USER_KEYS : null
  const pool = keys ? noise.filter((t) => keys.has(t.key)) : []
  const chosen = pool.length ? pool : noise
  const inWindow = recent?.length ? new Set(recent) : null
  const hits = inWindow ? chosen.filter((t) => inWindow.has(t.key)).length : 0
  // v60.1 P1B.4 (final): the draw is WITHOUT-REPLACEMENT among non-window
  // candidates whenever any exist — no template repeats within the window
  // (spec 1B.4), uniformly sampled. Only when EVERY candidate is in the
  // window (pool smaller than the window) does the weighted draw return,
  // with window items down-weighted to 1/8. Pure + deterministic given
  // the rng and the window.
  if (inWindow && hits > 0 && hits < chosen.length) {
    const fresh = chosen.filter((t) => !inWindow.has(t.key))
    if (fresh.length) return fresh[Math.floor(next() * fresh.length)]
  }
  const weightOf = (t: AlertTemplate) => (inWindow?.has(t.key) ? t.weight * 0.125 : t.weight)
  const total = chosen.reduce((s, t) => s + weightOf(t), 0)
  let roll = next() * total
  for (const t of chosen) {
    roll -= weightOf(t)
    if (roll <= 0) return t
  }
  return chosen[0] ?? weightedTemplate()
}

// ------------------------------------------------------------
// Business-day rhythm — company queues follow the office clock.
// v60 P1.4 (revised spec): this is OPTIONAL and OFF by default
// (SOC_ACTIVITY_RHYTHM=off|on). Off = flat tempo: factor 1.0,
// Table 3 intervals apply as written, noise draws from the whole
// FP/benign slice. The curve stays exported for later use.
// ------------------------------------------------------------

/** hour → relative activity (1.0 = average). Office hours peak,
 *  nights trough, weekends dampen. */
const HOUR_ACTIVITY: number[][] = [
  // 0    1    2    3    4    5    6    7    8    9    10   11
  [0.35, 0.30, 0.28, 0.28, 0.30, 0.35, 0.45, 0.65, 0.95, 1.20, 1.25, 1.20],
  // 12   13   14   15   16   17   18   19   20   21   22   23
  [0.90, 1.20, 1.25, 1.25, 1.20, 1.10, 0.85, 0.75, 0.70, 0.60, 0.48, 0.40],
]

export type RhythmMode = 'off' | 'on'

/** v60 P1.4: resolve SOC_ACTIVITY_RHYTHM. Unknown/unset values degrade
 *  to 'off' (the default), never throw. */
export function resolveRhythm(raw: string | undefined | null): RhythmMode {
  const v = (raw ?? '').trim().toLowerCase()
  return v === 'on' || v === '1' || v === 'true' || v === 'yes' ? 'on' : 'off'
}

/** v60 P1.4: engine-side convenience — is the rhythm switch on? */
export function rhythmOn(): boolean {
  return resolveRhythm(process.env.SOC_ACTIVITY_RHYTHM) === 'on'
}

/** v60 P1.4: the tempo multiplier as a function of the mode. Off →
 *  constant 1.0 (flat); on → the v59 curve. */
export function withRhythm(mode: RhythmMode, bias: number): (hour: number, weekend: boolean) => number {
  if (mode === 'off') return () => 1.0
  return (hour, weekend) => activityFactor(hour, weekend, bias, true)
}

/** Tempo multiplier for a point in the week. `bias` scales how far the
 *  curve moves from flat: 0 → always 1.0, 1 → full day/night swing.
 *  The engine divides its base interval by this factor.
 *  v60 P1.4 (revised): `rhythm` (default false) gates the curve — off
 *  returns exactly 1.0 so tier intervals apply as written in Table 3. */
export function activityFactor(hour: number, weekend: boolean, bias: number, rhythm = false): number {
  if (!rhythm) return 1.0
  const h = ((hour % 24) + 24) % 24
  const base = h < 12 ? HOUR_ACTIVITY[0][h] : HOUR_ACTIVITY[1][h - 12]
  const curbed = 1 + (base - 1) * Math.max(0, Math.min(1, bias))
  return weekend ? curbed * 0.6 : curbed
}

// ------------------------------------------------------------
// v58 carryovers (still the semantics of the advance tier)
// ------------------------------------------------------------

/** advance: chance the next campaign is a RETURNING adversary
 *  (fresh actor otherwise). Doubles the historical 30%. */
export const ADVANCE_RETURN_CHANCE = 0.6

/** advance: campaigns pick the longest, most multi-step chains —
 *  an advanced adversary runs the full kill chain, not a 2-step
 *  smash-and-grab. Pure preference order on CHAINS. */
export function advanceChainPick<T extends { steps: Array<unknown> }>(chains: T[], rng?: Rng): T {
  if (!chains.length) throw new Error('advanceChainPick: empty chains')
  // prefer 4+ step chains, then 3, then any; tie-break random
  const next = rng ? () => rng.next() : Math.random
  const rank = (c: T) => c.steps.length >= 4 ? 0 : c.steps.length === 3 ? 1 : 2
  const best = Math.min(...chains.map(rank))
  const top = chains.filter((c) => rank(c) === best)
  return top[Math.floor(next() * top.length)]
}

// ------------------------------------------------------------
// v60 P1.4 — company timezone clock. The business-day rhythm and
// the night/day noise flavor follow the COMPANY's clock, not the
// host clock. `COMPANY_TZ` is an IANA zone name (default: host
// local time, preserving today's behavior). Invalid zones degrade
// to local time — never throw.
// ------------------------------------------------------------
export function companyClock(nowMs: number, tz?: string): { hour: number; weekend: boolean } {
  if (!tz) {
    const d = new Date(nowMs)
    return { hour: d.getHours(), weekend: d.getDay() === 0 || d.getDay() === 6 }
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hour12: false, hour: '2-digit', weekday: 'short',
    }).formatToParts(new Date(nowMs))
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24
    const wd = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon'
    return { hour, weekend: wd === 'Sat' || wd === 'Sun' }
  } catch {
    return companyClock(nowMs, undefined)
  }
}
