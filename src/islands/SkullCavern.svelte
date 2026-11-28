<script lang="ts">
  import Hearts from '../components/Hearts.svelte';
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { formatNumber } from '../lib/format';
  import { getSkullCavern } from '../lib/progress';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);
  const format = (value: number) => formatNumber(value, lang);

  const report = getSkullCavern();
  const deepest = report?.deepestFloor ?? 0;

  /** Profundidad que representa el pozo completo: al menos 150, y siempre por encima del récord. */
  const scale = Math.max(150, Math.ceil((deepest * 1.2) / 50) * 50);

  const markers = [25, 50, 100, 150, 200, 300, 500]
    .filter(floor => floor < scale && Math.abs(floor - (report ? deepest : -99)) > scale * 0.06)
    .map(floor => ({ floor, top: floor / scale * 100, qi: floor === 25 }));

  const recordTop = deepest / scale * 100;

  const milestones = report ? [
    { label: 'SKULL_CAVERN.MILESTONE.KEY', done: report.hasSkullKey },
    { label: 'SKULL_CAVERN.MILESTONE.DOOR', done: report.doorUnlocked },
    { label: 'SKULL_CAVERN.MILESTONE.QI', done: report.qiChallengeComplete },
    { label: 'SKULL_CAVERN.MILESTONE.FLOOR_100', done: report.deepestFloor >= 100 },
  ] : [];

  const stats = report ? ([
    ['iridiumFound', '#A56BD8'], ['prismaticShardsFound', '#6FE3FF'], ['diamondsFound', '#FFFFFF'],
    ['geodesCracked', '#E8C27A'], ['rocksCrushed', '#8C3A1E'], ['staircasesCrafted', '#C98A4B'],
    ['bombsCrafted', '#FF7A2A'], ['monstersKilled', '#D8304A'], ['timesUnconscious', '#D9BF94'],
  ] as const).map(([key, color]) => ({ key, color, value: report.stats[key] })) : [];

  const beastTotal = report?.monsters.reduce((sum, m) => sum + m.kills, 0) ?? 0;

  const guildLeft = (report?.monsters ?? [])
    .filter(m => m.goal && m.goal.done < m.goal.target)
    .map(m => ({ id: m.id, left: m.goal!.target - m.goal!.done }));

  const goalPercent = (done: number, target: number) => Math.min(100, done / target * 100);
</script>

{#if report}
  <div class="flex flex-wrap gap-7 items-stretch">
    <!-- Medidor de profundidad -->
    <div class="flex-[1_1_280px] bg-cave-deep border-[3px] border-cave-rock px-5 py-[22px] flex flex-col gap-3.5">
      <h2 class="m-0 font-label text-[15px] text-cave-sand">{t('SKULL_CAVERN.DEPTH_METER')}</h2>
      <div class="flex gap-4 items-stretch">
        <div aria-hidden="true" class="relative w-[46px] h-[360px] shrink-0 bg-cave-shaft border-[3px] border-cave-black" style="box-shadow: inset 4px 0 0 rgba(0,0,0,.35)">
          <div class="absolute inset-x-0 top-0 bg-cave-iridium border-b-[3px] border-cave-text" style:height="{recordTop}%"></div>
          <div class="absolute left-1/2 w-[22px] h-[22px] -ml-[11px] -mt-[11px] bg-cave-text border-[3px] border-cave-black rotate-45" style:top="{recordTop}%"></div>
        </div>
        <ol aria-label={t('SKULL_CAVERN.FLOORS')} class="relative flex-1 h-[366px] m-0 p-0 list-none text-[15px]">
          <li class="absolute top-0 inset-x-0 text-cave-muted">{t('SKULL_CAVERN.ENTRANCE')}</li>
          {#each markers as marker (marker.top)}
            <li class="absolute inset-x-0 -translate-y-1/2" style:top="{marker.top}%">
              {t('SKULL_CAVERN.FLOOR', { n: marker.floor })}
              {#if marker.qi}<span class="text-cave-iridium">· {t('SKULL_CAVERN.QI_CHALLENGE')}</span>{/if}
            </li>
          {/each}
          {#if report.deepestFloor > 0}
            <li class="absolute inset-x-0 -translate-y-1/2 font-label text-sm text-white bg-cave-rock px-1.5 py-0.5" style:top="{recordTop}%">
              {t('SKULL_CAVERN.RECORD', { n: report.deepestFloor })}
            </li>
          {/if}
          <li class="absolute bottom-0 inset-x-0 text-cave-muted">{t('SKULL_CAVERN.AND_BEYOND')}</li>
        </ol>
      </div>
    </div>

    <div class="flex-[2_1_460px] flex flex-col gap-[18px]">
      <div class="bg-cave-sand text-cave px-6 py-[22px] border-4 border-cave-black flex flex-wrap items-center gap-[18px]" style="box-shadow: 0 8px 0 rgba(0,0,0,.35)">
        <div class="flex-[1_1_220px]">
          <p class="m-0 font-label text-[13px]">{t('SKULL_CAVERN.DEEPEST')}</p>
          <p class="m-0 font-label text-[64px] leading-none">{report.deepestFloor}</p>
        </div>
        <p class="m-0 flex-[1_1_220px] text-[17px]">
          {#if report.deepestFloor > 0}
            <span>{@html t('SKULL_CAVERN.DEEPEST_TEXT', { n: report.deepestFloor, times: report.timesReachedMineBottom })}</span>
          {:else}
            {t('SKULL_CAVERN.NOT_VISITED')}
          {/if}
        </p>
      </div>

      <ul data-stagger class="m-0 p-0 list-none grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-2.5">
        {#each milestones as milestone (milestone.label)}
          <li class={milestone.done
              ? 'flex items-center gap-2.5 px-3 py-2.5 bg-cave-deep border-[3px] border-[#4C7A2F]'
              : 'flex items-center gap-2.5 px-3 py-2.5 bg-cave-deep border-[3px] border-cave-frame'}>
            {#if milestone.done}
              <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7ED957" stroke-width="3.2" role="img" aria-label={t('SKULL_CAVERN.DONE')}><path d="M4 12.5l5 5L20 6.5"></path></svg>
            {:else}
              <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#D9BF94" stroke-width="2.6" role="img" aria-label={t('SKULL_CAVERN.PENDING')}><circle cx="12" cy="12" r="8"></circle></svg>
            {/if}
            <span class="text-base">{t(milestone.label)}</span>
          </li>
        {/each}
      </ul>

      <p class="m-0 text-sm text-cave-muted">{@html t('SKULL_CAVERN.QI_GEMS', { n: report.qiGems })}</p>
    </div>
  </div>

  <!-- Botín y desgaste -->
  <section aria-labelledby="cavern-loot" class="flex flex-col gap-3.5">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="cavern-loot" class="m-0 font-label text-xl text-white">{t('SKULL_CAVERN.LOOT_TITLE')}</h2>
      <span class="text-sm text-cave-muted">{t('SKULL_CAVERN.LOOT_NOTE')}</span>
    </div>
    <div data-stagger class="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
      {#each stats as stat (stat.key)}
        <div class="bg-cave-deep border-[3px] border-cave-frame px-4 py-3.5 flex flex-col gap-1" style:border-top="6px solid {stat.color}">
          <span class="font-label text-[30px] leading-tight text-white">{format(stat.value)}</span>
          <span class="text-[15px] text-cave-muted">{t('SKULL_CAVERN.STAT.' + stat.key)}</span>
        </div>
      {/each}
    </div>
  </section>

  <div class="flex flex-wrap gap-7 items-start">
    <!-- Bestiario -->
    <section aria-labelledby="cavern-beasts" class="flex-[999_1_520px] min-w-0 bg-cave-deep border-[3px] border-cave-rock p-5 flex flex-col gap-3">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="cavern-beasts" class="m-0 font-label text-lg text-cave-sand">{t('SKULL_CAVERN.BESTIARY')}</h2>
        <span class="text-[15px]">{@html t('SKULL_CAVERN.DEFEATED', { n: format(beastTotal) })}</span>
      </div>
      {#each report.monsters as monster (monster.id)}
        <div class="grid grid-cols-[minmax(0,1fr)_64px] gap-x-3.5 gap-y-1 items-center py-2 border-b-2 border-dotted border-cave-frame">
          <span class="text-[17px]">{t('SKULL_CAVERN.MONSTER.' + monster.id)}</span>
          <strong class="text-right font-label text-[15px]">{format(monster.kills)}</strong>
          {#if monster.goal}
            {@const goal = monster.goal}
            <span class="col-span-2 flex items-center gap-2.5 text-[13px] text-cave-muted">
              <span class="flex-1 h-2 bg-cave-shaft border-2 border-cave-black">
                <span class={goal.done >= goal.target ? 'block h-full bg-[#7ED957]' : 'block h-full bg-cave-iridium'}
                  style:width="{goalPercent(goal.done, goal.target)}%"></span>
              </span>
              {#if goal.done >= goal.target}
                {t('SKULL_CAVERN.GOAL_DONE')}
              {:else}
                {t('SKULL_CAVERN.GOAL', { done: format(goal.done), target: format(goal.target) })}
              {/if}
            </span>
          {/if}
        </div>
      {/each}
    </section>

    <aside class="flex-[1_1_280px] flex flex-col gap-[18px]">
      <div class="bg-cave-sand text-cave border-4 border-cave-black p-5 flex flex-col gap-3" style="box-shadow: 0 8px 0 rgba(0,0,0,.35)" role="group" aria-labelledby="cavern-desert">
        <h2 id="cavern-desert" class="m-0 font-label text-base">{t('SKULL_CAVERN.DESERT')}</h2>
        <div class="flex flex-col gap-1.5">
          <div class="flex justify-between"><span>{t('SKULL_CAVERN.SANDY')}</span><strong>{report.sandyHearts}/10</strong></div>
          <Hearts value={report.sandyHearts} />
        </div>
        <div class="flex justify-between border-t-2 border-dotted border-cave-rock pt-2">
          <span>{t('SKULL_CAVERN.FESTIVAL')}</span>
          <strong>{t(report.desertFestival ? 'SKULL_CAVERN.VISITED' : 'SKULL_CAVERN.NOT_VISITED_SHORT')}</strong>
        </div>
        <div class="flex justify-between border-t-2 border-dotted border-cave-rock pt-2">
          <span>{t('SKULL_CAVERN.BOMB_BOOK')}</span>
          <strong>{t(report.bombBookRead ? 'SKULL_CAVERN.YES' : 'SKULL_CAVERN.NO')}</strong>
        </div>
      </div>

      <div class="bg-cave-deep border-[3px] border-dashed border-cave-iridium px-5 py-[18px] flex flex-col gap-2">
        <h2 class="m-0 font-label text-[15px] text-cave-iridium">{t('SKULL_CAVERN.GUILD')}</h2>
        {#if guildLeft.length > 0}
          <p class="m-0 text-[15px]">{t('SKULL_CAVERN.GUILD_LEFT')}</p>
          <ul class="m-0 p-0 list-none flex flex-wrap gap-1.5">
            {#each guildLeft as item (item.id)}
              <li class="px-2.5 py-0.5 border-2 border-cave-iridium text-[15px]">
                {t('SKULL_CAVERN.GUILD_LEFT_ITEM', { n: format(item.left), name: t('SKULL_CAVERN.MONSTER.' + item.id) })}
              </li>
            {/each}
          </ul>
        {:else}
          <p class="m-0 text-[15px]">{t('SKULL_CAVERN.GUILD_DONE')}</p>
        {/if}
      </div>
    </aside>
  </div>
{:else}
  <p class="m-0 text-center italic">{t('SKULL_CAVERN.NO_SAVE')}</p>
{/if}
