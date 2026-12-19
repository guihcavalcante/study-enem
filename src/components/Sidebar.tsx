import {
  BookMarked,
  Brain,
  CalendarDays,
  Clock,
  Crosshair,
  Flame,
  Map,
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
import { DISCIPLINE_LABELS } from '../utils/triEngine';

interface SidebarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  savedErrorsCount: number;
  masteredCount: number;
  masteredXp: number;
  syllabusPercent: number;
  daysUntilEnem: number;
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
  totalAnswered: number;
  accuracyPercent: number;
  questionCountInFilter: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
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

export function Sidebar({
  activeView,
  onChangeView,
  savedErrorsCount,
  masteredCount,
  masteredXp,
  syllabusPercent,
  daysUntilEnem,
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
  totalAnswered,
  accuracyPercent,
  questionCountInFilter,
  isOpenMobile,
  onCloseMobile,
  onResetFilters,
}: SidebarProps) {
  const hasActiveFilters =
    selectedDiscipline !== 'all' || selectedTriLevel !== 'all' || sniperMode;

  const planningNav: Array<{
    id: ActiveView;
    label: string;
    subtitle: string;
    icon: typeof Map;
    rightMetric: string;
    metricClassName: string;
    testId: string;
  }> = [
    {
      id: 'syllabus',
      label: 'Edital & Incidência',
      subtitle: 'Mapa completo 80/20',
      icon: Map,
      rightMetric: `${syllabusPercent}%`,
      metricClassName:
        syllabusPercent > 0
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-slate-400 dark:text-slate-500',
      testId: 'sidebar-nav-syllabus',
    },
    {
      id: 'schedule',
      label: 'Rotina & Cronograma',
      subtitle: 'Missões e metas',
      icon: CalendarDays,
      rightMetric: `${daysUntilEnem}d`,
      metricClassName: 'text-sky-600 dark:text-sky-400',
      testId: 'sidebar-nav-schedule',
    },
  ];

  const practiceNav: Array<{
    id: ActiveView;
    label: string;
    subtitle: string;
    icon: typeof Target;
    badge?: number;
    testId: string;
  }> = [
    {
      id: 'topic',
      label: 'Treino por Assunto',
      subtitle: 'Questões oficiais por tema',
      icon: Target,
      testId: 'sidebar-nav-topic',
    },
    {
      id: 'exam',
      label: 'Modo Simulado',
      subtitle: 'Provas completas do ENEM',
      icon: Clock,
      testId: 'sidebar-nav-exam',
    },
    {
      id: 'notebook',
      label: 'Caderno de Erros',
      subtitle: 'Revisão estratégica',
      icon: BookMarked,
      badge: savedErrorsCount,
      testId: 'sidebar-nav-notebook',
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand Lockup Header (aligned flush with TopBar h-14) */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-5 dark:border-[#1E2738]">
        <button
          type="button"
          onClick={() => {
            onChangeView('learn');
            onCloseMobile();
          }}
          className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-[#F1F5FB] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 rounded"
        >
          ENEM Master AI
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu lateral"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-[#232E42] dark:text-slate-300 dark:hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Navigation + Compact Performance + Exam Filters */}
      <div className="flex flex-1 flex-col overflow-y-auto px-4 py-5">
        {/* Single Unified Navigation Hub: PLANEJAMENTO + ESTUDAR + PRATICAR */}
        <nav
          aria-label="Navegação principal"
          className="space-y-4 border-b border-slate-200 pb-4 dark:border-[#1E2738]"
        >
          {/* Bloco 1: PLANEJAMENTO */}
          <div data-testid="sidebar-group-planning">
            <h2 className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 uppercase mb-1.5">
              Planejamento
            </h2>
            <div className="space-y-1">
              {planningNav.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={item.testId}
                    onClick={() => {
                      onChangeView(item.id);
                      onCloseMobile();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                      isActive
                        ? 'border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-white'
                        : 'border-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#141C2B] dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-400 dark:text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold truncate">{item.label}</span>
                        <span
                          className={`font-mono text-[11px] font-medium tabular-nums shrink-0 ${item.metricClassName}`}
                        >
                          {item.rightMetric}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bloco 2: ESTUDAR */}
          <div data-testid="sidebar-group-study">
            <h2 className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 uppercase mb-1.5">
              Estudar
            </h2>
            <button
              type="button"
              data-testid="sidebar-nav-learn"
              onClick={() => {
                onChangeView('learn');
                onCloseMobile();
              }}
              aria-current={activeView === 'learn' ? 'page' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                activeView === 'learn'
                  ? 'border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-white'
                  : 'border-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#141C2B] dark:hover:text-white'
              }`}
            >
              <Brain
                className={`h-4 w-4 shrink-0 ${
                  activeView === 'learn'
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-400 dark:text-slate-400'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold truncate">Trilhas de Domínio</span>
                  {masteredCount > 0 && (
                    <span className="font-mono text-[11px] font-medium tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                      {masteredXp} XP
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {masteredCount > 0
                    ? `${masteredCount} ${masteredCount === 1 ? 'tema concluído' : 'temas concluídos'}`
                    : 'Aprender conteúdo'}
                </div>
              </div>
            </button>
          </div>

          {/* Bloco 3: PRATICAR */}
          <div data-testid="sidebar-group-practice">
            <h2 className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 uppercase mb-1.5">
              Praticar
            </h2>
            <div className="space-y-1">
              {practiceNav.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={item.testId}
                    onClick={() => {
                      onChangeView(item.id);
                      onCloseMobile();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                      isActive
                        ? 'border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-white'
                        : 'border-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#141C2B] dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-400 dark:text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold truncate">{item.label}</span>
                        {typeof item.badge === 'number' && (
                          <span
                            data-testid="sidebar-errors-count"
                            className="font-mono text-[11px] font-medium tabular-nums text-sky-600 dark:text-sky-400 shrink-0"
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Compact Performance Summary: ONLY Ofensiva & Aproveitamento (TRI block removed) */}
        <section
          aria-label="Resumo de ritmo"
          data-testid="sidebar-compact-stats"
          className="border-b border-slate-200 py-5 dark:border-[#1E2738]"
        >
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-[#1E2738] dark:bg-[#111725]">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <Flame
                  className={`h-3.5 w-3.5 shrink-0 ${
                    streak > 0
                      ? 'text-amber-500 dark:text-amber-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>Ofensiva</span>
              </div>
              <div
                data-testid="streak-count"
                className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums"
              >
                {streak}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-[#1E2738] dark:bg-[#111725]">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <TrendingUp
                  className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400"
                  aria-hidden="true"
                />
                <span>Aproveit.</span>
              </div>
              <div
                data-testid="accuracy-percent"
                className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums"
              >
                {totalAnswered > 0 ? `${accuracyPercent}%` : '—'}
              </div>
            </div>
          </div>

          {totalAnswered > 0 && (
            <p className="mt-2.5 px-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {totalAnswered}{' '}
              {totalAnswered === 1 ? 'questão respondida' : 'questões respondidas'}
            </p>
          )}
        </section>

        {/* Contextual Exam-Mode Filters (Modo Sniper + Edição/Área/TRI) */}
        {activeView === 'exam' ? (
          <>
            <section
              aria-label="Modo Sniper"
              className="border-b border-slate-200 py-5 dark:border-[#1E2738]"
            >
              <button
                type="button"
                onClick={onToggleSniperMode}
                aria-pressed={sniperMode}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                  sniperMode
                    ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-400/50 dark:bg-amber-500/12 dark:text-amber-100'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 dark:border-[#232E42] dark:bg-[#111725] dark:text-slate-200 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Crosshair
                    className={`h-4 w-4 shrink-0 ${
                      sniperMode
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold leading-tight whitespace-nowrap">
                      Modo Sniper
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Temas de maior incidência
                    </div>
                  </div>
                </div>

                <span
                  className={`font-mono text-xs font-medium whitespace-nowrap shrink-0 ${
                    sniperMode
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {sniperMode ? 'Ativo' : 'Off'}
                </span>
              </button>
            </section>

            <section aria-label="Filtros de questões" className="pt-5 space-y-5 flex-1">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Filtros do Simulado
                </h2>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Limpar
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="exam-year-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2"
                >
                  Edição do ENEM
                </label>
                <select
                  id="exam-year-select"
                  value={selectedYear}
                  onChange={(e) => onSelectYear(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-[#232E42] dark:bg-[#111725] dark:text-slate-100 dark:focus:border-sky-400"
                >
                  {exams.map((exam) => (
                    <option
                      key={exam.year}
                      value={exam.year}
                      className="bg-white text-slate-900 dark:bg-[#111725] dark:text-slate-100"
                    >
                      {exam.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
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
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                          isActive
                            ? 'bg-sky-50 text-sky-900 font-medium dark:bg-sky-500/15 dark:text-sky-200'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#141C2B] dark:hover:text-white'
                        }`}
                      >
                        <span className="truncate">{DISCIPLINE_LABELS[discipline]}</span>
                        {isActive && (
                          <span className="font-mono text-xs text-sky-600 dark:text-sky-400 tabular-nums shrink-0 ml-2">
                            {questionCountInFilter}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                  Nível TRI
                </span>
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
                        className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                          isActive
                            ? 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-400/60 dark:bg-sky-500/15 dark:text-sky-100'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-[#202A3C] dark:bg-[#111725] dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white'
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
          <section className="pt-5 flex-1 px-1">
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {activeView === 'syllabus'
                ? 'Acompanhe todos os conteúdos do ENEM, priorize os temas 80/20 de alta incidência e salte direto para a teoria ou questões oficiais.'
                : activeView === 'schedule'
                  ? 'Ajuste seu curso alvo no SISU e sua disponibilidade real para receber missões diárias leves sem sobrecarga.'
                  : activeView === 'learn'
                    ? 'Conclua as 4 etapas de cada assunto para registrar no seu Histórico de Domínio e saltar para questões oficiais.'
                    : activeView === 'topic'
                      ? 'Treine questões oficiais filtradas por tema com diagnóstico cirúrgico imediato a cada resposta.'
                      : 'Refaça as questões salvas no Caderno de Erros para consolidar os conceitos e neutralizar distratores.'}
            </p>
          </section>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent full-height sidebar */}
      <aside
        aria-label="Barra lateral de navegação e desempenho"
        className="hidden lg:block w-[272px] shrink-0 border-r border-slate-200 bg-white dark:border-[#1E2738] dark:bg-[#0E1420]"
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs dark:bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Barra lateral de navegação e desempenho"
            className="relative z-10 w-[292px] max-w-[85vw] border-r border-slate-200 bg-white shadow-2xl dark:border-[#1E2738] dark:bg-[#0E1420]"
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
