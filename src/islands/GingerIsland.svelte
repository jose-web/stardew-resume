<script lang="ts">
  import { slide } from 'svelte/transition';
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { formatNumber } from '../lib/format';
  import {
    JOJA_PARROT_COST_PER_WALNUT, QI_WALNUT_ROOM_REQUIREMENT, WALNUT_AREAS, type WalnutArea,
  } from '../lib/golden-walnut-data';
  import { getGoldenWalnutReport, type WalnutStatus } from '../lib/save-game';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);
  const num = (value: number) => formatNumber(value, lang);

  interface AreaGroup {
    area: WalnutArea;
    found: number;
    total: number;
    sources: WalnutStatus[];
  }

  const report = getGoldenWalnutReport();

  const areas: AreaGroup[] = report
    ? WALNUT_AREAS.map(area => {
        const inArea = report.sources.filter(source => source.area === area);
        return {
          area,
          found: inArea.reduce((sum, source) => sum + source.found, 0),
          total: inArea.reduce((sum, source) => sum + source.count, 0),
          sources: inArea,
        };
      })
    : [];

  let showFound = $state(false);
  /** Zona desplegada en la guía (acordeón); null = todas cerradas. */
  let openArea = $state<WalnutArea | null>(areas.find(group => group.found < group.total)?.area ?? null);

  const foundPercent = report ? report.found / report.total * 100 : 0;
  /** Walnuts the game says you found that no tracker accounts for (or vice versa). */
  const trackerMismatch = report ? report.found - report.sources.reduce((sum, source) => sum + source.found, 0) : 0;
  const upgradesCostLeft = report?.upgrades.filter(u => !u.unlocked).reduce((sum, u) => sum + u.cost, 0) ?? 0;
  const upgradesUnlocked = report?.upgrades.filter(u => u.unlocked).length ?? 0;
  const canAffordParrot = !!report && report.money >= report.jojaParrotCost;

  const toggleArea = (area: WalnutArea) => (openArea = openArea === area ? null : area);
  const visibleSources = (group: AreaGroup) => (showFound ? group.sources : group.sources.filter(source => source.missing > 0));
</script>

{#snippet walnut(size: number, cls = '')}
  <svg class={cls} width={size} height={size} viewBox="0 0 10 10" aria-hidden="true"><ellipse cx="5" cy="5.4" rx="3.6" ry="3.2" fill="#D9A441" stroke="#7A4A10" stroke-width=".6"></ellipse></svg>
{/snippet}

{#if !report}
  <p class="note m-0 p-6 text-center italic">{t('GINGER_ISLAND.NO_SAVE')}</p>
{:else}
  {#if !report.visitedIsland}
    <p class="note m-0 px-5 pt-7 pb-5 text-center"><span class="pin"></span>{t('GINGER_ISLAND.NOT_VISITED')}</p>
  {/if}

  <div data-stagger class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-7 items-start">

    <!-- Nueces doradas -->
    <article class="note -rotate-1 px-[22px] pt-[30px] pb-[22px] flex flex-col gap-4" aria-labelledby="walnuts-title">
      <span class="pin"></span>
      <h2 id="walnuts-title" class="m-0 flex items-center gap-2.5 font-label text-xl">
        <svg width="24" height="24" viewBox="0 0 10 10" aria-hidden="true">
          <ellipse cx="5" cy="5.4" rx="3.6" ry="3.2" fill="#D9A441" stroke="#7A4A10" stroke-width=".6"></ellipse>
          <path d="M5 2.4v6" stroke="#7A4A10" stroke-width=".6"></path>
        </svg>
        {t('GINGER_ISLAND.WALNUTS_TITLE')}
      </h2>
      <div class="grid grid-cols-3 gap-2.5 text-center">
        <div class="border-[3px] border-ink px-1 py-2.5">
          <p class="m-0 text-[34px] font-bold">{report.found}</p>
          <p class="m-0 font-label text-[11px]">{t('GINGER_ISLAND.FOUND')}</p>
        </div>
        <div class="border-[3px] border-ink px-1 py-2.5">
          <p class="m-0 text-[34px] font-bold">{report.remaining}</p>
          <p class="m-0 font-label text-[11px]">{t('GINGER_ISLAND.REMAINING')}</p>
        </div>
        <div class="border-[3px] border-ink px-1 py-2.5">
          <p class="m-0 text-[34px] font-bold">{report.inHand}</p>
          <p class="m-0 font-label text-[11px]">{t('GINGER_ISLAND.IN_HAND')}</p>
        </div>
      </div>
      <div class="flex flex-col gap-1.5">
        <div class="flex justify-between text-base">
          <span>{t('GINGER_ISLAND.PROGRESS')}</span>
          <strong>{report.found} / {report.total}</strong>
        </div>
        <div class="h-3.5 bg-tan border-[3px] border-ink">
          <div class="h-full bg-walnut" style:width="{foundPercent}%"></div>
        </div>
      </div>
      <p class="m-0 flex gap-2.5 items-start text-base pt-2.5 border-t-2 border-dotted border-cork">
        {#if report.found >= QI_WALNUT_ROOM_REQUIREMENT}
          <svg class="shrink-0 mt-0.5" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2F7D3A" stroke-width="3.2" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"></path></svg>
          {t('GINGER_ISLAND.QI_ROOM_OPEN')}
        {:else}
          <svg class="shrink-0 mt-0.5" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3B1A05" stroke-width="2.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>
          {t('GINGER_ISLAND.QI_ROOM_LOCKED', { n: QI_WALNUT_ROOM_REQUIREMENT - report.found, req: QI_WALNUT_ROOM_REQUIREMENT })}
        {/if}
      </p>
      {#if trackerMismatch !== 0}
        <p class="m-0 text-sm italic text-muted">{t('GINGER_ISLAND.MISMATCH', { n: trackerMismatch })}</p>
      {/if}
    </article>

    <!-- Loro dorado de Joja -->
    <article class="note rotate-1 px-[22px] pt-[30px] pb-[22px] flex flex-col gap-3.5" aria-labelledby="parrot-title">
      <span class="pin pin-blue"></span>
      <h2 id="parrot-title" class="m-0 font-label text-xl">{t('GINGER_ISLAND.JOJA_PARROT_TITLE')}</h2>
      <p class="m-0 text-base">{t('GINGER_ISLAND.JOJA_PARROT_DESC', { cost: num(JOJA_PARROT_COST_PER_WALNUT) })}</p>

      {#if report.jojaParrotUsed}
        <p class="m-0 border-[3px] border-leaf bg-leaflight p-3 font-bold">{t('GINGER_ISLAND.JOJA_PARROT_USED')}</p>
      {:else if report.remaining === 0}
        <p class="m-0 border-[3px] border-leaf bg-leaflight p-3 font-bold">{t('GINGER_ISLAND.ALL_FOUND')}</p>
      {:else}
        <div class="border-[3px] border-ink bg-paper2 px-3.5 py-3 flex flex-col gap-1.5">
          <span class="text-base">{t('GINGER_ISLAND.JOJA_PARROT_CALC', { n: report.remaining, cost: num(JOJA_PARROT_COST_PER_WALNUT) })}</span>
          <p class="m-0 flex justify-between items-center text-[26px] font-bold">
            <span>{t('GINGER_ISLAND.TOTAL')}</span>
            <span>{num(report.jojaParrotCost)} g</span>
          </p>
          <p class="m-0 flex justify-between text-base">
            <span>{t('GINGER_ISLAND.YOUR_MONEY')}</span>
            <span>{num(report.money)} g</span>
          </p>
        </div>
        {#if canAffordParrot}
          <p class="m-0 self-start bg-leaf text-white px-2.5 py-1 text-base">{t('GINGER_ISLAND.CAN_AFFORD')}</p>
        {:else}
          <p class="m-0 self-start bg-ink text-orange px-2.5 py-1 text-base">
            {t('GINGER_ISLAND.CANNOT_AFFORD', { missing: num(report.jojaParrotCost - report.money) })}
          </p>
        {/if}
      {/if}
      <p class="m-0 text-sm text-muted">{t('GINGER_ISLAND.JOJA_PARROT_WHERE')}</p>
    </article>
  </div>

  <!-- Mejoras de los loros -->
  <section class="panel p-[22px] flex flex-col gap-4" aria-labelledby="upgrades-title">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="upgrades-title" class="panel-title">{t('GINGER_ISLAND.UPGRADES_TITLE')}</h2>
      <span class="text-base">{t('GINGER_ISLAND.UPGRADES_SUMMARY', { done: upgradesUnlocked, total: report.upgrades.length, left: upgradesCostLeft })}</span>
    </div>
    <div data-stagger class="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-2.5">
      {#each report.upgrades as upgrade (upgrade.id)}
        <div class={upgrade.unlocked
            ? 'flex items-center gap-2.5 px-3 py-2.5 border-[3px] border-leaf bg-leaflight'
            : 'flex items-center gap-2.5 px-3 py-2.5 border-[3px] border-cork bg-paper2'}>
          {#if upgrade.unlocked}
            <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2F7D3A" stroke-width="3.2" role="img" aria-label={t('GINGER_ISLAND.UNLOCKED')}><path d="M4 12.5l5 5L20 6.5"></path></svg>
          {:else}
            <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6B4424" stroke-width="2.6" role="img" aria-label={t('GINGER_ISLAND.LOCKED')}><rect x="5" y="11" width="14" height="10"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>
          {/if}
          <span class="flex-1 min-w-0 text-base">{t('GINGER_ISLAND.UPGRADE.' + upgrade.id)}</span>
          <span class="inline-flex items-center gap-1 shrink-0 font-bold">
            {upgrade.cost}
            {@render walnut(14)}
          </span>
        </div>
      {/each}
    </div>
  </section>

  <!-- Guía de nueces -->
  <section class="panel p-[22px] flex flex-col gap-3.5" aria-labelledby="guide-title">
    <div class="flex flex-wrap items-center justify-between gap-2.5">
      <h2 id="guide-title" class="panel-title">{t('GINGER_ISLAND.GUIDE_TITLE')}</h2>
      <label class="inline-flex items-center gap-2 min-h-11 text-base cursor-pointer">
        <input type="checkbox" class="w-5 h-5 accent-ink" bind:checked={showFound}>
        {t('GINGER_ISLAND.SHOW_FOUND')}
      </label>
    </div>
    <p class="m-0 text-sm text-muted">{t('GINGER_ISLAND.COORDS_NOTE')}</p>

    {#each areas as group (group.area)}
      <div class="border-[3px] border-ink bg-paper2">
        <button type="button" onclick={() => toggleArea(group.area)} aria-expanded={openArea === group.area}
          aria-controls="area-{group.area}"
          class="w-full min-h-14 flex flex-wrap items-center gap-x-3.5 gap-y-1 px-3.5 py-2 bg-parch text-ink text-lg text-left cursor-pointer hover:brightness-105">
          <span class="flex-1 min-w-[12rem] font-bold">{t('WALNUTS.AREA.' + group.area)}</span>
          <span class="w-[140px] h-2.5 bg-tan border-2 border-ink">
            <span class="block h-full bg-walnut" style:width="{group.found / group.total * 100}%"></span>
          </span>
          <strong class="w-[64px] text-right">{group.found} / {group.total}</strong>
          <span aria-hidden="true" class="font-label w-4">{openArea === group.area ? '−' : '+'}</span>
        </button>

        {#if openArea === group.area}
          <ul id="area-{group.area}" transition:slide={{ duration: 250 }} class="m-0 p-0 list-none">
            {#each visibleSources(group) as source (source.id)}
              <li class="flex gap-3 items-start px-3.5 py-2.5 border-t-2 border-dotted border-cork text-base" class:opacity-60={source.missing === 0}>
                {#if source.missing === 0}
                  <svg class="shrink-0 mt-0.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2F7D3A" stroke-width="3.2" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"></path></svg>
                {:else}
                  {@render walnut(14, 'shrink-0 mt-[3px]')}
                {/if}
                <div class="flex-1 min-w-0">
                  <p class="m-0">{t('WALNUTS.HINT.' + source.hint, { x: source.x, y: source.y })}</p>
                  {#if source.details && source.missing > 0}
                    <details class="mt-1.5 border-2 border-cork bg-paper">
                      <summary class="cursor-pointer select-none px-2 py-1 font-label text-xs">{t('GINGER_ISLAND.HOW_TO_GET')}</summary>
                      <ul class="flex flex-col gap-1 px-2 pb-2 list-disc list-inside">
                        {#each source.details as detail (detail)}
                          <li>{t('WALNUTS.DETAIL.' + detail)}</li>
                        {/each}
                      </ul>
                    </details>
                  {/if}
                </div>
                <strong class="shrink-0 whitespace-nowrap">
                  {#if source.count > 1}{source.found}/{source.count}{:else}×1{/if}
                </strong>
              </li>
            {:else}
              <li class="px-3.5 py-2.5 border-t-2 border-dotted border-cork text-base text-center italic">{t('GINGER_ISLAND.AREA_COMPLETE')}</li>
            {/each}
          </ul>
        {/if}
      </div>
    {/each}
  </section>
{/if}
