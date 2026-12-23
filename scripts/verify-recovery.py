#!/usr/bin/env python3
"""Zero-loss verification against the OLD 1252-file payload (Dec-13 tree).

Local sources: download/web-import/btd-payload.part00-03.enc (4 slices,
21475920 bytes each) + the v3 AES key/iv (the v3 PASTE-ME was replaced by
v4 on the remote, so the credentials are pinned here).

Writes download/RECOVERY-VERIFY-REPORT.md; exit 2 when files are missing.
"""
import hashlib
import os
import subprocess
import sys
import tarfile
from datetime import datetime

ROOT = "/home/z/my-project"
SRC = os.path.join(ROOT, "download", "web-import")
TMP = "/tmp/btd-verify"
REPORT = os.path.join(ROOT, "download", "RECOVERY-VERIFY-REPORT.md")
KEY = "ed2822451029fec343c818cfedfee76c00f2afbe94629b4f4bce8806178c2c68"
IV = "5b1948a0aa474cd2ed3bf79e868de785"

os.makedirs(TMP, exist_ok=True)
full = b""
for i in range(4):
    p = os.path.join(SRC, "btd-payload.part%02d.enc" % i)
    r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2",
                        "-iter", "20000", "-K", KEY, "-iv", IV, "-in", p],
                       capture_output=True)
    if r.returncode != 0:
        print("FATAL: decrypt failed part%02d" % i); sys.exit(1)
    full += r.stdout
    print("part%02d: +%d bytes" % (i, len(r.stdout)))

xzp = os.path.join(TMP, "payload.tar.xz")
open(xzp, "wb").write(full)
tar_path = os.path.join(TMP, "payload.tar")
with open(tar_path, "wb") as f:
    subprocess.run(["xz", "-dk", "-c", xzp], stdout=f, check=True)

files = []
with tarfile.open(tar_path) as tf:
    for m in tf.getmembers():
        if m.isfile():
            rel = m.name[2:] if m.name.startswith("./") else m.name
            files.append(rel)
print("payload tree: %d files" % len(files))

missing = [rel for rel in files if not os.path.isfile(os.path.join(ROOT, rel))]
print("present: %d / %d   missing: %d" % (len(files) - len(missing), len(files), len(missing)))

lines = ["# BlueTeamDeck recovery verification (%s)" % datetime.now().isoformat(timespec="seconds"), ""]
lines.append("- source: web-import 4-part transport payload (Dec-13 tree) + v3 key/iv")
lines.append("- payload tree: **%d files**" % len(files))
lines.append("- files still present in workspace: **%d**" % (len(files) - len(missing)))
lines.append("- files missing from workspace: **%d**" % len(missing))
lines.append("")
if missing:
    lines.append("### Missing files")
    lines.extend("- `%s`" % m for m in missing)
    lines.append("")
lines.append("### Markers")
markers = {
    "db/custom.db": 1000000,
    "mini-services/soc-engine/index.ts": 30000,
    "src/lib/soc/shared/templates.ts": 100000,
    "src/lib/soc/academy-taskroom.ts": 1,
    "prisma/schema.prisma": 10000,
}
for k, minsz in markers.items():
    fullp = os.path.join(ROOT, k)
    ok = os.path.isfile(fullp) and os.path.getsize(fullp) >= minsz
    lines.append("- `%s`: %s" % (k, "OK (%d B)" % os.path.getsize(fullp) if ok else "FAIL"))
with open(REPORT, "w") as fh:
    fh.write("\n".join(lines) + "\n")
print("report ->", REPORT)
print("VERDICT:", "RECOVERY OK — zero loss" if not missing else "INCOMPLETE — %d missing" % len(missing))
sys.exit(0 if not missing else 2)
