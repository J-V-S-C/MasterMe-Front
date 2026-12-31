import type { MetadataRoute } from 'next'
import { getSiteUrl } from '../lib/site-url'

export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl()
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/login', '/llms.txt'],
        disallow: ['/api/', '/study', '/review', '/auth/'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  }
}
