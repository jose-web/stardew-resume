<script lang="ts">
  import { useI18n } from '../i18n/context';
  import { hideBrokenImage, hideSpriteFallback, itemDisplayName, itemSpriteUrl } from '../lib/item-names';
  import { staggerIn } from '../lib/motion';
  import { asset } from '../lib/paths';
  import type { ChestContent, ChestVisual } from '../lib/save-game';
  import TintFilter, { tintFilterId } from './TintFilter.svelte';

  /**
   * El inventario de un cofre como en el juego: el marco de los menús (teñido con el color del
   * cofre), una casilla por hueco en el orden en que están guardados, y la cantidad y la calidad
   * dibujadas sobre el objeto. Debajo, el nombre del objeto señalado, como la ficha del juego.
   */
  let { chest }: { chest: ChestVisual } = $props();
  const { t, lang } = useI18n();

  let active = $state<number | null>(null);
  const activeItem = $derived(active === null ? null : chest.slots[active]);

  const QUALITY_FILE: Record<number, string> = { 1: 'quality-1', 2: 'quality-2', 4: 'quality-4' };

  const frameUrl = asset('assets/ui/menu-frame.png');
  const frameStyle = `--frame:url(${frameUrl}); --fill:url(${asset('assets/ui/menu-fill.png')});`;
  const slotStyle = `--slot-bg:url(${asset('assets/ui/menu-slot.png')}); --digits:url(${asset('assets/ui/digits.png')});`;

  function label(item: ChestContent): string {
    const quality = QUALITY_FILE[item.quality] ? ' · ' + t('CHEST.QUALITY.' + item.quality) : '';
    return `${itemDisplayName(item.name, lang)} ×${item.quantity}${quality}`;
  }
</script>

{#if chest.color}<TintFilter color={chest.color} />{/if}

<div class="chest-menu" style="--cols:{chest.columns}; {frameStyle} {slotStyle}">
  <div class="frame" aria-hidden="true" style:filter={chest.color ? `url(#${tintFilterId(chest.color)})` : undefined}></div>
  <ul class="slots" role="list" aria-label={t('CHEST.SLOTS', { used: chest.items.length, capacity: chest.capacity })}>
    {#each chest.slots as slot, i (i)}
      {#if slot}
        <li class="slot" tabindex="0" aria-label={label(slot)} title={label(slot)}
          onmouseenter={() => (active = i)} onfocus={() => (active = i)} in:staggerIn|global={{ index: Math.min(i, 30), delay: 220 }}>
          <span class="fallback" aria-hidden="true">?</span>
          <img class="item" loading="lazy" src={itemSpriteUrl(slot.name)} alt="" onload={hideSpriteFallback} onerror={hideBrokenImage}>
          {#if QUALITY_FILE[slot.quality]}
            <img class="quality" src={asset(`assets/ui/${QUALITY_FILE[slot.quality]}.png`)} alt="">
          {/if}
          {#if slot.quantity > 1}
            <span class="stack" aria-hidden="true">
              {#each String(slot.quantity).split('') as digit, d (d)}
                <span class="digit" style="--d:{digit}"></span>
              {/each}
            </span>
          {/if}
        </li>
      {:else}
        <li class="slot" aria-hidden="true"></li>
      {/if}
    {/each}
  </ul>
</div>

<div class="tooltip" style={frameStyle} aria-live="polite">
  <div class="frame" aria-hidden="true"></div>
  <p class="relative m-0 text-[15px] text-ink">
    {#if activeItem}
      {label(activeItem)}
    {:else if chest.items.length === 0}
      {t('CHEST.EMPTY')}
    {:else}
      {t('CHEST.SLOTS', { used: chest.items.length, capacity: chest.capacity })}
    {/if}
  </p>
</div>

<style>
  /* Una «u» es un píxel de pantalla del juego: la casilla mide 64 u. */
  .chest-menu {
    --slot: min(48px, calc((min(92vw, 760px) - 56px) / var(--cols)));
    --u: calc(var(--slot) / 64);
    position: relative;
    padding: 26px;
  }
  .frame {
    position: absolute;
    inset: 0;
    border: 32px solid transparent;
    border-image: var(--frame) 64 / 32px stretch;
    image-rendering: pixelated;
    isolation: isolate;
  }
  /* El fondo degradado se estira por debajo del marco, como en Game1.drawDialogueBox. */
  .frame::before {
    content: '';
    position: absolute;
    inset: -18px;
    z-index: -1;
    background: var(--fill) center / 100% 100% no-repeat;
    image-rendering: pixelated;
  }
  .slots {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--cols), var(--slot));
    grid-auto-rows: var(--slot);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .slot {
    position: relative;
    background: var(--slot-bg) center / 100% 100% no-repeat;
    image-rendering: pixelated;
    outline: none;
  }
  .slot[tabindex]:hover .item,
  .slot[tabindex]:focus-visible .item {
    scale: 1.1;
  }
  .slot[tabindex]:focus-visible {
    box-shadow: inset 0 0 0 calc(4 * var(--u)) #b5482f;
  }
  .fallback {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: calc(24 * var(--u));
    color: #8a5a2b;
  }
  .item {
    position: absolute;
    inset: calc(4 * var(--u));
    width: calc(56 * var(--u));
    height: calc(56 * var(--u));
    object-fit: contain;
    image-rendering: pixelated;
    transition: scale 0.1s;
  }
  .quality {
    position: absolute;
    left: 0;
    top: calc(40 * var(--u));
    width: calc(24 * var(--u));
    height: calc(24 * var(--u));
    image-rendering: pixelated;
  }
  /* Utility.drawTinyDigits: dígitos de 5×7 a escala 3, pegados a la esquina inferior derecha. */
  .stack {
    position: absolute;
    right: calc(1 * var(--u));
    top: calc(46 * var(--u));
    display: flex;
  }
  .digit {
    width: calc(15 * var(--u));
    height: calc(21 * var(--u));
    background: var(--digits) no-repeat;
    background-size: calc(150 * var(--u)) calc(21 * var(--u));
    background-position: calc(var(--d) * -15 * var(--u)) 0;
    image-rendering: pixelated;
  }
  .tooltip {
    position: relative;
    padding: 18px 24px;
    margin-top: 6px;
  }
  .tooltip .frame {
    border-width: 20px;
    border-image-width: 20px;
  }
  .tooltip .frame::before {
    inset: -11px;
  }
</style>
