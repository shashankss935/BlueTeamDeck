// Constant-time token comparison — the ONE canonical tokenEq.
// Formerly copy-pasted identically in the engine-ticket, export and
// investigation API routes. Server-only (node:crypto); never import
// from client components. Empty/missing on either side never matches.
import { timingSafeEqual } from 'node:crypto'

export function tokenEq(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
