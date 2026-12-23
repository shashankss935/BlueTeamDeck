#!/usr/bin/env python3
"""Create the FIXED import workflow from the verified original.

Only 3 surgical edits; every other byte is preserved verbatim:
  1. trigger branch line (original is broken: "branches: ain]") -> [main]
  2. download step: set -euxo -> set -euo  (gofile tokens must not hit logs)
  3. decrypt step:  set -euxo -> set -euo  (AES key must not hit logs)
The commit/push step keeps -x (GITHUB_TOKEN is auto-masked by Actions).
Prints the new blob sha256 + a YAML sanity parse + the trigger line.
"""
import hashlib, re, sys

SRC = "/home/z/my-project/download/action-import/import-workflow.yml"
DST = "/home/z/my-project/scripts/import-workflow-FIXED.yml"

raw = open(SRC, "rb").read().decode("utf-8")

# --- show the raw trigger line bytes for the record ---
for ln in raw.split("\n"):
    if "branches" in ln:
        print("raw trigger line bytes:", repr(ln.strip()))

# --- edit 1: fix the push trigger ---
fixed, n1 = re.subn(r"[ ]*branches:.*\]", "    branches: [main]", raw, count=1)
if n1 != 1:
    print("EDIT1 FAILED (trigger line pattern not found)"); sys.exit(1)

# --- edits 2+3: drop -x from the first two set lines only ---
fixed, n2 = re.subn(r"set -euxo pipefail", "set -euo pipefail", fixed, count=2)
if n2 != 2:
    print("EDIT2/3 FAILED (expected >=2 set -euxo lines, found %d)" % n2); sys.exit(1)

open(DST, "w", encoding="utf-8").write(fixed)

# --- verify ---
data = fixed.encode("utf-8")
h = hashlib.sha256(); h.update(b"blob %d\x00" % len(data)); h.update(data)
print("fixed file:", DST)
print("bytes:", len(data), "| lines:", fixed.count("\n") + 1)
print("blob sha256:", h.hexdigest())
print("remaining set -euxo lines (commit step):", fixed.count("set -euxo pipefail"))
for ln in fixed.split("\n"):
    if "branches" in ln or "set -eu" in ln:
        print("  |", ln.strip())

try:
    import yaml
    y = yaml.safe_load(fixed)
    on = y.get("on", y.get(True, {}))  # YAML 1.1 parses 'on' as True
    print("YAML OK. triggers:", on, "| jobs:", list(y["jobs"].keys()),
          "| steps:", [s.get("name") or s.get("uses", "?") for s in y["jobs"]["import"]["steps"]])
except ImportError:
    print("(pyyaml not installed - skipping syntax parse)")
except Exception as e:
    print("YAML PARSE FAILED:", e); sys.exit(1)
