import type { APIRoute } from 'astro';
import { siteOrigin } from '@/config/site.ts';

// Закрытые страницы и preview помечены noindex. Disallow помешал бы роботу прочитать эту пометку.
export const GET: APIRoute = () =>
  new Response(`User-agent: *\nDisallow: /api/\n\nSitemap: ${siteOrigin}/sitemap.xml\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
