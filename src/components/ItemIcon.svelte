<script lang="ts">
  import { atlasIcon } from '../lib/item-icons';

  /**
   * Icono de un objeto por su nombre interno (inglés), recortado de las hojas de iconos (una imagen
   * para todos) y encajado en la caja sin deformarse. Si el objeto no tiene icono enseña `fallback`.
   * `class` da el tamaño de la caja (p. ej. «w-6 h-6»).
   */
  let { name, class: cls = '', fallback = '', fallbackClass = '' }: {
    name: string; class?: string; fallback?: string; fallbackClass?: string;
  } = $props();

  const icon = $derived(atlasIcon(name));
  // El dibujo ocupa todo el lado largo de la caja; el corto, en proporción.
  const fit = $derived(icon
    ? icon.w >= icon.h ? `width:100%;height:${(icon.h / icon.w) * 100}%` : `height:100%;width:${(icon.w / icon.h) * 100}%`
    : '');
</script>

<span class={'relative inline-flex shrink-0 items-center justify-center ' + cls} aria-hidden="true">
  {#if icon}
    <span class="block" style="{fit};{icon.style}"></span>
  {:else if fallback}
    <span class={'absolute inset-0 flex items-center justify-center ' + fallbackClass}>{fallback}</span>
  {/if}
</span>
