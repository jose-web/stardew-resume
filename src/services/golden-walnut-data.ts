// Every Golden Walnut source on Ginger Island (130 in total) and how the save file records it.
// IDs and counts follow the game's own trackers (cross-checked against MouseyPounds'
// stardew-checkup). Hint texts live in assets/i18n under WALNUTS.HINT.<hint>.
//
// - 'tracker' → one-time pickups, listed in SaveGame.collectedNutTracker once found.
// - 'limited' → repeatable sources capped at `count`, progress in SaveGame.limitedNutDrops.
// - 'coconut' → the Golden Coconut, flagged by SaveGame.goldenCoconutCracked.

export type WalnutArea = 'north' | 'west' | 'jungle' | 'southeast' | 'volcano' | 'anywhere';
export type WalnutCheck = 'tracker' | 'limited' | 'coconut';

export interface WalnutSource {
  id: string;
  area: WalnutArea;
  count: number;
  check: WalnutCheck;
  /** Translation key under WALNUTS.HINT */
  hint: string;
  x?: number;
  y?: number;
  /** Translation keys under WALNUTS.DETAIL: "how to get it" steps shown in a dropdown. */
  details?: string[];
}

export const TOTAL_GOLDEN_WALNUTS = 130;

/** The Golden Joja Parrot (1.6) finds every missing walnut for this much gold each. */
export const JOJA_PARROT_COST_PER_WALNUT = 10_000;

/** Found walnuts needed to open Qi's Walnut Room. */
export const QI_WALNUT_ROOM_REQUIREMENT = 100;

export const WALNUT_AREAS: WalnutArea[] = ['north', 'west', 'jungle', 'southeast', 'volcano', 'anywhere'];

const bush = (area: WalnutArea, location: string, x: number, y: number): WalnutSource =>
  ({ id: `Bush_${location}_${x}_${y}`, area, count: 1, check: 'tracker', hint: 'BUSH', x, y });

const buried = (area: WalnutArea, location: string, x: number, y: number): WalnutSource =>
  ({ id: `Buried_${location}_${x}_${y}`, area, count: 1, check: 'tracker', hint: 'BURIED', x, y });

const special = (id: string, area: WalnutArea, count: number, check: WalnutCheck = 'tracker', x?: number, y?: number): WalnutSource =>
  ({ id, area, count, check, hint: id, x, y });

export const WALNUT_SOURCES: WalnutSource[] = [
  // ── Island North ──
  bush('north', 'IslandNorth', 9, 84),
  bush('north', 'IslandNorth', 20, 26),
  bush('north', 'IslandNorth', 56, 27),
  bush('north', 'IslandNorth', 4, 42),
  bush('north', 'IslandNorth', 45, 38),
  bush('north', 'IslandNorth', 47, 40),
  bush('north', 'IslandNorth', 13, 33),
  bush('north', 'IslandNorth', 5, 30),
  buried('north', 'IslandNorth', 19, 39),
  buried('north', 'IslandNorth', 19, 13),
  buried('north', 'IslandNorth', 57, 79),
  buried('north', 'IslandNorth', 54, 21),
  buried('north', 'IslandNorth', 42, 77),
  buried('north', 'IslandNorth', 62, 54),
  buried('north', 'IslandNorth', 26, 81),
  special('TreeNutShot', 'north', 1),
  special('Island_N_BuriedTreasureNut', 'north', 1, 'limited', 27, 28),
  // Island Field Office (Professor Snail). The save's per-piece `piecesDonated` array has no
  // documented index order, so the dropdown explains every piece instead of marking donated ones.
  { ...special('IslandLeftPlantRestored', 'north', 1), details: ['PLANT_SURVEY', 'SURVEY_RULES'] },
  { ...special('IslandRightPlantRestored', 'north', 1), details: ['STARFISH_SURVEY', 'SURVEY_RULES'] },
  { ...special('IslandBatRestored', 'north', 1), details: ['MUMMIFIED_BAT'] },
  { ...special('IslandFrogRestored', 'north', 1), details: ['MUMMIFIED_FROG'] },
  {
    ...special('IslandCenterSkeletonRestored', 'north', 6),
    details: ['FOSSIL_SKULL', 'FOSSIL_SPINE', 'FOSSIL_RIBS', 'FOSSIL_LEG', 'FOSSIL_TAIL'],
  },
  { ...special('IslandSnakeRestored', 'north', 3), details: ['SNAKE_SKULL', 'SNAKE_VERTEBRAE'] },

  // ── Island West ──
  bush('west', 'IslandWest', 104, 3),
  bush('west', 'IslandWest', 31, 24),
  bush('west', 'IslandWest', 38, 56),
  bush('west', 'IslandWest', 75, 29),
  bush('west', 'IslandWest', 64, 30),
  bush('west', 'IslandWest', 54, 18),
  bush('west', 'IslandWest', 25, 30),
  bush('west', 'IslandWest', 15, 3),
  { ...bush('west', 'CaptainRoom', 2, 4), hint: 'SHIPWRECK_BUSH' },
  buried('west', 'IslandWest', 21, 81),
  buried('west', 'IslandWest', 62, 76),
  buried('west', 'IslandWest', 39, 24),
  buried('west', 'IslandWest', 88, 14),
  buried('west', 'IslandWest', 43, 74),
  buried('west', 'IslandWest', 30, 75),
  special('Island_W_BuriedTreasureNut', 'west', 1, 'limited', 18, 42),
  special('Island_W_BuriedTreasureNut2', 'west', 1, 'limited', 104, 74),
  special('IslandWestCavePuzzle', 'west', 3),
  special('SandDuggy', 'west', 1),
  special('IslandGourmand1', 'west', 5),
  special('IslandGourmand2', 'west', 5),
  special('IslandGourmand3', 'west', 5),
  special('Birdie', 'west', 5, 'limited'),
  special('IslandFarming', 'west', 5, 'limited'),

  // ── Jungle, dock & Leo's hut ──
  bush('jungle', 'IslandEast', 17, 37),
  bush('jungle', 'IslandShrine', 23, 34),
  bush('jungle', 'IslandSouth', 31, 5),
  special('TreeNut', 'jungle', 1),
  special('BananaShrine', 'jungle', 3),
  special('IslandShrinePuzzle', 'jungle', 5),

  // ── Southeast cove & pirate cove ──
  buried('southeast', 'IslandSouthEastCave', 36, 26),
  buried('southeast', 'IslandSouthEast', 25, 17),
  special('Mermaid', 'southeast', 5),
  special('StardropPool', 'southeast', 1),
  special('Darts', 'southeast', 3, 'limited'),

  // ── Volcano dungeon ──
  special('VolcanoNormalChest', 'volcano', 1, 'limited'),
  special('VolcanoRareChest', 'volcano', 1, 'limited'),
  special('VolcanoBarrel', 'volcano', 5, 'limited'),
  special('VolcanoMining', 'volcano', 5, 'limited'),
  special('VolcanoMonsterDrop', 'volcano', 5, 'limited'),
  special('TigerSlimeNut', 'volcano', 1, 'limited'),
  { ...bush('volcano', 'Caldera', 28, 36), hint: 'CALDERA_BUSH' },
  { ...bush('volcano', 'Caldera', 9, 34), hint: 'CALDERA_BUSH' },

  // ── Anywhere on the island / off-island ──
  special('IslandFishing', 'anywhere', 5, 'limited'),
  special('MusselStone', 'anywhere', 5, 'limited'),
  special('GoldenCoconut', 'anywhere', 1, 'coconut'),
];

export interface IslandUpgrade {
  /** Save flag in player.mailReceived is `Island_${id}` */
  id: string;
  cost: number;
}

// Parrot perches that spend walnuts (96 in total).
export const ISLAND_UPGRADES: IslandUpgrade[] = [
  { id: 'FirstParrot', cost: 1 },
  { id: 'Turtle', cost: 10 },
  { id: 'UpgradeHouse', cost: 20 },
  { id: 'UpgradeHouse_Mailbox', cost: 5 },
  { id: 'UpgradeParrotPlatform', cost: 10 },
  { id: 'UpgradeTrader', cost: 10 },
  { id: 'UpgradeBridge', cost: 10 },
  { id: 'VolcanoBridge', cost: 5 },
  { id: 'VolcanoShortcut', cost: 5 },
  { id: 'Resort', cost: 20 },
];
