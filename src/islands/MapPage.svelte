<script lang="ts">
  import FarmMap from '../components/FarmMap.svelte';
  import PopupStack from '../components/PopupStack.svelte';
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { resolveLocationName } from '../lib/save-game';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  provideI18n(lang, messages);

  // /map/?location=Greenhouse&tileX=3&tileY=5 — la ubicación sale de la partida, así que va en la query.
  const params = new URLSearchParams(location.search);
  const locationName = resolveLocationName(params.get('location') ?? 'Farm') ?? 'Farm';
  const coord = (name: string) => (params.has(name) ? Number(params.get(name)) : undefined);
</script>

<FarmMap {locationName} highlightX={coord('tileX')} highlightY={coord('tileY')} />
<PopupStack />
