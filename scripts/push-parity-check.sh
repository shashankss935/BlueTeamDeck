#!/usr/bin/env bash
# v50x push parity checker — verifies pushed files landed byte-exact on origin/main.
# Usage: bash scripts/push-parity-check.sh <file1> [file2 ...]
# Exits 0 only when EVERY file matches. Prints DRIFT lines with both SHAs.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"

git fetch origin -q
bad=0
for f in "$@"; do
  L=$(git hash-object "$f" 2>/dev/null)
  R=$(git rev-parse "origin/main:$f" 2>/dev/null)
  if [ -n "$L" ] && [ "$L" = "$R" ]; then
    echo "PARITY OK   $f"
  else
    echo "DRIFT       $f (local=$L remote=$R)"
    bad=1
  fi
done
if [ "$bad" -eq 0 ]; then
  echo "=== ALL PARITY OK ==="
else
  echo "=== DRIFT FOUND — re-push the drifted files byte-exact ==="
fi
exit "$bad"
