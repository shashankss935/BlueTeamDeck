#!/usr/bin/env python3
"""v603 push wave T1 — push src/lib/soc/shared/templates.ts byte-exact to origin/main.

Replicates the GitHub `push_files` tool semantics EXACTLY:
  - ONE commit on the current origin/main tip (parent = origin/main)
  - the ONLY change in that commit is src/lib/soc/shared/evidence.ts
  - commit message = the exact wave T1 message (scripts/e1-commit-msg.txt)
  - file content = the local canonical bytes; git hashes the REAL file, so the
    push is byte-exact by construction (no transcription, no drift possible)

The working tree, the local branch `main`, and the local index are NEVER
touched (a temporary index is used), exactly like push_files.

Usage:
  python3 scripts/push-wave-t1-templates.py            # DRY-RUN: build + verify, no push
  python3 scripts/push-wave-t1-templates.py <PAT>      # real push (PAT never printed/stored)

After a real push the script re-fetches and byte-verifies:
  git rev-parse origin/main:src/lib/soc/shared/evidence.ts  MUST equal
  the canonical local blob dfea641f8b1faf3d2222fb834ee62f53ee830c49.
"""
import os
import subprocess
import sys
import tempfile

REPO = "/home/z/my-project"
FILE = "src/lib/soc/shared/templates.ts"
CANONICAL = "dfea641f8b1faf3d2222fb834ee62f53ee830c49"
PUSH_URL_BASE = "https://x-access-token:%s@github.com/shashankss935/BlueTeamDeck.git"
IDENT_NAME = "Shashank Srivatsa"          # matches every prior remote commit identity
IDENT_EMAIL = "shashank.ss935@gmail.com"
MSG_FILE = os.path.join(REPO, "scripts", "t1-commit-msg.txt")


def run(args, env_extra=None, check=True, capture=True):
    env = dict(os.environ)
    if env_extra:
        env.update(env_extra)
    r = subprocess.run(args, cwd=REPO, env=env, capture_output=capture, text=True)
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
    remote_blob_before = out(["git", "rev-parse", "origin/main:" + FILE])
    print("  origin/main tip :", remote_tip)
    print("  remote blob     :", remote_blob_before)

    print("== 2. verify local file is canonical ==")
    local_blob = out(["git", "hash-object", FILE])
    print("  local blob      :", local_blob)
    if local_blob != CANONICAL:
        sys.stderr.write("  FATAL: local file is NOT the canonical blob — do not push.\n")
        sys.exit(2)
    print("  canonical match : OK")

    print("== 3. build the push_files-equivalent commit (temp index, tree untouched) ==")
    # ensure the exact local bytes are in the object db
    written_blob = out(["git", "hash-object", "-w", FILE])
    assert written_blob == CANONICAL
    tmpdir = tempfile.mkdtemp(prefix="btd-t1-")
    tmp_index = os.path.join(tmpdir, "index")
    env_idx = {"GIT_INDEX_FILE": tmp_index}
    run(["git", "read-tree", "origin/main"], env_extra=env_idx)
    run(["git", "update-index", "--add", "--cacheinfo", "100644," + written_blob + "," + FILE],
        env_extra=env_idx)
    tree = out(["git", "write-tree"], env_extra=env_idx)
    print("  new tree        :", tree)

    ident = {
        "GIT_AUTHOR_NAME": IDENT_NAME, "GIT_AUTHOR_EMAIL": IDENT_EMAIL,
        "GIT_COMMITTER_NAME": IDENT_NAME, "GIT_COMMITTER_EMAIL": IDENT_EMAIL,
    }
    commit = out(["git", "commit-tree", tree, "-p", "origin/main", "-F", MSG_FILE],
                 env_extra=ident)
    print("  new commit      :", commit)

    print("== 4. verify the commit contract ==")
    changed = out(["git", "diff", "--name-status", "origin/main", commit])
    print("  changed paths   :\n" + "\n".join("    " + l for l in changed.splitlines()))
    assert changed == "M\t" + FILE, "commit must change ONLY " + FILE
    commit_blob = out(["git", "rev-parse", commit + ":" + FILE])
    print("  commit blob     :", commit_blob)
    assert commit_blob == CANONICAL, "commit must carry the canonical blob"
    msg = out(["git", "log", "-1", "--format=%B", commit])
    print("  commit message  : %r" % msg)
    print("  parent          :", out(["git", "rev-parse", commit + "^"]))
    print("  CONTRACT OK: one commit, one file, byte-exact canonical blob, exact wave T1 message")

    if not pat:
        print("== DRY-RUN OK (no push performed — no credential supplied) ==")
        print("To land it: python3 scripts/push-wave-t1-templates.py <PAT>")
        print("Then the script re-fetches and byte-verifies the remote blob == %s" % CANONICAL)
        return

    print("== 5. push ==")
    push_url = PUSH_URL_BASE % pat
    r = run(["git", "push", push_url, commit + ":refs/heads/main"], check=False)
    if r.returncode != 0:
        sys.stderr.write("PUSH FAILED:\n%s\n%s\n" % (r.stdout, r.stderr.replace(pat, "<PAT>")))
        sys.exit(3)
    print("  pushed (PAT redacted in all output)")

    print("== 6. re-fetch and byte-verify parity ==")
    print(out(["git", "fetch", "origin"]) or "  fetched")
    remote_blob_after = out(["git", "rev-parse", "origin/main:" + FILE])
    remote_tip_after = out(["git", "rev-parse", "origin/main"])
    print("  origin/main tip :", remote_tip_after)
    print("  remote blob     :", remote_blob_after)
    if remote_blob_after == local_blob:
        print("  PARITY: IDENTICAL — remote blob == local canonical blob %s" % CANONICAL)
    else:
        print("  PARITY: DRIFT — remote %s != local %s" % (remote_blob_after, local_blob))
        sys.exit(4)


if __name__ == "__main__":
    main()
