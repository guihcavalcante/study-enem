import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Brain,
  CheckCircle2,
  Compass,
  Layers,
  Lightbulb,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import {
  evaluateFeynmanExplanationWithGemini,
  generateMasteryTrailWithGemini,
  loadSemanticIndex,
  readCachedMasteryLesson,
} from '../utils/enemClient';
import {
  AREA_SHORT_LABELS,
  KNOWLEDGE_AREAS_ORDER,
  calculateMasteryXp,
  calculateTotalMasteryXp,
  groupHighIncidenceTopicsByArea,
  makeMasteryTopicKey,
} from '../utils/masteryEngine';
import {
  buildTopicCatalog,
  filterAutocompleteSuggestions,
  querySemanticIndex,
} from '../utils/semanticIndex';
import { DISCIPLINE_LABELS } from '../utils/triEngine';
import type {
  ConcreteDiscipline,
  FeynmanEvaluation,
  IndexedTopicSummary,
  MasteredTopicEntry,
  MasteryTrail,
  RecallLetter,
  SemanticIndexDocument,
} from '../types/enem';

interface LearnMasterViewProps {
  masteredTopics: MasteredTopicEntry[];
  onTopicMastered: (entry: MasteredTopicEntry) => void;
  onPracticeOfficialTopic: (topic: string) => void;
  onOpenAiModal?: () => void;
}

type StageNumber = 1 | 2 | 3 | 4;
type AreaFilter = 'all' | ConcreteDiscipline;

const STAGE_META: Array<{ step: StageNumber; label: string; shortLabel: string }> = [
  { step: 1, label: 'Mapa Mental & Intuição', shortLabel: 'Intuição' },
  { step: 2, label: 'Pilares sem Decoreba', shortLabel: 'Pilares' },
  { step: 3, label: 'Recuperação Ativa', shortLabel: 'Check-up' },
  { step: 4, label: 'Ponte para a Prova', shortLabel: 'Domínio' },
];

const AREA_TABS: Array<{ id: AreaFilter; label: string }> = [
  { id: 'all', label: 'Todas as Áreas' },
  { id: 'matematica', label: 'Matemática' },
  { id: 'ciencias-natureza', label: 'Natureza' },
  { id: 'ciencias-humanas', label: 'Humanas' },
  { id: 'linguagens', label: 'Linguagens' },
];

export function LearnMasterView({
  masteredTopics,
  onTopicMastered,
  onPracticeOfficialTopic,
  onOpenAiModal,
}: LearnMasterViewProps) {
  // Índice Semântico Oficial (./enem-index.json)
  const [semanticIndex, setSemanticIndex] = useState<SemanticIndexDocument | null>(null);

  // Seletor de Assunto Inteligente
  const [queryInput, setQueryInput] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [areaFilter, setAreaFilter] = useState<AreaFilter>('all');

  // Estado da Trilha de Domínio (4 Etapas)
  const [requestedTopic, setRequestedTopic] = useState<string | null>(null);
  const [trail, setTrail] = useState<MasteryTrail | null>(null);
  const [loadedFromCache, setLoadedFromCache] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [currentStage, setCurrentStage] = useState<StageNumber>(1);

  // Etapa 3: Check-up de Recuperação Ativa + Técnica de Feynman
  const [recallAnswers, setRecallAnswers] = useState<Record<string, RecallLetter>>({});
  const [feynmanText, setFeynmanText] = useState('');
  const [feynmanEval, setFeynmanEval] = useState<FeynmanEvaluation | null>(null);
  const [isEvaluatingFeynman, setIsEvaluatingFeynman] = useState(false);
  const [feynmanError, setFeynmanError] = useState<string | null>(null);

  // Etapa 4: Registro de XP/Domínio
  const [awardedEntry, setAwardedEntry] = useState<MasteredTopicEntry | null>(null);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const stageTopRef = useRef<HTMLDivElement | null>(null);
  const requestIdRef = useRef(0);

  // Carrega ./enem-index.json silenciosamente ao montar
  useEffect(() => {
    let active = true;
    loadSemanticIndex()
      .then((doc) => {
        if (active && doc) setSemanticIndex(doc);
      })
      .catch(() => {
        // Fallback estático de temas de alta incidência já cobre ausência de índice
      });
    return () => {
      active = false;
    };
  }, []);

  // Fecha autocomplete ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const topicCatalog = useMemo<IndexedTopicSummary[]>(
    () => (semanticIndex ? buildTopicCatalog(semanticIndex.items) : []),
    [semanticIndex]
  );

  const autocompleteSuggestions = useMemo<IndexedTopicSummary[]>(
    () => filterAutocompleteSuggestions(topicCatalog, queryInput, 8),
    [topicCatalog, queryInput]
  );

  const topicsByArea = useMemo(
    () => groupHighIncidenceTopicsByArea(topicCatalog, 6),
    [topicCatalog]
  );

  const masteredByKey = useMemo(() => {
    const map = new Map<string, MasteredTopicEntry>();
    for (const item of masteredTopics) {
      map.set(item.topicKey, item);
    }
    return map;
  }, [masteredTopics]);

  const totalXp = useMemo(() => calculateTotalMasteryXp(masteredTopics), [masteredTopics]);

  const scrollToStageTop = useCallback(() => {
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }, []);

  const resetTrailInteractions = useCallback(() => {
    setCurrentStage(1);
    setRecallAnswers({});
    setFeynmanText('');
    setFeynmanEval(null);
    setFeynmanError(null);
    setIsEvaluatingFeynman(false);
    setAwardedEntry(null);
  }, []);

  const launchMasteryTrail = useCallback(
    async (
      rawTopic: string,
      disciplineHint?: ConcreteDiscipline,
      forceRefresh = false
    ) => {
      const cleaned = rawTopic.trim();
      if (!cleaned) return;

      const reqId = ++requestIdRef.current;
      setQueryInput(cleaned);
      setRequestedTopic(cleaned);
      setIsDropdownOpen(false);
      setHighlightedIndex(-1);
      searchInputRef.current?.blur();
      setGenerationError(null);
      resetTrailInteractions();

      // Cache inteligente instantâneo no localStorage (zero consumo de cota da API)
      if (!forceRefresh) {
        const cached = readCachedMasteryLesson(cleaned);
        if (cached) {
          setTrail(cached);
          setLoadedFromCache(true);
          setIsGenerating(false);
          return;
        }
      }

      setLoadedFromCache(false);
      setIsGenerating(true);
      setTrail(null);

      try {
        const generated = await generateMasteryTrailWithGemini(cleaned, disciplineHint, {
          forceRefresh,
        });
        if (reqId !== requestIdRef.current) return;
        setTrail(generated);
      } catch (err: unknown) {
        if (reqId !== requestIdRef.current) return;
        setGenerationError(
          err instanceof Error
            ? err.message
            : 'Não foi possível gerar a trilha de domínio agora. Tente novamente.'
        );
      } finally {
        if (reqId === requestIdRef.current) {
          setIsGenerating(false);
        }
      }
    },
    [resetTrailInteractions]
  );

  const handleBackToSelector = () => {
    requestIdRef.current += 1;
    setRequestedTopic(null);
    setTrail(null);
    setLoadedFromCache(false);
    setIsGenerating(false);
    setGenerationError(null);
    resetTrailInteractions();
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isDropdownOpen && highlightedIndex >= 0 && autocompleteSuggestions[highlightedIndex]) {
      const chosen = autocompleteSuggestions[highlightedIndex];
      void launchMasteryTrail(chosen.topic, chosen.area);
      return;
    }
    void launchMasteryTrail(queryInput);
  };

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!isDropdownOpen || autocompleteSuggestions.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % autocompleteSuggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev <= 0 ? autocompleteSuggestions.length - 1 : prev - 1
      );
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsDropdownOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const handleSelectRecallOption = (questionId: string, letter: RecallLetter) => {
    setRecallAnswers((prev) => {
      if (prev[questionId]) return prev; // Resposta travada após feedback imediato
      return { ...prev, [questionId]: letter };
    });
  };

  const handleEvaluateFeynman = async (event: FormEvent) => {
    event.preventDefault();
    if (!trail || !feynmanText.trim() || isEvaluatingFeynman) return;

    setIsEvaluatingFeynman(true);
    setFeynmanError(null);

    try {
      const result = await evaluateFeynmanExplanationWithGemini({
        topic: trail.topic,
        discipline: trail.discipline,
        prompt: trail.stage3.feynmanPrompt,
        studentExplanation: feynmanText,
      });
      setFeynmanEval(result);
    } catch (err: unknown) {
      setFeynmanError(
        err instanceof Error
          ? err.message
          : 'Não foi possível avaliar sua explicação agora. Tente novamente.'
      );
    } finally {
      setIsEvaluatingFeynman(false);
    }
  };

  const recallQuestions = trail?.stage3.recallQuestions ?? [];
  const answeredRecallCount = recallQuestions.filter((q) => Boolean(recallAnswers[q.id])).length;
  const allRecallAnswered =
    recallQuestions.length === 0 || answeredRecallCount >= recallQuestions.length;
  const recallCorrectCount = recallQuestions.filter(
    (q) => recallAnswers[q.id] === q.correctLetter
  ).length;

  const handleCompleteMastery = () => {
    if (!trail) return;
    const topicName = requestedTopic?.trim() || trail.topic;
    const feynmanDone = Boolean(feynmanEval);
    const xpEarned = calculateMasteryXp(recallCorrectCount, feynmanDone);
    const entry: MasteredTopicEntry = {
      topicKey: makeMasteryTopicKey(topicName),
      topic: topicName,
      discipline: trail.discipline,
      xpEarned,
      recallScore: recallCorrectCount,
      feynmanCompleted: feynmanDone,
      feynmanSolid: feynmanEval?.status === 'solid',
      masteredAt: Date.now(),
    };
    setAwardedEntry(entry);
    onTopicMastered(entry);
    setCurrentStage(4);
    scrollToStageTop();
  };

  const handleGoToStage = (target: StageNumber) => {
    if (target === 4 && !awardedEntry) {
      if (!allRecallAnswered) return;
      handleCompleteMastery();
      return;
    }
    setCurrentStage(target);
    scrollToStageTop();
  };

  // Quantidade real de questões oficiais no índice para o tema atual (para a Ponte da Etapa 4)
  const officialQuestionCountForActiveTopic = useMemo(() => {
    if (!semanticIndex || !requestedTopic) return null;
    const matches = querySemanticIndex(semanticIndex.items, requestedTopic);
    return matches.length > 0 ? matches.length : null;
  }, [semanticIndex, requestedTopic]);

  const visibleAreas: ConcreteDiscipline[] =
    areaFilter === 'all' ? KNOWLEDGE_AREAS_ORDER : [areaFilter];

  const showAutocomplete = isDropdownOpen && autocompleteSuggestions.length > 0;
  const progressPercent = currentStage * 25;

  return (
    <div ref={stageTopRef} className="mx-auto max-w-4xl space-y-6 scroll-mt-20">
      {/* =================================================================== */}
      {/* VIEW A: SELETOR DE ASSUNTO INTELIGENTE (antes de abrir uma trilha) */}
      {/* =================================================================== */}
      {!requestedTopic && (
        <>
          <section aria-label="Aprender e Dominar" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Aprender &amp; Dominar
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
                  Escolha qualquer assunto do ENEM para construir domínio real em 4 etapas — da
                  intuição sem jargão à recuperação ativa e Técnica de Feynman — antes de partir
                  para as questões oficiais.
                </p>
              </div>

              {masteredTopics.length > 0 && (
                <div
                  data-testid="mastery-xp-summary"
                  className="flex items-center gap-3 self-start sm:self-auto rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3.5 py-2 shrink-0"
                >
                  <Award className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <div className="text-xs leading-tight">
                    <div className="font-mono font-semibold text-emerald-300 tabular-nums">
                      {totalXp} XP
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {masteredTopics.length}{' '}
                      {masteredTopics.length === 1 ? 'assunto dominado' : 'assuntos dominados'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Barra de Pesquisa + Autocomplete conectada ao enem-index.json */}
            <div ref={searchContainerRef} className="relative">
              <form
                onSubmit={handleFormSubmit}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch"
              >
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    role="combobox"
                    aria-expanded={showAutocomplete}
                    aria-controls="learn-autocomplete-listbox"
                    aria-autocomplete="list"
                    data-testid="learn-topic-input"
                    value={queryInput}
                    onFocus={() => {
                      if (topicCatalog.length > 0) setIsDropdownOpen(true);
                    }}
                    onChange={(e) => {
                      setQueryInput(e.target.value);
                      setHighlightedIndex(-1);
                      if (topicCatalog.length > 0) setIsDropdownOpen(true);
                    }}
                    onKeyDown={handleInputKeyDown}
                    placeholder='Ex: "Progressão Aritmética", "Eletroquímica", "Era Vargas", "Figuras de Linguagem"...'
                    aria-label="Digite o assunto do ENEM que você quer aprender e dominar"
                    className="h-12 w-full rounded-xl border border-[#253147] bg-[#111725] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!queryInput.trim()}
                  data-testid="learn-topic-submit"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:bg-[#1C2638] disabled:text-slate-500 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
                >
                  <Brain className="h-4 w-4" aria-hidden="true" />
                  <span>Iniciar Trilha</span>
                </button>
              </form>

              {showAutocomplete && (
                <div
                  id="learn-autocomplete-listbox"
                  role="listbox"
                  data-testid="learn-autocomplete-list"
                  aria-label="Assuntos reais do ENEM disponíveis para estudo"
                  className="absolute left-0 right-0 sm:right-[156px] top-[54px] z-20 overflow-hidden rounded-xl border border-[#26344D] bg-[#0F1624] shadow-2xl"
                >
                  <div className="divide-y divide-[#1A2336] max-h-72 overflow-y-auto">
                    {autocompleteSuggestions.map((item, idx) => {
                      const isHighlighted = idx === highlightedIndex;
                      const isMastered = masteredByKey.has(makeMasteryTopicKey(item.topic));
                      return (
                        <button
                          key={item.topic}
                          type="button"
                          role="option"
                          aria-selected={isHighlighted}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            void launchMasteryTrail(item.topic, item.area);
                          }}
                          onMouseEnter={() => setHighlightedIndex(idx)}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                            isHighlighted
                              ? 'bg-sky-500/15 text-white'
                              : 'text-slate-200 hover:bg-[#151F32]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium truncate">{item.topic}</span>
                              {isMastered && (
                                <CheckCircle2
                                  className="h-3.5 w-3.5 text-emerald-400 shrink-0"
                                  aria-label="Assunto já dominado"
                                />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {AREA_SHORT_LABELS[item.area]} · {item.minYear}–{item.maxYear}
                            </div>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-sky-300 shrink-0">
                            {item.count} {item.count === 1 ? 'questão' : 'questões'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Assuntos já Dominados (acesso rápido para revisar ou ir direto às questões) */}
          {masteredTopics.length > 0 && (
            <section
              aria-label="Seus assuntos dominados"
              data-testid="mastered-topics-section"
              className="rounded-2xl border border-[#1E2738] bg-[#101624] p-5 space-y-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">Dominados recentemente</h2>
                <span className="font-mono text-xs tabular-nums text-emerald-400">
                  {masteredTopics.length} {masteredTopics.length === 1 ? 'tema' : 'temas'} ·{' '}
                  {totalXp} XP
                </span>
              </div>

              <div className="divide-y divide-[#1A2336]">
                {masteredTopics.slice(0, 4).map((entry) => (
                  <div
                    key={entry.topicKey}
                    className="flex flex-col gap-2 py-2.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">{entry.topic}</div>
                        <div className="text-[11px] text-slate-400">
                          {AREA_SHORT_LABELS[entry.discipline]} · +{entry.xpEarned} XP
                          {entry.feynmanCompleted ? ' · Feynman concluído' : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void launchMasteryTrail(entry.topic, entry.discipline)}
                        className="rounded-lg border border-[#253147] bg-[#131B2B] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
                      >
                        Revisar trilha
                      </button>
                      <button
                        type="button"
                        onClick={() => onPracticeOfficialTopic(entry.topic)}
                        className="rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1.5 text-xs font-medium text-sky-200 transition-colors hover:border-sky-400 hover:text-white whitespace-nowrap"
                      >
                        Questões ENEM
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Temas de Maior Incidência Organizados por Área do Conhecimento */}
          <section
            aria-label="Temas de maior incidência por área do conhecimento"
            className="space-y-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Temas de maior incidência no ENEM
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {semanticIndex
                    ? `Sincronizado com ${semanticIndex.totalQuestions} questões oficiais pré-classificadas.`
                    : 'Selecione qualquer assunto para iniciar a trilha cognitiva.'}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Filtrar temas por Área do Conhecimento"
                className="flex flex-wrap items-center gap-1.5"
              >
                {AREA_TABS.map((tab) => {
                  const isActive = areaFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setAreaFilter(tab.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                          : 'border-[#202B3F] bg-[#111725] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4" data-testid="learn-areas-grid">
              {visibleAreas.map((area) => {
                const items = topicsByArea[area];
                return (
                  <div
                    key={area}
                    className="rounded-2xl border border-[#1E2738] bg-[#101624] p-5 space-y-3.5"
                  >
                    <div className="flex items-baseline justify-between gap-2 border-b border-[#1A2336] pb-2.5">
                      <h3 className="font-display text-sm font-semibold text-white">
                        {AREA_SHORT_LABELS[area]}
                      </h3>
                      <span className="text-[11px] text-slate-400">
                        Alta incidência na prova
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((item) => {
                        const mastered = masteredByKey.get(makeMasteryTopicKey(item.topic));
                        return (
                          <button
                            key={`${area}-${item.topic}`}
                            type="button"
                            onClick={() => void launchMasteryTrail(item.topic, item.area)}
                            className={`group flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                              mastered
                                ? 'border-emerald-500/35 bg-emerald-500/8 hover:border-emerald-400/60'
                                : 'border-[#202B3F] bg-[#131B2B] hover:border-sky-400/60 hover:bg-[#172136]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-medium text-slate-100 group-hover:text-white truncate">
                                  {item.topic}
                                </span>
                                {mastered && (
                                  <CheckCircle2
                                    className="h-3.5 w-3.5 text-emerald-400 shrink-0"
                                    aria-label="Dominado"
                                  />
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                                {item.count > 0 ? (
                                  <span className="font-mono tabular-nums text-sky-400">
                                    {item.count} {item.count === 1 ? 'questão' : 'questões'} ENEM
                                  </span>
                                ) : (
                                  <span>Trilha em 4 etapas</span>
                                )}
                                {mastered && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-emerald-300 font-medium">Dominado</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <ArrowRight
                              className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-400"
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* =================================================================== */}
      {/* VIEW B: TRILHA DE DOMÍNIO COGNITIVO EM 4 ETAPAS                     */}
      {/* =================================================================== */}
      {requestedTopic && (
        <div className="space-y-6">
          {/* Cabeçalho da Trilha + Barra de Progresso Visual */}
          <header className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleBackToSelector}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Trocar assunto</span>
              </button>

              {trail && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-slate-400">
                  <span>{DISCIPLINE_LABELS[trail.discipline]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-sky-300">
                    Etapa {currentStage} de 4
                  </span>
                  {loadedFromCache && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        data-testid="lesson-cache-indicator"
                        className="text-[11px] text-emerald-300/90"
                      >
                        Carregada do cache
                      </span>
                    </>
                  )}
                  <button
                    type="button"
                    data-testid="regenerate-lesson-btn"
                    onClick={() =>
                      void launchMasteryTrail(requestedTopic, trail.discipline, true)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#253147] bg-[#121927] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-sky-400/55 hover:text-white whitespace-nowrap"
                  >
                    <RefreshCw className="h-3 w-3 text-sky-400" aria-hidden="true" />
                    <span>Regenerar aula com IA</span>
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <h1
                data-testid="mastery-active-topic"
                className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                {trail?.topic ?? requestedTopic}
              </h1>
              {trail && (
                <p className="text-sm leading-relaxed text-slate-300">{trail.tagline}</p>
              )}
            </div>

            {/* Barra de Progresso Visual das 4 Etapas */}
            {trail && (
              <div className="space-y-3 pt-1">
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A2334]"
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progresso na trilha de domínio"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      currentStage === 4 ? 'bg-emerald-400' : 'bg-sky-400'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <nav
                  aria-label="Etapas da trilha de domínio"
                  className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {STAGE_META.map((item) => {
                    const isActive = currentStage === item.step;
                    const isCompleted = currentStage > item.step || (item.step === 4 && Boolean(awardedEntry));
                    const isLocked = item.step === 4 && !awardedEntry && !allRecallAnswered;

                    return (
                      <button
                        key={item.step}
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleGoToStage(item.step)}
                        aria-current={isActive ? 'step' : undefined}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                          isActive && item.step === 4
                            ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-100'
                            : isActive
                              ? 'border-sky-400/65 bg-sky-500/12 text-white'
                              : isCompleted
                                ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-200 hover:border-emerald-400/50'
                                : isLocked
                                  ? 'border-[#1A2336] bg-[#0F1522] text-slate-600 cursor-not-allowed'
                                  : 'border-[#202B3F] bg-[#111725] text-slate-400 hover:border-slate-500 hover:text-slate-200'
                        }`}
                      >
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                            isActive && item.step === 4
                              ? 'text-emerald-300'
                              : isActive
                                ? 'text-sky-300'
                                : isCompleted
                                  ? 'text-emerald-400'
                                  : 'text-slate-500'
                          }`}
                        >
                          0{item.step}.
                        </span>
                        <span className="font-medium truncate sm:hidden">{item.shortLabel}</span>
                        <span className="font-medium truncate hidden sm:inline">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            )}
          </header>

          {/* Estado de Carregamento */}
          {isGenerating && (
            <div
              role="status"
              aria-busy="true"
              data-testid="mastery-loading"
              className="rounded-2xl border border-[#1E2738] bg-[#101624] p-6 space-y-5"
            >
              <div className="flex items-center gap-3 text-sm text-sky-300">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>
                  Construindo a trilha cognitiva em 4 etapas para{' '}
                  <strong className="text-white">{requestedTopic}</strong>...
                </span>
              </div>
              <div className="space-y-3 animate-pulse">
                <div className="h-4 w-3/4 rounded bg-[#182132]" />
                <div className="h-4 w-full rounded bg-[#161F2F]" />
                <div className="h-4 w-5/6 rounded bg-[#161F2F]" />
                <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-20 rounded-xl border border-[#1E2738] bg-[#111725]"
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Estado de Erro na Geração */}
          {!isGenerating && generationError && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 space-y-4"
            >
              <div className="flex items-start gap-3 text-sm text-rose-200">
                <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h2 className="font-semibold text-white">Não foi possível gerar a trilha</h2>
                  <p className="text-xs leading-relaxed text-rose-200/90">{generationError}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void launchMasteryTrail(requestedTopic, undefined, true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tentar novamente</span>
                </button>
                {onOpenAiModal && (
                  <button
                    type="button"
                    onClick={onOpenAiModal}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3750] bg-[#121927] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400 hover:text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>Configurar Chave IA</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* ETAPA 1: MAPA MENTAL & INTUIÇÃO (O PORQUÊ)                      */}
          {/* =============================================================== */}
          {!isGenerating && trail && currentStage === 1 && (
            <section
              aria-label="Etapa 1: Mapa Mental e Intuição"
              data-testid="mastery-stage-1"
              className="space-y-5"
            >
              {/* Intuição sem Jargão + Analogia do Cotidiano */}
              <div className="rounded-2xl border border-[#1E2738] bg-[#101624] p-5 sm:p-6 space-y-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
                    <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>01. Intuição sem jargão — o porquê disso existir</span>
                  </div>
                  <p className="text-[15px] leading-relaxed text-slate-100">
                    {trail.stage1.intuition}
                  </p>
                </div>

                <div className="rounded-xl border border-[#223047] bg-[#131C2D] p-4 space-y-1.5">
                  <div className="text-xs font-semibold text-amber-300">
                    Analogia prática · {trail.stage1.everydayAnalogy.title}
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">
                    {trail.stage1.everydayAnalogy.description}
                  </p>
                </div>
              </div>

              {/* Mapa Mental Visual Estruturado */}
              <div className="rounded-2xl border border-[#1E2738] bg-[#101624] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <Compass className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                  <span>Mapa Mental Estruturado</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {trail.stage1.mentalMapNodes.map((node, index) => (
                    <div
                      key={`${node.concept}-${index}`}
                      className="rounded-xl border border-[#202C42] bg-[#121A2B] p-4 space-y-1.5"
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums">
                          0{index + 1}.
                        </span>
                        <h3 className="text-sm font-semibold text-white">{node.concept}</h3>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">{node.connection}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card "Como o ENEM realmente cobra isso" */}
              <div className="rounded-2xl border border-sky-500/30 bg-[#10192A] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Como o ENEM realmente cobra isso</span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-white">Padrão da banca INEP</h3>
                    <p className="text-sm leading-relaxed text-slate-200">
                      {trail.stage1.howEnemCharges.pattern}
                    </p>
                  </div>
                  <div className="space-y-1.5 md:border-l md:border-[#22314A] md:pl-4">
                    <h3 className="text-xs font-semibold text-amber-300">
                      Pegadinha clássica para evitar
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-200">
                      {trail.stage1.howEnemCharges.classicTrap}
                    </p>
                  </div>
                </div>
              </div>

              {/* Navegação Etapa 1 -> 2 */}
              <div className="flex items-center justify-end pt-1">
                <button
                  type="button"
                  data-testid="mastery-next-stage-1"
                  onClick={() => handleGoToStage(2)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
                >
                  <span>Avançar: Pilares &amp; Fórmulas sem Decoreba</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* ETAPA 2: PILARES & FÓRMULAS SEM DECOREBA                        */}
          {/* =============================================================== */}
          {!isGenerating && trail && currentStage === 2 && (
            <section
              aria-label="Etapa 2: Pilares e Fórmulas sem Decoreba"
              data-testid="mastery-stage-2"
              className="space-y-5"
            >
              {/* 3 Pilares/Fórmulas Quebrados Peça por Peça */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
                  <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>02. Os pilares essenciais destrinchados peça por peça</span>
                </div>

                {trail.stage2.pillars.map((pillar, idx) => (
                  <article
                    key={`${pillar.title}-${idx}`}
                    className="rounded-2xl border border-[#1E2738] bg-[#101624] p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                      <h2 className="font-display text-base font-semibold text-white">
                        <span className="font-mono text-xs text-sky-400 mr-2">0{idx + 1}.</span>
                        {pillar.title}
                      </h2>
                    </div>

                    <div className="rounded-xl border border-[#24324A] bg-[#0C121E] px-4 py-3 font-mono text-sm sm:text-base text-sky-200 overflow-x-auto">
                      {pillar.expression}
                    </div>

                    <p className="text-sm leading-relaxed text-slate-200">{pillar.explanation}</p>

                    {pillar.parts.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
                        {pillar.parts.map((part, partIdx) => (
                          <div
                            key={`${part.symbol}-${partIdx}`}
                            className="flex items-start gap-2.5 rounded-lg border border-[#1C2638] bg-[#131B2B] px-3 py-2 text-xs"
                          >
                            <span className="font-mono font-semibold text-sky-300 shrink-0">
                              {part.symbol}
                            </span>
                            <span className="text-slate-300 leading-relaxed">{part.meaning}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>

              {/* Exemplo Resolvido Comentado Passo a Passo */}
              <div className="rounded-2xl border border-[#1E2738] bg-[#101624] p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-emerald-400">
                    Exemplo Resolvido Comentado
                  </div>
                  <p className="text-sm leading-relaxed text-slate-100">
                    {trail.stage2.workedExample.scenario}
                  </p>
                </div>

                <ol className="divide-y divide-[#1A2336]">
                  {trail.stage2.workedExample.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 py-3 first:pt-1 last:pb-1 text-sm text-slate-200"
                    >
                      <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums mt-0.5 shrink-0">
                        0{idx + 1}.
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>

                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 text-sm text-emerald-100">
                  <span className="font-semibold text-emerald-300 mr-1.5">Conclusão:</span>
                  {trail.stage2.workedExample.finalAnswer}
                </div>
              </div>

              {/* Navegação Etapa 2 */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleGoToStage(1)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#253147] bg-[#121927] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Voltar para Intuição</span>
                </button>

                <button
                  type="button"
                  data-testid="mastery-next-stage-2"
                  onClick={() => handleGoToStage(3)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
                >
                  <span>Avançar: Check-up de Recuperação Ativa</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* ETAPA 3: CHECK-UP DE RECUPERAÇÃO ATIVA + TÉCNICA DE FEYNMAN     */}
          {/* =============================================================== */}
          {!isGenerating && trail && currentStage === 3 && (
            <section
              aria-label="Etapa 3: Check-up de Recuperação Ativa e Técnica de Feynman"
              data-testid="mastery-stage-3"
              className="space-y-5"
            >
              {/* 2 Perguntas Conceituais Rápidas */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
                    <Brain className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>03. Mini-Desafio de Recuperação Ativa</span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-400">
                    {answeredRecallCount}/{recallQuestions.length} respondidas
                  </span>
                </div>

                {recallQuestions.map((q, qIdx) => {
                  const chosen = recallAnswers[q.id];
                  const isAnswered = Boolean(chosen);
                  const isCorrect = chosen === q.correctLetter;

                  return (
                    <article
                      key={q.id}
                      data-testid={`recall-question-${qIdx + 1}`}
                      className="rounded-2xl border border-[#1E2738] bg-[#101624] p-5 sm:p-6 space-y-4"
                    >
                      <div className="space-y-1">
                        <span className="font-mono text-xs font-semibold text-sky-400">
                          Desafio 0{qIdx + 1}
                        </span>
                        <h2 className="text-[15px] font-medium leading-relaxed text-white">
                          {q.question}
                        </h2>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        {q.options.map((opt) => {
                          const isSelected = chosen === opt.letter;
                          const isRightOption = opt.letter === q.correctLetter;

                          let stateClasses =
                            'border-[#222E44] bg-[#121A2B] text-slate-200 hover:border-sky-400/60 hover:bg-[#162034]';
                          if (isAnswered) {
                            if (isRightOption) {
                              stateClasses =
                                'border-emerald-500/60 bg-emerald-500/12 text-emerald-100';
                            } else if (isSelected && !isRightOption) {
                              stateClasses = 'border-rose-500/60 bg-rose-500/12 text-rose-100';
                            } else {
                              stateClasses =
                                'border-[#1A2336] bg-[#0F1522] text-slate-500 opacity-75';
                            }
                          }

                          return (
                            <button
                              key={opt.letter}
                              type="button"
                              disabled={isAnswered}
                              data-testid={`recall-${qIdx + 1}-opt-${opt.letter}`}
                              onClick={() => handleSelectRecallOption(q.id, opt.letter)}
                              className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${stateClasses}`}
                            >
                              <span className="font-mono text-xs font-bold mt-0.5 shrink-0">
                                {opt.letter})
                              </span>
                              <span className="leading-relaxed">{opt.text}</span>
                            </button>
                          );
                        })}
                      </div>

                      {isAnswered && (
                        <div
                          role="status"
                          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
                            isCorrect
                              ? 'border-emerald-500/35 bg-emerald-500/8 text-emerald-100'
                              : 'border-amber-500/35 bg-amber-500/8 text-amber-100'
                          }`}
                        >
                          {isCorrect ? (
                            <CheckCircle2
                              className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              className="h-4 w-4 text-amber-400 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                          <span>{isCorrect ? q.feedbackCorrect : q.feedbackWrong}</span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Técnica de Feynman (Opcional — +50 XP Bônus com avaliação ao vivo pelo Gemini) */}
              <div className="rounded-2xl border border-[#1E2738] bg-[#101624] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                    <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Técnica de Feynman (Opcional · +50 XP Bônus)</span>
                  </div>
                  <span className="text-[11px] text-slate-400">Avaliação imediata pela IA</span>
                </div>

                <p className="text-sm leading-relaxed text-slate-200">
                  {trail.stage3.feynmanPrompt}
                </p>

                <form onSubmit={(e) => void handleEvaluateFeynman(e)} className="space-y-3">
                  <label htmlFor="feynman-explanation-input" className="sr-only">
                    Sua explicação com suas próprias palavras (até 2 linhas)
                  </label>
                  <textarea
                    id="feynman-explanation-input"
                    data-testid="feynman-textarea"
                    rows={3}
                    maxLength={420}
                    value={feynmanText}
                    onChange={(e) => setFeynmanText(e.target.value)}
                    placeholder="Explique em 1 ou 2 linhas como se estivesse ensinando um amigo..."
                    className="w-full rounded-xl border border-[#253147] bg-[#0C121E] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-y"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {feynmanText.length}/420 caracteres
                    </span>
                    <button
                      type="submit"
                      data-testid="feynman-submit"
                      disabled={feynmanText.trim().length < 10 || isEvaluatingFeynman}
                      className="inline-flex items-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-100 transition-colors hover:bg-sky-500/25 disabled:border-[#202A3C] disabled:bg-[#121927] disabled:text-slate-500 disabled:cursor-not-allowed"
                    >
                      {isEvaluatingFeynman ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          <span>Avaliando explicação...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                          <span>Avaliar minha explicação</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {feynmanError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
                  >
                    {feynmanError}
                  </div>
                )}

                {feynmanEval && (
                  <div
                    data-testid="feynman-feedback"
                    className={`rounded-xl border p-4 space-y-3 ${
                      feynmanEval.status === 'solid'
                        ? 'border-emerald-500/35 bg-emerald-500/8'
                        : feynmanEval.status === 'partial'
                          ? 'border-amber-500/35 bg-amber-500/8'
                          : 'border-rose-500/35 bg-rose-500/8'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          feynmanEval.status === 'solid'
                            ? 'text-emerald-400'
                            : feynmanEval.status === 'partial'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-white">{feynmanEval.headline}</h3>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs leading-relaxed">
                      <div className="space-y-1">
                        <div className="font-semibold text-emerald-300">O que você acertou</div>
                        <p className="text-slate-200">{feynmanEval.whatYouNailed}</p>
                      </div>
                      <div className="space-y-1">
                        <div className="font-semibold text-amber-300">Ajuste fino / Lacuna</div>
                        <p className="text-slate-200">{feynmanEval.gapOrRefinement}</p>
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#223047] bg-[#0E1524] px-3.5 py-2.5 text-xs text-slate-300">
                      <span className="font-semibold text-sky-300 mr-1.5">Síntese modelo:</span>
                      {feynmanEval.suggestedModelAnswer}
                    </div>
                  </div>
                )}
              </div>

              {/* Navegação Etapa 3 -> 4 */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleGoToStage(2)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#253147] bg-[#121927] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Voltar para Pilares</span>
                </button>

                <button
                  type="button"
                  data-testid="mastery-complete-btn"
                  disabled={!allRecallAnswered}
                  onClick={handleCompleteMastery}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:bg-[#1C2638] disabled:text-slate-500 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                >
                  <Award className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {allRecallAnswered
                      ? 'Concluir Trilha & Desbloquear Domínio'
                      : 'Responda os 2 desafios acima para concluir'}
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* ETAPA 4: PONTE DIRETA PARA A PROVA (ASSUNTO DOMINADO + XP)      */}
          {/* =============================================================== */}
          {!isGenerating && trail && currentStage === 4 && (
            <section
              aria-label="Etapa 4: Assunto Dominado e Ponte para a Prova"
              data-testid="mastery-stage-4"
              className="rounded-2xl border border-emerald-500/35 bg-[#101A24] p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
                    <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Assunto Dominado (+{awardedEntry?.xpEarned ?? 100} XP)</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                    {awardedEntry?.topic ?? trail.topic}
                  </h2>
                  <p className="max-w-xl text-sm leading-relaxed text-slate-300">
                    Você concluiu a intuição, desconstruiu os pilares sem decoreba e validou o
                    raciocínio na recuperação ativa. Agora é a hora de fixar o conteúdo na memória
                    de longo prazo com questões reais da banca INEP.
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-[#0D1622] px-4 py-3 text-left sm:text-right shrink-0">
                  <div className="text-[11px] text-slate-400">Recompensa salva</div>
                  <div
                    data-testid="mastery-awarded-xp"
                    className="font-mono text-2xl font-bold text-emerald-400 tabular-nums"
                  >
                    +{awardedEntry?.xpEarned ?? 100} XP
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    Check-up: {awardedEntry?.recallScore ?? recallCorrectCount}/{recallQuestions.length}
                    {awardedEntry?.feynmanCompleted ? ' · Feynman +50 XP' : ''}
                  </div>
                </div>
              </div>

              {/* Ponte Direta para Treino por Assunto com o tema pré-filtrado */}
              <div className="rounded-xl border border-[#22344D] bg-[#0D1522] p-5 space-y-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-white">
                    Próximo passo imediato — Ponte para a Prova
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-400">
                    {officialQuestionCountForActiveTopic
                      ? `Encontramos ${officialQuestionCountForActiveTopic} ${
                          officialQuestionCountForActiveTopic === 1
                            ? 'questão oficial'
                            : 'questões oficiais'
                        } de "${awardedEntry?.topic ?? trail.topic}" no índice oficial do ENEM prontas para você resolver agora.`
                      : `Vamos abrir o banco oficial de provas do ENEM já filtrado para "${awardedEntry?.topic ?? trail.topic}".`}
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    data-testid="bridge-to-official-questions"
                    onClick={() =>
                      onPracticeOfficialTopic(awardedEntry?.topic ?? requestedTopic ?? trail.topic)
                    }
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
                  >
                    <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Praticar Questões Oficiais do ENEM deste Assunto agora</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleBackToSelector}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#253147] bg-[#121927] px-4 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
                  >
                    <span>Aprender outro assunto</span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
