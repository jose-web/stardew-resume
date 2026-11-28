import { asset } from './paths';

export type GiftTasteKey = 'loves' | 'likes' | 'neutrals' | 'dislikes' | 'hates';
export type GiftTastes = Record<GiftTasteKey, string[]>;

export interface GiftTasteData {
  universal: GiftTastes;
  villagers: Record<string, GiftTastes>;
}

export const GIFT_TASTE_KEYS: readonly GiftTasteKey[] = ['loves', 'likes', 'neutrals', 'dislikes', 'hates'];

let request: Promise<GiftTasteData> | null = null;

/** Gustos de regalo de cada vecino (public/assets/data/gift-tastes.json). Se descarga una sola vez y solo si hace falta. */
export function loadGiftTastes(): Promise<GiftTasteData> {
  request ??= fetch(asset('assets/data/gift-tastes.json')).then(response => {
    if (!response.ok) throw new Error('gift-tastes ' + response.status);
    return response.json();
  });
  request.catch(() => { request = null; });
  return request;
}
