<script lang="ts">
  import { hideBrokenImage } from '../lib/item-names';
  import { asset } from '../lib/paths';
  import type { ChestVisual } from '../lib/save-game';
  import TintFilter, { tintFilterId } from './TintFilter.svelte';

  /**
   * El sprite de un contenedor. Un cofre normal pintado se dibuja como en el juego: el cofre gris
   * teñido con el color elegido y encima los remaches sin teñir.
   */
  let { chest, class: className = '' }: { chest: ChestVisual; class?: string } = $props();

  const tinted = $derived(chest.kind === 'Chest' && chest.color !== null);
</script>

{#if tinted && chest.color}
  <TintFilter color={chest.color} />
  <span class="block {className}">
    <span class="block relative w-full h-full" style="aspect-ratio:1/2">
      <img loading="lazy" src={asset('assets/ui/chest-tint.png')} alt="" class="absolute inset-0 w-full h-full pixelated"
        style:filter="url(#{tintFilterId(chest.color)})">
      <img loading="lazy" src={asset('assets/ui/chest-tint-overlay.png')} alt="" class="absolute inset-0 w-full h-full pixelated">
    </span>
  </span>
{:else}
  <img loading="lazy" src={asset(`assets/${chest.spriteType}.png`)} alt="" onerror={hideBrokenImage} class="pixelated object-contain object-bottom {className}">
{/if}
