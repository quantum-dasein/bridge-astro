/** Живой пример: выбрали язык речи, слова зазвучали, через секунду субтитры пришли на телефоны. */
import { calm, speak, wait } from './util';
import type { Data, Lang } from './data';

export function demo(d: Data) {
	const el = document.querySelector<HTMLElement>('.demo');
	if (!el) return;
	const words = el.querySelector<HTMLElement>('.words')!, phones = [...el.querySelectorAll<HTMLElement>('.phone')];
	const all: Lang[] = ['uz', 'ru', 'en'];
	let src = (el.dataset.src ?? 'ru') as Lang, k = 0, run = 0, kirill = false;
	const kir = (window as unknown as { uzCyrillic?: (s: string) => string });
	const put = (s: string, l: Lang) => (l === 'uz' && kirill && kir.uzCyrillic ? kir.uzCyrillic(s) : s);

	const row = (l: Lang, i: number, fresh: boolean) => {
		const p = document.createElement('p'), a = document.createElement('span');
		p.className = `row ${fresh ? 'now new' : 'old'}`;
		p.lang = l;
		p.dataset.i = String(i);
		a.className = 'tx';
		a.textContent = put(d.samples[i][l], l);
		p.append(a);
		if (fresh) {
			const o = document.createElement('span');
			o.className = 'or';
			o.lang = src;
			o.textContent = put(d.samples[i][src], src);
			p.append(o);
		}
		return p;
	};

	const dress = () => {
		all.filter((l) => l !== src).forEach((l, i) => {
			const f = phones[i];
			f.dataset.lang = l;
			f.querySelector('.st')!.textContent = d.how.live[l];
			f.querySelector('figcaption')!.textContent = d.how.reads[l];
			const n = d.samples.length;
			f.querySelector('.feed')!.replaceChildren(row(l, (k + 2) % n, false), row(l, (k + 3) % n, false));
		});
	};

	async function go() {
		const me = ++run;
		words.lang = src;
		words.dataset.i = String(k);
		el!.classList.add('talking');
		const len = speak(words, put(d.samples[k][src], src), 190);
		await wait(Math.max(700, len * 0.45) + 650);
		if (me !== run) return;
		for (const f of phones) {
			const feed = f.querySelector('.feed')!, l = f.dataset.lang as Lang;
			for (const r of feed.querySelectorAll('.now')) { r.className = 'row old'; r.querySelector('.or')?.remove(); }
			feed.append(row(l, k, true));
			// Строка, которая уже не помещается целиком, уходит: обрезанных букв сверху нет.
			while (feed.children.length > 3 || (feed.children.length > 1 && (feed.firstElementChild as HTMLElement).offsetTop < 0)) feed.firstElementChild!.remove();
			await wait(130);
			if (me !== run) return;
		}
		await wait(Math.max(0, len * 0.4));
		if (me === run) el!.classList.remove('talking');
	}

	el.addEventListener('change', (e) => {
		const t = e.target as HTMLInputElement;
		if (t.name !== 'speech') return;
		src = t.value as Lang;
		dress();
		go();
	});
	el.querySelector('[data-next]')!.addEventListener('click', () => {
		k = (k + 1) % d.samples.length;
		go();
	});
	const abc = el.querySelector<HTMLButtonElement>('.abc')!;
	abc.addEventListener('click', async () => {
		if (!kir.uzCyrillic) await new Promise<void>((ok) => {
			const s = document.createElement('script');
			s.src = '/tarjima/kirill.js';
			s.onload = s.onerror = () => ok();
			document.head.append(s);
		});
		kirill = !kirill;
		abc.setAttribute('aria-pressed', String(kirill));
		// Меняем письмо везде, где сейчас стоит узбекский: в субтитрах, в оригинале под ними и в речи.
		for (const r of el.querySelectorAll<HTMLElement>('.row[lang="uz"] .tx, .or[lang="uz"]')) r.textContent = put(d.samples[Number(r.closest<HTMLElement>('.row')!.dataset.i)].uz, 'uz');
		if (src === 'uz') { delete words.dataset.run; words.textContent = put(d.samples[Number(words.dataset.i)].uz, 'uz'); }
	});

	// Первый раз пример запускается сам, когда до него долистали.
	const io = new IntersectionObserver((l) => {
		if (!l[0].isIntersecting) return;
		io.disconnect();
		dress();
		go();
	}, { threshold: 0.35 });
	io.observe(el);

	const box = el.querySelector<HTMLElement>('.phones')!;
	if (!calm && matchMedia('(hover: hover)').matches) el.addEventListener('pointermove', (e) => {
		const r = box.getBoundingClientRect();
		box.style.setProperty('--tx', (((e.clientX - r.left) / r.width - 0.5) * 22).toFixed(1));
		box.style.setProperty('--ty', (((e.clientY - r.top) / r.height - 0.5) * -12).toFixed(1));
	});
}
