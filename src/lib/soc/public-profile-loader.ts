import { db } from '@/lib/db'
import { profileSliceOf, publicProjectionOf } from '@/lib/soc/profile'

/**
 * Direct server-only loader for opt-in public profile pages (/p/[slug]).
 * Reuses the exact same validation and projection as GET /api/soc/profile/public/[slug]
 * without requiring a fragile HTTP loopback self-fetch.
 */
export async function loadPublicProfileBySlug(slug: string): Promise<Record<string, unknown> | null> {
  if (!slug || slug.length < 8) return null
  const meta = await db.profileMeta.findUnique({ where: { publicSlug: slug } })
  if (!meta || !meta.publicEnabled) return null
  const slice = await profileSliceOf(meta.id, null)
  if (!slice || !slice.privacy.publicEnabled || slice.privacy.publicSlug !== slug) return null
  return publicProjectionOf(slice)
}
