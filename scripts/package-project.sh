#!/usr/bin/env bash
# Package the complete BlueTeamDeck project into ONE downloadable zip.
# Includes: source (src/), mini-services engine, prisma schema+db, public assets,
# tests, docs, scripts, config files, package.json+lock, .env.example, READMEs.
# Excludes: node_modules/.next (rebuildable), .git, skills, upload, tool-results,
# download itself, logs, caches.
set -euo pipefail
PROJECT_DIR="/home/z/my-project"
STAGE="/home/z/my-project/.pkg-tmp/BlueTeamDeck"
OUT="/home/z/my-project/download/BlueTeamDeck-complete-project.zip"

rm -rf "$(dirname "$STAGE")" && mkdir -p "$(dirname "$STAGE")"
mkdir -p "$STAGE"

cd "$PROJECT_DIR"

# --- copy the project (allow-list) ---
DIRS=(src mini-services prisma public tests docs scripts examples db)
for d in "${DIRS[@]}"; do
  [ -d "$d" ] && cp -r "$d" "$STAGE/"
done

FILES=(package.json package-lock.json bun.lock tsconfig.json next.config.ts
  postcss.config.mjs components.json eslint.config.mjs .env.example
  .z-ai-config.example .gitignore RUN-LOCALLY.md docker-compose.yml
  Caddyfile Dockerfile.engine Dockerfile.platform next-env.d.ts)
for f in "${FILES[@]}"; do
  [ -f "$f" ] && cp "$f" "$STAGE/"
done

# --- trim rebuildable/heavy junk from the copied tree ---
find "$STAGE" -type d \( -name node_modules -o -name .next -o -name .cache -o -name dist \) -prune -exec rm -rf {} + 2>/dev/null || true
find "$STAGE" -type f \( -name '*.log' -o -name '*.pid' -o -name 'dev.pid' \) -delete 2>/dev/null || true
# scripts/ holds large render/report artifacts (docpdf, book, codepdf...) — keep only the .sh/.mjs/.py that run the stack
find "$STAGE/scripts" -type f ! -name '*.sh' ! -name '*.mjs' ! -name '*.py' ! -name '*.ts' -delete 2>/dev/null || true
# db: keep the live db + schema backups are small; drop giant .bak files
find "$STAGE/db" -type f -name '*.bak*' -delete 2>/dev/null || true
# tests: drop captured fixtures that are huge
find "$STAGE/tests" -type d \( -name '__screenshots__' -o -name fixtures \) -prune -exec rm -rf {} + 2>/dev/null || true

# --- top-level README for the zip ---
cat > "$STAGE/README.md" << 'READMEEOF'
# BlueTeamDeck — SOC Simulator (complete project)

SOC analyst L1–L3 training platform: Next.js 15 web platform + standalone
SOC detection engine (mini-services/soc-engine), Prisma/SQLite data layer,
7-course Academy, Training Lab / Case Room, exams, interview practice, labs.

## Quick start
1. `bun install` (or `npm install`)
2. `npx prisma generate` (client) — DB file ships at `db/custom.db`
3. `npm run dev`  — dev stack: Next dev + supervised engine (port 3004)
4. Production: `npm run build` then `npm start` (standalone + engine)
5. `.env` needs `DATABASE_URL=file:<abs path>/db/custom.db` (see .env.example)

Docs: `docs/ARCHITECTURE.md`, `docs/HANDOVER.md`, `docs/RUN-LOCALLY.md` (root).
Tests: `npm test` (vitest unit suites) and `node scripts/e2e-smoke.mjs`.
READMEEOF

rm -f "$OUT"
cd "$(dirname "$STAGE")"
zip -r -q "$OUT" BlueTeamDeck
echo "ZIP: $(du -h "$OUT" | cut -f1) — files: $(unzip -l "$OUT" | tail -1)"
