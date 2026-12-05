// Iconos de inventario de cada objeto, recortados de las texturas de TU instalación de Stardew
// Valley con los datos del juego para saber qué dibujo es cada uno. Lo usan
// make-item-atlas.mjs para las hojas de iconos.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bufferToContents, setReaders } from '@xnb-js/core';
import { PNG } from 'pngjs';
import { allReaders } from './game-data-readers.mjs';

/** Igual que spriteKey() en src/lib/item-names.ts. */
export const spriteKey = name => name.replaceAll(' ', '_').replace(/[:?"*<>|/\\]/g, '');

/** Recorta un rectángulo; opcionalmente lo tiñe (multiplica) con un color «R G B». */
function crop(tex, x, y, w, h, tint) {
  if (!tex || x < 0 || y < 0 || x + w > tex.width || y + h > tex.height) return null;
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(tex, out, x, y, w, h, 0, 0);
  if (tint) {
    const [r, g, b] = tint.split(/\s+/).map(Number);
    for (let i = 0; i < out.data.length; i += 4) {
      out.data[i] = out.data[i] * r / 255; out.data[i + 1] = out.data[i + 1] * g / 255; out.data[i + 2] = out.data[i + 2] * b / 255;
    }
  }
  // Una casilla vacía no sirve de icono.
  for (let i = 3; i < out.data.length; i += 4) if (out.data[i] > 0) return out;
  return null;
}

/** Pega `over` encima de `base` (mezcla alfa), para la ropa con máscara de tinte. */
function overlay(base, over) {
  for (let i = 0; i < base.data.length; i += 4) {
    const a = over.data[i + 3] / 255;
    if (!a) continue;
    for (let c = 0; c < 3; c++) base.data[i + c] = over.data[i + c] * a + base.data[i + c] * (1 - a);
    base.data[i + 3] = Math.max(base.data[i + 3], over.data[i + 3]);
  }
  return base;
}

const grid = (tex, index, w, h) => {
  const cols = Math.floor(tex.width / w);
  return [(index % cols) * w, Math.floor(index / cols) * h];
};

const FURNITURE_SIZE = {
  chair: [1, 2], bench: [2, 2], couch: [3, 2], armchair: [2, 2], dresser: [2, 2], 'long table': [5, 3], painting: [2, 2],
  lamp: [1, 3], decor: [1, 2], sconce: [1, 2], bookcase: [2, 3], table: [2, 3], rug: [3, 2], window: [1, 2],
  fireplace: [2, 5], torch: [1, 2], bed: [3, 4], 'fishtank': [2, 2], other: [1, 2],
};

/**
 * Todos los iconos, en orden de prioridad (si dos objetos se llaman igual, gana el primero):
 * [{ name, group: 'items' | 'furniture', png }].
 */
export async function gameIcons(gameDir) {
  const CONTENT = join(gameDir, 'Content');
  setReaders(allReaders);
  async function load(path) {
    const buffer = readFileSync(join(CONTENT, path.replace(/\\/g, '/') + '.xnb'));
    const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
    return content;
  }
  const data = async path => JSON.parse(await (await load(path)).text());
  const textures = new Map();
  async function texture(path) {
    const key = path.replace(/\\/g, '/');
    if (!textures.has(key)) {
      try {
        textures.set(key, PNG.sync.read(Buffer.from(await (await load(key)).arrayBuffer())));
      } catch {
        textures.set(key, null);
      }
    }
    return textures.get(key);
  }

  const icons = [];
  const seen = new Set();
  const add = (name, png, group = 'items') => {
    if (!name || !png || seen.has(spriteKey(name))) return;
    seen.add(spriteKey(name));
    icons.push({ name, group, png });
  };

  // --- Objetos (16×16) ---
  // Las rocas, hierbas y ramas del suelo (tipo «Litter») van al final: muchas se llaman «Stone» o
  // «Weeds» como el objeto de verdad (la piedra 390), y el icono debe ser el del inventario.
  const objectList = Object.entries(await data('Data/Objects'))
    .sort(([, a], [, b]) => Number(a.Type === 'Litter') - Number(b.Type === 'Litter'));
  for (const [, item] of objectList) {
    const tex = await texture(item.Texture ?? 'Maps/springobjects');
    if (!tex) continue;
    const [x, y] = grid(tex, item.SpriteIndex, 16, 16);
    add(item.Name, crop(tex, x, y, 16, 16));
  }
  // Los productos genéricos con sabor se llaman solo «Dried»/«Smoked»: también con su nombre completo.
  const objects = await data('Data/Objects');
  for (const [id, full] of [['DriedFruit', 'Dried Fruit'], ['DriedMushrooms', 'Dried Mushrooms'], ['SmokedFish', 'Smoked Fish']]) {
    const item = objects[id];
    const tex = item && await texture(item.Texture ?? 'Maps/springobjects');
    if (!tex) continue;
    const [x, y] = grid(tex, item.SpriteIndex, 16, 16);
    add(full, crop(tex, x, y, 16, 16));
  }

  // --- Máquinas y objetos grandes (16×32) ---
  for (const [, item] of Object.entries(await data('Data/BigCraftables'))) {
    const tex = await texture(item.Texture ?? 'TileSheets/Craftables');
    if (!tex) continue;
    const [x, y] = grid(tex, item.SpriteIndex, 16, 32);
    add(item.Name, crop(tex, x, y, 16, 32));
    // Los 8 espantapájaros raros se llaman todos «Rarecrow»: cada uno también como Rarecrow_<n>, el
    // número de su nombre visible (RareCrow_<n>_Name), para que el mapa pinte el que es.
    const rare = /RareCrow_(\d+)_Name/.exec(item.DisplayName ?? '');
    if (rare) add('Rarecrow_' + rare[1], crop(tex, x, y, 16, 32));
  }

  // --- Botas: Nombre/descr./precio/defensa/inmunidad/color/nombre visible/textura de color/índice/textura ---
  for (const [id, raw] of Object.entries(await data('Data/Boots'))) {
    const f = raw.split('/');
    const tex = await texture(f[9] || 'Maps/springobjects');
    if (!tex) continue;
    const [x, y] = grid(tex, Number(f[8] || id), 16, 16);
    add(f[0], crop(tex, x, y, 16, 16));
  }

  // --- Sombreros: 20×20 (la fila de 80 px son las 4 direcciones). Campos 6 y 7: índice y textura. ---
  for (const [id, raw] of Object.entries(await data('Data/hats'))) {
    const f = raw.split('/');
    const tex = await texture(f[7] || 'Characters/Farmer/hats');
    if (!tex) continue;
    const index = Number(f[6] || id);
    const cols = Math.floor(tex.width / 20);
    add(f[0], crop(tex, (index % cols) * 20, Math.floor(index / cols) * 80, 20, 20));
  }

  // --- Muebles: Nombre/tipo/tamaño en casillas/caja/rotaciones/precio/sitio/nombre visible/índice/textura ---
  for (const [id, raw] of Object.entries(await data('Data/Furniture'))) {
    const f = raw.split('/');
    const tex = await texture(f[9] || 'TileSheets/furniture');
    if (!tex) continue;
    const [w, h] = f[2] && f[2] !== '-1' ? f[2].split(' ').map(Number) : FURNITURE_SIZE[f[1]] ?? [1, 2];
    const index = Number(f[8] || id);
    const [x, y] = grid(tex, index, 16, 16);
    add(f[0], crop(tex, x, y, w * 16, h * 16), 'furniture');
  }

  // --- Camisas: hoja de 256 px, cada camisa 8×32 (4 direcciones de 8×8); la mitad derecha es la
  //     máscara que se tiñe. El icono es la de frente (la de arriba), teñida con su color por defecto. ---
  for (const [, shirt] of Object.entries(await data('Data/Shirts'))) {
    const tex = await texture(shirt.Texture ?? 'Characters/Farmer/shirts');
    if (!tex) continue;
    const half = tex.width / 2;
    const cols = Math.floor(half / 8);
    const x = (shirt.SpriteIndex % cols) * 8, y = Math.floor(shirt.SpriteIndex / cols) * 32;
    const base = crop(tex, x, y, 8, 8);
    if (!base) continue;
    const mask = shirt.IsPrismatic ? null : crop(tex, x + half, y, 8, 8, shirt.DefaultColor ?? '255 255 255');
    add(shirt.Name, mask ? overlay(base, mask) : base);
  }

  // --- Pantalones: cada uno ocupa 192×688 en la hoja; el icono del inventario es el 16×16 del final
  //     del bloque (y + 672), teñido con su color por defecto. ---
  for (const [, pants] of Object.entries(await data('Data/Pants'))) {
    const tex = await texture(pants.Texture ?? 'Characters/Farmer/pants');
    if (!tex) continue;
    const cols = Math.floor(tex.width / 192);
    const x = (pants.SpriteIndex % cols) * 192, y = Math.floor(pants.SpriteIndex / cols) * 688 + 672;
    add(pants.Name, crop(tex, x, y, 16, 16, pants.IsPrismatic ? null : pants.DefaultColor ?? '255 255 255'));
  }

  return icons;
}
