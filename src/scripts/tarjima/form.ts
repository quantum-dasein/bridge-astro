/** Заявка уходит в /api/apply, оттуда в Telegram. */
export function form(onSent: () => void) {
	const f = document.querySelector<HTMLFormElement>('#request'), state = document.getElementById('form-note');
	if (!f || !state) return;
	const button = f.querySelector<HTMLButtonElement>('button[type=submit]')!;
	const pair = f.querySelector<HTMLElement>('.pair')!;
	/** Про пустые поля говорим рядом с ними, про отправку — у кнопки. */
	const say = (kind: string, text: string, near: Element = button) => {
		near.after(state);
		state.className = `state ${kind}`;
		state.textContent = text;
	};
	const field = (k: string) => f.elements.namedItem(k) as HTMLInputElement;
	for (const k of ['name', 'contact']) field(k).addEventListener('input', () => { if (field(k).value.trim()) field(k).removeAttribute('aria-invalid'); });
	f.addEventListener('submit', async (event) => {
		event.preventDefault();
		const data = new FormData(f);
		const blank = (k: string) => !String(data.get(k) ?? '').trim();
		for (const k of ['name', 'contact']) field(k).setAttribute('aria-invalid', String(blank(k)));
		const empty = ['name', 'contact'].find(blank);
		if (empty) {
			say('bad', f.dataset.missing ?? '', pair);
			field(empty).focus();
			return;
		}
		// Функция берёт одно значение на поле, а языков бывает несколько.
		data.set('languages', data.getAll('languages').join(', '));
		button.disabled = true;
		say('', f.dataset.sending ?? '');
		try {
			const r = await fetch('/api/apply', { method: 'POST', body: data, headers: { Accept: 'application/json' } });
			if (!r.ok) throw new Error(String(r.status));
			// Анкета сворачивается до благодарности, а на трибуне загорается «Rahmat!».
			f.reset();
			f.classList.add('done');
			say('good', f.dataset.sent ?? '');
			onSent();
		} catch {
			say('bad', (f.dataset.failed ?? '').replace('{email}', f.dataset.email ?? '').replace('{phone}', f.dataset.phone ?? ''));
		}
		button.disabled = false;
	});
}
