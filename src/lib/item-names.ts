import type { Lang } from '../i18n/translate';
import { ITEM_NAMES_ES } from './item-names-es';

/** Nombre a mostrar en el idioma actual; si no hay traducción, el de la partida. */
export function itemDisplayName(name: string, lang: Lang): string {
  return lang === 'es' ? (ITEM_NAMES_ES[name] ?? name) : name;
}

export function hideBrokenImage(event: Event) {
  (event.currentTarget as HTMLImageElement).style.display = 'none';
}
