import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, GraduationCap, SlidersHorizontal, X } from 'lucide-react';
import type { ConcreteDiscipline, SisuProfileId, TargetCourseConfig } from '../types/enem';
import { SISU_PROFILES_LIST, getDefaultEnemExamDateIso } from '../utils/scheduleEngine';
import { AREA_SHORT_LABELS } from '../utils/masteryEngine';

interface TargetCourseModalProps {
  isOpen: boolean;
  config: TargetCourseConfig;
  onSave: (next: TargetCourseConfig) => void;
  onClose: () => void;
}

const WEIGHT_AREAS: readonly ConcreteDiscipline[] = [
  'matematica',
  'ciencias-natureza',
  'ciencias-humanas',
  'linguagens',
];

const MANUAL_AREA_OPTIONS: ReadonlyArray<{ id: ConcreteDiscipline; label: string }> = [
  { id: 'matematica', label: 'Matemática' },
  { id: 'ciencias-natureza', label: 'Natureza' },
  { id: 'ciencias-humanas', label: 'Humanas' },
  { id: 'linguagens', label: 'Linguagens' },
];

export function TargetCourseModal({
  isOpen,
  config,
  onSave,
  onClose,
}: TargetCourseModalProps) {
  const [selectedProfile, setSelectedProfile] = useState<SisuProfileId>(config.sisuProfile);
  const [manualPriorityArea, setManualPriorityArea] = useState<ConcreteDiscipline | null>(
    config.manualPriorityArea ?? null
  );
  const [examDateIso, setExamDateIso] = useState<string>(
    config.examDateIso || getDefaultEnemExamDateIso()
  );

  useEffect(() => {
    if (!isOpen) return;
    setSelectedProfile(config.sisuProfile);
    setManualPriorityArea(config.manualPriorityArea ?? null);
    setExamDateIso(config.examDateIso || getDefaultEnemExamDateIso());
  }, [isOpen, config.sisuProfile, config.manualPriorityArea, config.examDateIso]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSelectProfile = (profileId: SisuProfileId) => {
    setSelectedProfile(profileId);
    setManualPriorityArea(null);
  };

  const handleToggleManualArea = (area: ConcreteDiscipline) => {
    setManualPriorityArea((prev) => (prev === area ? null : area));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(examDateIso)
      ? examDateIso
      : getDefaultEnemExamDateIso();

    onSave({
      sisuProfile: selectedProfile,
      manualPriorityArea,
      examDateIso: safeDate,
      updatedAt: Date.now(),
    });
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px] dark:bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-course-modal-title"
      data-testid="target-course-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E7E5DF] bg-[#F8F7F4] p-6 shadow-2xl dark:border-[#1E222B] dark:bg-[#13161C]">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prioridade da rotina</span>
            </div>
            <h2
              id="target-course-modal-title"
              className="font-display text-xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]"
            >
              Curso Alvo ou Prioridade
            </h2>
            <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
              Escolha o curso desejado ou uma área prioritária para darmos mais peso e frequência às
              matérias que mais contam na sua rotina — sempre começando pela Alta Incidência.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seleção de prioridade"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#78716C] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:bg-[#1D222C] dark:hover:text-[#F4F5F7]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Curso Alvo Presets */}
          <fieldset className="space-y-2">
            <legend className="mb-1 text-xs font-medium text-[#57534E] dark:text-[#98A1B3]">
              Perfis de Curso Alvo
            </legend>
            {SISU_PROFILES_LIST.map((profile) => {
              const isSelected = !manualPriorityArea && selectedProfile === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`target-course-option-${profile.id}`}
                  onClick={() => handleSelectProfile(profile.id)}
                  className={`flex w-full items-start justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/75 dark:border-indigo-400/75 dark:bg-indigo-500/12'
                      : 'border-[#E7E5DF] bg-white hover:border-[#D6D3CB] dark:border-[#222731] dark:bg-[#0D0F13]/70 dark:hover:border-[#323A4A]'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      {profile.label}
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#98A1B3]">
                      {profile.description}
                    </p>
                    <div className="pt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums text-[#78716C] dark:text-[#8E96A8]">
                      {WEIGHT_AREAS.map((area, idx) => {
                        const weight = profile.weights[area];
                        const isHigh = profile.id !== 'geral' && weight >= 3;
                        return (
                          <span key={area} className="inline-flex items-center gap-1.5">
                            {idx > 0 && <span aria-hidden="true">·</span>}
                            <span
                              className={
                                isHigh
                                  ? 'font-semibold text-indigo-700 dark:text-indigo-300'
                                  : undefined
                              }
                            >
                              {AREA_SHORT_LABELS[area]
                                .replace('Ciências da ', '')
                                .replace('Ciências ', '')}{' '}
                              ×{weight}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500'
                        : 'border-[#D6D3CB] bg-transparent dark:border-[#343C4B]'
                    }`}
                    aria-hidden="true"
                  >
                    {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </fieldset>

          {/* Manual Area Priority */}
          <div className="space-y-2.5 border-t border-[#E7E5DF] pt-4 dark:border-[#1E222B]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] dark:text-[#98A1B3]">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ou prioridade manual em uma área</span>
              </span>
              {manualPriorityArea && (
                <button
                  type="button"
                  onClick={() => setManualPriorityArea(null)}
                  className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Usar curso alvo
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MANUAL_AREA_OPTIONS.map((option) => {
                const isSelected = manualPriorityArea === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`manual-priority-${option.id}`}
                    onClick={() => handleToggleManualArea(option.id)}
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50 font-semibold text-indigo-800 dark:border-indigo-400/75 dark:bg-indigo-500/15 dark:text-indigo-200'
                        : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#0D0F13]/70 dark:text-[#98A1B3] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Exam Date */}
          <div className="space-y-1.5 border-t border-[#E7E5DF] pt-4 dark:border-[#1E222B]">
            <label
              htmlFor="target-exam-date"
              className="flex items-center gap-1.5 text-xs font-medium text-[#57534E] dark:text-[#98A1B3]"
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Data prevista do ENEM (opcional)</span>
            </label>
            <input
              id="target-exam-date"
              type="date"
              value={examDateIso}
              onChange={(e) => setExamDateIso(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E7E5DF] bg-white px-3 text-sm font-mono text-[#18181B] focus:border-indigo-500 focus:outline-none dark:border-[#222731] dark:bg-[#0D0F13] dark:text-[#F4F5F7] dark:focus:border-indigo-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E7E5DF] bg-white px-4 py-2 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#171B22] dark:text-[#98A1B3] dark:hover:text-[#F4F5F7]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-testid="save-target-course-btn"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              Aplicar na rotina
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
