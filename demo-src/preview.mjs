/* Servidor local para revisar la demo antes de subirla a Vercel.
 *
 * Uso:
 *   node preview.mjs
 *   PORT=4173 node preview.mjs
 *
 * Resuelve las mismas URLs limpias que Vercel (/guias, /guias/guia-1,
 * /dashboard/hijos/1) sirviendo los archivos <ruta>/index.html.
 */
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createReadStream, existsSync, statSync } from 'node:fs';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

function resolveFile(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  } catch {
    return null;
  }

  const relative = pathname.replace(/^\/+/, '');
  let file = path.join(root, relative);
  const rootWithSeparator = root.endsWith(path.sep) ? root : root + path.sep;
  if (file !== root && !file.startsWith(rootWithSeparator)) return null;

  if (existsSync(file) && statSync(file).isDirectory()) {
    file = path.join(file, 'index.html');
  }
  if (!existsSync(file) && existsSync(file + '.html')) {
    file = file + '.html';
  }
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  return file;
}

const server = http.createServer((request, response) => {
  const url = request.url || '/';

  if (url === '/api/health' || url.startsWith('/api/health?')) {
    response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ ok: true, demo: true, backend: false }));
    return;
  }

  const file = resolveFile(url);
  if (!file) {
    const notFound = path.join(root, '404.html');
    if (existsSync(notFound)) {
      response.writeHead(404, {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      });
      if (request.method === 'HEAD') response.end();
      else createReadStream(notFound).pipe(response);
    } else {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('404 — página no encontrada');
    }
    return;
  }

  const extension = path.extname(file).toLowerCase();
  response.writeHead(200, {
    'content-type': MIME[extension] || 'application/octet-stream',
    'cache-control': 'no-store',
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(file).pipe(response);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`El puerto ${port} está ocupado. Prueba con otro: PORT=4174 node preview.mjs`);
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
});

server.listen(port, host, () => {
  console.log('');
  console.log('  Apoyo Familias — demo estática');
  console.log(`  http://localhost:${port}`);
  console.log('');
  console.log('  URLs de ejemplo:');
  console.log(`    http://localhost:${port}/guias`);
  console.log(`    http://localhost:${port}/condiciones/trastorno-del-espectro-autista`);
  console.log(`    http://localhost:${port}/dashboard`);
  console.log(`    http://localhost:${port}/admin`);
  console.log('');
});
