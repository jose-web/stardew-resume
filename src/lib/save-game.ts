import {
  ISLAND_UPGRADES, type IslandUpgrade, JOJA_PARROT_COST_PER_WALNUT, TOTAL_GOLDEN_WALNUTS,
  WALNUT_SOURCES, type WalnutSource,
} from './golden-walnut-data';
import { MUSEUM_ARTIFACTS, MUSEUM_MINERALS } from './farmer-data';
import { FURNITURE_FRONT, FURNITURE_SHEET, FURNITURE_SHEET_SIZE } from './furniture-sheets';
import { spriteKey } from './item-names';
import { MAP_EXTRAS_SHEET } from './map-extras-sheet';
import { MAP_PATCHES } from './map-patches';
import { OBJECT_NAMES } from './object-ids';
import { MAP_WARPS } from './map-warps';
import { asset } from './paths';
import { sheetSprite } from './sprite-sheet';

export interface VisualEntity {
  spriteType: string;
  tileX: number;
  tileY: number;
  width: number;
  entryLocation?: string;
  /** Nombre interno (inglés) de lo que es, para enseñarlo al pasar el cursor. */
  label?: string;
  /** Dibujado en espejo (los árboles guardan `flipped`). */
  flip?: boolean;
  /** Recorte de 16×32 de una hoja (los cultivos), en vez de un PNG suelto. */
  frame?: SheetFrame;
  /** Capas recortadas de una hoja (los muebles: la pieza y, encima, su parte delantera). */
  layers?: SheetSprite[];
  /** z-index si no es tileY (las alfombras van debajo de todo). */
  z?: number;
  /** Proporción ancho/alto de la caja de las capas, si no es la del primer recorte. */
  aspect?: number;
  /** Gema puesta en una peana: se oculta al enseñar la solución del acertijo. */
  onPedestal?: boolean;
}

/** Recorte (x, y, w, h) de una hoja de sheetW×sheetH píxeles. */
export interface SheetSprite {
  url: string;
  x: number;
  y: number;
  w: number;
  h: number;
  sheetW: number;
  sheetH: number;
  /** Franja de la caja que ocupa (fracciones de alto); sin ella, la caja entera. */
  band?: { top: number; height: number };
}

/** Fotograma de terrain/crops.png. `tint` es el pétalo de las flores, que se tiñe con su color. */
export interface SheetFrame {
  x: number;
  y: number;
  flip: boolean;
  tint?: { x: number; color: string };
}

export interface ChestContent {
  name: string;
  quantity: number;
  quality: number;
}

export interface ChestVisual extends VisualEntity {
  /** Objetos, sin los huecos vacíos. */
  items: ChestContent[];
  /** Tipo de cofre, por su nombre interno en inglés: «Chest», «Big Stone Chest», «Mini-Fridge»... */
  kind: string;
  /** Huecos que tiene en el juego (36, 70 los grandes, 9 el cofre junimo...). */
  capacity: number;
  /** Casillas de la interfaz del juego por fila. */
  columns: number;
  /** Color elegido por el jugador («#rrggbb»), o null si no se ha pintado. */
  color: string | null;
  /** Los huecos en el orden del cofre; null es un hueco vacío. */
  slots: (ChestContent | null)[];
  /** false si el mapa ya lo dibuja (la nevera de la casa va en el fondo; la cómoda, como mueble). */
  drawn?: boolean;
}

/** Contenedores por itemId: nombre interno y huecos (Chest.GetActualCapacity). */
const CHEST_KINDS: Record<string, { name: string; capacity: number }> = {
  '130': { name: 'Chest', capacity: 36 },
  '232': { name: 'Stone Chest', capacity: 36 },
  BigChest: { name: 'Big Chest', capacity: 70 },
  BigStoneChest: { name: 'Big Stone Chest', capacity: 70 },
  '216': { name: 'Mini-Fridge', capacity: 36 },
  '248': { name: 'Mini-Shipping Bin', capacity: 9 },
  '256': { name: 'Junimo Chest', capacity: 9 },
  '275': { name: 'Hopper', capacity: 36 },
  '165': { name: 'Auto-Grabber', capacity: 36 },
};

const FRIDGE = { name: 'Fridge', capacity: 36 };

/**
 * Cómoda o armario (StorageFurniture): guarda la ropa en heldItems, sin límite de huecos. Se abre
 * como un cofre de 12 columnas con tantas filas como haga falta (mínimo 3).
 */
function storageVisual(furniture: any): ChestVisual | null {
  const box = furniture.boundingBox;
  const [bx, by, bw, bh] = [box?.X, box?.Y, box?.Width, box?.Height].map(Number);
  if (![bx, by, bw, bh].every(Number.isFinite)) return null;
  // Cada prenda se guarda como su propio <heldItems xsi:type="Clothing">, sin envoltorio <Item>.
  const held = furniture.heldItems;
  const slots = toArray<any>(held && typeof held === 'object' && 'Item' in held ? held.Item : held).map(chestItem);
  const capacity = Math.max(36, Math.ceil(slots.length / 12) * 12);
  while (slots.length < capacity) slots.push(null);
  const name = String(furniture.name ?? furniture.Name ?? 'Dresser');
  return {
    spriteType: 'item/' + spriteName(name),
    tileX: bx / 64,
    tileY: (by + bh) / 64 - 1,
    width: bw / 64,
    kind: name,
    capacity,
    columns: 12,
    color: null,
    slots,
    items: slots.filter((s): s is ChestContent => s !== null),
    drawn: false,
  };
}

/** Por si el itemId no está en la tabla (objetos de mods): la capacidad sale del tipo especial. */
const SPECIAL_CAPACITY: Record<string, number> = { BigChest: 70, MiniShippingBin: 9, JunimoChest: 9, Enricher: 1 };

function chestItem(item: any): ChestContent | null {
  if (!item || typeof item !== 'object') return null; // <Item xsi:nil="true" /> llega como ""
  if (typeof (item.Name ?? item.name) !== 'string') return null;
  return {
    name: itemName(item), // las baratijas se guardan con su id (FrogEgg)
    quantity: Number(item.Stack ?? item.stack ?? 1),
    quality: Number(item.quality ?? item.Quality ?? 0),
  };
}

/** Color elegido: el negro es «sin pintar». El XML lo guarda como B, G, R. */
function chestColor(color: any): string | null {
  const [r, g, b] = [color?.R, color?.G, color?.B].map(Number);
  if (![r, g, b].every(Number.isFinite) || r + g + b === 0) return null;
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

/** Los cofres junimo comparten un inventario global (por defecto, «JunimoChests»). */
function globalInventory(id: string): any[] {
  const entry = toArray<any>(getSave()?.globalInventories?.item).find(i => i?.key?.string === id);
  return toArray<any>(entry?.value?.ArrayOfItem?.Item);
}

/**
 * Un contenedor del mapa: `owner` es el objeto colocado (da tipo y posición) y `chest` el que guarda
 * los objetos (el mismo, salvo en el recolector automático, que los guarda en su heldObject).
 */
function chestVisual(owner: any, chest: any, tileX: number, tileY: number): ChestVisual {
  const itemId = String(owner.itemId ?? owner.parentSheetIndex ?? '130');
  const special = String(chest.specialChestType ?? 'None');
  // La nevera de la casa es un cofre con fridge = true; la mininevera (216) es un objeto aparte.
  const isFridge = chest.fridge === 'true' && itemId !== '216';
  const kind = isFridge ? FRIDGE : (CHEST_KINDS[itemId] ?? CHEST_KINDS['130']);
  const capacity = isFridge || CHEST_KINDS[itemId] ? kind.capacity : (SPECIAL_CAPACITY[special] ?? 36);

  let raw = toArray<any>(chest.items?.Item);
  if (special === 'JunimoChest' || itemId === '256') {
    const id = typeof chest.globalInventoryId === 'string' && chest.globalInventoryId ? chest.globalInventoryId : 'JunimoChests';
    raw = globalInventory(id);
  }
  const slots = raw.map(chestItem);
  // Los huecos vacíos del final no se guardan: se rellenan hasta la capacidad.
  while (slots.length < capacity) slots.push(null);

  return {
    spriteType: 'item/' + spriteName(isFridge ? 'Mini-Fridge' : kind.name),
    tileX,
    tileY,
    width: 1,
    kind: kind.name,
    drawn: !isFridge,
    capacity,
    columns: capacity >= 70 ? 14 : capacity <= 9 ? capacity : 12,
    color: chestColor(chest.playerChoiceColor),
    slots,
    items: slots.filter((s): s is ChestContent => s !== null),
  };
}

export interface LocationVisual {
  name: string;
  displayName: string;
  isFarm: boolean;
  buildings: VisualEntity[];
  items: VisualEntity[];
  terrains: VisualEntity[];
  chests: ChestVisual[];
  /** La gema que pide cada peana (santuario de las gemas), dibujada como las puestas. Vacío si no hay peanas. */
  solution: VisualEntity[];
  /** Trozos del fondo que lo desbloqueado cambia (el puente de la playa, el teatro...): van encima del fondo. */
  patches: MapPatch[];
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface ItemHit {
  name: string;
  quantity: number;
  quality: number;
  locationName: string;
  container: 'Inventario' | 'Equipado' | 'Nevera' | 'Cofre' | 'Suelo';
  tileX?: number;
  tileY?: number;
}

export interface WalnutStatus extends WalnutSource {
  found: number;
  missing: number;
}

export interface IslandUpgradeStatus extends IslandUpgrade {
  unlocked: boolean;
}

export interface GoldenWalnutReport {
  visitedIsland: boolean;
  /** Walnuts in the player's pocket (unspent). */
  inHand: number;
  /** Walnuts found so far, as reported by the game. */
  found: number;
  total: number;
  remaining: number;
  sources: WalnutStatus[];
  upgrades: IslandUpgradeStatus[];
  jojaParrotUsed: boolean;
  jojaParrotCost: number;
  money: number;
}

interface SearchContext {
  locationName: string;
  container: ItemHit['container'];
  tileX?: number;
  tileY?: number;
}

/** Clave de sessionStorage donde vive la partida convertida a JSON. */
export const SAVE_STORAGE_KEY = 'saveGames';

/**
 * Resumen mínimo para la cabecera (granja, fecha, dinero, nueces). Lo lee un script en línea
 * del layout antes del primer pintado, sin parsear la partida entera (que ocupa MB).
 */
export const SAVE_SUMMARY_KEY = 'saveSummary';

export interface SaveSummary {
  farmName: string;
  name: string;
  money: number;
  walnuts: number;
  day: number;
  season: number;
  year: number;
}

export function summarize(save: any): SaveSummary {
  const player = save?.player ?? {};
  return {
    farmName: String(player.farmName ?? ''),
    name: String(player.name ?? ''),
    money: Number(player.money ?? 0),
    walnuts: Number(save?.goldenWalnuts ?? 0),
    day: Number(player.dayOfMonthForSaveGame ?? 0),
    season: Number(player.seasonForSaveGame ?? 0),
    year: Number(player.yearForSaveGame ?? 0),
  };
}

/** Partida de ejemplo que se carga la primera vez (la copia el workflow de despliegue). */
const DEFAULT_SAVE_URL = 'https://jose-web.github.io/stardew-resume/assets/VILLADORITA_300816129';

const PRIORITY_LOCATIONS = ['Farm', 'FarmHouse', 'FarmCave', 'Greenhouse', 'Town'];

// Greenhouse and FarmHouse are their own top-level GameLocation entries. Animal houses
// (Coop/Barn/Shed) are NOT — their interior lives nested under the Building itself
// (building.indoors), addressed by building.indoors.uniqueName, so they're resolved
// directly in getLocationVisual() instead of through this alias table.
const BUILDING_ENTRY_ALIASES: Record<string, string> = {
  farmhouse: 'FarmHouse', greenhouse: 'Greenhouse',
};

// ---------------------------------------------------------------------------
// Carga de la partida
// ---------------------------------------------------------------------------

// Todas las islas de una página importan este módulo, que se evalúa una sola vez:
// la partida (que puede ocupar varios MB) se parsea una vez por página, no una por isla.
let cachedSave: any = undefined;

export function getSave(): any {
  if (cachedSave === undefined) {
    const raw = sessionStorage.getItem(SAVE_STORAGE_KEY);
    cachedSave = raw ? JSON.parse(raw).SaveGame ?? null : null;
  }
  return cachedSave;
}

export function hasSave(): boolean {
  return sessionStorage.getItem(SAVE_STORAGE_KEY) != null;
}

/** Por qué no se pudo cargar una partida. Cada código tiene su texto en FILE_READER.ERRORS. */
export type SaveLoadErrorCode =
  | 'NOT_XML' | 'SAVE_INFO' | 'NOT_SAVE' | 'HTML_PAGE' | 'NETWORK' | 'HTTP' | 'INVALID_URL' | 'QUOTA';

export class SaveLoadError extends Error {
  constructor(readonly code: SaveLoadErrorCode, readonly status?: number) {
    super(code);
  }
}

/**
 * Comprueba que el texto sea una partida de verdad (raíz <SaveGame>), la convierte a JSON,
 * la guarda y recarga la página. Si no lo es, lanza SaveLoadError sin tocar la partida actual.
 */
export function storeSaveFromXml(xmlText: string) {
  if (/^\s*<!doctype html|<html[\s>]/i.test(xmlText.slice(0, 2000))) throw new SaveLoadError('HTML_PAGE');

  const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (xml.querySelector('parsererror')) throw new SaveLoadError('NOT_XML');
  const root = xml.documentElement?.nodeName;
  // SaveGameInfo (el otro archivo de la carpeta) solo trae al granjero, con raíz <Farmer>.
  if (root === 'Farmer') throw new SaveLoadError('SAVE_INFO');
  if (root !== 'SaveGame') throw new SaveLoadError('NOT_SAVE');

  const json = xml2json(xml);
  try {
    sessionStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(json));
    sessionStorage.setItem(SAVE_SUMMARY_KEY, JSON.stringify(summarize(json?.SaveGame)));
  } catch {
    throw new SaveLoadError('QUOTA');
  }
  location.reload();
}

/**
 * Convierte enlaces de «compartir» en enlaces de descarga directa:
 * Google Drive (…/file/d/ID/…, open?id=ID, uc?id=ID), Dropbox (dl.dropboxusercontent.com)
 * y GitHub (blob → raw). Cualquier otra URL se usa tal cual.
 */
export function normalizeSaveUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new SaveLoadError('INVALID_URL');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new SaveLoadError('INVALID_URL');

  if (url.hostname === 'drive.google.com' || url.hostname === 'docs.google.com') {
    const id = url.pathname.match(/\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id');
    if (id) return `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
  }

  if (url.hostname === 'www.dropbox.com' || url.hostname === 'dropbox.com') {
    url.hostname = 'dl.dropboxusercontent.com';
    url.searchParams.delete('dl');
    return url.href;
  }

  if (url.hostname === 'github.com') {
    const match = url.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
    if (match) return `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}`;
  }

  return url.href;
}

/** Descarga una partida desde una URL (de compartir o directa) y la carga. */
export async function loadSaveFromUrl(input: string) {
  const url = normalizeSaveUrl(input);
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    // Sin conexión, o el servidor no permite descargarlo desde otra web (CORS).
    throw new SaveLoadError('NETWORK');
  }
  if (!response.ok) throw new SaveLoadError('HTTP', response.status);
  storeSaveFromXml(await response.text());
}

export async function loadDefaultSave() {
  if (hasSave()) return;
  const response = await fetch(DEFAULT_SAVE_URL);
  if (!response.ok) return;
  storeSaveFromXml(await response.text());
}

// Un hijo único sale como objeto (no array) y uno vacío como "": usa toArray() al leerlo.
function xml2json(xml: Document | Element): any {
  if (xml.children.length === 0) return xml.textContent;

  const obj: any = {};
  for (const item of Array.from(xml.children)) {
    const nodeName = item.nodeName;
    if (obj[nodeName] === undefined) {
      obj[nodeName] = xml2json(item);
    } else {
      if (!Array.isArray(obj[nodeName])) obj[nodeName] = [obj[nodeName]];
      obj[nodeName].push(xml2json(item));
    }
  }
  return obj;
}

export function toArray<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

// ---------------------------------------------------------------------------
// Ubicaciones y mapa
// ---------------------------------------------------------------------------

function getLocations(): any[] {
  const save = getSave();
  if (!save) return [];
  return toArray(save.locations?.GameLocation);
}

function findLocation(name: string): any {
  return getLocations().find(location => location?.name === name);
}

// Animal house interiors (Coop/Barn/Shed, including upgrade tiers) aren't listed
// among the top-level GameLocations — they live nested under their Building entry.
function findIndoorBuilding(uniqueName: string): any {
  for (const location of getLocations()) {
    for (const building of toArray<any>(location.buildings?.Building)) {
      if (building.indoors?.uniqueName === uniqueName) return building.indoors;
    }
  }
  return undefined;
}

function hasVisualContent(location: any): boolean {
  if (!location) return false;
  if (typeof location.objects === 'object') return true;
  if (location.buildings?.Building) return true;
  if (typeof location.furniture === 'object') return true;
  if (location.largeTerrainFeatures?.LargeTerrainFeature || location.resourceClumps?.ResourceClump) return true;
  if (fieldOfficeVisuals(location).length > 0) return true;
  return toArray(location.terrainFeatures?.item).length > 0;
}

export function resolveLocationName(name: string): string | undefined {
  return getLocations()
    .map(location => location?.name as string)
    .find(locationName => locationName?.toLowerCase() === name.toLowerCase());
}

function getBuildingEntryLocation(spriteType: string): string | undefined {
  const core = spriteType.replace('building/', '').replace(/^(Deluxe_|Big_)/, '').toLowerCase();
  const alias = BUILDING_ENTRY_ALIASES[core];
  return alias ? resolveLocationName(alias) : undefined;
}

export function getLocationNames(): string[] {
  const names = getLocations()
    .filter(location => hasVisualContent(location))
    .map(location => location.name as string);

  return Array.from(new Set(names)).sort((a, b) => {
    const priorityA = PRIORITY_LOCATIONS.indexOf(a);
    const priorityB = PRIORITY_LOCATIONS.indexOf(b);
    if (priorityA !== -1 || priorityB !== -1) {
      return (priorityA === -1 ? 999 : priorityA) - (priorityB === -1 ? 999 : priorityB);
    }
    return a.localeCompare(b);
  });
}

function spriteName(name: string): string {
  return spriteKey(name);
}

/** Los 8 espantapájaros raros se llaman todos «Rarecrow»: su número sale del id (Data/BigCraftables). */
const RARECROWS: Record<string, number> = { 110: 1, 113: 2, 126: 3, 136: 4, 137: 5, 138: 6, 139: 7, 140: 8 };

/** Sprite de un objeto puesto en el mapa: por su nombre, salvo los espantapájaros raros, por su id. */
function objectSprite(obj: any): string {
  const name = obj.name ?? obj.Name;
  const rare = name === 'Rarecrow' ? RARECROWS[String(obj.itemId ?? obj.parentSheetIndex)] : undefined;
  return 'item/' + spriteName(rare ? 'Rarecrow_' + rare : name);
}

/**
 * El cartel de un estanque (FishPond.draw): el cartel que le pusiste (sign, un objeto como el cartel de
 * madera) en su esquina de abajo a la izquierda, el pez que vive en él (fishType) a escala 3 sobre la
 * tabla, un poco más abajo si solo cabe uno, y cuántos hay con las cifras diminutas si caben varios.
 * Todo en píxeles del juego desde la esquina de abajo del estanque (bottom).
 */
function fishPondSign(building: any): VisualEntity[] {
  const x = Number(building.tileX), bottom = Number(building.tileY) + Number(building.tilesHigh);
  const z = bottom - 1;
  const out: VisualEntity[] = [];
  const sign = building.sign?.Object;
  if (sign && typeof sign === 'object') {
    out.push({ spriteType: objectSprite(sign), label: sign.name ?? sign.Name, tileX: x + 2 / 16, tileY: bottom - 8 / 16 - 1, width: 1, z });
  }
  const type = building.fishType;
  const fishId = String((typeof type === 'object' ? (type?.int ?? type?.string) : type) ?? '');
  const fish = OBJECT_NAMES[fishId];
  if (!fish) return out;
  const max = Number(building.maxOccupants);
  const fishTop = -135 / 4 + (max === 1 ? 6 / 4 : 0);
  out.push({ spriteType: 'item/' + spriteName(fish), label: fish, tileX: x + 15 / 64, tileY: bottom + (fishTop + 12) / 16 - 1, width: 12 / 16, z });
  const count = Number(building.currentOccupants);
  if (max > 1 && count >= 0) {
    // Utility.drawTinyDigits a escala 3: cifras de 5×7 (ui/digits.png) seguidas, de 15/4 px del juego.
    const url = asset('assets/ui/digits.png');
    const left = (40 + (count < 10 ? 8 : 0)) / 4;
    String(count).split('').forEach((d, i) => out.push({
      spriteType: 'ui/digit', label: fish, width: 15 / 64, z,
      tileX: x + (left + i * 15 / 4) / 16, tileY: bottom + (-24 + 21 / 4) / 16 - 1,
      layers: [{ url, x: Number(d) * 5, y: 0, w: 5, h: 7, sheetW: 50, sheetH: 7 }],
    }));
  }
  return out;
}

/**
 * Lo que enseña un cartel (Sign.draw): su displayItem con drawInMenu a 0,75, sobre la tabla. El
 * centro del icono queda en el medio de la casilla y 8/64 por encima de ella (los distintos
 * displayType solo lo corren 1 px); cabe en una caja de 3/4 de casilla (12 px de 16). Los objetos
 * grandes (16×32) ocupan esa caja de alto y la mitad de ancho.
 */
function signItemVisual(obj: any, tileX: number, tileY: number): VisualEntity | null {
  const item = obj.displayItem;
  const name = item && typeof item === 'object' ? (item.name ?? item.Name) : undefined;
  if (typeof name !== 'string') return null;
  const w = item.bigCraftable === 'true' ? 0.375 : 0.75, h = 0.75;
  return {
    spriteType: objectSprite(item), label: itemName(item), width: w,
    tileX: tileX + 0.5 - w / 2, tileY: tileY - 0.125 + h / 2 - 1, z: tileY,
  };
}

export function getLocationVisual(name: string): LocationVisual {
  const location = findLocation(name) ?? findIndoorBuilding(name);

  const visual: LocationVisual = {
    name,
    displayName: location?.name ?? name,
    isFarm: name === 'Farm',
    buildings: [],
    items: [],
    terrains: [],
    chests: [],
    solution: [],
    patches: [],
    minX: 0,
    minY: 0,
    maxX: 20,
    maxY: 15,
  };

  if (!location) return visual;

  for (const entry of toArray<any>(location.terrainFeatures?.item)) {
    const feature = entry?.value?.TerrainFeature;
    if (!feature) continue;

    const tileX = Number(entry.key.Vector2.X);
    const tileY = Number(entry.key.Vector2.Y);

    if (feature.grassType !== undefined) {
      const grass = grassSprite(feature, treeSeason(location.name));
      if (grass) visual.terrains.push({ spriteType: grass, tileX: tileX - 0.25, tileY, width: 1.5 });
    } else if (feature.whichFloor !== undefined) {
      visual.terrains.push({ spriteType: 'floor/' + feature.whichFloor, tileX, tileY, width: 1 });
    } else if (feature.crop !== undefined || feature.state !== undefined) { // HoeDirt, con o sin cultivo
      visual.terrains.push({ spriteType: 'terrain/tilled-land', tileX, tileY, width: 1 });
      const frame = typeof feature.crop === 'object' ? cropFrame(feature.crop, tileX, tileY) : null;
      if (frame) visual.terrains.push({ spriteType: 'terrain/crops', tileX, tileY, width: 1, frame });
    } else if ((feature.treeType || feature.treeId) && feature.stump !== 'true') {
      const tree = treeVisual(feature, treeSeason(location.name));
      if (tree) visual.terrains.push({ ...tree, tileX: tileX + tree.tileX, tileY: tileY + tree.tileY, flip: feature.flipped === 'true' });
    }
  }

  // Arbustos (los únicos LargeTerrainFeature): el fondo del mapa no los lleva.
  for (const feature of toArray<any>(location.largeTerrainFeatures?.LargeTerrainFeature)) {
    const bush = bushVisual(feature, location);
    if (bush) visual.terrains.push(bush);
  }

  // Tocones, troncos, rocas grandes y cultivos gigantes.
  for (const clump of toArray<any>(location.resourceClumps?.ResourceClump)) {
    const visualClump = clumpVisual(clump);
    if (visualClump) visual.terrains.push(visualClump);
  }

  visual.items.push(...fieldOfficeVisuals(location));
  visual.patches = [...locationPatches(name, location), ...grandpaCandles(name, location)];
  visual.items.push(...locationSprites(name, location));

  for (const building of toArray<any>(location.buildings?.Building)) {
    const spriteType = 'building/' + spriteName(building.buildingType);
    // Building.getSourceRect: el invernadero sale en ruinas hasta que la granja lo tiene desbloqueado.
    const broken = building.buildingType === 'Greenhouse' && location.greenhouseUnlocked !== undefined && !isTrue(location.greenhouseUnlocked);
    visual.buildings.push({
      spriteType: broken ? 'building/Greenhouse_Broken' : spriteType,
      tileX: Number(building.tileX),
      tileY: Number(building.tileY) + Number(building.tilesHigh) - 1,
      width: Number(building.tilesWide),
      entryLocation: building.indoors?.uniqueName ?? getBuildingEntryLocation(spriteType),
      label: String(building.buildingType ?? ''),
    });
    if (building.buildingType === 'Fish Pond') visual.items.push(...fishPondSign(building));
  }

  if (typeof location.objects === 'object') {
    for (const entry of toArray<any>(location.objects?.item)) {
      const obj = entry?.value?.Object;
      if (!obj) continue;

      const tileX = Number(obj.tileLocation.X);
      const tileY = Number(obj.tileLocation.Y);
      const isChest = obj.items !== undefined || obj.chestType !== undefined;
      // El recolector automático guarda lo recogido en un cofre interno (heldObject).
      const isGrabber = !isChest && obj.heldObject?.items !== undefined;

      if (isChest || isGrabber) {
        visual.chests.push(chestVisual(obj, isGrabber ? obj.heldObject : obj, tileX, tileY));
      } else if (obj.requiredItem !== undefined || obj.pedestalType !== undefined) {
        const pedestal = pedestalVisual(obj, tileX, tileY);
        visual.items.push(...pedestal.items);
        if (pedestal.solution) visual.solution.push(pedestal.solution);
      } else {
        visual.items.push({ spriteType: objectSprite(obj), tileX, tileY, width: 1, label: obj.name ?? obj.Name });
        const shown = signItemVisual(obj, tileX, tileY);
        if (shown) visual.items.push(shown);
        // Maceta (IndoorPot): su cultivo se dibuja encima, subido 3/8 de casilla (Crop.drawWithOffset).
        const potCrop = obj.hoeDirt?.crop;
        const frame = potCrop && typeof potCrop === 'object' ? cropFrame(potCrop, tileX, tileY) : null;
        if (frame) visual.terrains.push({ spriteType: 'terrain/crops', tileX, tileY: tileY - 0.375, width: 1, frame, z: tileY });
        // O un arbusto de té: IndoorPot.draw lo pinta en la casilla de la maceta, subido 24/64.
        const potBush = obj.bush && typeof obj.bush === 'object' ? bushVisual({ ...obj.bush, tilePosition: { X: tileX, Y: tileY } }, location) : null;
        if (potBush) visual.terrains.push({ ...potBush, tileY: tileY - 0.375, z: tileY });
      }
    }
  }

  // Museo: cada pieza donada (artefacto o mineral) en su pedestal. museumPieces es casilla → id.
  for (const entry of toArray<any>(location.museumPieces?.item)) {
    const name = museumPieceName(entry?.value?.string ?? entry?.value?.int);
    const at = entry?.key?.Vector2;
    if (!name || !at) continue;
    // LibraryMuseum.draw sube la pieza 12 px (de 64): asoma sobre el pedestal.
    visual.items.push({
      spriteType: 'item/' + spriteName(name), label: name, width: 1,
      tileX: Number(at.X), tileY: Number(at.Y) - 12 / 64, z: Number(at.Y),
    });
  }

  for (const furniture of toArray<any>(location.furniture?.Furniture)) {
    visual.items.push(...furnitureVisuals(furniture));
    // furniture_type 4 = cómoda; vacía no trae heldItems.
    if (furniture.heldItems !== undefined || furniture.furniture_type === '4') {
      const storage = storageVisual(furniture);
      if (storage) visual.chests.push(storage);
    }
  }

  // La nevera de la casa: su sitio sale del mapa y la partida lo guarda en fridgePosition
  // (0, 0 si aún no se ha calculado, como en la casa de la isla sin visitar).
  const fridgeAt = location.fridgePosition;
  if (location.fridge && typeof location.fridge === 'object' && fridgeAt && Number(fridgeAt.X) + Number(fridgeAt.Y) > 0) {
    visual.chests.push(chestVisual(location.fridge, location.fridge, Number(fridgeAt.X), Number(fridgeAt.Y)));
  }

  const allTiles = [...visual.buildings, ...visual.items, ...visual.terrains, ...visual.chests];
  if (allTiles.length > 0) {
    visual.minX = Math.min(...allTiles.map(t => t.tileX));
    visual.minY = Math.min(...allTiles.map(t => t.tileY));
    visual.maxX = Math.max(...allTiles.map(t => t.tileX + t.width));
    visual.maxY = Math.max(...allTiles.map(t => t.tileY + 1));
  }

  return visual;
}

// ---------------------------------------------------------------------------
// Árboles (en la hoja atlas/trees.png, generada por scripts/make-tree-sprites.mjs; ver map-sprites.ts)
// ---------------------------------------------------------------------------

/** treeType de los árboles silvestres → sprite. 10-12 son los de la lluvia verde. */
const WILD_TREES: Record<string, string> = {
  '1': 'oak', '2': 'maple', '3': 'pine', '6': 'palm', '7': 'mushroom', '8': 'mahogany', '9': 'palm',
  '10': 'oak', '11': 'maple', '12': 'pine', '13': 'mystic',
};
/** treeId de los frutales → sprite. */
const FRUIT_TREES: Record<string, string> = {
  '628': 'cherry', '629': 'apricot', '630': 'orange', '631': 'peach', '632': 'pomegranate', '633': 'apple',
  '69': 'banana', '835': 'mango',
};
const SEASONAL_TREES = new Set(['oak', 'maple', 'pine', 'mahogany', ...Object.values(FRUIT_TREES)]);
const SEASONS = ['spring', 'summer', 'fall', 'winter'];

/** El invernadero y la isla no tienen estaciones: sus árboles se ven como en verano. */
function treeSeason(locationName: string): string {
  return /^(Greenhouse|Island|Desert)/.test(locationName ?? '') ? 'summer' : currentSeason();
}

/**
 * Sprite y colocación de un árbol según su fase. tileX/tileY son desplazamientos respecto a su
 * casilla: los adultos ocupan 3 casillas de ancho centradas en ella y bajan media casilla (el tronco).
 */
function treeVisual(feature: any, season: string): Omit<VisualEntity, 'entryLocation'> | null {
  const stage = Number(feature.growthStage ?? 0);
  const big = (sprite: string) => ({ spriteType: 'tree/' + sprite, tileX: -1, tileY: 0.5, width: 3 });
  const small = (sprite: string, width = 1) => ({ spriteType: 'tree/' + sprite, tileX: (1 - width) / 2, tileY: 0, width });

  const fruit = FRUIT_TREES[String(feature.treeId ?? '')];
  if (fruit) {
    // Los frutales usan el mismo lienzo en todas las fases: el plantón ya va abajo y centrado.
    if (stage < 4) return big(`${fruit}-${stage + 1}`);
    // La 1.6 guarda cada fruta como un <fruit>; las partidas antiguas, la cuenta en fruitsOnTree.
    const fruits = toArray<any>(feature.fruit).filter(f => f && typeof f === 'object').length || Number(feature.fruitsOnTree) || 0;
    const hasFruit = fruits > 0 && season !== 'winter';
    return big(hasFruit ? `${fruit}-fruit` : `${fruit}-${season}`);
  }

  const wild = WILD_TREES[String(feature.treeType ?? '')];
  if (!wild) return null;
  if (wild === 'palm') {
    if (stage >= 5) return big('palm');
    return small(stage === 0 ? 'palm-1' : 'palm-2', 0.75);
  }
  if (stage >= 5) return big(SEASONAL_TREES.has(wild) ? `${wild}-${season}` : wild);
  // 0 semilla, 1 brote, 2 plantón, 3-4 arbusto (este ya sobresale un poco).
  const sprite = `${wild}-${Math.min(stage, 3) + 1}`;
  return stage >= 3 ? small(sprite, 1.25) : small(sprite);
}

/**
 * Peana (ItemPedestal), como las cuatro del santuario de las gemas de la isla: la peana y, encima,
 * la gema que tenga puesta (heldObject). Las partidas antiguas la llaman «House Plant», así que el
 * sprite es siempre el de la peana. La gema se apoya en el cuenco de arriba (filas 6-14 de los 32 px).
 */
function pedestalVisual(obj: any, tileX: number, tileY: number): { items: VisualEntity[]; solution?: VisualEntity } {
  const gem = (item: any): VisualEntity | undefined => {
    const name = item && typeof item === 'object' ? (item.name ?? item.Name) : null;
    if (typeof name !== 'string') return undefined;
    return { spriteType: 'item/' + spriteName(name), label: name, tileX, tileY: tileY - 1.25, width: 1, z: tileY, onPedestal: true };
  };
  const items: VisualEntity[] = [{ spriteType: 'item/Item_Pedestal', label: 'Item Pedestal', tileX, tileY, width: 1 }];
  const held = gem(obj.heldObject);
  if (held) items.push(held);
  // requiredItem es la gema que pide el pájaro de esa peana (la solución).
  return { items, solution: gem(obj.requiredItem) };
}

/** Recorte de un sprite de atlas/map-extras.png (scripts/make-terrain-sprites.mjs). */
function extraSprite(key: string): SheetSprite[] | null {
  const sprite = sheetSprite(MAP_EXTRAS_SHEET, key);
  return sprite ? [sprite] : null;
}

/**
 * Oficina de campo de la isla: IslandFieldOffice.draw pinta cada colección cuando está completa (el
 * esqueleto grande, la serpiente, el murciélago y la rana), y las dos plantas de la encuesta. Cada
 * pieza: [campo, sprite, esquina en casillas (la del juego más su desplazamiento en píxeles), nombre].
 */
const FIELD_OFFICE_PIECES: [string, string, number, number, string?][] = [
  ['centerSkeletonRestored', 'skeleton', 3, 4 + 4 / 16, 'Fossilized Skull'],
  ['snakeRestored', 'snake', 1, 5, 'Snake Skull'],
  ['batRestored', 'bat', 2.5 + 1 / 16, 2.7 + 1 / 16, 'Mummified Bat'],
  ['frogRestored', 'frog', 6 + 9 / 16, 2 + 10 / 16, 'Mummified Frog'],
  ['plantsRestoredLeft', 'plant-left', 1, 4 - 7 / 16],
  ['plantsRestoredRight', 'plant-right', 7 + 8 / 16, 3 + 3 / 16],
];

function fieldOfficeVisuals(location: any): VisualEntity[] {
  if (location?.piecesDonated === undefined) return [];
  const out: VisualEntity[] = [];
  for (const [field, key, x, y, label] of FIELD_OFFICE_PIECES) {
    if (String(location[field]) !== 'true') continue;
    const layers = extraSprite('field-office-' + key);
    if (!layers) continue;
    const { w, h } = layers[0];
    // La entidad se apoya en el borde inferior de su casilla: tileY es el fondo del dibujo menos 1.
    out.push({ spriteType: 'field-office/' + key, layers, label, tileX: x, tileY: y + h / 16 - 1, width: w / 16 });
  }
  // El juego no pinta nada de una colección a medias. Aquí, cada pieza ya donada de una colección sin
  // completar se ve con su icono donde va el conjunto: las del animal grande sobre la mesa del centro
  // y las de la serpiente sobre el mostrador de la izquierda.
  const donated = toArray<any>(location.piecesDonated).map(value => String(value) === 'true');
  for (const [restored, pieces] of FIELD_OFFICE_LOOSE) {
    if (String(location[restored]) === 'true') continue;
    for (const [index, name, x, bottom] of pieces) {
      if (!donated[index]) continue;
      out.push({ spriteType: 'item/' + spriteName(name), label: name, tileX: x, tileY: bottom - 1, width: 0.75 });
    }
  }
  return out;
}

/**
 * Piezas de piecesDonated (el orden de FieldOfficeMenu.getPieceIndexForDonationItem) de las dos
 * colecciones con varias piezas: [índice, objeto, x, borde inferior], en casillas, iconos de 3/4.
 */
const FIELD_OFFICE_LOOSE: [string, [number, string, number, number][]][] = [
  ['centerSkeletonRestored', [
    [3, 'Fossilized Tail', 3.375, 6.35], [4, 'Fossilized Spine', 4.125, 6.35], [5, 'Fossilized Skull', 4.875, 6.35],
    [0, 'Fossilized Leg', 3.375, 7.05], [1, 'Fossilized Ribs', 4.125, 7.05], [2, 'Fossilized Leg', 4.875, 7.05],
  ]],
  ['snakeRestored', [
    [8, 'Snake Skull', 1.125, 5.9], [7, 'Snake Vertebrae', 1.125, 6.65], [6, 'Snake Vertebrae', 1.125, 7.4],
  ]],
];

/**
 * Un arbusto, recortado de terrain/bushes.png como Bush.setUpSourceRect: size 0 pequeño, 1 mediano,
 * 2 grande, 3 arbusto de té, 4 arbusto de nueces doradas; tileSheetOffset 1 es en flor o con fruta.
 * Ocupa (tamaño efectivo + 1) casillas de ancho desde su casilla y su base es el borde inferior de esa
 * casilla, en todos los tamaños.
 */
const BUSH_SHEET = { url: () => asset('assets/terrain/bushes.png'), w: 128, h: 352 };

function bushVisual(feature: any, location: any): VisualEntity | null {
  const at = feature?.tilePosition;
  if (feature?.size === undefined || !at) return null;
  const size = Number(feature.size);
  const offset = Number(feature.tileSheetOffset ?? 0);
  const town = feature.townBush === 'true';
  const inPot = String(feature.inPot?.boolean ?? feature.inPot) === 'true';
  // Bush.GetCosmeticSeason: el mediano sigue la estación del sitio; los demás se ven de primavera bajo
  // techo (invernadero, la isla, en maceta dentro de casa).
  const sheltered = /^(Greenhouse|Island)/.test(location.name ?? '') || (inPot && location.isOutdoors !== 'true');
  const season = SEASONS.indexOf(size === 1 ? treeSeason(location.name) : sheltered ? 'spring' : currentSeason());

  let rect: [number, number, number, number];
  switch (size) {
    case 0: rect = [season * 32 + offset * 16, 224, 16, 32]; break;
    case 1: {
      if (town) { rect = [season * 32, 96, 32, 32]; break; }
      const n = season * 64 + offset * 32;
      rect = [n % BUSH_SHEET.w, Math.floor(n / BUSH_SHEET.w) * 48, 32, 48];
      break;
    }
    case 2:
      rect = town && season <= 1 ? [48, 176, 48, 48]
        : season <= 1 ? [0, 128, 48, 48] : season === 2 ? [48, 128, 48, 48] : [0, 176, 48, 48];
      break;
    case 3: {
      const age = Math.max(0, daysPlayed() - Number(feature.datePlanted ?? 0));
      const x = Math.min(2, Math.floor(age / 10)) * 16 + offset * 16 + (season % 2) * 64;
      rect = [x, season < 2 ? 256 : 288, 16, 32];
      break;
    }
    case 4: rect = [offset * 32, 320, 32, 32]; break;
    default: return null;
  }
  const [x, y, w, h] = rect;
  return {
    spriteType: 'terrain/bush', tileX: Number(at.X), tileY: Number(at.Y), width: w / 16,
    flip: feature.flipped === 'true',
    layers: [{ url: BUSH_SHEET.url(), x, y, w, h, sheetW: BUSH_SHEET.w, sheetH: BUSH_SHEET.h }],
  };
}

/** Días jugados (para la edad de los arbustos de té): stats.Values en 1.6, stats.daysPlayed antes. */
function daysPlayed(): number {
  const stats = getSave()?.player?.stats;
  const entry = toArray<any>(stats?.Values?.item).find(item => item?.key?.string === 'daysPlayed');
  return Number(entry?.value?.unsignedInt ?? entry?.value?.int ?? stats?.daysPlayed ?? stats?.DaysPlayed) || 0;
}

/** Partidas anteriores a la 1.6: el cultivo gigante solo trae el id de su objeto (parentSheetIndex). */
const LEGACY_GIANT_CROPS: Record<string, string> = { '190': 'Cauliflower', '254': 'Melon', '276': 'Pumpkin' };

/**
 * Un ResourceClump: los de 2×2 de Maps/springobjects (tocón, tronco, meteorito, rocas) desde su casilla,
 * y los cultivos gigantes (giant-<Id> de Data/GiantCrops; GiantCrop.draw), que asoman una casilla por encima.
 */
function clumpVisual(clump: any): VisualEntity | null {
  const at = clump?.tile;
  if (!at) return null;
  const tileX = Number(at.X), tileY = Number(at.Y);
  const index = String(clump.parentSheetIndex ?? '');
  const giantId = clump.Id ?? clump.id ?? (clump.which !== undefined ? LEGACY_GIANT_CROPS[index] : undefined);
  const giant = giantId ? extraSprite('giant-' + giantId) : null;
  if (giant) {
    const { w, h } = giant[0];
    // Dibujado una casilla por encima de la suya: el fondo queda en tile.Y + h/16 - 1.
    return { spriteType: 'terrain/giant-crop', tileX, tileY: tileY + h / 16 - 2, width: w / 16, layers: giant };
  }
  const layers = extraSprite('clump-' + index);
  if (!layers) return null;
  const width = Number(clump.width) || 2, height = Number(clump.height) || 2;
  return { spriteType: 'terrain/clump-' + index, tileX, tileY: tileY + height - 1, width, layers };
}

/** Id de una pieza del museo → nombre (artefactos y minerales de farmer-data). */
let museumNames: Map<string, string> | undefined;
function museumPieceName(id: unknown): string | undefined {
  museumNames ??= new Map([...MUSEUM_ARTIFACTS, ...MUSEUM_MINERALS].map(p => [p.id, p.name]));
  return museumNames.get(String(id ?? ''));
}

/** furniture_type: 0 silla, 1 banco, 2 sofá, 3 sillón (con parte delantera), 12 alfombra, 15 cama. */
const SEATS = new Set([0, 1, 2, 3]);
const RUG = 12;
const BED = 15;

/**
 * Un mueble colocado y lo que tenga encima. La partida guarda el recorte que se ve (sourceRect, ya
 * girado) y la caja que ocupa en el suelo (boundingBox, en píxeles de 64 por casilla): el dibujo se
 * apoya en el borde inferior de esa caja y sobresale hacia arriba, como en Furniture.draw.
 */
function furnitureVisuals(furniture: any): VisualEntity[] {
  if (furniture.topIndex !== undefined) return cactusVisual(furniture);
  const rect = furniture.sourceRect;
  const box = furniture.boundingBox;
  if (!rect || !box) return [];
  const [x, y, w, h] = [rect.X, rect.Y, rect.Width, rect.Height].map(Number);
  const [bx, by, bw, bh] = [box.X, box.Y, box.Width, box.Height].map(Number);
  if (![x, y, w, h, bx, by, bw, bh].every(Number.isFinite) || w <= 0 || h <= 0) return [];

  const type = Number(furniture.furniture_type);
  const sheet = FURNITURE_SHEET[String(furniture.itemId ?? furniture.parentSheetIndex)] ?? 'furniture';
  const layer = (name: string, sx: number): SheetSprite | null => {
    const size = FURNITURE_SHEET_SIZE[name];
    return size ? { url: asset(`assets/furniture/${name}.png`), x: sx, y, w, h, sheetW: size[0], sheetH: size[1] } : null;
  };
  const layers = [
    layer(sheet, x),
    // La cama tiene la manta en el recorte de al lado; los asientos, sus brazos en la hoja «Front».
    type === BED ? layer(sheet, x + w) : null,
    SEATS.has(type) && FURNITURE_FRONT.has(sheet) ? layer(sheet + 'Front', x) : null,
  ].filter((l): l is SheetSprite => l !== null);
  if (layers.length === 0) return [];

  const tileY = (by + bh) / 64 - 1;
  const out: VisualEntity[] = [{
    spriteType: 'furniture/' + sheet,
    label: furniture.name ?? furniture.Name,
    tileX: bx / 64,
    tileY,
    width: w / 16,
    layers,
    flip: furniture.flipped === 'true',
    z: type === RUG ? 0 : undefined,
  }];

  // Lo que hay encima de una mesa: centrado en la caja, 85 px por encima del centro (32 si va bajo).
  const held = furniture.heldObject;
  const heldName = held && typeof held === 'object' ? (held.name ?? held.Name) : null;
  if (typeof heldName === 'string') {
    const lift = furniture.drawHeldObjectLow === 'true' ? 32 : 85;
    out.push({
      spriteType: 'item/' + spriteName(heldName),
      label: heldName,
      tileX: (bx + bw / 2 - 32) / 64,
      tileY: (by + bh / 2 - lift) / 64,
      width: 1,
      z: Math.floor(tileY),
    });
  }
  return out;
}

/**
 * Cactus aleatorio (RandomizedPlantFurniture): tres piezas de 16×16 de FreeCactuses.png apiladas,
 * cada una numerada desde su zona de la hoja (8 por fila): la punta desde la fila 0 (topIndex),
 * el cuerpo desde la 3 (middleIndex) y la maceta desde la 6 (bottomIndex). La maceta va delante.
 */
function cactusVisual(furniture: any): VisualEntity[] {
  const box = furniture.boundingBox;
  const [bx, by, bh] = [box?.X, box?.Y, box?.Height].map(Number);
  const size = FURNITURE_SHEET_SIZE.FreeCactuses;
  if (![bx, by, bh].every(Number.isFinite) || !size) return [];
  const index = (field: any) => Number(field?.int ?? field) || 0;
  // El cuerpo se mete 6 px en la maceta (su borde empieza a media altura de la pieza): 42 px en total.
  const HEIGHT = 42;
  const piece = (i: number, top: number): SheetSprite => ({
    url: asset('assets/furniture/FreeCactuses.png'),
    x: (i % 8) * 16, y: Math.floor(i / 8) * 16, w: 16, h: 16, sheetW: size[0], sheetH: size[1],
    band: { top: top / HEIGHT, height: 16 / HEIGHT },
  });
  return [{
    spriteType: 'furniture/FreeCactuses',
    label: furniture.name ?? 'Cactus',
    tileX: bx / 64,
    tileY: (by + bh) / 64 - 1,
    width: 1,
    aspect: 16 / HEIGHT,
    layers: [piece(index(furniture.topIndex), 0), piece(24 + index(furniture.middleIndex), 16), piece(48 + index(furniture.bottomIndex), 26)],
  }];
}

/**
 * Fila de la hierba en TerrainFeatures/grass según grassType (Grass.loadSprite): la normal (1)
 * cambia con la estación y la azul (7) también.
 */
function grassSprite(feature: any, season: string): string | null {
  const type = Number(feature.grassType);
  const s = SEASONS.indexOf(season);
  const ROW: Record<number, number> = { 1: [0, 20, 40, 80][s] ?? 0, 2: 60, 3: 80, 4: 100, 5: 120, 7: 160 + 20 * Math.max(s, 0) };
  const row = ROW[type];
  if (row === undefined) return null;
  const tufts = Math.min(4, Math.max(1, Number(feature.numberOfWeeds ?? 4) || 4));
  return `terrain/grass-${row}-${tufts}`;
}

/**
 * Fotograma del cultivo, como Crop.getSourceRect: cada cultivo ocupa media fila de crops.png
 * (8 fotogramas de 16×32). El 0 es la semilla, luego una por fase; los que vuelven a dar fruto
 * usan el 6 (con fruto) y el 7 (sin él). La semilla alterna dos dibujos según la casilla.
 */
function cropFrame(crop: any, tileX: number, tileY: number): SheetFrame | null {
  if (crop.forageCrop === 'true') return null; // cebolleta y jengibre: no salen de crops.png
  const row = Number(crop.rowInSpriteSheet);
  if (!Number.isFinite(row)) return null;
  const number = tileX * 7 + tileY * 11;
  const sheetY = Math.floor(row / 2) * 32;
  const half = row % 2 !== 0 ? 128 : 0;
  const flip = crop.flip === 'true';
  if (crop.dead === 'true') return { x: 192 + (number % 4) * 16, y: 384, flip };

  const phase = Number(crop.currentPhase ?? 0);
  const grown = crop.fullGrown === 'true';
  const base = grown ? (Number(crop.dayOfCurrentPhase ?? 0) <= 0 ? 6 : 7) : phase + 1;
  const shown = !grown && phase === 0 && number % 2 === 0 ? 0 : base;
  const frame: SheetFrame = { x: Math.min(240, shown * 16 + half), y: sheetY, flip };

  // Las flores ya crecidas llevan los pétalos en el fotograma siguiente, teñidos con su color.
  const lastPhase = toArray(crop.phaseDays?.int).length - 1;
  const tint = crop.tintColor;
  if (Number(tint?.A ?? 0) > 0 && phase === lastPhase) {
    const color = '#' + [tint.R, tint.G, tint.B].map(v => Number(v).toString(16).padStart(2, '0')).join('');
    frame.tint = { x: (base + 1) * 16 + half, color };
  }
  return frame;
}

// ---------------------------------------------------------------------------
// Fondos de mapa (public/assets/locations/, generados por scripts/make-map-images.mjs)
// ---------------------------------------------------------------------------

/** whichFarm → mapa. El 7 es una granja «mod»; la única del juego base es Meadowlands (Farm_Ranching). */
const FARM_MAPS = ['Farm', 'Farm_Fishing', 'Farm_Foraging', 'Farm_Mining', 'Farm_Combat', 'Farm_FourCorners', 'Farm_Island', 'Farm_Ranching'];
/** Mapas que cambian con la estación (hay uno por estación: <mapa>_spring.webp...). */
const SEASONAL_MAPS = new Set([...FARM_MAPS, 'Backwoods', 'Beach', 'BusStop', 'Forest', 'Mountain', 'Railroad', 'Summit', 'Town', 'Tunnel', 'Woods']);
/** Ubicación de la partida → mapa, cuando no se llaman igual. */
const LOCATION_MAPS: Record<string, string> = {
  IslandWest: 'Island_W', IslandEast: 'Island_E', IslandNorth: 'Island_N', IslandSouth: 'Island_S',
  IslandSouthEast: 'Island_SE', IslandShrine: 'Island_Shrine', IslandFieldOffice: 'Island_FieldOffice',
  IslandHut: 'Island_Hut', IslandFarmCave: 'Island_FarmCave', IslandSecret: 'Island_Secret', CaptainRoom: 'Island_CaptainRoom',
  DesertFestival: 'Desert-Festival', BeachNightMarket: 'Beach', Trailer_Big: 'Trailer_big',
};
/** Interiores de edificios de la granja (Building.buildingType → mapa). */
const BUILDING_MAPS: Record<string, string> = {
  Barn: 'Barn', 'Big Barn': 'Barn2', 'Deluxe Barn': 'Barn3', Coop: 'Coop', 'Big Coop': 'Coop2', 'Deluxe Coop': 'Coop3',
  Shed: 'Shed', 'Big Shed': 'Shed2', 'Slime Hutch': 'SlimeHutch',
};

function currentSeason(): string {
  const save = getSave();
  const season = String(save?.currentSeason ?? SEASONS[Number(save?.player?.seasonForSaveGame ?? 0)] ?? 'spring').toLowerCase();
  return SEASONS.includes(season) ? season : 'spring';
}

function mapForLocation(name: string): string | null {
  const save = getSave();
  if (name === 'Farm') {
    const which = Number(save?.whichFarm ?? 0);
    return FARM_MAPS[which] ?? 'Farm';
  }
  if (name === 'FarmHouse') return ['FarmHouse', 'FarmHouse1', 'FarmHouse2', 'FarmHouse3'][Math.min(3, houseUpgradeLevel())];
  if (name === 'CommunityCenter') {
    const mail = new Set(toArray<any>(save?.player?.mailReceived?.string).map(String));
    if (mail.has('JojaMember')) return 'CommunityCenter_Joja';
    return mail.has('ccIsComplete') ? 'CommunityCenter_Refurbished' : 'CommunityCenter_Ruins';
  }
  if (/^Cellar\d*$/.test(name)) return 'Cellar';
  for (const location of getLocations()) {
    for (const building of toArray<any>(location.buildings?.Building)) {
      if (building.indoors?.uniqueName === name) return BUILDING_MAPS[building.buildingType] ?? null;
    }
  }
  return LOCATION_MAPS[name] ?? name;
}

/** URL del fondo de una ubicación, en la estación de la partida. Puede no existir: el mapa usa el suelo esquemático. */
export function locationBackgroundUrl(name: string): string | null {
  const map = mapForLocation(name);
  if (!map) return null;
  return asset(`assets/locations/${map}${SEASONAL_MAPS.has(map) ? '_' + currentSeason() : ''}.webp`);
}

// ---------------------------------------------------------------------------
// Lo desbloqueado: cambios de mapa (map-patches.ts) y lo que las ubicaciones pintan sueltos
// ---------------------------------------------------------------------------

/** Un trozo de mapa ya cambiado que va encima del fondo: [x, y, ancho, alto] en casillas. */
export interface MapPatch {
  tileX: number;
  tileY: number;
  w: number;
  h: number;
  sprite: SheetSprite;
  /** Sus capas Front y AlwaysFront solas: el juego las pinta encima de todo (el tejado tapa el arbusto de detrás). */
  front?: SheetSprite;
}

interface Progress {
  mail: Set<string>;
  worldState: Set<string>;
  events: Set<string>;
  days: number;
}

function saveProgress(): Progress {
  const save = getSave();
  const farmers = [save?.player, ...toArray<any>(save?.farmhands?.Farmer)].filter(Boolean);
  return {
    mail: new Set(toArray<any>(save?.player?.mailReceived?.string).map(String)),
    worldState: new Set(toArray<any>(save?.worldStateIDs?.string).map(String)),
    events: new Set(farmers.flatMap(f => [...toArray<any>(f.eventsSeen?.int), ...toArray<any>(f.eventsSeen?.string)]).map(String)),
    days: daysPlayed(),
  };
}

const isTrue = (value: unknown) => String(value) === 'true';
const shortcuts = (p: Progress) => p.mail.has('communityUpgradeShortcuts');
const stumpFixed = (p: Progress, loc: any) => isTrue(loc.stumpFixed) || p.worldState.has('forestStumpFixed');

/**
 * Cuándo pone el juego cada cambio de map-patches.ts (el MakeMapModifications de cada ubicación),
 * en el orden en que los aplica.
 */
const MAP_PATCH_RULES: Record<string, [string, (p: Progress, location: any) => boolean][]> = {
  Beach: [
    ['bridge', (p, loc) => isTrue(loc.bridgeFixed) || p.worldState.has('beachBridgeFixed')],
    ['shortcuts', shortcuts],
  ],
  Mountain: [
    ['bridge', p => p.mail.has('ccCraftsRoom')],
    ['treehouse', p => p.mail.has('leoMoved')],
    ['shortcuts', shortcuts],
  ],
  Forest: [
    ['raccoon-house', stumpFixed],
    ['raccoon-stump', (p, loc) => !stumpFixed(p, loc) && p.mail.has('raccoonTreeFallen')],
    ['sewer-clean', p => p.worldState.has('trashBearDone')],
    ['shortcuts', shortcuts],
  ],
  Town: [
    ['cc-refurbished', p => p.mail.has('ccIsComplete') || p.mail.has('JojaMember')],
    ['special-orders', p => p.days >= 58],
    ['trash-gone', p => p.worldState.has('trashBearDone')],
    ['theater-joja', p => p.mail.has('ccMovieTheater') && p.mail.has('ccMovieTheaterJoja')],
    ['theater', p => p.mail.has('ccMovieTheater') && !p.mail.has('ccMovieTheaterJoja')],
    ['joja-destroyed', p => !p.mail.has('ccMovieTheater') && p.events.has('191393')],
    ['joja-door', p => !p.mail.has('ccMovieTheater') && p.events.has('191393') && p.mail.has('abandonedJojaMartAccessible')],
    ['pam-house', p => p.mail.has('pamHouseUpgrade')],
    ['shortcuts', shortcuts],
  ],
  Railroad: [
    ['witch-statue-gone', (p, loc) => isTrue(loc.witchStatueGone) || p.mail.has('witchStatueGone')],
    ['summit', p => p.mail.has('Farm_Eternal')],
  ],
  IslandNorth: [
    ['bridge-broken', (_, loc) => !isTrue(loc.bridgeFixed)],
    ['bridge-repaired', (_, loc) => isTrue(loc.bridgeFixed)],
    ['trader', (_, loc) => isTrue(loc.traderActivated)],
  ],
  IslandWest: [
    ['farmhouse', (_, loc) => isTrue(loc.farmhouseRestored)],
    ['mailbox', (_, loc) => isTrue(loc.farmhouseRestored) && isTrue(loc.farmhouseMailbox)],
    ['obelisk', (_, loc) => isTrue(loc.farmObelisk)],
  ],
  IslandSouth: [['resort', (_, loc) => isTrue(loc.resortRestored)]],
  // No cambia el mapa: la taquilla, encima del barco cuando está (locationSprites).
  BoatTunnel: [['ticket-machine', p => boatFixed(p)]],
};

/** Los cambios de map-patches.ts que la partida tiene puestos en esta ubicación, en el orden del juego. */
function activePatchIds(name: string, location: any): string[] {
  const rules = MAP_PATCH_RULES[name];
  if (!rules || !location) return [];
  const progress = saveProgress();
  return rules.filter(([, applies]) => applies(progress, location)).map(([id]) => id);
}

/** Los trozos de mapa que la partida tiene cambiados en esta ubicación, en el orden del juego. */
function locationPatches(name: string, location: any): MapPatch[] {
  const map = mapForLocation(name);
  const sheet = map ? MAP_PATCHES[map] : undefined;
  if (!map || !sheet) return [];
  const url = asset(`assets/locations/patches/${map}${sheet.seasonal ? '_' + currentSeason() : ''}.webp`);
  const cut = (x: number, y: number, w: number, h: number): SheetSprite => ({ url, x, y, w: w * 16, h: h * 16, sheetW: sheet.w, sheetH: sheet.h });
  return activePatchIds(name, location).flatMap(id => (sheet.patches[id] ?? []).map(([tileX, tileY, w, h, x, y, fx, fy]) => ({
    tileX, tileY, w, h, sprite: cut(x, y, w, h), front: fx === undefined ? undefined : cut(fx, fy!, w, h),
  })));
}

/**
 * Farm.addGrandpaCandles: tantas velas encendidas como la nota del abuelo (grandpaScore, 0-4), alrededor
 * del altar (GrandpaShrineLocation del mapa: (14, 9) en Meadowlands, (8, 7) en las demás). CANDLES es la
 * esquina de cada vela en píxeles desde la casilla del altar. La vela mide 2×5 y la llama 6×7, a escala
 * real (make-terrain-sprites.mjs la ensancha a par): apoya en su punta, con 2 px a cada lado.
 * Van como trozos de mapa, pintados dentro del fondo: sueltas, Chromium encajaba cada pieza diminuta en
 * píxeles enteros por separado, y con zoom no entero unas velas salían más grandes o corridas un píxel.
 */
function grandpaCandles(name: string, location: any): MapPatch[] {
  if (name !== 'Farm') return [];
  const score = Math.min(4, Number(location.grandpaScore ?? 0));
  const [sx, sy] = mapForLocation('Farm') === 'Farm_Ranching' ? [14, 9] : [8, 7];
  const CANDLES = [[-11, -11], [-6, -26], [21, -26], [26, -11]];
  const candle = sheetSprite(MAP_EXTRAS_SHEET, 'grandpa-candle'), flame = sheetSprite(MAP_EXTRAS_SHEET, 'grandpa-flame');
  if (!candle || !flame) return [];
  return CANDLES.slice(0, score).flatMap(([cx, cy]) => [
    { tileX: sx + cx / 16, tileY: sy + cy / 16, w: 2 / 16, h: 5 / 16, sprite: candle },
    { tileX: sx + (cx - 2) / 16, tileY: sy + (cy - 7) / 16, w: 6 / 16, h: 7 / 16, sprite: flame },
  ]);
}

/**
 * Lo que el draw() de algunas ubicaciones pinta encima del mapa: el autobús (siempre está en la
 * parada), el desprendimiento de la montaña (hasta el día 5), la roca de la vía del tren (hasta el
 * 31), la roca del lago (hasta completar la pecera), la roca de la cueva de la isla norte, su puente
 * colgante, el barco de Willy en la isla y el puesto del mercader del desierto. [sprite, x, casilla de abajo, ancho, z, nombre].
 */
function locationSprites(name: string, location: any): VisualEntity[] {
  const progress = saveProgress();
  const pieces: [string, number, number, number, number?, string?][] = [];
  if (name === 'BusStop') pieces.push(['bus', 21, 9, 8, 9, 'Bus'], ['bus-door', 22, 9, 1, 9]);
  if (name === 'Mountain') {
    if (progress.days < 5) pieces.push(['landslide', 50, 8, 3, 8, 'Landslide']);
    if (progress.days < 31) pieces.push(['railroad-block', 8, 4, 4, 4, 'Boulder']);
    if (!progress.mail.has('ccFishTank')) pieces.push(['ore-boulder', 46.75, 4.8125, 39 / 16, 0, 'Boulder']);
  }
  if (name === 'IslandNorth') {
    pieces.push(['suspension-bridge', 38, 39, 6, 39]);
    if (!isTrue(location.caveOpened)) pieces.push(['island-boulder', 21, 48, 2, 47, 'Boulder']);
  }
  if (name === 'IslandSouth') {
    pieces.push(['willys-boat', 14, 49, 6, 42, 'Boat'], ['willys-boat-front', 14, 49, 6, 46, 'Boat'], ['willys-boat-anchor', 18.5, 43, 2, 27]);
  }
  // Desert.draw: el autobús en (17, 24) y su puerta abierta.
  if (name === 'Desert') pieces.push(['bus', 17, 27, 8, 27, 'Bus'], ['bus-door-desert', 18, 27, 1, 27]);
  // Desert.resetLocalState: el puesto del mercader en (33, 18.625), 208×101 px, y el mercader en
  // (41.4375, 22.125), que no está del 15 al 17 de invierno (IsTravelingDesertMerchantHere).
  if (name === 'Desert') {
    pieces.push(['desert-trader', 33, 18.625 + 101 / 16 - 1, 13, 20, 'Desert Trader']);
    const day = Number(getSave()?.dayOfMonth ?? 0);
    if (!(currentSeason() === 'winter' && day >= 15 && day <= 17)) pieces.push(['desert-merchant', 41.4375, 22.125 + 26 / 16 - 1, 20 / 16, 20, 'Desert Trader']);
  }
  // BoatTunnel.draw: el barco arreglado en (3.25, 2.25) y su borda de delante.
  if (name === 'BoatTunnel' && boatFixed(progress)) {
    pieces.push(['tunnel-boat', 3.25, 8.625, 156 / 16, 2, 'Boat'], ['tunnel-boat-front', 3.75, 7.25, 8, 8, 'Boat']);
  }
  // ParrotPlatform: el andén va de (x-1, y-4) con 68 px de alto; la parte de delante, a la altura del loro.
  if (parrotsOpen(progress)) {
    for (const [loc, x, y, open] of PARROTS) {
      if (loc === name && (!open || open(progress))) pieces.push(['parrot-platform', x - 1, y - 0.75, 3, 0, 'Parrot Express'], ['parrot-platform-front', x - 1, y - 0.75, 3, y]);
    }
  }
  return pieces.flatMap(([key, tileX, tileY, width, z, label]) => {
    const layers = extraSprite(key);
    return layers ? [{ spriteType: 'extra/' + key, layers, tileX, tileY, width, z, label }] : [];
  });
}

export interface LocationExit {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Ubicación de la partida a la que lleva. */
  to: string;
  /**
   * Medio de transporte con varios destinos (la vagoneta, el loro exprés): las salidas con el mismo
   * rectángulo y el mismo medio se ofrecen juntas en un menú.
   */
  via?: 'minecart' | 'parrot';
}

type Rect = [x: number, y: number, w: number, h: number];
const hasAny = (p: Progress, ...mail: string[]) => mail.some(m => p.mail.has(m));

/** Vagonetas (Data/Minecarts, red «Default»): dónde está cada una y cuándo se puede ir a ella. */
const MINECARTS: [location: string, rect: Rect, open?: (p: Progress) => boolean][] = [
  ['BusStop', [14, 2, 3, 2]],
  ['Mine', [11, 9, 2, 2]],
  ['Town', [105, 78, 3, 2]],
  // La cantera, con su puente arreglado.
  ['Mountain', [124, 10, 3, 2], p => hasAny(p, 'ccCraftsRoom', 'jojaCraftsRoom')],
];

/** Andenes del loro exprés (ParrotPlatform.GetDestinations): la casilla del loro; el andén ocupa x-1..x+1. */
const PARROTS: [location: string, x: number, y: number, open?: (p: Progress) => boolean][] = [
  ['IslandNorth', 60, 17],
  ['IslandNorth', 5, 49, p => p.mail.has('Island_UpgradeBridge')],
  ['IslandWest', 74, 10],
  ['IslandEast', 28, 29],
  ['IslandSouth', 6, 32],
];
const parrotsOpen = (p: Progress) => p.mail.has('Island_UpgradeParrotPlatform');

/** Obeliscos de la granja (Building.doAction → la ubicación de destino). */
const OBELISKS: Record<string, string> = {
  'Earth Obelisk': 'Mountain', 'Water Obelisk': 'Beach', 'Desert Obelisk': 'Desert', 'Island Obelisk': 'IslandSouth',
};

/**
 * Viajes que el juego resuelve en su código y no en el mapa: [rectángulo, destino, cuándo].
 * El autobús al desierto (la taquilla y el propio autobús, con la cámara acorazada del centro
 * cívico), el de vuelta, el barco de Willy a la isla y de vuelta, y la puerta de Qi en la isla
 * (IslandWest.checkAction, con 101 nueces encontradas).
 */
const TRAVELS: Record<string, [Rect, string, ((p: Progress) => boolean)?][]> = {
  BusStop: [[[17, 11, 1, 1], 'Desert', busOpen], [[21, 6, 8, 4], 'Desert', busOpen]],
  Desert: [[[17, 24, 8, 4], 'BusStop']],
  BoatTunnel: [[[4, 9, 1, 1], 'IslandSouth', boatFixed], [[3, 2, 10, 7], 'IslandSouth', boatFixed]],
  IslandSouth: [[[14, 40, 6, 9], 'BoatTunnel']],
  IslandWest: [[[20, 22, 1, 1], 'QiNutRoom', () => Number(getSave()?.goldenWalnutsFound ?? 0) - 1 >= 100]],
};
function busOpen(p: Progress) { return hasAny(p, 'ccVault', 'jojaVault'); }
function boatFixed(p: Progress) { return p.mail.has('willyBoatFixed'); }

/** Vagonetas, loro exprés, autobús, barco y obeliscos de esta ubicación. */
function travelExits(name: string, location: any): (readonly [number, number, number, number, string, LocationExit['via']?])[] {
  const p = saveProgress();
  const out: (readonly [number, number, number, number, string, LocationExit['via']?])[] = [];
  for (const [rect, to, open] of TRAVELS[name] ?? []) if (!open || open(p)) out.push([...rect, to]);

  const cart = MINECARTS.find(([loc]) => loc === name);
  if (cart && hasAny(p, 'ccBoilerRoom', 'jojaBoilerRoom') && (!cart[2] || cart[2](p))) {
    for (const [to, , open] of MINECARTS) if (to !== name && (!open || open(p))) out.push([...cart[1], to, 'minecart']);
  }

  if (parrotsOpen(p)) {
    for (const [loc, x, y, open] of PARROTS) {
      if (loc !== name || (open && !open(p))) continue;
      const targets = new Set(PARROTS.filter(([to, , , o]) => to !== name && (!o || o(p))).map(([to]) => to));
      for (const to of targets) out.push([x - 1, y - 3, 3, 3, to, 'parrot']);
    }
  }

  for (const building of toArray<any>(location?.buildings?.Building)) {
    const to = OBELISKS[building.buildingType];
    if (!to) continue;
    const [x, y, w, h] = [building.tileX, building.tileY, building.tilesWide, building.tilesHigh].map(Number);
    out.push([x, y, w, h, to]);
  }
  return out;
}

/**
 * Salidas pulsables de una ubicación (puertas y bordes del mapa, de map-warps.ts, y los viajes de
 * travelExits()), solo las que llevan a una ubicación que existe en la partida.
 */
export function locationExits(name: string): LocationExit[] {
  const map = mapForLocation(name);
  if (!map) return [];
  // Las puertas que ponen o quitan los cambios de mapa desbloqueados (la casa de la isla, el cine, el Joja abandonado...).
  const location = findLocation(name);
  const changes = MAP_PATCHES[map]?.exits ?? {};
  const active = activePatchIds(name, location).map(id => changes[id]).filter(Boolean);
  const removed = active.flatMap(c => c.remove);
  const inside = ([x, y, w, h, to]: readonly [number, number, number, number, string]) =>
    removed.some(([px, py, pto]) => pto === to && px >= x && py >= y && px < x + w && py < y + h);
  const warps: (readonly [number, number, number, number, string, LocationExit['via']?])[] = [
    ...(MAP_WARPS[map] ?? []).filter(w => !inside(w)), ...active.flatMap(c => c.add), ...travelExits(name, location),
  ];
  return warps.flatMap(([x, y, w, h, target, via]) => {
    const to = resolveLocationName(target);
    return to && to !== name ? [{ x, y, w, h, to, via }] : [];
  });
}

/** Nivel de mejora de la casa (0-3): cada mejora añade habitaciones y cambia el fondo. */
export function houseUpgradeLevel(): number {
  return Number(getSave()?.player?.houseUpgradeLevel ?? 0);
}

// ---------------------------------------------------------------------------
// Amistad y objetos
// ---------------------------------------------------------------------------

/** Corazones (0-10) a partir de los puntos de amistad. */
export function friendshipHearts(points: number | string | undefined): number {
  return Math.min(10, Math.max(0, Math.round(Number(points ?? 0) / 274.9)));
}

/** Las baratijas (1.6) se guardan con su id de Data/Trinkets como nombre; su nombre en inglés es el del objeto. */
const TRINKET_NAMES: Record<string, string> = {
  BasiliskPaw: 'Basilisk Paw', FairyBox: 'Fairy Box', FrogEgg: 'Frog Egg', GoldenSpur: 'Golden Spur',
  IceRod: 'Ice Rod', MagicHairDye: 'Magic Hair Gel', MagicQuiver: 'Magic Quiver', ParrotEgg: 'Parrot Egg',
};

/** El nombre en inglés de un objeto de la partida (las baratijas, traducidas de su id). */
export function itemName(item: any): string {
  const name = String(item?.name ?? item?.Name ?? '');
  return TRINKET_NAMES[name] ?? name;
}

/** Lo que lleva puesto el granjero, hueco a hueco (null si está vacío). La baratija es el primer `trinketItem`. */
export function equippedItems(player: any): { slot: EquipSlot; item: any | null }[] {
  const slots: [EquipSlot, any][] = [
    ['HAT', player?.hat], ['SHIRT', player?.shirtItem], ['PANTS', player?.pantsItem], ['BOOTS', player?.boots],
    ['LEFT_RING', player?.leftRing], ['RIGHT_RING', player?.rightRing],
    ['TRINKET', toArray<any>(player?.trinketItem).find(item => typeof item === 'object')],
  ];
  return slots.map(([slot, item]) => ({ slot, item: typeof item === 'object' && item?.name ? item : null }));
}
export type EquipSlot = 'HAT' | 'SHIRT' | 'PANTS' | 'BOOTS' | 'LEFT_RING' | 'RIGHT_RING' | 'TRINKET';

/**
 * Busca por nombre interno (inglés). `extraMatch` permite casar también por otro nombre,
 * p. ej. la traducción al español. Con la búsqueda vacía devuelve todos los objetos.
 */
export function searchItem(query: string, extraMatch?: (name: string) => boolean): { total: number; hits: ItemHit[] } {
  const normalized = query.trim().toLowerCase();
  const save = getSave();
  if (!save) return { total: 0, hits: [] };

  const hits: ItemHit[] = [];

  const visit = (node: any, ctx: SearchContext) => {
    if (node == null) return;

    if (Array.isArray(node)) {
      for (const entry of node) visit(entry, ctx);
      return;
    }

    if (typeof node !== 'object') return;

    const name = typeof (node.Name ?? node.name) === 'string' ? itemName(node) : undefined;
    const stack = node.Stack ?? node.stack;
    const isItemStack = typeof name === 'string' && stack !== undefined && !isNaN(Number(stack));

    if (isItemStack && (!normalized || name.toLowerCase().includes(normalized) || extraMatch?.(name))) {
      hits.push({
        name,
        quantity: Number(stack),
        quality: Number(node.quality ?? node.Quality ?? 0),
        locationName: ctx.locationName,
        container: ctx.container,
        tileX: ctx.tileX,
        tileY: ctx.tileY,
      });
    }

    let nextCtx = ctx;

    const tileLocation = node.tileLocation ?? node.TileLocation;
    const isChestLike = node.items !== undefined || node.chestType !== undefined;
    if (isChestLike && tileLocation) {
      const isFridge = node.fridge === 'true' || node.fridge === true;
      nextCtx = {
        ...ctx,
        container: isFridge ? 'Nevera' : 'Cofre',
        tileX: Number(tileLocation.X),
        tileY: Number(tileLocation.Y),
      };
    }

    if (typeof node.name === 'string' && node.terrainFeatures !== undefined) {
      nextCtx = { locationName: node.name, container: 'Suelo', tileX: undefined, tileY: undefined };
    }

    for (const key of Object.keys(node)) {
      visit(node[key], nextCtx);
    }
  };

  if (save.player?.items) {
    visit(save.player.items, { locationName: '', container: 'Inventario' });
  }
  // Lo que lleva puesto (los anillos combinados llevan dentro los suyos, que también salen).
  visit(equippedItems(save.player).map(({ item }) => item), { locationName: '', container: 'Equipado' });

  visit(save.locations?.GameLocation, { locationName: '', container: 'Suelo' });

  const total = hits.reduce((sum, hit) => sum + hit.quantity, 0);
  return { total, hits };
}

// ---------------------------------------------------------------------------
// Isla Jengibre
// ---------------------------------------------------------------------------

export function getGoldenWalnutReport(): GoldenWalnutReport | null {
  const save = getSave();
  if (!save) return null;

  const collected = new Set(toArray<any>(save.collectedNutTracker?.string).map(String));
  const limited = new Map<string, number>(
    toArray<any>(save.limitedNutDrops?.item)
      .map(entry => [String(entry?.key?.string), Number(entry?.value?.int ?? 0)] as [string, number]),
  );
  const coconutCracked = save.goldenCoconutCracked === 'true';
  const jojaParrotUsed = save.activatedGoldenParrot === 'true';

  const sources: WalnutStatus[] = WALNUT_SOURCES.map(source => {
    let found = 0;
    if (jojaParrotUsed) found = source.count;
    else if (source.check === 'tracker') found = collected.has(source.id) ? source.count : 0;
    else if (source.check === 'limited') found = Math.min(limited.get(source.id) ?? 0, source.count);
    else if (source.check === 'coconut') found = coconutCracked ? source.count : 0;
    return { ...source, found, missing: source.count - found };
  });

  const mail = new Set(toArray<any>(save.player?.mailReceived?.string).map(String));
  const upgrades = ISLAND_UPGRADES.map(upgrade => ({ ...upgrade, unlocked: mail.has('Island_' + upgrade.id) }));

  const found = Math.min(Number(save.goldenWalnutsFound ?? 0), TOTAL_GOLDEN_WALNUTS);
  const remaining = TOTAL_GOLDEN_WALNUTS - found;

  return {
    visitedIsland: mail.has('Visited_Island') || found > 0,
    inHand: Number(save.goldenWalnuts ?? 0),
    found,
    total: TOTAL_GOLDEN_WALNUTS,
    remaining,
    sources,
    upgrades,
    jojaParrotUsed,
    jojaParrotCost: jojaParrotUsed ? 0 : remaining * JOJA_PARROT_COST_PER_WALNUT,
    money: Number(save.player?.money ?? 0),
  };
}
