import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const conditionsPath = path.join(root, 'data', 'conditions.json');
const docsDir = path.join(root, 'docs');

const payload = JSON.parse(fs.readFileSync(conditionsPath, 'utf8'));
const conditions = Array.isArray(payload) ? payload : payload.conditions || [];
const bySlug = new Map(conditions.map((condition) => [condition.slug, condition]));

function relatedLabel(slugs = []) {
  return slugs
    .map((slug) => {
      const related = bySlug.get(slug);
      return related ? `${related.name} (\`${slug}\`)` : `\`${slug}\``;
    })
    .join(', ');
}

function csvCell(value) {
  const text = String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .trim();
  return /[",;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const markdown = [];
markdown.push('# Planilla de condiciones — Apoyo Familias');
markdown.push('');
markdown.push(
  '> Borrador educativo para revisión clínica. No reemplaza evaluación, diagnóstico ni tratamiento profesional.',
);
markdown.push('');
markdown.push(
  'Esta planilla es la fuente de contenido de la sección `/condiciones`. Para actualizarla, edita `data/conditions.json` y vuelve a ejecutar `npm run conditions:export`.',
);
markdown.push('');
markdown.push('## Índice');
markdown.push('');
for (const condition of conditions) {
  markdown.push(`- ${condition.emoji || '•'} ${condition.name}`);
}
markdown.push('');

for (const condition of conditions) {
  markdown.push(`## ${condition.emoji || '•'} ${condition.name}`);
  markdown.push('');
  markdown.push(`- **Slug:** \`${condition.slug}\``);
  markdown.push(`- **Edad orientativa:** ${condition.age_range || '—'}`);
  markdown.push(`- **Qué es:** ${condition.summary || '—'}`);
  markdown.push('- **Señales frecuentes:**');
  for (const sign of condition.signs || []) {
    markdown.push(`  - ${sign}`);
  }
  if (!(condition.signs || []).length) markdown.push('  - —');
  markdown.push(`- **Cuándo consultar:** ${condition.red_flags || '—'}`);
  markdown.push(`- **Primer paso:** ${condition.first_step || '—'}`);
  markdown.push(`- **Especialista de referencia:** ${condition.specialist || '—'}`);
  markdown.push(`- **Caso ilustrativo:** ${condition.case_example || '—'}`);
  markdown.push(
    `- **Condiciones relacionadas:** ${relatedLabel(condition.related) || '—'}`,
  );
  markdown.push('');
}

fs.mkdirSync(docsDir, { recursive: true });
fs.writeFileSync(path.join(docsDir, 'planilla-condiciones.md'), markdown.join('\n'), 'utf8');

const csvRows = [
  [
    'Nombre',
    'Slug',
    'Edad orientativa',
    'Qué es',
    'Señales frecuentes',
    'Cuándo consultar',
    'Primer paso',
    'Especialista de referencia',
    'Caso ilustrativo',
    'Condiciones relacionadas',
  ],
];
for (const condition of conditions) {
  csvRows.push([
    condition.name,
    condition.slug,
    condition.age_range || '',
    condition.summary || '',
    (condition.signs || []).join(' | '),
    condition.red_flags || '',
    condition.first_step || '',
    condition.specialist || '',
    condition.case_example || '',
    relatedLabel(condition.related),
  ]);
}
const csv = csvRows.map((row) => row.map(csvCell).join(';')).join('\r\n');
fs.writeFileSync(path.join(docsDir, 'planilla-condiciones.csv'), `\uFEFF${csv}\r\n`, 'utf8');

console.log(
  `[conditions] Planilla exportada a docs/planilla-condiciones.md y docs/planilla-condiciones.csv (${conditions.length} condiciones).`,
);
