// Genera src/lib/farmer-data.ts y la hoja de mascotas (public/assets/atlas/pets.png, src/lib/pet-sheet.ts)
// a partir del paquete npm `stardew-valley-data` (MIT). Uso:
//   npm pack stardew-valley-data@1.1.1 && tar xzf stardew-valley-data-1.1.1.tgz
//   node scripts/make-farmer-data.mjs ruta/a/package
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { packSheet } from './lib/pack-sheet.mjs';

const pkg = process.argv[2];
if (!pkg) {
  console.error('Uso: node scripts/make-farmer-data.mjs <carpeta del paquete stardew-valley-data>');
  process.exit(1);
}
const root = fileURLToPath(new URL('..', import.meta.url));
const read = name => JSON.parse(readFileSync(join(pkg, 'data', name + '.json'), 'utf8'));
const version = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).version;

// La partida guarda las recetas de cocina conocidas por su nombre de receta, que a veces
// no coincide con el del plato.
const RECIPE_KEYS = {
  'Cheese Cauliflower': 'Cheese Cauli.', 'Cookie': 'Cookies', 'Cranberry Sauce': 'Cran. Sauce',
  "Dish O' The Sea": "Dish o' The Sea", 'Eggplant Parmesan': 'Eggplant Parm.', 'Vegetable Medley': 'Vegetable Stew',
};

const cooking = read('cooking').map(recipe => ({
  id: recipe.id,
  key: RECIPE_KEYS[recipe.name] ?? recipe.name,
  name: recipe.name,
  ingredients: recipe.ingredients.map(i => [i.id, i.name, i.quantity]),
  source: recipe.recipeSources[0] ?? { type: 'default' },
}));

const perfectionFish = readFileSync(join(root, 'src/lib/perfection-data.ts'), 'utf8')
  .match(/PERFECTION_FISH_IDS[^=]*=\s*(\[[^\]]*\])/)[1];
const fishIds = new Set(JSON.parse(perfectionFish));
const fish = Object.fromEntries(read('fish')
  .filter(f => fishIds.has(f.id))
  .map(f => [f.id, { name: f.name, location: f.location ?? '', seasons: f.seasons ?? [], time: f.time ?? '', weather: f.weather ?? '' }]));
const anyFish = read('fish').map(f => f.name);

const books = read('special-items').filter(item => item.type === 'book').map(book => ({ id: book.id, name: book.name }));

const firstPlace = list => (list ?? [])[0] ?? '';
const artifacts = read('artifacts').map(a => ({ id: a.id, name: a.name, where: firstPlace(a.locations) }));
const minerals = read('minerals').filter(m => m.kind === 'mineral').map(m => ({ id: m.id, name: m.name, where: firstPlace(m.locations) }));

const json = value => JSON.stringify(value);
const out = `/**
 * Datos para la página del granjero (Stardew Valley 1.6). GENERADO por scripts/make-farmer-data.mjs: no lo edites a mano.
 * Fuente: paquete npm \`stardew-valley-data\` ${version} — MIT, Copyright (c) 2026 Christopher Pezza.
 */

/** [id del objeto o categoría negativa, nombre, cantidad]. -4 = cualquier pez, -5 = cualquier huevo, -6 = cualquier leche. */
export type Ingredient = readonly [id: string, name: string, quantity: number];

export type RecipeSource =
  | { type: 'default' }
  | { type: 'friendship'; villager: string; hearts: number }
  | { type: 'queen-of-sauce'; season: string; day: number; year: number }
  | { type: 'purchase'; from: string; price: number; currency?: string }
  | { type: 'skill'; skill: string; level: number }
  | { type: 'cutscene'; description: string };

export interface CookingRecipe {
  /** Id del plato (clave de recipesCooked). */
  id: string;
  /** Nombre de la receta en cookingRecipes (casi siempre el del plato). */
  key: string;
  name: string;
  ingredients: readonly Ingredient[];
  source: RecipeSource;
}

export const COOKING_RECIPES: readonly CookingRecipe[] = ${json(cooking)};

export interface FishInfo { name: string; location: string; seasons: readonly string[]; time: string; weather: string; }

/** Peces de la pestaña «Peces» (los de la perfección), por id. */
export const FISH_INFO: Readonly<Record<string, FishInfo>> = ${json(fish)};

/** Nombres de todos los peces, para los ingredientes «cualquier pez». */
export const ANY_FISH_NAMES: readonly string[] = ${json(anyFish)};

/** Libros de poder. Leído si el stat \`Book_<id>\` es > 0. Su icono, por el nombre, en las hojas de iconos. */
export const POWER_BOOKS: readonly { id: string; name: string }[] = ${json(books)};

export interface MuseumPiece { id: string; name: string; where: string; }

export const MUSEUM_ARTIFACTS: readonly MuseumPiece[] = ${json(artifacts)};
export const MUSEUM_MINERALS: readonly MuseumPiece[] = ${json(minerals)};
`;
writeFileSync(join(root, 'src/lib/farmer-data.ts'), out);


// Retratos de las mascotas, en la hoja atlas/pets.png: <Dog|Cat>_<raza 0-4>.
const pets = [];
for (const type of ['Dog', 'Cat']) {
  for (let breed = 1; breed <= 5; breed++) {
    pets.push({ key: `${type}_${breed - 1}`, png: PNG.sync.read(readFileSync(join(pkg, 'images/animals', `${type} ${breed}.png`))) });
  }
}
await packSheet(pets, {
  file: 'pets.png', ts: 'src/lib/pet-sheet.ts', name: 'PET_SHEET', width: 256,
  comment: 'Retratos de las mascotas: <Dog|Cat>_<raza 0-4> (scripts/make-farmer-data.mjs).',
});

console.log(`farmer-data.ts: ${cooking.length} recetas, ${Object.keys(fish).length} peces, ${books.length} libros, ${artifacts.length} artefactos, ${minerals.length} minerales`);
