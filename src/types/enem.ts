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

export type ActiveView = 'syllabus' | 'schedule' | 'learn' | 'topic' | 'exam' | 'notebook';
export type PracticeView = 'topic' | 'exam' | 'notebook';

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
