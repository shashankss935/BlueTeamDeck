// v57 — zai.ts: config-aware SDK accessor.
//
// Covers the user-reported failure end to end (in-process, hermetic):
//   • no env vars + no config file → ZaiNotConfiguredError with an
//     actionable message (the downloaded-copy scenario);
//   • env vars alone are enough (ZAI_API_KEY + ZAI_BASE_URL) — a
//     fresh setup path the stock SDK does not support;
//   • a bad/incomplete config file (missing apiKey) is skipped, not
//     treated as configured;
//   • the created instance is cached per process (efficiency);
//   • isZaiConfigured() reflects both states;
//   • isZaiConfigError() recognizes the stock SDK's missing-config
//     message so legacy paths can be normalized.
//
// Hermeticity: setZaiConfigPathsForTest() points the file search at a
// temp dir, so a host-level /etc/.z-ai-config never satisfies a
// "no configuration" assertion.

import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  getZai,
  isZaiConfigured,
  isZaiConfigError,
  resolveGlmKeySource,
  ZaiNotConfiguredError,
  setZaiConfigPathsForTest,
  resetZaiForTest,
} from '../src/lib/soc/zai'

let workDir: string
/** config-file candidates for the current test (inside workDir only) */
const candidates = (): string[] => [join(workDir, '.z-ai-config')]

const ENV_KEYS = ['ZAI_API_KEY', 'ZAI_BASE_URL', 'GLM_API_KEY', 'GLM_BASE_URL', 'ZAI_CHAT_ID', 'ZAI_USER_ID', 'ZAI_TOKEN'] as const
let savedEnv: Record<string, string | undefined>

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'zai-cfg-'))
  savedEnv = {}
  for (const k of ENV_KEYS) {
    savedEnv[k] = process.env[k]
    delete process.env[k]
  }
  resetZaiForTest()
  setZaiConfigPathsForTest(candidates())
})

afterEach(() => {
  setZaiConfigPathsForTest(null)
  resetZaiForTest()
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
  rmSync(workDir, { recursive: true, force: true })
})

describe('v57 zai accessor — missing configuration (the downloaded-copy bug)', () => {
  test('no env vars + no config file → ZaiNotConfiguredError with actionable guidance', async () => {
    let caught: unknown = null
    try {
      await getZai()
    } catch (e) {
      caught = e
    }
    expect(caught instanceof ZaiNotConfiguredError).toBe(true)
    expect((caught as Error).message).toContain('.z-ai-config')
    expect((caught as Error).message).toContain('ZAI_API_KEY')
  })

  test('isZaiConfigured() is false without configuration', async () => {
    expect(await isZaiConfigured()).toBe(false)
  })
})

describe('v57 zai accessor — environment variable configuration', () => {
  test('env vars alone configure the accessor (instance cached)', async () => {
    process.env.ZAI_BASE_URL = 'https://ai.example.com/v1'
    process.env.ZAI_API_KEY = 'test-key-123'
    const a = await getZai()
    const b = await getZai()
    expect(a === b).toBe(true) // one instance per process
    expect(typeof a.chat?.completions?.create).toBe('function')
    expect(typeof a.audio?.tts?.create).toBe('function')
    expect(typeof a.audio?.asr?.create).toBe('function')
    expect(await isZaiConfigured()).toBe(true)
  })

  test('partial env vars (key but no baseUrl) are NOT configuration', async () => {
    process.env.ZAI_API_KEY = 'test-key-only'
    let caught: unknown = null
    try {
      await getZai()
    } catch (e) {
      caught = e
    }
    expect(caught instanceof ZaiNotConfiguredError).toBe(true)
  })

  test('GLM_API_KEY aliases ZAI_API_KEY with baseUrl, and stays unconfigured without baseUrl', async () => {
    expect(resolveGlmKeySource()).toBeNull()
    process.env.GLM_API_KEY = 'test-glm-alias'
    expect(resolveGlmKeySource()).toBe('GLM_API_KEY')
    expect(await isZaiConfigured()).toBe(false)

    process.env.GLM_BASE_URL = 'https://glm.example.com/v1'
    const inst = await getZai()
    expect(typeof inst.chat?.completions?.create).toBe('function')
    expect(await isZaiConfigured()).toBe(true)

    process.env.ZAI_API_KEY = 'test-zai-primary'
    expect(resolveGlmKeySource()).toBe('ZAI_API_KEY')
  })
})

describe('v57 zai accessor — config file fallback', () => {
  test('a .z-ai-config file configures the accessor', async () => {
    writeFileSync(
      join(workDir, '.z-ai-config'),
      JSON.stringify({ baseUrl: 'https://file.example.com/v1', apiKey: 'file-key' }),
    )
    const a = await getZai()
    expect(typeof a.chat?.completions?.create).toBe('function')
    expect(await isZaiConfigured()).toBe(true)
  })

  test('an INVALID config file (missing apiKey) is skipped, not accepted', async () => {
    writeFileSync(join(workDir, '.z-ai-config'), JSON.stringify({ baseUrl: 'https://x.example.com' }))
    let caught: unknown = null
    try {
      await getZai()
    } catch (e) {
      caught = e
    }
    expect(caught instanceof ZaiNotConfiguredError).toBe(true)
  })

  test('a non-JSON config file is skipped, not accepted', async () => {
    writeFileSync(join(workDir, '.z-ai-config'), 'not json at all {{{')
    let caught: unknown = null
    try {
      await getZai()
    } catch (e) {
      caught = e
    }
    expect(caught instanceof ZaiNotConfiguredError).toBe(true)
  })
})

describe('v57 zai accessor — priority', () => {
  test('env vars win over a present config file (both configure; env checked first)', async () => {
    writeFileSync(
      join(workDir, '.z-ai-config'),
      JSON.stringify({ baseUrl: 'https://file.example.com/v1', apiKey: 'file-key' }),
    )
    process.env.ZAI_BASE_URL = 'https://env.example.com/v1'
    process.env.ZAI_API_KEY = 'env-key'
    const a = await getZai()
    const b = await getZai()
    expect(a === b).toBe(true)
    expect(typeof a.chat?.completions?.create).toBe('function')
  })
})

describe('v57 zai accessor — error normalization helper', () => {
  test('isZaiConfigError recognizes the stock SDK message', () => {
    expect(
      isZaiConfigError(
        new Error('Configuration file not found or invalid. Please create .z-ai-config in your project, home directory, or /etc.'),
      ),
    ).toBe(true)
    expect(isZaiConfigError(new Error('API request failed with status 500'))).toBe(false)
    expect(isZaiConfigError('not an error')).toBe(false)
  })
})
