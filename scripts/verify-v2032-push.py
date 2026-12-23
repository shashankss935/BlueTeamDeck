#!/usr/bin/env python3
"""Verify the v203.2 session push (10 files) matches local bytes exactly.

Uses the commit-SHA-pinned raw.githubusercontent.com URLs (CDN-cache bypass)
and compares sha256 against the local workspace files.
"""
import hashlib
import urllib.request

LOCAL = "/home/z/my-project"
SHA = "07dfcc794ddbda2c47cebe260f5088f82908d0e464d62be6cf06afa391a8f17d"
BASE = f"https://raw.githubusercontent.com/shashankss935/BlueTeamDeck/{SHA}"

FILES = [
    "src/components/soc/soc-app.tsx",
    "scripts/voice-verify.mjs",
    "scripts/btd_sync_diff.py",
    "scripts/btd_verify_push.py",
    ".env.example",
    ".gitignore",
    "RUN-LOCALLY.md",
    "examples/websocket/frontend.tsx",
    "mini-services/soc-engine/bun.lock",
    "scripts/btd-build-payload.py",
]

ok = 0
bad = 0
for p in FILES:
    local_bytes = open(f"{LOCAL}/{p}", "rb").read()
    local_sha = hashlib.sha256(local_bytes).hexdigest()
    try:
        remote_bytes = urllib.request.urlopen(f"{BASE}/{p}", timeout=30).read()
        remote_sha = hashlib.sha256(remote_bytes).hexdigest()
        if local_sha == remote_sha:
            status = "MATCH"
            ok += 1
        else:
            status = f"MISMATCH local={local_sha[:12]} remote={remote_sha[:12]}"
            bad += 1
    except Exception as e:
        status = f"FETCH-ERROR {type(e).__name__}: {e}"
        bad += 1
    print(f"{status:<12} {p}")

print(f"\n{ok}/{len(FILES)} match, {bad} problems")
