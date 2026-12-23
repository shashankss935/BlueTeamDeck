#!/usr/bin/env bash
# Build the ZCode Sites cloud stage for BlueTeamDeck (v202).
# Cloud: Node 24 (NO bun), Debian 12, 1vCPU/1GB RAM, port 3000, $DATA_DIR writable.
# Security posture (v202) — see scripts/cloud/start.sh for the full list:
#   • CSP/HSTS/frame-deny headers via src/middleware.ts
#   • engine loopback-only (SOC_ENGINE_BIND=127.0.0.1), Origin stripped at proxy
#   • per-boot random engine/web auth tokens; state under $DATA_DIR
# Layout:
#   - Next standalone server (node server.js) on 0.0.0.0:3000
#   - SOC engine bundled to ONE plain-JS file (engine.mjs), loopback :3004
#   - engine + web supervised by scripts/cloud/supervisor.mjs
#   - Prisma client bundled in standalone's node_modules; DB copied to $DATA_DIR at boot
set -euo pipefail
cd /home/z/my-project

STAGE=/home/z/my-project/.zcode-site/stage
rm -rf /home/z/my-project/.zcode-site
mkdir -p "$STAGE"

# ---- 1. Next standalone build (already built by `bun run build`) ----
cp -r .next/standalone/. "$STAGE/"
# standalone contains node_modules (traced), server.js, .next/, public/, package.json
# v202 security: NEVER ship .env (the packager rejects it — secrets stay local;
# the stage's runtime config is exported by start.sh instead)
rm -f "$STAGE/.env" "$STAGE/.env."*
du -sh "$STAGE"

# ---- 2. Bundle the SOC engine (TypeScript + src imports) to one .mjs ----
echo '--- bundling engine ---'
npx esbuild mini-services/soc-engine/index.ts \
  --bundle --platform=node --target=node24 --format=esm \
  --outfile="$STAGE/engine.mjs" \
  --external:socket.io --external:@prisma/client 2>&1 | tail -3 || true
ls -la "$STAGE/engine.mjs"

# ---- 3. DB the stage ships (read-only; boot copies it to $DATA_DIR) ----
mkdir -p "$STAGE/db"
cp db/custom.db "$STAGE/db/custom.db"

# ---- 3b. v201 lesson: strip the colon-named turbopack stubs from .next —
#      Windows-illegal filenames (0x80070057) and verified benign to exclude
#      (the standalone server serves 200 + full state without them).
find "$STAGE" -name "*node:module*" -type f -delete
echo "[stage] colon-stubs remaining: $(find "$STAGE" -name "*node:module*" | wc -l)"

# ---- 4. v202: supervised start from scripts/cloud/ (the git-owned source) ----
cp scripts/cloud/start.sh "$STAGE/start.sh"
cp scripts/cloud/supervisor.mjs "$STAGE/supervisor.mjs"
chmod +x "$STAGE/start.sh"

# ---- 5. Windows-safety gate: no filename Windows can't create ----
python3 - <<'PYEOF'
import os, sys
bad = []
for root, dirs, files in os.walk('/home/z/my-project/.zcode-site/stage'):
    for f in files + dirs:
        if any(c in f for c in ':"<>|?*') or f.split('.')[0].upper() in {"CON","PRN","AUX","NUL"}:
            bad.append(os.path.join(root, f))
if bad:
    print("[stage] FATAL: Windows-illegal filenames:", *bad[:5], sep="\n  ")
    sys.exit(1)
print("[stage] Windows-safety gate: clean")
PYEOF

echo "[stage] built:"
ls "$STAGE"
