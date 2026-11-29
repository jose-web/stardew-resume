<script lang="ts">
  import { npcIconStyle } from '../lib/npc';

  /**
   * La cara de un vecino o de un hijo, recortada de la hoja atlas/npc.png. `class` da el tamaño (y
   * puede llevar borde y color de fondo: el icono va dentro). Sin icono queda la caja vacía.
   */
  let { name, class: cls = '' }: { name: string; class?: string } = $props();
</script>

<span aria-hidden="true" class={'block shrink-0 ' + cls} style={npcIconStyle(name) ?? undefined}></span>
