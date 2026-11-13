// ============================================================
// v60 P1.2 — ingest authentication, extracted for unit testing.
//
// The engine → platform push is the one write path from outside the
// app. SOC_INGEST_TOKEN is now MANDATORY in production: when it is
// unset, only SOC_ALLOW_INSECURE_DEV=1 keeps local dev open, and the
// caller is expected to log a loud warning.
// ============================================================
import { timingSafeEqual } from 'crypto'

export interface IngestAuthResult {
  ok: boolean
  /** 'no-token-configured' | 'missing-header' | 'bad-token' | null (ok) */
  reason: string | null
  insecureDev: boolean
}

export function ingestAuthOk(req: { headers: { get(name: string): string | null } }): IngestAuthResult {
  const want = process.env.SOC_INGEST_TOKEN
  const insecure = process.env.SOC_ALLOW_INSECURE_DEV === '1'
  if (!want) {
    return insecure
      ? { ok: true, reason: null, insecureDev: true }
      : { ok: false, reason: 'no-token-configured', insecureDev: false }
  }
  const got = req.headers.get('x-soc-ingest-token') ?? ''
  const a = Buffer.from(got)
  const b = Buffer.from(want)
  if (a.length !== b.length) return { ok: false, reason: 'bad-token', insecureDev: false }
  if (!timingSafeEqual(a, b)) return { ok: false, reason: 'bad-token', insecureDev: false }
  return { ok: true, reason: null, insecureDev: false }
}
