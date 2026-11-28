import { getContext, setContext } from 'svelte';
import { createTranslate, type Lang, type Messages, type Translate } from './translate';

export interface I18n {
  lang: Lang;
  t: Translate;
}

const KEY = Symbol('i18n');

/** Lo llama la isla raíz con lo que recibe de Astro; los hijos lo leen con useI18n(). */
export function provideI18n(lang: Lang, messages: Messages): I18n {
  const i18n = { lang, t: createTranslate(messages) };
  setContext(KEY, i18n);
  return i18n;
}

export function useI18n(): I18n {
  return getContext<I18n>(KEY);
}
