export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, calm ? Math.min(ms, 60) : ms));
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };

/** Слова загораются одно за другим, как в субтитрах ролика. Возвращает, сколько это займёт. */
export function speak(el: HTMLElement, text: string, step = 95): number {
	const words = text.split(' ');
	el.replaceChildren(...words.flatMap((w) => {
		const s = document.createElement('span');
		s.textContent = w;
		if (!calm) s.className = 'wait';
		return [s, ' '];
	}));
	if (calm) return 0;
	let t = 0;
	const id = String(Math.random());
	el.dataset.run = id;
	for (const s of el.querySelectorAll('span')) {
		setTimeout(() => { if (el.dataset.run === id) s.className = ''; }, t);
		t += step * (0.6 + Math.min(1.4, (s.textContent ?? '').length / 6));
	}
	return t;
}

/** Повторяет действие после смены класса, чтобы анимация началась заново. */
export function replay(el: HTMLElement, cls: string) {
	el.classList.remove(cls);
	void el.offsetWidth;
	el.classList.add(cls);
}
