import { many, one } from '../db/index.js';

const SELECT_GUIDE = `
  SELECT
    g.id,
    g.slug,
    g.title,
    g.summary,
    g.type,
    g.specialty,
    g.content_html,
    g.sort_order,
    g.diagnosis_id,
    d.name AS diagnosis_name,
    d.slug AS diagnosis_slug,
    d.emoji AS diagnosis_emoji,
    d.summary AS diagnosis_summary,
    d.red_flags AS diagnosis_red_flags,
    d.first_step AS diagnosis_first_step,
    d.specialist AS diagnosis_specialist,
    d.age_range AS diagnosis_age_range,
    d.case_example AS diagnosis_case_example,
    d.related AS diagnosis_related,
    COALESCE(
      json_agg(
        json_build_object('name', s.name, 'emoji', s.emoji)
        ORDER BY s.id
      ) FILTER (WHERE s.id IS NOT NULL),
      '[]'::json
    ) AS situations,
    (
      SELECT count(*)::int
      FROM comments c
      WHERE c.guide_id = g.id AND c.status = 'visible'
    ) AS comment_count
  FROM guides g
  LEFT JOIN diagnoses d ON d.id = g.diagnosis_id
  LEFT JOIN guide_situations gs ON gs.guide_id = g.id
  LEFT JOIN situations s ON s.id = gs.situation_id
`;

function deaccent(value) {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function listAllGuides(filters = {}) {
  const conditions = [];
  const params = [];
  const diagnosis = String(filters.diagnosis || '').trim();
  const situation = String(filters.situation || '').trim();
  const type = String(filters.type || '').trim();
  const search = String(filters.search || '').trim();

  if (diagnosis) {
    params.push(diagnosis);
    conditions.push(`d.name = $${params.length}`);
  }
  if (situation) {
    params.push(situation);
    conditions.push(
      `EXISTS (
        SELECT 1 FROM guide_situations gs2
        JOIN situations s2 ON s2.id = gs2.situation_id
        WHERE gs2.guide_id = g.id AND s2.name = $${params.length}
      )`,
    );
  }
  if (type) {
    params.push(type);
    conditions.push(`g.type = $${params.length}`);
  }
  if (search) {
    params.push(`%${deaccent(search)}%`);
    const idx = params.length;
    const normalized = (column) =>
      `translate(lower(${column}), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc')`;
    conditions.push(`(
      ${normalized('g.title')} LIKE $${idx}
      OR ${normalized('g.summary')} LIKE $${idx}
      OR ${normalized("COALESCE(d.name, '')")} LIKE $${idx}
      OR ${normalized('g.type')} LIKE $${idx}
      OR EXISTS (
        SELECT 1 FROM guide_situations gs3
        JOIN situations s3 ON s3.id = gs3.situation_id
        WHERE gs3.guide_id = g.id AND ${normalized('s3.name')} LIKE $${idx}
      )
    )`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return many(
    `${SELECT_GUIDE} ${where} GROUP BY g.id, d.id, d.name ORDER BY g.sort_order`,
    params,
  );
}

export function listFeaturedGuides(limit = 3) {
  return many(`${SELECT_GUIDE} GROUP BY g.id, d.id, d.name ORDER BY g.sort_order LIMIT $1`, [limit]);
}

export function listGuidesForDiagnosis(diagnosisId, limit = 4) {
  return many(
    `${SELECT_GUIDE}
     WHERE g.diagnosis_id = $1 OR g.diagnosis_id IS NULL
     GROUP BY g.id, d.id, d.name
     ORDER BY (g.diagnosis_id = $1) DESC, g.sort_order
     LIMIT $2`,
    [diagnosisId, limit],
  );
}

export function listGuidesForCondition(diagnosisId, limit = 12) {
  return many(
    `${SELECT_GUIDE}
     WHERE g.diagnosis_id = $1
     GROUP BY g.id, d.id, d.name
     ORDER BY g.sort_order
     LIMIT $2`,
    [diagnosisId, limit],
  );
}

export function getGuideBySlug(slug) {
  return one(`${SELECT_GUIDE} WHERE g.slug = $1 GROUP BY g.id, d.id, d.name`, [slug]);
}

export function getGuideById(id) {
  return one(`${SELECT_GUIDE} WHERE g.id = $1 GROUP BY g.id, d.id, d.name`, [id]);
}

export async function getNeighborGuides(sortOrder) {
  const [previous, next] = await Promise.all([
    one(
      'SELECT slug, title FROM guides WHERE sort_order < $1 ORDER BY sort_order DESC LIMIT 1',
      [sortOrder],
    ),
    one(
      'SELECT slug, title FROM guides WHERE sort_order > $1 ORDER BY sort_order ASC LIMIT 1',
      [sortOrder],
    ),
  ]);
  return { previous, next };
}
