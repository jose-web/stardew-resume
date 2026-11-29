import type { Lang } from '../i18n/translate';
import { ITEM_NAMES_ES } from './item-names-es';

/** Nombre a mostrar en el idioma actual; si no hay traducción, el de la partida. */
export function itemDisplayName(name: string, lang: Lang): string {
  return lang === 'es' ? (ITEM_NAMES_ES[name] ?? name) : name;
}

/**
 * Clave del icono de un objeto en las hojas de iconos (item-atlas.ts): el nombre con «_» en vez de
 * espacios y sin los caracteres que Windows no admite en un fichero. La comparten los scripts
 * (spriteKey() en scripts/lib/game-icons.mjs).
 */
export function spriteKey(name: string): string {
  return name.replaceAll(' ', '_').replace(/[:?"*<>|/\\]/g, '');
}

// Los productos artesanos llevan el sabor en el nombre («Melon Jelly», «Pickled Tomato»):
// se pintan con el icono genérico de su tipo.
const FLAVORED: [RegExp, string][] = [
  [/^Aged .+ Roe$/, 'Aged Roe'], [/.+ Roe$/, 'Roe'], [/.+ Jelly$/, 'Jelly'], [/.+ Juice$/, 'Juice'],
  [/^Pickled /, 'Pickles'], [/.+ Wine$/, 'Wine'], [/.+ Honey$/, 'Honey'], [/^Smoked /, 'Smoked Fish'],
];

/** Clave del icono de un objeto por su nombre interno, con los productos con sabor en su genérico. */
export function itemIconKey(name: string): string {
  const generic = FLAVORED.find(([pattern]) => pattern.test(name))?.[1];
  return spriteKey(generic ?? name);
}

export function hideBrokenImage(event: Event) {
  (event.currentTarget as HTMLImageElement).style.display = 'none';
}
