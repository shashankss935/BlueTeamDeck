#!/usr/bin/env python3
"""v603 push wave S12 — push the session-12 audit tooling byte-exact to origin/main.

Multi-file variant of the proven E1/T1/S9 protocol: ONE commit on the current
origin/main tip carrying ONLY the four session-12 files (the pass-1 content
audit, the display/spoiler audit, the pass-2 semantic audit, and the S12
handover doc). Tree untouched (temp index), identity = the repo's commit
identity. Git hashes the REAL files, so the push is byte-exact by
construction — no transcription, no drift possible.

Usage:
  python3 scripts/push-wave-s12-audit.py            # DRY-RUN: build + verify, no push
  python3 scripts/push-wave-s12-audit.py <PAT>      # real push (PAT never printed/stored)

After a real push the script re-fetches and byte-verifies every blob.
"""
import os
import subprocess
import sys
import tempfile

REPO = "/home/z/my-project"
FILES = [
    "scripts/audit-content-s12.ts",
    "scripts/audit-display-s12.ts",
    "scripts/audit-semantic-s12.ts",
    "docs/implementation/RESUME-PUSH-v603-S12.md",
]
# pre-computed local blobs (must match git hash-object on the day of the push)
EXPECTED_BLOBS = {
    "scripts/audit-content-s12.ts": "5274e40315429f412d5ce2fdb8993afdb53d6bd3",
    "scripts/audit-display-s12.ts": "bd0cf4de3e991c185a501beac44def16b5a7ac51",
    "scripts/audit-semantic-s12.ts": "996b2c13c6078410c4a8fc0cc3b5dc5814e6e347",
    "docs/implementation/RESUME-PUSH-v603-S12.md": "934c080f2c92b9c1b8ad89ecc40ad35b8eecbe89",
}
PUSH_URL_BASE = "https://x-access-token:%s@github.com/shashankss935/BlueTeamDeck.git"
IDENT_NAME = "Shashank Srivatsa"
IDENT_EMAIL = "shashank.ss935@gmail.com"
MSG = ("v603 session-12: the full two-pass content audit — adopt PR #3 (exam-accuracy-hardening) "
       "+ audit tooling (pass-1 content bank audit: 779 alerts build/evidence/meta/levels + "
       "reachability 779/779, 780 exam qs, 1350 quiz qs, 84 PBQs rubric-xref'd, 130 investigation "
       "cases; display/spoiler audit: verdict fields stripped in every mode, quiz/PBQ banks "
       "server-only; pass-2 semantic: answer keys verified, soft flags triaged) + RESUME handover; "
       "verdict: zero content defects; gates tsc 0 / 2800 pass / lint 0 / spoiler CLEAN")


def run(args, env_extra=None, check=True):
    env = dict(os.environ)
    if env_extra:
        env.update(env_extra)
    r = subprocess.run(args, cwd=REPO, env=env, capture_output=True, text=True)
    if check and r.returncode != 0:
        sys.stderr.write("COMMAND FAILED: %s\n%s\n%s\n" % (" ".join(args), r.stdout, r.stderr))
        sys.exit(1)
    return r


def out(args, **kw):
    return run(args, **kw).stdout.strip()


def main():
    pat = sys.argv[1] if len(sys.argv) > 1 else None

    print("== 1. fetch origin ==")
    print(out(["git", "fetch", "origin"]) or "  up to date")
    remote_tip = out(["git", "rev-parse", "origin/main"])
    print("  origin/main tip :", remote_tip)

    print("== 2. hash + stage every file (temp index, tree untouched) ==")
    tmpdir = tempfile.mkdtemp(prefix="btd-s12-")
    tmp_index = os.path.join(tmpdir, "index")
    env_idx = {"GIT_INDEX_FILE": tmp_index}
    run(["git", "read-tree", "origin/main"], env_extra=env_idx)
    blobs = {}
    for f in FILES:
        if not os.path.exists(os.path.join(REPO, f)):
            sys.stderr.write("  FATAL: %s missing locally — do not push.\n" % f)
            sys.exit(2)
        blobs[f] = out(["git", "hash-object", "-w", f])
        if blobs[f] != EXPECTED_BLOBS[f]:
            sys.stderr.write("  FATAL: %s blob %s != expected %s — file changed since packaging\n"
                             % (f, blobs[f], EXPECTED_BLOBS[f]))
            sys.exit(2)
        run(["git", "update-index", "--add", "--cacheinfo", "100644,%s,%s" % (blobs[f], f)],
            env_extra=env_idx)
        print("  staged %-46s %s" % (f, blobs[f]))
    tree = out(["git", "write-tree"], env_extra=env_idx)
    print("  new tree        :", tree)

    ident = {
        "GIT_AUTHOR_NAME": IDENT_NAME, "GIT_AUTHOR_EMAIL": IDENT_EMAIL,
        "GIT_COMMITTER_NAME": IDENT_NAME, "GIT_COMMITTER_EMAIL": IDENT_EMAIL,
    }
    with tempfile.NamedTemporaryFile("w", suffix="-msg.txt", delete=False) as mf:
        mf.write(MSG)
        msg_path = mf.name
    try:
        commit = out(["git", "commit-tree", tree, "-p", "origin/main", "-F", msg_path],
                     env_extra=ident)
    finally:
        os.unlink(msg_path)
    print("  new commit      :", commit)

    print("== 3. verify the commit contract ==")
    changed = sorted(out(["git", "diff", "--name-status", "origin/main", commit]).splitlines())
    expected = sorted(["A\t" + f for f in FILES])
    print("  changed paths   :\n" + "\n".join("    " + l for l in changed))
    if changed != expected:
        sys.stderr.write("  FATAL: commit changes more than the 4 audit files\n")
        sys.exit(2)
    for f in FILES:
        cb = out(["git", "rev-parse", commit + ":" + f])
        if cb != blobs[f]:
            sys.stderr.write("  FATAL: blob drift for %s\n" % f)
            sys.exit(2)
    print("  CONTRACT OK: one commit, exactly the 4 audit files, byte-exact blobs")

    if not pat:
        print("== DRY-RUN OK (no push performed — no credential supplied) ==")
        print("To land it: python3 scripts/push-wave-s12-audit.py <PAT>")
        return

    print("== 4. push ==")
    push_url = PUSH_URL_BASE % pat
    r = run(["git", "push", push_url, commit + ":refs/heads/main"], check=False)
    if r.returncode != 0:
        sys.stderr.write("PUSH FAILED:\n%s\n%s\n" % (r.stdout, r.stderr.replace(pat, "<PAT>")))
        sys.exit(3)
    print("  pushed (PAT redacted in all output)")

    print("== 5. re-fetch and verify parity ==")
    print(out(["git", "fetch", "origin"]) or "  fetched")
    ok = True
    for f in FILES:
        remote_blob = out(["git", "rev-parse", "origin/main:" + f])
        match = "IDENTICAL" if remote_blob == blobs[f] else "DRIFT"
        if remote_blob != blobs[f]:
            ok = False
        print("  %-46s %s %s" % (f, match, remote_blob))
    if not ok:
        sys.exit(4)
    print("  PARITY: all 4 audit files IDENTICAL")


if __name__ == "__main__":
    main()
