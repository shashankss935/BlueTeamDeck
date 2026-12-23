'use client'

import { useSyncExternalStore } from 'react'

// v136: hydration detector without setState-in-effect. The old
// `useEffect(() => setMounted(true), [])` gate works but trips the
// react-hooks/set-state-in-effect rule (cascading render on mount).
// useSyncExternalStore gives the same guarantee with zero state writes:
// the server snapshot is `false`, every client snapshot is `true`, so
// the first client render after hydration flips it — no extra render
// cascade, no hydration mismatch (prerender output stays identical).
const subscribeNoop = () => () => {}
const getClient = () => true
const getServer = () => false

export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeNoop, getClient, getServer)
}
