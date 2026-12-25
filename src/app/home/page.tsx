// /home is an alias for the signed-in app home (#/home). It respects
// the CURRENT browser session identity/role: unauthenticated visitors
// go to login; a learner/guest never lands in an admin identity.
import { redirect } from 'next/navigation'
import { actorFromCookies } from '@/lib/soc/actor-page'

export const dynamic = 'force-dynamic'

export default async function HomeAliasPage() {
  const actor = await actorFromCookies()
  if (!actor) redirect('/login')
  redirect('/#/home')
}
