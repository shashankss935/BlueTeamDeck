#!/usr/bin/env python3
"""repr-diff: origin/main:src/lib/soc/shared/evidence.ts vs the local canonical file.

Prints every differing line pair with python repr() so ANSI-like sequences,
backslashes and unicode are all visible byte-exactly. Exit 0 = identical.
"""
import subprocess

REPO = "/home/z/my-project"
FILE = "src/lib/soc/shared/evidence.ts"

remote = subprocess.run(["git", "show", "origin/main:" + FILE], cwd=REPO,
                        capture_output=True).stdout.decode("utf-8")
local = open(REPO + "/" + FILE, encoding="utf-8").read()

rl, ll = remote.split("\n"), local.split("\n")
print("remote lines: %d, local lines: %d, remote bytes: %d, local bytes: %d"
      % (len(rl), len(ll), len(remote.encode()), len(local.encode())))

diffs = 0
i = 0
import difflib
for tag, a1, a2, b1, b2 in difflib.SequenceMatcher(None, rl, ll, autojunk=False).get_opcodes():
    if tag == "equal":
        continue
    diffs += 1
    print("\n=== diff block %d: %s | remote lines %d-%d -> local lines %d-%d ==="
          % (diffs, tag, a1 + 1, a2, b1 + 1, b2))
    for j in range(a1, a2):
        print("  REMOTE %5d: %r" % (j + 1, rl[j]))
    for j in range(b1, b2):
        print("  LOCAL  %5d: %r" % (j + 1, ll[j]))

if not diffs:
    print("PARITY: IDENTICAL")
else:
    print("\nVERDICT: DRIFT — %d differing block(s)" % diffs)
