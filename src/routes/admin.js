import { Router } from 'express';
import { many, one, query } from '../db/index.js';
import { communeCenter } from '../lib/geo.js';
import { locationSchema, parseForm, roleSchema } from '../lib/validation.js';
import { requireAdmin } from '../middleware/auth.js';
import { setFlash } from '../middleware/flash.js';

const router = Router();

router.use(requireAdmin);

function safeAdminReturn(value, fallback = '/gestion') {
  const text = String(value || '');
  if (!text.startsWith('/gestion') || text.startsWith('//') || text.includes('\\')) return fallback;
  return text;
}

const sections = {
  especialistas: {
    table: 'specialists',
    label: 'especialista',
    title: 'Especialista',
    emoji: '🩺',
    path: '/gestion/especialistas',
  },
  colegios: {
    table: 'schools',
    label: 'colegio',
    title: 'Colegio',
    emoji: '🏫',
    path: '/gestion/colegios',
  },
  centros: {
    table: 'hospitals',
    label: 'centro de salud',
    title: 'Centro de salud',
    emoji: '🏥',
    path: '/gestion/centros',
  },
};

async function moderateStatus(req, res, next, section, status) {
  try {
    const config = sections[section];
    const id = Number(req.params.id);
    if (!config || !Number.isInteger(id)) return next();

    if (status === 'delete') {
      await query(`DELETE FROM ${config.table} WHERE id = $1`, [id]);
      setFlash(req, 'info', `Eliminaste el ${config.label}.`);
    } else {
      const row = await one(`SELECT lat, lng FROM ${config.table} WHERE id = $1`, [id]);
      if (!row) return next();

      await query(
        `UPDATE ${config.table}
         SET status = $1, verified_at = CASE WHEN $1 = 'verified' THEN now() ELSE NULL END
         WHERE id = $2`,
        [status, id],
      );

      if (status === 'verified') {
        const hasCoords = row.lat != null && row.lng != null;
        setFlash(
          req,
          hasCoords ? 'success' : 'warning',
          hasCoords
            ? `El ${config.label} quedó verificado y visible con el sello oficial.`
            : `El ${config.label} quedó verificado, pero sin ubicación exacta: el mapa usará el centro de la comuna.`,
        );
      } else {
        setFlash(req, 'warning', `El ${config.label} quedó rechazado y ya no se muestra al público.`);
      }
    }
    res.redirect(safeAdminReturn(req.body.back, config.path));
  } catch (error) {
    next(error);
  }
}

router.get('/', async (req, res, next) => {
  try {
    const [counts, pendingSpecialists, pendingSchools, pendingCenters, recentComments] =
      await Promise.all([
        one(`
          SELECT
            (SELECT count(*)::int FROM specialists WHERE status = 'pending') AS specialists,
            (SELECT count(*)::int FROM schools WHERE status = 'pending') AS schools,
            (SELECT count(*)::int FROM hospitals WHERE status = 'pending') AS hospitals,
            (SELECT count(*)::int FROM comments WHERE status = 'hidden') AS hidden_comments,
            (SELECT count(*)::int FROM comments WHERE status = 'visible') AS visible_comments,
            (SELECT count(*)::int FROM users) AS users,
            (SELECT count(*)::int FROM guides) AS guides
        `),
        many(
          `SELECT s.*, u.name AS creator_name
           FROM specialists s LEFT JOIN users u ON u.id = s.created_by
           WHERE s.status = 'pending' ORDER BY s.created_at DESC LIMIT 5`,
        ),
        many(
          `SELECT s.*, u.name AS creator_name
           FROM schools s LEFT JOIN users u ON u.id = s.created_by
           WHERE s.status = 'pending' ORDER BY s.created_at DESC LIMIT 5`,
        ),
        many(
          `SELECT h.*, u.name AS creator_name
           FROM hospitals h LEFT JOIN users u ON u.id = h.created_by
           WHERE h.status = 'pending' ORDER BY h.created_at DESC LIMIT 5`,
        ),
        many(
          `SELECT c.*, g.title AS guide_title, g.slug
           FROM comments c JOIN guides g ON g.id = c.guide_id
           ORDER BY c.created_at DESC LIMIT 6`,
        ),
      ]);

    res.render('admin/index', {
      title: 'Gestión',
      pageKey: 'gestion',
      counts,
      pendingSpecialists,
      pendingSchools,
      pendingCenters,
      recentComments,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/especialistas', async (req, res, next) => {
  try {
    const specialists = await many(
      `SELECT s.*, u.name AS creator_name
       FROM specialists s LEFT JOIN users u ON u.id = s.created_by
       ORDER BY (s.status = 'pending') DESC, s.created_at DESC`,
    );
    res.render('admin/specialists', {
      title: 'Verificar especialistas',
      pageKey: 'gestion',
      specialists,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/colegios', async (req, res, next) => {
  try {
    const schools = await many(
      `SELECT s.*, u.name AS creator_name
       FROM schools s LEFT JOIN users u ON u.id = s.created_by
       ORDER BY (s.status = 'pending') DESC, s.created_at DESC`,
    );
    res.render('admin/schools', {
      title: 'Verificar colegios',
      pageKey: 'gestion',
      schools,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/centros', async (req, res, next) => {
  try {
    const hospitals = await many(
      `SELECT h.*, u.name AS creator_name
       FROM hospitals h LEFT JOIN users u ON u.id = h.created_by
       ORDER BY (h.status = 'pending') DESC, h.created_at DESC`,
    );
    res.render('admin/hospitals', {
      title: 'Verificar centros de salud',
      pageKey: 'gestion',
      hospitals,
    });
  } catch (error) {
    next(error);
  }
});

/* Ficha de revisión: datos completos + mapa para fijar la ubicación exacta. */
router.get('/:section/:id', async (req, res, next) => {
  try {
    const section = String(req.params.section || '');
    const config = sections[section];
    const id = Number(req.params.id);
    if (!config || !Number.isInteger(id)) return next();

    const record = await one(
      `SELECT r.*, u.name AS creator_name, u.email AS creator_email
       FROM ${config.table} r
       LEFT JOIN users u ON u.id = r.created_by
       WHERE r.id = $1`,
      [id],
    );
    if (!record) return next();

    res.render('admin/review', {
      title: `Revisar ${config.label}`,
      pageKey: 'gestion',
      section,
      config,
      record,
      fallback: communeCenter(record.commune),
      needsMap: true,
      scripts: ['/js/admin-map.js'],
    });
  } catch (error) {
    next(error);
  }
});

router.get('/comentarios', async (req, res, next) => {
  try {
    const comments = await many(
      `SELECT c.*, g.title AS guide_title, g.slug, u.name AS user_name
       FROM comments c
       JOIN guides g ON g.id = c.guide_id
       LEFT JOIN users u ON u.id = c.user_id
       ORDER BY (c.status = 'hidden') DESC, c.created_at DESC`,
    );
    res.render('admin/comments', {
      title: 'Moderar comentarios',
      pageKey: 'gestion',
      comments,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/usuarios', async (req, res, next) => {
  try {
    const [users, counts] = await Promise.all([
      many(
        `SELECT u.id, u.name, u.email, u.role, u.commune, u.created_at,
                (SELECT count(*)::int FROM comments c WHERE c.user_id = u.id) AS comments
         FROM users u
         ORDER BY (u.role = 'admin') DESC, u.name`,
      ),
      one(`
        SELECT
          (SELECT count(*)::int FROM users WHERE role = 'family') AS families,
          (SELECT count(*)::int FROM users WHERE role = 'admin') AS admins
      `),
    ]);
    res.render('admin/users', {
      title: 'Usuarios y roles',
      pageKey: 'gestion',
      users,
      counts,
    });
  } catch (error) {
    next(error);
  }
});

/* Guarda dirección, coordenadas y nota interna antes de verificar o rechazar. */
router.post('/:section/:id/ubicacion', async (req, res, next) => {
  try {
    const section = String(req.params.section || '');
    const config = sections[section];
    const id = Number(req.params.id);
    if (!config || !Number.isInteger(id)) return next();

    const { data, errorList } = parseForm(locationSchema, req.body);
    if (!data) {
      setFlash(req, 'danger', errorList[0] || 'Revisa la dirección o las coordenadas.');
      return res.redirect(`${config.path}/${id}`);
    }

    await query(
      `UPDATE ${config.table}
       SET address = $1, lat = $2, lng = $3, review_note = $4
       WHERE id = $5`,
      [data.address, data.lat, data.lng, data.review_note, id],
    );
    setFlash(req, 'success', 'Ubicación guardada. Ya puedes verificar la ficha.');
    res.redirect(`${config.path}/${id}`);
  } catch (error) {
    next(error);
  }
});

router.post('/especialistas/:id/verificar', (req, res, next) =>
  moderateStatus(req, res, next, 'especialistas', 'verified'),
);
router.post('/especialistas/:id/rechazar', (req, res, next) =>
  moderateStatus(req, res, next, 'especialistas', 'rejected'),
);
router.post('/especialistas/:id/eliminar', (req, res, next) =>
  moderateStatus(req, res, next, 'especialistas', 'delete'),
);

router.post('/colegios/:id/verificar', (req, res, next) =>
  moderateStatus(req, res, next, 'colegios', 'verified'),
);
router.post('/colegios/:id/rechazar', (req, res, next) =>
  moderateStatus(req, res, next, 'colegios', 'rejected'),
);
router.post('/colegios/:id/eliminar', (req, res, next) =>
  moderateStatus(req, res, next, 'colegios', 'delete'),
);

router.post('/centros/:id/verificar', (req, res, next) =>
  moderateStatus(req, res, next, 'centros', 'verified'),
);
router.post('/centros/:id/rechazar', (req, res, next) =>
  moderateStatus(req, res, next, 'centros', 'rejected'),
);
router.post('/centros/:id/eliminar', (req, res, next) =>
  moderateStatus(req, res, next, 'centros', 'delete'),
);

router.post('/comentarios/:id/ocultar', async (req, res, next) => {
  try {
    await query(`UPDATE comments SET status = 'hidden' WHERE id = $1`, [
      Number(req.params.id),
    ]);
    setFlash(req, 'warning', 'Comentario oculto del público.');
    res.redirect(safeAdminReturn(req.body.back, '/gestion/comentarios'));
  } catch (error) {
    next(error);
  }
});

router.post('/comentarios/:id/mostrar', async (req, res, next) => {
  try {
    await query(`UPDATE comments SET status = 'visible' WHERE id = $1`, [
      Number(req.params.id),
    ]);
    setFlash(req, 'success', 'Comentario visible nuevamente.');
    res.redirect(safeAdminReturn(req.body.back, '/gestion/comentarios'));
  } catch (error) {
    next(error);
  }
});

router.post('/comentarios/:id/eliminar', async (req, res, next) => {
  try {
    await query('DELETE FROM comments WHERE id = $1', [Number(req.params.id)]);
    setFlash(req, 'info', 'Comentario eliminado.');
    res.redirect(safeAdminReturn(req.body.back, '/gestion/comentarios'));
  } catch (error) {
    next(error);
  }
});

router.post('/usuarios/:id/rol', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { data, errorList } = parseForm(roleSchema, req.body);
    if (!data || !Number.isInteger(id)) {
      setFlash(req, 'danger', errorList[0] || 'Rol inválido.');
      return res.redirect('/gestion/usuarios');
    }
    if (id === Number(req.user.id)) {
      setFlash(req, 'danger', 'No puedes cambiar tu propio rol.');
      return res.redirect('/gestion/usuarios');
    }
    await query('UPDATE users SET role = $1 WHERE id = $2', [data.role, id]);
    setFlash(req, 'success', `Rol actualizado a ${data.role === 'admin' ? 'administrador' : 'familia'}.`);
    res.redirect('/gestion/usuarios');
  } catch (error) {
    next(error);
  }
});

export default router;
