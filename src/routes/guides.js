import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { many, one, query } from '../db/index.js';
import {
  getGuideBySlug,
  getNeighborGuides,
  listAllGuides,
} from '../lib/guide-queries.js';
import { commentSchema, parseForm } from '../lib/validation.js';
import { requireAuth } from '../middleware/auth.js';
import { setFlash } from '../middleware/flash.js';

const router = Router();

const commentLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).render('error', {
      title: 'Demasiados comentarios',
      status: 429,
      message: 'Espera un rato antes de volver a comentar.',
    });
  },
});

router.get('/', async (req, res, next) => {
  try {
    const filters = {
      diagnosis: String(req.query.diagnostico || '').trim(),
      situation: String(req.query.situacion || '').trim(),
      type: String(req.query.tipo || '').trim(),
      search: String(req.query.q || '').trim(),
    };

    const [guides, diagnoses, situations, counts] = await Promise.all([
      listAllGuides(filters),
      many('SELECT id, name, emoji FROM diagnoses ORDER BY sort_order, name'),
      many('SELECT id, name, emoji FROM situations ORDER BY id'),
      one('SELECT count(*)::int AS total FROM guides'),
    ]);

    res.render('hacer', {
      title: 'Hazlo paso a paso',
      description:
        'Guías prácticas, rutinas y consejos para el día a día, filtrados por condición, situación y tipo de contenido.',
      pageKey: 'hacer',
      guides,
      diagnoses,
      situations,
      filters,
      totalGuides: counts.total,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const guide = await getGuideBySlug(req.params.slug);
    if (!guide) return next();

    const [comments, neighbors] = await Promise.all([
      many(
        `SELECT id, author_name, body, created_at, user_id
         FROM comments
         WHERE guide_id = $1 AND status = 'visible'
         ORDER BY created_at ASC`,
        [guide.id],
      ),
      getNeighborGuides(guide.sort_order),
    ]);

    let specialists = [];
    if (req.user?.commune) {
      specialists = await many(
        `SELECT id, name, specialty, commune, workplace, attention_type, phone, status
         FROM specialists
         WHERE status = 'verified' AND commune = $1
         ORDER BY name
         LIMIT 2`,
        [req.user.commune],
      );
    }
    if (!specialists.length) {
      specialists = await many(
        `SELECT id, name, specialty, commune, workplace, attention_type, phone, status
         FROM specialists
         WHERE status = 'verified'
         ORDER BY name
         LIMIT 2`,
      );
    }

    res.render('guia', {
      title: guide.title,
      description: guide.summary,
      pageKey: 'hacer',
      guide,
      comments,
      previous: neighbors.previous,
      next: neighbors.next,
      specialists,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:slug/comentarios', commentLimiter, requireAuth, async (req, res, next) => {
  try {
    const guide = await one('SELECT id, slug FROM guides WHERE slug = $1', [req.params.slug]);
    if (!guide) return next();

    const { data, errorList } = parseForm(commentSchema, req.body);
    if (!data) {
      setFlash(req, 'danger', errorList[0] || 'Revisa tu comentario.');
      return res.redirect(`/hacer/${guide.slug}#comentarios`);
    }

    await query(
      `INSERT INTO comments (guide_id, user_id, author_name, body, status)
       VALUES ($1, $2, $3, $4, 'visible')`,
      [guide.id, req.user.id, req.user.name, data.body],
    );

    setFlash(req, 'success', 'Tu comentario quedó publicado. Gracias por compartir.');
    res.redirect(`/hacer/${guide.slug}#comentarios`);
  } catch (error) {
    next(error);
  }
});

export default router;
