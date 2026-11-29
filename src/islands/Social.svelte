<script lang="ts">
  import NpcIcon from '../components/NpcIcon.svelte';
  import { tick } from 'svelte';
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  import { foldNote, motionDuration, staggerIn, unfoldNote } from '../lib/motion';
  import Hearts from '../components/Hearts.svelte';
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { GIFT_TASTE_KEYS, loadGiftTastes, type GiftTasteData } from '../lib/gift-tastes';
  import { giftTasteLabel } from '../lib/gift-taste-names';
  import ItemIcon from '../components/ItemIcon.svelte';
  import { atlasIcon } from '../lib/item-icons';
  import { friendshipHearts, getSave, toArray } from '../lib/save-game';
  import type { FriendshipDataItem } from '../types/SaveGame';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);

  type SortMode = 'desc' | 'az' | 'asc';

  interface Villager {
    name: string;
    hearts: number;
    points: number;
    status: string;
  }

  const NOTE_ROTATIONS = [-1.5, 1, -0.5, 1.5, -1, 0.5];
  const PIN_CLASSES = ['', 'pin-green', 'pin-blue', 'pin-yellow'];

  const sortModes: { id: SortMode; label: string }[] = [
    { id: 'desc', label: 'SOCIAL.SORT_DESC' },
    { id: 'az', label: 'SOCIAL.SORT_AZ' },
    { id: 'asc', label: 'SOCIAL.SORT_ASC' },
  ];

  // A single <item> comes out of xml2json as an object (and none as ""), not an array.
  const villagers: Villager[] = toArray<FriendshipDataItem>(getSave()?.player?.friendshipData?.item)
    .filter(friend => typeof friend === 'object')
    .map(friend => {
      const points = Number(friend.value?.Friendship?.Points ?? 0);
      return {
        name: String(friend.key.string),
        points,
        hearts: friendshipHearts(points),
        status: String(friend.value?.Friendship?.Status ?? ''),
      };
    });

  const total = villagers.length;
  const maxed = villagers.filter(v => v.hearts === 10).length;
  const noFriendship = villagers.filter(v => v.points === 0).length;

  let sort = $state<SortMode>('desc');
  const sorted = $derived.by(() => {
    const list = [...villagers];
    switch (sort) {
      case 'desc': return list.sort((a, b) => b.points - a.points);
      case 'asc': return list.sort((a, b) => a.points - b.points);
      case 'az': return list.sort((a, b) => a.name.localeCompare(b.name));
    }
  });

  /** Vecino cuya ventana de gustos está abierta. */
  let selected = $state<Villager | null>(null);
  let tasteData = $state<GiftTasteData | null>(null);
  let tastesLoading = $state(false);
  let closeButton = $state<HTMLButtonElement>();
  let lastFocused: HTMLElement | null = null;

  const selectedTastes = $derived(selected ? tasteData?.villagers[selected.name] ?? null : null);
  const universalTastes = $derived(tasteData?.universal ?? null);

  async function openGifts(villager: Villager, event: Event) {
    lastFocused = event.currentTarget as HTMLElement;
    selected = villager;

    if (!tasteData) {
      tastesLoading = true;
      loadGiftTastes()
        .then(data => (tasteData = data))
        .catch(() => {})
        .finally(() => (tastesLoading = false));
    }
    await tick();
    closeButton?.focus();
  }

  function closeGifts() {
    selected = null;
    lastFocused?.focus();
    lastFocused = null;
  }

  /** Nombre del objeto en el idioma actual (las categorías tipo «All Eggs» se quedan en inglés). */
  const giftName = (name: string) => giftTasteLabel(name, lang);
</script>

<!-- Regalo: su icono y su nombre. Las categorías («Todos los huevos»...) no tienen icono: queda solo el nombre. -->
{#snippet giftChip(gift: string, size: string)}
  {#if atlasIcon(gift)}<ItemIcon name={gift} class={size} />{/if}
  <span>{giftName(gift)}</span>
{/snippet}

<div class="flex flex-wrap items-center justify-between gap-4">
  <div class="flex flex-wrap gap-3">
    <span class="bg-paper border-[3px] border-ink px-3 py-1.5 -rotate-1">{t('SOCIAL.VILLAGERS', { n: total })}</span>
    <span class="bg-paper border-[3px] border-ink px-3 py-1.5 rotate-1">{t('SOCIAL.MAXED', { n: maxed })}</span>
    {#if noFriendship > 0}
      <span class="bg-paper border-[3px] border-ink px-3 py-1.5 -rotate-[0.5deg]">{t('SOCIAL.NO_FRIENDSHIP', { n: noFriendship })}</span>
    {/if}
  </div>
  <div role="group" aria-label={t('SOCIAL.SORT')} class="flex flex-wrap items-center gap-2">
    <span class="font-label text-[13px]">{t('SOCIAL.SORT')}</span>
    {#each sortModes as mode (mode.id)}
      <button type="button" onclick={() => (sort = mode.id)} aria-pressed={sort === mode.id}
        class={sort === mode.id
          ? 'min-h-11 px-3.5 border-[3px] border-ink font-label text-[13px] cursor-pointer bg-ink text-orange'
          : 'min-h-11 px-3.5 border-[3px] border-ink font-label text-[13px] cursor-pointer bg-paper text-ink hover:bg-parch'}>
        {t(mode.label)}
      </button>
    {/each}
  </div>
</div>

<div data-stagger class="grid grid-cols-[repeat(auto-fill,minmax(196px,1fr))] gap-x-[18px] gap-y-[22px]">
  {#each sorted as villager, i (villager.name)}
    <button type="button" animate:flip={{ duration: 450 }} onclick={event => openGifts(villager, event)} style:transform="rotate({NOTE_ROTATIONS[i % NOTE_ROTATIONS.length]}deg)"
      aria-label={t('SOCIAL.GIFTS.OPEN', { name: villager.name })}
      class="note px-3.5 pt-6 pb-3.5 flex flex-col gap-2 text-left text-ink cursor-pointer transition-transform hover:!-translate-y-1 focus-visible:outline focus-visible:outline-4 focus-visible:outline-ink">
      <span class="pin {PIN_CLASSES[i % PIN_CLASSES.length]}"></span>
      <span class="flex items-center gap-2.5">
        <NpcIcon name={villager.name} class="w-10 h-10 border-[3px] border-ink bg-tan" />
        <span class="min-w-0">
          <span class="block text-xl font-bold truncate">{villager.name}</span>
          {#if villager.status}
            <span class="block text-sm text-muted">{t('SOCIAL.STATUS.' + villager.status)}</span>
          {/if}
        </span>
      </span>
      <Hearts value={villager.hearts} />
      <span class="flex justify-between text-[15px] border-t-2 border-dotted border-cork pt-1.5">
        <span>{villager.hearts}/10</span>
        <span>{t('SOCIAL.POINTS_N', { n: villager.points })}</span>
      </span>
      <span class="self-start font-label text-xs text-rust underline underline-offset-4">{t('SOCIAL.GIFTS.SEE')}</span>
    </button>
  {/each}
</div>

{#if selected}
  {@const villager = selected}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" transition:fade={{ duration: motionDuration(200) }} onclick={closeGifts}>
    <div role="dialog" aria-modal="true" aria-labelledby="gifts-title" tabindex="-1" in:unfoldNote out:foldNote
      onclick={event => event.stopPropagation()} onkeydown={event => event.key === 'Escape' && closeGifts()}
      class="panel relative w-[min(92vw,780px)] max-h-[88vh] flex flex-col !rounded-none">
      <div class="flex items-center gap-3 px-4 py-3 bg-orange border-b-4 border-bark">
        <NpcIcon name={villager.name} class="w-12 h-12 border-[3px] border-ink bg-tan" />
        <div class="flex-1 min-w-0">
          <h2 id="gifts-title" class="m-0 font-label text-lg">{t('SOCIAL.GIFTS.TITLE', { name: villager.name })}</h2>
          <Hearts value={villager.hearts} size={12} />
        </div>
        <button bind:this={closeButton} type="button" onclick={closeGifts} aria-label={t('CHEST.CLOSE')}
          class="w-10 h-10 shrink-0 bg-ink text-orange border-[3px] border-ink font-label hover:brightness-125">x</button>
      </div>

      <div class="overflow-y-auto p-4 sm:p-5 flex flex-col gap-5">
        {#if tastesLoading}
          <p class="m-0 text-center italic">{t('SOCIAL.GIFTS.LOADING')}</p>
        {:else if selectedTastes}
          {#each GIFT_TASTE_KEYS as key, i (key)}
            <section class="flex flex-col gap-2" aria-labelledby="taste-{key}" in:staggerIn|global={{ index: i, step: 70, delay: 200 }}>
              <h3 id="taste-{key}" class="m-0 flex items-center gap-2 font-label text-sm">
                <span class="w-3.5 h-3.5 border-2 border-ink taste-{key}"></span>
                {t('SOCIAL.GIFTS.' + key.toUpperCase())}
                <span class="font-pixel text-muted">({selectedTastes[key].length})</span>
              </h3>
              {#if selectedTastes[key].length > 0}
                <ul class="m-0 p-0 list-none flex flex-wrap gap-1.5">
                  {#each selectedTastes[key] as gift (gift)}
                    <li class="pl-1 pr-2 py-0.5 border-2 bg-paper2 text-base inline-flex items-center gap-1.5 taste-border-{key}">{@render giftChip(gift, 'w-6 h-6')}</li>
                  {/each}
                </ul>
              {:else}
                <p class="m-0 text-base italic text-muted">{t('SOCIAL.GIFTS.NONE')}</p>
              {/if}
              {#if universalTastes}
                <details class="border-2 border-dotted border-cork">
                  <summary class="cursor-pointer select-none px-2 py-1 font-label text-xs">
                    {t('SOCIAL.GIFTS.UNIVERSAL', { n: universalTastes[key].length })}
                  </summary>
                  <ul class="m-0 px-2 pb-2 pt-1 list-none flex flex-wrap gap-1.5">
                    {#each universalTastes[key] as gift (gift)}
                      <li class="pl-1 pr-2 py-0.5 border-2 border-dashed bg-paper text-sm inline-flex items-center gap-1.5 taste-border-{key}">{@render giftChip(gift, 'w-5 h-5')}</li>
                    {/each}
                  </ul>
                </details>
              {/if}
            </section>
          {/each}
        {:else}
          <p class="m-0 text-center italic">{t('SOCIAL.GIFTS.NO_DATA')}</p>
        {/if}
      </div>
    </div>
  </div>
{/if}
