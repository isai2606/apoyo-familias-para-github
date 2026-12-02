import { Router } from 'express';
import { many, one, query } from '../db/index.js';
import {
  hospitalSchema,
  parseForm,
  schoolSchema,
  specialistSchema,
} from '../lib/validation.js';
import { mapPoint } from '../lib/geo.js';
import { requireAuth } from '../middleware/auth.js';
import { setFlash } from '../middleware/flash.js';

const router = Router();

const TABS = ['todo', 'especialistas', 'colegios', 'centros'];

function uniqueCommunes(rows) {
  return [...new Set(rows.map((row) => row.commune).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  );
}

function searchPattern(value) {
  const text = String(value || '').trim();
  return text ? `%${text}%` : '';
}

async function communeList() {
  const rows = await many(`
    SELECT commune FROM specialists WHERE status = 'verified' AND commune IS NOT NULL
    UNION SELECT commune FROM schools WHERE status = 'verified' AND commune IS NOT NULL
    UNION SELECT commune FROM hospitals WHERE status = 'verified' AND commune IS NOT NULL
  `);
  return uniqueCommunes(rows);
}

function tabFrom(value) {
  const tab = String(value || '').trim();
  return TABS.includes(tab) ? tab : 'todo';
}

router.get('/encontrar', async (req, res, next) => {
  try {
    const filters = {
      comuna: String(req.query.comuna || '').trim(),
      atencion: String(req.query.atencion || '').trim(),
      dependencia: String(req.query.dependencia || '').trim(),
      q: String(req.query.q || '').trim(),
    };
    const tab = tabFrom(req.query.tipo);
    const search = searchPattern(filters.q);

    const [specialists, schools, centers, communeRows, counts] = await Promise.all([
      many(
        `SELECT s.*, u.name AS creator_name
         FROM specialists s
         LEFT JOIN users u ON u.id = s.created_by
         WHERE s.status = 'verified'
           AND ($1 = '' OR s.commune = $1)
           AND ($2 = '' OR s.attention_type = $2 OR s.attention_type = 'Público y privado')
           AND ($3 = '' OR s.name ILIKE $3 OR s.specialty ILIKE $3 OR COALESCE(s.workplace, '') ILIKE $3)
         ORDER BY (s.status = 'verified') DESC, s.name`,
        [filters.comuna, filters.atencion, search],
      ),
      many(
        `SELECT s.*, u.name AS creator_name
         FROM schools s
         LEFT JOIN users u ON u.id = s.created_by
         WHERE s.status = 'verified'
           AND ($1 = '' OR s.commune = $1)
           AND ($2 = '' OR s.dependency = $2)
           AND ($3 = '' OR s.name ILIKE $3 OR array_to_string(s.pie_diagnoses, ' ') ILIKE $3)
         ORDER BY (s.status = 'verified') DESC, s.name`,
        [filters.comuna, filters.dependencia, search],
      ),
      many(
        `SELECT h.*, u.name AS creator_name
         FROM hospitals h
         LEFT JOIN users u ON u.id = h.created_by
         WHERE h.status = 'verified'
           AND ($1 = '' OR h.commune = $1)
           AND ($2 = '' OR h.attention_type = $2 OR h.attention_type = 'Público y privado')
           AND ($3 = '' OR h.name ILIKE $3 OR COALESCE(h.subtitle, '') ILIKE $3 OR COALESCE(h.specialists, '') ILIKE $3)
         ORDER BY (h.status = 'verified') DESC, h.name`,
        [filters.comuna, filters.atencion, search],
      ),
      communeList(),
      one(`
        SELECT
          (SELECT count(*)::int FROM specialists WHERE status = 'verified') AS specialists,
          (SELECT count(*)::int FROM schools WHERE status = 'verified') AS schools,
          (SELECT count(*)::int FROM hospitals WHERE status = 'verified') AS centers
      `),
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
          url: `#especialista-${row.id}`,
          seed: `specialist-${row.name}`,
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
          url: `#colegio-${row.id}`,
          seed: `school-${row.name}`,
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
          url: `#centro-${row.id}`,
          seed: `center-${row.name}`,
          lat: row.lat,
          lng: row.lng,
        }),
      ),
    ];

    const tabKinds = {
      especialistas: new Set(['Especialista']),
      colegios: new Set(['Colegio']),
      centros: new Set(['Centro de salud']),
    };
    const visiblePoints = tabKinds[tab]
      ? mapPoints.filter((point) => tabKinds[tab].has(point.kind))
      : mapPoints;

    res.render('encontrar', {
      title: 'Encuentra apoyo',
      description:
        'Especialistas, colegios con PIE y centros de salud en un solo lugar, con filtros por comuna y un mapa de ubicaciones referenciales.',
      pageKey: 'encontrar',
      tab,
      filters,
      specialists,
      schools,
      centers,
      communes: communeRows,
      counts,
      mapPoints: visiblePoints,
      needsMap: true,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/encontrar/especialistas/nuevo', requireAuth, async (req, res, next) => {
  try {
    res.render('specialist-form', {
      title: 'Agregar especialista',
      pageKey: 'encontrar',
      values: { commune: req.user.commune || '', attention_type: 'Público' },
      errors: {},
      communes: await communeList(),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/encontrar/especialistas', requireAuth, async (req, res, next) => {
  try {
    const { data, errors, errorList } = parseForm(specialistSchema, req.body);
    if (!data) {
      return res.status(422).render('specialist-form', {
        title: 'Agregar especialista',
        pageKey: 'encontrar',
        values: req.body,
        errors,
        communes: await communeList(),
        errorList,
      });
    }

    await one(
      `INSERT INTO specialists
        (name, specialty, commune, workplace, attention_type, phone, address, fonasa, isapre, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', $10)`,
      [
        data.name,
        data.specialty,
        data.commune,
        data.workplace,
        data.attention_type,
        data.phone,
        data.address,
        data.fonasa,
        data.isapre,
        req.user.id,
      ],
    );

    setFlash(
      req,
      'success',
      'Gracias. Tu aporte quedó pendiente de verificación. Lo revisaremos antes de publicarlo.',
    );
    res.redirect('/mi-espacio#aportes');
  } catch (error) {
    next(error);
  }
});

router.get('/encontrar/colegios/nuevo', requireAuth, async (req, res, next) => {
  try {
    const [diagnoses, communes] = await Promise.all([
      many('SELECT id, name FROM diagnoses ORDER BY name'),
      communeList(),
    ]);
    res.render('school-form', {
      title: 'Agregar colegio con PIE',
      pageKey: 'encontrar',
      values: { commune: req.user.commune || '', dependency: 'Municipal', pie_diagnoses: [] },
      errors: {},
      diagnoses,
      communes,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/encontrar/colegios', requireAuth, async (req, res, next) => {
  try {
    const { data, errors, errorList } = parseForm(schoolSchema, req.body);
    if (!data) {
      const [diagnoses, communes] = await Promise.all([
        many('SELECT id, name FROM diagnoses ORDER BY name'),
        communeList(),
      ]);
      return res.status(422).render('school-form', {
        title: 'Agregar colegio con PIE',
        pageKey: 'encontrar',
        values: {
          ...req.body,
          pie_diagnoses: Array.isArray(req.body.pie_diagnoses)
            ? req.body.pie_diagnoses
            : req.body.pie_diagnoses
              ? [req.body.pie_diagnoses]
              : [],
        },
        errors,
        diagnoses,
        communes,
        errorList,
      });
    }

    await one(
      `INSERT INTO schools
        (name, dependency, commune, phone, address, pie_diagnoses, has_openings, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8)`,
      [
        data.name,
        data.dependency,
        data.commune,
        data.phone,
        data.address,
        data.pie_diagnoses,
        data.has_openings,
        req.user.id,
      ],
    );

    setFlash(
      req,
      'success',
      'Gracias. El colegio quedó pendiente de verificación. Lo revisaremos antes de publicarlo.',
    );
    res.redirect('/mi-espacio#aportes');
  } catch (error) {
    next(error);
  }
});

router.get('/encontrar/centros/nuevo', requireAuth, async (req, res, next) => {
  try {
    res.render('hospital-form', {
      title: 'Agregar centro de salud',
      pageKey: 'encontrar',
      values: { commune: req.user.commune || '', attention_type: 'Público' },
      errors: {},
      communes: await communeList(),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/encontrar/centros', requireAuth, async (req, res, next) => {
  try {
    const { data, errors, errorList } = parseForm(hospitalSchema, req.body);
    if (!data) {
      return res.status(422).render('hospital-form', {
        title: 'Agregar centro de salud',
        pageKey: 'encontrar',
        values: req.body,
        errors,
        communes: await communeList(),
        errorList,
      });
    }

    await one(
      `INSERT INTO hospitals
        (name, subtitle, commune, attention_type, phone, address, hours, fonasa, isapre, specialists, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending', $11)`,
      [
        data.name,
        data.subtitle,
        data.commune,
        data.attention_type,
        data.phone,
        data.address,
        data.hours,
        data.fonasa,
        data.isapre,
        data.specialists,
        req.user.id,
      ],
    );

    setFlash(
      req,
      'success',
      'Gracias. El centro de salud quedó pendiente de verificación. Lo revisaremos antes de publicarlo.',
    );
    res.redirect('/mi-espacio#aportes');
  } catch (error) {
    next(error);
  }
});

export default router;
