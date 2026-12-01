import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { one } from '../db/index.js';
import { parseForm, loginSchema, registerSchema } from '../lib/validation.js';
import { firstName } from '../lib/format.js';
import { safeReturnTo } from '../middleware/auth.js';

const router = Router();

router.use(['/entrar', '/crear-cuenta'], (req, res, next) => {
  res.locals.scripts = ['/js/auth.js'];
  next();
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).render('error', {
      title: 'Demasiados intentos',
      status: 429,
      message: 'Espera unos minutos antes de volver a intentar ingresar.',
    });
  },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 6,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).render('error', {
      title: 'Demasiados registros',
      status: 429,
      message: 'Espera un rato antes de crear otra cuenta.',
    });
  },
});

/* Hash de relleno: el login compara siempre contra un hash para que el tiempo
   de respuesta no revele si un correo está registrado. */
const DUMMY_HASH = '$2b$12$NF9STiwy8mk7BryhtqMTHu785vQMYe3D6D9phTxo/m6moUlwYHJSi';

function startSession(req, res, next, user, returnTo, message) {
  req.session.regenerate((error) => {
    if (error) return next(error);
    req.session.userId = user.id;
    req.session.flash = { type: 'success', message };
    req.session.save((saveError) => {
      if (saveError) return next(saveError);
      res.redirect(returnTo);
    });
  });
}

router.get('/entrar', (req, res) => {
  if (req.user) return res.redirect('/mi-espacio');
  const next = safeReturnTo(req.query.next || req.session.returnTo, '/mi-espacio');
  res.render('login', {
    title: 'Entrar',
    description: 'Entra a tu espacio para guardar fichas, hitos y controles.',
    pageKey: 'entrar',
    next,
    values: {},
    errors: {},
    errorList: [],
  });
});

router.post('/entrar', loginLimiter, async (req, res, next) => {
  try {
    const { data, errors, errorList } = parseForm(loginSchema, req.body);
    const nextUrl = safeReturnTo(req.body.next || req.session.returnTo, '/mi-espacio');

    if (!data) {
      return res.status(422).render('login', {
        title: 'Entrar',
        pageKey: 'entrar',
        next: nextUrl,
        values: { email: req.body.email || '' },
        errors,
        errorList,
      });
    }

    const user = await one(
      'SELECT id, name, email, password_hash, role FROM users WHERE email = $1',
      [data.email],
    );
    const valid = await bcrypt.compare(data.password, user ? user.password_hash : DUMMY_HASH);

    if (!valid) {
      return res.status(401).render('login', {
        title: 'Entrar',
        pageKey: 'entrar',
        next: nextUrl,
        values: { email: data.email },
        errors: { form: 'Correo o contraseña incorrectos.' },
        errorList: [],
      });
    }

    req.session.returnTo = undefined;
    startSession(req, res, next, user, nextUrl, `Hola de nuevo, ${firstName(user.name)}.`);
  } catch (error) {
    next(error);
  }
});

router.get('/crear-cuenta', (req, res) => {
  if (req.user) return res.redirect('/mi-espacio');
  res.render('register', {
    title: 'Crear cuenta',
    description: 'Crea una cuenta para guardar el recorrido de tu familia y compartir lo que te sirvió.',
    pageKey: 'crear-cuenta',
    values: {},
    errors: {},
    errorList: [],
  });
});

router.post('/crear-cuenta', registerLimiter, async (req, res, next) => {
  try {
    const { data, errors, errorList } = parseForm(registerSchema, req.body);
    if (!data) {
      return res.status(422).render('register', {
        title: 'Crear cuenta',
        pageKey: 'crear-cuenta',
        values: {
          name: req.body.name || '',
          email: req.body.email || '',
          commune: req.body.commune || '',
        },
        errors,
        errorList,
      });
    }

    const exists = await one('SELECT id FROM users WHERE email = $1', [data.email]);
    if (exists) {
      return res.status(409).render('register', {
        title: 'Crear cuenta',
        pageKey: 'crear-cuenta',
        values: {
          name: data.name,
          email: data.email,
          commune: data.commune || '',
        },
        errors: { email: 'Ya existe una cuenta con este correo.' },
        errorList: [],
      });
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    let user;
    try {
      user = await one(
        `INSERT INTO users (name, email, password_hash, role, commune)
         VALUES ($1, $2, $3, 'family', $4)
         RETURNING id, name, email, role`,
        [data.name, data.email, passwordHash, data.commune],
      );
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).render('register', {
          title: 'Crear cuenta',
          pageKey: 'crear-cuenta',
          values: {
            name: data.name,
            email: data.email,
            commune: data.commune || '',
          },
          errors: { email: 'Ya existe una cuenta con este correo.' },
          errorList: [],
        });
      }
      throw error;
    }

    startSession(
      req,
      res,
      next,
      user,
      '/mi-espacio',
      `Bienvenida/o, ${firstName(user.name)}. Tu cuenta está lista.`,
    );
  } catch (error) {
    next(error);
  }
});

router.post('/salir', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('apoyo.sid', { path: '/' });
    res.redirect('/');
  });
});

export default router;
