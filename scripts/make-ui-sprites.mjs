// Piezas de la interfaz del juego para la ventana de los cofres (public/assets/ui/), sacadas de TU
// instalación de Stardew Valley:
//   menu-frame.png   marco de los menús (Maps/MenuTiles) montado como 9-slice de 64 px por pieza (centro vacío)
//   menu-fill.png    el fondo degradado de dentro del marco
//   menu-slot.png    la casilla del inventario (MenuTiles, tile 10)
//   quality-{1,2,4}.png  estrellas de plata, oro e iridio (LooseSprites/Cursors)
//   digits.png       los dígitos diminutos de las cantidades, 0-9 de 5×7 (Cursors)
//   coin.png         la moneda de oro del dinero (Cursors)
//   walnut.png       la nuez dorada de 16×16 (springobjects 73)
//   chest-tint.png / chest-tint-overlay.png  el cofre en gris que se tiñe con el color elegido y
//                    sus remaches sin teñir (TileSheets/Craftables 168 y 176)
//   junimo.png       el Junimo del chat (Characters/Junimo, fila 0: los 8 fotogramas andando hacia
//                    abajo, de 16×16), teñido de verde como lo tiñe el juego al dibujarlo
// (ui/schematic-floor.png, la baldosa del suelo de los mapas sin fondo, no sale de aquí: es fija.)
// Y además building/Shipping_Bin.png (con la tapa cerrada).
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
// La moneda de oro del dinero (la del menú y la cartera).
save('coin.png', crop(cursors, 193, 373, 9, 10));
// La nuez dorada a su tamaño (Maps/springobjects, objeto 73), para escalarla a múltiplos exactos.
const objects = await texture('Maps/springobjects');
save('walnut.png', crop(objects, (73 % 24) * 16, Math.floor(73 / 24) * 16, 16, 16));

const craftables = await texture('TileSheets/Craftables');
const sprite = index => crop(craftables, (index % 8) * 16, Math.floor(index / 8) * 32, 16, 32);
save('chest-tint.png', sprite(168));
save('chest-tint-overlay.png', sprite(176));

// Contenedores de envíos con los dibujos del juego (sobrescriben los del paquete de datos):
// el grande es un edificio (Buildings/Shipping Bin, 2 casillas de ancho) y el pequeño un
// objeto grande (Craftables 248).
const ROOT = fileURLToPath(new URL('../public/assets/', import.meta.url));
// La textura es la caja abierta: sus filas 5-19 son la boca vista desde arriba y las 20-31 el
// frente. La tapa cerrada (Cursors 134, 236, 30×15, con el asa) mide justo eso y la tapa: va en (1, 5).
const bin = await texture('Buildings/Shipping Bin');
const lid = crop(cursors, 134, 236, 30, 15);
for (let y = 0; y < lid.height; y++) {
  for (let x = 0; x < lid.width; x++) {
    const s = (y * lid.width + x) * 4;
    if (lid.data[s + 3] === 0 || y + 5 >= bin.height) continue;
    lid.data.copy(bin.data, ((y + 5) * bin.width + x + 1) * 4, s, s + 4);
  }
}
writeFileSync(join(ROOT, 'building', 'Shipping_Bin.png'), PNG.sync.write(bin));

// El Junimo es gris: el juego lo multiplica por su color (aquí el verde de los Junimos de la granja).
const junimo = crop(await texture('Characters/Junimo'), 0, 0, 128, 16);
const GREEN = [110, 210, 90];
for (let i = 0; i < junimo.data.length; i += 4) {
  for (let c = 0; c < 3; c++) junimo.data[i + c] = Math.round((junimo.data[i + c] * GREEN[c]) / 255);
}
save('junimo.png', junimo);

console.log('Piezas de interfaz en public/assets/ui/');
