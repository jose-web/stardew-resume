import { asset } from './paths';
import type { SheetSprite } from './save-game';

/**
 * Vista previa del granjero mirando de frente, montada como FarmerRenderer con las texturas de
 * public/assets/farmer/ (scripts/make-farmer-preview.mjs):
 *   cuerpo (paleta de piel, ojos y botas cambiada) → pantalones teñidos → camisa → brazos →
 *   accesorio → pelo teñido → sombrero.
 * Todo se dibuja en un lienzo de 20×36 (el sombrero sobresale 2 px por cada lado y 4 por arriba).
 */
export interface FarmerLook {
  male: boolean;
  skin: number;
  hair: number;
  hairColor: string;
  eyeColor: string;
  shoes: number;
  accessory: number;
  shirt: { index: number; color: string; dyeable: boolean } | null;
  pants: { index: number; color: string } | null;
  /** Nombre del sombrero (su icono, en las hojas de iconos, es el dibujo de frente) y si tapa el pelo. */
  hat: { name: string; hidesHair: boolean } | null;
}

const color = (c: any, fallback = '#ffffff') => {
  const v = [c?.R, c?.G, c?.B].map(Number);
  return v.every(Number.isFinite) ? '#' + v.map(n => n.toString(16).padStart(2, '0')).join('') : fallback;
};

/** Lo que hace falta del jugador de la partida para dibujarlo. */
export function readFarmerLook(player: any): FarmerLook | null {
  if (!player) return null;
  const item = (node: any) => (node && typeof node === 'object' ? node : null);
  const shirt = item(player.shirtItem);
  const pants = item(player.pantsItem);
  const hat = item(player.hat);
  return {
    male: String(player.gender ?? player.Gender ?? (player.isMale === 'false' ? 'Female' : 'Male')) !== 'Female',
    skin: Number(player.skin) || 0,
    hair: Number(player.hair) || 0,
    hairColor: color(player.hairstyleColor, '#c15a32'),
    eyeColor: color(player.newEyeColor, '#7a442c'),
    shoes: Number(player.shoes) || 0,
    accessory: Number(player.accessory ?? -1),
    shirt: shirt ? { index: Number(shirt.indexInTileSheet) || 0, color: color(shirt.clothesColor), dyeable: shirt.dyeable === 'true' } : null,
    pants: pants ? { index: Number(pants.indexInTileSheet) || 0, color: color(pants.clothesColor, color(player.pantsColor)) } : null,
    hat: hat?.name ? { name: String(hat.name), hidesHair: String(hat.hairDrawType) === '2' } : null,
  };
}

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

const images = new Map<string, Promise<HTMLImageElement | null>>();
function load(url: string): Promise<HTMLImageElement | null> {
  if (!images.has(url)) {
    images.set(url, new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    }));
  }
  return images.get(url)!;
}

/** Píxeles de un recorte de una imagen, escalado (sin suavizar) a outW×outH si se pide. */
function pixels(img: HTMLImageElement, x: number, y: number, w: number, h: number, outW = w, outH = h): ImageData {
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, x, y, w, h, 0, 0, outW, outH);
  return g.getImageData(0, 0, outW, outH);
}

/** Cambia colores exactos (los de la paleta base) por otros. */
function swap(data: ImageData, pairs: [Rgb, Rgb][]) {
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    for (const [from, to] of pairs) {
      if (d[i] === from[0] && d[i + 1] === from[1] && d[i + 2] === from[2]) {
        [d[i], d[i + 1], d[i + 2]] = to;
        break;
      }
    }
  }
  return data;
}

/** Multiplica por un color (los pantalones, el pelo y la parte teñible van en grises). */
function tint(data: ImageData, hex: string) {
  const [r, g, b] = rgb(hex);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = (d[i] * r) / 255;
    d[i + 1] = (d[i + 1] * g) / 255;
    d[i + 2] = (d[i + 2] * b) / 255;
  }
  return data;
}

/** Pega con transparencia (como drawImage, pero entre ImageData). */
function blit(dst: ImageData, src: ImageData, dx: number, dy: number) {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const tx = dx + x, ty = dy + y;
      if (tx < 0 || ty < 0 || tx >= dst.width || ty >= dst.height) continue;
      const s = (y * src.width + x) * 4;
      const a = src.data[s + 3] / 255;
      if (!a) continue;
      const d = (ty * dst.width + tx) * 4;
      for (let c = 0; c < 3; c++) dst.data[d + c] = src.data[s + c] * a + dst.data[d + c] * (1 - a);
      dst.data[d + 3] = Math.max(dst.data[d + 3], src.data[s + 3]);
    }
  }
}

/** Fila `row` de una paleta (skinColors: 3 colores; shoeColors: 4). */
function paletteRow(img: HTMLImageElement, row: number, count: number): Rgb[] {
  const data = pixels(img, 0, Math.min(row, img.height - 1), count, 1).data;
  return Array.from({ length: count }, (_, i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]] as Rgb);
}

// Colores del cuerpo base (farmer_base): piel oscura, media y clara; iris; las 4 de las botas.
const BASE_SKIN: Rgb[] = [[0x6b, 0x00, 0x3a], [0xe0, 0x6b, 0x65], [0xf9, 0xae, 0x89]];
const BASE_IRIS: Rgb = [0x68, 0x2b, 0x0f];
const BASE_BOOTS: Rgb[] = [[0x3d, 0x11, 0x23], [0x5b, 0x1f, 0x24], [0x77, 0x29, 0x1a], [0xad, 0x47, 0x1b]];
/** Las mangas de los brazos (oscura, media, clara): el juego las pinta con los colores de la camisa. */
const BASE_SLEEVES: Rgb[] = [[0x4a, 0x0c, 0x06], [0x70, 0x17, 0x18], [0x8e, 0x1f, 0x0c]];

/** Los 3 colores más usados de la camisa, de más oscuro a más claro, para las mangas. */
function sleeveColors(shirt: ImageData): Rgb[] {
  const counts = new Map<string, number>();
  const d = shirt.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const key = `${d[i]},${d[i + 1]},${d[i + 2]}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k.split(',').map(Number) as Rgb);
  while (top.length && top.length < 3) top.push(top[top.length - 1]);
  const lum = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b;
  return top.sort((a, b) => lum(a) - lum(b));
}

export const FARMER_CANVAS = { w: 20, h: 36 };
const OX = 2;
const OY = 4;

/** Dibuja al granjero en un lienzo de 20×36. */
export async function drawFarmer(look: FarmerLook, hatSprite: (name: string) => SheetSprite | null): Promise<HTMLCanvasElement> {
  const hatIcon = look.hat ? hatSprite(look.hat.name) : null;
  const url = (name: string) => asset(`assets/farmer/${name}.png`);
  const [base, skinColors, shoeColors, pantsSheet, shirts, accessories, hairstyles, hairstyles2, hat] = await Promise.all([
    load(url(look.male ? 'farmer_base' : 'farmer_girl_base')), load(url('skinColors')), load(url('shoeColors')),
    load(url('pants')), load(url('shirts')), load(url('accessories')), load(url('hairstyles')), load(url('hairstyles2')),
    hatIcon ? load(hatIcon.url) : Promise.resolve(null),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = FARMER_CANVAS.w;
  canvas.height = FARMER_CANVAS.h;
  const g = canvas.getContext('2d')!;
  const out = g.createImageData(canvas.width, canvas.height);
  if (!base) return canvas;

  const palette: [Rgb, Rgb][] = [];
  if (skinColors) paletteRow(skinColors, look.skin, 3).forEach((c, i) => palette.push([BASE_SKIN[i], c]));
  palette.push([BASE_IRIS, rgb(look.eyeColor)]);
  if (shoeColors) paletteRow(shoeColors, look.shoes, 4).forEach((c, i) => palette.push([BASE_BOOTS[i], c]));

  // Cuerpo (fotograma 0, de frente).
  blit(out, swap(pixels(base, 0, 0, 16, 32), palette), OX, OY);

  // Pantalones: bloques de 192×688 por prenda, 10 por fila; en grises, teñidos con su color.
  if (look.pants && pantsSheet) {
    const i = look.pants.index;
    blit(out, tint(pixels(pantsSheet, (i % 10) * 192, Math.floor(i / 10) * 688, 16, 32), look.pants.color), OX, OY);
  }

  // Camisa: 8×8 de frente, 16 por fila en bloques de 8×32; la mitad derecha de la hoja (+128) es la
  // parte teñible. Va sobre el pecho.
  let sleeves: Rgb[] = [];
  if (look.shirt && shirts) {
    const i = look.shirt.index;
    const sx = (i % 16) * 8;
    const sy = Math.floor(i / 16) * 32;
    const y = OY + (look.male ? 15 : 16);
    const shirt = pixels(shirts, sx, sy, 8, 8);
    if (look.shirt.dyeable) blit(shirt, tint(pixels(shirts, sx + 128, sy, 8, 8), look.shirt.color), 0, 0);
    blit(out, shirt, OX + 4, y);
    sleeves = sleeveColors(shirt);
  }

  // Brazos: en la misma hoja del cuerpo, 96 px a la derecha; las mangas, del color de la camisa.
  const armPalette = sleeves.length === 3 ? [...palette, ...BASE_SLEEVES.map((c, i) => [c, sleeves[i]] as [Rgb, Rgb])] : palette;
  blit(out, swap(pixels(base, 96, 0, 16, 32), armPalette), OX, OY);

  // Accesorio (gafas, barbas...): 16×16, 8 por fila. Las barbas (0-5, 19-22) llevan el color del pelo.
  if (look.accessory >= 0 && accessories) {
    const a = look.accessory;
    const piece = pixels(accessories, (a % 8) * 16, Math.floor(a / 8) * 16, 16, 16);
    if (a <= 5 || (a >= 19 && a <= 22)) tint(piece, look.hairColor);
    blit(out, piece, OX, OY + 3);
  }

  // Pelo: 8 peinados por fila en bloques de 16×96 (el primero, de frente); los de la 1.6 (100+)
  // están en hairstyles2. Teñido con el color del pelo, salvo si el sombrero lo tapa.
  if (!look.hat?.hidesHair) {
    const sheet = look.hair >= 100 ? hairstyles2 : hairstyles;
    const h = look.hair >= 100 ? look.hair - 100 : look.hair;
    if (sheet) blit(out, tint(pixels(sheet, (h % 8) * 16, Math.floor(h / 8) * 96, 16, 32), look.hairColor), OX, OY + 1);
  }

  // Sombrero: su icono es el dibujo de frente de 20×20 (los que vienen de otro tamaño se escalan).
  if (hat && hatIcon) blit(out, pixels(hat, hatIcon.x, hatIcon.y, hatIcon.w, hatIcon.h, 20, 20), 0, OY - 2);

  g.putImageData(out, 0, 0);
  return canvas;
}
