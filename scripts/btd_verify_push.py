#!/usr/bin/env python3
"""Verify pushed GitHub files match local sandbox files byte-for-byte."""
import hashlib
import urllib.request

LOCAL = "/home/z/my-project"
REPO = "https://raw.githubusercontent.com/shashankss935/BlueTeamDeck/main"
FILES = [
    "package.json",
    "vercel.json",
    "next.config.ts",
    "tsconfig.json",
    "postcss.config.mjs",
    "components.json",
    "eslint.config.mjs",
    "scripts/fetch-overlay.mjs",
    "scripts/ensure-seed.mjs",
    "scripts/postbuild-standalone.mjs",
]

ok = 0
bad = 0
for p in FILES:
    local_sha = hashlib.sha256(open(f"{LOCAL}/{p}", "rb").read()).hexdigest()
    try:
        remote_bytes = urllib.request.urlopen(f"{REPO}/{p}", timeout=30).read()
        remote_sha = hashlib.sha256(remote_bytes).hexdigest()
        status = "MATCH" if local_sha == remote_sha else f"MISMATCH local={local_sha[:12]} remote={remote_sha[:12]}"
        if local_sha == remote_sha:
            ok += 1
        else:
            bad += 1
    except Exception as e:
        status = f"FETCH-ERROR {type(e).__name__}: {e}"
        bad += 1
    print(f"{status:<12} {p}")

print(f"\n{ok}/{len(FILES)} match, {bad} problems")
