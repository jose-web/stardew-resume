import type { Lang } from '../i18n/translate';

/** Número con separadores del idioma (1.020.000 / 1,020,000). */
export function formatNumber(value: number, lang: Lang, maxDigits = 0): string {
  return value.toLocaleString(lang === 'en' ? 'en-US' : 'es-ES', { minimumFractionDigits: 0, maximumFractionDigits: maxDigits });
}
