import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Fila de 10 corazones pixelados, como en el menú social del juego. */
@Component({
  selector: 'app-hearts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex gap-[2px]" role="img" [attr.aria-label]="'SOCIAL.HEARTS_LABEL' | translate: { n: value() }">
      @for (filled of slots(); track $index) {
        <svg [attr.width]="size()" [attr.height]="size() * 6 / 7" viewBox="0 0 7 6" aria-hidden="true">
          <path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" [attr.fill]="filled ? '#D8304A' : '#E2C08F'"></path>
        </svg>
      }
    </span>
  `,
})
export class HeartsComponent {
  readonly value = input.required<number>();
  readonly size = input(14);

  protected readonly slots = computed(() => {
    const value = Math.max(0, Math.min(10, this.value()));
    return Array.from({ length: 10 }, (_, i) => i < value);
  });
}
