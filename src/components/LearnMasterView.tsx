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
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  ExternalLink,
  History,
  Layers,
  Lightbulb,
  Loader2,
  MessageSquareText,
  PlayCircle,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  TrendingUp,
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
  formatMasteryDate,
  groupHighIncidenceTopicsByArea,
  makeMasteryTopicKey,
} from '../utils/masteryEngine';
import {
  buildTopicCatalog,
  filterAutocompleteSuggestions,
  querySemanticIndex,
} from '../utils/semanticIndex';
import { DISCIPLINE_LABELS } from '../utils/triEngine';
import { buildYoutubeStudyUrl, isSustainableCacheSource } from '../utils/sharedCacheCore';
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
  onPracticeOfficialTopic: (topic: string, options?: { preferAdvanced?: boolean }) => void;
  onOpenAiModal?: () => void;
  isCloudSignedIn?: boolean;
  externalLearnRequest?: {
    topic: string;
    discipline?: ConcreteDiscipline;
    nonce: number;
  } | null;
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
  isCloudSignedIn = false,
  externalLearnRequest = null,
}: LearnMasterViewProps) {
  // Índice Semântico Oficial (./enem-index.json)
  const [semanticIndex, setSemanticIndex] = useState<SemanticIndexDocument | null>(null);

  // Seletor de Assunto Inteligente + Painel Expansível "Meu Histórico de Domínio"
  const [queryInput, setQueryInput] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [areaFilter, setAreaFilter] = useState<AreaFilter>('all');
  const [isHistoryExpanded, setIsHistoryExpanded] = useState<boolean>(
    () => masteredTopics.length > 0
  );
  const [historyAreaFilter, setHistoryAreaFilter] = useState<AreaFilter>('all');

  // Auto-expande o histórico quando o aluno conclui seu primeiro tema
  useEffect(() => {
    if (masteredTopics.length > 0) {
      setIsHistoryExpanded(true);
    }
  }, [masteredTopics.length]);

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
  const lastExternalNonceRef = useRef<number | null>(null);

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

  const sortedMasteredTopics = useMemo(
    () => [...masteredTopics].sort((a, b) => (b.masteredAt || 0) - (a.masteredAt || 0)),
    [masteredTopics]
  );

  const filteredMasteredHistory = useMemo(
    () =>
      historyAreaFilter === 'all'
        ? sortedMasteredTopics
        : sortedMasteredTopics.filter((entry) => entry.discipline === historyAreaFilter),
    [sortedMasteredTopics, historyAreaFilter]
  );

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
        setLoadedFromCache(isSustainableCacheSource(generated.cacheSource));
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

  // Recebe redirecionamentos diretos do Edital & Mapa de Incidência ou da Rotina & Cronograma
  useEffect(() => {
    if (!externalLearnRequest?.topic) return;
    if (lastExternalNonceRef.current === externalLearnRequest.nonce) return;
    lastExternalNonceRef.current = externalLearnRequest.nonce;
    void launchMasteryTrail(externalLearnRequest.topic, externalLearnRequest.discipline);
  }, [externalLearnRequest, launchMasteryTrail]);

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
      if (prev[questionId]) return prev;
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
    <div ref={stageTopRef} className="mx-auto max-w-4xl space-y-7 scroll-mt-20 animate-stage-enter">
      {/* =================================================================== */}
      {/* VIEW A: SELETOR DE ASSUNTO INTELIGENTE + HISTÓRICO DE DOMÍNIO       */}
      {/* =================================================================== */}
      {!requestedTopic && (
        <>
          <section aria-label="Aprender e Dominar" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7] sm:text-3xl">
                  Estudar &amp; Dominar
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
                  Escolha qualquer assunto do ENEM para construir domínio real em 4 etapas — da
                  intuição sem jargão à recuperação ativa e Técnica de Feynman.
                </p>
              </div>

              {masteredTopics.length > 0 && (
                <div
                  data-testid="mastery-xp-summary"
                  className="flex items-center gap-3 self-start sm:self-auto rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2 dark:border-emerald-500/25 dark:bg-emerald-500/8 shrink-0"
                >
                  <Award
                    className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="text-xs leading-tight">
                    <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {totalXp} XP
                    </div>
                    <div className="text-[11px] text-emerald-800/80 dark:text-[#98A1B3] tabular-nums">
                      {masteredTopics.length}{' '}
                      {masteredTopics.length === 1 ? 'tema concluído' : 'temas concluídos'}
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
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A8A29E] dark:text-[#6B7280]"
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
                    className="h-12 w-full rounded-xl border border-[#E7E5DF] bg-white pl-10 pr-4 text-sm text-[#18181B] placeholder:text-[#A8A29E] focus:border-indigo-500 focus:outline-none dark:border-[#222731] dark:bg-[#13161C] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-indigo-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!queryInput.trim()}
                  data-testid="learn-topic-submit"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:bg-[#E7E5DF] disabled:text-[#A8A29E] disabled:cursor-not-allowed dark:bg-indigo-500 dark:text-white dark:hover:bg-indigo-400 dark:disabled:bg-[#1B2029] dark:disabled:text-[#5B6374] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
                  className="absolute left-0 right-0 sm:right-[156px] top-[54px] z-20 overflow-hidden rounded-xl border border-[#E7E5DF] bg-white shadow-xl dark:border-[#252A35] dark:bg-[#13161C] dark:shadow-2xl"
                >
                  <div className="divide-y divide-[#F2F0EB] dark:divide-[#1C2029] max-h-72 overflow-y-auto">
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
                              ? 'bg-indigo-50 text-indigo-950 dark:bg-indigo-500/15 dark:text-[#F4F5F7]'
                              : 'text-[#18181B] hover:bg-[#F8F7F4] dark:text-[#E2E6EE] dark:hover:bg-[#171B22]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium truncate">{item.topic}</span>
                              {isMastered && (
                                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  Concluído
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#78716C] dark:text-[#8E96A8]">
                              {AREA_SHORT_LABELS[item.area]} · {item.minYear}–{item.maxYear}
                            </div>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-indigo-600 dark:text-indigo-400 shrink-0">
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

          {/* ================================================================= */}
          {/* MEU HISTÓRICO DE DOMÍNIO (Painel Expansível — Local + Nuvem)      */}
          {/* ================================================================= */}
          <section
            aria-label="Meu Histórico de Domínio"
            data-testid="mastery-history-panel"
            className="rounded-2xl border border-[#E7E5DF] bg-white dark:border-[#1E222B] dark:bg-[#13161C] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setIsHistoryExpanded((prev) => !prev)}
              aria-expanded={isHistoryExpanded}
              data-testid="mastery-history-toggle"
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[#FAF9F6] dark:hover:bg-[#171B22]/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-600"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <History
                  className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      Meu Histórico de Domínio
                    </h2>
                    <span className="font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                      {masteredTopics.length}{' '}
                      {masteredTopics.length === 1 ? 'tema' : 'temas'}
                      {masteredTopics.length > 0 ? ` · ${totalXp} XP` : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#78716C] dark:text-[#8E96A8] truncate">
                    {isCloudSignedIn
                      ? 'Sincronizado na nuvem · Revise qualquer aula ou aprofunde com questões avançadas'
                      : 'Salvo neste navegador · Entre na conta para sincronizar entre dispositivos'}
                  </p>
                </div>
              </div>

              <ChevronDown
                className={`h-4 w-4 text-[#A8A29E] shrink-0 transition-transform duration-200 ${
                  isHistoryExpanded ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {isHistoryExpanded && (
              <div className="border-t border-[#E7E5DF] px-5 pb-5 pt-4 dark:border-[#1E222B]">
                {sortedMasteredTopics.length === 0 ? (
                  <div
                    data-testid="mastery-history-empty"
                    className="py-4 text-center space-y-1.5"
                  >
                    <p className="text-sm font-medium text-[#18181B] dark:text-[#F4F5F7]">
                      Nenhum tema concluído ainda
                    </p>
                    <p className="mx-auto max-w-md text-xs leading-relaxed text-[#78716C] dark:text-[#8E96A8]">
                      Finalize as 4 etapas de qualquer trilha abaixo para registrar sua evolução por
                      tema, revisar aulas instantaneamente e desbloquear o modo de aprofundamento.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {/* Filtro rápido por área quando há múltiplos temas concluídos */}
                    {sortedMasteredTopics.length >= 3 && (
                      <div
                        role="group"
                        aria-label="Filtrar histórico de domínio por área"
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        {AREA_TABS.map((tab) => {
                          const isActive = historyAreaFilter === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              aria-pressed={isActive}
                              onClick={() => setHistoryAreaFilter(tab.id)}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                                isActive
                                  ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-500/50 dark:bg-indigo-500/15 dark:text-indigo-200'
                                  : 'border-[#E7E5DF] bg-[#F8F7F4] text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#101319] dark:text-[#8E96A8] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {filteredMasteredHistory.length === 0 ? (
                      <p className="py-3 text-xs text-[#78716C] dark:text-[#8E96A8]">
                        Nenhum tema concluído nesta área do conhecimento ainda.
                      </p>
                    ) : (
                      <div
                        data-testid="mastery-history-list"
                        className="divide-y divide-[#F2F0EB] dark:divide-[#1C2029]"
                      >
                        {filteredMasteredHistory.map((entry) => (
                          <div
                            key={entry.topicKey}
                            data-testid={`mastered-history-item-${entry.topicKey}`}
                            className="flex flex-col gap-3 py-3 first:pt-0.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <button
                              type="button"
                              onClick={() => void launchMasteryTrail(entry.topic, entry.discipline)}
                              className="group flex items-start gap-2.5 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 rounded-lg"
                            >
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#18181B] group-hover:text-indigo-600 dark:text-[#F4F5F7] dark:group-hover:text-indigo-400 transition-colors truncate">
                                  {entry.topic}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#78716C] dark:text-[#8E96A8] tabular-nums">
                                  <span>{AREA_SHORT_LABELS[entry.discipline]}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatMasteryDate(entry.masteredAt)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                    +{entry.xpEarned} XP
                                  </span>
                                  {entry.feynmanCompleted && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>Feynman</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </button>

                            <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void launchMasteryTrail(entry.topic, entry.discipline)
                                }
                                className="rounded-lg border border-[#E7E5DF] bg-[#F8F7F4] px-3 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#171B22] dark:text-[#A3AAB8] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7] whitespace-nowrap"
                              >
                                Revisar aula
                              </button>
                              <button
                                type="button"
                                data-testid="deepen-topic-btn"
                                onClick={() =>
                                  onPracticeOfficialTopic(entry.topic, { preferAdvanced: true })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100/80 dark:border-indigo-500/35 dark:bg-indigo-500/12 dark:text-indigo-300 dark:hover:bg-indigo-500/20 whitespace-nowrap"
                              >
                                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Aprofundar no Tema</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Temas de Maior Incidência Organizados por Área do Conhecimento */}
          <section
            aria-label="Temas de maior incidência por área do conhecimento"
            className="space-y-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                  Temas de maior incidência no ENEM
                </h2>
                <p className="text-xs text-[#78716C] dark:text-[#8E96A8] mt-0.5">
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
                          ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-500/50 dark:bg-indigo-500/15 dark:text-indigo-200'
                          : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#8E96A8] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]'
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
                    className="rounded-2xl border border-[#E7E5DF] bg-white p-5 dark:border-[#1E222B] dark:bg-[#13161C] space-y-3.5"
                  >
                    <div className="flex items-baseline justify-between gap-2 border-b border-[#F2F0EB] pb-2.5 dark:border-[#1C2029]">
                      <h3 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                        {AREA_SHORT_LABELS[area]}
                      </h3>
                      <span className="text-[11px] text-[#78716C] dark:text-[#8E96A8]">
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
                            className={`group flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                              mastered
                                ? 'border-emerald-200/80 bg-emerald-50/50 hover:border-emerald-300 dark:border-emerald-500/30 dark:bg-emerald-500/6 dark:hover:border-emerald-400/50'
                                : 'border-[#E7E5DF]/90 bg-[#F8F7F4]/60 hover:border-indigo-300 hover:bg-indigo-50/30 dark:border-[#1E222B] dark:bg-[#101319] dark:hover:border-indigo-400/50 dark:hover:bg-[#161A23]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#18181B] group-hover:text-indigo-700 dark:text-[#F4F5F7] dark:group-hover:text-indigo-300 truncate transition-colors">
                                {item.topic}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#78716C] dark:text-[#8E96A8] mt-0.5">
                                {item.count > 0 ? (
                                  <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                                    {item.count} {item.count === 1 ? 'questão' : 'questões'}
                                  </span>
                                ) : (
                                  <span>Trilha em 4 etapas</span>
                                )}
                                {mastered && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      data-testid="topic-completed-badge"
                                      className="font-semibold text-emerald-700 dark:text-emerald-400"
                                    >
                                      ✓ Concluído
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                            <ArrowRight
                              className="h-3.5 w-3.5 shrink-0 text-[#A8A29E] transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600 dark:text-[#5B6374] dark:group-hover:text-indigo-400"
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
        <div className="space-y-6 animate-stage-enter">
          {/* Cabeçalho da Trilha + Barra de Progresso Visual */}
          <header className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleBackToSelector}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#78716C] transition-colors hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Trocar assunto</span>
              </button>

              {trail && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
                  <span>{DISCIPLINE_LABELS[trail.discipline]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                    Etapa {currentStage} de 4
                  </span>
                  {loadedFromCache && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        data-testid="lesson-cache-indicator"
                        className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400/90"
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-white px-2.5 py-1 text-[11px] font-medium text-[#57534E] transition-colors hover:border-indigo-300 hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#A3AAB8] dark:hover:border-indigo-400/50 dark:hover:text-[#F4F5F7] whitespace-nowrap"
                  >
                    <RefreshCw
                      className="h-3 w-3 text-indigo-600 dark:text-indigo-400"
                      aria-hidden="true"
                    />
                    <span>Regenerar aula com IA</span>
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <h1
                data-testid="mastery-active-topic"
                className="font-display text-2xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7] sm:text-3xl"
              >
                {trail?.topic ?? requestedTopic}
              </h1>
              {trail && (
                <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
                  {trail.tagline}
                </p>
              )}
            </div>

            {/* Barra de Progresso Visual das 4 Etapas */}
            {trail && (
              <div className="space-y-3 pt-1">
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7E5DF] dark:bg-[#1E222B]"
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progresso na trilha de domínio"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      currentStage === 4
                        ? 'bg-emerald-500 dark:bg-emerald-400'
                        : 'bg-indigo-600 dark:bg-indigo-500'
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
                    const isCompleted =
                      currentStage > item.step || (item.step === 4 && Boolean(awardedEntry));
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
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-400/60 dark:bg-emerald-500/15 dark:text-emerald-100'
                            : isActive
                              ? 'border-indigo-300 bg-indigo-50 text-indigo-950 dark:border-indigo-500/60 dark:bg-indigo-500/12 dark:text-[#F4F5F7]'
                              : isCompleted
                                ? 'border-emerald-200/80 bg-emerald-50/40 text-emerald-800 hover:border-emerald-300 dark:border-emerald-500/25 dark:bg-emerald-500/6 dark:text-emerald-300 dark:hover:border-emerald-400/45'
                                : isLocked
                                  ? 'border-[#E7E5DF]/70 bg-[#F2F0EB]/60 text-[#A8A29E] cursor-not-allowed dark:border-[#181C24] dark:bg-[#101319] dark:text-[#525866]'
                                  : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#1E222B] dark:bg-[#13161C] dark:text-[#8E96A8] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]'
                        }`}
                      >
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                            isActive && item.step === 4
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : isActive
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : isCompleted
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-[#A8A29E] dark:text-[#5B6374]'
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
              className="rounded-2xl border border-[#E7E5DF] bg-white p-6 dark:border-[#1E222B] dark:bg-[#13161C] space-y-5"
            >
              <div className="flex items-center gap-3 text-sm text-indigo-700 dark:text-indigo-300">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>
                  Construindo a trilha cognitiva em 4 etapas para{' '}
                  <strong className="text-[#18181B] dark:text-[#F4F5F7]">{requestedTopic}</strong>...
                </span>
              </div>
              <div className="space-y-3 animate-pulse">
                <div className="h-4 w-3/4 rounded bg-[#E7E5DF] dark:bg-[#1B2029]" />
                <div className="h-4 w-full rounded bg-[#EFECE6] dark:bg-[#181C24]" />
                <div className="h-4 w-5/6 rounded bg-[#EFECE6] dark:bg-[#181C24]" />
                <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-20 rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] dark:border-[#1E222B] dark:bg-[#101319]"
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
              className="rounded-2xl border border-rose-200 bg-rose-50/90 p-6 dark:border-rose-500/30 dark:bg-rose-500/10 space-y-4"
            >
              <div className="flex items-start gap-3 text-sm text-rose-900 dark:text-rose-200">
                <AlertCircle
                  className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h2 className="font-semibold text-rose-950 dark:text-white">
                    Não foi possível gerar a trilha
                  </h2>
                  <p className="text-xs leading-relaxed text-rose-800 dark:text-rose-200/90">
                    {generationError}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void launchMasteryTrail(requestedTopic, undefined, true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tentar novamente</span>
                </button>
                {onOpenAiModal && (
                  <button
                    type="button"
                    onClick={onOpenAiModal}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5DF] bg-white px-4 py-2 text-xs font-medium text-[#57534E] transition-colors hover:border-indigo-400 hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#C9D0DE] dark:hover:border-indigo-400 dark:hover:text-[#F4F5F7]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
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
              className="space-y-5 animate-stage-enter"
            >
              {/* Intuição sem Jargão + Analogia do Cotidiano */}
              <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#13161C] space-y-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>01. Intuição sem jargão — o porquê disso existir</span>
                  </div>
                  <p className="text-[15px] leading-relaxed text-[#27272A] dark:text-[#E2E6EE]">
                    {trail.stage1.intuition}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-[#252A35] dark:bg-[#171B22] space-y-1.5">
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-400">
                    Analogia prática · {trail.stage1.everydayAnalogy.title}
                  </div>
                  <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#C9D0DE]">
                    {trail.stage1.everydayAnalogy.description}
                  </p>
                </div>
              </div>

              {/* Mapa Mental Visual Estruturado */}
              <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#13161C] space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#57534E] dark:text-[#C9D0DE]">
                  <Compass className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                  <span>Mapa Mental Estruturado</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {trail.stage1.mentalMapNodes.map((node, index) => (
                    <div
                      key={`${node.concept}-${index}`}
                      className="rounded-xl border border-[#E7E5DF] bg-[#F8F7F4]/70 p-4 dark:border-[#1E222B] dark:bg-[#101319] space-y-1.5"
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                          0{index + 1}.
                        </span>
                        <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                          {node.concept}
                        </h3>
                      </div>
                      <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
                        {node.connection}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card "Como o ENEM realmente cobra isso" */}
              <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-5 sm:p-6 dark:border-indigo-500/25 dark:bg-[#131620] space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                  <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Como o ENEM realmente cobra isso</span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      Padrão da banca INEP
                    </h3>
                    <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#C9D0DE]">
                      {trail.stage1.howEnemCharges.pattern}
                    </p>
                  </div>
                  <div className="space-y-1.5 md:border-l md:border-indigo-200/80 md:dark:border-[#222735] md:pl-4">
                    <h3 className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                      Pegadinha clássica para evitar
                    </h3>
                    <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#C9D0DE]">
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
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
              className="space-y-5 animate-stage-enter"
            >
              {/* 3 Pilares/Fórmulas Quebrados Peça por Peça */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>02. Os pilares essenciais destrinchados peça por peça</span>
                </div>

                {trail.stage2.pillars.map((pillar, idx) => (
                  <article
                    key={`${pillar.title}-${idx}`}
                    className="rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#13161C] space-y-4"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                      <h2 className="font-display text-base font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                        <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400 mr-2">
                          0{idx + 1}.
                        </span>
                        {pillar.title}
                      </h2>
                    </div>

                    <div className="rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-4 py-3 font-mono text-sm sm:text-base text-indigo-800 dark:border-[#222731] dark:bg-[#0D0F13] dark:text-indigo-300 overflow-x-auto">
                      {pillar.expression}
                    </div>

                    <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#C9D0DE]">
                      {pillar.explanation}
                    </p>

                    {pillar.parts.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
                        {pillar.parts.map((part, partIdx) => (
                          <div
                            key={`${part.symbol}-${partIdx}`}
                            className="flex items-start gap-2.5 rounded-lg border border-[#E7E5DF] bg-[#F8F7F4]/70 px-3 py-2 text-xs dark:border-[#1E222B] dark:bg-[#101319]"
                          >
                            <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
                              {part.symbol}
                            </span>
                            <span className="text-[#57534E] dark:text-[#98A1B3] leading-relaxed">
                              {part.meaning}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>

              {/* Exemplo Resolvido Comentado Passo a Passo */}
              <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#13161C] space-y-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Exemplo Resolvido Comentado
                  </div>
                  <p className="text-sm leading-relaxed text-[#18181B] dark:text-[#F4F5F7]">
                    {trail.stage2.workedExample.scenario}
                  </p>
                </div>

                <ol className="divide-y divide-[#F2F0EB] dark:divide-[#1C2029]">
                  {trail.stage2.workedExample.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 py-3 first:pt-1 last:pb-1 text-sm text-[#57534E] dark:text-[#C9D0DE]"
                    >
                      <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5 shrink-0">
                        0{idx + 1}.
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>

                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-950 dark:border-emerald-500/25 dark:bg-emerald-500/8 dark:text-emerald-100">
                  <span className="font-semibold text-emerald-800 dark:text-emerald-300 mr-1.5">
                    Conclusão:
                  </span>
                  {trail.stage2.workedExample.finalAnswer}
                </div>
              </div>

              {/* Navegação Etapa 2 */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleGoToStage(1)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E7E5DF] bg-white px-4 py-2.5 text-sm font-medium text-[#57534E] transition-colors hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#C9D0DE] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Voltar para Intuição</span>
                </button>

                <button
                  type="button"
                  data-testid="mastery-next-stage-2"
                  onClick={() => handleGoToStage(3)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
              className="space-y-5 animate-stage-enter"
            >
              {/* 2 Perguntas Conceituais Rápidas */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    <Brain className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>03. Mini-Desafio de Recuperação Ativa</span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8]">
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
                      className="rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#13161C] space-y-4"
                    >
                      <div className="space-y-1">
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          Desafio 0{qIdx + 1}
                        </span>
                        <h2 className="text-[15px] font-medium leading-relaxed text-[#18181B] dark:text-[#F4F5F7]">
                          {q.question}
                        </h2>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        {q.options.map((opt) => {
                          const isSelected = chosen === opt.letter;
                          const isRightOption = opt.letter === q.correctLetter;

                          let stateClasses =
                            'border-[#E7E5DF] bg-[#F8F7F4]/70 text-[#27272A] hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-[#222731] dark:bg-[#101319] dark:text-[#E2E6EE] dark:hover:border-indigo-400/50 dark:hover:bg-[#161A23]';
                          if (isAnswered) {
                            if (isRightOption) {
                              stateClasses =
                                'border-emerald-400 bg-emerald-50 text-emerald-950 dark:border-emerald-500/55 dark:bg-emerald-500/12 dark:text-emerald-100';
                            } else if (isSelected && !isRightOption) {
                              stateClasses =
                                'border-rose-400 bg-rose-50 text-rose-950 dark:border-rose-500/55 dark:bg-rose-500/12 dark:text-rose-100';
                            } else {
                              stateClasses =
                                'border-[#E7E5DF]/70 bg-[#F8F7F4] text-[#A8A29E] opacity-70 dark:border-[#181C24] dark:bg-[#0F1218] dark:text-[#5B6374]';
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
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/8 dark:text-emerald-100'
                              : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/8 dark:text-amber-100'
                          }`}
                        >
                          {isCorrect ? (
                            <CheckCircle2
                              className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 animate-check-pop"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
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
              <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#13161C] space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
                    <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Técnica de Feynman (Opcional · +50 XP Bônus)</span>
                  </div>
                  <span className="text-[11px] text-[#78716C] dark:text-[#8E96A8]">
                    Avaliação imediata pela IA
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#C9D0DE]">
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
                    className="w-full rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-4 py-3 text-sm text-[#18181B] placeholder:text-[#A8A29E] focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-[#222731] dark:bg-[#0D0F13] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-indigo-400 resize-y"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[11px] text-[#78716C] tabular-nums dark:text-[#8E96A8]">
                      {feynmanText.length}/420 caracteres
                    </span>
                    <button
                      type="submit"
                      data-testid="feynman-submit"
                      disabled={feynmanText.trim().length < 10 || isEvaluatingFeynman}
                      className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 disabled:border-[#E7E5DF] disabled:bg-[#F2F0EB] disabled:text-[#A8A29E] disabled:cursor-not-allowed dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25 dark:disabled:border-[#1E222B] dark:disabled:bg-[#13161C] dark:disabled:text-[#5B6374]"
                    >
                      {isEvaluatingFeynman ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          <span>Avaliando explicação...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles
                            className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400"
                            aria-hidden="true"
                          />
                          <span>Avaliar minha explicação</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {feynmanError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200"
                  >
                    {feynmanError}
                  </div>
                )}

                {feynmanEval && (
                  <div
                    data-testid="feynman-feedback"
                    className={`rounded-xl border p-4 space-y-3 ${
                      feynmanEval.status === 'solid'
                        ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-500/8'
                        : feynmanEval.status === 'partial'
                          ? 'border-amber-200 bg-amber-50 dark:border-amber-500/35 dark:bg-amber-500/8'
                          : 'border-rose-200 bg-rose-50 dark:border-rose-500/35 dark:bg-rose-500/8'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          feynmanEval.status === 'solid'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : feynmanEval.status === 'partial'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                        {feynmanEval.headline}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs leading-relaxed">
                      <div className="space-y-1">
                        <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                          O que você acertou
                        </div>
                        <p className="text-[#57534E] dark:text-[#C9D0DE]">
                          {feynmanEval.whatYouNailed}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <div className="font-semibold text-amber-700 dark:text-amber-400">
                          Ajuste fino / Lacuna
                        </div>
                        <p className="text-[#57534E] dark:text-[#C9D0DE]">
                          {feynmanEval.gapOrRefinement}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#E7E5DF] bg-white px-3.5 py-2.5 text-xs text-[#57534E] dark:border-[#222731] dark:bg-[#0D0F13] dark:text-[#C9D0DE]">
                      <span className="font-semibold text-indigo-700 dark:text-indigo-400 mr-1.5">
                        Síntese modelo:
                      </span>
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
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E7E5DF] bg-white px-4 py-2.5 text-sm font-medium text-[#57534E] transition-colors hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#C9D0DE] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Voltar para Pilares</span>
                </button>

                <button
                  type="button"
                  data-testid="mastery-complete-btn"
                  disabled={!allRecallAnswered}
                  onClick={handleCompleteMastery}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:bg-[#E7E5DF] disabled:text-[#A8A29E] disabled:cursor-not-allowed dark:bg-emerald-500 dark:text-[#0D0F13] dark:hover:bg-emerald-400 dark:disabled:bg-[#1B2029] dark:disabled:text-[#5B6374] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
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
              className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 dark:border-emerald-500/30 dark:bg-[#13161C] space-y-6 animate-stage-enter"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <Award className="h-4 w-4 shrink-0 animate-check-pop" aria-hidden="true" />
                    <span>Assunto Dominado (+{awardedEntry?.xpEarned ?? 100} XP)</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
                    {awardedEntry?.topic ?? trail.topic}
                  </h2>
                  <p className="max-w-xl text-sm leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
                    Você concluiu a intuição, desconstruiu os pilares sem decoreba e validou o
                    raciocínio na recuperação ativa. Agora é a hora de fixar o conteúdo na memória
                    de longo prazo com questões reais da banca INEP.
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 text-left sm:text-right dark:border-emerald-500/25 dark:bg-[#0F1815] shrink-0">
                  <div className="text-[11px] text-emerald-800/80 dark:text-[#8E96A8]">
                    Recompensa salva
                  </div>
                  <div
                    data-testid="mastery-awarded-xp"
                    className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums"
                  >
                    +{awardedEntry?.xpEarned ?? 100} XP
                  </div>
                  <div className="text-[11px] text-emerald-800/80 dark:text-[#8E96A8] tabular-nums">
                    Check-up: {awardedEntry?.recallScore ?? recallCorrectCount}/{recallQuestions.length}
                    {awardedEntry?.feynmanCompleted ? ' · Feynman +50 XP' : ''}
                  </div>
                </div>
              </div>

              {/* Ponte Direta para Treino por Assunto com o tema pré-filtrado */}
              <div className="rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] p-5 dark:border-[#1E222B] dark:bg-[#101319] space-y-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                    Próximo passo imediato — Ponte para a Prova
                  </h3>
                  <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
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
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  >
                    <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Praticar Questões Oficiais do ENEM deste Assunto agora</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleBackToSelector}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#E7E5DF] bg-white px-4 py-3 text-sm font-medium text-[#57534E] transition-colors hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#C9D0DE] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7] whitespace-nowrap"
                  >
                    <span>Aprender outro assunto</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Rodapé Sustentável da Trilha: Vídeo-Aula Complementar no YouTube + Selo Base Sustentável */}
          {!isGenerating && trail && (
            <footer
              aria-label="Complemento em vídeo e origem sustentável da trilha"
              className="flex flex-col gap-3 rounded-2xl border border-[#E7E5DF] bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B] dark:bg-[#13161C]"
            >
              <a
                href={buildYoutubeStudyUrl(trail.topic)}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="youtube-lesson-link"
                className="inline-flex items-center justify-center sm:justify-start gap-2 rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-3.5 py-2 text-xs font-medium text-[#57534E] transition-colors hover:border-rose-300 hover:bg-rose-50/60 hover:text-[#18181B] dark:border-[#222731] dark:bg-[#171B22] dark:text-[#C9D0DE] dark:hover:border-rose-400/50 dark:hover:bg-rose-500/10 dark:hover:text-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <PlayCircle
                  className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
                <span>Buscar Vídeo-Aula no YouTube sobre este Tema</span>
                <ExternalLink
                  className="h-3.5 w-3.5 shrink-0 text-[#A8A29E] dark:text-[#6B7280]"
                  aria-hidden="true"
                />
              </a>

              {(loadedFromCache || isSustainableCacheSource(trail.cacheSource)) && (
                <p
                  data-testid="sustainable-cache-badge"
                  className="text-[11px] font-medium text-emerald-700/90 dark:text-emerald-400/85 sm:text-right"
                >
                  ⚡ Carregado da base sustentável (Zero consumo extra de IA)
                </p>
              )}
            </footer>
          )}
        </div>
      )}
    </div>
  );
}
