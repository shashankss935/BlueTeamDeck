#!/usr/bin/env bash
# v65b — production start = FULL STACK: supervised detection engine +
# the Next standalone server. Same supervision contract as dev
# (adopt-or-spawn, infinite restart, insecure-dev warning without tokens).
# Server-only escape hatch:   npm run start:web
#
# v69c: the token pair is generated HERE, once, and exported to BOTH
# halves of the stack. The v65-v69b bug: the supervisor exported
# SOC_ALLOW_INSECURE_DEV=1 to the engine child only — the web server
# inherited NEITHER a token NOR the insecure-dev flag, so its ingest
# route answered 503 "ingest disabled" on every push. The engine ran
# fine and the browser saw live socket alerts, but the server-side
# store (what /api/soc/state serves and what survives restarts) never
# grew — the queue showed a stale snapshot. A boot-generated random
# pair fixes it with NO insecure-dev anywhere: fresh each boot, shared
# by both processes, never written to disk.
set -u
cd "$(dirname "$0")/.."

# v69c: generate the token pair for this boot when the operator did not
# provide one. Same contract as the supervisor's guard: BOTH or NEITHER
# — a half-set pair still fails closed below.
if [ -z "${SOC_INGEST_TOKEN:-}" ] && [ -z "${SOC_ENGINE_SECRET:-}" ]; then
  export SOC_INGEST_TOKEN="$(head -c 32 /dev/urandom | sha256sum | cut -d' ' -f1)"
  export SOC_ENGINE_SECRET="$(head -c 32 /dev/urandom | sha256sum | cut -d' ' -f1)"
  echo "[stack] generated boot-time SOC_INGEST_TOKEN + SOC_ENGINE_SECRET pair (fresh every boot, not persisted)"
elif [ -n "${SOC_INGEST_TOKEN:-}" ] && [ -n "${SOC_ENGINE_SECRET:-}" ]; then
  echo "[stack] using operator-provided SOC_INGEST_TOKEN + SOC_ENGINE_SECRET"
else
  echo "[stack] FATAL: partial token config — set BOTH SOC_INGEST_TOKEN and SOC_ENGINE_SECRET, or NEITHER" >&2
  exit 1
fi

# v67: bound log growth — truncate engine.log before appending once it
# passes ~50MB (the supervisor log is append-only and grows forever).
[ -f engine.log ] && [ "$(stat -c%s engine.log 2>/dev/null || echo 0)" -gt 52428800 ] && : > engine.log

# v71 any-environment: the supervisor itself is plain ESM — run it with
# Bun when available, otherwise plain Node. (The ENGINE runtime inside
# the supervisor is detected separately; see engine-supervisor.mjs.)
if command -v bun >/dev/null 2>&1; then
  bun scripts/engine-supervisor.mjs >> engine.log 2>&1 &
else
  node scripts/engine-supervisor.mjs >> engine.log 2>&1 &
fi
SUP_PID=$!
# v67: preserve $? — a hard `exit 0` in the EXIT trap used to swallow an
# exit 1 from the script body (nobody was told the stack failed to boot).
cleanup() { rc=$?; kill "$SUP_PID" "${WEB_PID:-}" 2>/dev/null; exit "$rc"; }
trap cleanup INT TERM EXIT
# v67: fail loudly when the supervisor dies at launch (e.g. the v67
# partial-token guard exits) — the platform must not silently boot into
# "Engine Offline" with nobody told why.
sleep 1
if ! kill -0 "$SUP_PID" 2>/dev/null; then
  echo "FATAL: engine supervisor died at launch — see engine.log" >&2
  exit 1
fi

# v85b: supervise the WEB server too. The old tail ran the standalone
# server in the foreground — an OOM kill of the bun process (this
# sandbox runs 3.9GB with no swap; the server was killed at ~1.4GB RSS)
# ended the whole stack: the EXIT trap tore down the engine and nothing
# came back until the next recycle. Same contract as the engine half:
# restart on death, bounded backoff, crash-loop circuit breaker. The
# loop keeps running as long as THIS script does (it is the foreground
# process the recycle hook manages).
# v86 fix: the server runs as a TRACKED background child (WEB_PID) and
# the EXIT trap kills it — killing the stack script used to orphan the
# port-holding server, and the next boot lost the bind race to the
# orphan (EADDRINUSE "crash loop"). Plus a pre-flight port check.
web_server_loop() {
  local attempts=0
  local sleep_s=2
  local started_at
  # v86: fail fast when another process already answers on :3000 (an
  # orphaned server from a previous stack) — the loop would otherwise
  # burn its 5 attempts racing the orphan and report a false "crash loop".
  if curl -s -o /dev/null --connect-timeout 1 "http://127.0.0.1:3000/" 2>/dev/null; then
    echo "[stack] FATAL: port 3000 already answers — an old web server is still alive. Kill it (pkill -f 'standalone/server.js'; pkill -f 'bun --smol') and restart the stack." >&2
    exit 1
  fi
  # v71 any-environment: prefer `bun --smol` (more frequent GC — keeps
  # the standalone server's heap far from small-memory OOM ceilings),
  # fall back to plain `node` when Bun is not installed. The standalone
  # server.js is pure CommonJS output — Node runs it identically.
  if command -v bun >/dev/null 2>&1; then
    web_cmd=(bun --smol .next/standalone/server.js)
  else
    web_cmd=(node .next/standalone/server.js)
  fi
  while true; do
    echo "[stack] starting web server (attempt $((attempts + 1)), runtime: ${web_cmd[0]})"
    started_at=$(date +%s)
    NODE_ENV=production "${web_cmd[@]}" >> server.log 2>&1 &
    WEB_PID=$!
    wait "$WEB_PID"
    local rc=$?
    WEB_PID=""
    # a run that lasted >10 minutes counts as healthy — reset the
    # crash-loop counter so an occasional OOM never trips the breaker
    if [ $(( $(date +%s) - started_at )) -ge 600 ]; then
      attempts=0
      sleep_s=2
    fi
    attempts=$((attempts + 1))
    if [ "$rc" -eq 0 ]; then
      echo "[stack] web server exited cleanly — stopping the stack"
      kill "$SUP_PID" 2>/dev/null
      exit 0
    fi
    # circuit breaker: 5 fast deaths = crash loop (bad build, missing db,
    # or — before the v86 pre-flight — a bind race with an orphan)
    if [ "$attempts" -ge 5 ]; then
      echo "[stack] FATAL: web server crash loop (5 deaths) — giving up. Last lines of server.log:" >&2
      tail -n 20 server.log >&2
      exit 1
    fi
    echo "[stack] web server died (rc=$rc) — restarting in ${sleep_s}s" >&2
    sleep "$sleep_s"
    # exponential backoff capped at 30s
    if [ "$sleep_s" -lt 30 ]; then sleep_s=$((sleep_s * 2)); fi
  done
}
WEB_PID=""
web_server_loop
