<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { fly } from 'svelte/transition';
  import { provideI18n } from '../i18n/context';
  import { createTranslate, type Lang, type Messages } from '../i18n/translate';
  import type { AiChat, AiStatus } from '../lib/chrome-ai';
  import { dropSign, fallAway, motionDuration } from '../lib/motion';
  import { asset } from '../lib/paths';
  import type { TopicId } from '../lib/save-knowledge';

  /**
   * «Pregúntale al Junimo»: el chat con la IA integrada de Chrome, abajo a la derecha en todas las
   * páginas. El botón es lo único que se carga con la página; la IA (chrome-ai.ts, save-knowledge.ts)
   * y los textos para traducir los datos (/<lang>/junimo.json) se piden al abrirlo. La conversación
   * y si está abierto se guardan en sessionStorage, para seguir al cambiar de página.
   */
  let { lang, messages }: { lang: Lang; messages: Messages } = $props();
  const { t } = provideI18n(lang, messages);

  interface Turn { question: string; answer: string; topics: TopicId[] | null; error?: boolean; done: boolean }
  const STORAGE_KEY = 'junimoChat';
  const SUGGESTIONS = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

  function restore(): { open: boolean; turns: Turn[] } {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
      if (saved && Array.isArray(saved.turns)) {
        return { open: !!saved.open, turns: saved.turns.filter((turn: Turn) => turn.done).map((turn: Turn) => ({ ...turn, done: true })) };
      }
    } catch { /* sessionStorage lleno o bloqueado: se empieza de cero */ }
    return { open: false, turns: [] };
  }
  const saved = restore();

  let open = $state(saved.open);
  let turns = $state<Turn[]>(saved.turns);
  let status = $state<AiStatus | 'checking'>('checking');
  let ai: typeof import('../lib/chrome-ai') | null = null;
  let chat: AiChat | null = null;
  let starting = $state(false);
  let progress = $state<number | null>(null);
  let startError = $state(false);
  let ready = $state(false);
  /** Recién descargado el modelo: el Junimo se despierta de un salto antes de que salga el chat. */
  let awakened = $state(false);
  let awakeTimer: ReturnType<typeof setTimeout> | undefined;
  let question = $state('');
  let busy = $state(false);
  let controller: AbortController | null = null;
  let log = $state<HTMLElement>();
  let input = $state<HTMLTextAreaElement>();
  let toggleButton = $state<HTMLButtonElement>();

  function persist() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ open, turns: turns.filter(turn => turn.done).slice(-20) }));
    } catch { /* sin sitio: no pasa nada */ }
  }

  /** Al abrir por primera vez: carga la IA y mira si el navegador la tiene. */
  async function prepare() {
    if (ai) return;
    ai = await import('../lib/chrome-ai');
    status = await ai.aiStatus(lang);
    // Con el modelo ya descargado se puede crear la sesión sin un clic.
    if (status === 'available') await start();
  }

  /** Los textos para traducir los datos de la partida (estaciones, perfección, nueces...). */
  let dataMessages: Promise<Messages> | null = null;
  function loadDataMessages(): Promise<Messages> {
    dataMessages ??= fetch(asset(`${lang}/junimo.json`)).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
    return dataMessages;
  }

  async function start() {
    if (starting || ready || !ai) return;
    starting = true;
    startError = false;
    // Solo se celebra si había que descargar el modelo (no al abrirlo ya descargado).
    const downloading = status === 'downloadable' || status === 'downloading';
    try {
      const translate = createTranslate(await loadDataMessages());
      chat = await ai.createChat(lang, translate, fraction => (progress = fraction), turns.filter(turn => !turn.error));
      ready = true;
      status = 'available';
      const celebration = motionDuration(2000);
      if (downloading && celebration) {
        awakened = true;
        await new Promise(resolve => (awakeTimer = setTimeout(resolve, celebration)));
        awakened = false;
      }
      await scrollDown();
      input?.focus();
    } catch {
      startError = true;
    } finally {
      starting = false;
      progress = null;
    }
  }

  async function toggle() {
    open = !open;
    persist();
    if (open) {
      await scrollDown();
      input?.focus();
      await prepare();
    } else {
      stop();
    }
  }

  async function close() {
    if (!open) return;
    open = false;
    stop();
    persist();
    await tick();
    toggleButton?.focus();
  }

  async function ask(text = question) {
    const q = text.trim();
    if (!q || busy || !chat) return;
    question = '';
    busy = true;
    controller = new AbortController();
    turns.push({ question: q, answer: '', topics: null, done: false });
    const turn = turns[turns.length - 1];
    await scrollDown();
    try {
      const { topics } = await chat.ask(q, answer => {
        turn.answer = answer;
        void scrollDown();
      }, controller.signal);
      turn.topics = topics;
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') turn.error = true;
    } finally {
      turn.done = true;
      busy = false;
      controller = null;
      persist();
      await tick();
      input?.focus();
    }
  }

  function stop() {
    controller?.abort();
  }

  async function clear() {
    stop();
    turns = [];
    persist();
    // La charla del modelo también empieza de cero.
    chat?.destroy();
    chat = null;
    ready = false;
    await start();
  }

  async function scrollDown() {
    await tick();
    log?.scrollTo({ top: log.scrollHeight });
  }

  function onKeydown(event: KeyboardEvent) {
    // Intro pregunta; Mayús + Intro, salto de línea.
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      void ask();
    }
  }

  function onWindowKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) void close();
  }

  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  /** Markdown mínimo de las respuestas: negritas y listas. Se escapa antes, así que no entra HTML del modelo. */
  function markdown(text: string): string {
    const html: string[] = [];
    let list: 'ul' | 'ol' | null = null;
    const closeList = () => { if (list) html.push(`</${list}>`); list = null; };
    for (const raw of escape(text).split('\n')) {
      const line = raw.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/^#{1,6}\s+(.*)$/, '<strong>$1</strong>');
      const bullet = line.match(/^\s*[-*•]\s+(.*)$/), numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
      const kind = bullet ? 'ul' : numbered ? 'ol' : null;
      if (kind) {
        if (list !== kind) { closeList(); html.push(`<${kind}>`); list = kind; }
        html.push(`<li>${(bullet ?? numbered)![1]}</li>`);
      } else {
        closeList();
        if (line.trim()) html.push(`<p>${line}</p>`);
      }
    }
    closeList();
    return html.join('');
  }

  // Abierto al llegar de otra página: prepara la IA sin esperar a un clic.
  if (open) void prepare();

  onDestroy(() => {
    clearTimeout(awakeTimer);
    stop();
    chat?.destroy();
  });
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div class="junimo-chat fixed right-3 bottom-3 sm:right-5 sm:bottom-5 z-30 flex flex-col items-end gap-3 pointer-events-none">
  {#if open}
    <div id="junimo-panel" role="dialog" aria-labelledby="junimo-title"
      class="panel pointer-events-auto flex flex-col w-[min(420px,calc(100vw-1.5rem))] h-[min(620px,calc(100dvh-7.5rem))]"
      in:dropSign|global={{ duration: motionDuration(450) }} out:fallAway|global={{ duration: motionDuration(250) }}>
      <header class="flex items-center gap-3 px-4 py-2.5 bg-orange border-b-4 border-bark">
        <span class="junimo-face shrink-0" aria-hidden="true" style:background-image="url({asset('assets/ui/junimo.png')})"></span>
        <h2 id="junimo-title" class="m-0 flex-1 font-label text-base text-ink">{t('JUNIMO.TITLE')}</h2>
        <button type="button" onclick={close} aria-label={t('JUNIMO.CLOSE')}
          class="inline-flex items-center justify-center w-10 h-10 bg-ink text-orange font-label text-lg hover:brightness-125">✕</button>
      </header>

      {#if status === 'checking'}
        <p class="m-0 p-5 text-lg">{t('JUNIMO.CHECKING')}</p>
      {:else if status === 'unsupported' || status === 'unavailable'}
        <div class="p-5 flex flex-col gap-3 overflow-y-auto">
          <h3 class="m-0 font-label text-base">{t(status === 'unsupported' ? 'JUNIMO.UNSUPPORTED_TITLE' : 'JUNIMO.UNAVAILABLE_TITLE')}</h3>
          <p class="m-0 text-base text-muted">{t(status === 'unsupported' ? 'JUNIMO.UNSUPPORTED' : 'JUNIMO.UNAVAILABLE')}</p>
        </div>
      {:else if !ready}
        <div class="p-5 flex flex-col items-start gap-3 overflow-y-auto">
          <p class="m-0 text-base text-muted">{t('JUNIMO.SUBTITLE')}</p>
          <p class="m-0 text-lg">{t(status === 'available' ? 'JUNIMO.PREPARING' : 'JUNIMO.DOWNLOAD')}</p>
          {#if progress !== null}
            <div class="bar w-full" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(progress * 100)}
              aria-label={t('JUNIMO.DOWNLOADING', { percent: Math.round(progress * 100) })}>
              <div class="h-full bg-leaf" style:width="{progress * 100}%"></div>
            </div>
            <p class="m-0 text-base">{t('JUNIMO.DOWNLOADING', { percent: Math.round(progress * 100) })}</p>
          {/if}
          {#if startError}
            <p class="m-0 text-base text-rust" role="alert">{t('JUNIMO.START_ERROR')}</p>
          {/if}
          {#if status !== 'available' || startError}
            <button type="button" class="dark-btn" onclick={start} disabled={starting}>
              {t(starting ? 'JUNIMO.PREPARING' : 'JUNIMO.DOWNLOAD_BUTTON')}
            </button>
          {/if}
        </div>
      {:else if awakened}
        <!-- El modelo acaba de llegar: el Junimo salta entre estrellas y luego entra el chat. -->
        <div class="awake flex-1 flex flex-col items-center justify-center gap-5 px-5 text-center" role="status">
          <div class="relative">
            {#each ['#FFD23F', '#FF7BAC', '#7FD3FF', '#B6F06A', '#FFD23F', '#C59BFF'] as color, i (i)}
              <span class="star" style:color={color} style:--angle="{i * 60 + 15}deg" style:--delay="{i * 70}ms" aria-hidden="true">✦</span>
            {/each}
            <span class="junimo-big block" aria-hidden="true" style:background-image="url({asset('assets/ui/junimo.png')})"></span>
          </div>
          <p class="m-0 font-label text-base text-ink">{t('JUNIMO.AWAKE')}</p>
        </div>
      {:else}
        <div class="flex-1 min-h-0 flex flex-col" in:fly={{ y: 24, duration: motionDuration(350) }}>
        <div bind:this={log} class="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-4" aria-live="polite">
          {#if turns.length === 0}
            <div class="flex flex-col gap-3">
              <p class="m-0 text-lg">{t('JUNIMO.INTRO')}</p>
              <div class="flex flex-col items-start gap-2">
                {#each SUGGESTIONS as key (key)}
                  <button type="button" class="chip bg-paper2 text-left normal-case" onclick={() => ask(t('JUNIMO.SUGGESTION.' + key))}>
                    {t('JUNIMO.SUGGESTION.' + key)}
                  </button>
                {/each}
              </div>
              <p class="m-0 text-sm text-muted">{t('JUNIMO.SUBTITLE')}</p>
            </div>
          {/if}
          {#each turns as turn, i (i)}
            <div class="self-end max-w-[88%] bg-ink text-[#FFD894] px-3.5 py-2 text-base whitespace-pre-wrap">
              <span class="sr-only">{t('JUNIMO.YOU')}: </span>{turn.question}
            </div>
            <div class="self-start max-w-[94%] flex items-start gap-2">
              <span class="junimo-face shrink-0 mt-1" class:thinking={!turn.done} aria-hidden="true" style:background-image="url({asset('assets/ui/junimo.png')})"></span>
              <div class="min-w-0 bg-paper2 border-[3px] border-ink px-3.5 py-2.5 text-base answer">
                <span class="sr-only">{t('JUNIMO.AI')}: </span>
                {#if turn.error}
                  <p class="m-0 text-rust">{t('JUNIMO.ERROR')}</p>
                {:else if turn.answer}
                  {@html markdown(turn.answer)}
                {:else if !turn.done}
                  <p class="m-0 text-muted">{t('JUNIMO.THINKING')}</p>
                {/if}
                {#if turn.done && turn.topics && !turn.error}
                  <p class="m-0 mt-2 text-sm text-muted">
                    {turn.topics.length ? t('JUNIMO.USED', { topics: turn.topics.map(id => t('JUNIMO.TOPIC.' + id)).join(', ') }) : t('JUNIMO.NONE_USED')}
                  </p>
                {/if}
              </div>
            </div>
          {/each}
        </div>
        <form class="border-t-4 border-bark p-2.5 flex flex-col gap-2" onsubmit={e => { e.preventDefault(); void ask(); }}>
          <label for="junimo-input" class="sr-only">{t('JUNIMO.LABEL')}</label>
          <div class="flex gap-2 items-end">
            <textarea id="junimo-input" bind:this={input} bind:value={question} onkeydown={onKeydown} rows="2" maxlength="600"
              placeholder={t('JUNIMO.PLACEHOLDER')}
              class="flex-1 min-w-0 resize-none border-[3px] border-ink bg-paper2 px-2.5 py-1.5 text-base text-ink placeholder:text-[#8A6A48] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-ink"></textarea>
            {#if busy}
              <button type="button" class="dark-btn" onclick={stop}>{t('JUNIMO.STOP')}</button>
            {:else}
              <button type="submit" class="dark-btn" disabled={!question.trim()}>{t('JUNIMO.SEND')}</button>
            {/if}
          </div>
          <div class="flex items-center justify-between gap-2">
            <p class="m-0 text-xs text-muted">{t('JUNIMO.WARNING')}</p>
            {#if turns.length}
              <button type="button" class="chip bg-paper2 shrink-0" onclick={clear}>{t('JUNIMO.CLEAR')}</button>
            {/if}
          </div>
        </form>
        </div>
      {/if}
    </div>
  {/if}

  <!-- El bocadillo solo sale al pasar por encima del Junimo o al llegar con el teclado: el contenedor no
       recibe el ratón (pointer-events-none), así que su :hover es el del botón. -->
  <div class="group flex items-end gap-1.5 pointer-events-none">
    {#if !open}
      <span class="bubble pointer-events-none font-label text-[10px] leading-none bg-paper text-ink border-2 border-ink px-1.5 py-1 opacity-0 translate-x-1 transition duration-150 motion-reduce:transition-none group-hover:opacity-100 group-hover:translate-x-0 group-has-[:focus-visible]:opacity-100 group-has-[:focus-visible]:translate-x-0">
        {t('JUNIMO.BUBBLE')}
      </span>
    {/if}
    <button bind:this={toggleButton} type="button" onclick={toggle} aria-expanded={open} aria-controls="junimo-panel"
      aria-label={open ? t('JUNIMO.CLOSE') : t('JUNIMO.OPEN')} title={open ? t('JUNIMO.CLOSE') : t('JUNIMO.OPEN')}
      class="junimo-button pointer-events-auto" class:thinking={busy}
      style:background-image="url({asset('assets/ui/junimo.png')})"></button>
  </div>
</div>

<style>
  /* El Junimo: 8 fotogramas de 16×16 andando hacia abajo (ui/junimo.png), a 3× en el botón. */
  .junimo-button {
    width: 48px;
    height: 48px;
    background-size: 384px 48px;
    background-repeat: no-repeat;
    background-position: 0 0;
    background-color: transparent;
    border: 0;
    cursor: pointer;
    filter: drop-shadow(0 3px 0 rgba(0, 0, 0, .35));
    animation: junimo-bob 2.4s ease-in-out infinite;
  }
  .junimo-button:hover, .junimo-button:focus-visible, .junimo-button.thinking {
    animation: junimo-walk .8s steps(8) infinite;
  }
  .junimo-button:focus-visible {
    outline: 3px solid #3b1a05;
    outline-offset: 2px;
  }
  .junimo-face {
    width: 32px;
    height: 32px;
    background-size: 256px 32px;
    background-repeat: no-repeat;
  }
  .junimo-face.thinking {
    animation: junimo-walk-small .8s steps(8) infinite;
  }
  .bubble {
    margin-bottom: 32px;
    box-shadow: 2px 2px 0 rgba(60, 25, 5, .35);
  }
  /* Se queda quieto entre páginas (transitions.css anima el resto). */
  .junimo-chat {
    view-transition-name: junimo;
  }
  /* El despertar: el Junimo a 6× da dos saltos (estirándose y aplastándose) andando en el sitio,
     y seis estrellas salen de él en corona y se apagan. */
  .junimo-big {
    width: 96px;
    height: 96px;
    background-size: 768px 96px;
    background-repeat: no-repeat;
    transform-origin: 50% 100%;
    filter: drop-shadow(0 4px 0 rgba(0, 0, 0, .3));
    animation: junimo-walk-big .6s steps(8) infinite, junimo-hop .9s cubic-bezier(.3, 0, .4, 1) 2 both;
  }
  .star {
    position: absolute;
    left: 50%;
    top: 45%;
    font-size: 22px;
    line-height: 1;
    text-shadow: 2px 2px 0 rgba(60, 25, 5, .35);
    opacity: 0;
    animation: star-burst 1.3s ease-out var(--delay) both;
  }
  .awake p {
    animation: awake-text .5s .35s cubic-bezier(.3, 1.4, .5, 1) both;
  }
  @keyframes junimo-walk-big { from { background-position: 0 0; } to { background-position: -768px 0; } }
  @keyframes junimo-hop {
    0% { translate: 0 0; scale: 1.15 .85; }
    15% { scale: .9 1.12; }
    45% { translate: 0 -34px; scale: 1 1; }
    75% { translate: 0 0; scale: 1.18 .82; }
    100% { translate: 0 0; scale: 1 1; }
  }
  @keyframes star-burst {
    0% { opacity: 0; transform: translate(-50%, -50%) rotate(var(--angle)) translateY(0) rotate(calc(-1 * var(--angle))) scale(.3); }
    25% { opacity: 1; }
    100% { opacity: 0; transform: translate(-50%, -50%) rotate(var(--angle)) translateY(-78px) rotate(calc(-1 * var(--angle) + 180deg)) scale(1.1); }
  }
  @keyframes awake-text { from { opacity: 0; translate: 0 10px; scale: .8; } }
  @keyframes junimo-walk { from { background-position: 0 0; } to { background-position: -384px 0; } }
  @keyframes junimo-walk-small { from { background-position: 0 0; } to { background-position: -256px 0; } }
  @keyframes junimo-bob { 0%, 100% { translate: 0 0; } 50% { translate: 0 -3px; } }
  @media (prefers-reduced-motion: reduce) {
    .junimo-button, .junimo-button:hover, .junimo-button:focus-visible, .junimo-button.thinking, .junimo-face.thinking { animation: none; }
  }
  .answer :global(p) { margin: 0 0 .4em; }
  .answer :global(p:last-child) { margin-bottom: 0; }
  .answer :global(ul), .answer :global(ol) { margin: 0 0 .4em; padding-left: 1.3em; }
  .answer :global(ul) { list-style: disc; }
  .answer :global(ol) { list-style: decimal; }
</style>
