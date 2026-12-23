'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — v161 SPOTLIGHT ENGINE (V4 §7B/§7C, client side).
//
// The DOM half of the anchor contract (anchors.ts owns the pure
// half): resolve a data-soc-guide target in the MOUNTED UI, scroll
// it into view, apply the pulsing ring (globals.css .soc-guide-
// spotlit), attach the mentor's tooltip, and clear it after the
// spotlight plan's duration. Cross-module targets follow the §7B
// sequence — guide → navigate → await-mount → verify → highlight —
// driven by the hook the voice hub calls.
//
// One module-level engine (not a hook-per-view): the voice hub is
// the only spotlight driver, and a global listener keeps the
// highlight alive across re-renders of the target view.
// ============================================================

import { useEffect } from 'react'
import {
  isValidTarget, ownerView, MOUNT_WAIT_MS, SPOTLIGHT_DEFAULT_MS,
} from '@/lib/soc/mentor/anchors'

let clearTimer: ReturnType<typeof setTimeout> | null = null
let activeEl: HTMLElement | null = null

function clearSpotlight(): void {
  if (clearTimer) { clearTimeout(clearTimer); clearTimer = null }
  if (activeEl) {
    activeEl.classList.remove('soc-guide-spotlit')
    activeEl.querySelectorAll(':scope > .soc-guide-tip').forEach((n) => n.remove())
    activeEl = null
  }
}

/** Resolve + spotlight a target in the CURRENT mounted UI.
 *  Returns whether the element was found and lit (the caller says
 *  so honestly when it was not — never a silent no-op). */
export function spotlightTarget(target: string, tip?: string, durationMs: number = SPOTLIGHT_DEFAULT_MS): boolean {
  if (typeof document === 'undefined' || !isValidTarget(target)) return false
  const el = document.querySelector<HTMLElement>(`[data-soc-guide="${CSS.escape(target)}"]`)
  if (!el) return false
  clearSpotlight()
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  el.classList.add('soc-guide-spotlit')
  if (tip) {
    const tipEl = document.createElement('div')
    tipEl.className = 'soc-guide-tip'
    tipEl.setAttribute('role', 'tooltip')
    tipEl.textContent = tip
    el.appendChild(tipEl)
  }
  activeEl = el
  clearTimer = setTimeout(clearSpotlight, Math.max(1500, Math.min(15000, durationMs)))
  return true
}

/** All guide targets currently mounted (the snapshot's guideTargets). */
export function mountedGuideTargets(): string[] {
  if (typeof document === 'undefined') return []
  const els = document.querySelectorAll<HTMLElement>('[data-soc-guide]')
  const out: string[] = []
  els.forEach((el) => {
    const id = el.getAttribute('data-soc-guide')
    if (id && isValidTarget(id) && !out.includes(id)) out.push(id)
  })
  return out.slice(0, 24)
}

/** Whether a target is mounted right now (the §7B verify step). */
export function targetMounted(target: string): boolean {
  if (typeof document === 'undefined') return false
  return !!document.querySelector(`[data-soc-guide="${CSS.escape(target)}"]`)
}

/** Wait for a target to mount (the §7B await-mount step after a
 *  navigate): resolves true when it appears within the window. */
export function waitForTarget(target: string, timeoutMs: number = MOUNT_WAIT_MS): Promise<boolean> {
  if (targetMounted(target)) return Promise.resolve(true)
  return new Promise<boolean>((resolve) => {
    const started = Date.now()
    const iv = setInterval(() => {
      if (targetMounted(target)) { clearInterval(iv); resolve(true) }
      else if (Date.now() - started > timeoutMs) { clearInterval(iv); resolve(false) }
    }, 120)
  })
}

/** Which view owns a target — re-exported for the hub's navigate
 *  decision (pure fn from anchors.ts, kept here for one import site). */
export { ownerView as targetOwnerView }

/** The cross-module highlight sequence (§7B): navigate (when the
 *  caller allows), wait for mount, verify, highlight. `navigate` is
 *  injected by the hub (it owns setView). Returns an honest report. */
export async function guideHighlight(
  target: string,
  opts: { tip?: string; navigate?: (view: string) => void; currentView: string; durationMs?: number },
): Promise<{ highlighted: boolean; navigated: boolean; reason?: string }> {
  if (!isValidTarget(target)) return { highlighted: false, navigated: false, reason: `unknown target ${target}` }
  const owner = ownerView(target)
  if (!owner) return { highlighted: false, navigated: false, reason: `target ${target} has no owner view` }
  let navigated = false
  if (owner !== opts.currentView) {
    if (!opts.navigate) return { highlighted: false, navigated: false, reason: `the target lives in the ${owner} module` }
    opts.navigate(owner)
    navigated = true
    const mounted = await waitForTarget(target)
    if (!mounted) return { highlighted: false, navigated, reason: `the ${target} panel did not appear in time` }
  }
  const lit = spotlightTarget(target, opts.tip, opts.durationMs)
  if (!lit) return { highlighted: false, navigated, reason: `the ${target} panel is not on screen right now` }
  return { highlighted: true, navigated }
}

/** Clear on unmount of whichever view hosted the spotlit element —
 *  called once from the app shell. */
export function useSpotlightHygiene(): void {
  useEffect(() => () => clearSpotlight(), [])
}
