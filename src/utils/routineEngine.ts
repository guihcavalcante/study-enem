import type {
  ConcreteDiscipline,
  GeneratedEnemRoutine,
  RoutineWeekPlan,
  SyllabusTopic,
  TargetCourseConfig,
} from '../types/enem';
import { ENEM_SYLLABUS } from './syllabusEngine';
import { AREA_SHORT_LABELS, KNOWLEDGE_AREAS_ORDER } from './masteryEngine';
import { SISU_PROFILES, calculateEnemCountdown } from './scheduleEngine';

const SHORT_MONTHS_PT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

export function getEffectiveRoutineWeights(
  config: Pick<TargetCourseConfig, 'sisuProfile' | 'manualPriorityArea'>
): Record<ConcreteDiscipline, number> {
  if (config.manualPriorityArea) {
    return {
      matematica: config.manualPriorityArea === 'matematica' ? 6 : 2,
      'ciencias-natureza': config.manualPriorityArea === 'ciencias-natureza' ? 6 : 2,
      'ciencias-humanas': config.manualPriorityArea === 'ciencias-humanas' ? 6 : 2,
      linguagens: config.manualPriorityArea === 'linguagens' ? 6 : 2,
    };
  }
  const profile = SISU_PROFILES[config.sisuProfile] ?? SISU_PROFILES.geral;
  return { ...profile.weights };
}

export function getPriorityAreasForRoutine(
  config: Pick<TargetCourseConfig, 'sisuProfile' | 'manualPriorityArea'>
): ConcreteDiscipline[] {
  if (config.manualPriorityArea) {
    return [config.manualPriorityArea];
  }
  if (config.sisuProfile === 'geral') {
    return [];
  }
  const weights = getEffectiveRoutineWeights(config);
  return KNOWLEDGE_AREAS_ORDER.filter((area) => weights[area] >= 3);
}

export function getRoutinePrioritySummary(
  config: Pick<TargetCourseConfig, 'sisuProfile' | 'manualPriorityArea'>
): string {
  if (config.manualPriorityArea) {
    return `Foco manual: ${AREA_SHORT_LABELS[config.manualPriorityArea]}`;
  }
  const profile = SISU_PROFILES[config.sisuProfile] ?? SISU_PROFILES.geral;
  return profile.label;
}

/**
 * Intercala tópicos de um conjunto usando Smooth Weighted Round-Robin:
 * áreas com peso maior aparecem com mais frequência e já na Semana 1,
 * evitando repetições monótonas da mesma matéria em sequência.
 */
export function orderTopicsByWeightedInterleaving(
  topics: readonly SyllabusTopic[],
  weights: Record<ConcreteDiscipline, number>
): SyllabusTopic[] {
  const buckets = new Map<ConcreteDiscipline, SyllabusTopic[]>();
  for (const area of KNOWLEDGE_AREAS_ORDER) {
    const areaTopics = topics
      .filter((t) => t.area === area)
      .sort((a, b) => {
        if (b.incidenceWeight !== a.incidenceWeight) {
          return b.incidenceWeight - a.incidenceWeight;
        }
        return a.title.localeCompare(b.title, 'pt-BR');
      });
    buckets.set(area, areaTopics);
  }

  const cursors = new Map<ConcreteDiscipline, number>(
    KNOWLEDGE_AREAS_ORDER.map((area) => [area, 0])
  );
  const currentWeights = new Map<ConcreteDiscipline, number>(
    KNOWLEDGE_AREAS_ORDER.map((area) => [area, 0])
  );

  const ordered: SyllabusTopic[] = [];
  const totalCount = topics.length;

  while (ordered.length < totalCount) {
    const availableAreas = KNOWLEDGE_AREAS_ORDER.filter((area) => {
      const list = buckets.get(area) ?? [];
      return (cursors.get(area) ?? 0) < list.length;
    });

    if (availableAreas.length === 0) break;

    let totalEffectiveWeight = 0;
    let bestArea: ConcreteDiscipline = availableAreas[0];
    let bestWeight = -Infinity;

    for (const area of availableAreas) {
      const w = Math.max(1, weights[area] ?? 1);
      totalEffectiveWeight += w;
      const updated = (currentWeights.get(area) ?? 0) + w;
      currentWeights.set(area, updated);

      if (updated > bestWeight) {
        bestWeight = updated;
        bestArea = area;
      }
    }

    currentWeights.set(bestArea, (currentWeights.get(bestArea) ?? 0) - totalEffectiveWeight);
    const list = buckets.get(bestArea) ?? [];
    const cursor = cursors.get(bestArea) ?? 0;
    ordered.push(list[cursor]);
    cursors.set(bestArea, cursor + 1);
  }

  return ordered;
}

function formatWeekDateRange(startDate: Date, weekOffset: number): string {
  const start = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate() + weekOffset * 7
  );
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);

  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = SHORT_MONTHS_PT[start.getMonth()];
  const endMonth = SHORT_MONTHS_PT[end.getMonth()];

  if (startMonth === endMonth) {
    return `${startDay}–${endDay} ${startMonth}`;
  }
  return `${startDay} ${startMonth} – ${endDay} ${endMonth}`;
}

/**
 * Gera automaticamente toda a rotina tranquila de estudos até o ENEM (sem perguntar horas/dia):
 * - Distribui os tópicos do Edital em lotes leves de 3 ou 4 assuntos por semana.
 * - Prioriza 100% dos assuntos de Alta Incidência (80/20) primeiro.
 * - Aplica pesos do Curso Alvo ou Prioridade Manual por área.
 */
export function generateEnemRoutine(
  config: TargetCourseConfig,
  completedTopicIds: ReadonlySet<string>,
  now: Date = new Date(),
  syllabus: readonly SyllabusTopic[] = ENEM_SYLLABUS
): GeneratedEnemRoutine {
  const countdown = calculateEnemCountdown(config.examDateIso, now);
  const weeksUntilEnem = Math.max(1, countdown.weeksRemaining);
  const weights = getEffectiveRoutineWeights(config);

  const highIncidenceTopics = syllabus.filter((t) => t.highIncidence);
  const complementaryTopics = syllabus.filter((t) => !t.highIncidence);

  const orderedHigh = orderTopicsByWeightedInterleaving(highIncidenceTopics, weights);
  const orderedComplementary = orderTopicsByWeightedInterleaving(complementaryTopics, weights);
  const fullOrdered = [...orderedHigh, ...orderedComplementary];

  // Ritmo tranquilo: 3 assuntos/semana quando há >= 21 semanas; 4 assuntos/semana se a prova estiver mais próxima
  const topicsPerWeek = weeksUntilEnem >= 21 ? 3 : 4;

  const weeks: RoutineWeekPlan[] = [];
  for (let i = 0; i < fullOrdered.length; i += topicsPerWeek) {
    const chunk = fullOrdered.slice(i, i + topicsPerWeek);
    if (chunk.length === 0) continue;

    // Evita última semana órfã de apenas 1 tópico juntando-o à penúltima se ela tiver 3 tópicos
    if (chunk.length === 1 && weeks.length > 0 && weeks[weeks.length - 1].topics.length <= 3) {
      const prev = weeks[weeks.length - 1];
      const mergedTopics = [...prev.topics, chunk[0]];
      const mergedCompleted = mergedTopics.filter((t) => completedTopicIds.has(t.id)).length;
      prev.topics = mergedTopics;
      prev.totalCount = mergedTopics.length;
      prev.completedCount = mergedCompleted;
      prev.isCompleted = mergedCompleted === mergedTopics.length;
      continue;
    }

    const weekIndex = weeks.length;
    const highCount = chunk.filter((t) => t.highIncidence).length;
    const phase = highCount >= Math.ceil(chunk.length / 2) ? 'essencial' : 'aprofundamento';
    const completedCount = chunk.filter((t) => completedTopicIds.has(t.id)).length;

    weeks.push({
      weekNumber: weekIndex + 1,
      weekIndex,
      phase,
      phaseLabel: phase === 'essencial' ? 'Base 80/20' : 'Aprofundamento',
      dateRangeLabel: formatWeekDateRange(now, weekIndex),
      topics: chunk,
      completedCount,
      totalCount: chunk.length,
      isCompleted: completedCount === chunk.length,
    });
  }

  return {
    weeks,
    totalWeeks: weeks.length,
    weeksUntilEnem,
    daysUntilEnem: countdown.daysRemaining,
    topicsPerWeek,
    prioritySummary: getRoutinePrioritySummary(config),
    priorityAreas: getPriorityAreasForRoutine(config),
  };
}
