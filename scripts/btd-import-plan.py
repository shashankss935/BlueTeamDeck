#!/usr/bin/env python3
"""Plan the Action-import payload for BlueTeamDeck (100% full tree).

Desired set = (tracked ∪ untracked) − runtime/secret exclusions − files
>100MB (GitHub hard limit) − redundant self-archive families (the workspace
contains archives OF itself; they are re-buildable and indexed in
download/archive-index.md).

Read-only: prints counts/sizes; writes nothing.
"""
import json
import os
import subprocess

ROOT = "/home/z/my-project"

EXCL_PREFIX = ("skills/", ".zcode-site/", "db-backups/", "node_modules/",
               ".next/", "tool-results/")
EXCL_FILES = {".env", ".z-ai-config"}
# self-archive families (redundant copies of this very workspace)
ARCHIVE_PREFIX = (
    "download/BlueTeamDeck-Complete-Workspace-part-",
    "download/BlueTeamDeck-complete-2026-12-13.zip.part",
    "download/BTD-workspace-2026-12-09.part",
)
ARCHIVE_FILES = {
    "download/BlueTeamDeck-full-project.zip",
    "download/BlueTeamDeck-complete-project.zip",
    "download/CyberRange-SOC-Complete-Source.zip",
}
MAX_FILE = 100 * 1024 * 1024  # GitHub hard per-file limit


def is_binary(data):
    if b"\x00" in data[:8192]:
        return True
    try:
        data.decode("utf-8")
    except UnicodeDecodeError:
        return True
    return False


def main():
    tracked = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT,
                            capture_output=True).stdout.decode(errors="replace").split("\0")
    st = subprocess.run(["git", "status", "--porcelain", "-z", "-uall"], cwd=ROOT,
                        capture_output=True).stdout.decode(errors="replace")
    untracked = [tok[3:] for tok in st.split("\0") if tok.startswith("?? ")]

    files, skipped_archive, skipped_big, skipped_excl = {}, [], [], []
    nbin = ntext = 0
    for rel in set(t for t in tracked if t) | set(untracked):
        if not rel:
            continue
        if rel in EXCL_FILES or any(rel.startswith(p) for p in EXCL_PREFIX):
            skipped_excl.append(rel)
            continue
        if rel in ARCHIVE_FILES or any(rel.startswith(p) for p in ARCHIVE_PREFIX):
            skipped_archive.append(rel)
            continue
        full = os.path.join(ROOT, rel)
        if not os.path.isfile(full):
            continue
        sz = os.path.getsize(full)
        if sz > MAX_FILE:
            skipped_big.append(rel)
            continue
        with open(full, "rb") as fh:
            head = fh.read(8192)
        if is_binary(head + b""):  # head only, binary detect on first 8K
            nbin += 1
        else:
            ntext += 1
        files[rel] = sz

    total = sum(files.values())
    bydir = {}
    for rel, sz in files.items():
        top = rel.split("/")[0] if "/" in rel else "(root)"
        a = bydir.setdefault(top, [0, 0])
        a[0] += 1
        a[1] += sz
    biggest = sorted(files.items(), key=lambda kv: -kv[1])[:15]

    print(json.dumps({
        "files": len(files),
        "text": ntext,
        "binary": nbin,
        "total_mb": round(total / 1048576, 1),
        "skipped_excluded": len(skipped_excl),
        "skipped_archive": len(skipped_archive),
        "skipped_too_big": len(skipped_big),
        "skipped_too_big_list": skipped_big,
    }, indent=2))
    print("\n-- by top dir (files, MB) --")
    for top, (n, sz) in sorted(bydir.items(), key=lambda kv: -kv[1][1]):
        print("%6d %8.1f  %s" % (n, sz / 1048576, top))
    print("\n-- 15 largest included --")
    for rel, sz in biggest:
        print("%9.2f MB  %s" % (sz / 1048576, rel))


if __name__ == "__main__":
    main()
