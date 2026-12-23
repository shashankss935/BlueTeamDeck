#!/usr/bin/env python3
"""queue-v206-batch.py — curate the btd-git-sync queue for the v206 push.

The v206 delta (this session):
  - ONLINE-LIVE engine: /api/soc/stream SSE route + soc-client EventSource
    wiring + stream-batch coalescer + soc-app "Online-Live" badge states
  - network-view net heartbeat poll (the deployed /api/soc/net finally
    has a client; the SSE stream pushes net events as the primary feed)
  - home-view Sigma Console + Administration tiles (local was ahead)
  - voice keyless fallback landed via the OVERLAY rebuild (voice-hub,
    voice-tutor, browser-tts are overlay-shipped); these repo-tracked
    files must still be pushed because the repo checkout wins over the
    overlay at build time
  - fetch-overlay.mjs: new overlay sha256 (v206 tar)
  - v147/v148 test isolation fixes (broken-set globalThis pollution)

Overlays (bulk channel): rebuilt + uploaded to
  https://btd-src-overlay-poth.zai-ai.site (sha 57343db7...) BEFORE this
push — network-view, voice-hub, voice-tutor, browser-tts and every other
overlay-only file are already live there.

Queue format (btd-git-sync.py): [path, sha256_blob_sha, size].
"""
import hashlib, json, os

ROOT = "/home/z/my-project"
STATE_F = os.path.join(ROOT, ".git", "btd-sync-state.json")

FILES = [
    "scripts/fetch-overlay.mjs",
    "src/app/api/soc/stream/route.ts",
    "src/store/soc-client.ts",
    "src/store/stream-batch.ts",
    "src/components/soc/home-view.tsx",
    "src/components/soc/soc-app.tsx",
    "tests/v147-ai-model.test.ts",
    "tests/v148-voice-model.test.ts",
]

def blob_sha(data: bytes) -> str:
    h = hashlib.sha256()
    h.update(b"blob %d\x00" % len(data))
    h.update(data)
    return h.hexdigest()

with open(STATE_F, encoding="utf-8") as f:
    st = json.load(f)

# The state file was wiped by a sandbox recycle (runbook: .git/ sync
# artifacts are volatile). The known-good phase right before the wipe
# was `done` (bulk import handled by the overlay transport; hot fixes go
# through this queue). Rebase to done so the batch machinery works.
st["phase"] = "done"
assert not st.get("batch"), "a batch is in flight — run skip-batch first"

queue = []
for rel in FILES:
    full = os.path.join(ROOT, rel)
    assert os.path.isfile(full), "missing local file: " + rel
    data = open(full, "rb").read()
    data.decode("utf-8")  # must transit the text channel
    assert len(data) <= 400_000, "too big to transit: " + rel
    queue.append([rel, blob_sha(data), len(data)])

queue.sort(key=lambda x: (x[0].count("/"), x[2]))

st["queue"] = queue
st["delete_queue"] = []
st["batch_branch"] = "main"

with open(STATE_F, "w", encoding="utf-8") as f:
    json.dump(st, f, indent=1, sort_keys=True)

print("queue set: %d files (%.1f KB total)" % (len(queue), sum(s for _, _, s in queue) / 1024))
for p, s, n in queue:
    print("  %-52s %7d B  %s" % (p, n, s[:12]))
print("phase:", st["phase"], "| branch:", st["batch_branch"])
