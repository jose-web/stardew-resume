<script lang="ts">
  import { useI18n } from '../i18n/context';
  import type { Almanac } from '../lib/farmer';
  import { formatNumber } from '../lib/format';
  import { giftTasteLabel } from '../lib/gift-taste-names';
  import ItemIcon from './ItemIcon.svelte';
  import NpcIcon from './NpcIcon.svelte';
  import { asset } from '../lib/paths';

  /**
   * «Hoy y esta semana»: lo que conviene saber para planear el día. La suerte (como la cuenta la
   * adivina del canal de la tele), el tiempo de mañana, quién cumple años en 7 días y qué le
   * encanta, y cómo va el dinero.
   */
  let { almanac }: { almanac: Almanac } = $props();
  const { t, lang } = useI18n();
  const fmt = (n: number) => formatNumber(n, lang);

  const SEASON_KEY: Record<string, string> = { spring: 'Spring', summer: 'Summer', fall: 'Fall', winter: 'Winter' };
  const seasonName = (s: string) => t('SEASON.' + (SEASON_KEY[s] ?? s));

  /** Niveles de suerte como los dice el canal de la adivina. */
  const luckLevel = $derived(
    almanac.luck > 0.07 ? 'great' : almanac.luck > 0.02 ? 'good' : almanac.luck >= -0.02 ? 'neutral' : almanac.luck >= -0.07 ? 'bad' : 'awful',
  );
  const LUCK_STYLE: Record<string, string> = {
    great: 'bg-leaf text-white', good: 'bg-leaflight text-ink', neutral: 'bg-parch text-ink', bad: 'bg-[#f3c9a8] text-ink', awful: 'bg-heart text-white',
  };

  const WEATHER_ICON: Record<string, string> = { Sun: '☀️', Rain: '🌧️', Storm: '⛈️', Snow: '❄️', Wind: '🍃', Festival: '🎪', Wedding: '💍', GreenRain: '🌿' };
  const weatherKey = (w: string) => (WEATHER_ICON[w] ? w : 'Sun');

  // Regalos que les encantan (data/gift-tastes.json, se pide al abrir la página).
  let loves = $state<Record<string, string[]>>({});
  $effect(() => {
    if (almanac.birthdays.length === 0) return;
    fetch(asset('assets/data/gift-tastes.json'))
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (!data?.villagers) return;
        loves = Object.fromEntries(almanac.birthdays.map(b => [b.name, (data.villagers[b.name]?.loves ?? []).slice(0, 5)]));
      })
      .catch(() => {});
  });

  function when(inDays: number): string {
    if (inDays === 0) return t('FARMER.ALMANAC.TODAY');
    if (inDays === 1) return t('FARMER.ALMANAC.TOMORROW');
    return t('FARMER.ALMANAC.IN_DAYS', { n: inDays });
  }
</script>

<section aria-labelledby="farmer-almanac" class="panel flex flex-col gap-4 p-5">
  <h2 id="farmer-almanac" class="panel-title text-lg">{t('FARMER.ALMANAC.TITLE')}</h2>

  <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,190px),1fr))] gap-3">
    <div class="border-[3px] border-ink bg-paper px-3 py-2.5 flex flex-col gap-1">
      <span class="text-sm text-muted">{t('FARMER.ALMANAC.DATE')}</span>
      <strong class="text-[17px]">{t('FARMER.ALMANAC.WEEKDAY.' + almanac.weekday)} {almanac.day}</strong>
      <span class="text-[15px]">{seasonName(almanac.season)} · {t('FARMER.ALMANAC.YEAR', { n: almanac.year })}</span>
    </div>
    <div class={'border-[3px] border-ink px-3 py-2.5 flex flex-col gap-1 ' + LUCK_STYLE[luckLevel]}>
      <span class="text-sm opacity-80">{t('FARMER.ALMANAC.LUCK')}</span>
      <strong class="text-[17px]">{t('FARMER.ALMANAC.LUCK_LEVEL.' + luckLevel)}</strong>
      <span class="text-[13px] opacity-90">{t('FARMER.ALMANAC.LUCK_TIP.' + luckLevel)}</span>
    </div>
    <div class="border-[3px] border-ink bg-paper px-3 py-2.5 flex flex-col gap-1">
      <span class="text-sm text-muted">{t('FARMER.ALMANAC.WEATHER_TOMORROW')}</span>
      <strong class="text-[17px]"><span aria-hidden="true">{WEATHER_ICON[weatherKey(almanac.tomorrow)]}</span> {t('FARMER.ALMANAC.WEATHER.' + weatherKey(almanac.tomorrow))}</strong>
      <span class="text-[13px] text-muted">{t('FARMER.ALMANAC.WEATHER_TIP.' + weatherKey(almanac.tomorrow))}</span>
    </div>
    <div class="border-[3px] border-ink bg-paper px-3 py-2.5 flex flex-col gap-1">
      <span class="text-sm text-muted">{t('FARMER.ALMANAC.MONEY')}</span>
      <strong class="text-[17px] inline-flex items-center gap-1.5">
        <img src={asset('assets/ui/coin.png')} alt="" class="w-4 h-4 pixelated">{fmt(almanac.money.current)} g
      </strong>
      <span class="text-[13px] text-muted">{t('FARMER.ALMANAC.PER_DAY', { n: fmt(almanac.money.perDay) })}</span>
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <h3 class="m-0 font-label text-[13px]">{t('FARMER.ALMANAC.BIRTHDAYS')}</h3>
    {#if almanac.birthdays.length === 0}
      <p class="m-0 italic text-muted">{t('FARMER.ALMANAC.NO_BIRTHDAYS')}</p>
    {:else}
      <ul class="m-0 p-0 list-none grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-2.5">
        {#each almanac.birthdays as b (b.name)}
          <li class={b.inDays === 0 ? 'border-[3px] border-heart bg-[#fbe1e1] px-3 py-2 flex flex-col gap-1.5' : 'border-[3px] border-cork bg-paper px-3 py-2 flex flex-col gap-1.5'}>
            <div class="flex items-center gap-2">
              <NpcIcon name={b.name} class="w-7 h-7" />
              <strong class="text-[17px]">{b.name}</strong>
              <span class="text-sm text-muted">{b.day} · {seasonName(b.season)}</span>
              <span class={b.inDays === 0 ? 'ml-auto font-label text-xs bg-heart text-white px-2 py-0.5' : 'ml-auto font-label text-xs bg-ink text-orange px-2 py-0.5'}>{when(b.inDays)}</span>
            </div>
            <span class="text-sm">{t('FARMER.ALMANAC.HEARTS', { n: b.hearts })}</span>
            {#if loves[b.name]?.length}
              <div class="flex flex-wrap items-center gap-1">
                <span class="text-[13px] text-muted">{t('FARMER.ALMANAC.LOVES')}</span>
                {#each loves[b.name] as gift (gift)}
                  <span role="img" aria-label={giftTasteLabel(gift, lang)} title={giftTasteLabel(gift, lang)} class="inline-flex">
                    <ItemIcon name={gift} class="w-6 h-6" fallback="?" fallbackClass="text-[10px] text-muted" />
                  </span>
                {/each}
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</section>
