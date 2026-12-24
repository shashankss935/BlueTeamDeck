// ============================================================
// proxy.ts — v202 security hardening for the public web.
// (v210: renamed from middleware.ts — Next.js 16 deprecated the
//  "middleware" file convention in favour of "proxy", and the
//  per-request runtime pin went with it: proxy runs on Node.js
//  by default, exactly what this header-only function wants.)
//
// The platform grew up local-only; going live on a subdomain means
// every response now carries the posture a public site owes its
// visitors. One proxy, applied to every request:
//
//   • CSP — default-src 'self'; scripts/styles/fonts/images/connect
//     all same-origin. Next needs 'unsafe-inline' on styles (Tailwind
//     emits per-element inline styles + the theme script injects a
//     class attribute — style-src also carries a nonce for anything
//     stricter later). NO 'unsafe-eval' anywhere: nothing in the app
//     uses it (verified: no eval / new Function in src).
//     connect-src 'self' keeps the socket.io polling + fetches
//     same-origin (the engine proxy serves /engine/* on the app
//     origin — verified working through tunnels in v78).
//   • HSTS — the edge terminates TLS in front of us; pinning the
//     browser to https for 2 years, with subdomains, is the only
//     TLS-downgrade defense we can set from here.
//   • X-Frame-Options DENY + frame-ancestors 'none' — clickjacking.
//   • Referrer-Policy strict-origin-when-cross-origin.
//   • Permissions-Policy — the app's honest needs list only:
//     microphone (voice interview/tutor). No camera, no geolocation.
//   • X-Content-Type-Options nosniff.
//
// Deliberately NOT a per-response nonce for scripts: Next's App Router
// emits its bootstrap inline; a nonce would require header plumbing
// through every RSC render. 'self' blocks external script origins, though
// 'unsafe-inline' remains until a nonce pipeline is implemented.
// ============================================================

import { NextResponse, type NextRequest } from 'next/server'

const CSP = [
  "default-src 'self'",
  // Next bootstrap + hydration scripts are same-origin files; inline
  // scripts the framework injects (dev overlay, theme) need 'unsafe-inline'
  // until a nonce pipeline exists — still no 'unsafe-eval', no external hosts.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // socket.io polls /engine/* on this origin; fetches are all same-origin
  "connect-src 'self'",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

export function proxy(req: NextRequest) {
  const res = NextResponse.next()
  const h = res.headers
  h.set('Content-Security-Policy', CSP)
  h.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload')
  h.set('X-Frame-Options', 'DENY')
  h.set('X-Content-Type-Options', 'nosniff')
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  h.set(
    'Permissions-Policy',
    'camera=(), geolocation=(), payment=(), usb=(), interest-cohort=(), microphone=(self)',
  )
  h.set('Cross-Origin-Opener-Policy', 'same-origin')
  h.set('Cross-Origin-Resource-Policy', 'same-origin')
  return res
}

export const config = {
  // v210: Next.js 16 proxy is Node.js-only by default — the old
  // `runtime: 'nodejs'` pin went away with the middleware->proxy
  // rename.
  // everything — pages, API routes, the engine proxy, static assets
  matcher: '/((?!_next/static).*)',
}
