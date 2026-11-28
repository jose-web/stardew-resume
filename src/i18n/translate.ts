// Solo lógica: no importa los JSON, así que las islas no se llevan los diccionarios
// enteros en su JavaScript. Cada página les pasa solo los espacios de nombres que usan.

export const LANGS = ['es', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'es';
export const LANG_STORAGE_KEY = 'lang';

export type Messages = { [key: string]: string | Messages };
export type Params = Record<string, string | number | undefined | null>;
export type Translate = (key: string, params?: Params) => string;

export function isLang(value: unknown): value is Lang {
  return LANGS.includes(value as Lang);
}

/** Igual que ngx-translate: claves con puntos y `{{param}}`; una clave que falta se devuelve tal cual. */
export function createTranslate(messages: Messages): Translate {
  return (key, params) => {
    let node: string | Messages | undefined = messages;
    for (const part of key.split('.')) {
      node = typeof node === 'object' ? node[part] : undefined;
    }
    if (typeof node !== 'string') return key;
    return node.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => {
      const value = params?.[name];
      return value === undefined || value === null ? match : String(value);
    });
  };
}

/** Para getStaticPaths() de las páginas bajo src/pages/[lang]/. */
export function langStaticPaths() {
  return LANGS.map(lang => ({ params: { lang } }));
}
