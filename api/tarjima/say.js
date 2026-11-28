// Живой переводчик, продовая часть: приём фразы от преподавателя.
//
// Лектор говорит по-русски, по-английски или по-узбекски (src), перевод идёт
// на один или два других языка сразу (to) — каждый своим параллельным
// запросом к модели, так что второй язык не прибавляет задержки.
//
// Локальная версия (tools/translator/server.mjs) раздаёт субтитры через SSE и
// держит слушателей в памяти процесса. На Vercel так нельзя: функции живут
// секунды, а каждый запрос попадает в свой экземпляр — зритель, подключённый
// к одному, не увидит фразу, ушедшую в другой. Поэтому здесь фразы кладутся
// в общее хранилище (Upstash Redis через REST), а зрители забирают их опросом
// из api/tarjima/feed.js.
//
// Три действия:
//   перевод (по умолчанию) — фраза → модель → лента;
//   action: 'zoom'         — готовая строка → субтитры в сам звонок Zoom.
//                            Отдельно от перевода: куски переводятся
//                            параллельно, а в Zoom должны уйти по порядку, и
//                            порядок знает только страница преподавателя;
//   reset: true            — «Новое занятие», очистить ленту.
//
// Доступ закрыт ключом, а сверху ещё суточный лимит кусков: каждый вызов
// модели стоит денег, и утёкший ключ не должен превращаться в открытый счёт.
//
// Точность и скорость меряет tools/translator/eval.mjs.
//
// Переменные окружения Vercel:
//   TARJIMA_KEY          — пароль преподавателя
//   TARJIMA_API_KEY      — необязательно: ключ шлюза, через который ходит
//                          SMM-бот (MWAPI_KEY в его Cloudflare). Если задан,
//                          перевод сначала идёт через шлюз;
//   TARJIMA_BASE_URL     — необязательно, адрес шлюза, по умолчанию
//                          https://api.fableaiapi.com
//   ANTHROPIC_API_KEY    — прямой ключ Anthropic; запасной, если шлюз не
//                          ответил (ключ шлюза истёк, кончились деньги)
//   KV_REST_API_URL      — ставит интеграция Upstash
//   KV_REST_API_TOKEN    — ставит интеграция Upstash
//   TARJIMA_MODEL        — необязательно, один из ключей VARIANTS ниже
//   TARJIMA_DAILY_LIMIT  — необязательно, кусков в сутки, по умолчанию 5000

// Функция работает в Вашингтоне, рядом с хранилищем Upstash (iad1) и с API
// Anthropic. Без этого она запускалась бы рядом со слушателем и каждый
// внутренний шаг — счётчик, модель, запись в ленту — ходил бы через океан:
// лишние полсекунды на каждой фразе. Дальний путь остаётся один — от
// браузера до функции.
export const config = { runtime: 'edge', regions: ['iad1'] };

import Anthropic from '@anthropic-ai/sdk';
import { findTerms } from '../../src/data/fidicGlossary.mjs';
import { LANGS, isLang, systemPrompt, termLine } from '../../src/data/tarjimaLangs.mjs';

// Варианты модели. price — $ за миллион токенов: вход, выход, чтение кэша
// (доля от входа). Только для оценки стоимости на странице преподавателя,
// счёт выставляет Anthropic или шлюз.
//
// thinking: перевод куска в шесть слов не требует размышлений, а каждая
// лишняя секунда — субтитр, отстающий от лектора. У Sonnet 5.5 размышления
// выключаются только так ('between_tools'), у Haiku 5.5 — 'disabled'; у
// Opus 5.5 не выключаются вовсе, остаётся низкий effort.
const VARIANTS = {
  'claude-sonnet-5-5': { model: 'claude-sonnet-5-5', effort: 'low', thinking: { type: 'between_tools' }, price: [2, 10, 0.05] },
  // fallbacks — при отказе модели Anthropic сам переспрашивает другую
  // (только на прямом ключе: шлюз беты не пропускает).
  'claude-opus-5-5': { model: 'claude-opus-5-5', effort: 'low', fallbacks: true, price: [4, 20, 0.05] },
  // Тот же Opus 5.5, генерирует до 2.5 раза быстрее — за двойную цену.
  'claude-opus-5-5-fast': { model: 'claude-opus-5-5', effort: 'low', speed: 'fast', price: [8, 40, 0.05] },
  'claude-haiku-5-5': { model: 'claude-haiku-5-5', effort: 'low', thinking: { type: 'disabled' }, price: [0.1, 0.5, 0.1] },
  // Прежние, замеренные 22.09.2026.
  'claude-opus-5': { model: 'claude-opus-5', effort: 'low', fallbacks: true, price: [5, 25, 0.1] },
  'claude-opus-5-fast': { model: 'claude-opus-5', effort: 'low', fast: true, price: [10, 50, 0.1] },
  'claude-sonnet-5': { model: 'claude-sonnet-5', effort: 'low', price: [2, 10, 0.1] },
  // У Haiku 4.5 нет параметра effort; кэш у неё начинается с 4096 токенов,
  // наша постоянная часть короче — поэтому она читает её всякий раз целиком.
  'claude-haiku-4-5': { model: 'claude-haiku-4-5', price: [1, 5, 0.1] },
};
// Модель по умолчанию — по замеру 28.11.2026 (tools/translator/bench.mjs, все
// шесть пар, ~130 кусков на модель): по смыслу Opus 5.5, Sonnet 5.5 и Haiku
// 5.5 близки, через шлюз Opus 5.5 самый быстрый и ровный (медиана 3.0–3.6 с,
// 95% — 5–7 с), но вдвое дороже Sonnet. Поэтому: пока платит кредит шлюза
// (задан TARJIMA_API_KEY или ANTHROPIC_BASE_URL ведёт в шлюз — так на проде
// с 16.11.2026) — Opus 5.5; на прямом ключе Anthropic — Sonnet 5.5.
// Задать явно — TARJIMA_MODEL в Vercel.
//
// Шлюз узнаём по адресу: он не пропускает беты, и им их не шлём.
export function viaGateway(url) {
  try {
    return /(^|\.)fableaiapi\.com$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
}
const DEFAULT_VARIANT = VARIANTS[process.env.TARJIMA_MODEL]
  ? process.env.TARJIMA_MODEL
  : process.env.TARJIMA_API_KEY || viaGateway(process.env.ANTHROPIC_BASE_URL)
    ? 'claude-opus-5-5'
    : 'claude-sonnet-5-5';

const DAILY_LIMIT = Number(process.env.TARJIMA_DAILY_LIMIT) || 5000;
const TTL = 21600; // 6 часов: занятие кончилось — след сам убрался
const CONTEXT_MAX = 4;
const PENDING_MAX = 2;
const TARGETS_MAX = 2;

/**
 * Адрес и токен хранилища. Мастер подключения Upstash даёт переменным имена
 * в зависимости от выбранного префикса, поэтому одно жёстко заданное имя —
 * это лишняя буква в мастере и молча погасшие субтитры. Сначала стандартные
 * имена, потом поиск по виду значения: адрес REST у Upstash всегда
 * *.upstash.io, а токен лежит рядом под тем же префиксом.
 */
function store() {
  const env = process.env;

  let url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  let token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return { url, token };

  const isRest = (v) => typeof v === 'string' && /^https:\/\/[\w.-]+\.upstash\.io\/?$/.test(v.trim());
  const found = Object.entries(env).find(([n, v]) => isRest(v) && !n.includes('READ_ONLY'));
  if (!found) return { url: null, token: null };

  // «FOO_URL» → «FOO_», дальше ищем токен под тем же префиксом.
  const prefix = found[0].replace(/URL$/, '');
  token =
    token ||
    Object.entries(env).find(
      ([n, v]) => v && n.startsWith(prefix) && n.endsWith('TOKEN') && !n.includes('READ_ONLY'),
    )?.[1] ||
    null;

  return { url: found[1].trim().replace(/\/$/, ''), token };
}

/** Несколько команд одним HTTP-запросом: меньше задержка до субтитра. */
async function pipeline(commands) {
  const { url, token } = store();
  if (!url || !token) throw new Error('KV не подключён: нет KV_REST_API_URL / KV_REST_API_TOKEN');
  const res = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`KV ${res.status}: ${(await res.text()).slice(0, 160)}`);
  return (await res.json()).map((r) => r.result);
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

/**
 * Последние куски с их переводами — от страницы преподавателя, в порядке
 * речи. Прежний вид { ru, uz } (страница до появления языков) понимаем как
 * исходный текст и узбекский перевод.
 */
function cleanContext(raw, tgt) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c) => {
      if (!c || typeof c !== 'object') return null;
      const src = typeof c.text === 'string' ? c.text : c.ru;
      const out = c.tr && typeof c.tr === 'object' ? c.tr[tgt] : tgt === 'uz' ? c.uz : undefined;
      return typeof src === 'string' && typeof out === 'string' && src.trim() && out.trim()
        ? { src: src.trim().slice(0, 400), out: out.trim().slice(0, 600) }
        : null;
    })
    .filter(Boolean)
    .slice(-CONTEXT_MAX);
}

/** Куски, отправленные раньше этого и ещё не переведённые. */
function cleanPending(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s) => typeof s === 'string' && s.trim())
    .slice(-PENDING_MAX)
    .map((s) => s.trim().slice(0, 400));
}

/**
 * Язык речи и языки перевода. Без них — как было до появления языков:
 * русский → узбекский, чтобы старая страница преподавателя не сломалась.
 */
function languages(body) {
  const src = body.src === undefined ? 'ru' : body.src;
  if (!isLang(src)) return { error: `неизвестный язык речи: ${String(src).slice(0, 12)}` };
  let to = body.to === undefined ? (src === 'ru' ? ['uz'] : null) : body.to;
  if (typeof to === 'string') to = [to];
  if (!Array.isArray(to) || !to.length) return { error: 'не указан язык перевода' };
  const targets = [...new Set(to)].filter((t) => isLang(t) && t !== src).slice(0, TARGETS_MAX);
  if (!targets.length) return { error: 'язык перевода должен отличаться от языка речи' };
  return { src, targets };
}

// ——— Zoom ———
//
// Организатор в звонке: «Показать субтитры» → «Настроить ручного
// титровальщика» → «Копировать API token». Это адрес вида
// https://wmcc.zoom.us/closedcaption?id=…&signature=…; строки субтитров
// отправляются на него POST-запросами text/plain с растущим seq.
//
// Шлём с сервера, а не из браузера: так адрес проверяется, и функцию нельзя
// заставить отправлять запросы куда попало.

/** Разбирает вставленный токен. null — поле пустое; { error } — вставлено не то. */
function zoomTarget(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let u;
  try {
    u = new URL(raw.trim());
  } catch {
    return { error: 'это не ссылка — скопируйте API token в Zoom ещё раз' };
  }
  const id = u.searchParams.get('id');
  if (u.protocol !== 'https:' || !/(^|\.)zoom\.us$/.test(u.hostname) || u.pathname !== '/closedcaption' || !id)
    return { error: 'это не API token субтитров Zoom' };
  u.searchParams.delete('seq');
  u.searchParams.delete('lang');
  // У каждого сессионного зала свой адрес (subconfid) — и свой счёт seq.
  return { url: u.toString(), seqKey: `tarjima:zoomseq:${id}:${u.searchParams.get('subconfid') ?? ''}` };
}

async function sendToZoom(target, seq, text, lang) {
  const post = (code) => {
    const u = new URL(target.url);
    u.searchParams.set('seq', String(seq));
    if (code) u.searchParams.set('lang', code);
    return fetch(u, {
      method: 'POST',
      headers: { 'content-type': 'text/plain; charset=utf-8' },
      body: text,
    });
  };

  let res = await post(lang);
  // Принимает ли Zoom код узбекского, в его документации не сказано. Если
  // запрос отвергнут не из-за того, что звонок не начат, — повторяем без кода.
  if (res.status === 400) {
    const reason = await res.text();
    if (!/not started/i.test(reason)) res = await post(null);
    else throw new Error('Zoom: звонок ещё не начат');
  }
  if (!res.ok) throw new Error(`Zoom ${res.status}: ${(await res.text()).slice(0, 120)}`);
}

async function zoomAction(body) {
  const target = zoomTarget(body.zoom);
  if (!target) return json({ zoom: null });
  if (target.error) return json({ zoom: 'error', zoomError: target.error });
  const text = String(body.text ?? '').trim().slice(0, 2000);
  if (!text) return new Response('empty', { status: 400 });
  const lang = LANGS[isLang(body.lang) ? body.lang : 'uz'].zoom;

  let seq;
  try {
    [seq] = await pipeline([
      ['INCR', target.seqKey],
      ['EXPIRE', target.seqKey, 86400],
    ]);
  } catch {
    seq = Date.now(); // без хранилища — хотя бы растущее число
  }
  try {
    await sendToZoom(target, seq, text, lang);
    return json({ zoom: 'ok' });
  } catch (e) {
    return json({ zoom: 'error', zoomError: String(e.message ?? e) });
  }
}

// ——— Перевод ———
//
// Кто переводит. Сначала шлюз SMM-бота (если задан TARJIMA_API_KEY), потом
// прямой ключ Anthropic. Шлюз, который только что не ответил, полминуты не
// трогаем: иначе каждый кусок платил бы его таймаутом, пока лектор говорит.

const providers = () => {
  const env = process.env;
  const list = [];
  if (env.TARJIMA_API_KEY)
    list.push({
      name: 'gateway',
      gateway: true,
      apiKey: env.TARJIMA_API_KEY,
      baseURL: (env.TARJIMA_BASE_URL || 'https://api.fableaiapi.com').replace(/\/$/, ''),
    });
  // ANTHROPIC_API_KEY — с адресом из ANTHROPIC_BASE_URL, если он задан (SDK
  // берёт его сам). На проде это тоже шлюз — ключ сайта, общий с чатом.
  if (env.ANTHROPIC_API_KEY) {
    const gw = viaGateway(env.ANTHROPIC_BASE_URL);
    list.push({ name: gw ? 'site-gateway' : 'anthropic', gateway: gw, apiKey: env.ANTHROPIC_API_KEY });
  }
  return list;
};

const clients = new Map();
const downUntil = new Map();
const DOWN_MS = 30_000;

function clientFor(p, last) {
  const k = `${p.name}:${last}`;
  if (!clients.has(k))
    clients.set(
      k,
      // Субтитр, пришедший через 15 секунд, уже никому не нужен: короткий
      // таймаут. Повтор — только у последнего в очереди: у остальных
      // повтором служит следующий.
      // authToken: null — SDK иначе сам добавит ANTHROPIC_AUTH_TOKEN из
      // окружения, и чужой токен ушёл бы на шлюз.
      new Anthropic({ apiKey: p.apiKey, authToken: null, ...(p.baseURL && { baseURL: p.baseURL }), timeout: last ? 12_000 : 8_000, maxRetries: last ? 1 : 0 }),
    );
  return clients.get(k);
}

// Модель изредка повторяет в ответе служебный блок из сообщения (замер
// 28.11.2026: «<термины> Variation — Variation </термины>» после перевода).
// Слушатели не должны увидеть его в субтитрах.
const stripService = (t) =>
  t
    .replace(/<(термины|начало)>[\s\S]*?(<\/\1>|$)/g, '')
    .replace(/<\/?(термины|начало)>/g, '')
    .trim();

// Шлюз иногда заставляет модель «вызвать» веб-поиск, которого нет, и весь
// ответ — эта заглушка. Слушателям её показывать нельзя.
const isToolStub = (t) =>
  /^\s*\[(web_search|web_fetch|search|fetch)\b[^\]]*\]/i.test(t) || /not executed: the limit for server-side tool calls/i.test(t);

function buildMessages(text, src, tgt, context, pending) {
  const messages = [];
  for (const c of context) messages.push({ role: 'user', content: c.src }, { role: 'assistant', content: c.out });

  // Какие термины словаря прозвучали — рядом с куском: словарь длинный, и
  // прямая подсказка надёжнее, чем надежда, что модель сама сопоставит падеж.
  const terms = findTerms([...pending, text].join(' '), 20, src)
    .map((t) => termLine(t, src, tgt))
    .filter(Boolean);
  let content = text;
  if (pending.length) content = `<начало>\n${pending.join(' ')}\n</начало>\n\n${content}`;
  if (terms.length) content += `\n\n<термины>\n${terms.join('\n')}\n</термины>`;
  messages.push({ role: 'user', content });
  return messages;
}

async function callModel(client, p, v, messages, system, fast) {
  const gateway = !!p.gateway;
  const betas = [];
  // Беты шлюз не пропускает — там без серверного отката и без беты быстрого режима.
  if (v.fallbacks && !gateway) betas.push('server-side-fallback-2026-07-01');
  if (fast && !gateway) betas.push('fast-mode-2026-02-01');
  const params = {
    model: v.model,
    max_tokens: 4000,
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages,
    ...(v.effort && { output_config: { effort: v.effort } }),
    ...(v.thinking && { thinking: v.thinking }),
    ...(v.fallbacks && !gateway && { fallbacks: 'default' }),
    ...(fast && !gateway && { speed: 'fast' }),
    ...(v.speed && { speed: v.speed }),
  };
  return betas.length ? client.beta.messages.create({ ...params, betas }) : client.messages.create(params);
}

/** Один перевод у одного переводчика. Ошибка с final — другой не поможет. */
async function attempt(p, last, v, variantName, messages, system) {
  const client = clientFor(p, last);
  let res;
  let fastUsed = !!v.fast;
  try {
    res = await callModel(client, p, v, messages, system, fastUsed);
  } catch (e) {
    // У быстрого режима свой лимит запросов: упёрлись — переводим обычным.
    if (!(fastUsed && e instanceof Anthropic.RateLimitError)) throw e;
    fastUsed = false;
    res = await callModel(client, p, v, messages, system, false);
  }
  // Отказ модели — это про текст, а не про того, кто переводит:
  // у другого будет тот же отказ.
  if (res.stop_reason === 'refusal') throw Object.assign(new Error('модель отказалась переводить этот кусок'), { final: true });
  const out = stripService(
    res.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join(''),
  );
  if (!out) throw new Error('модель вернула пустой перевод');
  if (isToolStub(out)) throw new Error('шлюз вернул заглушку вместо перевода');

  // Кэш: запись дороже обычного входа в 1.25 раза, чтение — дешевле в
  // 10–20 раз, в зависимости от модели.
  const u = res.usage ?? {};
  const tokens = {
    in: u.input_tokens ?? 0,
    out: u.output_tokens ?? 0,
    cacheWrite: u.cache_creation_input_tokens ?? 0,
    cacheRead: u.cache_read_input_tokens ?? 0,
  };
  const [pin, pout, read] = fastUsed ? v.price : VARIANTS[v.fast ? 'claude-opus-5' : variantName].price;
  const cost = ((tokens.in + tokens.cacheWrite * 1.25 + tokens.cacheRead * read) * pin + tokens.out * pout) / 1e6;
  return { out, cost, tokens, fast: fastUsed, provider: p.name };
}

/**
 * Перевод с подстраховкой. Сначала первый переводчик (шлюз); отказал —
 * сразу следующий. Молчит дольше TARJIMA_HEDGE_MS (замер 28.11.2026: у
 * шлюза бывают ответы через 15–25 с) — следующий запускается параллельно,
 * и берётся тот перевод, что пришёл раньше. Субтитр, опоздавший на 20
 * секунд, хуже лишнего запроса.
 */
async function translate(text, src, tgt, context, pending, variantName) {
  const list = providers();
  if (!list.length) throw new Error('ANTHROPIC_API_KEY не задан на сервере');
  const v = VARIANTS[variantName];
  const messages = buildMessages(text, src, tgt, context, pending);
  const system = systemPrompt(src, tgt);

  const now = Date.now();
  const live = list.filter((p) => !(downUntil.get(p.name) > now));
  const order = live.length ? live : list;
  const hedgeMs = Number(process.env.TARJIMA_HEDGE_MS) || 5000;

  return new Promise((resolve, reject) => {
    let done = false;
    let launched = 0;
    let failed = 0;
    let timer = null;
    const finish = (fn, x) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      fn(x);
    };
    const launch = () => {
      if (done || launched >= order.length) return;
      const i = launched++;
      const p = order[i];
      if (launched < order.length) timer = setTimeout(launch, hedgeMs);
      attempt(p, i === order.length - 1, v, variantName, messages, system).then(
        (r) => {
          downUntil.delete(p.name);
          finish(resolve, r);
        },
        (e) => {
          failed++;
          if (e.final) return finish(reject, e);
          // Упавшего полминуты не трогаем, если есть кем заменить.
          if (order.length > 1) downUntil.set(p.name, Date.now() + DOWN_MS);
          if (failed === order.length) return finish(reject, e);
          if (launched === i + 1) {
            clearTimeout(timer);
            launch();
          }
        },
      );
    };
    launch();
  });
}

function describe(e) {
  if (e instanceof Anthropic.APIError) {
    const msg = e.error?.error?.message || e.message;
    return `Anthropic ${e.status ?? ''}: ${msg}`.slice(0, 300);
  }
  return String(e?.message ?? e).slice(0, 300);
}

// Модель пишет o‘/g‘ то типографским знаком, то прямым апострофом
// («bo'yicha» и «bo‘yicha» в одном абзаце). Приводим к официальному виду:
// o‘, g‘ — знак ‘, тутуқ белгиси (da’vo) — знак ’. Английское «Engineer's»
// не трогаем: перед s апостроф узбекским не бывает.
const uzApostrophes = (s) =>
  s.replace(/([OoGg])['ʻ`ʼ’]/g, '$1‘').replace(/([A-Za-z])['ʻ`ʼ](?=[a-z])(?!s\b)/g, '$1’');

// Кусок без смысла (шум, «ээ») модель помечает ∅.
const isEmpty = (s) => /^[∅\s.]*$/.test(s);

export default async function handler(req) {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response('bad json', { status: 400 });
  }

  const expected = process.env.TARJIMA_KEY;
  if (!expected) return new Response('TARJIMA_KEY не задан на сервере', { status: 500 });
  if (body.key !== expected) return new Response('неверный ключ', { status: 401 });

  if (body.action === 'zoom') return zoomAction(body);

  const room = String(body.room ?? 'main').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'main';

  // «Новое занятие»: убрать прежние фразы, чтобы пробы перед эфиром не
  // висели у слушателей в хвосте ленты.
  if (body.reset) {
    try {
      await pipeline([['DEL', `tarjima:${room}`]]);
    } catch (e) {
      return new Response('хранилище: ' + String(e.message ?? e), { status: 500 });
    }
    return json({ reset: true });
  }

  const text = String(body.text ?? '').trim().slice(0, 2000);
  if (!text) return new Response('empty', { status: 400 });

  const langs = languages(body);
  if (langs.error) return new Response(langs.error, { status: 400 });
  const { src, targets } = langs;

  // Модель можно переопределить на запрос — только из списка VARIANTS: так
  // eval.mjs сравнивает модели на одном и том же проде.
  const variant = VARIANTS[body.model] ? body.model : DEFAULT_VARIANT;

  // Порядок кусков: страница преподавателя шлёт их параллельно, ответы
  // могут прийти не по порядку. Номер и сессия едут в ленту, и страница
  // слушателя расставляет куски сама. start — первый кусок нового
  // высказывания: там слушатель начинает новый абзац.
  const seq = Number.isInteger(body.seq) && body.seq >= 0 ? body.seq : undefined;
  const sid = typeof body.sid === 'string' ? body.sid.replace(/[^a-z0-9]/gi, '').slice(0, 16) || undefined : undefined;

  const started = Date.now();

  // Счётчик — до вызова модели: лимит, проверяемый после, денег не бережёт.
  // Функция стоит рядом с хранилищем, так что это миллисекунды. Если
  // хранилище недоступно, занятие важнее счётчика.
  const dayKey = `tarjima:count:${new Date().toISOString().slice(0, 10)}`;
  const count = await pipeline([
    ['INCR', dayKey],
    ['EXPIRE', dayKey, 172800],
  ])
    .then((r) => r[0])
    .catch(() => null);

  const pending = cleanPending(body.pending);
  const modelStarted = Date.now();
  const results = {};
  if (count !== null && count > DAILY_LIMIT) {
    for (const t of targets) results[t] = { error: `дневной лимит ${DAILY_LIMIT} фраз исчерпан` };
  } else {
    await Promise.all(
      targets.map((t) =>
        translate(text, src, t, cleanContext(body.context, t), pending, variant).then(
          (r) => (results[t] = r),
          (e) => (results[t] = { error: describe(e) }),
        ),
      ),
    );
  }
  const modelMs = Date.now() - modelStarted;

  const ok = targets.filter((t) => !results[t].error);
  const cost = ok.reduce((s, t) => s + results[t].cost, 0);
  const tokens = ok.length
    ? ok.reduce(
        (s, t) => {
          for (const k of Object.keys(s)) s[k] += results[t].tokens[k];
          return s;
        },
        { in: 0, out: 0, cacheWrite: 0, cacheRead: 0 },
      )
    : null;
  const provider = ok.length ? [...new Set(ok.map((t) => results[t].provider))].join('+') : null;

  // Шум в ленту и в Zoom не идёт, иначе слушатели прочли бы извинения модели
  // вместо субтитра. Решает основной язык перевода.
  if (ok.includes(targets[0]) && isEmpty(results[targets[0]].out))
    return json({ ru: text, uz: '', skip: true, ms: Date.now() - started, modelMs, cost, tokens, model: variant, provider, count });

  const tr = {};
  for (const t of ok) if (!isEmpty(results[t].out)) tr[t] = t === 'uz' ? uzApostrophes(results[t].out) : results[t].out;
  const fail = targets.filter((t) => !tr[t]);
  const errors = Object.fromEntries(targets.filter((t) => results[t].error).map((t) => [t, results[t].error]));

  // Строка ленты. ru — исходный текст (имя поля историческое: так его читают
  // страницы слушателей, открытые до появления языков), uz — то, что такая
  // страница покажет переводом. Признак «это не перевод» — raw, без текста
  // ошибки: слушателям внутренности сервера ни к чему, а вот знать, что
  // перед ними оригинал, а не перевод, — обязательно.
  const primary = tr.uz ?? tr[targets[0]];
  const line = { ru: text, uz: primary ?? text, src, to: targets, tr, at: Date.now() };
  if (!primary) line.raw = true;
  if (fail.length) line.fail = fail;
  if (seq !== undefined) line.seq = seq;
  if (sid) line.sid = sid;
  if (body.start === true) line.start = true;

  let total = null;
  let storeError = null;
  try {
    const key = `tarjima:${room}`;
    [total] = await pipeline([
      ['RPUSH', key, JSON.stringify(line)],
      ['EXPIRE', key, TTL],
    ]);
  } catch (e) {
    storeError = String(e.message ?? e);
  }

  // Преподавателю — подробности: ему чинить и считать. modelMs отделяет
  // время модели от остального; region показывает, где отработала функция.
  return json({
    ...line,
    ms: Date.now() - started,
    modelMs,
    error: Object.values(errors)[0] ?? null,
    errors,
    storeError,
    total,
    cost,
    tokens,
    model: variant,
    provider,
    fast: ok.some((t) => results[t].fast),
    region: process.env.VERCEL_REGION ?? null,
    count,
    limit: DAILY_LIMIT,
  });
}
