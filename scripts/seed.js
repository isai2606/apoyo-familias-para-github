import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import { one, query, transaction, closePool } from '../src/db/index.js';
import { migrate } from './migrate.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const seedPath = path.join(here, '..', 'data', 'seed.json');
const conditionsPath = path.join(here, '..', 'data', 'conditions.json');

function loadConditions() {
  const payload = JSON.parse(fs.readFileSync(conditionsPath, 'utf8'));
  return Array.isArray(payload) ? payload : payload.conditions || [];
}

function diagnosisParams(name, slug, profile = {}) {
  return [
    name,
    slug,
    profile.emoji || null,
    profile.summary || null,
    JSON.stringify(profile.signs || []),
    profile.red_flags || null,
    profile.first_step || null,
    profile.specialist || null,
    profile.age_range || null,
    profile.related || [],
    profile.case_example || null,
    profile.sort_order ?? 0,
  ];
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

export async function seed({ force = false } = {}) {
  await migrate();

  const data = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  const { count } = await one('SELECT count(*)::int AS count FROM users');
  if (count > 0 && !force) {
    await seedConditions({ migrateFirst: false });
    console.log(
      '[seed] La base ya tiene usuarios. No se toca nada, solo se actualizaron las fichas de condiciones. Usa FORCE_SEED=true para borrar y volver a sembrar.',
    );
    return;
  }

  await transaction(async (client) => {
    const txOne = async (text, params) => {
      const { rows } = await client.query(text, params);
      return rows[0] ?? null;
    };
    const txQuery = (text, params) => client.query(text, params);

    await client.query(`
      TRUNCATE TABLE
        session, comments, guide_situations, guides,
        specialists, schools, hospitals, benefits, laws,
        milestones, appointments, children,
        diagnoses, situations, users
      RESTART IDENTITY CASCADE
    `);

    const adminHash = await bcrypt.hash(config.adminPassword, 12);
    const demoHash = await bcrypt.hash(config.demoPassword, 12);

    const admin = await txOne(
      `INSERT INTO users (name, email, password_hash, role, commune)
       VALUES ($1, $2, $3, 'admin', $4) RETURNING id, email`,
      ['Administración', config.adminEmail, adminHash, 'La Pintana'],
    );

    const demo = await txOne(
      `INSERT INTO users (name, email, password_hash, role, commune)
       VALUES ($1, $2, $3, 'family', $4) RETURNING id, email`,
      ['Valentina', config.demoEmail, demoHash, 'La Pintana'],
    );

    const conditionProfiles = new Map(
      loadConditions().map((profile) => [profile.slug, profile]),
    );
    const diagnosisIds = new Map();
    for (const diagnosis of data.diagnoses) {
      const profile = conditionProfiles.get(diagnosis.slug) || {};
      const row = await txOne(
        `INSERT INTO diagnoses
          (name, slug, emoji, summary, signs, red_flags, first_step, specialist, age_range, related, case_example, sort_order)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id`,
        diagnosisParams(diagnosis.name, diagnosis.slug, profile),
      );
      diagnosisIds.set(diagnosis.name, row.id);
    }

    const situationIds = new Map();
    for (const situation of data.situations) {
      const row = await txOne(
        'INSERT INTO situations (name, slug, emoji) VALUES ($1, $2, $3) RETURNING id',
        [situation.name, situation.slug, situation.emoji],
      );
      situationIds.set(situation.name, row.id);
    }

    let commentCount = 0;
    for (const guide of data.guides) {
      const diagnosisId = guide.diagnosis ? diagnosisIds.get(guide.diagnosis) : null;
      if (guide.diagnosis && !diagnosisId) {
        throw new Error(`Diagnóstico no encontrado: ${guide.diagnosis}`);
      }
      const guideRow = await txOne(
        `INSERT INTO guides
          (slug, title, summary, type, diagnosis_id, specialty, content_html, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          guide.slug,
          guide.title,
          guide.summary,
          guide.type,
          diagnosisId,
          guide.specialty,
          guide.content_html,
          guide.sort_order,
        ],
      );

      for (const situationName of guide.situations) {
        const situationId = situationIds.get(situationName);
        if (!situationId) throw new Error(`Situación no encontrada: ${situationName}`);
        await txQuery(
          'INSERT INTO guide_situations (guide_id, situation_id) VALUES ($1, $2)',
          [guideRow.id, situationId],
        );
      }

      for (const [index, comment] of guide.comments.entries()) {
        await txQuery(
          `INSERT INTO comments (guide_id, author_name, body, status, created_at)
           VALUES ($1, $2, $3, 'visible', now() - ($4::int * interval '1 day'))`,
          [guideRow.id, comment.author, comment.body, index + 2],
        );
        commentCount += 1;
      }
    }

    for (const specialist of data.specialists) {
      const createdBy = specialist.status === 'pending' ? demo.id : null;
      await txQuery(
        `INSERT INTO specialists
          (name, specialty, commune, workplace, attention_type, phone, fonasa, isapre, status, created_by, verified_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          specialist.name,
          specialist.specialty,
          specialist.commune,
          specialist.workplace,
          specialist.attention_type,
          specialist.phone,
          specialist.fonasa,
          specialist.isapre,
          specialist.status,
          createdBy,
          specialist.status === 'verified' ? new Date() : null,
        ],
      );
    }

    for (const school of data.schools) {
      const createdBy = school.status === 'pending' ? demo.id : null;
      await txQuery(
        `INSERT INTO schools
          (name, dependency, commune, phone, pie_diagnoses, has_openings, status, created_by, verified_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          school.name,
          school.dependency,
          school.commune,
          school.phone,
          school.pie_diagnoses,
          school.has_openings,
          school.status,
          createdBy,
          school.status === 'verified' ? new Date() : null,
        ],
      );
    }

    for (const hospital of data.hospitals) {
      const createdBy = hospital.status === 'pending' ? demo.id : null;
      await txQuery(
        `INSERT INTO hospitals
          (name, subtitle, commune, attention_type, phone, hours, fonasa, isapre, specialists, status, created_by, verified_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          hospital.name,
          hospital.subtitle,
          hospital.commune,
          hospital.attention_type,
          hospital.phone,
          hospital.hours,
          hospital.fonasa,
          hospital.isapre,
          hospital.specialists,
          hospital.status,
          createdBy,
          hospital.status === 'verified' ? new Date() : null,
        ],
      );
    }

    for (const benefit of data.benefits) {
      await txQuery(
        `INSERT INTO benefits
          (name, scope, organization, description, links, category, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          benefit.name,
          benefit.scope,
          benefit.organization,
          benefit.description,
          JSON.stringify(benefit.links),
          benefit.category,
          benefit.sort_order,
        ],
      );
    }

    for (const law of data.laws) {
      await txQuery(
        `INSERT INTO laws
          (name, year, description, link_url, link_label, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          law.name,
          law.year,
          law.description,
          law.link_url,
          law.link_label,
          law.sort_order,
        ],
      );
    }

    const teaId = diagnosisIds.get('Trastorno del Espectro Autista');
    const adhdId = diagnosisIds.get('Déficit atencional / hiperactividad');

    const martina = await txOne(
      `INSERT INTO children (user_id, name, birthdate, diagnosis_id, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [
        demo.id,
        'Martina',
        '2019-03-15',
        teaId,
        'Le gustan los pictogramas y los audífonos con cancelación de ruido.',
      ],
    );
    const tomas = await txOne(
      `INSERT INTO children (user_id, name, birthdate, diagnosis_id, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [
        demo.id,
        'Tomás',
        '2016-07-10',
        adhdId,
        'Funciona muy bien con temporizadores y rutinas visuales.',
      ],
    );

    await txQuery(
      `INSERT INTO appointments (child_id, title, scheduled_on, specialist_name)
       VALUES ($1, $2, $3, $4), ($5, $6, $7, $8)`,
      [
        martina.id,
        'Control neurológico semestral',
        daysFromNow(34),
        'Dra. Carolina Muñoz',
        tomas.id,
        'Evaluación psicopedagógica',
        daysFromNow(27),
        'Ps. Rodrigo Vergara',
      ],
    );

    await txQuery(
      `INSERT INTO milestones (child_id, title, happened_on)
       VALUES
         ($1, $2, $3),
         ($1, $4, $5),
         ($6, $7, $8)`,
      [
        martina.id,
        'Primeras palabras con apoyo de PECS',
        daysFromNow(-97),
        'Durmió toda la noche sin despertar',
        daysFromNow(-111),
        tomas.id,
        'Terminó la tarea solo por primera vez con temporizador',
        daysFromNow(-90),
      ],
    );
  });

  console.log('[seed] Base de datos sembrada.');
  if (config.isProd) {
    console.log('[seed] Cuentas creadas con las variables ADMIN_EMAIL y DEMO_EMAIL.');
  } else {
    console.log(`[seed] Admin: ${config.adminEmail} / ${config.adminPassword}`);
    console.log(`[seed] Demo:  ${config.demoEmail} / ${config.demoPassword}`);
    console.log('[seed] Cambia estas claves en producción con ADMIN_PASSWORD y DEMO_PASSWORD.');
  }
}

export async function seedConditions({ migrateFirst = true } = {}) {
  if (migrateFirst) await migrate();
  const profiles = loadConditions();
  await transaction(async (client) => {
    for (const profile of profiles) {
      if (!profile.slug || !profile.name) continue;
      await client.query(
        `INSERT INTO diagnoses
          (name, slug, emoji, summary, signs, red_flags, first_step, specialist, age_range, related, case_example, sort_order)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name,
           emoji = EXCLUDED.emoji,
           summary = EXCLUDED.summary,
           signs = EXCLUDED.signs,
           red_flags = EXCLUDED.red_flags,
           first_step = EXCLUDED.first_step,
           specialist = EXCLUDED.specialist,
           age_range = EXCLUDED.age_range,
           related = EXCLUDED.related,
           case_example = EXCLUDED.case_example,
           sort_order = EXCLUDED.sort_order`,
        diagnosisParams(profile.name, profile.slug, profile),
      );
    }
  });
  console.log(`[conditions] ${profiles.length} fichas de condiciones actualizadas.`);
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  seed({ force: process.env.FORCE_SEED === 'true' })
    .then(() => closePool())
    .catch(async (error) => {
      console.error('[seed] Error:', error.message);
      await closePool().catch(() => {});
      process.exit(1);
    });
}
