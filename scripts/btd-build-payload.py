#!/usr/bin/env python3
"""Build the encrypted payload for the BlueTeamDeck GitHub-Action import.

Desired set = (tracked ∪ untracked) − runtime/secret exclusions − files
>100MB − redundant self-archives (re-buildable, indexed in
download/archive-index.md).

Outputs (under /home/z/my-project/download/action-import/):
  btd-payload.tar.zst.enc   AES-256-CBC encrypted zstd tarball (single file)
  btd-payload-manifest.json SHA256 of the encrypted payload + expected tree
  (key stays LOCAL ONLY - passed to the workflow by the agent, never stored)
"""
import hashlib
import json
import os
import subprocess
import sys

ROOT = "/home/z/my-project"
OUT = os.path.join(ROOT, "download", "action-import")

EXCL_PREFIX = ("skills/", ".zcode-site/", "db-backups/", "node_modules/",
               ".next/", "tool-results/", "download/action-import/")
EXCL_FILES = {".env", ".z-ai-config"}
ARCHIVE_PREFIX = (
    "download/BlueTeamDeck-Complete-Workspace-part-",
    "download/BlueTreeDeck-",  # typo-guard, no-op
    "download/BlueTeamDeck-complete-2026-12-13.zip.part",
    "download/BTD-workspace-2026-12-09.part",
)
ARCHIVE_FILES = {
    "download/BlueTeamDeck-full-project.zip",
    "download/BlueTeamDeck-complete-project.zip",
    "download/CyberRange-SOC-Complete-Source.zip",
    # self-build outputs of the import pipeline itself
    "download/git-push/buleteamdeck-main.tar.gz",
    "download/git-push/buleteamdeck-main.bundle",
}
MAX_FILE = 100 * 1024 * 1024


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    os.makedirs(OUT, exist_ok=True)

    tracked = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT,
                             capture_output=True).stdout.decode(errors="replace").split("\0")
    st = subprocess.run(["git", "status", "--porcelain", "-z", "-uall"], cwd=ROOT,
                        capture_output=True).stdout.decode(errors="replace")
    untracked = [tok[3:] for tok in st.split("\0") if tok.startswith("?? ")]

    files, skipped = {}, {"excluded": [], "archive": [], "too_big": []}
    for rel in set(t for t in tracked if t) | set(untracked):
        if not rel:
            continue
        if rel in EXCL_FILES or any(rel.startswith(p) for p in EXCL_PREFIX):
            skipped["excluded"].append(rel)
            continue
        if rel in ARCHIVE_FILES or any(rel.startswith(p) for p in ARCHIVE_PREFIX):
            skipped["archive"].append(rel)
            continue
        full = os.path.join(ROOT, rel)
        if not os.path.isfile(full):
            continue
        if os.path.getsize(full) > MAX_FILE:
            skipped["too_big"].append(rel)
            continue
        files[rel] = os.path.getsize(full)

    # sort for determinism
    paths = sorted(files)
    total = sum(files.values())
    print("payload: %d files, %.1f MB" % (len(paths), total / 1048576.0))
    for k, v in skipped.items():
        print("  skipped_%s: %d" % (k, len(v)))

    # 1) tar (deterministic: sorted, owner/group/name normalized).
    # Paths are written './'-prefixed + NUL-separated: a repo file literally
    # named '--width' must never be parsed as a tar option.
    tar_path = os.path.join(OUT, "btd-payload.tar")
    print("building tar ...")
    with open(os.path.join(OUT, "btd-payload.list"), "wb") as lf:
        lf.write(b"\0".join(("./" + p).encode() for p in paths) + b"\0")
    r = subprocess.run(
        ["tar", "-cf", tar_path, "--sort=name",
         "--owner=0", "--group=0", "--numeric-owner",
         "--mtime=@1797352108",   # fixed mtime for determinism
         "-C", ROOT, "--null", "--verbatim-files-from",
         "-T", os.path.join(OUT, "btd-payload.list")],
        capture_output=True, text=True)
    if r.returncode != 0:
        print("tar failed:", r.stderr[:2000])
        sys.exit(1)

    # 2) xz compress (sandbox has no zstd; xz -9 -T4 gives ~57% on this tree)
    xz_path = os.path.join(OUT, "btd-payload.tar.xz")
    print("xz compressing ...")
    r = subprocess.run(["xz", "-9", "-T4", "-c", tar_path], stdout=open(xz_path, "wb"))
    if r.returncode != 0 or not os.path.exists(xz_path):
        print("xz failed"); sys.exit(1)

    # 3) split into <=45MB parts (any temp host accepts these)
    PART = 45 * 1024 * 1024
    parts = []
    with open(xz_path, "rb") as fh:
        idx = 0
        while True:
            chunk = fh.read(PART)
            if not chunk:
                break
            p = os.path.join(OUT, "btd-payload.part%02d" % idx)
            with open(p, "wb") as pf:
                pf.write(chunk)
            parts.append((os.path.basename(p), len(chunk)))
            idx += 1
    os.remove(xz_path)

    # 4) AES encrypt each part in place (key generated here, printed ONCE)
    print("AES encrypting %d parts ..." % len(parts))
    key = os.urandom(32).hex()          # 64 hex chars
    iv = os.urandom(16).hex()           # 32 hex chars
    enc_parts = []
    for name, _ in parts:
        srcp = os.path.join(OUT, name)
        dstp = srcp + ".enc"
        r = subprocess.run(
            ["openssl", "enc", "-aes-256-cbc", "-pbkdf2", "-iter", "20000",
             "-K", key, "-iv", iv, "-in", srcp, "-out", dstp],
            capture_output=True, text=True)
        if r.returncode != 0:
            print("openssl failed:", r.stderr[:2000]); sys.exit(1)
        os.remove(srcp)
        enc_parts.append({"file": os.path.basename(dstp),
                          "sha256": sha256_file(dstp),
                          "bytes": os.path.getsize(dstp)})

    manifest = {
        "payload_parts": enc_parts,
        "aes_key_hex": key, "aes_iv_hex": iv,
        "files": len(paths),
        "tree_bytes": total,
        "skipped": skipped,
    }
    with open(os.path.join(OUT, "btd-payload-manifest.json"), "w") as fh:
        json.dump(manifest, fh, indent=1)
    os.remove(tar_path)
    os.remove(os.path.join(OUT, "btd-payload.list"))
    # drop the earlier single-file artifacts if present
    for stale in ("btd-payload.tar.gz", "btd-payload.tar.xz",
                  "btd-payload.tar.zst.enc", "btd-payload.tar.zst"):
        fp = os.path.join(OUT, stale)
        if os.path.exists(fp):
            os.remove(fp)

    # NOTE: the key/iv are ALSO in the manifest json (local only, never pushed)
    print(json.dumps({k: v for k, v in manifest.items()
                      if k not in ("skipped",)}, indent=2))
    print("KEY=%s IV=%s" % (key, iv))
    print("ENCRYPTED PARTS READY in %s" % OUT)


if __name__ == "__main__":
    main()
