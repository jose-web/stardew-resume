<script lang="ts">
  import { useI18n } from '../i18n/context';

  /** Fila de 10 corazones pixelados, como en el menú social del juego. */
  let { value, size = 14 }: { value: number; size?: number } = $props();

  const { t } = useI18n();
  const slots = $derived(Array.from({ length: 10 }, (_, i) => i < Math.max(0, Math.min(10, value))));
</script>

<span class="inline-flex gap-[2px]" role="img" aria-label={t('SOCIAL.HEARTS_LABEL', { n: value })}>
  {#each slots as filled, i (i)}
    <svg width={size} height={size * 6 / 7} viewBox="0 0 7 6" aria-hidden="true">
      <path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" fill={filled ? '#D8304A' : '#E2C08F'}></path>
    </svg>
  {/each}
</span>
