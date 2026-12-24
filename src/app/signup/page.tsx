// v223 (AUTH WALL) — the public signup page (email + password, 10+
// character policy, plus configured providers). Signed-in visitors
// land on the app instead.
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { SignupView } from '@/components/soc/auth-wall'
import { actorFromCookies } from '@/lib/soc/actor-page'

export const dynamic = 'force-dynamic'

export default async function SignupPage() {
  const actor = await actorFromCookies()
  if (actor) redirect('/')
  return (
    <Suspense>
      <SignupView />
    </Suspense>
  )
}
