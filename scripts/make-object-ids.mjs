// Genera src/lib/object-ids.ts: id de objeto → nombre interno (inglés), sacado de Data/Objects de
// TU instalación de Stardew Valley. La partida guarda por id lo enviado, pescado y cocinado; con
// esta tabla la perfección puede listar lo que falta con su nombre y su icono. Uso:
//   node scripts/make-object-ids.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import { allReaders } from './lib/game-data-readers.mjs';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-object-ids.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const TARGET = fileURLToPath(new URL('../src/lib/object-ids.ts', import.meta.url));
setReaders(allReaders);

const buffer = readFileSync(join(gameDir, 'Content', 'Data', 'Objects.xnb'));
const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
const objects = JSON.parse(await content.text());

// Los productos genéricos con sabor se llaman solo «Dried»/«Smoked» (el juego compone «{0} seca»):
// aquí llevan su nombre completo, con su icono y su traducción.
const FULL_NAMES = { DriedFruit: 'Dried Fruit', DriedMushrooms: 'Dried Mushrooms', SmokedFish: 'Smoked Fish' };

const entries = Object.entries(objects)
  .map(([id, data]) => [id, FULL_NAMES[id] ?? data.Name])
  .filter(([, name]) => typeof name === 'string' && name && name !== 'Error Item')
  .sort(([a], [b]) => (Number(a) - Number(b)) || a.localeCompare(b));

writeFileSync(TARGET, `/**
 * Id de objeto → nombre interno (inglés). GENERADO por scripts/make-object-ids.mjs a partir de
 * Data/Objects del juego: no lo edites a mano.
 */
export const OBJECT_NAMES: Readonly<Record<string, string>> = {
${entries.map(([id, name]) => `  ${JSON.stringify(id)}: ${JSON.stringify(name)},`).join('\n')}
};
`);
console.log(`${entries.length} objetos en src/lib/object-ids.ts`);
