import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { slugify } from '../src/lib/format.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const demoDir =
  process.env.DEMO_DIR ||
  'C:\\Users\\isail\\OneDrive\\Desktop\\apoyo_familias_demo_v10';
const outputPath = path.join(root, 'data', 'seed.json');

function read(file) {
  return fs.readFileSync(path.join(demoDir, file), 'utf8');
}

function clean(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function stripEmoji(value) {
  return clean(value).replace(/^[^\p{L}\p{N}]+/u, '').trim();
}

function cleanPhone(value) {
  return clean(value).replace(/^📞\s*/u, '').trim();
}

function rewriteLinks(html) {
  const pages = {
    'index.html': '/',
    'login.html': '/login',
    'dashboard.html': '/dashboard',
    'guias.html': '/guias',
    'pictogramas.html': '/pictogramas',
    'beneficios.html': '/beneficios',
    'especialistas.html': '/red-apoyo',
    'hospitales.html': '/hospitales',
  };

  return html.replace(/href="([^"]+)"/g, (match, href) => {
    if (/^(https?:|mailto:|tel:|#|data:)/.test(href)) return match;

    const [base, hash] = href.split('#');
    let next = pages[base];
    if (!next && /^guia-\d+\.html$/.test(base)) {
      next = `/guias/${base.replace(/\.html$/, '')}`;
    }
    if (!next) return match;
    return `href="${next}${hash ? `#${hash}` : ''}"`;
  });
}

function extractGuides() {
  const $ = load(read('guias.html'));

  const diagnoses = $('select')
    .first()
    .find('option[value!=""]')
    .map((_, option) => ({
      name: clean($(option).attr('value')),
      slug: slugify($(option).attr('value')),
    }))
    .get();

  const situations = $('select')
    .eq(1)
    .find('option[value!=""]')
    .map((_, option) => {
      const name = clean($(option).attr('value'));
      const label = clean($(option).text());
      const emoji = label.split(' ')[0];
      return { name, slug: slugify(name), emoji };
    })
    .get();

  const guides = [];
  $('.guia-item').each((index, element) => {
    const card = $(element);
    const href = card.find('a.card-link').attr('href') || `guia-${index + 1}.html`;
    const slug = href.replace(/\.html$/, '');
    const title = clean(card.find('h5').first().text());
    const summary = clean(card.find('p').first().text());
    const type = clean(card.attr('data-tipo'));
    const diagnosisName = clean(card.attr('data-dx')) || null;
    const guideSituations = String(card.attr('data-sit') || '')
      .split('|')
      .map((value) => clean(value))
      .filter(Boolean);
    const specialtyBadge = card.find('.badge-ods3').first();
    const specialty = specialtyBadge.length ? stripEmoji(specialtyBadge.text()) : null;

    const page = load(read(href));
    const guideCard = page('.container .card.p-4').first();
    const rule = guideCard.find('hr').first();
    let contentHtml = '';
    if (rule.length) {
      rule.nextAll().each((_, node) => {
        contentHtml += page.html(node);
      });
    }
    contentHtml = rewriteLinks(contentHtml).trim();

    const comments = [];
    page('.container .d-flex.mb-3').each((_, node) => {
      const wrapper = page(node);
      const body = clean(wrapper.find('.card p').first().text());
      const author = clean(wrapper.find('.card strong').first().text());
      if (!body || !author) return;
      comments.push({
        author,
        body,
        avatar: clean(wrapper.find('.avatar').first().text()) || author.slice(0, 1).toUpperCase(),
      });
    });

    guides.push({
      slug,
      title,
      summary,
      type,
      diagnosis: diagnosisName,
      situations: guideSituations,
      specialty,
      content_html: contentHtml,
      sort_order: index + 1,
      comments,
    });
  });

  return { diagnoses, situations, guides };
}

function extractSpecialists() {
  const $ = load(read('especialistas.html'));
  return $('#especialistas .card.specialist-card')
    .map((_, element) => {
      const card = $(element);
      const chips = card
        .find('.chip')
        .map((__, chip) => clean($(chip).text()))
        .get();
      const commune = chips.find((chip) => chip.startsWith('📍')) || '';
      const workplaces = chips.filter((chip) => chip.startsWith('🏥'));
      const attention = chips.filter((chip) => chip.includes('🏛️') || chip.includes('🔒'));
      const status = card.find('.badge-oficial').length
        ? 'verified'
        : card.find('.badge-pendiente').length
          ? 'pending'
          : 'pending';
      const phone = card.find('a[href^="tel:"]').first().text();

      return {
        name: clean(card.find('strong.d-block').first().text()),
        specialty: clean(card.find('.text-muted.small').first().text()),
        commune: stripEmoji(commune),
        workplace: workplaces.map(stripEmoji).join(', ') || null,
        attention_type:
          attention.some((chip) => chip.includes('🏛️')) &&
          attention.some((chip) => chip.includes('🔒'))
            ? 'Público y privado'
            : attention.some((chip) => chip.includes('🏛️'))
              ? 'Público'
              : attention.some((chip) => chip.includes('🔒'))
                ? 'Privado'
                : 'Público',
        phone: cleanPhone(phone) || null,
        fonasa: chips.some((chip) => /Fonasa\s*✓/.test(chip)),
        isapre: chips.some((chip) => /Isapre\s*✓/.test(chip)),
        status,
      };
    })
    .get();
}

function extractSchools() {
  const $ = load(read('especialistas.html'));
  return $('#colegios .card.specialist-card')
    .map((_, element) => {
      const card = $(element);
      const chips = card
        .find('.chip')
        .map((__, chip) => clean($(chip).text()))
        .get();
      const status = card.find('.badge-oficial').length
        ? 'verified'
        : card.find('.badge-pendiente').length
          ? 'pending'
          : 'pending';

      return {
        name: clean(card.find('strong.d-block').first().text()),
        dependency: clean(card.find('.text-muted.small').first().text()),
        commune: stripEmoji(chips.find((chip) => chip.startsWith('📍')) || ''),
        phone: cleanPhone(card.find('a[href^="tel:"]').first().text()) || null,
        pie_diagnoses: chips
          .filter((chip) => chip.startsWith('PIE:'))
          .map((chip) => stripEmoji(chip.replace('PIE:', ''))),
        has_openings: chips.some((chip) => /Cupos 2026\s*✓/.test(chip)),
        status,
      };
    })
    .get();
}

function extractHospitals() {
  const $ = load(read('hospitales.html'));
  return $('.card.specialist-card')
    .map((_, element) => {
      const card = $(element);
      const chips = card
        .find('.chip')
        .map((__, chip) => clean($(chip).text()))
        .get();
      const attention = chips.filter((chip) => chip.includes('🏛️') || chip.includes('🔒'));
      const status = card.find('.badge-oficial').length
        ? 'verified'
        : card.find('.badge-pendiente').length
          ? 'pending'
          : 'pending';

      return {
        name: clean(card.find('strong.d-block').first().text()),
        subtitle: clean(card.find('.text-muted.small').first().text()) || null,
        commune: stripEmoji(chips.find((chip) => chip.startsWith('📍')) || ''),
        attention_type:
          attention.some((chip) => chip.includes('🏛️')) &&
          attention.some((chip) => chip.includes('🔒'))
            ? 'Público y privado'
            : attention.some((chip) => chip.includes('🏛️'))
              ? 'Público'
              : attention.some((chip) => chip.includes('🔒'))
                ? 'Privado'
                : 'Público',
        phone: cleanPhone(card.find('a[href^="tel:"]').first().text()) || null,
        hours:
          chips
            .filter((chip) => chip.startsWith('🕐'))
            .map(stripEmoji)
            .join(' · ') || null,
        fonasa: chips.some((chip) => /Fonasa\s*✓/.test(chip)),
        isapre: chips.some((chip) => /Isapre\s*✓/.test(chip)),
        specialists:
          chips
            .filter((chip) => chip.startsWith('🩺'))
            .map(stripEmoji)
            .join(' · ') || null,
        status,
      };
    })
    .get();
}

function extractBenefitsAndLaws() {
  const $ = load(read('beneficios.html'));

  const benefitHeading = $('h3').first();
  const scholarshipHeading = $('h4')
    .filter((_, element) => clean($(element).text()).includes('Becas'))
    .first();
  const lawHeading = $('h4')
    .filter((_, element) => clean($(element).text()).includes('Leyes'))
    .first();

  function extractCards(heading, category) {
    const row = heading.nextAll('.row').first();
    const cards = [];
    row.find('.card').each((_, element) => {
      const card = $(element);
      const links = card
        .find('a')
        .map((__, link) => ({
          url: $(link).attr('href') || '',
          label: clean($(link).text()),
        }))
        .get()
        .filter((link) => link.url);
      cards.push({
        name: clean(card.find('h5').first().text()),
        scope: clean(card.find('.badge').first().text()),
        organization: clean(card.find('small.text-muted').first().text()) || null,
        description: clean(card.find('p').first().text()),
        links: links.map((link) => ({
          ...link,
          url:
            link.url === '#'
              ? null
              : rewriteLinks(`href="${link.url}"`).replace(/^href="|"$/g, ''),
        })),
        category,
        sort_order: cards.length + 1,
      });
    });
    return cards;
  }

  const benefits = [
    ...extractCards(benefitHeading, 'beneficio'),
    ...extractCards(scholarshipHeading, 'beca'),
  ];

  const laws = [];
  const lawRow = lawHeading.nextAll('.row').first();
  lawRow.find('.card').each((index, element) => {
    const card = $(element);
    const link = card.find('a').first();
    const year = clean(card.find('h5 .text-muted').first().text()).replace(/[()]/g, '');
    laws.push({
      name: clean(card.find('h5').first().text()).replace(/\s*\(\d{4}\)\s*$/, ''),
      year: year || null,
      description: clean(card.find('p').first().text()),
      link_url: link.attr('href') || null,
      link_label: clean(link.text()) || null,
      sort_order: index + 1,
    });
  });

  return { benefits, laws };
}

const { diagnoses, situations, guides } = extractGuides();
const { benefits, laws } = extractBenefitsAndLaws();
const payload = {
  generated_at: new Date().toISOString(),
  source: demoDir,
  diagnoses,
  situations,
  guides,
  specialists: extractSpecialists(),
  schools: extractSchools(),
  hospitals: extractHospitals(),
  benefits,
  laws,
};

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(payload, null, 2), 'utf8');

console.log('[extract] seed.json generado:', outputPath);
console.log(
  `[extract] ${guides.length} guías, ${payload.specialists.length} especialistas, ` +
    `${payload.schools.length} colegios, ${payload.hospitals.length} hospitales, ` +
    `${benefits.length} beneficios/becas, ${laws.length} leyes, ` +
    `${guides.reduce((total, guide) => total + guide.comments.length, 0)} comentarios.`,
);
