import { NPC_ICONS, NPC_SHEET } from './npc-icons';
import { asset } from './paths';
import { getSave, toArray } from './save-game';

/**
 * Iconos de 16×16 de los personajes, todos en una hoja: public/assets/atlas/npc.png (la cabeza de su
 * sprite, generados por scripts/make-npc-icons.mjs). Los nombres son los de la partida
 * (friendshipData, misiones).
 */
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

/** Nombre del icono de un vecino o de un hijo en la hoja; null si no hay. */
function iconName(name: string): string | null {
  const id = ALIASES[name] ?? name;
  if (NPC_ICONS[id]) return id;
  const child = readChildren().get(name);
  if (!child) return null;
  const kind = child.baby ? 'baby' : child.girl ? 'girl' : 'boy';
  return `child-${kind}${child.dark ? '-dark' : ''}`;
}

/**
 * Estilo que pinta el icono de un vecino o de un hijo como fondo de su caja (se recorta de la hoja
 * y se escala con porcentajes); null si no hay icono. Va en propiedades sueltas para no pisar el
 * color de fondo de la caja.
 */
export function npcIconStyle(name: string): string | null {
  const id = iconName(name);
  const at = id ? NPC_ICONS[id] : undefined;
  if (!at) return null;
  const [x, y] = at;
  return [
    `background-image:url(${asset('assets/atlas/npc.png')})`,
    `background-size:${(NPC_SHEET.w / 16) * 100}% ${(NPC_SHEET.h / 16) * 100}%`,
    `background-position:${(x / (NPC_SHEET.w - 16)) * 100}% ${(y / (NPC_SHEET.h - 16)) * 100}%`,
    'background-repeat:no-repeat',
  ].join(';');
}
