#!/usr/bin/env python3
"""Diff local BlueTeamDeck tree vs remote clone to plan the GitHub sync."""
import subprocess, hashlib, os, json

LOCAL = "/home/z/my-project"
REMOTE = "/tmp/btd-remote"
OUT = "/tmp/sync-diff.json"

# v209: NEVER sync these — secrets, sandbox plumbing, bulk binaries and
# staging artifacts. download/ upload/ db-backups/ etc. are either local
# scratch or deliberately kept out of the public repo; .db binaries go
# through the overlay channel only (they cannot transit the text push).
EXCLUDE_NAMES = {".env", ".z-ai-config", "SYNC-FAILURES.log"}
EXCLUDE_PREFIXES = (
    "download/", "upload/", "db-backups/", "tool-results/",
    ".merge-backup/", ".zscripts/", "node_modules/", "public/courses/",
)
EXCLUDE_SUFFIXES = (".bak", ".pyc", ".db", ".tar.gz", ".bundle", "--width")
# sandbox helper scripts that happen to live in the tracked scripts/ dir
EXCLUDE_NAME_PREFIXES = ("btd_fix_", "btd_dev_")

def excluded(p):
    name = p.rsplit("/", 1)[-1]
    return (
        p in EXCLUDE_NAMES
        or name in EXCLUDE_NAMES
        or any(p.startswith(pre) for pre in EXCLUDE_PREFIXES)
        or any(p.endswith(suf) for suf in EXCLUDE_SUFFIXES)
        or any(name.startswith(pre) for pre in EXCLUDE_NAME_PREFIXES)
    )

def git_ls(repo):
    out = subprocess.check_output(["git", "-C", repo, "ls-files", "-z"])
    return [p for p in out.decode().split("\0") if p]

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()

def is_binary(path):
    try:
        with open(path, "rb") as f:
            head = f.read(8192)
        return b"\x00" in head
    except OSError:
        return True

local_files = [p for p in git_ls(LOCAL) if not excluded(p)]
remote_files = [p for p in git_ls(REMOTE) if not excluded(p)]
local_set, remote_set = set(local_files), set(remote_files)

local_hashes, local_sizes, local_bins = {}, {}, {}
missing_local = []
for p in local_files:
    ap = os.path.join(LOCAL, p)
    if not os.path.isfile(ap):
        missing_local.append(p)
        continue
    local_sizes[p] = os.path.getsize(ap)
    local_hashes[p] = sha256(ap)
    local_bins[p] = is_binary(ap)

remote_hashes = {}
for p in remote_files:
    ap = os.path.join(REMOTE, p)
    if os.path.isfile(ap):
        remote_hashes[p] = sha256(ap)

identical = [p for p in (local_set & remote_set) if local_hashes.get(p) == remote_hashes.get(p)]
differ = [p for p in (local_set & remote_set) if local_hashes.get(p) != remote_hashes.get(p)]
local_only = sorted(local_set - remote_set)
remote_only = sorted(remote_set - local_set)

to_push = sorted(set(differ) | set(local_only))
to_push = [p for p in to_push if p in local_hashes]  # drop missing-on-disk

text_push = [p for p in to_push if not local_bins.get(p, True)]
bin_push = [p for p in to_push if local_bins.get(p, False)]

summary = {
    "local_tracked": len(local_files),
    "remote_tracked": len(remote_files),
    "identical": len(identical),
    "differ": len(differ),
    "local_only": len(local_only),
    "remote_only": len(remote_only),
    "missing_on_disk": missing_local,
    "to_push_total": len(to_push),
    "to_push_text": len(text_push),
    "to_push_binary": len(bin_push),
    "to_push_bytes_text": sum(local_sizes.get(p, 0) for p in text_push),
    "to_push_bytes_binary": sum(local_sizes.get(p, 0) for p in bin_push),
    "remote_only_files": remote_only,
    "differ_files": sorted(differ),
    "binary_files": sorted(bin_push),
}

with open(OUT, "w") as f:
    json.dump({"summary": summary, "to_push": to_push,
               "text_push": text_push, "bin_push": bin_push}, f, indent=1)

print(json.dumps(summary, indent=1))
print("\n--- binary push list (path, bytes) ---")
for p in sorted(bin_push):
    print(f"{local_sizes.get(p,0):>10}  {p}")
print("\n--- first 40 text push ---")
for p in text_push[:40]:
    print(f"{local_sizes.get(p,0):>10}  {p}")
print(f"\n... and {max(0, len(text_push)-40)} more text files")
