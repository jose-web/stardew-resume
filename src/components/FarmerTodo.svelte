<script lang="ts">
  import { slide } from 'svelte/transition';
  import { useI18n } from '../i18n/context';
  import type { Lang } from '../i18n/translate';
  import type { DishIngredient, DishState, DishTodo, FarmerReport } from '../lib/farmer';
  import type { RecipeSource } from '../lib/farmer-data';
  import { itemDisplayName } from '../lib/item-names';
  import ItemIcon from './ItemIcon.svelte';
  import { locationLabel } from '../lib/locations';
  import { motionDuration } from '../lib/motion';

  let { report, lang }: { report: FarmerReport; lang: Lang } = $props();
  const { t } = useI18n();

  type Tab = 'dishes' | 'fish' | 'notes' | 'museum';
  type Filter = 'all' | DishState;

  const todo = report.todo;
  const counts: Record<Tab, number> = {
    dishes: todo.dishes.length,
    fish: todo.fish.length,
    notes: todo.secretNotes.missing.length + todo.journalScraps.missing.length,
    museum: todo.artifacts.missing.length + todo.minerals.missing.length,
  };
  const tabs: Tab[] = ['dishes', 'fish', 'notes', 'museum'];

  let tab = $state<Tab>('dishes');
  let filter = $state<Filter>('all');

  const filters: Filter[] = ['all', 'ready', 'recipe', 'ingredients'];
  const filterCount = (f: Filter) => todo.dishes.filter(d => f === 'all' || d.state === f).length;
  const dishes = $derived(todo.dishes.filter(d => filter === 'all' || d.state === filter));

  const BADGE: Record<DishState, string> = {
    ready: 'bg-leaf text-white', recipe: 'bg-orange text-ink', ingredients: 'bg-ink text-orange',
  };

  const name = (n: string) => itemDisplayName(n, lang);
  const SEASON_KEY: Record<string, string> = { spring: 'Spring', summer: 'Summer', fall: 'Fall', winter: 'Winter' };
  const season = (s: string) => t('SEASON.' + (SEASON_KEY[s] ?? s));

  /** «6:00 PM – 2:00 AM» → «18:00 – 2:00» en español. */
  const time = (value: string) => lang === 'en' ? value : value.replace(/(\d+):(\d\d) (AM|PM)/g, (_, h, m, ap) => {
    const hour = (Number(h) % 12) + (ap === 'PM' ? 12 : 0);
    return `${hour}:${m}`;
  });

  function ingredientName(i: DishIngredient): string {
    return i.anyOf ? t('FARMER.ANY.' + i.anyOf) : name(i.name);
  }

  /** «Inventario» es la mochila; el resto, nombres internos de ubicación. */
  const placeLabel = (place: string) => (place === 'Inventario' ? t('CONTAINER.Inventario') : locationLabel(place, t));

  function ingredientWhere(i: DishIngredient): string {
    if (i.have >= i.quantity) return t('FARMER.HAVE_IN', { n: i.have, places: i.places.slice(0, 2).map(placeLabel).join(', ') });
    return i.have > 0 ? t('FARMER.HAVE_ONLY', { n: i.have }) : t('FARMER.HAVE_NONE');
  }

  function sourceText(source: RecipeSource): string {
    switch (source.type) {
      case 'friendship':
        return t('FARMER.SOURCE.friendship', { villager: source.villager, hearts: source.hearts });
      case 'queen-of-sauce':
        return t('FARMER.SOURCE.queen-of-sauce', { day: source.day, season: season(source.season).toLowerCase(), year: source.year });
      case 'purchase':
        return t('FARMER.SOURCE.purchase', { from: source.from, price: source.price.toLocaleString(lang === 'en' ? 'en-US' : 'es-ES') });
      case 'skill':
        return t('FARMER.SOURCE.skill', { skill: t('FARMER.SKILL.' + source.skill.toLowerCase()), level: source.level });
      case 'cutscene': {
        const event = source.description.match(/^(\w+) (\d+)-heart event$/);
        return event
          ? t('FARMER.SOURCE.heart-event', { villager: event[1], hearts: event[2] })
          : t('FARMER.SOURCE.cutscene', { description: source.description });
      }
      default:
        return t('FARMER.SOURCE.default');
    }
  }

  function recipeLine(dish: DishTodo): string {
    return (dish.known ? t('FARMER.RECIPE_KNOWN') : t('FARMER.RECIPE_UNKNOWN')) + ' · ' + sourceText(dish.source);
  }

  const intro = $derived.by(() => {
    switch (tab) {
      case 'dishes': return t('FARMER.INTRO.dishes', { n: todo.dishes.length });
      case 'fish': return t('FARMER.INTRO.fish');
      case 'notes': return t('FARMER.INTRO.notes', {
        secret: todo.secretNotes.total - todo.secretNotes.missing.length, secretTotal: todo.secretNotes.total,
        scraps: todo.journalScraps.total - todo.journalScraps.missing.length, scrapsTotal: todo.journalScraps.total,
      });
      default: return t('FARMER.INTRO.museum', {
        minerals: todo.minerals.done, mineralsTotal: todo.minerals.total,
        artifacts: todo.artifacts.done, artifactsTotal: todo.artifacts.total,
      });
    }
  });

  /** `icon`: nombre interno (inglés) del objeto, para su sprite. */
  interface Row { icon: string; title: string; titleLang?: string; sub: string; subLang?: string; tag: string; }

  const rows = $derived.by((): Row[] => {
    const subLang = lang === 'es' ? 'en' : undefined;
    switch (tab) {
      case 'fish':
        return todo.fish.map(f => ({
          icon: f.name,
          title: name(f.name),
          titleLang: name(f.name) === f.name && lang === 'es' ? 'en' : undefined,
          sub: [f.location, f.seasons.map(season).join(', '), time(f.time), f.weather ? t('FARMER.WEATHER.' + f.weather) : '']
            .filter(Boolean).join(' · '),
          subLang,
          tag: f.name !== name(f.name) ? f.name : '',
        }));
      case 'notes':
        return [
          ...todo.secretNotes.missing.map(n => ({ icon: 'Secret Note', title: t('FARMER.NOTE_SECRET', { n }), sub: t('FARMER.NOTE_SECRET_WHERE'), tag: t('FARMER.MISSING') })),
          ...todo.journalScraps.missing.map(n => ({ icon: 'Journal Scrap', title: t('FARMER.NOTE_SCRAP', { n }), sub: t('FARMER.NOTE_SCRAP_WHERE'), tag: t('FARMER.MISSING') })),
        ];
      case 'museum':
        return [
          ...todo.artifacts.missing.map(p => ({ icon: p.name, title: name(p.name), titleLang: name(p.name) === p.name && lang === 'es' ? 'en' : undefined, sub: p.where, subLang, tag: t('FARMER.ARTIFACT') })),
          ...todo.minerals.missing.map(p => ({ icon: p.name, title: name(p.name), titleLang: name(p.name) === p.name && lang === 'es' ? 'en' : undefined, sub: p.where, subLang, tag: t('FARMER.MINERAL') })),
        ];
      default:
        return [];
    }
  });
</script>

<!-- Icono del objeto junto a su nombre (si no hay sprite, queda la caja vacía). -->
{#snippet icon(itemName: string, size: string)}
  <ItemIcon name={itemName} class={size} />
{/snippet}

<section aria-labelledby="farmer-todo" class="panel flex flex-col">
  <div class="px-[22px] pt-[18px] flex flex-col gap-3">
    <h2 id="farmer-todo" class="panel-title">{t('FARMER.TODO')}</h2>
    <div role="tablist" aria-label={t('FARMER.TODO_TABS')} class="flex flex-wrap gap-1.5">
      {#each tabs as id (id)}
        <button type="button" role="tab" id="farmer-tab-{id}" aria-selected={tab === id} aria-controls="farmer-tabpanel"
          onclick={() => (tab = id)}
          class={tab === id
            ? 'min-h-11 px-3.5 border-[3px] border-b-0 border-ink bg-paper2 text-ink font-label text-[13px] cursor-pointer -mb-[3px] relative'
            : 'min-h-11 px-3.5 border-[3px] border-ink bg-[#e9b97f] text-ink font-label text-[13px] cursor-pointer hover:bg-parch'}>
          {t('FARMER.TAB.' + id)} <span class="opacity-75">({counts[id]})</span>
        </button>
      {/each}
    </div>
  </div>

  <div id="farmer-tabpanel" role="tabpanel" aria-labelledby="farmer-tab-{tab}" class="border-t-[3px] border-ink px-[22px] pt-[18px] pb-[22px] flex flex-col gap-3 bg-paper2">
    <p class="m-0 text-base text-muted">{intro}</p>

    {#if tab === 'dishes'}
      <div role="group" aria-label={t('FARMER.FILTER_DISHES')} class="flex flex-wrap gap-1.5">
        {#each filters as f (f)}
          <button type="button" onclick={() => (filter = f)} aria-pressed={filter === f}
            class={filter === f
              ? 'min-h-10 px-3 border-2 border-ink bg-ink text-orange text-[15px] cursor-pointer'
              : 'min-h-10 px-3 border-2 border-ink bg-paper text-ink text-[15px] cursor-pointer hover:bg-parch'}>
            {t('FARMER.FILTER.' + f)} ({filterCount(f)})
          </button>
        {/each}
      </div>
      {#each dishes as dish (dish.id)}
        <article transition:slide={{ duration: motionDuration(200) }} class="border-[3px] border-ink bg-paper px-3.5 py-3 flex flex-col gap-2">
          <div class="flex flex-wrap items-center gap-2.5">
            {@render icon(dish.name, 'w-8 h-8')}
            <h3 class="m-0 text-[19px] font-bold" lang={name(dish.name) === dish.name && lang === 'es' ? 'en' : undefined}>{name(dish.name)}</h3>
            {#if name(dish.name) !== dish.name}
              <span lang="en" class="text-[13px] text-muted">{dish.name}</span>
            {/if}
            <span class="ml-auto px-2.5 py-0.5 font-label text-xs {BADGE[dish.state]}">{t('FARMER.BADGE.' + dish.state)}</span>
          </div>
          <ul class="m-0 p-0 list-none flex flex-wrap gap-1.5">
            {#each dish.ingredients as ingredient, i (i)}
              {@const ok = ingredient.have >= ingredient.quantity}
              <li class={ok
                ? 'inline-flex items-center gap-1.5 border-2 border-leaf bg-leaflight px-2 py-0.5 text-[15px]'
                : 'inline-flex items-center gap-1.5 border-2 border-heart bg-[#fbe1e1] px-2 py-0.5 text-[15px]'}>
                <strong class={ok ? 'text-leaf' : 'text-heart'} aria-hidden="true">{ok ? '✓' : '✗'}</strong>
                {#if !ingredient.anyOf}{@render icon(ingredient.name, 'w-5 h-5')}{/if}
                {ingredient.quantity > 1 ? ingredient.quantity + '× ' : ''}{ingredientName(ingredient)}
                <span class="text-[13px] text-muted">{ingredientWhere(ingredient)}</span>
              </li>
            {/each}
          </ul>
          <p class="m-0 text-sm text-muted">{recipeLine(dish)}</p>
        </article>
      {:else}
        <p class="m-0 italic">{t('FARMER.ALL_DONE')}</p>
      {/each}
    {:else}
      <ul class="m-0 p-0 list-none grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-2.5">
        {#each rows as row, i (tab + i)}
          <li class="border-[3px] border-cork bg-paper px-3 py-2.5 flex flex-col gap-1">
            <div class="flex items-center gap-2">
              {@render icon(row.icon, 'w-8 h-8')}
              <strong class="text-[17px] mr-auto" lang={row.titleLang}>{row.title}</strong>
              {#if row.tag}
                <span class="font-label text-xs text-[#b5482f] whitespace-nowrap" lang={tab === 'fish' ? 'en' : undefined}>{row.tag}</span>
              {/if}
            </div>
            <span class="text-[15px] text-muted" lang={row.subLang}>{row.sub}</span>
          </li>
        {:else}
          <li class="m-0 italic">{t('FARMER.ALL_DONE')}</li>
        {/each}
      </ul>
    {/if}
  </div>
</section>
