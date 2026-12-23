# BTD git sync — worker runbook v2 (fresh repo, direct-to-main) — READ FIRST, FOLLOW EXACTLY

> **⛔ STOP — MCP BATCH PUSHES SUSPENDED (2026-12-15 16:07 UTC, session 4)**
> **✅ SESSION 6 STATE (2026-12-16, read this first)**:
> 1. Check the remote tree count anonymously (fresh fetch like
>    `scripts/finish-with-pat.py` step 6, or `get_file_contents` on `/`).
>    If main has >1000 files, the import is DONE: run
>    `python3 scripts/rebuild-state-after-import.py` (rebases state to
>    phase=done), verify `status` prints PHASE: done, done, then STOP.
> 2. If main still has ~74 files, the import has NOT run. Known facts
>    (do not re-discover):
>    - MCP pushes to NON-.github paths WORK (verified: marker commit fe4c569).
>    - MCP pushes to `.github/workflows/` are 403 "Resource not accessible
>      by integration" — the GitHub App lacks the `workflows` permission.
>      Tried 2026-12-16 03:00 (session 5) AND ~09:45 UTC (session 6).
>      Do NOT retry with the same params.
>    - main-only files are **12** (not 3): AI_CODING_GUIDE.md,
>      API_AND_DATA_MODELS.md, ARCHITECTURE.md, DEPLOY.md, FEATURE_STATUS.md,
>      HANDOVER.md, ROADMAP.md, TESTING_AND_SECURITY.md, TRAINING_ENGINE.md,
>      next-env.d.ts, redesign-v100-spec.md, tsconfig.tsbuildinfo.
>    - `scripts/finish-with-pat.py` is patched to preserve all 12 and its
>      `--dry-run` PASSES (1265-file commit built locally).
>    - Best workflow = `download/action-import/import-gofile-v2.yml`
>      (sha256 1baa6be862f4d6c2e02641203c8799cf4bf23d85f4b919a9bed95e19acb9ad4b,
>      idempotent: exits 0 once main has >=300 blobs; preserves the 12 files
>      and itself; concurrency-guarded).
>    - The user-facing options are in
>      `download/action-import/README-FINISH-NOW.md` (paste workflow via web
>      UI / provide a PAT for finish-with-pat.py / web-import parts).
>    - Your job: point the user there, or if the user supplies a PAT,
>      run `python3 scripts/finish-with-pat.py <PAT>` and verify.
>    - SESSION 6 afternoon updates (2026-12-16, same day):
>      * Poller cron job "BTD-import-watch" (job_id 576934) created: it
>        checks the remote root listing; when the import has landed (root
>        has ALL of .github, db, docs, tests, mini-services, download) it
>        runs rebuild-state-after-import.py, confirms PHASE: done, deletes
>        itself, reports. Scheduler warns it may only fire ~3x/day; it
>        self-gives-up after 2026-12-18 12:00 UTC. Do NOT duplicate it.
>      * IMPORT-WORKFLOW-PASTE-ME.yml pushed to main root (commit 4e837304),
>        byte-verified identical to import-gofile-v2.yml (sha256 1baa6be8...
>        ad4b). Purpose: the user opens it in the repo, clicks Raw, copies,
>        and pastes into the prefilled editor URL
>        https://github.com/shashankss935/BlueTeamDeck/new/main/.github/workflows/import.yml
>        It is wiped by the import commit by design - do NOT re-push it.
>      * download/web-import/import.yml PATCHED: preserve list 3 -> 12
>        files (old version would have dropped 9 main-only docs). Its
>        README.md fixed likewise; the 4 part sha256s re-verified against
>        its MANIFEST.json.
>      * Sandbox network (tested this session): github.com 200 OK,
>        raw.githubusercontent.com 200 OK (byte-diff verified), api.github.com
>        reachable but anonymous bucket rate-limited (403 on some
>        endpoints), gofile.io BLOCKED from sandbox (exit 000). Use git
>        fetch / MCP for remote state, WebFetch for gofile liveness.
> 3. MCP relay batches (next-batch/push_files) remain SUSPENDED: they can never
>    push the 275 binary files, and transcription drift caused 2 re-queues already.
>    NOTE: a keep-alive/restore wiped `.git/btd-remote2/` and sync state on
>    2026-12-16 09:55; treat `.git/` sync artifacts as volatile — keep copies
>    of anything important under `download/` or `scripts/`.
> Strategy change: the FULL tree (including binaries) is imported by a one-shot
> GitHub Action (`git push` from the runner with GITHUB_TOKEN). MCP-relay
> batch pushes are SUSPENDED until further notice — at best they duplicate
> work, at worst they push drifted transcriptions.
> **If you are the BTD-git-sync-bulk worker**: append one line
> `strategy changed: action import in progress` to
> `download/SYNC-FAILURES.log` and EXIT IMMEDIATELY. Do NOT run next-batch,
> do NOT call push_files, do NOT touch the in-flight batch (leave it).
> **If you are the BTD-git-sync-daily worker**: run `status`. If PHASE is not
> `done`, exit immediately. If PHASE is `done`, the import finished — proceed
> with your normal daily-step section.
> The only valid post-import state is PHASE: done (the importer rebaselines
> the state file itself). This banner can be removed once PHASE: done holds.

**Context**: `/home/z/my-project` is the BlueTeamDeck workspace (formerly
CyberRange-SOC). Target repo: **`shashankss935/BlueTeamDeck`** (private,
fresh). The old CyberRange-SOC repo was deleted; everything now pushes
**directly to branch `main`** — no PRs, no merges, no new branches. The
sandbox has no git credentials — the ONLY write path is the GitHub MCP
tools. `scripts/btd-git-sync.py` is the state machine; you are only the
hands that execute its printed instructions.

**SHA-256 repo (patched 2026-12-15)**: the repo was created with Git's
SHA-256 object format. Consequences you MUST respect: (1) every `sha` in
directory listings is a 64-hex sha256 blob sha; (2) `scripts/btd-git-sync.py`
recomputes the expected sha256 from the local file at mark-pushed/prune time —
the sha values printed in batch FILE headers are legacy/informational, never
compare them yourself; (3) NEVER call get_file_contents on a single FILE path
(the MCP sha validation rejects sha256 repos: "malformed Git blob SHA") —
directory listings only; (4) delete_file may fail on this repo for the same
reason — if it fails twice on one path, append
`delete failed (sha256 repo): <path>` to download/SYNC-FAILURES.log and move
on (it stays recorded for manual web-UI deletion). A mark-pushed MISMATCH
means transcription drift in that push — do NOT "fix" it with --trust; just
exit and let the next run re-emit the file from disk.

**Bootstrap**: if `status` prints `PHASE: walk` with `frontier=1` and
`QUEUE: 0 files`, the state file is fresh or lost — run
`python3 scripts/btd-git-sync.py fresh-start` once (it queues EVERYTHING and
targets main). NEVER run fresh-start in any other phase (it would re-queue
already-pushed files).

## Golden rules
1. Never ask the user questions. Never modify project source files. You only:
   run the sync script (bash), Read `.git/btd-sync-batch.txt`, call GitHub MCP
   tools, and Write listings to `.git/btd-sync-walk/*.json` (plus the
   script's own logs under `download/`).
2. Before EVERY `python3 scripts/btd-git-sync.py <cmd>`:
   `cd /home/z/my-project && rm -f .git/btd-sync.lock && python3 scripts/btd-git-sync.py <cmd>`
   If `status` prints `LOCKED`, exit immediately.
3. Do ONLY the phase that `status` prints. Budget per session: at most
   **2 push cycles** or **~24 walk listings**, then exit. State persists on
   disk; the next scheduled run continues.
4. If the same GitHub tool call fails twice in a row: append one line to
   `download/SYNC-FAILURES.log` and exit.
5. If GitHub MCP tools are not available: append `github tools unavailable`
   to `download/SYNC-FAILURES.log` and exit.
6. If a batch is in flight that you did NOT create this session, exit without
   touching it (another worker owns it). Exception: if `.git/btd-sync.lock` is
   missing or older than 15 minutes, the previous worker died — you may finish
   the in-flight batch (push it, verify, mark-pushed).

## PHASE PUSH
1. `python3 scripts/btd-git-sync.py next-batch` — writes `.git/btd-sync-batch.txt`.
2. Read `.git/btd-sync-batch.txt` **completely**. If a Read returns exactly
   2000 lines and you have not seen the `---BATCH-END---` line, continue
   Reading with `offset += 2000` until you reach it.
3. Header lines: `BATCH`, `BRANCH` (always main), `COMMIT` (the exact commit
   message), `VERIFY-DIRS`, then FILE blocks: `FILE <path> <sha> <bytes> <nl>`
   + `---CONTENT-START---` + exact content + `---CONTENT-END---`.
4. Call GitHub `push_files`: `owner=shashankss935, repo=BlueTeamDeck,
   branch=<BRANCH>, message=<the COMMIT line>, files=[{"path":…,"content":…}, …]`
   — one entry per FILE block. `content` = everything between the markers
   (exclusive) **plus one trailing newline iff nl=1**. Copy EXACTLY.
   **Wrap rule**: if a content line ends with `[[+]]`, the logical line
   continues on the next batch-file line — remove the marker and join with
   the next line with NO newline. Lines without the marker are verbatim.
   **Unicode rule**: copy punctuation exactly as printed in the batch file —
   em-dashes (—), middle dots (·), bullets (•), arrows (→), curly quotes
   (“ ”) must NEVER be normalized to ASCII hyphens or straight quotes;
   Unicode drift is the #1 cause of MISMATCH retries.
   Empty-repo fallback: if push_files fails because branch main does not
   exist yet, first call `create_or_update_file` (owner=shashankss935,
   repo=BlueTeamDeck, branch=main, path=README.md, message="BlueTeamDeck
   sync: seed README", content=<the README.md entry's content with its nl
   rule>) — that call creates main — then push the whole batch again.
5. VERIFY: for each dir on the VERIFY-DIRS line call `get_file_contents`
   (owner=shashankss935, repo=BlueTeamDeck, path=<dir> ("/" for root),
   ref=refs/heads/main, fields=["name","type","sha","path"]) and save each
   result JSON array verbatim to `.git/btd-sync-walk/verify-<n>.json`
   (n = any unused number).
6. `python3 scripts/btd-git-sync.py mark-pushed --feed <file1> <file2> …`
   — mismatches are re-queued automatically; if it reports MISMATCH files,
   just exit (the next run retries). Emergency fallback only (transport
   trouble on an already-verified pipeline): `mark-pushed --trust`.
7. If push_files fails twice on the same batch: run `skip-batch`, then exit.

## PHASE VERIFY (walk remote main and diff)
1. `python3 scripts/btd-git-sync.py walk-next` — prints up to 12 directories
   and the target filenames (`.git/btd-sync-walk/NNN.json`).
2. For EACH printed dir call `get_file_contents` (owner=shashankss935,
   repo=BlueTeamDeck, path=<dir> ("/" for root), ref=refs/heads/main,
   fields=["name","type","sha","path"]) and save the result JSON array
   verbatim to that file.
3. `python3 scripts/btd-git-sync.py walk-feed <file>` for each listing.
4. Repeat until `status` reports `frontier=0`, then run
   `python3 scripts/btd-git-sync.py walk-done`.
   - "VERIFY CLEAN … BULK SYNC COMPLETE" → phase done. If you are the
     BTD-git-sync-bulk cron job: delete your own cron job (cron tool:
     action="list", find BTD-git-sync-bulk, action="delete" with its
     jobId), then exit. The daily job takes over.
   - Otherwise it queued mismatches → phase push; next session continues.

## PHASE DONE / DAILY UPDATES (job BTD-git-sync-daily)
1. `python3 scripts/btd-git-sync.py daily-step`
   — bulk not finished / NOTHING TO SYNC → exit.
   — files to push → PUSH mechanics above (branch main).
   — deletions → `delete-next`, GitHub `delete_file` (owner=shashankss935,
     repo=BlueTeamDeck, branch=main), then `mark-deleted '<path>'`;
     max 10 per session.
2. Exit after one cycle.

## Known limits (do not try to fix)
- Binary files (~284: `db/*.db`, zips, PDFs, images, large archive parts in
  `download/`) and text files over 400 KB (`scripts/export/out/manifest-*.json`)
  cannot transit the MCP text channel; they are listed in `download/SYNC-LOG.md`
  for manual upload via the GitHub web UI.
- Never push `.env` or `.z-ai-config` (secrets) — excluded on purpose;
  `.env.example` is the only env file that ships.
