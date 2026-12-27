// ============================================================
// v603 — the provider-honesty regression pin (mandate §3).
//
// The bug (raw evidence, session 9): with NVIDIA unconfigured, a
// 'nvidia-voice' ask-question returned provider:'nvidia' while the
// ladder counters showed zai:1/ok:1, nvidia:0 — because the
// nvidia-only ladder silently falls through to the ZAI leg when
// nvidiaConfigured() is false, and the voice return site hard-coded
// provider:'nvidia'. Fixed: the return now labels the answer with
// the ladder's OWN provider verdict.
// ============================================================
import { describe, test, expect, beforeEach } from 'bun:test'
import { aiChatDetailed, resetAiProviderStateForTest, lastAiProvider } from '@/lib/soc/ai'
import { nvidiaStatus } from '@/lib/soc/nvidia'

describe('v603 provider honesty (mandate §3: never claim Nemotron served)', () => {
  beforeEach(() => { resetAiProviderStateForTest() })

  test('unconfigured NVIDIA + nvidia-voice ladder answer is labelled with the REAL provider', async () => {
    // hermetic gate: this suite runs without NVIDIA_API_KEY (reasoning disabled)
    const nv = nvidiaStatus()
    if (nv.configured) return // live-key environments skip the unconfigured arm
    const r = await aiChatDetailed({
      system: 'Say OK', user: `honesty-pin-${Date.now()}-${Math.random()}`,
      prefer: 'nvidia-voice', timeoutMs: 20_000,
    })
    // ZAI (the sandbox /etc/.z-ai-config SDK) serves; the label must say so
    if (r.text) {
      expect(r.provider).not.toBe('nvidia')
      expect(lastAiProvider()).toBe(r.provider)
    } else {
      // no provider at all is also honest — only a FALSE 'nvidia' is the bug
      expect(r.provider ?? null).toBeNull()
    }
  })

  test('a hard-coded nvidia label can never appear when the nvidia leg could not run', async () => {
    const nv = nvidiaStatus()
    if (nv.configured) return
    const r = await aiChatDetailed({ system: 'Say OK', user: `honesty-b-${Math.random()}`, timeoutMs: 20_000 })
    if (r.text) expect(r.provider).not.toBe('nvidia')
  })
})
