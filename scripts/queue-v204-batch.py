#!/usr/bin/env python3
"""queue-v204-batch.py — curate the btd-git-sync queue for the v204 fix push.

The rebuilt state (rebuild-state-after-import.py) lists 1066 'pending'
workspace files, most of which are local junk (.merge-backup/, untracked
test/tooling drift, lockfiles) that must NOT land on slim main. This
script sets the queue to exactly the v204 delta (serverless auto feed +
badge + voice log fix) and queues the stray --width PNG for deletion.

Queue format (btd-git-sync.py): [path, sha256_blob_sha, size] sorted by
(prio, size); delete_queue: [remote_path, ...].
"""
import hashlib, json, os

ROOT = "/home/z/my-project"
STATE_F = os.path.join(ROOT, ".git", "btd-sync-state.json")

# the v204 delta — build-critical source + docs; NO lockfile churn;
# store.ts stays overlay-supplied (the state route carries the feed wiring)
FILES = [
    "README.md",
    "scripts/probe-auto-feed.ts",
    "src/app/api/soc/interview/transcribe/route.ts",
    "src/app/api/soc/interview/voice/route.ts",
    "src/app/api/soc/state/route.ts",
    "src/app/api/soc/tutor/ask/route.ts",
    "src/app/api/soc/tutor/voice/route.ts",
    "src/components/soc/home-view.tsx",
    "src/components/soc/soc-app.tsx",
    "src/lib/soc/serverless-feed.ts",
    "src/store/soc-client.ts",
]

def blob_sha(data: bytes) -> str:
    h = hashlib.sha256()
    h.update(b"blob %d\x00" % len(data))
    h.update(data)
    return h.hexdigest()

with open(STATE_F, encoding="utf-8") as f:
    st = json.load(f)

assert st["phase"] == "done", "phase must be done, got %r" % st["phase"]
assert not st["batch"], "a batch is in flight — run skip-batch first"
# the queue is OVERWRITTEN here: the worker curates it deliberately
# (daily-step's full diff would queue ~1000 junk files that must never land)

queue = []
for rel in FILES:
    full = os.path.join(ROOT, rel)
    assert os.path.isfile(full), "missing local file: " + rel
    data = open(full, "rb").read()
    data.decode("utf-8")  # must transit the text channel
    assert len(data) <= 400_000, "too big to transit: " + rel
    queue.append([rel, blob_sha(data), len(data)])

# prio() from the sync script: shorter prefixes first, then size
PRIO = [("", 2)]  # default-ish; simple stable sort by (len(path), size) is fine
queue.sort(key=lambda x: (x[0].count("/"), x[2]))

st["queue"] = queue
st["delete_queue"] = ["--width"]
st["batch_branch"] = "main"
# already-verified-on-remote files stay marked pushed (batch 1)
for done in ("README.md", "scripts/probe-auto-feed.ts", "src/lib/soc/serverless-feed.ts"):
    if done not in st["pushed"]:
        st["pushed"][done] = [q for q in queue if q[0] == done][0][1] if any(q[0] == done for q in queue) else st["pushed"].get(done, "")
with open(STATE_F, "w", encoding="utf-8") as f:
    json.dump(st, f, indent=1, sort_keys=True)

print("queue set: %d files (%.1f KB total)" % (len(queue), sum(s for _, _, s in queue) / 1024))
for p, s, n in queue:
    print("  %-52s %7d B  %s" % (p, n, s[:12]))
print("delete_queue:", st["delete_queue"])
