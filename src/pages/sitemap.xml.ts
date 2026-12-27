import type { APIRoute } from 'astro';
import { siteOrigin } from '@/config/site.ts';
import { listIndexablePaths } from '@/lib/content.ts';
import { renderSitemap } from '@/lib/seo/urls.ts';

export const GET: APIRoute = async () =>
  new Response(renderSitemap(await listIndexablePaths(), siteOrigin), {
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
