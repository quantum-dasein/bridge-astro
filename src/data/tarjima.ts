/**
 * Тексты публичной страницы Tarjima (/tarjima/, /tarjima/uz/, /tarjima/en/).
 *
 * Страница продолжает ролик «Kuyov salom»: зять переводит всё словом «привет»,
 * мальчишка свистит и показывает верный перевод на видеоповторе. Фразы героев
 * взяты из ролика, переводы к ним написаны руками.
 *
 * Факты о работе переводчика — из tools/translator/README.md: Chrome у
 * ведущего, ссылка или QR-код у слушателей, три языка, латиница и кириллица,
 * субтитры через несколько секунд. Чего там нет, того нет и здесь: ни цен,
 * ни сроков, ни обещаний точности.
 *
 * Термины «в контракте» здесь не пишутся: страница берёт их из словаря
 * Tarjima (fidicGlossary.mjs) по английскому названию. Поправит Лариса
 * термин в словаре — поправится и страница. «Дословно» — обычное словарное
 * значение слова, это не вывод какого-то конкретного переводчика.
 */
import TERMS from './fidicGlossary.mjs';

export type TarjimaLang = 'ru' | 'uz' | 'en';

/** Снимки сцены, которые видно до загрузки 3D: размер в имени файла и для каких экранов он. */
export const stills: [string, string][] = [
	['tall', '(max-aspect-ratio: 1/2)'],
	['mid', '(min-aspect-ratio: 501/1000) and (max-aspect-ratio: 5/8)'],
	['tab', '(min-aspect-ratio: 626/1000) and (max-aspect-ratio: 9/10)'],
	['wide', '(min-aspect-ratio: 901/1000)'],
];

export const tarjimaPath: Record<TarjimaLang, string> = {
	ru: '/tarjima/',
	uz: '/tarjima/uz/',
	en: '/tarjima/en/',
};

type Term = { ru: string; uz: string; en?: string; fidic?: string };

/** Перевод термина из словаря. Нет термина — падает сборка, а не страница. */
function term(en: string): Term {
	const t = (TERMS as Term[]).find((x) => x.fidic === en || x.en === en);
	if (!t) throw new Error(`tarjima.ts: в словаре нет термина «${en}»`);
	return t;
}

/** Размер словаря — для текста «271 термин». */
export const glossarySize = (TERMS as Term[]).length;

/** Слова-ловушки: [термин, дословно по-русски, дословно по-узбекски, пояснения для английской страницы]. */
const TRAPS: [string, string, string, string, string][] = [
	['Plant', 'растение', 'o‘simlik', 'greenery', 'process equipment'],
	['Employer', 'работодатель', 'ish beruvchi', 'the person you work for', 'the client'],
	['Taking-Over Certificate', 'сертификат захвата', 'egallab olish sertifikati', 'certificate of seizure', 'certificate of acceptance'],
	['Performance Security', 'безопасность исполнения', 'ijro xavfsizligi', 'safety of the performance', 'guarantee of performance'],
	['Provisional Sum', 'временная сумма', 'vaqtinchalik summa', 'temporary sum', 'conditional sum'],
	['Retention Money', 'удержанные деньги', 'ushlab qolingan pul', 'money held back', 'warranty retention'],
	['Variation', 'вариация', 'variatsiya', 'a slight difference', 'a change to the works'],
];

export type Trap = { en: string; word: string; right: string; wordNote?: string; rightNote?: string };

export function traps(lang: TarjimaLang): Trap[] {
	return TRAPS.map(([en, ru, uz, wordNote, rightNote]) => {
		const t = term(en);
		if (lang === 'ru') return { en, word: ru, right: t.ru };
		if (lang === 'uz') return { en, word: uz, right: t.uz };
		return { en, word: uz, right: t.uz, wordNote, rightNote };
	});
}

const n = glossarySize;

/** Надпись на трибуне: строки для широкого экрана и для телефона; accent — строка второго цвета. */
export type Sign = { wide: string[]; tall: string[]; accent?: number };
const sign = (wide: string[], tall = wide, accent?: number): Sign => ({ wide, tall, accent });

/** Что говорит инвестор в ролике. На всех трёх страницах он говорит по-английски. */
const SAID = [
	'We’ll invest fifty million dollars and create a thousand jobs!',
	'We’re ready to sign today!',
	'So… do we have a deal?',
];

/** Примеры для раздела «как это работает»: одно и то же на трёх языках, термины из словаря Tarjima. */
export const samples: Record<TarjimaLang, string>[] = [
	{
		ru: 'Подрядчик направляет уведомление в течение 28 дней.',
		uz: 'Pudratchi 28 kun ichida xabarnoma yuboradi.',
		en: 'The Contractor gives notice within 28 days.',
	},
	{
		ru: 'Инженер выдаёт акт приёмки после испытаний.',
		uz: 'Muhandis sinovlardan keyin qabul qilish dalolatnomasini beradi.',
		en: 'The Engineer issues the Taking-Over Certificate after the tests.',
	},
	{
		ru: 'Авансовый платёж перечислим на следующей неделе.',
		uz: 'Avans to‘lovini kelasi hafta o‘tkazamiz.',
		en: 'We will transfer the advance payment next week.',
	},
	{
		ru: 'Переговоры начнём в десять утра.',
		uz: 'Muzokarani ertalab soat o‘nda boshlaymiz.',
		en: 'We start the talks at ten in the morning.',
	},
];

/** Главы ролика «Kuyov salom»: секунда, с которой начинать. Подписи лежат в текстах страницы в том же порядке. */
export const chapters = [5, 13.75, 19.5, 24, 32, 43, 46];

export const tarjima = {
	ru: {
		lang: 'ru',
		meta: {
			title: 'Tarjima: живой перевод переговоров и занятий субтитрами | BRIDGE Consult',
			description: `Tarjima переводит живую речь и показывает её субтитрами на узбекском, русском и английском. Каждый читает в своём телефоне. В словаре ${n} термин FIDIC.`,
		},
		skip: 'К содержанию',
		langs: 'Язык страницы',
		teacher: 'Вход для ведущего',
		sound: ['Включить звук', 'Выключить звук'],
		nav: { how: 'Как работает', check: 'Проверьте зятя', film: 'Ролик', faq: 'Вопросы', apply: 'Записаться' },
		hero: {
			title: 'VAR для переговоров',
			lead: 'Tarjima переводит живую речь и показывает её субтитрами: на узбекском, русском и английском. Каждый читает в своём телефоне.',
			cta: 'Записаться на показ',
			film: 'Смотреть ролик',
			check: 'Проверить перевод',
			next: 'Следующая фраза',
			groom: 'Зять',
			tarjima: 'Tarjima',
			scenes: [
				{ said: SAID[0], groom: 'Говорит: «Привет».', gloss: '', right: 'Вложим 50 миллионов долларов и создадим 1000 рабочих мест!', a: sign(['Говорит:', 'привет']), b: sign(['50 миллионов $', '1000 рабочих мест'], ['50 млн $', '1000 мест'], 1) },
				{ said: SAID[1], groom: 'Говорит: «Проголодался».', gloss: '', right: 'Готовы подписать хоть сегодня!', a: sign(['Говорит:', 'голоден']), b: sign(['Подписываем', 'сегодня'], ['Подпишем', 'сегодня'], 1) },
				{ said: SAID[2], groom: 'Говорит, переводчик у вас отличный. И машину ему дайте…', gloss: '', right: 'Ну что, по рукам?', a: sign(['Дайте зятю', 'машину'], ['Дайте', 'машину']), b: sign(['По рукам?']) },
			],
			flight: sign(['Каждый пиксель', '— телефон'], ['Это всё', 'экраны'], 1),
			flightNote: 'У каждого в телефоне свой язык',
			alt: 'Стадион, трибуна сложена из светящихся телефонов. На поле за столом стоят начальник, его помощник и зять-переводчик в адрасовом халате, рядом мальчишка в тюбетейке и наушниках.',
		},
		how: {
			title: ['Вы говорите.', 'Все читают.'],
			lead: 'Выберите, на каком языке говорят. На двух других пойдут субтитры.',
			speech: 'Говорят',
			names: { ru: 'по-русски', uz: 'по-узбекски', en: 'по-английски' },
			reads: { ru: 'Читают по-русски', uz: 'Читают по-узбекски', en: 'Читают по-английски' },
			live: { ru: 'В эфире', uz: 'Efirda', en: 'Live' },
			next: 'Другая фраза',
			script: ['Латиница', 'Кириллица'],
			sample: 'Фразы подготовлены для примера. На встрече Tarjima слушает микрофон.',
			stepsTitle: 'Как проходит встреча',
			steps: [
				{ title: 'Включаете микрофон', text: 'Откройте Tarjima в Chrome и выберите языки. Говорить можно по-узбекски, по-русски и по-английски, язык речи меняется одной кнопкой.' },
				{ title: 'Показываете QR-код', text: 'Гости сканируют его или открывают ссылку и выбирают язык. Приложение ставить не надо. Узбекский есть латиницей и кириллицей.' },
				{ title: 'Говорите как обычно', text: 'Речь переводится короткими кусками, конца предложения программа не ждёт. Субтитры появляются через несколько секунд.' },
			],
			note: 'Работает в переговорной, в аудитории и рядом с Zoom, Google Meet или Telegram: слушателю нужна только ссылка.',
		},
		check: {
			title: ['Проверьте зятя'],
			lead: 'Напишите фразу, он переведёт. Как умеет.',
			label: 'Ваша фраза',
			say: 'Сказать',
			picks: [
				{ text: 'Подпишем сегодня?', right: 'Bugun imzolaymizmi?', b: sign(['Bugun', 'imzolaymizmi?']) },
				{ text: 'Где плов?', right: 'Osh qani?', b: sign(['Osh qani?'], ['Osh', 'qani?']) },
				{ text: 'Нужна скидка', right: 'Chegirma kerak', b: sign(['Chegirma', 'kerak']) },
				{ text: 'Сдаём объект в мае', right: 'Obyektni mayda topshiramiz', b: sign(['Obyektni mayda', 'topshiramiz'], ['Mayda', 'topshiramiz']) },
			],
			start: sign(['Ваша фраза'], ['Ваша', 'фраза']),
			groom: 'Salom deyapti',
			gloss: 'Говорит: «Привет»',
			hear: 'Проверить на VAR',
			later: sign(['Узнаем', 'на показе']),
			invite: 'Tarjima переведёт это на показе.',
			book: 'Записаться',
			carry: 'Хочу услышать перевод фразы: «{text}»',
			share: 'Отправить другу',
			shareText: 'Я сказал «{text}», а зять перевёл…',
			saved: 'Картинка сохранена.',
			note: 'Фраза остаётся в вашем браузере.',
		},
		traps: {
			title: ['Слова-ловушки'],
			lead: 'Как переводят это слово в контракте FIDIC? За дословный перевод даём жёлтую карточку.',
			step: 'Слово {i} из {n}',
			right: 'Верно. Так записано в словаре Tarjima.',
			wrong: 'Жёлтая карточка! Это дословный перевод.',
			contract: 'В контракте',
			next: 'Дальше',
			finish: 'Счёт на табло',
			score: '{k} из {n}',
			perfect: 'Вам и VAR не нужен.',
			some: 'Зять не угадал бы ни одного.',
			again: 'Сыграть ещё раз',
			list: 'Все слова списком',
			head: ['По-английски', 'Дословно', 'В контракте'],
			glossary: `В словаре Tarjima ${n} термин.`,
		},
		film: {
			title: ['Комната VAR'],
			lead: 'Сделка на 50 миллионов долларов, а переводит зять. Видеокомикс «Kuyov salom», 56 секунд.',
			hint: 'Нажмите на монитор, и ролик начнётся с этого места.',
			play: 'Смотреть ролик',
			name: 'Видеокомикс «Kuyov salom»',
			chapters: ['«Говорит: привет»', '«Проголодался»', '«И машину дайте»', 'Свисток', 'Видеоповтор', 'По рукам!', 'Красная карточка'],
			second: { title: '«Бу дарахт!»', lead: 'Инженер читает: «Install the Plant!». Дешёвый переводчик переводит дословно, и кран ставит дерево.', play: 'Смотреть «Бу дарахт!»', back: 'Вернуться к «Kuyov salom»' },
			credit: 'Модель машины: «Generic Sedan Car», автор MMC Works, Sketchfab, лицензия CC BY 4.0. Мы её перекрасили и повязали бант.',
			credits: 'Авторы 3D-моделей',
			creditsLead: 'В ролике «Бу дарахт!» есть модели из каталога Sketchfab с лицензией CC BY 4.0. Мы их перекрасили и доработали.',
		},
		faq: {
			title: ['Вопросы'],
			items: [
				{ q: 'Что нужно установить?', a: 'Ничего. Тому, кто ведёт встречу, нужны Chrome и микрофон, остальным достаточно ссылки.' },
				{ q: 'Сколько языков идёт сразу?', a: 'Говорят на одном языке, субтитры идут на двух других. Язык речи можно менять по ходу встречи.' },
				{ q: 'А как с терминами?', a: `Термины FIDIC Tarjima берёт из своего словаря, в нём их ${n}.` },
				{ q: 'Это заменяет письменный перевод контракта?', a: 'Нет. Переводит программа, и она может ошибиться. Субтитры помогают следить за речью. Для контракта и переписки нужен письменный перевод, который проверил человек.' },
			],
		},
		form: {
			title: ['Запишитесь', 'на показ'],
			sign: sign(['До встречи!'], ['До', 'встречи!']),
			lead: 'Оставьте контакт и пару слов о встрече или занятии. Мы напишем вам и договоримся о показе.',
			name: 'Имя',
			contact: 'Телефон или Telegram',
			role: 'Организация',
			event: 'Что будет',
			events: ['Переговоры', 'Занятие или тренинг', 'Совещание на проекте', 'Конференция', 'Другое'],
			languages: 'Какие языки нужны',
			languageOptions: ['Узбекский', 'Русский', 'Английский'],
			message: 'Комментарий',
			messageHint: 'Дата, число участников, тема',
			submit: 'Отправить заявку',
			sending: 'Отправляем…',
			sent: 'Rahmat! Заявка у нас, мы вам напишем.',
			failed: 'Заявка не ушла. Напишите нам на {email} или позвоните: {phone}.',
			missing: 'Заполните имя и контакт, иначе мы не сможем ответить.',
			privacy: 'Как мы храним данные:',
			privacyLink: 'политика конфиденциальности',
			direct: 'Или напишите сами',
		},
		footer: { site: 'Сайт BRIDGE Consult', academy: 'Онлайн-курсы по FIDIC', privacy: 'Политика конфиденциальности' },
	},
	uz: {
		lang: 'uz',
		meta: {
			title: 'Tarjima: muzokara va mashg‘ulotlar uchun jonli subtitrlar | BRIDGE Consult',
			description: `Tarjima jonli nutqni tarjima qiladi va subtitr qilib ko‘rsatadi: o‘zbek, rus va ingliz tillarida. Har kim o‘z telefonida o‘qiydi. Lug‘atda ${n} ta FIDIC atamasi bor.`,
		},
		skip: 'Asosiy matnga o‘tish',
		langs: 'Sahifa tili',
		teacher: 'Ma’ruzachi uchun kirish',
		sound: ['Ovozni yoqish', 'Ovozni o‘chirish'],
		nav: { how: 'Qanday ishlaydi', check: 'Kuyovni sinash', film: 'Video', faq: 'Savollar', apply: 'Yozilish' },
		hero: {
			title: 'Muzokaralar uchun VAR',
			lead: 'Tarjima jonli nutqni tarjima qiladi va subtitr qilib ko‘rsatadi: o‘zbek, rus va ingliz tillarida. Har kim o‘z telefonida o‘qiydi.',
			cta: 'Taqdimotga yozilish',
			film: 'Videoni ko‘rish',
			check: 'Tarjimani tekshirish',
			next: 'Keyingi gap',
			groom: 'Kuyov',
			tarjima: 'Tarjima',
			scenes: [
				{ said: SAID[0], groom: 'Salom deyapti.', gloss: '', right: '50 million dollar sarmoya kiritamiz va 1000 ta ish o‘rni yaratamiz!', a: sign(['Salom', 'deyapti']), b: sign(['50 million $', '1000 ish o‘rni'], ['50 mln $', '1000 ish'], 1) },
				{ said: SAID[1], groom: 'Qornim ochdi, deyapti.', gloss: '', right: 'Bugunoq imzolashga tayyormiz!', a: sign(['Qornim', 'ochdi']), b: sign(['Bugun', 'imzolaymiz'], ['Bugun', 'imzolaymiz'], 1) },
				{ said: SAID[2], groom: 'Tarjimoningiz zo‘r ekan, deyapti. Mashina ham bering…', gloss: '', right: 'Xo‘sh, kelishdikmi?', a: sign(['Mashina', 'bering']), b: sign(['Kelishdikmi?'], ['Xo‘sh,', 'kelishdikmi?'], 1) },
			],
			flight: sign(['Har bir piksel', '— telefon'], ['Hammasi', 'ekran'], 1),
			flightNote: 'Har kimning telefonida o‘z tili',
			alt: 'Stadion, tribuna yonib turgan telefonlardan yig‘ilgan. Maydonda stol ortida boshliq, uning yordamchisi va adras chopondagi kuyov-tarjimon turibdi, yonida do‘ppi va quloqchin kiygan bola.',
		},
		how: {
			title: ['Siz gapirasiz.', 'Hamma o‘qiydi.'],
			lead: 'Qaysi tilda gapirilishini tanlang. Qolgan ikki tilda subtitr chiqadi.',
			speech: 'Nutq tili',
			names: { ru: 'ruscha', uz: 'o‘zbekcha', en: 'inglizcha' },
			reads: { ru: 'Ruscha o‘qishadi', uz: 'O‘zbekcha o‘qishadi', en: 'Inglizcha o‘qishadi' },
			live: { ru: 'В эфире', uz: 'Efirda', en: 'Live' },
			next: 'Boshqa gap',
			script: ['Lotin', 'Kirill'],
			sample: 'Gaplar namuna uchun tayyorlangan. Uchrashuvda Tarjima mikrofonni tinglaydi.',
			stepsTitle: 'Uchrashuv qanday o‘tadi',
			steps: [
				{ title: 'Mikrofonni yoqasiz', text: 'Tarjimani Chrome brauzerida oching va tillarni tanlang. O‘zbekcha, ruscha yoki inglizcha gapirish mumkin, nutq tili bitta tugma bilan almashadi.' },
				{ title: 'QR-kodni ko‘rsatasiz', text: 'Mehmonlar uni skanerlaydi yoki havolani ochadi va tilni tanlaydi. Ilova o‘rnatish shart emas. O‘zbekcha matnni lotin yoki kirill yozuvida o‘qish mumkin.' },
				{ title: 'Odatdagidek gapirasiz', text: 'Nutq qisqa bo‘laklarga bo‘linib tarjima qilinadi, dastur gap tugashini kutmaydi. Subtitrlar bir necha soniyada chiqadi.' },
			],
			note: 'Muzokara xonasida ham, auditoriyada ham, Zoom, Google Meet yoki Telegram bilan birga ham ishlaydi: tinglovchiga faqat havola kerak.',
		},
		check: {
			title: ['Kuyovni sinab ko‘ring'],
			lead: 'Istalgan gapni yozing, kuyov tarjima qiladi. Qo‘lidan kelganicha.',
			label: 'Sizning gapingiz',
			say: 'Aytish',
			picks: [
				{ text: 'Bugun imzolaymizmi?', right: 'Подпишем сегодня?', b: sign(['Подпишем', 'сегодня?']) },
				{ text: 'Osh qani?', right: 'Где плов?', b: sign(['Где плов?'], ['Где', 'плов?']) },
				{ text: 'Chegirma kerak', right: 'Нужна скидка', b: sign(['Нужна', 'скидка']) },
				{ text: 'Mayda topshiramiz', right: 'Сдаём в мае', b: sign(['Сдаём', 'в мае']) },
			],
			start: sign(['Gapingizni yozing'], ['Gapingizni', 'yozing']),
			groom: 'Salom deyapti',
			gloss: '',
			hear: 'VAR bilan tekshirish',
			later: sign(['Taqdimotda', 'bilamiz']),
			invite: 'Tarjima buni taqdimotda o‘giradi.',
			book: 'Yozilish',
			carry: 'Shu gapning tarjimasini eshitmoqchiman: “{text}”',
			share: 'Do‘stga yuborish',
			shareText: 'Men “{text}” dedim, kuyov esa tarjima qildi…',
			saved: 'Rasm saqlandi.',
			note: 'Yozganingiz brauzeringizdan chiqmaydi.',
		},
		traps: {
			title: ['Tuzoq so‘zlar'],
			lead: 'FIDIC shartnomasida bu so‘z qanday tarjima qilinadi? So‘zma-so‘z tarjima uchun sariq kartochka beramiz.',
			step: '{n} ta so‘zdan {i}-si',
			right: 'To‘g‘ri. Tarjima lug‘atida shunday yozilgan.',
			wrong: 'Sariq kartochka! Bu so‘zma-so‘z tarjima.',
			contract: 'Shartnomada',
			next: 'Keyingisi',
			finish: 'Hisob tabloda',
			score: '{n} tadan {k} ta',
			perfect: 'Sizga VAR ham kerak emas.',
			some: 'Kuyov bittasini ham topolmasdi.',
			again: 'Yana o‘ynash',
			list: 'Barcha so‘zlar ro‘yxati',
			head: ['Inglizcha', 'So‘zma-so‘z', 'Shartnomada'],
			glossary: `Tarjima lug‘atida ${n} ta atama bor.`,
		},
		film: {
			title: ['VAR xonasi'],
			lead: '50 million dollarlik bitim, tarjimon esa kuyov. “Kuyov salom” videokomiksi, 56 soniya.',
			hint: 'Monitorni bosing, video o‘sha joydan boshlanadi.',
			play: 'Videoni ko‘rish',
			name: '“Kuyov salom” videokomiksi',
			chapters: ['“Salom deyapti”', '“Qornim ochdi”', '“Mashina ham bering”', 'Hushtak', 'Videotakror', 'Kelishdik!', 'Qizil kartochka'],
			second: { title: '“Bu daraxt!”', lead: 'Muhandis o‘qiydi: “Install the Plant!”. Arzon tarjimon so‘zma-so‘z o‘giradi va kran daraxt o‘rnatadi.', play: '“Bu daraxt!”ni ko‘rish', back: '“Kuyov salom”ga qaytish' },
			credit: 'Mashina modeli: “Generic Sedan Car”, muallif MMC Works, Sketchfab, CC BY 4.0 litsenziyasi. Biz uni qayta bo‘yab, bant taqdik.',
			credits: '3D modellar mualliflari',
			creditsLead: '“Bu daraxt!” videosida Sketchfab katalogidan CC BY 4.0 litsenziyali modellar bor. Biz ularni qayta bo‘yab, o‘zgartirganmiz.',
		},
		faq: {
			title: ['Savollar'],
			items: [
				{ q: 'Nima o‘rnatish kerak?', a: 'Hech narsa. Uchrashuvni olib boruvchiga Chrome va mikrofon kerak, qolganlarga havola yetarli.' },
				{ q: 'Bir vaqtda nechta til ishlaydi?', a: 'Bitta tilda gapiriladi, subtitrlar qolgan ikki tilda chiqadi. Nutq tilini uchrashuv davomida almashtirish mumkin.' },
				{ q: 'Atamalar-chi?', a: `FIDIC atamalarini Tarjima o‘z lug‘atidan oladi, unda ${n} ta atama bor.` },
				{ q: 'Bu shartnomaning yozma tarjimasi o‘rnini bosadimi?', a: 'Yo‘q. Tarjimani dastur qiladi va u xato qilishi mumkin. Subtitrlar nutqni kuzatib borishga yordam beradi. Shartnoma va yozishmalar uchun inson tekshirgan yozma tarjima kerak.' },
			],
		},
		form: {
			title: ['Taqdimotga', 'yoziling'],
			sign: sign(['Xush kelibsiz!'], ['Xush', 'kelibsiz!']),
			lead: 'Kontaktingizni va uchrashuv yoki mashg‘ulot haqida ikki og‘iz so‘z qoldiring. Biz sizga yozamiz va taqdimotni kelishib olamiz.',
			name: 'Ismingiz',
			contact: 'Telefon yoki Telegram',
			role: 'Tashkilot',
			event: 'Nima bo‘ladi',
			events: ['Muzokara', 'Mashg‘ulot yoki trening', 'Loyiha yig‘ilishi', 'Konferensiya', 'Boshqa'],
			languages: 'Qaysi tillar kerak',
			languageOptions: ['O‘zbek', 'Rus', 'Ingliz'],
			message: 'Izoh',
			messageHint: 'Sana, ishtirokchilar soni, mavzu',
			submit: 'Arizani yuborish',
			sending: 'Yuborilmoqda…',
			sent: 'Rahmat! Arizangiz keldi, sizga yozamiz.',
			failed: 'Ariza ketmadi. {email} manziliga yozing yoki qo‘ng‘iroq qiling: {phone}.',
			missing: 'Ismingiz va kontaktingizni yozing, aks holda javob bera olmaymiz.',
			privacy: 'Ma’lumotlarni qanday saqlaymiz:',
			privacyLink: 'maxfiylik siyosati',
			direct: 'Yoki o‘zingiz yozing',
		},
		footer: { site: 'BRIDGE Consult sayti', academy: 'FIDIC bo‘yicha onlayn kurslar', privacy: 'Maxfiylik siyosati' },
	},
	en: {
		lang: 'en',
		meta: {
			title: 'Tarjima: live subtitles for negotiations and training | BRIDGE Consult',
			description: `Tarjima translates live speech and shows it as subtitles in Uzbek, Russian and English. Everyone reads on their own phone. The glossary holds ${n} FIDIC terms.`,
		},
		skip: 'Skip to content',
		langs: 'Page language',
		teacher: 'Presenter sign-in',
		sound: ['Turn sound on', 'Turn sound off'],
		nav: { how: 'How it works', check: 'Test the interpreter', film: 'The film', faq: 'Questions', apply: 'Book a demo' },
		hero: {
			title: 'VAR for negotiations',
			lead: 'Tarjima translates live speech and shows it as subtitles in Uzbek, Russian and English. Everyone reads on their own phone.',
			cta: 'Book a demo',
			film: 'Watch the film',
			check: 'Check the translation',
			next: 'Next phrase',
			groom: 'Son-in-law',
			tarjima: 'Tarjima',
			scenes: [
				{ said: SAID[0], groom: 'Salom deyapti.', gloss: 'He says hello.', right: '50 million dollar sarmoya kiritamiz va 1000 ta ish o‘rni yaratamiz!', a: sign(['He says', 'hello']), b: sign(['$50 million', '1,000 jobs'], ['$50M', '1,000 jobs'], 1) },
				{ said: SAID[1], groom: 'Qornim ochdi, deyapti.', gloss: 'He says he’s hungry.', right: 'Bugunoq imzolashga tayyormiz!', a: sign(['He’s', 'hungry']), b: sign(['Ready to sign', 'today'], ['Ready', 'to sign'], 1) },
				{ said: SAID[2], groom: 'Mashina ham bering…', gloss: 'He says your interpreter is great. And a car, please…', right: 'Xo‘sh, kelishdikmi?', a: sign(['Give him', 'a car']), b: sign(['Do we have', 'a deal?'], ['A deal?']) },
			],
			flight: sign(['Every pixel', 'is a phone'], ['It’s all', 'phones'], 1),
			flightNote: 'Every phone, its own language',
			alt: 'A stadium stand built from glowing phones. On the pitch, a boss, his assistant and the interpreter son-in-law in an ikat robe stand behind a desk, next to a boy in a skullcap and headphones.',
		},
		how: {
			title: ['You speak.', 'Everyone reads.'],
			lead: 'Choose the spoken language. Subtitles run in the other two.',
			speech: 'Spoken in',
			names: { ru: 'Russian', uz: 'Uzbek', en: 'English' },
			reads: { ru: 'Reading in Russian', uz: 'Reading in Uzbek', en: 'Reading in English' },
			live: { ru: 'В эфире', uz: 'Efirda', en: 'Live' },
			next: 'Another phrase',
			script: ['Latin', 'Cyrillic'],
			sample: 'These phrases were prepared as examples. At a real meeting Tarjima listens to the microphone.',
			stepsTitle: 'How a meeting runs',
			steps: [
				{ title: 'Turn on the microphone', text: 'Open Tarjima in Chrome and choose the languages. You can speak Uzbek, Russian or English and switch with one button.' },
				{ title: 'Show the QR code', text: 'Guests scan it or open the link and pick a language. There is no app to install. Uzbek comes in Latin and Cyrillic script.' },
				{ title: 'Speak as usual', text: 'Speech is translated in short pieces, without waiting for the end of the sentence. Subtitles appear within a few seconds.' },
			],
			note: 'It works in a meeting room, in a classroom and next to Zoom, Google Meet or Telegram: a listener only needs the link.',
		},
		check: {
			title: ['Test the interpreter'],
			lead: 'Type any phrase and the son-in-law will translate it. As best he can.',
			label: 'Your phrase',
			say: 'Say it',
			picks: [
				{ text: 'Can we sign today?', right: 'Bugun imzolaymizmi?', b: sign(['Bugun', 'imzolaymizmi?']) },
				{ text: 'Where is the plov?', right: 'Osh qani?', b: sign(['Osh qani?'], ['Osh', 'qani?']) },
				{ text: 'We need a discount', right: 'Chegirma kerak', b: sign(['Chegirma', 'kerak']) },
				{ text: 'We hand over in May', right: 'Mayda topshiramiz', b: sign(['Mayda', 'topshiramiz']) },
			],
			start: sign(['Your phrase'], ['Your', 'phrase']),
			groom: 'Salom deyapti',
			gloss: 'He says hello',
			hear: 'Check with VAR',
			later: sign(['See you at', 'the demo'], ['See you', 'at the demo']),
			invite: 'Tarjima will translate it at the demo.',
			book: 'Book a demo',
			carry: 'I would like to hear this phrase translated: “{text}”',
			share: 'Send to a friend',
			shareText: 'I said “{text}” and the son-in-law translated…',
			saved: 'The picture is saved.',
			note: 'Your phrase stays in your browser.',
		},
		traps: {
			title: ['Trap words'],
			lead: 'How does a FIDIC contract put this word into Uzbek? A word-for-word translation gets a yellow card.',
			step: 'Word {i} of {n}',
			right: 'Correct. That is how Tarjima’s glossary has it.',
			wrong: 'Yellow card! That is word for word.',
			contract: 'In the contract',
			next: 'Next',
			finish: 'See the score',
			score: '{k} of {n}',
			perfect: 'You don’t even need VAR.',
			some: 'The son-in-law would have scored zero.',
			again: 'Play again',
			list: 'The full list of words',
			head: ['English', 'Word for word', 'In the contract'],
			glossary: `Tarjima’s glossary holds ${n} terms.`,
		},
		film: {
			title: ['The VAR room'],
			lead: 'A 50-million-dollar deal, and the interpreter is the son-in-law. The video comic “Kuyov salom”, 56 seconds.',
			hint: 'Press a monitor and the film starts from that moment.',
			play: 'Watch the film',
			name: 'The video comic “Kuyov salom”',
			chapters: ['“He says hello”', '“He’s hungry”', '“And a car, please”', 'The whistle', 'The replay', 'Deal!', 'Red card'],
			second: { title: '“That’s a tree!”', lead: 'The engineer reads out: “Install the Plant!” A cheap translator takes it word for word, and the crane puts up a tree.', play: 'Watch “That’s a tree!”', back: 'Back to “Kuyov salom”' },
			credit: 'Car model: “Generic Sedan Car” by MMC Works, Sketchfab, licensed under CC BY 4.0. We repainted it and tied on a bow.',
			credits: '3D model credits',
			creditsLead: 'The film “That’s a tree!” uses models from Sketchfab under the CC BY 4.0 licence. We recoloured and modified them.',
		},
		faq: {
			title: ['Questions'],
			items: [
				{ q: 'What do I need to install?', a: 'Nothing. Whoever runs the meeting needs Chrome and a microphone. Everyone else only needs the link.' },
				{ q: 'How many languages run at once?', a: 'One language is spoken and subtitles run in the other two. The spoken language can change during the meeting.' },
				{ q: 'What about technical terms?', a: `Tarjima takes FIDIC terms from its own glossary of ${n} entries.` },
				{ q: 'Does it replace a written translation of the contract?', a: 'No. The translation is done by software and it can be wrong. Subtitles help you follow the speech. For the contract and correspondence you need a written translation checked by a person.' },
			],
		},
		form: {
			title: ['Book', 'a demo'],
			sign: sign(['See you soon!'], ['See you', 'soon!']),
			lead: 'Leave a contact and a few words about your meeting or class. We will write to you and arrange the demo.',
			name: 'Name',
			contact: 'Phone or Telegram',
			role: 'Organisation',
			event: 'What is it',
			events: ['Negotiations', 'Class or training', 'Project meeting', 'Conference', 'Something else'],
			languages: 'Languages you need',
			languageOptions: ['Uzbek', 'Russian', 'English'],
			message: 'Comment',
			messageHint: 'Date, number of people, topic',
			submit: 'Send the request',
			sending: 'Sending…',
			sent: 'Rahmat! We have your request and will write to you.',
			failed: 'The request did not go through. Write to {email} or call {phone}.',
			missing: 'Fill in your name and contact, otherwise we cannot reply.',
			privacy: 'How we store your data:',
			privacyLink: 'privacy policy',
			direct: 'Or write to us directly',
		},
		footer: { site: 'BRIDGE Consult website', academy: 'Online FIDIC courses', privacy: 'Privacy policy' },
	},
};

export type Copy = (typeof tarjima)['ru'];

/** Показывать ли список авторов моделей под роликами. Выключен 23.12.2026 по просьбе Родиона «пока что»; включать, когда скажет. */
export const showModelCredits: boolean = false;

/** Модели со Sketchfab во второй версии «Бу дарахт!» (стоит на странице с 25.12.2026). CC BY 4.0 требует назвать автора и дать ссылку. */
export const modelCredits: { title: string; author: string; uid: string }[] = [
	{ title: 'Daewoo - Nexia\\Cielo', author: 'sMoKi', uid: '90006f59fd594d2b95f1469f651491f1' },
	{ title: 'Construction site Collection', author: 'Mr. Max', uid: 'd7b800dfc0b44b799acdd454ac294411' },
	{ title: 'Stylized Plant Pack', author: 'Marbles studio', uid: 'd866603021fa4939b8e7bc28f22bb47c' },
	{ title: 'Uzbek Flatbread', author: 'yanix', uid: '4dcb9fcf35764e4f96ed74450e0fcc36' },
	{ title: 'A kettle Choynak dumaloq', author: 'Yaypan', uid: 'cb61d2868d2746a48a700713840dff29' },
	{ title: 'Samovar', author: 'hellotaia', uid: 'f428aa1644724b61895f1287b5a8db93' },
	{ title: 'Garlic (Game Ready / 2K PBR)', author: 'Meerschaum Digital', uid: '65c61cd8b9be4d7eb66c201833cb7765' },
	{ title: 'Stylized Tree', author: 'danielpetrov', uid: '2a00182b3ca4403da3f9e157184e4b42' },
	{ title: 'Platano Tree', author: 'rodrigogelmi', uid: 'ef48485b7c534acc905c0d9964c5fe7c' },
	{ title: 'Red Ribbon Bow', author: 'prestonboy132', uid: '0dec36e8af9a4e51a68cb40f2ceda94d' },
	{ title: 'Burlap Drawstring Sack', author: 'kestonevideo', uid: '2c713db0c51a4cdf8e3f7d838c2504d2' },
	{ title: 'Old scout Soviet bot "E-walking-44"', author: 'Groccel', uid: 'af6329e2b7ef45d6b35f08755b980203' },
	{ title: 'Battery Charger', author: '03HenryV04 (Henry Vu)', uid: 'd0bf5baae52b45d6b44db4dfe21b729c' },
	{ title: 'Emergency Stop Button', author: 'phoenix-storms (Miljan Bojovic)', uid: '012e4809a41445ca9de17286f677fabb' },
	{ title: 'Uzbek girl Doppi', author: 'nurali_cg', uid: '95e233e060694a469bbe844a5b424e5c' },
];
