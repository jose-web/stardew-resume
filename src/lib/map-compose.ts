import type { MapPatch } from './save-game';

/**
 * El fondo de una ubicación con lo desbloqueado ya pintado encima (el puente de la playa, el
 * teatro...), a 16 px por casilla, y aparte sus capas Front en una imagen transparente del mismo
 * tamaño. FarmMap las usa en vez de un <div> por trozo: Chromium encaja cada imagen en píxeles
 * enteros antes del zoom del visor, y un trozo suelto quedaba desplazado respecto al fondo.
 */
const T = 16;

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(url));
    img.src = url;
  });
}

function toUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(URL.createObjectURL(b)) : reject(new Error('toBlob'))), 'image/png'));
}

export async function composeBackground(backgroundUrl: string, patches: MapPatch[]): Promise<{ base: string; front: string | null }> {
  const background = await load(backgroundUrl);
  const sheets = new Map<string, Promise<HTMLImageElement>>();
  const sheet = (url: string) => {
    if (!sheets.has(url)) sheets.set(url, load(url));
    return sheets.get(url)!;
  };
  const layer = () => {
    const c = document.createElement('canvas');
    c.width = background.naturalWidth;
    c.height = background.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  };

  const base = layer();
  base.ctx.drawImage(background, 0, 0);
  for (const p of patches) {
    const s = p.sprite;
    base.ctx.drawImage(await sheet(s.url), s.x, s.y, s.w, s.h, p.tileX * T, p.tileY * T, p.w * T, p.h * T);
  }

  const fronts = patches.filter(p => p.front);
  let front: string | null = null;
  if (fronts.length) {
    const top = layer();
    for (const p of fronts) {
      const s = p.front!;
      top.ctx.drawImage(await sheet(s.url), s.x, s.y, s.w, s.h, p.tileX * T, p.tileY * T, p.w * T, p.h * T);
    }
    front = await toUrl(top.c);
  }
  return { base: await toUrl(base.c), front };
}
