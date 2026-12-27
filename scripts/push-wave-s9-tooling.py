#!/usr/bin/env python3
"""v603 push wave S9 — push the session-9 tooling scripts byte-exact to origin/main.

Multi-file variant of the proven E1/T1 single-file protocol: ONE commit on the
current origin/main tip carrying ONLY the five session-9 tooling files
(the E1 + T1 byte-exact push packages, their commit messages, the repr-diff
helper). Tree untouched (temp index), identity = the repo's commit identity.

Usage:
  python3 scripts/push-wave-s9-tooling.py            # DRY-RUN: build + verify, no push
  python3 scripts/push-wave-s9-tooling.py <PAT>      # real push (PAT never printed/stored)
"""
import os
import subprocess
import sys
import tempfile

REPO = "/home/z/my-project"
FILES = [
    "scripts/push-wave-e1-evidence.py",
    "scripts/push-wave-t1-templates.py",
    "scripts/e1-commit-msg.txt",
    "scripts/t1-commit-msg.txt",
    "scripts/e1-repr-diff.py",
]
PUSH_URL_BASE = "https://x-access-token:%s@github.com/shashankss935/BlueTeamDeck.git"
IDENT_NAME = "Shashank Srivatsa"
IDENT_EMAIL = "shashank.ss935@gmail.com"
MSG = ("v603 session-9 tooling: byte-exact push packages for the 2 remaining large files "
       "(E1 evidence.py + T1 templates.py) — git-plumbing replicas of push_files semantics, "
       "self-anchoring on the fresh origin/main tip each run, dry-run-verified: one commit / "
       "one file / canonical blob, ready to land with a PAT when the channel returns")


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
    tmpdir = tempfile.mkdtemp(prefix="btd-s9-")
    tmp_index = os.path.join(tmpdir, "index")
    env_idx = {"GIT_INDEX_FILE": tmp_index}
    run(["git", "read-tree", "origin/main"], env_extra=env_idx)
    blobs = {}
    for f in FILES:
        if not os.path.exists(os.path.join(REPO, f)):
            sys.stderr.write("  FATAL: %s missing locally — do not push.\n" % f)
            sys.exit(2)
        blobs[f] = out(["git", "hash-object", "-w", f])
        run(["git", "update-index", "--add", "--cacheinfo", "100644,%s,%s" % (blobs[f], f)],
            env_extra=env_idx)
        print("  staged %-42s %s" % (f, blobs[f]))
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
        sys.stderr.write("  FATAL: commit changes more than the 5 tooling files\n")
        sys.exit(2)
    for f in FILES:
        cb = out(["git", "rev-parse", commit + ":" + f])
        if cb != blobs[f]:
            sys.stderr.write("  FATAL: blob drift for %s\n" % f)
            sys.exit(2)
    print("  CONTRACT OK: one commit, exactly the 5 tooling files, byte-exact blobs")

    if not pat:
        print("== DRY-RUN OK (no push performed — no credential supplied) ==")
        print("To land it: python3 scripts/push-wave-s9-tooling.py <PAT>")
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
        print("  %-42s %s %s" % (f, match, remote_blob))
    if not ok:
        sys.exit(4)
    print("  PARITY: all 5 tooling files IDENTICAL")


if __name__ == "__main__":
    main()
