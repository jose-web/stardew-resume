import type { APIRoute } from 'astro';
import { pickMessages } from '../../i18n/messages';
import { langStaticPaths, type Lang } from '../../i18n/translate';

/**
 * /<lang>/junimo.json: los textos con los que save-knowledge.ts traduce los datos de la partida para
 * el chat del Junimo (estaciones, perfección, nueces, profesiones...). Van aparte y el chat los pide
 * al abrirse, para no meterlos en todas las páginas.
 */
export const getStaticPaths = langStaticPaths;

export const GET: APIRoute = ({ params }) => new Response(
  JSON.stringify(pickMessages(params.lang as Lang,
    'SEASON', 'PERFECTION.CAT', 'PERFECTION.LEFT', 'PERFECTION.OBELISK', 'PERFECTION.GOLD_CLOCK_COST', 'PERFECTION.SKILL',
    'PERFECTION.STARDROP', 'MONSTER_GOAL', 'WALNUTS.AREA', 'WALNUTS.HINT', 'GINGER_ISLAND.UPGRADE',
    'FARMER.PROFESSION', 'FARMER.SKILL', 'FARMER.SLOT', 'FARMER.STAT', 'FARM_MAP.PLACE', 'CONTAINER')),
  { headers: { 'Content-Type': 'application/json' } },
);
