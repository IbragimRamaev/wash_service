import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import { createLeadDeps } from '@/lib/leads/deps.ts';
import { handleLead } from '@/lib/leads/handler.ts';

export const prerender = false;

const deps = createLeadDeps(getSecret, import.meta.env.DEV);

export const POST: APIRoute = ({ request, clientAddress }) =>
  // Заголовок ставит только server/index.mjs, присланный клиентом он удаляет.
  handleLead(request, request.headers.get('x-client-ip') ?? clientAddress, deps);
