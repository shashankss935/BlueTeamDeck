#!/usr/bin/env python3
"""Full parity sweep: local blob SHA vs origin/main blob SHA for all candidate push files."""
import subprocess, sys, os

REPO = "/home/z/my-project"

CANDIDATES = [
    # Wave A2
    "src/lib/soc/shared/patterns-index.ts",
    "tests/v121-difficulty.test.ts",
    "tests/l1l2-wave1.test.ts",
    "tests/l1l2-wave2.test.ts",
    "tests/l1l2-wave3.test.ts",
    # Wave A3
    "tests/p0-verification-sweep.test.ts",
    "tests/v120-resolver.test.ts",
    "src/lib/soc/shared/siem.ts",
    # Wave A4
    "src/lib/soc/shared/patterns-l1l2-wave3.ts",
    # Wave A5
    "src/lib/soc/shared/evidence.ts",
    # Wave B
    "src/lib/soc/pbq/serve.ts",
    "tests/exam-mode-separation.test.ts",
    "src/components/soc/academy/exam-runner.tsx",
    # Wave C (ai + honesty + S10 doc)
    "src/lib/soc/ai.ts",
    "tests/provider-honesty-v603.test.ts",
    "docs/implementation/RESUME-PUSH-v603-S10.md",
    # A1 set (verify all 7 remain in parity)
    "scripts/e1-commit-msg.txt",
    "scripts/e1-repr-diff.py",
    "scripts/push-wave-e1-evidence.py",
    "scripts/push-wave-s9-tooling.py",
    "scripts/push-wave-t1-templates.py",
    "scripts/t1-commit-msg.txt",
    "docs/implementation/RESUME-PUSH-v603-S9.md",
]

def run(args):
    r = subprocess.run(args, cwd=REPO, capture_output=True, text=True)
    return r.stdout.strip(), r.returncode

def local_sha(path):
    if not os.path.exists(os.path.join(REPO, path)):
        return None
    out, rc = run(["git", "hash-object", path])
    return out if rc == 0 else None

def remote_sha(path):
    out, rc = run(["git", "rev-parse", f"origin/main:{path}"])
    return out if rc == 0 else None

need_push = []
in_parity = []
missing_local = []
missing_remote = []

for p in CANDIDATES:
    l, r = local_sha(p), remote_sha(p)
    if l is None:
        missing_local.append(p)
    elif r is None:
        missing_remote.append((p, l))
    elif l == r:
        in_parity.append(p)
    else:
        need_push.append((p, l, r))

print("=== PARITY SWEEP RESULTS ===")
print(f"\n[IN PARITY] ({len(in_parity)}):")
for p in in_parity:
    print(f"  OK {p}")

print(f"\n[NEED PUSH] ({len(need_push)}):")
for p, l, r in need_push:
    print(f"  DRIFT {p}")
    print(f"    local : {l[:12]}")
    print(f"    remote: {r[:12]}")

print(f"\n[REMOTE MISSING] ({len(missing_remote)}):")
for p, l in missing_remote:
    print(f"  NEW {p} (local {l[:12]})")

print(f"\n[LOCAL MISSING] ({len(missing_local)}):")
for p in missing_local:
    print(f"  ABSENT {p}")

# Also check full working tree drift vs origin/main for these dirs
print("\n=== FULL TREE DRIFT (git status vs origin/main, name-only) ===")
out, rc = run(["git", "diff", "--name-only", "origin/main"])
files = [f for f in out.splitlines() if f.strip()]
print(f"total drifted files local-vs-origin/main: {len(files)}")
for f in files:
    print(f"  {f}")
