// Словарь терминов FIDIC RU → UZ для живого переводчика (api/tarjima/say.js,
// tools/translator/server.mjs, tools/translator/eval.mjs).
//
// Первые 92 термина (BASE) — только из уже опубликованного, ни одного придуманного.
// Остальные 179 — в fidicGlossaryExtra.mjs, составлены по тексту FIDIC 2017.
// Откуда взята первая часть:
//   • bridgeconsult.uz — русская и узбекская версии /academy/ и
//     /contract-support/ (src/data/academy.*.ts, offer.*.ts), пройденные
//     параллельно по одинаковым ключам;
//   • fidic.uz — глоссарий (src/data/glossary.ts) и названия пунктов в
//     справочнике (src/data/clauseReference.ts).
//
// Где сайты расходятся, взят один вариант: сначала bridgeconsult.uz (сайт
// компании, чьи это лекции), затем глоссарий fidic.uz. Модели нужен один
// термин на одно понятие, иначе она будет называть одно и то же по-разному.
// Все расхождения — в tools/translator/TERMS-TO-CONFIRM.md.
//
// Чего здесь нет. Узбекские тексты обоих сайтов не вычитаны носителем-юристом
// (справочник fidic.uz сам помечен «should be reviewed by a FIDIC specialist»),
// значит и словарь не вычитан. Его должна пройти глазами Лариса Константиновна.
//
// Лежит вне api/: Vercel считает функцией каждый .js внутри api/.
//
// Поля:
//   en  — как термин звучит по-английски; модель оставляет его как есть;
//   asr — как распознавание Chrome записывает английский термин русскими
//         буквами. Совпадает только целым словом с коротким окончанием,
//         чтобы «клей» не стал «клеймом»;
//   fidic — полное английское название из текста FIDIC 2017, когда en —
//         сокращение (IPC → Interim Payment Certificate) или его нет. Нужно,
//         когда лектор говорит по-английски или перевод идёт на английский.
//         В отличие от узбекского, это не перевод: FIDIC написан по-английски,
//         это слова самих контрактов. Но и их стоит показать Ларисе
//         Константиновне — там, где у понятия в FIDIC нет определённого
//         термина («протокол», «доказательная база»), выбор мой;
//   uzGeneric — узбекская форма — ещё и обычное слово; в узбекской речи по
//         ней термин не ищется.

import { EXTRA } from './fidicGlossaryExtra.mjs';

// Первая часть, 92 термина — только из опубликованного (см. выше).
const BASE = [
  // Стороны и участники
  { ru: 'Инженер', uz: 'Muhandis', fidic: 'Engineer' },
  { ru: 'Заказчик', uz: 'Buyurtmachi', fidic: 'Employer' },
  { ru: 'Подрядчик', uz: 'Pudratchi', fidic: 'Contractor' },
  { ru: 'субподрядчик', uz: 'subpudratchi', fidic: 'Subcontractor' },
  { ru: 'поставщик', uz: 'yetkazib beruvchi', fidic: 'supplier' },
  { ru: 'сметчик', uz: 'smetachi', en: 'QS', fidic: 'quantity surveyor' },
  { ru: 'планировщик', uz: 'rejalashtiruvchi', en: 'planner' },

  // Контракт и документы
  { ru: 'контракт', uz: 'shartnoma', fidic: 'Contract' },
  { ru: 'договор субподряда', uz: 'subpudrat shartnomasi', fidic: 'subcontract' },
  { ru: 'пункт', uz: 'band', fidic: 'Sub-Clause' },
  { ru: 'раздел', uz: 'bo‘lim', fidic: 'Clause' },
  { ru: 'договорная переписка', uz: 'shartnomaviy yozishmalar', fidic: 'contract correspondence' },
  { ru: 'переписка', uz: 'yozishmalar', fidic: 'correspondence' },
  { ru: 'протокол', uz: 'bayonnoma', fidic: 'minutes' },
  { ru: 'исполнительная документация', uz: 'ijro hujjatlari', fidic: 'as-built documents' },
  { ru: 'исполнительные схемы', uz: 'ijro chizmalari', fidic: 'as-built drawings' },
  { ru: 'текущие записи', uz: 'joriy yozuvlar', en: 'contemporary records' },
  { ru: 'представления на согласование', uz: 'kelishuvga taqdim etishlar', en: 'Submittals' },
  { ru: 'согласование', uz: 'kelishuv', fidic: 'approval' },
  { ru: 'программа работ', uz: 'ishlar dasturi', en: 'Programme' },
  { ru: 'ведомость объёмов', uz: 'hajmlar qaydnomasi', en: 'BoQ', asr: ['боку', 'би о кью'], fidic: 'Bill of Quantities' },
  { ru: 'проектирование', uz: 'loyihalash', en: 'Design' },
  { ru: 'гармонизированная форма МФО', uz: 'XTB uyg‘unlashtirilgan shakli', en: 'Pink Book' },

  // Уведомления, претензии, споры
  { ru: 'уведомление о несогласии', uz: 'rozilik bildirmaslik xabari', en: 'Notice of Dissatisfaction' },
  { ru: 'уведомление', uz: 'xabarnoma', en: 'notice' },
  { ru: 'заблаговременное предупреждение', uz: 'oldindan ogohlantirish', en: 'Advance Warning' },
  { ru: 'пресекательный срок', uz: 'qat’iy muddat', en: 'time-bar' },
  { ru: 'претензионная работа', uz: 'da’vo ishi', fidic: 'claims management' },
  { ru: 'претензионная процедура', uz: 'da’vo tartibi', fidic: 'claims procedure' },
  { ru: 'претензия', uz: 'da’vo', en: 'Claim', asr: ['клейм', 'клэйм'] },
  { ru: 'право требования', uz: 'talab huquqi', en: 'entitlement' },
  { ru: 'встречные требования', uz: 'qarshi talablar', fidic: 'counterclaims' },
  { ru: 'требование', uz: 'talab' },
  { ru: 'причинно-следственная связь', uz: 'sabab-oqibat bog‘lanishi', fidic: 'causation' },
  { ru: 'доказательная база', uz: 'dalillar bazasi', fidic: 'supporting evidence' },
  { ru: 'доказательства', uz: 'dalillar', fidic: 'evidence' },
  { ru: 'определение Инженера', uz: 'Muhandis qarori', en: 'Determination' },
  { ru: 'совет по спорам', uz: 'nizolar kengashi', en: 'DAAB', asr: ['дааб', 'даб'], fidic: 'Dispute Avoidance/Adjudication Board' },
  { ru: 'предотвращение споров', uz: 'nizolarning oldini olish', fidic: 'dispute avoidance' },
  { ru: 'спор', uz: 'nizo', fidic: 'Dispute' },
  { ru: 'арбитраж', uz: 'arbitraj', fidic: 'arbitration' },

  // Сроки
  { ru: 'продление срока завершения', uz: 'tugatish muddatini uzaytirish', fidic: 'extension of the Time for Completion' },
  { ru: 'продление срока', uz: 'muddatni uzaytirish', en: 'EOT', asr: ['иоти', 'и о ти', 'еот'], fidic: 'extension of time' },
  { ru: 'задержка', uz: 'kechikish', fidic: 'delay' },
  { ru: 'мобилизация', uz: 'mobilizatsiya', fidic: 'mobilisation' },
  { ru: 'приостановление работ', uz: 'ishlarni to‘xtatib turish', en: 'Suspension' },
  { ru: 'приостановка работ', uz: 'ishlarni to‘xtatib turish' },
  { ru: 'приостановление', uz: 'to‘xtatib turish' },
  { ru: 'расторжение', uz: 'bekor qilish', fidic: 'termination' },

  // Изменения и затраты
  { ru: 'изменение', uz: 'o‘zgartirish', en: 'Variation', asr: ['вариэйшн', 'вариейшн', 'вэриэйшн'] },
  { ru: 'оптимизация стоимости', uz: 'qiymatni optimallashtirish', en: 'Value Engineering' },
  { ru: 'дополнительные работы', uz: 'qo‘shimcha ishlar', fidic: 'additional works' },
  { ru: 'дополнительные затраты', uz: 'qo‘shimcha xarajatlar', fidic: 'additional Cost' },
  { ru: 'затраты', uz: 'xarajatlar', en: 'Cost' },
  { ru: 'распределение рисков', uz: 'risklarni taqsimlash', fidic: 'risk allocation' },
  { ru: 'непредвиденные условия', uz: 'oldindan ko‘rib bo‘lmaydigan sharoitlar', en: 'Unforeseeable Conditions' },
  { ru: 'исключительное событие', uz: 'istisno hodisa', en: 'Exceptional Event' },
  { ru: 'условная сумма', uz: 'shartli summa', en: 'Provisional Sum' },
  { ru: 'обмер', uz: 'o‘lchash', en: 'Measurement' },
  { ru: 'объёмы', uz: 'hajmlar', fidic: 'quantities' },

  // Платежи и обеспечения
  { ru: 'промежуточный платёжный сертификат', uz: 'oraliq to‘lov sertifikati', en: 'IPC', asr: ['иписи', 'ай пи си', 'айписи'], fidic: 'Interim Payment Certificate' },
  { ru: 'промежуточный платёж', uz: 'oraliq to‘lov', fidic: 'interim payment' },
  { ru: 'сертификация', uz: 'sertifikatlash', fidic: 'certification' },
  { ru: 'авансовый платёж', uz: 'avans to‘lovi', en: 'Advance Payment' },
  { ru: 'аванс', uz: 'avans', fidic: 'advance' },
  { ru: 'банковская гарантия', uz: 'bank kafolati', fidic: 'bank guarantee' },
  { ru: 'обеспечение исполнения', uz: 'bajarilish ta’minoti', en: 'Performance Security' },
  { ru: 'гарантия', uz: 'kafolat', fidic: 'guarantee' },
  { ru: 'обеспечение', uz: 'ta’minot', fidic: 'security' },
  { ru: 'гарантийные удержания', uz: 'kafolat ushlab qolishlari', en: 'Retention Money' },
  { ru: 'удержание', uz: 'ushlab qolish', en: 'Retention' },
  { ru: 'корректировка цены', uz: 'narx korreksiyasi', fidic: 'price adjustment' },
  { ru: 'денежный поток', uz: 'pul oqimi', fidic: 'cash flow' },
  { ru: 'неоплата', uz: 'to‘lanmaganlik', fidic: 'non-payment' },
  { ru: 'проценты за несвоевременный платёж', uz: 'o‘z vaqtida to‘lanmagan to‘lov uchun foizlar', fidic: 'financing charges' },
  { ru: 'неустойка за просрочку', uz: 'kechikish uchun jarima', en: 'Delay Damages' },
  { ru: 'штрафные санкции', uz: 'jarima sanksiyalari', fidic: 'penalties' },
  { ru: 'штраф', uz: 'jarima', fidic: 'penalty' },
  { ru: 'ликвидные убытки', uz: 'likvid zararlar', fidic: 'liquidated damages' },
  { ru: 'ограничение ответственности', uz: 'javobgarlikni cheklash', en: 'Limitation of Liability' },
  { ru: 'страхование', uz: 'sug‘urta', en: 'Insurance' },

  // Завершение
  { ru: 'акт приёмки', uz: 'qabul qilish dalolatnomasi', en: 'Taking-Over Certificate', asr: ['тейкинг овер', 'тэйкинг овер'] },
  // «qabul qilish» — ещё и просто «принять» («qaror qabul qilish» — принять
  // решение), поэтому в узбекской речи сам по себе не ищется.
  { ru: 'приёмка', uz: 'qabul qilish', en: 'Taking-Over', uzGeneric: true },
  { ru: 'испытания при завершении', uz: 'yakunlashda sinovlar', en: 'Tests on Completion' },
  { ru: 'испытания после завершения', uz: 'yakunlashdan keyingi sinovlar', en: 'Tests after Completion' },
  { ru: 'испытания', uz: 'sinovlar', fidic: 'tests' },
  { ru: 'перечень недоделок', uz: 'kamchiliklar ro‘yxati', en: 'punch list' },
  { ru: 'период уведомления о дефектах', uz: 'nuqsonlar xabar berish davri', en: 'DNP', asr: ['ди эн пи'], fidic: 'Defects Notification Period' },
  { ru: 'период гарантийных обязательств', uz: 'kafolat majburiyatlari davri', fidic: 'defects liability period' },
  { ru: 'сертификат исполнения', uz: 'bajarilish sertifikati', en: 'Performance Certificate' },
  { ru: 'итоговый расчёт', uz: 'yakuniy hisob-kitob', en: 'Final Statement' },

  // Площадка
  { ru: 'строительная площадка', uz: 'qurilish maydoni', fidic: 'Site' },
];

// Весь словарь: 92 + 179 = 271 термин. Вторая часть (fidicGlossaryExtra.mjs)
// составлена 30.11.2026 по тексту FIDIC 2017, а не взята с сайтов, — см. её шапку.
export const TERMS = [...BASE, ...EXTRA];

/** Английские названия термина: как его сокращают и как он звучит полностью. */
export const enNames = (t) => [t.fidic, t.en].filter(Boolean);
/** Одно английское название — для словаря в подсказке: «Interim Payment Certificate (IPC)». */
export const enLabel = (t) => (t.fidic && t.en ? `${t.fidic} (${t.en})` : t.fidic ?? t.en ?? null);

const norm = (s) => s.toLowerCase().replace(/ё/g, 'е');
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Узбекский апостроф (o‘, g‘, тутуқ белгиси) пишут шестью разными знаками, а
// распознавание речи часто теряет его вовсе: «da’vo» приходит как «davo».
const APOS = /[ʻ‘’'`ʼ]/g;
const normUz = (s) => s.toLowerCase().replace(APOS, "'");

/**
 * Русское слово меняет окончание, основа остаётся. Отрезаем от словарной
 * формы столько, сколько обычно занимает окончание, и разрешаем любое своё,
 * но ограниченной длины — иначе «спор» совпал бы со «спортивным». Короткое
 * слово на гласную теряет её («база» → «базы»), на согласную — остаётся
 * целым («спор» не должен стать «способом»).
 */
function wordPattern(word) {
  const w = norm(word);
  if (!/[а-я]/.test(w)) return escape(w);
  // Прилагательное меняет два последних звука: «жёлтая» → «жёлтой», «белая» → «белой».
  const adj = w.length >= 5 && /(ая|яя|ый|ий|ое|ее|ой)$/.test(w);
  const cut = w.length >= 7 || adj ? 2 : w.length >= 5 || /[аяоеиыуюь]$/.test(w) ? 1 : 0;
  return escape(w.slice(0, w.length - cut)) + `[а-я]{0,${cut + 3}}`;
}

/**
 * Узбекский агглютинативен: основа не меняется, к ней прирастают аффиксы
 * («xabarnoma» → «xabarnomani», «xabarnomalarda»). Множественное число в
 * словаре («xarajatlar») отрезаем до основы, иначе не нашлось бы «xarajat».
 * Апостроф — необязательный.
 */
function uzWordPattern(word) {
  let w = normUz(word);
  if (w.length > 6 && w.endsWith('lar')) w = w.slice(0, -3);
  return escape(w).replace(/'/g, "'?") + "[a-z']{0,10}";
}

const CYR = (body) => new RegExp('(?<![а-я])' + body + '(?![а-я])', 'gu');
const LAT = (body) => new RegExp("(?<![a-z'])" + body + "(?![a-z])", 'gu');
// Английский: Claims, Variations, Engineer's — окончание и притяжательное.
const EN = (name) => LAT(escape(name.toLowerCase()).replace(/[-/]/g, '[-/ ]?') + '(?:s|es)?');

/**
 * Образцы поиска по языку речи. Для русского — как было с самого начала:
 * русская форма в любом падеже, английская латиницей и английская,
 * записанная русскими буквами. Для английского — английские названия. Для
 * узбекского — узбекская форма и английская (её говорят и по-узбекски).
 */
function patternsFor(term, lang) {
  const en = lang === 'ru' ? [term.en].filter(Boolean) : enNames(term);
  return [
    lang === 'ru' && CYR(term.ru.split(/\s+/).map(wordPattern).join('\\s+')),
    lang === 'uz' && !term.uzGeneric && LAT(term.uz.split(/\s+/).map(uzWordPattern).join('\\s+')),
    ...en.map(EN),
    // Искажённый английский: слово как есть и максимум два буквы окончания.
    ...(lang === 'ru' ? term.asr ?? [] : []).map((a) => CYR(norm(a).split(/\s+/).map(escape).join('\\s+') + '[а-я]{0,2}')),
  ].filter(Boolean);
}

// Длинные первыми: «продление срока завершения» забирает фразу раньше, чем
// «продление срока». Длину берём на языке речи.
const LEN = { ru: (t) => t.ru.length, uz: (t) => t.uz.length, en: (t) => (enNames(t)[0] ?? '').length };
const COMPILED = {};
for (const lang of ['ru', 'en', 'uz'])
  COMPILED[lang] = [...TERMS]
    .sort((a, b) => LEN[lang](b) - LEN[lang](a))
    .map((term) => ({ term, patterns: patternsFor(term, lang) }))
    .filter((c) => c.patterns.length);

/**
 * Термины, которые реально прозвучали во фразе, в любой форме. Термин,
 * целиком лежащий внутри уже найденного более длинного, не повторяется.
 * lang — язык речи: 'ru' (по умолчанию), 'en' или 'uz'.
 */
export function findTerms(text, limit = 20, lang = 'ru') {
  if (typeof limit === 'string') [limit, lang] = [20, limit];
  const s = lang === 'ru' ? norm(text) : normUz(text);
  const taken = [];
  const hits = [];
  const overlaps = (a, b) => taken.some(([x, y]) => a < y && b > x);

  for (const { term, patterns } of COMPILED[lang] ?? COMPILED.ru) {
    let found = false;
    for (const re of patterns) {
      re.lastIndex = 0;
      for (let m = re.exec(s); m; m = re.exec(s)) {
        const end = m.index + m[0].length;
        if (overlaps(m.index, end)) continue;
        taken.push([m.index, end]);
        found = true;
      }
    }
    if (found) hits.push(term);
    if (hits.length >= limit) break;
  }
  return hits;
}

export default TERMS;
