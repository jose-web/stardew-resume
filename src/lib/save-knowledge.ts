import type { Lang, Translate } from '../i18n/translate';
import { getAlmanac, getFarmerReport } from './farmer';
import { POWER_BOOKS } from './farmer-data';
import type { GiftTasteData } from './gift-tastes';
import { giftTasteLabel } from './gift-taste-names';
import { ITEM_NAMES_ES, normalizeSearch } from './item-names-es';
import { itemDisplayName } from './item-names';
import { locationLabel } from './locations';
import { getPerfection, getSkullCavern } from './progress';
import { friendshipHearts, getGoldenWalnutReport, getSave, searchItem, toArray } from './save-game';

/**
 * La partida en texto, por temas, para la IA del navegador (src/lib/chrome-ai.ts). El modelo tiene
 * una ventana de contexto pequeña: no cabe la partida entera, así que primero elige los temas que
 * necesita para la pregunta (TOPICS) y solo esos van en el mensaje. Los textos van en el idioma de
 * la página, con los nombres traducidos como en el resto de la web.
 */
export type TopicId =
  | 'profile' | 'skills' | 'inventory' | 'friends' | 'quests' | 'calendar' | 'perfection' | 'walnuts'
  | 'caverns' | 'cooking' | 'fish' | 'museum' | 'books' | 'stats' | 'farm' | 'items' | 'gifts';

/** Lo que cubre cada tema, en inglés: es lo que lee el modelo para elegir. */
export const TOPICS: Record<TopicId, string> = {
  profile: 'farmer name, farm name, date, money, days and hours played, house level, spouse, pet, health and energy',
  skills: 'skill levels (farming, mining, foraging, fishing, combat), XP, professions, mastery',
  inventory: 'what the farmer carries in the backpack and has equipped (hat, rings, boots)',
  friends: 'friendship hearts with every villager, dating and marriage status',
  quests: 'active quests in the journal and their rewards',
  calendar: 'today, weekday, weather tomorrow, daily luck, upcoming birthdays, money earned per day',
  perfection: 'perfection percentage and everything still missing for it (shipping, obelisks, gold clock, monster goals, friends, stardrops, cooking, crafting, fish, walnuts)',
  walnuts: 'Ginger Island golden walnuts found and missing by area, island upgrades unlocked',
  caverns: 'Mines and Skull Cavern progress, deepest floor, monsters killed, Qi gems',
  cooking: 'dishes not cooked yet, their ingredients and how to get the recipe',
  fish: 'fish not caught yet and where/when/weather to catch them',
  museum: 'museum artifacts and minerals still missing and where to find them, secret notes, journal scraps',
  books: 'power books read and unread',
  stats: 'lifetime statistics (steps, items shipped, fish caught, gifts given, monsters killed...)',
  farm: 'farm buildings and farm animals with their friendship',
  items: 'where specific items are stored (chests, fridge, backpack, ground) and how many',
  gifts: 'what specific villagers love, like, dislike and hate as gifts',
};
export const TOPIC_IDS = Object.keys(TOPICS) as TopicId[];

export interface KnowledgeContext {
  t: Translate;
  lang: Lang;
  /** Objetos que la pregunta nombra (tema `items`). */
  items?: string[];
  /** Vecinos que la pregunta nombra (tema `gifts`). */
  villagers?: string[];
  giftTastes?: GiftTasteData | null;
}

const lines = (list: (string | false | null | undefined)[]) => list.filter(Boolean).join('\n');
const item = (name: string, lang: Lang) => itemDisplayName(name, lang);
const place = (name: string, t: Translate) => (name ? locationLabel(name, t) : '');
/** Traducción, o el texto alternativo si la clave no está en los mensajes de la isla. */
const tr = (t: Translate, key: string, fallback: string, params?: Record<string, string | number>) => {
  const text = t(key, params);
  return text === key ? fallback : text;
};

function profile({ t }: KnowledgeContext): string {
  const save = getSave();
  const farmer = getFarmerReport();
  const almanac = getAlmanac();
  if (!save || !farmer) return '';
  const spouse = String(save.player?.spouse ?? '').trim();
  return lines([
    `Farmer: ${farmer.name}. Farm: ${farmer.farmName}.`,
    almanac && `Date: ${tr(t, 'SEASON.' + almanac.season[0].toUpperCase() + almanac.season.slice(1), almanac.season)} ${almanac.day}, year ${almanac.year}.`,
    `Money: ${Number(save.player?.money ?? 0)}g. Total earned: ${farmer.totalMoneyEarned}g.`,
    `Days played: ${farmer.daysPlayed}. Hours played: ${farmer.hoursPlayed}.`,
    `House upgrade level: ${farmer.houseLevel} (0-3).`,
    `Health: ${farmer.health}. Max energy: ${farmer.maxStamina}.`,
    `Favorite thing: ${farmer.favoriteThing}.`,
    spouse ? `Spouse: ${spouse}.` : 'Not married.',
    farmer.pet && `Pet: ${farmer.pet.name} (${farmer.pet.type}), friendship ${farmer.pet.friendship}/1000.`,
  ]);
}

function skills({ t }: KnowledgeContext): string {
  const farmer = getFarmerReport();
  if (!farmer) return '';
  return lines([
    ...farmer.skills.map(s => {
      const professions = s.professions.map(p => `${tr(t, 'FARMER.PROFESSION.' + p.id, String(p.id))} (lvl ${p.level})`).join(', ');
      return `${tr(t, 'FARMER.SKILL.' + s.id, s.id)}: level ${s.level}, ${s.xp} XP${s.nextXp ? `, next level at ${s.nextXp} XP` : ''}${professions ? `. Professions: ${professions}` : ''}.`;
    }),
    farmer.mastery && `Mastery: level ${farmer.mastery.level}, ${farmer.mastery.xp} XP, claimed: ${farmer.mastery.claimed.join(', ') || 'none'}.`,
  ]);
}

function inventory({ t, lang }: KnowledgeContext): string {
  const farmer = getFarmerReport();
  if (!farmer) return '';
  const slots = farmer.inventory.filter(s => s !== null);
  return lines([
    'Equipped: ' + farmer.equipment.map(e => `${tr(t, 'FARMER.SLOT.' + e.slot, e.slot)}: ${e.name ? item(e.name, lang) : '-'}`).join('; ') + '.',
    `Backpack (${slots.length}/${farmer.inventory.length} slots used):`,
    ...slots.map(s => `- ${item(s!.name, lang)} x${s!.quantity}${s!.quality ? ` (quality ${s!.quality})` : ''}`),
  ]);
}

function friends(): string {
  const list = toArray<any>(getSave()?.player?.friendshipData?.item).filter(f => typeof f === 'object')
    .map(f => {
      const points = Number(f.value?.Friendship?.Points ?? 0);
      const status = String(f.value?.Friendship?.Status ?? '');
      return { name: String(f.key?.string), points, hearts: friendshipHearts(points), status };
    })
    .sort((a, b) => b.points - a.points);
  return lines([
    'Villager: hearts (points) [status]. 250 points = 1 heart.',
    ...list.map(v => `- ${v.name}: ${v.hearts} hearts (${v.points})${v.status && v.status !== 'Friendly' ? ` [${v.status}]` : ''}`),
  ]);
}

function quests(): string {
  const list = toArray<any>(getSave()?.player?.questLog?.Quest).filter(q => typeof q === 'object');
  if (!list.length) return 'No active quests.';
  return list.map(q => lines([
    `- ${q._questTitle ?? q.questTitle ?? 'Quest'}: ${q._questDescription ?? ''}`,
    q.target && `  Villager: ${q.target}.`,
    Number(q.moneyReward ?? 0) > 0 && `  Reward: ${q.moneyReward}g.`,
    q.daysLeft && Number(q.daysLeft) > 0 && `  Days left: ${q.daysLeft}.`,
  ])).join('\n');
}

function calendar({ t }: KnowledgeContext): string {
  const a = getAlmanac();
  if (!a) return '';
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const season = (s: string) => tr(t, 'SEASON.' + s[0].toUpperCase() + s.slice(1), s);
  return lines([
    `Today: ${days[a.weekday]}, ${season(a.season)} ${a.day}, year ${a.year}. Raining today: ${a.rainingToday ? 'yes' : 'no'}.`,
    `Weather tomorrow: ${a.tomorrow}.`,
    `Daily luck: ${a.luck.toFixed(3)} (from -0.1 very bad to 0.1 very good).`,
    `Money: ${a.money.current}g; earned ${a.money.earned}g in total, ${Math.round(a.money.perDay)}g per day on average.`,
    a.birthdays.length ? 'Birthdays in the next 7 days:' : 'No birthdays in the next 7 days.',
    ...a.birthdays.map(b => `- ${b.name}: ${season(b.season)} ${b.day} (${b.inDays === 0 ? 'today' : `in ${b.inDays} days`}), ${b.hearts} hearts`),
  ]);
}

function perfection({ t, lang }: KnowledgeContext): string {
  const report = getPerfection();
  if (!report) return '';
  return lines([
    `Perfection: ${report.total.toFixed(1)}%.`,
    ...report.categories.map(c => {
      const missing = c.details.filter(d => !d.done).slice(0, 40).map(d => {
        const name = d.item ? item(d.item, lang) : d.raw ? d.key : tr(t, d.key, d.key, d.params as Record<string, string | number>);
        return d.left ? `${name} (${d.left} left)` : name;
      });
      return `- ${tr(t, `PERFECTION.CAT.${c.id}.NAME`, c.id)}: ${c.count}/${c.total}${missing.length ? '. Missing: ' + missing.join(', ') : ' (complete)'}`;
    }),
  ]);
}

function walnuts({ t }: KnowledgeContext): string {
  const r = getGoldenWalnutReport();
  if (!r) return '';
  if (!r.visitedIsland) return 'The farmer has not reached Ginger Island yet (Willy\'s boat must be repaired first).';
  const missing = r.sources.filter(s => s.missing > 0);
  return lines([
    `Golden walnuts found: ${r.found}/${r.total} (${r.remaining} missing). In pocket: ${r.inHand}.`,
    'Missing walnuts:',
    ...missing.slice(0, 50).map(s => `- ${s.missing} in ${tr(t, 'WALNUTS.AREA.' + s.area, s.area)}: ${tr(t, 'WALNUTS.HINT.' + s.hint, s.hint, { x: s.x ?? '', y: s.y ?? '' })}`),
    'Island upgrades:',
    ...r.upgrades.map(u => `- ${tr(t, 'GINGER_ISLAND.UPGRADE.' + u.id, u.id)} (${u.cost} walnuts): ${u.unlocked ? 'unlocked' : 'locked'}`),
  ]);
}

function caverns({ t }: KnowledgeContext): string {
  const r = getSkullCavern();
  if (!r) return '';
  return lines([
    `Mines bottom (floor 120) reached ${r.timesReachedMineBottom} times. Skull Key: ${r.hasSkullKey ? 'yes' : 'no'}.`,
    `Skull Cavern deepest floor: ${r.deepestFloor}. Qi's challenge done: ${r.qiChallengeComplete ? 'yes' : 'no'}. Qi gems: ${r.qiGems}.`,
    'Stats: ' + Object.entries(r.stats).map(([k, v]) => `${k} ${v}`).join(', ') + '.',
    'Monster eradication goals:',
    ...r.monsters.filter(m => m.goal).map(m => `- ${tr(t, 'MONSTER_GOAL.' + m.goal!.id, m.goal!.id, { done: m.goal!.done, target: m.goal!.target })}: ${m.goal!.done}/${m.goal!.target}`),
  ]);
}

function cooking({ lang }: KnowledgeContext): string {
  const farmer = getFarmerReport();
  if (!farmer) return '';
  const source = (s: any) => s.type === 'friendship' ? `${s.villager} at ${s.hearts} hearts`
    : s.type === 'queen-of-sauce' ? `Queen of Sauce TV, ${s.season} ${s.day} year ${s.year}`
      : s.type === 'purchase' ? `buy from ${s.from} for ${s.price}${s.currency ? ' ' + s.currency : 'g'}`
        : s.type === 'skill' ? `${s.skill} level ${s.level}` : s.type === 'cutscene' ? s.description : 'known from the start';
  return lines([
    `Cooking: ${farmer.cooking.done}/${farmer.cooking.total} dishes cooked. Crafting: ${farmer.crafting.done}/${farmer.crafting.total} items crafted.`,
    'Dishes not cooked yet:',
    ...farmer.todo.dishes.slice(0, 40).map(d => `- ${item(d.name, lang)}: recipe ${d.known ? 'known' : 'unknown (' + source(d.source) + ')'}; ingredients: ${d.ingredients.map(i => `${i.quantity} ${i.anyOf ? 'any ' + i.anyOf.toLowerCase() : item(i.name, lang)} (have ${i.have})`).join(', ')}`),
  ]);
}

function fish({ lang }: KnowledgeContext): string {
  const farmer = getFarmerReport();
  if (!farmer) return '';
  const left = farmer.todo.fish;
  if (!left.length) return 'Every fish has been caught.';
  return lines([
    `Fish not caught yet (${left.length}):`,
    ...left.map(f => `- ${item(f.name, lang)}: ${f.location}; ${f.seasons.join('/')}${f.time ? '; ' + f.time : ''}${f.weather && f.weather !== 'both' ? '; ' + f.weather : ''}`),
  ]);
}

function museum({ lang }: KnowledgeContext): string {
  const farmer = getFarmerReport();
  if (!farmer) return '';
  const { artifacts, minerals, secretNotes, journalScraps } = farmer.todo;
  return lines([
    `Museum artifacts: ${artifacts.done}/${artifacts.total}. Minerals: ${minerals.done}/${minerals.total}.`,
    artifacts.missing.length > 0 && 'Missing artifacts: ' + artifacts.missing.map(p => `${item(p.name, lang)} (${p.where})`).join('; '),
    minerals.missing.length > 0 && 'Missing minerals: ' + minerals.missing.map(p => `${item(p.name, lang)} (${p.where})`).join('; '),
    `Secret notes missing: ${secretNotes.missing.length}/${secretNotes.total}${secretNotes.missing.length ? ' (#' + secretNotes.missing.join(', #') + ')' : ''}.`,
    `Journal scraps missing: ${journalScraps.missing.length}/${journalScraps.total}.`,
  ]);
}

function books({ lang }: KnowledgeContext): string {
  const farmer = getFarmerReport();
  if (!farmer) return '';
  const name = (id: string, fallback: string) => item(POWER_BOOKS.find(b => b.id === id)?.name ?? fallback, lang);
  return lines([
    'Read: ' + (farmer.books.filter(b => b.read).map(b => name(b.id, b.name)).join(', ') || 'none') + '.',
    'Not read: ' + (farmer.books.filter(b => !b.read).map(b => name(b.id, b.name)).join(', ') || 'none') + '.',
  ]);
}

function stats({ t }: KnowledgeContext): string {
  const farmer = getFarmerReport();
  if (!farmer) return '';
  return farmer.stats.map(s => `- ${tr(t, 'FARMER.STAT.' + s.key, s.key)}: ${s.value}`).join('\n');
}

function farm({ t }: KnowledgeContext): string {
  const save = getSave();
  const farmLocation = toArray<any>(save?.locations?.GameLocation).find(l => l?.name === 'Farm');
  if (!farmLocation) return '';
  const buildings = toArray<any>(farmLocation.buildings?.Building).filter(b => typeof b === 'object');
  const counts = new Map<string, number>();
  for (const b of buildings) counts.set(String(b.buildingType), (counts.get(String(b.buildingType)) ?? 0) + 1);
  const animals: string[] = [];
  const readAnimals = (container: any, where: string) => {
    for (const entry of toArray<any>(container?.item)) {
      const a = entry?.value?.FarmAnimal;
      if (a) animals.push(`- ${a.name} (${a.type}) in ${where}: friendship ${a.friendshipTowardFarmer ?? 0}/1000, happiness ${a.happiness ?? 0}/255`);
    }
  };
  for (const b of buildings) readAnimals(b.indoors?.animals, place(String(b.buildingType), t) || String(b.buildingType));
  readAnimals(farmLocation.animals, 'the farm');
  return lines([
    'Farm buildings: ' + ([...counts].map(([type, n]) => `${type}${n > 1 ? ' x' + n : ''}`).join(', ') || 'none') + '.',
    animals.length ? `Farm animals (${animals.length}):` : 'No farm animals.',
    ...animals,
  ]);
}

function items({ t, lang, items: names = [] }: KnowledgeContext): string {
  if (!names.length) return '';
  return names.map(query => {
    const normalized = normalizeSearch(query);
    const spanish = (name: string) => !!normalized && normalizeSearch(ITEM_NAMES_ES[name] ?? '').includes(normalized);
    let { hits } = searchItem(query, spanish);
    if (!hits.length) return `"${query}": none in the save.`;
    // «Madera» también encuentra «Madera noble»: si hay un objeto con ese nombre exacto, solo ese.
    const exact = hits.filter(hit => [hit.name, ITEM_NAMES_ES[hit.name] ?? ''].some(n => normalizeSearch(n) === normalized));
    if (exact.length) hits = exact;
    // Por objeto, y dentro de cada uno por sitio.
    const byItem = new Map<string, { total: number; where: Map<string, number> }>();
    for (const hit of hits) {
      const entry = byItem.get(hit.name) ?? { total: 0, where: new Map<string, number>() };
      byItem.set(hit.name, entry);
      entry.total += hit.quantity;
      const label = `${tr(t, 'CONTAINER.' + hit.container, hit.container)}${hit.locationName ? ' in ' + place(hit.locationName, t) : ''}${hit.tileX !== undefined ? ` (${hit.tileX}, ${hit.tileY})` : ''}`;
      entry.where.set(label, (entry.where.get(label) ?? 0) + hit.quantity);
    }
    return [...byItem].sort((a, b) => b[1].total - a[1].total).slice(0, 6).map(([name, { total, where }]) => lines([
      `${item(name, lang)}: ${total} in total.`,
      ...[...where].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, n]) => `- ${n} in ${label}`),
    ])).join('\n');
  }).join('\n');
}

function gifts({ lang, villagers = [], giftTastes }: KnowledgeContext): string {
  if (!giftTastes || !villagers.length) return '';
  const names = Object.keys(giftTastes.villagers);
  const label = (list: string[]) => list.slice(0, 25).map(x => giftTasteLabel(x, lang)).join(', ') || '-';
  return villagers.map(asked => {
    const name = names.find(n => normalizeSearch(n) === normalizeSearch(asked));
    if (!name) return `"${asked}": unknown villager.`;
    const v = giftTastes.villagers[name];
    return lines([`${name}:`, `- Loves: ${label(v.loves)}`, `- Likes: ${label(v.likes)}`, `- Dislikes: ${label(v.dislikes)}`, `- Hates: ${label(v.hates)}`]);
  }).join('\n') + `\nEveryone loves: ${label(giftTastes.universal.loves)}.`;
}

const BUILDERS: Record<TopicId, (c: KnowledgeContext) => string> = {
  profile, skills, inventory, friends, quests, calendar, perfection, walnuts, caverns, cooking, fish, museum, books, stats, farm, items, gifts,
};

/** El texto de un tema; vacío si la partida no tiene nada de eso. */
export function topicText(id: TopicId, context: KnowledgeContext): string {
  try {
    return BUILDERS[id](context).trim();
  } catch {
    return '';
  }
}

/** Nombres de los vecinos de la partida (para que el modelo elija entre ellos). */
export function villagerNames(): string[] {
  return toArray<any>(getSave()?.player?.friendshipData?.item).filter(f => typeof f === 'object').map(f => String(f.key?.string));
}
