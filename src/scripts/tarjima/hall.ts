/**
 * Стадион под страницей. Сам холст один, а окон на него три: первый экран,
 * «проверьте зятя» и заявка. Каждое окно говорит, где на экране место для
 * надписи и героев, и что должно стоять на трибуне, когда его открыли.
 *
 * Без WebGL все эти просьбы просто никуда не уходят, а под текстом остаётся снимок.
 */
import type { Frame, Stage } from './stage';
import type { Board, Skin } from './board';
import type { Sign } from './data';
import { calm } from './util';

export interface Window3D {
	el: HTMLElement;
	frame(w: number, h: number): Frame;
	/** Поставить всё сразу, без анимации: окно только показалось. */
	enter(s: Stage): void;
	/** Подвинуть элементы страницы, привязанные к сцене. */
	place?(s: Stage): void;
	scroll?(): void;
	tap?(s: Stage, x: number, y: number): void;
}

export const board = (s: Sign, skin: Skin, more: Partial<Board> = {}): Board => ({ wide: s.wide, tall: s.tall, accent: s.accent, skin, ...more });
export const VAR: Board = { wide: ['VAR'], tall: ['VAR'], skin: 'gold', room: 0.82 };

const box = document.querySelector<HTMLElement>('.stage')!, canvas = box.querySelector('canvas')!;
const wins: Window3D[] = [];
let stage: Stage | null = null, cur: Window3D | null = null, size = { w: 0, h: 0 }, lit = false;

/** Стадион, если он загрузился и сейчас показывает это окно. */
export const hall = (w: Window3D) => (stage && cur === w ? stage : null);
export const register = (w: Window3D) => { wins.push(w); return w; };
export const poster = (on: boolean) => box.classList.toggle('flip', on);

/** Отступ элемента от верха окна, пока окно стоит на месте. */
export const inside = (el: Element, pin: Element) => {
	const a = el.getBoundingClientRect(), b = pin.getBoundingClientRect();
	return { top: a.top - b.top, bottom: a.bottom - b.top, left: a.left, right: a.right, height: a.height };
};

function lay(fresh = false) {
	if (!stage || !cur) return;
	size = { w: innerWidth, h: canvas.clientHeight };
	stage.layout(cur.frame(size.w, size.h), !fresh);
	if (fresh) cur.enter(stage);
	stage.step(0);
	cur.place?.(stage);
}
export const relay = (w: Window3D) => { if (cur === w) lay(); };

function pick() {
	let best: Window3D | null = null, most = 1;
	for (const w of wins) {
		const r = w.el.getBoundingClientRect(), seen = Math.min(innerHeight, r.bottom) - Math.max(0, r.top);
		if (seen > most) { most = seen; best = w; }
	}
	return best;
}

export function look() {
	const next = pick();
	next?.scroll?.();
	if (!stage) { cur = null; return; }
	if (next && next !== cur) {
		cur = next;
		stage.sweep(true);
		lay(true);
	}
	if (next && lit && !document.hidden) stage.start(); else stage.stop();
}

/** Второй снимок, с верным переводом: он открывается по клавише VAR, когда сцены нет. */
function second() {
	const a = box.querySelector('.still')!, b = a.cloneNode(true) as HTMLElement;
	b.className = 'still b';
	b.innerHTML = b.innerHTML.replace(/-a-/g, '-b-');
	a.after(b);
}

export async function open(sample: string) {
	try {
		const { Stage: S } = await import('./stage');
		const s = '/tarjima/s/';
		const st = new S(canvas, {
			groupA: `${s}group-a.webp`, groupB: `${s}group-b.webp`, ball: `${s}ball.webp`, clipA: `${s}clip-a.mp4`, clipB: `${s}clip-b.mp4`,
			boy: { show: { src: `${s}boy-show.webp`, w: 0.751, h: 1.181, foot: -0.004 }, card: { src: `${s}boy-card.webp`, w: 0.758, h: 1.211, foot: -0.003 }, down: { src: `${s}boy-down.webp`, w: 0.668, h: 0.968, foot: -0.001 } },
		}, calm);
		await st.load(sample);
		// Сначала шейдеры, потом первый кадр: наоборот страница замирает на десятую секунды.
		stage = st;
		look();
		await st.ready();
		lit = true;
		look();
	} catch (e) {
		// Нет WebGL или не загрузились картинки: остаётся снимок и обычная прокрутка.
		console.info('Tarjima: без 3D', e);
		stage = null;
		document.documentElement.classList.replace('fly', 'flat');
		second();
		return null;
	}
	const st = stage!;
	// Снимок сцены уже на экране — продолжаем с того же света. Не успел загрузиться — включаем прожекторы.
	if (box.querySelector('img')?.naturalWidth) st.power(1.6); else st.lightUp();
	box.classList.add('on');
	// Видеокарта сбросила память (телефон так делает в фоне): на это время показываем снимок.
	canvas.addEventListener('webglcontextlost', () => box.classList.remove('on'));
	canvas.addEventListener('webglcontextrestored', () => box.classList.add('on'));
	addEventListener('resize', () => {
		if (innerWidth !== size.w || Math.abs(canvas.clientHeight - size.h) > 120) lay();
	});
	document.addEventListener('visibilitychange', look);
	if (matchMedia('(hover: hover)').matches) {
		addEventListener('pointermove', (e) => {
			st.pointer(e.clientX, e.clientY, true);
			cur?.el.style.setProperty('cursor', st.onBall(e.clientX, e.clientY) ? 'pointer' : '');
		}, { passive: true });
		document.addEventListener('pointerleave', () => st.pointer(innerWidth / 2, innerHeight / 2, false));
	}
	for (const w of wins) w.el.addEventListener('click', (e) => {
		if (cur !== w || (e.target as Element).closest('a, button, input, label, form, p, h1, h2')) return;
		w.tap?.(st, e.clientX, e.clientY);
	});
	return st;
}
