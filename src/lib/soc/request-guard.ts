// ============================================================
// v199 U2 — the platform-wide request guard.
//
// FEATURE_STATUS row 62: "Rate limiting / input validation
// framework — Absent (ad-hoc per-route checks only)". This module
// is the shared framework the row asked for:
//
//   guard(req, opts) → { ok, response? }
//     1. BODY   — size-capped JSON parse (default 64 KiB) with a
//                 clear 413 instead of a hanging req.json().
//     2. FIELDS — declarative field specs: string/number/boolean/
//                 string-array + max lengths. Unknown fields are
//                 tolerated (the routes' own switch validation
//                 remains the authority on action types).
//     3. LIMIT  — per-IP sliding-window throttle on the shared
//                 rate-limit.ts core (generous defaults: a human
//                 learner never trips them; abuse-shaping only).
//
// Deliberately dependency-free (the project's zod was removed in
// the v49 dependency diet — this is hand-rolled on purpose).
// Per-process state, restarts clean, same philosophy as
// rate-limit.ts.
// ============================================================
import { throttleOk } from './shared/rate-limit'

export interface FieldSpec {
  kind: 'string' | 'number' | 'boolean' | 'string[]'
  /** max string length (or per-item length for string[]) */
  max?: number
  /** for number fields */
  min?: number
  maxNum?: number
  optional?: boolean
}

export interface GuardOptions {
  /** route name for the throttle key — defaults to 'route' */
  route?: string
  /** requests per window per IP (default 30) */
  limit?: number
  /** window in ms (default 60_000) */
  windowMs?: number
  /** max JSON body bytes (default 64 KiB) */
  maxBodyBytes?: number
  /** declared fields; anything else passes through untouched */
  fields?: Record<string, FieldSpec>
}

export interface GuardResult {
  ok: boolean
  /** set when !ok — send this response */
  response: Response | null
  /** parsed body when ok and the request was JSON */
  body: Record<string, unknown> | null
}

const respond = (status: number, error: string, extra?: Record<string, unknown>) =>
  Response.json({ ok: false, error, ...extra }, { status })

export function clientIpFromHeaders(headers: Headers): string {
  const xf = headers.get('x-forwarded-for')
  if (xf) return xf.split(',')[0]!.trim()
  const real = headers.get('x-real-ip')
  return real?.trim() || 'local'
}

/** Validate one field against its spec. Returns an error string or null. */
export function fieldError(name: string, spec: FieldSpec, value: unknown): string | null {
  if (value === undefined || value === null) {
    return spec.optional ? null : `${name} is required`
  }
  switch (spec.kind) {
    case 'string': {
      if (typeof value !== 'string') return `${name} must be a string`
      const max = spec.max ?? 2_000
      if (value.length > max) return `${name} too long (max ${max})`
      return null
    }
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return `${name} must be a number`
      if (spec.min !== undefined && value < spec.min) return `${name} below min ${spec.min}`
      if (spec.maxNum !== undefined && value > spec.maxNum) return `${name} above max ${spec.maxNum}`
      return null
    }
    case 'boolean': {
      if (typeof value !== 'boolean') return `${name} must be a boolean`
      return null
    }
    case 'string[]': {
      if (!Array.isArray(value)) return `${name} must be an array`
      const max = spec.max ?? 100
      for (const item of value) {
        if (typeof item !== 'string') return `${name} items must be strings`
        if (item.length > max) return `${name} item too long (max ${max})`
      }
      if (value.length > 200) return `${name} too many items (max 200)`
      return null
    }
  }
}

/** The platform-wide guard. Order: throttle → body → fields. */
export async function guard(req: Request, opts: GuardOptions = {}): Promise<GuardResult> {
  const route = opts.route ?? 'route'
  const limit = opts.limit ?? 30
  const windowMs = opts.windowMs ?? 60_000
  const maxBodyBytes = opts.maxBodyBytes ?? 65_536

  const ip = clientIpFromHeaders(req.headers)
  if (!throttleOk(route, ip, limit, windowMs)) {
    return {
      ok: false,
      response: Response.json(
        { ok: false, error: `rate limit: max ${limit} ${route} requests per ${Math.round(windowMs / 1000)}s per client` },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(windowMs / 1000)) } },
      ),
      body: null,
    }
  }

  const method = req.method.toUpperCase()
  if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH') {
    return { ok: true, response: null, body: null }
  }

  const lengthHeader = req.headers.get('content-length')
  if (lengthHeader && Number(lengthHeader) > maxBodyBytes) {
    return { ok: false, response: respond(413, `body too large (max ${maxBodyBytes} bytes)`), body: null }
  }

  const raw = await req.text().catch(() => null)
  if (raw === null) {
    return { ok: false, response: respond(400, 'unreadable body'), body: null }
  }
  if (raw.length === 0) {
    return { ok: true, response: null, body: {} }
  }
  if (Buffer.byteLength(raw, 'utf8') > maxBodyBytes) {
    return { ok: false, response: respond(413, `body too large (max ${maxBodyBytes} bytes)`), body: null }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, response: respond(400, 'invalid JSON body'), body: null }
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, response: respond(400, 'body must be a JSON object'), body: null }
  }
  const body = parsed as Record<string, unknown>

  if (opts.fields) {
    for (const [name, spec] of Object.entries(opts.fields)) {
      const err = fieldError(name, spec, body[name])
      if (err) return { ok: false, response: respond(400, err), body: null }
    }
  }
  return { ok: true, response: null, body }
}
