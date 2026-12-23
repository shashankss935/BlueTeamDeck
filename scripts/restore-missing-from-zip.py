#!/usr/bin/env python3
"""v203 session: restore files the sandbox recycle wiped from the
untracked working tree.

The BlueTeamDeck workspace lost untracked source files during a sandbox
keep-alive/restore (same class of wipe the git-sync runbook records for
.git/ artifacts). The workspace's own delivery snapshots contain them:
  primary   download/BlueTeamDeck-complete-2026-12-13.zip  (freshest —
            the multi-part payload, sha256-verified at assembly)
  fallback download/BlueTeamDeck-full-project.zip           (2026-12-12)

Rules:
  - only files MISSING locally are extracted — an existing local file is
    always the newer, evolved version and is NEVER overwritten;
  - binaries, archives, DBs, uploads, download/, .git/, build caches and
    anything credential-shaped are skipped outright;
  - every restore is printed with its source zip.
"""
import os
import sys
import zipfile

ROOT = "/home/z/my-project"
# assembled from download/BlueTeamDeck-complete-2026-12-13.zip.part{1,2,3},
# sha256-verified against download/BlueTeamDeck-complete-2026-12-13.zip.sha256
PRIMARY = "/tmp/btd-complete-2026-12-13.zip"
FALLBACK = os.path.join(ROOT, "download/BlueTeamDeck-full-project.zip")

SKIP_PREFIXES = (
    "upload/", "download/", ".git/", ".zcode-site/", "node_modules/",
    ".next/", "db-backups/", ".merge-backup/", "tool-results/",
    "public/courses/", "scripts/pkg-stage/",
)
SKIP_SUFFIXES = (
    ".db", ".zip", ".part", ".png", ".jpg", ".jpeg", ".pdf", ".mp4",
    ".mp3", ".wav", ".pyc", ".enc", ".xlsx", ".docx", ".pptx",
    ".sha256", ".lock", ".tsbuildinfo", ".bak",
)
SKIP_NAMES = {".env", ".env.local", ".z-ai-config", "--width"}
ALLOW_NAMES = {".env.example", ".z-ai-config.example", ".vercelignore",
               ".gitignore", ".prettierrc", ".eslintrc"}
CODE_SUFFIXES = (
    ".ts", ".tsx", ".mjs", ".js", ".cjs", ".sh", ".py", ".json",
    ".prisma", ".md", ".yml", ".yaml", ".css", ".svg", ".txt", ".html",
    ".example",
)


def wanted(name: str) -> bool:
    if name.endswith("/"):
        return False
    base = os.path.basename(name)
    if base in ALLOW_NAMES:
        return True
    if base in SKIP_NAMES:
        return False
    if any(name.startswith(p) for p in SKIP_PREFIXES):
        return False
    if any(name.endswith(s) for s in SKIP_SUFFIXES):
        return False
    return any(name.endswith(s) for s in CODE_SUFFIXES)


def strip_prefix_for(z: zipfile.ZipFile) -> bool:
    """True when the zip nests everything under a single root dir."""
    names = z.namelist()
    has_root_src = any(n.startswith("src/") for n in names)
    nested = [n for n in names if n.count("/") >= 2 and n.split("/", 1)[1].startswith("src/")]
    return (not has_root_src) and len(nested) > 0


def restore_from(zip_path: str, restored: list, tag: str) -> None:
    with zipfile.ZipFile(zip_path) as z:
        strip = strip_prefix_for(z)
        for snap_name in z.namelist():
            if not wanted(snap_name):
                continue
            if strip:
                first, sep, rest = snap_name.partition("/")
                if not sep or not rest:
                    continue
                proj = rest
                if not wanted(proj):
                    continue
            else:
                proj = snap_name
            dst = os.path.join(ROOT, proj)
            if os.path.exists(dst):
                continue  # local file is newer — never overwrite
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with z.open(snap_name) as src, open(dst, "wb") as out:
                out.write(src.read())
            restored.append((proj, tag))


def main() -> int:
    restored: list = []
    restore_from(PRIMARY, restored, "2026-12-13")
    restore_from(FALLBACK, restored, "2026-12-12")
    print(f"restored {len(restored)} files:")
    for proj, tag in restored:
        print(f"  [{tag}] {proj}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
