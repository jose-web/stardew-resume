import { Component, ElementRef, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { FriendshipDataItem, SaveGame } from '../../type/SaveGame';
import { SaveGameService } from '../../services/save-game.service';
import { GIFT_TASTE_KEYS, GiftTasteData, GiftTastes, GiftTastesService } from '../../services/gift-tastes.service';
import { ITEM_NAMES_ES } from '../../services/item-names-es';

type SortMode = 'desc' | 'az' | 'asc';

interface Villager {
  name: string;
  hearts: number;
  points: number;
  status: string;
}

const NOTE_ROTATIONS = [-1.5, 1, -0.5, 1.5, -1, 0.5];
const PIN_CLASSES = ['', 'pin-green', 'pin-blue', 'pin-yellow'];

@Component({
  templateUrl: './social.component.html',
  styleUrl: './social.component.scss',
})
export class SocialComponent implements OnInit {

  private readonly saveGame = inject(SaveGameService);
  private readonly giftTastes = inject(GiftTastesService);
  private readonly translate = inject(TranslateService);

  @ViewChild('closeGiftsButton') private closeGiftsButton?: ElementRef<HTMLButtonElement>;
  private lastFocused: HTMLElement | null = null;

  public readonly sortModes: { id: SortMode; label: string }[] = [
    { id: 'desc', label: 'SOCIAL.SORT_DESC' },
    { id: 'az', label: 'SOCIAL.SORT_AZ' },
    { id: 'asc', label: 'SOCIAL.SORT_ASC' },
  ];

  public readonly tasteKeys = GIFT_TASTE_KEYS;

  public readonly sort = signal<SortMode>('desc');
  private readonly villagers = signal<Villager[]>([]);

  public readonly sorted = computed(() => {
    const list = [...this.villagers()];
    switch (this.sort()) {
      case 'desc': return list.sort((a, b) => b.points - a.points);
      case 'asc': return list.sort((a, b) => a.points - b.points);
      case 'az': return list.sort((a, b) => a.name.localeCompare(b.name));
    }
  });

  public readonly maxed = computed(() => this.villagers().filter(v => v.hearts === 10).length);
  public readonly noFriendship = computed(() => this.villagers().filter(v => v.points === 0).length);
  public readonly total = computed(() => this.villagers().length);

  /** Vecino cuya ventana de gustos está abierta. */
  public readonly selected = signal<Villager | null>(null);
  private readonly tasteData = signal<GiftTasteData | null>(null);
  public readonly tastesLoading = signal(false);

  public readonly selectedTastes = computed<GiftTastes | null>(() => {
    const villager = this.selected();
    return villager ? this.tasteData()?.villagers[villager.name] ?? null : null;
  });
  public readonly universalTastes = computed(() => this.tasteData()?.universal ?? null);

  ngOnInit() {
    const raw = sessionStorage.getItem("saveGames");
    if (!raw) return;

    // A single <item> comes out of xml2json as an object (and none as ""), not an array.
    const info: SaveGame = JSON.parse(raw).SaveGame
    const friends = this.saveGame.toArray<FriendshipDataItem>(info.player?.friendshipData?.item).filter(friend => typeof friend === 'object')
    this.villagers.set(friends.map(friend => {
      const points = Number(friend.value?.Friendship?.Points ?? 0);
      return {
        name: String(friend.key.string),
        points,
        hearts: this.saveGame.friendshipHearts(points),
        status: String(friend.value?.Friendship?.Status ?? ''),
      };
    }));
  }

  openGifts(villager: Villager, event: Event) {
    this.lastFocused = event.currentTarget as HTMLElement;
    this.selected.set(villager);

    if (!this.tasteData()) {
      this.tastesLoading.set(true);
      this.giftTastes.data$.subscribe({
        next: data => { this.tasteData.set(data); this.tastesLoading.set(false); },
        error: () => this.tastesLoading.set(false),
      });
    }
    setTimeout(() => this.closeGiftsButton?.nativeElement.focus());
  }

  closeGifts() {
    this.selected.set(null);
    this.lastFocused?.focus();
    this.lastFocused = null;
  }

  /** Nombre del objeto en el idioma actual (las categorías tipo «All Eggs» se quedan en inglés). */
  giftName(name: string): string {
    return this.translate.getCurrentLang() === 'es' ? (ITEM_NAMES_ES[name] ?? name) : name;
  }

  noteRotation(index: number): string {
    return `rotate(${NOTE_ROTATIONS[index % NOTE_ROTATIONS.length]}deg)`;
  }

  pinClass(index: number): string {
    return PIN_CLASSES[index % PIN_CLASSES.length];
  }
}
