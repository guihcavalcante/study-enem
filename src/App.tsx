import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  MailCheck,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signOut,
  type User,
} from 'firebase/auth';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { QuestionStage } from './components/QuestionStage';
import { DiagnosticPanel } from './components/DiagnosticPanel';
import { ErrorNotebookView } from './components/ErrorNotebookView';
import { AuthModal } from './components/AuthModal';
import { GeminiKeyModal } from './components/GeminiKeyModal';
import { WelcomeGate } from './components/WelcomeGate';
import { TopicPracticeView } from './components/TopicPracticeView';
import { LearnMasterView } from './components/LearnMasterView';
import { SyllabusView } from './components/SyllabusView';
import { MyRoutineView } from './components/MyRoutineView';
import { EssayWorkshopView } from './components/EssayWorkshopView';
import { LivingPracticeSession, type LivingAnsweredItem } from './components/LivingPracticeSession';
import { ExamFiltersDrawer } from './components/ExamFiltersDrawer';
import { StudyNoteDrawer } from './components/StudyNoteDrawer';
import { StudyNotesView } from './components/StudyNotesView';
import { FALLBACK_ENEM_QUESTIONS } from './data/fallbackQuestions';
import { auth } from './lib/firebase';
import {
  DISCIPLINE_LABELS,
  calculateStreak,
  calculateTriEstimate,
  filterQuestions,
  getBaselineClassification,
} from './utils/triEngine';
import {
  ENEM_SYLLABUS,
  calculateSyllabusProgress,
  countSyllabusTopicsInIndex,
  findMatchingSyllabusTopicIds,
  resolveCompletedSyllabusIds,
} from './utils/syllabusEngine';
import { generateEnemRoutine } from './utils/routineEngine';
import {
  INTERLEAVED_MAX_QUESTIONS,
  INTERLEAVED_MIN_QUESTIONS,
  REVIEW_MICRO_SESSION_COUNT,
  createDefaultTargetCourseConfig,
  getRadarOverview,
  recordTopicPerformanceInRadar,
  registerTopicStudiedInRadar,
  resolveTopicDescriptorForRadar,
} from './utils/learningCycleEngine';
import {
  loadAttempts,
  loadCachedClassifications,
  loadGradedEssays,
  loadMasteredTopics,
  loadReviewRadar,
  loadRoutineWeekIndex,
  loadSavedErrors,
  loadSessionAccessMode,
  loadStudyNotes,
  loadSyllabusCheckedIds,
  loadSyllabusDismissedIds,
  loadTargetCourseConfig,
  loadWeeklyFocus,
  saveAttemptsToStorage,
  saveCachedClassifications,
  saveErrorsToStorage,
  saveGradedEssaysToStorage,
  saveMasteredTopicsToStorage,
  saveReviewRadarToStorage,
  saveRoutineWeekIndex,
  saveSessionAccessMode,
  saveStudyNotesToStorage,
  saveSyllabusCheckedIds,
  saveSyllabusDismissedIds,
  saveTargetCourseConfig,
  saveWeeklyFocusToStorage,
  type AccessMode,
} from './utils/storage';
import {
  classifyQuestionWithGemini,
  diagnoseAttemptWithGemini,
  fetchExamQuestions,
  fetchExamsList,
  getGeminiStatus,
  loadSemanticIndex,
  type GeminiClientStatus,
} from './utils/enemClient';
import {
  deleteGradedEssayFromCloud,
  deleteSavedErrorFromCloud,
  deleteStudyNoteFromCloud,
  mergeMasteredTopics,
  saveAttemptToCloud,
  saveGradedEssayToCloud,
  saveTargetCourseToCloud,
  syncLocalAndCloudProgress,
  upsertMasteredTopicToCloud,
  upsertReviewRadarToCloud,
  upsertSavedErrorToCloud,
  upsertStudyNoteToCloud,
} from './utils/cloudSync';
import { computeEssayHistoryStats } from './utils/essayEngine';
import {
  createStudyNoteEntry,
  getNotesForQuestion,
  recordFlashcardOutcome,
} from './utils/studyNotesEngine';
import { resolvePracticeShortcut } from './utils/keyboardShortcuts';
import {
  applyThemeToDocument,
  loadThemePreference,
  saveThemePreference,
  toggleThemeMode,
  type ThemeMode,
} from './utils/theme';
import type {
  ActiveView,
  AlternativeLetter,
  AttemptRecord,
  ConcreteDiscipline,
  DiagnosticFeedback,
  DisciplineId,
  EnemExamSummary,
  EnemQuestion,
  GradedEssayEntry,
  LivingSessionConfig,
  MasteredTopicEntry,
  QuestionClassification,
  ReviewRadarEntry,
  RoutineWeekPlan,
  SavedErrorEntry,
  StudyNoteCategory,
  StudyNoteEntry,
  StudyNoteQuestionContext,
  SyllabusTopic,
  TargetCourseConfig,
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
  const [accessMode, setAccessMode] = useState<AccessMode | null>(() => {
    const saved = loadSessionAccessMode();
    if (saved) return saved;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        saveSessionAccessMode('guest');
        return 'guest';
      }
    }
    return null;
  });
  const [activeView, setActiveView] = useState<ActiveView>('schedule');
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [externalTopicRequest, setExternalTopicRequest] = useState<{
    topic: string;
    nonce: number;
    preferAdvanced?: boolean;
  } | null>(null);
  const [externalLearnRequest, setExternalLearnRequest] = useState<{
    topic: string;
    discipline?: ConcreteDiscipline;
    nonce: number;
  } | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isExamFiltersOpen, setIsExamFiltersOpen] = useState(false);
  const [activeLivingSession, setActiveLivingSession] = useState<LivingSessionConfig | null>(null);
  const [learnReturnView, setLearnReturnView] = useState<'schedule' | 'syllabus'>('schedule');
  const [syllabusToast, setSyllabusToast] = useState<string | null>(null);
  const [isNoteDrawerOpen, setIsNoteDrawerOpen] = useState(false);
  const [noteDrawerContext, setNoteDrawerContext] = useState<StudyNoteQuestionContext | null>(null);
  const [noteDrawerInitialTerm, setNoteDrawerInitialTerm] = useState('');
  const [editingStudyNote, setEditingStudyNote] = useState<StudyNoteEntry | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemePreference(theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => toggleThemeMode(prev));
  }, []);

  // Optional Cloud Auth & Sync (Guest Mode works immediately via LocalStorage)
  const [user, setUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState<boolean>(false);
  const [geminiStatus, setGeminiStatus] = useState<GeminiClientStatus>(() => getGeminiStatus());
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState<boolean>(false);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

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

  // Persistent student performance, Caderno de Erros, Assuntos Dominados & Planejamento
  const [attempts, setAttempts] = useState<AttemptRecord[]>(() => loadAttempts());
  const [savedErrors, setSavedErrors] = useState<SavedErrorEntry[]>(() => loadSavedErrors());
  const [masteredTopics, setMasteredTopics] = useState<MasteredTopicEntry[]>(() =>
    loadMasteredTopics()
  );
  const [syllabusCheckedIds, setSyllabusCheckedIds] = useState<string[]>(() =>
    loadSyllabusCheckedIds()
  );
  const [syllabusDismissedIds, setSyllabusDismissedIds] = useState<string[]>(() =>
    loadSyllabusDismissedIds()
  );
  const [targetCourse, setTargetCourse] = useState<TargetCourseConfig>(() =>
    loadTargetCourseConfig(createDefaultTargetCourseConfig())
  );
  const [routineWeekIndex, setRoutineWeekIndex] = useState<number>(() => loadRoutineWeekIndex());
  const [reviewRadar, setReviewRadar] = useState<ReviewRadarEntry[]>(() => loadReviewRadar());
  const [gradedEssays, setGradedEssays] = useState<GradedEssayEntry[]>(() => loadGradedEssays());
  const [studyNotes, setStudyNotes] = useState<StudyNoteEntry[]>(() => loadStudyNotes());
  const [indexQuestionCounts, setIndexQuestionCounts] = useState<Record<string, number>>({});
  const [isSyllabusIndexLoaded, setIsSyllabusIndexLoaded] = useState<boolean>(false);

  // Refs for clean async sync & deduplication
  const classifyingIdsRef = useRef<Set<string>>(new Set());
  const diagnosticAnchorRef = useRef<HTMLDivElement | null>(null);
  const syncedUidRef = useRef<string | null>(null);
  const savedErrorsRef = useRef<SavedErrorEntry[]>(savedErrors);
  const cloudUserRef = useRef<{ uid: string; emailVerified: boolean } | null>(null);
  const topicPracticeRadarBaseRef = useRef<
    Map<string, { hadPrevious: boolean; previousEntry: ReviewRadarEntry | null }>
  >(new Map());

  useEffect(() => {
    savedErrorsRef.current = savedErrors;
  }, [savedErrors]);

  useEffect(() => {
    cloudUserRef.current = user ? { uid: user.uid, emailVerified: isEmailVerified } : null;
  }, [user, isEmailVerified]);

  // Auto-dismiss transient cloud confirmation toast
  useEffect(() => {
    if (!cloudNotice) return;
    const timer = window.setTimeout(() => setCloudNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [cloudNotice]);

  // Auto-dismiss subtle celebratory syllabus toast
  useEffect(() => {
    if (!syllabusToast) return;
    const timer = window.setTimeout(() => setSyllabusToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [syllabusToast]);

  // Bidirectional LocalStorage <-> Firestore sync upon verified login
  const runCloudSync = useCallback(async (targetUser: User) => {
    setIsSyncingCloud(true);
    setCloudSyncError(null);
    try {
      const displayName =
        targetUser.displayName?.trim() ||
        targetUser.email?.split('@')[0] ||
        'Estudante ENEM';
      const result = await syncLocalAndCloudProgress(
        targetUser.uid,
        displayName,
        loadAttempts(),
        loadSavedErrors(),
        loadMasteredTopics(),
        loadWeeklyFocus(),
        loadReviewRadar(),
        loadTargetCourseConfig(createDefaultTargetCourseConfig()),
        loadGradedEssays(),
        loadStudyNotes()
      );
      setAttempts(result.attempts);
      saveAttemptsToStorage(result.attempts);
      setSavedErrors(result.savedErrors);
      saveErrorsToStorage(result.savedErrors);
      setMasteredTopics(result.masteredTopics);
      saveMasteredTopicsToStorage(result.masteredTopics);
      saveWeeklyFocusToStorage(result.weeklyFocus);
      setReviewRadar(result.reviewRadar);
      saveReviewRadarToStorage(result.reviewRadar);
      setGradedEssays(result.essays);
      saveGradedEssaysToStorage(result.essays);
      setStudyNotes(result.studyNotes);
      saveStudyNotesToStorage(result.studyNotes);
      setTargetCourse((prev) => {
        const merged: TargetCourseConfig = {
          ...result.targetCourse,
          manualPriorityArea: prev.manualPriorityArea ?? null,
        };
        saveTargetCourseConfig(merged);
        return merged;
      });
      syncedUidRef.current = targetUser.uid;

      if (
        result.uploadedAttempts > 0 ||
        result.uploadedErrors > 0 ||
        result.uploadedMasteredTopics > 0
      ) {
        setCloudNotice(
          `Progresso local sincronizado na nuvem (${result.uploadedAttempts} ${
            result.uploadedAttempts === 1 ? 'questão' : 'questões'
          }, ${result.uploadedErrors} ${
            result.uploadedErrors === 1 ? 'item' : 'itens'
          } do Caderno e ${result.uploadedMasteredTopics} ${
            result.uploadedMasteredTopics === 1 ? 'assunto dominado' : 'assuntos dominados'
          }).`
        );
      } else {
        setCloudNotice('Conta conectada. Seu histórico, Caderno e Trilhas estão sincronizados.');
      }
    } catch {
      setCloudSyncError(
        'Não foi possível sincronizar com a nuvem agora. Seu progresso continua salvo localmente neste navegador.'
      );
    } finally {
      setIsSyncingCloud(false);
    }
  }, []);

  // Listen to optional Firebase Authentication state (never blocks Guest Mode)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      const verified = Boolean(nextUser?.emailVerified);
      setIsEmailVerified(verified);

      if (!nextUser) {
        syncedUidRef.current = null;
        setCloudSyncError(null);
        setIsSyncingCloud(false);
        return;
      }

      // Signed-in user automatically enters the Hub in account mode
      setAccessMode('account');
      saveSessionAccessMode('account');

      if (verified && syncedUidRef.current !== nextUser.uid) {
        void runCloudSync(nextUser);
      }
    });

    return () => unsubscribe();
  }, [runCloudSync]);

  // Load exam years list once the user enters the platform
  useEffect(() => {
    if (!accessMode && !user) return;
    let active = true;
    fetchExamsList()
      .then((list) => {
        if (active && list.length > 0) {
          setExams(list);
        }
      })
      .catch(() => {
        // Keeps DEFAULT_EXAMS
      });
    return () => {
      active = false;
    };
  }, [accessMode, user]);

  // Carrega o índice semântico oficial (enem-index.json) uma única vez para contagem real no Edital
  useEffect(() => {
    if (!accessMode && !user) return;
    let active = true;
    loadSemanticIndex()
      .then((doc) => {
        if (!active) return;
        if (doc && doc.items.length > 0) {
          setIndexQuestionCounts(countSyllabusTopicsInIndex(doc.items));
        }
        setIsSyllabusIndexLoaded(true);
      })
      .catch(() => {
        if (active) setIsSyllabusIndexLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [accessMode, user]);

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
        const data = await fetchExamQuestions(year, discipline);
        setQuestions(data.questions);
        setDataSource(data.source);
        setSourceNotice(data.notice ?? null);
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
    if (!accessMode && !user) return;
    void fetchQuestions(selectedYear, selectedDiscipline);
  }, [accessMode, user, selectedYear, selectedDiscipline, fetchQuestions]);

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

  // Silent Gemini classification when a question appears on screen in Modo Simulado
  useEffect(() => {
    if (!activeQuestion || activeView !== 'exam') return;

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

  // Live per-question timer in Modo Simulado (stops upon submitting or leaving exam view)
  useEffect(() => {
    if (activeView !== 'exam' || !activeQuestion || isSubmitted || isLoadingQuestions) {
      return;
    }

    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(interval);
  }, [activeView, activeQuestion, isSubmitted, isLoadingQuestions]);

  // Shared persistence helpers across Treino por Assunto & Modo Simulado
  const handleCacheClassification = useCallback(
    (questionId: string, classification: QuestionClassification) => {
      setClassifications((prev) => {
        const next = { ...prev, [questionId]: classification };
        saveCachedClassifications(next);
        return next;
      });
    },
    []
  );

  const handleRecordAttempt = useCallback((record: AttemptRecord) => {
    setAttempts((prev) => {
      const next = [...prev, record];
      saveAttemptsToStorage(next);
      return next;
    });

    const activeCloudUser = cloudUserRef.current;
    if (activeCloudUser?.emailVerified) {
      void saveAttemptToCloud(activeCloudUser.uid, record).catch(() => {
        setCloudSyncError(
          'Não foi possível salvar esta tentativa na nuvem. Ela permanece salva localmente.'
        );
      });
    }
  }, []);

  const handleEnrichSavedDiagnostic = useCallback(
    (questionId: string, feedback: DiagnosticFeedback) => {
      const existingIdx = savedErrorsRef.current.findIndex(
        (entry) => entry.question.id === questionId
      );
      if (existingIdx === -1) return;

      const updatedEntry: SavedErrorEntry = {
        ...savedErrorsRef.current[existingIdx],
        diagnostic: feedback,
      };
      const next = [...savedErrorsRef.current];
      next[existingIdx] = updatedEntry;
      setSavedErrors(next);
      saveErrorsToStorage(next);

      const activeCloudUser = cloudUserRef.current;
      if (activeCloudUser?.emailVerified) {
        void upsertSavedErrorToCloud(activeCloudUser.uid, updatedEntry).catch(() => {
          setCloudSyncError(
            'Não foi possível atualizar o diagnóstico na nuvem. Ele segue salvo localmente.'
          );
        });
      }
    },
    []
  );

  const handleToggleSaveErrorPayload = useCallback(
    (payload: {
      question: EnemQuestion;
      classification: QuestionClassification;
      selectedLetter: AlternativeLetter;
      isChute: boolean;
      timeSpentSeconds: number;
      diagnostic: DiagnosticFeedback | null;
    }) => {
      const existing = savedErrorsRef.current.find((e) => e.question.id === payload.question.id);
      const activeCloudUser = cloudUserRef.current;

      if (existing) {
        const next = savedErrorsRef.current.filter((e) => e.question.id !== payload.question.id);
        setSavedErrors(next);
        saveErrorsToStorage(next);
        if (activeCloudUser?.emailVerified) {
          void deleteSavedErrorFromCloud(activeCloudUser.uid, payload.question.id).catch(() => {
            setCloudSyncError('Não foi possível remover o item da nuvem agora.');
          });
        }
        return;
      }

      const newEntry: SavedErrorEntry = {
        id: `${payload.question.id}-${Date.now()}`,
        savedAt: Date.now(),
        question: payload.question,
        classification: payload.classification,
        selectedLetter: payload.selectedLetter,
        isCorrect: payload.selectedLetter === payload.question.correctAlternative,
        isChute: payload.isChute,
        timeSpentSeconds: payload.timeSpentSeconds,
        diagnostic: payload.diagnostic,
      };
      const next = [newEntry, ...savedErrorsRef.current];
      setSavedErrors(next);
      saveErrorsToStorage(next);

      if (activeCloudUser?.emailVerified) {
        void upsertSavedErrorToCloud(activeCloudUser.uid, newEntry).catch(() => {
          setCloudSyncError(
            'Item salvo localmente no Caderno de Erros, mas houve erro ao sincronizar com a nuvem.'
          );
        });
      }
    },
    []
  );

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
        handleEnrichSavedDiagnostic(question.id, feedback);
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
    [handleEnrichSavedDiagnostic]
  );

  // Auth handlers
  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setCloudNotice(
        'Você saiu da conta. Seus dados continuam salvos localmente no Modo Convidado.'
      );
    } catch {
      setCloudSyncError('Não foi possível encerrar a sessão agora.');
    }
  };

  const handleCheckEmailVerification = async () => {
    if (!auth.currentUser) return;
    setIsCheckingVerification(true);
    setCloudSyncError(null);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        setIsEmailVerified(true);
        await runCloudSync(auth.currentUser);
      } else {
        setCloudNotice(
          'Ainda não identificamos a confirmação do e-mail. Abra o link enviado à sua caixa de entrada e tente novamente.'
        );
      }
    } catch {
      setCloudSyncError('Não foi possível verificar o status do e-mail agora.');
    } finally {
      setIsCheckingVerification(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setIsCheckingVerification(true);
    setCloudSyncError(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setCloudNotice('Novo e-mail de confirmação enviado. Verifique sua caixa de entrada ou spam.');
    } catch {
      setCloudSyncError('Aguarde alguns instantes antes de reenviar o e-mail de confirmação.');
    } finally {
      setIsCheckingVerification(false);
    }
  };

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

    handleRecordAttempt(record);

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
    handleToggleSaveErrorPayload({
      question: activeQuestion,
      classification: activeClassification,
      selectedLetter,
      isChute,
      timeSpentSeconds: elapsedSeconds,
      diagnostic,
    });
  };

  const handleRemoveNotebookEntry = (id: string) => {
    const target = savedErrorsRef.current.find((entry) => entry.id === id);
    const next = savedErrorsRef.current.filter((entry) => entry.id !== id);
    setSavedErrors(next);
    saveErrorsToStorage(next);

    const activeCloudUser = cloudUserRef.current;
    if (target && activeCloudUser?.emailVerified) {
      void deleteSavedErrorFromCloud(activeCloudUser.uid, target.question.id).catch(() => {
        setCloudSyncError('Não foi possível excluir o item da nuvem agora.');
      });
    }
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
    setActiveView('exam');
  };

  const handleResetFilters = () => {
    setSelectedDiscipline('all');
    setSelectedTriLevel('all');
    setSniperMode(false);
    setCurrentIndex(0);
    resetQuestionInteraction();
  };

  const handleChangeView = useCallback((view: ActiveView) => {
    setActiveLivingSession(null);
    setActiveView(view);
  }, []);

  const handleTopicMastered = useCallback((entry: MasteredTopicEntry) => {
    setMasteredTopics((prev) => {
      const merged = mergeMasteredTopics([entry], prev);
      saveMasteredTopicsToStorage(merged);
      return merged;
    });

    // Sincroniza automaticamente com o Edital removendo eventual desmarcação prévia
    const matchedIds = findMatchingSyllabusTopicIds(entry.topic);
    if (matchedIds.length > 0) {
      setSyllabusDismissedIds((prev) => {
        const next = prev.filter((id) => !matchedIds.includes(id));
        if (next.length !== prev.length) {
          saveSyllabusDismissedIds(next);
        }
        return next;
      });
    }

    // Registra o assunto dominado no Radar de Revisão caso ainda não esteja sendo monitorado
    const descriptor = resolveTopicDescriptorForRadar(entry.topic, entry.discipline);
    setReviewRadar((prev) => {
      if (prev.some((r) => r.topicId === descriptor.topicId)) return prev;
      const { next, updatedEntry } = registerTopicStudiedInRadar(prev, descriptor);
      saveReviewRadarToStorage(next);
      const activeCloudUser = cloudUserRef.current;
      if (activeCloudUser?.emailVerified) {
        void upsertReviewRadarToCloud(activeCloudUser.uid, updatedEntry).catch(() => {
          // Segue salvo localmente
        });
      }
      return next;
    });

    const activeCloudUser = cloudUserRef.current;
    if (activeCloudUser?.emailVerified) {
      void upsertMasteredTopicToCloud(activeCloudUser.uid, entry).catch(() => {
        setCloudSyncError(
          'Domínio salvo localmente, mas não foi possível sincronizar com a nuvem agora.'
        );
      });
    }
  }, []);

  const completedSyllabusIds = useMemo(
    () =>
      resolveCompletedSyllabusIds(syllabusCheckedIds, masteredTopics, syllabusDismissedIds),
    [syllabusCheckedIds, masteredTopics, syllabusDismissedIds]
  );

  const syllabusProgress = useMemo(
    () => calculateSyllabusProgress(completedSyllabusIds),
    [completedSyllabusIds]
  );

  const routine = useMemo(
    () => generateEnemRoutine(targetCourse, completedSyllabusIds),
    [targetCourse, completedSyllabusIds]
  );

  const safeRoutineWeekIndex = Math.max(
    0,
    Math.min(routineWeekIndex, Math.max(0, routine.totalWeeks - 1))
  );
  const currentWeekNumber = routine.weeks[safeRoutineWeekIndex]?.weekNumber ?? 1;

  const radarOverview = useMemo(() => getRadarOverview(reviewRadar), [reviewRadar]);

  const handleToggleSyllabusTopic = useCallback(
    (topicId: string) => {
      const isCurrentlyCompleted = completedSyllabusIds.has(topicId);

      if (isCurrentlyCompleted) {
        setSyllabusCheckedIds((prev) => {
          const next = prev.filter((id) => id !== topicId);
          saveSyllabusCheckedIds(next);
          return next;
        });

        const matchedByTrail = masteredTopics.some((entry) =>
          findMatchingSyllabusTopicIds(entry.topic).includes(topicId)
        );
        if (matchedByTrail) {
          setSyllabusDismissedIds((prev) => {
            if (prev.includes(topicId)) return prev;
            const next = [...prev, topicId];
            saveSyllabusDismissedIds(next);
            return next;
          });
        }
      } else {
        setSyllabusCheckedIds((prev) => {
          if (prev.includes(topicId)) return prev;
          const next = [...prev, topicId];
          saveSyllabusCheckedIds(next);
          return next;
        });

        setSyllabusDismissedIds((prev) => {
          if (!prev.includes(topicId)) return prev;
          const next = prev.filter((id) => id !== topicId);
          saveSyllabusDismissedIds(next);
          return next;
        });

        const syllabusTopic = ENEM_SYLLABUS.find((t) => t.id === topicId);
        if (syllabusTopic) {
          setReviewRadar((prev) => {
            if (prev.some((r) => r.topicId === syllabusTopic.id)) return prev;
            const { next, updatedEntry } = registerTopicStudiedInRadar(prev, {
              topicId: syllabusTopic.id,
              title: syllabusTopic.title,
              searchQuery: syllabusTopic.searchQuery,
              area: syllabusTopic.area,
              subDisciplineLabel: syllabusTopic.subDisciplineLabel,
            });
            saveReviewRadarToStorage(next);
            const activeCloudUser = cloudUserRef.current;
            if (activeCloudUser?.emailVerified) {
              void upsertReviewRadarToCloud(activeCloudUser.uid, updatedEntry).catch(() => {
                // Segue salvo localmente
              });
            }
            return next;
          });
        }

        const nextCompleted = new Set(completedSyllabusIds);
        nextCompleted.add(topicId);
        const nextProgress = calculateSyllabusProgress(nextCompleted);
        setSyllabusToast(`Tópico concluído · ${nextProgress.overall.percent}% do edital`);
      }
    },
    [completedSyllabusIds, masteredTopics]
  );

  const handleSaveTargetCourse = useCallback((next: TargetCourseConfig) => {
    setTargetCourse(next);
    saveTargetCourseConfig(next);
    setSyllabusToast('Rotina atualizada com sua prioridade');

    const activeCloudUser = cloudUserRef.current;
    if (activeCloudUser?.emailVerified) {
      void saveTargetCourseToCloud(activeCloudUser.uid, next).catch(() => {
        setCloudSyncError('Preferência salva localmente, mas houve erro ao sincronizar na nuvem.');
      });
    }
  }, []);

  const handleSelectRoutineWeek = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(nextIndex, Math.max(0, routine.totalWeeks - 1)));
      setRoutineWeekIndex(clamped);
      saveRoutineWeekIndex(clamped);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [routine.totalWeeks]
  );

  const handleToggleRoutineTopicStudied = useCallback(
    (topic: SyllabusTopic) => {
      handleToggleSyllabusTopic(topic.id);
    },
    [handleToggleSyllabusTopic]
  );

  const handleStartWeeklyTraining = useCallback((week: RoutineWeekPlan) => {
    const sourceTopics = week.topics.map((topic) => ({
      topicId: topic.id,
      title: topic.title,
      searchQuery: topic.searchQuery,
      area: topic.area,
      subDisciplineLabel: topic.subDisciplineLabel,
    }));

    const targetCount =
      week.topics.length >= 4 ? INTERLEAVED_MAX_QUESTIONS : INTERLEAVED_MIN_QUESTIONS;

    setActiveLivingSession({
      mode: 'interleaved',
      title: `Treino da Semana ${week.weekNumber}`,
      subtitle: `${targetCount} questões oficiais misturando os ${week.topics.length} assuntos desta semana · Tema oculto antes de responder`,
      hideTopicBeforeSubmit: true,
      targetCount,
      topics: sourceTopics,
      nonce: Date.now(),
    });
    setActiveView('schedule');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartMicroReview = useCallback((entry: ReviewRadarEntry) => {
    setActiveLivingSession({
      mode: 'review',
      title: `Revisão: ${entry.title}`,
      subtitle: `Micro-revisão de ${REVIEW_MICRO_SESSION_COUNT} questões oficiais · Curva do esquecimento`,
      hideTopicBeforeSubmit: false,
      targetCount: REVIEW_MICRO_SESSION_COUNT,
      topics: [
        {
          topicId: entry.topicId,
          title: entry.title,
          searchQuery: entry.searchQuery,
          area: entry.area,
          subDisciplineLabel: entry.subDisciplineLabel,
        },
      ],
      nonce: Date.now(),
    });
    setActiveView('schedule');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCompleteLivingSession = useCallback((answeredItems: LivingAnsweredItem[]) => {
    if (answeredItems.length === 0) return;

    const grouped = new Map<
      string,
      {
        topicId: string;
        title: string;
        searchQuery: string;
        area: ConcreteDiscipline;
        subDisciplineLabel: string;
        correct: number;
        total: number;
      }
    >();

    for (const item of answeredItems) {
      const existing = grouped.get(item.sourceTopicId);
      if (!existing) {
        grouped.set(item.sourceTopicId, {
          topicId: item.sourceTopicId,
          title: item.sourceTopicTitle,
          searchQuery: item.sourceSearchQuery,
          area: item.sourceArea,
          subDisciplineLabel: item.sourceSubDisciplineLabel,
          correct: item.isCorrect ? 1 : 0,
          total: 1,
        });
      } else {
        existing.total += 1;
        if (item.isCorrect) existing.correct += 1;
      }
    }

    const updatedEntriesForCloud: ReviewRadarEntry[] = [];
    setReviewRadar((prev) => {
      let current = prev;
      for (const bucket of grouped.values()) {
        const res = recordTopicPerformanceInRadar(current, bucket);
        current = res.next;
        updatedEntriesForCloud.push(res.updatedEntry);
      }
      saveReviewRadarToStorage(current);
      return current;
    });

    const activeCloudUser = cloudUserRef.current;
    if (activeCloudUser?.emailVerified) {
      for (const entry of updatedEntriesForCloud) {
        void upsertReviewRadarToCloud(activeCloudUser.uid, entry).catch(() => {
          // Segue salvo localmente
        });
      }
    }
  }, []);

  const handleTopicPracticeProgress = useCallback(
    (payload: {
      sessionId: string;
      topic: string;
      area: ConcreteDiscipline;
      correct: number;
      total: number;
    }) => {
      const descriptor = resolveTopicDescriptorForRadar(payload.topic, payload.area);
      let updatedForCloud: ReviewRadarEntry | null = null;

      setReviewRadar((prev) => {
        const baseMap = topicPracticeRadarBaseRef.current;
        if (!baseMap.has(payload.sessionId)) {
          const existingBeforeSession =
            prev.find((entry) => entry.topicId === descriptor.topicId) ?? null;
          baseMap.set(payload.sessionId, {
            hadPrevious: Boolean(existingBeforeSession),
            previousEntry: existingBeforeSession,
          });
        }
        const baseline = baseMap.get(payload.sessionId);
        const withoutTopic = prev.filter((entry) => entry.topicId !== descriptor.topicId);
        const seedEntries =
          baseline?.hadPrevious && baseline.previousEntry
            ? [baseline.previousEntry, ...withoutTopic]
            : withoutTopic;

        const res = recordTopicPerformanceInRadar(seedEntries, {
          ...descriptor,
          correct: payload.correct,
          total: payload.total,
        });
        saveReviewRadarToStorage(res.next);
        updatedForCloud = res.updatedEntry;
        return res.next;
      });

      const activeCloudUser = cloudUserRef.current;
      if (updatedForCloud && activeCloudUser?.emailVerified) {
        void upsertReviewRadarToCloud(activeCloudUser.uid, updatedForCloud).catch(() => {
          // Segue salvo localmente
        });
      }
    },
    []
  );

  const handleOpenTopicTheory = useCallback(
    (topic: string, area?: ConcreteDiscipline) => {
      const cleaned = topic.trim();
      if (!cleaned) return;
      setLearnReturnView(activeView === 'syllabus' ? 'syllabus' : 'schedule');
      setExternalLearnRequest({
        topic: cleaned,
        discipline: area,
        nonce: Date.now(),
      });
      setActiveView('learn');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeView]
  );

  const handlePracticeOfficialTopic = useCallback(
    (topic: string, options?: { preferAdvanced?: boolean }) => {
      const cleaned = topic.trim();
      if (!cleaned) return;
      setExternalTopicRequest({
        topic: cleaned,
        nonce: Date.now(),
        preferAdvanced: Boolean(options?.preferAdvanced),
      });
      setActiveView('topic');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleContinueAsGuest = (initialView: ActiveView = 'schedule') => {
    saveSessionAccessMode('guest');
    setAccessMode('guest');
    handleChangeView(initialView);
  };

  const handleSaveGradedEssay = useCallback((entry: GradedEssayEntry) => {
    setGradedEssays((prev) => {
      const next = [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 60);
      saveGradedEssaysToStorage(next);
      return next;
    });

    const activeCloudUser = cloudUserRef.current;
    if (activeCloudUser?.emailVerified) {
      void saveGradedEssayToCloud(activeCloudUser.uid, entry).catch(() => {
        setCloudSyncError(
          'Não foi possível salvar esta redação na nuvem. Ela permanece salva localmente.'
        );
      });
    }
  }, []);

  const handleDeleteGradedEssay = useCallback((essayId: string) => {
    setGradedEssays((prev) => {
      const next = prev.filter((item) => item.id !== essayId);
      saveGradedEssaysToStorage(next);
      return next;
    });

    const activeCloudUser = cloudUserRef.current;
    if (activeCloudUser?.emailVerified) {
      void deleteGradedEssayFromCloud(activeCloudUser.uid, essayId).catch(() => {
        setCloudSyncError('Não foi possível excluir a redação da nuvem agora.');
      });
    }
  }, []);

  const handleOpenStudyNotesForQuestion = useCallback(
    (context: StudyNoteQuestionContext, prefillTerm?: string) => {
      setEditingStudyNote(null);
      setNoteDrawerContext(context);
      setNoteDrawerInitialTerm(prefillTerm ?? '');
      setIsNoteDrawerOpen(true);
    },
    []
  );

  const handleOpenStandaloneNoteDrawer = useCallback(() => {
    setEditingStudyNote(null);
    setNoteDrawerContext(null);
    setNoteDrawerInitialTerm('');
    setIsNoteDrawerOpen(true);
  }, []);

  const handleEditStudyNote = useCallback((note: StudyNoteEntry) => {
    setEditingStudyNote(note);
    setNoteDrawerContext(
      note.questionId
        ? {
            questionId: note.questionId,
            questionTitle: note.questionTitle || undefined,
            discipline: note.discipline,
            topic: note.topic || undefined,
          }
        : null
    );
    setNoteDrawerInitialTerm('');
    setIsNoteDrawerOpen(true);
  }, []);

  const handleSaveStudyNote = useCallback(
    (payload: {
      id?: string;
      category: StudyNoteCategory;
      term: string;
      meaning: string;
      contextSnippet: string;
      discipline: ConcreteDiscipline;
      topic: string;
      questionId: string;
      questionTitle: string;
    }) => {
      const now = Date.now();
      let savedEntry: StudyNoteEntry | null = null;

      setStudyNotes((prev) => {
        const existing = payload.id ? prev.find((n) => n.id === payload.id) : null;
        if (existing) {
          savedEntry = {
            ...existing,
            category: payload.category,
            term: payload.term,
            meaning: payload.meaning,
            contextSnippet: payload.contextSnippet,
            discipline: payload.discipline,
            topic: payload.topic,
            updatedAt: now,
          };
          const next = [savedEntry, ...prev.filter((n) => n.id !== existing.id)];
          saveStudyNotesToStorage(next);
          return next;
        }

        savedEntry = createStudyNoteEntry({
          category: payload.category,
          term: payload.term,
          meaning: payload.meaning,
          contextSnippet: payload.contextSnippet,
          discipline: payload.discipline,
          topic: payload.topic,
          questionId: payload.questionId,
          questionTitle: payload.questionTitle,
          now,
        });
        const next = [savedEntry, ...prev].slice(0, 250);
        saveStudyNotesToStorage(next);
        return next;
      });

      const activeCloudUser = cloudUserRef.current;
      if (savedEntry && activeCloudUser?.emailVerified) {
        void upsertStudyNoteToCloud(activeCloudUser.uid, savedEntry).catch(() => {
          setCloudSyncError(
            'Anotação salva localmente, mas houve erro ao sincronizar com a nuvem.'
          );
        });
      }
    },
    []
  );

  const handleToggleStudyNoteMastered = useCallback((noteId: string) => {
    let updatedEntry: StudyNoteEntry | null = null;
    const now = Date.now();

    setStudyNotes((prev) => {
      const next = prev.map((note) => {
        if (note.id !== noteId) return note;
        updatedEntry = {
          ...note,
          mastered: !note.mastered,
          updatedAt: now,
        };
        return updatedEntry;
      });
      saveStudyNotesToStorage(next);
      return next;
    });

    const activeCloudUser = cloudUserRef.current;
    if (updatedEntry && activeCloudUser?.emailVerified) {
      void upsertStudyNoteToCloud(activeCloudUser.uid, updatedEntry).catch(() => {
        // Permanece salvo localmente
      });
    }
  }, []);

  const handleRecordFlashcardReview = useCallback((noteId: string, mastered: boolean) => {
    let updatedEntry: StudyNoteEntry | null = null;
    setStudyNotes((prev) => {
      const res = recordFlashcardOutcome(prev, noteId, mastered);
      updatedEntry = res.updated;
      saveStudyNotesToStorage(res.next);
      return res.next;
    });

    const activeCloudUser = cloudUserRef.current;
    if (updatedEntry && activeCloudUser?.emailVerified) {
      void upsertStudyNoteToCloud(activeCloudUser.uid, updatedEntry).catch(() => {
        // Permanece salvo localmente
      });
    }
  }, []);

  const handleDeleteStudyNote = useCallback((noteId: string) => {
    setStudyNotes((prev) => {
      const next = prev.filter((n) => n.id !== noteId);
      saveStudyNotesToStorage(next);
      return next;
    });

    const activeCloudUser = cloudUserRef.current;
    if (activeCloudUser?.emailVerified) {
      void deleteStudyNoteFromCloud(activeCloudUser.uid, noteId).catch(() => {
        setCloudSyncError('Não foi possível excluir a anotação da nuvem agora.');
      });
    }
  }, []);

  const drawerQuestionNotes = useMemo(
    () => getNotesForQuestion(studyNotes, noteDrawerContext?.questionId),
    [studyNotes, noteDrawerContext?.questionId]
  );

  const streak = useMemo(() => calculateStreak(attempts), [attempts]);
  const triEstimate = useMemo(() => calculateTriEstimate(attempts), [attempts]);
  const essayStats = useMemo(() => computeEssayHistoryStats(gradedEssays), [gradedEssays]);

  const isCurrentSaved = activeQuestion
    ? savedErrors.some((entry) => entry.question.id === activeQuestion.id)
    : false;

  const isPracticeHub =
    activeView === 'topic' ||
    activeView === 'exam' ||
    activeView === 'notebook' ||
    activeView === 'notes';
  const activeExamFiltersCount =
    (selectedDiscipline !== 'all' ? 1 : 0) +
    (selectedTriLevel !== 'all' ? 1 : 0) +
    (sniperMode ? 1 : 0);

  const handleOpenActiveExamNotes = useCallback(
    (prefillTerm?: string) => {
      if (!activeQuestion) return;
      handleOpenStudyNotesForQuestion(
        {
          questionId: activeQuestion.id,
          questionTitle: activeQuestion.title,
          year: activeQuestion.year,
          discipline: activeQuestion.discipline,
          topic: activeClassification?.assunto_especifico,
        },
        prefillTerm
      );
    },
    [activeQuestion, activeClassification, handleOpenStudyNotesForQuestion]
  );

  // Desktop keyboard shortcuts (A-E select, Enter submit, ArrowLeft/ArrowRight navigate, N notes)
  const shortcutStateRef = useRef({
    isModalOpen: false,
    isPracticeView: true,
    isSubmitted: false,
    hasSelectedLetter: false,
    canGoPrev: false,
    onSelect: handleSelectLetter,
    onSubmit: handleSubmitAnswer,
    onNext: handleNextQuestion,
    onPrev: handlePrevQuestion,
    onNote: () => handleOpenActiveExamNotes(),
  });

  shortcutStateRef.current = {
    isModalOpen:
      isAuthModalOpen ||
      isGeminiModalOpen ||
      isExamFiltersOpen ||
      isNoteDrawerOpen ||
      mobileSidebarOpen ||
      (!accessMode && !user),
    isPracticeView: activeView === 'exam' && !isLoadingQuestions && Boolean(activeQuestion),
    isSubmitted,
    hasSelectedLetter: Boolean(selectedLetter),
    canGoPrev: safeIndex > 0,
    onSelect: handleSelectLetter,
    onSubmit: handleSubmitAnswer,
    onNext: handleNextQuestion,
    onPrev: handlePrevQuestion,
    onNote: () => handleOpenActiveExamNotes(),
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const state = shortcutStateRef.current;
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

  // Porta de Entrada: exibe tela de boas-vindas se o usuário ainda não escolheu modo na sessão
  if (!accessMode && !user) {
    return (
      <>
        <WelcomeGate
          localAttemptsCount={attempts.length}
          localErrorsCount={savedErrors.length}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onContinueAsGuest={handleContinueAsGuest}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          localAttemptsCount={attempts.length}
          localErrorsCount={savedErrors.length}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#18181B] dark:bg-[#0D0F13] dark:text-[#F4F5F7] flex overflow-x-clip">
      <Sidebar
        activeView={activeView}
        onChangeView={handleChangeView}
        savedErrorsCount={savedErrors.length}
        syllabusPercent={syllabusProgress.overall.percent}
        currentWeekNumber={currentWeekNumber}
        dueReviewsCount={radarOverview.dueToday.length}
        bestEssayScore={essayStats.bestScore}
        streak={streak}
        totalAnswered={triEstimate.totalAnswered}
        accuracyPercent={triEstimate.accuracyPercent}
        isAiActive={geminiStatus.active}
        onOpenAiModal={() => setIsGeminiModalOpen(true)}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex flex-1 min-w-0 flex-col">
        <TopBar
          activeView={activeView}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          user={user}
          isSyncingCloud={isSyncingCloud}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
          onSignOut={() => void handleSignOut()}
        />

        <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 lg:px-12 lg:py-8">
          {/* Optional cloud verification / sync banners */}
          {(user && !isEmailVerified) || cloudNotice || cloudSyncError ? (
            <div className="mx-auto mb-5 max-w-4xl space-y-2.5">
              {user && !isEmailVerified && (
                <div
                  role="status"
                  className="flex flex-col gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/8 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2">
                    <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>
                      Confirme seu e-mail ({user.email}) para ativar a sincronização automática na
                      nuvem. Enquanto isso, tudo segue salvo localmente.
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      disabled={isCheckingVerification}
                      onClick={() => void handleCheckEmailVerification()}
                      className="rounded-lg bg-amber-200/80 px-2.5 py-1 font-semibold text-amber-950 transition-colors hover:bg-amber-300/80 disabled:opacity-50 dark:bg-amber-400/20 dark:text-amber-100 dark:hover:bg-amber-400/30 whitespace-nowrap"
                    >
                      Já confirmei meu e-mail
                    </button>
                    <button
                      type="button"
                      disabled={isCheckingVerification}
                      onClick={() => void handleResendVerification()}
                      className="text-amber-800 underline-offset-2 hover:underline disabled:opacity-50 dark:text-amber-200/90 whitespace-nowrap"
                    >
                      Reenviar link
                    </button>
                  </div>
                </div>
              )}

              {cloudNotice && (
                <div
                  role="status"
                  className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/8 dark:text-emerald-200"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>{cloudNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCloudNotice(null)}
                    aria-label="Fechar aviso"
                    className="text-emerald-700 hover:text-emerald-950 dark:text-emerald-300/80 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {cloudSyncError && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-2.5 text-xs text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    <span>{cloudSyncError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCloudSyncError(null)}
                    aria-label="Fechar aviso de erro"
                    className="text-rose-700 hover:text-rose-950 dark:text-rose-300/80 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : null}

          {/* Unified Practice Hub Mode Switcher (Simulado Oficial · Caderno de Erros · Por Assunto) */}
          {isPracticeHub && (
            <div className="mx-auto mb-6 max-w-4xl flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Modos de simulados e prática"
                data-testid="practice-mode-switcher"
                className="grid w-full grid-cols-2 gap-1 rounded-xl border border-[#E7E5DF] bg-[#F2F0EB]/90 p-1 sm:inline-flex sm:w-auto sm:items-center sm:gap-0 dark:border-[#1E222B] dark:bg-[#13161C]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'exam'}
                  data-testid="practice-tab-exam"
                  onClick={() => handleChangeView('exam')}
                  className={`inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                    activeView === 'exam'
                      ? 'bg-white text-[#18181B] shadow-xs dark:bg-[#1E232E] dark:text-[#F4F5F7]'
                      : 'text-[#57534E] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  Simulado Oficial
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'notebook'}
                  data-testid="practice-tab-notebook"
                  onClick={() => handleChangeView('notebook')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                    activeView === 'notebook'
                      ? 'bg-white text-[#18181B] shadow-xs dark:bg-[#1E232E] dark:text-[#F4F5F7]'
                      : 'text-[#57534E] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  <span>Caderno de Erros</span>
                  {savedErrors.length > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-indigo-600 dark:text-indigo-400">
                      {savedErrors.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'topic'}
                  data-testid="practice-tab-topic"
                  onClick={() => handleChangeView('topic')}
                  className={`inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                    activeView === 'topic'
                      ? 'bg-white text-[#18181B] shadow-xs dark:bg-[#1E232E] dark:text-[#F4F5F7]'
                      : 'text-[#57534E] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  Por Assunto
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'notes'}
                  data-testid="practice-tab-notes"
                  onClick={() => handleChangeView('notes')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                    activeView === 'notes'
                      ? 'bg-white text-[#18181B] shadow-xs dark:bg-[#1E232E] dark:text-[#F4F5F7]'
                      : 'text-[#57534E] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  <span>Anotações</span>
                  {studyNotes.length > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-indigo-600 dark:text-indigo-400">
                      {studyNotes.length}
                    </span>
                  )}
                </button>
              </div>

              {activeView === 'exam' && (
                <div className="flex items-center gap-2.5">
                  <span className="hidden sm:inline text-xs text-[#78716C] dark:text-[#8E96A8] tabular-nums">
                    ENEM {selectedYear} · {DISCIPLINE_LABELS[selectedDiscipline]}
                    {sniperMode ? ' · Sniper' : ''}
                  </span>
                  <button
                    type="button"
                    data-testid="open-exam-filters-btn"
                    onClick={() => setIsExamFiltersOpen(true)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                      activeExamFiltersCount > 0
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100/80 dark:border-indigo-500/40 dark:bg-indigo-500/12 dark:text-indigo-200'
                        : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#A3AAB8] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Filtros</span>
                    {activeExamFiltersCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-indigo-600 dark:text-indigo-300">
                        · {activeExamFiltersCount}
                      </span>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {activeView === 'syllabus' ? (
            <SyllabusView
              completedTopicIds={completedSyllabusIds}
              masteredTopics={masteredTopics}
              priorityAreas={routine.priorityAreas}
              priorityLabel={routine.prioritySummary}
              indexQuestionCounts={indexQuestionCounts}
              isIndexLoaded={isSyllabusIndexLoaded}
              onToggleTopic={handleToggleSyllabusTopic}
              onLearnTopic={handleOpenTopicTheory}
              onPracticeTopic={(topic) => handlePracticeOfficialTopic(topic)}
            />
          ) : activeView === 'essay' ? (
            <EssayWorkshopView
              gradedEssays={gradedEssays}
              onSaveGradedEssay={handleSaveGradedEssay}
              onDeleteGradedEssay={handleDeleteGradedEssay}
              onOpenGeminiKeyModal={() => setIsGeminiModalOpen(true)}
              hasGeminiKey={geminiStatus.active}
            />
          ) : activeView === 'schedule' ? (
            activeLivingSession ? (
              <LivingPracticeSession
                session={activeLivingSession}
                existingRadar={reviewRadar}
                isModalOpen={
                  isAuthModalOpen ||
                  isGeminiModalOpen ||
                  isExamFiltersOpen ||
                  isNoteDrawerOpen ||
                  mobileSidebarOpen
                }
                savedErrors={savedErrors}
                studyNotes={studyNotes}
                onOpenStudyNotes={handleOpenStudyNotesForQuestion}
                onRecordAttempt={handleRecordAttempt}
                onToggleSaveError={handleToggleSaveErrorPayload}
                onEnrichSavedDiagnostic={handleEnrichSavedDiagnostic}
                onOpenAiModal={() => setIsGeminiModalOpen(true)}
                onCompleteSession={handleCompleteLivingSession}
                onExit={() => setActiveLivingSession(null)}
              />
            ) : (
              <MyRoutineView
                routine={routine}
                currentWeekIndex={safeRoutineWeekIndex}
                targetCourse={targetCourse}
                reviewRadar={reviewRadar}
                completedTopicIds={completedSyllabusIds}
                savedErrorsCount={savedErrors.length}
                studyNotesCount={studyNotes.length}
                onSelectWeekIndex={handleSelectRoutineWeek}
                onSaveTargetCourse={handleSaveTargetCourse}
                onToggleTopicStudied={handleToggleRoutineTopicStudied}
                onLearnTopic={handleOpenTopicTheory}
                onStartWeeklyTraining={handleStartWeeklyTraining}
                onStartMicroReview={handleStartMicroReview}
                onOpenSyllabus={() => handleChangeView('syllabus')}
                onOpenNotebook={() => handleChangeView('notebook')}
                onOpenNotes={() => handleChangeView('notes')}
              />
            )
          ) : activeView === 'learn' ? (
            <div className="space-y-4">
              <div className="mx-auto max-w-4xl">
                <button
                  type="button"
                  data-testid="learn-back-btn"
                  onClick={() => handleChangeView(learnReturnView)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] dark:text-[#98A1B3] dark:hover:bg-[#1D222C] dark:hover:text-[#F4F5F7]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {learnReturnView === 'syllabus'
                      ? 'Voltar para Edital Completo'
                      : 'Voltar para Minha Rotina'}
                  </span>
                </button>
              </div>
              <LearnMasterView
                masteredTopics={masteredTopics}
                onTopicMastered={handleTopicMastered}
                onPracticeOfficialTopic={handlePracticeOfficialTopic}
                onOpenAiModal={() => setIsGeminiModalOpen(true)}
                isCloudSignedIn={Boolean(user && isEmailVerified)}
                externalLearnRequest={externalLearnRequest}
              />
            </div>
          ) : activeView === 'notebook' ? (
            <ErrorNotebookView
              entries={savedErrors}
              onReviewQuestion={handleReviewFromNotebook}
              onRemoveEntry={handleRemoveNotebookEntry}
              onGoToPractice={() => handleChangeView('topic')}
            />
          ) : activeView === 'notes' ? (
            <StudyNotesView
              notes={studyNotes}
              onCreateNewNote={handleOpenStandaloneNoteDrawer}
              onEditNote={handleEditStudyNote}
              onToggleMastered={handleToggleStudyNoteMastered}
              onRecordFlashcardReview={handleRecordFlashcardReview}
              onDeleteNote={handleDeleteStudyNote}
              onGoToPractice={() => handleChangeView('exam')}
            />
          ) : activeView === 'topic' ? (
            <TopicPracticeView
              isModalOpen={
                isAuthModalOpen ||
                isGeminiModalOpen ||
                isExamFiltersOpen ||
                isNoteDrawerOpen ||
                mobileSidebarOpen
              }
              savedErrors={savedErrors}
              masteredTopics={masteredTopics}
              classifications={classifications}
              studyNotes={studyNotes}
              onOpenStudyNotes={handleOpenStudyNotesForQuestion}
              onCacheClassification={handleCacheClassification}
              onRecordAttempt={handleRecordAttempt}
              onToggleSaveError={handleToggleSaveErrorPayload}
              onEnrichSavedDiagnostic={handleEnrichSavedDiagnostic}
              onLearnTopic={handleOpenTopicTheory}
              onOpenAiModal={() => setIsGeminiModalOpen(true)}
              onTopicPracticeProgress={handleTopicPracticeProgress}
              externalTopicRequest={externalTopicRequest}
            />
          ) : (
            <div className="mx-auto max-w-4xl animate-stage-enter">
              {/* Fallback notice banner (only if external ENEM API fell back to local bank) */}
              {dataSource === 'fallback' && sourceNotice && (
                <div
                  role="status"
                  className="mb-6 flex flex-col gap-2 rounded-xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/8 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>{sourceNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void fetchQuestions(selectedYear, selectedDiscipline)}
                    className="inline-flex items-center gap-1.5 font-medium text-amber-950 underline-offset-2 hover:underline dark:text-amber-100 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tentar API novamente</span>
                  </button>
                </div>
              )}

              {isLoadingQuestions ? (
                <div className="space-y-6 animate-pulse" aria-busy="true">
                  <div className="space-y-3 border-b border-[#E7E5DF] dark:border-[#1E222B] pb-5">
                    <div className="h-3.5 w-56 rounded bg-[#E7E5DF] dark:bg-[#1B2029]" />
                    <div className="h-7 w-72 rounded bg-[#E7E5DF] dark:bg-[#202631]" />
                    <div className="h-3.5 w-80 rounded bg-[#EFECE6] dark:bg-[#181C24]" />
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
                        className="h-14 w-full rounded-xl bg-white border border-[#E7E5DF] dark:bg-[#13161C] dark:border-[#1E222B]"
                      />
                    ))}
                  </div>
                </div>
              ) : !activeQuestion || !activeClassification ? (
                <div className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-12 text-center dark:border-[#1E222B] dark:bg-[#13161C]">
                  <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                    Nenhuma questão encontrada para esses filtros
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[#57534E] dark:text-[#98A1B3]">
                    A combinação atual de Área, Nível TRI e Modo Sniper não retornou questões neste
                    caderno. Limpe os filtros ou selecione outra edição do ENEM.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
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
                    questionNotesCount={
                      studyNotes.filter((n) => n.questionId === activeQuestion.id).length
                    }
                    onOpenNotes={handleOpenActiveExamNotes}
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
                        onOpenAiModal={() => setIsGeminiModalOpen(true)}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Subtle Celebratory Syllabus Toast */}
      {syllabusToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="syllabus-toast"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-medium text-[#18181B] shadow-lg dark:border-emerald-500/35 dark:bg-[#13161C] dark:text-[#F4F5F7] animate-stage-enter"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white animate-check-pop">
            <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
          </span>
          <span className="tabular-nums">{syllabusToast}</span>
        </div>
      )}

      <ExamFiltersDrawer
        isOpen={isExamFiltersOpen}
        onClose={() => setIsExamFiltersOpen(false)}
        exams={exams}
        selectedYear={selectedYear}
        onSelectYear={(year) => {
          setSelectedYear(year);
        }}
        selectedDiscipline={selectedDiscipline}
        onSelectDiscipline={(disc) => {
          setSelectedDiscipline(disc);
          setCurrentIndex(0);
          resetQuestionInteraction();
        }}
        selectedTriLevel={selectedTriLevel}
        onSelectTriLevel={(level) => {
          setSelectedTriLevel(level);
          setCurrentIndex(0);
          resetQuestionInteraction();
        }}
        sniperMode={sniperMode}
        onToggleSniperMode={() => {
          setSniperMode((prev) => !prev);
          setCurrentIndex(0);
          resetQuestionInteraction();
        }}
        questionCountInFilter={filteredQuestions.length}
        onResetFilters={handleResetFilters}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        localAttemptsCount={attempts.length}
        localErrorsCount={savedErrors.length}
      />

      <GeminiKeyModal
        isOpen={isGeminiModalOpen}
        onClose={() => setIsGeminiModalOpen(false)}
        onStatusChange={setGeminiStatus}
      />

      <StudyNoteDrawer
        isOpen={isNoteDrawerOpen}
        questionContext={noteDrawerContext}
        initialTerm={noteDrawerInitialTerm}
        editingNote={editingStudyNote}
        questionNotes={drawerQuestionNotes}
        hasGeminiKey={geminiStatus.active}
        onSaveNote={handleSaveStudyNote}
        onToggleMastered={handleToggleStudyNoteMastered}
        onDeleteNote={handleDeleteStudyNote}
        onOpenAllNotes={() => handleChangeView('notes')}
        onOpenAiModal={() => setIsGeminiModalOpen(true)}
        onClose={() => {
          setIsNoteDrawerOpen(false);
          setEditingStudyNote(null);
          setNoteDrawerInitialTerm('');
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
