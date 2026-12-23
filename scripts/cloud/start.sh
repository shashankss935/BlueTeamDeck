#!/bin/bash
# BlueTeamDeck cloud start (v202 security hardening).
# Runs on the ZCode Sites runtime: /app (read-mostly), $DATA_DIR (writable),
# port 3000 exposed to the edge; the SOC engine is a PRIVATE loopback service.
#
# Posture, in one comment:
#   • every response carries CSP / HSTS / frame-deny / nosniff headers
#     (src/middleware.ts) — set by the web server, enforced by the browser
#   • the engine binds 127.0.0.1 only; its ONLY client is the same-origin
#     /engine/ proxy inside the web app. The public origin never reaches it.
#   • engine + web authenticate to each other with per-BOOT random tokens
#     (SOC_INGEST_TOKEN / SOC_ENGINE_SECRET, regenerated every start)
#   • engine runtime state (outbox, memory) goes under $DATA_DIR — the only
#     writable path the runtime guarantees
#   • DATABASE_URL points at $DATA_DIR so Prisma never writes into /app
set -u
cd "$(dirname "$0")"

DATA_DIR="${DATA_DIR:-/tmp/btd-data}"
mkdir -p "$DATA_DIR"

# ---- Prisma/SQLite: copy the shipped DB to the writable dir on first boot
if [ ! -f "$DATA_DIR/custom.db" ]; then
  cp db/custom.db "$DATA_DIR/custom.db"
fi
export DATABASE_URL="file:$DATA_DIR/custom.db"

# ---- engine runtime state under $DATA_DIR (outbox + memory survive restarts)
export SOC_ENGINE_STATE_DIR="$DATA_DIR/engine-state"
mkdir -p "$SOC_ENGINE_STATE_DIR"

# ---- v69c-style boot token pair (fresh every boot, shared by engine + web)
export SOC_INGEST_TOKEN="$(head -c 32 /dev/urandom | sha256sum | cut -d' ' -f1)"
export SOC_ENGINE_SECRET="$(head -c 32 /dev/urandom | sha256sum | cut -d' ' -f1)"

# ---- v202: the engine is loopback-only; its allowed-origin list is moot
#      (the proxy strips Origin), but pin it to the web app anyway so a
#      misconfigured proxy cannot open it to the world.
export SOC_ENGINE_BIND="127.0.0.1"
export SOC_ALLOWED_ORIGINS="http://localhost:3000,http://127.0.0.1:3000"

exec node supervisor.mjs
