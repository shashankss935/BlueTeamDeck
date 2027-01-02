import type { MetadataRoute } from 'next'

// Public, indexable surfaces only. The analyst workspace sits behind the
// login wall (hash routes); auth entry paths are disallowed in robots.txt.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://blueteamdeck.vercel.app').replace(/\/$/, '')
  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/verify`, changeFrequency: 'monthly', priority: 0.5 },
  ]
}
