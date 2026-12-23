#!/bin/bash
# recover-v218.sh — rebuild the workspace from the DELIVERED v218 payload
# (the sandbox recycled to a stale pre-v214 snapshot mid-session; the
# gated tree's authoritative copy lives on the transport site).
# Steps: verify pins -> extract (done) -> mirror app dirs -> scripts
# copy-over -> top-level files -> repo-tracked delta from raw GitHub ->
# move stray dirs out -> rebuild db -> report.
set -euo pipefail

W=/home/z/my-project
S=/tmp/btd-recovery/stage

echo "[recover] workspace src before: $(find "$W/src" -type f | wc -l)"

# 1. app dirs — mirror exactly
for d in src tests prisma public mini-services examples; do
  rsync -a --delete "$S/$d/" "$W/$d/"
  echo "[recover] mirrored $d/ ($(find "$W/$d" -type f | wc -l) files)"
done

# 2. scripts/ — copy-over (payload wins by name)
rsync -a "$S/scripts/" "$W/scripts/"
echo "[recover] scripts/ copy-over done"

# 3. top-level files
find "$S" -maxdepth 1 -type f | while read -r f; do cp -f "$f" "$W/"; done
echo "[recover] top-level files copied"

# 4. repo-tracked delta: the v218-pinned fetch-overlay + the DEPLOY record
cd /tmp/btd-recovery
curl -sSfL --max-time 60 "https://raw.githubusercontent.com/shashankss935/BlueTeamDeck/main/scripts/fetch-overlay.mjs" -o fo-main.mjs
cp fo-main.mjs "$W/scripts/fetch-overlay.mjs"
curl -sSfL --max-time 60 "https://raw.githubusercontent.com/shashankss935/BlueTeamDeck/main/DEPLOY-v218.md" -o "$W/DEPLOY-v218.md"
cmp fo-main.mjs "$W/scripts/fetch-overlay.mjs" && echo "[recover] fetch-overlay = main copy"
sha256sum "$W/scripts/fetch-overlay.mjs" "$W/DEPLOY-v218.md" "$W/tests/v30-features.test.ts"

# 5. stray dirs that pollute the gates — move out
mkdir -p /tmp/btd-stray
for d in overlay-v209 overlay-parts backups .merge-backup v210-out; do
  [ -e "$W/$d" ] && mv "$W/$d" "/tmp/btd-stray/" || true
done
[ -f "$W/--width" ] && mv "$W/--width" /tmp/btd-stray/ || true
echo "[recover] stray dirs moved out"

# 6. db: stale pre-v214 custom.db must be rebuilt from the v218 schema
rm -f "$W/db/custom.db"
echo "[recover] stale db removed (ensure-seed will rebuild)"
echo "[recover] DONE — workspace src after: $(find "$W/src" -type f | wc -l)"
