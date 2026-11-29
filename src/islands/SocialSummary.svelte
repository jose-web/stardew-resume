<script lang="ts">
  import { npcPortraitUrl } from '../lib/npc';
  import Hearts from '../components/Hearts.svelte';
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { pageUrl } from '../lib/paths';
  import { friendshipHearts, getSave, toArray } from '../lib/save-game';
  import type { FriendshipDataItem } from '../types/SaveGame';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);

  const friends = toArray<FriendshipDataItem>(getSave()?.player?.friendshipData?.item)
    .filter(friend => typeof friend === 'object')
    .map(friend => ({ name: String(friend.key.string), hearts: friendshipHearts(friend.value?.Friendship?.Points) }));
  const maxed = friends.filter(friend => friend.hearts === 10).length;
</script>

<div class="flex flex-wrap items-baseline justify-between gap-2">
  <h2 id="social-title" class="panel-title text-[22px]">{t('GAME_INFO.SOCIAL_TITLE')}</h2>
  <a href={pageUrl(lang, 'social')}>{t('GAME_INFO.VIEW_ALL', { n: friends.length })}</a>
</div>
<p class="m-0 self-start inline-flex items-center gap-2 bg-ink text-orange px-3 py-1 text-base">
  <svg width="14" height="12" viewBox="0 0 7 6" aria-hidden="true">
    <path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" fill="#FF5A70"></path>
  </svg>
  {t('GAME_INFO.MAX_FRIENDS', { n: maxed })}
</p>

<div data-stagger class="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2.5 max-h-[34rem] overflow-y-auto">
  {#each friends as friend (friend.name)}
    <div class="flex items-center gap-2.5 p-2 border-b-2 border-dotted border-cork">
      <img class="w-10 h-10 pixelated shrink-0 border-[3px] border-ink bg-tan"
        src={npcPortraitUrl(friend.name)} alt="" loading="lazy">
      <div class="flex-1 min-w-0 flex flex-col gap-1">
        <div class="flex justify-between gap-2">
          <span class="font-medium truncate">{friend.name}</span>
          <span class="text-[15px]">{friend.hearts}/10</span>
        </div>
        <Hearts value={friend.hearts} />
      </div>
    </div>
  {:else}
    <p class="col-span-full text-center italic p-4">{t('GAME_INFO.NO_FRIENDS')}</p>
  {/each}
</div>
