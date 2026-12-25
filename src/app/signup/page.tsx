// Public signup page. Creating a learner account while another
// account is signed in requires logout/switch first, shown explicitly.
import { Suspense } from 'react'
import { SignupView } from '@/components/soc/auth-wall'
import { actorFromCookies } from '@/lib/soc/actor-page'

export const dynamic = 'force-dynamic'

export default async function SignupPage() {
  const actor = await actorFromCookies()
  return (
    <Suspense>
      <SignupView currentUser={actor} />
    </Suspense>
  )
}
