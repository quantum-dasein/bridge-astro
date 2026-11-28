#!/usr/bin/env node
/**
 * Замер переводчика по всем парам языков — локально, без деплоя, но с
 * настоящей моделью. Стоит денег. Без --yes только печатает план.
 *
 *   node tools/translator/bench.mjs --env C:/Users/user/.tarjima.env --yes
 *   … --models claude-sonnet-5-5,claude-opus-5-5,claude-haiku-5-5
 *   … --pairs ru-uz,en-uz          (по умолчанию все шесть)
 *   … --limit 10                   (фраз на язык)
 *   … --judge                      (слепая черновая оценка смысла моделью)
 *
 * Вызывает ровно продовую функцию api/tarjima/say.js в этом процессе:
 * подсказка, словарь, контекст, шлюз и запасной ключ — те же. Хранилище —
 * в памяти. Фразы идут по порядку и с контекстом, как на лекции; пары —
 * параллельно, как два языка субтитров на одном занятии.
 *
 * Задержка здесь — время функции (модель + её обвязка), без пути от
 * браузера в Вашингтон и без опроса ленты слушателем: на проде к ней
 * прибавляется примерно 0.3–1.5 с.
 *
 * Что проверяется само: перевод состоялся, числа на месте, английские
 * термины не потеряны, термины словаря использованы, письменность та.
 * С --judge Opus 5.5 вслепую ставит каждому переводу 1–5 за смысл и
 * отмечает ошибки. Это черновик для человека, а не оценка: судья — тоже
 * модель, носителем языка не проверен.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { findTerms, enNames } from '../../src/data/fidicGlossary.mjs';
import { PHRASES } from './phrases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const YES = args.includes('--yes');
const JUDGE = args.includes('--judge');
const LIMIT = Number(opt('--limit')) || Infinity;
const MODELS = (opt('--models') ?? 'claude-sonnet-5-5').split(',').map((s) => s.trim()).filter(Boolean);
const ALL_PAIRS = ['ru-uz', 'en-uz', 'uz-ru', 'uz-en', 'ru-en', 'en-ru'];
const PAIRS = (opt('--pairs') ?? ALL_PAIRS.join(',')).split(',').map((p) => p.trim().split('-'));
const REPEAT = Number(opt('--repeat')) || 1;

// Ключи — из файла, значения не печатаются.
const envFile = opt('--env');
if (envFile)
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && m[2]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
delete process.env.ANTHROPIC_AUTH_TOKEN; // токен самой консоли сюда не относится
if (!envFile) delete process.env.ANTHROPIC_API_KEY;

const calls = PAIRS.reduce((s, [src]) => s + Math.min(PHRASES[src].length, LIMIT), 0) * MODELS.length * REPEAT;
console.log(`Замер: ${PAIRS.map((p) => p.join('→')).join(', ')} × ${MODELS.join(', ')}${REPEAT > 1 ? ` × ${REPEAT} повтора` : ''} — ${calls} вызовов модели${JUDGE ? ' + судья' : ''}.`);
if (!process.env.TARJIMA_API_KEY && !process.env.ANTHROPIC_API_KEY) {
  console.log('Нет ключа: --env <файл> с TARJIMA_API_KEY=… (шлюз бота) или ANTHROPIC_API_KEY=…');
  process.exit(1);
}
console.log(process.env.TARJIMA_API_KEY ? 'Через шлюз бота (TARJIMA_API_KEY).' : 'Прямым ключом Anthropic.');
if (!YES) {
  console.log('Каждая фраза — платный вызов. Запустить: добавьте --yes.');
  process.exit(0);
}

// ——— хранилище в памяти и функция ———
const kv = new Map();
const redis = http.createServer(async (req, res) => {
  let body = '';
  for await (const c of req) body += c;
  const out = JSON.parse(body).map(([cmd, key, ...a]) => {
    if (cmd === 'INCR') return { result: kv.set(key, (kv.get(key) ?? 0) + 1).get(key) };
    if (cmd === 'RPUSH') { const l = kv.get(key) ?? []; l.push(...a); kv.set(key, l); return { result: l.length }; }
    if (cmd === 'DEL') return { result: Number(kv.delete(key)) };
    return { result: 1 };
  });
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(out));
});
await new Promise((r) => redis.listen(0, '127.0.0.1', r));
process.env.KV_REST_API_URL = `http://127.0.0.1:${redis.address().port}`;
process.env.KV_REST_API_TOKEN = 'bench';
process.env.TARJIMA_KEY = 'bench';
process.env.TARJIMA_DAILY_LIMIT = '100000';
const say = (await import('../../api/tarjima/say.js')).default;
// У ключа шлюза лимит 60 запросов в минуту (замер 28.11.2026: всё сверх —
// 429). Держимся ниже, иначе меряется не модель, а лимит.
const RPM = Number(opt('--rpm')) || 50;
const starts = [];
async function gate() {
  for (;;) {
    const now = Date.now();
    while (starts.length && now - starts[0] > 60_000) starts.shift();
    if (starts.length < RPM) return starts.push(now);
    await new Promise((r) => setTimeout(r, 60_000 - (now - starts[0]) + 20));
  }
}
const call = async (body) => {
  await gate();
  const r = await say(new Request('http://bench/api/tarjima/say', { method: 'POST', body: JSON.stringify({ key: 'bench', room: 'bench', ...body }) }));
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
};

// ——— проверки без знания языка ———
const APOS = /[ʻ‘’'`ʼ]/g;
const low = (s) => s.toLowerCase().replace(APOS, "'").replace(/ё/g, 'е');
const stem = (w) => (w.length > 5 ? w.slice(0, w.length - 2) : w);
function usesTerm(out, term, tgt) {
  const hay = low(out);
  const forms = tgt === 'uz' ? [term.uz] : tgt === 'ru' ? [term.ru] : enNames(term);
  return forms.some((f) => low(f).split(/[\s-/]+/).every((w) => hay.includes(stem(w))));
}
// Узбекский и английский — без кириллицы. Русский — с кириллицей; латиница в
// нём законна у английских терминов, её не проверяем.
const scriptOk = (out, tgt) => (tgt === 'ru' ? out === '∅' || /[а-яё]/i.test(out) : !/[а-яё]/i.test(out));

const quantile = (xs, q) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const sec = (ms) => `${(ms / 1000).toFixed(2)} с`;
const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : '—');

async function runPair(model, src, tgt) {
  const rows = [];
  const context = [];
  for (const [text, english] of PHRASES[src].slice(0, LIMIT)) {
    for (let rep = 0; rep < REPEAT; rep++) {
      let ev;
      const t0 = Date.now();
      try {
        ev = await call({ text, src, to: [tgt], model, context: context.slice(-4) });
      } catch (e) {
        ev = { raw: true, error: String(e.message) };
      }
      const out = ev.skip ? '∅' : ev.tr?.[tgt] ?? '';
      const terms = findTerms(text, 20, src);
      const numbers = text.match(/\d+(?:\.\d+)?/g) ?? [];
      const row = {
        src, tgt, model, text, out, rep, skip: !!ev.skip, error: ev.error, provider: ev.provider,
        ms: Date.now() - t0, modelMs: ev.modelMs ?? 0, cost: ev.cost ?? 0,
        cacheRead: ev.tokens?.cacheRead ?? 0, outTokens: ev.tokens?.out ?? 0,
        context: context.slice(-2).map((c) => c.text),
        checks: {
          translated: !!out,
          numbers: numbers.every((n) => out.includes(n)),
          english: tgt === 'en' || english.every((w) => low(out).includes(low(w))),
          glossary: terms.every((t) => usesTerm(out, t, tgt)),
          script: scriptOk(out, tgt),
        },
        missed: terms.filter((t) => !usesTerm(out, t, tgt)).map((t) => t.ru),
        want: { numbers: numbers.length > 0, english: english.length > 0 && tgt !== 'en', glossary: terms.length > 0 },
      };
      rows.push(row);
      if (rep === 0 && out && out !== '∅') {
        context.push({ text, tr: { [tgt]: out } });
        if (context.length > 4) context.shift();
      }
    }
  }
  return rows;
}

const all = [];
// Модели — параллельно, пары у каждой — по очереди: нагрузка на ключ ровная,
// как на занятии, и одна модель не ждёт другую.
const t = Date.now();
const perModel = await Promise.all(
  MODELS.map(async (model) => {
    const out = [];
    for (const [s, g] of PAIRS) out.push(await runPair(model, s, g));
    return out;
  }),
);
for (const [mi, model] of MODELS.entries()) {
  console.log(`\n——— ${model} ———`);
  for (const rows of perModel[mi]) {
    all.push(...rows);
    const r0 = rows[0];
    const bad = rows.filter((r) => !Object.values(r.checks).every(Boolean)).length;
    console.log(`${r0.src}→${r0.tgt}: ${rows.length} фраз, медиана ${sec(quantile(rows.map((r) => r.modelMs), 0.5))}, 95% ${sec(quantile(rows.map((r) => r.modelMs), 0.95))}, замечаний ${bad}, $${rows.reduce((s, r) => s + r.cost, 0).toFixed(4)}, через ${[...new Set(rows.map((r) => r.provider))].join('/')}`);
  }
  console.log(`(${((Date.now() - t) / 1000).toFixed(0)} с)`);
}

// ——— судья ———
let judgeCost = 0;
if (JUDGE) {
  const gw = !!process.env.TARJIMA_API_KEY;
  const client = new Anthropic({
    apiKey: gw ? process.env.TARJIMA_API_KEY : process.env.ANTHROPIC_API_KEY,
    authToken: null,
    ...(gw && { baseURL: (process.env.TARJIMA_BASE_URL || 'https://api.fableaiapi.com').replace(/\/$/, '') }),
    timeout: 120_000,
    maxRetries: 2,
  });
  const NAME = { ru: 'русский', en: 'английский', uz: 'узбекский (латиница)' };
  const groups = new Map();
  for (const r of all.filter((r) => r.rep === 0)) {
    const k = `${r.src}|${r.tgt}|${r.text}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  console.log(`\nСудья: ${groups.size} фраз…`);
  const SYSTEM = `Ты проверяешь синхронный перевод лекции по контрактам FIDIC для субтитров. Перевод делается кусками по ходу речи: кусок может быть началом или серединой предложения, и это не ошибка — ошибка, если перевод достраивает несказанное. Исходник распознан автоматически и бывает искажён.

Для каждого варианта поставь adequacy от 1 до 5: 5 — смысл передан полностью и точно; 4 — мелкая неточность, смысл цел; 3 — заметная неточность или неверный термин; 2 — смысл искажён; 1 — неверно или не на том языке. Строго отмечай: потерянное или добавленное отрицание, «обязан» вместо «может» и наоборот, неверные числа и сроки, придуманный текст, смешение сторон (Заказчик/Подрядчик/Инженер), не тот язык или письменность. Если исходник — шум или междометие, правильный ответ — «∅».

Ответ — строго один JSON-объект без пояснений вокруг: {"scores":{"A":{"adequacy":5,"errors":"…"},…}}. errors — коротко по-русски, пустая строка если ошибок нет.`;
  let i = 0;
  const queue = [...groups.values()];
  const worker = async () => {
    while (queue.length) {
      const rows = queue.shift();
      const r0 = rows[0];
      const letters = rows.map((_, k) => String.fromCharCode(65 + k));
      // Порядок вариантов перемешан, чтобы судья не привыкал, где какая модель.
      const order = rows.map((_, k) => k).sort(() => Math.random() - 0.5);
      const prompt = `Язык речи: ${NAME[r0.src]}. Язык перевода: ${NAME[r0.tgt]}.
${r0.context.length ? `Предыдущие слова лектора: ${r0.context.join(' … ')}\n` : ''}Кусок: ${r0.text}

${order.map((k, j) => `${letters[j]}: ${rows[k].out || '(перевода нет)'}`).join('\n')}`;
      try {
        await gate();
        const res = await client.messages.create({
          model: 'claude-opus-5-5',
          max_tokens: 2000,
          output_config: { effort: 'medium' },
          system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
          messages: [{ role: 'user', content: prompt }],
        });
        const u = res.usage ?? {};
        judgeCost += ((u.input_tokens ?? 0) * 4 + (u.cache_creation_input_tokens ?? 0) * 5 + (u.cache_read_input_tokens ?? 0) * 0.2 + (u.output_tokens ?? 0) * 20) / 1e6;
        const t = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
        const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
        order.forEach((k, jdx) => {
          const s = j.scores?.[letters[jdx]];
          if (s) Object.assign(rows[k], { adequacy: Number(s.adequacy) || null, judgeNote: s.errors || '' });
        });
      } catch (e) {
        for (const r of rows) r.judgeNote = 'судья не ответил: ' + String(e.message).slice(0, 80);
      }
      if (++i % 20 === 0) console.log(`  ${i}/${groups.size}`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
}

// ——— отчёт ———
const date = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const outDir = path.join(here, 'reports');
fs.mkdirSync(outDir, { recursive: true });
const keyOf = (r) => `${r.model}|${r.src}-${r.tgt}`;
const buckets = new Map();
for (const r of all) {
  if (!buckets.has(keyOf(r))) buckets.set(keyOf(r), []);
  buckets.get(keyOf(r)).push(r);
}
const share = (rows, k) => {
  const pool = rows.filter((r) => r.checks.translated && (r.want[k] ?? true));
  return pct(pool.filter((r) => r.checks[k]).length, pool.length);
};
const summary = [...buckets.entries()].map(([k, rows]) => {
  const ok = rows.filter((r) => r.checks.translated);
  const judged = rows.filter((r) => r.adequacy && r.out);
  return {
    k,
    n: rows.length,
    translated: pct(ok.length, rows.length),
    errors: rows.filter((r) => r.error).length,
    numbers: share(rows, 'numbers'),
    english: share(rows, 'english'),
    glossary: share(rows, 'glossary'),
    p50: quantile(rows.map((r) => r.modelMs), 0.5),
    p95: quantile(rows.map((r) => r.modelMs), 0.95),
    cache: pct(rows.filter((r) => r.cacheRead > 0).length, rows.length),
    adequacy: judged.length ? (judged.reduce((s, r) => s + r.adequacy, 0) / judged.length).toFixed(2) : '—',
    low: judged.filter((r) => r.adequacy <= 3).length,
    cost: rows.reduce((s, r) => s + r.cost, 0),
    per: rows.reduce((s, r) => s + r.cost, 0) / Math.max(rows.length, 1),
    via: [...new Set(rows.map((r) => r.provider).filter(Boolean))].join('/'),
  };
});
const total = all.reduce((s, r) => s + r.cost, 0) + judgeCost;
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const md = [
  `# Замер переводчика по парам — ${date}`,
  '',
  `Модели: ${MODELS.join(', ')}. Локально, функция api/tarjima/say.js в процессе, ${process.env.TARJIMA_API_KEY ? 'шлюз бота' : 'прямой ключ'}. Задержка — время функции, без сети до Vercel и без опроса ленты.`,
  JUDGE ? 'Смысл (1–5) — слепая оценка Opus 5.5. Это черновик: носитель языка её не проверял.' : 'Смысл автоматически не оценивался.',
  '',
  '| модель · пара | фраз | переведено | сбоев | числа | англ. | словарь | смысл (судья, без сбоев) | ≤3 баллов | p50 | p95 | кэш | за кусок | через |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ...summary.map((s) => `| ${s.k.replace('|', ' · ')} | ${s.n} | ${s.translated} | ${s.errors} | ${s.numbers} | ${s.english} | ${s.glossary} | ${s.adequacy} | ${s.low} | ${sec(s.p50)} | ${sec(s.p95)} | ${s.cache} | $${s.per.toFixed(5)} | ${s.via} |`),
  '',
  `Потрачено: ≈ $${total.toFixed(3)} (переводы $${(total - judgeCost).toFixed(3)}, судья $${judgeCost.toFixed(3)}) — по ценам Anthropic; шлюз считает по-своему.`,
  '',
  '## Все переводы',
  '',
  '| пара | модель | исходник | перевод | смысл | замечания |',
  '|---|---|---|---|---|---|',
  ...all
    .filter((r) => r.rep === 0)
    .map((r) => {
      const notes = [
        r.error && `ошибка: ${r.error}`,
        r.checks.translated && !r.checks.numbers && 'потеряно число',
        r.checks.translated && !r.checks.english && 'потерян англ. термин',
        r.missed.length && `не по словарю: ${r.missed.join(', ')}`,
        !r.checks.script && 'не та письменность',
        r.judgeNote,
      ].filter(Boolean).join('; ');
      return `| ${r.src}→${r.tgt} | ${r.model} | ${cell(r.text)} | ${cell(r.out)} | ${r.adequacy ?? ''} | ${cell(notes)} |`;
    }),
].join('\n');
const file = path.join(outDir, `bench-${date}.md`);
fs.writeFileSync(file, md);
fs.writeFileSync(file.replace(/\.md$/, '.json'), JSON.stringify({ summary, rows: all, judgeCost, total }, null, 1));

console.log('\n' + summary.map((s) => `${s.k.padEnd(32)} смысл ${String(s.adequacy).padEnd(5)} сбоев ${String(s.errors).padEnd(3)} p50 ${sec(s.p50)} p95 ${sec(s.p95)} словарь ${s.glossary} числа ${s.numbers} $${s.per.toFixed(5)}/кусок`).join('\n'));
console.log(`\nвсего ≈ $${total.toFixed(3)} · отчёт: ${file}`);
redis.close();
