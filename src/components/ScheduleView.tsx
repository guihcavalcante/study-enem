import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  CalendarClock,
  Check,
  Clock,
  Coffee,
  Compass,
  Flame,
  RefreshCw,
  SlidersHorizontal,
  Target,
} from 'lucide-react';
import { AREA_SHORT_LABELS } from '../utils/masteryEngine';
import {
  DAILY_HOURS_OPTIONS,
  SISU_PROFILES,
  SISU_PROFILES_LIST,
  WEEKDAYS_META,
  calculateEnemCountdown,
  formatDurationMinutes,
  generateWeeklySchedule,
  getDefaultEnemExamDateIso,
} from '../utils/scheduleEngine';
import type {
  ConcreteDiscipline,
  ScheduleConfig,
  SisuProfileId,
  StudyMissionTask,
  WeekdayIndex,
} from '../types/enem';

interface ScheduleViewProps {
  config: ScheduleConfig;
  onChangeConfig: (updater: (prev: ScheduleConfig) => ScheduleConfig) => void;
  completedTopicIds: ReadonlySet<string>;
  savedErrorsCount: number;
  onLearnTopic: (topic: string, area: ConcreteDiscipline) => void;
  onPracticeTopic: (topic: string) => void;
  onOpenNotebook: () => void;
  onOpenSyllabus: () => void;
}

const MISSION_TYPE_META: Record<
  StudyMissionTask['type'],
  { label: string; icon: typeof BookOpen; badgeClass: string }
> = {
  theory: {
    label: 'Teoria',
    icon: BookOpen,
    badgeClass:
      'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-400/35 dark:bg-sky-500/12 dark:text-sky-200',
  },
  practice: {
    label: 'Questões',
    icon: Target,
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/12 dark:text-emerald-200',
  },
  review: {
    label: 'Revisão',
    icon: BookMarked,
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/12 dark:text-amber-200',
  },
};

export function ScheduleView({
  config,
  onChangeConfig,
  completedTopicIds,
  savedErrorsCount,
  onLearnTopic,
  onPracticeTopic,
  onOpenNotebook,
  onOpenSyllabus,
}: ScheduleViewProps) {
  const [routeRecalculatedNotice, setRouteRecalculatedNotice] = useState(false);

  useEffect(() => {
    if (!routeRecalculatedNotice) return;
    const timer = window.setTimeout(() => setRouteRecalculatedNotice(false), 3000);
    return () => window.clearTimeout(timer);
  }, [routeRecalculatedNotice]);

  const activeProfile = SISU_PROFILES[config.sisuProfile] ?? SISU_PROFILES.geral;
  const defaultExamDateIso = useMemo(() => getDefaultEnemExamDateIso(), []);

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

  const handleSelectProfile = (profileId: SisuProfileId) => {
    onChangeConfig((prev) => ({ ...prev, sisuProfile: profileId }));
  };

  const handleToggleDay = (dayIndex: WeekdayIndex) => {
    onChangeConfig((prev) => {
      const exists = prev.availableDays.includes(dayIndex);
      if (exists && prev.availableDays.length <= 1) {
        return prev; // Mantém ao menos 1 dia ativo para preservar a rotina
      }
      const nextDays = exists
        ? prev.availableDays.filter((d) => d !== dayIndex)
        : [...prev.availableDays, dayIndex];
      return { ...prev, availableDays: nextDays };
    });
  };

  const handleSelectDailyHours = (hours: number) => {
    onChangeConfig((prev) => ({ ...prev, dailyHours: hours }));
  };

  const handleDateChange = (nextIso: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextIso)) return;
    onChangeConfig((prev) => ({ ...prev, examDateIso: nextIso }));
  };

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

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Cabeçalho + Ação Recalcular Rota */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Rotina &amp; Cronograma
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Planejamento leve e adaptativo guiado pelos pesos do seu curso no SISU e pelos tópicos
            pendentes do seu Edital — sem sobrecarga.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          {routeRecalculatedNotice && (
            <span
              role="status"
              data-testid="recalculate-route-notice"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rota recalculada</span>
            </span>
          )}
          <button
            type="button"
            data-testid="recalculate-route-btn"
            onClick={handleRecalculateRoute}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-900 dark:border-[#253147] dark:bg-[#121927] dark:text-slate-100 dark:hover:border-sky-400/60 dark:hover:bg-sky-500/12 dark:hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
          >
            <RefreshCw className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <span>Recalcular Rota</span>
          </button>
        </div>
      </header>

      {/* Hero Row: Missão de Hoje (Foco Principal) + Contagem Regressiva ENEM */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Card Focal: Sua Missão de Hoje */}
        <section
          aria-label="Sua Missão de Hoje"
          data-testid="today-missions-card"
          className="lg:col-span-7 flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2738] dark:bg-[#101624]"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-[#1A2336]">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  {schedule.todayIsStudyDay
                    ? 'Sua Missão de Hoje'
                    : `Próxima Sessão (${schedule.nextStudyDayLabel ?? 'Semana'})`}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {schedule.todayIsStudyDay
                  ? `Foco calibrado para ${activeProfile.label} · Clique em qualquer missão para iniciar agora.`
                  : 'Hoje está configurado como dia de descanso. Se quiser adiantar, clique em qualquer missão abaixo.'}
              </p>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-mono font-semibold tabular-nums text-slate-700 dark:border-[#253147] dark:bg-[#121927] dark:text-slate-200 shrink-0">
              <Clock className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span>{formatDurationMinutes(todayTotalMinutes)}</span>
            </div>
          </div>

          <div className="mt-4 flex-1 space-y-2.5">
            {schedule.todayMissions.map((task, idx) => {
              const typeMeta = MISSION_TYPE_META[task.type];
              const TypeIcon = typeMeta.icon;
              return (
                <button
                  key={task.id}
                  type="button"
                  data-testid={`today-mission-${idx}`}
                  onClick={() => handleOpenMission(task)}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-left transition-colors hover:border-sky-300 hover:bg-sky-50/50 dark:border-[#202B3F] dark:bg-[#131B2B] dark:hover:border-sky-400/60 dark:hover:bg-[#172136] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${typeMeta.badgeClass}`}
                      >
                        <TypeIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{typeMeta.label}</span>
                      </span>

                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {task.subDisciplineLabel} · {AREA_SHORT_LABELS[task.area]}
                      </span>

                      {task.highIncidence && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                          <Flame className="h-3 w-3 text-amber-500 dark:text-amber-400" aria-hidden="true" />
                          <span>80/20</span>
                        </span>
                      )}
                    </div>

                    <div className="text-sm font-semibold text-slate-900 group-hover:text-sky-900 dark:text-slate-100 dark:group-hover:text-white leading-snug">
                      {task.title}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDurationMinutes(task.durationMinutes)}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600 dark:text-slate-500 dark:group-hover:text-sky-400"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-[#1A2336] dark:text-slate-400">
            <span className="tabular-nums">
              {schedule.highIncidencePendingCount > 0
                ? `${schedule.highIncidencePendingCount} tópicos 80/20 ainda pendentes no Edital`
                : 'Todos os tópicos 80/20 dominados — rotina em modo revisão contínua'}
            </span>
            <button
              type="button"
              onClick={onOpenSyllabus}
              className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 whitespace-nowrap"
            >
              <span>Abrir Edital</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Card Direito: Contagem Regressiva ENEM */}
        <section
          aria-label="Contagem regressiva para o ENEM"
          data-testid="enem-countdown-card"
          className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2738] dark:bg-[#101624]"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock
                  className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  Contagem Regressiva ENEM
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-[#1E2738] dark:bg-[#121927]">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Semanas restantes
                </div>
                <div
                  data-testid="enem-countdown-weeks"
                  className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums"
                >
                  {countdown.weeksRemaining}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-[#1E2738] dark:bg-[#121927]">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Dias até a prova
                </div>
                <div
                  data-testid="enem-countdown-days"
                  className="mt-1 font-mono text-2xl font-bold text-sky-700 dark:text-sky-400 tabular-nums"
                >
                  {countdown.daysRemaining}
                </div>
              </div>
            </div>

            {/* Editor de data da prova */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="enem-exam-date-input"
                  className="text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Data alvo da prova ({countdown.formattedDate})
                </label>
                {config.examDateIso !== defaultExamDateIso && (
                  <button
                    type="button"
                    onClick={() => handleDateChange(defaultExamDateIso)}
                    className="text-[11px] font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 whitespace-nowrap"
                  >
                    Restaurar padrão
                  </button>
                )}
              </div>
              <input
                id="enem-exam-date-input"
                type="date"
                data-testid="enem-date-input"
                value={config.examDateIso}
                onChange={(e) => handleDateChange(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-mono text-slate-900 focus:border-sky-500 focus:outline-none dark:border-[#253147] dark:bg-[#111725] dark:text-slate-100 dark:focus:border-sky-400"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-[#1A2336]">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Carga semanal</div>
              <div
                data-testid="weekly-hours-total"
                className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
              >
                {schedule.weeklyHoursTotal}h / semana
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Meta 80/20</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {schedule.estimatedWeeksToFinishHighIncidence === 0
                  ? 'Concluída'
                  : `~${schedule.estimatedWeeksToFinishHighIncidence} sem`}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Configuração Rápida: Curso Alvo SISU + Disponibilidade Real */}
      <section
        aria-label="Configuração da rotina de estudos"
        data-testid="schedule-config-card"
        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2738] dark:bg-[#101624] space-y-6"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5 dark:border-[#1A2336]">
          <SlidersHorizontal
            className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0"
            aria-hidden="true"
          />
          <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
            Configuração da Rotina
          </h2>
        </div>

        {/* 1. Curso Alvo (Pesos Automáticos SISU) */}
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Curso Alvo (Pesos Automáticos SISU)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ajusta automaticamente a frequência semanal de cada área conforme o peso típico da sua
              carreira.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Selecionar perfil de pesos SISU"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
          >
            {SISU_PROFILES_LIST.map((profile) => {
              const isSelected = config.sisuProfile === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`sisu-profile-${profile.id}`}
                  onClick={() => handleSelectProfile(profile.id)}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                    isSelected
                      ? 'border-sky-300 bg-sky-50/80 text-sky-950 dark:border-sky-400/60 dark:bg-sky-500/15 dark:text-white'
                      : 'border-slate-200 bg-slate-50/60 text-slate-800 hover:border-slate-300 dark:border-[#202B3F] dark:bg-[#131B2B] dark:text-slate-200 dark:hover:border-slate-500'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold leading-snug">{profile.label}</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {profile.description}
                    </p>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-1 border-t border-slate-200/70 pt-2 font-mono text-[10px] tabular-nums text-slate-600 dark:border-[#1E2738] dark:text-slate-300">
                    <span>Mat ×{profile.weights.matematica}</span>
                    <span>Nat ×{profile.weights['ciencias-natureza']}</span>
                    <span>Hum ×{profile.weights['ciencias-humanas']}</span>
                    <span>Lin ×{profile.weights.linguagens}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Disponibilidade Real */}
        <div className="grid grid-cols-1 gap-6 border-t border-slate-100 pt-5 dark:border-[#1A2336] lg:grid-cols-2">
          {/* Dias da Semana */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                2. Dias disponíveis na semana
              </h3>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {config.availableDays.length}{' '}
                {config.availableDays.length === 1 ? 'dia' : 'dias'}
              </span>
            </div>
            <div
              role="group"
              aria-label="Selecionar dias disponíveis para estudo"
              className="grid grid-cols-7 gap-1.5"
            >
              {WEEKDAYS_META.map((day) => {
                const isActive = config.availableDays.includes(day.index);
                return (
                  <button
                    key={day.index}
                    type="button"
                    aria-pressed={isActive}
                    data-testid={`weekday-toggle-${day.index}`}
                    onClick={() => handleToggleDay(day.index)}
                    className={`h-10 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                      isActive
                        ? 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-400/60 dark:bg-sky-500/15 dark:text-sky-100'
                        : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-900 dark:border-[#202B3F] dark:bg-[#111725] dark:text-slate-400 dark:hover:border-slate-500 dark:hover:text-slate-200'
                    }`}
                  >
                    {day.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Horas Líquidas por Dia */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                3. Horas líquidas por dia
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Meta sustentável
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Selecionar horas líquidas diárias de estudo"
              className="grid grid-cols-3 gap-1.5 sm:grid-cols-6"
            >
              {DAILY_HOURS_OPTIONS.map((opt) => {
                const isSelected = config.dailyHours === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-testid={`daily-hours-${opt.value}`}
                    onClick={() => handleSelectDailyHours(opt.value)}
                    className={`h-10 rounded-xl border px-2 text-xs font-semibold font-mono tabular-nums transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                      isSelected
                        ? 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-400/60 dark:bg-sky-500/15 dark:text-sky-100'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-[#202B3F] dark:bg-[#111725] dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white'
                    }`}
                  >
                    {opt.label.replace(' / dia', '')}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Grade Semanal Equilibrada */}
      <section aria-label="Grade semanal equilibrada" className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Grade Semanal Equilibrada
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Intercala teoria, questões oficiais e revisão espaçada usando os temas pendentes de
              maior incidência.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Compass className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>Perfil ativo: {activeProfile.shortLabel}</span>
          </span>
        </div>

        <div
          data-testid="weekly-schedule-grid"
          className="grid grid-cols-1 gap-3.5 md:grid-cols-2"
        >
          {schedule.days.map((day) => (
            <article
              key={day.dayIndex}
              data-testid={`schedule-day-${day.dayIndex}`}
              className={`rounded-2xl border p-4 transition-colors ${
                day.isToday
                  ? 'border-sky-300 bg-white dark:border-sky-500/45 dark:bg-[#101624]'
                  : 'border-slate-200 bg-white dark:border-[#1E2738] dark:bg-[#101624]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-[#1A2336]">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                    {day.dayLabel}
                  </h3>
                  {day.isToday && (
                    <span className="rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-300 whitespace-nowrap">
                      Hoje
                    </span>
                  )}
                </div>

                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                  {day.isStudyDay ? formatDurationMinutes(day.totalMinutes) : 'Descanso'}
                </span>
              </div>

              {!day.isStudyDay ? (
                <div className="flex items-center gap-2.5 py-4 text-xs text-slate-500 dark:text-slate-400">
                  <Coffee className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>
                    Descanso ativo para consolidação da memória. Recarregue as energias para a
                    próxima sessão.
                  </span>
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  {day.tasks.map((task) => {
                    const typeMeta = MISSION_TYPE_META[task.type];
                    const TypeIcon = typeMeta.icon;
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => handleOpenMission(task)}
                        className="group flex w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-sky-300 hover:bg-sky-50/50 dark:border-[#1E2738] dark:bg-[#121927] dark:hover:border-sky-400/50 dark:hover:bg-[#172136] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <TypeIcon
                              className="h-3 w-3 text-sky-600 dark:text-sky-400 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {typeMeta.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{task.subDisciplineLabel}</span>
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-900 group-hover:text-sky-800 dark:text-slate-100 dark:group-hover:text-sky-300 truncate">
                            {task.title}
                          </div>
                        </div>

                        <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                          {formatDurationMinutes(task.durationMinutes)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
