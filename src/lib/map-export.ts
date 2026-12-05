import { entityLayers, layersAspect } from './map-sprites';
import { asset } from './paths';
import type { ChestVisual, LocationVisual, SheetSprite, VisualEntity } from './save-game';

/**
 * «Guardar como imagen» del mapa: vuelve a dibujar en un <canvas> lo mismo que FarmMap pinta con
 * HTML, a 16 px por casilla (la resolución del juego), y lo devuelve como PNG.
 * Mismo apilado que la página: por z (tileY o `z`), y a igual z en el orden del HTML (edificios,
 * objetos y muebles, cofres, terreno). Los sprites se apoyan en el borde inferior de su casilla.
 */
const T = 16;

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

/** Recorte multiplicado por un color (como el filtro de tinte del mapa y el del juego). */
function tinted(img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = color;
  g.fillRect(0, 0, sw, sh);
  // El multiply pinta también lo transparente: se recorta con la forma original.
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return c;
}

type Draw = (ctx: CanvasRenderingContext2D) => void;
interface Job { z: number; order: number; draw: Draw }

/** Dibuja en espejo horizontal respecto al centro de la caja (x, w). */
function mirrored(ctx: CanvasRenderingContext2D, flip: boolean | undefined, x: number, w: number, draw: () => void) {
  if (!flip) return draw();
  ctx.save();
  ctx.translate(2 * x + w, 0);
  ctx.scale(-1, 1);
  draw();
  ctx.restore();
}

async function spriteJob(e: VisualEntity, url: string): Promise<Draw | null> {
  const img = await load(url);
  if (!img || !img.naturalWidth) return null;
  return ctx => {
    const w = e.width * T;
    const h = (w * img.naturalHeight) / img.naturalWidth;
    const x = e.tileX * T;
    const y = (e.tileY + 1) * T - h;
    mirrored(ctx, e.flip, x, w, () => ctx.drawImage(img, x, y, w, h));
  };
}

async function layersJob(e: VisualEntity, layers: SheetSprite[]): Promise<Draw | null> {
  if (layers.length === 0) return null;
  const loaded = await Promise.all(layers.map(l => load(l.url)));
  return ctx => {
    const w = e.width * T;
    const boxH = w / layersAspect(e, layers);
    const x = e.tileX * T;
    const top = (e.tileY + 1) * T - boxH;
    mirrored(ctx, e.flip, x, w, () => layers.forEach((l, i) => {
      const img = loaded[i];
      if (!img) return;
      const y = l.band ? top + l.band.top * boxH : top;
      const h = l.band ? l.band.height * boxH : boxH;
      ctx.drawImage(img, l.x, l.y, l.w, l.h, x, y, w, h);
    }));
  };
}

async function cropJob(e: VisualEntity): Promise<Draw | null> {
  const frame = e.frame!;
  const sheet = await load(asset('assets/terrain/crops.png'));
  if (!sheet) return null;
  const petals = frame.tint ? tinted(sheet, frame.tint.x, frame.y, 16, 32, frame.tint.color) : null;
  return ctx => {
    const w = e.width * T;
    const h = 2 * w;
    const x = e.tileX * T;
    const y = (e.tileY + 1) * T - h;
    mirrored(ctx, frame.flip, x, w, () => {
      ctx.drawImage(sheet, frame.x, frame.y, 16, 32, x, y, w, h);
      if (petals) ctx.drawImage(petals, x, y, w, h);
    });
  };
}

async function chestJob(chest: ChestVisual): Promise<Draw | null> {
  if (chest.drawn === false) return null;
  if (chest.kind === 'Chest' && chest.color) {
    const [body, overlay] = await Promise.all([load(asset('assets/ui/chest-tint.png')), load(asset('assets/ui/chest-tint-overlay.png'))]);
    if (!body) return null;
    const painted = tinted(body, 0, 0, body.naturalWidth, body.naturalHeight, chest.color);
    return ctx => {
      const w = chest.width * T;
      const h = 2 * w;
      const x = chest.tileX * T;
      const y = (chest.tileY + 1) * T - h;
      ctx.drawImage(painted, x, y, w, h);
      if (overlay) ctx.drawImage(overlay, x, y, w, h);
    };
  }
  return layersJob(chest, entityLayers(chest) ?? []);
}

/** Una cosa del mapa: recortada de una hoja si la tiene, si no su PNG suelto. */
function entityJob(e: VisualEntity): Promise<Draw | null> {
  const layers = entityLayers(e);
  return layers ? layersJob(e, layers) : spriteJob(e, asset(`assets/${e.spriteType}.png`));
}

/**
 * PNG del mapa de una ubicación. `size` es el lienzo en casillas (el mismo que usa FarmMap) y
 * `backgroundUrl` el fondo dibujado (o null para el suelo esquemático).
 */
export async function renderMapImage(visual: LocationVisual, size: { w: number; h: number }, backgroundUrl: string | null): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(size.w * T);
  canvas.height = Math.round(size.h * T);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const background = backgroundUrl ? await load(backgroundUrl) : null;
  if (background) {
    ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
    // Lo desbloqueado: los trozos del fondo ya cambiados, en orden.
    for (const patch of visual.patches) {
      const sheet = await load(patch.sprite.url);
      if (sheet) ctx.drawImage(sheet, patch.sprite.x, patch.sprite.y, patch.sprite.w, patch.sprite.h, patch.tileX * T, patch.tileY * T, patch.w * T, patch.h * T);
    }
  } else {
    const floor = await load(asset('assets/ui/schematic-floor.png'));
    if (floor) {
      // El suelo esquemático: la baldosa repetida a una casilla.
      for (let y = 0; y < size.h; y++) for (let x = 0; x < size.w; x++) ctx.drawImage(floor, x * T, y * T, T, T);
    }
  }

  const jobs: Job[] = [];
  let order = 0;
  const add = async (e: VisualEntity, make: Promise<Draw | null>) => {
    const mine = order++;
    const draw = await make;
    if (draw) jobs.push({ z: Math.floor(e.z ?? e.tileY), order: mine, draw });
  };
  const pending: Promise<void>[] = [];
  for (const b of visual.buildings) pending.push(add(b, entityJob(b)));
  for (const i of visual.items) pending.push(add(i, entityJob(i)));
  for (const c of visual.chests) pending.push(add(c, chestJob(c)));
  for (const t of visual.terrains) pending.push(add(t, t.frame ? cropJob(t) : entityJob(t)));
  await Promise.all(pending);

  jobs.sort((a, b) => a.z - b.z || a.order - b.order);
  for (const job of jobs) job.draw(ctx);

  // Las capas Front de lo desbloqueado, encima de todo como en el juego.
  if (background) {
    for (const patch of visual.patches) {
      if (!patch.front) continue;
      const sheet = await load(patch.front.url);
      if (sheet) ctx.drawImage(sheet, patch.front.x, patch.front.y, patch.front.w, patch.front.h, patch.tileX * T, patch.tileY * T, patch.w * T, patch.h * T);
    }
  }

  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'));
}
