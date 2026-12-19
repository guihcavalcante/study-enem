import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Flame,
  RotateCcw,
  Search,
  Sparkles,
  Target,
} from 'lucide-react';
import { AREA_SHORT_LABELS, KNOWLEDGE_AREAS_ORDER } from '../utils/masteryEngine';
import {
  ENEM_SYLLABUS,
  SUB_DISCIPLINE_ORDER_BY_AREA,
  calculateSyllabusProgress,
  findMatchingSyllabusTopicIds,
} from '../utils/syllabusEngine';
import { normalizeText } from '../utils/topicEngine';
import type {
  ConcreteDiscipline,
  MasteredTopicEntry,
  SyllabusTopic,
} from '../types/enem';

interface SyllabusViewProps {
  completedTopicIds: ReadonlySet<string>;
  masteredTopics: MasteredTopicEntry[];
  indexQuestionCounts: Record<string, number>;
  isIndexLoaded: boolean;
  onToggleTopic: (topicId: string) => void;
  onLearnTopic: (topic: string, area: ConcreteDiscipline) => void;
  onPracticeTopic: (topic: string) => void;
}

type AreaFilter = 'all' | ConcreteDiscipline;

const AREA_FILTERS: Array<{ id: AreaFilter; label: string }> = [
  { id: 'all', label: 'Todas as Áreas' },
  { id: 'matematica', label: 'Matemática' },
  { id: 'ciencias-natureza', label: 'Natureza' },
  { id: 'ciencias-humanas', label: 'Humanas' },
  { id: 'linguagens', label: 'Linguagens' },
];

export function SyllabusView({
  completedTopicIds,
  masteredTopics,
  indexQuestionCounts,
  isIndexLoaded,
  onToggleTopic,
  onLearnTopic,
  onPracticeTopic,
}: SyllabusViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState<AreaFilter>('all');
  const [onlyHighIncidence, setOnlyHighIncidence] = useState(false);
  const [onlyPending, setOnlyPending] = useState(false);

  const progress = useMemo(
    () => calculateSyllabusProgress(completedTopicIds),
    [completedTopicIds]
  );

  // Quais tópicos do Edital também já foram concluídos via Trilhas de Domínio
  const masteredMatchedIds = useMemo(() => {
    const set = new Set<string>();
    for (const entry of masteredTopics) {
      for (const id of findMatchingSyllabusTopicIds(entry.topic)) {
        set.add(id);
      }
    }
    return set;
  }, [masteredTopics]);

  const normalizedQuery = useMemo(() => normalizeText(searchQuery), [searchQuery]);

  const filteredTopics = useMemo(() => {
    return ENEM_SYLLABUS.filter((topic) => {
      if (areaFilter !== 'all' && topic.area !== areaFilter) return false;
      if (onlyHighIncidence && !topic.highIncidence) return false;
      if (onlyPending && completedTopicIds.has(topic.id)) return false;

      if (normalizedQuery) {
        const haystack = normalizeText(
          `${topic.title} ${topic.subDisciplineLabel} ${topic.searchQuery} ${topic.indexAliases.join(' ')}`
        );
        if (!haystack.includes(normalizedQuery)) return false;
      }

      return true;
    });
  }, [areaFilter, onlyHighIncidence, onlyPending, completedTopicIds, normalizedQuery]);

  // Agrupamento Área -> Sub-disciplina preservando ordem pedagógica
  const groupedAreas = useMemo(() => {
    const areasToShow: ConcreteDiscipline[] =
      areaFilter === 'all' ? KNOWLEDGE_AREAS_ORDER : [areaFilter];

    return areasToShow
      .map((area) => {
        const subOrder = SUB_DISCIPLINE_ORDER_BY_AREA[area];
        const subGroups = subOrder
          .map((subId) => {
            const topics = filteredTopics.filter(
              (t) => t.area === area && t.subDiscipline === subId
            );
            if (topics.length === 0) return null;
            return {
              subId,
              label: topics[0].subDisciplineLabel,
              topics,
              stats: progress.bySubDiscipline[subId],
            };
          })
          .filter((g): g is NonNullable<typeof g> => g !== null);

        if (subGroups.length === 0) return null;

        return {
          area,
          label: AREA_SHORT_LABELS[area],
          stats: progress.byArea[area],
          subGroups,
        };
      })
      .filter((a): a is NonNullable<typeof a> => a !== null);
  }, [areaFilter, filteredTopics, progress]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    areaFilter !== 'all' ||
    onlyHighIncidence ||
    onlyPending;

  const handleResetFilters = () => {
    setSearchQuery('');
    setAreaFilter('all');
    setOnlyHighIncidence(false);
    setOnlyPending(false);
  };

  const renderTopicRow = (topic: SyllabusTopic) => {
    const isCompleted = completedTopicIds.has(topic.id);
    const syncedFromTrail = masteredMatchedIds.has(topic.id) && isCompleted;
    const officialCount = indexQuestionCounts[topic.id] ?? 0;

    return (
      <div
        key={topic.id}
        data-testid={`syllabus-row-${topic.id}`}
        className={`flex flex-col gap-3 px-4 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
          isCompleted
            ? 'bg-emerald-50/40 dark:bg-emerald-500/[0.04]'
            : 'hover:bg-slate-50/80 dark:hover:bg-[#141D2E]/60'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={isCompleted}
            aria-label={`Marcar "${topic.title}" como já estudei`}
            data-testid={`syllabus-check-${topic.id}`}
            onClick={() => onToggleTopic(topic.id)}
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
              isCompleted
                ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                : 'border-slate-300 bg-white hover:border-sky-500 dark:border-slate-600 dark:bg-[#111725] dark:hover:border-sky-400'
            }`}
          >
            {isCompleted && <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <button
                type="button"
                onClick={() => onToggleTopic(topic.id)}
                className={`text-left text-sm font-semibold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 rounded ${
                  isCompleted
                    ? 'text-slate-500 line-through decoration-slate-400/70 dark:text-slate-400 dark:decoration-slate-500/70'
                    : 'text-slate-900 hover:text-sky-700 dark:text-slate-100 dark:hover:text-sky-300'
                }`}
              >
                {topic.title}
              </button>

              {topic.highIncidence && (
                <span
                  data-testid="high-incidence-badge"
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300/90 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/12 dark:text-amber-300 whitespace-nowrap shrink-0"
                >
                  <Flame className="h-3 w-3 text-amber-500 dark:text-amber-400 shrink-0" aria-hidden="true" />
                  <span>Alta Incidência (Cai Muito)</span>
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span
                data-testid={`syllabus-count-${topic.id}`}
                className="font-mono tabular-nums text-sky-700 dark:text-sky-400"
              >
                {isIndexLoaded
                  ? `${officialCount} ${officialCount === 1 ? 'questão oficial' : 'questões oficiais'}`
                  : 'Carregando questões...'}
              </span>

              {isCompleted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {syncedFromTrail ? 'Já estudei (via Trilha)' : 'Já estudei'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Botões rápidos integrados com Trilhas de Domínio e Treino por Assunto */}
        <div className="flex items-center gap-2 pl-8 sm:pl-0 shrink-0">
          <button
            type="button"
            data-testid={`syllabus-learn-${topic.id}`}
            onClick={() => onLearnTopic(topic.searchQuery, topic.area)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-900 dark:border-[#253147] dark:bg-[#121927] dark:text-slate-200 dark:hover:border-sky-400/60 dark:hover:bg-sky-500/12 dark:hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <span>Aprender Teoria</span>
          </button>

          <button
            type="button"
            data-testid={`syllabus-practice-${topic.id}`}
            onClick={() => onPracticeTopic(topic.searchQuery)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 transition-colors hover:border-sky-300 hover:bg-sky-100 dark:border-sky-400/35 dark:bg-sky-500/12 dark:text-sky-200 dark:hover:border-sky-400 dark:hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
          >
            <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Praticar Questões</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Cabeçalho */}
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Edital &amp; Mapa de Incidência
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Checklist estruturado de todos os assuntos cobrados no ENEM, destacando os tópicos de
          maior retorno (Princípio 80/20) e conectado às questões oficiais do banco.
        </p>
      </header>

      {/* Painel de Cobertura do Edital */}
      <section
        aria-label="Progresso de domínio do edital"
        data-testid="syllabus-progress-summary"
        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2738] dark:bg-[#101624] space-y-5"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Progresso Geral */}
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Cobertura Geral
                </span>
                <div
                  data-testid="syllabus-overall-percent"
                  className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums"
                >
                  {progress.overall.percent}% do Edital Dominado
                </div>
              </div>
              <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                {progress.overall.completed}/{progress.overall.total} tópicos
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1A2334]"
              role="progressbar"
              aria-valuenow={progress.overall.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Porcentagem do edital dominado"
            >
              <div
                className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-400"
                style={{ width: `${progress.overall.percent}%` }}
              />
            </div>
          </div>

          {/* Progresso Alta Incidência 80/20 */}
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                  <Flame className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
                  <span>Princípio 80/20 (Alta Incidência)</span>
                </span>
                <div
                  data-testid="syllabus-high-incidence-percent"
                  className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums"
                >
                  {progress.highIncidence.percent}% dos Temas Prioritários
                </div>
              </div>
              <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                {progress.highIncidence.completed}/{progress.highIncidence.total} tópicos
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1A2334]"
              role="progressbar"
              aria-valuenow={progress.highIncidence.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Porcentagem dos temas de alta incidência dominados"
            >
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300 dark:bg-amber-400"
                style={{ width: `${progress.highIncidence.percent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Quebra compacta por Área do Conhecimento */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 dark:border-[#1A2336] sm:grid-cols-4">
          {KNOWLEDGE_AREAS_ORDER.map((area) => {
            const areaStat = progress.byArea[area];
            const isSelected = areaFilter === area;
            return (
              <button
                key={area}
                type="button"
                onClick={() => setAreaFilter((prev) => (prev === area ? 'all' : area))}
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                  isSelected
                    ? 'border-sky-300 bg-sky-50/70 dark:border-sky-400/50 dark:bg-sky-500/12'
                    : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-[#1E2738] dark:bg-[#121927] dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {AREA_SHORT_LABELS[area]}
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-sky-700 dark:text-sky-400 shrink-0">
                    {areaStat.percent}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1C2638]">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300 dark:bg-emerald-400"
                    style={{ width: `${areaStat.percent}%` }}
                  />
                </div>
                <div className="mt-1.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {areaStat.completed}/{areaStat.total} concluídos
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Barra de Filtros */}
      <section aria-label="Filtros do edital" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 min-w-0">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="syllabus-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar assunto ou matéria (ex: Eletrodinâmica, Era Vargas, Biologia)..."
              aria-label="Buscar assunto no edital do ENEM"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-[#253147] dark:bg-[#111725] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-sky-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="syllabus-filter-high-incidence"
              aria-pressed={onlyHighIncidence}
              onClick={() => setOnlyHighIncidence((prev) => !prev)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                onlyHighIncidence
                  ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-[#253147] dark:bg-[#111725] dark:text-slate-300 dark:hover:border-slate-500'
              }`}
            >
              <Flame className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>Alta Incidência (80/20)</span>
            </button>

            <button
              type="button"
              data-testid="syllabus-filter-pending"
              aria-pressed={onlyPending}
              onClick={() => setOnlyPending((prev) => !prev)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                onlyPending
                  ? 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-400/50 dark:bg-sky-500/15 dark:text-sky-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-[#253147] dark:bg-[#111725] dark:text-slate-300 dark:hover:border-slate-500'
              }`}
            >
              <span>Somente Pendentes</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Filtrar edital por Área do Conhecimento"
            className="flex flex-wrap items-center gap-1.5"
          >
            {AREA_FILTERS.map((tab) => {
              const isActive = areaFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`syllabus-area-tab-${tab.id}`}
                  onClick={() => setAreaFilter(tab.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-400/60 dark:bg-sky-500/15 dark:text-sky-100'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-[#202B3F] dark:bg-[#111725] dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              {filteredTopics.length} {filteredTopics.length === 1 ? 'tópico' : 'tópicos'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Limpar filtros</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Checklist Estruturado por Área e Sub-disciplina */}
      {groupedAreas.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-[#1E2738] dark:bg-[#101624]">
          <Sparkles
            className="mx-auto h-6 w-6 text-slate-400 dark:text-slate-500"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            Nenhum tópico encontrado com os filtros atuais
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Ajuste a busca ou limpe os filtros para visualizar novamente todo o edital oficial do
            ENEM.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Limpar filtros</span>
          </button>
        </div>
      ) : (
        <div data-testid="syllabus-checklist" className="space-y-6">
          {groupedAreas.map((areaGroup) => (
            <section
              key={areaGroup.area}
              aria-label={areaGroup.label}
              className="rounded-2xl border border-slate-200 bg-white dark:border-[#1E2738] dark:bg-[#101624] overflow-hidden"
            >
              {/* Cabeçalho da Área do Conhecimento */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-[#1E2738] dark:bg-[#121927]">
                <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  {areaGroup.label}
                </h2>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    {areaGroup.stats.completed}/{areaGroup.stats.total} dominados (
                    {areaGroup.stats.percent}%)
                  </span>
                </div>
              </div>

              {/* Sub-disciplinas */}
              <div className="divide-y divide-slate-200 dark:divide-[#1E2738]">
                {areaGroup.subGroups.map((sub) => (
                  <div key={sub.subId}>
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/35 px-5 py-2 dark:border-[#1A2336] dark:bg-[#0E1420]/70">
                      <h3 className="text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                        {sub.label}
                      </h3>
                      {sub.stats && (
                        <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {sub.stats.completed}/{sub.stats.total}
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-[#1A2336]">
                      {sub.topics.map(renderTopicRow)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
