import type { Lang } from '../i18n/translate';
import { itemDisplayName } from './item-names';

/**
 * Los gustos de regalo mezclan objetos («Amethyst») con categorías en inglés del paquete de datos
 * («All Fish (except Carp & Snail)»). Aquí se traducen las categorías; los objetos, con sus
 * nombres oficiales.
 */
type Gender = 'm' | 'f';

/** Categoría → [nombre en plural, género]. «Toda la» para las que no tienen plural (basura, leche). */
const CATEGORIES_ES: Record<string, [string, Gender] | [string, Gender, 'mass']> = {
  'Artisan Goods': ['productos artesanos', 'm'],
  'Cooking': ['platos cocinados', 'm'],
  'Cooked Dishes': ['platos cocinados', 'm'],
  'Flowers': ['flores', 'f'],
  'Foraged Minerals': ['minerales recolectados', 'm'],
  'Fruit Tree Fruits': ['frutas de árbol frutal', 'f'],
  'Gems': ['gemas', 'f'],
  'Vegetables': ['verduras', 'f'],
  'Books': ['libros', 'm'],
  'Artifacts': ['artefactos', 'm'],
  'Bombs': ['bombas', 'f'],
  'Building Materials': ['materiales de construcción', 'm'],
  'Crafted Floors & Paths': ['suelos y caminos fabricados', 'm'],
  'Fences': ['vallas', 'f'],
  'Fertilizer': ['abonos', 'm'],
  'Fish': ['peces', 'm'],
  'Geode Minerals': ['minerales de geoda', 'm'],
  'Geodes': ['geodas', 'f'],
  'Seeds': ['semillas', 'f'],
  'Sprinklers': ['aspersores', 'm'],
  'Tackle': ['aparejos', 'm'],
  'Trinkets': ['baratijas', 'f'],
  'Bait': ['cebos', 'm'],
  'Fossils': ['fósiles', 'm'],
  'Monster Loot': ['botines de monstruo', 'm'],
  'Trash': ['basura', 'f', 'mass'],
  'Milk': ['leche', 'f', 'mass'],
  'Eggs': ['huevos', 'm'],
  'Fruits': ['frutas', 'f'],
  'Fruit': ['frutas', 'f'],
};

/** Objetos de las excepciones que no son un objeto concreto. */
const EXCEPTIONS_ES: Record<string, string> = {
  'Fruit Tree Fruit': 'fruta de árbol frutal',
};

/** El paquete de datos escribe algunos nombres distinto que la partida. */
const ALIASES: Record<string, string> = {
  'Jack Be Nimble Jack Be Thick': 'Jack Be Nimble, Jack Be Thick',
  'Jewels of the Sea': 'Jewels Of The Sea',
  'Large Goat Milk': 'L. Goat Milk',
};

/** Entradas genéricas que no son un objeto de la partida. */
const OTHERS_ES: Record<string, string> = {
  Fireworks: 'Fuegos artificiales',
};

const itemEs = (name: string) => OTHERS_ES[name] ?? itemDisplayName(ALIASES[name] ?? name, 'es');

const COLORS_ES: Record<string, string> = { green: 'verde', yellow: 'amarilla' };

function joinEs(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

function categoryEs(quantifier: string, category: string, exceptions: string | undefined): string | null {
  const entry = CATEGORIES_ES[category];
  if (!entry) return null;
  const [noun, gender, mass] = entry;
  const most = quantifier === 'Most';
  const all = gender === 'f' ? 'todas las' : 'todos los';
  const head = mass ? `${most ? 'Casi toda' : 'Toda'} la ${noun}` : most ? `Casi ${all} ${noun}` : `${all[0].toUpperCase()}${all.slice(1)} ${noun}`;
  if (!exceptions) return head;
  const list = exceptions.split(/, | & | and /).map(item => EXCEPTIONS_ES[item] ?? itemEs(item).toLowerCase());
  return `${head} (excepto ${joinEs(list)})`;
}

/** Texto a mostrar de una entrada de los gustos de regalo. */
export function giftTasteLabel(text: string, lang: Lang): string {
  if (lang !== 'es') return text;
  const category = /^(All|Most) (.+?)(?: \(except (.+)\))?$/.exec(text);
  if (category) return categoryEs(category[1], category[2], category[3]) ?? text;
  const colored = /^(.+) \((\w+)\)$/.exec(text);
  if (colored && COLORS_ES[colored[2]]) return `${itemEs(colored[1])} (${COLORS_ES[colored[2]]})`;
  return itemEs(text);
}
