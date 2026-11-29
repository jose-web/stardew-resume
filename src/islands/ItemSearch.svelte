<script lang="ts">
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { formatNumber } from '../lib/format';
  import { locationLabel } from '../lib/locations';
  import { ITEM_NAMES_ES, normalizeSearch } from '../lib/item-names-es';
  import { hideBrokenImage, hideSpriteFallback, itemDisplayName, itemSpriteUrl } from '../lib/item-names';
  import { asset, pageUrl } from '../lib/paths';
  import { searchItem, type ItemHit } from '../lib/save-game';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);

  /** Con la búsqueda vacía salen todos los objetos y pueden ser miles: se pintan por páginas. */
  const PAGE_SIZE = 120;

  let query = $state('');
  let visibleCount = $state(PAGE_SIZE);

  const result = $derived.by(() => {
    const normalized = normalizeSearch(query);
    // Busca por el nombre interno (inglés) y también por la traducción al español.
    const matchesSpanish = (name: string) => !!normalized && normalizeSearch(ITEM_NAMES_ES[name] ?? '').includes(normalized);
    const { total, hits } = searchItem(query, matchesSpanish);
    return { total, hits: hits.sort((a, b) => b.quantity - a.quantity) };
  });

  const places = $derived.by(() => {
    const totals = new Map<string, number>();
    for (const hit of result.hits) {
      const place = hit.locationName ? locationLabel(hit.locationName, t) : t('CONTAINER.' + hit.container);
      totals.set(place, (totals.get(place) ?? 0) + hit.quantity);
    }
    const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    const max = sorted[0]?.[1] ?? 1;
    return sorted.map(([name, quantity]) => ({ name, quantity, percent: quantity / max * 100 }));
  });

  const visibleHits = $derived(result.hits.slice(0, visibleCount));

  function onInput() {
    visibleCount = PAGE_SIZE;
  }

  function containerLabel(hit: ItemHit): string {
    const label = t('CONTAINER.' + hit.container);
    if (hit.container === 'Cofre' || hit.container === 'Nevera') {
      return label + (hit.tileX !== undefined ? ` (${hit.tileX}, ${hit.tileY})` : '');
    }
    return label;
  }

</script>

<div class="note px-[22px] pt-[26px] pb-5 flex flex-col gap-2.5">
  <span class="pin" style="left: 22px; margin-left: 0"></span>
  <span class="pin" style="left: auto; right: 22px; margin-left: 0"></span>
  <label for="item-query" class="font-label text-sm">{t('ITEM_SEARCH.LABEL')}</label>
  <div class="flex items-center gap-3 border-4 border-ink bg-paper2 px-3.5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3B1A05" stroke-width="2.6" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5"></circle>
      <path d="M15.5 15.5L21 21"></path>
    </svg>
    <input id="item-query" type="search" bind:value={query} oninput={onInput} placeholder={t('ITEM_SEARCH.PLACEHOLDER')}
      class="flex-1 min-w-0 min-h-[52px] border-0 bg-transparent text-[22px] text-ink outline-none placeholder:text-[#8A6A48]">
  </div>
  <p class="m-0 text-[15px] text-muted">{t('ITEM_SEARCH.HINT')}</p>
  <p class="m-0 text-xl">{@html t('ITEM_SEARCH.TOTAL', { total: formatNumber(result.total, lang), count: places.length })}</p>
</div>

<div class="flex flex-wrap gap-7 items-start">
  <div data-stagger class="flex-[999_1_560px] min-w-0 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3.5">
    {#each visibleHits as hit, index (index)}
      <article class="bg-paper border-[3px] border-ink flex items-center gap-3 px-3 py-2.5" style="box-shadow: 0 4px 0 rgba(60,25,5,.3)">
        <div class="relative w-12 h-12 shrink-0 bg-tan border-[3px] border-sign flex items-center justify-center font-label text-muted">
          <span aria-hidden="true">?</span>
          <img loading="lazy" class="absolute inset-1 w-9 h-9 object-contain pixelated" alt="" src={itemSpriteUrl(hit.name)}
            onload={hideSpriteFallback} onerror={hideBrokenImage}>
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex justify-between gap-2">
            <h2 class="m-0 text-[19px] font-bold truncate">{itemDisplayName(hit.name, lang)}</h2>
            <span class="font-label text-[15px] whitespace-nowrap">×{hit.quantity}</span>
          </div>
          {#if itemDisplayName(hit.name, lang) !== hit.name}
            <p lang="en" class="m-0 text-[13px] text-muted">{hit.name}</p>
          {/if}
          <p class="m-0 text-[15px]">
            {#if hit.locationName && hit.container !== 'Inventario'}
              <a href={pageUrl(lang, 'map', { location: hit.locationName, tileX: hit.tileX, tileY: hit.tileY })}>
                {locationLabel(hit.locationName, t)} · {containerLabel(hit)}
              </a>
            {:else}
              {containerLabel(hit)}
            {/if}
          </p>
        </div>
      </article>
    {:else}
      <p class="col-span-full m-0 bg-paper p-[18px] text-center">{t('ITEM_SEARCH.NOT_FOUND')}</p>
    {/each}
    {#if visibleCount < result.hits.length}
      <button type="button" onclick={() => (visibleCount += PAGE_SIZE)} class="dark-btn col-span-full justify-self-center">
        {t('ITEM_SEARCH.SHOW_MORE', { shown: visibleCount, total: result.hits.length })}
      </button>
    {/if}
  </div>

  {#if places.length > 0}
    <aside class="note rotate-1 flex-[1_1_260px] px-5 pt-7 pb-5 flex flex-col gap-2.5" aria-labelledby="where-title">
      <span class="pin pin-green"></span>
      <h2 id="where-title" class="m-0 font-label text-lg">{t('ITEM_SEARCH.WHERE_TITLE')}</h2>
      {#each places as place (place.name)}
        <div class="flex flex-col gap-1">
          <div class="flex justify-between gap-2"><span>{place.name}</span><strong>{formatNumber(place.quantity, lang)}</strong></div>
          <div class="bar"><div class="h-full bg-sign" style:width="{place.percent}%"></div></div>
        </div>
      {/each}
    </aside>
  {/if}
</div>
