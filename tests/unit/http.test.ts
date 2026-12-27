import { describe, expect, it } from 'vitest';
import { clientIp, pageRedirect, securityHeaders } from '../../server/http.mjs';

const build = { indexable: true, gtm: false, turnstile: false };

describe('securityHeaders', () => {
  it('в production включает HSTS и не запрещает индексацию', () => {
    const headers = securityHeaders(build);
    expect(headers['strict-transport-security']).toBeDefined();
    expect(headers['x-robots-tag']).toBeUndefined();
  });

  it('закрывает preview от индексации', () => {
    expect(securityHeaders({ ...build, indexable: false })['x-robots-tag']).toContain('noindex');
  });

  it('CSP запрещает встроенный код и открывает чужие адреса только при необходимости', () => {
    const csp = securityHeaders(build)['content-security-policy'];
    expect(csp).toContain("script-src 'self';");
    expect(csp).not.toMatch(/unsafe|google|cloudflare/);
    const full = securityHeaders({ ...build, gtm: true, turnstile: true });
    expect(full['content-security-policy']).toMatch(/googletagmanager.*challenges\.cloudflare/);
  });
});

describe('pageRedirect', () => {
  const pages = new Set(['/', '/ceny/', '/ky/ceny/']);
  const redirect = (path: string) => pageRedirect(path, (page) => pages.has(page));

  it.each([
    ['/ceny', '/ceny/'],
    ['//ceny//', '/ceny/'],
    ['/ky//ceny', '/ky/ceny/'],
    ['/ceny/index.html', '/ceny/'],
    ['/index.html', '/'],
  ])('%s → %s за один шаг', (from, to) => {
    expect(redirect(from)).toBe(to);
  });

  it.each(['/', '/ceny/', '/missing', '//evil.com', '/\\evil.com'])('не трогает %s', (path) => {
    expect(redirect(path)).toBeNull();
  });
});

describe('clientIp', () => {
  const request = {
    headers: { 'x-forwarded-for': '6.6.6.6, 2.2.2.2' },
    socket: { remoteAddress: '1.1.1.1' },
  };

  it('верит X-Forwarded-For только за своим прокси и берёт последний адрес', () => {
    expect(clientIp(request, false)).toBe('1.1.1.1');
    expect(clientIp(request, true)).toBe('2.2.2.2');
  });
});
