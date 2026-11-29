// Genera src/lib/item-names-es.ts con el nombre oficial en español de cada objeto, sacado de TU
// instalación de Stardew Valley: los datos dicen qué texto usa cada objeto
// («[LocalizedText Strings\Objects:JojaCola_Name]») y Strings/*.es-ES.xnb lo trae en español.
// Las traducciones que ya hubiera en el fichero y el juego no cubra se conservan. Uso:
//   node scripts/make-item-names.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import { allReaders } from './lib/game-data-readers.mjs';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-item-names.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const CONTENT = join(gameDir, 'Content');
const TARGET = fileURLToPath(new URL('../src/lib/item-names-es.ts', import.meta.url));
setReaders(allReaders);

async function data(path) {
  const buffer = readFileSync(join(CONTENT, path + '.xnb'));
  const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  return JSON.parse(await content.text());
}

const strings = new Map();
async function localized(file) {
  if (!strings.has(file)) strings.set(file, { en: await data(`Strings/${file}`), es: await data(`Strings/${file}.es-ES`) });
  return strings.get(file);
}

/** «[LocalizedText Strings\Objects:JojaCola_Name]» → texto en español. */
async function resolve(token) {
  const match = /^\[LocalizedText Strings[\\/]+(\w+):([^\]\s]+)\]$/.exec(token ?? '');
  if (!match) return null;
  return (await localized(match[1])).es[match[2]] ?? null;
}

const names = new Map();
const add = (name, es) => {
  if (!name || !es || names.has(name)) return;
  // Algunos textos llevan marcadores de plantilla; esos no sirven como nombre.
  if (/[{}]/.test(es)) return;
  names.set(name, es.trim());
};

for (const file of ['Data/Objects', 'Data/BigCraftables', 'Data/Shirts', 'Data/Pants']) {
  // Las rocas y hierbas del suelo (tipo «Litter») van al final: muchas se llaman «Stone» como la
  // piedra de verdad, y si no «Stone» acabaría traducido como «Piedra de diamantes».
  const items = Object.values(await data(file)).sort((a, b) => Number(a.Type === 'Litter') - Number(b.Type === 'Litter'));
  for (const item of items) add(item.Name, await resolve(item.DisplayName));
}

// Muebles: Nombre/tipo/tamaño/caja/rotaciones/precio/sitio/nombre visible/...
for (const raw of Object.values(await data('Data/Furniture'))) {
  const f = raw.split('/');
  add(f[0], await resolve(f[7]));
}

// Sombreros y botas: la versión .es-ES del propio fichero de datos trae el nombre visible traducido.
const hats = await data('Data/hats.es-ES');
for (const raw of Object.values(hats)) { const f = raw.split('/'); add(f[0], f[5]); }
const boots = await data('Data/Boots.es-ES');
for (const raw of Object.values(boots)) { const f = raw.split('/'); add(f[0], f[6]); }

// Armas y herramientas: sus datos no los leemos, pero sus textos se emparejan por la clave:
// el texto en inglés suele ser el nombre interno.
for (const file of ['Weapons', 'Tools']) {
  const { en, es } = await localized(file);
  for (const [key, english] of Object.entries(en)) {
    if (key.endsWith('_Name') && es[key]) add(english, es[key]);
  }
}

// Baratijas y demás objetos de la 1.6 cuyos datos no leemos: sus textos están en 1_6_Strings.
{
  const { en, es } = await localized('1_6_Strings');
  for (const [key, english] of Object.entries(en)) {
    if (key.endsWith('_Name') && es[key] && /^[A-Z][\w' .-]*$/.test(english)) add(english, es[key]);
  }
}

// Traducciones a mano que ya había y el juego no cubre.
const previous = readFileSync(TARGET, 'utf8');
for (const [, name, es] of previous.matchAll(/'((?:[^'\\]|\\.)+)':\s*'((?:[^'\\]|\\.)+)'/g)) {
  add(name.replace(/\\'/g, "'"), es.replace(/\\'/g, "'"));
}

const quote = s => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const entries = [...names.entries()].sort(([a], [b]) => a.localeCompare(b));
writeFileSync(TARGET, `/**
 * Nombres en español de los objetos, por nombre interno (inglés) de la partida. GENERADO por
 * scripts/make-item-names.mjs a partir de los textos oficiales del juego: no lo edites a mano.
 */
export const ITEM_NAMES_ES: Readonly<Record<string, string>> = {
${entries.map(([name, es]) => `  ${quote(name)}: ${quote(es)},`).join('\n')}
};

/** Minúsculas y sin tildes, para comparar «madera» con «Madera» o «arandano» con «Arándano». */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().trim();
}
`);
console.log(`${entries.length} nombres en src/lib/item-names-es.ts`);
