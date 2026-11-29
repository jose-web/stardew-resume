// Genera la hoja de árboles public/assets/atlas/trees.png (y src/lib/tree-sheet.ts) a partir del
// paquete npm `stardew-valley-data` (MIT): un dibujo por árbol y fase de crecimiento, y para los
// árboles adultos uno por estación (el paquete las trae en una tira de 4; aquí se cortan). Uso:
//   npm pack stardew-valley-data@1.1.1 && tar xzf stardew-valley-data-1.1.1.tgz
//   node scripts/make-tree-sprites.mjs ruta/a/package
// Claves: <árbol>-<fase> (fases 1-4 o 1-2 en las palmeras), <árbol>-<estación> del adulto y
// <frutal>-fruit del frutal con fruta. Las elige treeVisual() en src/lib/save-game.ts.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { packSheet } from './lib/pack-sheet.mjs';

const pkg = process.argv[2];
if (!pkg) {
  console.error('Uso: node scripts/make-tree-sprites.mjs <carpeta del paquete stardew-valley-data>');
  process.exit(1);
}
const src = (tree, file) => join(pkg, 'images/trees', tree, file);

const SEASONS = ['spring', 'summer', 'fall', 'winter'];
const SEASONAL = ['oak', 'maple', 'pine', 'mahogany', 'apple', 'apricot', 'banana', 'cherry', 'mango', 'orange', 'peach', 'pomegranate'];
const FRUIT = ['apple', 'apricot', 'banana', 'cherry', 'mango', 'orange', 'peach', 'pomegranate'];

/** Corta la tira de 4 estaciones por las columnas transparentes que separan los árboles. */
function splitSeasons(file) {
  const png = PNG.sync.read(readFileSync(file));
  const { width, height, data } = png;
  const empty = x => {
    for (let y = 0; y < height; y++) if (data[(y * width + x) * 4 + 3] > 0) return false;
    return true;
  };
  const runs = [];
  let start = -1;
  for (let x = 0; x <= width; x++) {
    const filled = x < width && !empty(x);
    if (filled && start < 0) start = x;
    if (!filled && start >= 0) { runs.push([start, x]); start = -1; }
  }
  // Si los árboles se tocan, reparte la tira en 4 partes iguales.
  const frames = runs.length === 4 ? runs : [0, 1, 2, 3].map(i => [Math.round(i * width / 4), Math.round((i + 1) * width / 4)]);
  // Todas las estaciones al mismo ancho (el árbol centrado), para que no cambie de tamaño en el mapa.
  const frameWidth = Math.max(...frames.map(([from, to]) => to - from));
  return frames.map(([from, to]) => {
    const frame = new PNG({ width: frameWidth, height });
    PNG.bitblt(png, frame, from, 0, to - from, height, Math.floor((frameWidth - (to - from)) / 2), 0);
    return frame;
  });
}

const sprites = [];
const copy = (from, key) => {
  if (existsSync(from)) sprites.push({ key, png: PNG.sync.read(readFileSync(from)) });
};

for (const tree of SEASONAL) {
  for (let stage = 1; stage <= 4; stage++) copy(src(tree, `stage-${stage}.png`), `${tree}-${stage}`);
  splitSeasons(src(tree, 'stage-5.png')).forEach((png, i) => sprites.push({ key: `${tree}-${SEASONS[i]}`, png }));
}
for (const tree of FRUIT) copy(src(tree, 'harvest.png'), `${tree}-fruit`);

// Sin estaciones: la palmera tiene 3 fases y la seta y el místico, 5.
copy(src('palm', 'stage-1.png'), 'palm-1');
copy(src('palm', 'stage-2.png'), 'palm-2');
copy(src('palm', 'stage-3.png'), 'palm');
for (const tree of ['mushroom', 'mystic']) {
  for (let stage = 1; stage <= 4; stage++) copy(src(tree, `stage-${stage}.png`), `${tree}-${stage}`);
  copy(src(tree, 'stage-5.png'), tree);
}

await packSheet(sprites, {
  file: 'trees.png', ts: 'src/lib/tree-sheet.ts', name: 'TREE_SHEET', width: 1024,
  comment: 'Árboles por fase y, los adultos, por estación o con fruta (scripts/make-tree-sprites.mjs).',
});
