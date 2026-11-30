/* Exporta el sitio local de Apoyo Familias a una demo estática para Vercel.
 *
 * Uso:
 *   node scripts/export-static-demo.js
 *
 * Requisitos:
 *   - El sitio debe estar corriendo (por defecto http://localhost:3000).
 *   - Las cuentas demo y admin deben existir en la base local (seed).
 *   - Carpeta demo-src/ con: demo/demo.js, demo/demo.css, demo/menu.html,
 *     demo/mapa.js, vercel.json, preview.mjs, .vercelignore y README.md.
 *
 * Qué hace distinto a la versión anterior:
 *   - Rutas actuales: /guias, /condiciones, /beneficios, /red-apoyo, /hospitales,
 *     /pictogramas, /login, /register, /dashboard y /admin.
 *   - Copia SOLO los assets que las páginas realmente usan (css, js, fuentes,
 *     imágenes, Leaflet), leyéndolos desde las propias páginas. No hay listas
 *     de archivos escritas a mano que se desactualicen.
 *   - Todo se lee y se escribe en UTF-8, y al final revisa que no haya texto
 *     corrupto (Â¿, Ã³, â€“, ðŸ...). Si lo encuentra, avisa y termina con error.
 *   - Deja Leaflet dentro de la demo (no depende de unpkg) y reemplaza el mapa
 *     por demo-src/demo/mapa.js (puntos separados, filtros por tipo).
 *
 * Variables de entorno opcionales:
 *   DEMO_BASE, DEMO_OUT, DEMO_EMAIL, DEMO_PASSWORD, ADMIN_EMAIL, ADMIN_PASSWORD
 *
 * Si el sitio cambia de rutas, edita solo la sección CONFIGURACIÓN.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const BASE = (process.env.DEMO_BASE || 'http://localhost:3000').replace(/\/+$/, '');
const OUT = path.resolve(root, process.env.DEMO_OUT || 'demo-vercel');
const PUBLIC_DIR = path.join(root, 'public');
const DEMO_SRC = path.join(root, 'demo-src');

/* ------------------------------------------------------------------ */
/* CONFIGURACIÓN                                                       */
/* ------------------------------------------------------------------ */

const CONFIG = {
  healthPath: '/api/health',
  loginPath: '/entrar',
  // Páginas públicas: [ruta, etiqueta]
  publicPages: [
    ['/', 'portada'],
    ['/guias', 'guías'],
    ['/condiciones', 'condiciones'],
    ['/beneficios', 'beneficios'],
    ['/red-apoyo', 'red de apoyo'],
    ['/hospitales', 'hospitales'],
    ['/pictogramas', 'pictogramas'],
    ['/entrar', 'ingreso'],
    ['/crear-cuenta', 'registro'],
  ],
  // Fichas que se descubren desde un listado: listado -> patrón de enlaces
  details: [
    { from: '/guias', pattern: /^\/guias\/[^/]+$/, label: 'guía' },
    { from: '/condiciones', pattern: /^\/condiciones\/[^/]+$/, label: 'condición' },
  ],
  // Sesión de familia
  familyPages: [['/mi-espacio', 'mi-espacio']],
  familyDetails: { from: '/mi-espacio', pattern: /^\/mi-espacio\/hijos\/\d+$/, label: 'ficha hijo/a' },
  familyForms: [
    ['/red-apoyo/especialistas/nuevo', 'formulario'],
    ['/red-apoyo/colegios/nuevo', 'formulario'],
    ['/hospitales/nuevo', 'formulario'],
  ],
  // Sesión de administración
  adminPages: [
    ['/gestion', 'admin'],
    ['/gestion/especialistas', 'admin'],
    ['/gestion/colegios', 'admin'],
    ['/gestion/centros', 'admin'],
    ['/gestion/comentarios', 'admin'],
    ['/gestion/usuarios', 'admin'],
  ],
  notFoundProbe: '/demo-pagina-no-existe',
  // El mapa del sitio se reemplaza por demo/mapa.js
  mapScriptMarker: 'L.map("mapa")',
};

const ACCOUNTS = {
  family: {
    email: process.env.DEMO_EMAIL || 'mama_valentina@apoyofamilias.cl',
    password: process.env.DEMO_PASSWORD || 'demo1234',
  },
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@apoyofamilias.cl',
    password: process.env.ADMIN_PASSWORD || 'Admin1234!',
  },
};

/* ------------------------------------------------------------------ */
/* utilidades                                                          */
/* ------------------------------------------------------------------ */

const rmrf = (target) => {
  if (fs.existsSync(target)) fs.rmSync(target, { recursive: true, force: true });
};

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else if (entry.isFile()) fs.copyFileSync(src, dest);
  }
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function outputFile(pathname) {
  const cleanPath = decodeURIComponent(new URL(pathname, BASE).pathname).replace(/\/+$/, '');
  if (!cleanPath || cleanPath === '/') return path.join(OUT, 'index.html');
  return path.join(OUT, ...cleanPath.split('/').filter(Boolean), 'index.html');
}

// Siempre UTF-8, sin BOM.
const writeText = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, { encoding: 'utf8' });
};
const readText = (file) => fs.readFileSync(file, { encoding: 'utf8' });

function writePage(pathname, html, label) {
  const file = outputFile(pathname);
  writeText(file, html);
  const relative = path.relative(OUT, file).split(path.sep).join('/');
  console.log(`  ${String(label || '').padEnd(13)} ${pathname.padEnd(40)} -> ${relative}`);
}

function extractCsrf(html) {
  const match =
    html.match(/name=["']_csrf["'][^>]*value=["']([^"']+)["']/) ||
    html.match(/value=["']([^"']+)["'][^>]*name=["']_csrf["']/);
  return match ? match[1] : null;
}

function extractLinks(html, pattern) {
  const $ = load(html);
  const found = new Set();
  $('a[href]').each((_, anchor) => {
    const href = ($(anchor).attr('href') || '').split('#')[0].split('?')[0];
    if (pattern.test(href)) found.add(href);
  });
  return [...found];
}

/* ------------------------------------------------------------------ */
/* cliente HTTP con cookies                                            */
/* ------------------------------------------------------------------ */

class Session {
  constructor(name) {
    this.name = name;
    this.cookies = new Map();
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([key, value]) => `${key}=${value}`).join('; ');
  }

  absorb(response) {
    const list =
      typeof response.headers.getSetCookie === 'function'
        ? response.headers.getSetCookie()
        : response.headers.get('set-cookie')
          ? [response.headers.get('set-cookie')]
          : [];
    for (const line of list) {
      const pair = String(line).split(';')[0];
      const index = pair.indexOf('=');
      if (index > 0) this.cookies.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
    }
  }
}

async function fetchWithRetry(url, options) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await fetch(url, options);
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  throw lastError;
}

// Decodifica según el charset que declare el servidor (UTF-8 si no dice nada).
async function readBody(response) {
  const buffer = await response.arrayBuffer();
  const type = response.headers.get('content-type') || '';
  const charset = (type.match(/charset=([^;\s]+)/i) || [])[1] || 'utf-8';
  try {
    return new TextDecoder(charset.replace(/"/g, '')).decode(buffer);
  } catch {
    return new TextDecoder('utf-8').decode(buffer);
  }
}

async function request(session, pathname, options = {}) {
  const url = pathname.startsWith('http') ? pathname : `${BASE}${pathname}`;
  const headers = { 'user-agent': 'ApoyoFamiliasStaticDemo/3.0', ...(options.headers || {}) };
  if (session && session.cookieHeader()) headers.cookie = session.cookieHeader();
  if (options.body) headers['content-type'] = 'application/x-www-form-urlencoded; charset=UTF-8';

  const response = await fetchWithRetry(url, { ...options, headers, redirect: 'manual' });
  if (session) session.absorb(response);
  const text = await readBody(response);
  return { response, text, url };
}

async function getPage(session, pathname) {
  let current = pathname;
  for (let hop = 0; hop < 6; hop += 1) {
    const { response, text } = await request(session, current, { method: 'GET' });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) throw new Error(`Redirección sin Location en ${current}`);
      const next = new URL(location, `${BASE}${current}`);
      current = next.pathname + next.search;
      continue;
    }
    return { status: response.status, text, finalPath: current };
  }
  throw new Error(`Demasiadas redirecciones en ${pathname}`);
}

async function login(role, probePath) {
  const account = ACCOUNTS[role];
  const session = new Session(role);
  const page = await getPage(session, CONFIG.loginPath);
  const csrf = extractCsrf(page.text);

  const fields = { email: account.email, password: account.password };
  if (csrf) fields._csrf = csrf;
  const { response } = await request(session, CONFIG.loginPath, {
    method: 'POST',
    body: new URLSearchParams(fields),
  });
  if (![200, 302, 303].includes(response.status)) {
    throw new Error(`No se pudo iniciar sesión como ${role}: HTTP ${response.status}`);
  }

  // Comprobación real: una página protegida tiene que abrirse con esta sesión.
  const check = await getPage(session, probePath);
  if (check.status !== 200 || check.finalPath.startsWith(CONFIG.loginPath)) {
    throw new Error(
      `El login de ${role} no dio acceso a ${probePath} (HTTP ${check.status}, quedó en ${check.finalPath}).`,
    );
  }
  console.log(`  sesión ${role}: ${account.email}`);
  return session;
}

/* ------------------------------------------------------------------ */
/* capa de demo                                                        */
/* ------------------------------------------------------------------ */

const MENU_HTML = readTextSafe(path.join(DEMO_SRC, 'demo', 'menu.html'));

function readTextSafe(file) {
  return fs.existsSync(file) ? readText(file) : '';
}

function hasLeaflet(html) {
  return /leaflet/i.test(html);
}

function injectDemo(html) {
  const $ = load(html);

  // Leaflet propio de la demo (no depende de unpkg)
  $('link[href*="leaflet"][href*="unpkg"]').attr('href', '/vendor/leaflet/leaflet.css');
  $('script[src*="leaflet"][src*="unpkg"]').attr('src', '/vendor/leaflet/leaflet.js');

  // Mapa: se reemplaza el script del sitio por demo/mapa.js
  if (fs.existsSync(path.join(DEMO_SRC, 'demo', 'mapa.js'))) {
    $('script:not([src])').each((_, el) => {
      if (($(el).html() || '').includes(CONFIG.mapScriptMarker)) {
        $(el).replaceWith('<script src="/demo/mapa.js"></script>');
      }
    });
  }

  if (!$('meta[charset]').length) $('head').prepend('<meta charset="UTF-8">');
  $('meta[name="robots"]').remove();
  $('head').append('<meta name="robots" content="noindex, nofollow">');
  if (!$('meta[name="description"]').length) {
    $('head').append(
      '<meta name="description" content="Demo visual de Apoyo Familias. Datos de ejemplo, sin backend.">',
    );
  }
  $('head').append('<link rel="stylesheet" href="/demo/demo.css">');
  $('head').append('<script src="/demo/demo.js" defer></script>');
  $('body').addClass('demo-page');
  if (MENU_HTML) $('body').append(MENU_HTML);

  return $.html();
}

/* ------------------------------------------------------------------ */
/* assets: se copian los que las páginas realmente usan                */
/* ------------------------------------------------------------------ */

function isLocalAsset(ref) {
  if (!ref) return false;
  if (!ref.startsWith('/') || ref.startsWith('//')) return false;
  const clean = ref.split('#')[0].split('?')[0];
  return /\.[a-z0-9]{2,5}$/i.test(clean);
}

function cssRefs(css) {
  const refs = new Set();
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) refs.add(m[1]);
  for (const m of css.matchAll(/@import\s+['"]([^'"]+)['"]/g)) refs.add(m[1]);
  return [...refs];
}

function leafletFallback(relative) {
  // Si public/vendor/leaflet no existe, usa el paquete de npm (npm i leaflet).
  const m = relative.match(/^vendor\/leaflet\/(.+)$/);
  if (!m) return null;
  const candidate = path.join(root, 'node_modules', 'leaflet', 'dist', m[1]);
  return fs.existsSync(candidate) ? candidate : null;
}

function copyAsset(ref, copied, missing) {
  const clean = decodeURIComponent(ref.split('#')[0].split('?')[0]).replace(/^\/+/, '');
  if (copied.has(clean)) return;
  copied.add(clean);

  const dest = path.join(OUT, clean);
  if (fs.existsSync(dest)) return; // ya viene de demo-src u otra copia
  const src = [path.join(PUBLIC_DIR, clean), leafletFallback(clean)].find(
    (c) => c && fs.existsSync(c),
  );
  if (!src) {
    missing.add('/' + clean);
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (clean.endsWith('.css')) {
    writeText(dest, patchCss(readText(src)));
    for (const sub of cssRefs(readText(src))) {
      if (/^(https?:|data:|\/\/)/i.test(sub)) continue;
      const abs = sub.startsWith('/')
        ? sub
        : '/' + path.posix.join(path.posix.dirname('/' + clean), sub);
      copyAsset(abs, copied, missing);
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

// Evita que el navegador corte palabras con guion a mitad de palabra.
function patchCss(css) {
  return css.replace(/hyphens:\s*auto\s*;/g, 'hyphens: manual;');
}

function copyAssets(copied, missing) {
  const refs = new Set();
  for (const file of walk(OUT).filter((f) => f.endsWith('.html'))) {
    const $ = load(readText(file));
    $('link[href], script[src], img[src], source[src], video[poster], image[href]').each((_, el) => {
      const ref = $(el).attr('href') || $(el).attr('src') || $(el).attr('poster');
      if (isLocalAsset(ref)) refs.add(ref);
    });
    $('[style]').each((_, el) => {
      for (const r of cssRefs($(el).attr('style') || '')) if (isLocalAsset(r)) refs.add(r);
    });
  }
  // La demo siempre necesita Leaflet si alguna página lo usa
  for (const file of ['leaflet.css', 'leaflet.js']) {
    if ([...refs].some((r) => r.includes('leaflet'))) refs.add(`/vendor/leaflet/${file}`);
  }
  if ([...refs].some((r) => r.includes('leaflet'))) {
    for (const img of [
      'layers.png',
      'layers-2x.png',
      'marker-icon.png',
      'marker-icon-2x.png',
      'marker-shadow.png',
    ]) {
      refs.add(`/vendor/leaflet/images/${img}`);
    }
  }
  for (const ref of refs) copyAsset(ref, copied, missing);
}

/* ------------------------------------------------------------------ */
/* revisión de codificación                                            */
/* ------------------------------------------------------------------ */

const MOJIBAKE = /[ÂÃ][\u0080-\u00bf]|â€|ðŸ|\uFFFD|[\u0080-\u009f]/;

function verifyEncoding() {
  const bad = [];
  for (const file of walk(OUT).filter((f) => /\.(html|css|js|json|md|txt|svg)$/.test(f))) {
    const buffer = fs.readFileSync(file);
    const text = buffer.toString('utf8');
    const hit = text.match(MOJIBAKE);
    if (hit || buffer.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))) {
      const where = hit ? text.slice(Math.max(0, hit.index - 20), hit.index + 20).replace(/\s+/g, ' ') : 'BOM';
      bad.push(`${path.relative(OUT, file).split(path.sep).join('/')}  «${where}»`);
    }
  }
  return bad;
}

/* ------------------------------------------------------------------ */
/* exportación                                                         */
/* ------------------------------------------------------------------ */

async function save(session, pathname, label) {
  const page = await getPage(session, pathname);
  if (page.status !== 200) throw new Error(`No se pudo exportar ${pathname}: HTTP ${page.status}`);
  writePage(pathname, injectDemo(page.text), label);
  return page;
}

async function main() {
  console.log(`\nExportando ${BASE} -> ${OUT}\n`);

  const health = await fetch(`${BASE}${CONFIG.healthPath}`).catch(() => null);
  if (!health || !health.ok) {
    throw new Error('El sitio local no responde. Inicia el servidor con "npm run dev" y vuelve a intentar.');
  }
  for (const needed of ['demo/demo.js', 'demo/demo.css', 'demo/menu.html', 'vercel.json', 'preview.mjs']) {
    if (!fs.existsSync(path.join(DEMO_SRC, needed))) {
      throw new Error(`Falta demo-src/${needed}.`);
    }
  }

  rmrf(OUT);
  fs.mkdirSync(OUT, { recursive: true });

  console.log('Copiando capa de demo (demo-src/)...');
  copyDir(path.join(DEMO_SRC, 'demo'), path.join(OUT, 'demo'));
  fs.rmSync(path.join(OUT, 'demo', 'menu.html'), { force: true }); // ya va dentro de cada página
  for (const file of ['vercel.json', 'preview.mjs', '.vercelignore', 'README.md']) {
    const src = path.join(DEMO_SRC, file);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, file));
  }

  const publicSession = new Session('public');

  console.log('\nPáginas públicas:');
  const pagesByPath = {};
  for (const [route, label] of CONFIG.publicPages) {
    pagesByPath[route] = await save(publicSession, route, label);
  }

  const detailLinks = {};
  for (const d of CONFIG.details) {
    const links = extractLinks(pagesByPath[d.from].text, d.pattern);
    detailLinks[d.label] = links;
    console.log(`\nFichas de ${d.label} (${links.length}):`);
    for (const link of links) await save(publicSession, link, d.label);
  }

  console.log('\nSesión de familia:');
  const familySession = await login('family', CONFIG.familyPages[0][0]);
  let dashboard;
  for (const [route, label] of CONFIG.familyPages) dashboard = await save(familySession, route, label);
  const childLinks = extractLinks(dashboard.text, CONFIG.familyDetails.pattern);
  console.log(`  fichas de hijos/as: ${childLinks.join(', ') || 'ninguna'}`);
  for (const link of childLinks) await save(familySession, link, CONFIG.familyDetails.label);
  for (const [route, label] of CONFIG.familyForms) await save(familySession, route, label);

  console.log('\nSesión de administración:');
  const adminSession = await login('admin', CONFIG.adminPages[0][0]);
  for (const [route, label] of CONFIG.adminPages) await save(adminSession, route, label);

  console.log('\nPágina 404:');
  const notFound = await getPage(publicSession, CONFIG.notFoundProbe);
  if (notFound.status !== 404) console.warn(`  Aviso: la página 404 respondió ${notFound.status}.`);
  writeText(path.join(OUT, '404.html'), injectDemo(notFound.text));
  console.log('  404 -> 404.html');

  writeText(
    path.join(OUT, 'robots.txt'),
    'User-agent: *\nDisallow: /\n\n# Demo visual de Apoyo Familias. No indexar.\n',
  );

  console.log('\nCopiando assets usados por las páginas...');
  const copied = new Set();
  const missing = new Set();
  copyAssets(copied, missing);
  // Favicon y otros pedidos por /favicon.svg ya se copian por referencia en <link rel="icon">
  console.log(`  ${copied.size - missing.size} archivos copiados desde public/`);
  if (missing.size) {
    console.warn('  Aviso: no se encontraron en public/:');
    for (const m of missing) console.warn(`    ${m}`);
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    source: BASE,
    guides: detailLinks['guía'].length,
    conditions: detailLinks['condición'].length,
    children: childLinks.length,
  };
  writeText(path.join(OUT, 'demo', 'build.json'), JSON.stringify(summary, null, 2));

  console.log('\nRevisando codificación (UTF-8)...');
  const bad = verifyEncoding();
  if (bad.length) {
    console.error(`  ${bad.length} archivos con texto corrupto:`);
    for (const b of bad.slice(0, 15)) console.error(`    ${b}`);
    throw new Error('Se detectó texto corrupto en la demo. Revisa la fuente del sitio.');
  }
  console.log('  Sin texto corrupto.');

  console.log('\nListo.');
  console.log(`  ${summary.guides} guías · ${summary.conditions} condiciones · ${summary.children} fichas de hijos/as`);
  console.log(`  Demo: ${OUT}`);
  console.log(`  Vista local: cd "${OUT}" && node preview.mjs\n`);
}

main().catch((error) => {
  console.error('\nError:', error.message);
  process.exitCode = 1;
});
