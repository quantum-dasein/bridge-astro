#!/usr/bin/env node
// Локальный стенд продового переводчика: те же страницы (public/tarjima) и те
// же функции (api/tarjima/say.js, feed.js), что на Vercel, — без деплоя.
//
//   node tools/translator/dev.mjs                 — модель подменена: перевод
//                                                   = исходный текст с меткой
//                                                   языка, денег не тратит
//   node tools/translator/dev.mjs --env <файл>    — настоящая модель: ключи
//                                                   берутся из файла
//                                                   TARJIMA_API_KEY=… и/или
//                                                   ANTHROPIC_API_KEY=…
//
// Преподаватель — http://localhost:8790/tarjima/teacher/ (ключ «dev»),
// слушатели — http://localhost:8790/tarjima/view.html.
//
// Redis — в памяти процесса. Zoom не вызывается: адреса *.zoom.us
// перехватываются и отвечают «ok», в консоль пишется, что ушло бы.
//
// Отличие от tools/translator/server.mjs: тот — упрощённый прототип с SSE;
// этот запускает ровно продовый код.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const PORT = Number(opt('--port')) || 8790;

// Ключи — из файла, чтобы не светились в истории команд. Значения не печатаем.
const envFile = opt('--env');
if (envFile) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
// Токен, которым живёт сама эта консоль (Claude Code и т. п.), переводчику не
// нужен и никуда уходить не должен.
delete process.env.ANTHROPIC_AUTH_TOKEN;
if (!envFile) delete process.env.ANTHROPIC_API_KEY;
const real = !!(process.env.TARJIMA_API_KEY || process.env.ANTHROPIC_API_KEY) && !process.env.MOCK;

// ——— Redis в памяти: только команды, которые зовут функции ———
const kv = new Map();
const redis = http.createServer(async (req, res) => {
  let body = '';
  for await (const c of req) body += c;
  const out = JSON.parse(body).map(([cmd, key, ...a]) => {
    if (cmd === 'INCR') return { result: kv.set(key, (kv.get(key) ?? 0) + 1).get(key) };
    if (cmd === 'RPUSH') { const l = kv.get(key) ?? []; l.push(...a); kv.set(key, l); return { result: l.length }; }
    if (cmd === 'LLEN') return { result: (kv.get(key) ?? []).length };
    if (cmd === 'LRANGE') { const l = kv.get(key) ?? []; return { result: l.slice(Math.max(0, l.length + Number(a[0]))) }; }
    if (cmd === 'DEL') return { result: Number(kv.delete(key)) };
    return { result: 1 };
  });
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(out));
});
await new Promise((r) => redis.listen(0, '127.0.0.1', r));
process.env.KV_REST_API_URL = `http://127.0.0.1:${redis.address().port}`;
process.env.KV_REST_API_TOKEN = 'dev';
process.env.TARJIMA_KEY ||= 'dev';

// ——— Подменная модель ———
if (!real) {
  const TAG = [['на узбекский', 'UZ'], ['на английский', 'EN'], ['на русский', 'RU']];
  const fake = http.createServer(async (req, res) => {
    let body = '';
    for await (const c of req) body += c;
    const p = JSON.parse(body);
    const sys = p.system?.[0]?.text ?? '';
    const into = sys.match(/Переведи последний кусок (на [а-я]+)/)?.[1] ?? '';
    const tag = TAG.find(([k]) => into.startsWith(k.slice(0, 8)))?.[1] ?? '??';
    const last = String(p.messages.at(-1).content).replace(/^<начало>[\s\S]*?<\/начало>\n\n/, '').split('\n')[0];
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 900)); // как будто думает
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({
      id: 'dev', type: 'message', role: 'assistant', model: p.model,
      content: [{ type: 'text', text: `[${tag}] ${last}` }],
      stop_reason: 'end_turn',
      usage: { input_tokens: 60, output_tokens: 20, cache_read_input_tokens: 1700 },
    }));
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${fake.address().port}`;
  process.env.ANTHROPIC_API_KEY = 'dev';
  delete process.env.TARJIMA_API_KEY;
}

// ——— Zoom не трогаем ———
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input instanceof Request ? input.url : input);
  if (/^https:\/\/[^/]*zoom\.us\//.test(url)) {
    const u = new URL(url);
    console.log(`[zoom] seq=${u.searchParams.get('seq')} lang=${u.searchParams.get('lang')} «${String(init.body).slice(0, 80)}»`);
    return new Response('ok', { status: 200 });
  }
  return realFetch(input, init);
};

const say = (await import('../../api/tarjima/say.js')).default;
const feed = (await import('../../api/tarjima/feed.js')).default;

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const pub = path.join(root, 'public');

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const fn = url.pathname === '/api/tarjima/say' ? say : url.pathname === '/api/tarjima/feed' ? feed : null;
    if (fn) {
      let body = '';
      for await (const c of req) body += c;
      const t = Date.now();
      const r = await fn(new Request(url, { method: req.method, headers: req.headers, body: req.method === 'GET' ? undefined : body }));
      const text = await r.text();
      if (fn === say) {
        try {
          const d = JSON.parse(text);
          if (d.tr || d.skip) console.log(`[say] ${d.src}→${(d.to ?? []).join(',')} ${Date.now() - t} мс ${d.provider ?? ''} «${String(d.ru).slice(0, 50)}»${d.error ? ' ОШИБКА ' + d.error : ''}`);
        } catch {}
      }
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(text);
    }
    // Публичную страницу собирает Astro, здесь её нет: по старому адресу — в панель.
    if (/^\/tarjima\/?$/.test(url.pathname)) return res.writeHead(302, { location: '/tarjima/teacher/' + url.search }).end();
    let file = path.normalize(path.join(pub, decodeURIComponent(url.pathname)));
    if (!file.startsWith(pub)) return res.writeHead(403).end();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) return res.writeHead(404).end('not found');
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, () => {
    console.log(`Tarjima dev: http://localhost:${PORT}/tarjima/teacher/  (ключ: ${process.env.TARJIMA_KEY === 'dev' ? 'dev' : 'из TARJIMA_KEY'})`);
    console.log(`слушатели:  http://localhost:${PORT}/tarjima/view.html`);
    console.log(real ? `модель: настоящая${process.env.TARJIMA_API_KEY ? ', сначала шлюз бота' : ''}` : 'модель: подменная (без денег)');
  });
