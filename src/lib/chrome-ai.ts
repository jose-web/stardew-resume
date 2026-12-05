import type { Lang, Translate } from '../i18n/translate';
import { loadGiftTastes } from './gift-tastes';
import { TOPIC_IDS, TOPICS, topicText, villagerNames, type TopicId } from './save-knowledge';

/**
 * La IA integrada de Chrome (Prompt API, Gemini Nano en el propio equipo): nada sale del navegador.
 * https://developer.chrome.com/docs/ai/prompt-api
 *
 * Cada pregunta va en dos pasos, porque la partida entera no cabe en su ventana de contexto:
 *  1. Un «enrutador» elige, con la respuesta restringida a un JSON Schema (responseConstraint), los
 *     temas de save-knowledge.ts que hacen falta, y los objetos o vecinos que la pregunta nombra.
 *  2. La sesión de la charla recibe esos temas como datos junto con la pregunta y responde en streaming.
 *     La charla guarda el historial; si se llena, el navegador descarta lo más antiguo.
 */

// Tipos mínimos de la API (no hay @types en el proyecto).
type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available';
interface PromptMessage { role: 'system' | 'user' | 'assistant'; content: string }
interface LanguageModelSession {
  prompt(input: string, options?: { signal?: AbortSignal; responseConstraint?: object }): Promise<string>;
  promptStreaming(input: string, options?: { signal?: AbortSignal }): ReadableStream<string> & AsyncIterable<string>;
  clone(options?: { signal?: AbortSignal }): Promise<LanguageModelSession>;
  destroy(): void;
  readonly contextWindow?: number;
  readonly contextUsage?: number;
}
interface CreateOptions {
  initialPrompts?: PromptMessage[];
  expectedInputs?: { type: 'text'; languages: string[] }[];
  expectedOutputs?: { type: 'text'; languages: string[] }[];
  monitor?: (m: EventTarget) => void;
  signal?: AbortSignal;
}
interface LanguageModelStatic {
  availability(options?: CreateOptions): Promise<Availability>;
  create(options?: CreateOptions): Promise<LanguageModelSession>;
}
declare global {
  // eslint-disable-next-line no-var
  var LanguageModel: LanguageModelStatic | undefined;
}

export type AiStatus = 'unsupported' | Availability;

function languages(lang: Lang): Pick<CreateOptions, 'expectedInputs' | 'expectedOutputs'> {
  // Las preguntas pueden venir en cualquiera de los dos; la respuesta, en el de la página.
  return {
    expectedInputs: [{ type: 'text', languages: ['es', 'en'] }],
    expectedOutputs: [{ type: 'text', languages: [lang] }],
  };
}

/** Si este navegador tiene la IA y en qué estado está el modelo. */
export async function aiStatus(lang: Lang): Promise<AiStatus> {
  if (typeof globalThis.LanguageModel === 'undefined') return 'unsupported';
  try {
    return await globalThis.LanguageModel.availability(languages(lang));
  } catch {
    return 'unavailable';
  }
}

const ROUTER_SYSTEM = `You pick which data about a Stardew Valley save file is needed to answer the user's question.
Topics:
${TOPIC_IDS.map(id => `- ${id}: ${TOPICS[id]}`).join('\n')}
Rules: choose 1 to 4 topics. Use "items" when the question asks where something is stored or how many the player has, and put the item names in "items" (as the user wrote them). Use "gifts" when it asks about gift preferences, and put the villager names in "villagers". If the question is general game knowledge that does not depend on the save, return no topics.`;

function chatSystem(lang: Lang): string {
  const language = lang === 'es' ? 'Spanish from Spain (use «tú»)' : 'English';
  return `You are a Junimo, one of the small forest spirits of Stardew Valley, helping the farmer from a corner of a website that reads their save file. Be warm and cheerful like a Junimo, with at most one short playful touch per answer, but always clear and accurate.
Each user message may start with DATA FROM THE SAVE: facts read directly from the player's game. Trust that data over anything else and quote numbers exactly.
For general questions about the game, answer from your knowledge of Stardew Valley 1.6; if you are not sure, say so instead of inventing.
Answer in ${language}, briefly and clearly, with short lists when useful. Use Markdown only for bold and lists.`;
}

export interface AiChat {
  ask(question: string, onText: (text: string) => void, signal?: AbortSignal): Promise<{ topics: TopicId[] }>;
  destroy(): void;
}

/**
 * Crea las dos sesiones. Necesita un gesto del usuario si el modelo aún no está descargado
 * (llámalo desde un clic); `onProgress` recibe la descarga de 0 a 1. `history` son las preguntas y
 * respuestas de antes (el chat sigue de una página a otra): las últimas entran en la charla.
 */
export async function createChat(
  lang: Lang, t: Translate, onProgress?: (fraction: number) => void, history: { question: string; answer: string }[] = [],
): Promise<AiChat> {
  const api = globalThis.LanguageModel;
  if (!api) throw new Error('unsupported');
  const monitor = (m: EventTarget) => m.addEventListener('downloadprogress', e => onProgress?.(Number((e as ProgressEvent).loaded) || 0));
  const router = await api.create({ ...languages('en'), expectedInputs: [{ type: 'text', languages: ['es', 'en'] }], initialPrompts: [{ role: 'system', content: ROUTER_SYSTEM }], monitor });
  const past = history.filter(h => h.answer).slice(-3).flatMap(h => [
    { role: 'user' as const, content: h.question },
    { role: 'assistant' as const, content: h.answer.slice(0, 1200) },
  ]);
  const chat = await api.create({ ...languages(lang), initialPrompts: [{ role: 'system', content: chatSystem(lang) }, ...past], monitor });
  const villagers = villagerNames();
  let previous = history.at(-1)?.question ?? '';

  async function route(question: string, signal?: AbortSignal) {
    const schema = {
      type: 'object',
      properties: {
        topics: { type: 'array', items: { type: 'string', enum: TOPIC_IDS }, maxItems: 4 },
        items: { type: 'array', items: { type: 'string' }, maxItems: 4 },
        villagers: { type: 'array', items: { type: 'string', enum: villagers.length ? villagers : ['none'] }, maxItems: 3 },
      },
      required: ['topics', 'items', 'villagers'],
    };
    // Una copia por pregunta: el enrutador no arrastra historial, solo la pregunta anterior como pista.
    const session = await router.clone({ signal });
    try {
      const input = (previous ? `Previous question (for context): ${previous}\n` : '') + `Question: ${question}`;
      const parsed = JSON.parse(await session.prompt(input, { signal, responseConstraint: schema }));
      return {
        topics: (parsed.topics ?? []).filter((id: string) => TOPIC_IDS.includes(id as TopicId)) as TopicId[],
        items: (parsed.items ?? []).map(String).filter(Boolean) as string[],
        villagers: (parsed.villagers ?? []).filter((v: string) => villagers.includes(v)) as string[],
      };
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') throw error;
      return { topics: ['profile'] as TopicId[], items: [], villagers: [] };
    } finally {
      session.destroy();
    }
  }

  /** Los datos de los temas, recortados a lo que cabe (unos 3 caracteres por token). */
  function data(topics: TopicId[], items: string[], villagerList: string[], giftTastes: Awaited<ReturnType<typeof loadGiftTastes>> | null, budgetChars: number): string {
    const parts = topics.map(id => [id, topicText(id, { t, lang, items, villagers: villagerList, giftTastes })] as const).filter(([, text]) => text);
    if (!parts.length) return '';
    const share = Math.floor(budgetChars / parts.length);
    return parts.map(([id, text]) => `## ${id}\n${text.length > share ? text.slice(0, share) + '\n…' : text}`).join('\n\n');
  }

  return {
    async ask(question, onText, signal) {
      const { topics, items, villagers: asked } = await route(question, signal);
      previous = question;
      const giftTastes = topics.includes('gifts') ? await loadGiftTastes().catch(() => null) : null;
      const window = chat.contextWindow ?? 6000;
      // Lo que queda para los datos: la ventana menos el sistema, la respuesta y algo de historial.
      let budget = Math.max(1500, (window - 2500) * 3);
      for (let attempt = 0; attempt < 3; attempt++) {
        const facts = data(topics, items, asked, giftTastes, budget);
        const input = facts ? `DATA FROM THE SAVE:\n${facts}\n\nQUESTION: ${question}` : question;
        try {
          let text = '';
          for await (const chunk of chat.promptStreaming(input, { signal })) {
            // Chrome manda trozos nuevos; versiones antiguas mandaban el texto acumulado.
            text = chunk.startsWith(text) && text ? chunk : text + chunk;
            onText(text);
          }
          return { topics };
        } catch (error) {
          if ((error as Error)?.name !== 'QuotaExceededError') throw error;
          budget = Math.floor(budget / 2);
        }
      }
      throw new Error('quota');
    },
    destroy() {
      router.destroy();
      chat.destroy();
    },
  };
}
