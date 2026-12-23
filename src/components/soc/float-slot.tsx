// ============================================================
// v147b (audit P0-2) — THE one float slot for the whole app.
//
// Four floating elements (voice orb, voice mini-pill, copilot orb,
// Live Stream drawer) each carried their own fixed/z-index/bottom
// positioning and drifted over content on 15+ routes (the audited
// FAB obstruction + clipped LIVE label). They now all render inside
// this single portal slot with ONE geometry contract:
//   • z-[70]: above content, below modals/dialogs (z-40 panels are
//     BELOW floats; the copilot overlay uses z-40) — floats stay
//     under every sheet/popover;
//   • the slot bottom never sits lower than the phone tab bar;
//   • consumers anchor to a corner; the slot reserves the band.
// Pages add the matching bottom padding via .fab-clear so no list
// row scrolls underneath (see soc-app main).
// ============================================================
import { createPortal } from 'react-dom'
import { useSyncExternalStore } from 'react'

/** v174 (hydration fix): subscription-free mounted probe — false during
 *  SSR AND the hydration pass, true from the first post-hydration render.
 *  useSyncExternalStore is the framework-blessed pattern (no setState-in-
 *  effect cascading render). */
function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},               // no-op subscribe — the value flips once
    () => true,                   // client snapshot
    () => false,                  // server snapshot
  )
}

export function FloatSlot({ children }: { children: React.ReactNode }): React.ReactElement | null {
  // v174 (hydration fix): mounted-gate (the v134 pattern) — the old
  // `typeof document` guard passed on the client's FIRST render, so the
  // portaled slot entered the tree during hydration → React #418 and the
  // whole app crashed to the error page. Server tree = null, first client
  // render = null, the portal mounts a frame after hydration.
  const mounted = useMounted()
  if (!mounted || typeof document === 'undefined') return null
  return createPortal(
    <div
      data-testid="float-slot"
      // v158 CLICK-THROUGH FIX: the v147b slot set pointer-events:none on
      // the CONTAINER and expected every consumer to re-enable it on its
      // child — only LiveStreamDrawer did. The voice orb, the phone FAB
      // and the copilot orb never re-enabled, so every float button in the
      // app was a dead pixel: taps fell through to the page underneath
      // ("the button disappears after clicking" — the click did nothing
      // and the page reacted instead). The slot stays click-through (it
      // is a full-width band) but its DIRECT children are interactive
      // again. LiveStreamDrawer manages its own pointer-events and keeps
      // working: its own none/auto chain ends in auto, which still wins.
      className="pointer-events-none fixed bottom-[max(env(safe-area-inset-bottom),5.25rem)] left-0 right-0 z-[70] max-[639px]:bottom-[max(env(safe-area-inset-bottom),4.75rem)] sm:bottom-4 [&>*]:pointer-events-auto"
    >
      {children}
    </div>,
    document.body,
  )
}
