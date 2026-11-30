import { Router } from 'express';
import { many, one } from '../db/index.js';
import { listGuidesForCondition } from '../lib/guide-queries.js';

const router = Router();

function relatedBySlug(conditions) {
  const bySlug = new Map(conditions.map((condition) => [condition.slug, condition]));
  return Object.fromEntries(
    conditions.map((condition) => [
      condition.slug,
      (condition.related || []).map((slug) => bySlug.get(slug)).filter(Boolean),
    ]),
  );
}

router.get('/entiende', async (req, res, next) => {
  try {
    const conditions = await many(`
      SELECT
        d.*,
        (SELECT count(*)::int FROM guides g WHERE g.diagnosis_id = d.id) AS guide_count
      FROM diagnoses d
      ORDER BY d.sort_order, d.name
    `);

    res.render('entiende', {
      title: 'Entiende lo que pasa',
      description:
        'Fichas claras de las condiciones del neurodesarrollo: qué son, señales frecuentes, cuándo consultar, primer paso y especialista de referencia.',
      pageKey: 'entiende',
      conditions,
      relatedBySlug: relatedBySlug(conditions),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/entiende/:slug', async (req, res, next) => {
  try {
    const condition = await one('SELECT * FROM diagnoses WHERE slug = $1', [req.params.slug]);
    if (!condition) return next();

    const [guides, related] = await Promise.all([
      listGuidesForCondition(condition.id, 12),
      condition.related?.length
        ? many(
            `SELECT id, name, slug, emoji
             FROM diagnoses
             WHERE slug = ANY($1::text[])
             ORDER BY sort_order, name`,
            [condition.related],
          )
        : [],
    ]);

    res.render('condicion', {
      title: condition.name,
      description:
        condition.summary ||
        `Ficha de ${condition.name}: señales frecuentes, cuándo consultar y primer paso.`,
      pageKey: 'entiende',
      condition,
      guides,
      related,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
