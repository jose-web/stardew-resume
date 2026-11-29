// Iconos de 16×16 de los personajes a partir de TU instalación de Stardew Valley: la cabeza de la
// primera pose (mirando de frente) de Content/Characters/<Nombre>.xnb, como los de upload.farm. También
// los de los hijos (bebé y niño, chico/chica, piel clara/oscura). Van todos juntos en una hoja,
// public/assets/atlas/npc.png (celdas de 18×18: el icono con 1 px transparente alrededor, 10 por
// fila), y src/lib/npc-icons.ts dice dónde está cada uno.
// Uso:
//   node scripts/make-npc-icons.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import { PNG } from 'pngjs';
import sharp from 'sharp';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-npc-icons.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const CHARACTERS = join(gameDir, 'Content', 'Characters');
const OUT = fileURLToPath(new URL('../public/assets/atlas/', import.meta.url));
const TARGET = fileURLToPath(new URL('../src/lib/npc-icons.ts', import.meta.url));
mkdirSync(OUT, { recursive: true });
/** Nombre → icono de 16×16. */
const icons = new Map();
setReaders(Readers);

async function texture(file) {
  const buffer = readFileSync(file);
  const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  return PNG.sync.read(Buffer.from(await content.arrayBuffer()));
}

const opaque = (png, x, y) => png.data[(y * png.width + x) * 4 + 3] > 0;

/** Recorta size×size desde (x, primera fila con píxeles dentro de la pose). */
function icon(png, frameX, frameW, frameH, size = 16, frameY = 0) {
  let top = 0;
  while (top < frameH && ![...Array(frameW).keys()].some(x => opaque(png, frameX + x, frameY + top))) top++;
  top = Math.min(top, Math.max(0, frameH - size));
  const out = new PNG({ width: size, height: size });
  const offset = Math.floor((frameW - size) / 2);
  PNG.bitblt(png, out, frameX + Math.max(0, offset), frameY + top, Math.min(size, frameW), Math.min(size, frameH - top), Math.max(0, -offset), 0);
  return out;
}

// Hojas de personaje (4 poses de 16 px de ancho por fila). Fuera los niños, que van aparte.
const SKIP = /^(Baby|Toddler|ClothesTherapyCharacters|LeahEx)|_/;
for (const file of readdirSync(CHARACTERS)) {
  if (!file.endsWith('.xnb')) continue;
  const name = file.slice(0, -4);
  if (SKIP.test(name)) continue;
  try {
    const png = await texture(join(CHARACTERS, file));
    if (png.width !== 64) continue; // no es una hoja de 4 poses
    // Casi todos miden 16×32; los bajitos (el Enano, Krobus...) 16×24.
    const frameH = png.height % 32 === 0 ? 32 : 24;
    // La hoja de Leo se llama ParrotBoy; en la partida aparece como Leo.
    icons.set(name === 'ParrotBoy' ? 'Leo' : name, icon(png, 0, 16, frameH));
  } catch {
    // No es una textura (o no se puede leer): se salta.
  }
}

// Hijos: bebé (poses de 22×16; las primeras filas son el bebé dormido; se usa la del bebé sentado de frente, en y = 96) y
// niño (16×32), por género y tono de piel.
for (const [source, target, frameW, frameH, frameY = 0] of [
  ['Baby', 'child-baby', 22, 16, 96], ['Baby_dark', 'child-baby-dark', 22, 16, 96],
  ['Toddler', 'child-boy', 16, 32], ['Toddler_dark', 'child-boy-dark', 16, 32],
  ['Toddler_girl', 'child-girl', 16, 32], ['Toddler_girl_dark', 'child-girl-dark', 16, 32],
]) {
  const png = await texture(join(CHARACTERS, source + '.xnb'));
  icons.set(target, icon(png, 0, frameW, frameH, 16, frameY));
}

const COLS = 10, CELL = 18;
const names = [...icons.keys()].sort((a, b) => a.localeCompare(b));
const sheet = new PNG({ width: COLS * CELL, height: Math.ceil(names.length / COLS) * CELL });
const at = {};
names.forEach((name, i) => {
  const x = (i % COLS) * CELL + 1, y = Math.floor(i / COLS) * CELL + 1;
  PNG.bitblt(icons.get(name), sheet, 0, 0, 16, 16, x, y);
  at[name] = [x, y];
});
await sharp(PNG.sync.write(sheet)).png({ compressionLevel: 9, effort: 10 }).toFile(join(OUT, 'npc.png'));
writeFileSync(TARGET, `/**
 * Iconos de 16×16 de los personajes en public/assets/atlas/npc.png: nombre → [x, y]. GENERADO por
 * scripts/make-npc-icons.mjs: no lo edites a mano.
 */
export const NPC_SHEET = { w: ${sheet.width}, h: ${sheet.height} } as const;

export const NPC_ICONS: Readonly<Record<string, readonly [number, number]>> = {
${names.map(n => `  ${JSON.stringify(n)}: ${JSON.stringify(at[n])},`).join('\n')}
};
`);
console.log(`${names.length} iconos en public/assets/atlas/npc.png`);
