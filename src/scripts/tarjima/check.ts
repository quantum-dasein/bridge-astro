/** «Проверьте зятя»: фраза посетителя встаёт на трибуну, зять переводит её как умеет. */
import { board, hall, inside, poster, register, VAR, type Window3D } from './hall';
import { play } from './sound';
import { replay, wait } from './util';
import type { Data } from './data';

export function check(d: Data) {
	const el = document.querySelector<HTMLElement>('.check')!, pin = el.querySelector<HTMLElement>('.pin')!, c = d.check;
	const copy = el.querySelector<HTMLElement>('.copy')!, form = el.querySelector<HTMLFormElement>('.ask')!, input = form.querySelector('input')!;
	const reply = el.querySelector<HTMLElement>('.reply')!, after = el.querySelector<HTMLElement>('.after')!, truth = el.querySelector<HTMLElement>('.truth')!;
	const hear = el.querySelector<HTMLButtonElement>('.hear')!, book = el.querySelector<HTMLAnchorElement>('.book')!, share = el.querySelector<HTMLButtonElement>('.share')!;
	let text = '', state: 'idle' | 'guest' | 'right' | 'later' = 'idle', run = 0;
	const known = () => c.picks.find((p) => p.text.toLowerCase() === text.toLowerCase());

	/** Самая высокая анкета внизу: под неё оставляем место сразу, чтобы сцена не прыгала. */
	const tallest = () => {
		const keep = [after.hidden, hear.hidden, book.hidden, copy.classList.contains('spoken')] as const, was = [...truth.childNodes];
		let h = copy.offsetHeight;
		copy.classList.add('spoken');
		after.hidden = book.hidden = false;
		hear.hidden = true;
		truth.textContent = c.invite;
		h = Math.max(h, copy.offsetHeight);
		[after.hidden, hear.hidden, book.hidden] = keep;
		copy.classList.toggle('spoken', keep[3]);
		truth.replaceChildren(...was);
		return h;
	};
	const wide = () => innerWidth / innerHeight >= 0.9;

	const win: Window3D = register({
		el,
		frame(w, h) {
			if (w / h >= 0.9) return { w, h, top: 84, bottom: Math.max(40, h * 0.05), shift: 0.14, scale: 1.26, boy: null, ball: null, quiet: true };
			return { w, h, top: 72, bottom: h - inside(copy, pin).bottom + tallest() + 10, shift: -0.07, scale: 0.92, head: 74, boy: null, ball: null };
		},
		place(s) {
			// На телефоне реплика висит над головой зятя, на широком экране стоит справа от неё.
			const [x, y] = wide() ? s.spot(0.93, 1.5, 0) : s.spot(0.62, 1.8, 0);
			reply.style.setProperty('--x', `${x}px`);
			reply.style.setProperty('--y', `${y}px`);
			reply.style.setProperty('--off', `${Math.min(0, innerWidth - 104 - x)}px`);
		},
		enter(s) {
			s.jump(0);
			s.set(state === 'idle' ? board(c.start, 'guest') : state === 'guest' ? s.guest(text).pop()! : state === 'right' ? board(known()!.b, 'tarjima') : board(c.later, 'gold'));
			s.setMood(state === 'right' ? 'b' : 'a');
		},
		tap(s, x, y) { const h = s.hitWall(x, y); if (h) { s.ripple(h[0], h[1]); play('hit'); } },
	});
	const from = (node: Element): [number, number] => {
		const r = node.getBoundingClientRect();
		return hall(win)?.hitWall(r.left + r.width / 2, innerHeight * 0.45) ?? [0, 0];
	};
	async function say(t: string) {
		text = t.trim().replace(/\s+/g, ' ');
		if (!text) { input.focus(); return; }
		const me = ++run;
		input.value = text;
		input.blur();
		reply.hidden = true;
		after.hidden = true;
		truth.textContent = '';
		copy.classList.add('spoken');
		state = 'guest';
		const s = hall(win);
		s?.sweep();
		s?.setMood('a', false);
		poster(false);
		if (s) for (const [j, b] of s.guest(text).entries()) {
			if (j) await wait(700);
			if (me !== run) return;
			s.show(b, from(form));
			play('flip');
			await wait(s.flipTime * 900);
			if (me !== run) return;
		} else await wait(200);
		s?.setMood('a', true);
		await wait(s ? 380 : 0);
		if (me !== run) return;
		reply.hidden = false;
		replay(reply, 'reply');
		play('salom');
		await wait(650);
		if (me !== run) return;
		hear.hidden = false;
		book.hidden = true;
		after.hidden = false;
	}

	async function look() {
		const me = ++run, s = hall(win), k = known(), at = from(hear);
		play('whistle');
		s?.show(VAR, at);
		reply.hidden = true;
		hear.disabled = true;
		await wait(s ? s.flipTime * 900 + 330 : 200);
		hear.disabled = false;
		if (me !== run) return;
		state = k ? 'right' : 'later';
		s?.show(k ? board(k.b, 'tarjima') : board(c.later, 'gold'), at);
		s?.setMood('b');
		if (k) { s?.confetti(); play('goal', 0.7); } else play('stamp');
		if (k) {
			const b = document.createElement('b'), r = document.createElement('span');
			b.textContent = 'Tarjima: ';
			r.textContent = k.right;
			r.lang = d.lang === 'uz' ? 'ru' : 'uz';
			truth.replaceChildren(b, r);
		} else truth.textContent = c.invite;
		hear.hidden = true;
		book.hidden = false;
		book.focus({ preventScroll: true });
	}

	form.addEventListener('submit', (e) => { e.preventDefault(); say(input.value); });
	for (const b of el.querySelectorAll<HTMLButtonElement>('[data-pick]')) b.addEventListener('click', () => say(c.picks[Number(b.dataset.pick)].text));
	hear.addEventListener('click', look);
	// Свою фразу переносим в анкету: на показе с неё и начнём.
	book.addEventListener('click', () => {
		const m = document.querySelector<HTMLTextAreaElement>('#request textarea');
		if (m && !m.value) m.value = c.carry.replace('{text}', text);
	});

	share.addEventListener('click', async () => {
		const url = `https://www.bridgeconsult.uz/tarjima/${d.lang === 'ru' ? '' : `${d.lang}/`}#check`, words = c.shareText.replace('{text}', text);
		const s = hall(win);
		const file = s ? await picture(s, text, c.groom, c.gloss) : null;
		try {
			if (file && navigator.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file], text: `${words} ${url}` }));
			if (!file && navigator.share) return void (await navigator.share({ text: words, url }));
		} catch (e) {
			if ((e as Error).name === 'AbortError') return;
		}
		if (!file) return;
		const a = document.createElement('a');
		a.href = URL.createObjectURL(file);
		a.download = file.name;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 4000);
		truth.textContent = c.saved;
	});
	return win;
}

/** Картинка для друга: трибуна с фразой, зять с ответом и адрес страницы. */
async function picture(s: NonNullable<ReturnType<typeof hall>>, text: string, groom: string, gloss: string) {
	const W = 1080, H = 1350, foot = 190;
	const { canvas: cv, x, y } = s.snapshot({ w: W, h: H, top: 60, bottom: foot + 26, shift: -0.08, scale: 0.86, head: 176, boy: null, ball: null }, text, [0.62, 1.8]);
	const c = cv.getContext('2d')!, F = '"Roboto Flex Variable", sans-serif';
	c.textAlign = 'center';
	c.textBaseline = 'alphabetic';
	// Ответ зятя
	c.font = `900 62px ${F}`;
	const w = Math.max(c.measureText(groom).width, 200) + 76, h = gloss ? 146 : 108, cx = Math.min(W - w / 2 - 24, Math.max(w / 2 + 24, x)), top = y - h - 34;
	c.fillStyle = '#fff';
	c.beginPath();
	// До iOS 16 скруглять прямоугольник холст не умел: там углы останутся прямыми.
	if ('roundRect' in c) c.roundRect(cx - w / 2, top, w, h, 30); else (c as CanvasRenderingContext2D).rect(cx - w / 2, top, w, h);
	c.moveTo(x - 26, top + h - 1);
	c.lineTo(x + 26, top + h - 1);
	c.lineTo(x, top + h + 28);
	c.fill();
	c.fillStyle = '#07291c';
	c.fillText(groom, cx, top + 74);
	if (gloss) { c.font = `500 34px ${F}`; c.fillStyle = '#3a594a'; c.fillText(gloss, cx, top + 120); }
	// Подвал с адресом
	c.fillStyle = '#06281d';
	c.fillRect(0, H - foot, W, foot);
	const sign = new Image();
	sign.src = '/tarjima/s/sign.webp';
	await sign.decode().catch(() => {});
	c.drawImage(sign, 60, H - foot + 54, 95, 82);
	c.textAlign = 'left';
	c.fillStyle = '#ffd045';
	c.font = `900 expanded 62px ${F}`;
	c.fillText('Tarjima', 182, H - foot + 116);
	c.textAlign = 'right';
	c.fillStyle = '#fff';
	c.font = `600 38px ${F}`;
	c.fillText('bridgeconsult.uz/tarjima', W - 60, H - foot + 110);
	const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/jpeg', 0.92));
	return blob && new File([blob], 'kuyov-tarjima.jpg', { type: 'image/jpeg' });
}
