import { Component, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { PerfectionCategory, PerfectionCategoryId, ProgressService } from '../../services/progress.service';

type SortMode = 'missing' | 'game';

@Component({
  selector: 'app-perfection',
  templateUrl: './perfection.component.html',
})
export class PerfectionComponent {

  private readonly progress = inject(ProgressService);
  private readonly translate = inject(TranslateService);

  public readonly report = this.progress.getPerfection();

  public readonly sortModes: { id: SortMode; label: string }[] = [
    { id: 'missing', label: 'PERFECTION.SORT_MISSING' },
    { id: 'game', label: 'PERFECTION.SORT_GAME' },
  ];
  public readonly sort = signal<SortMode>('missing');

  private readonly byMissing = (this.report?.categories ?? []).slice().sort((a, b) => b.missing - a.missing);

  /** Categoría desplegada; de entrada, la que más falta y tiene detalle. */
  public readonly open = signal<PerfectionCategoryId | null>(
    this.byMissing.find(c => c.missing > 0 && c.details.length > 1)?.id ?? null);

  public readonly categories = computed<PerfectionCategory[]>(() =>
    this.sort() === 'missing' ? this.byMissing : this.report?.categories ?? []);

  public readonly shortcuts = this.byMissing.filter(c => c.missing > 0.005).slice(0, 4);

  toggle(id: PerfectionCategoryId) {
    this.open.update(current => current === id ? null : id);
  }

  gaugeBackground(total: number): string {
    return `conic-gradient(#9B5CFF 0 ${total}%, #2E2054 ${total}% 100%)`;
  }

  format(value: number, digits = 1): string {
    const locale = this.translate.getCurrentLang() === 'en' ? 'en-US' : 'es-ES';
    return value.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: digits });
  }

  percent(category: PerfectionCategory): number {
    return Math.min(100, category.count / category.total * 100);
  }
}
