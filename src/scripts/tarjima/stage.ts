/**
 * Стадион: трибуна из телефонов, поле, герои ролика. Один холст на всю страницу,
 * он закреплён под текстом и виден в тех разделах, где фон прозрачный.
 */
import {
	AdditiveBlending,
	BufferAttribute,
	CanvasTexture,
	ColorManagement,
	DataTexture,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LinearFilter,
	LinearMipmapLinearFilter,
	LinearSRGBColorSpace,
	Mesh,
	PerspectiveCamera,
	PlaneGeometry,
	RepeatWrapping,
	RGBAFormat,
	Scene,
	ShaderMaterial,
	SphereGeometry,
	Texture,
	UnsignedByteType,
	Vector2,
	Vector3,
	Vector4,
	VideoTexture,
	WebGLRenderer,
} from 'three';
import { drawBoard, drawLed, drawScreens, fontsReady, guestBoards, type Board, type Grid } from './board';
import * as glsl from './glsl';

ColorManagement.enabled = false;

const R = 22, Z0 = 7.6, H0 = 1.18, LEAN = 0.12;
const WALL = R - Z0; // от стола до середины трибуны
const EYE = 1.32;
/** Герои в метрах: ширина и высота кадра, высота от пола до макушки. */
const GROUP = { w: 2.312, h: 1.911, foot: -0.011, top: 1.86 };

export interface FigureSet {
	groupA: string;
	groupB: string;
	clipA?: string;
	clipB?: string;
	boy: Record<BoyPose, { src: string; w: number; h: number; foot: number }>;
	ball: string;
}
export type BoyPose = 'show' | 'card' | 'down';

/** Где у картинок мальчишки глаза, шея и плечо, в пикселях. По ним шейдер качает голову и машет рукой. */
const RIG: Record<BoyPose, { pic: [number, number]; eyes: [number, number, number, number]; eye: [number, number, number]; neck: [number, number]; arm: [number, number, number, number]; split: [number, number] }> = {
	show: { pic: [445, 700], eyes: [181, 141.5, 267.5, 151], eye: [21, 17.5, 0.11], neck: [212, 258], arm: [128, 285, 25, 120], split: [72, 0.131] },
	card: { pic: [438, 700], eyes: [176.5, 180, 261.5, 185.5], eye: [20.5, 16, 0.065], neck: [212, 282], arm: [127, 310, 40, 150], split: [97.7, 0.026] },
	down: { pic: [525, 760], eyes: [208, 190, 322.5, 189.5], eye: [29, 22, 0], neck: [265, 325], arm: [0, 0, 9e4, 9e5], split: [-99, 0] },
};

interface Pose {
	x: number; y: number; z: number;
	pitch: number; yaw: number; fov: number;
	sx: number; sy: number;
}

export interface Frame {
	/** Размер окна и занятые текстом поля сверху и снизу, css-пиксели. */
	w: number; h: number; top: number; bottom: number;
	/** Сдвиг героев вбок, доля ширины. Надпись остаётся по центру. */
	shift: number;
	/** Насколько герои крупнее обычного. */
	scale?: number;
	/** Сдвиг всего кадра вместе с надписью, доля ширины: сбоку лежит анкета. */
	side?: number;
	/** Где стоят мальчишка и мяч: вбок от середины стола и к зрителю, метры. null — их нет. */
	boy?: [number, number] | null;
	ball?: [number, number] | null;
	/** Место над головами, которое займёт реплика: надпись встаёт выше него. */
	head?: number;
	/** Слева на поле лежит текст: разметку под ним не рисуем. */
	quiet?: boolean;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ss = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };

export class Stage {
	readonly renderer: WebGLRenderer;
	readonly camera = new PerspectiveCamera(40, 1, 0.05, 70);
	/** Та же камера в начале, без пролёта и параллакса: по ней стоят клавиша и реплики. */
	private rest = new PerspectiveCamera(40, 1, 0.05, 70);
	private scene = new Scene();
	private u: Record<string, { value: any }>;
	private grid: Grid = { cols: 1, rows: 1, px: 0.17, py: 0.3, view: 20, box: 5, mid: 0.4, tall: false };
	private wall!: Mesh;
	private group!: Mesh;
	private boy!: Mesh;
	private ball!: Mesh;
	private grass!: Mesh;
	private beams: Mesh[] = [];
	private conf!: Mesh;
	private frame: Frame = { w: 1, h: 1, top: 0, bottom: 0, shift: 0 };
	private hero: Pose = { x: 0, y: EYE, z: 5.6, pitch: 0, yaw: 0, fov: 40, sx: 0, sy: 0 };
	private board: Board | null = null;
	private queue: { board: Board; from: [number, number] }[] = [];
	private flipping = false;
	private far = 10;
	private boards: [DataTexture | null, DataTexture | null] = [null, null];
	private boyState = { pose: 'show' as BoyPose, next: null as BoyPose | null, hop: 9, blink: 2, wave: 0 };
	private kickState = { t: -1, from: new Vector3(), to: new Vector3(), rest: new Vector3(-0.92, 0.16, 0.75), hit: false, ax: 0, ay: 0 };
	private figTex: Partial<Record<string, Texture>> = {};
	private clips: Partial<Record<'a' | 'b', HTMLVideoElement>> = {};
	private clipTex: Partial<Record<'a' | 'b', VideoTexture>> = {};
	private mood: 'a' | 'b' = 'a';
	private popT = 9;
	/** Где стоят герои по горизонтали, метры. */
	private gx = 0;
	private boyOn = true;
	private ballOn = true;
	private running = false;
	private last = 0;
	private time = 0;
	private dpr = 0;
	/** Чёткость, с которой начали, и сколько травинок ей положено. */
	private top = 0;
	private blades = 0;
	private pace = { sum: 0, n: 0, from: 0, was: 0, miss: 0, done: false };
	private ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, ton: 0, ax: 0, ay: 3 };
	/** Пролёт к телефону: 0 — сцена, 1 — экран телефона во весь экран. */
	progress = 0;
	private prog = 0;
	onFrame: ((t: number) => void) | null = null;
	onHit: (() => void) | null = null;
	readonly calm: boolean;
	private pics: FigureSet;

	constructor(canvas: HTMLCanvasElement, set: FigureSet, calm: boolean) {
		this.calm = calm;
		this.pics = set;
		this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
		this.renderer.outputColorSpace = LinearSRGBColorSpace;
		this.renderer.setClearColor(0x0a5a38, 1);
		const target = -1;
		this.u = {
			uR: { value: R }, uZ0: { value: Z0 }, uH0: { value: H0 }, uLean: { value: LEAN },
			uGrid: { value: new Vector2() }, uStep: { value: new Vector2() }, uSize: { value: new Vector2() },
			uOrigin: { value: new Vector2(0, 0) }, uTime: { value: 0 }, uT: { value: 99 }, uSpeed: { value: 19 }, uDur: { value: 0.62 },
			uTarget: { value: target }, uCalm: { value: calm ? 0 : 1 }, uMex: { value: -99 }, uPower: { value: 0 },
			uPoint: { value: new Vector4(0, 3, 0, 1.15) }, tFrom: { value: null }, tTo: { value: null },
			uLamp: { value: new Vector3(3, 12, 3) }, uRip: { value: [0, 1, 2].map(() => new Vector4(0, 0, -1, 0)) },
			uBack: { value: new Vector3(0.012, 0.16, 0.1) }, uHaze: { value: new Vector3(0.1, 0.5, 0.33) },
			uTargetCol: { value: new Vector3(1, 0.965, 0.878) }, tScreens: { value: null }, uDetail: { value: 0 }, uFull: { value: 0 }, uBlank: { value: 0 }, uQuiet: { value: -99 },
			tLed: { value: null }, uTile: { value: 26 }, tGrass: { value: null }, uFade: { value: 1 },
			uSpot: { value: [new Vector4(0, 0.06, 1.35, 0.42), new Vector4(0.12, 0.88, 0.3, 0.13), new Vector4(-0.92, 0.76, 0.17, 0.1)] }, uArea: { value: new Vector3(9, -0.1, 4.2) },
			uDeep: { value: new Vector3(0.02, 0.27, 0.165) },
			uAge: { value: 0 }, uConf: { value: 1 }, tBall: { value: null }, uFocus: { value: new Vector4(0, 4, 8, 4) },
		};
		this.build();
	}

	private pick(names: string) {
		const o: Record<string, { value: any }> = {};
		for (const n of names.split(' ')) o[n] = this.u[n];
		return o;
	}

	private build() {
		const plane = new PlaneGeometry(1, 1);
		// Трибуна
		const g = new InstancedBufferGeometry();
		g.index = plane.index;
		g.setAttribute('position', plane.getAttribute('position'));
		g.setAttribute('uv', plane.getAttribute('uv'));
		this.wall = new Mesh(g, new ShaderMaterial({
			vertexShader: glsl.wallVert, fragmentShader: glsl.wallFrag, side: 2,
			uniforms: this.pick('uR uZ0 uH0 uLean uGrid uStep uSize uOrigin uTime uT uSpeed uDur uTarget uCalm uMex uPower uPoint tFrom tTo uLamp uRip uBack uHaze uTargetCol tScreens uDetail uFull uBlank uFocus'),
		}));
		// Стена за телефонами и бегущая строка
		const strip = new PlaneGeometry(1, 1, 72, 1);
		const arc = (rect: Vector4, off: number, fragmentShader: string, extra: string) => new Mesh(strip, new ShaderMaterial({
			vertexShader: glsl.arcVert, fragmentShader,
			uniforms: { ...this.pick('uR uZ0 uH0 uLean uTime ' + extra), uRect: { value: rect }, uOff: { value: off } },
		}));
		const back = arc(new Vector4(-34, -H0, 34, 16), -0.35, glsl.backFrag, 'uBack uHaze');
		const led = arc(new Vector4(-32, -H0 + 0.02, 32, -0.12), 0.5, glsl.ledFrag, 'tLed uTile');
		// Поле
		const field = new Mesh(new PlaneGeometry(64, 34), new ShaderMaterial({
			vertexShader: glsl.fieldVert, fragmentShader: glsl.fieldFrag,
			uniforms: this.pick('tFrom tTo tGrass uGrid uStep uOrigin uR uZ0 uH0 uT uSpeed uDur uPower uFade uSpot uDeep uQuiet'),
		}));
		field.rotation.x = -Math.PI / 2;
		field.position.z = -6;
		// Травинки
		const gb = new InstancedBufferGeometry();
		gb.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
		this.grass = new Mesh(gb, new ShaderMaterial({ vertexShader: glsl.grassVert, fragmentShader: glsl.grassFrag, side: 2, uniforms: this.pick('uTime uCalm uArea uSpot uDeep uFade uQuiet') }));
		// Герои
		const gg = new PlaneGeometry(GROUP.w, GROUP.h);
		gg.translate(0, GROUP.h / 2 + GROUP.foot, 0);
		this.group = new Mesh(gg, new ShaderMaterial({
			vertexShader: glsl.figVert, fragmentShader: glsl.figFrag, transparent: true, depthWrite: false,
			uniforms: { tStill: { value: null }, tVideo: { value: null }, uVideo: { value: 0 }, uAlpha: { value: 1 }, uGlow: { value: 0 }, uSquash: { value: new Vector2(1, 1) }, uPad: { value: 0 } },
		}));
		this.group.renderOrder = 10;
		this.boy = new Mesh(new PlaneGeometry(1, 1).translate(0, 0.5, 0), new ShaderMaterial({
			vertexShader: glsl.figVert, fragmentShader: glsl.boyFrag, transparent: true, depthWrite: false,
			uniforms: {
				...this.pick('uTime uCalm'), tStill: { value: null }, uAlpha: { value: 1 }, uSquash: { value: new Vector2(1, 1) }, uPad: { value: 0.12 }, uBlink: { value: 0 }, uWave: { value: 0 },
				uPic: { value: new Vector2(1, 1) }, uEyes: { value: new Vector4() }, uEye: { value: new Vector3() }, uNeck: { value: new Vector2() }, uArm: { value: new Vector4() }, uSplit: { value: new Vector2() },
			},
		}));
		this.boy.renderOrder = 12;
		this.boy.position.set(0.12, 0, 0.85);
		// Мяч
		this.ball = new Mesh(new SphereGeometry(0.16, 40, 28), new ShaderMaterial({
			vertexShader: glsl.ballVert, fragmentShader: glsl.ballFrag, uniforms: this.pick('tBall'),
		}));
		this.ball.position.copy(this.kickState.rest);
		// Конфетти
		const cg = new InstancedBufferGeometry();
		cg.index = plane.index;
		cg.setAttribute('position', plane.getAttribute('position'));
		const N = 420, rnd = new Float32Array(N * 4), col = new Float32Array(N * 3);
		const pal = [[1, 0.82, 0.29], [0.78, 0.08, 0.24], [1, 1, 1], [0.12, 0.31, 0.69], [0.05, 0.7, 0.36]];
		for (let i = 0; i < N; i++) {
			for (let j = 0; j < 4; j++) rnd[i * 4 + j] = Math.random();
			col.set(pal[i % pal.length], i * 3);
		}
		cg.setAttribute('aRand', new InstancedBufferAttribute(rnd, 4));
		cg.setAttribute('aCol', new InstancedBufferAttribute(col, 3));
		cg.instanceCount = N;
		this.conf = new Mesh(cg, new ShaderMaterial({ vertexShader: glsl.confVert, fragmentShader: glsl.confFrag, uniforms: this.pick('uTime uAge uConf'), transparent: true, depthWrite: false, side: 2 }));
		this.conf.renderOrder = 14;
		this.conf.visible = false;
		// Прожекторы
		for (const s of [-1, 1]) {
			const b = new Mesh(new PlaneGeometry(9, 17).translate(0, -8.5, 0), new ShaderMaterial({
				vertexShader: glsl.beamVert, fragmentShader: glsl.beamFrag, blending: AdditiveBlending, transparent: true, depthWrite: false, depthTest: false,
				uniforms: { uPow: { value: 0.2 }, uCol: { value: new Vector3(1, 0.98, 0.86) } },
			}));
			b.position.set(s * 8.5, 12.6, -9);
			b.rotation.z = s * -0.62;
			b.renderOrder = 8;
			this.beams.push(b);
		}
		for (const m of [this.wall, back, led, field, this.grass, this.group, this.boy, this.ball, this.conf, ...this.beams]) {
			m.frustumCulled = false;
			this.scene.add(m);
		}
	}

	/** Собирает шейдеры до первого показа, чтобы страница не дёрнулась. */
	async ready() {
		await this.renderer.compileAsync(this.scene, this.camera);
		this.step(0);
		this.renderer.render(this.scene, this.camera);
	}

	/** Картинки и шрифты: без них сцену показывать нечего. */
	async load(sample: string) {
		await fontsReady(sample);
		this.u.tLed.value = this.canvasTex(drawLed(), true);
		this.u.tGrass.value = this.canvasTex(this.noise(), true);
		const pics: [string, string][] = [['groupA', this.pics.groupA], ['groupB', this.pics.groupB], ['ball', this.pics.ball]];
		for (const p of Object.keys(this.pics.boy) as BoyPose[]) pics.push([p, this.pics.boy[p].src]);
		await Promise.all(pics.map(async ([k, src]) => { this.figTex[k] = await this.picture(src); }));
		this.u.tBall.value = this.figTex.ball;
		(this.group.material as ShaderMaterial).uniforms.tStill.value = this.figTex.groupA;
		this.putBoy('show');
	}

	private async picture(src: string) {
		const im = new Image();
		im.decoding = 'async';
		im.src = src;
		await im.decode();
		const t = new Texture(im);
		t.premultiplyAlpha = false;
		t.generateMipmaps = true;
		t.minFilter = LinearMipmapLinearFilter;
		t.magFilter = LinearFilter;
		t.anisotropy = 4;
		t.needsUpdate = true;
		return t;
	}

	private canvasTex(c: HTMLCanvasElement, repeat = false) {
		const t = new CanvasTexture(c);
		t.generateMipmaps = true;
		t.minFilter = LinearMipmapLinearFilter;
		t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
		if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
		return t;
	}

	private noise() {
		const c = document.createElement('canvas');
		c.width = c.height = 256;
		const x = c.getContext('2d')!;
		x.fillStyle = '#808080';
		x.fillRect(0, 0, 256, 256);
		for (let i = 0; i < 9000; i++) {
			const v = Math.random() * 255 | 0, a = Math.random() * 256, b = Math.random() * 256;
			x.strokeStyle = `rgba(${v},${v},${v},.32)`;
			x.lineWidth = 0.8;
			x.beginPath();
			x.moveTo(a, b);
			x.lineTo(a + (Math.random() - 0.5) * 3, b - 3 - Math.random() * 6);
			x.stroke();
		}
		return c;
	}

	// ─── раскладка ────────────────────────────────────────────────

	/** Считает камеру так, чтобы надпись, герои и текст страницы не мешали друг другу. paint = false, если надпись тут же сменят. */
	layout(f: Frame, paint = true) {
		this.frame = f;
		const { w, h } = f, tall = w / h < 0.9;
		this.top ||= Math.min(window.devicePixelRatio || 1, tall ? 1.75 : 1.6);
		this.dpr ||= this.top;
		this.renderer.setPixelRatio(this.dpr);
		this.renderer.setSize(w, h, false);
		this.camera.aspect = w / h;
		const fov = tall ? 54 : 40;
		const free = Math.max(120, h - f.top - f.bottom);
		const side = f.side ?? 0, big = f.scale ?? 1;
		const gh = Math.min(free * (tall ? 0.6 : 0.565), (w * (tall ? 0.98 : 0.6) * (1 - 2 * Math.abs(side))) / (GROUP.w / GROUP.top)) * big;
		const t2 = 2 * Math.tan((fov * Math.PI) / 360);
		const d = (GROUP.top * h) / (t2 * gh);
		const m = gh / GROUP.top; // пикселей в метре у стола
		const by = f.boy === undefined ? (tall ? [0.12, 0.85] : [1.62, 0.45]) : f.boy;
		const bl = f.ball === undefined ? (tall ? [-0.92, 0.75] : [-1.5, 0.62]) : f.ball;
		// Кто стоит ближе к камере, тот на экране ниже: поле снизу считаем до его ног.
		const near = Math.max(0, by?.[1] ?? 0, bl?.[1] ?? 0), low = f.bottom + (EYE * m * near) / Math.max(0.5, d - near);
		const foot = (h - low) / h;
		const horizon = foot - (EYE * m) / h;
		const D = d + WALL + 0.5, viewH = t2 * D;
		const textTop = f.top, textBot = h - low - gh * (tall ? 0.985 : 0.97) - (f.head ?? 0);
		const textMid = (textTop + textBot) / 2 / h;
		const y = EYE + (horizon - textMid) * viewH;
		this.hero = { x: 0, y: EYE, z: d, pitch: 0, yaw: 0, fov, sx: 2 * side, sy: 1 - 2 * horizon };
		const c = this.rest;
		c.position.set(0, EYE, d);
		c.aspect = w / h;
		c.fov = fov;
		c.updateProjectionMatrix();
		c.projectionMatrix.elements[8] = -this.hero.sx;
		c.projectionMatrix.elements[9] = -this.hero.sy;
		c.updateMatrixWorld();
		// Герои сдвигаются сами, а надпись остаётся по центру.
		this.gx = (f.shift * w) / m;
		const sp = this.u.uSpot.value as Vector4[];
		this.group.position.x = this.gx;
		sp[0].x = this.gx;
		this.boyOn = !!by;
		if (by) {
			this.boy.position.set(this.gx + by[0], 0, by[1]);
			sp[1].set(this.gx + by[0], by[1] + 0.03, 0.3, 0.13);
		} else sp[1].z = 0;
		this.ballOn = !!bl;
		if (bl) this.kickState.rest.set(this.gx + bl[0], 0.16, bl[1]);
		this.kickState.t = -1;
		this.ball.position.copy(this.kickState.rest);
		this.u.uQuiet.value = f.quiet ? this.gx - 1.3 : -99;
		// Сетка телефонов
		const px = tall ? 0.108 : 0.118, py = tall ? 0.19 : 0.207;
		const high = EYE + horizon * viewH - H0 + 1.6;
		const rows = Math.ceil(clamp(high, 8, 15) / py);
		const viewW = viewH * (w / h);
		const cols = Math.ceil(clamp(viewW * (1.55 + 2 * Math.abs(side)) + 5, 20, 64) / px / 2) * 2;
		this.grid = { cols, rows, px, py, view: viewW * (1 - 2 * Math.abs(side)), box: ((textBot - textTop) / h) * viewH, mid: (y - H0) / (rows * py), tall };
		this.u.uGrid.value.set(cols, rows);
		this.u.uStep.value.set(px, py);
		this.u.uSize.value.set(px * 0.9, py * 0.925);
		(this.wall.geometry as InstancedBufferGeometry).instanceCount = cols * rows;
		// Трава нужна только там, где её видно: у стола и ближе.
		this.u.uArea.value.set(tall ? 5.2 : 13, tall ? -0.6 : -2.2, tall ? d - 1.6 : d - 2);
		this.blades = tall ? 16000 : 36000;
		this.mow();
		this.u.uFocus.value.set(0, y - H0, this.grid.view * 0.5, this.grid.box * 0.85);
		// Телефон, в который влетаем: у середины, чуть выше глаз.
		const ty = tall ? 4.6 : 4.4;
		this.u.uTarget.value = Math.round(ty / py) * cols + cols / 2;
		if (paint && this.board) this.paint(this.board, 1, true);
	}

	// ─── надпись ──────────────────────────────────────────────────

	private tex(b: Board) {
		const t = new DataTexture(drawBoard(b, this.grid), this.grid.cols, this.grid.rows, RGBAFormat, UnsignedByteType);
		t.generateMipmaps = true;
		t.minFilter = LinearMipmapLinearFilter;
		t.magFilter = LinearFilter;
		t.needsUpdate = true;
		return t;
	}

	private paint(b: Board, slot: 0 | 1, both = false) {
		const t = this.tex(b);
		for (const s of both ? [0, 1] : [slot]) {
			if (this.boards[s] && this.boards[s] !== this.boards[1 - s]) this.boards[s]!.dispose();
			this.boards[s] = t;
		}
		this.u.tFrom.value = this.boards[0] ?? t;
		this.u.tTo.value = this.boards[1] ?? t;
	}

	/** Перевернуть трибуну. from — откуда бежит волна, метры дуги и высоты. */
	show(b: Board, from: [number, number] = [0, -1]) {
		if (!this.board) {
			this.board = b;
			this.paint(b, 1, true);
			this.u.uOrigin.value.set(...from);
			return;
		}
		if (this.flipping) {
			this.queue = [{ board: b, from }];
			return;
		}
		this.board = b;
		const old = this.boards[1];
		if (this.boards[0] && this.boards[0] !== old) this.boards[0].dispose();
		this.boards[0] = old;
		this.boards[1] = this.tex(b);
		this.u.tFrom.value = old;
		this.u.tTo.value = this.boards[1];
		this.u.uOrigin.value.set(...from);
		// Волна добегает до дальнего края за одно время и на телефоне, и на широком экране.
		this.far = this.grid.view * 0.5 + Math.abs(from[0]);
		this.u.uSpeed.value = clamp(this.far / 0.8, 19, 40);
		this.u.uT.value = this.calm ? 99 : 0;
		this.flipping = !this.calm;
	}

	/** Доски с фразой посетителя под нынешнюю раскладку: одна или несколько подряд. */
	guest(text: string) { return guestBoards(text, this.grid); }

	/** Поставить пролёт сразу, без доезжания: раздел сменился, пока трибуну не видно. */
	jump(p: number) { this.progress = this.prog = p; }

	/** Сменить надпись без волны: пока трибуну никто не видит. */
	set(b: Board) {
		this.queue = [];
		this.flipping = false;
		this.u.uT.value = 99;
		this.board = b;
		this.paint(b, 1, true);
	}

	/** Сколько секунд волна идёт через видимую часть трибуны. */
	get flipTime() {
		return this.far / this.u.uSpeed.value + this.u.uDur.value;
	}

	power(v: number) { this.u.uPower.value = this.powerTo = v; }
	private powerTo = 0;
	lightUp() { this.powerTo = 1.6; if (this.calm) this.u.uPower.value = 1.6; }

	// ─── герои ────────────────────────────────────────────────────

	async clipsOn() {
		for (const k of ['a', 'b'] as const) {
			const src = k === 'a' ? this.pics.clipA : this.pics.clipB;
			if (!src || this.clips[k]) continue;
			const v = document.createElement('video');
			v.muted = true;
			v.loop = true;
			v.playsInline = true;
			v.preload = 'auto';
			v.setAttribute('muted', '');
			v.setAttribute('playsinline', '');
			v.src = src;
			this.clips[k] = v;
		}
		await this.playClip();
	}

	private async playClip() {
		for (const k of ['a', 'b'] as const) {
			const v = this.clips[k];
			if (!v) continue;
			if (k === this.mood && this.running) {
				try { await v.play(); } catch { continue; }
				if (!this.clipTex[k]) {
					const t = new VideoTexture(v);
					t.minFilter = LinearFilter;
					t.generateMipmaps = false;
					this.clipTex[k] = t;
				}
			} else v.pause();
		}
	}

	setMood(m: 'a' | 'b', restart = true) {
		const v = this.clips[m];
		if (restart && v) v.currentTime = 0;
		if (m !== this.mood) this.popT = 0;
		this.mood = m;
		this.playClip();
	}

	private putBoy(p: BoyPose) {
		const s = this.pics.boy[p];
		this.boyState.pose = p;
		this.boy.scale.set(s.w, s.h, 1);
		const m = (this.boy.material as ShaderMaterial).uniforms, r = RIG[p];
		m.tStill.value = this.figTex[p];
		m.uPic.value.set(...r.pic);
		m.uEyes.value.set(...r.eyes);
		m.uEye.value.set(...r.eye);
		m.uNeck.value.set(...r.neck);
		m.uArm.value.set(...r.arm);
		m.uSplit.value.set(...r.split);
	}

	/** Мальчишка подпрыгивает и меняет позу. */
	setBoy(p: BoyPose) {
		if (this.calm) return this.putBoy(p);
		this.boyState.next = p;
		this.boyState.hop = 0;
	}

	confetti() {
		if (this.calm) return;
		this.u.uAge.value = 0.001;
		this.u.uConf.value = 1;
		this.confOut = false;
		this.conf.visible = true;
	}
	private confOut = false;
	/** Новая фраза: старое конфетти гаснет, не долетев. */
	sweep(now = false) {
		this.confOut = true;
		if (now) { this.conf.visible = false; this.u.uAge.value = 0; }
	}

	// ─── касания ──────────────────────────────────────────────────

	/** Куда попал палец: точка трибуны в метрах дуги и высоты. */
	hitWall(cx: number, cy: number): [number, number] | null {
		const v = new Vector3((cx / this.frame.w) * 2 - 1, 1 - (cy / this.frame.h) * 2, 0.5).unproject(this.camera);
		const o = this.camera.position, d = v.sub(o).normalize();
		const rad = R + 4 * LEAN, oz = o.z - Z0;
		const a = d.x * d.x + d.z * d.z, b = o.x * d.x + oz * d.z, c = o.x * o.x + oz * oz - rad * rad;
		const q = b * b - a * c;
		if (q < 0) return null;
		const t = (-b + Math.sqrt(q)) / a, y = o.y + d.y * t - H0;
		if (y < 0 || y > this.grid.rows * this.grid.py) return null;
		return [Math.atan2(o.x + d.x * t, Z0 - (o.z + d.z * t)) * R, y];
	}

	pointer(cx: number, cy: number, on: boolean) {
		this.ptr.tx = (cx / this.frame.w) * 2 - 1;
		this.ptr.ty = (cy / this.frame.h) * 2 - 1;
		const h = on ? this.hitWall(cx, cy) : null;
		this.ptr.ton = h ? 1 : 0;
		if (h) { this.ptr.ax = h[0]; this.ptr.ay = h[1]; }
	}

	private kicked = false;
	/** Указатель стоит на мяче. */
	onBall(cx: number, cy: number) {
		if (!this.ballOn || !this.ball.visible || this.kickState.t >= 0) return false;
		const { x, y, z } = this.ball.position, [bx, by] = this.project(x, y, z), [ex] = this.project(x + 0.2, y, z);
		return Math.hypot(cx - bx, cy - by) < Math.max(24, ex - bx);
	}

	/** Удар по мячу в точку экрана. */
	kick(cx: number, cy: number) {
		const h = this.hitWall(cx, cy);
		if (!h || this.kickState.t >= 0) return false;
		this.kicked = true;
		if (this.calm) { this.ripple(h[0], h[1], 1); return true; }
		const th = h[0] / R, rad = R + h[1] * LEAN - 0.3, k = this.kickState;
		k.from.copy(this.ball.position);
		k.to.set(Math.sin(th) * rad, h[1] + H0, Z0 - Math.cos(th) * rad);
		k.t = 0;
		k.hit = false;
		k.ax = h[0];
		k.ay = h[1];
		return true;
	}

	private ripI = 0;
	ripple(x: number, y: number, s = 1) {
		const v = this.u.uRip.value[this.ripI++ % 3] as Vector4;
		v.set(x, y, 0, s);
	}

	/** Точка сцены на экране, css-пиксели. */
	project(x: number, y: number, z: number, cam = this.camera): [number, number] {
		const v = new Vector3(x, y, z).project(cam);
		return [((v.x + 1) / 2) * this.frame.w, ((1 - v.y) / 2) * this.frame.h];
	}

	/** То же, но для камеры в покое: вбок от середины стола, вверх, к зрителю. */
	spot(dx: number, y: number, z: number) { return this.project(this.gx + dx, y, z, this.rest); }

	// ─── камера ───────────────────────────────────────────────────

	/** Поза по ходу пролёта: кран над столом, потом прямо в экран телефона. */
	private fly(p: number): Pose {
		const h = this.hero;
		if (p <= 0) return h;
		const id = this.u.uTarget.value, { cols, px, py } = this.grid;
		const ax = ((id % cols) + 0.5 - cols / 2) * px, ay = (Math.floor(id / cols) + 0.5) * py;
		const th = ax / R, rad = R + ay * LEAN;
		const tx = Math.sin(th) * rad, tyy = ay + H0, tz = Z0 - Math.cos(th) * rad;
		const w = this.frame.w / this.frame.h, t2 = 2 * Math.tan((h.fov * Math.PI) / 360);
		const end = Math.min((px * 0.9 * 0.86) / (t2 * w), (py * 0.925 * 0.9) / t2) * 0.86;
		const start = h.z - tz;
		// Сначала камера поднимается над героями, потом расстояние тает по экспоненте.
		const up = ss(0.02, 0.42, p), k = ss(0.06, 1, p) * 0.35 + clamp((p - 0.06) / 0.94) * 0.65;
		const dist = start * Math.pow(end / start, k * k * 0.35 + k * 0.65);
		const y = mix(mix(h.y, 4.1, ss(0, 0.26, p)), tyy, up);
		return { x: mix(h.x, tx, up), y, z: tz + dist, pitch: 0, yaw: 0, fov: h.fov, sx: h.sx * (1 - up), sy: h.sy * (1 - up) };
	}

	// ─── кадр ─────────────────────────────────────────────────────

	start() {
		if (this.running) return;
		this.running = true;
		this.last = 0;
		this.renderer.setAnimationLoop((t) => this.tick(t));
		this.playClip();
	}

	stop() {
		if (!this.running) return;
		this.running = false;
		this.renderer.setAnimationLoop(null);
		for (const v of Object.values(this.clips)) v?.pause();
	}

	private tick(now: number) {
		const raw = this.last ? (now - this.last) / 1000 : 0.016;
		this.last = now;
		this.adapt(raw);
		this.step(Math.min(raw, 0.05));
		this.renderer.render(this.scene, this.camera);
		this.onFrame?.(this.time);
	}

	/**
	 * Если телефон не успевает, снижаем чёткость, а не плавность. Два шага подряд не помогли —
	 * значит, дело не в пикселях (айфон в режиме экономии сам держит 30 кадров): чёткость возвращаем.
	 */
	private adapt(dt: number) {
		const a = this.pace;
		if (a.done || dt > 0.2 || this.time < 2.5) return;
		a.sum += dt;
		if (++a.n < 40) return;
		const mean = a.sum / a.n;
		a.sum = a.n = 0;
		if (a.from && mean > a.was * 0.9) {
			if (a.miss++) { a.done = true; return this.sharp(a.from); }
		} else a.from = a.miss = 0;
		if (mean < 0.0225 || this.dpr <= 0.85) return;
		if (!a.from) { a.from = this.dpr; a.was = mean; }
		this.sharp(Math.max(0.85, this.dpr * 0.82));
	}

	private sharp(dpr: number) {
		this.dpr = dpr;
		this.renderer.setPixelRatio(dpr);
		this.renderer.setSize(this.frame.w, this.frame.h, false);
		this.mow();
	}

	private mow() { (this.grass.geometry as InstancedBufferGeometry).instanceCount = Math.round(this.blades * Math.min(1, this.dpr / this.top)); }

	/** Продвинуть сцену на dt секунд. Отдельно от показа, чтобы снимать кадры. */
	step(dt: number) {
		const u = this.u, e = (r: number) => 1 - Math.exp(-dt * r);
		this.time += dt;
		u.uTime.value = this.time;
		// Свет и волна
		if (u.uPower.value < this.powerTo) u.uPower.value = Math.min(this.powerTo, u.uPower.value + dt * 1.1);
		if (u.uT.value < 90) {
			u.uT.value += dt;
			if (u.uT.value > this.flipTime + 0.25) {
				this.flipping = false;
				if (u.uT.value > this.flipTime + 1.2) u.uT.value = 99;
				const n = this.queue.shift();
				if (n) this.show(n.board, n.from);
			}
		}
		// Болельщицкая волна
		const cyc = 11, mt = this.time % cyc;
		u.uMex.value = this.calm ? -99 : -28 + mt * 15;
		for (const r of u.uRip.value as Vector4[]) if (r.z >= 0) { r.z += dt; if (r.z > 2.5) r.z = -1; }
		// Указатель
		const p = this.ptr;
		p.x += (p.tx - p.x) * e(4);
		p.y += (p.ty - p.y) * e(4);
		p.on += (p.ton - p.on) * e(6);
		const up = u.uPoint.value as Vector4;
		up.x += (p.ax - up.x) * e(12);
		up.y += (p.ay - up.y) * e(12);
		up.z = p.on;
		// Конфетти
		if (this.conf.visible) {
			u.uAge.value += dt;
			if (this.confOut) u.uConf.value = Math.max(0, u.uConf.value - dt * 3.5);
			if (u.uAge.value > 5.5 || u.uConf.value <= 0) { this.conf.visible = false; u.uAge.value = 0; }
		}
		this.stepGroup(dt);
		this.stepBoy(dt);
		this.stepBall(dt);
		this.stepCamera(dt, e);
	}

	private stepGroup(dt: number) {
		const m = (this.group.material as ShaderMaterial).uniforms;
		this.popT += dt;
		const k = clamp(this.popT / 0.42);
		const s = k < 1 && !this.calm ? 1 + Math.sin(k * Math.PI) * 0.045 : 1;
		m.uSquash.value.set(2 - s, s);
		m.uGlow.value = Math.max(0, 1 - this.popT / 0.3);
		const t = this.clipTex[this.mood], v = this.clips[this.mood];
		const live = !!t && !!v && v.readyState >= 2 && !v.paused;
		// Первый кадр видео совпадает с картинкой, поэтому подмена идёт по времени самого видео:
		// пока оно не тронулось, стоит картинка. На медленном телефоне герои не двоятся.
		if (!live || m.tVideo.value !== t) m.uVideo.value = 0;
		if (live) { m.tVideo.value = t; m.uVideo.value = Math.max(m.uVideo.value, clamp((v.currentTime - 0.02) / 0.16)); }
		m.tStill.value = this.mood === 'a' ? this.figTex.groupA : this.figTex.groupB;
	}

	private stepBoy(dt: number) {
		const b = this.boyState, m = (this.boy.material as ShaderMaterial).uniforms;
		b.hop += dt;
		let sy = this.calm ? 1 : 1 + Math.sin(this.time * 2.3) * 0.008, sx = 2 - sy, y = 0, turn = 1;
		const T = 0.62;
		if (b.hop < T + 0.3) {
			const k = b.hop / T;
			if (k < 0.2) { sy *= 1 - 0.14 * Math.sin((k / 0.2) * Math.PI * 0.5); }
			else if (k < 1) {
				const a = (k - 0.2) / 0.8;
				y = 4 * a * (1 - a) * 0.36;
				sy *= 1 + 0.09 * Math.cos(a * Math.PI) * (a < 0.5 ? 1 : -1) * (a < 0.5 ? 1 : 0.6);
				turn = Math.abs(Math.cos(a * Math.PI));
				if (a > 0.5 && b.next) { this.putBoy(b.next); b.next = null; }
			} else { const a = (b.hop - T) / 0.3; sy *= 1 - 0.1 * Math.exp(-a * 4) * Math.cos(a * 9); }
			sx = 2 - sy;
		}
		// Моргает раз в несколько секунд, иногда дважды; машет рукой сразу после прыжка и время от времени.
		b.blink -= dt;
		if (b.blink < -0.17) b.blink = Math.random() < 0.2 ? 0.12 : 1.8 + Math.random() * 3.4;
		m.uBlink.value = this.calm || b.blink > 0 ? 0 : Math.sin(clamp(-b.blink / 0.17) * Math.PI);
		b.wave = b.hop < 2.4 || this.time % 9 < 1.6 ? Math.min(1, b.wave + dt * 4) : Math.max(0, b.wave - dt * 3);
		m.uWave.value = b.wave;
		m.uSquash.value.set(Math.max(0.04, sx * turn), sy);
		this.boy.position.y = y + this.pics.boy[b.pose].foot;
	}

	private stepBall(dt: number) {
		const k = this.kickState, b = this.ball;
		const sp = (this.u.uSpot.value as Vector4[])[2], air = Math.max(0, b.position.y - 0.16);
		sp.set(b.position.x, b.position.z + 0.01, air < 3 && this.ballOn ? 0.17 + air * 0.1 : 0, 0.1 + air * 0.05);
		if (k.t < 0) {
			// Пока по мячу не ударили, он иногда подскакивает: его можно пнуть.
			const c = this.time % 5.2, j = c < 0.56 ? c / 0.56 : c < 0.9 ? (c - 0.56) / 0.34 : 0;
			b.position.y = k.rest.y + (this.kicked || this.calm ? 0 : 4 * j * (1 - j) * (c < 0.56 ? 0.3 : 0.09));
			b.rotation.y += dt * 0.25;
			return;
		}
		k.t += dt;
		const go = 0.62;
		if (k.t < go) {
			const a = k.t / go, q = 1 - Math.pow(1 - a, 1.5);
			b.position.lerpVectors(k.from, k.to, q);
			b.position.y += Math.sin(a * Math.PI) * 1.1;
			b.rotation.x -= dt * 22;
		} else {
			if (!k.hit) { k.hit = true; this.ripple(k.ax, k.ay, 1.15); this.onHit?.(); }
			// Отскок обратно на своё место тремя прыжками.
			const a = clamp((k.t - go) / 1.7);
			b.position.lerpVectors(k.to, k.rest, 1 - Math.pow(1 - a, 1.35));
			const j = a < 0.55 ? a / 0.55 : a < 0.82 ? (a - 0.55) / 0.27 : (a - 0.82) / 0.18;
			const top = a < 0.55 ? 0 : a < 0.82 ? 0.7 : 0.22;
			const fall = a < 0.55 ? mix(k.to.y, k.rest.y, j * j) : k.rest.y;
			b.position.y = fall + 4 * j * (1 - j) * top;
			b.rotation.x += dt * 9 * (1 - a);
			if (a >= 1) { k.t = -1; b.position.copy(k.rest); }
		}
	}

	private stepCamera(dt: number, e: (r: number) => number) {
		this.prog += (this.progress - this.prog) * (this.calm ? 1 : e(9));
		if (Math.abs(this.progress - this.prog) < 0.0004) this.prog = this.progress;
		const p = this.fly(this.prog);
		// Параллакс: камера чуть едет за указателем и сама дышит.
		const c = this.camera, near = clamp((p.z + WALL) / 6), amp = this.calm ? 0 : near;
		const dx = (this.ptr.x * 0.34 + Math.sin(this.time * 0.31) * 0.05) * amp, dy = (-this.ptr.y * 0.13 + Math.sin(this.time * 0.43) * 0.02) * amp;
		c.position.set(p.x + dx, Math.max(0.5, p.y + dy), p.z);
		c.rotation.set(p.pitch, p.yaw + (dx / 9) * near, 0);
		c.near = p.z + WALL < 3 ? 0.012 : 0.1;
		c.fov = p.fov;
		c.updateProjectionMatrix();
		c.projectionMatrix.elements[8] = -p.sx;
		c.projectionMatrix.elements[9] = -p.sy;
		c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
		c.updateMatrixWorld();
		// Герои уходят из кадра, когда камера летит над ними.
		const f = this.prog;
		const vis = 1 - ss(0.1, 0.24, f);
		for (const m of [this.group, this.boy]) {
			(m.material as ShaderMaterial).uniforms.uAlpha.value = vis;
			m.visible = vis > 0.01 && (m === this.group || this.boyOn);
		}
		this.ball.visible = f < 0.24 && this.ballOn;
		for (const b of this.beams) (b.material as ShaderMaterial).uniforms.uPow.value = 0.2 * (1 - ss(0.05, 0.3, f));
		this.u.uDetail.value = ss(0.3, 0.5, f);
		this.u.uFull.value = ss(0.93, 0.985, f);
		this.u.uBlank.value = ss(0.74, 0.9, f);
		if (f > 0.2) this.warm();
	}

	/** Экраны телефонов для пролёта: готовим заранее, чтобы он не споткнулся на полпути. */
	warm() {
		if (this.u.tScreens.value) return;
		const t = this.canvasTex(drawScreens());
		this.renderer.initTexture(t);
		this.u.tScreens.value = t;
	}

	/** Кадр сцены заданного размера, для картинки «поделиться». */
	snapshot(f: Frame, text = '', at: [number, number] = [0, 0]) {
		const { w, h } = f, was = this.board, keep = { ...this.frame }, dpr = this.dpr, prog = this.prog, power = this.u.uPower.value;
		this.dpr = 1;
		this.progress = this.prog = 0;
		this.layoutAt(f);
		if (text) this.set(this.guest(text)[0]);
		this.u.uT.value = 99;
		this.u.uPower.value = 1.6;
		this.step(0.0001);
		this.renderer.render(this.scene, this.camera);
		const c = document.createElement('canvas');
		c.width = w;
		c.height = h;
		c.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0, w, h);
		const [x, y] = this.spot(at[0], at[1], 0);
		this.dpr = dpr;
		this.u.uPower.value = power;
		this.progress = this.prog = prog;
		this.layoutAt(keep);
		if (was) this.set(was);
		this.step(0);
		this.renderer.render(this.scene, this.camera);
		return { canvas: c, x, y };
	}

	private layoutAt(f: Frame) {
		const d = this.dpr;
		this.layout(f);
		this.dpr = d;
		this.renderer.setPixelRatio(d);
		this.renderer.setSize(f.w, f.h, false);
	}

	get info() { return { calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles, dpr: this.dpr, grid: this.grid, hero: this.hero }; }
}

