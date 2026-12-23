// ============================================================
// CyberRange SOC — v33: critical-alert audio cue (v221: cue kit)
// A subtle, configurable workstation beep when a CRITICAL alert
// lands in the queue. Strictly opt-in (off by default) and shared
// by every desk sound: critical page (v33), rank-up fanfare and
// SLA-breach warn (both v221). Browser-only module; every entry
// point is guarded, and a cue NEVER throws — sound is best-effort.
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

/* ---- v221 shared tone engine (same guards as cueCriticalAlert) ---- */

function playTones(tones: Array<{ f: number; at: number; dur: number; vol?: number }>): void {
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
    for (const t of tones) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = t.f
      const at = t0 + t.at
      const vol = t.vol ?? 0.06
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(vol, at + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + t.dur)
      osc.connect(gain).connect(ctx.destination)
      osc.start(at)
      osc.stop(at + t.dur + 0.02)
    }
  } catch {
    /* audio is best-effort — never surface an error for a beep */
  }
}

/**
 * v221 — rank-up fanfare: three quick ascending tones (C5 → E5 → G5),
 * the classic "achievement" cadence. Played by the shell when the
 * analyst's rank name changes (same trigger as the CelebrationBanner).
 */
export function cueRankUp(): void {
  playTones([
    { f: 523.25, at: 0, dur: 0.12 },
    { f: 659.25, at: 0.14, dur: 0.12 },
    { f: 783.99, at: 0.28, dur: 0.2, vol: 0.07 },
  ])
}

/**
 * v221 — SLA-breach warn: one low urgent double-beep (440 Hz),
 * played ONCE per alert id when its SLA window breaches (the shell
 * tracks the already-cued ids — this cue must never loop).
 */
export function cueSlaBreach(): void {
  playTones([
    { f: 440, at: 0, dur: 0.1, vol: 0.05 },
    { f: 440, at: 0.18, dur: 0.1, vol: 0.05 },
  ])
}
