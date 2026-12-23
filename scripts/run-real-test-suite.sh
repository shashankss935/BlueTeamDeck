#!/usr/bin/env bash
# Run the REAL test suite (tests/ at project root) without bun's
# substring-match discovery picking up the stale self-copies under
# scripts/pkg-stage/. Those nested trees are an artifact of the old
# packaging scripts (a full project copy including tests). We hide them
# for the run and ALWAYS restore them afterwards (trap), so nothing is
# lost (zero-loss rule).
set -u
ROOT=/home/z/my-project
HIDE1="$ROOT/scripts/pkg-stage"
HIDE2="$ROOT/scripts/pkg-stage/BlueTeamDeck/scripts/pkg-stage"
HIDDEN="/tmp/btd-hide-pkg-stage.$$"

restore() {
  [ -d "$HIDDEN" ] && { mv "$HIDDEN/pkg-stage" "$ROOT/scripts/pkg-stage" 2>/dev/null; rm -rf "$HIDDEN"; }
}
trap restore EXIT INT TERM

mkdir -p "$HIDDEN"
mv "$ROOT/scripts/pkg-stage" "$HIDDEN/pkg-stage"

cd "$ROOT" || exit 1
# From the project root so path-relative test reads resolve; tests/ as a
# literal directory path: with pkg-stage hidden there is no other match.
bun test tests/ 2>&1 | tail -40
