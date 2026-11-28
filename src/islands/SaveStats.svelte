<script lang="ts">
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { formatNumber } from '../lib/format';
  import { getSave } from '../lib/save-game';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);

  const save = getSave();
  const money = Number(save?.player?.money ?? 0);
  const walnuts = Number(save?.goldenWalnuts ?? 0);
</script>

<span class="inline-flex items-center gap-2">
  <svg width="20" height="20" viewBox="0 0 10 10" aria-hidden="true">
    <path d="M3 1h4v1h1v1h1v4H8v1H7v1H3V8H2V7H1V3h1V2h1z" fill="#F2C14E" stroke="#8A5A00" stroke-width=".6"></path>
  </svg>
  <strong>{formatNumber(money, lang)} g</strong>
</span>
<span class="inline-flex items-center gap-2">
  <svg width="20" height="20" viewBox="0 0 10 10" aria-hidden="true">
    <ellipse cx="5" cy="5.4" rx="3.6" ry="3.2" fill="#D9A441" stroke="#7A4A10" stroke-width=".6"></ellipse>
    <path d="M5 2.4v6" stroke="#7A4A10" stroke-width=".6"></path>
  </svg>
  <span><strong>{formatNumber(walnuts, lang)}</strong> {t('HEADER.WALNUTS')}</span>
</span>
