#!/usr/bin/env bash
# restore-stack.sh — one-command restore of the CyberRange SOC stack.
# The sandbox recycles processes between agent messages; this brings the
# platform (:3000) and the detection engine (:3004) back in the SAFE order:
# platform FIRST so the engine's ingest pushes always have a target.
set -u
cd /home/z/my-project

# 1. clear any stale wrappers before binding
pkill -f 'next dev' 2>/dev/null; pkill -f 'standalone/server.js' 2>/dev/null; pkill -f 'soc-engine/index.ts' 2>/dev/null
sleep 1

# 2. platform first — production standalone build when present (fast, no
#    compile stalls), dev server as fallback
if [ -f .next/standalone/server.js ]; then
  setsid nohup env NODE_ENV=production PORT=3000 bun .next/standalone/server.js > server.log 2>&1 &
  echo "[restore] starting PRODUCTION platform :3000 (logs: server.log)"
else
  setsid nohup bun run dev > dev.log 2>&1 &
  echo "[restore] starting DEV platform :3000 (logs: dev.log)"
fi

# 3. wait for :3000 to answer
up=0
for i in $(seq 1 60); do
  curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:3000/ 2>/dev/null | grep -q 200 && { up=1; break; }
  sleep 2
done
[ "$up" = 1 ] && echo "[restore] platform is UP" || echo "[restore] WARNING: platform did not answer within 120s — check server.log/dev.log"

# 4. engine second — from source, NO --hot (hot reload restarts the engine
#    whenever platform shared files change, which killed the feed once)
cd mini-services/soc-engine
setsid nohup bun run index.ts > engine.log 2>&1 &
cd /home/z/my-project
echo "[restore] starting engine :3004 (logs: mini-services/soc-engine/engine.log)"

# 5. report
for i in $(seq 1 15); do
  curl -s -o /dev/null --max-time 3 http://localhost:3004/ 2>/dev/null && break
  sleep 1
done
echo "[restore] platform :3000 -> HTTP $(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/)"
curl -s -o /dev/null --max-time 3 http://localhost:3004/ >/dev/null 2>&1 && echo "[restore] engine   :3004 -> listening" || echo "[restore] engine   :3004 -> NOT ANSWERING (check engine.log)"
