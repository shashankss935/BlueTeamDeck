#!/usr/bin/env python3
"""v5 payload builder (2026-12-18 tree) — canonical remote builder + the
redundant self-archive download/BlueTeamDeck-Source-ONLY-2026-12-17-v203.zip
added to ARCHIVE_FILES (re-buildable self-snapshot, same category as the
other excluded self-archives, per the builder's documented intent).

Outputs (under /home/z/my-project/download/action-import/):
  btd-payload.partNN.enc        AES-256-CBC encrypted slices of the xz stream
  btd-payload-manifest.json     part sha256s + expected tree (key LOCAL ONLY)
"""
import hashlib
import json
import os
import subprocess
import sys

ROOT = "/home/z/my-project"
OUT = os.path.join(ROOT, "download", "action-import")

EXCL_PREFIX = ("skills/", ".zcode-site/", "db-backups/", "node_modules/",
               ".next/", "tool-results/", "download/action-import/",
               "download/web-import/")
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
    # v5: redundant self-snapshot of the source tree (re-buildable)
    "download/BlueTeamDeck-Source-ONLY-2026-12-17-v203.zip",
    "download/BlueTeamDeck-Source-ONLY-2026-12-17-v203.zip.sha256",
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
    # clear stale encrypted parts from previous builds
    for fn in os.listdir(OUT):
        if fn.endswith(".enc"):
            os.remove(os.path.join(OUT, fn))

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

    paths = sorted(files)
    total = sum(files.values())
    print("payload: %d files, %.1f MB" % (len(paths), total / 1048576.0))
    for k, v in skipped.items():
        print("  skipped_%s: %d" % (k, len(v)))

    tar_path = os.path.join(OUT, "btd-payload.tar")
    print("building tar ...")
    with open(os.path.join(OUT, "btd-payload.list"), "wb") as lf:
        lf.write(b"\0".join(("./" + p).encode() for p in paths) + b"\0")
    r = subprocess.run(
        ["tar", "-cf", tar_path, "--sort=name",
         "--owner=0", "--group=0", "--numeric-owner",
         "--mtime=@1797352108",
         "-C", ROOT, "--null", "--verbatim-files-from",
         "-T", os.path.join(OUT, "btd-payload.list")],
        capture_output=True, text=True)
    if r.returncode != 0:
        print("tar failed:", r.stderr[:2000])
        sys.exit(1)

    print("xz compressing ...")
    xz_path = os.path.join(OUT, "btd-payload.tar.xz")
    r = subprocess.run(["xz", "-9", "-T4", "-c", tar_path], stdout=open(xz_path, "wb"))
    if r.returncode != 0 or not os.path.exists(xz_path):
        print("xz failed"); sys.exit(1)
    print("xz stream: %d bytes" % os.path.getsize(xz_path))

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

    print("AES encrypting %d parts ..." % len(parts))
    key = os.urandom(32).hex()
    iv = os.urandom(16).hex()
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

    print(json.dumps({k: v for k, v in manifest.items()
                      if k not in ("skipped", "aes_key_hex", "aes_iv_hex")}, indent=2))
    print("ENCRYPTED PARTS READY in %s" % OUT)


if __name__ == "__main__":
    main()
