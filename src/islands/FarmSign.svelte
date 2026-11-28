<script lang="ts">
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { getSave } from '../lib/save-game';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);

  const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
  const player = getSave()?.player;
</script>

<p class="m-0 font-label font-bold text-[32px] sm:text-[44px] leading-tight text-parch tracking-[2px] break-words"
  style="text-shadow: 3px 3px 0 #4A2006">{player?.farmName ?? '\u00a0'}</p>
<p class="mt-1 mb-0 text-parch text-lg">
  {#if player}
    {t('HEADER.FARM_OF', { name: player.name })} ·
    {t('HEADER.DATE', {
      day: Number(player.dayOfMonthForSaveGame),
      season: t('SEASON.' + SEASONS[Number(player.seasonForSaveGame)]),
      year: Number(player.yearForSaveGame),
    })}
  {:else}
    &nbsp;
  {/if}
</p>
