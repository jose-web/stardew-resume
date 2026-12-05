/**
 * Cambios de los mapas según lo desbloqueado: por mapa, los trozos de cada cambio, ya dibujados en
 * public/assets/locations/patches/<mapa>[_estación].webp. Cada trozo es
 * [x, y, ancho, alto] en casillas, donde va en el mapa, y [x, y] en píxeles de la hoja; si el trozo
 * tiene capas Front/AlwaysFront (que el juego pinta encima de todo), dos más: [x, y] de esas capas solas.
 * `exits`: las salidas que cada cambio añade ([x, y, ancho, alto, destino]) o quita ([x, y, destino]).
 * GENERADO por scripts/make-map-patches.mjs: no lo edites a mano.
 */
type Piece = readonly [number, number, number, number, number, number] | readonly [number, number, number, number, number, number, number, number];

export interface MapPatchSheet {
  seasonal: boolean;
  w: number;
  h: number;
  patches: Readonly<Record<string, readonly Piece[]>>;
  exits: Readonly<Record<string, { add: readonly (readonly [number, number, number, number, string])[]; remove: readonly (readonly [number, number, string])[] }>>;
}

export const MAP_PATCHES: Readonly<Record<string, MapPatchSheet>> = {
  "Beach": {
    seasonal: true, w: 256, h: 132,
    patches: {
      "bridge": [[58, 13, 4, 2, 1, 99]],
      "shortcuts": [[66, 0, 3, 6, 1, 1, 51, 1], [0, 4, 8, 4, 101, 1]],
    },
    exits: {

    },
  },
  "Mountain": {
    seasonal: true, w: 256, h: 490,
    patches: {
      "bridge": [[92, 24, 8, 10, 1, 1, 1, 163]],
      "treehouse": [[16, 6, 1, 3, 215, 391]],
      "shortcuts": [[66, 15, 3, 3, 165, 391], [63, 27, 5, 2, 1, 457], [77, 29, 1, 1, 83, 457], [63, 31, 1, 5, 131, 163], [56, 37, 5, 4, 147, 325, 1, 391], [66, 37, 5, 4, 83, 391], [77, 37, 9, 4, 1, 325]],
    },
    exits: {

    },
  },
  "Forest": {
    seasonal: true, w: 386, h: 600,
    patches: {
      "raccoon-house": [[52, 0, 8, 8, 1, 389, 131, 389]],
      "raccoon-stump": [[52, 0, 8, 5, 1, 519, 131, 519]],
      "sewer-clean": [[2, 85, 1, 1, 261, 519], [4, 85, 1, 1, 279, 519], [83, 97, 24, 12, 1, 1, 1, 195], [13, 105, 1, 1, 297, 519], [17, 106, 1, 1, 315, 519], [43, 106, 1, 1, 333, 519]],
      "shortcuts": [[119, 36, 1, 1, 351, 519]],
    },
    exits: {

    },
  },
  "Town": {
    seasonal: true, w: 338, h: 1864,
    patches: {
      "cc-refurbished": [[47, 11, 12, 10, 1, 937, 1, 1099]],
      "special-orders": [[60, 92, 4, 2, 69, 1797, 135, 1797]],
      "trash-gone": [[120, 52, 1, 1, 235, 1797], [124, 56, 1, 1, 253, 1797], [121, 57, 1, 1, 271, 1797], [119, 59, 1, 1, 289, 1797, 307, 1797], [125, 59, 3, 4, 1, 1731, 51, 1731], [119, 64, 1, 1, 1, 1847], [52, 65, 3, 6, 131, 1585, 181, 1585], [63, 68, 1, 1, 19, 1847], [57, 71, 1, 1, 37, 1847], [74, 71, 1, 1, 55, 1847], [62, 72, 1, 1, 73, 1847]],
      "theater-joja": [[46, 11, 13, 17, 1, 1, 1, 275]],
      "theater": [[90, 42, 21, 12, 1, 549, 1, 743], [84, 44, 4, 3, 201, 1731, 267, 1731]],
      "joja-destroyed": [[90, 42, 12, 10, 1, 1261, 1, 1423]],
      "joja-door": [[95, 49, 2, 2, 201, 1797]],
      "pam-house": [[69, 60, 8, 9, 195, 1423, 1, 1585], [63, 68, 1, 1, 91, 1847], [74, 71, 1, 1, 109, 1847], [62, 72, 1, 1, 127, 1847]],
      "shortcuts": [[89, 0, 2, 3, 1, 1797, 35, 1797], [97, 0, 2, 5, 231, 1585, 265, 1585], [92, 103, 3, 4, 101, 1731, 151, 1731]],
    },
    exits: {
      "theater-joja": {"add":[[52,19,2,1,"MovieTheater"]],"remove":[[52,19,"CommunityCenter"],[53,19,"CommunityCenter"]]},
      "theater": {"add":[[95,50,2,1,"MovieTheater"]],"remove":[[95,50,"JojaMart"],[96,50,"JojaMart"]]},
      "joja-destroyed": {"add":[],"remove":[[95,50,"JojaMart"],[96,50,"JojaMart"]]},
      "joja-door": {"add":[[95,50,2,1,"AbandonedJojaMart"]],"remove":[[95,50,"JojaMart"],[96,50,"JojaMart"]]},
    },
  },
  "Railroad": {
    seasonal: true, w: 256, h: 34,
    patches: {
      "witch-statue-gone": [[54, 34, 1, 2, 35, 1]],
      "summit": [[24, 34, 2, 2, 1, 1]],
    },
    exits: {

    },
  },
  "Island_N": {
    seasonal: false, w: 256, h: 278,
    patches: {
      "bridge-broken": [[31, 53, 4, 1, 1, 261]],
      "bridge-repaired": [[31, 52, 4, 3, 147, 131]],
      "trader": [[32, 65, 9, 8, 1, 1, 1, 131]],
    },
    exits: {

    },
  },
  "Island_W": {
    seasonal: false, w: 256, h: 326,
    patches: {
      "farmhouse": [[95, 30, 3, 4, 101, 147, 151, 147], [74, 33, 7, 9, 1, 1, 115, 1], [90, 38, 2, 2, 201, 147, 1, 293]],
      "mailbox": [[81, 39, 1, 2, 35, 293, 53, 293]],
      "obelisk": [[71, 29, 3, 9, 1, 147, 51, 147]],
    },
    exits: {
      "farmhouse": {"add":[[77,39,1,1,"IslandFarmHouse"]],"remove":[]},
      "obelisk": {"add":[[71,36,3,1,"Farm"]],"remove":[]},
    },
  },
  "Island_S": {
    seasonal: false, w: 418, h: 534,
    patches: {
      "resort": [[9, 15, 26, 15, 1, 1, 1, 243], [41, 28, 2, 3, 1, 485]],
    },
    exits: {

    },
  },
  "BoatTunnel": {
    seasonal: false, w: 256, h: 34,
    patches: {
      "ticket-machine": [[4, 8, 1, 2, 1, 1, 19, 1]],
    },
    exits: {

    },
  },
};
