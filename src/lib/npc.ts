import { asset } from './paths';
import { getSave, toArray } from './save-game';

/**
 * Iconos de 16×16 de public/assets/npc/ (la cabeza de su sprite, generados por
 * scripts/make-npc-icons.mjs). Los nombres son los de la partida (friendshipData, misiones).
 */
const ICONS = new Set([
  'Abigail', 'Alex', 'Birdie', 'Caroline', 'Clint', 'Demetrius', 'Dwarf', 'Elliott', 'Emily', 'Evelyn', 'George',
  'Gourmand', 'Governor', 'Gunther', 'Gus', 'Haley', 'Harvey', 'Henchman', 'Jas', 'Jodi', 'Kent', 'Krobus', 'Leah',
  'Leo', 'Lewis', 'Linus', 'Marcello', 'Marlon', 'Marnie', 'Maru', 'Morris', 'MrQi', 'Pam', 'Penny', 'Pierre',
  'Robin', 'SafariGuy', 'Sam', 'Sandy', 'Sebastian', 'Shane', 'Vincent', 'Willy', 'Wizard',
]);
const ALIASES: Record<string, string> = { 'Mister Qi': 'MrQi', Qi: 'MrQi' };

interface Child { baby: boolean; girl: boolean; dark: boolean; }

let children: Map<string, Child> | undefined;

/**
 * Hijos del granjero. Son NPC con whichKidIsThis/daysOld: xml2json pierde el xsi:type="Child",
 * así que se reconocen por esos campos. Age: 0-2 bebé, 3 niño que ya anda.
 */
function readChildren(): Map<string, Child> {
  if (children) return children;
  children = new Map();
  for (const location of toArray<any>(getSave()?.locations?.GameLocation)) {
    for (const npc of toArray<any>(location?.characters?.NPC)) {
      if (typeof npc !== 'object' || (npc.whichKidIsThis === undefined && npc.daysOld === undefined)) continue;
      const gender = String(npc.Gender ?? npc.gender ?? '');
      children.set(String(npc.name), {
        baby: Number(npc.Age ?? npc.age ?? 0) < 3,
        girl: gender === '1' || gender.toLowerCase() === 'female',
        dark: String(npc.darkSkinned) === 'true',
      });
    }
  }
  return children;
}

/** URL del icono de un vecino o de un hijo; null si no hay. */
export function npcPortraitUrl(name: string): string | null {
  const id = ALIASES[name] ?? name;
  if (ICONS.has(id)) return asset(`assets/npc/${id}.png`);
  const child = readChildren().get(name);
  if (!child) return null;
  const kind = child.baby ? 'baby' : child.girl ? 'girl' : 'boy';
  return asset(`assets/npc/child-${kind}${child.dark ? '-dark' : ''}.png`);
}
