import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Crosshair, RotateCcw, X } from 'lucide-react';
import type { DisciplineId, EnemExamSummary, TriLevelFilter } from '../types/enem';
import { DISCIPLINE_LABELS } from '../utils/triEngine';

interface ExamFiltersDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  exams: EnemExamSummary[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  selectedDiscipline: DisciplineId;
  onSelectDiscipline: (discipline: DisciplineId) => void;
  selectedTriLevel: TriLevelFilter;
  onSelectTriLevel: (level: TriLevelFilter) => void;
  sniperMode: boolean;
  onToggleSniperMode: () => void;
  questionCountInFilter: number;
  onResetFilters: () => void;
}

const DISCIPLINES: DisciplineId[] = [
  'all',
  'linguagens',
  'ciencias-humanas',
  'ciencias-natureza',
  'matematica',
];

const TRI_LEVELS: Array<{ value: TriLevelFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'Fácil', label: 'Fácil' },
  { value: 'Médio', label: 'Médio' },
  { value: 'Difícil', label: 'Difícil' },
];

export function ExamFiltersDrawer({
  isOpen,
  onClose,
  exams,
  selectedYear,
  onSelectYear,
  selectedDiscipline,
  onSelectDiscipline,
  selectedTriLevel,
  onSelectTriLevel,
  sniperMode,
  onToggleSniperMode,
  questionCountInFilter,
  onResetFilters,
}: ExamFiltersDrawerProps) {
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

  const hasActiveFilters =
    selectedDiscipline !== 'all' || selectedTriLevel !== 'all' || sniperMode;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Filtros do Simulado Oficial"
      data-testid="exam-filters-drawer"
    >
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px] dark:bg-black/65"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="animate-drawer-in relative z-10 flex h-full w-full max-w-sm flex-col border-l border-[#E7E5DF] bg-[#FFFFFF] shadow-2xl dark:border-[#222731] dark:bg-[#13161C]">
        <div className="flex items-center justify-between gap-3 border-b border-[#E7E5DF] px-6 py-4 dark:border-[#222731]">
          <div>
            <h2 className="font-display text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
              Filtros do Simulado
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8]">
              {questionCountInFilter}{' '}
              {questionCountInFilter === 1 ? 'questão disponível' : 'questões disponíveis'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar filtros do simulado"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#78716C] transition-colors hover:bg-[#F1EFEA] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:bg-[#1D212B] dark:hover:text-[#F4F5F7]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Modo Sniper */}
          <div>
            <button
              type="button"
              onClick={onToggleSniperMode}
              aria-pressed={sniperMode}
              data-testid="exam-sniper-toggle"
              className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                sniperMode
                  ? 'border-amber-400/70 bg-amber-50/80 text-amber-950 dark:border-amber-400/45 dark:bg-amber-500/12 dark:text-amber-100'
                  : 'border-[#E7E5DF] bg-[#F8F7F4]/80 text-[#18181B] hover:border-[#D6D3CB] dark:border-[#222731] dark:bg-[#171B22] dark:text-[#F4F5F7] dark:hover:border-[#343C4B]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Crosshair
                  className={`h-4 w-4 shrink-0 ${
                    sniperMode ? 'text-amber-600 dark:text-amber-400' : 'text-[#78716C]'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight">Modo Sniper</div>
                  <div className="mt-0.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
                    Prioriza temas de alta incidência
                  </div>
                </div>
              </div>
              <span className="font-mono text-xs font-medium shrink-0">
                {sniperMode ? 'Ativo' : 'Off'}
              </span>
            </button>
          </div>

          {/* Edição */}
          <div className="space-y-2">
            <label
              htmlFor="drawer-exam-year-select"
              className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F5F7]"
            >
              Edição do ENEM
            </label>
            <select
              id="drawer-exam-year-select"
              value={selectedYear}
              onChange={(e) => onSelectYear(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-[#E7E5DF] bg-white px-3 text-sm text-[#18181B] focus:border-indigo-500 focus:outline-none dark:border-[#222731] dark:bg-[#171B22] dark:text-[#F4F5F7] dark:focus:border-indigo-400"
            >
              {exams.map((exam) => (
                <option
                  key={exam.year}
                  value={exam.year}
                  className="bg-white text-[#18181B] dark:bg-[#171B22] dark:text-[#F4F5F7]"
                >
                  {exam.title}
                </option>
              ))}
            </select>
          </div>

          {/* Área */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F5F7]">
              Área do Conhecimento
            </span>
            <div className="space-y-1" role="group" aria-label="Filtrar por Área do Conhecimento">
              {DISCIPLINES.map((discipline) => {
                const isActive = selectedDiscipline === discipline;
                return (
                  <button
                    key={discipline}
                    type="button"
                    onClick={() => onSelectDiscipline(discipline)}
                    aria-pressed={isActive}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                      isActive
                        ? 'bg-indigo-50 font-semibold text-indigo-900 dark:bg-indigo-500/15 dark:text-indigo-200'
                        : 'text-[#57534E] hover:bg-[#F1EFEA] hover:text-[#18181B] dark:text-[#A0A8B8] dark:hover:bg-[#1B202A] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    <span className="truncate">{DISCIPLINE_LABELS[discipline]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nível TRI */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F5F7]">
              Nível TRI
            </span>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Filtrar por Nível TRI">
              {TRI_LEVELS.map((item) => {
                const isActive = selectedTriLevel === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => onSelectTriLevel(item.value)}
                    aria-pressed={isActive}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'border-indigo-500/60 bg-indigo-50 text-indigo-900 dark:border-indigo-400/60 dark:bg-indigo-500/15 dark:text-indigo-100'
                        : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#171B22] dark:text-[#A0A8B8] dark:hover:border-[#343C4B] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#E7E5DF] px-6 py-4 dark:border-[#222731]">
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#18181B] dark:text-[#98A1B3] dark:hover:text-[#F4F5F7]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Limpar filtros</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-indigo-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 whitespace-nowrap"
          >
            Aplicar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
