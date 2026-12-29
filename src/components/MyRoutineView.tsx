import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  GraduationCap,
  Play,
  RotateCcw,
} from 'lucide-react';
import { AREA_SHORT_LABELS } from '../utils/masteryEngine';
import { calculateSyllabusProgress } from '../utils/syllabusEngine';
import {
  INTERLEAVED_MAX_QUESTIONS,
  INTERLEAVED_MIN_QUESTIONS,
  REVIEW_MICRO_SESSION_COUNT,
  formatDaysSinceStudied,
  formatDaysUntilReview,
  getRadarCycleLabel,
  getRadarOverview,
} from '../utils/learningCycleEngine';
import { TargetCourseModal } from './TargetCourseModal';
import type {
  ConcreteDiscipline,
  GeneratedEnemRoutine,
  ReviewRadarEntry,
  RoutineWeekPlan,
  SyllabusTopic,
  TargetCourseConfig,
} from '../types/enem';

interface MyRoutineViewProps {
  routine: GeneratedEnemRoutine;
  currentWeekIndex: number;
  targetCourse: TargetCourseConfig;
  reviewRadar: ReviewRadarEntry[];
  completedTopicIds: ReadonlySet<string>;
  savedErrorsCount: number;
  studyNotesCount?: number;
  onSelectWeekIndex: (weekIndex: number) => void;
  onSaveTargetCourse: (next: TargetCourseConfig) => void;
  onToggleTopicStudied: (topic: SyllabusTopic) => void;
  onLearnTopic: (topic: string, area: ConcreteDiscipline) => void;
  onStartWeeklyTraining: (week: RoutineWeekPlan) => void;
  onStartMicroReview: (entry: ReviewRadarEntry) => void;
  onOpenSyllabus: () => void;
  onOpenNotebook: () => void;
  onOpenNotes?: () => void;
}

function formatUpcomingPrefix(nextReviewAt: number): string {
  const label = formatDaysUntilReview(nextReviewAt);
  if (label === 'Amanhã') return 'amanhã';
  if (label === 'Pronto hoje') return 'hoje';
  return label.toLowerCase();
}

export function MyRoutineView({
  routine,
  currentWeekIndex,
  targetCourse,
  reviewRadar,
  completedTopicIds,
  savedErrorsCount,
  studyNotesCount = 0,
  onSelectWeekIndex,
  onSaveTargetCourse,
  onToggleTopicStudied,
  onLearnTopic,
  onStartWeeklyTraining,
  onStartMicroReview,
  onOpenSyllabus,
  onOpenNotebook,
  onOpenNotes,
}: MyRoutineViewProps) {
  const [isPriorityModalOpen, setIsPriorityModalOpen] = useState(false);
  const [isRoadmapOpen, setIsRoadmapOpen] = useState(false);

  const safeWeekIndex = Math.max(0, Math.min(currentWeekIndex, Math.max(0, routine.totalWeeks - 1)));
  const activeWeek = routine.weeks[safeWeekIndex] ?? routine.weeks[0];

  const progress = useMemo(
    () => calculateSyllabusProgress(completedTopicIds),
    [completedTopicIds]
  );

  const radarOverview = useMemo(() => getRadarOverview(reviewRadar), [reviewRadar]);

  const weeklyTrainingCount = activeWeek
    ? activeWeek.topics.length >= 4
      ? INTERLEAVED_MAX_QUESTIONS
      : INTERLEAVED_MIN_QUESTIONS
    : INTERLEAVED_MIN_QUESTIONS;

  const canGoPrev = safeWeekIndex > 0;
  const canGoNext = safeWeekIndex < routine.totalWeeks - 1;

  return (
    <div className="animate-stage-enter mx-auto max-w-4xl space-y-8 pb-8">
      {/* Calm Routine Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 min-w-0">
          {activeWeek && (
            <p
              data-testid="routine-week-meta"
              className="text-xs font-medium text-[#78716C] dark:text-[#8E96A8] tabular-nums"
            >
              Semana {activeWeek.weekNumber} de {routine.totalWeeks} · {activeWeek.dateRangeLabel} ·{' '}
              {activeWeek.phaseLabel}
            </p>
          )}
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B] sm:text-[2rem] sm:leading-tight dark:text-[#F4F5F7]">
            Minha Rotina
          </h1>
          <p
            data-testid="routine-countdown-line"
            className="text-sm text-[#57534E] dark:text-[#98A1B3] tabular-nums"
          >
            ENEM em {routine.weeksUntilEnem}{' '}
            {routine.weeksUntilEnem === 1 ? 'semana' : 'semanas'} ({routine.daysUntilEnem} dias) ·{' '}
            <span className="font-medium text-[#18181B] dark:text-[#E5E8EF]">
              {routine.prioritySummary}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="open-target-course-btn"
            onClick={() => setIsPriorityModalOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#E7E5DF] bg-white px-3.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D6D3CB] hover:bg-[#F4F2ED] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:border-[#242936] dark:bg-[#13161C] dark:text-[#E5E8EF] dark:hover:border-[#343C4B] dark:hover:bg-[#1A1E28]"
          >
            <GraduationCap className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
            <span>Prioridade</span>
          </button>

          <button
            type="button"
            data-testid="toggle-roadmap-btn"
            aria-expanded={isRoadmapOpen}
            onClick={() => setIsRoadmapOpen((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
              isRoadmapOpen
                ? 'border-indigo-400/70 bg-indigo-50 text-indigo-800 dark:border-indigo-400/50 dark:bg-indigo-500/15 dark:text-indigo-200'
                : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#242936] dark:bg-[#13161C] dark:text-[#98A1B3] dark:hover:border-[#343C4B] dark:hover:text-[#F4F5F7]'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isRoadmapOpen ? 'Fechar semanas' : 'Todas as semanas'}</span>
          </button>
        </div>
      </header>

      {/* Collapsible Full-Routine Week Map (Zero clutter by default) */}
      {isRoadmapOpen && (
        <section
          aria-label="Mapa das semanas até o ENEM"
          data-testid="routine-roadmap-panel"
          className="rounded-2xl border border-[#E7E5DF] bg-white p-5 dark:border-[#1E222B] dark:bg-[#13161C]"
        >
          <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
              Roteiro completo até o ENEM ({routine.totalWeeks} semanas)
            </h2>
            <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">
              {routine.topicsPerWeek} assuntos por semana · Base 80/20 primeiro
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 md:grid-cols-7">
            {routine.weeks.map((week) => {
              const isCurrent = week.weekIndex === safeWeekIndex;
              return (
                <button
                  key={week.weekIndex}
                  type="button"
                  data-testid={`roadmap-week-${week.weekNumber}`}
                  onClick={() => {
                    onSelectWeekIndex(week.weekIndex);
                    setIsRoadmapOpen(false);
                  }}
                  className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                    isCurrent
                      ? 'border-indigo-500 bg-indigo-50/80 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200'
                      : week.isCompleted
                      ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900 hover:border-emerald-300 dark:border-emerald-500/25 dark:bg-emerald-500/8 dark:text-emerald-200'
                      : 'border-[#E7E5DF] bg-[#F8F7F4]/70 text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#0D0F13]/50 dark:text-[#98A1B3] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      Sem {week.weekNumber}
                    </span>
                    {week.isCompleted && (
                      <Check
                        className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span className="mt-0.5 text-[10px] text-[#78716C] dark:text-[#8E96A8] tabular-nums">
                    {week.completedCount}/{week.totalCount}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* BLOCK 1: Conteúdos desta Semana */}
      {activeWeek && (
        <section
          aria-label="Conteúdos desta semana"
          data-testid="routine-week-section"
          className="rounded-2xl border border-[#E7E5DF] bg-white p-6 dark:border-[#1E222B] dark:bg-[#13161C]"
        >
          <div className="flex flex-col gap-3 border-b border-[#EFECE6] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
            <div className="min-w-0 space-y-0.5">
              <h2 className="font-display text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
                Conteúdos desta Semana
              </h2>
              <p className="text-xs text-[#78716C] dark:text-[#8E96A8]">
                Estude no seu ritmo, sem horários fixos. Assuntos concluídos entram nos avisos de
                revisão.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                data-testid="routine-week-progress"
                className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8]"
              >
                {activeWeek.completedCount}/{activeWeek.totalCount} estudados
              </span>

              <div className="inline-flex items-center rounded-lg border border-[#E7E5DF] dark:border-[#242936]">
                <button
                  type="button"
                  data-testid="prev-week-btn"
                  disabled={!canGoPrev}
                  onClick={() => canGoPrev && onSelectWeekIndex(safeWeekIndex - 1)}
                  aria-label="Semana anterior"
                  className="inline-flex h-7 w-7 items-center justify-center text-[#57534E] transition-colors hover:bg-[#F4F2ED] hover:text-[#18181B] disabled:opacity-35 dark:text-[#98A1B3] dark:hover:bg-[#1B202A] dark:hover:text-[#F4F5F7]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="next-week-btn"
                  disabled={!canGoNext}
                  onClick={() => canGoNext && onSelectWeekIndex(safeWeekIndex + 1)}
                  aria-label="Próxima semana"
                  className="inline-flex h-7 w-7 items-center justify-center border-l border-[#E7E5DF] text-[#57534E] transition-colors hover:bg-[#F4F2ED] hover:text-[#18181B] disabled:opacity-35 dark:border-[#242936] dark:text-[#98A1B3] dark:hover:bg-[#1B202A] dark:hover:text-[#F4F5F7]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#EFECE6] dark:divide-[#1E222B]">
            {activeWeek.topics.map((topic) => {
              const isStudied = completedTopicIds.has(topic.id);
              const isPriorityArea = routine.priorityAreas.includes(topic.area);

              return (
                <div
                  key={topic.id}
                  data-testid={`routine-topic-${topic.id}`}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isStudied}
                        aria-label={`Marcar "${topic.title}" como estudado`}
                        onClick={() => onToggleTopicStudied(topic)}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                          isStudied
                            ? 'animate-check-pop border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-[#0D0F13]'
                            : 'border-[#D6D3CB] bg-[#F8F7F4] text-transparent hover:border-indigo-500 dark:border-[#343C4B] dark:bg-[#0D0F13] dark:hover:border-indigo-400'
                        }`}
                      >
                        <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                      </button>
                      <span
                        className={`text-[15px] font-semibold leading-snug ${
                          isStudied
                            ? 'text-[#8C867C] line-through decoration-[#B9B4A9] dark:text-[#6E7789] dark:decoration-[#485063]'
                            : 'text-[#18181B] dark:text-[#F4F5F7]'
                        }`}
                      >
                        {topic.title}
                      </span>
                    </div>

                    <div className="pl-7.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
                      <span>{topic.subDisciplineLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          isPriorityArea
                            ? 'font-medium text-indigo-600 dark:text-indigo-400'
                            : undefined
                        }
                      >
                        {AREA_SHORT_LABELS[topic.area]}
                      </span>
                      {topic.highIncidence && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                            <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Alta incidência</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pl-7.5 sm:pl-0 shrink-0">
                    <button
                      type="button"
                      data-testid={`routine-learn-${topic.id}`}
                      onClick={() => onLearnTopic(topic.searchQuery, topic.area)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-[#F8F7F4] px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-indigo-400/60 hover:bg-indigo-50 hover:text-indigo-700 dark:border-[#252B36] dark:bg-[#171B22] dark:text-[#E5E8EF] dark:hover:border-indigo-400/50 dark:hover:bg-indigo-500/12 dark:hover:text-indigo-300 whitespace-nowrap"
                    >
                      <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Aprender Teoria</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`routine-study-${topic.id}`}
                      aria-pressed={isStudied}
                      onClick={() => onToggleTopicStudied(topic)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isStudied
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/80 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-300 dark:hover:bg-emerald-500/20'
                          : 'border-indigo-200 bg-white text-indigo-700 hover:border-indigo-400 hover:bg-indigo-50/70 dark:border-indigo-500/35 dark:bg-[#13161C] dark:text-indigo-300 dark:hover:bg-indigo-500/12'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{isStudied ? 'Estudado' : 'Marcar como Estudado'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Smooth Week Advancement Footer */}
          {canGoNext && (
            <div className="mt-2 flex flex-col gap-3 border-t border-[#EFECE6] pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
              {activeWeek.isCompleted ? (
                <>
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Todos os conteúdos da Semana {activeWeek.weekNumber} concluídos. Próxima semana
                    liberada.
                  </span>
                  <button
                    type="button"
                    data-testid="advance-week-btn"
                    onClick={() => onSelectWeekIndex(safeWeekIndex + 1)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap dark:bg-emerald-500 dark:text-[#0D0F13] dark:hover:bg-emerald-400"
                  >
                    <span>Avançar para Semana {activeWeek.weekNumber + 1}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <>
                  <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">
                    Quer adiantar o ritmo? Você pode seguir para a próxima semana quando quiser.
                  </span>
                  <button
                    type="button"
                    data-testid="advance-week-btn"
                    onClick={() => onSelectWeekIndex(safeWeekIndex + 1)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 whitespace-nowrap"
                  >
                    <span>Ir para Semana {activeWeek.weekNumber + 1}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* BLOCK 2: Treino da Semana (Intercalado) */}
      {activeWeek && (
        <section
          aria-label="Treino da semana"
          data-testid="weekly-training-card"
          className="rounded-2xl border border-[#E7E5DF] bg-white p-6 dark:border-[#1E222B] dark:bg-[#13161C]"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5 min-w-0">
              <h2 className="font-display text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
                Treino da Semana
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
                Gere uma bateria de {weeklyTrainingCount} questões oficiais do ENEM misturando os{' '}
                {activeWeek.totalCount} assuntos desta semana para fixação, sem revelar o tema antes
                de responder.
              </p>
            </div>

            <button
              type="button"
              data-testid="start-weekly-training-btn"
              onClick={() => onStartWeeklyTraining(activeWeek)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Treinar assuntos da semana ({weeklyTrainingCount} questões)</span>
            </button>
          </div>
        </section>
      )}

      {/* BLOCK 3: Avisos de Revisão (Curva do Esquecimento) */}
      <section
        aria-label="Avisos de revisão"
        data-testid="review-alerts-section"
        className="rounded-2xl border border-[#E7E5DF] bg-white p-6 dark:border-[#1E222B] dark:bg-[#13161C]"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFECE6] pb-4 dark:border-[#1E222B]">
          <div className="space-y-0.5">
            <h2 className="font-display text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
              Avisos de Revisão
            </h2>
            <p className="text-xs text-[#78716C] dark:text-[#8E96A8]">
              Revisões automáticas pela curva do esquecimento (2, 7 e 21 dias) para você não
              esquecer o que estudou.
            </p>
          </div>

          {radarOverview.dueToday.length > 0 && (
            <span
              data-testid="radar-due-count"
              className="font-mono text-xs font-semibold tabular-nums text-indigo-600 dark:text-indigo-400"
            >
              {radarOverview.dueToday.length}{' '}
              {radarOverview.dueToday.length === 1 ? 'para revisar hoje' : 'para revisar hoje'}
            </span>
          )}
        </div>

        {radarOverview.totalTracked === 0 ? (
          <div className="py-6 text-sm text-[#78716C] dark:text-[#8E96A8]">
            Nenhum aviso de revisão ainda. Marque um assunto acima como estudado ou faça o Treino da
            Semana para ativar suas revisões de 2, 7 e 21 dias automaticamente.
          </div>
        ) : (
          <div className="space-y-5 pt-2">
            {/* Due Today */}
            {radarOverview.dueToday.length > 0 && (
              <div className="divide-y divide-[#EFECE6] dark:divide-[#1E222B]">
                {radarOverview.dueToday.map((entry) => (
                  <div
                    key={entry.topicId}
                    data-testid={`radar-due-${entry.topicId}`}
                    className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-[14.5px] font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                          Revisar hoje: {entry.title}
                        </span>
                        {entry.needsReinforcement && (
                          <span
                            data-testid={`radar-reinforcement-${entry.topicId}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400"
                          >
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Reforço Necessário</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
                        <span>{formatDaysSinceStudied(entry.lastStudiedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getRadarCycleLabel(entry)}</span>
                        {entry.lastAccuracy !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Último acerto: {entry.lastAccuracy}%
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`radar-review-btn-${entry.topicId}`}
                      onClick={() => onStartMicroReview(entry)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Revisar agora ({REVIEW_MICRO_SESSION_COUNT} questões)</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Upcoming Scheduled Reviews */}
            {radarOverview.upcoming.length > 0 && (
              <div className={radarOverview.dueToday.length > 0 ? 'pt-1' : ''}>
                {radarOverview.dueToday.length > 0 && (
                  <p className="mb-1 text-xs font-medium text-[#78716C] dark:text-[#8E96A8]">
                    Próximas revisões programadas
                  </p>
                )}

                <div className="divide-y divide-[#F4F2ED] dark:divide-[#1A1E26]">
                  {radarOverview.upcoming.slice(0, 6).map((entry) => (
                    <div
                      key={entry.topicId}
                      data-testid={`radar-upcoming-${entry.topicId}`}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-sm text-[#18181B] dark:text-[#E5E8EF]">
                          <Clock
                            className="h-3.5 w-3.5 shrink-0 text-[#8C867C] dark:text-[#6E7789]"
                            aria-hidden="true"
                          />
                          <span className="font-medium">
                            Revisão {formatUpcomingPrefix(entry.nextReviewAt)}: {entry.title}
                          </span>
                        </div>
                        <div className="pl-5.5 flex flex-wrap items-center gap-x-2 text-xs text-[#78716C] dark:text-[#8E96A8]">
                          <span>{entry.subDisciplineLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getRadarCycleLabel(entry)}</span>
                          {entry.lastAccuracy !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{entry.lastAccuracy}%</span>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`radar-review-btn-${entry.topicId}`}
                        onClick={() => onStartMicroReview(entry)}
                        className="self-start sm:self-auto rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] dark:text-[#98A1B3] dark:hover:bg-[#1D222C] dark:hover:text-[#F4F5F7] whitespace-nowrap shrink-0"
                      >
                        Adiantar ({REVIEW_MICRO_SESSION_COUNT}q)
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Quiet Unboxed Progress Pulse */}
      <footer
        aria-label="Resumo geral de evolução"
        className="grid grid-cols-2 gap-4 border-t border-[#E7E5DF] pt-6 sm:grid-cols-4 dark:border-[#1E222B]"
      >
        <button
          type="button"
          onClick={onOpenSyllabus}
          className="group text-left space-y-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">Edital dominado</span>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-lg font-bold tabular-nums text-[#18181B] group-hover:text-indigo-700 transition-colors dark:text-[#F4F5F7] dark:group-hover:text-indigo-300">
              {progress.overall.percent}%
            </span>
            <span className="font-mono text-xs tabular-nums text-[#8C867C] dark:text-[#6E7789]">
              {progress.overall.completed}/{progress.overall.total}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenSyllabus}
          className="group text-left space-y-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">Base 80/20</span>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-lg font-bold tabular-nums text-[#18181B] group-hover:text-indigo-700 transition-colors dark:text-[#F4F5F7] dark:group-hover:text-indigo-300">
              {progress.highIncidence.percent}%
            </span>
            <span className="font-mono text-xs tabular-nums text-[#8C867C] dark:text-[#6E7789]">
              {progress.highIncidence.completed}/{progress.highIncidence.total}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenNotebook}
          className="group text-left space-y-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">Caderno de erros</span>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-lg font-bold tabular-nums text-[#18181B] group-hover:text-indigo-700 transition-colors dark:text-[#F4F5F7] dark:group-hover:text-indigo-300">
              {savedErrorsCount}
            </span>
            <span className="text-xs text-[#8C867C] dark:text-[#6E7789]">
              {savedErrorsCount === 1 ? 'questão' : 'questões'}
            </span>
          </div>
        </button>

        <button
          type="button"
          data-testid="routine-open-notes-btn"
          onClick={onOpenNotes ?? onOpenNotebook}
          className="group text-left space-y-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">Anotações</span>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-lg font-bold tabular-nums text-[#18181B] group-hover:text-indigo-700 transition-colors dark:text-[#F4F5F7] dark:group-hover:text-indigo-300">
              {studyNotesCount}
            </span>
            <span className="text-xs text-[#8C867C] dark:text-[#6E7789]">
              {studyNotesCount === 1 ? 'card salvo' : 'cards salvos'}
            </span>
          </div>
        </button>
      </footer>

      <TargetCourseModal
        isOpen={isPriorityModalOpen}
        config={targetCourse}
        onSave={onSaveTargetCourse}
        onClose={() => setIsPriorityModalOpen(false)}
      />
    </div>
  );
}
