/** Данные страницы для скриптов: их кладёт Tarjima.astro. */
import type { Copy, Sign, TarjimaLang } from '../../data/tarjima';

export type Lang = TarjimaLang;
export type { Sign };
export interface Data {
	lang: Lang;
	hero: Copy['hero'];
	check: Copy['check'];
	traps: Copy['traps'];
	form: { sign: Sign };
	samples: Record<Lang, string>[];
	how: { live: Copy['how']['live']; reads: Copy['how']['reads'] };
}
export const data: Data = JSON.parse(document.getElementById('tj')!.textContent!);
