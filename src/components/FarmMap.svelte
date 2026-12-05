<script lang="ts">
  import { tick } from 'svelte';
  import { useI18n } from '../i18n/context';
  import { hideBrokenImage, itemDisplayName } from '../lib/item-names';
  import ChestSprite from './ChestSprite.svelte';
  import { entityLayers, layersAspect } from '../lib/map-sprites';
  import TintFilter, { tintFilterId } from './TintFilter.svelte';
  import { groupByZone, locationLabel, locationZone } from '../lib/locations';
  import { panZoom, type PanZoomControls, type PanZoomOptions, type PanZoomView } from '../lib/pan-zoom';
  import { asset, pageUrl } from '../lib/paths';
  import { openChest, openLocation } from '../lib/popups.svelte';
  import {
    getLocationNames, getLocationVisual, locationBackgroundUrl, locationExits, type ChestVisual, type MapPatch, type SheetSprite, type VisualEntity,
  } from '../lib/save-game';
  import { composeBackground } from '../lib/map-compose';

  /**
   * Mapa de una ubicación. Se usa a página completa (/map/) y dentro de las ventanas emergentes
   * (`popupMode`). Los dos tienen el mismo visor (pan-zoom.ts): arrastre, zoom, minimapa, cartel con
   * lo que hay bajo el cursor y pantalla completa. En la página, la rueda necesita Ctrl/⌘.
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

  /** Acertijo de las peanas (santuario de las gemas): con la solución, cada peana lleva la gema que pide. */
  let showSolution = $state(false);
  const items = $derived(
    showSolution ? [...visual.items.filter(item => !item.onPedestal), ...visual.solution] : visual.items,
  );

  const canvas = $derived.by(() => {
    if (measured) return measured;
    if (visual.isFarm) return { w: 80, h: 65 };
    return { w: Math.max(visual.maxX + 2, 10), h: Math.max(visual.maxY + 2, 8) };
  });

  // Fondo dibujado del mapa del juego: tipo de granja, estación, nivel de la casa, tipo de establo...
  const backgroundUrl = $derived(locationBackgroundUrl(visual.name));
  /**
   * El fondo con lo desbloqueado ya pintado y sus capas Front aparte (map-compose.ts), para el
   * fondo con ese nombre. Mientras se compone, los trozos van sueltos encima del fondo.
   */
  let composed = $state<{ url: string; base: string; front: string | null } | null>(null);
  $effect(() => {
    const url = backgroundUrl, patches = visual.patches;
    if (!url || patches.length === 0) return;
    let made: { base: string; front: string | null } | null = null;
    let cancelled = false;
    composeBackground(url, patches).then(r => {
      made = r;
      if (cancelled) release(r);
      else composed = { url, ...r };
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (made) release(made);
      composed = null;
    };
  });
  function release(r: { base: string; front: string | null }) {
    URL.revokeObjectURL(r.base);
    if (r.front) URL.revokeObjectURL(r.front);
  }
  const composedBg = $derived(composed && composed.url === backgroundUrl ? composed : null);
  /** Puertas y bordes del mapa que llevan a otra ubicación. */
  const exits = $derived(locationExits(visual.name));
  /** Las salidas de un mismo medio con varios destinos (la vagoneta, el loro exprés) van en un solo botón con menú. */
  const exitGroups = $derived.by(() => {
    const groups: { x: number; y: number; w: number; h: number; via?: 'minecart' | 'parrot'; targets: string[] }[] = [];
    for (const exit of exits) {
      const group = exit.via && groups.find(g => g.via === exit.via && g.x === exit.x && g.y === exit.y && g.w === exit.w && g.h === exit.h);
      if (group) group.targets.push(exit.to);
      else groups.push({ x: exit.x, y: exit.y, w: exit.w, h: exit.h, via: exit.via, targets: [exit.to] });
    }
    return groups;
  });

  function exitLabel(group: { via?: 'minecart' | 'parrot'; targets: string[] }): string {
    if (group.via === 'minecart') return t('FARM_MAP.MINECART');
    if (group.via === 'parrot') return t('FARM_MAP.PARROT_EXPRESS');
    return t('FARM_MAP.EXIT_TO', { name: locationLabel(group.targets[0], t) });
  }

  async function onExitClick(event: MouseEvent, group: { via?: 'minecart' | 'parrot'; targets: string[] }) {
    if (group.targets.length === 1) return selectLocation(group.targets[0]);
    // Varios destinos: el menú, junto al botón.
    const viewport = (event.currentTarget as HTMLElement).closest('.map-viewport') as HTMLElement;
    const r = viewport.getBoundingClientRect();
    const b = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = event.clientX ? event.clientX - r.left : b.left - r.left;
    const y = event.clientY ? event.clientY - r.top : b.bottom - r.top;
    contextMenu = {
      x: Math.max(0, Math.min(x, r.width - 230)), y: Math.max(0, Math.min(y, r.height - 50 * (group.targets.length + 1))),
      travel: { title: exitLabel(group), targets: group.targets },
    };
    await tick();
    menuEl?.querySelector('button')?.focus();
  }

  async function selectLocation(name: string) {
    current = name;
    // En la página, la URL sigue a la ubicación (se puede compartir o recargar).
    if (!popupMode) history.replaceState(history.state, '', pageUrl(lang, 'map', { location: name }));
    highlight = { x: undefined, y: undefined };
    showSolution = false;
    contextMenu = null;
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
    `background-image:url(${asset('assets/ui/schematic-floor.png')}); background-repeat:repeat; background-size:${widthPct(1)}% ${heightPct(1)}%;`,
  );

  // --- Visor: zoom, arrastre, minimapa, cartel de lo que hay bajo el cursor, pantalla completa ---

  let view = $state<PanZoomView | null>(null);
  let frameEl = $state<HTMLElement>();
  let fullscreen = $state(false);
  let wheelHint = $state(false);
  let wheelHintTimer: ReturnType<typeof setTimeout> | undefined;
  let hover = $state<{ x: number; y: number; label: string } | null>(null);

  const zoomPercent = $derived(view ? Math.round((100 * view.scale) / view.fitScale) : 100);

  /** Parte visible del mapa, en fracciones (para el rectángulo del minimapa). */
  const visibleRect = $derived.by(() => {
    if (!view || !view.contentW || !view.contentH) return null;
    const w = view.contentW * view.scale;
    const h = view.contentH * view.scale;
    const left = Math.max(0, -view.x / w);
    const top = Math.max(0, -view.y / h);
    return { left, top, width: Math.min(1, view.viewportW / w) , height: Math.min(1, view.viewportH / h) };
  });
  const zoomedIn = $derived(!!visibleRect && (visibleRect.width < 0.98 || visibleRect.height < 0.98));

  function showWheelHint() {
    wheelHint = true;
    clearTimeout(wheelHintTimer);
    wheelHintTimer = setTimeout(() => (wheelHint = false), 1600);
  }

  const panZoomOptions: PanZoomOptions = {
    onReady: c => (controls = c),
    onChange: v => (view = v),
    wheelNeedsModifier: !popupMode,
    onWheelHint: showWheelHint,
  };

  /** Nombre traducido de una cosa del mapa (data-label) para el cartel. */
  function labelFor(kind: 'building' | 'item' | 'chest', name: string | undefined): string {
    if (!name) return '';
    if (kind === 'building') return locationLabel(name, t);
    if (name === 'Fridge') return t('CHEST.FRIDGE');
    return itemDisplayName(name, lang);
  }

  function onCanvasPointerMove(event: PointerEvent) {
    const section = event.currentTarget as HTMLElement;
    const r = section.getBoundingClientRect();
    const x = Math.floor(((event.clientX - r.left) / r.width) * canvas.w);
    const y = Math.floor(((event.clientY - r.top) / r.height) * canvas.h);
    const label = (event.target as HTMLElement).closest<HTMLElement>('[data-label]')?.dataset.label ?? '';
    if (hover?.x !== x || hover?.y !== y || hover?.label !== label) hover = { x, y, label };
  }

  /** Clic o arrastre en el minimapa: lleva la vista a ese punto. */
  function onMinimapPointer(event: PointerEvent) {
    if (event.type === 'pointermove' && !(event.buttons & 1)) return;
    const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const fx = Math.min(1, Math.max(0, (event.clientX - r.left) / r.width));
    const fy = Math.min(1, Math.max(0, (event.clientY - r.top) / r.height));
    controls?.focus(fx, fy, view ? Math.max(2, view.scale / view.fitScale) : 2);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else frameEl?.requestFullscreen?.();
  }

  $effect(() => {
    const onChange = () => (fullscreen = document.fullscreenElement === frameEl && !!frameEl);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  });

  /** «Guardar como imagen» (solo en la página): dibuja el mapa a 16 px por casilla y lo descarga. */
  let saving = $state(false);
  async function saveImage() {
    saving = true;
    try {
      const { renderMapImage } = await import('../lib/map-export');
      const blob = await renderMapImage({ ...visual, items }, canvas, measured && !backgroundFailed ? backgroundUrl : null);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${t('FARM_MAP.MAP_SUFFIX')} - ${locationLabel(visual.name, t)}.png`.replace(/[\\/:*?"<>|]/g, '');
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    } finally {
      saving = false;
    }
  }

  /**
   * Menú del botón derecho (o la tecla de menú) sobre el mapa. Solo sale donde tiene algo que ofrecer
   * (las peanas del santuario); en el resto queda el menú normal del navegador.
   */
  let contextMenu = $state<{ x: number; y: number; travel?: { title: string; targets: string[] } } | null>(null);
  let menuEl = $state<HTMLElement>();

  async function onContextMenu(event: MouseEvent) {
    if (visual.solution.length === 0) return;
    event.preventDefault();
    const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
    // Con el teclado no hay cursor (clientX/Y a 0): el menú sale en la esquina.
    const x = event.clientX ? event.clientX - r.left : 12;
    const y = event.clientY ? event.clientY - r.top : 12;
    // Que no se salga del visor por la derecha ni por abajo.
    contextMenu = { x: Math.max(0, Math.min(x, r.width - 230)), y: Math.max(0, Math.min(y, r.height - 60)) };
    await tick();
    menuEl?.querySelector('button')?.focus();
  }

  function toggleSolution() {
    showSolution = !showSolution;
    contextMenu = null;
  }

  // Se cierra al pulsar fuera, con Escape o al perder el foco.
  $effect(() => {
    if (!contextMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuEl?.contains(event.target as Node)) contextMenu = null;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') contextMenu = null;
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKey);
    };
  });

  /** Viniendo de la búsqueda de objetos: acerca la vista al cofre resaltado. */
  let focusedHighlight = false;
  $effect(() => {
    const ready = measured || backgroundFailed || !backgroundUrl;
    if (focusedHighlight || !ready || !view || highlight.x === undefined || highlight.y === undefined) return;
    focusedHighlight = true;
    const { x, y } = highlight as { x: number; y: number };
    requestAnimationFrame(() => controls?.focus((x + 0.5) / canvas.w, (y + 0.5) / canvas.h, 4));
  });
</script>

<style>
  /* La salida solo se nota al pasar por encima o al enfocarla con el teclado: un brillo amarillo. */
  .map-exit {
    transition: background-color 0.15s, box-shadow 0.15s;
  }
  .map-exit:hover,
  .map-exit:focus-visible {
    background-color: rgba(255, 236, 140, 0.4);
    box-shadow: 0 0 0 1px rgba(255, 244, 190, 0.9), 0 0 10px 3px rgba(255, 220, 90, 0.75);
  }
</style>

<!-- Z-index rule: stacking is always z-index = tileY, set with style:z-index (never a built class name).
     Floored: the big trees sit half a tile down (tileY + 0.5) and CSS ignores a fractional z-index. -->
<!-- Un trozo de lo desbloqueado: la hoja entera en una <img>, recortada con overflow-hidden. Con
     background-size en porcentajes Chromium redondea el tamaño de la hoja a píxeles enteros y, a
     según qué zoom, el trozo quedaba un píxel desplazado (el puente de la playa). -->
{#snippet patchPiece(patch: MapPatch, s: SheetSprite, cls: string)}
  <div class={cls} style="left:{widthPct(patch.tileX)}%; top:{heightPct(patch.tileY)}%; width:{widthPct(patch.w)}%; height:{heightPct(patch.h)}%;">
    <img src={s.url} alt="" draggable="false" class="absolute max-w-none pixelated"
      style="left:{(-100 * s.x) / s.w}%; top:{(-100 * s.y) / s.h}%; width:{(100 * s.sheetW) / s.w}%; height:{(100 * s.sheetH) / s.h}%;">
  </div>
{/snippet}

{#snippet mapCanvas()}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <section class="relative bg-ink overflow-hidden" onpointermove={onCanvasPointerMove} onpointerleave={() => (hover = null)}>
    <div class="relative w-full pixelated" style="aspect-ratio:{canvas.w}/{canvas.h}">
      <!-- Suelo esquemático solo sin fondo dibujado; con fondo, lo que queda fuera del mapa es negro, como en el juego. -->
      {#if !measured}
        <div class="absolute inset-0" style={floorStyle}></div>
      {/if}
      {#if backgroundUrl && !backgroundFailed}
        <img loading="lazy" class="absolute inset-0 w-full h-full pixelated" src={backgroundUrl} alt={visual.name}
          onload={onBackgroundLoad} onerror={() => (backgroundFailed = true)}>
        <!-- Lo desbloqueado (el puente de la playa, el teatro...): el fondo ya compuesto con ello encima,
             del mismo tamaño que el fondo; mientras se compone, los trozos sueltos. -->
        {#if measured && composedBg}
          <img class="absolute inset-0 w-full h-full pixelated pointer-events-none" src={composedBg.base} alt="" draggable="false">
        {:else if measured}
          {#each visual.patches as patch, i (i)}
            {@render patchPiece(patch, patch.sprite, 'absolute overflow-hidden pointer-events-none')}
          {/each}
        {/if}
      {/if}
    </div>

    <!-- BUILDINGS -->
    {#each visual.buildings as building, i (i)}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class={building.entryLocation ? 'absolute cursor-pointer hover:brightness-110' : 'absolute'}
        style={position(building.width, building.tileX, building.tileY)} style:z-index={Math.floor(building.tileY)}
        data-label={labelFor('building', building.label)} onclick={() => onBuildingClick(building)}>
        <img loading="lazy" src={asset(`assets/${building.spriteType}.png`)} alt={building.spriteType}
          onerror={hideBrokenImage} class="absolute w-full h-auto pixelated bottom-0">
      </div>
    {/each}

    <!-- ITEMS -->
    {#each items as item, i (i)}
      {@const layers = entityLayers(item)}
      <div class="absolute" style={position(item.width, item.tileX, item.tileY)} style:z-index={Math.floor(item.z ?? item.tileY)}
        data-label={labelFor('item', item.label)}>
        {#if layers}
          <!-- Recortes de una hoja (el icono del objeto o las piezas del mueble), apoyados en la casilla de
               abajo y sobresaliendo hacia arriba. -->
          <div class="absolute bottom-0 w-full" style="aspect-ratio:{layersAspect(item, layers)}; {item.flip ? 'transform:scaleX(-1);' : ''}">
            {#each layers as layer, l (l)}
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
        title={chestTitle(chest.items)} data-label={labelFor('chest', chest.kind)} onclick={() => onChestClick(chest)}>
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
        {:else if entityLayers(terrain)}
          {@const layers = entityLayers(terrain)!}
          <!-- Suelo colocado o matas de hierba: recortes de una hoja. -->
          <div class="absolute bottom-0 w-full" style="aspect-ratio:{layersAspect(terrain, layers)}; {terrain.flip ? 'transform:scaleX(-1);' : ''}">
            {#each layers as layer, l (l)}
              <div class="absolute inset-0" style={sheetStyle(layer)}></div>
            {/each}
          </div>
        {:else}
          <img loading="lazy" src={asset(`assets/${terrain.spriteType}.png`)} alt={terrain.spriteType}
            onerror={hideBrokenImage} class="absolute w-full h-auto pixelated bottom-0" style:transform={terrain.flip ? 'scaleX(-1)' : undefined}>
        {/if}
      </div>
    {/each}

    <!-- Capas Front de lo desbloqueado: el juego las pinta encima de todo (el tejado de la casa de la isla
         tapa los arbustos de detrás). Por encima de las cosas del mapa y por debajo de las salidas. -->
    {#if backgroundUrl && !backgroundFailed && measured && composedBg}
      {#if composedBg.front}
        <img class="absolute inset-0 w-full h-full pixelated z-[8000] pointer-events-none" src={composedBg.front} alt="" draggable="false">
      {/if}
    {:else if backgroundUrl && !backgroundFailed && measured}
      {#each visual.patches as patch, i (i)}
        {#if patch.front}
          {@render patchPiece(patch, patch.front, 'absolute overflow-hidden z-[8000] pointer-events-none')}
        {/if}
      {/each}
    {/if}

    <!-- SALIDAS: invisibles hasta pasar por encima; al pulsar se va a esa ubicación. Por encima de todo (z 9000). -->
    {#each exitGroups as exit, i (i)}
      <button type="button" class="map-exit absolute z-[9000] p-0 border-0 bg-transparent cursor-pointer outline-none"
        style="left:{widthPct(exit.x)}%; top:{heightPct(exit.y)}%; width:{widthPct(exit.w)}%; height:{heightPct(exit.h)}%;"
        aria-label={exitLabel(exit)} data-label={exitLabel(exit)} aria-haspopup={exit.targets.length > 1 ? 'menu' : undefined}
        onclick={event => onExitClick(event, exit)}></button>
    {/each}
  </section>
{/snippet}

{#snippet mapContent()}
  <div class={popupMode ? 'flex flex-wrap items-center justify-center gap-3.5 pr-10' : 'flex flex-wrap items-center justify-center gap-3.5'}>
    <h1 class="board-title">{t('FARM_MAP.TITLE', { name: locationLabel(visual.name, t) })}</h1>
    {#if popupMode}
      <a href={pageUrl(lang, 'map', { location: visual.name })}
        class="inline-flex items-center min-h-11 px-3.5 bg-paper border-[3px] border-ink no-underline font-label text-[13px] text-ink hover:text-ink hover:bg-parch">
        {t('FARM_MAP.OPEN_PAGE')}
      </a>
    {:else}
      <button type="button" onclick={saveImage} disabled={saving}
        class="inline-flex items-center gap-2 min-h-11 px-3.5 bg-paper border-[3px] border-ink font-label text-[13px] text-ink cursor-pointer hover:bg-parch disabled:opacity-60 disabled:cursor-wait">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 20h16"></path></svg>
        {saving ? t('FARM_MAP.SAVING') : t('FARM_MAP.SAVE_IMAGE')}
      </button>
    {/if}
  </div>

  <!-- Menú de ubicaciones: solo en la página (en la ventana se navega por las salidas del mapa), plegado al principio. -->
  {#if !popupMode}
  <nav class="note px-[18px] py-4" aria-label={t('FARM_MAP.ZONES')}>
    <details class="group">
    <summary class="flex items-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
      <span class="inline-block transition-transform group-open:rotate-90" aria-hidden="true">▶</span>
      <h2 class="m-0 font-label text-[13px]">{t('FARM_MAP.EXITS')}</h2>
      <span class="text-sm text-muted">· {t('FARM_MAP.ZONE.' + locationZone(visual.name))}: {locationLabel(visual.name, t)}</span>
    </summary>
    <div class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-x-5 gap-y-3">
      {#each zones as group (group.zone)}
        <section class="flex flex-col gap-1.5" aria-labelledby="zone-{group.zone}">
          <h3 id="zone-{group.zone}"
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
    </details>
  </nav>
  {/if}

  <div bind:this={frameEl}
    class={fullscreen ? 'relative flex flex-col bg-ink h-full' : popupMode ? 'relative flex-1 min-h-0 flex flex-col bg-ink border-[10px] border-plank' : 'relative flex flex-col bg-ink border-[10px] border-plank'}
    style={fullscreen ? '' : 'box-shadow: inset 0 0 0 3px #3B1A05, 0 10px 0 rgba(0,0,0,.3)'}>
    <!-- Visor: se arrastra con el ratón o el dedo, rueda (con Ctrl/⌘ en la página) para el zoom, flechas con él enfocado. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="map-viewport relative overflow-hidden touch-none select-none outline-none focus-visible:ring-4 focus-visible:ring-orange cursor-grab data-[dragging]:cursor-grabbing"
      style={fullscreen ? 'height:100vh' : popupMode ? 'flex:1 1 0; min-height:0' : 'height:min(78vh, 860px)'}
      tabindex="0" role="region" aria-roledescription={t('FARM_MAP.VIEWPORT_ROLE')} aria-label={t('FARM_MAP.VIEWPORT', { name: locationLabel(visual.name, t) })}
      ondragstart={event => event.preventDefault()} oncontextmenu={onContextMenu}>
      <div use:panZoom={panZoomOptions} class="w-full">
        {@render mapCanvas()}
      </div>

      <!-- Botones -->
      <div class="absolute top-2 right-2 z-[60] flex flex-col items-center gap-1">
        <button type="button" class="w-9 h-9 bg-ink text-orange font-label hover:brightness-125" onclick={() => controls?.zoomIn()} aria-label={t('FARM_MAP.ZOOM_IN')} title={t('FARM_MAP.ZOOM_IN')}>+</button>
        <span class="w-9 py-0.5 bg-ink/80 text-orange font-label text-[9px] text-center" aria-live="polite">{zoomPercent}%</span>
        <button type="button" class="w-9 h-9 bg-ink text-orange font-label hover:brightness-125" onclick={() => controls?.zoomOut()} aria-label={t('FARM_MAP.ZOOM_OUT')} title={t('FARM_MAP.ZOOM_OUT')}>−</button>
        <button type="button" class="w-9 h-9 bg-ink text-orange font-label text-xs hover:brightness-125" onclick={() => controls?.reset()} aria-label={t('FARM_MAP.ZOOM_RESET')} title={t('FARM_MAP.ZOOM_RESET')}>⟲</button>
        <button type="button" class="w-9 h-9 bg-ink text-orange font-label text-sm hover:brightness-125" onclick={toggleFullscreen}
          aria-label={fullscreen ? t('FARM_MAP.FULLSCREEN_EXIT') : t('FARM_MAP.FULLSCREEN')} title={fullscreen ? t('FARM_MAP.FULLSCREEN_EXIT') : t('FARM_MAP.FULLSCREEN')}
          aria-pressed={fullscreen}>{fullscreen ? '✕' : '⛶'}</button>
      </div>

      <!-- Menú del botón derecho -->
      {#if contextMenu}
        <div bind:this={menuEl} role="menu" aria-label={contextMenu.travel?.title ?? t('FARM_MAP.MENU')} tabindex="-1"
          class="absolute z-[80] min-w-[200px] p-1 bg-paper border-[3px] border-ink shadow-[0_6px_0_rgba(0,0,0,.3)]"
          style="left:{contextMenu.x}px; top:{contextMenu.y}px"
          onfocusout={event => { if (!menuEl?.contains(event.relatedTarget as Node)) contextMenu = null; }}>
          {#if contextMenu.travel}
            <!-- Vagoneta o loro exprés: a dónde ir. -->
            <p class="m-0 px-3 pt-1.5 pb-1 font-label text-[11px] text-muted">{contextMenu.travel.title}</p>
            {#each contextMenu.travel.targets as target (target)}
              <button type="button" role="menuitem" onclick={() => selectLocation(target)}
                class="flex items-center gap-2 w-full min-h-10 px-3 bg-transparent border-0 text-left font-label text-[13px] text-ink cursor-pointer hover:bg-parch focus-visible:bg-parch outline-none">
                <span class="w-4 text-center" aria-hidden="true">→</span>
                {locationLabel(target, t)}
              </button>
            {/each}
          {:else}
            <button type="button" role="menuitemcheckbox" aria-checked={showSolution} onclick={toggleSolution}
              class="flex items-center gap-2 w-full min-h-10 px-3 bg-transparent border-0 text-left font-label text-[13px] text-ink cursor-pointer hover:bg-parch focus-visible:bg-parch outline-none">
              <span class="w-4 text-center" aria-hidden="true">{showSolution ? '✓' : ''}</span>
              {showSolution ? t('FARM_MAP.HIDE_SOLUTION') : t('FARM_MAP.SHOW_SOLUTION')}
            </button>
          {/if}
        </div>
      {/if}

      <!-- Cartel: casilla y nombre de lo que hay bajo el cursor -->
      {#if hover}
        <div class="absolute bottom-2 left-2 z-[60] max-w-[60%] px-2.5 py-1 bg-ink/85 text-orange font-label text-[11px] pointer-events-none truncate" aria-hidden="true">
          ({hover.x}, {hover.y}){hover.label ? ' · ' + hover.label : ''}
        </div>
      {/if}

      <!-- Minimapa: el fondo en pequeño y la parte visible; clic o arrastre para ir a otra zona. -->
      {#if backgroundUrl && measured && zoomedIn && visibleRect}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="absolute bottom-2 right-2 z-[60] w-[min(32%,180px)] border-[3px] border-ink bg-ink shadow-lg cursor-pointer touch-none"
          style="aspect-ratio:{canvas.w}/{canvas.h}" title={t('FARM_MAP.MINIMAP')} aria-hidden="true"
          onpointerdown={onMinimapPointer} onpointermove={onMinimapPointer}>
          <img src={composedBg?.base ?? backgroundUrl} alt="" class="w-full h-full pixelated opacity-90" draggable="false">
          <div class="absolute border-2 border-yellow-300 bg-yellow-300/15 pointer-events-none"
            style="left:{100 * visibleRect.left}%; top:{100 * visibleRect.top}%; width:{100 * visibleRect.width}%; height:{100 * visibleRect.height}%"></div>
        </div>
      {/if}

      <!-- Aviso de la rueda en la página completa -->
      {#if wheelHint}
        <div class="absolute inset-0 z-[70] flex items-center justify-center bg-black/40 pointer-events-none" aria-hidden="true">
          <p class="m-0 px-4 py-2 bg-ink text-orange font-label text-sm">{t('FARM_MAP.WHEEL_HINT')}</p>
        </div>
      {/if}
    </div>
  </div>
  {#if !popupMode}
    <p class="m-0 text-center text-sm text-muted">{t('FARM_MAP.HELP')}</p>
  {/if}
{/snippet}

{#if popupMode}
  <div class="flex-1 min-h-0 flex flex-col gap-3">
    {@render mapContent()}
  </div>
{:else}
  <section class="corkboard">
    {@render mapContent()}
  </section>
{/if}
