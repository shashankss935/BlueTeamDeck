#!/usr/bin/env python3
"""100% audit: current tree vs the December source zip, plus Dec-8-12:00 mtime audit.

Writes a machine-checkable report to /tmp/audit-report.json and prints a summary:
  1. file-by-file hash comparison of src/, prisma/, tests/, mini-services/,
     docs/, public/, configs vs the zip's stored copies
  2. mtime audit: which project source files were modified after
     2026-12-08 12:00 (the user's stated reference point)
"""
import hashlib
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path("/home/z/my-project")
ZIP = ROOT / "download" / "BlueTeamDeck-SOC-Simulator-Source-2026-12-09.zip"
CUTOFF = datetime(2026, 12, 8, 12, 0)

# top-level dirs/files the source zip carries
SCOPE = ["src", "prisma", "tests", "mini-services", "docs", "public", "examples",
         "tsconfig.json", "postcss.config.mjs", "next.config.ts", "package.json", "package-lock.json"]


def zip_listing():
    out = subprocess.run(["unzip", "-Z1", str(ZIP)], capture_output=True, text=True, check=True).stdout
    return sorted(ln for ln in out.splitlines() if ln.strip())


def zip_read(name: str) -> bytes | None:
    r = subprocess.run(["unzip", "-p", str(ZIP), name], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


listing = set(zip_listing())

in_scope = {n for n in listing if n.split("/")[0] in SCOPE}
# keep only files
in_scope_files = {n for n in in_scope if not n.endswith("/")}

matched = 0
diff_content = []
missing_on_disk = []
extra_on_disk = []
checked = 0

for name in sorted(in_scope_files):
    disk = ROOT / name
    zdata = zip_read(name)
    if zdata is None or not disk.exists():
        missing_on_disk.append(name)
        continue
    checked += 1
    ddata = disk.read_bytes()
    if len(ddata) == len(zdata) and sha(ddata) == sha(zdata):
        matched += 1
    else:
        diff_content.append(name)

# files present on disk in scope dirs but not in the zip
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

# mtime audit over source files (src/ + configs + prisma + tests + docs + mini-services)
post_cutoff = []
for p in sorted(ROOT.glob("src/**/*")) + sorted(ROOT.glob("prisma/*")) + sorted(ROOT.glob("tests/**/*")) + sorted(ROOT.glob("mini-services/**/*")) + sorted(ROOT.glob("docs/*")):
    if not p.is_file():
        continue
    mt = datetime.fromtimestamp(p.stat().st_mtime)
    if mt > CUTOFF:
        post_cutoff.append((p.relative_to(ROOT).as_posix(), mt.strftime("%Y-%m-%d %H:%M")))

report = {
    "zip_total_files": len(in_scope_files),
    "checked": checked,
    "matched": matched,
    "diff_content": diff_content,
    "missing_on_disk": missing_on_disk,
    "extra_on_disk": extra_on_disk,
    "match_pct": round(100.0 * matched / checked, 2) if checked else 0.0,
    "files_modified_after_dec8_1200": post_cutoff,
    "cutoff": CUTOFF.isoformat(),
}
Path("/tmp/audit-report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False))

print(f"zip in-scope files      : {len(in_scope_files)}")
print(f"checked on disk         : {checked}")
print(f"identical (byte-for-byte): {matched}  ({report['match_pct']}%)")
print(f"different content       : {len(diff_content)}")
print(f"missing on disk         : {len(missing_on_disk)}")
print(f"extra on disk (not zip) : {len(extra_on_disk)}")
for n in diff_content[:10]:
    print(f"  DIFF {n}")
for n in missing_on_disk[:10]:
    print(f"  MISS {n}")
for n in extra_on_disk[:10]:
    print(f"  EXTRA {n}")
print(f"source files modified after 2026-12-08 12:00 : {len(post_cutoff)}")
for n, t in post_cutoff[:25]:
    print(f"  {t}  {n}")
if len(post_cutoff) > 25:
    print(f"  ... and {len(post_cutoff) - 25} more")
