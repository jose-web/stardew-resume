import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';

export type GiftTasteKey = 'loves' | 'likes' | 'neutrals' | 'dislikes' | 'hates';
export type GiftTastes = Record<GiftTasteKey, string[]>;

export interface GiftTasteData {
  universal: GiftTastes;
  villagers: Record<string, GiftTastes>;
}

export const GIFT_TASTE_KEYS: readonly GiftTasteKey[] = ['loves', 'likes', 'neutrals', 'dislikes', 'hates'];

/** Gustos de regalo de cada vecino (assets/data/gift-tastes.json). Se descarga una sola vez y solo si hace falta. */
@Injectable({ providedIn: 'root' })
export class GiftTastesService {
  private readonly http = inject(HttpClient);

  readonly data$: Observable<GiftTasteData> = this.http
    .get<GiftTasteData>('assets/data/gift-tastes.json')
    .pipe(shareReplay({ bufferSize: 1, refCount: false }));
}
