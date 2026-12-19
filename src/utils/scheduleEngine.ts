import type {
  ConcreteDiscipline,
  GeneratedWeeklySchedule,
  ScheduleConfig,
  SisuProfile,
  SisuProfileId,
  StudyMissionTask,
  SyllabusTopic,
  WeekdayIndex,
  WeeklyDayPlan,
} from '../types/enem';
import { ENEM_SYLLABUS } from './syllabusEngine';

export const WEEKDAYS_META: ReadonlyArray<{
  index: WeekdayIndex;
  label: string;
  shortLabel: string;
}> = [
  { index: 1, label: 'Segunda-feira', shortLabel: 'Seg' },
  { index: 2, label: 'Terça-feira', shortLabel: 'Ter' },
  { index: 3, label: 'Quarta-feira', shortLabel: 'Qua' },
  { index: 4, label: 'Quinta-feira', shortLabel: 'Qui' },
  { index: 5, label: 'Sexta-feira', shortLabel: 'Sex' },
  { index: 6, label: 'Sábado', shortLabel: 'Sáb' },
  { index: 0, label: 'Domingo', shortLabel: 'Dom' },
];

export const DAILY_HOURS_OPTIONS: ReadonlyArray<{ value: number; label: string; hint: string }> = [
  { value: 1, label: '1h / dia', hint: 'Ritmo essencial' },
  { value: 1.5, label: '1h30 / dia', hint: 'Leve e constante' },
  { value: 2, label: '2h / dia', hint: 'Equilibrado' },
  { value: 2.5, label: '2h30 / dia', hint: 'Consistente' },
  { value: 3, label: '3h / dia', hint: 'Foco intensivo' },
  { value: 4, label: '4h / dia', hint: 'Alta carga' },
];

export const SISU_PROFILES: Record<SisuProfileId, SisuProfile> = {
  medicina: {
    id: 'medicina',
    label: 'Medicina & Saúde',
    shortLabel: 'Medicina',
    description: 'Prioridade máxima em Ciências da Natureza e consistência em Matemática e Linguagens.',
    weights: {
      'ciencias-natureza': 4,
      matematica: 2,
      linguagens: 2,
      'ciencias-humanas': 1,
    },
  },
  engenharias: {
    id: 'engenharias',
    label: 'Engenharias & Tecnologia',
    shortLabel: 'Engenharias',
    description: 'Foco forte em Matemática e Ciências da Natureza para alavancar notas de corte de exatas.',
    weights: {
      matematica: 4,
      'ciencias-natureza': 3,
      linguagens: 1,
      'ciencias-humanas': 1,
    },
  },
  direito: {
    id: 'direito',
    label: 'Direito & Humanas',
    shortLabel: 'Direito',
    description: 'Ênfase em Ciências Humanas e Linguagens sem abrir mão da base estratégica de Matemática.',
    weights: {
      'ciencias-humanas': 4,
      linguagens: 3,
      matematica: 1,
      'ciencias-natureza': 1,
    },
  },
  negocios: {
    id: 'negocios',
    label: 'Negócios & Econômicas',
    shortLabel: 'Negócios',
    description: 'Equilíbrio competitivo entre Matemática, Ciências Humanas e interpretação em Linguagens.',
    weights: {
      matematica: 3,
      'ciencias-humanas': 3,
      linguagens: 2,
      'ciencias-natureza': 1,
    },
  },
  geral: {
    id: 'geral',
    label: 'Pesos Iguais / Geral',
    shortLabel: 'Geral',
    description: 'Distribuição harmônica nas 4 grandes áreas do ENEM seguindo o princípio 80/20.',
    weights: {
      matematica: 2,
      'ciencias-natureza': 2,
      'ciencias-humanas': 2,
      linguagens: 2,
    },
  },
};

export const SISU_PROFILES_LIST: readonly SisuProfile[] = [
  SISU_PROFILES.medicina,
  SISU_PROFILES.engenharias,
  SISU_PROFILES.direito,
  SISU_PROFILES.negocios,
  SISU_PROFILES.geral,
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Calcula a data ISO (`YYYY-MM-DD`) do primeiro domingo de novembro de um ano específico.
 */
export function getFirstSundayOfNovemberIso(year: number): string {
  const nov1 = new Date(year, 10, 1); // Month 10 = November
  const dayOfWeek = nov1.getDay(); // 0 = Sunday
  const offset = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
  const firstSundayDay = 1 + offset;
  return `${year}-11-${pad2(firstSundayDay)}`;
}

/**
 * Retorna a data padrão da próxima prova do ENEM (primeiro domingo de novembro do ano corrente,
 * ou do ano seguinte se a data deste ano já tiver passado).
 */
export function getDefaultEnemExamDateIso(now: Date = new Date()): string {
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const thisYearIso = getFirstSundayOfNovemberIso(now.getFullYear());
  const [y, m, d] = thisYearIso.split('-').map(Number);
  const thisYearTime = new Date(y, m - 1, d).getTime();

  if (thisYearTime >= todayMid) {
    return thisYearIso;
  }
  return getFirstSundayOfNovemberIso(now.getFullYear() + 1);
}

export function createDefaultScheduleConfig(now: Date = new Date()): ScheduleConfig {
  return {
    sisuProfile: 'geral',
    availableDays: [1, 2, 3, 4, 5, 6],
    dailyHours: 2,
    examDateIso: getDefaultEnemExamDateIso(now),
    rotationOffset: 0,
  };
}

export interface EnemCountdown {
  targetIso: string;
  formattedDate: string;
  daysRemaining: number;
  weeksRemaining: number;
  remainingDaysAfterWeeks: number;
  isPast: boolean;
}

const PT_MONTHS = [
  'jan.',
  'fev.',
  'mar.',
  'abr.',
  'mai.',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'out.',
  'nov.',
  'dez.',
];

/**
 * Calcula semanas e dias restantes até a data configurada do ENEM (100% determinístico).
 */
export function calculateEnemCountdown(
  examDateIso: string,
  now: Date = new Date()
): EnemCountdown {
  const fallbackIso = getDefaultEnemExamDateIso(now);
  const cleanIso = /^\d{4}-\d{2}-\d{2}$/.test(examDateIso) ? examDateIso : fallbackIso;
  const [y, m, d] = cleanIso.split('-').map(Number);
  const targetDate = new Date(y, m - 1, d);

  if (Number.isNaN(targetDate.getTime())) {
    return calculateEnemCountdown(fallbackIso, now);
  }

  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate()
  ).getTime();
  const diffDays = Math.round((startTarget - startToday) / 86_400_000);
  const isPast = diffDays < 0;
  const safeDays = Math.max(0, diffDays);
  const weeksRemaining = Math.floor(safeDays / 7);
  const remainingDaysAfterWeeks = safeDays % 7;

  const formattedDate = `${pad2(targetDate.getDate())} de ${
    PT_MONTHS[targetDate.getMonth()] ?? 'nov.'
  } de ${targetDate.getFullYear()}`;

  return {
    targetIso: cleanIso,
    formattedDate,
    daysRemaining: safeDays,
    weeksRemaining,
    remainingDaysAfterWeeks,
    isPast,
  };
}

/**
 * Gera uma sequência balanceada de áreas proporcional aos pesos do perfil SISU (smooth weighted round-robin).
 */
export function buildWeightedAreaSequence(
  weights: Record<ConcreteDiscipline, number>,
  slotsNeeded: number,
  rotationOffset = 0
): ConcreteDiscipline[] {
  const areas: ConcreteDiscipline[] = [
    'matematica',
    'ciencias-natureza',
    'ciencias-humanas',
    'linguagens',
  ];

  const totalWeight = areas.reduce((acc, area) => acc + Math.max(1, weights[area] || 1), 0);
  const currentWeights: Record<ConcreteDiscipline, number> = {
    matematica: 0,
    'ciencias-natureza': 0,
    'ciencias-humanas': 0,
    linguagens: 0,
  };

  const rawSequence: ConcreteDiscipline[] = [];
  const generationLength = Math.max(slotsNeeded + (rotationOffset % 7), slotsNeeded);

  for (let i = 0; i < generationLength; i += 1) {
    let bestArea: ConcreteDiscipline = areas[0];
    let bestScore = -Infinity;

    for (const area of areas) {
      const w = Math.max(1, weights[area] || 1);
      currentWeights[area] += w;
      if (currentWeights[area] > bestScore) {
        bestScore = currentWeights[area];
        bestArea = area;
      }
    }

    currentWeights[bestArea] -= totalWeight;
    rawSequence.push(bestArea);
  }

  const start = Math.max(0, rotationOffset % Math.max(1, areas.length));
  return rawSequence.slice(start, start + slotsNeeded);
}

/**
 * Formata minutos em texto legível (ex: 45 -> "45 min", 90 -> "1h30").
 */
export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(15, Math.round(minutes));
  if (safe < 60) return `${safe} min`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h${pad2(m)}`;
}

/**
 * Gera deterministicamente a grade semanal equilibrada + card "Sua Missão de Hoje"
 * com base nos pesos do curso SISU, disponibilidade real e tópicos ainda não concluídos no Edital.
 */
export function generateWeeklySchedule(
  config: ScheduleConfig,
  completedTopicIds: ReadonlySet<string>,
  savedErrorsCount: number,
  syllabus: readonly SyllabusTopic[] = ENEM_SYLLABUS,
  now: Date = new Date()
): GeneratedWeeklySchedule {
  const profile = SISU_PROFILES[config.sisuProfile] ?? SISU_PROFILES.geral;
  const activeDaySet = new Set<WeekdayIndex>(
    config.availableDays.length > 0 ? config.availableDays : [1, 2, 3, 4, 5]
  );
  const dailyMinutes = Math.max(45, Math.round((config.dailyHours || 2) * 60));
  const todayWeekday = now.getDay() as WeekdayIndex;

  // Filtra tópicos pendentes; se o aluno já dominou 100% do edital, entra em modo revisão de alta incidência
  const pendingAll = syllabus.filter((topic) => !completedTopicIds.has(topic.id));
  const highIncidencePendingCount = pendingAll.filter((t) => t.highIncidence).length;
  const sourcePool = pendingAll.length > 0 ? pendingAll : [...syllabus];

  // Agrupa e ordena por Alta Incidência (80/20) + peso de incidência dentro de cada área
  const poolsByArea: Record<ConcreteDiscipline, SyllabusTopic[]> = {
    matematica: [],
    'ciencias-natureza': [],
    'ciencias-humanas': [],
    linguagens: [],
  };

  for (const topic of sourcePool) {
    poolsByArea[topic.area].push(topic);
  }

  const areaCursors: Record<ConcreteDiscipline, number> = {
    matematica: 0,
    'ciencias-natureza': 0,
    'ciencias-humanas': 0,
    linguagens: 0,
  };

  const areasOrder: ConcreteDiscipline[] = [
    'matematica',
    'ciencias-natureza',
    'ciencias-humanas',
    'linguagens',
  ];

  for (const area of areasOrder) {
    poolsByArea[area].sort((a, b) => {
      if (a.highIncidence !== b.highIncidence) return a.highIncidence ? -1 : 1;
      return b.incidenceWeight - a.incidenceWeight;
    });
    const list = poolsByArea[area];
    if (list.length > 1 && config.rotationOffset > 0) {
      const shift = config.rotationOffset % list.length;
      poolsByArea[area] = [...list.slice(shift), ...list.slice(0, shift)];
    }
  }

  const pickNextTopic = (preferredArea: ConcreteDiscipline): SyllabusTopic => {
    const candidateAreas: ConcreteDiscipline[] = [
      preferredArea,
      ...areasOrder.filter((a) => a !== preferredArea),
    ];
    for (const area of candidateAreas) {
      const list = poolsByArea[area];
      if (list.length > 0) {
        const idx = areaCursors[area] % list.length;
        areaCursors[area] += 1;
        return list[idx];
      }
    }
    return syllabus[0];
  };

  const studyDayCount = WEEKDAYS_META.filter((d) => activeDaySet.has(d.index)).length;
  const areaSlots = buildWeightedAreaSequence(
    profile.weights,
    Math.max(1, studyDayCount * 2),
    config.rotationOffset
  );

  let slotCursor = 0;
  let studyDayNumber = 0;

  const days: WeeklyDayPlan[] = WEEKDAYS_META.map((dayMeta) => {
    const isStudyDay = activeDaySet.has(dayMeta.index);
    const isToday = dayMeta.index === todayWeekday;

    if (!isStudyDay) {
      return {
        dayIndex: dayMeta.index,
        dayLabel: dayMeta.label,
        shortLabel: dayMeta.shortLabel,
        isStudyDay: false,
        isToday,
        totalMinutes: 0,
        tasks: [],
      };
    }

    studyDayNumber += 1;
    const primaryArea = areaSlots[slotCursor % areaSlots.length] ?? 'matematica';
    slotCursor += 1;
    const primaryTopic = pickNextTopic(primaryArea);

    const tasks: StudyMissionTask[] = [];
    const includeThirdTask = dailyMinutes >= 120;
    const isReviewDay =
      (savedErrorsCount > 0 && studyDayNumber % 2 === 0) ||
      (studyDayNumber === studyDayCount && savedErrorsCount > 0);

    if (!includeThirdTask) {
      // Rotina leve (1h a 1h30): 2 blocos objetivos — Teoria + Prática guiada do mesmo tema
      const theoryMinutes = Math.round((dailyMinutes * 0.5) / 5) * 5;
      const practiceMinutes = Math.max(20, dailyMinutes - theoryMinutes);

      tasks.push({
        id: `d${dayMeta.index}-theory-${primaryTopic.id}`,
        type: 'theory',
        title: `Estudar teoria: ${primaryTopic.title}`,
        topic: primaryTopic.searchQuery,
        topicId: primaryTopic.id,
        area: primaryTopic.area,
        subDisciplineLabel: primaryTopic.subDisciplineLabel,
        durationMinutes: theoryMinutes,
        highIncidence: primaryTopic.highIncidence,
        targetView: 'learn',
      });

      tasks.push({
        id: `d${dayMeta.index}-practice-${primaryTopic.id}`,
        type: 'practice',
        title: `Resolver questões oficiais: ${primaryTopic.title}`,
        topic: primaryTopic.searchQuery,
        topicId: primaryTopic.id,
        area: primaryTopic.area,
        subDisciplineLabel: primaryTopic.subDisciplineLabel,
        durationMinutes: practiceMinutes,
        highIncidence: primaryTopic.highIncidence,
        targetView: 'topic',
      });
    } else {
      // Rotina consistente (2h+): 3 blocos leves intercalando Teoria + Questões + Revisão/Segundo Tema
      const theoryMinutes = Math.round((dailyMinutes * 0.4) / 5) * 5;
      const practiceMinutes = Math.round((dailyMinutes * 0.35) / 5) * 5;
      const thirdMinutes = Math.max(20, dailyMinutes - theoryMinutes - practiceMinutes);

      tasks.push({
        id: `d${dayMeta.index}-theory-${primaryTopic.id}`,
        type: 'theory',
        title: `Trilha de Domínio: ${primaryTopic.title}`,
        topic: primaryTopic.searchQuery,
        topicId: primaryTopic.id,
        area: primaryTopic.area,
        subDisciplineLabel: primaryTopic.subDisciplineLabel,
        durationMinutes: theoryMinutes,
        highIncidence: primaryTopic.highIncidence,
        targetView: 'learn',
      });

      tasks.push({
        id: `d${dayMeta.index}-practice-${primaryTopic.id}`,
        type: 'practice',
        title: `Questões oficiais: ${primaryTopic.title}`,
        topic: primaryTopic.searchQuery,
        topicId: primaryTopic.id,
        area: primaryTopic.area,
        subDisciplineLabel: primaryTopic.subDisciplineLabel,
        durationMinutes: practiceMinutes,
        highIncidence: primaryTopic.highIncidence,
        targetView: 'topic',
      });

      if (isReviewDay) {
        tasks.push({
          id: `d${dayMeta.index}-review-errors`,
          type: 'review',
          title: `Revisar Caderno de Erros (${savedErrorsCount} ${
            savedErrorsCount === 1 ? 'questão salva' : 'questões salvas'
          })`,
          topic: 'Caderno de Erros',
          area: primaryTopic.area,
          subDisciplineLabel: 'Revisão Espaçada',
          durationMinutes: thirdMinutes,
          highIncidence: false,
          targetView: 'notebook',
        });
      } else {
        const secondaryArea = areaSlots[slotCursor % areaSlots.length] ?? 'linguagens';
        slotCursor += 1;
        const secondaryTopic = pickNextTopic(secondaryArea);
        tasks.push({
          id: `d${dayMeta.index}-consolidation-${secondaryTopic.id}`,
          type: 'practice',
          title: `Prática intercalada: ${secondaryTopic.title}`,
          topic: secondaryTopic.searchQuery,
          topicId: secondaryTopic.id,
          area: secondaryTopic.area,
          subDisciplineLabel: secondaryTopic.subDisciplineLabel,
          durationMinutes: thirdMinutes,
          highIncidence: secondaryTopic.highIncidence,
          targetView: 'topic',
        });
      }
    }

    return {
      dayIndex: dayMeta.index,
      dayLabel: dayMeta.label,
      shortLabel: dayMeta.shortLabel,
      isStudyDay: true,
      isToday,
      totalMinutes: tasks.reduce((sum, t) => sum + t.durationMinutes, 0),
      tasks,
    };
  });

  // Define "Sua Missão de Hoje" (ou a próxima sessão programada caso hoje seja descanso)
  const todayPlan = days.find((d) => d.isToday);
  let todayMissions: StudyMissionTask[] = [];
  let nextStudyDayLabel: string | null = null;

  if (todayPlan && todayPlan.isStudyDay && todayPlan.tasks.length > 0) {
    todayMissions = todayPlan.tasks;
  } else {
    // Procura o próximo dia de estudo na ordem cronológica da semana a partir de hoje
    for (let step = 1; step <= 7; step += 1) {
      const candidateDayIndex = ((todayWeekday + step) % 7) as WeekdayIndex;
      const found = days.find((d) => d.dayIndex === candidateDayIndex && d.isStudyDay);
      if (found && found.tasks.length > 0) {
        todayMissions = found.tasks;
        nextStudyDayLabel = found.dayLabel;
        break;
      }
    }
  }

  const weeklyHoursTotal = Number(((studyDayCount * dailyMinutes) / 60).toFixed(1));
  const topicsCoveredPerWeek = Math.max(1, studyDayCount);
  const estimatedWeeksToFinishHighIncidence =
    highIncidencePendingCount === 0
      ? 0
      : Math.ceil(highIncidencePendingCount / topicsCoveredPerWeek);

  return {
    days,
    todayMissions,
    todayIsStudyDay: Boolean(todayPlan?.isStudyDay),
    nextStudyDayLabel,
    weeklyHoursTotal,
    pendingTopicsCount: pendingAll.length,
    highIncidencePendingCount,
    estimatedWeeksToFinishHighIncidence,
  };
}
