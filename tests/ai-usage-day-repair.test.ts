import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  AI_USAGE_DAY_COLUMNS,
  AI_USAGE_DAY_REPAIR_MIGRATION,
  isAdditiveStatement,
  missingAiUsageDayColumns,
  splitStatements,
} from '../src/lib/db-ensure'

describe('AiUsageDay calls-column repair', () => {
  test('repair migration adds every required column idempotently', () => {
    const sql = readFileSync(
      join(process.cwd(), 'prisma', 'migrations', AI_USAGE_DAY_REPAIR_MIGRATION, 'migration.sql'),
      'utf8',
    )
    for (const col of AI_USAGE_DAY_COLUMNS) {
      expect(sql).toContain(`ADD COLUMN IF NOT EXISTS "${col}"`)
    }
    expect(sql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "AiUsageDay_userId_day_key"')
    // Repair replay (recorded migration, missing column) must be able to
    // re-run the additive DDL; the dedupe DELETE is filtered out there.
    const additive = splitStatements(sql).filter(isAdditiveStatement)
    expect(additive.length).toBeGreaterThanOrEqual(AI_USAGE_DAY_COLUMNS.length + 2)
  })

  test('missingAiUsageDayColumns reports the production shape gap', async () => {
    const client = {
      $transaction: async () => undefined,
      $queryRawUnsafe: async () => [{ column_name: 'id' }, { column_name: 'userId' }, { column_name: 'day' }],
    }
    expect(await missingAiUsageDayColumns(client as never)).toEqual(['calls', 'tokens', 'updatedAt'])
  })

  test('missingAiUsageDayColumns is empty for complete or absent table', async () => {
    const complete = {
      $transaction: async () => undefined,
      $queryRawUnsafe: async () => AI_USAGE_DAY_COLUMNS.map((column_name) => ({ column_name })),
    }
    expect(await missingAiUsageDayColumns(complete as never)).toEqual([])
    const absent = { $transaction: async () => undefined, $queryRawUnsafe: async () => [] }
    expect(await missingAiUsageDayColumns(absent as never)).toEqual([])
  })
})

describe('repair migration ordering', () => {
  test('9z sorts after 9_ai_usage_day in lexicographic application order', () => {
    expect(AI_USAGE_DAY_REPAIR_MIGRATION > '9_ai_usage_day').toBe(true)
  })
})
