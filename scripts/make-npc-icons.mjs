// Iconos de 16×16 de los personajes (public/assets/npc/<Nombre>.png) a partir de TU instalación de
// Stardew Valley: la cabeza de la primera pose (mirando de frente) de Content/Characters/<Nombre>.xnb,
// como los de upload.farm. También los de los hijos (bebé y niño, chico/chica, piel clara/oscura).
// Uso:
//   node scripts/make-npc-icons.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import { PNG } from 'pngjs';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-npc-icons.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const CHARACTERS = join(gameDir, 'Content', 'Characters');
const OUT = fileURLToPath(new URL('../public/assets/npc/', import.meta.url));
mkdirSync(OUT, { recursive: true });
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
  return PNG.sync.write(out);
}

// Hojas de personaje (4 poses de 16 px de ancho por fila). Fuera los niños, que van aparte.
const SKIP = /^(Baby|Toddler|ClothesTherapyCharacters|LeahEx)|_/;
let count = 0;
for (const file of readdirSync(CHARACTERS)) {
  if (!file.endsWith('.xnb')) continue;
  const name = file.slice(0, -4);
  if (SKIP.test(name)) continue;
  try {
    const png = await texture(join(CHARACTERS, file));
    if (png.width !== 64) continue; // no es una hoja de 4 poses
    // Casi todos miden 16×32; los bajitos (el Enano, Krobus...) 16×24.
    const frameH = png.height % 32 === 0 ? 32 : 24;
    const bytes = icon(png, 0, 16, frameH);
    // La hoja de Leo se llama ParrotBoy; en la partida aparece como Leo.
    writeFileSync(join(OUT, (name === 'ParrotBoy' ? 'Leo' : name) + '.png'), bytes);
    count++;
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
  writeFileSync(join(OUT, target + '.png'), icon(png, 0, frameW, frameH, 16, frameY));
  count++;
}
console.log(`${count} iconos en public/assets/npc/`);
