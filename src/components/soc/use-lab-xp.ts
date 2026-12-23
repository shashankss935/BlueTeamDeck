'use client'

// ============================================================
// v20 bridge — Investigation School XP (localStorage LabProgress)
// flows into the visible rank system: header chip, rank-up
// banner, dashboard standing, career page.
// The engine owns triage/scenario XP; this hook adds the lab XP
// on top, kept live via the 'soc-lab-progress' event.
// ============================================================

import { useEffect, useState } from 'react'
// v211 PERF: import from the client-safe shard — this used to come from
// module-lessons.ts, whose module top IS the 121 KB lesson bank; the
// shell mounts this hook on every view, so the bank shipped in the
// initial bundle for one localStorage reader.
import { loadLabProgress } from '@/lib/soc/training/lab-progress'

export function useLabXp(): number {
  const [xp, setXp] = useState(0)
  useEffect(() => {
    const read = () => {
      try {
        setXp(loadLabProgress().xp)
      } catch {
        setXp(0)
      }
    }
    read()
    window.addEventListener('soc-lab-progress', read)
    window.addEventListener('storage', read)
    return () => {
      window.removeEventListener('soc-lab-progress', read)
      window.removeEventListener('storage', read)
    }
  }, [])
  return xp
}
