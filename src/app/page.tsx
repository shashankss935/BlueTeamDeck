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
//
// 50x-upgrade (Part 1.1): the signed-in shell moved behind a client
// dynamic gate (app-shell-loader) — the anonymous landing no longer
// references the 1.3 MB SocApp chunk at all. The session decision is
// still made HERE, server-side, before one byte of shell JS ships.
// ============================================================
import { LandingView } from '@/components/soc/auth-wall'
import { AppShellGate } from '@/components/soc/app-shell-loader'
import { actorFromCookies } from '@/lib/soc/actor-page'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const actor = await actorFromCookies()
  if (!actor) {
    return (
      <>
        <LandingView />
        {/* Anonymous branch ships zero shell JS; the gate renders null. */}
        <AppShellGate signedIn={false} />
      </>
    )
  }
  return <AppShellGate signedIn />
}
