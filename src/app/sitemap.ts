import type { MetadataRoute } from 'next'

// Public, indexable surfaces only. The app itself sits behind the
// login wall (hash routes), and /login + /signup are disallowed in
// robots.txt, so they stay out of the sitemap too.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://blueteamdeck.vercel.app').replace(/\/$/, '')
  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/verify`, changeFrequency: 'monthly', priority: 0.5 },
  ]
}
