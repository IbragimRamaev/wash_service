import { readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import { clientIp, pageRedirect, securityHeaders } from './http.mjs';

process.env['ASTRO_NODE_AUTOSTART'] = 'disabled';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = path.resolve(root, process.env['OUT_DIR'] ?? 'dist');
const clientDir = path.join(dist, 'client');
/** @type {{ indexable: boolean; gtm: boolean; turnstile: boolean }} */
const buildInfo = JSON.parse(readFileSync(path.join(dist, 'server/build-info.json'), 'utf8'));
/** @type {{ handler: http.RequestListener }} */
const { handler } = await import(path.join(dist, 'server/entry.mjs'));

const headers = securityHeaders(buildInfo);
const notFoundPages = {
  ru: readFileSync(path.join(clientDir, '404.html')),
  ky: readFileSync(path.join(clientDir, 'ky/404/index.html')),
};
const compress = compression({ threshold: 1024 });
const trustProxy = process.env['TRUST_PROXY'] === '1';

/**
 * Есть ли в сборке файл для этого адреса.
 * @param {string} pathname
 */
function hasFile(pathname) {
  const file = path.join(clientDir, pathname, pathname.endsWith('/') ? 'index.html' : '');
  if (!file.startsWith(clientDir + path.sep)) return false;
  return statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;
}

/** @type {http.RequestListener} */
function route(req, res) {
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  req.headers['x-client-ip'] = clientIp(req, trustProxy);

  const [rawPath = '/', query] = (req.url ?? '/').split('?', 2);
  let pathname;
  try {
    pathname = decodeURIComponent(rawPath);
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain' }).end('Bad request');
    return;
  }
  if (pathname.startsWith('/api/')) {
    handler(req, res);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' }).end();
    return;
  }

  const target = pageRedirect(pathname, (candidate) => hasFile(candidate));
  if (target) {
    res.writeHead(301, { location: encodeURI(target) + (query ? `?${query}` : '') }).end();
    return;
  }
  if (!pathname.includes('\0') && hasFile(pathname) && !/^\/(ky\/)?404(\/|\.html)/.test(pathname)) {
    // HTML перепроверяется при каждом заходе, чтобы новые цены появлялись сразу.
    if (!pathname.startsWith('/_astro/')) {
      const isPage = pathname.endsWith('/');
      res.setHeader('cache-control', isPage ? 'no-cache' : 'public, max-age=3600');
    }
    handler(req, res);
    return;
  }
  const page = notFoundPages[pathname === '/ky' || pathname.startsWith('/ky/') ? 'ky' : 'ru'];
  res.writeHead(404, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : page);
}

const server = http.createServer((req, res) => {
  // compression описан для Express, но использует только стандартные поля запроса и ответа.
  const run = /** @type {(req: unknown, res: unknown, next: () => void) => void} */ (
    /** @type {unknown} */ (compress)
  );
  run(req, res, () => route(req, res));
});
server.requestTimeout = 30_000;
server.headersTimeout = 10_000;

const port = Number(process.env['PORT'] ?? 4321);
const host = process.env['HOST'] ?? '0.0.0.0';
server.listen(port, host, () => console.log(JSON.stringify({ event: 'listening', host, port })));

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 20_000).unref();
  });
}
