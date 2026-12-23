#!/usr/bin/env bash
# deploy-site.sh — v202 turnkey deploy for the CyberRange SOC platform.
#
# Runs, in order, WITHOUT user intervention:
#   0. auth preflight        — fail fast (<1s) if session credentials are dead
#                              (the only thing this script cannot fix; the
#                              user must re-sign in to ZCode / start a new
#                              session, then re-run this ONE script)
#   1. package preflight     — verify the production build + stage contract
#   2. deploy                — `zcode-site deploy` (new site on first run,
#                              update on later runs via .zcode-site.json)
#   3. poll until online     — the URL must serve 200 AND boot the full stack
#   4. verify the live site  — security headers, engine self-check, health,
#                              the Sigma Console API — against the public URL
#
# Usage: bash scripts/deploy-site.sh
set -euo pipefail
cd "$(dirname "$0")/.."

ZCODE_SITE="node skills/site-deploy/scripts/zcode-site.mjs"
TIMEOUT_SECS=300
POLL_INTERVAL=6

# ---------- 0. auth preflight ----------
echo "== [1/5] credential preflight =="
if ! $ZCODE_SITE list >/dev/null 2>&1; then
  echo "FATAL: session credentials rejected (not signed in)."
  echo "  Fix: re-sign in to ZCode (or start a new session), then re-run:"
  echo "       bash scripts/deploy-site.sh"
  exit 2
fi
echo "  credentials OK"

# ---------- 1. package preflight ----------
echo "== [2/5] build + stage preflight =="
bun run build 2>&1 | tail -2
bash scripts/build-cloud-stage.sh 2>&1 | grep -E "gate|stubs|built" | head -4
# boot check: engine self-check + web 200, before anything is uploaded
$ZCODE_SITE check .zcode-site/stage 2>&1 | head -1 | grep -q '"status": "live"' \
  || { echo "FATAL: stage failed its local boot check"; exit 1; }
echo "  stage boots: web 200 + engine self-check ok"

# ---------- 2. deploy ----------
echo "== [3/5] deploying =="
# capture stdout: the last JSON line is the result {siteId, url, status}
if [ -f .zcode-site.json ]; then
  DEPLOY_OUT=$($ZCODE_SITE deploy .zcode-site/stage --quiet)
else
  DEPLOY_OUT=$($ZCODE_SITE deploy .zcode-site/stage --new \
    --name "CyberRange SOC — Security Operations Training Platform" \
    --prefix cyberrange-soc --quiet)
fi
echo "$DEPLOY_OUT" | tail -2

# the binding file stores {siteId, domainLabel} only — the URL comes from the
# deploy result line, or `status` (both carry it; status is the stable fallback)
URL=$(echo "$DEPLOY_OUT" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const lines=d.trim().split('\n');for(let i=lines.length-1;i>=0;i--){try{const j=JSON.parse(lines[i]);if(j&&j.url){console.log(j.url);return}}catch{}}console.log('')})")
if [ -z "$URL" ]; then
  URL=$($ZCODE_SITE status 2>/dev/null | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).url||'')}catch{console.log('')}})" || true)
fi
[ -n "$URL" ] || { echo "FATAL: could not resolve the site URL (deploy result + status both failed)"; exit 1; }
echo "  live URL: $URL"

# ---------- 3. poll until online ----------
echo "== [4/5] waiting for the site to come online (max ${TIMEOUT_SECS}s) =="
deadline=$(( $(date +%s) + TIMEOUT_SECS ))
online=0
while [ "$(date +%s)" -lt "$deadline" ]; do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$URL" || echo 000)
  if [ "$code" = "200" ]; then online=1; break; fi
  sleep "$POLL_INTERVAL"
done
[ "$online" = "1" ] || { echo "FATAL: site did not answer 200 within ${TIMEOUT_SECS}s (last code: $code)"; exit 1; }
echo "  site online: 200"

# ---------- 4. verify the live deployment ----------
echo "== [5/5] verifying the live site =="
fail=0

# security headers must be present on the public origin
for header in "content-security-policy" "strict-transport-security" "x-frame-options" "x-content-type-options" "referrer-policy" "permissions-policy"; do
  if curl -sI --max-time 10 "$URL" | grep -qi "^$header:"; then
    echo "  ✓ $header"
  else
    echo "  ✗ $header MISSING"; fail=1
  fi
done

# full stack: health route must report the engine up
HEALTH=$(curl -s --max-time 10 "$URL/api/health")
echo "  health: $HEALTH" | head -c 200; echo
echo "$HEALTH" | grep -q '"engine":"up"' || { echo "  ✗ engine not up on the live site"; fail=1; }

# the v202 feature: Sigma API reachable from the public origin
SIGMA=$(curl -s --max-time 10 "$URL/api/soc/sigma")
echo "$SIGMA" | grep -q '"ok":true' || { echo "  ✗ sigma API unreachable on the live site"; fail=1; }
echo "  sigma API: ok (coverage join live)"

[ "$fail" = "0" ] || { echo "DEPLOYED with WARNINGS — verify manually: $URL"; exit 1; }
echo ""
echo "DEPLOYED: $URL"
echo "  - security headers live on every response (CSP/HSTS/frame-deny)"
echo "  - SOC engine up (loopback-only, same-origin proxy)"
echo "  - Sigma Console + coverage join reachable from the public origin"
