// ============================================================
// CyberRange SOC — v57: config-aware z-ai SDK accessor.
//
// WHY THIS EXISTS (user-reported, live on a downloaded copy):
// the z-ai-web-dev-sdk ONLY reads a `.z-ai-config` FILE (project
// root → home → /etc) and ignores environment variables. That
// file is gitignored (it carries the API key), so a project
// downloaded from the platform boots with ZERO AI configuration
// and every ZAI.create() throws:
//
//   "Configuration file not found or invalid. Please create
//    .z-ai-config in your project, home directory, or /etc."
//
// …which surfaced as "World Watch failed", "AI copilot is
// unavailable", and "voice off — read the subtitles" — three
// broken features, one cause.
//
// This module makes configuration work the way people actually
// run downloaded projects:
//   1. ZAI_API_KEY + ZAI_BASE_URL (+ optional ZAI_CHAT_ID /
//      ZAI_USER_ID / ZAI_TOKEN) environment variables — from
//      .env, .env.local or the shell — WIN over any file;
//   2. a `.z-ai-config` file (the SDK's own convention) is the
//      fallback, so platform-hosted copies keep working with
//      zero changes;
//   3. the created instance is cached per process — the SDK's
//      create() re-reads and re-parses the config file on EVERY
//      call, which every route used to pay per request;
//   4. a typed ZaiNotConfiguredError lets routes answer with an
//      actionable message instead of a generic 502/500, so the
//      user is TOLD how to fix it, once, at the point of use.
//
// Server-only (routes + lib). Pure file/env reads — unit-safe.
// ============================================================

import fs from 'fs/promises'
import path from 'path'
import os from 'os'

/** Thrown when neither env vars nor a config file provided
 *  credentials. Routes catch it and return setup guidance. */
export class ZaiNotConfiguredError extends Error {
  constructor() {
    super(
      'AI is not configured on this copy. Create a `.z-ai-config` file in the project root (see .z-ai-config.example) with your `baseUrl` and `apiKey`, or set ZAI_API_KEY / ZAI_BASE_URL environment variables, then restart.',
    )
    this.name = 'ZaiNotConfiguredError'
  }
}

/** True when the message is the SDK's own missing-config error —
 *  used to normalize legacy throw sites into ZaiNotConfiguredError. */
export function isZaiConfigError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e)
  return /Configuration file not found|\.z-ai-config/i.test(msg)
}

/** The SDK instance type. The SDK class has a private constructor and
 *  create() re-reads the config file on every call, so this accessor
 *  constructs it directly from OUR resolved config (hence the ctor cast
 *  in getZai). The shape mirrors the SDK's own .d.ts: create methods
 *  return Promise<any> — call sites keep their existing handling. */
declare class ZaiSdkShape {
  chat: {
    completions: {
      create: (body: any) => Promise<any>
      createVision: (body: any) => Promise<any>
    }
  }
  audio: {
    tts: { create: (body: any) => Promise<Response> }
    asr: { create: (body: any) => Promise<any> }
  }
  images: { generations: { create: (body: any) => Promise<any>; edit: (body: any) => Promise<any> }; search: { create: (body: any) => Promise<any> } }
  video: { generations: { create: (body: any) => Promise<any> } }
  async: { result: { query: (taskId: string) => Promise<any> } }
  functions: { invoke: (name: any, args: any) => Promise<any> }
}
export type ZaiInstance = ZaiSdkShape

interface ZaiConfig {
  baseUrl: string
  apiKey: string
  chatId?: string
  userId?: string
  token?: string
}

const g = globalThis as unknown as {
  __socZaiInstance?: ZaiInstance
  __socZaiConfigError?: unknown
}

/** Try env vars first, then the SDK's file conventions.
 *  Returns null when neither yields a usable configuration. */
async function loadZaiConfig(): Promise<ZaiConfig | null> {
  // 1. environment variables (ZAI_API_KEY + ZAI_BASE_URL)
  const envKey = process.env.ZAI_API_KEY?.trim()
  const envUrl = process.env.ZAI_BASE_URL?.trim()
  if (envKey && envUrl) {
    return {
      baseUrl: envUrl,
      apiKey: envKey,
      chatId: process.env.ZAI_CHAT_ID?.trim() || undefined,
      userId: process.env.ZAI_USER_ID?.trim() || undefined,
      token: process.env.ZAI_TOKEN?.trim() || undefined,
    }
  }
  // 2. the SDK's own file convention (project root → home → /etc).
  //    Tests override the candidate list so a host-level /etc config
  //    never leaks into "no configuration" assertions.
  const candidates = configPathsOverride ?? [
    path.join(process.cwd(), '.z-ai-config'),
    path.join(os.homedir(), '.z-ai-config'),
    '/etc/.z-ai-config',
  ]
  for (const filePath of candidates) {
    try {
      const cfg = JSON.parse(await fs.readFile(filePath, 'utf-8')) as Partial<ZaiConfig>
      if (cfg.baseUrl && cfg.apiKey) {
        return {
          baseUrl: cfg.baseUrl,
          apiKey: cfg.apiKey,
          chatId: cfg.chatId || undefined,
          userId: cfg.userId || undefined,
          token: cfg.token || undefined,
        }
      }
    } catch {
      // missing or invalid — try the next location
    }
  }
  return null
}

/**
 * Get the shared ZAI instance (created once per process).
 * Throws ZaiNotConfiguredError when no configuration exists —
 * callers should catch it and surface the setup guidance.
 */
export async function getZai(): Promise<ZaiInstance> {
  // a previous success is reused forever (config is boot-time state)
  if (g.__socZaiInstance) return g.__socZaiInstance
  // a previously-raised NOT-CONFIGURED error is NOT cached: the user
  // may drop a config file in while the dev server is running
  const cfg = await loadZaiConfig()
  if (!cfg) throw new ZaiNotConfiguredError()
  const ZAI = (await import('z-ai-web-dev-sdk')).default
  // construct directly with OUR resolved config so env-var-only setups
  // work (the SDK's create() only ever reads the file paths, and its
  // constructor is typed private — hence the ctor cast)
  const Ctor = ZAI as unknown as new (cfg: ZaiConfig) => ZaiInstance
  const zai: ZaiInstance = new Ctor(cfg)
  g.__socZaiInstance = zai
  return zai
}

/** Non-throwing probe — lets routes answer "not configured"
 *  distinctly from other failures. */
export async function isZaiConfigured(): Promise<boolean> {
  if (g.__socZaiInstance) return true
  try {
    await getZai()
    return true
  } catch (e) {
    if (e instanceof ZaiNotConfiguredError) return false
    throw e
  }
}

/** Tests: override the config-file candidate paths (hermetic —
 *  keeps a host-level /etc/.z-ai-config out of the assertions).
 *  `null` restores the production list. */
export function setZaiConfigPathsForTest(paths: string[] | null): void {
  configPathsOverride = paths
  // the cached instance belongs to the previous path set
  g.__socZaiInstance = undefined
}

let configPathsOverride: string[] | null = null

/** Tests: wipe the cached instance + error so each test starts clean. */
export function resetZaiForTest(): void {
  g.__socZaiInstance = undefined
  g.__socZaiConfigError = undefined
}
