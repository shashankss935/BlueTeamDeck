import { NextResponse } from 'next/server'
// v255 AI fleet check — GET /api/soc/admin/ai-fleet
//
// The "is my model fleet actually working?" surface, one level deeper
// than voice-check: admin-gated, it sends ONE tiny chat probe (max 8
// tokens) per model in the resolved chains and reports per-model
// latency + ok/fail honestly. Also merges the in-process usage
// counters (which models actually SERVED since boot) and the ZAI
// ladder stats, so the admin sees configured-vs-working in one
// place. Cost-bounded: at most one probe per rung id (3 chat + 1
// vision + voice heads), hard route throttle 3/min per IP.
import { guard } from '@/lib/soc/request-guard'
import {
  nvidiaStatus, getNvidiaUsageCounters, nvidiaNetworkErrorMessage, nvidiaProviderAction,
} from '@/lib/soc/nvidia'
import {
  NVIDIA_FLEET_PROBE_IDS, nvidiaChainStatus, partnerProvidersStatus,
} from '@/lib/soc/nvidia-models'
import { aiProviderStatus } from '@/lib/soc/ai'

export const dynamic = 'force-dynamic'

const PROBE_PROMPT = 'Reply OK'
const PROBE_MAX_TOKENS = 32
const PROBE_TIMEOUT_MS = 15_000

export async function GET(req: Request) {
  const g = await guard(req, { route: 'ai-fleet', auth: 'admin', limit: 3, windowMs: 60_000 })
  if (!g.ok) return g.response!

  const nv = nvidiaStatus()
  const chains = nvidiaChainStatus()
  const partners = partnerProvidersStatus()
  const usage = getNvidiaUsageCounters()
  const ladder = aiProviderStatus()

  const { resolveActiveNvidiaKey } = await import('@/lib/soc/nvidia-models')
  const activeKey = resolveActiveNvidiaKey()
  // Not configured → the honest report, zero upstream calls
  if (!nv.configured || !activeKey) {
    return NextResponse.json({
      ok: true,
      configured: false,
      reason: 'NVIDIA_API_KEY (or nvapi- partner key) not set — fleet probe skipped.',
      chains,
      partners,
      usage,
      ladder,
    })
  }

  // Live per-model probe: one small call per verified rung id, parallel, each with
  // its own timeout; failures are reported, never thrown.
  const probeIds = [...new Set(NVIDIA_FLEET_PROBE_IDS)]
  const results = await Promise.all(probeIds.map(async (id) => {
    const started = Date.now()
    try {
      const key = activeKey.key
      const base = process.env.NVIDIA_BASE_URL?.trim().replace(/\/+$/, '') || 'https://integrate.api.nvidia.com/v1'
      const ac = new AbortController()
      const timer = setTimeout(() => ac.abort(), PROBE_TIMEOUT_MS)
      try {
        const body: Record<string, unknown> = {
          model: id,
          messages: [{ role: 'user', content: PROBE_PROMPT }],
          max_tokens: PROBE_MAX_TOKENS,
        }
        if (/lightning|nano-omni|super-vl/i.test(id)) body.chat_template_kwargs = { enable_thinking: false }
        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
          body: JSON.stringify(body),
          signal: ac.signal,
        })
        const ms = Date.now() - started
        if (!res.ok) {
          return { id, ok: false, ms, status: res.status, note: `${res.status === 404 ? 'id not served by this key/gateway' : res.status === 403 ? 'no permission for this id' : `HTTP ${res.status}`}. ${nvidiaProviderAction(res.status === 429 ? 'quota' : 'upstream', res.status)}` }
        }
        const j = (await res.json().catch(() => null)) as { choices?: Array<{ message?: { content?: unknown; reasoning_content?: unknown } }> } | null
        const text = typeof j?.choices?.[0]?.message?.content === 'string' ? j.choices[0]!.message!.content : ''
        const reasoning = typeof j?.choices?.[0]?.message?.reasoning_content === 'string' ? j.choices[0]!.message!.reasoning_content : ''
        if (!text.trim() && !reasoning.trim()) return { id, ok: false, ms, status: res.status, note: 'empty reply' }
        return { id, ok: true, ms, status: res.status, note: text.trim() ? 'live' : 'live (reasoning-only at small max_tokens)' }
      } finally {
        clearTimeout(timer)
      }
    } catch (e) {
      return { id, ok: false, ms: Date.now() - started, status: 0, note: e instanceof Error && e.name === 'AbortError' ? `timeout > ${PROBE_TIMEOUT_MS}ms. ${nvidiaProviderAction('timeout')}` : `${nvidiaNetworkErrorMessage(e)} ${nvidiaProviderAction('network')}` }
    }
  }))

  return NextResponse.json({
    ok: true,
    configured: true,
    probedAt: new Date().toISOString(),
    chains,
    partners,
    probe: results,
    usage,
    ladder,
  })
}
