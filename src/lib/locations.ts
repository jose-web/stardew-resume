import type { Translate } from '../i18n/translate';

/** Zonas del menú del mapa, en el orden en que se muestran. */
export const ZONES = ['farm', 'town', 'mountain', 'forest', 'beach', 'desert', 'island', 'other'] as const;
export type Zone = (typeof ZONES)[number];

/** Ubicación de la partida → zona. Las bodegas y la isla se resuelven por patrón en locationZone(). */
const ZONE_OF: Record<string, Zone> = {
  Farm: 'farm', FarmHouse: 'farm', FarmCave: 'farm', Greenhouse: 'farm', Cellar: 'farm', Cabin: 'farm',
  Barn: 'farm', Coop: 'farm', Shed: 'farm', SlimeHutch: 'farm',

  Town: 'town', CommunityCenter: 'town', JojaMart: 'town', AbandonedJojaMart: 'town', SeedShop: 'town', Saloon: 'town',
  Hospital: 'town', HarveyRoom: 'town', ManorHouse: 'town', LewisBasement: 'town', HaleyHouse: 'town', SamHouse: 'town',
  JoshHouse: 'town', Trailer: 'town', Trailer_Big: 'town', Blacksmith: 'town', ArchaeologyHouse: 'town',
  MovieTheater: 'town', Sewer: 'town', BugLand: 'town', BusStop: 'town', Sunroom: 'town',

  Mountain: 'mountain', ScienceHouse: 'mountain', SebastianRoom: 'mountain', Tent: 'mountain', AdventureGuild: 'mountain',
  Mine: 'mountain', Railroad: 'mountain', Summit: 'mountain', MasteryCave: 'mountain', Backwoods: 'mountain',
  Tunnel: 'mountain', BathHouse_Entry: 'mountain', BathHouse_MensLocker: 'mountain', BathHouse_WomensLocker: 'mountain',
  BathHouse_Pool: 'mountain',

  Forest: 'forest', AnimalShop: 'forest', LeahHouse: 'forest', WizardHouse: 'forest', WizardHouseBasement: 'forest',
  Woods: 'forest', WitchSwamp: 'forest', WitchHut: 'forest', WitchWarpCave: 'forest',

  Beach: 'beach', FishShop: 'beach', ElliottHouse: 'beach', BeachNightMarket: 'beach', MermaidHouse: 'beach',
  Submarine: 'beach', BoatTunnel: 'beach',

  Desert: 'desert', DesertFestival: 'desert', SandyHouse: 'desert', Club: 'desert', SkullCave: 'desert',

  Caldera: 'island', CaptainRoom: 'island', QiNutRoom: 'island', LeoTreeHouse: 'island',
};

/** uniqueName de un interior de edificio (tipo + GUID) → tipo: «Barnc4d38ece-…» → «Barn». */
const baseName = (name: string) => name.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, '');

export function locationZone(name: string): Zone {
  const base = baseName(name);
  if (/^Cellar\d*$/.test(base)) return 'farm';
  if (/^(Island|Volcano)/.test(base)) return 'island';
  return ZONE_OF[base] ?? 'other';
}

/** Nombre traducido (FARM_MAP.PLACE.*); si no hay traducción, el interno. */
export function locationLabel(name: string, t: Translate): string {
  const base = baseName(name);
  const cellar = base.match(/^Cellar(\d+)$/);
  if (cellar) return `${t('FARM_MAP.PLACE.Cellar')} ${cellar[1]}`;
  const key = 'FARM_MAP.PLACE.' + base;
  const label = t(key);
  return label === key ? base : label;
}

/** Sitio principal de cada zona: va el primero de su grupo. */
const ZONE_MAIN: Partial<Record<Zone, string>> = {
  farm: 'Farm', town: 'Town', mountain: 'Mountain', forest: 'Forest', beach: 'Beach', desert: 'Desert', island: 'IslandSouth',
};

/** Ubicaciones agrupadas por zona (las vacías se omiten): el sitio principal y luego por nombre traducido. */
export function groupByZone(names: string[], t: Translate): { zone: Zone; names: string[] }[] {
  return ZONES
    .map(zone => ({
      zone,
      names: names
        .filter(name => locationZone(name) === zone)
        .sort((a, b) => Number(b === ZONE_MAIN[zone]) - Number(a === ZONE_MAIN[zone])
          || locationLabel(a, t).localeCompare(locationLabel(b, t), undefined, { numeric: true })),
    }))
    .filter(group => group.names.length > 0);
}
