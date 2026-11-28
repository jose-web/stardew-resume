import { Injectable, inject } from '@angular/core';
import { SaveGameService } from './save-game.service';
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

@Injectable({ providedIn: 'root' })
export class ProgressService {

  private readonly saveGame = inject(SaveGameService);

  getPerfection(): PerfectionReport | null {
    const save = this.getSaveOrNull();
    if (!save) return null;
    const player = save.player;

    const shipped = this.idSet(player?.basicShipped);
    const fish = this.idSet(player?.fishCaught);
    const cooked = this.countMap(player?.recipesCooked);
    const crafted = this.countMap(player?.craftingRecipes);
    const mail = this.mail(player);
    const kills = this.kills(player);
    const friendship = this.friendshipPoints(player);
    const farmBuildings = new Set(this.farmBuildingTypes());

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
        details: [],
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
          .map(v => ({ key: `${v.name} ${v.hearts}/${v.max}`, raw: true, done: false })),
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
        details: [],
      },
      {
        id: 'crafting',
        count: PERFECTION_CRAFTING_NAMES.filter(name => (crafted.get(name) ?? 0) > 0).length,
        total: PERFECTION_CRAFTING_NAMES.length,
        details: [],
      },
      {
        id: 'fish',
        count: PERFECTION_FISH_IDS.filter(id => fish.has(id)).length,
        total: PERFECTION_FISH_IDS.length,
        details: [],
      },
      {
        id: 'walnuts',
        count: Math.min(walnuts, TOTAL_GOLDEN_WALNUTS),
        total: TOTAL_GOLDEN_WALNUTS,
        details: [],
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

  getSkullCavern(): SkullCavernReport | null {
    const save = this.getSaveOrNull();
    if (!save) return null;
    const player = save.player;
    const mail = this.mail(player);
    const kills = this.kills(player);
    const crafted = this.countMap(player?.craftingRecipes);
    const stat = (key: string) => this.statValue(player, key);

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
      sandyHearts: this.saveGame.friendshipHearts(this.friendshipPoints(player).get('Sandy')),
      desertFestival: mail.has('DesertFestival'),
      bombBookRead: this.statValue(player, 'Book_Bombs') > 0,
    };
  }

  // --- utilidades sobre el XML convertido a JSON ---

  private getSaveOrNull(): any {
    return this.saveGame.getSave();
  }

  private items(container: any): any[] {
    return this.saveGame.toArray<any>(container?.item).filter(item => typeof item === 'object');
  }

  private key(item: any): string {
    return String(item?.key?.string ?? item?.key?.int ?? '').replace(/^\(O\)/, '');
  }

  private idSet(container: any): Set<string> {
    return new Set(this.items(container).map(item => this.key(item)));
  }

  private countMap(container: any): Map<string, number> {
    return new Map(this.items(container).map(item => [this.key(item), Number(item?.value?.int ?? 0)]));
  }

  private mail(player: any): Set<string> {
    return new Set(this.saveGame.toArray<any>(player?.mailReceived?.string).map(String));
  }

  private kills(player: any): Map<string, number> {
    return this.countMap(player?.stats?.specificMonstersKilled);
  }

  private friendshipPoints(player: any): Map<string, number> {
    return new Map(this.items(player?.friendshipData).map(item =>
      [String(item?.key?.string ?? ''), Number(item?.value?.Friendship?.Points ?? 0)]));
  }

  /** Lee un contador de stats: en 1.6 viven en stats.Values; en partidas antiguas, directamente en stats. */
  private statValue(player: any, key: string): number {
    const entry = this.items(player?.stats?.Values).find(item => item?.key?.string === key);
    const value = entry?.value?.unsignedInt ?? entry?.value?.int ?? player?.stats?.[key];
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  private farmBuildingTypes(): string[] {
    const save = this.getSaveOrNull();
    const farm = this.saveGame.toArray<any>(save?.locations?.GameLocation).find(location => location?.name === 'Farm');
    return this.saveGame.toArray<any>(farm?.buildings?.Building).map(building => String(building?.buildingType ?? ''));
  }
}
