<script lang="ts">
  import { drawFarmer, FARMER_CANVAS, type FarmerLook } from '../lib/farmer-sprite';
  import { atlasSprite } from '../lib/item-icons';
  import { itemIconKey } from '../lib/item-names';

  /** El granjero de la partida, de frente, con su ropa, pelo y sombrero (ver farmer-sprite.ts). */
  let { look, label, scale = 5 }: { look: FarmerLook; label: string; scale?: number } = $props();

  let host = $state<HTMLElement>();

  $effect(() => {
    const target = host;
    if (!target) return;
    let cancelled = false;
    drawFarmer(look, name => atlasSprite(itemIconKey(name))).then(canvas => {
      if (cancelled) return;
      canvas.className = 'block w-full h-full pixelated';
      canvas.setAttribute('aria-hidden', 'true');
      target.replaceChildren(canvas);
    });
    return () => { cancelled = true; };
  });
</script>

<div bind:this={host} role="img" aria-label={label} class="shrink-0"
  style="width:{FARMER_CANVAS.w * scale}px; height:{FARMER_CANVAS.h * scale}px"></div>
