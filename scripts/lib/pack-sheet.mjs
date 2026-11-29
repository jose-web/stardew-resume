// Empaqueta sprites sueltos en una hoja (public/assets/atlas/<fichero>) y genera la tabla TypeScript
// con dónde está cada uno (un SpriteSheet de src/lib/sprite-sheet.ts). Lo usan make-tree-sprites.mjs
// (árboles) y make-farmer-data.mjs (mascotas).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PAD = 1;

/**
 * sprites: [{ key, png }] (png de pngjs). Se colocan por estantes, de más alto a más bajo, con 1 px
 * transparente alrededor para que al escalar no asome el vecino.
 * file: nombre en public/assets/atlas/; ts: ruta del .ts desde la raíz; name: la constante exportada.
 */
export async function packSheet(sprites, { file, ts, name, width, comment }) {
  const list = [...sprites].sort((a, b) => b.png.height - a.png.height || b.png.width - a.png.width || a.key.localeCompare(b.key));
  const sheetW = Math.max(width, ...list.map(s => s.png.width + PAD * 2));
  let x = 0, y = 0, rowH = 0;
  const placed = [];
  for (const sprite of list) {
    const w = sprite.png.width + PAD * 2, h = sprite.png.height + PAD * 2;
    if (x + w > sheetW) { x = 0; y += rowH; rowH = 0; }
    placed.push({ ...sprite, x: x + PAD, y: y + PAD });
    x += w;
    rowH = Math.max(rowH, h);
  }
  const sheet = new PNG({ width: sheetW, height: y + rowH });
  for (const { png, x: px, y: py } of placed) PNG.bitblt(png, sheet, 0, 0, png.width, png.height, px, py);

  mkdirSync(join(ROOT, 'public/assets/atlas'), { recursive: true });
  await sharp(PNG.sync.write(sheet)).png({ compressionLevel: 9, effort: 10 }).toFile(join(ROOT, 'public/assets/atlas', file));
  const entries = placed.sort((a, b) => a.key.localeCompare(b.key))
    .map(p => `    ${JSON.stringify(p.key)}: [${p.x}, ${p.y}, ${p.png.width}, ${p.png.height}],`);
  writeFileSync(join(ROOT, ts), `/**
 * ${comment}
 * GENERADO por scripts/lib/pack-sheet.mjs: no lo edites a mano.
 */
import type { SpriteSheet } from './sprite-sheet';

export const ${name}: SpriteSheet = {
  file: ${JSON.stringify(file)},
  w: ${sheet.width},
  h: ${sheet.height},
  sprites: {
${entries.join('\n')}
  },
};
`);
  console.log(`atlas/${file}: ${placed.length} sprites, ${sheet.width}×${sheet.height}`);
}

/** Los PNG de una carpeta como sprites (la clave es el nombre sin «.png»). */
export function folderSprites(dir) {
  return readdirSync(dir).filter(f => f.endsWith('.png'))
    .map(f => ({ key: f.slice(0, -4), png: PNG.sync.read(readFileSync(join(dir, f))) }));
}
