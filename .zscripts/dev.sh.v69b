#!/bin/bash

set -euo pipefail

# ============================================================
# Sandbox recycle boot (v69b). The zcode driver re-runs this script
# whenever the sandbox recycles, and it resets HEAD to main first.
# The old version booted plain `next dev` from main — every recycle
# threw away the feature work, started NO detection engine (the
# engine's fail-closed token guard exits without SOC_INGEST_TOKEN),
# and the site sat on "Engine Retrying" with no Alert Volume pills.
#
# Now this script boots the REAL stack:
#   1. checkout the feature branch (the driver resets HEAD to main,
#      but branch refs survive a recycle — v69 lives on the branch);
#   2. build-if-stale: reuse the committed production bundle when
#      fresh, rebuild only when sources are newer than the stamp;
#   3. start scripts/start-with-engine.sh — the supervised engine
#      (adopt-or-spawn, infinite restart) + the Next standalone
#      server, one process tree, always together.
#
# LOCAL DEV: run `bun run dev` + `bash scripts/dev-with-engine.sh`
# yourself — this script is the recycle path, not the dev loop.
# ============================================================

# 获取脚本所在目录（.zscripts）; 使用 $0 获取脚本路径（与 build.sh 保持一致）
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# The feature branch that carries the review work (v61+). Update this
# line when the branch merges or is renamed — it is the single knob.
FEATURE_BRANCH="review/v60-v63"

log_step_start() {
	local step_name="$1"
	echo "=========================================="
	echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting: $step_name"
	echo "=========================================="
	export STEP_START_TIME
	STEP_START_TIME=$(date +%s)
}

log_step_end() {
	local step_name="${1:-Unknown step}"
	local end_time=$(date +%s)
	local duration=$((end_time - STEP_START_TIME))
	echo "=========================================="
	echo "[$(date '+%Y-%m-%d %H:%M:%S')] Completed: $step_name"
	echo "[LOG] Step: $step_name | Duration: ${duration}s"
	echo "=========================================="
	echo ""
}

wait_for_service() {
	local host="$1"
	local port="$2"
	local service_name="$3"
	local max_attempts="${4:-60}"
	local attempt=1

	echo "Waiting for $service_name to be ready on $host:$port..."

	while [ "$attempt" -le "$max_attempts" ]; do
		if curl -s --connect-timeout 2 --max-time 5 "http://$host:$port" >/dev/null 2>&1; then
			echo "$service_name is ready!"
			return 0
		fi

		echo "Attempt $attempt/$max_attempts: $service_name not ready yet, waiting..."
		sleep 1
		attempt=$((attempt + 1))
	done

	echo "ERROR: $service_name failed to start within $max_attempts seconds"
	return 1
}

cd "$PROJECT_DIR"

if ! command -v bun >/dev/null 2>&1; then
	echo "ERROR: bun is not installed or not in PATH"
	exit 1
fi

# ------------------------------------------------------------
# 1. Feature branch checkout (the recycle resets HEAD to main; the
#    branch refs survive). Never merge — just work on the branch.
# ------------------------------------------------------------
log_step_start "checkout feature branch"
if git rev-parse --verify --quiet "$FEATURE_BRANCH" >/dev/null 2>&1; then
	CUR="$(git branch --show-current 2>/dev/null || true)"
	if [ "$CUR" != "$FEATURE_BRANCH" ]; then
		# a half-merged index (e.g. db/custom.db from the driver's
		# hard reset) blocks checkout — resolve with ours, then switch
		if ! git checkout "$FEATURE_BRANCH" >/dev/null 2>&1; then
			echo "[GIT] index blocked checkout — resolving conflicts with --ours and retrying"
			git checkout --ours db/custom.db 2>/dev/null || true
			git add db/custom.db 2>/dev/null || true
			git checkout "$FEATURE_BRANCH"
		fi
	fi
	echo "[GIT] on branch: $(git branch --show-current)"
else
	echo "[GIT] WARNING: $FEATURE_BRANCH not found — staying on $(git branch --show-current 2>/dev/null || detached)"
fi
log_step_end "checkout feature branch"

# ------------------------------------------------------------
# 2. Dependencies + database (same as before)
# ------------------------------------------------------------
log_step_start "bun install"
echo "[BUN] Installing dependencies..."
bun install
log_step_end "bun install"

log_step_start "bun run db:push"
echo "[BUN] Setting up database..."
bun run db:push
log_step_end "bun run db:push"

# ------------------------------------------------------------
# 3. Build-if-stale. The production bundle (.next/standalone) is
#    wiped on some recycles; the STAMP file records the commit +
#    time of the last good build. Reuse it when fresh, rebuild only
#    when missing or older than the working tree's tracked sources.
# ------------------------------------------------------------
log_step_start "production build (if stale)"
STAMP="$PROJECT_DIR/.next/.build-stamp"
NEED_BUILD=0
if [ ! -f "$PROJECT_DIR/.next/standalone/server.js" ] || [ ! -f "$STAMP" ]; then
	NEED_BUILD=1
else
	# rebuild when any tracked source is newer than the stamp
	if [ -n "$(find src mini-services public -newer "$STAMP" -print -quit 2>/dev/null)" ]; then
		NEED_BUILD=1
		echo "[BUILD] sources newer than the last build stamp — rebuilding"
	fi
fi
if [ "$NEED_BUILD" = "1" ]; then
	echo "[BUILD] building production bundle..."
	bun run build
	date +%s > "$STAMP"
	echo "[BUILD] stamped $(git rev-parse --short HEAD 2>/dev/null || echo n/a) at $(date '+%F %T')"
else
	echo "[BUILD] bundle fresh (stamp $(cat "$STAMP" 2>/dev/null || echo '?')) — skipping rebuild"
fi
log_step_end "production build (if stale)"

# ------------------------------------------------------------
# 4. The supervised stack: engine (adopt-or-spawn, infinite
#    restart) + Next standalone server, always together.
#    scripts/start-with-engine.sh is branch-tracked and knows how
#    to boot both (it was missing from main — the second half of
#    the recycle bug).
# ------------------------------------------------------------
log_step_start "start supervised stack (engine + web)"
echo "[STACK] starting scripts/start-with-engine.sh"
nohup bash scripts/start-with-engine.sh > "$PROJECT_DIR/stack.log" 2>&1 &
STACK_PID=$!
disown "$STACK_PID" 2>/dev/null || true
echo "[STACK] supervisor PID $STACK_PID, log: $PROJECT_DIR/stack.log"
log_step_end "start supervised stack (engine + web)"

# ------------------------------------------------------------
# 5. Health checks: web on :3000, engine on :3004
# ------------------------------------------------------------
log_step_start "health checks"
wait_for_service "localhost" "3000" "web (standalone)" 60
if curl -s --connect-timeout 2 --max-time 5 "http://127.0.0.1:3004/socket.io/?EIO=4&transport=polling" >/dev/null 2>&1; then
	echo "engine socket endpoint is up!"
else
	echo "ERROR: engine socket endpoint not answering on :3004"
	exit 1
fi
echo "[BUN] Health check passed (web + engine)"
log_step_end "health checks"

echo "Supervised stack is running (PID $STACK_PID)."
echo "Logs: $PROJECT_DIR/stack.log (stack), engine.log (engine), server.log (web)."
echo "Stop with: kill $STACK_PID"
