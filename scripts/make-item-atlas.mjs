// Hojas de iconos (sprite sheets): todos los iconos de inventario del juego juntos en pocas imágenes,
// para que una lista con cien objetos haga una petición en vez de cien. Recorta cada icono de TU
// instalación de Stardew Valley (lib/game-icons.mjs) a su tamaño original (16×16, 16×32, 20×20...),
// los empaqueta por filas con 1 px transparente alrededor (para que al escalar no asome el vecino) y
// genera src/lib/item-atlas.ts con dónde está cada uno. Escribe:
//   public/assets/atlas/items.png      objetos, máquinas, botas, sombreros, camisas y pantalones
//   public/assets/atlas/furniture.png  muebles (más grandes; solo se descarga si se ve alguno)
//   public/assets/atlas/extra.png      lo que el juego no guarda como icono de inventario (herramientas,
//                                      armas, recetas, menas...): sale de los sprites del paquete
//                                      stardew-valley-data, en la carpeta opcional <extras>
// Uso:
//   node scripts/make-item-sprites.mjs <paquete> <extras>   (opcional, para extra.png)
//   node scripts/make-item-atlas.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley" [<extras>]
// Sin <extras>, extra.png se rehace con lo que ya tiene (sus recortes salen de item-atlas.ts).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import sharp from 'sharp';
import { gameIcons, spriteKey } from './lib/game-icons.mjs';

const [gameDir, extrasDir] = process.argv.slice(2);
if (!gameDir) {
  console.error('Uso: node scripts/make-item-atlas.mjs <carpeta de Stardew Valley> [<carpeta de sprites extra>]');
  process.exit(1);
}
const OUT = fileURLToPath(new URL('../public/assets/atlas/', import.meta.url));
const TARGET = fileURLToPath(new URL('../src/lib/item-atlas.ts', import.meta.url));
mkdirSync(OUT, { recursive: true });

const SHEETS = [
  { group: 'items', file: 'items.png', width: 512 },
  { group: 'furniture', file: 'furniture.png', width: 1024 },
  { group: 'extra', file: 'extra.png', width: 512 },
];
const PAD = 1;
/** Los sprites del paquete más grandes que esto no son iconos (formularios, fondos...). */
const MAX_EXTRA = 160;

const icons = await gameIcons(gameDir);
const gameKeys = new Set(icons.map(i => spriteKey(i.name)));

/** Los del paquete vienen casi todos ampliados ×3: si cada bloque de 3×3 es de un color, se reducen. */
function shrink(png) {
  if (png.width % 3 || png.height % 3) return png;
  const { width: w, data } = png;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < w; x++) {
      const a = (y * w + x) * 4, b = ((y - (y % 3)) * w + (x - (x % 3))) * 4;
      if (data.readUInt32LE(a) !== data.readUInt32LE(b)) return png;
    }
  }
  const out = new PNG({ width: w / 3, height: png.height / 3 });
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) data.copy(out.data, (y * out.width + x) * 4, (y * 3 * w + x * 3) * 4, (y * 3 * w + x * 3) * 4 + 4);
  }
  return out;
}

// Los extra: de la carpeta indicada o, si no hay, los que ya están en extra.png.
if (extrasDir) {
  for (const file of readdirSync(extrasDir).filter(f => f.endsWith('.png')).sort()) {
    const key = file.slice(0, -4);
    if (gameKeys.has(key)) continue;
    const png = shrink(PNG.sync.read(readFileSync(join(extrasDir, file))));
    if (png.width > MAX_EXTRA || png.height > MAX_EXTRA) continue;
    icons.push({ name: key, group: 'extra', png });
  }
} else if (existsSync(join(OUT, 'extra.png')) && existsSync(TARGET)) {
  const previous = readFileSync(TARGET, 'utf8');
  const sheetIndex = JSON.parse(previous.match(/ATLAS_SHEETS[^=]*= (\[.*\]);/)[1]).findIndex(s => s.file === 'extra.png');
  const sheet = PNG.sync.read(readFileSync(join(OUT, 'extra.png')));
  for (const [, key, coords] of previous.matchAll(/^ {2}("(?:[^"\\]|\\.)*"): (\[[^\]]*\]),$/gm)) {
    const [s, x, y, w, h] = JSON.parse(coords);
    if (s !== sheetIndex || gameKeys.has(JSON.parse(key))) continue;
    const png = new PNG({ width: w, height: h });
    PNG.bitblt(sheet, png, x, y, w, h, 0, 0);
    icons.push({ name: JSON.parse(key), group: 'extra', png });
  }
}

const entries = [];
const sheets = [];

for (const [sheetIndex, sheet] of SHEETS.entries()) {
  const list = icons.filter(i => i.group === sheet.group)
    .sort((a, b) => b.png.height - a.png.height || b.png.width - a.png.width);
  // Empaquetado por estantes: se llena cada fila de izquierda a derecha; la siguiente empieza bajo
  // el icono más alto de la anterior (como van ordenados por altura, desperdicia poco).
  let x = 0, y = 0, rowH = 0;
  const placed = [];
  for (const icon of list) {
    const w = icon.png.width + PAD * 2, h = icon.png.height + PAD * 2;
    if (x + w > sheet.width) { x = 0; y += rowH; rowH = 0; }
    placed.push({ icon, x: x + PAD, y: y + PAD });
    x += w;
    rowH = Math.max(rowH, h);
  }
  const height = y + rowH;
  const pixels = Buffer.alloc(sheet.width * height * 4);
  for (const { icon, x: px, y: py } of placed) {
    const { png } = icon;
    for (let row = 0; row < png.height; row++) {
      png.data.copy(pixels, ((py + row) * sheet.width + px) * 4, row * png.width * 4, (row + 1) * png.width * 4);
    }
    entries.push([spriteKey(icon.name), [sheetIndex, px, py, png.width, png.height]]);
  }
  await sharp(pixels, { raw: { width: sheet.width, height, channels: 4 } })
    .png({ compressionLevel: 9, effort: 10 })
    .toFile(join(OUT, sheet.file));
  sheets.push({ file: sheet.file, w: sheet.width, h: height });
  console.log(`${sheet.file}: ${placed.length} iconos, ${sheet.width}×${height}`);
}

entries.sort(([a], [b]) => a.localeCompare(b));
writeFileSync(TARGET, `/**
 * Hojas de iconos de objetos: dónde está cada icono. GENERADO por scripts/make-item-atlas.mjs a partir
 * del juego: no lo edites a mano. Las claves son spriteKey() de item-names.ts.
 */
export const ATLAS_SHEETS: readonly { file: string; w: number; h: number }[] = ${JSON.stringify(sheets)};

/** clave → [hoja, x, y, ancho, alto] en píxeles del juego. */
export const ATLAS: Readonly<Record<string, readonly [number, number, number, number, number]>> = {
${entries.map(([key, v]) => `  ${JSON.stringify(key)}: ${JSON.stringify(v)},`).join('\n')}
};
`);
console.log(`${entries.length} iconos en src/lib/item-atlas.ts`);
