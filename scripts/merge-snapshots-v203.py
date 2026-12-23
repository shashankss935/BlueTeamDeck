#!/usr/bin/env python3
"""v203 session: 3-way snapshot merge analysis + repair.

State model (evidence: tsc errors + missing modules):
  - the workspace evolved continuously through 2026-12-13 (v~199 era)
  - a sandbox recycle WIPED uncommitted work: untracked files vanished
    (restored separately) and some tracked files reverted to stale
    committed versions
  - snapshots available:
      S1 = download/BlueTeamDeck-full-project.zip          (2026-12-12 18:20)
      S2 = /tmp/btd-complete-2026-12-13.zip               (2026-12-13, newest)
  - the LOCAL tree additionally carries POST-12-13 work (v202 suite,
    sigma console…) that must NEVER be overwritten

Merge rule per file (both snapshots carry the same project layout):
  L  == S1, S1 != S2 → local is the stale 12-12 state; S2 is the newer
                        uncommitted evolution the wipe destroyed → RESTORE S2
  L  == S2            → already the newest snapshot state → keep
  L  != S1 and L != S2→ local evolved PAST both snapshots (v202 work) → keep
  L missing           → restore S2 (fallback S1) — done by the earlier pass

The rule is safe because "L == S1" proves the v202 sessions never touched
this file, so the only difference between S1 and S2 is later work that was
lost — exactly what we want back.
"""
import hashlib
import os
import sys
import zipfile

ROOT = "/home/z/my-project"
S1 = os.path.join(ROOT, "download/BlueTeamDeck-full-project.zip")
S2 = "/tmp/btd-complete-2026-12-13.zip"

SKIP_PREFIXES = (
    "upload/", "download/", ".git/", ".zcode-site/", "node_modules/",
    ".next/", "db-backups/", ".merge-backup/", "tool-results/",
    "public/courses/", "scripts/pkg-stage/", "scripts/__pycache__/",
)
SKIP_SUFFIXES = (".db", ".zip", ".part", ".png", ".jpg", ".jpeg", ".pdf",
                 ".mp4", ".mp3", ".wav", ".pyc", ".enc", ".sha256",
                 ".docx", ".pptx", ".xlsx", ".tsbuildinfo")
SKIP_NAMES = {".env", ".env.local", ".z-ai-config", "--width"}


def wanted(name: str) -> bool:
    if name.endswith("/"):
        return False
    base = os.path.basename(name)
    if base in SKIP_NAMES:
        return False
    if any(name.startswith(p) for p in SKIP_PREFIXES):
        return False
    if any(name.endswith(s) for s in SKIP_SUFFIXES):
        return False
    return True


def strip_prefix(z: zipfile.ZipFile) -> bool:
    names = z.namelist()
    has_root_src = any(n.startswith("src/") for n in names)
    nested = [n for n in names if n.count("/") >= 2 and n.split("/", 1)[1].startswith("src/")]
    return (not has_root_src) and len(nested) > 0


def snapshot_map(zip_path: str) -> dict[str, tuple[bytes, str]]:
    """project path → (content, snapshot member name)"""
    out: dict[str, tuple[bytes, str]] = {}
    with zipfile.ZipFile(zip_path) as z:
        strip = strip_prefix(z)
        for member in z.namelist():
            if not wanted(member):
                continue
            if strip:
                first, sep, rest = member.partition("/")
                if not sep or not rest or not wanted(rest):
                    continue
                proj = rest
            else:
                proj = member
            if proj in out:
                continue
            out[proj] = (z.read(member), member)
    return out


def git_head_blob(proj: str) -> bytes | None:
    """Content of the file at git HEAD, or None when untracked/absent."""
    import subprocess
    try:
        r = subprocess.run(["git", "-C", ROOT, "show", f"HEAD:{proj}"], capture_output=True, timeout=30)
        return r.stdout if r.returncode == 0 else None
    except Exception:
        return None


def main() -> int:
    apply = "--apply" in sys.argv
    s1 = snapshot_map(S1)
    s2 = snapshot_map(S2)
    restore = []  # (project path, source zip)
    counts = {"same_as_s2": 0, "newer_than_snapshots": 0, "restore_s2": 0,
              "missing_restore": 0, "stale_git_revert_restored": 0}
    missing = []
    for proj, (content2, member2) in sorted(s2.items()):
        local_path = os.path.join(ROOT, proj)
        if not os.path.exists(local_path):
            counts["missing_restore"] += 1
            missing.append(proj)
            continue
        with open(local_path, "rb") as f:
            local = f.read()
        if local == content2:
            counts["same_as_s2"] += 1
            continue
        content1 = s1.get(proj)
        local_is_s1 = content1 is not None and local == content1[0]
        # a file that matches git HEAD is a wipe-reverted STALE version:
        # the uncommitted evolution (present in S2) was destroyed
        head = git_head_blob(proj)
        local_is_stale_git = head is not None and local == head
        if local_is_s1 or local_is_stale_git:
            counts["restore_s2"] += 1
            if local_is_stale_git and not local_is_s1:
                counts["stale_git_revert_restored"] += 1
            restore.append((proj, member2, content2))
        else:
            counts["newer_than_snapshots"] += 1
    # files only in S1 (dropped by 12-13 — deliberately) are never restored
    print("buckets:", counts)
    if missing:
        print("still missing locally:", *missing, sep="\n  ")
    print(f"\nwould restore {len(restore)} files from the 12-13 snapshot:")
    for proj, _, _ in restore:
        print(f"  {proj}")
    if apply:
        with zipfile.ZipFile(S2) as z:
            for proj, member, _ in restore:
                dst = os.path.join(ROOT, proj)
                with z.open(member) as src, open(dst, "wb") as out:
                    out.write(src.read())
        print(f"\napplied: restored {len(restore)} files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
