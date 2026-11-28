#!/usr/bin/env node
// Проверка api/tarjima/say.js без денег и без сети:
//
//   node tools/translator/test.mjs
//
// Поднимает поддельные Anthropic и Upstash на localhost и перехватывает
// запросы к *.zoom.us, затем гоняет через функцию все ветки: перевод,
// варианты моделей, куски с <начало>, порядок, лимит, нулевой баланс, отказ,
// Zoom, сброс. Проверяет, ЧТО функция отправляет модели и что кладёт в ленту.
import http from 'node:http';

const seen = [];
let mode = 'ok';
const anthropic = http.createServer(async (req, res) => {
  let body = '';
  for await (const c of req) body += c;
  const parsed = JSON.parse(body);
  seen.push({ url: req.url, headers: req.headers, body: parsed });
  res.setHeader('content-type', 'application/json');
  if (mode === 'fastLimited' && parsed.speed === 'fast') {
    res.writeHead(429, { 'retry-after': '1' });
    return res.end(JSON.stringify({ type: 'error', error: { type: 'rate_limit_error', message: 'fast mode limit' } }));
  }
  if (mode === 'gatewaySlow' && req.headers['x-api-key'] === 'gw') await new Promise((r) => setTimeout(r, 700));
  if (mode === 'gatewayDead' && req.headers['x-api-key'] === 'gw') {
    res.writeHead(401);
    return res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'key expired' } }));
  }
  if (mode === 'enFails' && JSON.stringify(parsed.system).includes('на английский язык')) {
    res.writeHead(400);
    return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'boom' } }));
  }
  if (mode === 'credit') {
    res.writeHead(400);
    return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low.' } }));
  }
  res.end(JSON.stringify({
    id: 'm', type: 'message', role: 'assistant', model: parsed.model,
    content: [{ type: 'text', text: mode === 'refusal' ? '' : mode === 'noise' ? '∅' : mode === 'stub' ? '[web_search: fidic]' : mode === 'echo' ? 'Tarjima.\n\n<термины>\nVariation — Variation\n</термины>' : mode === 'apos' ? "bo'yicha da'vo, Engineer's" : 'Tarjima.' }],
    stop_reason: mode === 'refusal' ? 'refusal' : 'end_turn',
    usage: { input_tokens: 100, output_tokens: 10, cache_read_input_tokens: 1800 },
  }));
});

const kv = new Map();
const redis = http.createServer(async (req, res) => {
  let body = '';
  for await (const c of req) body += c;
  const out = JSON.parse(body).map(([cmd, key, ...args]) => {
    if (cmd === 'INCR') { kv.set(key, (kv.get(key) ?? 0) + 1); return { result: kv.get(key) }; }
    if (cmd === 'RPUSH') { const l = kv.get(key) ?? []; l.push(...args); kv.set(key, l); return { result: l.length }; }
    if (cmd === 'DEL') { kv.delete(key); return { result: 1 }; }
    return { result: 1 };
  });
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(out));
});

await new Promise((r) => anthropic.listen(0, r));
await new Promise((r) => redis.listen(0, r));

const zoomCalls = [];
let zoomMode = 'ok';
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('zoom.us')) return realFetch(input, init);
  const u = new URL(url);
  zoomCalls.push({ url: u, body: init.body });
  if (zoomMode === 'rejectLang' && u.searchParams.has('lang')) return new Response('invalid lang', { status: 400 });
  if (zoomMode === 'notStarted') return new Response('The meeting has not started', { status: 400 });
  return new Response('ok', { status: 200 });
};

process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${anthropic.address().port}`;
process.env.ANTHROPIC_API_KEY = 'test';
process.env.ANTHROPIC_AUTH_TOKEN = 'must-not-leak';
process.env.KV_REST_API_URL = `http://127.0.0.1:${redis.address().port}`;
process.env.KV_REST_API_TOKEN = 'test';
process.env.TARJIMA_KEY = 'secret';
process.env.TARJIMA_DAILY_LIMIT = '1000';

const mod = await import(new URL('../../api/tarjima/say.js', import.meta.url));
const handler = mod.default;
const call = async (body) => {
  const r = await handler(new Request('http://x/api/tarjima/say', { method: 'POST', body: JSON.stringify(body) }));
  return { status: r.status, data: await r.json().catch(() => null) };
};
const lastLine = () => JSON.parse(kv.get('tarjima:main').at(-1));

let ok = 0, total = 0;
const check = (name, cond, extra = '') => { total++; ok += !!cond; console.log(cond ? 'OK  ' : 'FAIL', name, cond ? '' : extra); };

check('функция закреплена в iad1', JSON.stringify(mod.config?.regions) === '["iad1"]', JSON.stringify(mod.config));
check('неверный ключ → 401', (await call({ key: 'nope', text: 'x' })).status === 401);

// ——— подсказка и кэш ———
{
  const context = [
    { ru: 'сегодня разбираем претензии', uz: 'Bugun da’volarni ko‘rib chiqamiz.' },
    { ru: 'начнём с пункта 20.1', uz: '20.1-banddan boshlaymiz.' },
  ];
  const r = await call({ key: 'secret', text: 'подрядчик направил уведомление инженеру', context });
  const q = seen.at(-1);
  const sys = q.body.system;
  check('перевод вернулся и лёг в ленту без raw', r.data.uz === 'Tarjima.' && !lastLine().raw && !('error' in lastLine()), JSON.stringify(r.data));
  check('весь словарь в system, одним кэшируемым блоком', Array.isArray(sys) && sys.length === 1 && sys[0].cache_control?.type === 'ephemeral' && sys[0].text.includes('уведомление — xabarnoma') && sys[0].text.includes('штраф — jarima'));
  check('RU → UZ: подсказка дословно прежняя', sys[0].text.startsWith('Ты переводишь в реальном времени лекцию по контрактам FIDIC. Слушатели — инженеры, контракт-менеджеры и юристы из Узбекистана; они читают') && sys[0].text.includes('по правилам узбекской грамматики:\nИнженер — Muhandis\nЗаказчик — Buyurtmachi') && !sys[0].text.includes('Contractor'), sys[0].text.slice(-300));
  check('контекст — диалогом (5 сообщений)', q.body.messages.length === 5 && q.body.messages[1].role === 'assistant');
  check('термины куска — подсказкой после него', q.body.messages[4].content.startsWith('подрядчик направил уведомление инженеру\n\n<термины>'), q.body.messages[4].content);
  await call({ key: 'secret', text: 'совсем другая фраза про банковскую гарантию' });
  check('system одинаков для разных фраз (иначе кэш не сработает)', JSON.stringify(seen.at(-1).body.system) === JSON.stringify(sys));
  check('время модели и токены в ответе', typeof r.data.modelMs === 'number' && r.data.tokens?.cacheRead === 1800);
  await call({ key: 'secret', text: 'фраза', context: [null, { ru: 1 }, { ru: 'a', uz: '' }, 'x'] });
  check('мусорный контекст отброшен', seen.at(-1).body.messages.length === 1);
}

// ——— сбои ———
mode = 'credit';
{
  const r = await call({ key: 'secret', text: 'проверка баланса' });
  const l = lastLine();
  check('нет денег: понятная ошибка', /credit balance/.test(r.data.error ?? ''), r.data.error);
  check('нет денег: в ленте русский с raw, без текста ошибки', l.raw === true && l.uz === 'проверка баланса' && !('error' in l), JSON.stringify(l));
}
mode = 'noise';
{
  const before = kv.get('tarjima:main')?.length ?? 0;
  const r = await call({ key: 'secret', text: 'ээ' });
  check('шум (∅): skip, в ленту не попал', r.data.skip === true && (kv.get('tarjima:main')?.length ?? 0) === before, JSON.stringify(r.data));
}
mode = 'echo';
check('служебный блок <термины> из ответа модели вычищается', (await call({ key: 'secret', text: 'вариэйшн' })).data.uz === 'Tarjima.' && lastLine().uz === 'Tarjima.');
mode = 'apos';
check('узбекский апостроф — к виду o‘ и ’, английский не трогается', (await call({ key: 'secret', text: 'x' })).data.uz === 'bo‘yicha da’vo, Engineer\'s', lastLine().uz);
mode = 'refusal';
check('отказ модели → raw', /отказалась/.test((await call({ key: 'secret', text: 'x' })).data.error ?? ''));
mode = 'ok';

// ——— варианты моделей ———
let r = await call({ key: 'secret', text: 'фраза' });
let q = seen.at(-1);
check('по умолчанию sonnet-5-5, effort low, без размышлений', q.body.model === 'claude-sonnet-5-5' && q.body.output_config?.effort === 'low' && q.body.thinking?.type === 'between_tools' && r.data.model === 'claude-sonnet-5-5', JSON.stringify(q.body).slice(0, 200));

r = await call({ key: 'secret', text: 'фраза', model: 'claude-opus-5' });
q = seen.at(-1);
check('opus-5: effort low и серверный откат', q.body.model === 'claude-opus-5' && q.body.fallbacks === 'default' && String(q.headers['anthropic-beta']).includes('server-side-fallback'), JSON.stringify(q.body).slice(0, 200));

r = await call({ key: 'secret', text: 'фраза', model: 'claude-sonnet-5' });
q = seen.at(-1);
check('sonnet: без отката и без беты', q.body.model === 'claude-sonnet-5' && !q.body.fallbacks && !q.headers['anthropic-beta'] && q.body.output_config?.effort === 'low', JSON.stringify({ b: q.body.fallbacks, h: q.headers['anthropic-beta'] }));

r = await call({ key: 'secret', text: 'фраза', model: 'claude-haiku-4-5' });
q = seen.at(-1);
check('haiku: без effort (у неё его нет)', q.body.model === 'claude-haiku-4-5' && !q.body.output_config, JSON.stringify(q.body.output_config));

r = await call({ key: 'secret', text: 'фраза', model: 'claude-opus-5-fast' });
q = seen.at(-1);
check('fast: speed fast + бета, без отката', q.body.speed === 'fast' && String(q.headers['anthropic-beta']).includes('fast-mode-2026-02-01') && !q.body.fallbacks && r.data.fast === true, JSON.stringify({ s: q.body.speed, h: q.headers['anthropic-beta'] }));
check('fast: цена двойная', Math.abs(r.data.cost - (100 * 10 + 1800 * 0.1 * 10 + 10 * 50) / 1e6) < 1e-9, r.data.cost);

mode = 'fastLimited';
const n = seen.length;
r = await call({ key: 'secret', text: 'фраза', model: 'claude-opus-5-fast' });
check('fast упёрся в лимит → обычный режим', !r.data.raw && r.data.fast === false && seen.at(-1).body.speed === undefined && seen.length > n, JSON.stringify(r.data));
mode = 'ok';

r = await call({ key: 'secret', text: 'фраза', model: 'claude-fable-5-1' });
check('чужая модель не принимается → по умолчанию', seen.at(-1).body.model === 'claude-sonnet-5-5' && r.data.model === 'claude-sonnet-5-5');

r = await call({ key: 'secret', text: 'фраза', model: 'claude-haiku-5-5' });
q = seen.at(-1);
check('haiku-5-5: размышления выключены', q.body.model === 'claude-haiku-5-5' && q.body.thinking?.type === 'disabled' && q.body.output_config?.effort === 'low', JSON.stringify(q.body.thinking));
r = await call({ key: 'secret', text: 'фраза', model: 'claude-opus-5-5-fast' });
q = seen.at(-1);
check('opus-5-5-fast: speed fast без беты', q.body.model === 'claude-opus-5-5' && q.body.speed === 'fast' && !q.headers['anthropic-beta'], JSON.stringify({ s: q.body.speed, h: q.headers['anthropic-beta'] }));

// ——— языки ———
{
  r = await call({ key: 'secret', text: 'the Contractor shall give a Notice of Claim', src: 'en', to: ['uz'] });
  q = seen.at(-1);
  const sys = q.body.system[0].text;
  check('EN → UZ: подсказка про английскую речь и словарь EN—UZ', sys.includes('Лектор говорит по-английски') && sys.includes('на узбекский язык латиницей') && sys.includes('Contractor — Pudratchi'), sys.slice(0, 300));
  check('EN → UZ: термины найдены в английской речи', q.body.messages.at(-1).content.includes('<термины>') && q.body.messages.at(-1).content.includes('Contractor — Pudratchi'), q.body.messages.at(-1).content);
  const le = lastLine();
  check('EN → UZ: в ленте src, tr, ru = исходный текст', le.src === 'en' && le.tr.uz === 'Tarjima.' && le.uz === 'Tarjima.' && le.ru.startsWith('the Contractor') && !le.raw, JSON.stringify(le));

  const n = seen.length;
  r = await call({ key: 'secret', text: 'подрядчик направил уведомление', src: 'ru', to: ['uz', 'en'] });
  const two = seen.slice(n);
  check('RU → UZ + EN: два запроса, у каждого своя подсказка', two.length === 2 && two.some((x) => x.body.system[0].text.includes('правилам узбекской грамматики')) && two.some((x) => x.body.system[0].text.includes('на английский язык')), two.length);
  check('RU → EN: словарь «уведомление — notice», термины кусками EN', two.some((x) => x.body.system[0].text.includes('Подрядчик — Contractor') && x.body.messages.at(-1).content.includes('Подрядчик — Contractor')));
  check('RU → UZ + EN: оба перевода в ленте', lastLine().tr.uz && lastLine().tr.en && JSON.stringify(lastLine().to) === '["uz","en"]', JSON.stringify(lastLine()));

  r = await call({ key: 'secret', text: 'pudratchi xabarnoma yubordi', src: 'uz', to: 'ru' });
  q = seen.at(-1);
  check('UZ → RU: подсказка про узбекскую речь, термины по-узбекски', q.body.system[0].text.includes('Лектор говорит по-узбекски') && q.body.messages.at(-1).content.includes('Pudratchi — Подрядчик'), q.body.messages.at(-1).content);
  check('UZ → RU: старое поле uz — русский перевод, не сырой текст', lastLine().uz === 'Tarjima.' && lastLine().tr.ru === 'Tarjima.' && !lastLine().raw, JSON.stringify(lastLine()));

  // Контекст по языку перевода: в EN-запрос не попадает узбекский перевод.
  const n2 = seen.length;
  await call({ key: 'secret', text: 'дальше', src: 'ru', to: ['uz', 'en'], context: [{ text: 'начнём', tr: { uz: 'Boshlaymiz.', en: "Let's begin." } }, { ru: 'старое', uz: 'Eski.' }] });
  const en = seen.slice(n2).find((x) => x.body.system[0].text.includes('на английский язык'));
  const uz = seen.slice(n2).find((x) => x.body.system[0].text.includes('правилам узбекской грамматики'));
  check('контекст: EN-запрос видит только английские переводы', en.body.messages.length === 3 && en.body.messages[1].content === "Let's begin.", JSON.stringify(en.body.messages));
  check('контекст: прежний вид { ru, uz } понятен для узбекского', uz.body.messages.length === 5 && uz.body.messages[3].content === 'Eski.', JSON.stringify(uz.body.messages));

  check('неизвестный язык → 400', (await call({ key: 'secret', text: 'x', src: 'de', to: 'uz' })).status === 400);
  check('перевод на тот же язык → 400', (await call({ key: 'secret', text: 'x', src: 'en', to: ['en'] })).status === 400);
  check('EN без языка перевода → 400', (await call({ key: 'secret', text: 'x', src: 'en' })).status === 400);
  check('без src/to — как раньше, RU → UZ', (await call({ key: 'secret', text: 'x' })).data.src === 'ru' && JSON.stringify(lastLine().to) === '["uz"]');

  // Один язык не перевёлся — второй всё равно в ленте; слушатель первого
  // увидит оригинал с пометкой.
  mode = 'enFails';
  r = await call({ key: 'secret', text: 'частичный сбой', src: 'ru', to: ['uz', 'en'] });
  const lf = lastLine();
  check('сбой одного языка: другой в ленте, fail: [en]', lf.tr.uz === 'Tarjima.' && !lf.tr.en && JSON.stringify(lf.fail) === '["en"]' && !lf.raw && r.data.errors.en, JSON.stringify(lf));
  mode = 'ok';
}

// ——— шлюз SMM-бота и запасной ключ ———
process.env.TARJIMA_API_KEY = 'gw';
process.env.TARJIMA_BASE_URL = process.env.ANTHROPIC_BASE_URL;
{
  r = await call({ key: 'secret', text: 'через шлюз', model: 'claude-opus-5' });
  q = seen.at(-1);
  check('шлюз: ключ шлюза, без бет и серверного отката', q.headers['x-api-key'] === 'gw' && !q.headers['anthropic-beta'] && !q.body.fallbacks && r.data.provider === 'gateway', JSON.stringify({ k: q.headers['x-api-key'], b: q.headers['anthropic-beta'], p: r.data.provider }));
  check('чужой ANTHROPIC_AUTH_TOKEN из окружения на шлюз не уходит', !q.headers.authorization, q.headers.authorization);

  mode = 'gatewaySlow';
  process.env.TARJIMA_HEDGE_MS = '150';
  const t0 = Date.now();
  r = await call({ key: 'secret', text: 'шлюз молчит' });
  check('шлюз молчит дольше порога → параллельно прямой ключ, берём первый', r.data.provider === 'anthropic' && Date.now() - t0 < 650 && !r.data.raw, JSON.stringify({ p: r.data.provider, ms: Date.now() - t0 }));
  delete process.env.TARJIMA_HEDGE_MS;
  await new Promise((res) => setTimeout(res, 700)); // медленный ответ шлюза дошёл и отброшен
  r = await call({ key: 'secret', text: 'шлюз снова в строю' });
  check('медленный шлюз не помечается упавшим', r.data.provider === 'gateway', r.data.provider);

  mode = 'gatewayDead';
  const n = seen.length;
  r = await call({ key: 'secret', text: 'шлюз истёк' });
  check('шлюз отказал (ключ истёк) → тот же кусок прямым ключом', r.data.provider === 'anthropic' && r.data.uz === 'Tarjima.' && !r.data.raw && seen.slice(n).map((x) => x.headers['x-api-key']).join() === 'gw,test', JSON.stringify(seen.slice(n).map((x) => x.headers['x-api-key'])));
  const n2 = seen.length;
  r = await call({ key: 'secret', text: 'следующий кусок' });
  check('упавший шлюз полминуты не трогаем', seen.slice(n2).map((x) => x.headers['x-api-key']).join() === 'test', JSON.stringify(seen.slice(n2).map((x) => x.headers['x-api-key'])));
  mode = 'stub';
  delete process.env.ANTHROPIC_API_KEY;
  r = await call({ key: 'secret', text: 'заглушка' });
  check('заглушка веб-поиска не попадает к слушателям', lastLine().raw === true && /заглушк/.test(r.data.error ?? ''), JSON.stringify(r.data.error));
  process.env.ANTHROPIC_API_KEY = 'test';
  mode = 'ok';
}
check('шлюз узнаётся по адресу, прямой Anthropic — нет', mod.viaGateway('https://api.fableaiapi.com') && mod.viaGateway('https://eu.fableaiapi.com/v1') && !mod.viaGateway('https://api.anthropic.com') && !mod.viaGateway('https://fableaiapi.com.evil.example') && !mod.viaGateway(undefined));

// Модель по умолчанию: со шлюзом — Opus 5.5, на прямом ключе — Sonnet 5.5.
{
  const gwMod = await import(new URL('../../api/tarjima/say.js?gw', import.meta.url));
  const res = await gwMod.default(new Request('http://x/api/tarjima/say', { method: 'POST', body: JSON.stringify({ key: 'secret', text: 'фраза' }) }));
  const d = await res.json();
  check('со шлюзом по умолчанию opus-5-5', d.model === 'claude-opus-5-5' && seen.at(-1).body.model === 'claude-opus-5-5', d.model);
}
delete process.env.TARJIMA_API_KEY;
r = await call({ key: 'secret', text: 'фраза', model: 'claude-opus-5-5' });
q = seen.at(-1);
check('opus-5-5 на прямом ключе: серверный откат при отказе', q.body.fallbacks === 'default' && String(q.headers['anthropic-beta']).includes('server-side-fallback') && q.body.output_config?.effort === 'low' && !q.body.thinking, JSON.stringify({ f: q.body.fallbacks, h: q.headers['anthropic-beta'] }));

// ——— куски ———
r = await call({ key: 'secret', text: 'в течение 28 дней', pending: ['подрядчик обязан направить уведомление'], context: [{ ru: 'начнём', uz: 'Boshlaymiz.' }] });
const content = seen.at(-1).body.messages.at(-1).content;
check('<начало> перед куском', content.startsWith('<начало>\nподрядчик обязан направить уведомление\n</начало>\n\nв течение 28 дней'), content);
check('термины ищутся и в <начало>', content.includes('уведомление — xabarnoma') && content.includes('Подрядчик — Pudratchi'), content);
check('system описывает <начало>', seen.at(-1).body.system[0].text.includes('<начало>'));
r = await call({ key: 'secret', text: 'x', pending: [1, null, 'a', 'b', 'c'] });
check('pending: мусор отброшен, не больше двух', seen.at(-1).body.messages.at(-1).content.startsWith('<начало>\nb c\n</начало>'), seen.at(-1).body.messages.at(-1).content);

// ——— порядок ———
await call({ key: 'secret', text: 'кусок', seq: 7, sid: 'ab12cd34', start: true });
let l = lastLine();
check('seq, sid, start в ленте', l.seq === 7 && l.sid === 'ab12cd34' && l.start === true, JSON.stringify(l));
await call({ key: 'secret', text: 'кусок', seq: -1, sid: '<script>', start: 'yes' });
l = lastLine();
check('мусорные seq/sid/start не попадают в ленту', !('seq' in l) && l.sid === 'script' && !('start' in l), JSON.stringify(l));

// ——— Zoom отдельным действием ———
const TOKEN = 'https://wmcc.zoom.us/closedcaption?id=200610693&signature=nYtX';
const before = seen.length;
r = await call({ key: 'secret', action: 'zoom', zoom: TOKEN, text: 'Pudratchi xabarnoma yubordi.' });
let z = zoomCalls.at(-1);
check('zoom: строка ушла, модель не вызывалась', r.data.zoom === 'ok' && z?.body === 'Pudratchi xabarnoma yubordi.' && seen.length === before, JSON.stringify(r.data));
check('zoom: seq=1, lang=uz-UZ, подпись цела', z.url.searchParams.get('seq') === '1' && z.url.searchParams.get('lang') === 'uz-UZ' && z.url.searchParams.get('signature') === 'nYtX', z.url.search);
await call({ key: 'secret', action: 'zoom', zoom: TOKEN, text: 'ikkinchi' });
check('zoom: seq растёт', zoomCalls.at(-1).url.searchParams.get('seq') === '2');
await call({ key: 'secret', action: 'zoom', zoom: TOKEN + '&subconfid=x', text: 'zal' });
check('zoom: у зала свой seq', zoomCalls.at(-1).url.searchParams.get('seq') === '1');
await call({ key: 'secret', action: 'zoom', zoom: TOKEN, text: 'English line', lang: 'en' });
check('zoom: язык субтитров по языку перевода (en → en-US)', zoomCalls.at(-1).url.searchParams.get('lang') === 'en-US');
await call({ key: 'secret', action: 'zoom', zoom: TOKEN, text: 'x', lang: 'xx' });
check('zoom: неизвестный язык → uz-UZ, как раньше', zoomCalls.at(-1).url.searchParams.get('lang') === 'uz-UZ');
zoomMode = 'rejectLang';
r = await call({ key: 'secret', action: 'zoom', zoom: TOKEN, text: 'til' });
check('zoom: отверг lang → повтор без кода', r.data.zoom === 'ok' && !zoomCalls.at(-1).url.searchParams.has('lang'), JSON.stringify(r.data));
zoomMode = 'notStarted';
r = await call({ key: 'secret', action: 'zoom', zoom: TOKEN, text: 'erta' });
check('zoom: встреча не начата', r.data.zoom === 'error' && /не начат/.test(r.data.zoomError), JSON.stringify(r.data));
zoomMode = 'ok';
const zc = zoomCalls.length;
r = await call({ key: 'secret', action: 'zoom', zoom: 'https://zoom.us.evil.example/closedcaption?id=1', text: 'x' });
check('zoom: чужой адрес отвергнут', r.data.zoom === 'error' && zoomCalls.length === zc);
r = await call({ key: 'nope', action: 'zoom', zoom: TOKEN, text: 'x' });
check('zoom: без ключа — 401', r.status === 401);
r = await call({ key: 'secret', text: 'перевод', zoom: TOKEN });
check('перевод больше не шлёт в Zoom сам', zoomCalls.length === zc);

// ——— суточный лимит: счётчик до вызова модели ———
for (const k of kv.keys()) if (k.startsWith('tarjima:count:')) kv.set(k, 1000);
{
  const n = seen.length;
  const r = await call({ key: 'secret', text: 'сверх лимита' });
  check('лимит: ошибка и модель не вызывалась', /лимит 1000/.test(r.data.error ?? '') && seen.length === n, JSON.stringify(r.data));
}

// ——— «Новое занятие» ———
r = await call({ key: 'secret', reset: true });
check('сброс ленты', r.data.reset === true && !kv.has('tarjima:main'));

console.log(`\n${ok}/${total}`);
anthropic.close();
redis.close();
process.exitCode = ok === total ? 0 : 1;
