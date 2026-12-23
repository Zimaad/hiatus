import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/dashboard',
        '/settings',
        '/lab',
        '/api',
        '/gap-explorer',
        '/graph',
        '/library',
        '/login'
      ],
    },
    sitemap: 'https://hiatus-three.vercel.app/sitemap.xml', 
  }
}
