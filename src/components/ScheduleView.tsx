import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  Coffee,
  Flame,
  Play,
  SlidersHorizontal,
  Target,
} from 'lucide-react';
import { AREA_SHORT_LABELS } from '../utils/masteryEngine';
import {
  SISU_PROFILES,
  calculateEnemCountdown,
  formatDurationMinutes,
  generateWeeklySchedule,
} from '../utils/scheduleEngine';
import { ScheduleSettingsDrawer } from './ScheduleSettingsDrawer';
import type {
  ConcreteDiscipline,
  ScheduleConfig,
  StudyMissionTask,
  WeekdayIndex,
} from '../types/enem';

interface ScheduleViewProps {
  config: ScheduleConfig;
  onChangeConfig: (updater: (prev: ScheduleConfig) => ScheduleConfig) => void;
  completedTopicIds: ReadonlySet<string>;
  syllabusOverallPercent: number;
  syllabusHighIncidencePercent: number;
  savedErrorsCount: number;
  onLearnTopic: (topic: string, area: ConcreteDiscipline) => void;
  onPracticeTopic: (topic: string) => void;
  onOpenNotebook: () => void;
  onOpenSyllabus: () => void;
  onDrawerOpenChange?: (isOpen: boolean) => void;
}

const MISSION_TYPE_META: Record<
  StudyMissionTask['type'],
  { label: string; icon: typeof BookOpen; accentClass: string }
> = {
  theory: {
    label: 'Teoria',
    icon: BookOpen,
    accentClass: 'text-indigo-600 dark:text-indigo-400',
  },
  practice: {
    label: 'Questões',
    icon: Target,
    accentClass: 'text-emerald-600 dark:text-emerald-400',
  },
  review: {
    label: 'Revisão',
    icon: BookMarked,
    accentClass: 'text-amber-600 dark:text-amber-400',
  },
};

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function ScheduleView({
  config,
  onChangeConfig,
  completedTopicIds,
  syllabusOverallPercent,
  syllabusHighIncidencePercent,
  savedErrorsCount,
  onLearnTopic,
  onPracticeTopic,
  onOpenNotebook,
  onOpenSyllabus,
  onDrawerOpenChange,
}: ScheduleViewProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [routeRecalculatedNotice, setRouteRecalculatedNotice] = useState(false);
  const [showFullWeek, setShowFullWeek] = useState(false);

  const todayWeekday = useMemo(() => new Date().getDay() as WeekdayIndex, []);
  const [selectedDayIndex, setSelectedDayIndex] = useState<WeekdayIndex | null>(null);

  useEffect(() => {
    onDrawerOpenChange?.(isSettingsOpen);
  }, [isSettingsOpen, onDrawerOpenChange]);

  useEffect(() => {
    if (!routeRecalculatedNotice) return;
    const timer = window.setTimeout(() => setRouteRecalculatedNotice(false), 3200);
    return () => window.clearTimeout(timer);
  }, [routeRecalculatedNotice]);

  const activeProfile = SISU_PROFILES[config.sisuProfile] ?? SISU_PROFILES.geral;

  const countdown = useMemo(
    () => calculateEnemCountdown(config.examDateIso),
    [config.examDateIso]
  );

  const schedule = useMemo(
    () => generateWeeklySchedule(config, completedTopicIds, savedErrorsCount),
    [config, completedTopicIds, savedErrorsCount]
  );

  const todayTotalMinutes = useMemo(
    () => schedule.todayMissions.reduce((acc, t) => acc + t.durationMinutes, 0),
    [schedule.todayMissions]
  );

  const selectedDayPlan = useMemo(
    () =>
      selectedDayIndex === null || selectedDayIndex === todayWeekday
        ? null
        : (schedule.days.find((d) => d.dayIndex === selectedDayIndex) ?? null),
    [schedule.days, selectedDayIndex, todayWeekday]
  );

  const handleRecalculateRoute = () => {
    onChangeConfig((prev) => ({
      ...prev,
      rotationOffset: prev.rotationOffset + 1,
    }));
    setRouteRecalculatedNotice(true);
  };

  const handleOpenMission = (task: StudyMissionTask) => {
    if (task.targetView === 'learn') {
      onLearnTopic(task.topic, task.area);
    } else if (task.targetView === 'topic') {
      onPracticeTopic(task.topic);
    } else {
      onOpenNotebook();
    }
  };

  const firstMission = schedule.todayMissions[0] ?? null;

  return (
    <div className="animate-stage-enter mx-auto max-w-3xl space-y-10 pb-6">
      {/* Calm Personal Header + Quiet Countdown Line */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#78716C] dark:text-[#8E96A8]">
            {getTimeGreeting()}
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B] sm:text-[2rem] sm:leading-tight dark:text-[#F4F5F7]">
            Seu foco de hoje
          </h1>
          <div
            data-testid="enem-countdown-card"
            className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#57534E] dark:text-[#98A1B3]"
          >
            <span className="tabular-nums">
              ENEM em{' '}
              <strong
                data-testid="enem-countdown-weeks"
                className="font-mono font-semibold text-[#18181B] dark:text-[#F4F5F7]"
              >
                {countdown.weeksRemaining}
              </strong>{' '}
              semanas (
              <strong
                data-testid="enem-countdown-days"
                className="font-mono font-semibold text-indigo-600 dark:text-indigo-400"
              >
                {countdown.daysRemaining}
              </strong>{' '}
              dias)
            </span>
            <span aria-hidden="true" className="text-[#D6D3CB] dark:text-[#343C4B]">
              ·
            </span>
            <span>{activeProfile.label}</span>
            <span aria-hidden="true" className="text-[#D6D3CB] dark:text-[#343C4B]">
              ·
            </span>
            <span data-testid="weekly-hours-total" className="font-mono tabular-nums">
              {schedule.weeklyHoursTotal}h / semana
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
          {routeRecalculatedNotice && (
            <span
              role="status"
              data-testid="recalculate-route-notice"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rota atualizada</span>
            </span>
          )}
          <button
            type="button"
            data-testid="open-schedule-settings-btn"
            onClick={() => setIsSettingsOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E7E5DF] bg-white px-3.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D6D3CB] hover:bg-[#F4F2ED] dark:border-[#242936] dark:bg-[#14171F] dark:text-[#E5E8EF] dark:hover:border-[#343C4B] dark:hover:bg-[#1B1F29] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#78716C] dark:text-[#8E96A8]" aria-hidden="true" />
            <span>Ajustar rotina</span>
          </button>
        </div>
      </header>

      {/* ONE Dominant Focal Anchor: Sua Missão de Hoje */}
      <section
        aria-label="Sua Missão de Hoje"
        data-testid="today-missions-card"
        className="rounded-2xl border border-[#E7E5DF] bg-white p-6 sm:p-7 dark:border-[#1E222B] dark:bg-[#13161C]"
      >
        <div className="flex flex-col gap-4 border-b border-[#EFECE6] pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
              {schedule.todayIsStudyDay
                ? 'Missão de hoje'
                : `Próxima sessão · ${schedule.nextStudyDayLabel ?? 'Semana'}`}
            </h2>
            <p className="mt-1 text-xs text-[#78716C] dark:text-[#8E96A8] tabular-nums">
              {schedule.todayIsStudyDay
                ? `${schedule.todayMissions.length} etapas planejadas · ${formatDurationMinutes(todayTotalMinutes)} no total`
                : `Hoje é descanso ativo · ${formatDurationMinutes(todayTotalMinutes)} previstos na próxima sessão`}
            </p>
          </div>

          {firstMission && (
            <button
              type="button"
              data-testid="start-today-mission-cta"
              onClick={() => handleOpenMission(firstMission)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
            >
              <Play className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>Começar agora</span>
            </button>
          )}
        </div>

        {/* Hairline-divided Mission Rows (Zero Cards-within-Cards) */}
        <div className="divide-y divide-[#EFECE6] dark:divide-[#1E222B]">
          {schedule.todayMissions.map((task, idx) => {
            const typeMeta = MISSION_TYPE_META[task.type];
            const TypeIcon = typeMeta.icon;
            return (
              <button
                key={task.id}
                type="button"
                data-testid={`today-mission-${idx}`}
                onClick={() => handleOpenMission(task)}
                className="group flex w-full items-center justify-between gap-4 py-4 first:pt-5 last:pb-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 rounded-lg"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <span className="mt-0.5 font-mono text-xs font-medium text-[#A8A29E] tabular-nums shrink-0 dark:text-[#5A6273]">
                    0{idx + 1}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[15px] font-semibold text-[#18181B] group-hover:text-indigo-700 transition-colors dark:text-[#F4F5F7] dark:group-hover:text-indigo-300 leading-snug">
                      {task.title}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
                      <span className={`inline-flex items-center gap-1 font-medium ${typeMeta.accentClass}`}>
                        <TypeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{typeMeta.label}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{task.subDisciplineLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{AREA_SHORT_LABELS[task.area]}</span>
                      {task.highIncidence && (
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
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8] whitespace-nowrap">
                    {formatDurationMinutes(task.durationMinutes)}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-[#A8A29E] transition-transform duration-150 group-hover:translate-x-1 group-hover:text-indigo-600 dark:text-[#5A6273] dark:group-hover:text-indigo-400"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Calm Interactive Weekly Rhythm Strip */}
      <section aria-label="Ritmo da semana" data-testid="weekly-schedule-grid" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
            Semana planejada
          </h2>
          <button
            type="button"
            onClick={() => setShowFullWeek((prev) => !prev)}
            className="text-xs font-medium text-[#78716C] transition-colors hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7] whitespace-nowrap"
          >
            {showFullWeek ? 'Visualização compacta' : 'Ver semana completa'}
          </button>
        </div>

        {!showFullWeek ? (
          <div className="space-y-3">
            {/* Clean 7-Day Rhythm Strip */}
            <div
              role="group"
              aria-label="Dias da semana"
              className="grid grid-cols-7 gap-1.5 rounded-xl bg-[#EFECE6]/80 p-1 dark:bg-[#14171F]"
            >
              {schedule.days.map((day) => {
                const isSelected = selectedDayIndex === day.dayIndex;
                const isTodayDefault = day.isToday && selectedDayIndex === null;
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    aria-pressed={isSelected || isTodayDefault}
                    data-testid={`schedule-day-${day.dayIndex}`}
                    onClick={() => {
                      if (day.isToday) {
                        setSelectedDayIndex(null);
                      } else {
                        setSelectedDayIndex((prev) => (prev === day.dayIndex ? null : day.dayIndex));
                      }
                    }}
                    className={`flex flex-col items-center justify-center rounded-lg py-2 px-1 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                      isSelected
                        ? 'bg-white text-[#18181B] shadow-2xs dark:bg-[#1E232E] dark:text-[#F4F5F7]'
                        : isTodayDefault
                          ? 'bg-white/90 text-[#18181B] ring-1 ring-indigo-500/30 dark:bg-[#1A1F2A] dark:text-[#F4F5F7] dark:ring-indigo-400/35'
                          : day.isStudyDay
                            ? 'text-[#57534E] hover:text-[#18181B] dark:text-[#98A1B3] dark:hover:text-[#F4F5F7]'
                            : 'text-[#A8A29E] hover:text-[#78716C] dark:text-[#5A6273] dark:hover:text-[#8E96A8]'
                    }`}
                  >
                    <span className="text-xs font-semibold">{day.shortLabel}</span>
                    <span
                      className={`mt-0.5 font-mono text-[10px] tabular-nums ${
                        day.isToday
                          ? 'font-semibold text-indigo-600 dark:text-indigo-400'
                          : 'text-[#8C867C] dark:text-[#6E7789]'
                      }`}
                    >
                      {day.isToday ? 'Hoje' : day.isStudyDay ? formatDurationMinutes(day.totalMinutes) : 'Livre'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Quiet Preview (only shown when inspecting a day other than today) */}
            {selectedDayPlan && (
              <div
                data-testid="selected-day-preview"
                className="animate-stage-enter rounded-xl border border-[#E7E5DF] bg-white px-5 py-3.5 dark:border-[#1E222B] dark:bg-[#13161C]"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                    {selectedDayPlan.dayLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDayIndex(null)}
                    className="text-[11px] font-medium text-[#78716C] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]"
                  >
                    Fechar prévia
                  </button>
                </div>

                {!selectedDayPlan.isStudyDay ? (
                  <div className="flex items-center gap-2.5 py-1.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
                    <Coffee className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {selectedDayPlan.dayLabel} está reservado para descanso ativo e consolidação da
                      memória.
                    </span>
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFECE6] dark:divide-[#1E222B]">
                    {selectedDayPlan.tasks.map((task) => {
                      const typeMeta = MISSION_TYPE_META[task.type];
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => handleOpenMission(task)}
                          className="group flex w-full items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1 text-left transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-sm font-medium text-[#18181B] group-hover:text-indigo-700 dark:text-[#E5E8EF] dark:group-hover:text-indigo-300 truncate block">
                              {task.title}
                            </span>
                            <span className="text-[11px] text-[#78716C] dark:text-[#8E96A8]">
                              {typeMeta.label} · {task.subDisciplineLabel}
                            </span>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8] shrink-0">
                            {formatDurationMinutes(task.durationMinutes)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#E7E5DF] rounded-2xl border border-[#E7E5DF] bg-white px-5 dark:divide-[#1E222B] dark:border-[#1E222B] dark:bg-[#13161C]">
            {schedule.days.map((day) => (
              <div
                key={day.dayIndex}
                data-testid={`schedule-day-${day.dayIndex}`}
                className="py-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      {day.dayLabel}
                    </span>
                    {day.isToday && (
                      <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        · Hoje
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8]">
                    {day.isStudyDay ? formatDurationMinutes(day.totalMinutes) : 'Descanso'}
                  </span>
                </div>

                {day.isStudyDay ? (
                  <div className="mt-2 space-y-1.5">
                    {day.tasks.map((task) => {
                      const typeMeta = MISSION_TYPE_META[task.type];
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => handleOpenMission(task)}
                          className="group flex w-full items-center justify-between gap-3 rounded-lg py-1 text-left text-xs text-[#57534E] hover:text-indigo-700 dark:text-[#A0A8B8] dark:hover:text-indigo-300"
                        >
                          <span className="truncate">
                            <span className="font-medium text-[#18181B] dark:text-[#E5E8EF]">
                              {typeMeta.label}:
                            </span>{' '}
                            {task.topic}
                          </span>
                          <span className="font-mono tabular-nums text-[#8C867C] dark:text-[#6E7789] shrink-0">
                            {formatDurationMinutes(task.durationMinutes)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-[#8C867C] dark:text-[#6E7789]">
                    Descanso ativo para consolidação da memória.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quiet Unboxed Progress Pulse (3 Hairline Columns) */}
      <section
        aria-label="Resumo da jornada"
        className="grid grid-cols-1 gap-6 border-t border-[#E7E5DF] pt-7 sm:grid-cols-3 dark:border-[#1E222B]"
      >
        <button
          type="button"
          onClick={onOpenSyllabus}
          className="group text-left space-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 rounded"
        >
          <div className="text-xs text-[#78716C] dark:text-[#8E96A8]">Edital dominado</div>
          <div className="font-mono text-xl font-semibold text-[#18181B] tabular-nums dark:text-[#F4F5F7]">
            {syllabusOverallPercent}%
          </div>
          <div className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 group-hover:text-indigo-700 dark:text-indigo-400">
            <span>Ver mapa completo</span>
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </div>
        </button>

        <div className="space-y-1">
          <div className="text-xs text-[#78716C] dark:text-[#8E96A8]">Prioridade 80/20</div>
          <div className="font-mono text-xl font-semibold text-[#18181B] tabular-nums dark:text-[#F4F5F7]">
            {syllabusHighIncidencePercent}%
          </div>
          <div className="text-xs text-[#78716C] dark:text-[#8E96A8] tabular-nums">
            {schedule.estimatedWeeksToFinishHighIncidence === 0
              ? 'Base 80/20 concluída'
              : `~${schedule.estimatedWeeksToFinishHighIncidence} sem no ritmo atual`}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenNotebook}
          className="group text-left space-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 rounded"
        >
          <div className="text-xs text-[#78716C] dark:text-[#8E96A8]">Caderno de erros</div>
          <div className="font-mono text-xl font-semibold text-[#18181B] tabular-nums dark:text-[#F4F5F7]">
            {savedErrorsCount}
          </div>
          <div className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] group-hover:text-[#18181B] dark:text-[#98A1B3] dark:group-hover:text-[#F4F5F7]">
            <span>{savedErrorsCount > 0 ? 'Revisar questões' : 'Nenhum erro pendente'}</span>
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </div>
        </button>
      </section>

      {/* Slide-Over Settings Drawer (Zero Exposed Config Wall) */}
      <ScheduleSettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={config}
        onChangeConfig={onChangeConfig}
        onRecalculateRoute={handleRecalculateRoute}
        routeRecalculatedNotice={routeRecalculatedNotice}
        formattedTargetDate={countdown.formattedDate}
      />
    </div>
  );
}
