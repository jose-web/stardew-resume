import { OBJECT_NAMES } from './object-ids';
import { friendshipHearts, getGoldenWalnutReport, getSave, toArray } from './save-game';
import {
  MONSTER_GOALS, OBELISK_TYPES, PERFECTION_COOKING_IDS, PERFECTION_CRAFTING_NAMES, PERFECTION_FISH_IDS,
  PERFECTION_SHIPPED_IDS, PERFECTION_VILLAGERS, SKILL_LEVEL_KEYS, STARDROP_FLAGS,
} from './perfection-data';

export type PerfectionCategoryId =
  'shipped' | 'obelisks' | 'goldClock' | 'monsters' | 'friends' | 'farmerLevel'
  | 'stardrops' | 'cooking' | 'crafting' | 'fish' | 'walnuts';

/** Una línea del detalle de una categoría. `key` es una clave i18n (o un nombre propio si `raw`). */
export interface PerfectionDetail {
  key: string;
  raw?: boolean;
  params?: Record<string, string | number>;
  done: boolean;
  /** Si la línea es un objeto: su nombre interno (para el icono y el nombre traducido). */
  item?: string;
  /** Si la línea es un vecino: su nombre (para su cara). */
  npc?: string;
  /** Cuántos faltan en esa línea (las nueces por zona). */
  left?: number;
}

/** Lo que falta de una lista de ids de objeto, como líneas con su icono. */
function missingObjects(ids: readonly string[], has: (id: string) => boolean): PerfectionDetail[] {
  return ids.filter(id => !has(id)).map(id => {
    const name = OBJECT_NAMES[id] ?? id;
    return { key: name, raw: true, item: name, done: false };
  });
}

export interface PerfectionCategory {
  id: PerfectionCategoryId;
  count: number;
  total: number;
  /** Peso de la categoría en el 100 %. */
  weight: number;
  /** Puntos conseguidos (0..weight). */
  earned: number;
  missing: number;
  details: PerfectionDetail[];
}

export interface PerfectionReport {
  categories: PerfectionCategory[];
  waivers: number;
  /** Porcentaje total, ya con las exenciones; máximo 100. */
  total: number;
}

export interface MonsterTally {
  /** Nombre interno del monstruo (clave en specificMonstersKilled). */
  id: string;
  kills: number;
  goal?: { id: string; done: number; target: number };
}

export interface SkullCavernReport {
  /** Planta más profunda de la caverna (0 si no ha entrado). */
  deepestFloor: number;
  timesReachedMineBottom: number;
  hasSkullKey: boolean;
  doorUnlocked: boolean;
  qiChallengeComplete: boolean;
  qiGems: number;
  stats: {
    iridiumFound: number;
    prismaticShardsFound: number;
    diamondsFound: number;
    geodesCracked: number;
    rocksCrushed: number;
    staircasesCrafted: number;
    bombsCrafted: number;
    monstersKilled: number;
    timesUnconscious: number;
  };
  monsters: MonsterTally[];
  sandyHearts: number;
  desertFestival: boolean;
  bombBookRead: boolean;
}

const WEIGHTS: Record<PerfectionCategoryId, number> = {
  shipped: 15, obelisks: 4, goldClock: 10, monsters: 10, friends: 11, farmerLevel: 5,
  stardrops: 10, cooking: 10, crafting: 10, fish: 10, walnuts: 5,
};

/** Monstruos que solo (o casi solo) aparecen en la Caverna Calavera. */
const SKULL_CAVERN_MONSTERS = [
  'Serpent', 'Haunted Skull', 'Pepper Rex', 'Carbon Ghost', 'Iridium Bat', 'Iridium Crab', 'Royal Serpent', 'Mummy',
];

const TOTAL_GOLDEN_WALNUTS = 130;
const MINES_BOTTOM = 120;

export function getPerfection(): PerfectionReport | null {
  const save = getSave();
  if (!save) return null;
  const player = save.player;

  const shipped = readIdSet(player?.basicShipped);
  const fish = readIdSet(player?.fishCaught);
  const cooked = readCountMap(player?.recipesCooked);
  const crafted = readCountMap(player?.craftingRecipes);
  const mail = readMail(player);
  const kills = readKills(player);
  const friendship = readFriendshipPoints(player);
  const farmBuildings = new Set(readFarmBuildingTypes());

  const goals = MONSTER_GOALS.map(goal => ({
    goal, done: goal.monsters.reduce((sum, monster) => sum + (kills.get(monster) ?? 0), 0),
  }));
  const levels = SKILL_LEVEL_KEYS.map(key => ({ key, level: Math.min(10, Number(player?.[key] ?? 0)) }));
  const walnuts = Number(save.goldenWalnutsFound ?? 0);

  const categories: Omit<PerfectionCategory, 'weight' | 'earned' | 'missing'>[] = [
    {
      id: 'shipped',
      count: PERFECTION_SHIPPED_IDS.filter(id => shipped.has(id)).length,
      total: PERFECTION_SHIPPED_IDS.length,
      details: missingObjects(PERFECTION_SHIPPED_IDS, id => shipped.has(id)),
    },
    {
      id: 'obelisks',
      count: OBELISK_TYPES.filter(type => farmBuildings.has(type)).length,
      total: OBELISK_TYPES.length,
      details: OBELISK_TYPES.map(type => ({ key: 'PERFECTION.OBELISK.' + type.replace(' ', '_'), done: farmBuildings.has(type) })),
    },
    {
      id: 'goldClock',
      count: farmBuildings.has('Gold Clock') ? 1 : 0,
      total: 1,
      details: [{ key: 'PERFECTION.GOLD_CLOCK_COST', done: farmBuildings.has('Gold Clock') }],
    },
    {
      id: 'monsters',
      count: goals.filter(g => g.done >= g.goal.target).length,
      total: goals.length,
      details: goals
        .sort((a, b) => Number(b.done >= b.goal.target) - Number(a.done >= a.goal.target))
        .map(g => ({ key: 'MONSTER_GOAL.' + g.goal.id, params: { done: g.done, target: g.goal.target }, done: g.done >= g.goal.target })),
    },
    {
      id: 'friends',
      count: PERFECTION_VILLAGERS.filter(([name, max]) => (friendship.get(name) ?? 0) >= max * 250).length,
      total: PERFECTION_VILLAGERS.length,
      details: PERFECTION_VILLAGERS
        .filter(([name, max]) => (friendship.get(name) ?? 0) < max * 250)
        .map(([name, max]) => ({ name, max, hearts: Math.floor((friendship.get(name) ?? 0) / 250) }))
        .sort((a, b) => (b.hearts / b.max) - (a.hearts / a.max))
        .map(v => ({ key: `${v.name} ${v.hearts}/${v.max}`, raw: true, done: false, npc: v.name })),
    },
    {
      id: 'farmerLevel',
      count: levels.reduce((sum, l) => sum + l.level, 0),
      total: levels.length * 10,
      details: levels.map(l => ({ key: 'PERFECTION.SKILL.' + l.key, params: { n: l.level }, done: l.level >= 10 })),
    },
    {
      id: 'stardrops',
      count: STARDROP_FLAGS.filter(flag => mail.has(flag)).length,
      total: STARDROP_FLAGS.length,
      details: [...STARDROP_FLAGS]
        .sort((a, b) => Number(mail.has(b)) - Number(mail.has(a)))
        .map(flag => ({ key: 'PERFECTION.STARDROP.' + flag, done: mail.has(flag) })),
    },
    {
      id: 'cooking',
      count: PERFECTION_COOKING_IDS.filter(id => (cooked.get(id) ?? 0) > 0).length,
      total: PERFECTION_COOKING_IDS.length,
      details: missingObjects(PERFECTION_COOKING_IDS, id => (cooked.get(id) ?? 0) > 0),
    },
    {
      id: 'crafting',
      count: PERFECTION_CRAFTING_NAMES.filter(name => (crafted.get(name) ?? 0) > 0).length,
      total: PERFECTION_CRAFTING_NAMES.length,
      details: PERFECTION_CRAFTING_NAMES.filter(name => !((crafted.get(name) ?? 0) > 0))
        .map(name => ({ key: name, raw: true, item: name, done: false })),
    },
    {
      id: 'fish',
      count: PERFECTION_FISH_IDS.filter(id => fish.has(id)).length,
      total: PERFECTION_FISH_IDS.length,
      details: missingObjects(PERFECTION_FISH_IDS, id => fish.has(id)),
    },
    {
      id: 'walnuts',
      count: Math.min(walnuts, TOTAL_GOLDEN_WALNUTS),
      total: TOTAL_GOLDEN_WALNUTS,
      details: walnutDetails(),
    },
  ];

  const full = categories.map(category => {
    const weight = WEIGHTS[category.id];
    const earned = weight * Math.min(1, category.count / category.total);
    const details = category.details.length > 0 || category.count >= category.total
      ? category.details
      : [{ key: 'PERFECTION.LEFT.' + category.id, params: { n: category.total - category.count }, done: false }];
    return { ...category, details, weight, earned, missing: weight - earned };
  });

  const waivers = Number(save.perfectionWaivers ?? 0);
  const total = Math.min(100, full.reduce((sum, c) => sum + c.earned, 0) + waivers);
  return { categories: full, waivers, total };
}

/** Nueces que faltan, por zona de la isla (el detalle de cada una está en la página de la isla). */
function walnutDetails(): PerfectionDetail[] {
  const report = getGoldenWalnutReport();
  if (!report || report.remaining <= 0) return [];
  const byArea = new Map<string, number>();
  for (const source of report.sources) {
    if (source.missing > 0) byArea.set(source.area, (byArea.get(source.area) ?? 0) + source.missing);
  }
  return [...byArea.entries()].sort((a, b) => b[1] - a[1])
    .map(([area, left]) => ({ key: 'WALNUTS.AREA.' + area, left, done: false }));
}

export function getSkullCavern(): SkullCavernReport | null {
  const save = getSave();
  if (!save) return null;
  const player = save.player;
  const mail = readMail(player);
  const kills = readKills(player);
  const crafted = readCountMap(player?.craftingRecipes);
  const stat = (key: string) => readStat(player, key);

  const goalByMonster = new Map<string, { id: string; target: number; done: number }>();
  for (const goal of MONSTER_GOALS) {
    const done = goal.monsters.reduce((sum, monster) => sum + (kills.get(monster) ?? 0), 0);
    for (const monster of goal.monsters) goalByMonster.set(monster, { id: goal.id, target: goal.target, done });
  }
  // Solo se muestra el objetivo en el monstruo que le da nombre, para no repetirlo.
  const goalOwner: Record<string, string> = { Serpent: 'Serpent', Mummy: 'Mummies', 'Pepper Rex': 'Pepper Rex' };

  return {
    deepestFloor: Math.max(0, Number(player?.deepestMineLevel ?? 0) - MINES_BOTTOM),
    timesReachedMineBottom: Number(player?.timesReachedMineBottom ?? 0),
    hasSkullKey: player?.hasSkullKey === 'true' || mail.has('HasSkullKey'),
    doorUnlocked: player?.hasUnlockedSkullDoor === 'true' || mail.has('HasUnlockedSkullDoor'),
    qiChallengeComplete: mail.has('QiChallengeComplete'),
    qiGems: Number(player?.qiGems ?? 0),
    stats: {
      iridiumFound: stat('iridiumFound'),
      prismaticShardsFound: stat('prismaticShardsFound'),
      diamondsFound: stat('diamondsFound'),
      geodesCracked: stat('geodesCracked'),
      rocksCrushed: stat('rocksCrushed'),
      staircasesCrafted: crafted.get('Staircase') ?? 0,
      bombsCrafted: (crafted.get('Bomb') ?? 0) + (crafted.get('Cherry Bomb') ?? 0) + (crafted.get('Mega Bomb') ?? 0),
      monstersKilled: stat('monstersKilled'),
      timesUnconscious: stat('timesUnconscious'),
    },
    monsters: SKULL_CAVERN_MONSTERS
      .map(id => {
        const goal = goalByMonster.get(id);
        const showGoal = goal && (goalOwner[id] !== undefined);
        return { id, kills: kills.get(id) ?? 0, goal: showGoal ? goal : undefined };
      })
      .sort((a, b) => b.kills - a.kills),
    sandyHearts: friendshipHearts(readFriendshipPoints(player).get('Sandy')),
    desertFestival: mail.has('DesertFestival'),
    bombBookRead: readStat(player, 'Book_Bombs') > 0,
  };
}

// --- utilidades sobre el XML convertido a JSON ---

export function readItems(container: any): any[] {
  return toArray<any>(container?.item).filter(item => typeof item === 'object');
}

export function readKey(item: any): string {
  return String(item?.key?.string ?? item?.key?.int ?? '').replace(/^\(O\)/, '');
}

export function readIdSet(container: any): Set<string> {
  return new Set(readItems(container).map(item => readKey(item)));
}

export function readCountMap(container: any): Map<string, number> {
  return new Map(readItems(container).map(item => [readKey(item), Number(item?.value?.int ?? 0)]));
}

export function readMail(player: any): Set<string> {
  return new Set(toArray<any>(player?.mailReceived?.string).map(String));
}

function readKills(player: any): Map<string, number> {
  return readCountMap(player?.stats?.specificMonstersKilled);
}

function readFriendshipPoints(player: any): Map<string, number> {
  return new Map(readItems(player?.friendshipData).map(item =>
    [String(item?.key?.string ?? ''), Number(item?.value?.Friendship?.Points ?? 0)]));
}

/** Lee un contador de stats: en 1.6 viven en stats.Values; en partidas antiguas, directamente en stats. */
export function readStat(player: any, key: string): number {
  const entry = readItems(player?.stats?.Values).find(item => item?.key?.string === key);
  const value = entry?.value?.unsignedInt ?? entry?.value?.int ?? player?.stats?.[key];
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function readFarmBuildingTypes(): string[] {
  const save = getSave();
  const farm = toArray<any>(save?.locations?.GameLocation).find(location => location?.name === 'Farm');
  return toArray<any>(farm?.buildings?.Building).map(building => String(building?.buildingType ?? ''));
}
