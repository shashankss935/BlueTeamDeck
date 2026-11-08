// ============================================================
// CyberRange SOC — v33: critical-alert audio cue
// A subtle, configurable workstation beep when a CRITICAL alert
// lands in the queue. Honors the zero-popup philosophy: sound
// only, never a modal/toast, and strictly opt-in (off by default).
// Browser-only module; every entry point is guarded.
// ============================================================

export const AUDIO_CUE_KEY = 'soc-audio-cues'

let cachedEnabled: boolean | null = null

export function audioCuesEnabled(): boolean {
  if (cachedEnabled != null) return cachedEnabled
  try {
    cachedEnabled = window.localStorage.getItem(AUDIO_CUE_KEY) === '1'
  } catch {
    cachedEnabled = false
  }
  return cachedEnabled
}

export function setAudioCues(on: boolean): void {
  cachedEnabled = on
  try {
    window.localStorage.setItem(AUDIO_CUE_KEY, on ? '1' : '0')
  } catch { /* private mode */ }
}

let ctx: AudioContext | null = null

/**
 * Two short low-volume tones (880 Hz → 660 Hz, ~140 ms) — the classic
 * "priority page" cadence. Fails silently whenever the browser has not
 * unlocked audio yet (no user gesture) or WebAudio is unavailable.
 */
export function cueCriticalAlert(): void {
  if (typeof window === 'undefined' || !audioCuesEnabled()) return
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {})
      if (ctx.state === 'suspended') return // still locked — stay silent
    }
    const t0 = ctx.currentTime
    for (const [i, freq] of [880, 660].entries()) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const at = t0 + i * 0.16
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(0.06, at + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14)
      osc.connect(gain).connect(ctx.destination)
      osc.start(at)
      osc.stop(at + 0.16)
    }
  } catch {
    /* audio is best-effort — never surface an error for a beep */
  }
}
