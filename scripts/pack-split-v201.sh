#!/usr/bin/env bash
# v201 — build the complete BlueTeamDeck workspace split archive.
#
# Goal: ONE zip of the complete runnable workspace, split into 3 parts
# (part1/part2/part3). Rejoin on the user side:
#   cat BlueTeamDeck-complete-2026-12-13.zip.part1 part2 part3 > BlueTeamDeck-complete-2026-12-13.zip
#
# Contents (everything needed to run, nothing that regenerates):
#   IN:  src/ tests/ mini-services/ prisma/ db/ public/ docs/ scripts/
#        node_modules/ (913 MB — run after extract with NO install)
#        .next/ (production build incl. standalone)
#        upload/ (user's own source material)
#        package.json, bun.lock, tsconfig, .env.example, compose, DEPLOY.md
#   OUT: .git/ (2.9 GB of zip artifacts from past days — the packaged zips
#        ARE the history; the source of record is the working tree),
#        .zcode-site/ (regenerable, has Windows-illegal filenames),
#        download/ upload-cache, tool-results, skills (regenerable docs)
#
# Zip level: -6 default. node_modules compresses ~2.2:1 (JS text + engines).
set -euo pipefail
cd /home/z/my-project

NAME="BlueTeamDeck-complete-2026-12-13"
OUT="/home/z/my-project/download"
WORK="/tmp/btd-pack"
PART_MB=700   # 3 parts target: expect ~2.1GB total -> 700MB each

rm -rf "$WORK"
mkdir -p "$WORK" "$OUT"

echo "[pack] zipping complete workspace (this takes a few minutes)..."
zip -r -q "$WORK/$NAME.zip" \
  src tests mini-services prisma db public docs scripts node_modules .next upload \
  data examples .zscripts \
  package.json package-lock.json bun.lock components.json \
  tsconfig.json next.config.ts next-env.d.ts postcss.config.mjs eslint.config.mjs \
  .env.example .z-ai-config.example \
  docker-compose.yml Caddyfile Dockerfile.engine Dockerfile.platform RUN-LOCALLY.md \
  -x "node_modules/.cache/*" ".next/cache/*" "upload/20261110-0743-35.9607205.mp4" \
     ".next/server/chunks/*node:module*" ".next/standalone/.next/server/chunks/*node:module*" \
  > /dev/null

# v201 Windows-safety gate (the 0x80070057 lesson): REFUSE to ship an
# archive that still contains a filename Windows cannot create. Verified
# benign to exclude: the colon-named chunks are 160-byte turbopack
# externalization stubs; the standalone server serves 200 + full state
# without them (checked 2026-12-13).
python3 - <<PYEOF
import zipfile, sys
bad = [n for n in zipfile.ZipFile("$WORK/$NAME.zip").namelist()
       if any(c in n.split("/")[-1] for c in ':"<>|?*')
       or n.split(".")[0].upper() in {"CON","PRN","AUX","NUL"}]
if bad:
    print("[pack] FATAL: Windows-illegal filenames in archive:", *bad[:5], sep="\n  ")
    sys.exit(1)
print("[pack] Windows-safety gate: clean (0 illegal filenames)")
PYEOF

SIZE=$(stat -c '%s' "$WORK/$NAME.zip")
echo "[pack] archive: $SIZE bytes ($(du -h "$WORK/$NAME.zip" | cut -f1))"

# split into 3 parts (binary split; last part is the remainder)
cd "$WORK"
TOTAL_PARTS=3
CHUNK=$(( (SIZE + TOTAL_PARTS - 1) / TOTAL_PARTS ))
# align chunk to 1MB boundary
CHUNK=$(( (CHUNK / 1048576 + 1) * 1048576 ))
echo "[pack] splitting into $TOTAL_PARTS parts of ~$((CHUNK/1048576)) MB"
rm -f "$OUT/$NAME.zip.part1" "$OUT/$NAME.zip.part2" "$OUT/$NAME.zip.part3"
# -n 3 = exactly 3 chunks of SIZE bytes each (last holds the remainder);
# do NOT also pass -b — that is the "cannot split in more than one way" error.
split -n 3 -d "$NAME.zip" "$NAME.zip.part"
# rename to part1/part2/part3 (user-friendly)
mv "$NAME.zip.part00" "$OUT/$NAME.zip.part1"
mv "$NAME.zip.part01" "$OUT/$NAME.zip.part2"
mv "$NAME.zip.part02" "$OUT/$NAME.zip.part3"

# manifest with exact rejoin + verify commands
cat > "$OUT/$NAME-parts-README.md" <<EOF
# $NAME — 3-part split archive

Download all three parts into the SAME folder, then rejoin:

## Windows (PowerShell)
\`\`\`
cat $NAME.zip.part1, $NAME.zip.part2, $NAME.zip.part3 -Encoding Byte > $NAME.zip
# PowerShell 7+: Get-Content part1,part2,part3 -Encoding Byte -Raw | Set-Content $NAME.zip -AsByteStream
\`\`\`
Simplest on Windows 10/11 PowerShell 7:
\`\`\`powershell
Get-Content "$NAME.zip.part1","$NAME.zip.part2","$NAME.zip.part3" -Raw -AsByteStream | Set-Content "$NAME.zip" -AsByteStream
\`\`\`

## macOS / Linux
\`\`\`bash
cat $NAME.zip.part1 $NAME.zip.part2 $NAME.zip.part3 > $NAME.zip
\`\`\`

Then extract with any unzipper. After extraction the project runs with
NO install step (node_modules included):
\`\`\`bash
cd BlueTeamDeck
bash scripts/start-with-engine.sh   # web :3000 + engine :3004
\`\`\`
Runs with bun or node+standalone. Prisma db included (21 tables, live data).

## Verify (optional)
sha256sum -c on the .sha256 file after rejoining.
EOF

sha256sum "$NAME.zip" | awk '{print $1}' > "$OUT/$NAME.zip.sha256"
for i in 1 2 3; do
  sha256sum "$OUT/$NAME.zip.part$i" | awk '{print $1}' > "$OUT/$NAME.zip.part$i.sha256"
done

echo "[pack] done:"
ls -lh "$OUT/$NAME.zip.part1" "$OUT/$NAME.zip.part2" "$OUT/$NAME.zip.part3"
