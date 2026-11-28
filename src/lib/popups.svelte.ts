import type { ChestVisual } from './save-game';

export type PopupEntry =
  | { type: 'location'; locationName: string }
  | { type: 'chest'; chest: ChestVisual; locationName: string };

/**
 * Pila de ventanas del mapa (granja → invernadero → su cofre). La pinta PopupStack.svelte,
 * montado una vez por página. Al ser una web de varias páginas, cambiar de página la vacía sola.
 */
export const popups = $state<{ stack: PopupEntry[] }>({ stack: [] });

export function openLocation(locationName: string) {
  popups.stack.push({ type: 'location', locationName });
}

export function openChest(chest: ChestVisual, locationName: string) {
  popups.stack.push({ type: 'chest', chest, locationName });
}

/** Cierra la ventana `index` y todas las que tenga encima. */
export function closePopup(index: number) {
  popups.stack.splice(index);
}
