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

export const DEFAULT_ZAI_BASE_URL = 'https://api.z.ai/api/paas/v4'

export interface ZaiConfigGap {
  /** a key is present via ZAI_API_KEY or its GLM_API_KEY alias */
  keyPresent: boolean
  /** which env var supplies the key (name only, never the value) */
  keySource: 'ZAI_API_KEY' | 'GLM_API_KEY' | null
  /** a base URL is present via env, or the official default applies */
  baseUrlPresent: boolean
  baseUrlSource: 'ZAI_BASE_URL' | 'GLM_BASE_URL' | 'default' | null
  baseUrl: string
  /** exact env names still missing (empty when env-configured) */
  missing: string[]
  /** one-line, deployment-aware explanation of the gap */
  message: string
}

/**
 * Describe exactly which half of the ZAI config is missing, by NAME
 * only. Production failure this fixes: GLM_API_KEY was present but
 * ZAI_BASE_URL was not, and the old message told the owner to create
 * a local `.z-ai-config` file and "restart" — meaningless on Vercel.
 * No default base URL is invented: a GLM_API_KEY may be an NVIDIA
 * pooled key, and pointing it at a guessed z.ai endpoint would turn
 * a clear config gap into an opaque auth failure.
 */
export function resolveZaiBaseUrl(): { url: string; source: 'ZAI_BASE_URL' | 'GLM_BASE_URL' | 'default' } {
  if (process.env.ZAI_BASE_URL?.trim()) return { url: process.env.ZAI_BASE_URL.trim().replace(/\/$/, ''), source: 'ZAI_BASE_URL' }
  if (process.env.GLM_BASE_URL?.trim()) return { url: process.env.GLM_BASE_URL.trim().replace(/\/$/, ''), source: 'GLM_BASE_URL' }
  return { url: DEFAULT_ZAI_BASE_URL, source: 'default' }
}

export function describeZaiConfigGap(): ZaiConfigGap {
  const keySource = resolveGlmKeySource()
  const base = resolveZaiBaseUrl()
  const missing: string[] = []
  if (!keySource) missing.push('ZAI_API_KEY (or GLM_API_KEY)')
  const message = keySource
    ? `ZAI/GLM configured via ${keySource} + ${base.source === 'default' ? `official default base URL ${base.url}` : base.source}.`
    : 'ZAI/GLM key missing. Set GLM_API_KEY (or ZAI_API_KEY) in Vercel Production + Preview and redeploy; ZAI_BASE_URL is optional (official default applies).'
  return { keyPresent: Boolean(keySource), keySource, baseUrlPresent: true, baseUrlSource: base.source, baseUrl: base.url, missing, message }
}

export interface GlmWebSearchHit { title: string; url: string; host: string; date: string; snippet: string }

/** Coding Plan search lives on the remote MCP server; the REST
 *  /web_search endpoint is a separate pay-per-use product. A Coding
 *  Plan key sent to REST returns HTTP 429 code 1113 ("Insufficient
 *  balance or no resource package") even with search quota left —
 *  that was production's masked "returned no results". Search order:
 *  MCP (plan quota) → REST search-prime (API balance) → caller feeds. */
export const GLM_SEARCH_MCP_URL = 'https://api.z.ai/api/mcp/web_search_prime/mcp'

export class GlmWebSearchError extends Error {
  readonly fatal: boolean
  constructor(message: string, fatal = false) {
    super(message)
    this.name = 'GlmWebSearchError'
    this.fatal = fatal
  }
}

function normalizeSearchRows(rows: unknown, count: number): GlmWebSearchHit[] {
  if (!Array.isArray(rows)) return []
  return rows.map((raw) => {
    const x = (raw ?? {}) as Record<string, unknown>
    const url = String(x.link ?? x.url ?? '')
    let host = String(x.media ?? x.host_name ?? x.host ?? '')
    if (!host) { try { host = new URL(url).hostname.replace(/^www\./, '') } catch { host = 'web' } }
    return {
      title: String(x.title ?? x.name ?? '').slice(0, 220),
      url,
      host,
      date: String(x.publish_date ?? x.date ?? ''),
      snippet: String(x.content ?? x.snippet ?? x.summary ?? '').slice(0, 400),
    }
  }).filter((x) => x.url && x.title).slice(0, count)
}

/** Extract rows from REST JSON, MCP structuredContent, or MCP text
 *  content (JSON array/object, sometimes double-encoded). */
export function extractGlmSearchRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  if (!payload || typeof payload !== 'object') return []
  const o = payload as Record<string, unknown>
  if (Array.isArray(o.search_result)) return o.search_result
  if (Array.isArray(o.results)) return o.results
  if (o.structuredContent) return extractGlmSearchRows(o.structuredContent)
  if (o.result) return extractGlmSearchRows(o.result)
  if (Array.isArray(o.content)) {
    for (const part of o.content) {
      const text = (part as Record<string, unknown>)?.text
      if (typeof text !== 'string' || !text.trim()) continue
      try { const rows = extractGlmSearchRows(JSON.parse(text)); if (rows.length) return rows } catch { /* plain text */ }
    }
  }
  return []
}

function providerError(label: string, status: number, body: unknown): GlmWebSearchError {
  const err = (body as { error?: { code?: unknown; message?: unknown } })?.error
  const code = err?.code !== undefined ? ` code ${String(err.code)}` : ''
  const msg = typeof err?.message === 'string' ? `: ${err.message.slice(0, 160)}` : ''
  const fatal = status === 401 || status === 403 || String(err?.code) === '1113'
  return new GlmWebSearchError(`${label} HTTP ${status}${code}${msg}`, fatal)
}

async function readJsonOrText(r: Response): Promise<unknown> {
  const text = await r.text()
  if (!text.trim()) return null
  // Streamable HTTP may answer as SSE: take the last data: JSON frame.
  const frames = text.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).filter((l) => l && l !== '[DONE]')
  const candidate = frames.length ? frames[frames.length - 1] : text
  try { return JSON.parse(candidate) } catch { return { error: { message: candidate.slice(0, 160) } } }
}

type FetchFn = typeof fetch

async function glmMcpSearch(key: string, query: string, count: number, fetchFn: FetchFn): Promise<GlmWebSearchHit[]> {
  const url = process.env.ZAI_SEARCH_MCP_URL?.trim() || GLM_SEARCH_MCP_URL
  let sessionId = ''
  let rpcId = 0
  const call = async (method: string, params?: Record<string, unknown>, notification = false): Promise<unknown> => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000)
    try {
      const r = await fetchFn(url, {
        method: 'POST', signal: ctl.signal,
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          'MCP-Protocol-Version': '2025-03-26',
          ...(sessionId ? { 'Mcp-Session-Id': sessionId } : {}),
        },
        body: JSON.stringify({ jsonrpc: '2.0', ...(notification ? {} : { id: ++rpcId }), method, ...(params ? { params } : {}) }),
      })
      sessionId = r.headers.get('mcp-session-id') || sessionId
      const body = await readJsonOrText(r)
      if (!r.ok) throw providerError('GLM MCP search', r.status, body)
      const rpcErr = (body as { error?: { code?: unknown; message?: unknown } })?.error
      if (rpcErr) throw new GlmWebSearchError(`GLM MCP search error ${String(rpcErr.code ?? '')}: ${String(rpcErr.message ?? '').slice(0, 160)}`)
      return (body as { result?: unknown })?.result ?? body
    } finally { clearTimeout(t) }
  }
  await call('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'blueteamdeck-world-watch', version: '1.0.0' },
  })
  await call('notifications/initialized', undefined, true).catch(() => undefined)
  const listed = await call('tools/list') as { tools?: Array<{ name?: string }> }
  const toolName = listed?.tools?.map((t) => t.name).find((n) => n === 'webSearchPrime' || n === 'web_search_prime') ?? 'webSearchPrime'
  const result = await call('tools/call', {
    name: toolName,
    arguments: {
      search_query: query.slice(0, 180),
      location: 'us',
      content_size: 'medium',
      search_recency_filter: 'oneMonth',
    },
  }) as { isError?: boolean; content?: Array<{ text?: string }> }
  if (result?.isError) {
    const text = result.content?.map((c) => c.text ?? '').join(' ').slice(0, 200)
    throw new GlmWebSearchError(`GLM MCP search tool error${text ? `: ${text}` : ''}`)
  }
  return normalizeSearchRows(extractGlmSearchRows(result), count)
}

async function glmRestSearch(key: string, query: string, count: number, fetchFn: FetchFn): Promise<GlmWebSearchHit[]> {
  const base = resolveZaiBaseUrl().url
  const endpoint = base.endsWith('/web_search') ? base : `${base}/web_search`
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000)
  try {
    // Minimal documented body only: count/recency/domain are noted as
    // search_pro_jina-only in the official reference, so sending them
    // to search-prime can only hurt. Slice locally instead.
    const r = await fetchFn(endpoint, {
      method: 'POST', signal: ctl.signal,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Accept-Language': 'en-US,en' },
      body: JSON.stringify({ search_engine: 'search-prime', search_query: query }),
    })
    const body = await readJsonOrText(r)
    if (!r.ok) throw providerError('GLM REST web_search', r.status, body)
    return normalizeSearchRows(extractGlmSearchRows(body), count)
  } finally { clearTimeout(t) }
}

/** GLM web search across both entitlements: Coding Plan MCP first,
 *  REST search-prime second. Throws GlmWebSearchError naming both
 *  failures (status/code only, never the key) when neither answers;
 *  returns [] only when a provider answered with genuinely no hits. */
export async function glmWebSearch(query: string, count = 5, fetchFn: FetchFn = fetch): Promise<GlmWebSearchHit[]> {
  const key = process.env.ZAI_API_KEY?.trim() || process.env.GLM_API_KEY?.trim()
  if (!key) throw new ZaiNotConfiguredError()
  const n = Math.min(50, Math.max(1, count))
  const failures: string[] = []
  let answeredEmpty = false
  let fatal = false
  for (const attempt of [glmMcpSearch, glmRestSearch]) {
    try {
      const hits = await attempt(key, query, n, fetchFn)
      if (hits.length) return hits
      answeredEmpty = true
    } catch (e) {
      if (e instanceof GlmWebSearchError) { failures.push(e.message); fatal = fatal || e.fatal }
      else failures.push(e instanceof Error ? e.message.slice(0, 160) : 'unknown error')
    }
  }
  // Pure empty from both providers is a genuine no-results. Empty from
  // one plus an error from the other is NOT: MCP can answer [] silently
  // when quota/balance routing fails, so surface the real error.
  if (answeredEmpty && !failures.length) return []
  throw new GlmWebSearchError(failures.join(' · ') || 'GLM web search failed', fatal)
}

/** Thrown when neither env vars nor a config file provided
 *  credentials. Routes catch it and return setup guidance. The
 *  message names the exact missing piece (see describeZaiConfigGap). */
export class ZaiNotConfiguredError extends Error {
  readonly gap: ZaiConfigGap
  constructor(gap: ZaiConfigGap = describeZaiConfigGap()) {
    super(gap.message)
    this.name = 'ZaiNotConfiguredError'
    this.gap = gap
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

/** Return which env var name currently supplies the ZAI/GLM key (never the value). */
export function resolveGlmKeySource(): 'ZAI_API_KEY' | 'GLM_API_KEY' | null {
  if (process.env.ZAI_API_KEY?.trim()) return 'ZAI_API_KEY'
  if (process.env.GLM_API_KEY?.trim()) return 'GLM_API_KEY'
  return null
}

/** Try env vars first (ZAI_API_KEY, aliased by GLM_API_KEY), then file conventions.
 *  Returns null when neither yields a usable configuration. */
async function loadZaiConfig(): Promise<ZaiConfig | null> {
  // 1. environment variables (ZAI_API_KEY or alias GLM_API_KEY + ZAI_BASE_URL or alias GLM_BASE_URL)
  const envKey = process.env.ZAI_API_KEY?.trim() || process.env.GLM_API_KEY?.trim()
  const envUrl = resolveZaiBaseUrl().url
  if (envKey) {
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
  // v211.1: PER-CALL TIMEOUT. The SDK methods carry no AbortSignal and a
  // hung upstream call used to pin the serverless function until the
  // platform maxDuration kill (60 s) — the route could never reach its own
  // graceful-degradation path (offline mentors, browser-TTS fallback).
  // Every method call now races a timeout (default 45 s, a comfortable
  // margin under the 60 s platform cap; tune via ZAI_CALL_TIMEOUT_MS).
  // On timeout the promise REJECTS — the existing catch handlers in every
  // route fall back exactly like a failed call. The abandoned request dies
  // with the isolate.
  g.__socZaiInstance = withCallTimeout(zai) as ZaiInstance
  return g.__socZaiInstance
}

/** Race one SDK call against the timeout budget. */
function raceTimeout<T>(p: Promise<T>): Promise<T> {
  const ms = zaiCallTimeoutMs()
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`z-ai call timed out after ${Math.round(ms / 1000)}s`)), ms)
    p.then(
      (v) => { clearTimeout(t); resolve(v) },
      (e) => { clearTimeout(t); reject(e) },
    )
  })
}

function zaiCallTimeoutMs(): number {
  const raw = Number(process.env.ZAI_CALL_TIMEOUT_MS ?? 45_000)
  return Number.isFinite(raw) && raw >= 1_000 ? raw : 45_000
}

/** Deep-wrap every method of the SDK instance so each call is raced
 *  against the timeout. Property reads pass through untouched. */
function withCallTimeout(obj: unknown): unknown {
  return new Proxy(obj as object, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver)
      if (typeof v === 'function') {
        // preserve the SDK's own `this` binding, race the returned promise
        const fn = v as (...args: unknown[]) => unknown
        return (...args: unknown[]) => {
          const out = fn.apply(target, args)
          // async methods return promises; the (unlikely) sync ones pass through
          return out && typeof (out as Promise<unknown>).then === 'function' ? raceTimeout(out as Promise<unknown>) : out
        }
      }
      if (v && typeof v === 'object') return withCallTimeout(v)
      return v
    },
  })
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
