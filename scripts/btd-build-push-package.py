#!/usr/bin/env python3
"""Build the push-ready package for the BlueTeamDeck repo main branch.

Memory-safe approach: NO clone of the 2.6GB local object store (pack-objects
gets OOM-killed). Instead: copy the tracked working-tree files (minus
exclusions) into a fresh repo, make ONE clean commit, then bundle + tar.

Outputs under /home/z/my-project/download/git-push/:
  buleteamdeck-main.bundle   — one-commit branch "main" (the whole project)
  buleteamdeck-main.tar.gz   — same tree as plain tarball
  SHA256SUMS.txt             — checksums
  PUSH-TO-MAIN.md            — written separately by the runbook script
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys

REPO = "/home/z/my-project"
OUT = os.path.join(REPO, "download", "git-push")
WORK = "/tmp/btd-main-src"

EXCLUDE_PREFIXES = [
    "download/BlueTeamDeck-Complete-Workspace-part-",   # 4x 200MB
    "download/BlueTeamDeck-complete-2026-12-13.zip.part",  # 3x 172MB
    "download/BTD-workspace-2026-12-09.part",           # 12x 90MB
]
EXCLUDE_EXACT = {
    "download/BlueTeamDeck-full-project.zip",           # 86MB
    "download/BlueTeamDeck-complete-project.zip",
    "download/CyberRange-SOC-Complete-Source.zip",
    ".env",                                             # secret
}

GITIGNORE_ADD = """
# --- added 2026-12-15: keep repo under GitHub's 100MB file limit ---
# bulk self-archives are re-buildable; index: download/archive-index.md
download/BlueTeamDeck-Complete-Workspace-part-*
download/BlueTeamDeck-complete-2026-12-13.zip.part*
download/BTD-workspace-2026-12-09.part*.bin
download/BlueTeamDeck-full-project.zip
download/BlueTeamDeck-complete-project.zip
download/CyberRange-SOC-Complete-Source.zip
.env
"""

COMMIT_MSG = """BlueTeamDeck full project sync (v202 era, 2026-12-15)

Complete workspace of BlueTeamDeck (formerly CyberRange-SOC):
- src/     : 19-module SOC platform (Next.js), guided mode platform-wide (v88+)
- scripts/ : build/export/doc/verification tooling
- tests/   : 768 unit tests + e2e smoke suites
- docs/    : technical handover and documentation sources
- download/: coursework PDFs, project book, reports (small assets only)
- db/, prisma/, mini-services/, examples/, public/

Excluded: >100MB bulk self-archives (re-buildable, indexed in
download/archive-index.md) and secrets (.env). Local sandbox history
(v1..v202) preserved separately in the sandbox git bundle."""


def run(cmd, cwd=None, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if check and r.returncode != 0:
        print(f"FAILED: {' '.join(cmd)}\n{r.stdout}\n{r.stderr}")
        sys.exit(1)
    return r


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def excluded(path):
    if path in EXCLUDE_EXACT:
        return True
    return any(path.startswith(p) for p in EXCLUDE_PREFIXES)


def main():
    os.makedirs(OUT, exist_ok=True)
    if os.path.exists(WORK):
        shutil.rmtree(WORK)
    os.makedirs(WORK)

    print("1) listing tracked files ...")
    files = run(["git", "ls-files", "-z"], cwd=REPO).stdout.split("\0")
    files = [f for f in files if f and not excluded(f)]
    print(f"   {len(files)} files to include")

    print("2) copying tree ...")
    total = 0
    for f in files:
        src = os.path.join(REPO, f)
        dst = os.path.join(WORK, f)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
        total += os.path.getsize(src)
    print(f"   {total/1048576:.1f} MB")

    print("3) fresh repo + single commit ...")
    run(["git", "init", "-q", "-b", "main"], cwd=WORK)
    gi = os.path.join(WORK, ".gitignore")
    base_gi = os.path.join(REPO, ".gitignore")
    with open(gi, "w") as fh:
        fh.write(open(base_gi).read() if os.path.exists(base_gi) else "")
        fh.write(GITIGNORE_ADD)
    # -f: the sandbox repo tracks files that later .gitignore rules exclude
    # (legacy-tracked PDFs, scripts/book/, tool-results/ …). The user wants
    # the ENTIRE project, so force-add: WORK contains only copied tracked
    # files, so -f adds exactly the sandbox's tracked set minus exclusions.
    run(["git", "add", "-A", "-f"], cwd=WORK)
    run(["git", "-c", "user.name=BlueTeamDeck Sync",
         "-c", "user.email=sync@blueteamdeck.local",
         "commit", "-q", "-m", COMMIT_MSG], cwd=WORK)

    print("4) bundle ...")
    bundle = os.path.join(OUT, "buleteamdeck-main.bundle")
    if os.path.exists(bundle):
        os.remove(bundle)
    run(["git", "-C", WORK, "bundle", "create", bundle, "main"])
    # verify bundle is usable
    v = run(["git", "bundle", "verify", bundle], check=False)
    assert v.returncode == 0, "bundle verify failed"

    print("5) tarball ...")
    tar = os.path.join(OUT, "buleteamdeck-main.tar.gz")
    if os.path.exists(tar):
        os.remove(tar)
    run(["tar", "-czf", tar, "-C", WORK, "--exclude=.git", "."])

    print("6) checksums ...")
    with open(os.path.join(OUT, "SHA256SUMS.txt"), "w") as fh:
        for name in ("buleteamdeck-main.bundle", "buleteamdeck-main.tar.gz"):
            fh.write(f"{sha256(os.path.join(OUT, name))}  {name}\n")

    head = run(["git", "rev-parse", "HEAD"], cwd=WORK).stdout.strip()
    n = int(run(["git", "ls-files"], cwd=WORK).stdout.strip().count("\n") + 1)
    biggest = []
    for f in files:
        biggest.append((os.path.getsize(os.path.join(WORK, f)), f))
    biggest.sort(reverse=True)
    biggest = [f"{sz} {f}" for sz, f in biggest[:3]]
    print(json.dumps({
        "commit": head,
        "files": n,
        "tree_mb": round(total / 1048576, 1),
        "bundle_mb": round(os.path.getsize(bundle) / 1048576, 1),
        "tar_mb": round(os.path.getsize(tar) / 1048576, 1),
        "biggest_files": biggest,
    }, indent=2))


if __name__ == "__main__":
    main()
