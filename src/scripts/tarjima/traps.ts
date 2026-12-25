/** Игра «слова-ловушки»: дословный перевод получает жёлтую карточку. */
import { fitInto, fontReady } from './banner';
import { play } from './sound';
import type { Data } from './data';

interface Row { en: string; word: string; right: string; wordNote?: string; rightNote?: string }

export function traps(d: Data) {
	const el = document.querySelector<HTMLElement>('.game');
	if (!el) return;
	const rows: Row[] = JSON.parse(el.dataset.rows ?? '[]'), t = d.traps;
	const flip = el.querySelector<HTMLElement>('.flip')!, front = el.querySelector<HTMLElement>('.front')!, back = el.querySelector<HTMLElement>('.back')!;
	const marks = [...el.querySelectorAll<HTMLElement>('.marks li')], btns = [...front.querySelectorAll<HTMLButtonElement>('.answers button')], go = back.querySelector<HTMLButtonElement>('.go')!;
	const step = front.querySelector('.step')!, term = front.querySelector<HTMLElement>('.term')!;
	const [verdict, term2, label, right, hint] = ['.verdict', '.term', '.label', '.right', '.hint'].map((s) => back.querySelector<HTMLElement>(s)!);
	let i = 0, score = 0;
	const lang = el.dataset.lang ?? 'ru';

	const face = (over: boolean) => {
		flip.classList.toggle('over', over);
		front.inert = over;
		back.inert = !over;
	};
	/** Слово стоит плакатом: каждая часть на своей строке и во всю ширину карточки. */
	const big = () => { if (i < rows.length) fitInto(term, rows[i].en.split(' '), innerWidth < 900 ? 104 : 150); };
	const ask = () => {
		const r = rows[i];
		step.textContent = t.step.replace('{i}', String(i + 1)).replace('{n}', String(rows.length));
		term.setAttribute('aria-label', r.en);
		big();
		// Верный ответ стоит то первым, то вторым.
		const first = [1, 0, 0, 1, 0, 1, 1][i % 7];
		btns.forEach((b, j) => {
			const ok = j === first;
			b.dataset.ok = String(ok);
			b.lang = lang;
			b.replaceChildren(ok ? r.right : r.word);
			const note = ok ? r.rightNote : r.wordNote;
			if (note) { const s = document.createElement('small'); s.lang = 'en'; s.textContent = note; b.append(s); }
		});
		marks.forEach((m, j) => m.classList.toggle('at', j === i));
	};
	const answer = (ok: boolean) => {
		const r = rows[i];
		if (ok) score++;
		marks[i].className = ok ? 'yes' : 'no';
		flip.classList.toggle('bad', !ok);
		el.classList.toggle('flip-bad', !ok);
		verdict.textContent = ok ? t.right : t.wrong;
		term2.textContent = r.en;
		right.removeAttribute('aria-label');
		label.hidden = false;
		label.textContent = t.contract;
		right.style.fontSize = '';
		right.textContent = r.right;
		right.lang = lang;
		hint.textContent = r.rightNote ?? '';
		go.textContent = i === rows.length - 1 ? t.finish : t.next;
		play(ok ? 'right' : 'card');
		face(true);
		go.focus({ preventScroll: true });
	};
	const total = () => {
		const best = score === rows.length;
		flip.classList.remove('bad');
		el.classList.remove('flip-bad');
		verdict.textContent = best ? t.perfect : t.some;
		term2.textContent = '';
		label.hidden = true;
		const sum = t.score.replace('{k}', String(score)).replace('{n}', String(rows.length));
		right.lang = d.lang;
		right.setAttribute('aria-label', sum);
		fitInto(right, [sum], innerWidth < 900 ? 130 : 200);
		hint.textContent = '';
		go.textContent = t.again;
		if (best) play('goal', 0.8); else play('stamp');
	};

	for (const b of btns) b.addEventListener('click', () => answer(b.dataset.ok === 'true'));
	go.addEventListener('click', () => {
		if (i === rows.length) {
			i = 0;
			score = 0;
			marks.forEach((m) => (m.className = ''));
		} else if (++i === rows.length) return total();
		el.classList.remove('flip-bad');
		ask();
		face(false);
		btns[0].focus({ preventScroll: true });
	});
	ask();
	face(false);
	fontReady.then(big, big).then(() => addEventListener('resize', big));
}
