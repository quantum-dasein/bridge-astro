/**
 * Картинка для трибуны. Трибуна сложена из телефонов, один телефон — один
 * пиксель, поэтому картинка маленькая: сколько столбцов и рядов, столько и точек.
 *
 * Фон — узор адраса с рваными краями, как на халате зятя; надпись стоит на
 * ровном поле, иначе с телефона её не прочесть.
 */
export type Skin = 'kuyov' | 'tarjima' | 'guest' | 'gold';

export interface Board {
	/** Строки для широкого экрана и для телефона: на телефоне трибуна видна у́же. */
	wide: string[];
	tall: string[];
	skin: Skin;
	/** Номер строки, которую красим вторым цветом. */
	accent?: number;
	/** Доля места под надпись: для пролёта она мельче, камера сама подъедет. */
	room?: number;
}

export interface Grid {
	cols: number;
	rows: number;
	/** Шаг телефонов в метрах. */
	px: number;
	py: number;
	/** Ширина, которая точно видна на экране, высота места под надпись (метры) и середина надписи (доля рядов снизу). */
	view: number;
	box: number;
	mid: number;
	tall: boolean;
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Поле, буквы, вторая краска, четыре кольца узора от середины к краю, земля узора. */
const SKINS: Record<Skin, { field: RGB; ink: RGB; second: RGB; rings: RGB[]; ground: RGB }> = {
	kuyov: { field: hex('#96092b'), ink: hex('#fff8e6'), second: hex('#ffd24a'), rings: ['#ffc21f', '#7d0724', '#f0687a', '#1f4db8', '#e2375a'].map(hex), ground: hex('#b30f36') },
	tarjima: { field: hex('#04331f'), ink: hex('#ffdc55'), second: hex('#ffffff'), rings: ['#ffd84f', '#04331f', '#5fd39a', '#0a6b42', '#1fa868'].map(hex), ground: hex('#0a5a37') },
	guest: { field: hex('#0f2f80'), ink: hex('#ffffff'), second: hex('#ffd84f'), rings: ['#ffd84f', '#0f2f80', '#8fb4ff', '#c8193c', '#3f74e6'].map(hex), ground: hex('#1a47a8') },
	gold: { field: hex('#ffcf3f'), ink: hex('#073a25'), second: hex('#a30f33'), rings: ['#c8193c', '#ffdf80', '#0a6b42', '#ffcf3f', '#e08a00'].map(hex), ground: hex('#f0a81c') },
};

/** Повторяемый шум: узор не должен прыгать между кадрами и языками. */
const rnd = (n: number) => {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
};

/**
 * Цвет узора в точке, метры. Веретено адраса: вытянутый ромб с рваным краем.
 * Нить вертикальная, поэтому дрожит столбец целиком, а не отдельная точка.
 */
function ikat(x: number, y: number, col: number, s: (typeof SKINS)[Skin]): RGB {
	const W = 3.3, H = 6.2;
	const n = Math.round(x / W), u = (x - n * W) / (W / 2);
	const shake = (rnd(col) - 0.5) * 0.95 + (rnd(col * 3.7 + 9) - 0.5) * 0.45;
	const yy = y + shake + (n & 1 ? H / 2 : 0), m = Math.round(yy / H), v = (yy - m * H) / (H / 2);
	const d = Math.pow(Math.abs(u), 0.92) * 1.06 + Math.abs(v) * 0.94;
	const step = [0.15, 0.34, 0.47, 0.74, 0.86];
	for (let i = 0; i < step.length; i++) if (d < step[i]) return s.rings[i];
	return s.ground;
}

export const FONT = '"Roboto Flex Variable", "Roboto Condensed", "Arial Narrow", sans-serif';
const Q = 50; // точек холста на метр

export async function fontsReady(text = 'SALOM ПРИВЕТ') {
	try {
		await Promise.race([
			Promise.all([document.fonts.load(`1000 80px ${FONT}`, text), document.fonts.load(`1000 80px ${FONT}`, 'TARJIMA')]),
			new Promise((r) => setTimeout(r, 2500)),
		]);
	} catch {
		/* без шрифта трибуна напишет запасным */
	}
}

/** Ширина начертания: резиновый шрифт растягивает строку под место, буквы при этом не плющатся. */
const STRETCH = ['extra-expanded', 'expanded', 'semi-expanded', 'normal', 'semi-condensed', 'condensed', 'extra-condensed', 'ultra-condensed'];

/** Самое узкое начертание можно сжать ещё немного: высокие тонкие буквы читаются лучше низких широких. */
const THIN = 0.76;

interface Row { font: string; n: number; letters: { ch: string; n: number; k: number; dx: number }[] }

/**
 * Поле слева и ширина буквы в долях кегля. Каждое новое начертание резинового шрифта браузер
 * готовит десятки миллисекунд, поэтому букву меряем один раз, дальше размеры растут вместе с кеглем.
 */
const known = new Map<string, [number, number]>();
function glyph(c: CanvasRenderingContext2D, st: string, ch: string): [number, number] {
	const key = st + ch, had = known.get(key);
	if (had) return had;
	const font = `900 ${st} 100px ${FONT}`;
	if (c.font !== font) c.font = font;
	const m = c.measureText(ch), size: [number, number] = [m.actualBoundingBoxLeft / 100, (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 100];
	// Пока нужная часть шрифта не приехала, меряется запасной: такое не запоминаем.
	if (document.fonts.check(font, ch)) known.set(key, size);
	return size;
}

/**
 * Строка на сетке телефонов: каждая буква занимает целое число столбцов и стоит вровень с ними.
 * Иначе у «0» один бок выходит резким, другой размытым, и он читается как «D».
 */
function row(c: CanvasRenderingContext2D, text: string, st: string, size: number, k: number, step: number, air: number, space: number): Row {
	const letters = [...text].map((ch) => {
		const [left, wide] = glyph(c, st, ch), ink = wide * size;
		const n = ch === ' ' || ink <= 0 ? space : Math.max(1, Math.round((ink * k) / step));
		return { ch, n, k: ink > 0 ? (n * step) / ink : 1, dx: left * size };
	});
	return { font: `900 ${st} ${size}px ${FONT}`, letters, n: letters.reduce((sum, l) => sum + l.n + air, -air) };
}

/** Самое широкое начертание, с которым строка входит в room столбцов. any — втиснуть во что бы то ни стало. */
function fit(c: CanvasRenderingContext2D, text: string, size: number, room: number, step: number, air: number, space: number, max: number, any = false): Row | null {
	for (const st of STRETCH) {
		let best = row(c, text, st, size, 1, step, air, space);
		if (best.n > room) continue;
		for (let k = 1.05; k <= max; k += 0.05) {
			const next = row(c, text, st, size, k, step, air, space);
			if (next.n > room) break;
			best = next;
		}
		return best;
	}
	const narrow = STRETCH[STRETCH.length - 1];
	for (let k = 0.96; k > (any ? 0.2 : THIN); k -= 0.04) {
		const r = row(c, text, narrow, size, k, step, air, space);
		if (r.n <= room) return r;
	}
	return any ? row(c, text, narrow, size, 0.2, step, 1, 1) : null;
}

/** Делит слова на одну, две или три строки так, чтобы буквы вышли крупнее всего. size — их рост в метрах. */
function stack(words: string[], g: Grid) {
	const usable = Math.min(g.cols * g.px, g.view) * (g.tall ? 0.83 : 0.78);
	const split = (n: number) => {
		let best = [words.join(' ')], len = 1e9;
		const go = (i: number, left: number, acc: string[]) => {
			if (left === 1) {
				const all = [...acc, words.slice(i).join(' ')], m = Math.max(...all.map((l) => l.length));
				if (m < len) { len = m; best = all; }
				return;
			}
			for (let j = i + 1; j <= words.length - left + 1; j++) go(j, left - 1, [...acc, words.slice(i, j).join(' ')]);
		};
		go(0, Math.min(n, words.length), []);
		return best;
	};
	const size = (l: string[]) => Math.min((g.box * 0.9) / (l.length + (l.length - 1) * 0.24 + 0.42), (usable / Math.max(...l.map((x) => x.length))) * 1.75);
	return [1, 2, 3].map(split).map((lines) => ({ lines, size: size(lines) })).sort((a, b) => b.size - a.size)[0];
}

/** Ниже скольких рядов буквы уже не читаются. */
const LEAST = 5.2;

/** Фраза посетителя. Не помещается целиком крупно — трибуна говорит её по частям, волна за волной. */
export function guestBoards(text: string, g: Grid): Board[] {
	const words = text.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean), out: Board[] = [];
	const put = (l: string[]) => out.push({ wide: l, tall: l, skin: 'guest' });
	const whole = stack(words, g);
	if (whole.size > g.py * LEAST || words.length === 1) { put(whole.lines); return out; }
	for (let i = 0; i < words.length;) {
		let n = words.length - i;
		while (n > 1 && stack(words.slice(i, i + n), g).size < g.py * LEAST) n--;
		// Предлог или союз в конце части уходит к следующему слову.
		while (n > 1 && i + n < words.length && words[i + n - 1].length < 4 && !/[.,!?…:;]$/.test(words[i + n - 1])) n--;
		// Не больше четырёх волн, дальше слушать скучно.
		const last = out.length === 3 && i + n < words.length, part = words.slice(i, i + n);
		if (last) part[n - 1] = part[n - 1].replace(/[.,!?…:;—-]+$/, '') + '…';
		put(stack(part, g).lines);
		if (last) break;
		i += n;
	}
	return out;
}

/** Точек холста на один телефон. */
const SX = 6, SY = 10;

/** Рисует доску: четыре байта на телефон, ряды снизу вверх. */
export function drawBoard(b: Board, g: Grid): Uint8Array<ArrayBuffer> {
	const s = SKINS[b.skin];
	let lines = (g.tall ? b.tall : b.wide).map((l) => l.toLocaleUpperCase('ru').replace(/[ʻʼ]/g, '‘'));
	const one = lines.join(' '), part = b.room ?? 1;
	// Места по высоте мало, а надпись короткая: одной строкой буквы выйдут крупнее.
	if (lines.length === 2 && g.box * 0.9 / 2.66 < Math.min((g.box * 0.9) / 1.42, ((g.view * 0.83) / one.length) * 1.35)) lines = [one];
	const step = g.px * Q, n = lines.length;
	const across = Math.min(g.cols, Math.round((g.view * 1.04) / g.px / 2) * 2);
	const room = Math.floor((across * (g.tall ? 0.83 : 0.78)) * part);
	const cv = document.createElement('canvas');
	const c = cv.getContext('2d', { willReadFrequently: true })!;
	// Рост букв в рядах: одна строка крупнее, несколько делят то же место по высоте.
	// Хвосты «Д», «Ц», «Щ» сверху и краткая у «Й» снизу просят больше воздуха, иначе строки слипаются.
	const over = lines.slice(0, -1).join(''), under = lines.slice(1).join('');
	const between = 0.24 + (/[ДЦЩҚҲQ]/.test(over) ? 0.14 : 0) + (/[ЙЁЎ]/.test(under) ? 0.14 : 0);
	const lead = (rows: number) => Math.max(2, Math.round(rows * between));
	const tight = Math.max(...lines.map((l) => l.length)) > 10 ? 1 : 2;
	let cap = Math.max(4, Math.round(Math.min(g.tall ? 3 : 3.6, (g.box * 0.9 * part) / (n + (n - 1) * between + 0.42)) / g.py));
	const size = () => (cap * g.py * Q) / 0.711, air = () => (cap < 7 ? 1 : tight), space = () => Math.max(2, Math.round((cap * g.py * 0.34) / g.px));
	let rows: (Row | null)[] = [];
	for (; ; cap--) {
		rows = lines.map((l) => fit(c, l, size(), room, step, air(), space(), 1.1, cap <= 4));
		if (rows.every(Boolean)) break;
	}
	// Короткую строку подтягиваем к ширине длинной, чтобы надпись стояла плакатом.
	const widest = Math.max(...rows.map((r) => r!.n));
	rows = lines.map((l, i) => fit(c, l, size(), widest, step, air(), space(), 1.42, true) ?? rows[i]);
	const gap = lead(cap), total = n * cap + (n - 1) * gap;
	const first = Math.round(g.rows * (1 - g.mid) - total / 2); // ряд сверху, с которого начинаются буквы
	// Холст только под надпись, с запасом на хвосты «Щ» и на «Й».
	const pad = Math.ceil(cap * 0.3), high = total + pad * 2;
	cv.width = across * SX;
	cv.height = high * SY;
	c.setTransform(SX / step, 0, 0, SY / (g.py * Q), 0, 0);
	c.textAlign = 'left';
	c.textBaseline = 'alphabetic';
	rows.forEach((r, i) => {
		let x = Math.round((across - r!.n) / 2);
		c.font = r!.font;
		c.fillStyle = i === b.accent ? '#0f0' : '#f00';
		for (const l of r!.letters) {
			c.save();
			c.translate(x * step + l.dx * l.k, (pad + cap + i * (cap + gap)) * g.py * Q);
			c.scale(l.k, 1);
			c.fillText(l.ch, 0, 0);
			c.restore();
			if (l.ch === '$') {
				// Черта доллара выступает на ряд сверху и снизу, иначе в мелких буквах он читается как «8».
				const bar = l.n % 2 ? (l.n > 8 ? 3 : 1) : 2, out = Math.max(1, Math.round(cap * 0.13)), top = pad + i * (cap + gap);
				for (const y of [top - out, top + cap]) c.fillRect((x + (l.n - bar) / 2) * step, y * g.py * Q, bar * step, out * g.py * Q);
			}
			x += l.n + air();
		}
	});
	const img = c.getImageData(0, 0, cv.width, cv.height).data;
	const out = new Uint8Array(g.cols * g.rows * 4), left = (g.cols - across) / 2, tall = cap * g.py;
	const panelW = (widest * g.px) / 2 + tall * 0.3, panelH = (total * g.py) / 2 + tall * 0.28, mid = (first + total / 2) * g.py;
	for (let r = 0; r < g.rows; r++) {
		const top = g.rows - 1 - r, y = top - first + pad;
		for (let q = 0; q < g.cols; q++) {
			const cx = (q + 0.5 - g.cols / 2) * g.px, cy = (top + 0.5) * g.py, x = q - left;
			let a = 0, t = 0;
			if (y >= 0 && y < high && x >= 0 && x < across) {
				for (let yy = y * SY; yy < (y + 1) * SY; yy += 2)
					for (let xx = x * SX; xx < (x + 1) * SX; xx++) {
						const p = (yy * cv.width + xx) * 4;
						a += img[p + 3];
						if (img[p + 1] > img[p]) t++;
					}
				a /= (SX * SY * 255) / 2;
			}
			// Край поля рваный, как край узора.
			const edge = panelW + (rnd(r * 5.3 + 2) - 0.5) * tall * 0.26;
			const rim = panelH + (rnd(q * 1.9 + 7) - 0.5) * tall * 0.2;
			const inside = Math.abs(cx) < edge && Math.abs(cy - mid) < rim;
			const base = inside ? s.field : ikat(cx, cy, q, s);
			const k = Math.min(1, Math.max(0, (a - 0.34) / 0.3)), ink = t ? s.second : s.ink;
			const spread = 0.93 + rnd(q * 7.1 + r * 3.3) * 0.14;
			const o = (r * g.cols + q) * 4;
			for (let i = 0; i < 3; i++) out[o + i] = Math.min(255, (base[i] * (1 - k) + ink[i] * k) * spread);
			out[o + 3] = Math.round(k * 255); // буква светит ярче фона
		}
	}
	return out;
}

/** Бегущая строка на бортике: 26 метров, 96 точек на метр. */
export function drawLed(): HTMLCanvasElement {
	const cv = document.createElement('canvas');
	cv.width = 2496;
	cv.height = 96;
	const c = cv.getContext('2d')!;
	c.fillStyle = '#04271a';
	c.fillRect(0, 0, cv.width, cv.height);
	c.textBaseline = 'middle';
	const parts: [string, string][] = [['TARJIMA', '#ffd84f'], ['O‘ZBEKCHA', '#ffffff'], ['РУССКИЙ', '#ffffff'], ['ENGLISH', '#ffffff']];
	const step = cv.width / parts.length;
	parts.forEach(([t, col], i) => {
		c.font = `900 expanded 58px ${FONT}`;
		c.fillStyle = col;
		c.textAlign = 'center';
		c.fillText(t, step * (i + 0.5), 51);
		// Веретено адраса между словами: ромбы с зубчатым краем
		const x = step * i;
		for (const [r, k] of [[43, '#c8193c'], [31, '#fff6e0'], [22, '#1e4fb0'], [10, '#ffd84f']] as [number, string][]) {
			c.fillStyle = k;
			for (const o of [x, x + cv.width])
				for (let j = -12; j < 12; j++) {
					const h = r * (1 - Math.abs(j + 0.5) / 12) * (0.86 + rnd(j * 2.3 + r) * 0.28);
					c.fillRect(o + (j * r) / 7, 48 - h, r / 7 + 0.6, h * 2);
				}
		}
	});
	return cv;
}

/** Восемь экранов слушателя для пролёта. Цвета страницы слушателя, фразы из ролика и про стройку. */
const LINES: [string, string][] = [
	['50 million dollar sarmoya kiritamiz va 1000 ta ish o‘rni yaratamiz!', 'We’ll invest fifty million dollars and create a thousand jobs!'],
	['Готовы подписать хоть сегодня!', 'We’re ready to sign today!'],
	['Bugunoq imzolashga tayyormiz!', 'We’re ready to sign today!'],
	['Шартномани бугун имзолаймиз.', 'Договор подписываем сегодня.'],
	['The Contractor shall give a notice within 28 days.', 'Подрядчик направляет уведомление в течение 28 дней.'],
	['Вложим 50 миллионов долларов и создадим 1000 рабочих мест!', 'We’ll invest fifty million dollars and create a thousand jobs!'],
	['Xo‘sh, kelishdikmi?', 'So… do we have a deal?'],
	['Ну что, по рукам?', 'So… do we have a deal?'],
];

/** Каналы: красный — крупный текст, зелёный — мелкий, синий — огонёк «в эфире». */
export function drawScreens(): HTMLCanvasElement {
	const W = 320, H = 572, cv = document.createElement('canvas');
	cv.width = W * 4;
	cv.height = H * 2;
	const c = cv.getContext('2d')!;
	c.fillStyle = '#000';
	c.fillRect(0, 0, cv.width, cv.height);
	c.globalCompositeOperation = 'lighter';
	const wrap = (text: string, room: number) => {
		const out: string[] = [];
		let l = '';
		for (const w of text.split(' ')) {
			const t = l ? `${l} ${w}` : w;
			if (c.measureText(t).width > room && l) { out.push(l); l = w; } else l = t;
		}
		out.push(l);
		return out;
	};
	LINES.forEach(([tx, orig], i) => {
		const x = (i % 4) * W, y = Math.floor(i / 4) * H, pad = 32;
		c.save();
		c.beginPath();
		c.rect(x, y, W, H);
		c.clip();
		c.fillStyle = '#00f';
		c.beginPath();
		c.arc(x + pad + 6, y + 76, 7, 0, 7);
		c.fill();
		c.fillStyle = '#0f0';
		c.font = `700 18px ${FONT}`;
		c.fillText('Tarjima', x + pad + 22, y + 82);
		const prev = LINES[(i + 3) % 8];
		let py = y + 132;
		c.font = `500 23px ${FONT}`;
		for (const l of wrap(prev[0], W - pad * 2)) { c.fillText(l, x + pad, py); py += 31; }
		c.fillStyle = '#050';
		c.fillRect(x + pad, py - 4, W - pad * 2, 3);
		py += 40;
		c.fillStyle = '#f00';
		c.font = `800 33px ${FONT}`;
		for (const l of wrap(tx, W - pad * 2)) { c.fillText(l, x + pad, py); py += 41; }
		c.fillStyle = '#0f0';
		c.font = `450 18px ${FONT}`;
		py += 2;
		for (const l of wrap(orig, W - pad * 2)) { c.fillText(l, x + pad, py); py += 24; }
		c.restore();
	});
	return cv;
}
