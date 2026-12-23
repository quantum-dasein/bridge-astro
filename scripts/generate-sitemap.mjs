import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SITE = 'https://www.bridgeconsult.uz';
const NEWS_DIR = path.join(ROOT, 'src', 'content', 'news');
const PROJECTS_FILE = path.join(ROOT, 'src', 'data', 'projectCases.ts');
const OUT_FILE = path.join(ROOT, 'public', 'sitemap.xml');

const langs = ['ru', 'en', 'uz'];

function abs(urlPath) {
	return `${SITE}${urlPath}`;
}

function escapeXml(value) {
	return String(value)
		.replace(/&/g, '&amp;')
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

function urlEntry({ loc, alternates = null, changefreq = 'monthly', priority = '0.7', lastmod = null }) {
	const lines = ['  <url>', `    <loc>${escapeXml(abs(loc))}</loc>`];
	if (lastmod) lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
	if (alternates) {
		for (const [lang, href] of Object.entries(alternates)) {
			lines.push(`    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(abs(href))}"/>`);
		}
	}
	lines.push(`    <changefreq>${changefreq}</changefreq>`);
	lines.push(`    <priority>${priority}</priority>`);
	lines.push('  </url>');
	return lines.join('\n');
}

function readNews() {
	const files = fs.readdirSync(NEWS_DIR).filter((file) => /\.mdx?$/.test(file));
	const groups = new Map();

	for (const file of files) {
		const slug = file.replace(/\.mdx?$/, '');
		const match = slug.match(/^(ru|en|uz)-(.+)$/);
		if (!match) continue;

		const [, lang, baseSlug] = match;
		const text = fs.readFileSync(path.join(NEWS_DIR, file), 'utf8');
		const date = text.match(/^updated:\s*([0-9-]+)/m)?.[1] ?? text.match(/^date:\s*([0-9-]+)/m)?.[1] ?? null;

		if (!groups.has(baseSlug)) groups.set(baseSlug, {});
		groups.get(baseSlug)[lang] = { slug, date };
	}

	return [...groups.entries()]
		.filter(([, translations]) => langs.every((lang) => translations[lang]))
		.sort(([a], [b]) => a.localeCompare(b));
}

function readProjectSlugs() {
	const text = fs.readFileSync(PROJECTS_FILE, 'utf8');
	return [...text.matchAll(/slug:\s*'([^']+)'/g)].map((match) => match[1]);
}

const homeAlternates = {
	ru: '/',
	en: '/EN/',
	uz: '/UZ/',
	'x-default': '/',
};

const projectIndexAlternates = {
	ru: '/projects.html',
	en: '/EN/projects.html',
	uz: '/UZ/projects.html',
	'x-default': '/projects.html',
};

const contractSupportAlternates = {
	ru: '/contract-support/',
	en: '/contract-support/en/',
	uz: '/contract-support/uz/',
	'x-default': '/contract-support/',
};

const tarjimaAlternates = {
	ru: '/tarjima/',
	en: '/tarjima/en/',
	uz: '/tarjima/uz/',
	'x-default': '/tarjima/',
};

const academyAlternates = {
	ru: '/academy/',
	en: '/academy/en/',
	uz: '/academy/uz/',
	'x-default': '/academy/',
};

const newsIndexAlternates = {
	ru: '/news/',
	en: '/news/en/',
	uz: '/news/uz/',
	'x-default': '/news/',
};

const entries = [];
const germanyAlternates = { ru: '/germany-2027/', en: '/germany-2027/en.html', de: '/germany-2027/de.html', uz: '/germany-2027/uz.html' };
entries.push(urlEntry({ loc: '/germany-2027/', alternates: germanyAlternates, priority: '0.8' }));
entries.push(urlEntry({ loc: '/germany-2027/en.html', alternates: germanyAlternates, priority: '0.7' }));
entries.push(urlEntry({ loc: '/germany-2027/de.html', alternates: germanyAlternates, priority: '0.7' }));
entries.push(urlEntry({ loc: '/germany-2027/uz.html', alternates: germanyAlternates, priority: '0.7' }));

entries.push(urlEntry({ loc: '/', alternates: homeAlternates, priority: '1.0' }));
entries.push(urlEntry({ loc: '/EN/', alternates: homeAlternates, priority: '0.9' }));
entries.push(urlEntry({ loc: '/UZ/', alternates: homeAlternates, priority: '0.9' }));

// Персональная страница основателя. Один постоянный URL обслуживает RU/EN
// переключателем на клиенте — именно на него напечатан QR-код.
entries.push(urlEntry({ loc: '/larisa/', changefreq: 'monthly', priority: '0.8' }));

entries.push(urlEntry({ loc: '/projects.html', alternates: projectIndexAlternates, priority: '0.8' }));
entries.push(urlEntry({ loc: '/EN/projects.html', alternates: projectIndexAlternates, priority: '0.7' }));
entries.push(urlEntry({ loc: '/UZ/projects.html', alternates: projectIndexAlternates, priority: '0.7' }));

entries.push(urlEntry({ loc: '/news/', alternates: newsIndexAlternates, changefreq: 'weekly', priority: '0.8' }));
entries.push(urlEntry({ loc: '/news/en/', alternates: newsIndexAlternates, changefreq: 'weekly', priority: '0.7' }));
entries.push(urlEntry({ loc: '/news/uz/', alternates: newsIndexAlternates, changefreq: 'weekly', priority: '0.7' }));

const privacyAlternates = { ru: '/privacy/', en: '/privacy/en/', uz: '/privacy/uz/', 'x-default': '/privacy/' };
for (const loc of ['/privacy/', '/privacy/en/', '/privacy/uz/']) entries.push(urlEntry({ loc, alternates: privacyAlternates, changefreq: 'yearly', priority: '0.3' }));

entries.push(urlEntry({
	loc: '/adjudication-survey/',
	changefreq: 'monthly',
	priority: '0.8',
	lastmod: '2026-07-06',
}));

// Лендинг BRIDGE Consult Academy — онлайн-практикум по контрактам FIDIC.
// Тоже статические страницы в public/, Astro о них не знает.
entries.push(urlEntry({ loc: '/academy/', alternates: academyAlternates, changefreq: 'weekly', priority: '0.9' }));
entries.push(urlEntry({ loc: '/academy/en/', alternates: academyAlternates, changefreq: 'weekly', priority: '0.8' }));
entries.push(urlEntry({ loc: '/academy/uz/', alternates: academyAlternates, changefreq: 'weekly', priority: '0.8' }));

// Лендинг договорного сопровождения — предложение подрядчикам.
entries.push(urlEntry({ loc: '/contract-support/', alternates: contractSupportAlternates, changefreq: 'monthly', priority: '0.9' }));
entries.push(urlEntry({ loc: '/contract-support/en/', alternates: contractSupportAlternates, changefreq: 'monthly', priority: '0.8' }));
entries.push(urlEntry({ loc: '/contract-support/uz/', alternates: contractSupportAlternates, changefreq: 'monthly', priority: '0.8' }));

// Tarjima — живые субтитры. Панель преподавателя (/tarjima/teacher/) и страница
// слушателя (/tarjima/view.html) закрыты от индексации, их здесь нет.
entries.push(urlEntry({ loc: '/tarjima/', alternates: tarjimaAlternates, changefreq: 'monthly', priority: '0.8' }));
entries.push(urlEntry({ loc: '/tarjima/en/', alternates: tarjimaAlternates, changefreq: 'monthly', priority: '0.7' }));
entries.push(urlEntry({ loc: '/tarjima/uz/', alternates: tarjimaAlternates, changefreq: 'monthly', priority: '0.7' }));

// Лендинг Summer School Georgia 2026 (программа 12-20 августа 2026).
// Страница живёт в public/ отдельно от Astro, поэтому её нужно перечислить руками.
entries.push(urlEntry({
	loc: '/summer-school-georgia-2026/',
	changefreq: 'daily',
	priority: '0.9',
	lastmod: '2026-08-01',
}));

for (const [baseSlug, translations] of readNews()) {
	const alternates = {
		ru: `/news/ru-${baseSlug}/`,
		en: `/news/en/${baseSlug}/`,
		uz: `/news/uz/${baseSlug}/`,
		'x-default': `/news/ru-${baseSlug}/`,
	};
	const lastmod = translations.ru.date ?? translations.en.date ?? translations.uz.date;
	const priority = baseSlug.includes('eot') || baseSlug.includes('daab') ? '0.8' : '0.7';

	entries.push(urlEntry({ loc: alternates.ru, alternates, changefreq: 'weekly', priority, lastmod }));
	entries.push(urlEntry({ loc: alternates.en, alternates, changefreq: 'weekly', priority: '0.7', lastmod }));
	entries.push(urlEntry({ loc: alternates.uz, alternates, changefreq: 'weekly', priority: '0.7', lastmod }));
}

// Словарь FIDIC: главная и страница на каждый термин (три языка).
const GLOSSARY_DIR = path.join(ROOT, 'src', 'content', 'glossary');
const glossaryIndexAlternates = { ru: '/glossary/', en: '/glossary/en/', uz: '/glossary/uz/', 'x-default': '/glossary/' };
const glossaryTerms = new Map();
if (fs.existsSync(GLOSSARY_DIR)) {
	for (const file of fs.readdirSync(GLOSSARY_DIR)) {
		const m = file.match(/^(ru|en|uz)-(.+)\.mdx?$/);
		if (!m) continue;
		const text = fs.readFileSync(path.join(GLOSSARY_DIR, file), 'utf8');
		const date = text.match(/^updated:\s*([0-9-]+)/m)?.[1] ?? text.match(/^date:\s*([0-9-]+)/m)?.[1] ?? null;
		if (!glossaryTerms.has(m[2])) glossaryTerms.set(m[2], {});
		glossaryTerms.get(m[2])[m[1]] = date;
	}
}
const completeTerms = [...glossaryTerms.entries()].filter(([, t]) => langs.every((l) => l in t)).sort(([a], [b]) => a.localeCompare(b));
if (completeTerms.length) {
	entries.push(urlEntry({ loc: '/glossary/', alternates: glossaryIndexAlternates, changefreq: 'weekly', priority: '0.8' }));
	entries.push(urlEntry({ loc: '/glossary/en/', alternates: glossaryIndexAlternates, changefreq: 'weekly', priority: '0.8' }));
	entries.push(urlEntry({ loc: '/glossary/uz/', alternates: glossaryIndexAlternates, changefreq: 'weekly', priority: '0.8' }));
}
for (const [slug, dates] of completeTerms) {
	const alternates = { ru: `/glossary/${slug}/`, en: `/glossary/en/${slug}/`, uz: `/glossary/uz/${slug}/`, 'x-default': `/glossary/${slug}/` };
	entries.push(urlEntry({ loc: alternates.ru, alternates, changefreq: 'monthly', priority: '0.7', lastmod: dates.ru }));
	entries.push(urlEntry({ loc: alternates.en, alternates, changefreq: 'monthly', priority: '0.7', lastmod: dates.en }));
	entries.push(urlEntry({ loc: alternates.uz, alternates, changefreq: 'monthly', priority: '0.7', lastmod: dates.uz }));
}

for (const slug of readProjectSlugs()) {
	const alternates = {
		ru: `/projects/${slug}/`,
		en: `/EN/projects/${slug}/`,
		uz: `/UZ/projects/${slug}/`,
		'x-default': `/projects/${slug}/`,
	};

	entries.push(urlEntry({ loc: alternates.ru, alternates, priority: '0.7' }));
	entries.push(urlEntry({ loc: alternates.en, alternates, priority: '0.7' }));
	entries.push(urlEntry({ loc: alternates.uz, alternates, priority: '0.7' }));
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n\n')}
</urlset>
`;

fs.writeFileSync(OUT_FILE, xml, 'utf8');
console.log(`Generated ${path.relative(ROOT, OUT_FILE)} with ${entries.length} URLs`);
