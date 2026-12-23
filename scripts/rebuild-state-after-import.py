#!/usr/bin/env python3
"""Rebuild .git/btd-sync-state.json AFTER the full-tree import (phase=done).

The import Action force-pushes the complete 1252-file payload tree to main.
This script fetches the resulting main anonymously (the repo is public),
records every path->sha256 into baseline+pushed, and writes a phase=done
state so cron job BTD-git-sync-daily maintains the repo incrementally
(text deltas via MCP batches, deletions via delete_file).

Usage: python3 scripts/rebuild-state-after-import.py   (run AFTER the import)
"""
import hashlib, json, os, subprocess

ROOT = "/home/z/my-project"
STATE_F = os.path.join(ROOT, ".git", "btd-sync-state.json")
TMP = "/tmp/btd-postimport"
URL = "https://github.com/shashankss935/BlueTeamDeck.git"

subprocess.run(["rm", "-rf", TMP], check=True)
os.makedirs(TMP, exist_ok=True)
subprocess.run(["git", "init", "-q", "-b", "main", "--object-format=sha256", TMP], check=True)
subprocess.run(["git", "-C", TMP, "fetch", "--depth=1", URL, "main"], check=True)
out = subprocess.run(["git", "-C", TMP, "ls-tree", "-r", "FETCH_HEAD"],
                     capture_output=True, text=True, check=True).stdout
remote = {}
for line in out.splitlines():
    meta, path = line.split("\t", 1)
    remote[path] = meta.split()[2]
print("remote tree:", len(remote), "files")

EX_PREFIX = ("skills/", ".zcode-site/", "db-backups/", "node_modules/",
             ".next/", "tool-results/")
EX_FILES = {".env", ".z-ai-config"}
tracked = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT,
                         capture_output=True).stdout.decode(errors="replace").split("\0")
st = subprocess.run(["git", "status", "--porcelain", "-z", "-uall"], cwd=ROOT,
                    capture_output=True).stdout.decode(errors="replace")
untracked = [tok[3:] for tok in st.split("\0") if tok.startswith("?? ")]
want = {}
for rel in set(t for t in tracked if t) | set(untracked):
    if not rel or rel in EX_FILES or rel.startswith(EX_PREFIX):
        continue
    full = os.path.join(ROOT, rel)
    if not os.path.isfile(full):
        continue
    try:
        data = open(full, "rb").read()
    except OSError:
        continue
    if len(data) > 99 * 1024 * 1024 or len(data) > 400_000:
        continue
    if b"\x00" in data[:8192]:
        continue
    try:
        data.decode("utf-8")
    except UnicodeDecodeError:
        continue
    h = hashlib.sha256(); h.update(b"blob %d\x00" % len(data)); h.update(data)
    want[rel] = h.hexdigest()

matching = [p for p, s in want.items() if remote.get(p) == s]
stale = [p for p, s in want.items() if p in remote and remote[p] != s]
missing = [p for p in want if p not in remote]
print("workspace text files:", len(want), "| matching remote:", len(matching),
      "| stale on remote:", len(stale), "| not on remote:", len(missing))

state = {
    "version": 1, "phase": "done",
    "owner": "shashankss935", "repo": "BlueTeamDeck",
    "bulk_branch": "main", "main_branch": "main",
    "baseline": remote, "pushed": dict(remote),
    "walked": ["/"], "frontier": [],
    "queue": [], "batch": [], "batch_branch": "main",
    "batch_seq": 1, "batch_msg": "",
    "failed": {}, "delete_queue": [], "stale_binary": [],
    "walk_count": 0, "verify_round": 0, "lock_ts": 0,
}
with open(STATE_F, "w", encoding="utf-8") as f:
    json.dump(state, f, indent=1, sort_keys=True)
print("state written:", STATE_F, "(phase=done)")
for p in sorted(missing)[:15]:
    print("  pending (daily job will push):", p)
for p in sorted(stale)[:15]:
    print("  differs on remote (daily job will update):", p)
