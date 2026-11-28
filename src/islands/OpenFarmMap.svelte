<script lang="ts">
  import PopupStack from '../components/PopupStack.svelte';
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { openLocation } from '../lib/popups.svelte';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);
</script>

<button type="button" class="dark-btn self-start" onclick={() => openLocation('Farm')}>{t('GAME_INFO.OPEN_FARM_MAP')}</button>
<PopupStack />
