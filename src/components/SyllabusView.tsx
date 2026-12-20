import { useMemo, useState } from 'react';
import { Check, Flame, RotateCcw, Search } from 'lucide-react';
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
  priorityAreas: readonly ConcreteDiscipline[];
  priorityLabel: string;
  indexQuestionCounts: Record<string, number>;
  isIndexLoaded: boolean;
  onToggleTopic: (topicId: string) => void;
  onLearnTopic: (topic: string, area: ConcreteDiscipline) => void;
  onPracticeTopic: (topic: string) => void;
}

type AreaFilter = 'all' | ConcreteDiscipline;

const AREA_FILTERS: Array<{ id: AreaFilter; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'matematica', label: 'Matemática' },
  { id: 'ciencias-natureza', label: 'Natureza' },
  { id: 'ciencias-humanas', label: 'Humanas' },
  { id: 'linguagens', label: 'Linguagens' },
];

export function SyllabusView({
  completedTopicIds,
  masteredTopics,
  priorityAreas,
  priorityLabel,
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
        className="group flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={isCompleted}
            aria-label={`Marcar "${topic.title}" como já estudei`}
            data-testid={`syllabus-check-${topic.id}`}
            onClick={() => onToggleTopic(topic.id)}
            className={`mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-md border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
              isCompleted
                ? 'animate-check-pop border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-[#0D0F13]'
                : 'border-[#D6D3CB] bg-white hover:border-indigo-500 dark:border-[#343C4B] dark:bg-[#171B22] dark:hover:border-indigo-400'
            }`}
          >
            {isCompleted && <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />}
          </button>

          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onToggleTopic(topic.id)}
              className={`text-left text-[14.5px] font-medium leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 rounded ${
                isCompleted
                  ? 'text-[#8C867C] line-through decoration-[#B9B4A9] dark:text-[#6E7789] dark:decoration-[#485063]'
                  : 'text-[#18181B] hover:text-indigo-700 dark:text-[#F4F5F7] dark:hover:text-indigo-300'
              }`}
            >
              {topic.title}
            </button>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
              <span
                data-testid={`syllabus-count-${topic.id}`}
                className="font-mono tabular-nums"
              >
                {isIndexLoaded
                  ? `${officialCount} ${officialCount === 1 ? 'questão' : 'questões'}`
                  : 'Carregando...'}
              </span>

              {topic.highIncidence && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    data-testid="high-incidence-badge"
                    className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400"
                  >
                    <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Alta incidência</span>
                  </span>
                </>
              )}

              {isCompleted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {syncedFromTrail ? 'Concluído via trilha' : 'Estudado'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Clean minimal inline actions */}
        <div className="flex items-center gap-1.5 pl-8 sm:pl-0 shrink-0">
          <button
            type="button"
            data-testid={`syllabus-learn-${topic.id}`}
            onClick={() => onLearnTopic(topic.searchQuery, topic.area)}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] dark:text-[#98A1B3] dark:hover:bg-[#1D222C] dark:hover:text-[#F4F5F7] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            Aprender
          </button>

          <button
            type="button"
            data-testid={`syllabus-practice-${topic.id}`}
            onClick={() => onPracticeTopic(topic.searchQuery)}
            className="rounded-lg border border-[#E7E5DF] bg-[#F8F7F4] px-2.5 py-1.5 text-xs font-semibold text-[#18181B] transition-colors hover:border-indigo-400/60 hover:bg-indigo-50 hover:text-indigo-700 dark:border-[#252B36] dark:bg-[#171B22] dark:text-[#E5E8EF] dark:hover:border-indigo-400/50 dark:hover:bg-indigo-500/12 dark:hover:text-indigo-300 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            Praticar
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="animate-stage-enter mx-auto max-w-4xl space-y-8 pb-6">
      {/* Calm Header + Inline Progress Track */}
      <header className="space-y-5">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B] sm:text-[2rem] sm:leading-tight dark:text-[#F4F5F7]">
            Edital Completo
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
            Todos os assuntos do ENEM organizados por matéria, com destaque de alta incidência e
            sincronização automática com sua rotina e revisões.
          </p>
        </div>

        <section
          aria-label="Progresso de domínio do edital"
          data-testid="syllabus-progress-summary"
          className="space-y-2.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span
                data-testid="syllabus-overall-percent"
                className="font-display text-sm font-semibold text-[#18181B] tabular-nums dark:text-[#F4F5F7]"
              >
                {progress.overall.percent}% do edital dominado
              </span>
              <span className="font-mono text-[#78716C] tabular-nums dark:text-[#8E96A8]">
                {progress.overall.completed}/{progress.overall.total} tópicos
              </span>
            </div>

            <span
              data-testid="syllabus-high-incidence-percent"
              className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-amber-700 dark:text-amber-400"
            >
              <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                80/20: {progress.highIncidence.percent}% ({progress.highIncidence.completed}/
                {progress.highIncidence.total})
              </span>
            </span>
          </div>

          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7E5DF] dark:bg-[#1E222B]"
            role="progressbar"
            aria-valuenow={progress.overall.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Porcentagem do edital dominado"
          >
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300 dark:bg-indigo-400"
              style={{ width: `${progress.overall.percent}%` }}
            />
          </div>
        </section>
      </header>

      {/* Minimal Filter Bar */}
      <section aria-label="Filtros do edital" className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 min-w-0">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C867C] dark:text-[#6E7789]"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="syllabus-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar por assunto ou matéria..."
              aria-label="Buscar assunto no edital do ENEM"
              className="h-10 w-full rounded-xl border border-[#E7E5DF] bg-white pl-10 pr-4 text-sm text-[#18181B] placeholder:text-[#8C867C] focus:border-indigo-500 focus:outline-none dark:border-[#222731] dark:bg-[#13161C] dark:text-[#F4F5F7] dark:placeholder:text-[#6E7789] dark:focus:border-indigo-400"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="syllabus-filter-high-incidence"
              aria-pressed={onlyHighIncidence}
              onClick={() => setOnlyHighIncidence((prev) => !prev)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                onlyHighIncidence
                  ? 'border-amber-400/70 bg-amber-50 text-amber-900 dark:border-amber-400/50 dark:bg-amber-500/12 dark:text-amber-200'
                  : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#98A1B3] dark:hover:border-[#343C4B] dark:hover:text-[#F4F5F7]'
              }`}
            >
              <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>Alta incidência</span>
            </button>

            <button
              type="button"
              data-testid="syllabus-filter-pending"
              aria-pressed={onlyPending}
              onClick={() => setOnlyPending((prev) => !prev)}
              className={`inline-flex h-10 items-center rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                onlyPending
                  ? 'border-indigo-500/60 bg-indigo-50 text-indigo-900 dark:border-indigo-400/55 dark:bg-indigo-500/15 dark:text-indigo-200'
                  : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#98A1B3] dark:hover:border-[#343C4B] dark:hover:text-[#F4F5F7]'
              }`}
            >
              Pendentes
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Filtrar edital por Área do Conhecimento"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#EFECE6]/80 p-1 dark:bg-[#14171F]"
          >
            {AREA_FILTERS.map((tab) => {
              const isActive = areaFilter === tab.id;
              const pct = tab.id !== 'all' ? progress.byArea[tab.id].percent : null;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`syllabus-area-tab-${tab.id}`}
                  onClick={() => setAreaFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-[#18181B] shadow-2xs dark:bg-[#1E232E] dark:text-[#F4F5F7]'
                      : 'text-[#57534E] hover:text-[#18181B] dark:text-[#98A1B3] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {pct !== null && pct > 0 && (
                    <span className="font-mono text-[10px] tabular-nums text-emerald-700 dark:text-emerald-400">
                      {pct}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#78716C] dark:text-[#8E96A8]">
            <span className="font-mono tabular-nums">
              {filteredTopics.length} {filteredTopics.length === 1 ? 'tópico' : 'tópicos'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Limpar</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Editorial Hairline Checklist Grouped by Area & Sub-discipline */}
      {groupedAreas.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-12 text-center dark:border-[#1E222B] dark:bg-[#13161C]">
          <h2 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
            Nenhum tópico encontrado com esses filtros
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-xs text-[#78716C] dark:text-[#8E96A8]">
            Limpe os filtros para visualizar novamente todo o edital oficial do ENEM.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Limpar filtros</span>
          </button>
        </div>
      ) : (
        <div data-testid="syllabus-checklist" className="space-y-8">
          {groupedAreas.map((areaGroup) => (
            <section
              key={areaGroup.area}
              aria-label={areaGroup.label}
              className="rounded-2xl border border-[#E7E5DF] bg-white px-5 py-5 sm:px-6 dark:border-[#1E222B] dark:bg-[#13161C]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFECE6] pb-3.5 dark:border-[#1E222B]">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h2 className="font-display text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
                    {areaGroup.label}
                  </h2>
                  {priorityAreas.includes(areaGroup.area) && (
                    <span
                      data-testid={`syllabus-priority-${areaGroup.area}`}
                      className="text-xs font-medium text-indigo-600 dark:text-indigo-400"
                    >
                      · Prioridade ({priorityLabel})
                    </span>
                  )}
                </div>
                <span className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8]">
                  {areaGroup.stats.completed}/{areaGroup.stats.total} ({areaGroup.stats.percent}%)
                </span>
              </div>

              <div className="divide-y divide-[#EFECE6] dark:divide-[#1E222B]">
                {areaGroup.subGroups.map((sub) => (
                  <div key={sub.subId} className="pt-4 pb-1 first:pt-4">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-[#78716C] dark:text-[#8E96A8]">
                        {sub.label}
                      </h3>
                      {sub.stats && (
                        <span className="font-mono text-[11px] tabular-nums text-[#A8A29E] dark:text-[#5A6273]">
                          {sub.stats.completed}/{sub.stats.total}
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-[#F4F2ED] dark:divide-[#1A1E26]">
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
