import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, RefreshCw, X } from 'lucide-react';
import {
  DAILY_HOURS_OPTIONS,
  SISU_PROFILES_LIST,
  WEEKDAYS_META,
  getDefaultEnemExamDateIso,
} from '../utils/scheduleEngine';
import type { ScheduleConfig, SisuProfileId, WeekdayIndex } from '../types/enem';

interface ScheduleSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  config: ScheduleConfig;
  onChangeConfig: (updater: (prev: ScheduleConfig) => ScheduleConfig) => void;
  onRecalculateRoute: () => void;
  routeRecalculatedNotice: boolean;
  formattedTargetDate: string;
}

export function ScheduleSettingsDrawer({
  isOpen,
  onClose,
  config,
  onChangeConfig,
  onRecalculateRoute,
  routeRecalculatedNotice,
  formattedTargetDate,
}: ScheduleSettingsDrawerProps) {
  const defaultExamDateIso = getDefaultEnemExamDateIso();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSelectProfile = (profileId: SisuProfileId) => {
    onChangeConfig((prev) => ({ ...prev, sisuProfile: profileId }));
  };

  const handleToggleDay = (dayIndex: WeekdayIndex) => {
    onChangeConfig((prev) => {
      const exists = prev.availableDays.includes(dayIndex);
      if (exists && prev.availableDays.length <= 1) return prev;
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

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Ajustar rotina e metas"
      data-testid="schedule-settings-drawer"
    >
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px] dark:bg-black/65"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="animate-drawer-in relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E7E5DF] bg-[#FFFFFF] shadow-2xl dark:border-[#222731] dark:bg-[#13161C]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E7E5DF] px-6 py-4 dark:border-[#222731]">
          <div>
            <h2 className="font-display text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
              Ajustar rotina
            </h2>
            <p className="mt-0.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
              Suas missões se atualizam instantaneamente.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="close-schedule-drawer"
            aria-label="Fechar ajustes da rotina"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#78716C] transition-colors hover:bg-[#F1EFEA] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:bg-[#1D212B] dark:hover:text-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          {/* 1. Curso Alvo (Pesos SISU) */}
          <section className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                Curso alvo (pesos SISU)
              </h3>
              <p className="mt-0.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
                Define automaticamente o peso semanal de cada área.
              </p>
            </div>

            <div
              role="radiogroup"
              aria-label="Selecionar perfil de pesos SISU"
              className="space-y-2"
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
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                      isSelected
                        ? 'border-indigo-500/60 bg-indigo-50/70 dark:border-indigo-400/55 dark:bg-indigo-500/12'
                        : 'border-[#E7E5DF] bg-[#F8F7F4]/70 hover:border-[#D6D3CB] dark:border-[#222731] dark:bg-[#171B22] dark:hover:border-[#323947]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                        {profile.label}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
                        {profile.description}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] tabular-nums text-[#78716C] dark:text-[#8E96A8]">
                        <span>Mat ×{profile.weights.matematica}</span>
                        <span>·</span>
                        <span>Nat ×{profile.weights['ciencias-natureza']}</span>
                        <span>·</span>
                        <span>Hum ×{profile.weights['ciencias-humanas']}</span>
                        <span>·</span>
                        <span>Lin ×{profile.weights.linguagens}</span>
                      </div>
                    </div>

                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-400 dark:text-[#0D0F13]'
                          : 'border-[#D6D3CB] dark:border-[#363E4E]'
                      }`}
                    >
                      {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Dias disponíveis */}
          <section className="space-y-3 border-t border-[#E7E5DF] pt-6 dark:border-[#222731]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                Dias de estudo
              </h3>
              <span className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8]">
                {config.availableDays.length}{' '}
                {config.availableDays.length === 1 ? 'dia' : 'dias'} / semana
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
                    className={`h-10 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                      isActive
                        ? 'border-indigo-500/60 bg-indigo-50 text-indigo-900 dark:border-indigo-400/60 dark:bg-indigo-500/15 dark:text-indigo-200'
                        : 'border-[#E7E5DF] bg-white text-[#78716C] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#171B22] dark:text-[#8E96A8] dark:hover:border-[#343C4B] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    {day.shortLabel}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Horas líquidas por dia */}
          <section className="space-y-3 border-t border-[#E7E5DF] pt-6 dark:border-[#222731]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                Horas líquidas por dia
              </h3>
              <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">Ritmo sustentável</span>
            </div>

            <div
              role="radiogroup"
              aria-label="Selecionar horas líquidas diárias de estudo"
              className="grid grid-cols-3 gap-2"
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
                    className={`rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                      isSelected
                        ? 'border-indigo-500/60 bg-indigo-50 text-indigo-950 dark:border-indigo-400/60 dark:bg-indigo-500/15 dark:text-indigo-100'
                        : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#171B22] dark:text-[#A0A8B8] dark:hover:border-[#343C4B] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    <div className="font-mono text-xs font-semibold tabular-nums">
                      {opt.label.replace(' / dia', '')}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#78716C] dark:text-[#8E96A8] truncate">
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Data da prova ENEM */}
          <section className="space-y-2.5 border-t border-[#E7E5DF] pt-6 dark:border-[#222731]">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="drawer-enem-date-input"
                className="text-xs font-semibold text-[#18181B] dark:text-[#F4F5F7]"
              >
                Data da prova ({formattedTargetDate})
              </label>
              {config.examDateIso !== defaultExamDateIso && (
                <button
                  type="button"
                  onClick={() => handleDateChange(defaultExamDateIso)}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 whitespace-nowrap"
                >
                  Restaurar padrão
                </button>
              )}
            </div>
            <input
              id="drawer-enem-date-input"
              type="date"
              data-testid="enem-date-input"
              value={config.examDateIso}
              onChange={(e) => handleDateChange(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#E7E5DF] bg-white px-3 font-mono text-xs text-[#18181B] focus:border-indigo-500 focus:outline-none dark:border-[#222731] dark:bg-[#171B22] dark:text-[#F4F5F7] dark:focus:border-indigo-400"
            />
          </section>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E7E5DF] px-6 py-4 dark:border-[#222731]">
          <button
            type="button"
            data-testid="recalculate-route-btn"
            onClick={onRecalculateRoute}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E7E5DF] bg-white px-3.5 text-xs font-semibold text-[#18181B] transition-colors hover:border-[#D6D3CB] hover:bg-[#F8F7F4] dark:border-[#2A303D] dark:bg-[#171B22] dark:text-[#F4F5F7] dark:hover:border-[#3A4354] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            <RefreshCw className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
            <span>{routeRecalculatedNotice ? 'Rota recalculada' : 'Recalcular rota'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-indigo-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
