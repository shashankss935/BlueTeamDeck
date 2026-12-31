// ============================================================
// v64-E — SEARCH BACKEND ADAPTER (OpenSearch path).
// The triage queue and terminal search currently filter the
// in-process store. This adapter adds an OPTIONAL OpenSearch
// backend for the platform's alert index, selected by env:
//
//   SOC_SEARCH_BACKEND=opensearch       (default: memory)
//   SOC_OPENSEARCH_URL=http://opensearch:9200
//   SOC_OPENSEARCH_INDEX=soc-alerts
//
// Graceful degradation is the contract: if the backend is
// opensearch but unreachable/erroring, search FALLS BACK to the
// in-process filter and reports degraded:true — search never
// fails because the index is down; a headless OpenSearch in compose
// is an optional service, never a hard dependency.
//
// The wire shape (SearchHit) is the PUBLIC alert projection only —
// the same no-leak discipline as the socket feed (grading keys
// never enter the index).
// ============================================================

export interface SearchHit {
  id: string
  title: string
  severity: string
  source: string
  eventKind?: string
  createdAt: string
}

export interface SearchQuery {
  text: string
  severity?: string
  limit: number
}

export interface SearchResponse {
  backend: 'memory' | 'opensearch'
  degraded: boolean // true = opensearch configured but fell back
  total: number
  hits: SearchHit[]
  error?: string
}

/** In-process filter over the CURRENT public alert list (the caller
 *  supplies the projection — this module never touches the store). */
export function memorySearch(alerts: SearchHit[], q: SearchQuery): SearchResponse {
  const t = q.text.trim().toLowerCase()
  let rows = alerts
  if (t) rows = rows.filter((a) => `${a.title} ${a.source} ${a.severity}`.toLowerCase().includes(t))
  if (q.severity) rows = rows.filter((a) => a.severity === q.severity)
  const limited = rows.slice(0, q.limit)
  return { backend: 'memory', degraded: false, total: rows.length, hits: limited }
}

/** OpenSearch query DSL for the alert index (multi_match on the public
 *  fields + optional severity term). Pure — building the body is
 *  testable without a server. */
export function opensearchBody(q: SearchQuery): Record<string, unknown> {
  const must: Array<Record<string, unknown>> = []
  if (q.text.trim()) {
    must.push({
      multi_match: {
        query: q.text.trim(),
        fields: ['title^2', 'source', 'severity'],
        fuzziness: 'AUTO',
      },
    })
  }
  if (q.severity) must.push({ term: { severity: q.severity } })
  return {
    size: Math.min(q.limit, 200),
    _source: ['id', 'title', 'severity', 'source', 'eventKind', 'createdAt'],
    query: { bool: { must: must.length ? must : [{ match_all: {} }] } },
  }
}

export interface OpenSearchClient {
  search(index: string, body: Record<string, unknown>): Promise<{ hits: { hits: Array<{ _source: SearchHit }> }; hits_total?: number }>
}

/** Run a search through the configured backend with fallback. Pure
 *  DI: the fetch transport is injected, so tests stub it. */
export async function searchAlerts(
  q: SearchQuery,
  alerts: SearchHit[],
  opts: {
    backend: 'memory' | 'opensearch'
    url?: string
    index?: string
    fetchImpl?: typeof fetch
    timeoutMs?: number
  },
): Promise<SearchResponse> {
  if (opts.backend !== 'opensearch' || !opts.url) {
    return memorySearch(alerts, q)
  }
  const f = opts.fetchImpl ?? fetch
  const timeoutMs = opts.timeoutMs ?? 2500
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await f(`${opts.url.replace(/\/$/, '')}/${opts.index ?? 'soc-alerts'}/_search`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(opensearchBody(q)),
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(`opensearch ${res.status}`)
    const json = (await res.json()) as {
      hits: {
        total?: number | { value?: number }
        hits: Array<{ _source: SearchHit }>
      }
    }
    const hits = json.hits.hits.map((h) => h._source)
    const rawTotal = typeof json.hits.total === 'number' ? json.hits.total : json.hits.total?.value
    const total = typeof rawTotal === 'number' && Number.isFinite(rawTotal) ? rawTotal : hits.length
    return { backend: 'opensearch', degraded: false, total, hits: hits.slice(0, q.limit) }
  } catch (e) {
    // graceful degradation: the index is an accelerator, not a dependency
    const fb = memorySearch(alerts, q)
    return { ...fb, degraded: true, error: e instanceof Error ? e.message : 'opensearch unreachable' }
  } finally {
    clearTimeout(t)
  }
}

/** The engine ingest side: which public alert fields get indexed.
 *  Grading keys are NEVER included (the index is as public as the feed). */
export function indexDocument(publicAlert: SearchHit): Record<string, unknown> {
  return { ...publicAlert }
}

// ---------------- Postgres storage path (probe + docs) ----------------

/** Compose the Postgres DATABASE_URL for the stack. Pure. */
export function postgresUrl(opts: { user?: string; password?: string; host?: string; port?: number; db?: string }): string {
  const user = opts.user ?? 'soc'
  const password = opts.password ?? 'soc'
  const host = opts.host ?? 'db'
  const port = opts.port ?? 5432
  const db = opts.db ?? 'soc'
  return `postgresql://${user}:${password}@${host}:${port}/${db}`
}

/** Which storage backend a DATABASE_URL implies. */
export function storageBackend(databaseUrl: string | undefined): 'sqlite' | 'postgres' {
  return databaseUrl?.startsWith('postgresql://') || databaseUrl?.startsWith('postgres://') ? 'postgres' : 'sqlite'
}
