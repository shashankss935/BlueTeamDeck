#!/usr/bin/env bash
# v65b — dev = FULL STACK: supervised detection engine + next dev.
# The engine no longer depends on remembering a second command: the
# supervisor (scripts/engine-supervisor.mjs) adopts an already-running
# engine or spawns/restarts one forever. Platform-only escape hatch:
#   npm run dev:web
set -u
cd "$(dirname "$0")/.."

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
cleanup() { rc=$?; kill "$SUP_PID" 2>/dev/null; exit "$rc"; }
trap cleanup INT TERM EXIT
# v67: fail loudly when the supervisor dies at launch (e.g. the v67
# partial-token guard exits) — the platform must not silently boot into
# "Engine Offline" with nobody told why.
sleep 1
if ! kill -0 "$SUP_PID" 2>/dev/null; then
  echo "FATAL: engine supervisor died at launch — see engine.log" >&2
  exit 1
fi

npm run dev:web
