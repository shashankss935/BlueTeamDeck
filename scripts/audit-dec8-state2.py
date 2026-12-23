#!/usr/bin/env python3
"""100% audit + restore: current tree vs the December source zip (v19x state).

Fixes over the first version: uses Python zipfile (unzip -p treats '[id]'
bracket paths as wildcards -> false MISSes). With --restore, copies every
in-scope file whose disk copy is missing/different back from the zip.

Usage:
  python3 scripts/audit-dec8-state2.py          # audit only
  python3 scripts/audit-dec8-state2.py --restore  # audit + repair differences
"""
import hashlib
import json
import sys
import zipfile
from datetime import datetime
from pathlib import Path

ROOT = Path("/home/z/my-project")
ZIP = ROOT / "download" / "BlueTeamDeck-SOC-Simulator-Source-2026-12-09.zip"
CUTOFF = datetime(2026, 12, 8, 12, 0)
SCOPE = ["src", "prisma", "tests", "mini-services", "docs", "public", "examples",
         "tsconfig.json", "postcss.config.mjs", "next.config.ts", "package.json", "package-lock.json"]

RESTORE = "--restore" in sys.argv

def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

zf = zipfile.ZipFile(ZIP)
infos = {i.filename: i for i in zf.infolist() if not i.is_dir()}
in_scope_files = {n for n in infos if n.split("/")[0] in SCOPE}

matched, diff_content, missing_on_disk, restored = 0, [], [], []
checked = 0

for name in sorted(in_scope_files):
    disk = ROOT / name
    zdata = zf.read(name)
    if not disk.exists():
        missing_on_disk.append(name)
        if RESTORE:
            disk.parent.mkdir(parents=True, exist_ok=True)
            disk.write_bytes(zdata)
            restored.append(name)
        continue
    checked += 1
    if sha(disk.read_bytes()) == sha(zdata):
        matched += 1
    else:
        diff_content.append(name)
        if RESTORE:
            disk.write_bytes(zdata)
            restored.append(name)

disk_scope = set()
for top in SCOPE:
    d = ROOT / top
    if not d.exists():
        continue
    if d.is_file():
        disk_scope.add(top)
    else:
        disk_scope.update(p.relative_to(ROOT).as_posix() for p in d.rglob("*") if p.is_file())
extra_on_disk = sorted(disk_scope - in_scope_files)

# zip mtime view: which in-scope files carry a Dec-8-12:00+ timestamp INSIDE the zip
post_cutoff_in_zip = sorted(
    (datetime(*info.date_time).strftime("%Y-%m-%d %H:%M"), name)
    for name, info in infos.items()
    if name in in_scope_files and datetime(*info.date_time) > CUTOFF
)

report = {
    "zip_in_scope_files": len(in_scope_files),
    "checked": checked + len(restored),
    "matched_now": matched + len([r for r in restored]),
    "diff_content_before_restore": diff_content,
    "missing_before_restore": missing_on_disk,
    "restored": restored,
    "extra_on_disk": extra_on_disk,
    "zip_files_dated_after_dec8_1200": post_cutoff_in_zip,
}
Path("/tmp/audit-report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False))

print(f"zip in-scope files       : {len(in_scope_files)}")
print(f"byte-identical           : {matched}")
print(f"different content        : {len(diff_content)}")
print(f"missing on disk          : {len(missing_on_disk)}")
if RESTORE:
    print(f"restored from zip        : {len(restored)}")
for n in (diff_content + missing_on_disk)[:15]:
    print(f"  {'DIFF' if n in diff_content else 'MISS'} {n}")
print(f"extra on disk (not zip)  : {len(extra_on_disk)}")
for n in extra_on_disk[:8]:
    print(f"  EXTRA {n}")
print(f"zip entries dated after 2026-12-08 12:00 : {len(post_cutoff_in_zip)}")
for t, n in post_cutoff_in_zip[:20]:
    print(f"  {t}  {n}")
