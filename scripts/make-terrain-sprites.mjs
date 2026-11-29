// Cultivos y hierba del mapa (public/assets/terrain/), sacados de TU instalación de Stardew Valley:
//   crops.png                TileSheets/crops tal cual: el mapa recorta cada fase con CSS
//   grass-<fila>-<n>.png     n matas (1-4) de hierba de TerrainFeatures/grass, colocadas como las
//                            dibuja Grass.draw. <fila> es el desplazamiento vertical en la hoja: 0, 20,
//                            40, 80 la hierba normal en primavera, verano, otoño e invierno; 60 cueva,
//                            100 lava, 120 cueva 2; 160-220 la hierba azul por estación.
// Uso:
//   node scripts/make-terrain-sprites.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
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
const ROWS = [0, 20, 40, 60, 80, 100, 120, 160, 180, 200, 220];
for (const row of ROWS) {
  for (let n = 1; n <= 4; n++) {
    const out = new PNG({ width: 24, height: 28 });
    for (let i = 0; i < n; i++) over(grass, out, WEED[i] * 15, row, 15, 20, TUFTS[i][0], TUFTS[i][1]);
    writeFileSync(join(OUT, `grass-${row}-${n}.png`), PNG.sync.write(out));
  }
}
console.log('Cultivos y hierba en public/assets/terrain/');
