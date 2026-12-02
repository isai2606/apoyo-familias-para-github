import { Router } from 'express';
import { many, one, query } from '../db/index.js';
import { listGuidesForDiagnosis } from '../lib/guide-queries.js';
import {
  appointmentSchema,
  childSchema,
  milestoneSchema,
  parseForm,
} from '../lib/validation.js';
import { requireAuth } from '../middleware/auth.js';
import { setFlash } from '../middleware/flash.js';

const router = Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const [children, diagnoses, upcoming, contributions] = await Promise.all([
      many(
        `SELECT
           ch.id, ch.name, ch.birthdate, ch.notes,
           d.name AS diagnosis_name,
           (SELECT count(*)::int FROM milestones m WHERE m.child_id = ch.id) AS milestone_count,
           na.title AS next_appointment_title,
           na.scheduled_on AS next_appointment_date
         FROM children ch
         LEFT JOIN diagnoses d ON d.id = ch.diagnosis_id
         LEFT JOIN LATERAL (
           SELECT title, scheduled_on
           FROM appointments
           WHERE child_id = ch.id AND scheduled_on >= CURRENT_DATE
           ORDER BY scheduled_on ASC
           LIMIT 1
         ) na ON true
         WHERE ch.user_id = $1
         ORDER BY ch.name`,
        [req.user.id],
      ),
      many('SELECT id, name FROM diagnoses ORDER BY name'),
      many(
        `SELECT a.*, ch.name AS child_name
         FROM appointments a
         JOIN children ch ON ch.id = a.child_id
         WHERE ch.user_id = $1 AND a.scheduled_on >= CURRENT_DATE
         ORDER BY a.scheduled_on ASC
         LIMIT 6`,
        [req.user.id],
      ),
      many(
        `SELECT 'Especialista' AS kind, id, name, status, address, created_at
         FROM specialists WHERE created_by = $1
         UNION ALL
         SELECT 'Colegio' AS kind, id, name, status, address, created_at
         FROM schools WHERE created_by = $1
         UNION ALL
         SELECT 'Centro de salud' AS kind, id, name, status, address, created_at
         FROM hospitals WHERE created_by = $1
         ORDER BY created_at DESC`,
        [req.user.id],
      ),
    ]);

    res.render('dashboard', {
      title: 'Mi espacio',
      pageKey: 'mi-espacio',
      children,
      diagnoses,
      upcoming,
      contributions,
    });
  } catch (error) {
    next(error);
  }
});

async function loadChild(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return next();
    const child = await one(
      `SELECT ch.*, d.name AS diagnosis_name
       FROM children ch
       LEFT JOIN diagnoses d ON d.id = ch.diagnosis_id
       WHERE ch.id = $1`,
      [id],
    );
    if (!child) return next();
    if (child.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).render('error', {
        title: 'Acceso restringido',
        status: 403,
        message: 'No puedes ver la ficha de un niño o niña de otra familia.',
      });
    }
    req.child = child;
    next();
  } catch (error) {
    next(error);
  }
}

router.get('/hijos/:id', loadChild, async (req, res, next) => {
  try {
    const [appointments, milestones, diagnoses, guides] = await Promise.all([
      many(
        `SELECT *, (scheduled_on >= CURRENT_DATE) AS is_upcoming
         FROM appointments
         WHERE child_id = $1
         ORDER BY scheduled_on DESC`,
        [req.child.id],
      ),
      many(
        `SELECT * FROM milestones
         WHERE child_id = $1
         ORDER BY happened_on DESC`,
        [req.child.id],
      ),
      many('SELECT id, name FROM diagnoses ORDER BY name'),
      req.child.diagnosis_id
        ? listGuidesForDiagnosis(req.child.diagnosis_id, 4)
        : many(
            `SELECT g.id, g.slug, g.title, g.summary, g.type
             FROM guides g ORDER BY g.sort_order LIMIT 4`,
          ),
    ]);

    res.render('child', {
      title: `${req.child.name} — ficha`,
      pageKey: 'mi-espacio',
      child: req.child,
      appointments,
      milestones,
      diagnoses,
      guides,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/hijos', async (req, res, next) => {
  try {
    const { data, errorList } = parseForm(childSchema, req.body);
    if (!data) {
      setFlash(req, 'danger', errorList[0] || 'Revisa los datos del niño o niña.');
      return res.redirect('/mi-espacio');
    }
    const child = await one(
      `INSERT INTO children (user_id, name, birthdate, diagnosis_id, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [req.user.id, data.name, data.birthdate, data.diagnosis_id, data.notes],
    );
    setFlash(req, 'success', `Agregaste a ${data.name} a tu panel.`);
    res.redirect(`/mi-espacio/hijos/${child.id}`);
  } catch (error) {
    next(error);
  }
});

router.post('/hijos/:id/hitos', loadChild, async (req, res, next) => {
  try {
    const { data, errorList } = parseForm(milestoneSchema, req.body);
    if (!data) {
      setFlash(req, 'danger', errorList[0] || 'Revisa los datos del hito.');
      return res.redirect(`/mi-espacio/hijos/${req.child.id}`);
    }
    await query(
      'INSERT INTO milestones (child_id, title, happened_on) VALUES ($1, $2, $3)',
      [req.child.id, data.title, data.happened_on],
    );
    setFlash(req, 'success', 'Hito guardado.');
    res.redirect(`/mi-espacio/hijos/${req.child.id}#hitos`);
  } catch (error) {
    next(error);
  }
});

router.post('/hijos/:id/controles', loadChild, async (req, res, next) => {
  try {
    const { data, errorList } = parseForm(appointmentSchema, req.body);
    if (!data) {
      setFlash(req, 'danger', errorList[0] || 'Revisa los datos del control.');
      return res.redirect(`/mi-espacio/hijos/${req.child.id}`);
    }
    await query(
      `INSERT INTO appointments (child_id, title, scheduled_on, specialist_name)
       VALUES ($1, $2, $3, $4)`,
      [req.child.id, data.title, data.scheduled_on, data.specialist_name],
    );
    setFlash(req, 'success', 'Control agendado.');
    res.redirect(`/mi-espacio/hijos/${req.child.id}#controles`);
  } catch (error) {
    next(error);
  }
});

router.post('/hijos/:id/hitos/:milestoneId/eliminar', loadChild, async (req, res, next) => {
  try {
    await query('DELETE FROM milestones WHERE id = $1 AND child_id = $2', [
      Number(req.params.milestoneId),
      req.child.id,
    ]);
    setFlash(req, 'info', 'Hito eliminado.');
    res.redirect(`/mi-espacio/hijos/${req.child.id}#hitos`);
  } catch (error) {
    next(error);
  }
});

router.post(
  '/hijos/:id/controles/:appointmentId/eliminar',
  loadChild,
  async (req, res, next) => {
    try {
      await query('DELETE FROM appointments WHERE id = $1 AND child_id = $2', [
        Number(req.params.appointmentId),
        req.child.id,
      ]);
      setFlash(req, 'info', 'Control eliminado.');
      res.redirect(`/mi-espacio/hijos/${req.child.id}#controles`);
    } catch (error) {
      next(error);
    }
  },
);

router.post('/hijos/:id/eliminar', loadChild, async (req, res, next) => {
  try {
    await query('DELETE FROM children WHERE id = $1 AND user_id = $2', [
      req.child.id,
      req.user.id,
    ]);
    setFlash(req, 'info', `Eliminaste la ficha de ${req.child.name}.`);
    res.redirect('/mi-espacio');
  } catch (error) {
    next(error);
  }
});

export default router;
