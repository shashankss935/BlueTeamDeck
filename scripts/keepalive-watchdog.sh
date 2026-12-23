#!/usr/bin/env bash
# v226b — keep-alive watchdog: loop forever, every 60s:
#   healthy → touch heartbeat; down → run site-up.sh (which restores
#   EVERYTHING: source tree, build, processes) and log the outcome.
# Designed to be started with nohup + disown; survives the agent turn
# as long as the sandbox instance lives. It cannot prevent the
# PLATFORM recycling an idle sandbox (nothing inside can) — it
# guarantees the site self-heals for every failure that happens
# while the sandbox lives, and site-up.sh rebuilds from scratch
# after a recycle in ~1 command.
cd "$(dirname "$0")/.."
mkdir -p /home/z/my-project
HB=/tmp/keepalive-heartbeat
LOG=/tmp/keepalive-watchdog.log
echo "[$(date -u +%FT%TZ)] watchdog start (pid $$)" >> "$LOG"
while true; do
  if curl -s --connect-timeout 2 "http://127.0.0.1:3000/api/v1/health" 2>/dev/null | grep -q '"engine":"up"'; then
    : > "$HB"   # heartbeat: stack healthy at this second
  else
    echo "[$(date -u +%FT%TZ)] stack down — invoking site-up.sh" >> "$LOG"
    bash scripts/site-up.sh >> "$LOG" 2>&1
  fi
  sleep 60
done
