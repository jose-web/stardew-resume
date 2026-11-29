<script lang="ts">
  import { tick } from 'svelte';
  import { useI18n } from '../i18n/context';
  import { hideBrokenImage, itemDisplayName } from '../lib/item-names';
  import ChestSprite from './ChestSprite.svelte';
  import TintFilter, { tintFilterId } from './TintFilter.svelte';
  import { groupByZone, locationLabel } from '../lib/locations';
  import { panZoom, type PanZoomControls } from '../lib/pan-zoom';
  import { asset, pageUrl } from '../lib/paths';
  import { openChest, openLocation } from '../lib/popups.svelte';
  import {
    getLocationNames, getLocationVisual, locationBackgroundUrl, type ChestVisual, type SheetSprite, type VisualEntity,
  } from '../lib/save-game';

  /**
   * Mapa de una ubicación. Se usa a página completa (/map/) y dentro de las ventanas emergentes
   * (`popupMode`), que es lo único que tiene zoom y arrastre.
   */
  interface Props {
    locationName?: string;
    popupMode?: boolean;
    /** Cofre a resaltar (viene de la búsqueda de objetos). */
    highlightX?: number;
    highlightY?: number;
  }

  let { locationName = 'Farm', popupMode = false, highlightX, highlightY }: Props = $props();

  const { t, lang } = useI18n();
  const zones = groupByZone(getLocationNames(), t);

  let current = $state(locationName);
  let highlight = $state({ x: highlightX, y: highlightY });
  let backgroundFailed = $state(false);
  /** Tamaño en casillas leído del PNG de fondo, cuando encaja con los objetos de la ubicación. */
  let measured = $state<{ w: number; h: number } | null>(null);
  let controls: PanZoomControls | undefined;

  const visual = $derived(getLocationVisual(current));

  const canvas = $derived.by(() => {
    if (measured) return measured;
    if (visual.isFarm) return { w: 80, h: 65 };
    return { w: Math.max(visual.maxX + 2, 10), h: Math.max(visual.maxY + 2, 8) };
  });

  // Fondo dibujado del mapa del juego: tipo de granja, estación, nivel de la casa, tipo de establo...
  const backgroundUrl = $derived(locationBackgroundUrl(visual.name));

  async function selectLocation(name: string) {
    current = name;
    highlight = { x: undefined, y: undefined };
    measured = null;
    backgroundFailed = false;
    await tick();
    controls?.notifyLocationChanged();
  }

  function onBackgroundLoad(event: Event) {
    const img = event.currentTarget as HTMLImageElement;
    if (img.naturalWidth <= 0 || img.naturalHeight <= 0) return;

    const tilesWide = img.naturalWidth / 16;
    const tilesHigh = img.naturalHeight / 16;

    // A stray object or two past the edge (e.g. a weed spawned at the map boundary)
    // is normal and just gets clipped. But if a large share of objects fall outside
    // the picture, this background doesn't actually match the room (wrong house
    // upgrade tier, wrong map) — bail out to the schematic floor instead.
    const all = [...visual.buildings, ...visual.items, ...visual.chests, ...visual.terrains];
    const outOfBounds = all.filter(e => e.tileX + e.width > tilesWide || e.tileY + 1 > tilesHigh).length;

    if (all.length > 0 && outOfBounds / all.length > 0.1) {
      backgroundFailed = true;
      return;
    }
    measured = { w: tilesWide, h: tilesHigh };
  }

  function onBuildingClick(building: VisualEntity) {
    if (building.entryLocation) openLocation(building.entryLocation);
  }

  function onChestClick(chest: ChestVisual) {
    openChest(chest, visual.name);
  }

  function chestTitle(items: { name: string; quantity: number }[]): string {
    if (items.length === 0) return t('CHEST.EMPTY');
    return items.map(item => `${itemDisplayName(item.name, lang)} ×${item.quantity}`).join(', ');
  }

  const widthPct = (width: number) => 100 * width / canvas.w;
  const heightPct = (height: number) => 100 * height / canvas.h;

  function position(width: number, tileX: number, tileY: number): string {
    return `width:${widthPct(width)}%; height:${heightPct(1)}%; top:${heightPct(tileY)}%; left:${widthPct(tileX)}%;`;
  }

  const cropsSheet = asset('assets/terrain/crops.png');
  /** Recorte (x, y) de 16×32 en crops.png, escalado a la caja con porcentajes. */
  function cropFrameStyle(x: number, y: number): string {
    return `background:url(${cropsSheet}) ${(100 * x) / (256 - 16)}% ${(100 * y) / (1024 - 32)}% / 1600% 3200% no-repeat; image-rendering:pixelated;`;
  }

  /** Recorte de una hoja cualquiera escalado a su caja: el tamaño y la posición van en porcentajes. */
  function sheetStyle(s: SheetSprite): string {
    const px = s.sheetW === s.w ? 0 : (100 * s.x) / (s.sheetW - s.w);
    const py = s.sheetH === s.h ? 0 : (100 * s.y) / (s.sheetH - s.h);
    return `background:url(${s.url}) ${px}% ${py}% / ${(100 * s.sheetW) / s.w}% ${(100 * s.sheetH) / s.h}% no-repeat; image-rendering:pixelated;`;
  }

  const floorStyle = $derived(
    `background-image:url(${asset('assets/floor/0.png')}); background-repeat:repeat; background-size:${widthPct(1)}% ${heightPct(1)}%;`,
  );
</script>

<!-- Z-index rule: stacking is always z-index = tileY, set with style:z-index (never a built class name).
     Floored: the big trees sit half a tile down (tileY + 0.5) and CSS ignores a fractional z-index. -->
{#snippet mapCanvas()}
  <section class="relative bg-ink overflow-hidden">
    <div class="relative w-full pixelated" style="aspect-ratio:{canvas.w}/{canvas.h}">
      <!-- Suelo esquemático solo sin fondo dibujado; con fondo, lo que queda fuera del mapa es negro, como en el juego. -->
      {#if !measured}
        <div class="absolute inset-0" style={floorStyle}></div>
      {/if}
      {#if backgroundUrl && !backgroundFailed}
        <img loading="lazy" class="absolute inset-0 w-full h-full pixelated" src={backgroundUrl} alt={visual.name}
          onload={onBackgroundLoad} onerror={() => (backgroundFailed = true)}>
      {/if}
    </div>

    <!-- BUILDINGS -->
    {#each visual.buildings as building, i (i)}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class={building.entryLocation ? 'absolute cursor-pointer hover:brightness-110' : 'absolute'}
        style={position(building.width, building.tileX, building.tileY)} style:z-index={Math.floor(building.tileY)}
        onclick={() => onBuildingClick(building)}>
        <img loading="lazy" src={asset(`assets/${building.spriteType}.png`)} alt={building.spriteType}
          onerror={hideBrokenImage} class="absolute w-full h-auto pixelated bottom-0">
      </div>
    {/each}

    <!-- ITEMS -->
    {#each visual.items as item, i (i)}
      <div class="absolute" style={position(item.width, item.tileX, item.tileY)} style:z-index={Math.floor(item.z ?? item.tileY)}>
        {#if item.layers}
          <!-- Mueble: recortes de su hoja, apoyados en la casilla de abajo y sobresaliendo hacia arriba. -->
          <div class="absolute bottom-0 w-full" style="aspect-ratio:{item.aspect ?? item.layers[0].w / item.layers[0].h}; {item.flip ? 'transform:scaleX(-1);' : ''}">
            {#each item.layers as layer, l (l)}
              <div class={layer.band ? 'absolute inset-x-0' : 'absolute inset-0'}
                style="{sheetStyle(layer)} {layer.band ? `top:${100 * layer.band.top}%; height:${100 * layer.band.height}%;` : ''}"></div>
            {/each}
          </div>
        {:else}
          <div class="absolute inset-0 flex items-center justify-center text-[8px] text-brown">?</div>
          <img loading="lazy" src={asset(`assets/${item.spriteType}.png`)} alt={item.spriteType}
            onerror={hideBrokenImage} class="absolute w-full h-auto pixelated bottom-0">
        {/if}
      </div>
    {/each}

    <!-- CHESTS -->
    {#each visual.chests as chest, i (i)}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class={chest.tileX === highlight.x && chest.tileY === highlight.y
          ? 'absolute cursor-pointer hover:brightness-110 ring-4 ring-yellow-300 animate-pulse'
          : 'absolute cursor-pointer hover:brightness-110'}
        style={position(chest.width, chest.tileX, chest.tileY)} style:z-index={Math.floor(chest.tileY)}
        title={chestTitle(chest.items)} onclick={() => onChestClick(chest)}>
        {#if chest.drawn !== false}
          <ChestSprite {chest} class="absolute w-full bottom-0" />
        {/if}
        {#if chest.items.length > 0}
          <span class="absolute -top-1 -right-1 bg-brown text-orange text-[8px] leading-none px-[2px] rounded-full">{chest.items.length}</span>
        {/if}
      </div>
    {/each}

    <!-- TERRAIN -->
    {#each visual.terrains as terrain, i (i)}
      <div class="absolute" style={position(terrain.width, terrain.tileX, terrain.tileY)} style:z-index={Math.floor(terrain.z ?? terrain.tileY)}>
        {#if terrain.frame}
          <!-- Fotograma de 16×32 de crops.png (256×1024): un cultivo asoma una casilla por encima de la suya. -->
          <div class="absolute bottom-0 w-full pixelated" style="aspect-ratio:1/2; {terrain.frame.flip ? 'transform:scaleX(-1);' : ''}">
            <div class="absolute inset-0" style={cropFrameStyle(terrain.frame.x, terrain.frame.y)}></div>
            {#if terrain.frame.tint}
              <TintFilter color={terrain.frame.tint.color} />
              <div class="absolute inset-0" style={cropFrameStyle(terrain.frame.tint.x, terrain.frame.y)}
                style:filter="url(#{tintFilterId(terrain.frame.tint.color)})"></div>
            {/if}
          </div>
        {:else}
          <img loading="lazy" src={asset(`assets/${terrain.spriteType}.png`)} alt={terrain.spriteType}
            onerror={hideBrokenImage} class="absolute w-full h-auto pixelated bottom-0" style:transform={terrain.flip ? 'scaleX(-1)' : undefined}>
        {/if}
      </div>
    {/each}
  </section>
{/snippet}

{#snippet mapContent()}
  <div class={popupMode ? 'flex flex-wrap items-center justify-center gap-3.5 pr-10' : 'flex flex-wrap items-center justify-center gap-3.5'}>
    <h1 class="board-title">{t('FARM_MAP.TITLE', { name: locationLabel(visual.name, t) })}</h1>
    {#if popupMode}
      <a href={pageUrl(lang, 'map', { location: visual.name })}
        class="inline-flex items-center min-h-11 px-3.5 bg-paper border-[3px] border-ink no-underline font-label text-[13px] text-ink hover:text-ink hover:bg-parch">
        {t('FARM_MAP.VIEW_LARGE')}
      </a>
    {/if}
  </div>

  <nav class="note px-[18px] py-4 flex flex-col gap-3" aria-label={t('FARM_MAP.ZONES')}>
    <h2 class="m-0 font-label text-[13px]">{t('FARM_MAP.EXITS')}</h2>
    <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-x-5 gap-y-3">
      {#each zones as group (group.zone)}
        <section class="flex flex-col gap-1.5" aria-labelledby="zone-{group.zone}{popupMode ? '-popup' : ''}">
          <h3 id="zone-{group.zone}{popupMode ? '-popup' : ''}"
            class="m-0 font-label text-xs text-rust border-b-2 border-dotted border-cork pb-0.5">{t('FARM_MAP.ZONE.' + group.zone)}</h3>
          <div class="flex flex-wrap gap-1.5">
            {#each group.names as location (location)}
              <button type="button" onclick={() => selectLocation(location)} aria-pressed={location === visual.name}
                class={location === visual.name ? 'chip !font-pixel !text-[13px] bg-ink text-orange' : 'chip !font-pixel !text-[13px] bg-parch text-ink hover:bg-paper'}>
                {locationLabel(location, t)}
              </button>
            {/each}
          </div>
        </section>
      {/each}
    </div>
  </nav>

  {#if popupMode}
    <div class="relative overflow-hidden border-[10px] border-plank" style="height:min(65vh, 600px); box-shadow: inset 0 0 0 3px #3B1A05">
      <div class="absolute top-2 right-2 z-50 flex flex-col gap-1">
        <button type="button" class="w-9 h-9 bg-ink text-orange font-label hover:brightness-125" onclick={() => controls?.zoomIn()} aria-label={t('FARM_MAP.ZOOM_IN')}>+</button>
        <button type="button" class="w-9 h-9 bg-ink text-orange font-label hover:brightness-125" onclick={() => controls?.zoomOut()} aria-label={t('FARM_MAP.ZOOM_OUT')}>−</button>
        <button type="button" class="w-9 h-9 bg-ink text-orange font-label text-xs hover:brightness-125" onclick={() => controls?.reset()} aria-label={t('FARM_MAP.ZOOM_RESET')}>⟲</button>
      </div>
      <div class="w-full h-full overflow-hidden touch-none cursor-grab">
        <div use:panZoom={c => (controls = c)} class="origin-center w-full h-full">
          {@render mapCanvas()}
        </div>
      </div>
    </div>
  {:else}
    <div class="border-[10px] border-plank bg-ink" style="box-shadow: inset 0 0 0 3px #3B1A05, 0 10px 0 rgba(0,0,0,.3)">
      {@render mapCanvas()}
    </div>
  {/if}
{/snippet}

{#if popupMode}
  <div class="flex flex-col gap-4">
    {@render mapContent()}
  </div>
{:else}
  <section class="corkboard">
    {@render mapContent()}
  </section>
{/if}
