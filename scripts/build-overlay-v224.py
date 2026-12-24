#!/usr/bin/env python3
"""Build the v224 overlay payload — the full redesigned BlueTeamDeck tree.

Follows the exact v218/v219 recipe so fetch-overlay.mjs remains drop-in:
  * file set = git ls-files (tracked) minus the bulk self-archives and secrets
  * tar.gz of the tree at repo root (entries relative, no ./ prefix)
  * split into 16 MiB parts named btd-v224-part-NN
  * emit sha256 of every part + the concatenated tar for pinning
  * verify the round-trip: concat parts -> sha256 -> gunzip -> tar -t count

Outputs:
  /home/z/my-project/overlay-v224/out/btd-v224-part-NN
  /home/z/my-project/overlay-v224/out/PINS.md   (ready to paste into fetch-overlay.mjs)
"""
import hashlib
import os
import subprocess
import sys

ROOT = "/home/z/my-project"
OUT = os.path.join(ROOT, "overlay-v224", "out")
TAR = os.path.join(OUT, "btd-v224-complete.tar.gz")
PART_SIZE = 16 * 1024 * 1024

EXCLUDE_PREFIXES = (
    "download/BlueTeamDeck-Complete-Workspace-part-",
    "download/BlueTeamDeck-complete-2026-12-13.zip.part",
    "download/BTD-workspace-2026-12-09.part",
    # v224 hygiene: these are untracked now, but the builder refuses to
    # ship them even if the volatile index ever re-adds them (the exact
    # class that broke BOTH v220 deploys)
    "upload/",
    "download/",
    "db/",
    "tool-results/",
    "prisma/db/",
    "overlay-parts/",
    "overlay-v209/",
    "overlay-v220/",
    "overlay-v221/",
    "overlay-v222/",
    "overlay-v223/",
    "overlay-v224/",
    "backups/",
)
EXCLUDE_EXACT = {
    ".env",
    "--width",
    "download/BlueTeamDeck-full-project.zip",
    "download/BlueTeamDeck-complete-project.zip",
    "download/CyberRange-SOC-Complete-Source.zip",
}


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def excluded(path):
    return path in EXCLUDE_EXACT or any(path.startswith(p) for p in EXCLUDE_PREFIXES)


def main():
    os.makedirs(OUT, exist_ok=True)

    print("1) listing tracked files ...")
    files = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True)
    paths = [p for p in files.stdout.decode().split("\0") if p and not excluded(p)]
    print(f"   {len(paths)} files")

    print("2) building tarball (git archive for byte-exactness with tracked HEAD) ...")
    # git archive on HEAD would miss the uncommitted redesign; instead add the
    # working-tree versions to the index in a temp index so the tar matches the
    # CURRENT (verified) tree, tracked files only.
    env = dict(os.environ, GIT_INDEX_FILE=os.path.join(OUT, ".tmp-index"))
    subprocess.run(["git", "read-tree", "HEAD"], cwd=ROOT, env=env, check=True)
    # stage current contents of every tracked file (captures the redesign edits)
    upd = subprocess.run(["git", "add", "-u"], cwd=ROOT, env=env, check=True)
    ls = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, env=env, capture_output=True, check=True)
    staged = [p for p in ls.stdout.decode().split("\0") if p and not excluded(p)]
    print(f"   staged {len(staged)} current files")
    with open(TAR, "wb") as fh:
        subprocess.run(
            ["git", "archive", "--format=tar.gz", "--worktree-attributes", "HEAD"],
            cwd=ROOT, env=env, stdout=fh, check=True,
        )
    # NOTE: git archive of the temp index commit isn't possible pre-commit, so
    # rebuild the tar from the working tree directly for full fidelity:
    os.remove(TAR)
    with open(os.path.join(OUT, ".filelist"), "w") as fh:
        fh.write("\0".join(staged))
    with open(TAR, "wb") as fh:
        # deterministic-ish tar: sorted list, no ownership noise
        subprocess.run(
            ["tar", "--null", "-czf", "/dev/stdout", "--no-recursion", "--files-from", os.path.join(OUT, ".filelist")],
            cwd=ROOT, stdout=fh, check=True,
        )
    tar_sha = sha256_file(TAR)
    size = os.path.getsize(TAR)
    print(f"   tar.gz: {size/1048576:.1f} MB  sha256={tar_sha}")

    print("3) splitting into parts ...")
    with open(TAR, "rb") as fh:
        n = 0
        while True:
            chunk = fh.read(PART_SIZE)
            if not chunk:
                break
            p = os.path.join(OUT, f"btd-v224-part-{n:02d}")
            with open(p, "wb") as out:
                out.write(chunk)
            print(f"   btd-v224-part-{n:02d}  {len(chunk)} bytes  sha256={hashlib.sha256(chunk).hexdigest()}")
            n += 1

    print("4) round-trip verification ...")
    # concat -> sha -> tar -t
    cat = subprocess.run(
        f"cat {OUT}/btd-v224-part-* > {OUT}/.rt.tar.gz", shell=True, check=True
    )
    rt_sha = sha256_file(os.path.join(OUT, ".rt.tar.gz"))
    assert rt_sha == tar_sha, f"round-trip sha mismatch: {rt_sha} != {tar_sha}"
    t = subprocess.run(["tar", "-tzf", os.path.join(OUT, ".rt.tar.gz")], capture_output=True, check=True)
    count = len([x for x in t.stdout.decode().splitlines() if x.strip()])
    print(f"   parts concat -> sha OK ({rt_sha[:16]}…), tar lists {count} entries")
    os.remove(os.path.join(OUT, ".rt.tar.gz"))
    os.remove(os.path.join(OUT, ".filelist"))

    print("5) writing PINS.md ...")
    part_pins = []
    for f in sorted(os.listdir(OUT)):
        if f.startswith("btd-v224-part-"):
            part_pins.append((f, sha256_file(os.path.join(OUT, f))))
    with open(os.path.join(OUT, "PINS.md"), "w") as fh:
        fh.write("## v224 overlay pins (paste into scripts/fetch-overlay.mjs)\n\n")
        fh.write("```js\n")
        fh.write(f"const TAR_SHA256 = '{tar_sha}'\n")
        fh.write("const PARTS = [\n")
        for name, sha in part_pins:
            fh.write(f"  ['{name}', '{sha}'],\n")
        fh.write("]\n")
        fh.write("```\n")
    print("   done:", os.path.join(OUT, "PINS.md"))
    print("\nOK — v224 payload ready")


if __name__ == "__main__":
    sys.exit(main())
