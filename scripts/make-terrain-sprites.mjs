// Cultivos y hierba del mapa (public/assets/terrain/), sacados de TU instalación de Stardew Valley:
//   crops.png                TileSheets/crops tal cual: el mapa recorta cada fase con CSS
//   grass.png                hoja con las matas de hierba de TerrainFeatures/grass, colocadas como
//                            las dibuja Grass.draw: columna n-1 = n matas (1-4), de 24×28 en celdas de 26×30;
//                            una fila por cada <fila> de GRASS_ROWS (src/lib/map-sprites.ts), que es el
//                            desplazamiento vertical en la textura: 0, 20, 40, 80 la hierba normal en
//                            primavera, verano, otoño e invierno; 60 cueva, 100 lava, 120 cueva 2;
//                            160-220 la hierba azul por estación.
//   bushes.png               TileSheets/bushes tal cual: bushVisual() (save-game.ts) recorta cada arbusto
// Y la hoja atlas/map-extras.png (+ src/lib/map-extras-sheet.ts) con lo que el juego pinta suelto:
//   clump-<índice>           los tocones, troncos, meteoritos y rocas grandes (ResourceClump: 2×2
//                            casillas de Maps/springobjects a partir de su parentSheetIndex)
//   field-office-<pieza>     los fósiles restaurados de la oficina de campo de la isla y sus dos plantas,
//                            con los recortes de LooseSprites/Cursors2 de IslandFieldOffice.draw
//   giant-<Id>               los cultivos gigantes de Data/GiantCrops (coliflor, melón, calabaza, melón en
//                            polvo, fruta Qi), con su fila de más por arriba como en GiantCrop.draw
//   <pieza suelta>           lo que las ubicaciones pintan encima del mapa (LOOSE): el autobús y su puerta
//                            (BusStop), el desprendimiento, la roca de la vía y la del lago (Mountain), la
//                            roca de la cueva y el puente colgante (IslandNorth), el barco de Willy (IslandSouth
//                            y BoatTunnel), el autobús y el puesto del mercader del desierto y los andenes del loro exprés
//                            y las velas del altar del abuelo (Farm)
// Uso:
//   node scripts/make-terrain-sprites.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import sharp from 'sharp';
import { PNG } from 'pngjs';
import { allReaders } from './lib/game-data-readers.mjs';
import { packSheet } from './lib/pack-sheet.mjs';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-terrain-sprites.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const OUT = fileURLToPath(new URL('../public/assets/terrain/', import.meta.url));
mkdirSync(OUT, { recursive: true });
setReaders(allReaders);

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
writeFileSync(join(OUT, 'bushes.png'), await texture('TileSheets/bushes'));
console.log('Cultivos, hierba y arbustos en public/assets/terrain/');

/** Recorte (x, y, w, h) de una textura de pngjs. */
function crop(src, x, y, w, h) {
  const png = new PNG({ width: w, height: h });
  PNG.bitblt(src, png, x, y, w, h, 0, 0);
  return png;
}

const springobjects = PNG.sync.read(await texture('Maps/springobjects'));
// 600 tocón grande, 602 tronco hueco, 622 meteorito, 672 roca grande, 752-758 rocas de la mina.
const CLUMPS = [600, 602, 622, 672, 752, 754, 756, 758];
const cursors2 = PNG.sync.read(await texture('LooseSprites/Cursors2'));
// IslandFieldOffice.draw: cada pieza aparece cuando su colección está completa.
const FIELD_OFFICE = {
  skeleton: [210, 184, 46, 43], snake: [195, 185, 14, 42], bat: [212, 171, 16, 12], frog: [232, 169, 14, 15],
  'plant-left': [194, 167, 16, 17], 'plant-right': [224, 148, 32, 21],
};
// Lo que pinta el draw() de cada ubicación (recortes de su constructor o de su draw).
const LOOSE = {
  bus: ['LooseSprites/Cursors', 288, 1247, 128, 64],
  'bus-door': ['LooseSprites/Cursors', 288, 1311, 16, 38],
  landslide: ['LooseSprites/Cursors', 646, 1218, 48, 80],
  'railroad-block': ['LooseSprites/Cursors', 640, 2176, 64, 80],
  'ore-boulder': ['LooseSprites/Cursors', 439, 1385, 39, 48],
  'island-boulder': ['LooseSprites/Cursors2', 155, 224, 32, 32],
  // SuspensionBridge.Draw: las cuerdas (0, 0, 96, 32) dos casillas por encima y las seis tablas debajo.
  'suspension-bridge': ['LooseSprites/SuspensionBridge', 0, 0, 96, 48],
  'willys-boat': ['LooseSprites/WillysBoat', 192, 0, 96, 208],
  'willys-boat-front': ['LooseSprites/WillysBoat', 288, 0, 96, 208],
  'willys-boat-anchor': ['LooseSprites/WillysBoat', 192, 208, 32, 16],
  // BoatTunnel.draw (ya arreglado, con willyBoatFixed): el casco y la borda de delante.
  'tunnel-boat': ['LooseSprites/WillysBoat', 4, 0, 156, 118],
  'tunnel-boat-front': ['LooseSprites/WillysBoat', 0, 160, 128, 96],
  // Desert.draw: el autobús (el mismo recorte que en la parada) y su puerta abierta.
  'bus-door-desert': ['LooseSprites/Cursors', 368, 1311, 16, 38],
  // Desert.resetLocalState: el puesto del mercader del desierto (con el camello) y el mercader.
  'desert-trader': ['LooseSprites/temporary_sprites_1', 0, 513, 208, 101],
  'desert-merchant': ['LooseSprites/temporary_sprites_1', 0, 614, 20, 26],
  // ParrotPlatform.Draw: el andén del loro exprés y su parte de delante.
  'parrot-platform': ['LooseSprites/ParrotPlatform', 0, 0, 48, 68],
  'parrot-platform-front': ['LooseSprites/ParrotPlatform', 48, 0, 48, 68],
  // Farm.addGrandpaCandles: las velas del altar del abuelo (su llama azul va aparte, en grandpaFlame()).
  'grandpa-candle': ['LooseSprites/Cursors', 577, 1985, 2, 5],
};
/**
 * La llama azul de las velas del abuelo: el 1.er fotograma de 7 (el recto, Cursors 536, 1945). Su cuerpo
 * mide 5 px (columnas 1-5) y la vela 2, así que no podría quedar centrada: se repite la columna del
 * medio para que mida 6×7 y la vela quede justo debajo, con 2 px de llama a cada lado.
 */
function grandpaFlame(cursors) {
  const png = new PNG({ width: 6, height: 7 });
  [1, 2, 3, 3, 4, 5].forEach((col, x) => PNG.bitblt(cursors, png, 536 + col, 1946, 1, 7, x, 0));
  return png;
}
const looseTextures = new Map();
for (const [path] of Object.values(LOOSE)) {
  if (!looseTextures.has(path)) looseTextures.set(path, path === 'LooseSprites/Cursors2' ? cursors2 : PNG.sync.read(await texture(path)));
}
// Cultivos gigantes: TexturePosition, TileSize.X casillas de ancho y TileSize.Y + 1 de alto.
const giantData = JSON.parse((await texture('Data/GiantCrops')).toString());
const sheets = new Map();
const giants = [];
for (const [id, data] of Object.entries(giantData.content ?? giantData)) {
  const path = data.Texture.replaceAll('\\', '/');
  if (!sheets.has(path)) sheets.set(path, PNG.sync.read(await texture(path)));
  const { X: x, Y: y } = data.TexturePosition, { X: w, Y: h } = data.TileSize;
  giants.push({ key: 'giant-' + id, png: crop(sheets.get(path), x, y, w * 16, (h + 1) * 16) });
}

await packSheet([
  ...giants,
  ...CLUMPS.map(i => ({ key: 'clump-' + i, png: crop(springobjects, (i % 24) * 16, Math.floor(i / 24) * 16, 32, 32) })),
  ...Object.entries(FIELD_OFFICE).map(([key, r]) => ({ key: 'field-office-' + key, png: crop(cursors2, ...r) })),
  ...Object.entries(LOOSE).map(([key, [path, ...r]]) => ({ key, png: crop(looseTextures.get(path), ...r) })),
  { key: 'grandpa-flame', png: grandpaFlame(looseTextures.get('LooseSprites/Cursors')) },
], {
  file: 'map-extras.png', ts: 'src/lib/map-extras-sheet.ts', name: 'MAP_EXTRAS_SHEET', width: 256,
  comment: 'Tocones y rocas grandes (clump-<índice>), cultivos gigantes (giant-<Id>), las piezas de la oficina de campo y lo que las ubicaciones pintan sueltos, como el autobús (scripts/make-terrain-sprites.mjs).',
});
