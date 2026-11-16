'use client'

// ============================================================
// SOC Simulator — client store (zustand) + engine WebSocket
// ============================================================

import { create } from 'zustand'
import { io, type Socket } from 'socket.io-client'
import type { AlertView, Incident, Metrics, Progress, ShiftState, VmWireState, VmFindingDetail } from '@/lib/soc/store'
import type { CatalogueSummary } from '@/lib/soc/catalogue'
import type { PublicAlert } from '@/lib/soc/shared/ids'
import { cueCriticalAlert } from '@/lib/soc/audio-cue'
import type { PlaybookStep } from '@/lib/soc/playbooks'
import type { TrainingSelection } from '@/lib/soc/training/types'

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

export type SocView =
  | 'home' | 'dashboard' | 'triage' | 'incidents' | 'network' | 'intel'
  | 'vulns' | 'playbooks' | 'terminal' | 'academy' | 'career' | 'training'
  | 'detections' | 'frameworks' | 'aar' | 'hunt' | 'mail'
  | 'coldcase' | 'interview'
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
  playbooks: Array<{ id: string; steps: PlaybookStep[] }>
  catalogue?: CatalogueSummary
  levels: Array<{ min: number; name: string; role: string }>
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
}

interface SocState {
  ready: boolean
  view: SocView
  setView: (v: SocView) => void

  /** Academy "Practice in the SOC" lab preset — consumed once by the Training Lab on mount */
  trainingPreset: TrainingSelection | null
  setTrainingPreset: (p: TrainingSelection | null) => void

  /** v26 Career→Academy deep link — consumed once by AcademyView on mount:
   *  opens a specific exam, or a track at a specific lesson (module chip). */
  academySeed: { examId?: string; lessonId?: string; trackCode?: string } | null
  setAcademySeed: (s: { examId?: string; lessonId?: string; trackCode?: string } | null) => void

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
  /** v65: manual reconnect — fresh ticket + immediate connect attempt */
  reconnectEngine: () => void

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

export const useSoc = create<SocState>((set, get) => ({
  ready: false,
  // v37: the platform boots into a proper Home landing view — the
  // Command Center is one click away, not the first thing you hit.
  view: 'home',
  setView: (v) => set({ view: v }),

  trainingPreset: null,
  setTrainingPreset: (p) => set({ trainingPreset: p }),

  academySeed: null,
  setAcademySeed: (s) => set({ academySeed: s }),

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
  engine: {
    // v58: placeholder matches the engine's new default tier (advance) so
    // the sidebar selector doesn't flash "Normal" before the first status
    connected: false, everConnected: false, intensity: 'advance', intensityLabel: 'Advance', intensities: [], generated: 0, uptimeSec: 0, clients: 0,
  },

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
        auth: (cb) => cb({ ticket: cachedTicket ?? get().engineTicket ?? undefined, sessionId }),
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
        if (!existing) {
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
      const hist = [...get().netHistory, tick]
      if (hist.length > 90) hist.shift()
      set({ netHistory: hist })
    })

    socket.on('log:line', (line: LogLine) => {
      const lines = [...get().logLines, line]
      if (lines.length > 120) lines.shift()
      set({ logLines: lines })
    })

    socket.on('log:backlog', (lines: LogLine[]) => {
      if (Array.isArray(lines) && lines.length) set({ logLines: lines.slice(-120) })
    })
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

    // laptop woke / tab returned while disconnected: try now, not at the
    // next backoff tick
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !get().engine.connected) get().reconnectEngine()
      })
    }

    void refresh()
    // Poll: every 3s until the first successful refresh (so a flaky/slow link
    // recovers quickly instead of hanging on "Connecting"), then every 10s.
    // v57: a hidden tab skips ticks entirely (the socket still delivers
    // real-time events the moment it matters) — a background tab used to
    // burn a /api/soc/state round-trip every 3–10 s forever.
    let lastRefreshAt = Date.now()
    setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      const now = Date.now()
      if (get().ready && now - lastRefreshAt < 10000) return
      lastRefreshAt = now
      void refresh()
    }, 3000)
  },

  reconnectEngine: () => {
    const sessionId = getSessionId()
    void refreshEngineTicket(sessionId, (t) => {
      set({ engineTicket: t })
      socket?.connect()
    })
    if (cachedTicket) socket?.connect()
  },

  refresh: async () => {
    const myEpoch = actionEpoch
    try {
      // hard 15s cap — a stalled tunnel must never block the boot forever
      const ctrl = new AbortController()
      const abortTimer = setTimeout(() => ctrl.abort(), 15000)
      const r = await fetch('/api/soc/state', { cache: 'no-store', signal: ctrl.signal })
      clearTimeout(abortTimer)
      if (!r.ok) return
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
      set({
        ready: true,
        alerts: merged,
        catalogue: data.catalogue ?? get().catalogue,
        incidents: data.incidents,
        metrics: data.metrics,
        metricsHistory: data.metricsHistory ?? [],
        progress: data.progress,
        shift: data.shift,
        vm: data.vm,
        playbooks: data.playbooks,
        levels: data.levels,
      })
      if (data.vm) drainVmEvents(data.vm, (sev, title) => get().pushNotif(sev, title))
    } catch {
      // server warming up — retry on next interval
    }
  },

  act: async (action) => {
    try {
      const r = await fetch('/api/soc/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(action),
      })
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
        // refresh to pick up playbook amendments, VM lifecycle changes and scans
        if (action.type === 'playbook-add-step' || action.type === 'playbook-remove-step' || action.type === 'reset'
          || (typeof action.type === 'string' && action.type.startsWith('vm-'))) {
          void get().refresh()
        }
      }
      return res
    } catch {
      get().pushNotif('crit', 'Action failed — is the platform restarting?')
      return null
    }
  },

  setIntensity: (key) => {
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
