import { Router } from 'express';
import { many } from '../db/index.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const scope = String(req.query.alcance || '').trim();
    const [benefits, laws] = await Promise.all([
      many(
        `SELECT * FROM benefits
         WHERE ($1 = '' OR scope = $1)
         ORDER BY category DESC, sort_order`,
        [scope],
      ),
      many('SELECT * FROM laws ORDER BY sort_order'),
    ]);

    const allBenefits = await many('SELECT category, scope FROM benefits');
    const counts = {
      total: allBenefits.length,
      beneficios: allBenefits.filter((row) => row.category === 'beneficio').length,
      becas: allBenefits.filter((row) => row.category === 'beca').length,
      nacional: allBenefits.filter((row) => row.scope === 'Nacional').length,
      regional: allBenefits.filter((row) => row.scope === 'Regional').length,
      municipal: allBenefits.filter((row) => row.scope === 'Municipal').length,
    };

    res.render('derechos', {
      title: 'Derechos y beneficios',
      description:
        'Beneficios nacionales, regionales y municipales, becas educacionales y las leyes que las respaldan, explicadas sin letra chica.',
      pageKey: 'derechos',
      benefits,
      laws,
      counts,
      filters: { alcance: scope },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
