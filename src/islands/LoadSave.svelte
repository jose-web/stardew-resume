<script lang="ts">
  import { onMount } from 'svelte';
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { asset } from '../lib/paths';
  import { hasSave, loadDefaultSave, storeSaveFromXml } from '../lib/save-game';

  /** 'bar': botón compacto para la barra superior. 'dropzone': zona grande cuando aún no hay partida. */
  let { lang, messages, mode }: { lang: Lang; messages: Messages; mode: 'bar' | 'dropzone' } = $props();
  const { t } = provideI18n(lang, messages);

  const saved = hasSave();

  // Solo la zona grande descarga la partida de ejemplo (y recarga al terminar).
  onMount(() => {
    if (mode === 'dropzone') loadDefaultSave().catch(error => console.error('Default save:', error));
  });

  function fileUploaded(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        storeSaveFromXml(String(reader.result));
      } catch (error) {
        console.error('Error parsing XML:', error);
      }
    };
    reader.readAsText(file);
  }
</script>

{#if mode === 'bar'}
  {#if saved}
    <label class="relative inline-flex items-center gap-2 min-h-10 px-3.5 border-2 border-dashed border-orange rounded cursor-pointer text-base hover:bg-orange/10"
      title={t('FILE_READER.LOAD_ANOTHER_TITLE')}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
        <path d="M3 7h6l2 2h10v10H3z"></path>
      </svg>
      {t('FILE_READER.LOAD_ANOTHER')}
      <input class="absolute inset-0 w-full h-full opacity-0 cursor-pointer" type="file" onchange={fileUploaded}>
    </label>
  {/if}
{:else if !saved}
  <section class="w-full max-w-[1180px] mx-auto px-4 sm:px-6 pb-10">
    <div class="corkboard items-center">
      <div class="note w-full max-w-xl px-6 pt-9 pb-7 flex flex-col items-center gap-4 text-center">
        <span class="pin"></span>
        <img loading="lazy" src={asset('assets/logo.png')} class="pixelated w-64 max-w-full h-auto" alt="Stardew Valley">

        <label class="relative w-full flex flex-col items-center gap-3 p-6 border-4 border-dashed border-ink bg-paper2 cursor-pointer hover:bg-parch">
          <svg class="w-12 h-12" viewBox="0 0 640 512" aria-hidden="true">
            <path fill="#3B1A05"
              d="M144 480C64.5 480 0 415.5 0 336c0-62.8 40.2-116.2 96.2-135.9c-.1-2.7-.2-5.4-.2-8.1c0-88.4 71.6-160 160-160c59.3 0 111 32.2 138.7 80.2C409.9 102 428.3 96 448 96c53 0 96 43 96 96c0 12.2-2.3 23.8-6.4 34.6C596 238.4 640 290.1 640 352c0 70.7-57.3 128-128 128H144zm79-217c-9.4 9.4-9.4 24.6 0 33.9s24.6 9.4 33.9 0l39-39V392c0 13.3 10.7 24 24 24s24-10.7 24-24V257.9l39 39c9.4 9.4 24.6 9.4 33.9 0s9.4-24.6 0-33.9l-80-80c-9.4-9.4-24.6-9.4-33.9 0l-80 80z" />
          </svg>
          <span class="font-bold">{t('FILE_READER.DRAG_DROP')}</span>
          <span>{t('FILE_READER.OR')} <strong class="underline">{t('FILE_READER.BROWSE')}</strong> {t('FILE_READER.FROM_DEVICE')}</span>
          <input class="absolute inset-0 w-full h-full opacity-0 cursor-pointer" type="file" onchange={fileUploaded}>
        </label>

        <p class="m-0 text-base text-muted">
          {t('FILE_READER.SAVES_PATH_HINT')} <code class="font-label text-sm">%appdata%\StardewValley\Saves</code>
        </p>
      </div>
    </div>
  </section>
{/if}
