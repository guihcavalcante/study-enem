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

export type ActiveView = 'topic' | 'exam' | 'notebook';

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

export interface DiagnosticFeedback {
  analise_erro: string;
  alerta_tri: string;
  resolucao_passo_a_passo: string[];
  conceito_chave: string;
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
