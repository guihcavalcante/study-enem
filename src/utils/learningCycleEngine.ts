import type {
  ConcreteDiscipline,
  LivingQuestionSlot,
  ReviewCycleStage,
  ReviewRadarEntry,
  SemanticIndexItem,
  SessionTopicBreakdown,
  SisuProfileId,
  SyllabusTopic,
  TargetCourseConfig,
  WeeklyFocusItem,
} from '../types/enem';
import { ENEM_SYLLABUS } from './syllabusEngine';
import { SISU_PROFILES, getDefaultEnemExamDateIso } from './scheduleEngine';
import { querySemanticIndex } from './semanticIndex';
import { normalizeText } from './topicEngine';

export const MAX_WEEKLY_FOCUS_TOPICS = 4;
export const INTERLEAVED_MIN_QUESTIONS = 12;
export const INTERLEAVED_MAX_QUESTIONS = 15;
export const REVIEW_MICRO_SESSION_COUNT = 5;
export const REINFORCEMENT_ACCURACY_THRESHOLD = 60;

const MS_PER_DAY = 86_400_000;

export function createDefaultTargetCourseConfig(now: Date = new Date()): TargetCourseConfig {
  return {
    sisuProfile: 'geral',
    examDateIso: getDefaultEnemExamDateIso(now),
    updatedAt: now.getTime(),
  };
}

export function startOfLocalDay(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function endOfLocalDay(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
}

export function addDaysFromStartOfDay(timestampMs: number, days: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

export function diffCalendarDays(fromMs: number, toMs: number): number {
  return Math.round((startOfLocalDay(toMs) - startOfLocalDay(fromMs)) / MS_PER_DAY);
}

/**
 * Converte um tópico do Edital em item pronto para o "Meu Foco da Semana".
 */
export function syllabusTopicToFocusItem(
  topic: SyllabusTopic,
  nowMs: number = Date.now()
): WeeklyFocusItem {
  return {
    topicId: topic.id,
    title: topic.title,
    searchQuery: topic.searchQuery,
    area: topic.area,
    subDisciplineLabel: topic.subDisciplineLabel,
    highIncidence: topic.highIncidence,
    addedAt: nowMs,
  };
}

/**
 * Retorna se a área do conhecimento tem prioridade elevada (peso >= 3) no Curso Alvo selecionado.
 */
export function isPriorityAreaForCourse(
  area: ConcreteDiscipline,
  sisuProfile: SisuProfileId
): boolean {
  if (sisuProfile === 'geral') return false;
  const profile = SISU_PROFILES[sisuProfile];
  if (!profile) return false;
  return (profile.weights[area] ?? 1) >= 3;
}

export function getAreaWeightForCourse(
  area: ConcreteDiscipline,
  sisuProfile: SisuProfileId
): number {
  const profile = SISU_PROFILES[sisuProfile] ?? SISU_PROFILES.geral;
  return profile.weights[area] ?? 1;
}

/**
 * Adiciona um assunto ao Foco da Semana respeitando o limite máximo de 4 assuntos ativos
 * e evitando duplicatas.
 */
export function addTopicToWeeklyFocus(
  current: readonly WeeklyFocusItem[],
  candidate: WeeklyFocusItem
): { next: WeeklyFocusItem[]; status: 'added' | 'already-active' | 'limit-reached' } {
  if (current.some((item) => item.topicId === candidate.topicId)) {
    return { next: [...current], status: 'already-active' };
  }
  if (current.length >= MAX_WEEKLY_FOCUS_TOPICS) {
    return { next: [...current], status: 'limit-reached' };
  }
  return {
    next: [...current, candidate],
    status: 'added',
  };
}

export function removeTopicFromWeeklyFocus(
  current: readonly WeeklyFocusItem[],
  topicId: string
): WeeklyFocusItem[] {
  return current.filter((item) => item.topicId !== topicId);
}

/**
 * Sugestões inteligentes de Alta Incidência (80/20) ponderadas pelo Curso Alvo escolhido,
 * excluindo tópicos já ativos no Foco da Semana ou já concluídos.
 */
export function getSuggestedFocusTopics(
  activeFocus: readonly WeeklyFocusItem[],
  completedTopicIds: ReadonlySet<string>,
  sisuProfile: SisuProfileId,
  limit = 6,
  syllabus: readonly SyllabusTopic[] = ENEM_SYLLABUS
): SyllabusTopic[] {
  const activeIds = new Set(activeFocus.map((item) => item.topicId));
  const profile = SISU_PROFILES[sisuProfile] ?? SISU_PROFILES.geral;

  const candidates = syllabus.filter(
    (topic) => !activeIds.has(topic.id) && !completedTopicIds.has(topic.id)
  );
  const pool =
    candidates.length > 0
      ? candidates
      : syllabus.filter((topic) => !activeIds.has(topic.id));

  const scored = [...pool].sort((a, b) => {
    const scoreA =
      (a.highIncidence ? 100 : 0) +
      (profile.weights[a.area] ?? 1) * 18 +
      a.incidenceWeight * 3;
    const scoreB =
      (b.highIncidence ? 100 : 0) +
      (profile.weights[b.area] ?? 1) * 18 +
      b.incidenceWeight * 3;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return a.title.localeCompare(b.title, 'pt-BR');
  });

  // Garante diversidade entre áreas nas primeiras sugestões sem perder a prioridade do curso alvo
  const picked: SyllabusTopic[] = [];
  const usedIds = new Set<string>();
  const areaCount = new Map<ConcreteDiscipline, number>();

  for (const topic of scored) {
    if (picked.length >= limit) break;
    const maxPerArea = getAreaWeightForCourse(topic.area, sisuProfile) >= 3 ? 3 : 2;
    const currentAreaCount = areaCount.get(topic.area) ?? 0;
    if (currentAreaCount >= maxPerArea) continue;
    picked.push(topic);
    usedIds.add(topic.id);
    areaCount.set(topic.area, currentAreaCount + 1);
  }

  for (const topic of scored) {
    if (picked.length >= limit) break;
    if (!usedIds.has(topic.id)) {
      picked.push(topic);
      usedIds.add(topic.id);
    }
  }

  return picked;
}

/**
 * Calcula o próximo intervalo da Curva do Esquecimento:
 * - Desempenho < 60% => 1 dia + Reforço Necessário (Ciclo 1).
 * - Desempenho >= 60%:
 *   * Novo / Sem histórico => 1º Ciclo (2 dias - consolidação inicial)
 *   * 1º Ciclo concluído => 2º Ciclo (7 dias - fixação de médio prazo)
 *   * 2º Ciclo concluído => 3º Ciclo (21 dias - manutenção de longo prazo)
 *   * 3º Ciclo concluído => mantém 21 dias
 */
export function computeNextSpacedRepetitionStep(
  previous: Pick<ReviewRadarEntry, 'cycleStage' | 'reviewCount' | 'needsReinforcement'> | null,
  accuracyPercent: number | null
): {
  cycleStage: ReviewCycleStage;
  intervalDays: number;
  needsReinforcement: boolean;
} {
  if (accuracyPercent !== null && accuracyPercent < REINFORCEMENT_ACCURACY_THRESHOLD) {
    return {
      cycleStage: 1,
      intervalDays: 1,
      needsReinforcement: true,
    };
  }

  if (!previous) {
    return {
      cycleStage: 1,
      intervalDays: 2,
      needsReinforcement: false,
    };
  }

  // Se estava em reforço e agora passou com >= 60%, conclui o 1º ciclo e segue para 7 dias
  if (previous.needsReinforcement) {
    return {
      cycleStage: 2,
      intervalDays: 7,
      needsReinforcement: false,
    };
  }

  if (previous.cycleStage === 1) {
    return {
      cycleStage: 2,
      intervalDays: 7,
      needsReinforcement: false,
    };
  }

  return {
    cycleStage: 3,
    intervalDays: 21,
    needsReinforcement: false,
  };
}

/**
 * Registra que o estudante concluiu um tópico (do Foco da Semana ou Trilha de Domínio)
 * colocando-o automaticamente no 1º Ciclo do Radar de Revisão (2 dias para consolidação inicial).
 */
export function registerTopicStudiedInRadar(
  entries: readonly ReviewRadarEntry[],
  topic: {
    topicId: string;
    title: string;
    searchQuery: string;
    area: ConcreteDiscipline;
    subDisciplineLabel: string;
  },
  nowMs: number = Date.now()
): { next: ReviewRadarEntry[]; updatedEntry: ReviewRadarEntry } {
  const existing = entries.find((entry) => entry.topicId === topic.topicId) ?? null;

  const updatedEntry: ReviewRadarEntry = {
    topicId: topic.topicId,
    title: topic.title,
    searchQuery: topic.searchQuery,
    area: topic.area,
    subDisciplineLabel: topic.subDisciplineLabel,
    lastStudiedAt: nowMs,
    nextReviewAt: addDaysFromStartOfDay(nowMs, 2),
    cycleStage: 1,
    intervalDays: 2,
    lastAccuracy: existing?.lastAccuracy ?? null,
    needsReinforcement: false,
    reviewCount: existing?.reviewCount ?? 0,
  };

  const filtered = entries.filter((entry) => entry.topicId !== topic.topicId);
  return {
    next: [updatedEntry, ...filtered],
    updatedEntry,
  };
}

/**
 * Atualiza o Radar de Revisão após o estudante responder questões de um tópico
 * (seja no Treino Semanal Intercalado, na Revisão de 5 questões ou no Treino por Assunto).
 */
export function recordTopicPerformanceInRadar(
  entries: readonly ReviewRadarEntry[],
  payload: {
    topicId: string;
    title: string;
    searchQuery: string;
    area: ConcreteDiscipline;
    subDisciplineLabel: string;
    correct: number;
    total: number;
  },
  nowMs: number = Date.now()
): { next: ReviewRadarEntry[]; updatedEntry: ReviewRadarEntry; accuracyPercent: number } {
  const safeTotal = Math.max(1, Math.floor(payload.total));
  const safeCorrect = Math.max(0, Math.min(safeTotal, Math.floor(payload.correct)));
  const accuracyPercent = Math.round((safeCorrect / safeTotal) * 100);

  const existing = entries.find((entry) => entry.topicId === payload.topicId) ?? null;
  const step = computeNextSpacedRepetitionStep(existing, accuracyPercent);

  const updatedEntry: ReviewRadarEntry = {
    topicId: payload.topicId,
    title: payload.title,
    searchQuery: payload.searchQuery,
    area: payload.area,
    subDisciplineLabel: payload.subDisciplineLabel,
    lastStudiedAt: nowMs,
    nextReviewAt: addDaysFromStartOfDay(nowMs, step.intervalDays),
    cycleStage: step.cycleStage,
    intervalDays: step.intervalDays,
    lastAccuracy: accuracyPercent,
    needsReinforcement: step.needsReinforcement,
    reviewCount: (existing?.reviewCount ?? 0) + 1,
  };

  const filtered = entries.filter((entry) => entry.topicId !== payload.topicId);
  return {
    next: [updatedEntry, ...filtered],
    updatedEntry,
    accuracyPercent,
  };
}

export interface RadarOverview {
  dueToday: ReviewRadarEntry[];
  upcoming: ReviewRadarEntry[];
  reinforcementCount: number;
  totalTracked: number;
}

/**
 * Classifica o Radar de Revisão em itens prontos para revisar hoje vs. próximos ciclos agendados.
 */
export function getRadarOverview(
  entries: readonly ReviewRadarEntry[],
  nowMs: number = Date.now()
): RadarOverview {
  const todayEnd = endOfLocalDay(nowMs);
  const dueToday: ReviewRadarEntry[] = [];
  const upcoming: ReviewRadarEntry[] = [];

  for (const entry of entries) {
    if (entry.nextReviewAt <= todayEnd) {
      dueToday.push(entry);
    } else {
      upcoming.push(entry);
    }
  }

  dueToday.sort((a, b) => {
    if (a.needsReinforcement !== b.needsReinforcement) {
      return a.needsReinforcement ? -1 : 1;
    }
    if (a.nextReviewAt !== b.nextReviewAt) {
      return a.nextReviewAt - b.nextReviewAt;
    }
    return a.lastStudiedAt - b.lastStudiedAt;
  });

  upcoming.sort((a, b) => a.nextReviewAt - b.nextReviewAt);

  return {
    dueToday,
    upcoming,
    reinforcementCount: dueToday.filter((e) => e.needsReinforcement).length,
    totalTracked: entries.length,
  };
}

export function formatDaysSinceStudied(lastStudiedAt: number, nowMs: number = Date.now()): string {
  const days = Math.max(0, diffCalendarDays(lastStudiedAt, nowMs));
  if (days === 0) return 'Estudado hoje';
  if (days === 1) return 'Estudado há 1 dia';
  return `Estudado há ${days} dias`;
}

export function formatDaysUntilReview(nextReviewAt: number, nowMs: number = Date.now()): string {
  const days = diffCalendarDays(nowMs, nextReviewAt);
  if (days <= 0) return 'Pronto hoje';
  if (days === 1) return 'Amanhã';
  return `Em ${days} dias`;
}

export function getRadarCycleLabel(entry: Pick<ReviewRadarEntry, 'cycleStage' | 'intervalDays' | 'needsReinforcement'>): string {
  if (entry.needsReinforcement) {
    return 'Reforço de 1 dia';
  }
  if (entry.cycleStage === 1) {
    return entry.intervalDays <= 1 ? 'Revisão de 1 dia' : 'Revisão de 2 dias';
  }
  if (entry.cycleStage === 2) {
    return 'Revisão de 7 dias';
  }
  return 'Revisão de 21 dias';
}

/**
 * Busca itens oficiais no enem-index.json para um tópico específico usando aliases do Edital
 * + busca semântica exata/parcial.
 */
export function matchIndexItemsForFocusTopic(
  topic: {
    topicId: string;
    title: string;
    searchQuery: string;
    area: ConcreteDiscipline;
  },
  indexItems: readonly SemanticIndexItem[],
  syllabus: readonly SyllabusTopic[] = ENEM_SYLLABUS
): SemanticIndexItem[] {
  const syllabusEntry = syllabus.find((t) => t.id === topic.topicId);
  const queries = new Set<string>([topic.searchQuery, topic.title]);
  if (syllabusEntry) {
    for (const alias of syllabusEntry.indexAliases) {
      queries.add(alias);
    }
  }

  const byKey = new Map<string, { item: SemanticIndexItem; priority: number }>();

  const primaryMatches = querySemanticIndex(indexItems, topic.searchQuery);
  for (const item of primaryMatches) {
    const key = `${item.year}-${item.index}`;
    const areaBonus = item.area === topic.area ? 20 : 0;
    byKey.set(key, { item, priority: 100 + areaBonus });
  }

  for (const q of queries) {
    if (q === topic.searchQuery) continue;
    const matches = querySemanticIndex(indexItems, q);
    for (const item of matches) {
      const key = `${item.year}-${item.index}`;
      const areaBonus = item.area === topic.area ? 20 : 0;
      const candidatePriority = 75 + areaBonus;
      const existing = byKey.get(key);
      if (!existing || candidatePriority > existing.priority) {
        byKey.set(key, { item, priority: candidatePriority });
      }
    }
  }

  // Fallback seguro por normalização de aliases na mesma área caso a consulta principal traga poucos itens
  if (byKey.size < 5 && syllabusEntry) {
    const normAliases = syllabusEntry.indexAliases.map((a) => normalizeText(a)).filter(Boolean);
    for (const item of indexItems) {
      if (item.area !== topic.area) continue;
      const key = `${item.year}-${item.index}`;
      if (byKey.has(key)) continue;
      const normAssuntos = item.assuntos.map((a) => normalizeText(a));
      const hits = normAliases.some((alias) =>
        normAssuntos.some((a) => a.includes(alias) || alias.includes(a))
      );
      if (hits) {
        byKey.set(key, { item, priority: 60 });
      }
    }
  }

  // Último fallback dentro da própria área para garantir bateria completa mesmo em temas muito específicos
  if (byKey.size < 5) {
    for (const item of indexItems) {
      if (item.area !== topic.area) continue;
      const key = `${item.year}-${item.index}`;
      if (!byKey.has(key)) {
        byKey.set(key, { item, priority: 10 });
      }
      if (byKey.size >= 16) break;
    }
  }

  return Array.from(byKey.values())
    .sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      if (b.item.year !== a.item.year) return b.item.year - a.item.year;
      return a.item.index - b.item.index;
    })
    .map((entry) => entry.item);
}

/**
 * Monta uma bateria personalizada de 12 a 15 questões oficiais do ENEM
 * misturando de forma verdadeiramente intercalada (interleaving) os assuntos do Foco da Semana.
 */
export function buildInterleavedQuestionQueue(
  focusTopics: ReadonlyArray<{
    topicId: string;
    title: string;
    searchQuery: string;
    area: ConcreteDiscipline;
    subDisciplineLabel: string;
  }>,
  indexItems: readonly SemanticIndexItem[],
  options?: {
    targetCount?: number;
    seedOffset?: number;
    syllabus?: readonly SyllabusTopic[];
  }
): LivingQuestionSlot[] {
  if (focusTopics.length === 0 || indexItems.length === 0) return [];

  const desiredCount = Math.max(
    1,
    options?.targetCount ??
      (focusTopics.length >= 3 ? INTERLEAVED_MAX_QUESTIONS : INTERLEAVED_MIN_QUESTIONS)
  );
  const seedOffset = Math.max(0, Math.floor(options?.seedOffset ?? 0));
  const syllabus = options?.syllabus ?? ENEM_SYLLABUS;

  const pools = focusTopics.map((topic) => {
    const matched = matchIndexItemsForFocusTopic(topic, indexItems, syllabus);
    const shifted =
      matched.length > 1 && seedOffset > 0
        ? [
            ...matched.slice(seedOffset % matched.length),
            ...matched.slice(0, seedOffset % matched.length),
          ]
        : matched;
    return {
      topic,
      items: shifted,
      cursor: 0,
    };
  });

  const usedQuestionKeys = new Set<string>();
  const result: LivingQuestionSlot[] = [];

  // Intercalação round-robin garantida: alterna entre os assuntos a cada questão
  let madeProgress = true;
  while (result.length < desiredCount && madeProgress) {
    madeProgress = false;
    for (const pool of pools) {
      if (result.length >= desiredCount) break;
      while (pool.cursor < pool.items.length) {
        const candidate = pool.items[pool.cursor];
        pool.cursor += 1;
        const qKey = `${candidate.year}-${candidate.index}`;
        if (usedQuestionKeys.has(qKey)) continue;

        usedQuestionKeys.add(qKey);
        result.push({
          year: candidate.year,
          index: candidate.index,
          area: candidate.area,
          nivel_tri: candidate.nivel_tri,
          habilidade_inep: candidate.habilidade_inep,
          assuntos: candidate.assuntos,
          sourceTopicId: pool.topic.topicId,
          sourceTopicTitle: pool.topic.title,
          sourceArea: pool.topic.area,
          sourceSubDisciplineLabel: pool.topic.subDisciplineLabel,
          sourceSearchQuery: pool.topic.searchQuery,
        });
        madeProgress = true;
        break;
      }
    }
  }

  return result;
}

/**
 * Monta uma micro-sessão rápida de 5 questões oficiais para um assunto do Radar de Revisão.
 */
export function buildMicroReviewQueue(
  topic: {
    topicId: string;
    title: string;
    searchQuery: string;
    area: ConcreteDiscipline;
    subDisciplineLabel: string;
  },
  indexItems: readonly SemanticIndexItem[],
  count = REVIEW_MICRO_SESSION_COUNT,
  seedOffset = 0
): LivingQuestionSlot[] {
  return buildInterleavedQuestionQueue([topic], indexItems, {
    targetCount: count,
    seedOffset,
  });
}

/**
 * Agrupa o resultado de uma bateria (Treino Intercalado ou Revisão) por assunto,
 * aplicando as regras da Curva do Esquecimento para exibir o resumo final ao estudante.
 */
export function summarizeSessionByTopic(
  answeredItems: ReadonlyArray<{
    sourceTopicId: string;
    sourceTopicTitle: string;
    sourceArea: ConcreteDiscipline;
    isCorrect: boolean;
  }>,
  existingRadar: readonly ReviewRadarEntry[]
): SessionTopicBreakdown[] {
  const grouped = new Map<
    string,
    { topicId: string; title: string; area: ConcreteDiscipline; total: number; correct: number }
  >();

  for (const item of answeredItems) {
    const existing = grouped.get(item.sourceTopicId);
    if (!existing) {
      grouped.set(item.sourceTopicId, {
        topicId: item.sourceTopicId,
        title: item.sourceTopicTitle,
        area: item.sourceArea,
        total: 1,
        correct: item.isCorrect ? 1 : 0,
      });
    } else {
      existing.total += 1;
      if (item.isCorrect) existing.correct += 1;
    }
  }

  const radarById = new Map(existingRadar.map((r) => [r.topicId, r]));

  return Array.from(grouped.values()).map((bucket) => {
    const accuracyPercent = Math.round((bucket.correct / Math.max(1, bucket.total)) * 100);
    const prev = radarById.get(bucket.topicId) ?? null;
    const nextStep = computeNextSpacedRepetitionStep(prev, accuracyPercent);

    return {
      topicId: bucket.topicId,
      title: bucket.title,
      area: bucket.area,
      total: bucket.total,
      correct: bucket.correct,
      accuracyPercent,
      needsReinforcement: nextStep.needsReinforcement,
      nextIntervalDays: nextStep.intervalDays,
    };
  });
}

/**
 * Tenta associar uma string livre de assunto (ex: pesquisada em Treino por Assunto)
 * a um tópico estruturado do Edital para sincronizar o Radar de Revisão.
 */
export function resolveTopicDescriptorForRadar(
  rawTopic: string,
  area: ConcreteDiscipline,
  syllabus: readonly SyllabusTopic[] = ENEM_SYLLABUS
): {
  topicId: string;
  title: string;
  searchQuery: string;
  area: ConcreteDiscipline;
  subDisciplineLabel: string;
} {
  const norm = normalizeText(rawTopic);
  const directMatch = syllabus.find(
    (t) =>
      normalizeText(t.title) === norm ||
      normalizeText(t.searchQuery) === norm ||
      t.indexAliases.some((alias) => normalizeText(alias) === norm)
  );
  if (directMatch) {
    return {
      topicId: directMatch.id,
      title: directMatch.title,
      searchQuery: directMatch.searchQuery,
      area: directMatch.area,
      subDisciplineLabel: directMatch.subDisciplineLabel,
    };
  }

  const slug = norm.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 80) || 'tema_enem';
  return {
    topicId: `custom_${slug}`,
    title: rawTopic.trim() || 'Assunto ENEM',
    searchQuery: rawTopic.trim() || 'Assunto ENEM',
    area,
    subDisciplineLabel: 'Estudo Direcionado',
  };
}
