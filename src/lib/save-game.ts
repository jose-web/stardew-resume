import {
  ISLAND_UPGRADES, type IslandUpgrade, JOJA_PARROT_COST_PER_WALNUT, TOTAL_GOLDEN_WALNUTS,
  WALNUT_SOURCES, type WalnutSource,
} from './golden-walnut-data';

export interface VisualEntity {
  spriteType: string;
  tileX: number;
  tileY: number;
  width: number;
  entryLocation?: string;
}

export interface ChestContent {
  name: string;
  quantity: number;
  quality: number;
}

export interface ChestVisual extends VisualEntity {
  items: ChestContent[];
}

export interface LocationVisual {
  name: string;
  displayName: string;
  isFarm: boolean;
  buildings: VisualEntity[];
  items: VisualEntity[];
  terrains: VisualEntity[];
  chests: ChestVisual[];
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
  container: 'Inventario' | 'Nevera' | 'Cofre' | 'Suelo';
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

/** Convierte el XML de una partida a JSON, lo guarda y recarga la página. */
export function storeSaveFromXml(xmlText: string) {
  const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
  sessionStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(xml2json(xml)));
  location.reload();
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
  return name.replaceAll(' ', '_').replace('Rarecrow', 'Scarecrow');
}

export function itemSpriteName(name: string): string {
  return spriteName(name);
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
    minX: 0,
    minY: 0,
    maxX: 20,
    maxY: 15,
  };

  if (!location) return visual;

  for (const entry of toArray<any>(location.terrainFeatures?.item)) {
    const feature = entry?.value?.TerrainFeature;
    if (!feature || typeof feature.grassType === 'string') continue;

    const tileX = Number(entry.key.Vector2.X);
    const tileY = Number(entry.key.Vector2.Y);

    if (feature.whichFloor !== undefined) {
      visual.terrains.push({ spriteType: 'floor/' + feature.whichFloor, tileX, tileY, width: 1 });
    } else if (feature.crop) {
      visual.terrains.push({ spriteType: 'terrain/tilled-land', tileX, tileY, width: 1 });
    } else if (feature.treeType && feature.health === '10') {
      visual.terrains.push({ spriteType: 'tree/' + feature.treeType, tileX: tileX - 1, tileY: tileY + 0.5, width: 3 });
    }
  }

  for (const building of toArray<any>(location.buildings?.Building)) {
    const spriteType = 'building/' + spriteName(building.buildingType);
    visual.buildings.push({
      spriteType,
      tileX: Number(building.tileX),
      tileY: Number(building.tileY) + Number(building.tilesHigh) - 1,
      width: Number(building.tilesWide),
      entryLocation: building.indoors?.uniqueName ?? getBuildingEntryLocation(spriteType),
    });
  }

  if (typeof location.objects === 'object') {
    for (const entry of toArray<any>(location.objects?.item)) {
      const obj = entry?.value?.Object;
      if (!obj) continue;

      const tileX = Number(obj.tileLocation.X);
      const tileY = Number(obj.tileLocation.Y);
      const isChest = obj.items !== undefined || obj.chestType !== undefined;

      if (isChest) {
        visual.chests.push({
          spriteType: 'item/Chest',
          tileX,
          tileY,
          width: 1,
          items: toArray<any>(obj.items?.Item).map(item => ({
            name: item.Name ?? item.name,
            quantity: Number(item.Stack ?? item.stack ?? 1),
            quality: Number(item.quality ?? item.Quality ?? 0),
          })),
        });
      } else {
        visual.items.push({ spriteType: 'item/' + spriteName(obj.name ?? obj.Name), tileX, tileY, width: 1 });
      }
    }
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

    const name = node.Name ?? node.name;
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
    visit(save.player.items, { locationName: 'Inventario', container: 'Inventario' });
  }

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
