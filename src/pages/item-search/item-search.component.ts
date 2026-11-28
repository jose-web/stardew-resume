import { Component } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';
import { ItemHit, SaveGameService } from '../../services/save-game.service';
import { ITEM_NAMES_ES, normalizeSearch } from '../../services/item-names-es';

const PAGE_SIZE = 120;

interface PlaceTotal {
  name: string;
  quantity: number;
  percent: number;
}

@Component({
  selector: 'app-item-search',
  templateUrl: './item-search.component.html',
  styleUrl: './item-search.component.scss',
})
export class ItemSearchComponent {

  public origin = window.location.origin.includes('localhost') ? '' : "/stardew-resume/"

  public search = new FormControl('');
  public total = 0;
  public hits: ItemHit[] = [];
  public places: PlaceTotal[] = [];
  /** Cuántos resultados se pintan; con la búsqueda vacía salen todos los objetos y pueden ser miles. */
  public visibleCount = PAGE_SIZE;

  constructor(
    private saveGameService: SaveGameService,
    private translate: TranslateService,
  ) {
    this.search.valueChanges.subscribe(value => this.runSearch(value ?? ''));
    this.runSearch('');
  }

  get visibleHits(): ItemHit[] {
    return this.hits.slice(0, this.visibleCount);
  }

  showMore() {
    this.visibleCount += PAGE_SIZE;
  }

  private runSearch(query: string) {
    const normalized = normalizeSearch(query);
    this.visibleCount = PAGE_SIZE;

    // Busca por el nombre interno (inglés) y también por la traducción al español.
    const matchesSpanish = (name: string) => !!normalized && normalizeSearch(ITEM_NAMES_ES[name] ?? '').includes(normalized);
    const result = this.saveGameService.searchItem(query, matchesSpanish);
    this.total = result.total;
    this.hits = result.hits.sort((a, b) => b.quantity - a.quantity);
    this.places = this.groupByPlace(this.hits);
  }

  private groupByPlace(hits: ItemHit[]): PlaceTotal[] {
    const totals = new Map<string, number>();
    for (const hit of hits) {
      const place = hit.locationName || this.translate.instant('CONTAINER.' + hit.container);
      totals.set(place, (totals.get(place) ?? 0) + hit.quantity);
    }
    const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    const max = sorted[0]?.[1] ?? 1;
    return sorted.map(([name, quantity]) => ({ name, quantity, percent: quantity / max * 100 }));
  }

  /** Nombre a mostrar en el idioma actual; si no hay traducción, el de la partida. */
  displayName(name: string): string {
    return this.translate.getCurrentLang() === 'es' ? (ITEM_NAMES_ES[name] ?? name) : name;
  }

  formatNumber(value: number): string {
    return value.toLocaleString(this.translate.getCurrentLang() === 'en' ? 'en-US' : 'es-ES');
  }

  spriteName(name: string): string {
    return name.replaceAll(' ', '_');
  }

  onImageError(event: Event) {
    (event.target as HTMLImageElement).style.display = 'none';
  }

  containerLabel(hit: ItemHit): string {
    const label = this.translate.instant('CONTAINER.' + hit.container);
    if (hit.container === 'Cofre' || hit.container === 'Nevera') {
      return label + (hit.tileX !== undefined ? ` (${hit.tileX}, ${hit.tileY})` : '');
    }
    return label;
  }
}
