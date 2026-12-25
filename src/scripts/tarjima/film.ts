/** Плеер и мониторы: монитор запускает ролик со своего места, играющий подсвечен. */
import { calm } from './util';

export function film() {
	const box = document.querySelector<HTMLElement>('.player'), v = document.querySelector<HTMLVideoElement>('#movie');
	if (!box || !v) return () => {};
	const src = v.querySelector('source')!, marks = [...document.querySelectorAll<HTMLButtonElement>('.screens button')];
	const at = marks.map((b) => Number(b.dataset.at)), swap = document.querySelector<HTMLButtonElement>('.swap');
	let second = false;
	// Обложку берём, когда до плеера почти дошли. Штатную полосу управления — только с началом ролика:
	// браузер строит её десятую секунды, и прокрутка на этом месте спотыкалась.
	const near = new IntersectionObserver((l) => {
		if (!l.some((e) => e.isIntersecting)) return;
		near.disconnect();
		if (!v.poster) v.poster = v.dataset.mainPoster ?? '';
	}, { rootMargin: '1200px 0px' });
	near.observe(box);

	const load = (two: boolean) => {
		if (two === second) return;
		second = two;
		src.src = (two ? v.dataset.second : v.dataset.main) ?? '';
		v.poster = (two ? v.dataset.secondPoster : v.dataset.mainPoster) ?? '';
		v.load();
		if (swap) swap.querySelector('span')!.textContent = (swap.dataset.names ?? '').split('|')[two ? 1 : 0];
	};
	const run = (t = 0) => {
		box.classList.add('playing');
		v.controls = true;
		const seek = () => { if (t || v.currentTime) v.currentTime = t; };
		if (v.readyState) seek(); else v.addEventListener('loadedmetadata', seek, { once: true });
		v.play().catch(() => {});
	};
	const show = () => {
		const r = box.getBoundingClientRect();
		if (r.top < 60 || r.bottom > innerHeight + 40) box.scrollIntoView({ block: r.height > innerHeight - 90 ? 'start' : 'center', behavior: calm ? 'auto' : 'smooth' });
	};

	box.querySelector('.start')!.addEventListener('click', () => { run(); v.focus({ preventScroll: true }); });
	marks.forEach((b, i) => b.addEventListener('click', () => { load(false); run(at[i]); show(); }));
	swap?.addEventListener('click', () => { load(!second); run(); show(); });
	v.addEventListener('play', () => box.classList.add('playing'));
	v.addEventListener('timeupdate', () => {
		let k = -1;
		if (!second && !v.paused) at.forEach((t, i) => { if (v.currentTime >= t - 0.3) k = i; });
		marks.forEach((b, i) => b.parentElement!.classList.toggle('cur', i === k));
	});
	// Ушли далеко от плеера — ролик встаёт на паузу.
	new IntersectionObserver((l) => { if (!l[0].isIntersecting && !v.paused && document.pictureInPictureElement !== v) v.pause(); }).observe(box);
	return () => { load(false); run(); };
}
