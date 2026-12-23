#!/usr/bin/env python3
"""Consolidate download/ to exactly 10 files.

Steps (verify-before-delete everywhere):
  1. Re-verify both workspace part sets (13 .bin parts + 6 part-* files).
  2. Build BTD-workspace-parts.zip from the 13 .bin parts (sha256-verified above).
  3. Rebuild the 3 empty stub zips (technical-handover, documentation) and
     fill export-manifests into reports.zip, add lightmode-audit to screenshots.zip.
  4. Verify every zip with unzip -t.
  5. Delete the loose originals (everything now inside the zips).
  6. Confirm exactly 10 files remain.
"""
import hashlib
import os
import subprocess
import sys
import zipfile

DL = "/home/z/my-project/download"


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def run(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True)


# ---------- 1. verify part sets ----------
btd_sha = os.path.join(DL, "BTD-workspace-2026-12-09.sha256")
ok = 0
with open(btd_sha) as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        expected, rel = line.split()
        path = os.path.join("/home/z/my-project", rel)
        if sha256_file(path) == expected:
            ok += 1
        else:
            print(f"MISMATCH: {rel}")
print(f"1) BTD .bin parts verified: {ok}/13")

old_sha = os.path.join(DL, "BlueTeamDeck-Complete-Workspace-parts.sha256")
ok = 0
with open(old_sha) as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        name, _, hash_ = line.rpartition(":")
        path = os.path.join(DL, name.strip())
        if sha256_file(path) == hash_.strip():
            ok += 1
        else:
            print(f"MISMATCH: {name}")
print(f"1b) old 6-part set verified: {ok}/6")

# ---------- 2. BTD-workspace-parts.zip ----------
parts_zip = os.path.join(DL, "BTD-workspace-parts.zip")
if os.path.exists(parts_zip):
    os.remove(parts_zip)
with zipfile.ZipFile(parts_zip, "w", compression=zipfile.ZIP_STORED) as zf:
    for i in range(13):
        zf.write(os.path.join(DL, f"BTD-workspace-2026-12-09.part{i:02d}.bin"), f"part{i:02d}.bin")
    zf.write(btd_sha, "BTD-workspace-2026-12-09.sha256")
    zf.write(os.path.join(DL, "BlueTeamDeck-Complete-Workspace-README.md"), "README.md")
print(f"2) BTD-workspace-parts.zip built: {os.path.getsize(parts_zip) >> 20} MB")

# ---------- 3. rebuild the stub zips ----------
# technical-handover.zip <- technical-handover/ (8 docs)
th = os.path.join(DL, "technical-handover.zip")
os.remove(th)
with zipfile.ZipFile(th, "w", zipfile.ZIP_DEFLATED) as zf:
    for name in sorted(os.listdir(os.path.join(DL, "technical-handover"))):
        zf.write(os.path.join(DL, "technical-handover", name), f"technical-handover/{name}")
print(f"3a) technical-handover.zip: {len(zipfile.ZipFile(th).namelist())} files")

# documentation.zip <- documentation-sources/ (4 files)
docz = os.path.join(DL, "documentation.zip")
os.remove(docz)
with zipfile.ZipFile(docz, "w", zipfile.ZIP_DEFLATED) as zf:
    for name in sorted(os.listdir(os.path.join(DL, "documentation-sources"))):
        zf.write(os.path.join(DL, "documentation-sources", name), f"documentation-sources/{name}")
print(f"3b) documentation.zip: {len(zipfile.ZipFile(docz).namelist())} files")

# reports.zip += export-manifests/* ; screenshots.zip += lightmode-audit/stage-verify-hosting.png
rz = os.path.join(DL, "reports.zip")
with zipfile.ZipFile(rz) as cur:
    existing_r = set(cur.namelist())
with zipfile.ZipFile(rz, "a", zipfile.ZIP_DEFLATED) as zf:
    for name in sorted(os.listdir(os.path.join(DL, "export-manifests"))):
        target = f"export-manifests/{name}"
        if target not in existing_r:
            zf.write(os.path.join(DL, "export-manifests", name), target)
print(f"3c) reports.zip now: {len(zipfile.ZipFile(rz).namelist())} files")

sz = os.path.join(DL, "screenshots.zip")
with zipfile.ZipFile(sz) as cur:
    existing_s = set(cur.namelist())
with zipfile.ZipFile(sz, "a", zipfile.ZIP_DEFLATED) as zf:
    target = "lightmode-audit/stage-verify-hosting.png"
    if target not in existing_s:
        zf.write(os.path.join(DL, "lightmode-audit", "stage-verify-hosting.png"), target)
print(f"3d) screenshots.zip now: {len(zipfile.ZipFile(sz).namelist())} files")

# ---------- 4. verify every zip ----------
final_zips = [
    "BTD-workspace-parts.zip",
    "BlueTeamDeck-source.zip",
    "course-PDFs.zip",
    "reports.zip",
    "screenshots.zip",
    "html-deliverables.zip",
    "export-pipeline.zip",
    "technical-handover.zip",
    "documentation.zip",
]
for z in final_zips:
    r = run(["unzip", "-t", os.path.join(DL, z)])
    status = "OK" if r.returncode == 0 else f"CORRUPT: {r.stderr[:200]}"
    print(f"4) {z}: {status}")

print("DONE — phase 1 (builds + checks), no deletions yet")
sys.exit(0)
