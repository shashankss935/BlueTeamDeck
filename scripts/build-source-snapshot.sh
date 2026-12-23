#!/usr/bin/env bash
# v203 — build the source-only recovery snapshot the keep-alive stack
# restores from (scripts/site-up.sh step 2).
#
# WHY: the 2026-12-09 zip site-up.sh used is GONE from download/ and was
# a month stale anyway — a recycle + restore from it would have clobbered
# v203. This script snapshots the CURRENT tree (source + configs + the
# SQLite seed) into download/BlueTeamDeck-Source-ONLY-<date>-v<ver>.zip.
# Run it after any meaningful change (it is cheap: text files + one db).
set -u
cd "$(dirname "$0")/.."

STAMP="$(date +%Y-%m-%d)"
OUT="download/BlueTeamDeck-Source-ONLY-${STAMP}-v203.zip"
LIST=/tmp/btd-snapshot-files.txt

{
  # source + tests + docs + engine service + schema + code scripts
  echo "src"
  echo "tests"
  echo "docs"
  echo "mini-services"
  echo "prisma"
  echo "db/custom.db"
  find scripts -maxdepth 2 -type f \
    \( -name '*.py' -o -name '*.ts' -o -name '*.mjs' -o -name '*.cjs' \
       -o -name '*.sh' -o -name '*.yml' -o -name '*.md' -o -name '*.json' \) \
    ! -path 'scripts/__pycache__/*' ! -path 'scripts/pkg-stage/*'
  # root configs + docs
  for f in package.json package-lock.json bun.lock tsconfig.json \
           next.config.ts eslint.config.mjs postcss.config.mjs \
           components.json .env.example .gitignore .vercelignore \
           README.md RUN-LOCALLY.md Caddyfile Dockerfile.engine \
           Dockerfile.platform docker-compose.yml; do
    [ -f "$f" ] && echo "$f"
  done
} | sort -u > "$LIST"

rm -f "$OUT"
zip -q -X "$OUT" -@ < "$LIST"
echo "snapshot written: $OUT ($(du -h "$OUT" | cut -f1), $(wc -l < "$LIST") paths)"
sha256sum "$OUT" | tee "${OUT}.sha256"
