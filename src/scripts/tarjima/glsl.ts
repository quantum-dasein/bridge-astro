/**
 * Шейдеры стадиона. Всё считается сразу в цветах экрана, без перевода в
 * линейное пространство: так краски совпадают с CSS и с роликом.
 */

/** Общая геометрия трибуны: дуга вокруг оси (0, y, uZ0), ряды чуть отходят назад. */
const ARC = /* glsl */ `
uniform float uR, uZ0, uH0, uLean;
vec3 arcPoint(float x, float y, float off){
	float th = x / uR, rad = uR + y * uLean - off;
	return vec3(sin(th) * rad, y + uH0, uZ0 - cos(th) * rad);
}
`;

const HASH = /* glsl */ `
float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
`;

/** Рябь от ударов мячом: до трёх колец сразу. */
const RIPPLE = /* glsl */ `
uniform vec4 uRip[3];
float ripple(vec2 c, out float ring){
	float s = 0.; ring = 0.;
	for (int i = 0; i < 3; i++) {
		float t = uRip[i].z; if (t < 0. || t > 2.4) continue;
		float d = distance(c, uRip[i].xy), w = d - t * 7.5;
		float e = exp(-w * w * 2.2) * exp(-t * 1.5) * uRip[i].w;
		s += e; ring += e;
	}
	return s;
}
`;

export const wallVert = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform vec2 uGrid, uStep, uSize, uOrigin;
uniform float uTime, uT, uSpeed, uDur, uTarget, uCalm, uMex, uPower;
uniform vec4 uPoint;
uniform sampler2D tFrom, tTo;
uniform vec3 uLamp;
varying vec2 vUv;
varying vec3 vCol;
varying float vInk, vGlow, vShade, vGlint, vTarget, vFog;
varying float vEdge;
flat varying vec2 vCell;
uniform vec4 uFocus;
${ARC}
${HASH}
${RIPPLE}
mat3 rx(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 ry(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
void main(){
	float id = float(gl_InstanceID);
	float q = mod(id, uGrid.x), r = floor(id / uGrid.x + .0001);
	vec2 c = vec2((q + .5 - uGrid.x * .5) * uStep.x, (r + .5) * uStep.y);
	float h = h1(id), g = h1(id * 1.7 + 3.);
	vTarget = step(abs(id - uTarget), .5);

	// Волна переворота бежит от кнопки, у каждого зрителя своя заминка.
	vec2 m = vec2(1., 1.25);
	float dl = distance(c * m, uOrigin * m) / uSpeed + h * .16;
	float k = clamp((uT - dl) / uDur, 0., 1.);
	float ke = k * k * (3. - 2. * k);
	ivec2 ij = ivec2(int(q), int(r));
	vec4 a = texelFetch(tFrom, ij, 0), b = texelFetch(tTo, ij, 0);
	vec4 t = ke < .5 ? a : b;
	float ang = (ke < .5 ? ke : ke - 1.) * 3.14159265;
	float up = sin(k * 3.14159265);
	float lift = up * .62;

	// Палец или мышь: телефоны тянутся навстречу.
	vec2 dp = c - uPoint.xy;
	float f = exp(-dot(dp, dp) / (uPoint.w * uPoint.w)) * uPoint.z;
	float ring; float rp = ripple(c, ring);
	// Волна болельщиков раз в несколько секунд.
	float mx = c.x - uMex, mw = exp(-mx * mx * .55);
	lift += f * .42 + rp * .75 + mw * .16;

	float sw = uTime * (.6 + h * .9) + h * 40., still = (1. - vTarget) * uCalm;
	float ax = ang + (sin(sw) * .06 + dp.y * f * .38) * still - rp * .5;
	float ay = (cos(sw * .8 + g * 6.) * .085 - dp.x * f * .38) * still;
	mat3 M = rx(ax) * ry(ay);
	vec3 p = M * vec3(position.xy * uSize, 0.), n = M * vec3(0., 0., 1.);

	float th = c.x / uR;
	vec3 T = vec3(cos(th), 0., sin(th)), N = vec3(-sin(th), 0., cos(th)), U = vec3(0., 1., 0.);
	vec3 w = arcPoint(c.x, c.y + mw * .05, lift) + T * p.x + U * p.y + N * p.z;
	vec3 wn = normalize(T * n.x + U * n.y + N * n.z);

	vec3 V = normalize(cameraPosition - w);
	vec3 L = normalize(uLamp - w), H = normalize(L + V);
	vGlint = pow(max(dot(wn, H), 0.), 700.) * step(.86, g);
	vShade = .5 + .5 * abs(dot(wn, V));
	vUv = uv; vCol = t.rgb; vInk = t.a;
	// Номер экрана считаем целыми числами и передаём без сглаживания: иначе соседние
	// пиксели из-за округления берут текст с разных экранов, и телефон рябит.
	int cell = (gl_InstanceID * 7 + gl_InstanceID / 13) % 8;
	vCell = vec2(float(cell % 4), float(cell / 4));
	vGlow = up * .55 + ring * .6 + f * .16 + mw * .1;
	vCol *= smoothstep(0., .5, uPower * 1.6 - distance(c, uOrigin) * .035 - h * .3);
	vec2 fo = (c - uFocus.xy) / uFocus.zw;
	vEdge = 1.08 - .5 * smoothstep(.55, 1.9, length(fo));
	vFog = smoothstep(.55, 1., abs(th) / 1.05);
	gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`;

export const wallFrag = /* glsl */ `
precision highp float;
uniform vec2 uSize;
uniform vec3 uBack, uHaze, uTargetCol;
uniform sampler2D tScreens;
uniform float uDetail, uFull, uBlank;
varying vec2 vUv;
varying vec3 vCol;
varying float vInk, vGlow, vShade, vGlint, vTarget, vFog, vEdge;
flat varying vec2 vCell;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
	float asp = uSize.y / uSize.x;
	vec2 p = (vUv - .5) * vec2(1., asp);
	float px = max(fwidth(p.x), fwidth(p.y)) * .75;
	float near = uDetail * (1. - smoothstep(.012, .034, px));
	float d = box(p, vec2(.5, .5 * asp), .15);
	float body = 1. - smoothstep(-px, px, d);
	float bez = mix(.035, .042, near);
	float scr = 1. - smoothstep(-px, px, box(p, vec2(.5 - bez, .5 * asp - bez), .115));

	vec3 frame = mix(vec3(.02, .045, .035), vec3(.09, .1, .1), near * smoothstep(-.03, -.008, d));
	vec3 s = vCol * (1. + vInk * .1);
	if (near > .001) {
		// Вблизи видно, что это телефоны с субтитрами слушателей. Экран остаётся
		// цвета своего пикселя, буквы на нём тёмные или светлые, что читается лучше.
		vec2 u = vec2((vUv.x + vCell.x) / 4., (vUv.y + 1. - vCell.y) / 2.);
		vec3 t = texture2D(tScreens, u).rgb;
		float lum = dot(vCol, vec3(.3, .59, .11));
		vec3 ink = lum > .5 ? vec3(.02, .2, .13) : vec3(1., .97, .88);
		vec3 page = vCol * (.92 + .16 * vUv.y);
		page = mix(page, ink, max(t.r, t.g * .62));
		page = mix(page, vec3(.36, .82, .42), t.b);
		s = mix(s, page, near);
	}
	// Глазок камеры и блик стекла.
	float cam = 1. - smoothstep(.018 - px, .018 + px, length(p - vec2(0., .5 * asp - .095)));
	s = mix(s, vec3(.01), cam * near);
	float gl = smoothstep(.02, .0, abs(p.x * .8 + p.y * .5 - .12)) + smoothstep(.09, .0, abs(p.x * .8 + p.y * .5 - .3)) * .6;
	s += gl * near * .06 * (1. - vTarget);
	s = s * vShade + vGlow * (vCol * .5 + .32) + vGlint * .4 * (1. - near);
	// Телефон, в который влетает камера: сначала обычный экран, вблизи текст гаснет.
	if (vTarget * near > 0.) {
		vec3 t = texture2D(tScreens, vec2((vUv.x + vCell.x) / 4., (vUv.y + 1. - vCell.y) / 2.)).rgb * (1. - uBlank);
		vec3 page = mix(mix(uTargetCol, vec3(.02, .2, .13), max(t.r, t.g * .62)), vec3(.2, .66, .3), t.b);
		s = mix(s, mix(page, vec3(.01), cam), vTarget * near);
	}
	if (near > .5 && body < .02) discard;

	vec3 col = mix(mix(uBack, vCol * .42, .7 - .7 * near), frame * (.6 + .4 * vShade) + vCol * .12 * (1. - near), body);
	col = mix(col, s, scr);
	col *= vEdge;
	col = mix(col, uHaze, vFog * .4);
	// Прилетели: экран становится ровно цвета следующего раздела.
	col = mix(col, uTargetCol, vTarget * uFull);
	gl_FragColor = vec4(col, 1.);
}
`;

export const arcVert = /* glsl */ `
precision highp float;
uniform vec4 uRect; // x0, y0, x1, y1 в метрах дуги
uniform float uOff;
varying vec2 vUv;
varying vec2 vArc;
${ARC}
void main(){
	vUv = uv;
	vArc = mix(uRect.xy, uRect.zw, uv);
	gl_Position = projectionMatrix * viewMatrix * vec4(arcPoint(vArc.x, vArc.y, uOff), 1.);
}
`;

export const backFrag = /* glsl */ `
precision highp float;
uniform vec3 uBack, uHaze;
varying vec2 vUv;
varying vec2 vArc;
void main(){
	vec3 c = uBack * (.75 + .4 * vUv.y);
	gl_FragColor = vec4(mix(c, uHaze, smoothstep(.55, 1., abs(vUv.x - .5) * 2.) * .5), 1.);
}
`;

/** Бегущая строка по бортику поля. */
export const ledFrag = /* glsl */ `
precision highp float;
uniform sampler2D tLed;
uniform float uTime, uTile;
varying vec2 vUv;
varying vec2 vArc;
void main(){
	vec2 u = vec2(vArc.x / uTile + uTime * .012, vUv.y);
	vec3 c = texture2D(tLed, u).rgb;
	c *= .9 + .1 * sin(vUv.y * 80.);
	c = mix(c, vec3(1.), smoothstep(.93, 1., vUv.y) * .5);
	gl_FragColor = vec4(c, 1.);
}
`;

/** Рисунок поля: полосы стрижки и белая разметка. Один и тот же для земли и для травинок. */
const TURF = /* glsl */ `
uniform float uQuiet; // левее этой точки стоит текст, разметку там гасим
vec3 turf(vec2 g){
	float s = g.y / 1.7 + .25, e = max(fwidth(s), .012);
	float k = smoothstep(.5 - e, .5 + e, abs(fract(s * .5) - .5) * 2.);
	return mix(vec3(.055, .545, .235), vec3(.125, .69, .31), k);
}
float line(float d, float w){ float a = fwidth(d) * .8; return 1. - smoothstep(w - a, w + a, abs(d)); }
float chalk(vec2 g){
	float r = length(g);
	float ln = max(line(r - 3.05, .045), line(g.y + 9.2, .06));
	return max(ln, line(g.y, .045) * step(3.05, abs(g.x))) * smoothstep(uQuiet - .5, uQuiet + .5, g.x);
}
`;

/** Травинки у ног героев: их считает видеокарта, у каждой свой наклон. */
export const grassVert = /* glsl */ `
precision highp float;
uniform float uTime, uCalm;
uniform vec3 uArea; // ширина, z дальний, z ближний
uniform vec4 uSpot[3];
varying vec3 vPos;
varying float vTip, vDark;
${HASH}
void main(){
	// Ровная россыпь без проплешин: последовательность R2.
	float id = float(gl_InstanceID), k = mod(id, 4096.), j = floor(id / 4096.);
	float a = fract(k * .7548776662 + j * .3127), b = fract(k * .5698402909 + j * .7071), c = h1(mod(id, 977.) + .5), d = h1(mod(id, 1409.) + 31.);
	float z = mix(uArea.z, uArea.y, pow(b, 1.7));
	vec2 g = vec2((a - .5) * uArea.x * mix(1., .72, smoothstep(uArea.y, uArea.z, z)), z);
	float hgt = .018 + .03 * c, t = position.y, r = d * 6.283;
	float wind = (sin(uTime * 1.5 + g.x * 1.3 + g.y * 1.9) * .5 + sin(uTime * 2.7 + id) * .2) * uCalm;
	vec2 lean = vec2(cos(r), sin(r)) * .55 + vec2(.5, .15) * wind;
	vec3 p = vec3(g.x, 0., g.y);
	p.xz += vec2(cos(r + 1.57), sin(r + 1.57)) * position.x * .0068;
	p.xz += lean * t * t * hgt;
	p.y = t * hgt;
	vDark = 1.;
	for (int i = 0; i < 3; i++) if (uSpot[i].z > 0.) { vec2 e = (g - uSpot[i].xy) / uSpot[i].zw; vDark *= 1. - .55 * exp(-dot(e, e) * 1.6); }
	vPos = vec3(g.x, c, g.y); vTip = t;
	gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const grassFrag = /* glsl */ `
precision highp float;
uniform vec3 uDeep;
uniform float uFade;
varying vec3 vPos;
varying float vTip, vDark;
${TURF}
void main(){
	vec3 col = turf(vPos.xz) * (.78 + .52 * vTip) * (.86 + .28 * vPos.y);
	col = mix(col, vec3(.95, 1., .93), chalk(vPos.xz) * vTip * .85) * vDark;
	col = mix(col, uDeep * (.92 + .22 * vTip), uFade * smoothstep(.5, 3.4, vPos.z));
	gl_FragColor = vec4(col, 1.);
}
`;

export const fieldVert = /* glsl */ `
precision highp float;
varying vec3 vPos;
void main(){ vPos = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.); }
`;

export const fieldFrag = /* glsl */ `
precision highp float;
uniform sampler2D tFrom, tTo, tGrass;
uniform vec2 uGrid, uStep, uOrigin;
uniform float uR, uZ0, uH0, uT, uSpeed, uDur, uPower, uFade;
uniform vec4 uSpot[3]; // тени: x, z, радиусы
uniform vec3 uDeep;
varying vec3 vPos;
${TURF}
void main(){
	vec2 g = vPos.xz;
	float dist = length(cameraPosition - vPos);
	// Полосы стрижки, трава, разметка.
	vec3 col = turf(g);
	float n = texture2D(tGrass, g * .55).r, n2 = texture2D(tGrass, g * 2.1 + .3).r;
	col *= .7 + .3 * n + .36 * n2 * (1. - smoothstep(4., 16., dist));
	col = mix(col, vec3(.95, 1., .93) * (.82 + .3 * n2), chalk(g) * .92);

	// Мокрая трава отражает трибуну.
	vec3 I = normalize(vPos - cameraPosition), D = vec3(I.x, -I.y, I.z);
	vec2 o = vPos.xz - vec2(0., uZ0); float A = dot(D.xz, D.xz), B = dot(o, D.xz), C = dot(o, o) - uR * uR;
	float tt = (-B + sqrt(max(B * B - A * C, 0.))) / A;
	vec3 hit = vPos + D * tt;
	float ax = atan(hit.x, uZ0 - hit.z) * uR, ay = hit.y - uH0;
	vec2 cuv = vec2(ax / (uGrid.x * uStep.x) + .5, ay / (uGrid.y * uStep.y));
	cuv.x += (n - .5) * .012; cuv.y += (n2 - .5) * .05;
	float dl = distance(vec2(ax, ay) * vec2(1., 1.25), uOrigin * vec2(1., 1.25)) / uSpeed + .08;
	float k = smoothstep(0., 1., (uT - dl) / uDur);
	vec3 refl = mix(textureLod(tFrom, cuv, 2.6).rgb, textureLod(tTo, cuv, 2.6).rgb, k) * uPower;
	float inside = step(0., ay) * smoothstep(0., .1, cuv.x) * smoothstep(1., .9, cuv.x) * smoothstep(1.05, .8, cuv.y);
	float fr = .05 + .5 * pow(1. - abs(I.y), 4.);
	col += (refl - .18) * fr * inside * .55;

	for (int i = 0; i < 3; i++) {
		if (uSpot[i].z <= 0.) continue;
		vec2 e = (g - uSpot[i].xy) / uSpot[i].zw;
		col *= 1. - .62 * exp(-dot(e, e) * 1.6);
	}
	// К нижнему краю экрана поле темнеет: там стоит текст.
	col = mix(col, uDeep, uFade * smoothstep(.5, 3.4, vPos.z));
	gl_FragColor = vec4(col, 1.);
}
`;

/** Герои за столом: картинка с прозрачностью или видео «цвет сверху, маска снизу». */
export const figVert = /* glsl */ `
precision highp float;
uniform vec2 uSquash;
uniform float uPad;
varying vec2 vUv;
void main(){
	// Поля вокруг картинки: махнув рукой, мальчишка не должен упереться в край.
	vec2 grow = (uv - .5) * uPad;
	vUv = uv + grow;
	vec3 p = position;
	p.xy = (p.xy + grow) * uSquash;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}
`;

export const figFrag = /* glsl */ `
precision highp float;
uniform sampler2D tStill, tVideo;
uniform float uVideo, uAlpha, uGlow;
varying vec2 vUv;
void main(){
	vec4 c = texture2D(tStill, vUv);
	if (uVideo > .001) {
		float y = clamp(vUv.y, .004, .996);
		vec4 v = vec4(texture2D(tVideo, vec2(vUv.x, .5 + y * .5)).rgb, texture2D(tVideo, vec2(vUv.x, y * .5)).r);
		v.a = smoothstep(.06, .94, v.a);
		// Наплыв с картинки на видео: по отдельности цвет и прозрачность, чтобы не было каймы.
		float al = mix(c.a, v.a, uVideo);
		c = vec4(mix(c.rgb * c.a, v.rgb * v.a, uVideo) / max(al, .001), al);
	}
	if (c.a < .01) discard;
	gl_FragColor = vec4(c.rgb + uGlow * .22, c.a * uAlpha);
}
`;

/**
 * Мальчишка — одна картинка, а живёт он в шейдере: качает головой, машет рукой,
 * моргает. Точки заданы в пикселях картинки, начало слева сверху.
 */
export const boyFrag = /* glsl */ `
precision highp float;
uniform sampler2D tStill;
uniform float uAlpha, uTime, uBlink, uCalm, uWave;
uniform vec2 uPic;        // размер картинки
uniform vec4 uEyes;       // левый и правый глаз
uniform vec3 uEye;        // полуширина, полувысота, наклон
uniform vec2 uNeck;
uniform vec4 uArm;        // плечо, радиус начала и конца
uniform vec2 uSplit;      // линия между рукой и наушниками: x при y=0 и наклон
varying vec2 vUv;
vec2 turn(vec2 p, vec2 c, float a){ float s = sin(a), k = cos(a); p -= c; return c + vec2(k * p.x - s * p.y, s * p.x + k * p.y); }
vec4 lid(vec4 c, vec2 p, vec2 e, float tilt){
	vec2 q = turn(p, e, tilt) - e, h = uEye.xy * vec2(1.14, 1.22);
	float r = length(q / h);
	if (r > 1. || uBlink < .01) return c;
	float arch = sqrt(max(1. - pow(q.x / h.x, 2.), 0.));
	float top = -h.y * arch, low = h.y * arch * .55;
	float edge = mix(top, low, uBlink);
	// Веко берёт цвет со щеки под глазом, к складке чуть темнее.
	vec3 skin = texture2D(tStill, vec2(e.x + q.x * .5, uPic.y - (e.y + uEye.y + 9.)) / uPic).rgb;
	vec2 br = (uEyes.xy + uEyes.zw) * .5;
	skin = mix(skin, texture2D(tStill, vec2(br.x, uPic.y - br.y) / uPic).rgb, .6);
	skin *= .92 + .08 * smoothstep(top, low, q.y);
	float in1 = smoothstep(edge + .8, edge - .8, q.y);
	c.rgb = mix(c.rgb, skin, in1 * smoothstep(1., .93, r));
	float lash = smoothstep(2.4, .9, abs(q.y - edge)) * smoothstep(1., .9, abs(q.x) / uEye.x) * smoothstep(0., .3, uBlink);
	c.rgb = mix(c.rgb, vec3(.09, .05, .04), lash);
	return c;
}
void main(){
	vec2 p = vec2(vUv.x, 1. - vUv.y) * uPic;
	float t = uTime * uCalm;
	// Рука: свой поворот вокруг плеча, вес растёт от плеча к ладони.
	float side = smoothstep(3., -3., p.x - (uSplit.x + uSplit.y * p.y));
	float aw = side * smoothstep(uArm.z, uArm.w, distance(p, uArm.xy)) * step(p.y, uArm.y + 6.);
	float a1 = (sin(t * 5.2) * .055 * uWave + sin(t * 1.7) * .018) * aw;
	// Голова: кивок и наклон, вес нарастает от воротника к подбородку.
	float hw = (1. - side) * smoothstep(uNeck.y + 4., uNeck.y - 26., p.y);
	float a2 = (sin(t * 2.6) * .022 + sin(t * 1.1 + 1.) * .014) * hw;
	vec2 s = turn(turn(p, uArm.xy, a1), uNeck, a2);
	s.y += sin(t * 5.2 + .6) * .9 * hw;
	vec4 c = texture2D(tStill, vec2(s.x, uPic.y - s.y) / uPic);
	if (s.x < 0. || s.y < 0. || s.x > uPic.x || s.y > uPic.y) c.a = 0.;
	c = lid(c, s, uEyes.xy, -uEye.z);
	c = lid(c, s, uEyes.zw, -uEye.z);
	if (c.a < .01) discard;
	gl_FragColor = vec4(c.rgb, c.a * uAlpha);
}
`;

export const confVert = /* glsl */ `
precision highp float;
uniform float uTime, uAge, uConf;
attribute vec4 aRand;
attribute vec3 aCol;
varying vec3 vCol;
varying float vA;
void main(){
	float t = max(uAge - aRand.w * .5, 0.);
	vec3 v = vec3((aRand.x - .5) * 13., 5.5 + aRand.y * 5.5, 1.5 + aRand.z * 7.);
	vec3 o = vec3((aRand.y - .5) * 9., 1.6, -11.5);
	float drag = (1. - exp(-t * 1.15)) / 1.15;
	vec3 p = o + v * drag + vec3(sin(t * 2.4 + aRand.x * 9.) * .35, -1.9 * t * t * .42, 0.);
	p.y = max(p.y, .02);
	float a = t * (3. + aRand.z * 7.) + aRand.x * 6.28, b = t * (2. + aRand.y * 6.);
	vec2 s = position.xy * vec2(.075, .13) * (.7 + aRand.z * .8);
	vec3 l = vec3(s.x * cos(b), s.y * cos(a), s.y * sin(a) + s.x * sin(b));
	vCol = aCol * (.72 + .4 * abs(cos(a)));
	vA = step(.001, uAge) * step(p.y, 30.) * (1. - smoothstep(4.2, 5.4, uAge)) * uConf;
	gl_Position = projectionMatrix * viewMatrix * vec4(p + l, 1.);
	if (vA < .01) gl_Position = vec4(2., 2., 2., 1.);
}
`;

export const confFrag = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vA;
void main(){ gl_FragColor = vec4(vCol, vA); }
`;

/** Лучи прожекторов. */
export const beamVert = /* glsl */ `
precision highp float;
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`;
export const beamFrag = /* glsl */ `
precision highp float;
uniform float uPow;
uniform vec3 uCol;
varying vec2 vUv;
void main(){
	float w = mix(.06, .5, 1. - vUv.y), x = abs(vUv.x - .5) / w;
	float a = exp(-x * x * 3.2) * pow(vUv.y, 1.6) * smoothstep(1., .9, vUv.y);
	gl_FragColor = vec4(uCol * a * uPow, 1.);
}
`;

export const ballFrag = /* glsl */ `
precision highp float;
uniform sampler2D tBall;
varying vec2 vUv;
varying vec3 vN, vV;
void main(){
	vec3 c = texture2D(tBall, vUv).rgb, n = normalize(vN);
	float d = .62 + .5 * max(dot(n, normalize(vec3(.3, .9, .5))), 0.);
	float s = pow(max(dot(reflect(-normalize(vV), n), normalize(vec3(.2, .8, .6))), 0.), 24.);
	gl_FragColor = vec4(c * d + s * .3, 1.);
}
`;
export const ballVert = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vN, vV;
void main(){
	vUv = uv; vec4 w = modelMatrix * vec4(position, 1.);
	vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz;
	gl_Position = projectionMatrix * viewMatrix * w;
}
`;
