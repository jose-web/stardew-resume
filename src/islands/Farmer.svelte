<script lang="ts">
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import FarmerAlmanac from '../components/FarmerAlmanac.svelte';
  import FarmerPreview from '../components/FarmerPreview.svelte';
  import FarmerTodo from '../components/FarmerTodo.svelte';
  import { getAlmanac, getFarmerReport, type InventorySlot, type ItemKind } from '../lib/farmer';
  import { formatNumber } from '../lib/format';
  import ItemIcon from '../components/ItemIcon.svelte';
  import { itemDisplayName } from '../lib/item-names';
  import { sheetBackground } from '../lib/item-icons';
  import { PET_SHEET } from '../lib/pet-sheet';
  import { sheetSprite } from '../lib/sprite-sheet';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);
  const fmt = (n: number) => formatNumber(n, lang);

  const report = getFarmerReport();
  const almanac = getAlmanac();

  const KIND_COLOR: Record<ItemKind, string> = {
    tool: '#8a8a8a', weapon: '#7a4aa0', fish: '#2f6fae', crop: '#4c8a2f', mineral: '#c04a8a', craft: '#e3872d',
    resource: '#9a5a1c', food: '#d8304a', artisan: '#b07214', seed: '#6b8a2f', ring: '#e2b000', other: '#6b4424',
  };
  const QUALITY_BORDER: Record<number, string> = { 0: '#b8692e', 1: '#a8b4c0', 2: '#e2b000', 4: '#a56bd8' };
  const STAT_COLORS = ['#3b1a05', '#b8692e', '#4c8a2f', '#2f6fae', '#d8304a', '#b07214', '#7a4aa0', '#c04a8a', '#9a5a1c'];

  const abbr = (name: string) => name.slice(0, 2).toUpperCase();

  let selected = $state(report?.inventory.findIndex(Boolean) ?? 0);
  const selectedItem = $derived(report?.inventory[selected] ?? null);

  function slotLabel(item: InventorySlot | null): string {
    if (!item) return t('FARMER.EMPTY');
    let label = itemDisplayName(item.name, lang);
    if (item.quantity > 1) label += ', ' + t('FARMER.UNITS', { n: item.quantity });
    if (item.quality) label += ', ' + t('FARMER.QUALITY_LABEL', { q: t('FARMER.QUALITY.' + item.quality) });
    return label;
  }

  const profile = report ? [
    [t('FARMER.PROFILE.DAYS'), fmt(report.daysPlayed)],
    [t('FARMER.PROFILE.TIME'), t('FARMER.PROFILE.TIME_VALUE', { n: fmt(report.hoursPlayed) })],
    [t('FARMER.PROFILE.EARNED'), fmt(report.totalMoneyEarned) + ' g'],
    [t('FARMER.PROFILE.HOUSE'), t('FARMER.PROFILE.HOUSE_VALUE', { n: report.houseLevel })],
    ...(report.pet ? [[t('FARMER.PROFILE.PET'), t('FARMER.PET.' + report.pet.type)]] : []),
    [t('FARMER.PROFILE.FAVORITE'), report.favoriteThing],
  ] : [];

  const masteryPercent = $derived.by(() => {
    const m = report?.mastery;
    if (!m) return 0;
    if (m.nextXp === null) return 100;
    return Math.min(100, ((m.xp - m.fromXp) / (m.nextXp - m.fromXp)) * 100);
  });

  const crafts = report ? [
    { title: 'FARMER.COOKING', doneLabel: 'FARMER.COOKED', madeLabel: 'FARMER.DISHES_MADE', data: report.cooking, bar: 'bg-heart', pin: 'pin', rot: '-1deg' },
    { title: 'FARMER.CRAFTING', doneLabel: 'FARMER.CRAFTED', madeLabel: 'FARMER.CRAFTS_MADE', data: report.crafting, bar: 'bg-[#e3872d]', pin: 'pin pin-green', rot: '1deg' },
  ] : [];

  const booksRead = report?.books.filter(b => b.read).length ?? 0;
</script>

{#if report}
  {#if almanac}<FarmerAlmanac {almanac} />{/if}

  <div class="flex flex-wrap gap-7 items-start">
    <!-- Perfil -->
    <article aria-labelledby="farmer-name" class="note -rotate-1 flex-[1_1_340px] px-6 pt-[30px] pb-[22px] flex flex-col gap-3.5">
      <span class="pin"></span>
      <div class="flex items-end gap-4">
        <!-- El granjero tal como va vestido en la partida. -->
        {#if report.look}
          <div class="shrink-0 bg-[#cfe6a7] border-[3px] border-ink px-1 pt-1" style="box-shadow: inset 0 -10px 0 #9fc46a">
            <FarmerPreview look={report.look} label={t('FARMER.PREVIEW', { name: report.name })} scale={4} />
          </div>
        {/if}
        <div class="min-w-0">
          <h2 id="farmer-name" class="m-0 font-label text-[34px] leading-[1.1] break-words">{report.name}</h2>
          <p class="m-0 text-muted">{t('FARMER.FARMER_OF', { farm: report.farmName, year: report.year })}</p>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="border-[3px] border-ink px-2.5 py-2 flex items-center gap-2">
          <svg width="18" height="16" viewBox="0 0 7 6" aria-hidden="true"><path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" fill="#d8304a"></path></svg>
          <span><strong>{fmt(report.health)}</strong> {t('FARMER.HEALTH')}</span>
        </div>
        <div class="border-[3px] border-ink px-2.5 py-2 flex items-center gap-2">
          <svg width="16" height="18" viewBox="0 0 8 9" aria-hidden="true"><path d="M4 0h2L4 4h3L2 9l1-4H1z" fill="#e2b000" stroke="#7a5a00" stroke-width=".4"></path></svg>
          <span><strong>{fmt(report.maxStamina)}</strong> {t('FARMER.ENERGY')}</span>
        </div>
      </div>
      <dl class="m-0 grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-1.5 text-[17px]">
        {#each profile as [label, value] (label)}
          <dt class="text-muted">{label}</dt>
          <dd class="m-0 font-bold text-right">{value}</dd>
        {/each}
      </dl>
    </article>

    <!-- Equipado -->
    <section aria-labelledby="farmer-equip" class="panel flex-[1_1_300px] p-5 flex flex-col gap-3">
      <h2 id="farmer-equip" class="panel-title text-lg">{t('FARMER.EQUIPPED')}</h2>
      {#each report.equipment as slot (slot.slot)}
        <div class="flex items-center gap-3 py-2 border-b-2 border-dotted border-cork">
          <span class="relative w-10 h-10 shrink-0 bg-tan border-[3px] border-sign flex items-center justify-center font-label text-xs text-muted">
            {#if slot.name}
              <ItemIcon name={slot.name} class="w-full h-full" fallback={abbr(itemDisplayName(slot.name, lang))} />
            {:else}
              <span aria-hidden="true">–</span>
            {/if}
          </span>
          <div class="min-w-0">
            <p class="m-0 font-label text-[13px] text-muted">{t('FARMER.SLOT.' + slot.slot)}</p>
            <p class={slot.name ? 'm-0 font-bold' : 'm-0 italic text-muted'}>{slot.name ? itemDisplayName(slot.name, lang) : t('FARMER.EMPTY_SLOT')}</p>
          </div>
        </div>
      {/each}
    </section>
  </div>

  <!-- Mascota -->
  <section aria-labelledby="farmer-pet" class="note rotate-[.5deg] px-6 pt-[30px] pb-[22px] flex flex-wrap items-center gap-6">
    <span class="pin pin-blue"></span>
    {#if report.pet}
      {@const pet = report.pet}
      {@const portrait = sheetSprite(PET_SHEET, `${pet.type}_${pet.breed}`)}
      <div class="w-[136px] h-[136px] shrink-0 bg-tan border-4 border-ink flex items-end justify-center overflow-hidden">
        {#if portrait}
          <span role="img" aria-label={t('FARMER.PET.PORTRAIT', { name: pet.name })} class="block h-[120px]"
            style="aspect-ratio:{portrait.w}/{portrait.h}; {sheetBackground(portrait)}"></span>
        {/if}
      </div>
      <div class="flex-[1_1_260px] flex flex-col gap-2.5">
        <p class="m-0 font-label text-[13px] text-muted">{t('FARMER.PET.KICKER')}</p>
        <h2 id="farmer-pet" class="m-0 font-label text-[30px] leading-[1.1] break-words">{pet.name}</h2>
        <p class="m-0 text-[17px]">{t('FARMER.PET.' + pet.type)} · {t('FARMER.PET.BREED', { n: pet.breed + 1 })} · {t('FARMER.PET.HOME')}</p>
        <div class="flex flex-col gap-1">
          <div class="flex justify-between text-base"><span>{t('FARMER.PET.LOVE')}</span><strong>{fmt(pet.friendship)} / 1000</strong></div>
          <div class="h-3.5 bg-tan border-[3px] border-ink"><div class="h-full bg-heart" style:width="{Math.min(100, pet.friendship / 10)}%"></div></div>
        </div>
      </div>
      <ul class="flex-[1_1_260px] m-0 p-0 list-none flex flex-col gap-2">
        {#each [
          { label: 'FARMER.PET.MAXED', ok: pet.friendship >= 1000 },
          { label: 'FARMER.PET.LETTER', ok: pet.loveLetter },
          { label: 'FARMER.PET.ADOPTION', ok: pet.adoption, yes: 'FARMER.PET.AVAILABLE' },
        ] as fact (fact.label)}
          <li class={fact.ok
            ? 'flex items-center gap-2.5 border-[3px] border-leaf bg-leaflight px-3 py-2 text-base'
            : 'flex items-center gap-2.5 border-[3px] border-cork bg-paper2 px-3 py-2 text-base'}>
            <strong class={fact.ok ? 'text-leaf' : 'text-heart'} aria-hidden="true">{fact.ok ? '✓' : '✗'}</strong>
            <span class="flex-1">{t(fact.label)}</span>
            <strong>{t(fact.ok ? (fact.yes ?? 'FARMER.PET.YES') : 'FARMER.PET.NO')}</strong>
          </li>
        {/each}
        <li class="flex items-center gap-2.5 border-[3px] border-cork bg-paper2 px-3 py-2 text-base">
          <strong class="text-muted" aria-hidden="true">·</strong>
          <span class="flex-1">{t('FARMER.PET.PETS')}</span>
          <strong>{fmt(pet.timesPet)}</strong>
        </li>
      </ul>
    {:else}
      <h2 id="farmer-pet" class="m-0 font-label text-lg">{t('FARMER.PET.KICKER')}</h2>
      <p class="m-0 italic">{t('FARMER.PET.NONE')}</p>
    {/if}
  </section>

  <!-- Habilidades -->
  <section aria-labelledby="farmer-skills" class="panel p-[22px] flex flex-col gap-3.5">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="farmer-skills" class="panel-title">{t('FARMER.SKILLS')}</h2>
      <span class="text-[15px] text-muted">{t('FARMER.SKILLS_NOTE')}</span>
    </div>
    {#each report.skills as skill (skill.id)}
      <div class="grid grid-cols-[minmax(110px,160px)_minmax(0,1fr)] sm:grid-cols-[minmax(120px,160px)_minmax(0,1fr)_minmax(110px,auto)] gap-x-[18px] gap-y-2 items-center py-2.5 border-b-2 border-dotted border-cork">
        <span class="font-bold text-[19px]">{t('FARMER.SKILL.' + skill.id)}</span>
        <span class="flex gap-[3px]" role="img" aria-label={t('FARMER.SKILL_LABEL', { skill: t('FARMER.SKILL.' + skill.id), n: skill.level })}>
          {#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
            <span class={i < skill.level
              ? (i === 4 || i === 9 ? 'flex-1 h-3.5 max-w-[34px] border-2 border-ink bg-[#e2b000]' : 'flex-1 h-3.5 max-w-[34px] border-2 border-ink bg-[#4c8a2f]')
              : 'flex-1 h-3.5 max-w-[34px] border-2 border-ink bg-tan'}></span>
          {/each}
        </span>
        <span class="col-span-2 sm:col-span-1 sm:text-right font-label text-sm">
          {fmt(skill.xp)} XP
          {#if skill.nextXp !== null}
            <span class="block font-pixel text-[13px] text-muted">{t('FARMER.NEXT_LEVEL', { n: fmt(skill.nextXp - skill.xp), level: skill.level + 1 })}</span>
          {/if}
        </span>
        {#if skill.professions.length > 0}
          <span class="col-span-2 sm:col-start-2 sm:col-span-2 flex flex-wrap gap-1.5">
            {#each skill.professions as profession (profession.id)}
              <span class="border-2 border-ink px-2 py-px text-sm bg-parch">
                <strong>{t('FARMER.LEVEL_SHORT', { n: profession.level })}</strong> · {t('FARMER.PROFESSION.' + profession.id)}
              </span>
            {/each}
          </span>
        {/if}
      </div>
    {/each}

    {#if report.mastery}
      {@const m = report.mastery}
      <div class="flex flex-wrap items-center gap-4 bg-ink text-parch px-[18px] py-3.5">
        <div class="flex-[1_1_220px]">
          <p class="m-0 font-label text-sm text-orange">{t('FARMER.MASTERY')}</p>
          <p class="m-0 text-base">
            {m.claimed.length > 0
              ? t('FARMER.MASTERY_CLAIMED', { xp: fmt(m.xp), n: m.claimed.length, skills: m.claimed.map(s => t('FARMER.SKILL.' + s)).join(', ') })
              : t('FARMER.MASTERY_NONE', { xp: fmt(m.xp) })}
          </p>
        </div>
        <div class="flex-[1_1_260px] flex flex-col gap-1">
          <div class="h-3 bg-plank border-2 border-orange"><div class="h-full bg-orange" style:width="{masteryPercent}%"></div></div>
          <span class="text-sm text-right">{m.nextXp !== null ? t('FARMER.MASTERY_NEXT', { n: fmt(m.nextXp) }) : t('FARMER.MASTERY_DONE')}</span>
        </div>
      </div>
    {/if}
  </section>

  <!-- Mochila -->
  <section aria-labelledby="farmer-backpack" class="panel p-[22px] flex flex-col gap-3.5">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="farmer-backpack" class="panel-title">{t('FARMER.BACKPACK')}</h2>
      <span class="text-[15px]">{t('FARMER.BACKPACK_USED', { used: report.inventory.filter(Boolean).length, total: report.inventory.length })}</span>
    </div>
    <div class="overflow-x-auto">
      <div class="bg-lightbrown border-4 border-brown p-2.5 grid grid-cols-[repeat(12,minmax(48px,1fr))] gap-1.5 min-w-[640px]">
        {#each report.inventory as item, i (i)}
          <button type="button" onclick={() => (selected = i)} aria-label={slotLabel(item)} aria-pressed={selected === i}
            class="relative aspect-square p-[3px] border-[3px] cursor-pointer flex items-center justify-center text-[11px] leading-[1.05] text-ink text-center overflow-hidden"
            style:border-color={selected === i ? '#3b1a05' : item ? QUALITY_BORDER[item.quality] ?? '#b8692e' : '#b8692e'}
            style:background={item ? (selected === i ? '#ffe9bf' : '#fff8e1') : '#e9b97f'}
            style:box-shadow={selected === i ? '0 0 0 2px #ffe9bf' : 'none'}>
            {#if item}
              <ItemIcon name={item.name} class="w-full h-full" fallback={itemDisplayName(item.name, lang)} fallbackClass="break-words" />
              <span aria-hidden="true" class="absolute left-[3px] top-[2px] w-[7px] h-[7px]" style:background={KIND_COLOR[item.kind]}></span>
              {#if item.quantity > 1}
                <span aria-hidden="true" class="absolute right-[3px] bottom-px font-label text-[10px]" style="text-shadow: 1px 1px 0 #fff8e1">{item.quantity}</span>
              {/if}
            {/if}
          </button>
        {/each}
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-3 border-[3px] border-ink bg-paper2 px-3.5 py-2.5 min-h-12" aria-live="polite">
      {#if selectedItem}
        <span class="w-3.5 h-3.5 border-2 border-ink" style:background={KIND_COLOR[selectedItem.kind]}></span>
        <strong class="text-[19px]">{itemDisplayName(selectedItem.name, lang)}</strong>
        <span class="text-muted">{t('FARMER.KIND.' + selectedItem.kind)}</span>
        <span class="ml-auto font-label text-sm">
          ×{selectedItem.quantity}{selectedItem.quality ? ' · ' + t('FARMER.QUALITY_LABEL', { q: t('FARMER.QUALITY.' + selectedItem.quality) }) : ''}
        </span>
      {:else}
        <span class="italic text-muted">{t('FARMER.EMPTY')}</span>
      {/if}
    </div>
  </section>

  <!-- Cocina y taller -->
  <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-7 items-start">
    {#each crafts as craft (craft.title)}
      {@const d = craft.data}
      <article class="note px-[22px] pt-7 pb-5 flex flex-col gap-3" style:transform="rotate({craft.rot})">
        <span class={craft.pin}></span>
        <h2 class="m-0 font-label text-lg">{t(craft.title)}</h2>
        <div class="flex justify-between text-base"><span>{t(craft.doneLabel)}</span><strong>{d.done} / {d.total}</strong></div>
        <div class="h-3.5 bg-tan border-[3px] border-ink"><div class="h-full {craft.bar}" style:width="{Math.min(100, d.done / d.total * 100)}%"></div></div>
        <div class="grid grid-cols-2 gap-2.5 text-center">
          <div class="border-[3px] border-ink p-2"><p class="m-0 text-[26px] font-bold">{fmt(d.known)}</p><p class="m-0 font-label text-[11px]">{t('FARMER.KNOWN')}</p></div>
          <div class="border-[3px] border-ink p-2"><p class="m-0 text-[26px] font-bold">{fmt(d.made)}</p><p class="m-0 font-label text-[11px]">{t(craft.madeLabel)}</p></div>
        </div>
      </article>
    {/each}
  </div>

  <!-- Libros de poder -->
  <section aria-labelledby="farmer-books" class="panel p-[22px] flex flex-col gap-3.5">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="farmer-books" class="panel-title">{t('FARMER.BOOKS')}</h2>
      <span class="text-[15px]">{@html t('FARMER.BOOKS_COUNT', { read: booksRead, left: report.books.length - booksRead })}</span>
    </div>
    <div data-stagger class="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-2.5">
      {#each [...report.books].sort((a, b) => Number(b.read) - Number(a.read)) as book (book.id)}
        <div class={book.read
          ? 'flex items-center gap-3 border-[3px] border-solid border-ink bg-paper2 px-3 py-2'
          : 'flex items-center gap-3 border-[3px] border-dashed border-cork bg-paper px-3 py-2'}>
          <ItemIcon name={book.name} class={book.read ? 'w-8 h-8' : 'w-8 h-8 opacity-40 grayscale'} />
          <div class="min-w-0">
            <p lang="en" class={book.read ? 'm-0 text-base font-bold' : 'm-0 text-base font-bold text-muted'}>{book.name}</p>
            <p class="m-0 text-[13px] text-muted">{book.read ? t('FARMER.BOOK_READ') : t('FARMER.BOOK.' + book.id)}</p>
          </div>
        </div>
      {/each}
    </div>
  </section>

  <FarmerTodo {report} {lang} />

  <!-- Estadísticas -->
  <section aria-labelledby="farmer-stats" class="flex flex-col gap-3.5">
    <h2 id="farmer-stats" class="m-0 self-start bg-ink text-orange font-label text-lg px-3.5 py-1.5">{t('FARMER.STATS')}</h2>
    <div data-stagger class="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3.5">
      {#each report.stats as stat, i (stat.key)}
        <div class="bg-paper px-3.5 py-3 flex flex-col gap-0.5 border-l-[6px]"
          style:border-left-color={STAT_COLORS[i % STAT_COLORS.length]} style="box-shadow: 3px 4px 0 rgba(60,25,5,.3)">
          <span class="font-label text-2xl leading-[1.15]">{fmt(stat.value)}</span>
          <span class="text-[15px] text-muted">{t('FARMER.STAT.' + stat.key)}</span>
        </div>
      {/each}
    </div>
  </section>
{:else}
  <p class="note m-0 p-6 text-center italic">{t('FARMER.NO_SAVE')}</p>
{/if}
