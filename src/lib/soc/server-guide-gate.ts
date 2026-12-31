// ============================================================
// AUDIT 2026-12-31 (MUST 4) — the SERVER-SIDE GUIDE GATE.
//
// The audit finding: Guide OFF was client-asserted and fail-open. The
// guide mode travelled in a header the client controls, a missing or
// unknown value resolved to `guided`, and `postVerdict` (or
// `kind: 'debrief'`) was a client flag that switched the gate off —
// so a certification learner (or any client) could omit the header,
// or assert "post-verdict", and receive hints, reveal material and AI
// coaching before submitting a verdict.
//
// THE CONTRACT ENFORCED HERE (fail-closed):
//   • An explicit OFF signal (off / guide-off / global-off / disabled /
//     none / solo / certification / cert / exam / review) is honoured —
//     never downgraded, never ignored.
//   • A signed-in learner with an OPEN CERTIFICATION attempt is in
//     Solo-by-law: the server derives this from the ExamAttempt rows,
//     so no client state can weaken it (the audit's "voice/AI not
//     disabled in cert" item).
//   • postVerdict is a SERVER fact, never a client flag: it is true
//     only when the alert row actually carries a classification
//     (the verdict was submitted). A client asserting postVerdict
//     without a classified alert gets the pre-verdict rules.
//   • A missing/unknown mode keeps the normal learner default
//     (guided) — that is a learner lane, not a security claim; the
//     two rules above are what make OFF real.
// ============================================================

import { guideSignal } from '@/lib/soc/shared/guide-modes'
import type { Actor } from '@/lib/soc/auth'
import { examAttemptsFor } from '@/lib/soc/academy-user'

export interface ServerGuideGateInput {
  /** raw wire value from x-btd-guide-mode / ?guideMode / payload */
  clientMode?: string | null
  actor?: Actor | null
  /** alert-scoped surfaces: enables the server postVerdict check */
  alertId?: string | null
  /** server-side alert lookup — injected so tests can stub the store */
  alertClassified?: (alertId: string) => Promise<boolean>
}

export interface ServerGuideGateVerdict {
  /** true = zero hints / reveal / AI coaching before the verdict */
  off: boolean
  /** server-verified: the alert carries a submitted classification */
  postVerdict: boolean
  /** the normalized wire mode (learn | guided | off) */
  mode: 'learn' | 'guided' | 'off'
  reason: 'guide-off' | 'certification' | 'learner-default'
}

/** Normalise the wire signal for SERVER decisions: explicit OFF-ish
 *  values collapse to 'off'; learn/guided pass through; anything else
 *  (missing, unknown) is the learner default 'guided'. */
export function resolveWireGuideMode(raw: string | null | undefined): 'learn' | 'guided' | 'off' {
  const signal = guideSignal(raw ?? undefined)
  if (!signal) return 'guided'
  if (signal === 'learn' || signal === 'guided') return signal
  return 'off' // solo / review / off / certification — zero pre-verdict help
}

/**
 * The one gate every AI / guide surface calls. Returns the enforceable
 * verdict; callers MUST treat `off` as "no hints, no reveal, no AI
 * coaching before the verdict" and MUST NOT accept a client postVerdict.
 */
export async function serverGuideGate(i: ServerGuideGateInput): Promise<ServerGuideGateVerdict> {
  const wire = resolveWireGuideMode(i.clientMode)

  // Rule 1 — the server-verified postVerdict fact (alert row carries a
  // classification). Client flags are never consulted.
  let postVerdict = false
  if (i.alertId) {
    if (i.alertClassified) postVerdict = await i.alertClassified(i.alertId).catch(() => false)
  }

  // Rule 2 — an open certification attempt forces Solo, regardless of
  // what the client sends.
  if (i.actor) {
    const open = (await examAttemptsFor(i.actor).catch(() => [])).find((r) => r.mode === 'cert' && r.status === 'open')
    if (open) return { off: !postVerdict, postVerdict, mode: 'off', reason: 'certification' }
  }

  // Rule 3 — an explicit OFF signal is honoured exactly.
  if (wire === 'off') return { off: !postVerdict, postVerdict, mode: 'off', reason: 'guide-off' }

  return { off: false, postVerdict, mode: wire, reason: 'learner-default' }
}

/** 403 body for gated surfaces (uniform shape across routes). */
export function guideOffResponse(surface: string) {
  return {
    ok: false,
    code: 'guide-off',
    error: `Guide is OFF (${surface}): zero hints, suggested actions, or AI coaching before you submit your verdict.`,
  }
}
