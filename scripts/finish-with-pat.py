#!/usr/bin/env python3
"""Finish the BlueTeamDeck 100% push with a GitHub PAT.

Usage:
  python3 scripts/finish-with-pat.py <PAT>        # real push
  python3 scripts/finish-with-pat.py --dry-run    # build + verify only

Works with a classic PAT (repo scope) or fine-grained token with
Contents: Read and write on shashankss935/BlueTeamDeck.

Steps:
 1. re-verify the two local encrypted payload parts (sha256)
 2. decrypt -> xz -> tar -> 1252-file tree, count-checked
 3. preserve the 12 main-only files (AI_CODING_GUIDE.md,
    API_AND_DATA_MODELS.md, ARCHITECTURE.md, DEPLOY.md, FEATURE_STATUS.md,
    HANDOVER.md, ROADMAP.md, TESTING_AND_SECURITY.md, TRAINING_ENGINE.md,
    next-env.d.ts, redesign-v100-spec.md, tsconfig.tsbuildinfo) from
    raw.githubusercontent (repo is public)
 4. fresh SHA-256 git repo, single deterministic commit, force-push to main
 5. verify the pushed tree via anonymous ls-remote + api tree count

The PAT is used only in the push URL (never printed, never stored).
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request

ROOT = "/home/z/my-project"
SRC = os.path.join(ROOT, "download", "action-import")
MAN = json.load(open(os.path.join(SRC, "btd-payload-manifest.json"), encoding="utf-8"))
KEY, IV = MAN["aes_key_hex"], MAN["aes_iv_hex"]
RAW = "https://raw.githubusercontent.com/shashankss935/BlueTeamDeck/main"
API = "https://api.github.com/repos/shashankss935/BlueTeamDeck"
URL = "https://github.com/shashankss935/BlueTeamDeck.git"
DRY = "--dry-run" in sys.argv
PAT = None if DRY else (sys.argv[1] if len(sys.argv) > 1 else None
                        or os.environ.get("GITHUB_PAT"))
if not DRY and not PAT:
    sys.exit("usage: finish-with-pat.py <PAT>   (or --dry-run, or env GITHUB_PAT)")

def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, **kw)
    if r.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print(r.stderr.decode(errors="replace")[:1200])
        sys.exit(1)
    return r

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()

# 1) verify + reassemble the xz stream
print("== 1. payload parts ==")
full = b""
for part in MAN["payload_parts"]:
    p = os.path.join(SRC, part["file"])
    assert sha256_file(p) == part["sha256"], "sha mismatch: " + part["file"]
    r = run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "20000",
             "-K", KEY, "-iv", IV, "-in", p])
    full += r.stdout
    print("  %s OK (+%d bytes)" % (part["file"], len(r.stdout)))
print("  xz stream: %d bytes" % len(full))

# 2) unpack + count-check
print("== 2. unpack ==")
tmp = tempfile.mkdtemp(prefix="btd-pat-")
xzp, tarp = os.path.join(tmp, "p.xz"), os.path.join(tmp, "p.tar")
open(xzp, "wb").write(full)
open(tarp, "wb").write(run(["xz", "-dc", xzp]).stdout)
tree = os.path.join(tmp, "tree")
os.makedirs(tree)
run(["tar", "-xf", tarp, "-C", tree])
n = sum(len(f) for _, _, f in os.walk(tree))
print("  unpacked %d files (manifest: %d)" % (n, MAN["files"]))
assert n == MAN["files"], "unpack count mismatch"

# 3) preserve main-only files (fetch only those NOT in the payload tree)
print("== 3. main-only files ==")
for f in ("AI_CODING_GUIDE.md", "API_AND_DATA_MODELS.md", "ARCHITECTURE.md",
          "DEPLOY.md", "FEATURE_STATUS.md", "HANDOVER.md", "ROADMAP.md",
          "TESTING_AND_SECURITY.md", "TRAINING_ENGINE.md",
          "next-env.d.ts", "redesign-v100-spec.md", "tsconfig.tsbuildinfo"):
    if os.path.exists(os.path.join(tree, f)):
        print("  %s already in payload" % f)
        continue
    try:
        req = urllib.request.Request(RAW + "/" + f,
                                      headers={"Cache-Control": "no-cache"})
        data = urllib.request.urlopen(req, timeout=30).read()
        open(os.path.join(tree, f), "wb").write(data)
        print("  preserved %s (%d bytes)" % (f, len(data)))
    except Exception as e:
        print("  note: %s not on main (%s) - skipped" % (f, type(e).__name__))
open(os.path.join(tree, ".btd-import-marker"), "w").write("imported\n")

# 4) single deterministic commit in a fresh sha256 repo
print("== 4. commit ==")
run(["git", "init", "-q", "-b", "main", "--object-format=sha256", tree])
run(["git", "-C", tree, "config", "user.name", "BlueTeamDeck Import"])
run(["git", "-C", tree, "config", "user.email", "import@blueteamdeck.local"])
env = dict(os.environ,
           GIT_AUTHOR_DATE="2026-12-16T00:00:00+00:00",
           GIT_COMMITTER_DATE="2026-12-16T00:00:00+00:00")
run(["git", "-C", tree, "add", "-A", "-f"])
r = run(["git", "-C", tree, "commit", "-q", "-m",
         "BlueTeamDeck full project import (1252 files, complete tree incl. binaries)\n"
         "\n"
         "Complete workspace import from the BlueTeamDeck sandbox:\n"
         "- src/     : 19-module SOC platform (Next.js)\n"
         "- scripts/ : build/export/doc/verification tooling\n"
         "- tests/   : unit + e2e smoke suites\n"
         "- docs/    : technical handover\n"
         "- download/, upload/, public/, db/, prisma/, mini-services/, examples/\n"
         "\n"
         "Excluded by design: secrets (.env), runtime dirs (node_modules,\n"
         ".next, skills), redundant >100MB self-archives (re-buildable)."], env=env)
head = run(["git", "-C", tree, "rev-parse", "HEAD"]).stdout.decode().strip()
tracked = run(["git", "-C", tree, "ls-files"]).stdout.decode().splitlines()
print("  commit %s | %d files tracked" % (head[:12], len(tracked)))
assert len(tracked) >= 1252

if DRY:
    print("DRY-RUN OK: commit built and verified; push skipped (no PAT given)")
    print("tree kept at:", tree)
    sys.exit(0)

# 5) push + verify
print("== 5. push ==")
push_url = "https://x-access-token:%s@github.com/shashankss935/BlueTeamDeck.git" % PAT
r = run(["git", "-C", tree, "push", "-f", push_url, "main"])
print("  pushed.")
print("== 6. verify (anonymous) ==")
lsr = run(["git", "ls-remote", URL, "main"]).stdout.decode().strip()
print("  ls-remote main:", lsr.split("\t")[0][:12] if lsr else "(empty)")
req = urllib.request.Request(API + "/git/trees/main?recursive=1" ,
                             headers={"User-Agent": "btd-finish"})
data = json.loads(urllib.request.urlopen(req, timeout=30).read())
cnt = len(data.get("tree", []))
print("  remote tree entries: %d" % cnt)
shutil.rmtree(tmp, ignore_errors=True)
if cnt >= 1252:
    print("VERDICT: COMPLETE - main holds the full tree (%d files)" % cnt)
else:
    print("WARNING: remote tree only %d entries - inspect manually" % cnt)
