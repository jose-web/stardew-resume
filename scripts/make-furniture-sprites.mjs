// Hojas de muebles para el mapa (public/assets/furniture/) y la tabla src/lib/furniture-sheets.ts,
// sacadas de TU instalación de Stardew Valley. La partida guarda de cada mueble el recorte que se
// ve (sourceRect, ya girado); aquí se averigua de qué hoja sale: Data/Furniture trae la textura en
// el campo 9 (vacío = TileSheets/furniture). Las hojas «Front» son la parte que tapa al sentarse
// (brazos de sillones, respaldo de bancos) y se pintan encima con el mismo recorte.
// Uso:
//   node scripts/make-furniture-sprites.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import { PNG } from 'pngjs';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-furniture-sprites.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const CONTENT = join(gameDir, 'Content');
const OUT = fileURLToPath(new URL('../public/assets/furniture/', import.meta.url));
const TABLE = fileURLToPath(new URL('../src/lib/furniture-sheets.ts', import.meta.url));
mkdirSync(OUT, { recursive: true });
setReaders(Readers);

async function read(path) {
  const buffer = readFileSync(join(CONTENT, path + '.xnb'));
  const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  return content;
}

const data = JSON.parse(await (await read('Data/Furniture')).text());
const sheetOf = {};
const sheets = new Set(['furniture']);
for (const [id, raw] of Object.entries(data)) {
  const texture = raw.split('/')[9];
  if (!texture) continue;
  const sheet = texture.replace(/^TileSheets[\\/]+/, '');
  sheetOf[id] = sheet;
  sheets.add(sheet);
}

const sizes = {};
const fronts = [];
for (const sheet of sheets) {
  for (const name of [sheet, sheet + 'Front']) {
    if (!existsSync(join(CONTENT, 'TileSheets', name + '.xnb'))) continue;
    const bytes = Buffer.from(await (await read('TileSheets/' + name)).arrayBuffer());
    writeFileSync(join(OUT, name + '.png'), bytes);
    const png = PNG.sync.read(bytes);
    sizes[name] = [png.width, png.height];
    if (name !== sheet) fronts.push(sheet);
  }
}

const json = value => JSON.stringify(value, null, 2).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'");
writeFileSync(TABLE, `/**
 * De qué hoja sale cada mueble. GENERADO por scripts/make-furniture-sprites.mjs: no lo edites a mano.
 */
/** itemId → hoja, para los que no salen de la hoja principal («furniture»). */
export const FURNITURE_SHEET: Readonly<Record<string, string>> = ${json(sheetOf)};

/** Tamaño en píxeles de cada hoja (public/assets/furniture/<hoja>.png). */
export const FURNITURE_SHEET_SIZE: Readonly<Record<string, [number, number]>> = ${JSON.stringify(sizes).replace(/"(\w+)":/g, "'$1':").replace(/,'/g, ", '").replace(/^\{/, '{ ').replace(/\}$/, ' }')};

/** Hojas con su parte delantera (<hoja>Front.png). */
export const FURNITURE_FRONT = new Set(${JSON.stringify(fronts).replace(/"/g, "'")});
`);
console.log(`${sheets.size} hojas de muebles en public/assets/furniture/`);
