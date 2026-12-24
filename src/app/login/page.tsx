// v223 (AUTH WALL) — the public login page (email + password, plus
// configured providers). Signed-in visitors who open /login land on
// the app instead (no reason to log in twice).
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { LoginView } from '@/components/soc/auth-wall'
import { actorFromCookies } from '@/lib/soc/actor-page'

export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  const actor = await actorFromCookies()
  if (actor) redirect('/')
  return (
    <Suspense>
      <LoginView />
    </Suspense>
  )
}
