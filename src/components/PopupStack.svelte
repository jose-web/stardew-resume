<script lang="ts">
  import { useI18n } from '../i18n/context';
  import { itemDisplayName } from '../lib/item-names';
  import { fade } from 'svelte/transition';
  import { chestPop, dropSign, fallAway, motionDuration } from '../lib/motion';
  import { closePopup, popups, type PopupEntry } from '../lib/popups.svelte';
  import ChestMenu from './ChestMenu.svelte';
  import ChestSprite from './ChestSprite.svelte';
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
        class="corkboard relative w-[96vw] h-[94vh] flex flex-col !gap-0 !p-3 sm:!p-4" onclick={event => event.stopPropagation()}>
        <button type="button" onclick={() => closePopup(index)} aria-label={t('CHEST.CLOSE')}
          class="absolute top-3 right-3 z-20 w-10 h-10 bg-ink text-orange border-[3px] border-ink font-label hover:brightness-125">x</button>
        <!-- La ventana del mapa ocupa casi toda la pantalla; el visor se estira para llenarla. -->
        <div class="relative flex-1 min-h-0 flex flex-col">
          <FarmMap locationName={entry.locationName} popupMode={true} />
        </div>
      </div>
    {:else}
      <div role="dialog" aria-modal="true" aria-labelledby="chest-title" tabindex="-1" in:chestPop|global out:fallAway|global
        class="relative max-w-[96vw] max-h-[90vh] overflow-auto flex flex-col" onclick={event => event.stopPropagation()}>
        <div class="flex items-center gap-2.5 px-3 py-2 bg-orange border-[3px] border-bark">
          <ChestSprite chest={entry.chest} class="w-[18px] h-9" />
          <h2 id="chest-title" class="flex-1 m-0 font-label text-base">
            {entry.chest.kind === 'Fridge' ? t('CHEST.FRIDGE') : itemDisplayName(entry.chest.kind, lang)} ({entry.chest.tileX}, {entry.chest.tileY})
          </h2>
          <button type="button" onclick={() => closePopup(index)} aria-label={t('CHEST.CLOSE')}
            class="w-10 h-10 bg-ink text-orange border-[3px] border-ink font-label hover:brightness-125">x</button>
        </div>
        <ChestMenu chest={entry.chest} />
      </div>
    {/if}
  </div>
{/each}
