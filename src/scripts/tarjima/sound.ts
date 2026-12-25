/** Звуки из ролика: один файл, куски по времени. Молчит, пока посетитель сам не включит. */
const CUT = {
	whistle: [0.05, 1.043], btn: [1.213, 0.474], salom: [1.808, 1.439], salom2: [3.367, 0.678], kick: [4.164, 0.068], hit: [4.352, 0.065],
	flip: [4.537, 0.397], right: [5.054, 0.262], wrong: [5.436, 0.466], card: [6.022, 0.194], goal: [6.336, 2.093], pop: [8.548, 0.045], stamp: [8.714, 0.267],
} as const;
export type Cue = keyof typeof CUT;

let ctx: AudioContext | null = null, buf: Promise<AudioBuffer> | null = null, on = false;

export function play(name: Cue, gain = 1) {
	if (!on || !ctx || !buf) return;
	const c = ctx;
	buf.then((b) => {
		const s = c.createBufferSource(), g = c.createGain();
		s.buffer = b;
		g.gain.value = gain;
		s.connect(g).connect(c.destination);
		s.start(0, CUT[name][0], CUT[name][1]);
	}).catch(() => {});
}

export function soundButton() {
	const b = document.querySelector<HTMLButtonElement>('.sound');
	if (!b) return;
	const names = (b.dataset.names ?? '').split('|');
	b.addEventListener('click', async () => {
		on = !on;
		b.setAttribute('aria-pressed', String(on));
		b.setAttribute('aria-label', names[on ? 1 : 0]);
		if (!on) return;
		ctx ??= new AudioContext();
		await ctx.resume();
		buf ??= fetch('/tarjima/s/sound.m4a').then((r) => r.arrayBuffer()).then((a) => ctx!.decodeAudioData(a));
		play('btn');
	});
}
