/**
 * Tocones y rocas grandes (clump-<índice>), cultivos gigantes (giant-<Id>), las piezas de la oficina de campo y lo que las ubicaciones pintan sueltos, como el autobús (scripts/make-terrain-sprites.mjs).
 * GENERADO por scripts/lib/pack-sheet.mjs: no lo edites a mano.
 */
import type { SpriteSheet } from './sprite-sheet';

export const MAP_EXTRAS_SHEET: SpriteSheet = {
  file: "map-extras.png",
  w: 256,
  h: 476,
  sprites: {
    "bus": [117, 211, 128, 64],
    "bus-door": [204, 359, 16, 38],
    "clump-600": [222, 359, 32, 32],
    "clump-602": [1, 409, 32, 32],
    "clump-622": [35, 409, 32, 32],
    "clump-672": [69, 409, 32, 32],
    "clump-752": [103, 409, 32, 32],
    "clump-754": [137, 409, 32, 32],
    "clump-756": [171, 409, 32, 32],
    "clump-758": [205, 409, 32, 32],
    "field-office-bat": [137, 443, 16, 12],
    "field-office-frog": [121, 443, 14, 15],
    "field-office-plant-left": [69, 443, 16, 17],
    "field-office-plant-right": [35, 443, 32, 21],
    "field-office-skeleton": [140, 359, 46, 43],
    "field-office-snake": [188, 359, 14, 42],
    "giant-Cauliflower": [1, 293, 48, 64],
    "giant-Melon": [51, 293, 48, 64],
    "giant-Powdermelon": [101, 293, 48, 64],
    "giant-Pumpkin": [151, 293, 48, 64],
    "giant-QiFruit": [201, 293, 48, 64],
    "island-boulder": [1, 443, 32, 32],
    "landslide": [67, 211, 48, 80],
    "ore-boulder": [99, 359, 39, 48],
    "railroad-block": [1, 211, 64, 80],
    "suspension-bridge": [1, 359, 96, 48],
    "willys-boat": [1, 1, 96, 208],
    "willys-boat-anchor": [87, 443, 32, 16],
    "willys-boat-front": [99, 1, 96, 208],
  },
};
