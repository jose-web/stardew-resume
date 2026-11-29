<script lang="ts">
  import { npcPortraitUrl } from '../lib/npc';
  import { provideI18n } from '../i18n/context';
  import type { Lang, Messages } from '../i18n/translate';
  import { getSave, toArray } from '../lib/save-game';
  import type { Quest } from '../types/SaveGame';

  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);

  const NOTE_ROTATIONS = [-2, 1.5, -1, 1];

  // A single <Quest> comes out of xml2json as an object (and none as ""), not an array.
  const quests = toArray<Quest>(getSave()?.player?.questLog?.Quest).filter(quest => typeof quest === 'object') as any[];
  const moneyReward = (quest: any) => Number(quest.moneyReward ?? 0);
</script>

<div data-stagger class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-7 items-start">
  {#each quests as quest, index (index)}
    <article class="note px-5 pt-[26px] pb-5 flex flex-col gap-2" style:transform="rotate({NOTE_ROTATIONS[index % NOTE_ROTATIONS.length]}deg)">
      <span class="pin"></span>
      <div class="flex items-center gap-2 min-h-5">
        {#if quest.target}
          <img class="w-8 h-8 pixelated shrink-0" src={npcPortraitUrl(quest.target)} alt="" loading="lazy">
          <span class="font-label text-xs text-rust">{quest.target}</span>
        {/if}
      </div>
      <h2 class="m-0 text-[22px] font-bold">{quest._questTitle}</h2>
      <p class="m-0">{quest._questDescription}</p>
      {#if moneyReward(quest) > 0}
        <span class="mt-1.5 self-start border-2 border-ink px-2 py-0.5 text-[15px]">
          {t('GAME_INFO.REWARD_MONEY', { n: moneyReward(quest) })}
        </span>
      {/if}
    </article>
  {:else}
    <p class="note m-0 p-6 text-center italic">{t('GAME_INFO.NO_QUESTS')}</p>
  {/each}
</div>
