export type DisciplineId =
  | 'all'
  | 'linguagens'
  | 'ciencias-humanas'
  | 'ciencias-natureza'
  | 'matematica';

export type ConcreteDiscipline = Exclude<DisciplineId, 'all'>;

export type TriLevel = 'Fácil' | 'Médio' | 'Difícil';
export type TriLevelFilter = 'all' | TriLevel;

export type AlternativeLetter = 'A' | 'B' | 'C' | 'D' | 'E';

export interface EnemAlternative {
  letter: AlternativeLetter;
  text: string | null;
  file: string | null;
  isCorrect: boolean;
}

export interface QuestionClassification {
  assunto_especifico: string;
  nivel_tri: TriLevel;
  habilidade_inep: string;
  classifiedBy?: 'gemini' | 'baseline';
}

export type ActiveView = 'syllabus' | 'schedule' | 'essay' | 'learn' | 'topic' | 'exam' | 'notebook' | 'notes';
export type PracticeView = 'topic' | 'exam' | 'notebook' | 'notes';

export type QuestionOrigin = 'official-api' | 'official-fallback';

export interface EnemQuestion {
  id: string;
  title: string;
  index: number;
  year: number;
  discipline: ConcreteDiscipline;
  language: string | null;
  context: string | null;
  files: string[];
  alternativesIntroduction: string | null;
  correctAlternative: AlternativeLetter;
  alternatives: EnemAlternative[];
  classification?: QuestionClassification;
  isSniperTopic?: boolean;
  origin?: QuestionOrigin;
}

export type CacheSource = 'shared-firestore' | 'local-cache' | 'ai';

export interface DiagnosticFeedback {
  analise_erro: string;
  alerta_tri: string;
  resolucao_passo_a_passo: string[];
  conceito_chave: string;
  cacheSource?: CacheSource;
}

export interface AttemptRecord {
  questionId: string;
  discipline: ConcreteDiscipline;
  nivelTri: TriLevel;
  selectedLetter: AlternativeLetter;
  correctAlternative: AlternativeLetter;
  isCorrect: boolean;
  isChute: boolean;
  timeSpentSeconds: number;
  timestamp: number;
}

export interface SavedErrorEntry {
  id: string;
  savedAt: number;
  question: EnemQuestion;
  classification: QuestionClassification;
  selectedLetter: AlternativeLetter;
  isCorrect: boolean;
  isChute: boolean;
  timeSpentSeconds: number;
  diagnostic: DiagnosticFeedback | null;
}

export interface EnemExamSummary {
  title: string;
  year: number;
}

export interface QuestionsApiResponse {
  questions: EnemQuestion[];
  source: 'api' | 'fallback';
  year: number;
  totalAvailable: number;
  notice?: string;
}

export interface SemanticIndexItem {
  year: number;
  index: number;
  area: ConcreteDiscipline;
  assuntos: string[];
  nivel_tri: TriLevel;
  habilidade_inep: string;
}

export interface SemanticIndexDocument {
  version: number;
  generatedAt: string;
  model: string;
  totalQuestions: number;
  items: SemanticIndexItem[];
}

export interface IndexedTopicSummary {
  topic: string;
  area: ConcreteDiscipline;
  count: number;
  minYear: number;
  maxYear: number;
}

export interface MasteryFormulaPart {
  symbol: string;
  meaning: string;
}

export interface MasteryPillar {
  title: string;
  expression: string;
  explanation: string;
  parts: MasteryFormulaPart[];
}

export interface MasteryWorkedExample {
  scenario: string;
  steps: string[];
  finalAnswer: string;
}

export type RecallLetter = 'A' | 'B' | 'C' | 'D';

export interface MasteryRecallQuestion {
  id: string;
  question: string;
  options: Array<{ letter: RecallLetter; text: string }>;
  correctLetter: RecallLetter;
  feedbackCorrect: string;
  feedbackWrong: string;
}

export interface MasteryTrail {
  topic: string;
  discipline: ConcreteDiscipline;
  tagline: string;
  stage1: {
    intuition: string;
    everydayAnalogy: {
      title: string;
      description: string;
    };
    mentalMapNodes: Array<{
      concept: string;
      connection: string;
    }>;
    howEnemCharges: {
      pattern: string;
      classicTrap: string;
    };
  };
  stage2: {
    pillars: MasteryPillar[];
    workedExample: MasteryWorkedExample;
  };
  stage3: {
    recallQuestions: MasteryRecallQuestion[];
    feynmanPrompt: string;
  };
  cacheSource?: CacheSource;
}

export interface FeynmanEvaluation {
  status: 'solid' | 'partial' | 'gap';
  headline: string;
  whatYouNailed: string;
  gapOrRefinement: string;
  suggestedModelAnswer: string;
}

export interface MasteredTopicEntry {
  topicKey: string;
  topic: string;
  discipline: ConcreteDiscipline;
  xpEarned: number;
  recallScore: number;
  feynmanCompleted: boolean;
  feynmanSolid: boolean;
  masteredAt: number;
}

export type SubDisciplineId =
  | 'aritmetica-proporcao'
  | 'algebra-funcoes'
  | 'geometria'
  | 'estatistica-probabilidade'
  | 'fisica'
  | 'quimica'
  | 'biologia'
  | 'historia'
  | 'geografia'
  | 'filosofia'
  | 'sociologia'
  | 'gramatica-interpretacao'
  | 'literatura'
  | 'artes-cultura';

export interface SyllabusTopic {
  id: string;
  title: string;
  area: ConcreteDiscipline;
  subDiscipline: SubDisciplineId;
  subDisciplineLabel: string;
  highIncidence: boolean;
  incidenceWeight: number;
  indexAliases: string[];
  searchQuery: string;
}

export type SisuProfileId = 'medicina' | 'engenharias' | 'direito' | 'negocios' | 'geral';

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface SisuProfile {
  id: SisuProfileId;
  label: string;
  shortLabel: string;
  description: string;
  weights: Record<ConcreteDiscipline, number>;
}

export interface TargetCourseConfig {
  sisuProfile: SisuProfileId;
  manualPriorityArea?: ConcreteDiscipline | null;
  examDateIso: string;
  updatedAt: number;
}

export interface WeeklyFocusItem {
  topicId: string;
  title: string;
  searchQuery: string;
  area: ConcreteDiscipline;
  subDisciplineLabel: string;
  highIncidence: boolean;
  addedAt: number;
}

export type ReviewCycleStage = 1 | 2 | 3;

export interface ReviewRadarEntry {
  topicId: string;
  title: string;
  searchQuery: string;
  area: ConcreteDiscipline;
  subDisciplineLabel: string;
  lastStudiedAt: number;
  nextReviewAt: number;
  cycleStage: ReviewCycleStage;
  intervalDays: number;
  lastAccuracy: number | null;
  needsReinforcement: boolean;
  reviewCount: number;
}

export type LivingSessionMode = 'interleaved' | 'review';

export interface LivingQuestionSlot {
  year: number;
  index: number;
  area: ConcreteDiscipline;
  nivel_tri: TriLevel;
  habilidade_inep: string;
  assuntos: string[];
  sourceTopicId: string;
  sourceTopicTitle: string;
  sourceArea: ConcreteDiscipline;
  sourceSubDisciplineLabel: string;
  sourceSearchQuery: string;
}

export interface LivingSessionConfig {
  mode: LivingSessionMode;
  title: string;
  subtitle: string;
  hideTopicBeforeSubmit: boolean;
  topics: Array<{
    topicId: string;
    title: string;
    searchQuery: string;
    area: ConcreteDiscipline;
    subDisciplineLabel: string;
  }>;
  targetCount: number;
  nonce: number;
}

export interface SessionTopicBreakdown {
  topicId: string;
  title: string;
  area: ConcreteDiscipline;
  total: number;
  correct: number;
  accuracyPercent: number;
  needsReinforcement: boolean;
  nextIntervalDays: number;
}

export interface RoutineWeekPlan {
  weekNumber: number;
  weekIndex: number;
  phase: 'essencial' | 'aprofundamento';
  phaseLabel: string;
  dateRangeLabel: string;
  topics: SyllabusTopic[];
  completedCount: number;
  totalCount: number;
  isCompleted: boolean;
}

export interface GeneratedEnemRoutine {
  weeks: RoutineWeekPlan[];
  totalWeeks: number;
  weeksUntilEnem: number;
  daysUntilEnem: number;
  topicsPerWeek: number;
  prioritySummary: string;
  priorityAreas: ConcreteDiscipline[];
}

export interface ScheduleConfig {
  sisuProfile: SisuProfileId;
  availableDays: WeekdayIndex[];
  dailyHours: number;
  examDateIso: string;
  rotationOffset: number;
}

export type StudyMissionType = 'theory' | 'practice' | 'review';

export interface StudyMissionTask {
  id: string;
  type: StudyMissionType;
  title: string;
  topic: string;
  topicId?: string;
  area: ConcreteDiscipline;
  subDisciplineLabel: string;
  durationMinutes: number;
  highIncidence: boolean;
  targetView: 'learn' | 'topic' | 'notebook';
}

export interface WeeklyDayPlan {
  dayIndex: WeekdayIndex;
  dayLabel: string;
  shortLabel: string;
  isStudyDay: boolean;
  isToday: boolean;
  totalMinutes: number;
  tasks: StudyMissionTask[];
}

export interface GeneratedWeeklySchedule {
  days: WeeklyDayPlan[];
  todayMissions: StudyMissionTask[];
  todayIsStudyDay: boolean;
  nextStudyDayLabel: string | null;
  weeklyHoursTotal: number;
  pendingTopicsCount: number;
  highIncidencePendingCount: number;
  estimatedWeeksToFinishHighIncidence: number;
}

export type EssayAxisId =
  | 'tecnologia-midia'
  | 'educacao-cultura'
  | 'meio-ambiente'
  | 'sociedade-desigualdade'
  | 'saude-bem-estar'
  | 'cidadania-estado';

export type EssayWritingMode = 'guided' | 'free';

export type EssayConnectorStage =
  | 'introducao'
  | 'desenvolvimento1'
  | 'desenvolvimento2'
  | 'conclusao';

export type C5ElementId = 'agente' | 'acao' | 'meio' | 'efeito' | 'detalhamento';

export interface EssayMotivatingText {
  label: string;
  source: string;
  excerpt: string;
}

export interface EssayProposal {
  id: string;
  title: string;
  axis: EssayAxisId;
  axisLabel: string;
  originTag: string;
  guidingNote: string;
  motivatingTexts: EssayMotivatingText[];
}

export interface EssayConnectorItem {
  text: string;
  hint: string;
}

export interface EssayRepertoireItem {
  id: string;
  authorOrWork: string;
  category: 'Filosofia' | 'Sociologia' | 'Constituição' | 'Literatura' | 'História' | 'Cinema & Cultura';
  axis: EssayAxisId;
  summary: string;
  howToApply: string;
}

export interface C5ElementGuide {
  id: C5ElementId;
  label: string;
  question: string;
  example: string;
}

export interface GuidedEssayDraft {
  intro: string;
  dev1: string;
  dev2: string;
  conclusion: string;
  c5Checklist: Record<C5ElementId, boolean>;
}

export interface PersistedEssayDraft {
  selectedProposalId: string; // proposal id or 'custom'
  customTheme: string;
  essayTitle: string;
  mode: EssayWritingMode;
  guided: GuidedEssayDraft;
  freeText: string;
  updatedAt: number;
}

export type InepCompetencyId = 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
export type InepCompetencyScore = 0 | 40 | 80 | 120 | 160 | 200;

export interface InepCompetencyFeedback {
  id: InepCompetencyId;
  title: string;
  score: InepCompetencyScore;
  acertos: string;
  comoChegar200: string;
}

export interface EssaySurgicalRewrite {
  trechoOriginal: string;
  versaoElevada: string;
  motivo: string;
}

export interface EssayCorrectionResult {
  totalScore: number;
  generalSummary: string;
  competencies: InepCompetencyFeedback[];
  rewrites: EssaySurgicalRewrite[];
  modelUsed?: string;
}

export interface GradedEssayEntry {
  id: string;
  proposalId: string;
  theme: string;
  essayTitle: string;
  axisLabel: string;
  mode: EssayWritingMode;
  essayText: string;
  wordCount: number;
  estimatedLines: number;
  gradedAt: number;
  correction: EssayCorrectionResult;
}

export type EssayXrayHighlightType = 'repertorio' | 'tese' | 'conectivo' | 'c5';

export interface EssayXraySegment {
  text: string;
  highlight?: EssayXrayHighlightType;
  tag?: string;
  comment?: string;
}

export interface EssayXrayParagraph {
  role: 'intro' | 'dev1' | 'dev2' | 'conclusion';
  label: string;
  segments: EssayXraySegment[];
}

export interface EssayXraySample {
  id: string;
  year: number;
  theme: string;
  axisLabel: string;
  candidateLabel: string;
  structureSummary: string;
  paragraphs: EssayXrayParagraph[];
}

export interface RepeatedWordAlert {
  normalized: string;
  word: string;
  count: number;
}

export type ConnectorCheckStatus = 'empty' | 'ok' | 'missing';

export interface ParagraphConnectorStatus {
  block: 'dev1' | 'dev2' | 'conclusion';
  label: string;
  status: ConnectorCheckStatus;
  matchedConnector: string | null;
  suggestion: string;
}

export interface EssaySilentAnalysis {
  repeatedWords: RepeatedWordAlert[];
  connectorChecks: ParagraphConnectorStatus[];
}

export type ExpressParagraphBlockType = 'intro' | 'development' | 'c5';

export interface ExpressParagraphCheckItem {
  label: string;
  present: boolean;
  detail: string;
}

export interface ExpressParagraphFeedback {
  blockType: ExpressParagraphBlockType;
  score: InepCompetencyScore;
  summary: string;
  checklist: ExpressParagraphCheckItem[];
  pontosFortes: string;
  comoMelhorar: string;
  versaoNota200: string;
  modelUsed?: string;
}

export interface HandwrittenTranscriptionResult {
  essayTitle: string;
  transcribedText: string;
  legibilityNote: string;
  modelUsed?: string;
}

export interface CompetencyAverageStat {
  id: InepCompetencyId;
  shortLabel: string;
  title: string;
  focus: string;
  average: number;
  latestScore: number | null;
  sampleCount: number;
}

export interface EssayCompetencyEvolution {
  stats: CompetencyAverageStat[];
  weakest: CompetencyAverageStat | null;
  strongest: CompetencyAverageStat | null;
}

export type StudyNoteCategory = 'vocabulario' | 'conceito' | 'pegadinha' | 'insight';

export interface StudyNoteQuestionContext {
  questionId?: string;
  questionTitle?: string;
  year?: number;
  discipline: ConcreteDiscipline;
  topic?: string;
}

export interface StudyNoteEntry {
  id: string;
  category: StudyNoteCategory;
  term: string;
  meaning: string;
  contextSnippet: string;
  discipline: ConcreteDiscipline;
  topic: string;
  questionId: string;
  questionTitle: string;
  mastered: boolean;
  reviewCount: number;
  createdAt: number;
  updatedAt: number;
  lastReviewedAt: number | null;
}

export interface StudyTermExplanation {
  meaning: string;
  enemTip: string;
}

