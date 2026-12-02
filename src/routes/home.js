import { Router } from 'express';
import { many, one } from '../db/index.js';
import { listFeaturedGuides } from '../lib/guide-queries.js';
import { mapPoint } from '../lib/geo.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const [stats, featured, conditions, specialists, schools, centers] = await Promise.all([
      one(`
        SELECT
          (SELECT count(*)::int FROM guides) AS guides,
          (SELECT count(*)::int FROM diagnoses) AS diagnoses,
          (
            SELECT count(*)::int FROM diagnoses d
            WHERE EXISTS (SELECT 1 FROM guides g WHERE g.diagnosis_id = d.id)
          ) AS diagnoses_with_content,
          (SELECT count(*)::int FROM specialists WHERE status = 'verified') AS specialists,
          (SELECT count(*)::int FROM schools WHERE status = 'verified') AS schools,
          (SELECT count(*)::int FROM hospitals WHERE status = 'verified') AS hospitals,
          (SELECT count(*)::int FROM benefits) AS benefits,
          (SELECT count(*)::int FROM comments WHERE status = 'visible') AS comments,
          (
            SELECT count(*)::int FROM (
              SELECT created_by FROM specialists WHERE created_by IS NOT NULL
              UNION ALL
              SELECT created_by FROM schools WHERE created_by IS NOT NULL
              UNION ALL
              SELECT created_by FROM hospitals WHERE created_by IS NOT NULL
            ) contributions
          ) AS community
      `),
      listFeaturedGuides(3),
      many(
        `SELECT d.id, d.name, d.slug, d.emoji, d.summary,
                (SELECT count(*)::int FROM guides g WHERE g.diagnosis_id = d.id) AS guide_count
         FROM diagnoses d
         ORDER BY d.sort_order, d.name`,
      ),
      many(
        `SELECT id, name, specialty, commune, attention_type, phone, lat, lng
         FROM specialists WHERE status = 'verified' ORDER BY name`,
      ),
      many(
        `SELECT id, name, dependency, commune, phone, lat, lng
         FROM schools WHERE status = 'verified' ORDER BY name`,
      ),
      many(
        `SELECT id, name, subtitle, commune, attention_type, phone, lat, lng
         FROM hospitals WHERE status = 'verified' ORDER BY name`,
      ),
    ]);

    const mapPoints = [
      ...specialists.map((row) =>
        mapPoint({
          id: row.id,
          kind: 'Especialista',
          name: row.name,
          detail: row.specialty,
          commune: row.commune,
          phone: row.phone,
          url: `/encontrar#especialista-${row.id}`,
          lat: row.lat,
          lng: row.lng,
        }),
      ),
      ...schools.map((row) =>
        mapPoint({
          id: row.id,
          kind: 'Colegio',
          name: row.name,
          detail: row.dependency,
          commune: row.commune,
          phone: row.phone,
          url: `/encontrar#colegio-${row.id}`,
          lat: row.lat,
          lng: row.lng,
        }),
      ),
      ...centers.map((row) =>
        mapPoint({
          id: row.id,
          kind: 'Centro de salud',
          name: row.name,
          detail: row.subtitle || row.attention_type,
          commune: row.commune,
          phone: row.phone,
          url: `/encontrar#centro-${row.id}`,
          lat: row.lat,
          lng: row.lng,
        }),
      ),
    ];

    res.render('home', {
      title: 'Apoyo para familias',
      description:
        'Información clara, rutinas que sirven y una red de apoyo cerca de ti para familias de niños y niñas con condiciones del neurodesarrollo.',
      pageKey: 'home',
      stats,
      featured,
      conditions,
      mapPoints,
      needsMap: true,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/comunicar', (req, res) => {
  res.render('comunicar', {
    title: 'Comunica a tu manera',
    description:
      'Pictogramas, tableros y comunicación aumentativa: catálogos reales, gratuitos y con licencia clara para usar en casa y en el colegio.',
    pageKey: 'comunicar',
  });
});

export default router;
