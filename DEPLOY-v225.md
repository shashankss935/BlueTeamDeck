# DEPLOY v225 — FIRST PRIORITY BYPASS, RELAY STAGE 1 (PUSH-ONLY, NO DEPLOYMENT)

- Date: 2026-12-24 (Asia/Shanghai)
- Status: **PUSHED — byte-verified. The bypass relay is open and resumable.**
  This is stage 1 of the mega-prompt's FIRST PRIORITY BYPASS ("push FULL
  source tree to GitHub main and retire overlay transport dependence")
  executed under its PUSH ONLY rule ("your job ends at GitHub push
  byte-verified. Do NOT deploy"). User instruction this session: complete
  all remaining tasks, leave deployment from now, add one prompt, push to git
  only. No deployment, no Vercel actions, no transport uploads ran.
- Production is UNTOUCHED: still v223 dpl_5qoDBGXc (READY); every build of
  main still fails at fetch-overlay (transport quota 503, resets 2027-01-01
  00:00 +08 — raw recheck this session: HTTP/2 503 at 10:57 UTC). The Jan-1
  auto-ship cron (job 585520, 2027-01-01 00:20 +08) is alive and handles
  the deployment side independently.

## Why a relay (the channel math, raw)

- Sandbox has NO git credentials (checked ~/.git-credentials, ~/.netrc, env,
  git config) — the GitHub MCP tools are the only write channel.
- Channel limits (btd-git-sync-RUNBOOK): text files up to ~400 KB transit;
  binaries NEVER; 176 binary-extension files (PNG/PDF/tar incl. all 8
  public/courses PDFs) + 6 export manifests >400 KB cannot ride MCP ever.
- Session start: remote main = 89 files (all byte-identical to the local
  gated tree — the 25 git-diff "M" entries were mode-only 100755 recycle
  artifacts, 0 insertions/0 deletions; core.fileMode=false had frozen them;
  fixed via git update-index --chmod=-x). Local tracked = 1407 files.
- Conclusion: the full-tree push is a multi-batch relay (one logical push,
  several API commits — the v224 ship precedent) with byte-verification
  after every batch, plus two faster completion paths (below).

## What shipped this session (remote 89 -> 94 files; HEAD 8bf4499 + this record)

1. **docs/MEGA-UPDATE-PROMPT.md** — the complete 543-line mega-update run
   prompt, preserved in-repo (the "add one prompt" instruction). Verified
   BYTE-IDENTICAL to the uploaded source:
   `git show origin/main:docs/MEGA-UPDATE-PROMPT.md | diff - <upload>`
   -> exit 0; 36,627 bytes / 543 lines on both sides.
2. **btd-import-v224-workflow-source.yml** — the one-paste full-tree import
   workflow (v224-pinned: parts 00..03 + tar sha 0789a599..., identical to
   the scripts/fetch-overlay.mjs pins; marker-checked idempotent; no-clobber
   merge). Supersedes the stale v209-pinned source for the user's paste path.
3. **.gitignore** — gains /overlay-v222/ (v221 per-generation policy; the 5
   staged v222 binaries, 113 MB, are untracked locally: regenerable transport
   artifacts, excluded from the v224 payload by the builder's prefixes).
4. **AGENTS.md** + **bunfig.toml** + **overlay-v222/out/PINS.md** — new on
   main (AGENTS.md was missing from the slim repo; PINS.md is the v222
   rollback record).
5. **This record (DEPLOY-v225.md).**

API commits (one logical push): ca17787, cab28cf, 1c4140c, ddc7225,
8bf4499, + this file.

## Drift lessons (raw, kept for every future batch)

- Batch A pushed AGENTS.md with one drifted word ("the" vs "these"). The
  per-batch verify (git fetch origin + git diff per path + git hash-object
  equality) caught it; fixed byte-exact in 1c4140c. The gated tree has read
  "Follow these reminders'" since 154c237 (blob-verified).
- RULE: before repairing any drift, re-read the LOCAL bytes from git objects
  (`git show main:<path>`), never from memory; verify after every batch;
  the big prompt file proves zero-drift single-shot emission is achievable
  when content is copied from a Read of the exact source.

## Gates

- No app-file content changed on the gated tree this run (configs, docs,
  records only — the v224.1.1 gates still hold: lint 0 / tsc 0 / 2345 tests
  0 fail / build 0 / smoke 39/39 / DOM audit 42/42 per commit 9ecde22).
- Byte-verification (raw): every pushed path — `git diff origin/main main --
  <paths>` empty + per-file `git show origin/main:<p> | git hash-object --stdin`
  == `git hash-object <p>` (all OK); prompt file — full diff exit 0.
- Secret scan: no secrets touched; .env/.z-ai-config remain untracked
  (gitignore rules verified present on both trees).

## DEFERRED (honest — the remaining bypass work)

- ~1312 files still queued for the relay (queue file preserved locally at
  download/mega-update/relay-queue-missing.txt; regenerable anywhere:
  `git ls-files | sort > /tmp/l; git ls-tree -r origin/main --name-only |
  sort > /tmp/r; comm -23 /tmp/l /tmp/r`). Priority order: mini-services/**
  (8 files, engine source), docs/ROADMAP.md, bun.lock + package-lock.json,
  docs remainder, tests/**, scripts text, src/** — **src/app/layout.tsx
  LAST** (fetch-overlay self-disables when it lands; before that, builders
  keep the current fetch-503 behavior, never worse).
- 176 binary files + 6 >400 KB manifests CANNOT transit MCP (channel law) —
  they land via Path A or Path B below, not the relay.

## Fast completion paths (user-facing — pick either, both are one action)

- **Path A (works TODAY, complete incl. binaries):** supply a GitHub PAT ->
  `python3 scripts/finish-with-pat.py <PAT>` in the sandbox (patched;
  --dry-run previously built a 1265-file commit). One commit = full tree.
- **Path B (after the 2027-01-01 quota reset):** paste
  btd-import-v224-workflow-source.yml at
  https://github.com/shashankss935/BlueTeamDeck/new/main/.github/workflows/import.yml
  (the App token cannot create workflow files — 403, verified twice — so
  this one paste is the user's only manual step). The Action lands all 1400
  payload entries in one commit; fetch-overlay self-disables; builds are
  GitHub-only forever. Independently, cron 585520 ships v224 to production
  on Jan 1 without any paste.
- **Path C (no user action, slow):** keep sending "continue" — each session
  relays another batch from the state file until the text set is complete.

## Resume contract

Live state: download/mega-update/STATE-OF-RUN.md (recreated this session;
  the recycle had wiped it). Durable in-repo resume record: this file.
