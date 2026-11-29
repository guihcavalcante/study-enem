import {
  BookMarked,
  Brain,
  Clock,
  Crosshair,
  Flame,
  RotateCcw,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  DisciplineId,
  EnemExamSummary,
  TriLevelFilter,
} from '../types/enem';
import { DISCIPLINE_LABELS, type TriEstimateResult } from '../utils/triEngine';

interface SidebarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  savedErrorsCount: number;
  masteredCount: number;
  masteredXp: number;
  exams: EnemExamSummary[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  selectedDiscipline: DisciplineId;
  onSelectDiscipline: (discipline: DisciplineId) => void;
  selectedTriLevel: TriLevelFilter;
  onSelectTriLevel: (level: TriLevelFilter) => void;
  sniperMode: boolean;
  onToggleSniperMode: () => void;
  streak: number;
  triEstimate: TriEstimateResult;
  questionCountInFilter: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onResetFilters: () => void;
  onResetSession: () => void;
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

export function Sidebar({
  activeView,
  onChangeView,
  savedErrorsCount,
  masteredCount,
  masteredXp,
  exams,
  selectedYear,
  onSelectYear,
  selectedDiscipline,
  onSelectDiscipline,
  selectedTriLevel,
  onSelectTriLevel,
  sniperMode,
  onToggleSniperMode,
  streak,
  triEstimate,
  questionCountInFilter,
  isOpenMobile,
  onCloseMobile,
  onResetFilters,
  onResetSession,
}: SidebarProps) {
  const triProgressPercent = Math.min(
    100,
    Math.max(0, Math.round(((triEstimate.score - 350) / (940 - 350)) * 100))
  );

  const coherenceColorClass =
    triEstimate.coherenceStatus === 'Atenção TRI'
      ? 'text-rose-400'
      : triEstimate.coherenceStatus === 'Regular'
      ? 'text-amber-400'
      : 'text-emerald-400';

  const hasActiveFilters =
    selectedDiscipline !== 'all' || selectedTriLevel !== 'all' || sniperMode;

  const moduleNav: Array<{
    id: ActiveView;
    label: string;
    subtitle: string;
    icon: typeof Target;
    badge?: number;
  }> = [
    {
      id: 'topic',
      label: 'Treino por Assunto',
      subtitle: 'Questões isoladas',
      icon: Target,
    },
    {
      id: 'exam',
      label: 'Modo Simulado',
      subtitle: 'Prova & coerência TRI',
      icon: Clock,
    },
    {
      id: 'notebook',
      label: 'Caderno de Erros',
      subtitle: 'Revisão estratégica',
      icon: BookMarked,
      badge: savedErrorsCount,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col overflow-y-auto px-5 py-6">
      <div className="mb-5 flex items-center justify-between lg:hidden">
        <span className="font-display text-sm font-semibold text-white">
          Painel e Módulos
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar painel lateral"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#232E42] text-slate-300 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Modular Hub Switcher: Aprender & Dominar + Praticar & Simulados */}
      <section aria-label="Módulos da plataforma" className="pb-5 border-b border-[#1E2738] space-y-4">
        <div>
          <h2 className="text-xs font-semibold text-slate-400 mb-2">Aprender &amp; Dominar</h2>
          <button
            type="button"
            data-testid="sidebar-nav-learn"
            onClick={() => {
              onChangeView('learn');
              onCloseMobile();
            }}
            aria-current={activeView === 'learn' ? 'page' : undefined}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
              activeView === 'learn'
                ? 'bg-sky-500/15 text-white'
                : 'text-slate-300 hover:bg-[#141C2B] hover:text-white'
            }`}
          >
            <Brain
              className={`h-4 w-4 shrink-0 ${activeView === 'learn' ? 'text-sky-400' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold truncate">Trilhas de Domínio</span>
                {masteredCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-emerald-400 shrink-0">
                    {masteredXp} XP
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {masteredCount > 0
                  ? `${masteredCount} ${masteredCount === 1 ? 'assunto dominado' : 'assuntos dominados'}`
                  : 'Intuição, Feynman e prática'}
              </div>
            </div>
          </button>
        </div>

        <div>
          <h2 className="text-xs font-semibold text-slate-400 mb-2">Praticar &amp; Simulados</h2>
          <div className="space-y-1">
            {moduleNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChangeView(item.id);
                    onCloseMobile();
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                    isActive
                      ? 'bg-sky-500/15 text-white'
                      : 'text-slate-300 hover:bg-[#141C2B] hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-sky-400' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{item.label}</span>
                      {typeof item.badge === 'number' && (
                        <span className="font-mono text-[11px] tabular-nums text-sky-400 shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Real-time TRI Score & Streak Metrics */}
      <section aria-label="Desempenho em tempo real" className="py-5 border-b border-[#1E2738]">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-medium text-slate-400">Nota TRI Estimada</span>
          <span className={`text-xs font-medium ${coherenceColorClass}`}>
            {triEstimate.coherenceStatus}
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline gap-2">
          <span
            data-testid="tri-score"
            className="font-mono text-3xl font-semibold tracking-tight text-white tabular-nums"
          >
            {triEstimate.score}
          </span>
          <span className="font-mono text-xs text-slate-500 tabular-nums">/ 940</span>
        </div>

        <div
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#1A2334]"
          role="progressbar"
          aria-valuenow={triEstimate.score}
          aria-valuemin={350}
          aria-valuemax={940}
          aria-label="Progresso da nota TRI estimada"
        >
          <div
            className="h-full rounded-full bg-sky-400 transition-all duration-300"
            style={{ width: `${triProgressPercent}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-lg border border-[#1E2738] bg-[#111725] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Flame
                className={`h-3.5 w-3.5 ${streak > 0 ? 'text-amber-400' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              <span>Ofensiva</span>
            </div>
            <div
              data-testid="streak-count"
              className="mt-1 font-mono text-xl font-semibold text-white tabular-nums"
            >
              {streak}
            </div>
          </div>

          <div className="rounded-lg border border-[#1E2738] bg-[#111725] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <TrendingUp className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>Aproveit.</span>
            </div>
            <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
              {triEstimate.totalAnswered > 0 ? `${triEstimate.accuracyPercent}%` : '—'}
            </div>
          </div>
        </div>

        {triEstimate.totalAnswered > 0 && (
          <p className="mt-3 text-xs text-slate-400 tabular-nums">
            {triEstimate.totalAnswered}{' '}
            {triEstimate.totalAnswered === 1 ? 'questão respondida' : 'questões respondidas'} ·
            Coerência {triEstimate.coherencePercent}%
          </p>
        )}
      </section>

      {/* Exam-Mode Filters (Modo Sniper + Edição/Área/TRI) */}
      {activeView === 'exam' ? (
        <>
          <section aria-label="Modo Sniper" className="py-5 border-b border-[#1E2738]">
            <button
              type="button"
              onClick={onToggleSniperMode}
              aria-pressed={sniperMode}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                sniperMode
                  ? 'border-amber-400/50 bg-amber-500/12 text-amber-100'
                  : 'border-[#232E42] bg-[#111725] text-slate-200 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Crosshair
                  className={`h-4 w-4 shrink-0 ${sniperMode ? 'text-amber-400' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight whitespace-nowrap">
                    Modo Sniper
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    Temas de maior incidência
                  </div>
                </div>
              </div>

              <span
                className={`font-mono text-xs font-medium whitespace-nowrap shrink-0 ${
                  sniperMode ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {sniperMode ? 'Ativo' : 'Off'}
              </span>
            </button>
          </section>

          <section aria-label="Filtros de questões" className="pt-5 space-y-5 flex-1">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-300">Filtros do Simulado</h2>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Limpar
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="exam-year-select"
                className="block text-xs font-medium text-slate-400 mb-2"
              >
                Edição do ENEM
              </label>
              <select
                id="exam-year-select"
                value={selectedYear}
                onChange={(e) => onSelectYear(Number(e.target.value))}
                className="w-full rounded-lg border border-[#232E42] bg-[#111725] px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                {exams.map((exam) => (
                  <option key={exam.year} value={exam.year} className="bg-[#111725] text-slate-100">
                    {exam.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-400 mb-2">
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
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                        isActive
                          ? 'bg-sky-500/15 text-sky-200 font-medium'
                          : 'text-slate-300 hover:bg-[#141C2B] hover:text-white'
                      }`}
                    >
                      <span className="truncate">{DISCIPLINE_LABELS[discipline]}</span>
                      {isActive && (
                        <span className="font-mono text-xs text-sky-400 tabular-nums shrink-0 ml-2">
                          {questionCountInFilter}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-400 mb-2">Nível TRI</span>
              <div
                className="grid grid-cols-2 gap-1.5"
                role="group"
                aria-label="Filtrar por Nível TRI"
              >
                {TRI_LEVELS.map((item) => {
                  const isActive = selectedTriLevel === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => onSelectTriLevel(item.value)}
                      aria-pressed={isActive}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                        isActive
                          ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                          : 'border-[#202A3C] bg-[#111725] text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      ) : (
        <section className="pt-5 flex-1">
          <p className="text-xs leading-relaxed text-slate-400">
            {activeView === 'learn'
              ? 'Conclua as 4 etapas de cada assunto para ganhar XP e saltar direto para as questões oficiais do ENEM daquele tema.'
              : activeView === 'topic'
                ? 'No Treino por Assunto, cada questão respondida atualiza sua ofensiva e estimativa TRI em tempo real.'
                : 'Refaça as questões salvas no Caderno de Erros para consolidar os conceitos e neutralizar distratores.'}
          </p>
        </section>
      )}

      <div className="mt-6 border-t border-[#1E2738] pt-4">
        <button
          type="button"
          onClick={onResetSession}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#232E42] bg-[#111725] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Zerar Histórico TRI</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        aria-label="Barra lateral de módulos, filtros e métricas"
        className="hidden lg:block w-[280px] shrink-0 border-r border-[#1E2738] bg-[#0E1420]"
      >
        <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Barra lateral de módulos, filtros e métricas"
            className="relative z-10 w-[300px] max-w-[85vw] bg-[#0E1420] border-r border-[#1E2738] shadow-2xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
