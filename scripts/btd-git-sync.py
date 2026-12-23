#!/usr/bin/env python3
"""
BTD git sync - incremental pusher of the BlueTeamDeck workspace to GitHub.

The sandbox has no git credentials; the ONLY write path is the GitHub MCP
tools (push_files / create_or_update_file / delete_file), which take text
content directly. Binary files cannot be pushed through that channel and
files over 100 MB are hard-blocked by GitHub itself.

This script does ALL the thinking: it tracks state, computes exact deltas
against a full remote-tree walk, builds batches, and prints precise
instructions. The calling agent (a cron worker, or any session) only has to
execute the printed GitHub MCP calls and feed back small results.

Files it writes (all inside .git/, never tracked, plus two log files):
  .git/btd-sync-state.json   state machine + manifest
  .git/btd-sync-batch.txt    current batch (framed format)
  .git/btd-sync-walk/*.json  agent-saved remote directory listings
  .git/btd-sync.lock         session lock (TTL 9 min)
  download/SYNC-LOG.md       progress log (shipped in repo)
  download/SYNC-FAILURES.log errors

Run from /home/z/my-project. Commands:
  status              phase + counters + what to do next (always start here)
  fresh-start         wipe state; queue EVERYTHING; push straight to main
  walk-next           next remote directories to list (verify phase)
  walk-feed FILE      ingest one saved get_file_contents listing
  next-batch          emit next push batch to .git/btd-sync-batch.txt
  prune-batch p=sha.. drop batch files already matching remote shas
  mark-pushed --feed F..  batch pushed; verify shas from saved listings
  mark-pushed --trust    batch pushed; no verification (emergency only)
  delete-next          next remote path to delete (delete phase)
  mark-deleted PATH    deletion confirmed
  mark-merged          PR merged into main; bulk sync complete
  daily-step           Job-B entry point (targets main; bulk must be done)
  skip-batch           drop current batch (re-queues its files)
"""

import json
import os
import subprocess
import sys
import hashlib
import time

ROOT = "/home/z/my-project"
G = os.path.join(ROOT, ".git")
STATE_F = os.path.join(G, "btd-sync-state.json")
BATCH_F = os.path.join(G, "btd-sync-batch.txt")
WALK_DIR = os.path.join(G, "btd-sync-walk")
LOCK_F = os.path.join(G, "btd-sync.lock")
LOG_F = os.path.join(ROOT, "download", "SYNC-LOG.md")
FAIL_F = os.path.join(ROOT, "download", "SYNC-FAILURES.log")

OWNER = "shashankss935"
REPO = "BlueTeamDeck"        # fresh repo (2026-12-15); old CyberRange-SOC deleted
BULK_BRANCH = "main"          # fresh-start flow: push straight to main, no PR/merge
MAIN_BRANCH = "main"
BATCH_LIMIT = 150_000        # bytes of file content per batch
LOCK_TTL = 540              # seconds
MAX_FAILS = 3
MAX_FILE = 99 * 1024 * 1024
MAX_SHIP = 400_000          # bigger files cannot transit one model context
WRAP_AT = 1900              # batch lines longer than this get soft-wrapped
CHUNK = 900                 # soft-wrap chunk length
CONT_MARK = "[[+]]"          # continuation marker on wrapped batch lines
MAX_BATCH_LINES = 1800      # try to keep a batch within one Read call
MAX_VERIFY_ROUNDS = 2

# Paths never to push (runtime/junk/secrets). .env ships only as .env.example.
EXCLUDE_PREFIX = ("skills/", ".zcode-site/", "db-backups/", "node_modules/",
                  ".next/", "tool-results/")
EXCLUDE_FILES = {".env", ".z-ai-config"}
# Remote paths to delete even though a local copy exists (policy violations).
FORCE_DELETE = {".env"}

PRIO_ORDER = [
    ("README.md", 0),
    ("prisma/", 1),
    ("src/lib/soc/", 2),
    ("src/", 3),
    ("tests/", 4),
    ("mini-services/", 4),
    ("examples/", 4),
    ("docs/", 4),
    (".zscripts/", 5),
    ("scripts/", 5),
    ("public/", 6),
    ("bun.lock", 8),
    ("package-lock.json", 8),
    ("download/", 9),
    ("upload/", 9),
]


def log(msg):
    with open(LOG_F, "a", encoding="utf-8") as f:
        f.write("- %s %s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), msg))


def fail_log(msg):
    with open(FAIL_F, "a", encoding="utf-8") as f:
        f.write("- %s %s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), msg))
    log("FAILURE: " + msg)


def load_state():
    with open(STATE_F, encoding="utf-8") as f:
        return json.load(f)


def save_state(st):
    with open(STATE_F, "w", encoding="utf-8") as f:
        json.dump(st, f, indent=1, sort_keys=True)


def git_blob_sha(data):
    # Repo shashankss935/BlueTeamDeck was created with Git's SHA-256 object
    # format: all remote shas (branch refs, blobs in directory listings) are
    # 64-hex sha256 values. Local verification must therefore hash with the
    # same header format but sha256, never sha1.
    h = hashlib.sha256()
    h.update(b"blob %d\x00" % len(data))
    h.update(data)
    return h.hexdigest()


def local_blob_sha(path, legacy=""):
    """Current sha256 blob sha of a workspace file, falling back to the
    stored (possibly sha1-legacy) value when the file cannot be read."""
    try:
        with open(os.path.join(ROOT, path), "rb") as fh:
            return git_blob_sha(fh.read())
    except OSError:
        return legacy


def is_binary(data):
    if b"\x00" in data[:8192]:
        return True
    try:
        data.decode("utf-8")
    except UnicodeDecodeError:
        return True
    return False


def excluded(path):
    if path in EXCLUDE_FILES:
        return True
    for p in EXCLUDE_PREFIX:
        if path.startswith(p):
            return True
    return False


def scan_workspace():
    """(files, report) for everything that belongs on GitHub.

    files:  {relpath: {"sha", "size"}} text files pushable via the MCP channel.
    report: {"binary", "big", "long"} lists of what cannot transit
            (long-line files are still queued; emit_batch soft-wraps them).
    """
    tracked = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT,
                             capture_output=True).stdout.decode(errors="replace").split("\0")
    st = subprocess.run(["git", "status", "--porcelain", "-z", "-uall"], cwd=ROOT,
                        capture_output=True).stdout.decode(errors="replace")
    untracked = [tok[3:] for tok in st.split("\0") if tok.startswith("?? ")]
    files = {}
    report = {"binary": [], "big": [], "long": []}
    for rel in set(t for t in tracked if t) | set(untracked):
        if not rel or excluded(rel):
            continue
        full = os.path.join(ROOT, rel)
        if not os.path.isfile(full):
            continue
        try:
            with open(full, "rb") as f:
                data = f.read()
        except OSError:
            continue
        if len(data) > MAX_FILE:
            continue
        if is_binary(data):
            report["binary"].append(rel)
            continue
        if len(data) > MAX_SHIP:
            report["big"].append(rel)
            continue
        if any(len(l) > WRAP_AT for l in data.decode("utf-8").split("\n")):
            report["long"].append(rel)
        files[rel] = {"sha": git_blob_sha(data), "size": len(data)}
    return files, report


def desired_files():
    return scan_workspace()[0]


def touch_lock(st):
    st["lock_ts"] = time.time()
    with open(LOCK_F, "w") as f:
        f.write(str(st["lock_ts"]))


def acquire_lock(st):
    if os.path.exists(LOCK_F):
        age = time.time() - float(open(LOCK_F).read().strip() or 0)
        if age < LOCK_TTL:
            print("LOCKED - another sync session is active (lock age %ds). Exit now." % int(age))
            sys.exit(0)
    touch_lock(st)


def prio(path):
    for prefix, p in PRIO_ORDER:
        if prefix == path or path.startswith(prefix):
            return p
    return 7


def wrap_text(text):
    """Soft-wrap lines longer than WRAP_AT into CHUNK-char pieces; every piece
    except the last ends with CONT_MARK. The pushing worker rejoins: a line
    ending with CONT_MARK continues on the next line with NO newline."""
    if not any(len(l) > WRAP_AT for l in text.split("\n")):
        return text
    out = []
    for line in text.split("\n"):
        if len(line) <= WRAP_AT:
            out.append(line)
            continue
        j = 0
        while j < len(line):
            piece = line[j:j + CHUNK]
            j += CHUNK
            if j < len(line):
                piece += CONT_MARK
            out.append(piece)
    return "\n".join(out)


def batch_line_estimate(path):
    try:
        with open(os.path.join(ROOT, path), "rb") as fh:
            return fh.read().count(b"\n") + 1
    except OSError:
        return MAX_BATCH_LINES


def emit_batch(st, target_branch):
    """Take the next slice of the queue into .git/btd-sync-batch.txt."""
    queue = st["queue"]  # list of [path, sha, size] sorted by (prio, size)
    batch = []
    total = 0
    lines = 0
    for i, (path, sha, size) in enumerate(queue):
        if batch and (total + size > BATCH_LIMIT
                      or lines + batch_line_estimate(path) > MAX_BATCH_LINES):
            break
        batch.append(queue[i])
        total += size
        lines += batch_line_estimate(path)
        if total >= BATCH_LIMIT or lines >= MAX_BATCH_LINES:
            break
    if not batch:
        return None
    rest = queue[len(batch):]
    top = batch[0][0].split("/")[0]
    msg = ("BlueTeamDeck sync batch %d: %d files (%.0f KB) - %s/..."
           % (st["batch_seq"], len(batch), total / 1024.0, top))
    with open(BATCH_F, "w", encoding="utf-8") as f:
        f.write("BATCH %d\n" % st["batch_seq"])
        f.write("BRANCH %s\n" % target_branch)
        f.write("COMMIT %s\n" % msg)
        vdirs = sorted({os.path.dirname(p) or "/" for p, _, _ in batch})[:4]
        f.write("VERIFY-DIRS %s\n" % " ".join(vdirs))
        for path, sha, size in batch:
            with open(os.path.join(ROOT, path), "rb") as fh:
                data = fh.read()
            nl = 1 if data.endswith(b"\n") else 0
            text = data.decode("utf-8")
            if nl:
                text = text[:-1]  # marker line supplies the final newline
            f.write("FILE %s %s %d %d\n" % (path, sha, size, nl))
            f.write("---CONTENT-START---\n")
            f.write(wrap_text(text))
            f.write("\n---CONTENT-END---\n")
        f.write("---BATCH-END---\n")
    st["queue"] = rest
    st["batch"] = batch
    st["batch_branch"] = target_branch
    st["batch_seq"] += 1
    st["batch_msg"] = msg
    return batch


def fresh_state():
    return {
        "version": 1,
        "phase": "walk",
        "owner": OWNER, "repo": REPO,
        "bulk_branch": BULK_BRANCH, "main_branch": MAIN_BRANCH,
        "baseline": {},          # remote path -> sha (from walk)
        "walked": [],            # dirs already listed
        "frontier": ["/"],
        "queue": [],             # [path, sha, size] pending pushes
        "batch": [],             # current in-flight batch
        "batch_branch": BULK_BRANCH,
        "batch_seq": 1, "batch_msg": "",
        "pushed": {},           # path -> sha confirmed on remote
        "failed": {},           # path -> rounds failed
        "delete_queue": [],     # remote paths to delete
        "stale_binary": [],     # remote binaries we cannot update
        "walk_count": 0,
        "verify_round": 0,
        "lock_ts": 0,
    }


def cmd_fresh_start():
    """Fresh-repo flow: skip walking, queue EVERYTHING, push to main."""
    st = fresh_state()
    acquire_lock(st)
    st["phase"] = "push"
    st["batch_branch"] = MAIN_BRANCH
    files, report = scan_workspace()
    queue = [[p, i["sha"], i["size"]] for p, i in files.items()]
    queue.sort(key=lambda x: (prio(x[0]), x[2]))
    st["queue"] = queue
    save_state(st)
    qb = sum(s for _, _, s in queue)
    log("fresh start into %s/%s main: %d files (%.2f MB); unpushable: %d binary, "
        "%d too-big, %d long-line(wrapped)" % (OWNER, REPO, len(queue), qb / 1e6,
        len(report["binary"]), len(report["big"]), len(report["long"])))
    if report["big"]:
        log("too-big (manual upload needed): " + ", ".join(report["big"]))
    print("FRESH START -> %s/%s branch main" % (OWNER, REPO))
    print("QUEUE: %d files (%.2f MB) ~ %d batches of %d KB"
          % (len(queue), qb / 1e6, qb // BATCH_LIMIT + 1, BATCH_LIMIT // 1024))
    print("UNPUSHABLE: %d binary | %d too-big (>400KB): %s | %d long-line (soft-wrapped): %s"
          % (len(report["binary"]), len(report["big"]), ", ".join(report["big"]),
             len(report["long"]), ", ".join(report["long"])))


# ---------------------------------------------------------------- commands

def cmd_status():
    if not os.path.exists(STATE_F):
        st = fresh_state()
        save_state(st)
    st = load_state()
    print("PHASE: %s" % st["phase"])
    print("REMOTE: %s/%s  bulk-branch=%s main=%s"
          % (OWNER, REPO, BULK_BRANCH, MAIN_BRANCH))
    print("WALK: %d listings ingested, frontier=%d dirs left"
          % (st["walk_count"], len(st["frontier"])))
    qbytes = sum(s for _, _, s in st["queue"])
    print("QUEUE: %d files (%.1f MB) | BATCH in-flight: %d | PUSHED: %d"
          % (len(st["queue"]), qbytes / 1048576.0, len(st["batch"]), len(st["pushed"])))
    if st["delete_queue"]:
        print("DELETE-QUEUE: %d paths" % len(st["delete_queue"]))
    ph = st["phase"]
    if ph == "walk":
        if st["frontier"]:
            print("NEXT: python3 scripts/btd-git-sync.py walk-next")
        else:
            print("NEXT: python3 scripts/btd-git-sync.py walk-done  (transition to push)")
    elif ph == "push":
        if st["batch"]:
            print("BATCH IN FLIGHT: finish it first (mark-pushed)")
        else:
            print("NEXT: python3 scripts/btd-git-sync.py next-batch")
    elif ph == "verify":
        print("VERIFY ROUND %d: walking remote main; NEXT: python3 scripts/btd-git-sync.py walk-next"
              % st.get("verify_round", 0))
    elif ph == "delete":
        print("NEXT: python3 scripts/btd-git-sync.py delete-next")
    elif ph == "merge":
        print("NEXT: create PR %s -> %s, squash-merge it, then: mark-merged"
              % (BULK_BRANCH, MAIN_BRANCH))
    elif ph == "done":
        print("NEXT: bulk sync complete. Daily job handles updates (daily-step).")


def cmd_walk_next():
    st = load_state()
    acquire_lock(st)
    if not os.path.exists(WALK_DIR):
        os.makedirs(WALK_DIR)
    dirs = st["frontier"][:12]
    print("List these directories on branch %s with get_file_contents"
          % BULK_BRANCH)
    print("(owner=%s repo=%s ref=refs/heads/%s fields=[name,type,sha,size]):" % (OWNER, REPO, BULK_BRANCH))
    for d in dirs:
        print("  path=%s  ->  save the result JSON array verbatim to .git/btd-sync-walk/%03d.json"
              % (d, st["walk_count"]))
        st["walk_count"] += 1
    st["frontier"] = st["frontier"][len(dirs):]
    for d in dirs:
        st["walked"].append(d)
    save_state(st)
    print("Then run: python3 scripts/btd-git-sync.py walk-feed <file> for each saved listing.")
    print("Repeat walk-next until status says frontier=0, then walk-done.")


def cmd_walk_feed(fp):
    st = load_state()
    acquire_lock(st)
    raw = open(fp, encoding="utf-8", errors="replace").read()
    i, j = raw.find("["), raw.rfind("]")
    if i < 0 or j <= i:
        print("FEED-ERROR: no JSON array found in %s - re-save the listing." % fp)
        sys.exit(1)
    arr = json.loads(raw[i:j + 1])
    added = 0
    for e in arr:
        if not isinstance(e, dict) or "name" not in e:
            continue
        path = e.get("path") or e.get("name")
        typ = e.get("type", "file")
        sha = e.get("sha", "")
        if typ == "dir":
            if path not in st["walked"] and path not in st["frontier"]:
                st["frontier"].append(path)
        elif typ == "file":
            st["baseline"][path] = sha
            added += 1
    save_state(st)
    print("FED %s: %d files recorded; frontier now %d dirs."
          % (os.path.basename(fp), added, len(st["frontier"])))


def cmd_walk_done():
    st = load_state()
    acquire_lock(st)
    want = desired_files()
    queue, stale, delete = [], [], []
    for path, info in want.items():
        if st["baseline"].get(path) != info["sha"]:
            queue.append([path, info["sha"], info["size"]])
    for path, sha in st["baseline"].items():
        full = os.path.join(ROOT, path)
        if path in want:
            continue
        if path in FORCE_DELETE:
            delete.append(path)
            continue
        if not os.path.exists(full):
            delete.append(path)
    # remote binaries whose local copy changed (cannot fix via MCP - report)
    for path, sha in st["baseline"].items():
        full = os.path.join(ROOT, path)
        if os.path.exists(full) and path not in want:
            try:
                with open(full, "rb") as f:
                    data = f.read()
                if is_binary(data) and git_blob_sha(data) != sha:
                    stale.append(path)
            except OSError:
                pass
    queue.sort(key=lambda x: (prio(x[0]), x[2]))
    st["queue"] = queue
    st["delete_queue"] = sorted(delete)
    st["stale_binary"] = sorted(stale)
    if st["phase"] == "verify" and not queue and not delete:
        st["phase"] = "done"
        save_state(st)
        log("verify round %d clean: remote main matches the workspace. BULK SYNC COMPLETE."
            % st.get("verify_round", 0))
        print("VERIFY CLEAN: remote main matches the workspace. BULK SYNC COMPLETE.")
        return
    st["phase"] = "push"
    save_state(st)
    qb = sum(s for _, _, s in queue)
    log("walk done: %d desired files; %d pending (%.1f MB); %d to delete; %d stale binaries"
        % (len(want), len(queue), qb / 1048576.0, len(delete), len(stale)))
    print("WALK DONE. Pending pushes: %d files (%.1f MB). Remote deletions queued: %d."
          % (len(queue), qb / 1048576.0, len(delete)))
    if stale:
        print("NOTE: %d binary files on GitHub are stale and cannot be updated via the "
              "MCP channel (db/png/pdf/zip). They are listed in the sync log." % len(stale))
        log("stale binaries (unfixable via MCP): " + ", ".join(stale[:40]))


def cmd_next_batch():
    st = load_state()
    acquire_lock(st)
    if st["batch"]:
        print("BATCH IN FLIGHT: run mark-pushed or skip-batch first.")
        sys.exit(0)
    if st["phase"] not in ("push", "done"):
        print("Not in a push-capable phase (%s)." % st["phase"])
        sys.exit(0)
    branch = st["batch_branch"]
    batch = emit_batch(st, st["batch_branch"])
    save_state(st)
    if not batch:
        if st["phase"] == "push":
            if st["delete_queue"]:
                st["phase"] = "delete"
                save_state(st)
                print("QUEUE EMPTY. Moving to delete phase: delete-next")
            elif st.get("verify_round", 0) >= MAX_VERIFY_ROUNDS:
                st["phase"] = "done"
                save_state(st)
                print("QUEUE EMPTY after %d verify rounds. Phase -> done "
                      "(mismatches, if any, are in download/SYNC-FAILURES.log)."
                      % MAX_VERIFY_ROUNDS)
            else:
                st["verify_round"] = st.get("verify_round", 0) + 1
                st["phase"] = "verify"
                st["frontier"] = ["/"]
                st["walked"] = []
                save_state(st)
                print("QUEUE EMPTY. -> VERIFY ROUND %d: walk the whole main "
                      "tree (walk-next ... walk-done)." % st["verify_round"])
        else:
            print("QUEUE EMPTY. Nothing to push.")
        return
    print("BATCH %d EMITTED to .git/btd-sync-batch.txt (%d files)."
          % (st["batch_seq"] - 1, len(batch)))
    print("Read it, then push_files(owner=%s, repo=%s, branch=%s, message=<COMMIT line>, files=[{path,content}...])."
          % (OWNER, REPO, branch))
    print("content = everything between CONTENT markers; append a final newline only if the nl flag is 1.")
    print("After the push: list each VERIFY-DIRS with get_file_contents (fields name,type,sha),")
    print("save those listings, then: mark-pushed --feed <file1> <file2> ...")


def parse_feeds(files):
    m = {}
    for fp in files:
        raw = open(fp, encoding="utf-8", errors="replace").read()
        i, j = raw.find("["), raw.rfind("]")
        if i < 0:
            continue
        try:
            arr = json.loads(raw[i:j + 1])
        except Exception:
            continue
        for e in arr:
            if isinstance(e, dict) and e.get("type") == "file" and e.get("sha"):
                m[e.get("path") or e.get("name")] = e["sha"]
    return m


def cmd_mark_pushed(feed_files, trust):
    st = load_state()
    acquire_lock(st)
    remote = {} if trust else parse_feeds(feed_files)
    ok, bad = [], []
    requeue = []
    for path, sha, size in st["batch"]:
        # sha256 repo: recompute the expected blob sha from the local file;
        # accept the stored legacy sha1 as a fallback so old state rows work.
        expected = local_blob_sha(path, sha)
        if trust or remote.get(path) == expected or remote.get(path) == sha:
            st["pushed"][path] = expected
            ok.append(path)
        else:
            bad.append(path)
            rounds = st["failed"].get(path, 0) + 1
            st["failed"][path] = rounds
            if rounds >= MAX_FAILS:
                fail_log("giving up on %s after %d failed attempts" % (path, rounds))
            else:
                requeue.append([path, sha, size])
    st["queue"].extend(requeue)
    st["queue"].sort(key=lambda x: (prio(x[0]), x[2]))
    st["batch"] = []
    save_state(st)
    print("MARKED PUSHED: %d files. Mismatches re-queued: %d." % (len(ok), len(bad)))
    log("batch pushed: +%d ok, %d retried (queue %d left)"
        % (len(ok), len(bad), len(st["queue"])))
    if bad:
        print("MISMATCH (will retry): " + ", ".join(bad))


def cmd_prune_batch(pairs):
    st = load_state()
    acquire_lock(st)
    kept = []
    for path, sha, size in st["batch"]:
        hit = pairs.get(path)
        expected = local_blob_sha(path, sha)
        if hit == expected or hit == sha:
            st["pushed"][path] = expected
        else:
            kept.append([path, sha, size])
    st["batch"] = kept
    if kept:
        with open(BATCH_F, "w") as f:
            f.write("PRUNED BATCH - remaining files:\n")
            for path, sha, size in kept:
                f.write("%s %s %d\n" % (path, sha, size))
    save_state(st)
    if not kept:
        print("BATCH FULLY PRUNED (all files already on remote).")
        st["batch"] = []
        save_state(st)
    else:
        print("PRUNED: %d remain in .git/btd-sync-batch.txt" % len(kept))


def cmd_skip_batch():
    st = load_state()
    acquire_lock(st)
    for path, sha, size in st["batch"]:
        st["queue"].append([path, sha, size])
    st["queue"].sort(key=lambda x: (prio(x[0]), x[2]))
    st["batch"] = []
    save_state(st)
    print("BATCH SKIPPED, files re-queued.")


def cmd_delete_next():
    st = load_state()
    acquire_lock(st)
    if not st["delete_queue"]:
        st["phase"] = "merge"
        save_state(st)
        print("DELETE QUEUE EMPTY. Phase -> merge.")
        return
    path = st["delete_queue"][0]
    print("Call delete_file(owner=%s, repo=%s, branch=%s, path='%s', message='BlueTeamDeck sync: remove stale %s')"
          % (OWNER, REPO, st["batch_branch"], path, path))
    print("Then: python3 scripts/btd-git-sync.py mark-deleted '%s'" % path)


def cmd_mark_deleted(path):
    st = load_state()
    acquire_lock(st)
    if st["delete_queue"] and st["delete_queue"][0] == path:
        st["delete_queue"] = st["delete_queue"][1:]
        log("deleted from remote: " + path)
    save_state(st)
    print("RECORDED. Remaining deletions: %d" % len(st["delete_queue"]))


def cmd_mark_merged():
    st = load_state()
    acquire_lock(st)
    st["phase"] = "done"
    save_state(st)
    log("BULK SYNC COMPLETE: %s merged into %s. Bulk cron job should self-delete."
        % (BULK_BRANCH, MAIN_BRANCH))
    print("BULK SYNC COMPLETE - %s is merged into %s." % (BULK_BRANCH, MAIN_BRANCH))
    print("Now delete the bulk cron job (it named itself in its prompt) and exit.")


def cmd_daily_step():
    st = load_state()
    if st["phase"] != "done":
        print("Bulk sync not finished (phase=%s). Daily step exits without action." % st["phase"])
        sys.exit(0)
    acquire_lock(st)
    want = desired_files()
    pending = []
    for path, info in want.items():
        if st["pushed"].get(path) != info["sha"] and st["baseline"].get(path) != info["sha"]:
            pending.append([path, info["sha"], info["size"]])
    gone = [p for p in st["pushed"]
            if p not in want and not os.path.exists(os.path.join(ROOT, p))]
    grown = [p for p in st["pushed"] if p not in want and p not in gone]
    if grown:
        log("no longer pushable via MCP (kept on remote as-is): " + ", ".join(grown[:20]))
    vanished = gone
    pending.sort(key=lambda x: (prio(x[0]), x[2]))
    st["queue"] = pending
    st["delete_queue"] = vanished
    st["batch_branch"] = MAIN_BRANCH
    save_state(st)
    print("DAILY DIFF: %d files to push, %d remote files vanished locally."
          % (len(pending), len(vanished)))
    if st["batch"]:
        print("Batch in flight - finish it first.")
    elif pending:
        print("NEXT: next-batch (targets branch main), push, verify, mark-pushed.")
    elif vanished:
        print("NEXT: delete-next (targets branch main).")
    else:
        print("NOTHING TO SYNC.")
    log("daily-step: %d to push, %d to delete" % (len(pending), len(vanished)))


def main():
    os.chdir(ROOT)
    if not os.path.exists(STATE_F):
        save_state(fresh_state())
    cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
    if cmd == "status":
        cmd_status()
    elif cmd == "fresh-start":
        cmd_fresh_start()
    elif cmd == "walk-next":
        cmd_walk_next()
    elif cmd == "walk-feed":
        cmd_walk_feed(sys.argv[2])
    elif cmd == "walk-done":
        cmd_walk_done()
    elif cmd == "next-batch":
        cmd_next_batch()
    elif cmd == "prune-batch":
        pairs = {}
        for a in sys.argv[2:]:
            p, _, s = a.rpartition("=")
            if p:
                pairs[p] = s
        cmd_prune_batch(pairs)
    elif cmd == "mark-pushed":
        if "--trust" in sys.argv:
            cmd_mark_pushed([], True)
        else:
            feeds = [a for a in sys.argv[2:] if a != "--feed"]
            cmd_mark_pushed(feeds, False)
    elif cmd == "skip-batch":
        cmd_skip_batch()
    elif cmd == "delete-next":
        cmd_delete_next()
    elif cmd == "mark-deleted":
        cmd_mark_deleted(sys.argv[2])
    elif cmd == "mark-merged":
        cmd_mark_merged()
    elif cmd == "daily-step":
        cmd_daily_step()
    else:
        print(__doc__)


if __name__ == "__main__":
    main()
