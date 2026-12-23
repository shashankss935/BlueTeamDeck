#!/usr/bin/env bash
# verify-live.sh <BASE_URL> — Engine badge strings + API/SSE health for a BlueTeamDeck deployment
set -u
BASE="${1:?usage: verify-live.sh <base-url>}"
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
JS_DIR=/tmp/btd_js
CHUNKS=/tmp/btd_chunks.txt

echo "=== [$BASE] root page ==="
HTML="$(curl -sL --max-time 25 -A "$UA" "$BASE/")"
code="$(curl -sL -o /dev/null -w '%{http_code}' --max-time 25 -A "$UA" "$BASE/")"
echo "root HTTP: $code, html bytes: ${#HTML}"

echo "=== badge strings in SSR HTML ==="
for s in "Engine ON" "Online-Live" "Online-live" "on · live" "Engine Offline"; do
  n="$(printf '%s' "$HTML" | grep -oF "$s" | wc -l)"
  echo "  '$s' x$n"
done

echo "=== JS chunks referenced by page ==="
printf '%s' "$HTML" | grep -oE '/_next/static/[^"'"'"' ]+\.js' | sort -u > "$CHUNKS"
echo "  chunk urls: $(wc -l < "$CHUNKS")"
rm -rf "$JS_DIR" && mkdir -p "$JS_DIR"
while read -r p; do
  [ -z "$p" ] && continue
  curl -s --max-time 25 -A "$UA" "${BASE}${p}" -o "$JS_DIR/$(basename "$p")"
done < "$CHUNKS"
echo "  downloaded: $(ls "$JS_DIR" | wc -l), total bytes: $(du -cb "$JS_DIR"/* 2>/dev/null | tail -1 | cut -f1)"

echo "=== badge strings in client JS ==="
for s in "Engine ON · Live" "Engine ON · live" "on · live" "Online-Live" "Online-live"; do
  hit="$(grep -rlF "$s" "$JS_DIR" 2>/dev/null | tr '\n' ' ')"
  if [ -n "$hit" ]; then echo "  FOUND '$s' in: $hit"; else echo "  not found: '$s'"; fi
done

echo "=== /api/v1/health ==="
curl -s --max-time 20 -A "$UA" -w '\n[HTTP %{http_code}]\n' "$BASE/api/v1/health" | head -c 400

echo ""
echo "=== /api/soc/state (first 450 bytes) ==="
curl -s --max-time 25 -A "$UA" -w '\n[HTTP %{http_code}]\n' "$BASE/api/soc/state" | head -c 450

echo ""
echo "=== /api/soc/stream SSE (8s sample) ==="
curl -s -N --max-time 8 -A "$UA" "$BASE/api/soc/stream" | head -c 700
echo ""
echo "=== done ==="
