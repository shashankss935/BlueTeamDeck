#!/usr/bin/env python3
"""Build download/repo-inventory.md: what shashankss935/BlueTeamDeck contains
vs the complete BlueTeamDeck workspace payload.

Sources (all local, no network needed):
  .git/btd-remote            anonymous clone of main (73 files, refreshed this session)
  payload tree in /tmp       verified unpacked snapshot of the 1252-file payload
  (rebuilds it from download/web-import parts if the tmp tree is gone)
"""
import hashlib, json, os, shutil, subprocess, sys, tempfile

ROOT = "/home/z/my-project"
REMOTE = os.path.join(ROOT, ".git", "btd-remote")
OUT_MD = os.path.join(ROOT, "download", "repo-inventory.md")

def blob_sha256(data: bytes) -> str:
    h = hashlib.sha256()
    h.update(b"blob %d\x00" % len(data)); h.update(data)
    return h.hexdigest()

# --- locate (or rebuild) the verified payload tree -------------------------
tree = None
for d in sorted(os.listdir("/tmp")):
    if d.startswith("btdvfy-") and os.path.isdir("/tmp/%s/tree" % d):
        tree = "/tmp/%s/tree" % d
if tree is None or sum(len(f) for _, _, f in os.walk(tree)) != 1252:
    # rebuild from the 4-part web-import kit
    print("rebuilding payload tree from web-import parts ...")
    SRC = os.path.join(ROOT, "download", "web-import")
    MAN = json.load(open(os.path.join(SRC, "MANIFEST.json"), encoding="utf-8"))
    AM = json.load(open(os.path.join(ROOT, "download", "action-import",
                                     "btd-payload-manifest.json"), encoding="utf-8"))
    full = b""
    for part in MAN["payload_parts"]:
        r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2",
                            "-iter", "20000", "-K", AM["aes_key_hex"],
                            "-iv", AM["aes_iv_hex"], "-in",
                            os.path.join(SRC, part["file"])], capture_output=True)
        assert r.returncode == 0 and len(r.stdout) == part["slice_bytes"]
        full += r.stdout
    tmp = tempfile.mkdtemp(prefix="btdinv-")
    xzp, tarp = os.path.join(tmp, "p.xz"), os.path.join(tmp, "p.tar")
    open(xzp, "wb").write(full)
    subprocess.run(["xz", "-dc", xzp], stdout=open(tarp, "wb"), check=True)
    tree = os.path.join(tmp, "tree"); os.makedirs(tree)
    subprocess.run(["tar", "-xf", tarp, "-C", tree], check=True)

# --- remote file list + shas -----------------------------------------------
out = subprocess.run(["git", "-C", REMOTE, "ls-tree", "-r", "HEAD"],
                     capture_output=True, text=True, check=True).stdout
remote = {}
for line in out.splitlines():
    meta, path = line.split("\t", 1)
    remote[path] = meta.split()[2]   # 64-hex sha256 blob sha

# --- payload file list + local shas ----------------------------------------
payload = {}
for dirpath, _, fs in os.walk(tree):
    for fn in fs:
        rel = os.path.relpath(os.path.join(dirpath, fn), tree)
        payload[rel] = open(os.path.join(dirpath, fn), "rb").read()

# --- compare ----------------------------------------------------------------
on_remote_exact = [p for p in remote if p in payload
                   and blob_sha256(payload[p]) == remote[p]]
on_remote_drift = [p for p in remote if p in payload
                   and blob_sha256(payload[p]) != remote[p]]
on_remote_extra = [p for p in remote if p not in payload]
missing = [p for p in payload if p not in remote]
print("remote files: %d | payload: %d | byte-exact overlap: %d | drifted: %d | "
      "remote-extra: %d | missing on remote: %d"
      % (len(remote), len(payload), len(on_remote_exact), len(on_remote_drift),
         len(on_remote_extra), len(missing)))

# --- gap by top-level dir ----------------------------------------------------
def top(p): return p.split("/")[0] if "/" in p else "(root)"
gap_by_dir = {}
for p in missing:
    d = top(p); gap_by_dir[d] = gap_by_dir.get(d, 0) + 1
gap_by_dir = sorted(gap_by_dir.items(), key=lambda kv: -kv[1])

payload_by_dir = {}
for p in payload:
    d = top(p); payload_by_dir[d] = payload_by_dir.get(d, 0) + 1
payload_by_dir = sorted(payload_by_dir.items(), key=lambda kv: -kv[1])

# --- write the report --------------------------------------------------------
with open(OUT_MD, "w", encoding="utf-8") as f:
    f.write("# BlueTeamDeck repo inventory — %s\n\n" % "2026-12-16")
    f.write("Repo: [shashankss935/BlueTeamDeck](https://github.com/shashankss935/BlueTeamDeck), "
            "branch `main`, Git SHA-256 object format. Comparison basis: the verified "
            "1252-file workspace payload (AES-encrypted import kit, byte-compared against "
            "the sandbox this session).\n\n")
    f.write("## Headline\n\n")
    f.write("| Metric | Count |\n|---|---|\n")
    f.write("| Files on `main` (all commits) | **%d** |\n" % len(remote))
    f.write("| Files in complete workspace payload | **%d** |\n" % len(payload))
    f.write("| Byte-exact overlap (already on remote) | %d |\n" % len(on_remote_exact))
    f.write("| On remote but drifted vs workspace | %d |\n" % len(on_remote_drift))
    f.write("| On remote only (not in payload / junk) | %d |\n" % len(on_remote_extra))
    f.write("| **Missing from remote (the gap)** | **%d** |\n" % len(missing))
    f.write("\nRemote total size: %.2f MB — the complete tree is %.1f MB.\n\n"
            % (sum(len(payload[p]) for p in remote if p in payload) / 1048576.0,
               sum(len(v) for v in payload.values()) / 1048576.0))

    f.write("## How main got its files\n\n")
    f.write("| Commit | Date (UTC) | What |\n|---|---|---|\n")
    f.write("| `89b684e` | 2026-12-15 15:32 | repo-created README (web) |\n")
    f.write("| `a1dd042` | 2026-12-15 15:46 | sync batch 1 — 29 files (MCP relay, 27 byte-verified) |\n")
    f.write("| `bbee0b0` | 2026-12-16 02:43 | sync batch 2 — 16 files (MCP relay) |\n")
    f.write("| `7b7ebc8` | 2026-12-16 02:57 | web upload — 19 root config/docs files |\n")
    f.write("| `6bd1d6a` | 2026-12-16 02:58 | web upload — 10 root docs files |\n")
    f.write("| `399b6d9` | 2026-12-16 03:23 | `src/app/page.tsx` (MCP channel test) |\n")
    f.write("| `8371e1a` | 2026-12-16 04:31 | `.env` removed (was web-uploaded; contains no secret) |\n\n")

    f.write("## The gap by directory (missing from remote)\n\n")
    f.write("| Directory | Missing | Payload total |\n|---|---|---|\n")
    pdir = dict(payload_by_dir)
    for d, n in gap_by_dir:
        f.write("| `%s/` | **%d** | %d |\n" % (d, n, pdir.get(d, n)))
    for d, n in payload_by_dir:
        if d not in dict(gap_by_dir):
            f.write("| `%s/` | 0 (complete) | %d |\n" % (d, n))
    f.write("\n## What remote-only files exist\n\n")
    for p in sorted(on_remote_extra):
        f.write("- `%s` (%d bytes) — not part of the workspace payload\n"
                % (p, len(open(os.path.join(REMOTE, p), 'rb').read()) if os.path.exists(os.path.join(REMOTE, p)) else -1))
    f.write("\n`tsconfig.tsbuildinfo` and `--width` are build/junk artifacts; the import "
            "replaces the whole tree, removing them.\n\n")
    f.write("## Conclusion\n\n")
    f.write("`main` holds %.0f%% of the project. The remaining %d files (incl. ALL "
            "binaries: db, pdf, png, mp4 — untransmittable via the text-only MCP "
            "channel) ship in one shot with the GitHub Action import kit: "
            "`download/web-import/` (4 parts x 20.5 MB + `import.yml`, 3 steps, "
            "~5 minutes).\n" % (100.0 * len(on_remote_exact) / len(payload), len(missing)))

print("written:", OUT_MD)
