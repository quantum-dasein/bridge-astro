/**
 * Тексты публичной страницы Tarjima (/tarjima/, /tarjima/uz/, /tarjima/en/).
 *
 * Факты о работе переводчика — из tools/translator/README.md: Chrome у
 * лектора, ссылка или QR-код у слушателей, три языка, латиница и кириллица,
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

export const tarjima = {
	ru: {
		lang: 'ru',
		meta: {
			title: 'Tarjima: живой перевод занятий по FIDIC | BRIDGE Consult',
			description: `Живые субтитры для занятий и совещаний по контрактам FIDIC: узбекский, русский, английский. Слушатели читают перевод в своём телефоне. В словаре ${n} термин.`,
		},
		skip: 'К содержанию',
		langs: 'Язык страницы',
		teacher: 'Вход для преподавателя',
		hero: {
			title: ['Plant — это', 'не дерево'],
			lead: `Tarjima переводит речь на занятиях и совещаниях по FIDIC и показывает её субтитрами на узбекском, русском и английском. Термины берёт из своего словаря, в нём их ${n}.`,
			cta: 'Оставить заявку',
			video: 'Посмотреть ролик',
			legend: 'Как перевести «Install the Plant!»',
			word: 'Дословно',
			tarjima: 'Tarjima',
			source: 'Install the Plant!',
			wordText: 'Установите растение!',
			tarjimaText: 'Установите технологическое оборудование!',
			altWord: 'Кадр из ролика: на открытии электростанции на место турбины поставили дерево и подвели к нему провода.',
			altTarjima: 'Кадр из ролика: вечером на постаменте стоит турбина, город освещён, все танцуют.',
		},
		how: {
			title: 'Как проходит занятие',
			steps: [
				{ title: 'Лектор говорит', text: 'Он открывает Tarjima в Chrome, выбирает языки и включает микрофон. Говорить можно по-русски, по-узбекски и по-английски, язык речи меняется одной кнопкой.' },
				{ title: 'Tarjima переводит', text: 'Речь переводится короткими кусками, конца предложения программа не ждёт. Субтитры появляются через несколько секунд.' },
				{ title: 'Слушатели читают', text: 'Они сканируют QR-код и выбирают язык в своём телефоне. Приложение ставить не надо. Узбекский можно читать латиницей или кириллицей.' },
			],
			note: 'Подходит для аудитории, Zoom, Google Meet и Telegram: слушателю нужна только ссылка.',
			phoneAlt: 'Телефон слушателя: страница Tarjima с двумя переведёнными фразами на узбекском.',
			phoneNote: 'Экран слушателя. Фразы подставлены для примера.',
		},
		traps: {
			title: 'Слова-ловушки',
			lead: 'В контракте FIDIC обычное английское слово часто значит другое. Так эти слова записаны в словаре Tarjima.',
			head: ['По-английски', 'Дословно', 'В контракте'],
		},
		video: {
			title: 'Ролик «Бу дарахт!»',
			lead: 'Открывают электростанцию. Инженер читает из контракта: «Install the Plant!». Дешёвый переводчик переводит дословно, и кран ставит дерево.',
			play: 'Смотреть ролик',
			credits: 'Авторы 3D-моделей',
			creditsLead: 'В ролике и на картинках есть модели из каталога Sketchfab с лицензией CC BY 4.0. Мы их перекрасили и доработали.',
		},
		faq: {
			title: 'Вопросы',
			items: [
				{ q: 'Что нужно установить?', a: 'Ничего. Лектору нужны Chrome и микрофон, слушателям достаточно ссылки.' },
				{ q: 'Сколько языков идёт сразу?', a: 'Лектор говорит на одном языке, субтитры идут на двух других. Язык речи можно менять во время занятия.' },
				{ q: 'Это заменяет письменный перевод контракта?', a: 'Нет. Переводит программа, и она может ошибиться. Субтитры помогают следить за речью. Для контракта и переписки нужен письменный перевод, который проверил человек.' },
			],
		},
		form: {
			title: 'Расскажите о вашем занятии',
			lead: 'Оставьте контакт и пару слов о занятии или совещании. Мы напишем вам и обсудим детали.',
			name: 'Имя',
			contact: 'Телефон или Telegram',
			role: 'Организация',
			event: 'Что будет',
			events: ['Занятие или тренинг', 'Совещание на проекте', 'Конференция', 'Другое'],
			languages: 'Какие языки нужны',
			languageOptions: ['Узбекский', 'Русский', 'Английский'],
			message: 'Комментарий',
			messageHint: 'Дата, число слушателей, тема',
			submit: 'Отправить заявку',
			sending: 'Отправляем…',
			sent: 'Заявка отправлена. Мы напишем вам.',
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
			title: 'Tarjima: FIDIC mashg‘ulotlari uchun jonli tarjima | BRIDGE Consult',
			description: `FIDIC shartnomalari bo‘yicha mashg‘ulot va yig‘ilishlar uchun jonli subtitrlar: o‘zbek, rus va ingliz tillarida. Tinglovchilar tarjimani telefonida o‘qiydi. Lug‘atda ${n} ta atama bor.`,
		},
		skip: 'Asosiy matnga o‘tish',
		langs: 'Sahifa tili',
		teacher: 'Ma’ruzachi uchun kirish',
		hero: {
			title: ['Plant daraxt', 'degani emas'],
			lead: `Tarjima FIDIC bo‘yicha mashg‘ulot va yig‘ilishlardagi nutqni o‘giradi va o‘zbek, rus hamda ingliz tillarida subtitr qilib ko‘rsatadi. Atamalarni o‘z lug‘atidan oladi, unda ${n} ta atama bor.`,
			cta: 'Ariza qoldirish',
			video: 'Videoni ko‘rish',
			legend: '“Install the Plant!” qanday tarjima qilinadi',
			word: 'So‘zma-so‘z',
			tarjima: 'Tarjima',
			source: 'Install the Plant!',
			wordText: 'O‘simlikni o‘rnating!',
			tarjimaText: 'Texnologik uskunani o‘rnating!',
			altWord: 'Videodan kadr: elektr stansiyasi ochilishida turbina o‘rniga daraxt qo‘yilgan, unga simlar ulangan.',
			altTarjima: 'Videodan kadr: kechqurun poydevorda turbina turibdi, shahar chiroqlari yongan, hamma raqsga tushyapti.',
		},
		how: {
			title: 'Mashg‘ulot qanday o‘tadi',
			steps: [
				{ title: 'Ma’ruzachi gapiradi', text: 'U Tarjima sahifasini Chrome brauzerida ochadi, tillarni tanlaydi va mikrofonni yoqadi. Ruscha, o‘zbekcha yoki inglizcha gapirish mumkin, nutq tili bitta tugma bilan almashadi.' },
				{ title: 'Tarjima o‘giradi', text: 'Nutq qisqa bo‘laklarga bo‘linib tarjima qilinadi, dastur gap tugashini kutmaydi. Subtitrlar bir necha soniyada chiqadi.' },
				{ title: 'Tinglovchilar o‘qiydi', text: 'Ular QR-kodni skanerlaydi va telefonida tilni tanlaydi. Ilova o‘rnatish shart emas. O‘zbekcha matnni lotin yoki kirill yozuvida o‘qish mumkin.' },
			],
			note: 'Auditoriyada ham, Zoom, Google Meet va Telegram orqali ham ishlaydi: tinglovchiga faqat havola kerak.',
			phoneAlt: 'Tinglovchi telefoni: Tarjima sahifasida o‘zbekchaga o‘girilgan ikkita ibora.',
			phoneNote: 'Tinglovchi ekrani. Iboralar namuna uchun qo‘yilgan.',
		},
		traps: {
			title: 'Tuzoq so‘zlar',
			lead: 'FIDIC shartnomasida oddiy inglizcha so‘z ko‘pincha boshqa ma’noni anglatadi. Bu so‘zlar Tarjima lug‘atida quyidagicha yozilgan.',
			head: ['Inglizcha', 'So‘zma-so‘z', 'Shartnomada'],
		},
		video: {
			title: '«Бу дарахт!» videosi',
			lead: 'Elektr stansiyasi ochilyapti. Muhandis shartnomadan o‘qiydi: “Install the Plant!”. Arzon tarjimon so‘zma-so‘z o‘giradi va kran daraxt o‘rnatadi.',
			play: 'Videoni ko‘rish',
			credits: '3D modellar mualliflari',
			creditsLead: 'Video va rasmlarda Sketchfab katalogidan CC BY 4.0 litsenziyali modellar bor. Biz ularni qayta bo‘yab, o‘zgartirganmiz.',
		},
		faq: {
			title: 'Savollar',
			items: [
				{ q: 'Nima o‘rnatish kerak?', a: 'Hech narsa. Ma’ruzachiga Chrome va mikrofon kerak, tinglovchilarga havola yetarli.' },
				{ q: 'Bir vaqtda nechta til ishlaydi?', a: 'Ma’ruzachi bitta tilda gapiradi, subtitrlar qolgan ikki tilda chiqadi. Nutq tilini mashg‘ulot davomida almashtirish mumkin.' },
				{ q: 'Bu shartnomaning yozma tarjimasi o‘rnini bosadimi?', a: 'Yo‘q. Tarjimani dastur qiladi va u xato qilishi mumkin. Subtitrlar nutqni kuzatib borishga yordam beradi. Shartnoma va yozishmalar uchun inson tekshirgan yozma tarjima kerak.' },
			],
		},
		form: {
			title: 'Mashg‘ulotingiz haqida yozing',
			lead: 'Kontaktingizni va mashg‘ulot yoki yig‘ilish haqida ikki og‘iz so‘z qoldiring. Biz sizga yozamiz va tafsilotlarni kelishamiz.',
			name: 'Ismingiz',
			contact: 'Telefon yoki Telegram',
			role: 'Tashkilot',
			event: 'Nima bo‘ladi',
			events: ['Mashg‘ulot yoki trening', 'Loyiha yig‘ilishi', 'Konferensiya', 'Boshqa'],
			languages: 'Qaysi tillar kerak',
			languageOptions: ['O‘zbek', 'Rus', 'Ingliz'],
			message: 'Izoh',
			messageHint: 'Sana, tinglovchilar soni, mavzu',
			submit: 'Arizani yuborish',
			sending: 'Yuborilmoqda…',
			sent: 'Ariza yuborildi. Biz sizga yozamiz.',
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
			title: 'Tarjima: live subtitles for FIDIC training | BRIDGE Consult',
			description: `Live subtitles for FIDIC training and project meetings in Uzbek, Russian and English. Listeners read the translation on their own phones. The glossary holds ${n} terms.`,
		},
		skip: 'Skip to content',
		langs: 'Page language',
		teacher: 'Presenter sign-in',
		hero: {
			title: ['“Plant” does', 'not mean tree'],
			lead: `Tarjima translates speech at FIDIC training sessions and project meetings and shows it as live subtitles in Uzbek, Russian and English. It takes contract terms from its own glossary of ${n} entries.`,
			cta: 'Send a request',
			video: 'Watch the video',
			legend: 'How “Install the Plant!” comes out in Uzbek',
			word: 'Word for word',
			tarjima: 'Tarjima',
			source: 'Install the Plant!',
			wordText: 'O‘simlikni o‘rnating!',
			tarjimaText: 'Texnologik uskunani o‘rnating!',
			wordNote: 'Install some greenery!',
			tarjimaNote: 'Install the process equipment!',
			altWord: 'Still from the video: at a power station opening, a tree stands where the turbine should be, with cables clamped to it.',
			altTarjima: 'Still from the video: in the evening the turbine is in place, the city is lit and everyone is dancing.',
		},
		how: {
			title: 'How a session works',
			steps: [
				{ title: 'The presenter speaks', text: 'They open Tarjima in Chrome, pick the languages and turn on the microphone. They can speak Russian, Uzbek or English and switch with one button.' },
				{ title: 'Tarjima translates', text: 'Speech is translated in short pieces, without waiting for the end of the sentence. Subtitles appear within a few seconds.' },
				{ title: 'Listeners read', text: 'They scan a QR code and choose a language on their own phone. There is no app to install. Uzbek is available in Latin and Cyrillic script.' },
			],
			note: 'It works in a classroom and next to Zoom, Google Meet or Telegram: a listener only needs the link.',
			phoneAlt: 'A listener’s phone: the Tarjima page with two phrases translated into Uzbek.',
			phoneNote: 'The listener’s screen. The phrases were filled in as an example.',
		},
		traps: {
			title: 'Trap words',
			lead: 'In a FIDIC contract an ordinary English word often means something else. This is how Tarjima’s glossary puts these words into Uzbek.',
			head: ['English', 'Word for word', 'In the contract'],
		},
		video: {
			title: 'The video: “Бу дарахт!” (“That’s a tree!”)',
			lead: 'A power station is being opened. The engineer reads from the contract: “Install the Plant!” A cheap translator takes it word for word, and the crane puts a tree in place.',
			play: 'Watch the video',
			credits: '3D model credits',
			creditsLead: 'The video and the pictures use models from Sketchfab under the CC BY 4.0 licence. We recoloured and modified them.',
		},
		faq: {
			title: 'Questions',
			items: [
				{ q: 'What do I need to install?', a: 'Nothing. The presenter needs Chrome and a microphone, and listeners only need the link.' },
				{ q: 'How many languages run at once?', a: 'The presenter speaks one language and subtitles run in the other two. The spoken language can change during the session.' },
				{ q: 'Does it replace a written translation of the contract?', a: 'No. The translation is done by software and it can be wrong. Subtitles help you follow the speech. For the contract and correspondence you need a written translation checked by a person.' },
			],
		},
		form: {
			title: 'Tell us about your session',
			lead: 'Leave a contact and a few words about the session or meeting. We will write to you and talk through the details.',
			name: 'Name',
			contact: 'Phone or Telegram',
			role: 'Organisation',
			event: 'What is it',
			events: ['Class or training', 'Project meeting', 'Conference', 'Something else'],
			languages: 'Languages you need',
			languageOptions: ['Uzbek', 'Russian', 'English'],
			message: 'Comment',
			messageHint: 'Date, number of listeners, topic',
			submit: 'Send the request',
			sending: 'Sending…',
			sent: 'Request sent. We will write to you.',
			failed: 'The request did not go through. Write to {email} or call {phone}.',
			missing: 'Fill in your name and contact, otherwise we cannot reply.',
			privacy: 'How we store your data:',
			privacyLink: 'privacy policy',
			direct: 'Or write to us directly',
		},
		footer: { site: 'BRIDGE Consult website', academy: 'Online FIDIC courses', privacy: 'Privacy policy' },
	},
} as const;

/** Показывать ли список авторов внизу страницы. Временно выключен 23.12.2026, вернуть true вместе с новой версией ролика. */
export const showModelCredits: boolean = false;

/** Модели со Sketchfab в ролике и на картинках страницы. CC BY 4.0 требует назвать автора и дать ссылку. */
export const modelCredits: { title: string; author: string; uid: string }[] = [
	{ title: 'Stylized Boy', author: 'Miran Osman', uid: 'da90c25bafb44b8aa6dfba1eb800c985' },
	{ title: '18x Stylized Men’s Heads', author: 'Jungle Jim', uid: '355aa1074b38452d92176f90a1aa8bb2' },
	{ title: '12x Stylized Women’s Heads', author: 'Jungle Jim', uid: '8a9a546f928e4fdda786fa9708cdcec2' },
	{ title: '6x Stylized Grandpa Heads', author: 'Jungle Jim', uid: 'dac02f08a19445a6b023bfd392958be4' },
	{ title: 'Daewoo - Nexia\\Cielo', author: 'sMoKi', uid: '90006f59fd594d2b95f1469f651491f1' },
	{ title: 'Construction site Collection', author: 'Mr. Max', uid: 'd7b800dfc0b44b799acdd454ac294411' },
	{ title: 'Stylized Plant Pack', author: 'Marbles studio', uid: 'd866603021fa4939b8e7bc28f22bb47c' },
	{ title: 'Uzbek Flatbread', author: 'yanix', uid: '4dcb9fcf35764e4f96ed74450e0fcc36' },
	{ title: 'A kettle Choynak dumaloq', author: 'Yaypan', uid: 'cb61d2868d2746a48a700713840dff29' },
	{ title: 'Samovar', author: 'hellotaia', uid: 'f428aa1644724b61895f1287b5a8db93' },
	{ title: 'Garlic (Game Ready / 2K PBR)', author: 'Meerschaum Digital', uid: '65c61cd8b9be4d7eb66c201833cb7765' },
];
