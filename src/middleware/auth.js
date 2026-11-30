import { one } from '../db/index.js';

export async function loadUser(req, res, next) {
  res.locals.user = null;
  req.user = null;
  if (!req.session.userId) return next();

  try {
    const user = await one(
      'SELECT id, name, email, role, commune FROM users WHERE id = $1',
      [req.session.userId],
    );
    if (!user) {
      delete req.session.userId;
      return next();
    }
    req.user = user;
    res.locals.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAuth(req, res, next) {
  if (req.user) return next();
  if (req.method === 'GET') req.session.returnTo = req.originalUrl;
  req.session.flash = {
    type: 'warning',
    message: 'Entra a tu cuenta para continuar.',
  };
  res.redirect('/entrar');
}

export function requireAdmin(req, res, next) {
  if (req.user?.role === 'admin') return next();
  if (!req.user) {
    if (req.method === 'GET') req.session.returnTo = req.originalUrl;
    res.redirect('/entrar');
    return;
  }
  res.status(403).render('error', {
    title: 'Acceso restringido',
    status: 403,
    message: 'Esta sección es solo para el equipo de administración.',
  });
}

export function safeReturnTo(value, fallback = '/mi-espacio') {
  const text = String(value || '');
  if (!text.startsWith('/') || text.startsWith('//') || text.includes('\\')) return fallback;
  return text;
}
