import { randomBytes, timingSafeEqual } from 'node:crypto';

export function csrfMiddleware(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;

  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) return next();

  const sent = String(req.body?._csrf || req.get('x-csrf-token') || '');
  const expected = String(req.session.csrfToken || '');
  const ok =
    sent.length === expected.length &&
    sent.length > 0 &&
    timingSafeEqual(Buffer.from(sent), Buffer.from(expected));

  if (!ok) {
    return res.status(403).render('error', {
      title: 'Solicitud inválida',
      status: 403,
      message:
        'No pudimos verificar el formulario. Vuelve a cargar la página e inténtalo de nuevo.',
    });
  }
  next();
}
