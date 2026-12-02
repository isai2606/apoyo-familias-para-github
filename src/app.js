import path from 'node:path';
import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import helmet from 'helmet';
import expressLayouts from 'express-ejs-layouts';
import { config } from './config.js';
import { pool, query } from './db/index.js';
import { loadUser } from './middleware/auth.js';
import { csrfMiddleware } from './middleware/csrf.js';
import { flashMiddleware } from './middleware/flash.js';
import * as format from './lib/format.js';

import homeRoutes from './routes/home.js';
import conditionRoutes from './routes/conditions.js';
import authRoutes from './routes/auth.js';
import guideRoutes from './routes/guides.js';
import dashboardRoutes from './routes/dashboard.js';
import directoryRoutes from './routes/directory.js';
import benefitRoutes from './routes/benefits.js';
import adminRoutes from './routes/admin.js';

const PgSession = connectPgSimple(session);

export const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(config.root, 'views'));
app.use(expressLayouts);
app.set('layout', 'layout');

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https://*.tile.openstreetmap.org'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        upgradeInsecureRequests: config.isProd ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
    // OpenStreetMap exige que el navegador envíe Referer para servir sus tiles.
    // El valor por defecto de Helmet (no-referrer) provoca un 403 "Access blocked".
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }),
);

app.use(
  express.static(path.join(config.root, 'public'), {
    maxAge: config.isProd ? '7d' : 0,
    etag: true,
  }),
);

app.get('/favicon.ico', (req, res) => res.redirect(301, '/favicon.svg'));

app.get('/api/health', async (req, res) => {
  try {
    await query('SELECT 1');
    res.json({ ok: true, uptime: process.uptime(), demo: config.demoMode });
  } catch (error) {
    res.status(503).json({ ok: false, error: 'database_unavailable' });
  }
});

app.use(express.urlencoded({ extended: true, limit: '120kb' }));

/* Direcciones anteriores: se conservan para que ningún enlace guardado se rompa. */
const legacyExact = new Map([
  ['/login', '/entrar'],
  ['/register', '/crear-cuenta'],
  ['/guias', '/hacer'],
  ['/condiciones', '/entiende'],
  ['/beneficios', '/derechos'],
  ['/pictogramas', '/comunicar'],
  ['/red-apoyo', '/encontrar'],
  ['/hospitales', '/encontrar?tipo=centros'],
  ['/hospitales/nuevo', '/encontrar/centros/nuevo'],
  ['/red-apoyo/especialistas/nuevo', '/encontrar/especialistas/nuevo'],
  ['/red-apoyo/colegios/nuevo', '/encontrar/colegios/nuevo'],
  ['/dashboard', '/mi-espacio'],
  ['/admin', '/gestion'],
  ['/admin/hospitales', '/gestion/centros'],
]);

const legacyPrefixes = [
  ['/guias', '/hacer'],
  ['/condiciones', '/entiende'],
  ['/dashboard', '/mi-espacio'],
  ['/admin/hospitales', '/gestion/centros'],
  ['/admin', '/gestion'],
  ['/red-apoyo', '/encontrar'],
  ['/hospitales', '/encontrar'],
];

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const path = req.path;

  if (legacyExact.has(path)) return res.redirect(301, legacyExact.get(path));

  for (const [prefix, target] of legacyPrefixes) {
    if (path === prefix) return res.redirect(301, target);
    if (path.startsWith(`${prefix}/`)) {
      return res.redirect(301, `${target}${path.slice(prefix.length)}`);
    }
  }

  next();
});

app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  res.locals.demoMode = config.demoMode;
  res.locals.demoEmail = config.demoEmail;
  res.locals.demoPassword = config.demoPassword;
  res.locals.adminEmail = config.adminEmail;
  res.locals.adminPassword = config.adminPassword;
  res.locals.appName = 'Apoyo Familias';
  res.locals.format = format;
  res.locals.checked = (value) =>
    value === true || value === 'on' || value === 'true' || value === '1' || value === 1;
  res.locals.isSelected = (value, expected) =>
    String(value ?? '') === String(expected ?? '') ? 'selected' : '';
  res.locals.today = new Date().toISOString().slice(0, 10);
  res.locals.nextWeek = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  res.locals.needsMap = false;
  res.locals.scripts = [];
  res.locals.description =
    'Información clara, rutinas que sirven y una red de apoyo cerca de ti para familias de niños y niñas con condiciones del neurodesarrollo.';
  next();
});

app.use(
  session({
    store: new PgSession({
      pool,
      tableName: 'session',
      createTableIfMissing: false,
      pruneSessionInterval: 60 * 15,
    }),
    name: 'apoyo.sid',
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProd,
      maxAge: 1000 * 60 * 60 * 24 * 30,
    },
  }),
);

app.use(loadUser);
app.use(flashMiddleware);
app.use(csrfMiddleware);

app.use(homeRoutes);
app.use(conditionRoutes);
app.use(authRoutes);
app.use('/hacer', guideRoutes);
app.use('/mi-espacio', dashboardRoutes);
app.use(directoryRoutes);
app.use('/derechos', benefitRoutes);
app.use('/gestion', adminRoutes);

app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Página no encontrada',
    status: 404,
    message: 'No encontramos la página que buscas. Revisa el enlace o vuelve al inicio.',
  });
});

app.use((error, req, res, next) => {
  console.error('[app] Error no controlado:', error);
  if (res.headersSent) return next(error);
  res.status(500).render('error', {
    title: 'Algo salió mal',
    status: 500,
    message:
      'Tuvimos un problema al procesar tu solicitud. Inténtalo de nuevo en unos segundos.',
  });
});

export default app;
