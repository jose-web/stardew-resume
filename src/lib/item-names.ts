import type { Lang } from '../i18n/translate';
import { ITEM_NAMES_ES } from './item-names-es';
import { asset } from './paths';

/** Nombre a mostrar en el idioma actual; si no hay traducción, el de la partida. */
export function itemDisplayName(name: string, lang: Lang): string {
  return lang === 'es' ? (ITEM_NAMES_ES[name] ?? name) : name;
}

/** Fichero del sprite en assets/item/. Lo comparte scripts/make-item-sprites.mjs. */
export function itemSpriteFile(name: string): string {
  return name.replaceAll(' ', '_').replace(/[:?"*<>|/\\]/g, '') + '.png';
}

// Los productos artesanos llevan el sabor en el nombre («Melon Jelly», «Pickled Tomato»):
// se pintan con el sprite genérico de su tipo.
const FLAVORED: [RegExp, string][] = [
  [/^Aged .+ Roe$/, 'Aged Roe'], [/.+ Roe$/, 'Roe'], [/.+ Jelly$/, 'Jelly'], [/.+ Juice$/, 'Juice'],
  [/^Pickled /, 'Pickles'], [/.+ Wine$/, 'Wine'], [/.+ Honey$/, 'Honey'], [/^Smoked /, 'Smoked Fish'],
];

/** URL del sprite de un objeto por su nombre interno (inglés). Puede no existir: usa hideBrokenImage. */
export function itemSpriteUrl(name: string): string {
  const generic = FLAVORED.find(([pattern]) => pattern.test(name))?.[1];
  return asset('assets/item/' + itemSpriteFile(generic ?? name));
}

/** onload de un sprite: oculta el texto de reserva (el «?» o el nombre) que va justo antes. */
export function hideSpriteFallback(event: Event) {
  const fallback = (event.currentTarget as HTMLElement).previousElementSibling as HTMLElement | null;
  if (fallback) fallback.style.visibility = 'hidden';
}

export function hideBrokenImage(event: Event) {
  (event.currentTarget as HTMLImageElement).style.display = 'none';
}
