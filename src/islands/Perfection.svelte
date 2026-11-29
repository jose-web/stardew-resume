<script lang="ts">
  import { flip } from 'svelte/animate';
  import { slide } from 'svelte/transition';
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { formatNumber } from '../lib/format';
  import ItemIcon from '../components/ItemIcon.svelte';
  import { itemDisplayName } from '../lib/item-names';
  import NpcIcon from '../components/NpcIcon.svelte';
  import { getPerfection, type PerfectionCategory, type PerfectionCategoryId } from '../lib/progress';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);
  const format = (value: number, digits = 1) => formatNumber(value, lang, digits);

  type SortMode = 'missing' | 'game';

  const report = getPerfection();

  const sortModes: { id: SortMode; label: string }[] = [
    { id: 'missing', label: 'PERFECTION.SORT_MISSING' },
    { id: 'game', label: 'PERFECTION.SORT_GAME' },
  ];
  let sort = $state<SortMode>('missing');

  const byMissing = (report?.categories ?? []).slice().sort((a, b) => b.missing - a.missing);

  /** Categoría desplegada; de entrada, la que más falta y tiene detalle. */
  let open = $state<PerfectionCategoryId | null>(byMissing.find(c => c.missing > 0 && c.details.length > 1)?.id ?? null);

  const categories = $derived<PerfectionCategory[]>(sort === 'missing' ? byMissing : report?.categories ?? []);
  const shortcuts = byMissing.filter(c => c.missing > 0.005).slice(0, 4);

  const toggle = (id: PerfectionCategoryId) => (open = open === id ? null : id);
  const percent = (category: PerfectionCategory) => Math.min(100, category.count / category.total * 100);
</script>

{#if report}
  <div class="flex flex-wrap gap-7 items-stretch">
    <!-- Indicador -->
    <div class="flex-[1_1_300px] flex flex-col items-center justify-center gap-3.5 bg-qi-panel border-[3px] border-qi-line px-5 py-7">
      <div role="img" aria-label={t('PERFECTION.GAUGE_LABEL', { n: format(report.total) })}
        class="w-[230px] h-[230px] rounded-full flex items-center justify-center"
        style="box-shadow: 0 0 0 6px #0E0820, 0 0 0 9px #4B2D86"
        style:background="conic-gradient(#9B5CFF 0 {report.total}%, #2E2054 {report.total}% 100%)">
        <div class="w-[176px] h-[176px] rounded-full bg-qi-night flex flex-col items-center justify-center gap-0.5">
          <span class="font-label text-[44px] leading-none text-white">{format(report.total)}%</span>
          <span class="text-[15px] text-qi-muted">{t('PERFECTION.OF_PERFECTION')}</span>
        </div>
      </div>
      <div class="flex flex-wrap justify-center gap-2 text-[15px]">
        <span class="border-2 border-qi-line px-2.5 py-0.5">{@html t('PERFECTION.MISSING', { n: format(100 - report.total) })}</span>
        <span class="border-2 border-qi-line px-2.5 py-0.5">{@html t('PERFECTION.WAIVERS', { n: report.waivers })}</span>
      </div>
    </div>

    <aside class="flex-[2_1_420px] flex flex-col gap-4" aria-labelledby="qi-from">
      <div class="relative bg-qi-deep border-[3px] border-qi-cyan px-[22px] pt-[22px] pb-5 flex flex-col gap-2.5">
        <span class="absolute -top-3.5 left-[18px] bg-qi-cyan text-qi-deep font-label text-xs px-2.5 py-[3px]">{t('PERFECTION.QI_BADGE')}</span>
        <h2 id="qi-from" class="m-0 font-label text-lg text-qi-cyan">{t('PERFECTION.QI_FROM')}</h2>
        <p class="m-0 text-lg leading-[1.45]">
          {#if report.total >= 100}
            {t('PERFECTION.QI_MESSAGE_DONE')}
          {:else}
            {t('PERFECTION.QI_MESSAGE', { n: format(report.total) })}
          {/if}
        </p>
      </div>

      {#if shortcuts.length > 0}
        <div class="bg-qi-panel border-[3px] border-qi-line px-5 py-[18px] flex flex-col gap-3">
          <h2 class="m-0 font-label text-[15px] text-qi-gold">{t('PERFECTION.SHORTCUTS')}</h2>
          {#each shortcuts as shortcut (shortcut.id)}
            <div class="flex items-center gap-3">
              <span class="w-[60px] shrink-0 text-center font-label text-[15px] text-qi-deep bg-qi-gold py-0.5">+{format(shortcut.missing, 2)}</span>
              <div class="flex-1 min-w-0">
                <p class="m-0 font-bold">{t('PERFECTION.CAT.' + shortcut.id + '.NAME')}</p>
                <p class="m-0 text-sm text-qi-muted">{t('PERFECTION.TIP.' + shortcut.id, { n: shortcut.total - shortcut.count })}</p>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </aside>
  </div>

  <!-- Desglose -->
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h2 class="m-0 font-label text-xl text-white">{t('PERFECTION.BREAKDOWN')}</h2>
    <div role="group" aria-label={t('PERFECTION.SORT')} class="flex flex-wrap gap-2">
      {#each sortModes as mode (mode.id)}
        <button type="button" onclick={() => (sort = mode.id)} aria-pressed={sort === mode.id}
          class={sort === mode.id
            ? 'min-h-11 px-3.5 border-[3px] border-qi-cyan font-label text-[13px] cursor-pointer bg-qi-cyan text-qi-deep'
            : 'min-h-11 px-3.5 border-[3px] border-qi-cyan font-label text-[13px] cursor-pointer bg-transparent text-qi-cyan hover:bg-qi-cyan/10'}>
          {t(mode.label)}
        </button>
      {/each}
    </div>
  </div>

  <div data-stagger class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,500px),1fr))] gap-4 items-start">
    {#each categories as category (category.id)}
      {@const complete = category.count >= category.total}
      <article animate:flip={{ duration: 450 }} class={complete ? 'bg-qi-panel border-[3px] flex flex-col border-qi-cyan' : 'bg-qi-panel border-[3px] flex flex-col border-qi-line'}>
        <button type="button" onclick={() => toggle(category.id)} aria-expanded={open === category.id}
          aria-controls="perfection-{category.id}"
          class="flex flex-col gap-2.5 px-[18px] py-4 bg-transparent text-qi-text text-left cursor-pointer hover:bg-white/5">
          <span class="flex items-baseline justify-between gap-2.5 w-full">
            <span class="font-bold">{t('PERFECTION.CAT.' + category.id + '.NAME')}</span>
            <span class={complete ? 'font-label text-[13px] whitespace-nowrap text-qi-cyan' : 'font-label text-[13px] whitespace-nowrap text-qi-violet'}>
              {format(category.earned, 2)} / {category.weight} %
            </span>
          </span>
          <span class="flex items-center gap-3 w-full">
            <span class="flex-1 h-3 bg-qi-night border-2 border-qi-line">
              <span class={complete ? 'block h-full bg-qi-cyan' : 'block h-full bg-qi-violet'} style:width="{percent(category)}%"></span>
            </span>
            <span class="text-[15px] whitespace-nowrap min-w-[70px] text-right">{category.count} / {category.total}</span>
          </span>
          <span class="flex justify-between w-full text-sm text-qi-muted">
            <span>{t('PERFECTION.CAT.' + category.id + '.REQ')}</span>
            <span aria-hidden="true" class="font-label">{open === category.id ? '−' : '+'}</span>
          </span>
        </button>

        {#if open === category.id && category.details.length > 0}
          <ul id="perfection-{category.id}" transition:slide={{ duration: 250 }} class="m-0 px-[18px] pt-3 pb-4 list-none flex flex-wrap gap-1.5 border-t-2 border-dashed border-qi-line">
            {#if category.details.some(d => d.item)}
              <li class="w-full m-0 text-sm text-qi-gold">{t('PERFECTION.MISSING_LIST', { n: category.details.length })}</li>
            {/if}
            {#each category.details as detail, i (i)}
              {#if detail.item}
                <!-- Objeto que falta: icono y nombre traducido (el inglés, al pasar por encima). -->
                <li class="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 border-2 text-[15px] border-qi-line text-qi-text" title={detail.item}>
                  <ItemIcon name={detail.item} class="w-6 h-6" fallback="?" fallbackClass="text-[10px] text-qi-muted" />
                  {itemDisplayName(detail.item, lang)}
                </li>
              {:else if detail.npc}
                <li class="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 border-2 text-[15px] border-qi-line text-qi-muted">
                  <NpcIcon name={detail.npc} class="w-5 h-5" />
                  {detail.key}
                </li>
              {:else}
                <li class={detail.done ? 'px-2.5 py-0.5 border-2 text-[15px] border-qi-cyan text-qi-text' : 'px-2.5 py-0.5 border-2 text-[15px] border-qi-line text-qi-muted'}>
                  {detail.raw ? detail.key : t(detail.key, detail.params)}{#if detail.left} · <strong class="text-qi-gold">{t('PERFECTION.LEFT_N', { n: detail.left })}</strong>{/if}
                </li>
              {/if}
            {/each}
          </ul>
        {/if}
      </article>
    {/each}
  </div>

  <div class="flex flex-wrap items-center gap-3.5 bg-qi-deep border-[3px] border-dashed border-qi-line px-5 py-4">
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFD34D" stroke-width="2.2" aria-hidden="true">
      <path d="M3 20l6-9 4 5 3-4 5 8z"></path>
      <path d="M14 4l1 2 2 .3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L11 6.3l2-.3z" fill="#FFD34D"></path>
    </svg>
    <p class="m-0 flex-[1_1_300px] text-base text-qi-muted">{@html t('PERFECTION.SUMMIT')}</p>
  </div>
{:else}
  <p class="m-0 text-center italic">{t('PERFECTION.NO_SAVE')}</p>
{/if}
