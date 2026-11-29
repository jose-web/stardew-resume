// Piezas de la interfaz del juego para la ventana de los cofres (public/assets/ui/), sacadas de TU
// instalación de Stardew Valley:
//   menu-frame.png   marco de los menús (Maps/MenuTiles) montado como 9-slice de 64 px por pieza (centro vacío)
//   menu-fill.png    el fondo degradado de dentro del marco
//   menu-slot.png    la casilla del inventario (MenuTiles, tile 10)
//   quality-{1,2,4}.png  estrellas de plata, oro e iridio (LooseSprites/Cursors)
//   digits.png       los dígitos diminutos de las cantidades, 0-9 de 5×7 (Cursors)
//   chest-tint.png / chest-tint-overlay.png  el cofre en gris que se tiñe con el color elegido y
//                    sus remaches sin teñir (TileSheets/Craftables 168 y 176)
// Uso:
//   node scripts/make-ui-sprites.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import { PNG } from 'pngjs';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-ui-sprites.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const OUT = fileURLToPath(new URL('../public/assets/ui/', import.meta.url));
mkdirSync(OUT, { recursive: true });
setReaders(Readers);

async function texture(path) {
  const buffer = readFileSync(join(gameDir, 'Content', path + '.xnb'));
  const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  return PNG.sync.read(Buffer.from(await content.arrayBuffer()));
}

function save(name, png) {
  writeFileSync(join(OUT, name), PNG.sync.write(png));
}

function crop(src, x, y, w, h) {
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(src, out, x, y, w, h, 0, 0);
  return out;
}

const menu = await texture('Maps/MenuTiles');
// Game1.drawDialogueBox: esquinas, bordes y fondo del marco, en piezas de 64 px.
const frame = new PNG({ width: 192, height: 192 });
const PIECES = [
  [0, 0, 0, 0], [128, 0, 64, 0], [192, 0, 128, 0],
  [0, 128, 0, 64], [192, 128, 128, 64],
  [0, 192, 0, 128], [128, 192, 64, 128], [192, 192, 128, 128],
];
for (const [sx, sy, dx, dy] of PIECES) PNG.bitblt(menu, frame, sx, sy, 64, 64, dx, dy);
save('menu-frame.png', frame);
// El fondo va aparte: el juego lo estira por debajo de todo el marco.
save('menu-fill.png', crop(menu, 64, 128, 64, 64));
save('menu-slot.png', crop(menu, 128, 128, 64, 64));

const cursors = await texture('LooseSprites/Cursors');
save('quality-1.png', crop(cursors, 338, 400, 8, 8));
save('quality-2.png', crop(cursors, 346, 400, 8, 8));
save('quality-4.png', crop(cursors, 346, 392, 8, 8));
save('digits.png', crop(cursors, 368, 56, 50, 7));

const craftables = await texture('TileSheets/Craftables');
const sprite = index => crop(craftables, (index % 8) * 16, Math.floor(index / 8) * 32, 16, 32);
save('chest-tint.png', sprite(168));
save('chest-tint-overlay.png', sprite(176));

console.log('Piezas de interfaz en public/assets/ui/');
