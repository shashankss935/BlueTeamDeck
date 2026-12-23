#!/usr/bin/env python3
"""queue-v206-final.py — the remaining v206 push after the critical fix.

Already pushed this session (verified commits):
  tests/v147-ai-model.test.ts, tests/v148-voice-model.test.ts  (a5acd28)
  scripts/fetch-overlay.mjs, src/store/stream-batch.ts          (9af4d57)

Remaining — the online-live client trio (repo-tracked files whose
stale repo versions WIN over the fresh overlay at build time, so
they MUST be pushed through the API):
  src/store/soc-client.ts          — SSE wiring + net merge (39 KB)
  src/components/soc/home-view.tsx — Sigma/Admin tiles + hunt quickstart (24 KB)
  src/components/soc/soc-app.tsx   — Online-Live badge states (35 KB)
  src/app/api/soc/stream/route.ts  — SSE route (also in overlay; repo copy is belt+braces) (7 KB)
"""
import hashlib, json, os

ROOT = "/home/z/my-project"
STATE_F = os.path.join(ROOT, ".git", "btd-sync-state.json")

FILES = [
    "src/components/soc/home-view.tsx",
    "src/store/soc-client.ts",
    "src/components/soc/soc-app.tsx",
    "src/app/api/soc/stream/route.ts",
]

def blob_sha(data: bytes) -> str:
    h = hashlib.sha256()
    h.update(b"blob %d\x00" % len(data))
    h.update(data)
    return h.hexdigest()

with open(STATE_F, encoding="utf-8") as f:
    st = json.load(f)

st["phase"] = "done"
st["queue"] = []
st["batch"] = None
st["delete_queue"] = []
st["batch_branch"] = "main"

queue = []
for rel in FILES:
    full = os.path.join(ROOT, rel)
    assert os.path.isfile(full), "missing local file: " + rel
    data = open(full, "rb").read()
    data.decode("utf-8")
    queue.append([rel, blob_sha(data), len(data)])

queue.sort(key=lambda x: (x[0].count("/"), x[2]))
st["queue"] = queue

with open(STATE_F, "w", encoding="utf-8") as f:
    json.dump(st, f, indent=1, sort_keys=True)

print("queue set: %d files (%.1f KB total)" % (len(queue), sum(s for _, _, s in queue) / 1024))
for p, s, n in queue:
    print("  %-52s %7d B  %s" % (p, n, s[:12]))
