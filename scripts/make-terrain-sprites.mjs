// Cultivos y hierba del mapa (public/assets/terrain/), sacados de TU instalación de Stardew Valley:
//   crops.png                TileSheets/crops tal cual: el mapa recorta cada fase con CSS
//   grass.png                hoja con las matas de hierba de TerrainFeatures/grass, colocadas como
//                            las dibuja Grass.draw: columna n-1 = n matas (1-4), de 24×28 en celdas de 26×30;
//                            una fila por cada <fila> de GRASS_ROWS (src/lib/map-sprites.ts), que es el
//                            desplazamiento vertical en la textura: 0, 20, 40, 80 la hierba normal en
//                            primavera, verano, otoño e invierno; 60 cueva, 100 lava, 120 cueva 2;
//                            160-220 la hierba azul por estación.
// Uso:
//   node scripts/make-terrain-sprites.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import sharp from 'sharp';
import { PNG } from 'pngjs';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-terrain-sprites.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const OUT = fileURLToPath(new URL('../public/assets/terrain/', import.meta.url));
mkdirSync(OUT, { recursive: true });
setReaders(Readers);

async function texture(path) {
  const buffer = readFileSync(join(gameDir, 'Content', path + '.xnb'));
  const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  return Buffer.from(await content.arrayBuffer());
}

writeFileSync(join(OUT, 'crops.png'), await texture('TileSheets/crops'));

/** Copia con transparencia (bitblt sobrescribe; aquí las matas se solapan). */
function over(src, dst, sx, sy, w, h, dx, dy) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tx = dx + x, ty = dy + y;
      if (tx < 0 || ty < 0 || tx >= dst.width || ty >= dst.height) continue;
      const s = ((sy + y) * src.width + sx + x) * 4;
      if (src.data[s + 3] === 0) continue;
      const d = (ty * dst.width + tx) * 4;
      src.data.copy(dst.data, d, s, s + 4);
    }
  }
}

// Cada mata mide 15×20. El lienzo (24×28) cubre de x = -4 a 20 y de y = -12 a 16 respecto a la
// casilla, así que se pinta 1,5 casillas de ancho, centrado y apoyado en el borde inferior.
const grass = PNG.sync.read(await texture('TerrainFeatures/grass'));
const TUFTS = [[0, 0], [8, 0], [0, 8], [8, 8]];
const WEED = [0, 1, 2, 1];
// El mismo orden que GRASS_ROWS en src/lib/map-sprites.ts.
const ROWS = [0, 20, 40, 60, 80, 100, 120, 160, 180, 200, 220];
// Cada casilla de 24×28 va en una celda de 26×30, con 1 px transparente alrededor para que al
// escalar no asome la vecina.
const sheet = new PNG({ width: 4 * 26, height: ROWS.length * 30 });
ROWS.forEach((row, r) => {
  for (let n = 1; n <= 4; n++) {
    for (let i = 0; i < n; i++) over(grass, sheet, WEED[i] * 15, row, 15, 20, (n - 1) * 26 + 1 + TUFTS[i][0], r * 30 + 1 + TUFTS[i][1]);
  }
});
await sharp(PNG.sync.write(sheet)).png({ compressionLevel: 9, effort: 10 }).toFile(join(OUT, 'grass.png'));
console.log('Cultivos y hierba en public/assets/terrain/');
