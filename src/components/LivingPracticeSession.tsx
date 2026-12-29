import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { QuestionStage } from './QuestionStage';
import { DiagnosticPanel } from './DiagnosticPanel';
import { FALLBACK_ENEM_QUESTIONS } from '../data/fallbackQuestions';
import {
  diagnoseAttemptWithGemini,
  fetchOfficialQuestionByYearAndIndex,
  loadSemanticIndex,
  prefetchOfficialQuestion,
} from '../utils/enemClient';
import { AREA_SHORT_LABELS } from '../utils/masteryEngine';
import {
  buildInterleavedQuestionQueue,
  buildMicroReviewQueue,
  summarizeSessionByTopic,
} from '../utils/learningCycleEngine';
import { resolvePracticeShortcut } from '../utils/keyboardShortcuts';
import { getBaselineClassification } from '../utils/triEngine';
import type {
  AlternativeLetter,
  AttemptRecord,
  ConcreteDiscipline,
  DiagnosticFeedback,
  EnemQuestion,
  LivingQuestionSlot,
  LivingSessionConfig,
  QuestionClassification,
  ReviewRadarEntry,
  SavedErrorEntry,
  StudyNoteEntry,
  StudyNoteQuestionContext,
} from '../types/enem';

export interface LivingAnsweredItem {
  slotIndex: number;
  questionId: string;
  sourceTopicId: string;
  sourceTopicTitle: string;
  sourceSearchQuery: string;
  sourceArea: ConcreteDiscipline;
  sourceSubDisciplineLabel: string;
  selectedLetter: AlternativeLetter;
  correctAlternative: AlternativeLetter;
  isCorrect: boolean;
  isChute: boolean;
  timeSpentSeconds: number;
}

interface LivingPracticeSessionProps {
  session: LivingSessionConfig;
  existingRadar: ReviewRadarEntry[];
  isModalOpen: boolean;
  savedErrors: SavedErrorEntry[];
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
  onOpenAiModal: () => void;
  onCompleteSession: (answeredItems: LivingAnsweredItem[]) => void;
  onExit: () => void;
  studyNotes?: StudyNoteEntry[];
  onOpenStudyNotes?: (context: StudyNoteQuestionContext, prefillTerm?: string) => void;
}

function pickFallbackQuestionForSlot(
  slot: LivingQuestionSlot,
  slotIdx: number
): EnemQuestion {
  const areaMatches = FALLBACK_ENEM_QUESTIONS.filter((q) => q.discipline === slot.sourceArea);
  const pool = areaMatches.length > 0 ? areaMatches : FALLBACK_ENEM_QUESTIONS;
  const base = pool[slotIdx % pool.length];
  return {
    ...base,
    id: `${base.id}-slot-${slotIdx}`,
    classification: {
      assunto_especifico: slot.sourceTopicTitle,
      nivel_tri: slot.nivel_tri,
      habilidade_inep: slot.habilidade_inep || base.classification?.habilidade_inep || 'H1 - Competência 1',
      classifiedBy: 'baseline',
    },
  };
}

export function LivingPracticeSession({
  session,
  existingRadar,
  isModalOpen,
  savedErrors,
  onRecordAttempt,
  onToggleSaveError,
  onEnrichSavedDiagnostic,
  onOpenAiModal,
  onCompleteSession,
  onExit,
  studyNotes = [],
  onOpenStudyNotes,
}: LivingPracticeSessionProps) {
  const [slots, setSlots] = useState<LivingQuestionSlot[]>([]);
  const [isGeminiIndex, setIsGeminiIndex] = useState(false);
  const [isBuildingQueue, setIsBuildingQueue] = useState(true);
  const [currentSlotIdx, setCurrentSlotIdx] = useState(0);

  const [resolvedQuestion, setResolvedQuestion] = useState<EnemQuestion | null>(null);
  const [isLoadingQuestion, setIsLoadingQuestion] = useState(true);
  const [usedFallbackNotice, setUsedFallbackNotice] = useState(false);

  const [selectedLetter, setSelectedLetter] = useState<AlternativeLetter | null>(null);
  const [eliminatedLetters, setEliminatedLetters] = useState<AlternativeLetter[]>([]);
  const [isChute, setIsChute] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [diagnostic, setDiagnostic] = useState<DiagnosticFeedback | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnosticError, setDiagnosticError] = useState<string | null>(null);

  const [answeredBySlot, setAnsweredBySlot] = useState<Record<number, LivingAnsweredItem>>({});
  const [showSummary, setShowSummary] = useState(false);

  const diagnosticAnchorRef = useRef<HTMLDivElement | null>(null);
  const hasReportedCompletionRef = useRef(false);
  const radarSnapshotRef = useRef<ReviewRadarEntry[]>(existingRadar);

  // Build interleaved or micro-review queue from official enem-index.json
  useEffect(() => {
    let active = true;
    radarSnapshotRef.current = existingRadar;
    hasReportedCompletionRef.current = false;
    setShowSummary(false);
    setAnsweredBySlot({});
    setCurrentSlotIdx(0);
    setIsBuildingQueue(true);
    setUsedFallbackNotice(false);

    loadSemanticIndex()
      .then((doc) => {
        if (!active) return;
        const items = doc?.items ?? [];
        setIsGeminiIndex(Boolean(doc?.model?.toLowerCase().includes('gemini')));

        const seedOffset = Math.floor(session.nonce % 17);
        const built =
          session.mode === 'review' && session.topics.length === 1
            ? buildMicroReviewQueue(session.topics[0], items, session.targetCount, seedOffset)
            : buildInterleavedQuestionQueue(session.topics, items, {
                targetCount: session.targetCount,
                seedOffset,
              });

        if (built.length > 0) {
          setSlots(built);
        } else {
          // Offline fallback slots if index is unavailable
          const fallbackSlots: LivingQuestionSlot[] = Array.from(
            { length: Math.min(session.targetCount, FALLBACK_ENEM_QUESTIONS.length) },
            (_, idx) => {
              const topic = session.topics[idx % Math.max(1, session.topics.length)];
              const fallbackQ = FALLBACK_ENEM_QUESTIONS[idx % FALLBACK_ENEM_QUESTIONS.length];
              return {
                year: fallbackQ.year,
                index: fallbackQ.index,
                area: topic?.area ?? fallbackQ.discipline,
                nivel_tri: fallbackQ.classification?.nivel_tri ?? 'Médio',
                habilidade_inep: fallbackQ.classification?.habilidade_inep ?? 'H1 - Competência 1',
                assuntos: [topic?.title ?? 'Assunto ENEM'],
                sourceTopicId: topic?.topicId ?? `fallback-${idx}`,
                sourceTopicTitle: topic?.title ?? 'Assunto ENEM',
                sourceArea: topic?.area ?? fallbackQ.discipline,
                sourceSubDisciplineLabel: topic?.subDisciplineLabel ?? 'ENEM',
                sourceSearchQuery: topic?.searchQuery ?? 'Assunto ENEM',
              };
            }
          );
          setSlots(fallbackSlots);
        }
        setIsBuildingQueue(false);
      })
      .catch(() => {
        if (!active) return;
        setSlots([]);
        setIsBuildingQueue(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.nonce]);

  const activeSlot: LivingQuestionSlot | null = slots[currentSlotIdx] ?? null;

  const resetQuestionInteraction = useCallback(() => {
    setSelectedLetter(null);
    setEliminatedLetters([]);
    setIsChute(false);
    setIsSubmitted(false);
    setElapsedSeconds(0);
    setDiagnostic(null);
    setDiagnosticError(null);
    setIsDiagnosing(false);
  }, []);

  // Load current official ENEM question + prefetch next slot
  useEffect(() => {
    if (isBuildingQueue || showSummary || !activeSlot) return;

    let active = true;
    setIsLoadingQuestion(true);
    resetQuestionInteraction();

    const prevAnswered = answeredBySlot[currentSlotIdx];
    if (prevAnswered) {
      setSelectedLetter(prevAnswered.selectedLetter);
      setIsChute(prevAnswered.isChute);
      setElapsedSeconds(prevAnswered.timeSpentSeconds);
      setIsSubmitted(true);
    }

    fetchOfficialQuestionByYearAndIndex(
      activeSlot.year,
      activeSlot.index,
      activeSlot,
      isGeminiIndex
    )
      .then((question) => {
        if (!active) return;
        if (question) {
          setResolvedQuestion(question);
        } else {
          setUsedFallbackNotice(true);
          setResolvedQuestion(pickFallbackQuestionForSlot(activeSlot, currentSlotIdx));
        }
        setIsLoadingQuestion(false);
      })
      .catch(() => {
        if (!active) return;
        setUsedFallbackNotice(true);
        setResolvedQuestion(pickFallbackQuestionForSlot(activeSlot, currentSlotIdx));
        setIsLoadingQuestion(false);
      });

    // Silently prefetch the next question in the queue
    const nextSlot = slots[currentSlotIdx + 1];
    if (nextSlot) {
      prefetchOfficialQuestion(nextSlot, isGeminiIndex);
    }

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBuildingQueue, showSummary, currentSlotIdx, slots, isGeminiIndex]);

  // Per-question timer
  useEffect(() => {
    if (showSummary || isBuildingQueue || isLoadingQuestion || !resolvedQuestion || isSubmitted) {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [showSummary, isBuildingQueue, isLoadingQuestion, resolvedQuestion, isSubmitted]);

  const activeClassification: QuestionClassification | null = useMemo(() => {
    if (!resolvedQuestion || !activeSlot) return null;
    const base = resolvedQuestion.classification ?? getBaselineClassification(resolvedQuestion);
    return {
      ...base,
      assunto_especifico:
        session.mode === 'interleaved'
          ? activeSlot.sourceTopicTitle
          : base.assunto_especifico || activeSlot.sourceTopicTitle,
    };
  }, [resolvedQuestion, activeSlot, session.mode]);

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
            : 'Não foi possível gerar o diagnóstico pedagógico agora.'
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
        if (prev.includes(letter)) return prev.filter((item) => item !== letter);
        if (selectedLetter === letter) setSelectedLetter(null);
        return [...prev, letter];
      });
    },
    [isSubmitted, selectedLetter]
  );

  const handleSubmitAnswer = useCallback(() => {
    if (!resolvedQuestion || !activeClassification || !activeSlot || !selectedLetter || isSubmitted) {
      return;
    }

    const isCorrect = selectedLetter === resolvedQuestion.correctAlternative;
    setIsSubmitted(true);
    window.requestAnimationFrame(() => {
      diagnosticAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    const record: AttemptRecord = {
      questionId: resolvedQuestion.id,
      discipline: resolvedQuestion.discipline,
      nivelTri: activeClassification.nivel_tri,
      selectedLetter,
      correctAlternative: resolvedQuestion.correctAlternative,
      isCorrect,
      isChute,
      timeSpentSeconds: elapsedSeconds,
      timestamp: Date.now(),
    };
    onRecordAttempt(record);

    const answeredItem: LivingAnsweredItem = {
      slotIndex: currentSlotIdx,
      questionId: resolvedQuestion.id,
      sourceTopicId: activeSlot.sourceTopicId,
      sourceTopicTitle: activeSlot.sourceTopicTitle,
      sourceSearchQuery: activeSlot.sourceSearchQuery,
      sourceArea: activeSlot.sourceArea,
      sourceSubDisciplineLabel: activeSlot.sourceSubDisciplineLabel,
      selectedLetter,
      correctAlternative: resolvedQuestion.correctAlternative,
      isCorrect,
      isChute,
      timeSpentSeconds: elapsedSeconds,
    };

    setAnsweredBySlot((prev) => ({ ...prev, [currentSlotIdx]: answeredItem }));

    void requestDiagnostic(
      resolvedQuestion,
      selectedLetter,
      isChute,
      elapsedSeconds,
      activeClassification
    );
  }, [
    resolvedQuestion,
    activeClassification,
    activeSlot,
    selectedLetter,
    isSubmitted,
    isChute,
    elapsedSeconds,
    currentSlotIdx,
    onRecordAttempt,
    requestDiagnostic,
  ]);

  const answeredList = useMemo(
    () =>
      Object.values(answeredBySlot).sort((a, b) => a.slotIndex - b.slotIndex),
    [answeredBySlot]
  );

  const openSessionSummary = useCallback(() => {
    if (!hasReportedCompletionRef.current && answeredList.length > 0) {
      hasReportedCompletionRef.current = true;
      onCompleteSession(answeredList);
    }
    setShowSummary(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [answeredList, onCompleteSession]);

  const handleNext = useCallback(() => {
    if (currentSlotIdx + 1 >= slots.length) {
      openSessionSummary();
      return;
    }
    setCurrentSlotIdx((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentSlotIdx, slots.length, openSessionSummary]);

  const handlePrev = useCallback(() => {
    if (currentSlotIdx <= 0) return;
    setCurrentSlotIdx((prev) => prev - 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentSlotIdx]);

  const handleOpenQuestionNotes = useCallback(
    (prefillTerm?: string) => {
      if (!resolvedQuestion || !onOpenStudyNotes) return;
      onOpenStudyNotes(
        {
          questionId: resolvedQuestion.id,
          questionTitle: resolvedQuestion.title,
          year: resolvedQuestion.year,
          discipline: resolvedQuestion.discipline,
          topic:
            session.hideTopicBeforeSubmit && !isSubmitted
              ? undefined
              : activeClassification?.assunto_especifico,
        },
        prefillTerm
      );
    },
    [
      resolvedQuestion,
      activeClassification,
      session.hideTopicBeforeSubmit,
      isSubmitted,
      onOpenStudyNotes,
    ]
  );

  // Keyboard shortcuts while actively answering
  const shortcutRef = useRef({
    enabled: false,
    isSubmitted: false,
    hasSelectedLetter: false,
    canGoPrev: false,
    onSelect: handleSelectLetter,
    onSubmit: handleSubmitAnswer,
    onNext: handleNext,
    onPrev: handlePrev,
    onNote: () => handleOpenQuestionNotes(),
  });

  shortcutRef.current = {
    enabled: !isModalOpen && !showSummary && !isBuildingQueue && !isLoadingQuestion && Boolean(resolvedQuestion),
    isSubmitted,
    hasSelectedLetter: Boolean(selectedLetter),
    canGoPrev: currentSlotIdx > 0,
    onSelect: handleSelectLetter,
    onSubmit: handleSubmitAnswer,
    onNext: handleNext,
    onPrev: handlePrev,
    onNote: () => handleOpenQuestionNotes(),
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const s = shortcutRef.current;
      const action = resolvePracticeShortcut({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        targetTagName: target?.tagName ?? null,
        targetIsContentEditable: Boolean(target?.isContentEditable),
        isModalOpen: !s.enabled,
        isPracticeView: s.enabled,
        isSubmitted: s.isSubmitted,
        hasSelectedLetter: s.hasSelectedLetter,
        canGoPrev: s.canGoPrev,
      });
      if (!action) return;
      event.preventDefault();
      if (action.type === 'select') s.onSelect(action.letter);
      else if (action.type === 'submit') s.onSubmit();
      else if (action.type === 'next') s.onNext();
      else if (action.type === 'prev') s.onPrev();
      else if (action.type === 'note') s.onNote();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const topicBreakdown = useMemo(
    () => summarizeSessionByTopic(answeredList, radarSnapshotRef.current),
    [answeredList]
  );

  const totalAnswered = answeredList.length;
  const totalCorrect = answeredList.filter((a) => a.isCorrect).length;
  const overallAccuracy =
    totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  const isCurrentSaved = resolvedQuestion
    ? savedErrors.some((entry) => entry.question.id === resolvedQuestion.id)
    : false;

  // --- SUMMARY VIEW ---
  if (showSummary) {
    return (
      <div
        data-testid="session-summary-card"
        className="animate-stage-enter mx-auto max-w-3xl space-y-6 pb-8"
      >
        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {session.mode === 'interleaved'
                ? 'Treino da Semana concluído'
                : 'Revisão concluída'}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl dark:text-[#F4F5F7]">
            Desempenho por assunto
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#98A1B3]">
            Você acertou{' '}
            <span className="font-mono font-semibold tabular-nums text-[#18181B] dark:text-[#F4F5F7]">
              {totalCorrect} de {totalAnswered}
            </span>{' '}
            questões ({overallAccuracy}%). Seus Avisos de Revisão foram recalibrados automaticamente.
          </p>
        </header>

        <section
          aria-label="Resumo por assunto"
          className="rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#13161C]"
        >
          <div className="divide-y divide-[#EFECE6] dark:divide-[#1E222B]">
            {topicBreakdown.map((item) => (
              <div
                key={item.topicId}
                data-testid={`summary-topic-${item.topicId}`}
                className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h2 className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      {item.title}
                    </h2>
                    <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">
                      · {AREA_SHORT_LABELS[item.area]}
                    </span>
                  </div>

                  {item.needsReinforcement ? (
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Reforço Necessário · Revisão antecipada para {item.nextIntervalDays} dia
                      </span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Consolidado · Próxima revisão no Radar em {item.nextIntervalDays} dias
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-24 h-1.5 overflow-hidden rounded-full bg-[#EFECE6] dark:bg-[#1E222B]">
                    <div
                      className={`h-full rounded-full ${
                        item.needsReinforcement
                          ? 'bg-amber-500 dark:bg-amber-400'
                          : 'bg-emerald-600 dark:bg-emerald-400'
                      }`}
                      style={{ width: `${item.accuracyPercent}%` }}
                    />
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#18181B] dark:text-[#F4F5F7] w-20 text-right">
                    {item.correct}/{item.total} ({item.accuracyPercent}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="session-summary-back-btn"
            onClick={onExit}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar para Minha Rotina</span>
          </button>
        </div>
      </div>
    );
  }

  // --- ACTIVE PRACTICE VIEW ---
  const progressPercent =
    slots.length > 0 ? Math.round(((currentSlotIdx + (isSubmitted ? 1 : 0)) / slots.length) * 100) : 0;

  return (
    <div
      data-testid="living-practice-session"
      data-session-mode={session.mode}
      className="animate-stage-enter mx-auto max-w-4xl space-y-6 pb-8"
    >
      {/* Calm Session Top Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              data-testid="exit-living-session-btn"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-white px-3 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#A0A8B8] dark:hover:text-[#F4F5F7] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hoje</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {session.mode === 'interleaved' ? (
                  <Shuffle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{session.title}</span>
              </div>
              <p className="truncate text-xs text-[#78716C] dark:text-[#8E96A8]">
                {session.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8]">
              {totalAnswered > 0 ? `${totalCorrect}/${totalAnswered} acertos` : `${slots.length} questões`}
            </span>

            {totalAnswered > 0 && (
              <button
                type="button"
                data-testid="finish-living-session-btn"
                onClick={openSessionSummary}
                className="rounded-lg border border-indigo-500/40 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-400/40 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25 whitespace-nowrap"
              >
                Encerrar e ver resumo
              </button>
            )}
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7E5DF] dark:bg-[#1E222B]">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300 dark:bg-indigo-400"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {usedFallbackNotice && (
          <p className="text-xs text-[#78716C] dark:text-[#8E96A8]">
            Modo offline ativo: carregando questões do acervo local para manter seu ritmo sem interrupção.
          </p>
        )}
      </div>

      {/* Question Stage or Calm Skeleton */}
      {isBuildingQueue || isLoadingQuestion ? (
        <div className="space-y-6 animate-pulse" aria-busy="true">
          <div className="space-y-3 border-b border-[#E7E5DF] pb-5 dark:border-[#1E222B]">
            <div className="h-3.5 w-48 rounded bg-[#E7E5DF] dark:bg-[#1B2029]" />
            <div className="h-7 w-72 rounded bg-[#E7E5DF] dark:bg-[#202631]" />
            <div className="h-3.5 w-64 rounded bg-[#EFECE6] dark:bg-[#181C24]" />
          </div>
          <div className="space-y-3">
            <div className="h-4 w-full rounded bg-[#EFECE6] dark:bg-[#181C24]" />
            <div className="h-4 w-11/12 rounded bg-[#EFECE6] dark:bg-[#181C24]" />
            <div className="h-4 w-4/5 rounded bg-[#EFECE6] dark:bg-[#181C24]" />
          </div>
          <div className="space-y-2.5 pt-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-14 w-full rounded-xl border border-[#E7E5DF] bg-white dark:border-[#1E222B] dark:bg-[#13161C]"
              />
            ))}
          </div>
        </div>
      ) : !resolvedQuestion || !activeClassification ? (
        <div className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-12 text-center dark:border-[#1E222B] dark:bg-[#13161C]">
          <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F5F7]">
            Não foi possível montar esta bateria agora
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#57534E] dark:text-[#98A1B3]">
            Tente novamente em alguns instantes ou escolha outros assuntos no Edital.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            Voltar para Hoje
          </button>
        </div>
      ) : (
        <>
          <QuestionStage
            question={resolvedQuestion}
            questionIndex={currentSlotIdx}
            totalQuestions={slots.length}
            classification={activeClassification}
            isClassifying={false}
            classificationError={null}
            elapsedSeconds={elapsedSeconds}
            selectedLetter={selectedLetter}
            eliminatedLetters={eliminatedLetters}
            isChute={isChute}
            isSubmitted={isSubmitted}
            sniperMode={false}
            hideTopicBeforeSubmit={session.hideTopicBeforeSubmit}
            onSelectLetter={handleSelectLetter}
            onToggleEliminate={handleToggleEliminate}
            onToggleChute={() => setIsChute((prev) => !prev)}
            onSubmitAnswer={handleSubmitAnswer}
            onNextQuestion={handleNext}
            onPrevQuestion={handlePrev}
            nextButtonLabel={
              currentSlotIdx + 1 >= slots.length ? 'Ver resumo do treino' : 'Próxima questão'
            }
            questionNotesCount={
              studyNotes.filter((n) => n.questionId === resolvedQuestion.id).length
            }
            onOpenNotes={onOpenStudyNotes ? handleOpenQuestionNotes : undefined}
          />

          {isSubmitted && selectedLetter && (
            <div ref={diagnosticAnchorRef}>
              <DiagnosticPanel
                isCorrect={selectedLetter === resolvedQuestion.correctAlternative}
                selectedLetter={selectedLetter}
                correctAlternative={resolvedQuestion.correctAlternative}
                isChute={isChute}
                timeSpentSeconds={elapsedSeconds}
                classification={activeClassification}
                diagnostic={diagnostic}
                isLoading={isDiagnosing}
                errorMessage={diagnosticError}
                isSavedInNotebook={isCurrentSaved}
                onSaveToNotebook={() =>
                  onToggleSaveError({
                    question: resolvedQuestion,
                    classification: activeClassification,
                    selectedLetter,
                    isChute,
                    timeSpentSeconds: elapsedSeconds,
                    diagnostic,
                  })
                }
                onRetryDiagnostic={() =>
                  void requestDiagnostic(
                    resolvedQuestion,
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
