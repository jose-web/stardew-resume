import {
  ANY_FISH_NAMES, COOKING_RECIPES, FISH_INFO, MUSEUM_ARTIFACTS, MUSEUM_MINERALS, POWER_BOOKS,
  type FishInfo, type MuseumPiece, type RecipeSource,
} from './farmer-data';
import { PERFECTION_COOKING_IDS, PERFECTION_CRAFTING_NAMES, PERFECTION_FISH_IDS } from './perfection-data';
import { readCountMap, readIdSet, readItems, readMail, readStat } from './progress';
import { readFarmerLook, type FarmerLook } from './farmer-sprite';
import { getSave, searchItem, toArray } from './save-game';

export type SkillId = 'farming' | 'fishing' | 'foraging' | 'mining' | 'combat';
export type EquipSlot = 'HAT' | 'SHIRT' | 'PANTS' | 'BOOTS' | 'LEFT_RING' | 'RIGHT_RING';
export type ItemKind =
  'tool' | 'weapon' | 'fish' | 'crop' | 'mineral' | 'craft' | 'resource' | 'food' | 'artisan' | 'seed' | 'ring' | 'other';

export interface SkillStatus {
  id: SkillId;
  level: number;
  xp: number;
  /** XP total para el siguiente nivel (null en el 10). */
  nextXp: number | null;
  professions: { id: number; level: 5 | 10 }[];
}

export interface MasteryStatus {
  xp: number;
  level: number;
  /** XP donde empieza el nivel actual y donde acaba (null si ya están todos). */
  fromXp: number;
  nextXp: number | null;
  claimed: SkillId[];
}

export interface PetStatus {
  name: string;
  type: string;
  breed: number;
  friendship: number;
  loveLetter: boolean;
  adoption: boolean;
  timesPet: number;
}

export interface InventorySlot {
  name: string;
  quantity: number;
  quality: number;
  kind: ItemKind;
}

export interface CraftProgress {
  /** Recetas distintas hechas al menos una vez (lo que cuenta para la perfección). */
  done: number;
  total: number;
  known: number;
  /** Veces que se ha cocinado o fabricado algo. */
  made: number;
}

export type DishState = 'ready' | 'recipe' | 'ingredients';

export interface DishIngredient {
  name: string;
  /** -4/-5/-6: cualquier pez/huevo/leche. */
  anyOf?: 'FISH' | 'EGG' | 'MILK';
  quantity: number;
  have: number;
  /** Dónde está guardado, de más a menos. */
  places: string[];
}

export interface DishTodo {
  id: string;
  name: string;
  known: boolean;
  state: DishState;
  source: RecipeSource;
  ingredients: DishIngredient[];
}

export interface FishTodo extends FishInfo { id: string; }

export interface FarmerReport {
  name: string;
  farmName: string;
  year: number;
  health: number;
  maxStamina: number;
  daysPlayed: number;
  hoursPlayed: number;
  totalMoneyEarned: number;
  houseLevel: number;
  favoriteThing: string;
  equipment: { slot: EquipSlot; name: string | null }[];
  pet: PetStatus | null;
  skills: SkillStatus[];
  mastery: MasteryStatus | null;
  inventory: (InventorySlot | null)[];
  cooking: CraftProgress;
  crafting: CraftProgress;
  books: { id: string; name: string; read: boolean }[];
  todo: {
    dishes: DishTodo[];
    fish: FishTodo[];
    secretNotes: { missing: number[]; total: number };
    journalScraps: { missing: number[]; total: number };
    artifacts: { done: number; total: number; missing: MuseumPiece[] };
    minerals: { done: number; total: number; missing: MuseumPiece[] };
  };
  stats: { key: string; value: number }[];
  /** Aspecto para la vista previa (farmer-sprite.ts). */
  look: FarmerLook | null;
}

/** Orden de la partida en experiencePoints y en el número de profesión (id / 6). */
const SKILL_SAVE_ORDER: SkillId[] = ['farming', 'fishing', 'foraging', 'mining', 'combat'];
/** Orden de la pestaña de habilidades del juego. */
const SKILL_UI_ORDER: SkillId[] = ['farming', 'mining', 'foraging', 'fishing', 'combat'];
const LEVEL_FIELD: Record<SkillId, string> = {
  farming: 'farmingLevel', fishing: 'fishingLevel', foraging: 'foragingLevel', mining: 'miningLevel', combat: 'combatLevel',
};
/** XP total para alcanzar cada nivel (1..10). */
const SKILL_XP = [100, 380, 770, 1300, 2150, 3300, 4800, 6900, 10000, 15000];
const MASTERY_XP = [10000, 25000, 45000, 70000, 100000];

const SECRET_NOTES = 27;
const JOURNAL_SCRAPS = 11;

const EGGS = ['Egg', 'Large Egg', 'Brown Egg', 'Large Brown Egg', 'Duck Egg', 'Void Egg', 'Golden Egg', 'Ostrich Egg', 'Dinosaur Egg'];
const MILKS = ['Milk', 'Large Milk', 'Goat Milk', 'L. Goat Milk', 'Large Goat Milk'];
const ANY_OF: Record<string, { key: DishIngredient['anyOf']; names: readonly string[] }> = {
  '-4': { key: 'FISH', names: ANY_FISH_NAMES },
  '-5': { key: 'EGG', names: EGGS },
  '-6': { key: 'MILK', names: MILKS },
};

/** Contadores del «diario de estadísticas». Los que llevan + se suman. */
const STAT_KEYS = [
  'stepsTaken', 'itemsShipped', 'cropsShipped', 'seedsSown', 'itemsForaged', 'fishCaught', 'timesFished', 'FishingTreasures',
  'giftsGiven', 'questsCompleted', 'chickenEggsLayed+duckEggsLayed', 'cowMilkProduced+goatMilkProduced',
  'cheeseMade+goatCheeseMade', 'sheepWoolProduced+rabbitWoolProduced', 'trufflesFound', 'beveragesMade', 'preservesMade',
  'stumpsChopped', 'TreesChopped', 'rocksCrushed', 'geodesCracked', 'monstersKilled', 'timesUnconscious',
  'trashCansChecked', 'MysteryBoxesOpened',
];

const KIND_BY_CATEGORY: Record<string, ItemKind> = {
  '-99': 'tool', '-98': 'weapon', '-4': 'fish', '-75': 'crop', '-79': 'crop', '-80': 'crop', '-81': 'crop',
  '-2': 'mineral', '-12': 'mineral', '-8': 'craft', '-9': 'craft', '-15': 'resource', '-16': 'resource', '-28': 'resource',
  '-7': 'food', '-26': 'artisan', '-27': 'artisan', '-74': 'seed', '-19': 'seed', '-21': 'craft', '-22': 'craft', '-96': 'ring',
};

export function getFarmerReport(): FarmerReport | null {
  const save = getSave();
  if (!save?.player) return null;
  const player = save.player;
  const stat = (key: string) => key.split('+').reduce((sum, part) => sum + readStat(player, part), 0);
  const mail = readMail(player);

  // --- Habilidades ---
  const xpList = toArray<any>(player.experiencePoints?.int).map(Number);
  const professions = toArray<any>(player.professions?.int).map(Number).filter(id => id >= 0 && id < 30);
  const skills: SkillStatus[] = SKILL_UI_ORDER.map(id => {
    const level = Math.min(10, Number(player[LEVEL_FIELD[id]] ?? 0));
    return {
      id,
      level,
      xp: xpList[SKILL_SAVE_ORDER.indexOf(id)] ?? 0,
      nextXp: level >= 10 ? null : SKILL_XP[level],
      professions: professions
        .filter(p => SKILL_SAVE_ORDER[Math.floor(p / 6)] === id)
        .map(p => ({ id: p, level: (p % 6 < 2 ? 5 : 10) as 5 | 10 }))
        .sort((a, b) => a.level - b.level),
    };
  });

  const masteryXp = stat('MasteryExp');
  const masteryLevel = MASTERY_XP.filter(xp => masteryXp >= xp).length;
  const allMaxed = skills.every(s => s.level >= 10);
  const mastery: MasteryStatus | null = allMaxed || masteryXp > 0 ? {
    xp: masteryXp,
    level: masteryLevel,
    fromXp: masteryLevel === 0 ? 0 : MASTERY_XP[masteryLevel - 1],
    nextXp: MASTERY_XP[masteryLevel] ?? null,
    claimed: SKILL_SAVE_ORDER.filter((_, i) => stat('mastery_' + i) > 0),
  } : null;

  // --- Mochila ---
  const slots = toArray<any>(player.items?.Item);
  const maxItems = Number(player.maxItems ?? slots.length) || slots.length;
  const inventory = slots.slice(0, maxItems).map(item => (typeof item === 'object' && item?.name ? {
    name: String(item.name),
    quantity: Number(item.stack ?? item.Stack ?? 1),
    quality: Number(item.quality ?? 0),
    kind: KIND_BY_CATEGORY[String(item.category)] ?? (item.upgradeLevel !== undefined ? 'tool' : 'other'),
  } : null));

  // --- Cocina y taller ---
  const knownCooking = readIdSet(player.cookingRecipes);
  const cooked = readCountMap(player.recipesCooked);
  const crafted = readCountMap(player.craftingRecipes);

  const cooking: CraftProgress = {
    done: PERFECTION_COOKING_IDS.filter(id => (cooked.get(id) ?? 0) > 0).length,
    total: PERFECTION_COOKING_IDS.length,
    known: knownCooking.size,
    made: stat('itemsCooked'),
  };
  const crafting: CraftProgress = {
    done: PERFECTION_CRAFTING_NAMES.filter(name => (crafted.get(name) ?? 0) > 0).length,
    total: PERFECTION_CRAFTING_NAMES.length,
    known: crafted.size,
    made: stat('itemsCrafted'),
  };

  // --- Lo que te falta: platos ---
  const stock = readStock();
  const dishes: DishTodo[] = COOKING_RECIPES
    .filter(recipe => (cooked.get(recipe.id) ?? 0) === 0)
    .map(recipe => {
      const ingredients = recipe.ingredients.map(([id, name, quantity]) => {
        const any = ANY_OF[id];
        const names = any ? any.names : [name];
        const places = new Map<string, number>();
        let have = 0;
        for (const n of names) {
          const entry = stock.get(n);
          if (!entry) continue;
          have += entry.total;
          for (const [place, qty] of entry.places) places.set(place, (places.get(place) ?? 0) + qty);
        }
        const sortedPlaces = [...places.entries()].sort((a, b) => b[1] - a[1]).map(([place]) => place);
        return { name, anyOf: any?.key, quantity, have, places: sortedPlaces };
      });
      const known = knownCooking.has(recipe.key);
      const ok = ingredients.every(i => i.have >= i.quantity);
      const state: DishState = known && ok ? 'ready' : ok ? 'recipe' : 'ingredients';
      return { id: recipe.id, name: recipe.name, known, state, source: recipe.source, ingredients };
    })
    .sort((a, b) => DISH_ORDER[a.state] - DISH_ORDER[b.state]);

  // --- Lo que te falta: peces, notas, museo ---
  const fishCaught = readIdSet(player.fishCaught);
  const fish = PERFECTION_FISH_IDS
    .filter(id => !fishCaught.has(id) && FISH_INFO[id])
    .map(id => ({ id, ...FISH_INFO[id] }));

  const notesSeen = new Set(toArray<any>(player.secretNotesSeen?.int).map(Number));
  const range = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

  const donated = readMuseumPieces();
  const museum = (pieces: readonly MuseumPiece[]) => ({
    done: pieces.filter(p => donated.has(p.id)).length,
    total: pieces.length,
    missing: pieces.filter(p => !donated.has(p.id)),
  });

  const ms = Number(player.millisecondsPlayed ?? 0);

  return {
    name: String(player.name ?? ''),
    farmName: String(player.farmName ?? ''),
    year: Number(player.yearForSaveGame ?? 1),
    health: Number(player.maxHealth ?? 0),
    maxStamina: Number(player.maxStamina ?? 0),
    daysPlayed: stat('daysPlayed'),
    hoursPlayed: Math.round(ms / 3_600_000),
    totalMoneyEarned: Number(player.totalMoneyEarned ?? 0),
    houseLevel: Number(player.houseUpgradeLevel ?? 0),
    favoriteThing: String(player.favoriteThing ?? ''),
    equipment: ([
      ['HAT', player.hat], ['SHIRT', player.shirtItem], ['PANTS', player.pantsItem],
      ['BOOTS', player.boots], ['LEFT_RING', player.leftRing], ['RIGHT_RING', player.rightRing],
    ] as [EquipSlot, any][]).map(([slot, item]) => ({ slot, name: typeof item === 'object' && item?.name ? String(item.name) : null })),
    pet: readPet(mail),
    skills,
    mastery,
    inventory,
    cooking,
    crafting,
    books: POWER_BOOKS.map(book => ({ ...book, read: stat('Book_' + book.id) > 0 })),
    todo: {
      dishes,
      fish,
      secretNotes: { missing: range(1, SECRET_NOTES).filter(n => !notesSeen.has(n)), total: SECRET_NOTES },
      journalScraps: { missing: range(1001, JOURNAL_SCRAPS).filter(n => !notesSeen.has(n)).map(n => n - 1000), total: JOURNAL_SCRAPS },
      artifacts: museum(MUSEUM_ARTIFACTS),
      minerals: museum(MUSEUM_MINERALS),
    },
    stats: [
      ...STAT_KEYS.map(key => ({ key, value: stat(key) })),
      { key: 'achievements', value: toArray(player.achievements?.int).length },
      { key: 'eventsSeen', value: toArray(player.eventsSeen?.int ?? player.eventsSeen?.string).length },
    ],
    look: readFarmerLook(player),
  };
}

const DISH_ORDER: Record<DishState, number> = { ready: 0, recipe: 1, ingredients: 2 };

/** Todo lo guardado (mochila, cofres, neveras, suelo), por nombre: total y cuánto hay en cada sitio. */
function readStock(): Map<string, { total: number; places: Map<string, number> }> {
  const stock = new Map<string, { total: number; places: Map<string, number> }>();
  for (const hit of searchItem('').hits) {
    const entry = stock.get(hit.name) ?? { total: 0, places: new Map<string, number>() };
    const place = hit.container === 'Inventario' ? 'Inventario' : hit.locationName || hit.container;
    entry.total += hit.quantity;
    entry.places.set(place, (entry.places.get(place) ?? 0) + hit.quantity);
    stock.set(hit.name, entry);
  }
  return stock;
}

function gameLocations(): any[] {
  return toArray<any>(getSave()?.locations?.GameLocation);
}

function readMuseumPieces(): Set<string> {
  const museum = gameLocations().find(location => location?.name === 'ArchaeologyHouse');
  return new Set(readItems(museum?.museumPieces).map(item => String(item?.value?.string ?? item?.value?.int ?? '')));
}

/** La mascota es un NPC con petType (xml2json pierde el xsi:type="Pet"). */
function readPet(mail: Set<string>): PetStatus | null {
  for (const location of gameLocations()) {
    const pet = toArray<any>(location?.characters?.NPC).find(npc => typeof npc === 'object' && npc?.petType);
    if (pet) {
      return {
        name: String(pet.name ?? ''),
        type: String(pet.petType),
        breed: Number(pet.whichBreed ?? 0),
        friendship: Number(pet.friendshipTowardFarmer ?? 0),
        loveLetter: mail.has('petLoveMessage'),
        adoption: mail.has('MarniePetAdoption'),
        timesPet: Number(pet.timesPet ?? 0),
      };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Hoy y esta semana: fecha, suerte, tiempo de mañana, cumpleaños y dinero
// ---------------------------------------------------------------------------

export interface UpcomingBirthday {
  name: string;
  day: number;
  season: string;
  /** Días que faltan (0 = hoy). */
  inDays: number;
  hearts: number;
}

export interface Almanac {
  day: number;
  season: string;
  year: number;
  /** 0 lunes … 6 domingo (el día 1 de cada estación es lunes). */
  weekday: number;
  rainingToday: boolean;
  /** Tiempo de mañana tal como lo guarda la partida (Sun, Rain, Storm, Snow, Wind, Festival...). */
  tomorrow: string;
  /** Suerte del día: -0.1 … 0.1 (lo que dice el canal de la adivina). */
  luck: number;
  birthdays: UpcomingBirthday[];
  money: { current: number; earned: number; perDay: number };
}

const SEASON_ORDER = ['spring', 'summer', 'fall', 'winter'];

/** Lo que conviene saber hoy para planear el día y la semana. */
export function getAlmanac(): Almanac | null {
  const save = getSave();
  if (!save?.player) return null;
  const player = save.player;
  const day = Number(save.dayOfMonth ?? player.dayOfMonthForSaveGame ?? 1);
  const season = String(save.currentSeason ?? 'spring').toLowerCase();
  const year = Number(save.year ?? player.yearForSaveGame ?? 1);
  const seasonIndex = Math.max(0, SEASON_ORDER.indexOf(season));
  const today = seasonIndex * 28 + day;

  const points = new Map(readItems(player.friendshipData).map(item =>
    [String(item?.key?.string ?? ''), Number(item?.value?.Friendship?.Points ?? 0)]));

  const seen = new Set<string>();
  const birthdays: UpcomingBirthday[] = [];
  for (const location of toArray<any>(save.locations?.GameLocation)) {
    for (const npc of toArray<any>(location?.characters?.NPC)) {
      const name = String(npc?.name ?? '');
      const bDay = Number(npc?.birthday_Day ?? 0);
      const bSeason = String(npc?.birthday_Season ?? '').toLowerCase();
      if (!name || !bDay || !SEASON_ORDER.includes(bSeason) || seen.has(name) || !points.has(name)) continue;
      seen.add(name);
      const when = SEASON_ORDER.indexOf(bSeason) * 28 + bDay;
      const inDays = (when - today + 112) % 112;
      if (inDays <= 7) birthdays.push({ name, day: bDay, season: bSeason, inDays, hearts: Math.floor((points.get(name) ?? 0) / 250) });
    }
  }
  birthdays.sort((a, b) => a.inDays - b.inDays);

  const daysPlayed = Math.max(1, readStat(player, 'daysPlayed'));
  const earned = Number(player.totalMoneyEarned ?? 0);
  return {
    day, season, year,
    weekday: (day - 1) % 7,
    rainingToday: save.isRaining === 'true',
    tomorrow: String(save.weatherForTomorrow ?? 'Sun'),
    luck: Number(save.dailyLuck ?? 0),
    birthdays,
    money: { current: Number(player.money ?? 0), earned, perDay: Math.round(earned / daysPlayed) },
  };
}
