/**
 * Транспаранты: каждая строка заголовка растягивается начертанием до ширины
 * колонки. Мерим строки в трёх начертаниях за три прохода вёрстки и находим
 * нужную ширину по прямой между ними.
 */
const N = 25, M = 100, X = 151;

interface Item { el: HTMLElement; one: boolean; lines: HTMLElement[]; max?: number }

function fit(all: Item[]) {
	const root = document.documentElement;
	const measure = (w: number) => {
		root.style.setProperty('--m', String(w));
		return all.map((b) => b.lines.map((l) => (l.firstElementChild as HTMLElement).getBoundingClientRect().width));
	};
	for (const b of all) { b.el.style.fontSize = ''; b.el.classList.add('measure'); }
	const a = measure(N), b = measure(M), c = measure(X);
	const css = all.map((h) => getComputedStyle(h.el));
	const now = all.map((h, i) => ({ room: h.el.clientWidth || h.el.parentElement!.clientWidth, fs: parseFloat(css[i].fontSize), max: h.max ?? (parseFloat(css[i].getPropertyValue('--max')) || 150) }));
	all.forEach((h, i) => {
		const { room, fs, max } = now[i];
		// Кегль берём такой, чтобы самая длинная строка стояла почти нормальной ширины.
		const long = Math.max(...h.lines.map((_, j) => a[i][j] + (b[i][j] - a[i][j]) * 0.72));
		const k = h.one ? Math.min(1, room / Math.max(...a[i])) : Math.min(max / fs, room / long);
		h.el.style.fontSize = `${(fs * k).toFixed(2)}px`;
		h.lines.forEach((l, j) => {
			const need = room / k, [x, y, z] = [a[i][j], b[i][j], c[i][j]];
			const w = need <= y ? N + ((M - N) * (need - x)) / (y - x) : M + ((X - M) * (need - y)) / (z - y);
			l.style.setProperty('--fit', Math.min(X, Math.max(N, w - 0.4)).toFixed(1));
		});
		h.el.classList.remove('measure');
	});
	root.classList.add('fit');
}

/** Поставить в блок новые строки и растянуть их на всю ширину. */
export function fitInto(el: HTMLElement, lines: string[], max: number) {
	const made = lines.map((t) => {
		const l = document.createElement('span'), s = document.createElement('span');
		l.className = 'ln';
		s.textContent = t;
		l.append(s);
		return l;
	});
	el.replaceChildren(...made);
	fit([{ el, one: false, lines: made, max }]);
}

export const fontReady = document.fonts.load('900 40px "Roboto Flex Variable"', 'Aa Яя').then(() => document.fonts.ready);

export function banners() {
	const all: Item[] = [...document.querySelectorAll<HTMLElement>('.ban')].map((el) => ({ el, one: el.classList.contains('one'), lines: [...el.querySelectorAll<HTMLElement>('.ln')] }));
	let width = 0;
	const again = () => {
		if (innerWidth === width) return;
		width = innerWidth;
		fit(all);
	};
	// До шрифта мерить нельзя: телефон шлёт resize ещё при загрузке, строки мерились по запасному
	// шрифту и второй раз уже не пересчитывались.
	fontReady.then(again, again).then(() => addEventListener('resize', again));

	// Там, где нет шкалы прокрутки в CSS, строка раскрывается один раз, когда показалась.
	if (!CSS.supports('animation-timeline: view()')) {
		const io = new IntersectionObserver((list) => {
			for (const e of list) if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); }
		}, { rootMargin: '0px 0px -12% 0px' });
		for (const b of all) io.observe(b.el);
	}
}
