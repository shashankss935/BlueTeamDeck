#!/usr/bin/env bash
# v226 — site-up.sh: idempotent "make the site answer on :3000" command.
#
# WHY: the sandbox platform recycles idle sandboxes (processes die, git
# rolls back, node_modules/.next may vanish). This script brings the
# whole thing back from ANY of those states — it is safe to run when
# the stack is already up (does nothing), when only the processes died
# (restarts), or after a full recycle (restores + rebuilds + starts).
#
# Called by the keep-alive cron job every 10 minutes and by humans:
#   bash scripts/site-up.sh
#
# Contract: exit 0 + "SITE-UP" on the last line when 200 on /.
set -u
cd "$(dirname "$0")/.."
LOG=/tmp/site-up.log
log() { echo "[$(date +%H:%M:%S)] $*" >> "$LOG"; }

# 0) already up? do nothing (idempotent)
if curl -s -o /dev/null --connect-timeout 2 "http://127.0.0.1:3000/" &&
   ! curl -s "http://127.0.0.1:3000/api/v1/health" | grep -q '"engine":"up"'; then
  # web answers but engine is down — engine comes up with the stack
  # supervisor; only a full restart heals it. Fall through to restart.
  log "web up but engine down — restarting stack"
  pkill -f "start-with-engine" 2>/dev/null; pkill -f "engine-supervisor" 2>/dev/null
  pkill -f "bun --smol" 2>/dev/null; pkill -f "soc-engine" 2>/dev/null
  pkill -f "standalone/server.js" 2>/dev/null; pkill -f "next-server" 2>/dev/null
  sleep 3
elif curl -s -o /dev/null --connect-timeout 2 "http://127.0.0.1:3000/" &&
     curl -s "http://127.0.0.1:3000/api/v1/health" | grep -q '"engine":"up"'; then
  log "stack already healthy — nothing to do"
  echo "SITE-UP"
  exit 0
fi

log "stack down — bringing it back"

# 1) kill leftovers (orphans hold the port and poison the next bind)
pkill -f "start-with-engine" 2>/dev/null; pkill -f "engine-supervisor" 2>/dev/null
pkill -f "bun --smol" 2>/dev/null; pkill -f "soc-engine" 2>/dev/null
pkill -f "standalone/server.js" 2>/dev/null; pkill -f "next-server" 2>/dev/null
sleep 3

# 2) source tree intact? (recycle can roll the tree back)
if ! node node_modules/typescript/lib/tsc.js --noEmit > /tmp/tsc-check.txt 2>&1; then
  # v203: restore from the NEWEST source snapshot (build-source-snapshot.sh
  # writes one per release; the old 2026-12-09 zip is a last-resort fallback)
  SNAP="$(ls -1t download/BlueTeamDeck-Source-ONLY-*.zip 2>/dev/null | head -1)"
  [ -z "$SNAP" ] && SNAP="download/BlueTeamDeck-Source-ONLY-2026-12-09.zip"
  log "tsc failed — restoring source tree from $SNAP"
  if [ -f "$SNAP" ]; then
    unzip -o -q "$SNAP" "src/*" "tests/*" "docs/*" "mini-services/*" "prisma/*" \
      "db/custom.db" "scripts/*" "package.json" "package-lock.json" "bun.lock" \
      "tsconfig.json" "next.config.ts" "eslint.config.mjs" "postcss.config.mjs" \
      "components.json" ".env.example" ".gitignore" ".vercelignore" "README.md" \
      "RUN-LOCALLY.md" -d .
    node node_modules/prisma/build/index.js generate >> "$LOG" 2>&1
    node node_modules/prisma/build/index.js db push --skip-generate >> "$LOG" 2>&1
  else
    log "FATAL: no source zip to restore from"
    exit 1
  fi
fi

# 3) node_modules intact?
if [ ! -x node_modules/.bin/tsc ]; then
  log "node_modules missing — npm ci"
  npm ci >> "$LOG" 2>&1 || npm install >> "$LOG" 2>&1
fi

# 4) build intact? (standalone + its static assets + public)
if [ ! -f .next/standalone/server.js ] || [ ! -d .next/standalone/.next/static ] || [ ! -d .next/standalone/public ]; then
  log "standalone build incomplete — rebuilding (full script, CSS copy steps included)"
  npm run build >> "$LOG" 2>&1
fi

# 5) start the stack (supervised web+engine)
nohup bash scripts/start-with-engine.sh >> /tmp/stack-keepalive.log 2>&1 &

# 6) wait up to 90s for web+engine
for i in $(seq 1 45); do
  if curl -s -o /dev/null --connect-timeout 2 "http://127.0.0.1:3000/" && \
     curl -s "http://127.0.0.1:3000/api/v1/health" | grep -q '"engine":"up"'; then
    log "SITE-UP after ~$((i*2))s"
    echo "SITE-UP"
    exit 0
  fi
  sleep 2
done
log "FATAL: stack did not come up within 90s — see /tmp/stack-keepalive.log"
exit 1
