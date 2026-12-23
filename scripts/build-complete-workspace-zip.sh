#!/usr/bin/env bash
# Package the COMPLETE workspace — zero exclusions, nothing reduced.
set -euo pipefail
cd /home/z/my-project
OUT=/home/z/my-project/download/BlueTeamDeck-Complete-Workspace-2026-12-09.zip
rm -f "$OUT" download/BlueTeamDeck-Complete-Workspace-*.part* download/BlueTeamDeck-Complete-Workspace-*.sha256
printf 'DATABASE_URL=file:./db/custom.db\n' > .env
zip -r -q -1 "$OUT" . -x 'download/BlueTeamDeck-Complete-Workspace-2026-12-09.zip' 'download/BlueTeamDeck-Complete-Workspace-*.part*' 'download/BlueTeamDeck-Complete-Workspace-*.sha256'
echo "packed: $(du -h "$OUT" | cut -f1) / $(zipinfo -t "$OUT" | tail -1)"
unzip -t "$OUT" > /tmp/unzip-check3.log 2>&1 && echo "integrity: OK — $(grep -c 'OK' /tmp/unzip-check3.log) files tested"
