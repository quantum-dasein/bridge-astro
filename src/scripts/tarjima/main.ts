import { banners } from './banner';
import { check } from './check';
import { data } from './data';
import { demo } from './demo';
import { film } from './film';
import { form } from './form';
import { board, hall, look, open, register, type Window3D } from './hall';
import { hero } from './hero';
import { play, soundButton } from './sound';
import { traps } from './traps';
import { calm, clamp } from './util';

const root = document.documentElement;
banners();
soundButton();
const first = hero(data);
check(data);

// Заявка: герои празднуют, на трибуне приглашение, после отправки — «Rahmat!».
const apply = document.querySelector<HTMLElement>('.apply')!;
let thanked = false;
const sheet: Window3D = register({
	el: apply,
	frame(w, h) {
		const s = apply.querySelector('.sheet')!.getBoundingClientRect();
		if (w >= 900) return { w, h, top: 84, bottom: Math.max(60, h * 0.1), shift: 0, side: -(w - s.left) / 2 / w, boy: null, ball: null };
		return { w, h, top: 72, bottom: h - apply.querySelector<HTMLElement>('.gap')!.offsetHeight + 14, shift: -0.1, scale: 0.92, boy: null, ball: null };
	},
	enter(s) {
		s.jump(0);
		// Рядом с анкетой места мало: в одну строку на букву не хватает телефонов, и S читается как B.
		const say = board(data.form.sign, 'tarjima');
		s.set(thanked ? { wide: ['Rahmat!'], tall: ['Rahmat!'], skin: 'tarjima' } : { ...say, wide: say.tall });
		s.setMood('b');
	},
	tap(s, x, y) { const h = s.hitWall(x, y); if (h) s.ripple(h[0], h[1]); },
});
form(() => {
	thanked = true;
	scrollTo({ top: scrollY + apply.getBoundingClientRect().top, behavior: calm ? 'auto' : 'smooth' });
	const s = hall(sheet);
	s?.show({ wide: ['Rahmat!'], tall: ['Rahmat!'], skin: 'tarjima' }, [0, 0]);
	s?.confetti();
	play('goal');
});

demo(data);
traps(data);
const roll = film();

// Прокрутка
let tick = false;
const scrolled = () => {
	tick = false;
	root.classList.toggle('past', scrollY > innerHeight * 0.75);
	look();
};
addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(scrolled); } }, { passive: true });
scrolled();

// Переходы по странице: рядом — едем, далеко — новый раздел раскрывается кругом от места нажатия.
document.addEventListener('click', (e) => {
	const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
	if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
	const to = document.querySelector<HTMLElement>(a.hash || '#top');
	if (!to || a.classList.contains('skip')) return;
	e.preventDefault();
	const top = () => scrollY + to.getBoundingClientRect().top;
	const far = Math.abs(top() - scrollY) > innerHeight * 1.4;
	const land = () => {
		history.pushState(null, '', a.hash);
		if (a.dataset.play !== undefined) roll();
		const h = to.querySelector<HTMLElement>('h1, h2');
		if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
	};
	const jump = () => { scrollTo({ top: top(), behavior: 'instant' }); scrolled(); };
	if (!far) { scrollTo({ top: top(), behavior: calm ? 'auto' : 'smooth' }); return land(); }
	if (calm || !document.startViewTransition) { jump(); return land(); }
	root.style.setProperty('--vx', `${clamp(e.clientX || innerWidth / 2, 0, innerWidth)}px`);
	root.style.setProperty('--vy', `${clamp(e.clientY || innerHeight / 2, 0, innerHeight)}px`);
	document.startViewTransition(jump);
	land();
});

// Трёхмерная сцена приходит после первого показа страницы.
const boot = async () => {
	await document.fonts.ready;
	const st = await open(JSON.stringify([data.hero.scenes, data.check, data.form]));
	first.begin();
	if (!st) return;
	st.onHit = () => play('hit');
	// Живые герои — когда первая волна уже прошла и сеть свободна.
	const net = (navigator as { connection?: { saveData?: boolean } }).connection;
	if (!calm && !net?.saveData) setTimeout(() => st.clipsOn(), 900);
	setTimeout(() => st.warm(), 2600);
};
if ('requestIdleCallback' in window) requestIdleCallback(boot, { timeout: 1200 }); else setTimeout(boot, 200);
