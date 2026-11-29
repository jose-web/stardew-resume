// Copia a public/assets/item/ un sprite por objeto, sacado del paquete npm `stardew-valley-data` (MIT).
// No sobrescribe los que ya hay: algunos están hechos a medida para el mapa (Chest, Weeds, Artifact_Spot...).
// Uso:
//   npm pack stardew-valley-data@1.1.1 && tar xzf stardew-valley-data-1.1.1.tgz
//   node scripts/make-item-sprites.mjs ruta/a/package
import { copyFileSync, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkg = process.argv[2];
if (!pkg) {
  console.error('Uso: node scripts/make-item-sprites.mjs <carpeta del paquete stardew-valley-data>');
  process.exit(1);
}
const outDir = fileURLToPath(new URL('../public/assets/item/', import.meta.url));

/** Igual que itemSpriteFile() en src/lib/item-names.ts. */
const spriteFile = name => name.replaceAll(' ', '_').replace(/[:?"*<>|/\\]/g, '') + '.png';

// Carpetas que no son objetos de inventario (edificios, mapas, retratos, monstruos...).
const NOT_ITEMS = /^images\/(achievements|animals\/(?!produce)|buildings|bundles|locations|maps|monsters\/(?!monster-loot)|seasons|skills|villagers|weather|trees)/;

// Nombres genéricos de subcarpetas o fases (crop, seed, «stage 1»...) e iconos de la interfaz: no son objetos.
const UI_ICONS = new Set(['Energy', 'Gold', 'Health', 'Poison', 'Speed', 'Silver Quality', 'Gold Quality', 'Iridium Quality']);
const isItemName = name => /^[A-Z0-9']/.test(name) && !UI_ICONS.has(name);

const sprites = new Map();
const add = (name, image) => {
  if (!name || !isItemName(name) || sprites.has(name) || NOT_ITEMS.test(image) || !existsSync(join(pkg, image))) return;
  sprites.set(name, image);
};

// 1. Pares { name, image } de los JSON de datos (es lo más fiable: el nombre es el de la partida).
const walk = node => {
  if (Array.isArray(node)) return node.forEach(walk);
  if (node && typeof node === 'object') {
    if (typeof node.name === 'string' && typeof node.image === 'string') add(node.name, node.image);
    Object.values(node).forEach(walk);
  }
};
for (const file of readdirSync(join(pkg, 'data'))) walk(JSON.parse(readFileSync(join(pkg, 'data', file), 'utf8')));

// 2. Imágenes sueltas cuyo nombre de fichero es el del objeto (huevos, leche, herramientas, tienda...).
const files = dir => readdirSync(dir).flatMap(entry => {
  const path = join(dir, entry);
  return statSync(path).isDirectory() ? files(path) : [path];
});
for (const path of files(join(pkg, 'images'))) {
  const image = path.slice(pkg.length + 1).split('\\').join('/');
  if (image.endsWith('.png')) add(basename(image, '.png'), image);
}

// 3. Árboles: la fruta es crop.png (harvest.png es el árbol cargado) y seed.png es la semilla
//    o, en los frutales, el plantón.
const TREE_FRUIT = {
  apple: 'Apple', apricot: 'Apricot', banana: 'Banana', cherry: 'Cherry', mango: 'Mango', orange: 'Orange',
  peach: 'Peach', pomegranate: 'Pomegranate',
};
const TREE_SEED = { oak: 'Acorn', maple: 'Maple Seed', pine: 'Pine Cone', mahogany: 'Mahogany Seed', mystic: 'Mystic Tree Seed', mushroom: 'Mushroom Tree Seed' };
const allow = image => (existsSync(join(pkg, image)) ? image : null);
for (const [tree, fruit] of Object.entries(TREE_FRUIT)) {
  const image = allow(`images/trees/${tree}/crop.png`);
  if (image && !sprites.has(fruit)) sprites.set(fruit, image);
  const sapling = allow(`images/trees/${tree}/seed.png`);
  if (sapling && !sprites.has(fruit + ' Sapling')) sprites.set(fruit + ' Sapling', sapling);
}
for (const [tree, seed] of Object.entries(TREE_SEED)) {
  const image = allow(`images/trees/${tree}/seed.png`);
  if (image && !sprites.has(seed)) sprites.set(seed, image);
}

// 4. Nombres de la partida que no coinciden con los del paquete.
const ALIASES = { 'Fishing Rod': 'Bamboo Pole', 'L. Goat Milk': 'Large Goat Milk' };
for (const [name, target] of Object.entries(ALIASES)) {
  if (sprites.has(target) && !sprites.has(name)) sprites.set(name, sprites.get(target));
}

let copied = 0;
let kept = 0;
for (const [name, image] of sprites) {
  const target = join(outDir, spriteFile(name));
  if (existsSync(target)) { kept++; continue; }
  copyFileSync(join(pkg, image), target);
  copied++;
}
console.log(`${copied} sprites copiados, ${kept} ya existían (no se tocan)`);

// Suelos y caminos colocados (whichFloor de la partida → assets/floor/<id>.png). El icono del objeto
// es la propia baldosa. El 0 (madera) ya existe y además es el fondo del mapa esquemático.
const FLOORS = [
  'Wood Floor', 'Stone Floor', 'Weathered Floor', 'Crystal Floor', 'Straw Floor', 'Gravel Path', 'Wood Path',
  'Crystal Path', 'Cobblestone Path', 'Stepping Stone Path', 'Brick Floor', 'Rustic Plank Floor', 'Stone Walkway Floor',
];
const floorDir = fileURLToPath(new URL('../public/assets/floor/', import.meta.url));
FLOORS.forEach((name, id) => {
  const target = join(floorDir, id + '.png');
  const source = join(outDir, spriteFile(name));
  if (!existsSync(target) && existsSync(source)) copyFileSync(source, target);
});
