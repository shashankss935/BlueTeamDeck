#!/usr/bin/env python3
"""Phase 2: remove the loose originals from download/, keep exactly 10 files.

KEEP set (the 10 finals):
  1. BTD-workspace-parts.zip      — 13 .bin parts + sha256 + README (rebuilt, verified)
  2. BlueTeamDeck-source.zip      — source zips incl. Source-ONLY recovery copy
  3. course-PDFs.zip              — current public/courses PDFs
  4. reports.zip                  — work report, export/handover/audit, manifests
  5. screenshots.zip              — 23 UI screenshots incl. lightmode-audit
  6. html-deliverables.zip        — cybershield html + cover sources + book-sources
  7. export-pipeline.zip          — export scripts
  8. technical-handover.zip       — 8 handover docs
  9. documentation.zip            — documentation-sources htmls
 10. archive-index.md             — this manifest (refreshed afterwards)

Plus one hard exception: BlueTeamDeck-Source-ONLY-2026-12-09.zip MUST stay loose
because scripts/site-up.sh restores src/ and tests/ from it on sandbox recycle.
-> so final count = 11 files (10 + the runtime-referenced recovery zip).
Everything else in download/ gets deleted (was verified inside a zip first).
"""
import os
import subprocess

DL = "/home/z/my-project/download"

KEEP = {
    "BTD-workspace-parts.zip",
    "BlueTeamDeck-source.zip",
    "course-PDFs.zip",
    "reports.zip",
    "screenshots.zip",
    "html-deliverables.zip",
    "export-pipeline.zip",
    "technical-handover.zip",
    "documentation.zip",
    "archive-index.md",
    "BlueTeamDeck-Source-ONLY-2026-12-09.zip",  # site-up.sh recovery source
}

deleted, kept = [], []
for name in sorted(os.listdir(DL)):
    path = os.path.join(DL, name)
    if name in KEEP:
        kept.append(name)
        continue
    if os.path.isdir(path):
        subprocess.run(["rm", "-rf", path])
    else:
        os.remove(path)
    deleted.append(name)

print(f"deleted {len(deleted)} entries:")
for d in deleted:
    print(f"  - {d}")
print(f"\nkept {len(kept)}:")
for k in kept:
    print(f"  + {k}")

# final verification
remaining = sorted(os.listdir(DL))
print(f"\nFINAL COUNT: {len(remaining)}")
assert remaining == sorted(KEEP), f"unexpected leftovers: {set(remaining) ^ set(KEEP)}"
print("matches KEEP set exactly")
