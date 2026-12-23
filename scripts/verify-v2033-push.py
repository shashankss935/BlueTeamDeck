#!/usr/bin/env python3
"""v203.3 push verification — reconstruct the intended post-fix content from
the pre-fix workspace files + the recorded edit blocks, then byte-compare
against what actually landed on GitHub main (fetched via raw URLs).

The sandbox was recycled mid-push (source tree reverted, .next wiped), so
the local post-fix copies are gone. The pre-fix files are byte-identical
to the pre-edit state (sha256 blob check), which makes this replay exact.

Outputs per file: MATCH / DIFF (with the precise diff regions printed).
"""
import hashlib
import difflib
import sys

def blob_sha(data: bytes) -> str:
    h = hashlib.sha256()
    h.update(b"blob %d\x00" % len(data))
    h.update(data)
    return h.hexdigest()

def apply(old: bytes, pairs) -> bytes:
    cur = old
    for o, n in pairs:
        ob, nb = o.encode(), n.encode()
        if cur.count(ob) != 1:
            print(f"FATAL: old_str occurs {cur.count(ob)}x (need exactly 1)")
            sys.exit(1)
        cur = cur.replace(ob, nb)
    return cur

def report(name: str, intended: bytes, remote_path: str):
    remote = open(remote_path, "rb").read()
    if intended == remote:
        print(f"{name}: BYTE-EXACT MATCH  ({len(intended)} bytes, blob sha {blob_sha(intended)[:16]})")
        return True
    print(f"{name}: DIFF  (intended {len(intended)}B/{blob_sha(intended)[:16]} vs remote {len(remote)}B/{blob_sha(remote)[:16]})")
    il = intended.decode().splitlines()
    rl = remote.decode().splitlines()
    for line in list(difflib.unified_diff(il, rl, "intended", "remote", lineterm=""))[:40]:
        print("   ", line)
    return False

# ---------------- soc-client.ts ----------------
SC_PAIRS = [
("""interface EngineStatus {
  connected: boolean
  /** v65: has EVER connected this page session — distinguishes
   *  "engine not running / starting" from "connection dropped, reconnecting" */
  everConnected: boolean""",
"""interface EngineStatus {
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
  unavailable?: boolean"""),
("""let socket: Socket | null = null
let initialized = false""",
"""let socket: Socket | null = null
// v203.3: init() parks its startSocket closure here so reconnectEngine()
// can create the FIRST connection on a host that booted serverless (no
// socket object exists yet) after a probe says an engine is now attached.
let startEngineSocket: (() => void) | null = null
let initialized = false"""),
("""    const data = await r.json() as { ticket?: string }
    if (data.ticket) {
      cachedTicket = data.ticket
      onTicket?.(data.ticket)
    }
  } catch { /* platform warming up — the auth callback sends what we have */ }
}""",
"""    const data = await r.json() as { ticket?: string }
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
async function probeEngineUnavailable(): Promise<boolean> {
  try {
    const r = await fetch('/engine/?EIO=4&transport=polling', { cache: 'no-store' })
    return r.status === 503 && r.headers.get('x-soc-engine') === 'unavailable'
  } catch {
    return false
  }
}"""),
("""    // bounded ticket-first wait: 2.5 s max, then connect anyway (the
    // unauthorized handler above repairs a missing ticket)
    const ticketDeadline = Date.now() + 2500
    const waitForTicketThenConnect = () => {
      if (cachedTicket || get().engineTicket || Date.now() >= ticketDeadline) startSocket()
      else setTimeout(waitForTicketThenConnect, 150)
    }
    void refreshEngineTicket(sessionId, (t) => set({ engineTicket: t }))
    waitForTicketThenConnect()""",
"""    // v203.3: probe the /engine/ proxy BEFORE any socket or ticket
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
    void probeEngineUnavailable().then((noEngine) => {
      if (noEngine) {
        set({ engine: { ...get().engine, unavailable: true } })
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
    })"""),
("""  reconnectEngine: () => {
    const sessionId = getSessionId()
    void refreshEngineTicket(sessionId, (t) => {
      set({ engineTicket: t })
      socket?.connect()
    })
    if (cachedTicket) socket?.connect()
  },""",
"""  reconnectEngine: () => {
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
  },"""),
("""  setIntensity: (key) => {
    // v69 FIX: the bare-string form is the GLOBAL tier change (admin-only
    // since v60 P1.2) — every analyst click was answered with 'forbidden'
    // and silently dropped. Send the per-session form the engine allows.
    socket?.emit('intensity:set', { key, sessionId: getSessionId() })
    get().pushNotif('info', `Engine intensity → ${key}`, 'Alert generation rate changes immediately.')
  },""",
"""  setIntensity: (key) => {
    // v203.3: without a companion engine there is nothing to retune — say
    // so instead of pretending the pill did something (the emit below was
    // a silent no-op with no socket on engineless hosts).
    if (get().engine.unavailable) {
      get().pushNotif('warn', 'Engine not attached', 'This host runs on the HTTP state feed — alert volume is engine-driven and inactive here.')
      return
    }
    // v69 FIX: the bare-string form is the GLOBAL tier change (admin-only
    // since v60 P1.2) — every analyst click was answered with 'forbidden'
    // and silently dropped. Send the per-session form the engine allows.
    socket?.emit('intensity:set', { key, sessionId: getSessionId() })
    get().pushNotif('info', `Engine intensity → ${key}`, 'Alert generation rate changes immediately.')
  },"""),
("""  engine: {
    // v58: placeholder matches the engine's new default tier (advance) so
    // the sidebar selector doesn't flash "Normal" before the first status
    connected: false, everConnected: false, intensity: 'advance', intensityLabel: 'Advance', intensities: [], generated: 0, uptimeSec: 0, clients: 0,
  },""",
"""  engine: {
    // v58: placeholder matches the engine's new default tier (advance) so
    // the sidebar selector doesn't flash "Normal" before the first status
    connected: false, everConnected: false, unavailable: false, intensity: 'advance', intensityLabel: 'Advance', intensities: [], generated: 0, uptimeSec: 0, clients: 0,
  },"""),
]

# ---------------- soc-app.tsx ----------------
APP_PAIRS = [
("""        {/* Engine status — v21 CSS tooltip instead of the native one.
            v25: always names the ENGINE so the pill can't be misread as an
            alert/queue status (the bare "Offline" read like a case state). */}
        {/* v65: honest tri-state (Live / Reconnecting / Offline) — the old
            badge said "Engine Retrying" even when socket.io had given up.
            Click forces a reconnect (fresh ticket + immediate attempt). */}
        <button
          type="button"
          onClick={() => reconnectEngine()}
          className="tip hidden items-center gap-1.5 md:flex"
          data-tip={engine.connected
            ? 'Detection engine connected'
            : engine.everConnected
              ? 'Connection dropped — reconnecting automatically. Click to retry now.'
              : 'Engine not reachable. Start it with: npm run dev:all (or bun mini-services/soc-engine/index.ts). Click to retry now.'}
        >
          {engine.connected ? <Wifi className="h-3.5 w-3.5 animate-pulse-soft text-emerald-400" /> : <WifiOff className="h-3.5 w-3.5 text-red-400" />}
          <span className={cn('text-[10px] font-semibold uppercase tracking-wider', engine.connected ? 'text-emerald-400' : 'text-red-400')}>
            {engine.connected ? 'Engine Live' : engine.everConnected ? 'Engine Reconnecting' : 'Engine Offline'}
          </span>
        </button>""",
"""        {/* Engine status — v21 CSS tooltip instead of the native one.
            v25: always names the ENGINE so the pill can't be misread as an
            alert/queue status (the bare "Offline" read like a case state). */}
        {/* v65: honest tri-state (Live / Reconnecting / Offline) — the old
            badge said "Engine Retrying" even when socket.io had given up.
            Click forces a reconnect (fresh ticket + immediate attempt). */}
        {/* v203.3: fourth state — "HTTP Feed". Serverless hosts (Vercel)
            can never run the companion engine and the /engine/ probe says
            so; /api/soc/state polling keeps every workspace working.
            Render that truth in amber instead of a permanent red
            "Engine Offline" — red is for failures, this is a
            configuration. Click re-probes for an attached engine. */}
        <button
          type="button"
          onClick={() => reconnectEngine()}
          className="tip hidden items-center gap-1.5 md:flex"
          data-tip={engine.connected
            ? 'Detection engine connected'
            : engine.unavailable
              ? 'No companion engine on this host (serverless) — live state arrives via HTTP polling; every workspace still works. Attach a remote engine with SOC_ENGINE_URL for the realtime feed. Click to re-check.'
              : engine.everConnected
                ? 'Connection dropped — reconnecting automatically. Click to retry now.'
                : 'Engine not reachable. Start it with: npm run dev:all (or bun mini-services/soc-engine/index.ts). Click to retry now.'}
        >
          {engine.connected
            ? <Wifi className="h-3.5 w-3.5 animate-pulse-soft text-emerald-400" />
            : engine.unavailable
              ? <Activity className="h-3.5 w-3.5 text-amber-400" />
              : <WifiOff className="h-3.5 w-3.5 text-red-400" />}
          <span className={cn('text-[10px] font-semibold uppercase tracking-wider',
            engine.connected ? 'text-emerald-400' : engine.unavailable ? 'text-amber-400' : 'text-red-400')}>
            {engine.connected ? 'Engine Live' : engine.unavailable ? 'HTTP Feed' : engine.everConnected ? 'Engine Reconnecting' : 'Engine Offline'}
          </span>
        </button>"""),
("""              <span className="min-w-0 flex-1 truncate">
                <span className="font-mono text-cyan-300/90">{engine.generated}</span> alerts · <span className="font-mono text-cyan-300/90">{fmtDur(engine.uptimeSec)}</span>
                {engine.mix && engine.mix.noise + engine.mix.attack + engine.mix.campaign > 0 ? (
                  <span className="text-zinc-600"> · {engine.mix.noise}N/{engine.mix.attack}A/{engine.mix.campaign}C</span>
                ) : null}
              </span>""",
"""              <span className="min-w-0 flex-1 truncate" title={engine.unavailable ? 'Serverless host: no companion engine — live state arrives via HTTP polling. Attach a remote engine with SOC_ENGINE_URL for the realtime feed.' : undefined}>
                {engine.unavailable ? (
                  <span className="text-amber-400/80">no companion engine · HTTP feed</span>
                ) : (
                  <>
                    <span className="font-mono text-cyan-300/90">{engine.generated}</span> alerts · <span className="font-mono text-cyan-300/90">{fmtDur(engine.uptimeSec)}</span>
                  </>
                )}
                {engine.mix && engine.mix.noise + engine.mix.attack + engine.mix.campaign > 0 ? (
                  <span className="text-zinc-600"> · {engine.mix.noise}N/{engine.mix.attack}A/{engine.mix.campaign}C</span>
                ) : null}
              </span>"""),
("""                <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-zinc-600">Detection Engine</div>
                <div>generated <span className="font-mono text-cyan-300/90">{engine.generated}</span> alerts</div>""",
"""                <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-zinc-600">Detection Engine</div>
                {/* v203.3: engineless hosts get the explanation, not a wall
                    of zeros that reads like a dead engine */}
                {engine.unavailable ? (
                  <div className="mb-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-1 leading-snug text-amber-300">No companion engine on this host (serverless) — the platform streams live state over HTTP. Attach a remote engine via SOC_ENGINE_URL for the realtime feed.</div>
                ) : null}
                <div>generated <span className="font-mono text-cyan-300/90">{engine.generated}</span> alerts</div>"""),
]

# ---------------- home-view.tsx ----------------
HV_PAIRS = [
("""              <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-1',
                engine.connected ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-red-500/30 bg-red-500/10 text-red-400')}>
                <span className={cn('h-1.5 w-1.5 rounded-full', engine.connected ? 'animate-pulse-soft bg-emerald-400' : 'bg-red-400')} />
                {engine.connected ? 'Engine live' : engine.everConnected ? 'Engine reconnecting' : 'Engine offline'}
              </span>""",
"""              {/* v203.3: fourth honest state — serverless hosts have no
                  companion engine by configuration; /api/soc/state polling
                  keeps the floor live. Amber, not red: configuration, not
                  failure. */}
              <span
                title={engine.unavailable ? 'No companion engine on this serverless host — live state arrives via HTTP polling. Attach a remote engine with SOC_ENGINE_URL for the realtime feed.' : undefined}
                className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-1',
                  engine.connected
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                    : engine.unavailable
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                      : 'border-red-500/30 bg-red-500/10 text-red-400')}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full',
                  engine.connected ? 'animate-pulse-soft bg-emerald-400'
                  : engine.unavailable ? 'bg-amber-400'
                  : 'bg-red-400')} />
                {engine.connected ? 'Engine live' : engine.unavailable ? 'HTTP feed' : engine.everConnected ? 'Engine reconnecting' : 'Engine offline'}
              </span>"""),
]

def main():
    ok = True
    pre_sc = open("/tmp/pre-soc-client.ts", "rb").read()
    intended_sc = apply(pre_sc, SC_PAIRS)
    open("/tmp/intended-soc-client.ts", "wb").write(intended_sc)
    print(f"soc-client.ts intended blob sha: {blob_sha(intended_sc)} (canonical was 36e93fbd646df352...)")
    ok &= report("soc-client.ts", intended_sc, "/tmp/remote-soc-client.ts")

    pre_app = open("/tmp/pre-soc-app.tsx", "rb").read()
    intended_app = apply(pre_app, APP_PAIRS)
    open("/tmp/intended-soc-app.tsx", "wb").write(intended_app)
    ok &= report("soc-app.tsx", intended_app, "/tmp/remote-soc-app.tsx")

    pre_hv = open("/tmp/pre-home-view.tsx", "rb").read()
    intended_hv = apply(pre_hv, HV_PAIRS)
    open("/tmp/intended-home-view.tsx", "wb").write(intended_hv)
    ok &= report("home-view.tsx", intended_hv, "/tmp/remote-home-view.tsx")

    print("\nOVERALL:", "ALL MATCH" if ok else "DRIFT FOUND — repair needed")

main()
