import type { Lang } from '../i18n/translate';

/** Base del sitio sin barra final ('' en la raíz, '/stardew-resume' en GitHub Pages). */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** URL de un fichero de public/, p. ej. asset('assets/atlas/items.png'). */
export function asset(path: string): string {
  return `${BASE}/${path.replace(/^\//, '')}`;
}

export type PageId = 'game-info' | 'farmer' | 'social' | 'items' | 'ginger-island' | 'skull-cavern' | 'perfection' | 'map';

/** URL de una página en un idioma; `query` se añade tal cual (sin '?'). */
export function pageUrl(lang: Lang, page: PageId, query?: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) params.set(key, String(value));
  }
  const search = params.toString();
  return `${BASE}/${lang}/${page}/${search ? '?' + search : ''}`;
}
