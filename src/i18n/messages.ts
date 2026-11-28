// Solo para ficheros .astro (se ejecuta al compilar): importa los diccionarios completos.
import es from './es.json';
import en from './en.json';
import { createTranslate, type Lang, type Messages } from './translate';

const dictionaries: Record<Lang, Messages> = { es, en };

export function translator(lang: Lang) {
  return createTranslate(dictionaries[lang]);
}

/**
 * Subconjunto del diccionario para pasárselo a una isla: espacios de nombres enteros ('SOCIAL')
 * o claves sueltas ('SOCIAL.HEARTS_LABEL'). Así cada página solo lleva los textos que usa.
 */
export function pickMessages(lang: Lang, ...paths: string[]): Messages {
  const result: Messages = {};
  for (const path of paths) {
    const parts = path.split('.');
    let source: string | Messages | undefined = dictionaries[lang];
    let target = result;
    parts.forEach((part, i) => {
      source = typeof source === 'object' ? source[part] : undefined;
      if (source === undefined) return;
      if (i === parts.length - 1) target[part] = source;
      else target = (target[part] ??= {}) as Messages;
    });
  }
  return result;
}
