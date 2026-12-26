'use client'

// ============================================================
// 50x-upgrade (Part 1.1) — the public/app bundle split.
//
// `/` is BOTH the anonymous landing and the signed-in workspace:
// the old page statically imported SocApp, so every anonymous
// visitor downloaded the full 1.3 MB app-shell chunk (plus its
// dependency chunks — 2.14 MB raw of JS in 15 chunks) just to see
// the landing page. This loader keeps ONE route but TWO bundles:
//
//   anonymous  →  LandingView (tiny — no store, no socket, no banks)
//   signed-in  →  next/dynamic(SocApp) — loaded on demand, after the
//                  server component already proved a session exists.
//
// The gate stays SERVER-side (actorFromCookies in page.tsx): the
// deep-link hash routes (#/triage/…) still cannot reach the app
// without a valid session cookie, and SocApp is only fetched when
// the server rendered the signed-in branch. The anonymous HTML
// never references the shell chunk at all.
//
// Boot UX contract preserved: while the shell downloads, the
// BootSplash skeleton (skeleton-only, click-through-able, honours
// prefers-reduced-motion) shows — no fake progress bar, no
// click-blocking overlay.
// ============================================================

import dynamic from 'next/dynamic'

const SocAppShell = dynamic(
  () => import('./soc-app').then((m) => ({ default: m.SocApp })),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex min-h-screen items-center justify-center bg-sd-base"
        role="status"
        aria-label="Loading BlueTeamDeck workspace"
      >
        <div className="flex flex-col items-center gap-3 text-sd-sec-mid">
          <div className="h-10 w-10 rounded-full border-2 border-sd-cobalt-deep/30 border-t-sd-cobalt motion-reduce:animate-none animate-spin" aria-hidden />
          <p className="font-mono text-[10px] uppercase tracking-[0.2em]">loading workspace…</p>
        </div>
      </div>
    ),
  },
)

export function AppShellGate({ signedIn }: { signedIn: boolean }) {
  // Signed-in branch: the heavy shell downloads on demand. Anonymous:
  // nothing heavy is ever referenced — the landing markup is fully
  // server-rendered below and this client island stays empty.
  return signedIn ? <SocAppShell /> : null
}
