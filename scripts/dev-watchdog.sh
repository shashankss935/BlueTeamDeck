#!/usr/bin/env bash
# dev-watchdog.sh — keep the Next dev server alive through long audit/gate
# runs. Checks every 20s; restarts (nuking .next only when the server is
# unresponsive AND the log shows a compile fault) and appends to the log.
cd /home/z/my-project
while true; do
  if ! curl -s -o /dev/null --max-time 8 http://127.0.0.1:3000/; then
    if ! pgrep -f "next-server" > /dev/null; then
      echo "[watchdog $(date +%H:%M:%S)] server down — restarting" >> /tmp/watchdog.log
      DATABASE_URL="file:/home/z/my-project/db/custom.db" SOC_ALLOW_INSECURE_DEV=1 nohup npx next dev -p 3000 >> /tmp/next-dev.log 2>&1 &
      sleep 25
    fi
  fi
  sleep 20
done
