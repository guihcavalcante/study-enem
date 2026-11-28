import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { TopBar, type ActiveView } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { QuestionStage } from './components/QuestionStage';
import { DiagnosticPanel } from './components/DiagnosticPanel';
import { ErrorNotebookView } from './components/ErrorNotebookView';
import { FALLBACK_ENEM_QUESTIONS } from './data/fallbackQuestions';
import {
  calculateStreak,
  calculateTriEstimate,
  filterQuestions,
  getBaselineClassification,
} from './utils/triEngine';
import {
  loadAttempts,
  loadCachedClassifications,
  loadSavedErrors,
  saveAttemptsToStorage,
  saveCachedClassifications,
  saveErrorsToStorage,
} from './utils/storage';
import type {
  AlternativeLetter,
  AttemptRecord,
  DiagnosticFeedback,
  DisciplineId,
  EnemExamSummary,
  EnemQuestion,
  QuestionClassification,
  QuestionsApiResponse,
  SavedErrorEntry,
  TriLevelFilter,
} from './types/enem';

const DEFAULT_EXAMS: EnemExamSummary[] = [
  { title: 'ENEM 2023', year: 2023 },
  { title: 'ENEM 2022', year: 2022 },
  { title: 'ENEM 2021', year: 2021 },
  { title: 'ENEM 2020', year: 2020 },
  { title: 'ENEM 2019', year: 2019 },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('practice');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Exam pool & filters
  const [exams, setExams] = useState<EnemExamSummary[]>(DEFAULT_EXAMS);
  const [selectedYear, setSelectedYear] = useState<number>(2023);
  const [selectedDiscipline, setSelectedDiscipline] = useState<DisciplineId>('all');
  const [selectedTriLevel, setSelectedTriLevel] = useState<TriLevelFilter>('all');
  const [sniperMode, setSniperMode] = useState<boolean>(false);

  const [questions, setQuestions] = useState<EnemQuestion[]>(FALLBACK_ENEM_QUESTIONS);
  const [dataSource, setDataSource] = useState<'api' | 'fallback'>('api');
  const [sourceNotice, setSourceNotice] = useState<string | null>(null);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState<boolean>(true);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  // Classifications cache (persisted in LocalStorage + updated silently by Gemini)
  const [classifications, setClassifications] = useState<Record<string, QuestionClassification>>(
    () => loadCachedClassifications()
  );
  const [isClassifying, setIsClassifying] = useState<boolean>(false);
  const [classificationError, setClassificationError] = useState<string | null>(null);

  // Active question interaction state
  const [selectedLetter, setSelectedLetter] = useState<AlternativeLetter | null>(null);
  const [eliminatedLetters, setEliminatedLetters] = useState<AlternativeLetter[]>([]);
  const [isChute, setIsChute] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  // Surgical diagnostic state
  const [diagnostic, setDiagnostic] = useState<DiagnosticFeedback | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState<boolean>(false);
  const [diagnosticError, setDiagnosticError] = useState<string | null>(null);

  // Persistent student performance & Caderno de Erros
  const [attempts, setAttempts] = useState<AttemptRecord[]>(() => loadAttempts());
  const [savedErrors, setSavedErrors] = useState<SavedErrorEntry[]>(() => loadSavedErrors());

  // Avoid duplicate in-flight classification requests for the same question
  const classifyingIdsRef = useRef<Set<string>>(new Set());
  const diagnosticAnchorRef = useRef<HTMLDivElement | null>(null);

  // Load exam years list once
  useEffect(() => {
    let active = true;
    fetch('/api/enem/exams')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { exams?: EnemExamSummary[] } | null) => {
        if (active && data?.exams && data.exams.length > 0) {
          setExams(data.exams);
        }
      })
      .catch(() => {
        // Keeps DEFAULT_EXAMS
      });
    return () => {
      active = false;
    };
  }, []);

  // Reset active question state helper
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

  // Load real ENEM questions when year or discipline changes
  const fetchQuestions = useCallback(
    async (year: number, discipline: DisciplineId) => {
      setIsLoadingQuestions(true);
      setSourceNotice(null);
      resetQuestionInteraction();
      setCurrentIndex(0);

      try {
        const params = new URLSearchParams({
          year: String(year),
          discipline,
        });
        const response = await fetch(`/api/enem/questions?${params.toString()}`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = (await response.json()) as QuestionsApiResponse;
        if (Array.isArray(data.questions) && data.questions.length > 0) {
          setQuestions(data.questions);
          setDataSource(data.source);
          setSourceNotice(data.notice ?? null);
        } else {
          setQuestions(FALLBACK_ENEM_QUESTIONS);
          setDataSource('fallback');
          setSourceNotice(
            'Nenhuma questão retornada pela API externa. Exibindo banco local de questões reais.'
          );
        }
      } catch {
        setQuestions(FALLBACK_ENEM_QUESTIONS);
        setDataSource('fallback');
        setSourceNotice(
          'Não foi possível contatar a API externa do ENEM. Carregamos 5 questões reais do banco local.'
        );
      } finally {
        setIsLoadingQuestions(false);
      }
    },
    [resetQuestionInteraction]
  );

  useEffect(() => {
    void fetchQuestions(selectedYear, selectedDiscipline);
  }, [selectedYear, selectedDiscipline, fetchQuestions]);

  // Filtered question stream (Area, TRI Level, Sniper Mode)
  const filteredQuestions = useMemo(
    () =>
      filterQuestions(questions, classifications, {
        discipline: selectedDiscipline,
        triLevel: selectedTriLevel,
        sniperMode,
      }),
    [questions, classifications, selectedDiscipline, selectedTriLevel, sniperMode]
  );

  const safeIndex =
    filteredQuestions.length > 0 ? Math.min(currentIndex, filteredQuestions.length - 1) : 0;
  const activeQuestion: EnemQuestion | null = filteredQuestions[safeIndex] ?? null;

  const activeClassification: QuestionClassification | null = useMemo(() => {
    if (!activeQuestion) return null;
    return classifications[activeQuestion.id] ?? getBaselineClassification(activeQuestion);
  }, [activeQuestion, classifications]);

  // Silent Gemini classification when a question appears on screen
  useEffect(() => {
    if (!activeQuestion || activeView !== 'practice') return;

    const existing = classifications[activeQuestion.id];
    if (existing?.classifiedBy === 'gemini') {
      setIsClassifying(false);
      setClassificationError(null);
      return;
    }

    if (classifyingIdsRef.current.has(activeQuestion.id)) {
      return;
    }

    let cancelled = false;
    classifyingIdsRef.current.add(activeQuestion.id);
    setIsClassifying(true);
    setClassificationError(null);

    fetch('/api/gemini/classify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionId: activeQuestion.id,
        title: activeQuestion.title,
        discipline: activeQuestion.discipline,
        context: activeQuestion.context,
        alternativesIntroduction: activeQuestion.alternativesIntroduction,
        alternatives: activeQuestion.alternatives,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Falha ao classificar questão via Gemini.');
        }
        return data as QuestionClassification;
      })
      .then((result) => {
        if (cancelled) return;
        setClassifications((prev) => {
          const next = { ...prev, [activeQuestion.id]: result };
          saveCachedClassifications(next);
          return next;
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setClassificationError(err instanceof Error ? err.message : 'Erro na classificação IA.');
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
  }, [activeQuestion, activeView, classifications]);

  // Live per-question timer (stops upon submitting or leaving practice view)
  useEffect(() => {
    if (activeView !== 'practice' || !activeQuestion || isSubmitted || isLoadingQuestions) {
      return;
    }

    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(interval);
  }, [activeView, activeQuestion, isSubmitted, isLoadingQuestions]);

  // Request surgical diagnostic from Gemini server route
  const requestSurgicalDiagnostic = useCallback(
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
        const response = await fetch('/api/gemini/diagnose', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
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
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Erro ao gerar diagnóstico cirúrgico.');
        }

        const feedback = data as DiagnosticFeedback;
        setDiagnostic(feedback);

        // If user already saved this entry to Caderno de Erros while loading, enrich it
        setSavedErrors((prev) => {
          const idx = prev.findIndex((entry) => entry.question.id === question.id);
          if (idx === -1) return prev;
          const updated = [...prev];
          updated[idx] = { ...updated[idx], diagnostic: feedback };
          saveErrorsToStorage(updated);
          return updated;
        });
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
    []
  );

  // Handlers
  const handleSelectLetter = (letter: AlternativeLetter) => {
    if (isSubmitted) return;
    setSelectedLetter(letter);
    // Un-eliminate if student consciously picks a previously struck-through option
    setEliminatedLetters((prev) => prev.filter((item) => item !== letter));
  };

  const handleToggleEliminate = (letter: AlternativeLetter) => {
    if (isSubmitted) return;
    setEliminatedLetters((prev) => {
      const exists = prev.includes(letter);
      if (exists) {
        return prev.filter((item) => item !== letter);
      }
      if (selectedLetter === letter) {
        setSelectedLetter(null);
      }
      return [...prev, letter];
    });
  };

  const handleSubmitAnswer = () => {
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

    setAttempts((prev) => {
      const next = [...prev, record];
      saveAttemptsToStorage(next);
      return next;
    });

    void requestSurgicalDiagnostic(
      activeQuestion,
      selectedLetter,
      isChute,
      elapsedSeconds,
      activeClassification
    );
  };

  const handleNextQuestion = () => {
    if (filteredQuestions.length === 0) return;
    resetQuestionInteraction();
    setCurrentIndex((prev) => (prev + 1) % filteredQuestions.length);
  };

  const handlePrevQuestion = () => {
    if (safeIndex <= 0) return;
    resetQuestionInteraction();
    setCurrentIndex(safeIndex - 1);
  };

  const handleSaveToNotebook = () => {
    if (!activeQuestion || !activeClassification || !selectedLetter) return;

    setSavedErrors((prev) => {
      const exists = prev.some((e) => e.question.id === activeQuestion.id);
      if (exists) {
        const next = prev.filter((e) => e.question.id !== activeQuestion.id);
        saveErrorsToStorage(next);
        return next;
      }

      const newEntry: SavedErrorEntry = {
        id: `${activeQuestion.id}-${Date.now()}`,
        savedAt: Date.now(),
        question: activeQuestion,
        classification: activeClassification,
        selectedLetter,
        isCorrect: selectedLetter === activeQuestion.correctAlternative,
        isChute,
        timeSpentSeconds: elapsedSeconds,
        diagnostic,
      };
      const next = [newEntry, ...prev];
      saveErrorsToStorage(next);
      return next;
    });
  };

  const handleRemoveNotebookEntry = (id: string) => {
    setSavedErrors((prev) => {
      const next = prev.filter((entry) => entry.id !== id);
      saveErrorsToStorage(next);
      return next;
    });
  };

  const handleReviewFromNotebook = (entry: SavedErrorEntry) => {
    setSelectedDiscipline('all');
    setSelectedTriLevel('all');
    setSniperMode(false);
    setQuestions((prev) => {
      const existsIdx = prev.findIndex((q) => q.id === entry.question.id);
      if (existsIdx !== -1) {
        setCurrentIndex(existsIdx);
        return prev;
      }
      setCurrentIndex(0);
      return [entry.question, ...prev];
    });
    setClassifications((prev) => {
      const next = { ...prev, [entry.question.id]: entry.classification };
      saveCachedClassifications(next);
      return next;
    });
    resetQuestionInteraction();
    setActiveView('practice');
  };

  const handleResetFilters = () => {
    setSelectedDiscipline('all');
    setSelectedTriLevel('all');
    setSniperMode(false);
    setCurrentIndex(0);
    resetQuestionInteraction();
  };

  const handleResetSession = () => {
    setAttempts([]);
    saveAttemptsToStorage([]);
    setCurrentIndex(0);
    resetQuestionInteraction();
    setActiveView('practice');
  };

  const streak = useMemo(() => calculateStreak(attempts), [attempts]);
  const triEstimate = useMemo(() => calculateTriEstimate(attempts), [attempts]);

  const isCurrentSaved = activeQuestion
    ? savedErrors.some((entry) => entry.question.id === activeQuestion.id)
    : false;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#E6ECF5] flex flex-col">
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        savedErrorsCount={savedErrors.length}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        onResetSession={handleResetSession}
      />

      <div className="flex flex-1 min-w-0">
        <Sidebar
          exams={exams}
          selectedYear={selectedYear}
          onSelectYear={(year) => {
            setSelectedYear(year);
            setMobileSidebarOpen(false);
          }}
          selectedDiscipline={selectedDiscipline}
          onSelectDiscipline={(disc) => {
            setSelectedDiscipline(disc);
            setCurrentIndex(0);
            resetQuestionInteraction();
            setMobileSidebarOpen(false);
          }}
          selectedTriLevel={selectedTriLevel}
          onSelectTriLevel={(level) => {
            setSelectedTriLevel(level);
            setCurrentIndex(0);
            resetQuestionInteraction();
            setMobileSidebarOpen(false);
          }}
          sniperMode={sniperMode}
          onToggleSniperMode={() => {
            setSniperMode((prev) => !prev);
            setCurrentIndex(0);
            resetQuestionInteraction();
          }}
          streak={streak}
          triEstimate={triEstimate}
          questionCountInFilter={filteredQuestions.length}
          isOpenMobile={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onResetFilters={handleResetFilters}
        />

        <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 lg:px-12 lg:py-8">
          {activeView === 'notebook' ? (
            <ErrorNotebookView
              entries={savedErrors}
              onReviewQuestion={handleReviewFromNotebook}
              onRemoveEntry={handleRemoveNotebookEntry}
              onGoToPractice={() => setActiveView('practice')}
            />
          ) : (
            <div className="mx-auto max-w-4xl">
              {/* Fallback notice banner (only if external ENEM API fell back to local bank) */}
              {dataSource === 'fallback' && sourceNotice && (
                <div
                  role="status"
                  className="mb-6 flex flex-col gap-2 rounded-xl border border-amber-500/35 bg-amber-500/8 px-4 py-3 text-xs text-amber-200 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                    <span>{sourceNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void fetchQuestions(selectedYear, selectedDiscipline)}
                    className="inline-flex items-center gap-1.5 font-medium text-amber-100 underline-offset-2 hover:underline whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tentar API novamente</span>
                  </button>
                </div>
              )}

              {isLoadingQuestions ? (
                <div className="space-y-6 animate-pulse" aria-busy="true">
                  <div className="space-y-3 border-b border-[#1E2738] pb-5">
                    <div className="h-3.5 w-56 rounded bg-[#182132]" />
                    <div className="h-7 w-72 rounded bg-[#1D273B]" />
                    <div className="h-3.5 w-80 rounded bg-[#161F2F]" />
                  </div>
                  <div className="space-y-3">
                    <div className="h-4 w-full rounded bg-[#161F2F]" />
                    <div className="h-4 w-11/12 rounded bg-[#161F2F]" />
                    <div className="h-4 w-4/5 rounded bg-[#161F2F]" />
                  </div>
                  <div className="space-y-2.5 pt-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <div key={n} className="h-14 w-full rounded-xl bg-[#111725] border border-[#1E2738]" />
                    ))}
                  </div>
                </div>
              ) : !activeQuestion || !activeClassification ? (
                <div className="rounded-xl border border-[#1E2738] bg-[#101624] px-6 py-12 text-center">
                  <h2 className="text-lg font-semibold text-white">
                    Nenhuma questão encontrada para esses filtros
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                    A combinação atual de Área, Nível TRI e Modo Sniper não retornou questões neste
                    caderno. Limpe os filtros ou selecione outra edição do ENEM.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-5 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : (
                <>
                  <QuestionStage
                    question={activeQuestion}
                    questionIndex={safeIndex}
                    totalQuestions={filteredQuestions.length}
                    classification={activeClassification}
                    isClassifying={isClassifying}
                    classificationError={classificationError}
                    elapsedSeconds={elapsedSeconds}
                    selectedLetter={selectedLetter}
                    eliminatedLetters={eliminatedLetters}
                    isChute={isChute}
                    isSubmitted={isSubmitted}
                    sniperMode={sniperMode}
                    onSelectLetter={handleSelectLetter}
                    onToggleEliminate={handleToggleEliminate}
                    onToggleChute={() => setIsChute((prev) => !prev)}
                    onSubmitAnswer={handleSubmitAnswer}
                    onNextQuestion={handleNextQuestion}
                    onPrevQuestion={handlePrevQuestion}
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
                        onSaveToNotebook={handleSaveToNotebook}
                        onRetryDiagnostic={() =>
                          void requestSurgicalDiagnostic(
                            activeQuestion,
                            selectedLetter,
                            isChute,
                            elapsedSeconds,
                            activeClassification
                          )
                        }
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
