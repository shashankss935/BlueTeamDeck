// Public login page. If this browser is already signed in, show WHO
// is signed in with Continue / Switch account — never silently
// redirect into that account as if a public link logged them in.
import { Suspense } from 'react'
import { LoginView } from '@/components/soc/auth-wall'
import { actorFromCookies } from '@/lib/soc/actor-page'

export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  const actor = await actorFromCookies()
  return (
    <Suspense>
      <LoginView currentUser={actor} />
    </Suspense>
  )
}
