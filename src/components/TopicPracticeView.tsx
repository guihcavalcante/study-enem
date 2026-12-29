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
  ArrowRight,
  BookOpen,
  Loader2,
  RotateCcw,
  Search,
} from 'lucide-react';
import { QuestionStage } from './QuestionStage';
import { DiagnosticPanel } from './DiagnosticPanel';
import {
  classifyQuestionWithGemini,
  diagnoseAttemptWithGemini,
  fetchOfficialQuestionByYearAndIndex,
  loadSemanticIndex,
  prefetchOfficialQuestion,
  searchAndBuildTopicQuestions,
} from '../utils/enemClient';
import {
  buildTopicCatalog,
  filterAutocompleteSuggestions,
  querySemanticIndex,
} from '../utils/semanticIndex';
import {
  makeMasteryTopicKey,
  prioritizeAdvancedSemanticItems,
} from '../utils/masteryEngine';
import { SUGGESTED_TOPICS, normalizeText } from '../utils/topicEngine';
import { DISCIPLINE_LABELS, getBaselineClassification } from '../utils/triEngine';
import { resolvePracticeShortcut } from '../utils/keyboardShortcuts';
import type {
  AlternativeLetter,
  AttemptRecord,
  ConcreteDiscipline,
  DiagnosticFeedback,
  EnemQuestion,
  IndexedTopicSummary,
  MasteredTopicEntry,
  QuestionClassification,
  SavedErrorEntry,
  SemanticIndexDocument,
  SemanticIndexItem,
  StudyNoteEntry,
  StudyNoteQuestionContext,
} from '../types/enem';

interface TopicPracticeViewProps {
  isModalOpen: boolean;
  savedErrors: SavedErrorEntry[];
  masteredTopics?: MasteredTopicEntry[];
  classifications: Record<string, QuestionClassification>;
  onCacheClassification: (questionId: string, classification: QuestionClassification) => void;
  onRecordAttempt: (record: AttemptRecord) => void;
  onToggleSaveError: (payload: {
    question: EnemQuestion;
    classification: QuestionClassification;
    selectedLetter: AlternativeLetter;
    isChute: boolean;
    timeSpentSeconds: number;
    diagnostic: DiagnosticFeedback | null;
  }) => void;
  onEnrichSavedDiagnostic: (questionId: string, feedback: DiagnosticFeedback) => void;
  onLearnTopic?: (topic: string, area?: ConcreteDiscipline) => void;
  onOpenAiModal?: () => void;
  onTopicPracticeProgress?: (payload: {
    sessionId: string;
    topic: string;
    area: ConcreteDiscipline;
    correct: number;
    total: number;
  }) => void;
  externalTopicRequest?: { topic: string; nonce: number; preferAdvanced?: boolean } | null;
  studyNotes?: StudyNoteEntry[];
  onOpenStudyNotes?: (context: StudyNoteQuestionContext, prefillTerm?: string) => void;
}

const SHORT_DISCIPLINE_LABELS: Record<ConcreteDiscipline, string> = {
  linguagens: 'Linguagens',
  'ciencias-humanas': 'Humanas',
  'ciencias-natureza': 'Natureza',
  matematica: 'Matemática',
};

export function TopicPracticeView({
  isModalOpen,
  savedErrors,
  masteredTopics = [],
  classifications,
  onCacheClassification,
  onRecordAttempt,
  onToggleSaveError,
  onEnrichSavedDiagnostic,
  onLearnTopic,
  onOpenAiModal,
  onTopicPracticeProgress,
  externalTopicRequest,
  studyNotes = [],
  onOpenStudyNotes,
}: TopicPracticeViewProps) {
  // Índice Semântico Pré-Classificado (./enem-index.json)
  const [semanticIndex, setSemanticIndex] = useState<SemanticIndexDocument | null>(null);

  // Busca & Autocomplete Inteligente
  const [queryInput, setQueryInput] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  // Estado do Assunto Ativo (suporta fila instantânea do índice OU fallback multi-ano oficial)
  const [activeTopic, setActiveTopic] = useState<string | null>(null);
  const [isAdvancedMode, setIsAdvancedMode] = useState(false);
  const [activeDiscipline, setActiveDiscipline] = useState<ConcreteDiscipline>('matematica');
  const [indexedQueue, setIndexedQueue] = useState<SemanticIndexItem[]>([]);
  const [fallbackQuestions, setFallbackQuestions] = useState<EnemQuestion[]>([]);
  const [activeQuestion, setActiveQuestion] = useState<EnemQuestion | null>(null);
  const [yearsScanned, setYearsScanned] = useState<number[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingQuestion, setIsLoadingQuestion] = useState(false);

  const masteredTopicKeys = useMemo(
    () => new Set(masteredTopics.map((entry) => entry.topicKey)),
    [masteredTopics]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedLetter, setSelectedLetter] = useState<AlternativeLetter | null>(null);
  const [eliminatedLetters, setEliminatedLetters] = useState<AlternativeLetter[]>([]);
  const [isChute, setIsChute] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [isClassifying, setIsClassifying] = useState(false);
  const [classificationError, setClassificationError] = useState<string | null>(null);
  const [diagnostic, setDiagnostic] = useState<DiagnosticFeedback | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnosticError, setDiagnosticError] = useState<string | null>(null);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const diagnosticAnchorRef = useRef<HTMLDivElement | null>(null);
  const classifyingIdsRef = useRef<Set<string>>(new Set());
  const searchRequestIdRef = useRef(0);
  const questionLoadIdRef = useRef(0);
  const topicSessionStatsRef = useRef<{
    sessionId: string;
    topicKey: string;
    answeredIds: Set<string>;
    correct: number;
    total: number;
  }>({
    sessionId: '',
    topicKey: '',
    answeredIds: new Set(),
    correct: 0,
    total: 0,
  });

  // Carrega ./enem-index.json silenciosamente na inicialização
  useEffect(() => {
    let active = true;
    loadSemanticIndex()
      .then((doc) => {
        if (active && doc) {
          setSemanticIndex(doc);
        }
      })
      .catch(() => {
        // Fallback multi-ano segue disponível automaticamente
      });
    return () => {
      active = false;
    };
  }, []);

  // Fecha o dropdown de autocomplete ao clicar fora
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

  const isGeminiIndex = Boolean(semanticIndex?.model.startsWith('gemini'));

  const topicCatalog = useMemo<IndexedTopicSummary[]>(
    () => (semanticIndex ? buildTopicCatalog(semanticIndex.items) : []),
    [semanticIndex]
  );

  const autocompleteSuggestions = useMemo<IndexedTopicSummary[]>(
    () => filterAutocompleteSuggestions(topicCatalog, queryInput, 8),
    [topicCatalog, queryInput]
  );

  // Cartões de sugestões rápidas enriquecidos com a contagem exata de questões reais do índice
  const quickSuggestions = useMemo<
    Array<{ label: string; discipline: ConcreteDiscipline; count: number | null }>
  >(() => {
    if (topicCatalog.length === 0) {
      return SUGGESTED_TOPICS.map((t) => ({ ...t, count: null }));
    }

    const catalogByNorm = new Map(topicCatalog.map((item) => [normalizeText(item.topic), item]));
    const picked: Array<{ label: string; discipline: ConcreteDiscipline; count: number | null }> = [];
    const usedNorm = new Set<string>();

    // Prioriza os temas de alta incidência quando existem no índice com contagem exata
    for (const suggested of SUGGESTED_TOPICS) {
      const exact = catalogByNorm.get(normalizeText(suggested.label));
      if (exact) {
        picked.push({ label: exact.topic, discipline: exact.area, count: exact.count });
        usedNorm.add(normalizeText(exact.topic));
      }
    }

    // Completa até 12 cartões com os assuntos mais frequentes do índice real
    for (const entry of topicCatalog) {
      if (picked.length >= 12) break;
      const norm = normalizeText(entry.topic);
      if (!usedNorm.has(norm)) {
        picked.push({ label: entry.topic, discipline: entry.area, count: entry.count });
        usedNorm.add(norm);
      }
    }

    return picked;
  }, [topicCatalog]);

  const totalQuestions = indexedQueue.length > 0 ? indexedQueue.length : fallbackQuestions.length;
  const safeIndex = totalQuestions > 0 ? Math.min(currentIndex, totalQuestions - 1) : 0;

  const resetInteraction = useCallback(() => {
    setSelectedLetter(null);
    setEliminatedLetters([]);
    setIsChute(false);
    setIsSubmitted(false);
    setElapsedSeconds(0);
    setDiagnostic(null);
    setDiagnosticError(null);
    setIsDiagnosing(false);
  }, []);

  /**
   * Carrega instantaneamente o enunciado oficial direto do endpoint
   * `https://api.enem.dev/v1/exams/{year}/questions/{index}` e pré-carrega a próxima questão.
   */
  const loadIndexedQuestionAt = useCallback(
    async (
      queue: readonly SemanticIndexItem[],
      targetIdx: number,
      geminiIndexOverride?: boolean
    ) => {
      if (queue.length === 0) {
        setActiveQuestion(null);
        return;
      }

      const useGeminiFlag = geminiIndexOverride ?? isGeminiIndex;
      const loadId = ++questionLoadIdRef.current;
      setIsLoadingQuestion(true);

      // Tenta o índice solicitado e, se a API não retornar um item específico, avança automaticamente
      for (let step = 0; step < Math.min(queue.length, 4); step += 1) {
        const idx = (targetIdx + step) % queue.length;
        const entry = queue[idx];
        const fetched = await fetchOfficialQuestionByYearAndIndex(
          entry.year,
          entry.index,
          entry,
          useGeminiFlag
        );
        if (loadId !== questionLoadIdRef.current) return;

        if (fetched) {
          setCurrentIndex(idx);
          setActiveQuestion(fetched);
          if (fetched.classification) {
            onCacheClassification(fetched.id, fetched.classification);
          }
          setIsLoadingQuestion(false);

          // Pré-carrega a próxima questão silenciosamente para navegação 0ms
          if (queue.length > 1) {
            prefetchOfficialQuestion(queue[(idx + 1) % queue.length], useGeminiFlag);
          }
          return;
        }
      }

      if (loadId === questionLoadIdRef.current) {
        setActiveQuestion(null);
        setIsLoadingQuestion(false);
      }
    },
    [isGeminiIndex, onCacheClassification]
  );

  const launchTopicSearch = useCallback(
    async (rawTopic: string, options?: { preferAdvanced?: boolean }) => {
      const cleaned = rawTopic.trim();
      if (!cleaned) return;

      const preferAdvanced = Boolean(options?.preferAdvanced);
      const requestId = ++searchRequestIdRef.current;
      setQueryInput(cleaned);
      setActiveTopic(cleaned);
      setIsAdvancedMode(preferAdvanced);
      setIsDropdownOpen(false);
      setHighlightedIndex(-1);
      searchInputRef.current?.blur();
      resetInteraction();
      setCurrentIndex(0);
      setActiveQuestion(null);

      // Caminho 1 (Instantâneo): consulta o Índice Semântico pré-classificado (./enem-index.json)
      const indexDoc = semanticIndex ?? (await loadSemanticIndex());
      if (requestId !== searchRequestIdRef.current) return;

      if (indexDoc && indexDoc.items.length > 0) {
        if (!semanticIndex) {
          setSemanticIndex(indexDoc);
        }
        const rawMatches = querySemanticIndex(indexDoc.items, cleaned);
        const matches = preferAdvanced ? prioritizeAdvancedSemanticItems(rawMatches) : rawMatches;
        if (matches.length > 0) {
          setIndexedQueue(matches);
          setFallbackQuestions([]);
          setActiveDiscipline(matches[0].area);
          setYearsScanned(Array.from(new Set(matches.map((m) => m.year))).sort((a, b) => b - a));
          setIsSearching(false);
          await loadIndexedQuestionAt(matches, 0, indexDoc.model.startsWith('gemini'));
          return;
        }
      }

      // Caminho 2 (Fallback oficial multi-ano): se o termo não constar no índice, varre a API oficial 2017–2023
      setIndexedQueue([]);
      setFallbackQuestions([]);
      setIsSearching(true);
      try {
        const result = await searchAndBuildTopicQuestions(cleaned);
        if (requestId !== searchRequestIdRef.current) return;

        setActiveDiscipline(result.discipline);
        setFallbackQuestions(result.questions);
        setYearsScanned(result.yearsScanned);
        setActiveQuestion(result.questions[0] ?? null);

        for (const q of result.questions) {
          if (q.classification) {
            onCacheClassification(q.id, q.classification);
          }
        }
      } catch {
        if (requestId !== searchRequestIdRef.current) return;
        setFallbackQuestions([]);
        setYearsScanned([]);
        setActiveQuestion(null);
      } finally {
        if (requestId === searchRequestIdRef.current) {
          setIsSearching(false);
        }
      }
    },
    [loadIndexedQuestionAt, onCacheClassification, resetInteraction, semanticIndex]
  );

  // Ponte direta vinda da aba "Aprender & Dominar" (Etapa 4 ou "Aprofundar no Tema" no Histórico)
  const lastExternalNonceRef = useRef<number | null>(null);
  useEffect(() => {
    if (!externalTopicRequest?.topic) return;
    if (lastExternalNonceRef.current === externalTopicRequest.nonce) return;
    lastExternalNonceRef.current = externalTopicRequest.nonce;
    void launchTopicSearch(externalTopicRequest.topic, {
      preferAdvanced: externalTopicRequest.preferAdvanced,
    });
  }, [externalTopicRequest, launchTopicSearch]);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isDropdownOpen && highlightedIndex >= 0 && autocompleteSuggestions[highlightedIndex]) {
      void launchTopicSearch(autocompleteSuggestions[highlightedIndex].topic);
      return;
    }
    void launchTopicSearch(queryInput);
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

  const handleChangeTopic = () => {
    searchRequestIdRef.current += 1;
    questionLoadIdRef.current += 1;
    setActiveTopic(null);
    setIsAdvancedMode(false);
    setIndexedQueue([]);
    setFallbackQuestions([]);
    setActiveQuestion(null);
    setYearsScanned([]);
    setIsSearching(false);
    setIsLoadingQuestion(false);
    resetInteraction();
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  const activeClassification: QuestionClassification | null = useMemo(() => {
    if (!activeQuestion) return null;
    return (
      activeQuestion.classification ??
      classifications[activeQuestion.id] ??
      getBaselineClassification(activeQuestion)
    );
  }, [activeQuestion, classifications]);

  // Silent Gemini classification apenas se a questão ainda não vier pré-classificada pelo Gemini
  useEffect(() => {
    if (!activeQuestion) return;

    const existing = activeQuestion.classification ?? classifications[activeQuestion.id];
    if (existing?.classifiedBy === 'gemini') {
      setIsClassifying(false);
      setClassificationError(null);
      return;
    }

    if (classifyingIdsRef.current.has(activeQuestion.id)) return;

    let cancelled = false;
    classifyingIdsRef.current.add(activeQuestion.id);
    setIsClassifying(true);
    setClassificationError(null);

    classifyQuestionWithGemini({
      questionId: activeQuestion.id,
      title: activeQuestion.title,
      discipline: activeQuestion.discipline,
      context: activeQuestion.context,
      alternativesIntroduction: activeQuestion.alternativesIntroduction,
      alternatives: activeQuestion.alternatives,
    })
      .then((result) => {
        if (cancelled) return;
        onCacheClassification(activeQuestion.id, result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setClassificationError(err instanceof Error ? err.message : 'Classificação base.');
      })
      .finally(() => {
        classifyingIdsRef.current.delete(activeQuestion.id);
        if (!cancelled) {
          setIsClassifying(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeQuestion, classifications, onCacheClassification]);

  // Live timer for active isolated question
  useEffect(() => {
    if (!activeQuestion || isSubmitted || isSearching || isLoadingQuestion) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeQuestion, isSubmitted, isSearching, isLoadingQuestion]);

  const requestDiagnostic = useCallback(
    async (
      question: EnemQuestion,
      letter: AlternativeLetter,
      chute: boolean,
      timeSeconds: number,
      classification: QuestionClassification
    ) => {
      setIsDiagnosing(true);
      setDiagnosticError(null);
      try {
        const feedback = await diagnoseAttemptWithGemini({
          year: question.year,
          questionIndex: question.index,
          title: question.title,
          discipline: question.discipline,
          context: question.context,
          alternativesIntroduction: question.alternativesIntroduction,
          alternatives: question.alternatives,
          correctAlternative: question.correctAlternative,
          selectedLetter: letter,
          isChute: chute,
          timeSpentSeconds: timeSeconds,
          nivelTri: classification.nivel_tri,
          assuntoEspecifico: classification.assunto_especifico,
        });
        setDiagnostic(feedback);
        onEnrichSavedDiagnostic(question.id, feedback);
      } catch (err: unknown) {
        setDiagnosticError(
          err instanceof Error
            ? err.message
            : 'Não foi possível gerar o diagnóstico cirúrgico agora.'
        );
      } finally {
        setIsDiagnosing(false);
      }
    },
    [onEnrichSavedDiagnostic]
  );

  const handleSelectLetter = useCallback(
    (letter: AlternativeLetter) => {
      if (isSubmitted) return;
      setSelectedLetter(letter);
      setEliminatedLetters((prev) => prev.filter((item) => item !== letter));
    },
    [isSubmitted]
  );

  const handleToggleEliminate = useCallback(
    (letter: AlternativeLetter) => {
      if (isSubmitted) return;
      setEliminatedLetters((prev) => {
        if (prev.includes(letter)) {
          return prev.filter((item) => item !== letter);
        }
        if (selectedLetter === letter) {
          setSelectedLetter(null);
        }
        return [...prev, letter];
      });
    },
    [isSubmitted, selectedLetter]
  );

  const handleSubmitAnswer = useCallback(() => {
    if (!activeQuestion || !activeClassification || !selectedLetter || isSubmitted) return;

    const isCorrect = selectedLetter === activeQuestion.correctAlternative;
    setIsSubmitted(true);
    window.requestAnimationFrame(() => {
      diagnosticAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    const record: AttemptRecord = {
      questionId: activeQuestion.id,
      discipline: activeQuestion.discipline,
      nivelTri: activeClassification.nivel_tri,
      selectedLetter,
      correctAlternative: activeQuestion.correctAlternative,
      isCorrect,
      isChute,
      timeSpentSeconds: elapsedSeconds,
      timestamp: Date.now(),
    };

    onRecordAttempt(record);

    if (onTopicPracticeProgress && activeTopic) {
      const normalizedTopicKey = normalizeText(activeTopic);
      const stats = topicSessionStatsRef.current;
      if (stats.topicKey !== normalizedTopicKey || !stats.sessionId) {
        stats.sessionId = `${normalizedTopicKey}_${Date.now()}`;
        stats.topicKey = normalizedTopicKey;
        stats.answeredIds = new Set();
        stats.correct = 0;
        stats.total = 0;
      }
      if (!stats.answeredIds.has(activeQuestion.id)) {
        stats.answeredIds.add(activeQuestion.id);
        stats.total += 1;
        if (isCorrect) stats.correct += 1;
        onTopicPracticeProgress({
          sessionId: stats.sessionId,
          topic: activeTopic,
          area: activeDiscipline,
          correct: stats.correct,
          total: stats.total,
        });
      }
    }

    void requestDiagnostic(
      activeQuestion,
      selectedLetter,
      isChute,
      elapsedSeconds,
      activeClassification
    );
  }, [
    activeQuestion,
    activeClassification,
    activeTopic,
    activeDiscipline,
    selectedLetter,
    isSubmitted,
    isChute,
    elapsedSeconds,
    onRecordAttempt,
    onTopicPracticeProgress,
    requestDiagnostic,
  ]);

  const handleNextTopicQuestion = useCallback(() => {
    if (totalQuestions === 0 || isLoadingQuestion) return;
    resetInteraction();
    const nextIdx = (safeIndex + 1) % totalQuestions;

    if (indexedQueue.length > 0) {
      void loadIndexedQuestionAt(indexedQueue, nextIdx);
    } else {
      setCurrentIndex(nextIdx);
      setActiveQuestion(fallbackQuestions[nextIdx] ?? null);
    }
  }, [
    totalQuestions,
    isLoadingQuestion,
    resetInteraction,
    safeIndex,
    indexedQueue,
    loadIndexedQuestionAt,
    fallbackQuestions,
  ]);

  const handlePrevTopicQuestion = useCallback(() => {
    if (safeIndex <= 0 || isLoadingQuestion) return;
    resetInteraction();
    const prevIdx = safeIndex - 1;

    if (indexedQueue.length > 0) {
      void loadIndexedQuestionAt(indexedQueue, prevIdx);
    } else {
      setCurrentIndex(prevIdx);
      setActiveQuestion(fallbackQuestions[prevIdx] ?? null);
    }
  }, [
    safeIndex,
    isLoadingQuestion,
    resetInteraction,
    indexedQueue,
    loadIndexedQuestionAt,
    fallbackQuestions,
  ]);

  const handleOpenQuestionNotes = useCallback(
    (prefillTerm?: string) => {
      if (!activeQuestion || !onOpenStudyNotes) return;
      onOpenStudyNotes(
        {
          questionId: activeQuestion.id,
          questionTitle: activeQuestion.title,
          year: activeQuestion.year,
          discipline: activeQuestion.discipline,
          topic: activeClassification?.assunto_especifico || activeTopic || undefined,
        },
        prefillTerm
      );
    },
    [activeQuestion, activeClassification, activeTopic, onOpenStudyNotes]
  );

  // Keyboard shortcuts (A-E, Enter, ArrowLeft/ArrowRight, N) inside Topic Practice
  const shortcutRef = useRef({
    isModalOpen: false,
    isPracticeView: false,
    isSubmitted: false,
    hasSelectedLetter: false,
    canGoPrev: false,
    onSelect: handleSelectLetter,
    onSubmit: handleSubmitAnswer,
    onNext: handleNextTopicQuestion,
    onPrev: handlePrevTopicQuestion,
    onNote: () => handleOpenQuestionNotes(),
  });

  shortcutRef.current = {
    isModalOpen,
    isPracticeView: Boolean(activeQuestion) && !isSearching && !isLoadingQuestion,
    isSubmitted,
    hasSelectedLetter: Boolean(selectedLetter),
    canGoPrev: safeIndex > 0,
    onSelect: handleSelectLetter,
    onSubmit: handleSubmitAnswer,
    onNext: handleNextTopicQuestion,
    onPrev: handlePrevTopicQuestion,
    onNote: () => handleOpenQuestionNotes(),
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const state = shortcutRef.current;
      const action = resolvePracticeShortcut({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        targetTagName: target?.tagName ?? null,
        targetIsContentEditable: Boolean(target?.isContentEditable),
        isModalOpen: state.isModalOpen,
        isPracticeView: state.isPracticeView,
        isSubmitted: state.isSubmitted,
        hasSelectedLetter: state.hasSelectedLetter,
        canGoPrev: state.canGoPrev,
      });

      if (!action) return;
      event.preventDefault();
      if (action.type === 'select') {
        state.onSelect(action.letter);
      } else if (action.type === 'submit') {
        state.onSubmit();
      } else if (action.type === 'next') {
        state.onNext();
      } else if (action.type === 'prev') {
        state.onPrev();
      } else if (action.type === 'note') {
        state.onNote();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isCurrentSaved = activeQuestion
    ? savedErrors.some((entry) => entry.question.id === activeQuestion.id)
    : false;

  const yearsRangeLabel = useMemo(() => {
    if (yearsScanned.length === 0) return null;
    const minYear = Math.min(...yearsScanned);
    const maxYear = Math.max(...yearsScanned);
    return minYear === maxYear ? `${maxYear}` : `${minYear}–${maxYear}`;
  }, [yearsScanned]);

  const showAutocomplete = isDropdownOpen && autocompleteSuggestions.length > 0;

  return (
    <div className="mx-auto max-w-4xl space-y-7 animate-stage-enter">
      {/* Command Bar + Intelligent Autocomplete */}
      <section aria-label="Treino Cirúrgico por Assunto" className="space-y-4">
        {!activeTopic ? (
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7] sm:text-3xl">
              Praticar por Assunto
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
              Busque qualquer tema para resolver apenas questões oficiais do ENEM filtradas direto
              do índice semântico.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#78716C] dark:text-[#8E96A8]">
              <span className="font-semibold text-[#18181B] dark:text-[#F4F5F7]">Assunto ativo:</span>
              <span
                className="font-semibold text-indigo-600 dark:text-indigo-400"
                data-testid="active-topic-label"
              >
                {activeTopic}
              </span>
              {isAdvancedMode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    data-testid="advanced-mode-indicator"
                    className="font-semibold text-amber-700 dark:text-amber-400"
                  >
                    Aprofundamento (nível avançado)
                  </span>
                </>
              )}
              {!isSearching && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{DISCIPLINE_LABELS[activeDiscipline]}</span>
                  {totalQuestions > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className="font-mono tabular-nums text-[#57534E] dark:text-[#C9D0DE]"
                        data-testid="topic-match-count"
                      >
                        {totalQuestions}{' '}
                        {totalQuestions === 1 ? 'questão oficial' : 'questões oficiais'}
                        {yearsRangeLabel ? ` (${yearsRangeLabel})` : ''}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onLearnTopic && (
                <button
                  type="button"
                  data-testid="topic-bridge-learn-btn"
                  onClick={() => onLearnTopic(activeTopic, activeDiscipline)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-100/80 dark:border-indigo-500/35 dark:bg-indigo-500/12 dark:text-indigo-300 dark:hover:bg-indigo-500/20 whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Estudar teoria</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleChangeTopic}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-white px-3 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#A3AAB8] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Trocar assunto</span>
              </button>
            </div>
          </div>
        )}

        {/* Prominent Topic Search Form with Intelligent Autocomplete Dropdown */}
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
                aria-controls="topic-autocomplete-listbox"
                aria-autocomplete="list"
                data-testid="topic-search-input"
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
                placeholder='Ex: "Porcentagem e Razão", "Progressão Aritmética", "Eletroquímica", "Era Vargas"...'
                aria-label="Digite o assunto específico do ENEM que deseja treinar"
                className="h-12 w-full rounded-xl border border-[#E7E5DF] bg-white pl-10 pr-4 text-sm text-[#18181B] placeholder:text-[#A8A29E] focus:border-indigo-500 focus:outline-none dark:border-[#222731] dark:bg-[#13161C] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-indigo-400"
              />
            </div>

            <button
              type="submit"
              disabled={!queryInput.trim() || isSearching}
              data-testid="topic-search-submit"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:bg-[#E7E5DF] disabled:text-[#A8A29E] disabled:cursor-not-allowed dark:bg-indigo-500 dark:text-white dark:hover:bg-indigo-400 dark:disabled:bg-[#1B2029] dark:disabled:text-[#5B6374] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              {isSearching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Buscando...</span>
                </>
              ) : (
                <>
                  <span>Treinar Assunto</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          {/* Intelligent Autocomplete Listbox with Exact Official Question Counts */}
          {showAutocomplete && (
            <div
              id="topic-autocomplete-listbox"
              role="listbox"
              data-testid="topic-autocomplete-list"
              aria-label="Sugestões de assuntos indexados do ENEM"
              className="absolute left-0 right-0 sm:right-[164px] top-[54px] z-20 overflow-hidden rounded-xl border border-[#E7E5DF] bg-white shadow-xl dark:border-[#252A35] dark:bg-[#13161C] dark:shadow-2xl"
            >
              <div className="divide-y divide-[#F2F0EB] dark:divide-[#1C2029] max-h-72 overflow-y-auto">
                {autocompleteSuggestions.map((item, idx) => {
                  const isHighlighted = idx === highlightedIndex;
                  const isMastered = masteredTopicKeys.has(makeMasteryTopicKey(item.topic));
                  return (
                    <button
                      key={item.topic}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        void launchTopicSearch(item.topic);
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
                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                              ✓ Concluído
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#78716C] dark:text-[#8E96A8]">
                          {SHORT_DISCIPLINE_LABELS[item.area]} · {item.minYear}–{item.maxYear}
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

      {/* Initial State: Clean Editorial High-Incidence List */}
      {!activeTopic && !isSearching && (
        <section
          aria-label="Sugestões rápidas de assuntos que mais caem no ENEM"
          className="rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#13161C] space-y-4"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
              Assuntos que mais caem no ENEM
            </h2>
            <span className="text-xs text-[#78716C] dark:text-[#8E96A8] tabular-nums">
              {semanticIndex
                ? `${semanticIndex.totalQuestions} questões oficiais indexadas`
                : 'Clique em qualquer tema para iniciar'}
            </span>
          </div>

          <div
            data-testid="suggested-topics-grid"
            className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
          >
            {quickSuggestions.map((item) => {
              const isMastered = masteredTopicKeys.has(makeMasteryTopicKey(item.label));
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => void launchTopicSearch(item.label)}
                  className={`group flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                    isMastered
                      ? 'border-emerald-200/80 bg-emerald-50/50 hover:border-emerald-300 dark:border-emerald-500/30 dark:bg-emerald-500/6 dark:hover:border-emerald-400/50'
                      : 'border-[#E7E5DF]/90 bg-[#F8F7F4]/60 hover:border-indigo-300 hover:bg-indigo-50/30 dark:border-[#1E222B] dark:bg-[#101319] dark:hover:border-indigo-400/50 dark:hover:bg-[#161A23]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#18181B] group-hover:text-indigo-700 dark:text-[#F4F5F7] dark:group-hover:text-indigo-300 truncate transition-colors">
                      {item.label}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#78716C] dark:text-[#8E96A8] mt-0.5">
                      <span>{SHORT_DISCIPLINE_LABELS[item.discipline]}</span>
                      {typeof item.count === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                            {item.count} {item.count === 1 ? 'questão' : 'questões'}
                          </span>
                        </>
                      )}
                      {isMastered && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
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
        </section>
      )}

      {/* Discreet Loading Indicator */}
      {(isSearching || isLoadingQuestion) && (
        <div
          role="status"
          aria-busy="true"
          data-testid="topic-searching-indicator"
          className="space-y-6 rounded-2xl border border-[#E7E5DF] bg-white p-6 dark:border-[#1E222B] dark:bg-[#13161C]"
        >
          <div className="flex items-center gap-3 text-sm text-indigo-700 dark:text-indigo-300">
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>
              Buscando questões oficiais de{' '}
              <strong className="text-[#18181B] dark:text-[#F4F5F7]">{activeTopic}</strong> nas
              provas do ENEM...
            </span>
          </div>
          <div className="space-y-3 animate-pulse">
            <div className="h-4 w-3/4 rounded bg-[#E7E5DF] dark:bg-[#1B2029]" />
            <div className="h-4 w-full rounded bg-[#EFECE6] dark:bg-[#181C24]" />
            <div className="h-4 w-5/6 rounded bg-[#EFECE6] dark:bg-[#181C24]" />
            <div className="grid gap-2.5 pt-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] dark:border-[#1E222B] dark:bg-[#101319]"
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Clean Empty State if no official question matched */}
      {!isSearching && !isLoadingQuestion && activeTopic && totalQuestions === 0 && (
        <section
          aria-label="Nenhuma questão oficial encontrada"
          className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-10 text-center dark:border-[#1E222B] dark:bg-[#13161C] space-y-3"
        >
          <h2 className="font-display text-base font-semibold text-[#18181B] dark:text-[#F4F5F7]">
            Nenhuma questão oficial encontrada para “{activeTopic}”
          </h2>
          <p className="mx-auto max-w-lg text-sm text-[#57534E] dark:text-[#98A1B3]">
            Não exibimos questões aleatórias fora do tema. Tente selecionar um assunto nas
            sugestões do autocomplete ou usar um termo mais próximo do edital do ENEM.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            {onLearnTopic && (
              <button
                type="button"
                onClick={() => onLearnTopic(activeTopic, activeDiscipline)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-4 py-2 text-sm font-medium text-[#18181B] transition-colors hover:border-[#D6D3CB] dark:border-[#222731] dark:bg-[#171B22] dark:text-[#F4F5F7]"
              >
                <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span>Estudar este tema primeiro</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleChangeTopic}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <span>Escolher outro assunto</span>
            </button>
          </div>
        </section>
      )}

      {/* Active Official Isolated Question + Immediate Surgical Diagnostic */}
      {!isSearching && !isLoadingQuestion && activeQuestion && activeClassification && (
        <>
          <QuestionStage
            question={activeQuestion}
            questionIndex={safeIndex}
            totalQuestions={totalQuestions}
            classification={activeClassification}
            isClassifying={isClassifying}
            classificationError={classificationError}
            elapsedSeconds={elapsedSeconds}
            selectedLetter={selectedLetter}
            eliminatedLetters={eliminatedLetters}
            isChute={isChute}
            isSubmitted={isSubmitted}
            sniperMode={false}
            onSelectLetter={handleSelectLetter}
            onToggleEliminate={handleToggleEliminate}
            onToggleChute={() => setIsChute((prev) => !prev)}
            onSubmitAnswer={handleSubmitAnswer}
            onNextQuestion={handleNextTopicQuestion}
            onPrevQuestion={handlePrevTopicQuestion}
            nextButtonLabel="Próxima Questão deste Assunto"
            questionNotesCount={
              studyNotes.filter((n) => n.questionId === activeQuestion.id).length
            }
            onOpenNotes={onOpenStudyNotes ? handleOpenQuestionNotes : undefined}
          />

          {isSubmitted && selectedLetter && (
            <div ref={diagnosticAnchorRef}>
              <DiagnosticPanel
                isCorrect={selectedLetter === activeQuestion.correctAlternative}
                selectedLetter={selectedLetter}
                correctAlternative={activeQuestion.correctAlternative}
                isChute={isChute}
                timeSpentSeconds={elapsedSeconds}
                classification={activeClassification}
                diagnostic={diagnostic}
                isLoading={isDiagnosing}
                errorMessage={diagnosticError}
                isSavedInNotebook={isCurrentSaved}
                onSaveToNotebook={() =>
                  onToggleSaveError({
                    question: activeQuestion,
                    classification: activeClassification,
                    selectedLetter,
                    isChute,
                    timeSpentSeconds: elapsedSeconds,
                    diagnostic,
                  })
                }
                onRetryDiagnostic={() =>
                  void requestDiagnostic(
                    activeQuestion,
                    selectedLetter,
                    isChute,
                    elapsedSeconds,
                    activeClassification
                  )
                }
                onOpenAiModal={onOpenAiModal}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
