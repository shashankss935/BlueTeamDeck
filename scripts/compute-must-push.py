#!/usr/bin/env python3
"""Compute the must-push list: remote main files (78) intersected with
locally-modified files. Repo files win over the overlay payload (no-clobber),
so any main file that v220 changed MUST be pushed to main with new content.
Also report byte sizes to plan the MCP push batches."""
import subprocess, os, sys

MAIN_FILES = """/.env.example
/.gitignore
/.vercelignore
/.z-ai-config.example
/.zcode-site.json
/CHANGELOG-v210.md
/CHANGELOG-v211.md
/Caddyfile
/DEPLOY-v211-gitimport.md
/DEPLOY-v211.md
/DEPLOY-v212.md
/DEPLOY-v213.md
/DEPLOY-v214.md
/DEPLOY-v215.md
/DEPLOY-v216.md
/DEPLOY-v217.md
/DEPLOY-v218.md
/DEPLOY-v219.md
/Dockerfile.engine
/Dockerfile.platform
/README.md
/RUN-LOCALLY.md
/btd-import-v209-workflow-source.yml
/components.json
/docker-compose.yml
/eslint.config.mjs
/next.config.ts
/package.json
/postcss.config.mjs
/prisma/migrations/0_init/migration.sql
/prisma/migrations/1_multiuser_identity/migration.sql
/prisma/migrations/2_custom_playbooks/migration.sql
/prisma/migrations/migration_lock.toml
/prisma/schema.prisma
/prisma/schema.sqlite.prisma
/public/logo.svg
/public/range-mark.svg
/public/robots.txt
/public/trace-mark.svg
/scripts/ensure-seed.mjs
/scripts/fetch-overlay.mjs
/scripts/postbuild-standalone.mjs
/src/app/api/soc/academy/taskroom/route.ts
/src/app/api/soc/ai-assist/route.ts
/src/app/api/soc/engine-ticket/route.ts
/src/app/api/soc/insights/route.ts
/src/app/api/soc/interview/transcribe/route.ts
/src/app/api/soc/interview/voice-check/route.ts
/src/app/api/soc/interview/voice/route.ts
/src/app/api/soc/lab/run/route.ts
/src/app/api/soc/learner-session/[...action]/route.ts
/src/app/api/soc/state/route.ts
/src/app/api/soc/tutor/ask/route.ts
/src/app/api/soc/tutor/confirm/route.ts
/src/app/api/soc/tutor/stream/route.ts
/src/app/api/soc/tutor/voice/route.ts
/src/app/api/soc/vm/tick/route.ts
/src/components/soc/wire-gate.tsx
/src/lib/db-ensure.ts
/src/lib/db.ts
/src/lib/soc/browser-tts.ts
/src/lib/soc/ingest-auth.ts
/src/lib/soc/intel-keys.ts
/src/lib/soc/zai.ts
/src/proxy.ts
/tests/db-dual-provider-u1.test.ts
/tests/engine-ticket-prod.test.ts
/tests/ingest-auth.test.ts
/tests/v199-admin-gate.test.ts
/tests/v199-admin-view.test.ts
/tests/v199-intel-rotation.test.ts
/tests/v200-guide-mode.test.ts
/tests/v202-security.test.ts
/tests/v30-features.test.ts
/tests/v60-split.test.ts
/tests/v63-expansion.test.ts
/tsconfig.json
/vercel.json""".strip().splitlines()

ROOT = "/home/z/my-project"

# git status porcelain: modified (M) and untracked (??)
out = subprocess.run(["git", "status", "--porcelain", "-uall"], cwd=ROOT,
                     capture_output=True, text=True).stdout
changed = {}
for line in out.splitlines():
    st, path = line[:2], line[3:].strip()
    if path.startswith('"') and path.endswith('"'):
        path = path[1:-1]
    changed[os.path.normpath(path)] = st.strip()

must_push, unchanged_on_main, missing_locally = [], [], []
for f in MAIN_FILES:
    lp = ROOT + f
    if not os.path.isfile(lp):
        missing_locally.append(f)
    elif f in changed:
        must_push.append((f, changed[f]))
    else:
        unchanged_on_main.append(f)

print(f"=== MUST-PUSH (main file + locally modified): {len(must_push)} ===")
total = 0
for f, st in sorted(must_push):
    sz = os.path.getsize(ROOT + f)
    total += sz
    print(f"  [{st:2}] {sz:>9} B  {f}")
print(f"  TOTAL: {total} bytes ({total/1024:.1f} KB)")
print(f"\n=== main files unchanged locally: {len(unchanged_on_main)} ===")
print(f"=== main files missing locally: {len(missing_locally)} ===")
for f in missing_locally:
    print(f"  MISSING: {f}")
print("\n=== NEW ship docs to push (not on main) ===")
for extra in ["/DEPLOY-v220.md", "/docs/DESIGN-v220.md"]:
    lp = ROOT + extra
    if os.path.isfile(lp):
        print(f"  {os.path.getsize(lp):>9} B  {extra} (status={changed.get(extra[1:], 'untracked?')})")
    else:
        print(f"  MISSING LOCALLY: {extra}")
