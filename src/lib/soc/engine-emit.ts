// ============================================================
// v63.2 — platform→engine emission client (Phase 3 closed loop).
// The investigation route, after a VERIFIED containment, forwards the
// effect to the running engine so it cancels pending chain steps.
// The platform authenticates to the engine with the same HMAC ticket
// machinery the browser uses (engine-ticket.ts) — an INSTRUCTOR-grade
// ticket minted server-side from SOC_INSTRUCTOR_TOKEN/SOC_ADMIN_TOKEN.
// Learners never hold those tokens; the engine also re-checks the role
// on its side (defense in depth — see containment:applied handler).
// ============================================================
import { issueEngineTicket } from '@/lib/soc/shared/engine-ticket'

const ENGINE_URL = process.env.SOC_ENGINE_URL || 'http://127.0.0.1:3004'

export interface ContainmentForwardResult {
  forwarded: boolean
  cancelled?: number
  adversaryAdapted?: boolean
  error?: string
}

/** Forward a VERIFIED containment to the engine's closed loop.
 *  Short-lived connection: connect, emit, await containment:result,
 *  disconnect. Returns forwarded:false (never throws) when the engine
 *  is unreachable or refuses — the lifecycle record in the DB stands. */
export async function forwardContainment(kind: 'isolate-host' | 'block-ip', target: string): Promise<ContainmentForwardResult> {
  const { io } = await import('socket.io-client')
  const secret = process.env.SOC_ENGINE_SECRET || 'insecure-dev-secret'
  // server-to-server: instructor authority (env-gated, never learner-held)
  const instructorToken = process.env.SOC_INSTRUCTOR_TOKEN || process.env.SOC_ADMIN_TOKEN
  const role = instructorToken ? 'instructor' : 'analyst'
  const ticket = issueEngineTicket(secret, role as never, { sid: `containment-forward-${Date.now()}` })

  return new Promise<ContainmentForwardResult>((resolve) => {
    const socket = io(ENGINE_URL, {
      path: '/',
      transports: ['polling'],
      timeout: 5000,
      auth: { ticket, sessionId: `containment-forward-${Date.now()}` },
    })
    const done = (r: ContainmentForwardResult) => {
      try { socket.close() } catch { /* already closed */ }
      resolve(r)
    }
    const timer = setTimeout(() => done({ forwarded: false, error: 'engine did not answer containment:result within 5s' }), 6000)
    socket.on('connect', () => {
      socket.emit('containment:applied', { kind, target })
    })
    socket.on('containment:result', (r: { cancelled?: number; adversaryAdapted?: boolean }) => {
      clearTimeout(timer)
      done({ forwarded: true, cancelled: r.cancelled, adversaryAdapted: r.adversaryAdapted })
    })
    socket.on('engine:error', (e: { message?: string }) => {
      clearTimeout(timer)
      done({ forwarded: false, error: e?.message ?? 'engine rejected containment:applied' })
    })
    socket.on('connect_error', (e: Error) => {
      clearTimeout(timer)
      done({ forwarded: false, error: `engine unreachable: ${e.message}` })
    })
  })
}
