#!/usr/bin/env python3
"""Generate IMPORT-WORKFLOW-PASTE-ME-v5.yml from the verified v4 original
(fetched from raw main). Surgical replacements only; everything else is
preserved verbatim:

  1. on.push trigger: 'branches: ain]'  -> 'branches: [main]' (v4 shipped the typo)
  2. 5 part sha256 lines                  -> fresh v5 hashes
  3. AES_KEY / AES_IV                      -> fresh v5 key/iv
  4. no-op guard   '-ge 1500'              -> '-ge 1400' (v5 tree is ~1434 blobs)
  5. unpack guard  '-ge 2400'              -> '-ge 1340' (v5 payload = 1422 files)
  6. commit message                        -> 2026-12-18 tree, 1422 files
  7. header comment block                  -> v5 notes

Prints a YAML sanity parse + the trigger line + blob sha256 of the result.
"""
import hashlib, json, re, sys

SRC = "/tmp/paste-me.yml"
DST = "/home/z/my-project/scripts/IMPORT-WORKFLOW-PASTE-ME-v5.yml"
MAN_WEB = json.load(open("/home/z/my-project/download/web-import/MANIFEST.json", encoding="utf-8"))
MAN_ACT = json.load(open("/home/z/my-project/download/action-import/btd-payload-manifest.json", encoding="utf-8"))
KEY, IV = MAN_ACT["aes_key_hex"], MAN_ACT["aes_iv_hex"]

raw = open(SRC, "rb").read().decode("utf-8")


def sub1(pattern, repl, s, flags=0):
    new, n = re.subn(pattern, repl, s, count=1, flags=flags)
    if n != 1:
        print("FAILED replacement:", pattern[:80]); sys.exit(1)
    return new


# --- 1) push trigger typo ---
for ln in raw.split("\n"):
    if "branches" in ln:
        print("raw trigger line bytes:", repr(ln.strip()))
raw = sub1(r"[ ]*branches:.*\]", "    branches: [main]", raw)

# --- 2) part sha256 lines (5 dl lines, in order) ---
parts = MAN_WEB["payload_parts"]
assert len(parts) == 5, "expected 5 parts, got %d" % len(parts)
for p in parts:
    pat = r"dl %s [0-9a-f]{64}" % re.escape(p["file"])
    if not re.search(pat, raw):
        print("FAILED: no dl line for", p["file"]); sys.exit(1)
    raw = sub1(pat, "dl %s %s" % (p["file"], p["sha256"]), raw)

# --- 3) key/iv ---
raw = sub1(r"AES_KEY: [0-9a-f]{64}", "AES_KEY: %s" % KEY, raw)
raw = sub1(r"AES_IV: [0-9a-f]{32}", "AES_IV: %s" % IV, raw)

# --- 4+5) guards ---
raw = sub1(r'\[ "\$N" -ge 1500 \]', '[ "$N" -ge 1400 ]', raw)
raw = sub1(r'\[ "\$N" -ge 2400 \]', '[ "$N" -ge 1340 ]', raw)

# --- 6) commit message ---
old_msg_head = 'git commit -q -m "BlueTeamDeck full project import (2481 files, complete v0.4.0 tree incl. binaries)'
new_msg_head = 'git commit -q -m "BlueTeamDeck full project import (1422 files, complete 2026-12-18 tree incl. binaries)'
if old_msg_head not in raw:
    print("FAILED: commit message head not found"); sys.exit(1)
raw = raw.replace(old_msg_head, new_msg_head)

old_body = """Complete workspace import from the BlueTeamDeck sandbox (2026-12-17):
          - src/     : 19-module SOC platform (Next.js, 609-template catalog)
          - scripts/ : build/export/doc/verification tooling
          - tests/   : unit + e2e smoke suites (152 files)
          - docs/    : technical handover (zip line) + root docs (workspace line)
          - download/, upload/, public/, db/, prisma/, mini-services/, examples/

          Excluded by design: secrets (.env), runtime dirs (node_modules,
          .next, skills), redundant >100MB self-archives (re-buildable).
          Files that existed only on previous main are preserved.
          Imported and verified via GitHub Actions + SHA-256 payload manifest."""
new_body = """Complete workspace import from the BlueTeamDeck sandbox (2026-12-18):
          - src/     : 19-module SOC platform incl. the restored local-asr hook
          - scripts/ : build/export/doc/verification/import tooling
          - tests/   : unit + e2e smoke suites
          - docs/    : technical handover docs + root docs preserved from main
          - db/, public/, prisma/, mini-services/, examples/, upload/

          Excluded by design: secrets (.env), runtime dirs (node_modules,
          .next, skills, db-backups, tool-results), redundant self-archives
          and the re-buildable scripts/pkg-stage staging copy.
          Files that existed only on previous main are preserved.
          Imported and verified via GitHub Actions + SHA-256 payload manifest."""
if old_body not in raw:
    print("FAILED: commit message body not found"); sys.exit(1)
raw = raw.replace(old_body, new_body)

# --- 7) header comment block ---
old_hdr = """# One-shot importer v4 (transport-site payload source, 2026-12-17 v0.4.0
# tree). Downloads the 5 encrypted payload parts (AES-256-CBC; each part
# is a standalone ciphertext of a SLICE of the xz stream) from the
# project's own public transport site, verifies each part by SHA-256,
# decrypts, untars, preserves files that exist only on current main, and
# force-pushes the COMPLETE tree (2481 files incl. binaries: db, pdf,
# png, mp4) to main as a single commit. The workflow file keeps itself
# byte-identical in the pushed tree.
#
# v4 changes vs v3:
#   - 5 transport parts (the v0.4.0 tree xz-stream is 101 MB; 4 hardcoded
#     slices exceeded the 25 MB web-upload limit) — NSLICE is computed
#     from the stream size, currently 5 x 19.27 MiB.
#   - no-op guard raised 300 -> 1500 blobs (incremental sync batches had
#     pushed main past the old threshold before the import ran).
#   - trigger typo fixed: branches: ain] (was "ain]").
#   - unpack guard: 2400 (payload now 2481 files)."""
new_hdr = """# One-shot importer v5 (transport-site payload source, 2026-12-18 tree).
# Downloads the 5 encrypted payload parts (AES-256-CBC; each part is a
# standalone ciphertext of a SLICE of the xz stream) from the project's own
# public transport site, verifies each part by SHA-256, decrypts, untars,
# preserves files that exist only on current main, and force-pushes the
# COMPLETE tree (1422 files incl. binaries: db, pdf, png, mp4) to main as a
# single commit. The workflow file keeps itself byte-identical in the
# pushed tree.
#
# v5 changes vs v4:
#   - fresh 2026-12-18 payload (1422 files): restored local-asr hook,
#     .env.example v71, ui-quick-verify + recovery tooling, current
#     db/custom.db; the re-buildable scripts/pkg-stage staging copy is
#     no longer shipped.
#   - no-op guard 1500 -> 1400 blobs (the 2026-12-18 tree is ~1434 blobs;
#     keeping 1500 would re-run the import on every later push).
#   - unpack guard: 2400 -> 1340 (payload now 1422 files).
#   - push trigger ACTUALLY fixed this time: branches: [main] (v4 shipped
#     the "ain]" typo), so the paste itself kicks off the import;
#     workflow_dispatch stays as the manual fallback."""
if old_hdr not in raw:
    print("FAILED: header comment block not found"); sys.exit(1)
raw = raw.replace(old_hdr, new_hdr)

open(DST, "w", encoding="utf-8").write(raw)

# --- verify ---
data = raw.encode("utf-8")
h = hashlib.sha256(); h.update(b"blob %d\x00" % len(data)); h.update(data)
print("v5 file:", DST)
print("bytes:", len(data), "| lines:", raw.count("\n") + 1)
print("blob sha256:", h.hexdigest())
for ln in raw.split("\n"):
    if "branches" in ln or "set -eu" in ln or ln.strip().startswith("dl ") \
       or ln.strip().startswith("AES_KEY") or ln.strip().startswith("AES_IV") \
       or "-ge" in ln:
        print("  |", ln.strip())

try:
    import yaml
    y = yaml.safe_load(raw)
    on = y.get("on", y.get(True, {}))
    print("YAML OK. triggers:", on, "| jobs:", list(y["jobs"].keys()),
          "| steps:", [s.get("name") or s.get("uses", "?") for s in y["jobs"]["import"]["steps"]])
except ImportError:
    print("(pyyaml not installed - skipping syntax parse)")
except Exception as e:
    print("YAML PARSE FAILED:", e); sys.exit(1)
