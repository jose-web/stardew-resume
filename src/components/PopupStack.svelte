<script lang="ts">
  import { useI18n } from '../i18n/context';
  import { hideBrokenImage, itemDisplayName } from '../lib/item-names';
  import { asset } from '../lib/paths';
  import { fade } from 'svelte/transition';
  import { chestPop, dropSign, fallAway, motionDuration, staggerIn } from '../lib/motion';
  import { closePopup, popups, type PopupEntry } from '../lib/popups.svelte';
  import { itemSpriteName } from '../lib/save-game';
  import FarmMap from './FarmMap.svelte';

  /** Ventanas del mapa apiladas, la más reciente encima. Se monta una vez por página. */
  const { t, lang } = useI18n();

  const entryKey = (entry: PopupEntry, index: number) =>
    index + ':' + entry.type + ':' + (entry.type === 'location' ? entry.locationName : entry.chest.tileX + ',' + entry.chest.tileY);
</script>

{#each popups.stack as entry, index (entryKey(entry, index))}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" style:z-index={40 + index * 10}
    transition:fade={{ duration: motionDuration(200) }} onclick={() => closePopup(index)}>

    {#if entry.type === 'location'}
      <div role="dialog" aria-modal="true" tabindex="-1" in:dropSign|global out:fallAway|global
        class="corkboard relative w-[min(92vw,960px)] max-h-[90vh] !gap-0 !p-3 sm:!p-4" onclick={event => event.stopPropagation()}>
        <button type="button" onclick={() => closePopup(index)} aria-label={t('CHEST.CLOSE')}
          class="absolute top-3 right-3 z-20 w-10 h-10 bg-ink text-orange border-[3px] border-ink font-label hover:brightness-125">x</button>
        <div class="relative flex-1 overflow-auto">
          <FarmMap locationName={entry.locationName} popupMode={true} />
        </div>
      </div>
    {:else}
      <div role="dialog" aria-modal="true" aria-labelledby="chest-title" tabindex="-1" in:chestPop|global out:fallAway|global
        class="panel relative w-[min(90vw,420px)] max-h-[80vh] flex flex-col !rounded-none" onclick={event => event.stopPropagation()}>
        <div class="flex items-center gap-2.5 px-3 py-2.5 bg-orange border-b-4 border-bark">
          <img loading="lazy" class="pixelated w-[18px] h-9" src={asset('assets/item/Chest.png')} alt="">
          <h2 id="chest-title" class="flex-1 m-0 font-label text-base">
            {t('CHEST.TITLE')} ({entry.chest.tileX}, {entry.chest.tileY})
          </h2>
          <button type="button" onclick={() => closePopup(index)} aria-label={t('CHEST.CLOSE')}
            class="w-10 h-10 bg-ink text-orange border-[3px] border-ink font-label hover:brightness-125">x</button>
        </div>

        <ul class="m-0 p-2.5 list-none flex flex-col gap-1.5 overflow-y-auto">
          {#each entry.chest.items as item, i (i)}
            <li class="flex items-center gap-2.5 border-2 border-cork px-2 py-1.5" in:staggerIn|global={{ index: i, delay: 220 }}>
              <span class="relative w-8 h-8 shrink-0 bg-tan flex items-center justify-center font-label text-muted">
                <span aria-hidden="true">?</span>
                <img loading="lazy" class="absolute inset-0 w-8 h-8 pixelated" src={asset(`assets/item/${itemSpriteName(item.name)}.png`)} alt=""
                  onerror={hideBrokenImage}>
              </span>
              <span class="flex-1 truncate">{itemDisplayName(item.name, lang)}</span>
              <strong class="font-label text-sm">×{item.quantity}</strong>
            </li>
          {:else}
            <li class="text-center italic p-4">{t('CHEST.EMPTY')}</li>
          {/each}
        </ul>
      </div>
    {/if}
  </div>
{/each}
