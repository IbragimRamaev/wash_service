/**
 * Заголовки безопасности. Внешние адреса добавляются, только если сборка ими пользуется.
 * @param {{ indexable: boolean; gtm: boolean; turnstile: boolean }} build
 * @returns {Record<string, string>}
 */
export function securityHeaders(build) {
  const google = build.gtm
    ? [
        'https://*.googletagmanager.com',
        'https://*.google-analytics.com',
        'https://*.analytics.google.com',
        'https://www.googleadservices.com',
        'https://*.g.doubleclick.net',
        'https://pagead2.googlesyndication.com',
        'https://www.google.com',
      ]
    : [];
  const turnstile = build.turnstile ? ['https://challenges.cloudflare.com'] : [];
  const googlePixels = build.gtm ? ['https://www.google.kg'] : [];
  const googleFrames = build.gtm
    ? ['https://www.googletagmanager.com', 'https://td.doubleclick.net']
    : [];
  const csp = {
    'default-src': ["'none'"],
    'script-src': ["'self'", ...google, ...turnstile],
    'style-src': ["'self'"],
    'img-src': ["'self'", 'data:', ...google, ...googlePixels],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...google, ...googlePixels],
    'frame-src': ['https://www.openstreetmap.org', ...googleFrames, ...turnstile],
    'form-action': ["'self'"],
    'base-uri': ["'none'"],
    'frame-ancestors': ["'none'"],
  };
  return {
    'content-security-policy': Object.entries(csp)
      .map(([name, values]) => `${name} ${values.join(' ')}`)
      .join('; '),
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
    ...(build.indexable
      ? { 'strict-transport-security': 'max-age=31536000' }
      : { 'x-robots-tag': 'noindex, nofollow' }),
  };
}

/**
 * Одно правило адресов: страницы заканчиваются слешем. Перенаправляет сразу на конечный адрес.
 * @param {string} pathname
 * @param {(path: string) => boolean} hasPage
 * @returns {string | null}
 */
export function pageRedirect(pathname, hasPage) {
  if (/[\0\\]/.test(pathname)) return null;
  const target =
    pathname
      .replace(/\/{2,}/g, '/')
      .replace(/(^|\/)index\.html$/, '$1')
      .replace(/\/$/, '') + '/';
  return target !== pathname && hasPage(target) ? target : null;
}

/**
 * Прокси дописывает адрес клиента последним, поэтому подделать можно только значения левее.
 * @param {{ headers: NodeJS.Dict<string | string[]>; socket: { remoteAddress?: string | undefined } }} req
 * @param {boolean} trustProxy
 */
export function clientIp(req, trustProxy) {
  const forwarded = req.headers['x-forwarded-for'];
  const last = trustProxy
    ? String(forwarded ?? '')
        .split(',')
        .at(-1)
        ?.trim()
    : '';
  return last || (req.socket.remoteAddress ?? 'unknown');
}
