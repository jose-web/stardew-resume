<script lang="ts" module>
  /** Id del filtro SVG que multiplica por `color` («#rrggbb»), como el tinte de los sprites del juego. */
  export const tintFilterId = (color: string) => 'tint-' + color.slice(1).toLowerCase();
</script>

<script lang="ts">
  let { color }: { color: string } = $props();

  const channel = (offset: number) => (parseInt(color.slice(offset, offset + 2), 16) / 255).toFixed(3);
  const matrix = $derived(`${channel(1)} 0 0 0 0  0 ${channel(3)} 0 0 0  0 0 ${channel(5)} 0 0  0 0 0 1 0`);
</script>

<svg width="0" height="0" class="absolute" aria-hidden="true" focusable="false">
  <filter id={tintFilterId(color)} color-interpolation-filters="sRGB">
    <feColorMatrix type="matrix" values={matrix} />
  </filter>
</svg>
