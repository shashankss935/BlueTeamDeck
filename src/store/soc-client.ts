'use client'

// ============================================================
// SOC Simulator — client store (zustand) + engine WebSocket
// ============================================================

import { create } from 'zustand'
import { io, type Socket } from 'socket.io-client'
// v206 ONLINE-LIVE: the 250 ms render-batch coalescer for the 1 Hz ring
// feeds (socket net:tick / log:line) — one set() per window instead of
// three per second (the v174 touch-response fix, finally wired).
import { appendStream, bindStreamApply } from './stream-batch'
import type { AlertView, Incident, Metrics, Progress, ShiftState, VmWireState, VmFindingDetail } from '@/lib/soc/store'
import type { CatalogueSummary } from '@/lib/soc/catalogue'
import type { PublicAlert } from '@/lib/soc/shared/ids'
import { cueCriticalAlert } from '@/lib/soc/audio-cue'
import type { PlaybookStep, PlaybookSlice } from '@/lib/soc/playbooks'
import type { TrainingSelection } from '@/lib/soc/training/types'
import { bindAccountBrowserCache } from '@/lib/soc/account-scope'

export interface NetTick { t: number; inMbps: number; outMbps: number; pps: number; conns: number; anomaly: boolean }
export type MetricSample = import('@/lib/soc/store').MetricSample
export interface LogLine { t: number; source: string; level: string; text: string }

/* ============================================================
   Zero-popup notification log — the ONLY event outlet.
   Nothing ever renders on screen by itself; every event lands
   in `notifs` and is shown only inside the bell panel.
   ============================================================ */
export type NotifSev = 'crit' | 'high' | 'warn' | 'ok' | 'info' | 'achievement'
export interface NotifEntry { id: number; sev: NotifSev; title: string; msg?: string; t: number }
let notifSeq = 0

/* v215 (A6): SLA timers start when the alert ENTERS THE ACTIVE SHIFT
 * VIEW, never backdated. One clock per browser session: a reload keeps
 * the floor (sessionStorage), a fresh session starts the clock — a queue
 * you just sat down at never carries pre-breached timers. Server + tests
 * keep the historical createdAt behavior until this runs client-side. */
if (typeof sessionStorage !== 'undefined') {
  const KEY = 'btd-sla-clock'
  const existing = Number(sessionStorage.getItem(KEY))
  const floor = Number.isFinite(existing) && existing > 0 ? existing : Date.now()
  if (!(Number.isFinite(existing) && existing > 0)) sessionStorage.setItem(KEY, String(floor))
  // imported lazily to keep the store's import graph unchanged for tests
  import('@/lib/soc/sla').then((m) => m.setSlaClockFloor(floor)).catch(() => { /* SLA floor is best-effort */ })
}

export type SocView =
  | 'home' | 'dashboard' | 'triage' | 'incidents' | 'network' | 'intel'
  | 'vulns' | 'playbooks' | 'terminal' | 'academy' | 'career' | 'training'
  | 'detections' | 'frameworks' | 'aar' | 'hunt' | 'mail'
  // v202: Sigma Console — the LIVE Sigma bench (own nav entry; the Sigma
  // Lab inside IOA Detections remains the canned-event teaching wing).
  | 'sigma'
  | 'coldcase' | 'interview' | 'admin'
  // v224 (PROFILE PAGE): the signed-in analyst's own complete record —
  // one view, every module's progress, privacy controls, security.
  | 'profile'
  // v70: 'investigations' was folded into Training Lab → Case Room.
  // The type is kept so old deep links can be REDIRECTED, not rendered.
  | 'investigations'

/** One-shot cross-view seed: IOA Detections → Threat Hunt ("hunt what this rule can't fully cover"). */
export interface HuntSeed { hypothesisId: string; fromRule: string }
/** One-shot cross-view seed: closed hunt (gap outcome) → IOA Detections ("which rules already cover this technique?"). */
export interface IoaFocus { hypothesisId: string; technique: string; fromHunt: string; huntTitle: string }
/** One-shot cross-view seed: Mail/Malware IOC chip → Threat Intel live lookup. */
export interface IntelSeed { value: string; from: string }

interface EngineStatus {
  connected: boolean
  /** v65: has EVER connected this page session — distinguishes
   *  "engine not running / starting" from "connection dropped, reconnecting" */
  everConnected: boolean
  /** v203.3: the /engine/ proxy answered its deliberate serverless
   *  short-circuit (503 + `x-soc-engine: unavailable`) — this host has NO
   *  companion engine by CONFIGURATION (Vercel sets VERCEL; any host may
   *  set SOC_ENGINE_DISABLED=1), not by accident. The badge renders the
   *  honest amber "HTTP feed" state instead of a permanent scary red
   *  "Engine Offline", and the socket + ticket churn stops entirely —
   *  every socket.io retry (and every ticket refresh) was one more
   *  serverless function invocation on hosts that can never connect.
   *  Cleared by the manual reconnect probe when an engine appears. */
  unavailable?: boolean
  /** v65: the last connect_error reason (auth vs unreachable) */
  lastError?: string
  intensity: string
  intensityLabel: string
  /** v69: the tier actually driving generation (last tier write wins;
   *  source = 'session' when a session retune owns the lane) */
  effectiveTier?: { key: string; label: string; source: 'session' | 'global' }
  intensities: Array<{ key: string; label: string; desc: string }>
  generated: number
  /** v59: queue composition — noise vs attack singles vs campaign steps */
  mix?: { noise: number; attack: number; campaign: number }
  uptimeSec: number
  clients: number
  /** v69: live engine sessions (tabs share one id — see getSessionId) */
  sessions?: number
}

interface FullStateResponse {
  alerts: AlertView[]
  incidents: Incident[]
  metrics: Metrics
  metricsHistory?: MetricSample[]
  progress: Progress
  shift: ShiftState
  vm: VmWireState
  playbooks: PlaybookSlice[]
  catalogue?: CatalogueSummary
  levels: Array<{ min: number; name: string; role: string }>
  /** v204: present when the serverless auto feed is generating the queue
   *  (engineless hosts) — drives the green "Auto Feed · Live" badge. */
  feed?: { active: boolean; generated: number; sinceBoot: string; intensity: string }
  accountScope?: { actor: { id: string; username: string; displayName: string | null; role: string; isGuest: boolean }; personal: { label: string }; sharedFloor: { label: string; generated: number; pool: number; openAlerts: number; activeIncidents: number } }
  /** v205: present when the serverless net feed serves telemetry over
   *  HTTP polling (engineless hosts) — merged into the rings ONLY while
   *  the engine socket is not delivering (socket stays authoritative). */
  netHistory?: NetTick[]
  logLines?: LogLine[]
}

export interface ActionResponse {
  ok: boolean
  message: string
  kind?: 'good' | 'bad' | 'info' | 'achievement'
  xpDelta?: number
  alert?: AlertView
  incidents?: Incident[]
  progress?: Progress
  metrics?: Metrics
  newAchievements?: string[]
  shift?: ShiftState
  /** v216 BATCH 4: id of a freshly-created incident — selection BY ID. */
  incidentId?: string
}

interface SocState {
  ready: boolean
  view: SocView
  setView: (v: SocView) => void

  /** Academy "Practice in the SOC" lab preset — consumed once by the Training Lab on mount */
  trainingPreset: TrainingSelection | null
  setTrainingPreset: (p: TrainingSelection | null) => void
  /** Transient handoff from Train/Practice/Daily/Drill launchers so
   *  TrainingView renders the exact scenario + alerts in 0ms without
   *  waiting on ping/state/alert HTTP waterfalls. */
  trainingLaunchCache: { active: Record<string, unknown>; alerts: Record<string, unknown> } | null
  setTrainingLaunchCache: (c: { active: Record<string, unknown>; alerts: Record<string, unknown> } | null) => void

  /** v26 Career→Academy deep link — consumed once by AcademyView on mount:
   *  opens a specific exam, or a track at a specific lesson (module chip). */
  academySeed: { examId?: string; lessonId?: string; trackCode?: string } | null
  setAcademySeed: (s: { examId?: string; lessonId?: string; trackCode?: string } | null) => void

  /** Return banner state when leaving a lesson for a workspace view */
  lessonReturn: { trackCode: string; lessonId: string; lessonTitle: string } | null
  setLessonReturn: (r: { trackCode: string; lessonId: string; lessonTitle: string } | null) => void

  /** v213 (MULTIUSER): the signed-in learner, or null (anonymous — the
   *  shared singleton experience). Boot-fetched from GET /api/soc/auth;
   *  academy progress swaps to the learner's namespace server-side. */
  user: { id: string; username: string; email?: string | null; displayName: string | null; role?: 'ADMIN' | 'LEARNER'; isGuest?: boolean; guestExpiresAt?: string | null; guestAllowedModules?: string[] | null } | null
  setUser: (u: { id: string; username: string; displayName: string | null } | null) => void
  authReady: boolean


  /** Detection↔Hunt loop, direction A: consumed once by HuntView on mount */
  huntSeed: HuntSeed | null
  setHuntSeed: (s: HuntSeed | null) => void
  /** Detection↔Hunt loop, direction B: consumed once by DetectionsView on mount */
  ioaFocus: IoaFocus | null
  setIoaFocus: (f: IoaFocus | null) => void
  /** Mail/Malware → Intel loop: consumed once by IntelView on mount */
  intelSeed: IntelSeed | null
  setIntelSeed: (s: IntelSeed | null) => void

  alerts: AlertView[]
  incidents: Incident[]
  metrics: Metrics | null
  engineTicket: string | null
  progress: Progress | null
  shift: ShiftState | null
  vm: VmWireState | null
  vmDetail: Record<string, VmFindingDetail>
  playbooks: FullStateResponse['playbooks']
  levels: FullStateResponse['levels']
  /** v60 P1.1: catalogue metadata resolved server-side (no template catalogue in client JS) */
  catalogue: CatalogueSummary | null

  selectedAlertId: string | null
  selectAlert: (id: string | null) => void
  triageNavStack: string[]
  pushTriageNav: (id: string) => void
  popTriageNav: () => string | null
  clearTriageNav: () => void
  selectedIncidentId: string | null
  selectIncident: (id: string | null) => void
  triageFilter: string
  setTriageFilter: (f: string) => void
  queueSearch: string
  setQueueSearch: (q: string) => void

  netHistory: NetTick[]
  metricsHistory: MetricSample[]
  logLines: LogLine[]
  engine: EngineStatus
  /** v204: the platform's built-in serverless feed status (engineless
   *  hosts) — non-null while the feed is generating the queue. */
  autoFeed: { active: boolean; generated: number; sinceBoot: string; intensity: string; seat?: string; estate?: string } | null
  /* v215 BATCH 1 (A2/A3): the seat + estate lane the learner picked.
   * Zustand + localStorage (survives refresh, rule 8 stateless
   * requests) + sent as explicit query params on every state fetch;
   * the SERVER is the authority (feed.seat/estate in the response
   * drives the truth rendered by the control bar). */
  seatMode: string
  estateMode: string
  setSeatMode: (s: string) => void
  setEstateMode: (e: string) => void
  /* v215 BATCH 2: the global guide mode (learn/guided/solo/review) —
   * localStorage-persisted, legacy-migrated, carried on EVERY request
   * as x-btd-guide-mode (rule 8). */
  guideMode: string
  setGuideMode: (m: string) => void
  /** v206 ONLINE-LIVE: true while the /api/soc/stream SSE connection is
   *  pushing alerts + telemetry in real time (engineless hosts). This is
   *  the state the badge reads as the green "online-live" engine. */
  streamOnline: boolean
  /** v110: the universal entity-pivot drawer state (entity-pivot.tsx) */
  entityPivot: { kind: 'ip' | 'host' | 'user' | 'domain' | 'hash'; value: string } | null
  openEntityPivot: (target: { kind: 'ip' | 'host' | 'user' | 'domain' | 'hash'; value: string }) => void
  closeEntityPivot: () => void
  /** v33/v140: the live wire packet buffer (packet-capture) */
  packets: import('@/lib/soc/wire').WirePacket[]
  /** v140: pivot from any entity to the Network view's wire filter */
  pivotToWire: (expr: string) => void
  /** v140: one-shot wire filter expression consumed by Network view */
  wireFilterSeed: string | null
  /** v122: per-screen density tier (compact/regular/relaxed) */
  /** per-screen density (compact/comfort) keyed by view */
  density: Record<string, 'compact' | 'comfort'>
  setDensity: (view: string, mode: 'compact' | 'comfort') => void
  /** v65: manual reconnect — fresh ticket + immediate connect attempt */
  reconnectEngine: () => void
  /** v206: manual live-stream reconnect (badge click) — no-op when a
   *  companion engine owns the feed or the stream is already open */
  reconnectStream: () => void

  notifs: NotifEntry[]
  notifUnread: number
  pushNotif: (sev: NotifSev, title: string, msg?: string) => void
  markNotifsRead: () => void
  clearNotifs: () => void

  init: () => void
  refresh: () => Promise<void>
  loadAlertDetail: (id: string) => Promise<void>
  loadVulnDetail: (id: string) => Promise<VmFindingDetail | null>
  vmTick: () => Promise<void>
  act: (action: Record<string, unknown>) => Promise<ActionResponse | null>
  setIntensity: (key: string) => void
  resetProgress: () => Promise<void>
}

let socket: Socket | null = null
// v203.3: init() parks its startSocket closure here so reconnectEngine()
// can create the FIRST connection on a host that booted serverless (no
// socket object exists yet) after a probe says an engine is now attached.
let startEngineSocket: (() => void) | null = null
// v206 ONLINE-LIVE: the /api/soc/stream EventSource on engineless hosts —
// same lifecycle pattern as the socket: init() parks its starter here so
// reconnectStream() (badge click / tab visible again) can reopen it.
let startLiveStreamFn: (() => void) | null = null
let liveStream: EventSource | null = null
let initialized = false
let refreshTimer: ReturnType<typeof setTimeout> | null = null
// alert ids whose full detail (evidence blob) has already been fetched
const detailFetched = new Set<string>()
// zero-popup: ids already logged to the bell (dedupes socket vs polling paths)
const seenAlertIds = new Set<string>()
// VM engine events (scan completions, verification verdicts, risk expiries)
const seenVmEventIds = new Set<string>()
let firstRefreshDone = false
// v67 epoch guard: an act() bumps this BEFORE patching local state; a refresh()
// that started before the bump must NOT apply its stale wholesale snapshot on
// top of the action patch (it would visually revert the just-completed action
// for up to one poll interval and let the user double-submit).
let actionEpoch = 0

// 50x-upgrade (Part 1.5): the last /api/soc/state content tag — powers the
// conditional 304 poll. Browser-only; cleared on account switch/logout so a
// new actor can never inherit a stale snapshot tag (the reload below already
// wipes module state, this covers the same-session re-init path).
let lastStateEtag: string | null = null

// Part 1.3: in-flight mutation dedup keys (type:target). Bounded by nature —
// keys live only for the duration of one request.
const inFlightActions = new Set<string>()

function drainVmEvents(vm: VmWireState, pushNotif: (sev: 'ok' | 'info' | 'crit', title: string) => void): void {
  for (const ev of vm.events ?? []) {
    if (seenVmEventIds.has(ev.id)) continue
    seenVmEventIds.add(ev.id)
    if (!firstRefreshDone) continue // seed silently on boot
    pushNotif(ev.kind === 'ok' ? 'ok' : ev.kind === 'crit' ? 'crit' : 'info', ev.text)
  }
}

function scheduleDebouncedRefresh(refresh: () => Promise<void>) {
  if (refreshTimer) clearTimeout(refreshTimer)
  refreshTimer = setTimeout(() => { refreshTimer = null; void refresh() }, 2500)
}


// ---- v60 P1.2: engine handshake ticket + session identity ----
/** latest ticket from the platform; the socket auth callback reads this */
let cachedTicket: string | null = null

function getSessionId(): string {
  if (typeof window === 'undefined') return 'ssr'
  // v69: localStorage (NOT sessionStorage) — every tab of the same browser
  // shares ONE engine session. sessionStorage minted a fresh id per tab, so
  // the user's 3 open tabs were "3 sessions" and the per-session tier
  // (v60 solo rule) could never apply — the Alert Volume pills looked dead.
  const KEY = 'soc-session-id'
  let sid = window.localStorage.getItem(KEY)
  if (!sid) {
    sid = (crypto.randomUUID?.() ?? `sess-${Math.random().toString(36).slice(2)}`)
    window.localStorage.setItem(KEY, sid)
  }
  return sid
}

async function refreshEngineTicket(sessionId: string, onTicket?: (t: string) => void) {
  try {
    const r = await fetch('/api/soc/engine-ticket', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
    if (!r.ok) return
    const data = await r.json() as { ticket?: string }
    if (data.ticket) {
      cachedTicket = data.ticket
      onTicket?.(data.ticket)
    }
  } catch { /* platform warming up — the auth callback sends what we have */ }
}

/* ---------------- v203.3: engineless-host probe ----------------
 * src/app/engine/[[...path]]/route.ts answers 503 +
 * `x-soc-engine: unavailable` — WITHOUT any upstream fetch — on hosts
 * that deliberately run without a companion engine. One plain fetch
 * distinguishes "engine down, keep retrying" (502/timeout/200) from
 * "engine impossible here, stop trying" (the 503 marker), so the client
 * never hammers a serverless proxy with reconnect backoff forever. */
let engineUnavailableCache: { at: number; value: boolean } | null = null

async function probeEngineUnavailable(): Promise<boolean> {
  if (engineUnavailableCache?.value && Date.now() - engineUnavailableCache.at < 60_000) {
    return true
  }
  try {
    const hr = await fetch('/api/health', { cache: 'no-store' })
    if (hr.ok) {
      const h = (await hr.json().catch(() => null)) as { mode?: string } | null
      if (h?.mode === 'serverless-auto-feed') {
        engineUnavailableCache = { at: Date.now(), value: true }
        return true
      }
    }
  } catch { /* fall through to direct engine probe */ }
  try {
    const r = await fetch('/engine/?EIO=4&transport=polling', { cache: 'no-store' })
    const unavail = r.status === 503 && r.headers.get('x-soc-engine') === 'unavailable'
    if (unavail) engineUnavailableCache = { at: Date.now(), value: true }
    return unavail
  } catch {
    return false
  }
}

/* ---------------- v206 ONLINE-LIVE: shared live-alert path ----------------
 * The socket (engine host) and the SSE stream (engineless host) deliver
 * the SAME event — one handler, one behavior: prepend with platform
 * defaults, bell entry, critical audio cue, debounced refresh. Extracted
 * from the socket handler so the stream path is not a copy. */
function applyLiveAlert(
  alert: PublicAlert,
  get: () => SocState,
  set: (partial: Partial<SocState>) => void,
  refresh: () => Promise<void>,
): void {
  // prepend locally with platform defaults
  const pa: AlertView = {
    ...alert,
    status: 'New',
    triageNotes: [],
    timeline: [{ at: alert.createdAt, by: 'system', text: `Alert created by ${alert.source} detection` }],
    viewedTabs: [],
    peerOpened: false,
    checklistDone: [],
    containment: [],
  }
  const existing = get().alerts.some((a) => a.id === pa.id)
  if (existing) return
  set({ alerts: [pa, ...get().alerts] })
  seenAlertIds.add(pa.id) // logged below — don't double-log on the next refresh
  // zero-popup: every new alert is logged to the bell silently — no toast, ever
  const sev: NotifSev =
    pa.severity === 'Critical' ? 'crit'
    : pa.severity === 'High' ? 'high'
    : pa.severity === 'Medium' ? 'warn'
    : 'info'
  get().pushNotif(sev, `${pa.severity} · ${pa.type}`, pa.title)
  // v33: opt-in audio page for new Critical alerts (zero-popup stays)
  if (pa.severity === 'Critical') cueCriticalAlert()
  scheduleDebouncedRefresh(refresh)
}

/** v206: SSE payloads arrive as JSON strings — never let a torn frame
 * break the stream handlers. */
function safeJson<T>(raw: unknown): T | null {
  if (typeof raw !== 'string' || !raw) return null
  try { return JSON.parse(raw) as T } catch { return null }
}

export const useSoc = create<SocState>((set, get) => ({
  ready: false,
  // v37: the platform boots into a proper Home landing view — the
  // Command Center is one click away, not the first thing you hit.
  view: 'home',
  setView: (v) => set({ view: v }),

  trainingPreset: null,
  setTrainingPreset: (p) => set({ trainingPreset: p }),
  trainingLaunchCache: null,
  setTrainingLaunchCache: (c) => set({ trainingLaunchCache: c }),

  academySeed: null,
  setAcademySeed: (s) => set({ academySeed: s }),

  lessonReturn: null,
  setLessonReturn: (r) => set({ lessonReturn: r }),

  user: null,
  setUser: (u) => set({ user: u }),
  authReady: false,

  huntSeed: null,
  setHuntSeed: (s) => set({ huntSeed: s }),
  ioaFocus: null,
  setIoaFocus: (f) => set({ ioaFocus: f }),
  intelSeed: null,
  setIntelSeed: (s) => set({ intelSeed: s }),

  alerts: [],
  catalogue: null,
  engineTicket: null,
  incidents: [],
  metrics: null,
  progress: null,
  shift: null,
  vm: null,
  vmDetail: {},
  playbooks: [],
  levels: [],

  selectedAlertId: null,
  selectAlert: (id) => {
    set({ selectedAlertId: id })
    if (id) void get().loadAlertDetail(id)
  },

  // Lazy-load the heavy evidence blob for one alert from /api/soc/alert/[id].
  loadAlertDetail: async (id) => {
    if (detailFetched.has(id)) return
    detailFetched.add(id)
    try {
      const ctrl = new AbortController()
      const abortTimer = setTimeout(() => ctrl.abort(), 15000)
      const r = await fetch(`/api/soc/alert/${id}`, { cache: 'no-store', signal: ctrl.signal })
      clearTimeout(abortTimer)
      if (!r.ok) {
        detailFetched.delete(id) // allow retry on next open
        return
      }
      const full = (await r.json()) as AlertView
      if (!full?.evidence) {
        // 200 without the evidence blob — allow retry on next open, otherwise
        // the id stays marked fetched and the evidence tabs never load again
        detailFetched.delete(id)
        return
      }
      // v23: upsert — deep links (hunt pivot, incident timeline, notifications)
      // can select an alert that is in the server pool but below the client's
      // wire-diet window. Merge into existing entries, ADD missing ones, so the
      // triage workspace can open any alert the server still holds.
      set((s) => ({
        alerts: s.alerts.some((a) => a.id === id)
          ? s.alerts.map((a) => (a.id === id ? { ...a, evidence: full.evidence } : a))
          : [full, ...s.alerts],
      }))
    } catch {
      detailFetched.delete(id) // allow retry on next open
    }
  },
  // Lazy-load the heavy finding detail (plugin output / references / activity)
  // from /api/soc/vuln/[id] — same wire-diet pattern as alert evidence.
  loadVulnDetail: async (id) => {
    try {
      const r = await fetch(`/api/soc/vuln/${encodeURIComponent(id)}`, { cache: 'no-store' })
      if (!r.ok) return null
      const detail = (await r.json()) as VmFindingDetail
      set((s) => ({ vmDetail: { ...s.vmDetail, [id]: detail } }))
      return detail
    } catch {
      return null
    }
  },

  // Fast VM-only poll (2s) used while scans are running — advances the
  // simulated scan clock and returns just the VM section.
  vmTick: async () => {
    try {
      const r = await fetch('/api/soc/vm/tick', { cache: 'no-store' })
      if (!r.ok) return
      const vm = (await r.json()) as VmWireState
      drainVmEvents(vm, (sev, title) => get().pushNotif(sev, title))
      set({ vm })
    } catch {
      // transient — next poll recovers
    }
  },

  triageNavStack: [],
  pushTriageNav: (id) => set((s) => ({ triageNavStack: [...s.triageNavStack.slice(-5), id] })),
  popTriageNav: () => {
    const st = get().triageNavStack
    if (!st.length) return null
    const prev = st[st.length - 1]
    set({ triageNavStack: st.slice(0, -1) })
    return prev
  },
  clearTriageNav: () => set({ triageNavStack: [] }),
  selectedIncidentId: null,
  selectIncident: (id) => set({ selectedIncidentId: id }),
  triageFilter: 'all',
  setTriageFilter: (f) => set({ triageFilter: f }),
  queueSearch: '',
  setQueueSearch: (q) => set({ queueSearch: q }),

  netHistory: [],
  metricsHistory: [],
  logLines: [],
  autoFeed: null,
  // v215: seat + estate lane — localStorage-persisted (rule 8)
  seatMode: (typeof localStorage !== 'undefined' && localStorage.getItem('btd-seat-mode')) || 'MIXED',
  estateMode: (typeof localStorage !== 'undefined' && localStorage.getItem('btd-estate-mode')) || 'all_rotating',
  setSeatMode: (s) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem('btd-seat-mode', s)
    set({ seatMode: s })
    void get().refresh()
  },
  setEstateMode: (e) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem('btd-estate-mode', e)
    set({ estateMode: e })
    void get().refresh()
  },
  guideMode: ((): string => {
    // learn from the new key, then the legacy key (cr-soc-learning-mode)
    if (typeof localStorage !== 'undefined') {
      const next = localStorage.getItem('btd-guide-mode')
      if (next && ['learn', 'guided', 'solo', 'review'].includes(next)) return next
      const legacy = localStorage.getItem('cr-soc-learning-mode')
      if (legacy === 'fresher') return 'learn'
      if (legacy === 'checklist') return 'guided'
      if (legacy === 'exam') return 'solo'
    }
    return 'guided'
  })(),
  setGuideMode: (m) => {
    const next = ['learn', 'guided', 'solo', 'review'].includes(m) ? m : 'guided'
    if (typeof localStorage !== 'undefined') localStorage.setItem('btd-guide-mode', next)
    lastStateEtag = null
    set({ guideMode: next })
    socket?.emit('guide:set', next)
    void get().refresh()
  },
  streamOnline: false,
  engine: {
    // v58: placeholder matches the engine's new default tier (advance) so
    // the sidebar selector doesn't flash "Normal" before the first status
    connected: false, everConnected: false, unavailable: false, intensity: 'advance', intensityLabel: 'Advance', intensities: [], generated: 0, uptimeSec: 0, clients: 0,
  },
  entityPivot: null,
  openEntityPivot: (target) => {
    const value = target.value.trim()
    if (!value) return
    set({ entityPivot: { kind: target.kind, value } })
  },
  closeEntityPivot: () => set({ entityPivot: null }),
  packets: [],
  wireFilterSeed: null,
  pivotToWire: (expr: string) => set({ wireFilterSeed: expr, view: 'network' }),
  density: {},
  setDensity: (view, mode) => set({ density: { ...get().density, [view]: mode } }),

  notifs: [],
  notifUnread: 0,
  pushNotif: (sev, title, msg) =>
    set((s) => ({
      notifs: [{ id: ++notifSeq, sev, title, msg, t: Date.now() }, ...s.notifs].slice(0, 100),
      notifUnread: s.notifUnread + 1,
    })),
  markNotifsRead: () => set({ notifUnread: 0 }),
  clearNotifs: () => set({ notifs: [], notifUnread: 0 }),

  init: () => {
    if (initialized) return
    initialized = true
    const refresh = get().refresh

    // v213 (MULTIUSER): boot the actor — GET /api/soc/auth resolves the
    // httpOnly session cookie. Null → anonymous (shared singleton
    // experience). A signed-in learner's academy slice arrives with the
    // very first /api/soc/state pull (the server swaps the fields).
    fetch('/api/soc/auth', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('auth boot failed'))))
      .then((d: { user?: { id: string; username: string; email?: string | null; displayName: string | null; role?: 'ADMIN' | 'LEARNER'; isGuest?: boolean; guestExpiresAt?: string | null; guestAllowedModules?: string[] | null } | null }) => {
        // Account switch in the same browser: clear previous-account
        // lab XP / assistant history / last view / seat+guide caches
        // and reload once so no mounted state from the old account
        // (admin included) can hydrate into this account.
        const switched = bindAccountBrowserCache(d?.user?.id ?? null)
        if (switched) lastStateEtag = null
        set({ user: d?.user ?? null, authReady: true })
        if (switched && typeof window !== 'undefined') {
          try {
            if (!sessionStorage.getItem('btd-account-switch-reloaded')) {
              sessionStorage.setItem('btd-account-switch-reloaded', '1')
              window.location.reload()
            }
          } catch { window.location.reload() }
        }
      })
      .catch(() => set({ user: null, authReady: true }))

    // Engine socket via the same-origin /engine/ proxy (Next rewrites ->
    // 127.0.0.1:3004). Polling transport survives every proxy/tunnel; the
    // engine pushes ticks continuously so it behaves like realtime.
    // v60 P1.2: the handshake carries a short-lived HMAC ticket (role) and
    // the session id that per-session tier state binds to. The role comes
    // from the platform (analyst by default; admin/instructor need the env
    // token — see /api/soc/engine-ticket).
    const sessionId = getSessionId()

    // v65 ENGINE-RETRYING FIX — three defects fixed:
    // (1) the first handshake used to race the async ticket fetch, so the
    //     engine's auth gate rejected the very first connects;
    // (2) reconnectionAttempts: 20 meant socket.io PERMANENTLY gave up
    //     after ~45 s — the badge then read "Engine Retrying" forever
    //     until a page reload;
    // (3) nothing retried when the tab became visible again after the
    //     laptop slept, or after the engine was started later.
    // Now: the ticket is fetched BEFORE the socket is created (bounded
    // wait — a dead ticket route must not block the feed), reconnection is
    // INFINITE with a capped backoff, an `unauthorized` connect_error
    // triggers a fresh ticket + immediate retry, and returning to the tab
    // (or clicking the badge) forces a reconnect attempt right away.
    const startSocket = () => {
      socket = io({
        path: '/engine/',
        transports: ['polling'],
        forceNew: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 8000,
        timeout: 10000,
        auth: (cb) => cb({ ticket: cachedTicket ?? get().engineTicket ?? undefined, sessionId, guideMode: get().guideMode }),
      })

      socket.on('connect', () => {
        set({ engine: { ...get().engine, connected: true, everConnected: true, lastError: undefined } })
        // pre-fetch the next ticket so a reconnect always has a fresh one
        void refreshEngineTicket(sessionId, (t) => set({ engineTicket: t }))
      })
      socket.on('disconnect', () => set({ engine: { ...get().engine, connected: false } }))
      socket.on('connect_error', (err: Error) => {
        const msg = String(err?.message ?? 'connect_error')
        set({ engine: { ...get().engine, connected: false, lastError: msg } })
        // the engine's auth gate rejected the handshake (expired/absent
        // ticket): refresh it and retry immediately instead of waiting
        // for the backoff cycle
        if (msg.includes('unauthorized')) {
          void refreshEngineTicket(sessionId, (t) => {
            set({ engineTicket: t })
            socket?.connect()
          })
        }
      })
      socket.on('alert:new', (alert: PublicAlert) => {
        // v206: shared with the SSE stream path — see applyLiveAlert
        applyLiveAlert(alert, get, set, refresh)
      })

      socket.on('engine:status', (st: Partial<EngineStatus>) => {
        set({ engine: { ...get().engine, ...st } })
      })

      // v69: the engine's control-event rejections used to vanish — the
      // sidebar selector silently did nothing on 'forbidden'. Surface them.
      socket.on('engine:error', (e: { code?: string; message?: string }) => {
        get().pushNotif('crit', `Engine: ${e?.code ?? 'error'}`, e?.message ?? 'rejected by the engine')
      })

      socket.on('net:tick', (tick: NetTick) => {
        // v206: coalesced through stream-batch (the v174 fix) — ring cap 90
        appendStream('netHistory', tick)
      })

      socket.on('log:line', (line: LogLine) => {
        // v206: coalesced through stream-batch — ring cap 120
        appendStream('logLines', line)
      })

    socket.on('log:backlog', (lines: LogLine[]) => {
      if (Array.isArray(lines) && lines.length) set({ logLines: lines.slice(-120) })
    })
    }

    // v203.3: probe the /engine/ proxy BEFORE any socket or ticket
    // traffic. A platform-only host (Vercel sets VERCEL; others set
    // SOC_ENGINE_DISABLED=1) answers 503 with `x-soc-engine: unavailable`
    // without touching the network — there is no engine to reach, by
    // configuration. Mark it once and skip the churn entirely: every
    // socket.io retry (and every ticket refresh) burned one more
    // serverless function invocation, and the badge lied with a permanent
    // red "Engine Offline" while /api/soc/state polling kept the whole
    // UI working. Any other probe result — 200 handshake, 502 upstream,
    // network error — falls through to the normal ticket-first path.
    startEngineSocket = startSocket

    // v206 ONLINE-LIVE — the SSE feed for engineless hosts. Same-origin
    // EventSource against /api/soc/stream: the platform's own detection
    // brain (the SAME serverless auto feed the state poll drives) ticking
    // on the SERVER and PUSHING every generated alert the moment it lands
    // — no 5–10 s poll batches, no refresh-to-see. The stream closes
    // itself every ~45 s (serverless wall clock) and EventSource reconnects
    // via the retry hint: an effectively continuous push channel.
    // v211 SSE COALESCER: the server tick (2.5 s) delivers its burst as
    // separate events — `net` + `feed` (+ `alert`s) — and the old handlers
    // ran 2–3 whole-store set() calls per tick, re-rendering every
    // selector-less subscriber (shell, VoiceHub, mounted view) ~72×/min.
    // One coalesced write per 250 ms window, and `feed` is dropped when
    // nothing in it changed: the hot path is now ONE set per tick, most
    // ticks zero for subscribers that render none of this.
    let ssePending: Partial<SocState> | null = null
    let sseTimer: ReturnType<typeof setTimeout> | null = null
    const sseFlush = () => {
      sseTimer = null
      if (!ssePending) return
      const patch = ssePending
      ssePending = null
      if (patch.autoFeed) {
        const cur = get().autoFeed
        const next = patch.autoFeed
        if (cur && cur.active === next.active && cur.generated === next.generated
          && cur.intensity === next.intensity && cur.sinceBoot === next.sinceBoot) {
          delete patch.autoFeed
        }
      }
      if (Object.keys(patch).length) set(patch)
    }
    const sseQueue = (patch: Partial<SocState>) => {
      ssePending = { ...ssePending, ...patch }
      if (!sseTimer) sseTimer = setTimeout(sseFlush, 250)
    }

    // v211 BADGE GRACE: the server closes the SSE window every ~45 s by
    // design and EventSource reconnects within ~1.5 s (retry hint).
    // Flipping streamOnline false during that gap made the engine badge
    // blink red→green twice a minute and re-rendered the whole app for
    // it. Hold the online state through a 7 s grace — only a real
    // outage (no `hello` within the window) shows as offline.
    let streamGraceTimer: ReturnType<typeof setTimeout> | null = null
    const streamDown = () => {
      if (streamGraceTimer) return
      streamGraceTimer = setTimeout(() => { streamGraceTimer = null; set({ streamOnline: false }) }, 7000)
    }
    const streamUp = () => {
      if (streamGraceTimer) { clearTimeout(streamGraceTimer); streamGraceTimer = null }
      set({ streamOnline: true })
    }

    const startLiveStream = () => {
      try { liveStream?.close() } catch { /* fresh connect */ }
      liveStream = new EventSource('/api/soc/stream')
      liveStream.addEventListener('hello', (ev) => {
        streamUp()
        const d = safeJson<{ status?: SocState['autoFeed'] }>((ev as MessageEvent).data)
        if (d?.status) sseQueue({ autoFeed: d.status })
      })
      liveStream.addEventListener('alert', (ev) => {
        const a = safeJson<PublicAlert>((ev as MessageEvent).data)
        if (a) applyLiveAlert(a, get, set, refresh)
      })
      liveStream.addEventListener('net', (ev) => {
        const snap = safeJson<{ netHistory?: NetTick[]; logLines?: LogLine[] }>((ev as MessageEvent).data)
        if (!snap) return
        // v205 rule kept: the deterministic HTTP window only fills the
        // rings while the engine socket is not delivering — a real
        // engine stays authoritative.
        if (get().engine.connected) return
        const patch: Partial<SocState> = {}
        if (Array.isArray(snap.netHistory)) patch.netHistory = snap.netHistory
        if (Array.isArray(snap.logLines)) patch.logLines = snap.logLines
        if (Object.keys(patch).length) sseQueue(patch)
      })
      liveStream.addEventListener('feed', (ev) => {
        const d = safeJson<NonNullable<SocState['autoFeed']>>((ev as MessageEvent).data)
        if (d) sseQueue({ autoFeed: d })
      })
      // the host says the feed is hard-off (engine attached / SOC_AUTO_FEED=0):
      // stop for good — polls + the socket own this session again.
      liveStream.addEventListener('disabled', () => {
        try { liveStream?.close() } catch { /* already closed */ }
        if (streamGraceTimer) { clearTimeout(streamGraceTimer); streamGraceTimer = null }
        set({ streamOnline: false })
      })
      // clean server close (~45 s window): EventSource reconnects on its
      // own via the retry hint — hold the badge through the 7 s grace
      // instead of blinking offline twice a minute (v211).
      liveStream.addEventListener('bye', () => streamDown())
      liveStream.onerror = () => streamDown()
    }
    startLiveStreamFn = startLiveStream

    void probeEngineUnavailable().then((noEngine) => {
      if (noEngine) {
        set({ engine: { ...get().engine, unavailable: true } })
        startLiveStream() // v206: online-live on exactly the hosts that need it
        return
      }
      // bounded ticket-first wait: 2.5 s max, then connect anyway (the
      // unauthorized handler above repairs a missing ticket)
      const ticketDeadline = Date.now() + 2500
      const waitForTicketThenConnect = () => {
        if (cachedTicket || get().engineTicket || Date.now() >= ticketDeadline) startSocket()
        else setTimeout(waitForTicketThenConnect, 150)
      }
      void refreshEngineTicket(sessionId, (t) => set({ engineTicket: t }))
      waitForTicketThenConnect()
    })

    // laptop woke / tab returned while disconnected: try now, not at the
    // next backoff tick
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !get().engine.connected) get().reconnectEngine()
        // v206: a hidden tab can have its stream reaped by the browser —
        // reopen it the moment the tab is visible again if the engine
        // still isn't there (EventSource may still be CONNECTING: readyState
        // guard prevents a double connection).
        if (!document.hidden && get().engine.unavailable && !get().streamOnline
          && (!liveStream || liveStream.readyState === 2)) {
          startLiveStreamFn?.()
        }
      })
    }

    // v206: wire the 250 ms render-batch coalescer (the v174 fix): socket
    // net:tick / log:line appends land in ONE set() per window.
    bindStreamApply((payload) => {
      const patch: Partial<SocState> = {}
      if (payload.netHistory.length) {
        const hist = [...get().netHistory, ...payload.netHistory]
        if (hist.length > 90) hist.splice(0, hist.length - 90)
        patch.netHistory = hist
      }
      if (payload.logLines.length) {
        const lines = [...get().logLines, ...payload.logLines]
        if (lines.length > 120) lines.splice(0, lines.length - 120)
        patch.logLines = lines
      }
      if (payload.packets.length) {
        const pk = [...get().packets, ...payload.packets]
        if (pk.length > 400) pk.splice(0, pk.length - 400)
        patch.packets = pk
      }
      if (Object.keys(patch).length) set(patch)
    })
    // flush anything the stream batched while the tab was hidden
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) { /* stream-batch flushes on visibility */ void import('./stream-batch').then((m) => m.flushStreams()) }
      })
    }

    void refresh()
    // Poll: every 3s until the first successful refresh (so a flaky/slow link
    // recovers quickly instead of hanging on "Connecting"), then every 10s.
    // v57: a hidden tab skips ticks entirely (the socket still delivers
    // real-time events the moment it matters) — a background tab used to
    // burn a /api/soc/state round-trip every 3–10 s forever.
    // v211: while the SSE stream is delivering (online-live), alerts and
    // telemetry already arrive by push — reconcile the REST of the
    // state every 45 s instead of re-pulling the ~750 KB snapshot every
    // 10 s (which was ~6 × 127 KB-gz of redundant JSON per minute).
    let lastRefreshAt = Date.now()
    setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      const now = Date.now()
      if (get().ready) {
        const streaming = get().streamOnline && !!get().autoFeed?.active
        if (now - lastRefreshAt < (streaming ? 45000 : 10000)) return
      }
      lastRefreshAt = now
      void refresh()
    }, 3000)
  },

  reconnectEngine: () => {
    // v203.3: probe first. A serverless host re-confirms "no engine
    // here" and stays honest (no retry churn); anywhere else — engine
    // just started, proxy recovered — the ticket + connect retry runs
    // exactly as before. On a host that booted serverless, a probe that
    // turns green creates the socket for the first time.
    void probeEngineUnavailable().then((noEngine) => {
      if (noEngine) {
        set({ engine: { ...get().engine, unavailable: true, connected: false } })
        socket?.close()
        return
      }
      const st = get().engine
      if (st.unavailable) set({ engine: { ...st, unavailable: false } })
      if (!socket) {
        startEngineSocket?.()
        return
      }
      const sessionId = getSessionId()
      void refreshEngineTicket(sessionId, (t) => {
        set({ engineTicket: t })
        socket?.connect()
      })
      if (cachedTicket) socket?.connect()
    })
  },

  reconnectStream: () => {
    // v206: badge click — reopen the online-live stream on engineless
    // hosts. A healthy OPEN/CONNECTING stream is left alone; a companion
    // engine owns the feed, so this is a no-op there.
    // v207: an engine host (unavailable=false) NEVER opens this stream,
    // connected or not — the companion engine owns the feed. The old
    // guard let an engine-connected host through and paid one wasted
    // stream invocation per badge click (the stream answers 'disabled').
    if (!get().engine.unavailable) return
    if (liveStream && liveStream.readyState !== 2) return
    startLiveStreamFn?.()
  },

  refresh: async () => {
    const myEpoch = actionEpoch
    try {
      // hard 15s cap — a stalled tunnel must never block the boot forever
      const ctrl = new AbortController()
      const abortTimer = setTimeout(() => ctrl.abort(), 15000)
      // v215 (rule 8): seat + estate ride EVERY stateless request explicitly
      const lane = new URLSearchParams()
      lane.set('seat', get().seatMode || 'MIXED')
      lane.set('estate', get().estateMode || 'all_rotating')
      // 50x-upgrade (Part 1.5): conditional poll — send the last ETag so an
      // UNCHANGED snapshot answers 304 (~0 bytes) instead of re-shipping the
      // full ~171 KB JSON every 10 s. The tag is a content hash minted per
      // response; it is browser-only state, never a credential, and the
      // account-switch/logout cache clear resets it.
      const stateHeaders: Record<string, string> = { 'x-btd-guide-mode': get().guideMode || 'guided' }
      if (lastStateEtag) stateHeaders['if-none-match'] = lastStateEtag
      const r = await fetch(`/api/soc/state?${lane.toString()}`, {
        cache: 'no-store', signal: ctrl.signal,
        headers: stateHeaders,
      })
      clearTimeout(abortTimer)
      const etag = r.headers.get('etag')
      if (etag) lastStateEtag = etag
      // 304 Not Modified: the snapshot is byte-identical to what this browser
      // already holds — nothing to merge, the poll cost ~headers only.
      if (r.status === 304) return
      // v223 (AUTH WALL): a 401 mid-work means the session ended — save
      // the current view as the return target and hand the visitor to the
      // login page with a clear message. The next successful login
      // returns them to the exact view they were on.
      if (r.status === 401) {
        try {
          const ret = window.location.hash && window.location.hash.startsWith('#/')
            ? window.location.hash.slice(1) : window.location.pathname
          if (ret && ret.startsWith('/')) sessionStorage.setItem('btd-auth-return', ret)
        } catch { /* private mode */ }
        window.location.assign('/login?error=' + encodeURIComponent('your session ended — sign in to return to the desk'))
        return
      }
      if (r.status === 304) return
      if (!r.ok) return
      const nextEtag = r.headers.get('etag')
      if (nextEtag) lastStateEtag = nextEtag
      const data = (await r.json()) as FullStateResponse
      // zero-popup: alerts discovered by polling (no live websocket) are logged too —
      // first refresh seeds the seen-set silently so the opening queue never floods the bell
      if (firstRefreshDone) {
        const fresh = data.alerts.filter((a) => !seenAlertIds.has(a.id))
        for (const a of fresh) {
          const sev: NotifSev =
            a.severity === 'Critical' ? 'crit'
            : a.severity === 'High' ? 'high'
            : a.severity === 'Medium' ? 'warn'
            : 'info'
          get().pushNotif(sev, `${a.severity} · ${a.type}`, a.title)
          if (a.severity === 'Critical') cueCriticalAlert()
        }
      }
      seenAlertIds.clear()
      for (const a of data.alerts) seenAlertIds.add(a.id)
      firstRefreshDone = true
      // The wire ships alerts WITHOUT the evidence blob (wire diet). Merge any
      // evidence we already lazy-loaded back in, and keep the currently open
      // alert in the list even if it aged off the newest-100 wire window.
      const prevAlerts = get().alerts
      const openId = get().selectedAlertId
      let merged = data.alerts.map((w) => {
        const prev = prevAlerts.find((a) => a.id === w.id)
        return prev?.evidence ? { ...w, evidence: prev.evidence } : w
      })
      if (openId && !merged.some((a) => a.id === openId)) {
        const keep = prevAlerts.find((a) => a.id === openId)
        if (keep) merged = [keep, ...merged]
      }
      // an action was applied while this snapshot was in flight — its patch is
      // fresher than this response; skip the wholesale replace and let the next
      // poll converge (applying would visually revert the just-completed action)
      if (actionEpoch !== myEpoch) return
      // v205: merge poll-served network telemetry into the rings — but ONLY
      // when the engine socket is not delivering (engineless hosts). The
      // socket path (net:tick / log:line) stays authoritative when a real
      // engine is attached; the deterministic HTTP snapshot just fills the
      // rings so Network Monitor is alive everywhere. Server already trims
      // to the same ring caps the socket handlers enforce.
      const socketDelivering = get().engine.connected
      const netPatch: Partial<SocState> = {}
      if (!socketDelivering && data.netHistory?.length) netPatch.netHistory = data.netHistory
      if (!socketDelivering && data.logLines?.length) netPatch.logLines = data.logLines
      set((s) => ({
        ready: true,
        alerts: merged,
        catalogue: data.catalogue ?? s.catalogue,
        incidents: data.incidents,
        metrics: data.metrics,
        metricsHistory: data.metricsHistory ?? [],
        progress: data.progress,
        shift: data.shift,
        vm: data.vm,
        playbooks: data.playbooks,
        levels: data.levels,
        autoFeed: data.feed ?? s.autoFeed,
        ...netPatch,
      }))
      if (data.vm) drainVmEvents(data.vm, (sev, title) => get().pushNotif(sev, title))
    } catch {
      // server warming up — retry on next interval
    }
  },

  act: async (action) => {
    // 50x-upgrade (Part 1.3): transport-level duplicate-submit guard —
    // an IDENTICAL mutation (same type + alert/incident target) already in
    // flight is dropped instead of double-firing. The caller's own busy
    // flags stay the first line of defence; this covers the slow-tap /
    // double-click window and stalled-network re-clicks. The key is
    // deterministic from the action shape (never a secret, safe to log).
    const idemKey = typeof action?.type === 'string'
      ? `${action.type}:${(action as { alertId?: string }).alertId ?? (action as { incidentId?: string }).incidentId ?? ''}`
      : 'unknown'
    if (inFlightActions.has(idemKey)) return null
    inFlightActions.add(idemKey)
    try {
      const r = await fetch('/api/soc/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-btd-guide-mode': get().guideMode || 'guided' },
        body: JSON.stringify(typeof action?.type === 'string' && action.type === 'classify'
          ? { ...action, guideMode: (action as { guideMode?: string }).guideMode ?? get().guideMode }
          : action),
      })
      if (!r.ok) {
        // honest rollback path: the server refused (401/403/400/500) — surface
        // via the bell; the optimistic busy-flags in the UI release on return.
        get().pushNotif('crit', 'Action was not applied — the platform refused it. Check the alert state.')
        return null
      }
      const res = (await r.json()) as ActionResponse
      // merge deltas
      const patch: Partial<SocState> = {}
      if (res.alert) {
        patch.alerts = get().alerts.map((a) => (a.id === res.alert!.id ? res.alert! : a))
      }
      if (res.incidents) patch.incidents = res.incidents
      if (res.progress) patch.progress = res.progress
      if (res.metrics) patch.metrics = res.metrics
      if (res.shift) patch.shift = res.shift
      // invalidate any in-flight state snapshot taken BEFORE this action —
      // applying it would clobber this patch (see actionEpoch on refresh)
      actionEpoch += 1
      if (Object.keys(patch).length) set(patch)

      // zero-popup: action results are logged to the bell, never popped on screen
      if (res.newAchievements?.length) {
        for (const a of res.newAchievements) get().pushNotif('achievement', `Achievement unlocked: ${a}`)
      }
      if (res.message) {
        const sev: NotifSev =
          res.kind === 'good' || res.kind === 'achievement' ? 'ok'
          : res.kind === 'bad' ? 'crit'
          : 'info'
        get().pushNotif(sev, res.message)
      }
      if (res.progress) {
        // refresh to pick up playbook amendments, runbook authoring and scans
        if (action.type === 'playbook-add-step' || action.type === 'playbook-remove-step' || action.type === 'reset'
          || action.type === 'playbook-create' || action.type === 'playbook-delete' || action.type === 'playbook-move-step'
          || (typeof action.type === 'string' && action.type.startsWith('vm-'))) {
          void get().refresh()
        }
      }
      return res
    } catch {
      get().pushNotif('crit', 'Action failed — is the platform restarting?')
      return null
    } finally {
      // Part 1.3: always release the in-flight key — a refused/failed action
      // must not permanently block the button that sent it.
      inFlightActions.delete(idemKey)
    }
  },

  setIntensity: (key) => {
    // v203.3: without a companion engine there is nothing to retune — say
    // so instead of pretending the pill did something (the emit below was
    // a silent no-op with no socket on engineless hosts).
    if (get().engine.unavailable) {
      const feed = get().autoFeed
      if (feed?.active) {
        get().pushNotif('info', 'Auto feed active', `The built-in feed generates this host's queue at the ${feed.intensity} tier — the intensity pill needs the companion engine (SOC_ENGINE_URL).`)
        return
      }
      get().pushNotif('warn', 'Engine not attached', 'This host runs on the HTTP state feed — alert volume is engine-driven and inactive here.')
      return
    }
    // v69 FIX: the bare-string form is the GLOBAL tier change (admin-only
    // since v60 P1.2) — every analyst click was answered with 'forbidden'
    // and silently dropped. Send the per-session form the engine allows.
    socket?.emit('intensity:set', { key, sessionId: getSessionId() })
    get().pushNotif('info', `Engine intensity → ${key}`, 'Alert generation rate changes immediately.')
  },

  resetProgress: async () => {
    await get().act({ type: 'reset' })
    await get().refresh()
  },
}))
