// ============================================================
// v223 (AUTH WALL) — the page boundary.
//
// `/` IS the app for signed-in users (every workspace lives behind
// this one server component — the 21 modules are hash routes inside
// it). For an anonymous visitor the server renders the PUBLIC
// LANDING instead: no app chrome, no store boot, no live data — just
// what the range is, the module index as a teaser, and the two ways
// in. The wall is SERVER-side: hash-routed deep links (#/triage/…)
// cannot reach the app without a valid session cookie.
// ============================================================
import { SocApp } from '@/components/soc/soc-app'
import { LandingView } from '@/components/soc/auth-wall'
import { actorFromCookies } from '@/lib/soc/actor-page'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const actor = await actorFromCookies()
  if (!actor) return <LandingView />
  return <SocApp />
}
