import type {
  ConcreteDiscipline,
  IndexedTopicSummary,
  SemanticIndexDocument,
  SemanticIndexItem,
  TriLevel,
} from '../types/enem';
import { normalizeText } from './topicEngine';

const VALID_AREAS: ReadonlySet<string> = new Set([
  'linguagens',
  'ciencias-humanas',
  'ciencias-natureza',
  'matematica',
]);

function normalizeTriLevel(raw: unknown): TriLevel {
  const lower = String(raw ?? '').toLowerCase();
  if (lower.includes('fác') || lower.includes('fac')) return 'Fácil';
  if (lower.includes('dif')) return 'Difícil';
  return 'Médio';
}

/**
 * Valida e normaliza o payload JSON carregado de `./enem-index.json`.
 */
export function parseSemanticIndexDocument(raw: unknown): SemanticIndexDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.items)) return null;

  const items: SemanticIndexItem[] = [];
  const seen = new Set<string>();

  for (const entry of obj.items) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const year = Number(item.year);
    const index = Number(item.index);
    const area = String(item.area ?? '');

    if (!Number.isInteger(year) || !Number.isInteger(index) || index <= 0) continue;
    if (!VALID_AREAS.has(area)) continue;
    if (!Array.isArray(item.assuntos)) continue;

    const assuntos = item.assuntos
      .filter((a): a is string => typeof a === 'string' && a.trim().length >= 2)
      .map((a) => a.trim());
    if (assuntos.length === 0) continue;

    const key = `${year}-${index}`;
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      year,
      index,
      area: area as ConcreteDiscipline,
      assuntos,
      nivel_tri: normalizeTriLevel(item.nivel_tri),
      habilidade_inep:
        typeof item.habilidade_inep === 'string' && item.habilidade_inep.trim()
          ? item.habilidade_inep.trim()
          : 'H15 - Competência 4',
    });
  }

  if (items.length === 0) return null;

  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    generatedAt: typeof obj.generatedAt === 'string' ? obj.generatedAt : '',
    model: typeof obj.model === 'string' ? obj.model : 'unknown',
    totalQuestions: items.length,
    items,
  };
}

/**
 * Agrega todos os assuntos presentes no índice semântico com contagem exata de questões reais,
 * área predominante e intervalo de anos cobertos, ordenados por maior incidência.
 */
export function buildTopicCatalog(items: readonly SemanticIndexItem[]): IndexedTopicSummary[] {
  const map = new Map<
    string,
    {
      labelCounts: Map<string, number>;
      areaCounts: Map<ConcreteDiscipline, number>;
      questionKeys: Set<string>;
      minYear: number;
      maxYear: number;
    }
  >();

  for (const item of items) {
    const qKey = `${item.year}-${item.index}`;
    for (const rawTopic of item.assuntos) {
      const normalized = normalizeText(rawTopic);
      if (!normalized) continue;

      let bucket = map.get(normalized);
      if (!bucket) {
        bucket = {
          labelCounts: new Map(),
          areaCounts: new Map(),
          questionKeys: new Set(),
          minYear: item.year,
          maxYear: item.year,
        };
        map.set(normalized, bucket);
      }

      bucket.labelCounts.set(rawTopic, (bucket.labelCounts.get(rawTopic) ?? 0) + 1);
      bucket.areaCounts.set(item.area, (bucket.areaCounts.get(item.area) ?? 0) + 1);
      bucket.questionKeys.add(qKey);
      if (item.year < bucket.minYear) bucket.minYear = item.year;
      if (item.year > bucket.maxYear) bucket.maxYear = item.year;
    }
  }

  const summaries: IndexedTopicSummary[] = [];

  for (const bucket of map.values()) {
    // Escolhe a grafia mais frequente do assunto
    let canonicalLabel = '';
    let bestLabelCount = -1;
    for (const [label, cnt] of bucket.labelCounts.entries()) {
      if (cnt > bestLabelCount) {
        bestLabelCount = cnt;
        canonicalLabel = label;
      }
    }

    // Escolhe a área predominante
    let dominantArea: ConcreteDiscipline = 'linguagens';
    let bestAreaCount = -1;
    for (const [area, cnt] of bucket.areaCounts.entries()) {
      if (cnt > bestAreaCount) {
        bestAreaCount = cnt;
        dominantArea = area;
      }
    }

    summaries.push({
      topic: canonicalLabel,
      area: dominantArea,
      count: bucket.questionKeys.size,
      minYear: bucket.minYear,
      maxYear: bucket.maxYear,
    });
  }

  summaries.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.topic.localeCompare(b.topic, 'pt-BR');
  });

  return summaries;
}

/**
 * Autocomplete Inteligente instantâneo (sem acentos, com priorização de prefixo e contagem exata).
 */
export function filterAutocompleteSuggestions(
  catalog: readonly IndexedTopicSummary[],
  query: string,
  limit = 8
): IndexedTopicSummary[] {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) {
    return catalog.slice(0, limit);
  }

  const queryTokens = normalizedQuery
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  const scored: Array<{ item: IndexedTopicSummary; rank: number }> = [];

  for (const item of catalog) {
    const normTopic = normalizeText(item.topic);
    let rank = 0;

    if (normTopic === normalizedQuery) {
      rank = 100;
    } else if (normTopic.startsWith(normalizedQuery)) {
      rank = 80;
    } else if (normTopic.includes(normalizedQuery)) {
      rank = 60;
    } else if (queryTokens.length > 0 && queryTokens.every((t) => normTopic.includes(t))) {
      rank = 45;
    } else if (queryTokens.length > 1 && queryTokens.some((t) => t.length >= 4 && normTopic.includes(t))) {
      rank = 20;
    }

    if (rank > 0) {
      scored.push({ item, rank });
    }
  }

  scored.sort((a, b) => {
    if (b.rank !== a.rank) return b.rank - a.rank;
    if (b.item.count !== a.item.count) return b.item.count - a.item.count;
    return a.item.topic.localeCompare(b.item.topic, 'pt-BR');
  });

  return scored.slice(0, limit).map((s) => s.item);
}

/**
 * Consulta o Índice Semântico pré-classificado para retornar todos os pares (year, index)
 * correspondentes ao assunto pesquisado, ordenados por especificidade e edição mais recente.
 */
export function querySemanticIndex(
  items: readonly SemanticIndexItem[],
  query: string
): SemanticIndexItem[] {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return [];

  const queryTokens = normalizedQuery
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const matched: Array<{ item: SemanticIndexItem; score: number }> = [];

  for (const item of items) {
    let bestScore = 0;

    for (const rawAssunto of item.assuntos) {
      const normAssunto = normalizeText(rawAssunto);
      if (normAssunto === normalizedQuery) {
        bestScore = Math.max(bestScore, 100);
      } else if (normAssunto.includes(normalizedQuery) || normalizedQuery.includes(normAssunto)) {
        bestScore = Math.max(bestScore, 75);
      } else if (queryTokens.length > 0) {
        const matchedTokens = queryTokens.filter((t) => normAssunto.includes(t));
        if (matchedTokens.length === queryTokens.length) {
          bestScore = Math.max(bestScore, 60);
        } else if (matchedTokens.length > 0 && matchedTokens.some((t) => t.length >= 5)) {
          bestScore = Math.max(bestScore, 30 * matchedTokens.length);
        }
      }
    }

    if (bestScore > 0) {
      matched.push({ item, score: bestScore });
    }
  }

  const exactMatches = matched.filter((m) => m.score === 100);
  const finalList = exactMatches.length > 0 ? exactMatches : matched;

  finalList.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.item.year !== a.item.year) return b.item.year - a.item.year;
    return a.item.index - b.item.index;
  });

  return finalList.map((m) => m.item);
}
