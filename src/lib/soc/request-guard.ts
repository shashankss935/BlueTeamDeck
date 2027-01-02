// ============================================================
// v199 U2 — the platform-wide request guard.
// v223 (AUTH WALL) — the guard is now also the DEFAULT-PATH session
// wall. auth: 'user' is the default: a valid session is required,
// so a new route cannot forget the wall. Public routes pass
// auth: 'public' explicitly. Admin-grade routes pass auth: 'admin'
// (valid session AND role ADMIN). State-changing requests carrying a
// session cookie get a same-origin Origin check (CSRF defence that
// covers admin actions too).
//
//   guard(req, opts) → { ok, response?, actor? }
//     1. LIMIT  — per-IP sliding-window throttle on the shared
//                 rate-limit.ts core (generous defaults: a human
//                 learner never trips them; abuse-shaping only).
//     2. AUTH   — resolve the actor (session cookie → fresh User row).
//                 'user' (default): no session → 401 JSON.
//                 'admin': no session → 401; learner session → 403.
//                 'public': anonymous allowed (health, auth entry,
//                 OAuth callbacks, the machine ingest path).
//     3. CSRF   — POST/PUT/PATCH with a session cookie: Origin (or
//                 Referer) host must match the request host.
//     4. BODY   — size-capped JSON parse (default 64 KiB) with a
//                 clear 413 instead of a hanging req.json().
//     5. FIELDS — declarative field specs: string/number/boolean/
//                 string-array + max lengths. Unknown fields are
//                 tolerated (the routes' own switch validation
//                 remains the authority on action types).
// ============================================================
import { throttleOk } from './shared/rate-limit'
import { userForRequest, type Actor } from './auth'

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
  /** v223: auth posture. DEFAULT 'user' — the wall is the default
   *  path; public routes must opt out explicitly. */
  auth?: 'user' | 'public' | 'admin'
}

export interface GuardResult {
  ok: boolean
  /** set when !ok — send this response */
  response: Response | null
  /** parsed body when ok and the request was JSON */
  body: Record<string, unknown> | null
  /** v223: the resolved actor when ok (null on 'public' routes or
   *  anonymous requests the posture allows). */
  actor: Actor | null
}

/**
 * v256 (GUEST ALLOWLIST): guard-route → module id for the routes that
 * belong to ONE limitable module. Routes NOT listed here are
 * cross-module infrastructure (auth, state, search, AI/voice, profile,
 * the live-floor streams) — every signed-in session needs them, so a
 * module-limited guest keeps them. The default guest link has NO
 * allowlist at all (full learner-level access to every module); this
 * map only bites when an admin explicitly limited one link.
 */
export const GUEST_MODULE_OF_ROUTE: Record<string, string> = {
  // Academy — lessons, quizzes, exams, attempts, certificate data
  exam: 'academy', 'exam-post': 'academy', 'exam-attempt': 'academy',
  quiz: 'academy', 'quiz-post': 'academy', 'lessons-index': 'academy',
  taskroom: 'academy', certificate: 'academy', certificates: 'academy', 'academy-labs': 'academy',
  // Training Lab — scenarios, drills, module labs
  training: 'training', 'training-post': 'training', 'lab-run': 'training',
  // Interview Room
  interview: 'interview', 'interview-post': 'interview',
  'interview-transcribe': 'interview', 'interview-voice': 'interview',
  // Threat Hunt
  hunt: 'hunt',
  // 50x Part 2: normalized-event SIEM surface (terminal/hunt read-only)
  events: 'terminal',
  // 50x Part 3: enforced workflow (triage/incidents)
  workflow: 'triage',
  // Cold Cases
  coldcase: 'coldcase',
  // Mail & Malware
  mail: 'mail',
  // Sigma
  sigma: 'sigma',
  // Network Monitor
  net: 'network',
  // Threat Intel watchlists + lookup
  'intel-keys': 'intel', 'intel-keys-post': 'intel', 'intel-keys-put': 'intel', 'intel-lookup': 'intel',
  // Vulnerabilities export
  'vuln-export': 'vulns', 'vuln-id': 'vulns', catalogue: 'frameworks', insights: 'career', leaderboard: 'career',
  // After-Action Report
  aar: 'aar',
  // triage workbench investigation sessions
  investigation: 'triage',
  'learner-session': 'triage',
  alert: 'triage',
  'mail-id': 'mail',
  'voice-check': 'interview',
  'world-watch': 'intel',
  daily: 'training',
  'vm-tick': 'vulns',
}

/** action-type → module for the shared /api/soc/action route (the
 * floor's mutation surface spans several modules). */
export function guestActionModule(action: string): string {
  if (action.startsWith('incident') || action === 'campaign-incident' || action === 'contain') return 'incidents'
  if (action.startsWith('playbook')) return 'playbooks'
  if (action.startsWith('vm-')) return 'vulns'
  if (action === 'mail-gw') return 'mail'
  if (action === 'set-goal-track') return 'career'
  if (action === 'lesson-complete' || action === 'module-lab' || action === 'check-item') return 'training'
  // classify / investigate / note / escalate / resolve / shift /
  // queue / guided-mode / pins / peer work — the alert floor
  return 'triage'
}

/** True when the guest actor may use this module: no allowlist at
 * all, or the module is named on it. Non-guests are never restricted. */
export function guestModuleAllowed(actor: Actor | null, moduleId: string): boolean {
  if (!actor?.isGuest) return true
  const allowed = actor.guestAllowedModules
  if (!allowed || !allowed.length) return true // default: full access
  return allowed.includes(moduleId)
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

/** v223 CSRF defence: for cookie-authenticated state-changing requests
 * the Origin (fallback Referer) host must match the request's own host.
 * Non-browser callers (no session cookie) are not blocked; the machine
 * ingest path uses its own token, not cookies. */
function originOk(req: Request, hasSessionCookie: boolean): boolean {
  const method = req.method.toUpperCase()
  if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH' && method !== 'DELETE') return true
  if (!hasSessionCookie) return true
  const origin = req.headers.get('origin')
  const referer = req.headers.get('referer')
  const source = origin ?? referer
  if (!source) return true // same-origin browser fetches always send Origin on POST
  let sourceHost: string | null = null
  try { sourceHost = new URL(source).host } catch { return false }
  // real HTTP always carries Host (x-forwarded-host on proxies); a
  // hand-constructed Request may not, so fall back to the URL's host.
  const headerHost = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  const urlHost = (() => { try { return new URL(req.url).host } catch { return null } })()
  const host = headerHost ?? urlHost
  if (!host || !sourceHost) return false
  return sourceHost.toLowerCase() === host.toLowerCase()
}

/** The platform-wide guard. Order: throttle → auth → csrf → body → fields. */
export async function guard(req: Request, opts: GuardOptions = {}): Promise<GuardResult> {
  const route = opts.route ?? 'route'
  const limit = opts.limit ?? 30
  const windowMs = opts.windowMs ?? 60_000
  const maxBodyBytes = opts.maxBodyBytes ?? 65_536
  const auth = opts.auth ?? 'user'

  const ip = clientIpFromHeaders(req.headers)
  // For strict admin routes, apply a generous outer abuse cap first, then apply
  // the route's tight throttle AFTER auth succeeds so anonymous probes cannot
  // exhaust an admin's diagnostic quota (e.g. ai-fleet 3/min).
  const preLimit = auth === 'admin' ? Math.max(limit, 30) : limit
  if (!throttleOk(auth === 'admin' ? `${route}:pre` : route, ip, preLimit, windowMs)) {
    return {
      ok: false,
      response: Response.json(
        { ok: false, error: `rate limit: max ${preLimit} ${route} requests per ${Math.round(windowMs / 1000)}s per client` },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(windowMs / 1000)) } },
      ),
      body: null,
      actor: null,
    }
  }

  const method = req.method.toUpperCase()
  if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
    // size cap FIRST (header-only, no body read): an oversized body is
    // DoS-shaped, not access-shaped — answering 413 before any DB work
    // is both cheaper and honest for anonymous callers too.
    const lengthHeader = req.headers.get('content-length')
    if (lengthHeader && Number(lengthHeader) > maxBodyBytes) {
      return { ok: false, response: respond(413, `body too large (max ${maxBodyBytes} bytes)`), body: null, actor: null }
    }
  }

  // ---- v223: the session wall (default 'user') ----
  const actor = await userForRequest(req)
  if (auth === 'user' && !actor) {
    return { ok: false, response: respond(401, 'sign in required'), body: null, actor: null }
  }
  if (auth === 'admin') {
    if (!actor) return { ok: false, response: respond(401, 'sign in required'), body: null, actor: null }
    if (actor.role !== 'ADMIN') return { ok: false, response: respond(403, 'admin only'), body: null, actor: null }
    if (!throttleOk(route, ip, limit, windowMs)) {
      return {
        ok: false,
        response: Response.json(
          { ok: false, error: `rate limit: max ${limit} ${route} requests per ${Math.round(windowMs / 1000)}s per client` },
          { status: 429, headers: { 'Retry-After': String(Math.ceil(windowMs / 1000)) } },
        ),
        body: null,
        actor: null,
      }
    }
  }

  // ---- v256: guest module allowlist (only when the admin limited
  // this specific link — the default guest checks ALL modules) ----
  const limitTo = GUEST_MODULE_OF_ROUTE[route]
  if (limitTo && actor?.isGuest && !guestModuleAllowed(actor, limitTo)) {
    return {
      ok: false,
      response: respond(403, `this guest link is limited to: ${actor.guestAllowedModules!.join(', ')} — ask the admin who shared it to widen the limit`),
      body: null,
      actor: null,
    }
  }

  const cookieHeader = req.headers.get('cookie') ?? ''
  const hasSessionCookie = cookieHeader.includes('btd_session=')
  if (!originOk(req, hasSessionCookie)) {
    return { ok: false, response: respond(403, 'cross-origin request rejected'), body: null, actor: null }
  }

  if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH') {
    return { ok: true, response: null, body: null, actor }
  }

  const lengthHeader = req.headers.get('content-length')
  if (lengthHeader && Number(lengthHeader) > maxBodyBytes) {
    return { ok: false, response: respond(413, `body too large (max ${maxBodyBytes} bytes)`), body: null, actor }
  }

  const raw = await req.text().catch(() => null)
  if (raw === null) {
    return { ok: false, response: respond(400, 'unreadable body'), body: null, actor }
  }
  if (raw.length === 0) {
    return { ok: true, response: null, body: {}, actor }
  }
  if (Buffer.byteLength(raw, 'utf8') > maxBodyBytes) {
    return { ok: false, response: respond(413, `body too large (max ${maxBodyBytes} bytes)`), body: null, actor }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, response: respond(400, 'invalid JSON body'), body: null, actor }
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, response: respond(400, 'body must be a JSON object'), body: null, actor }
  }
  const body = parsed as Record<string, unknown>

  if (opts.fields) {
    for (const [name, spec] of Object.entries(opts.fields)) {
      const err = fieldError(name, spec, body[name])
      if (err) return { ok: false, response: respond(400, err), body: null, actor }
    }
  }
  return { ok: true, response: null, body, actor }
}
