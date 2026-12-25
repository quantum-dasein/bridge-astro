/** Первый экран: инвестор говорит, зять переводит, VAR показывает верный перевод. */
import { board, hall, inside, poster, register, VAR, type Window3D } from './hall';
import { play } from './sound';
import { calm, clamp, replay, smooth, speak, wait } from './util';
import type { Data } from './data';

export function hero(d: Data) {
	const el = document.querySelector<HTMLElement>('.hero')!, pin = el.querySelector<HTMLElement>('.pin')!;
	const key = el.querySelector<HTMLButtonElement>('.var')!, what = key.querySelector<HTMLElement>('.do')!;
	const talk = el.querySelector<HTMLElement>('.talk')!, said = talk.querySelector<HTMLElement>('.said')!, text = said.querySelector<HTMLElement>('.text')!;
	const gave = talk.querySelector<HTMLElement>('.gave')!, who = gave.querySelector<HTMLElement>('.who')!, line = gave.querySelector<HTMLElement>('.what')!;
	const copy = el.querySelector<HTMLElement>('.copy')!;
	let i = 0, by: 'groom' | 'tarjima' = 'groom', busy = false, used = false, p = 0, flying = false;
	const now = () => d.hero.scenes[i];
	const sign = () => (by === 'groom' ? board(now().a, 'kuyov') : board(now().b, 'tarjima'));
	const flight = board(d.hero.flight, 'gold', { room: innerWidth < innerHeight * 0.9 ? 0.94 : 0.8 });

	const plate = () => {
		const s = now(), tr = document.createElement('span');
		tr.className = 'tr';
		tr.lang = d.lang === 'ru' ? 'ru' : 'uz';
		tr.textContent = by === 'groom' ? s.groom : s.right;
		gave.dataset.by = by;
		who.textContent = by === 'groom' ? d.hero.groom : d.hero.tarjima;
		line.replaceChildren(tr);
		if (by === 'groom' && s.gloss) { const g = document.createElement('i'); g.textContent = s.gloss; line.append(g); }
	};

	/** Самая высокая плашка из шести: под неё и оставляем место, чтобы сцена не прыгала. */
	const tallest = () => {
		const keep = [i, by] as const, html = [...text.childNodes];
		let h = 0;
		for (i = 0; i < d.hero.scenes.length; i++) for (by of ['groom', 'tarjima'] as const) {
			text.textContent = now().said;
			plate();
			h = Math.max(h, talk.offsetHeight);
		}
		[i, by] = keep;
		text.replaceChildren(...html);
		plate();
		return h;
	};

	const win: Window3D = register({
		el,
		frame(w, h) {
			if (w / h >= 0.9) return { w, h, top: 84, bottom: Math.max(16, h * 0.022), shift: 0.07, boy: [1.5, 0.45], ball: [0.98, 0.38], quiet: true };
			const top = inside(talk, pin).top + tallest() + 6;
			return { w, h, top, bottom: h - inside(copy, pin).top + 3, shift: -0.02 };
		},
		place(s) {
			const w = innerWidth, wide = w / innerHeight >= 0.9, kw = key.offsetWidth;
			const [x, y] = wide ? s.spot(1.68, 0.3, 0.45) : s.spot(0.8, 0.42, 0.3);
			// На телефоне клавиша стоит рядом с мальчишкой и не закрывает его, даже если он маленький.
			const beside = s.spot(0.36, 0.42, 0.85)[0] + kw / 2;
			key.style.setProperty('--x', `${clamp(wide ? x + kw / 2 + 4 : Math.max(x, beside), kw / 2 + 10, w - kw / 2 - 10)}px`);
			key.style.setProperty('--y', `${y}px`);
			if (!wide) { talk.style.cssText = ''; return; }
			// На широком экране реплика выходит прямо из ноутбука.
			const [lx, ly] = s.spot(-0.98, 1.16, 0);
			const left = talk.getBoundingClientRect().left;
			talk.style.width = `${clamp(lx - left - 18, 260, 500)}px`;
			talk.style.bottom = 'auto';
			talk.style.top = `${Math.min(ly - said.offsetHeight / 2, inside(copy, pin).top - tallest() - 16)}px`;
		},
		enter(s) {
			s.setBoy('show');
			s.jump(p);
			flying = p > 0.02;
			s.set(flying ? flight : sign());
			s.setMood(by === 'groom' ? 'a' : 'b');
		},
		scroll() {
			const r = el.getBoundingClientRect(), way = r.height - innerHeight;
			p = way > 40 ? clamp(-r.top / way) : 0;
			const out = 1 - smooth(0.012, 0.085, p);
			el.style.setProperty('--out', out.toFixed(3));
			el.style.setProperty('--say', (smooth(0.3, 0.4, p) * (1 - smooth(0.7, 0.82, p))).toFixed(3));
			el.classList.toggle('gone', out < 0.02);
			const s = hall(win);
			if (!s) return;
			s.progress = p;
			if (!flying && p > 0.025) { flying = true; s.show(flight, [0, 0]); play('flip'); }
			else if (flying && p < 0.015) { flying = false; s.show(sign(), [0, 0]); }
		},
		tap(s, x, y) {
			// Нажали на сам мяч — он летит в середину надписи, на трибуну — прямо в это место.
			const [kx, ky] = s.onBall(x, y) ? [innerWidth * (0.3 + Math.random() * 0.4), innerHeight * 0.26] : [x, y];
			if (p < 0.03) { if (s.kick(kx, ky)) play('kick'); } else { const h = s.hitWall(x, y); if (h) s.ripple(h[0], h[1]); }
		},
	});

	/** Откуда бежит волна: место на трибуне прямо над клавишей. */
	const from = (): [number, number] => {
		const r = key.getBoundingClientRect(), h = hall(win)?.hitWall(r.left + r.width / 2, Math.min(r.top - 40, innerHeight * 0.4));
		return h ?? [0, 0];
	};

	async function press() {
		if (busy || p > 0.03) return;
		busy = true;
		used = true;
		el.classList.add('used');
		key.classList.add('down');
		setTimeout(() => key.classList.remove('down'), 180);
		const s = hall(win), at = from();
		if (by === 'groom') {
			play('whistle');
			s?.setBoy('show');
			s?.show(VAR, at);
			await wait(s ? s.flipTime * 900 + 330 : 300);
			by = 'tarjima';
			play('flip');
			if (p < 0.02) s?.show(sign(), at);
			s?.setMood('b');
			poster(true);
			await wait(380);
			plate();
			replay(gave, 'swap');
			if (p < 0.02) s?.confetti();
			play('goal', 0.7);
			what.textContent = d.hero.next;
		} else {
			play('btn');
			i = (i + 1) % d.hero.scenes.length;
			by = 'groom';
			s?.sweep();
			const len = speak(text, now().said);
			await wait(len * 0.6);
			if (p < 0.02) s?.show(sign(), at);
			s?.setMood('a');
			poster(false);
			await wait(260);
			plate();
			replay(gave, 'swap');
			play('salom2', 0.8);
			what.textContent = d.hero.check;
		}
		await wait(420);
		busy = false;
	}
	key.addEventListener('click', press);

	return {
		win,
		/** Сцена готова: инвестор договаривает фразу, через несколько секунд VAR срабатывает сам. */
		begin() {
			speak(text, now().said, 130);
			// Картинка оживает: телефоны один за другим переворачиваются на ту же надпись.
			if (!calm && p < 0.02) hall(win)?.show(sign(), [0, 1.6]);
			if (!calm) setTimeout(() => { if (!used && p < 0.02 && !document.hidden) press(); }, 6500);
		},
	};
}
