// ============================================================
// 50x-upgrade (Part 4C) — Gate 4C test suite.
// DataTable bounded rendering, health DB leg + security headers,
// CI script contract, single lockfile, no accept-data-loss, and
// the Batch-13 matrix results.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const src = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')

describe('50x Part 4C — DataTable bounded rendering', () => {
  test('DataTable supports pageSize pagination (Show-more, bounded tbody)', () => {
    const dt = src('src/components/soc/data-table.tsx')
    expect(dt).toContain('pageSize?: number')
    expect(dt).toContain('visible.slice(0, pageLimit).map')
    expect(dt).toContain('setPageLimit((l) => l + pageSize!)')
  })
  test('long lists are bounded: intel IOC feed 50, vulns page 40, incidents 25', () => {
    expect(src('src/components/soc/intel-view.tsx')).toContain('filtered.slice(0, 50).map')
    expect(src('src/components/soc/vulns-view.tsx')).toContain('pageSize={40}')
    expect(src('src/components/soc/incidents-view.tsx')).toContain('related.slice(0, 25).map')
  })
})

describe('50x Part 4C — /api/health: DB leg + security headers', () => {
  test('the health route probes the DB and stamps security headers', () => {
    const h = src('src/app/api/health/route.ts')
    expect(h).toContain('dbLeg')
    expect(h).toContain('SELECT 1')
    expect(h).toContain("'X-Content-Type-Options': 'nosniff'")
    expect(h).toContain("'X-Frame-Options': 'DENY'")
    expect(h).toContain("'Referrer-Policy': 'strict-origin-when-cross-origin'")
    expect(h).toContain("'Permissions-Policy'")
  })
  test('the v1 alias stays a pure re-export (no 404 for monitors)', () => {
    const alias = src('src/app/api/v1/health/route.ts')
    expect(alias).toContain("from '../../health/route'")
  })
})

describe('50x Part 4C — local CI contract', () => {
  test('the CI script runs every gate with pipefail enforcement', () => {
    const ci = src('scripts/ci-50x.mjs')
    for (const gate of ['eslint', 'tsc --noEmit', 'bun test', 'npm run build', 'spoiler-lint', 'tier-unmapped']) {
      expect(ci).toContain(gate)
    }
    expect(ci).toContain('set -o pipefail')
    // planted-failure mode exists and expects non-zero
    expect(ci).toContain('--planted')
    expect(ci).toContain('PLANTED MODE OK')
  })
  test('the Batch 13 matrix script measures contrast + overflow + targets + reduced-motion', () => {
    const b13 = src('scripts/batch13-matrix.mjs')
    expect(b13).toContain('WIDTHS = [1440, 1280, 768, 390]')
    expect(b13).toContain("THEMES = ['dark', 'light']")
    expect(b13).toContain('prefers-reduced-motion')
    expect(b13).toContain('scrollWidth')
    expect(b13).toContain('4.5')
  })
})

describe('50x Part 4C — repo hygiene', () => {
  test('ONE lockfile: bun.lock stays, package-lock.json is gone', () => {
    expect(existsSync('bun.lock')).toBe(true)
    expect(existsSync('package-lock.json')).toBe(false)
  })
  test('no --accept-data-loss anywhere in scripts or package.json', () => {
    const pkg = JSON.parse(src('package.json'))
    expect(JSON.stringify(pkg.scripts)).not.toContain('accept-data-loss')
    // ensure-seed's sqlite-mirror sync keeps its LOCAL file: URL override —
    // it can never reach production Postgres; the flag there is scope-safe
    // but the CONTRACT bans it: assert it is gone from ensure-seed too.
    const seed = src('scripts/ensure-seed.mjs')
    expect(seed).not.toContain('--accept-data-loss')
  })
  test('db:push targets the sqlite mirror only (no bare destructive push)', () => {
    const pkg = JSON.parse(src('package.json'))
    expect(pkg.scripts['db:push']).toBe('prisma db push --schema prisma/schema.sqlite.prisma')
  })
  test('agent-state never enters traces (outputFileTracingExcludes)', () => {
    const cfg = src('next.config.ts')
    expect(cfg).toContain('outputFileTracingExcludes')
    expect(cfg).toContain('.agent-state')
    expect(src('.gitignore')).toContain('.agent-state/')
  })
})
