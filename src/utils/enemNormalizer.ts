import { getBaselineClassification, isHighIncidenceSniperQuestion } from './triEngine';
import type {
  AlternativeLetter,
  ConcreteDiscipline,
  EnemQuestion,
  QuestionClassification,
} from '../types/enem';

export const VALID_DISCIPLINES: readonly ConcreteDiscipline[] = [
  'linguagens',
  'ciencias-humanas',
  'ciencias-natureza',
  'matematica',
];

export const DISCIPLINE_OFFSETS: Record<ConcreteDiscipline, number> = {
  linguagens: 6,
  'ciencias-humanas': 46,
  'ciencias-natureza': 91,
  matematica: 136,
};

export interface RawEnemAlternative {
  letter?: string;
  text?: string | null;
  file?: string | null;
  isCorrect?: boolean;
}

export interface RawEnemQuestion {
  title?: string;
  index?: number;
  discipline?: string;
  language?: string | null;
  year?: number;
  context?: string | null;
  files?: string[];
  correctAlternative?: string;
  alternativesIntroduction?: string | null;
  alternatives?: RawEnemAlternative[];
}

export function normalizeDiscipline(raw?: string): ConcreteDiscipline {
  if (raw && (VALID_DISCIPLINES as readonly string[]).includes(raw)) {
    return raw as ConcreteDiscipline;
  }
  return 'linguagens';
}

export function normalizeLetter(raw?: string): AlternativeLetter {
  const upper = (raw ?? 'A').toUpperCase();
  if (upper === 'A' || upper === 'B' || upper === 'C' || upper === 'D' || upper === 'E') {
    return upper;
  }
  return 'A';
}

export function normalizeEnemQuestion(
  raw: RawEnemQuestion,
  fallbackYear: number,
  cachedClassification?: QuestionClassification
): EnemQuestion | null {
  if (!raw || !Array.isArray(raw.alternatives) || raw.alternatives.length < 5) {
    return null;
  }

  const hasReadableStem = Boolean(
    (raw.context && raw.context.trim().length > 10) ||
      (raw.alternativesIntroduction && raw.alternativesIntroduction.trim().length > 10)
  );
  if (!hasReadableStem) {
    return null;
  }

  const hasReadableAlternatives = raw.alternatives.every(
    (alt) => Boolean(alt.text && alt.text.trim().length > 0) || Boolean(alt.file)
  );
  if (!hasReadableAlternatives) {
    return null;
  }

  const year = typeof raw.year === 'number' ? raw.year : fallbackYear;
  const index = typeof raw.index === 'number' ? raw.index : 0;
  const discipline = normalizeDiscipline(raw.discipline);
  const correctAlternative = normalizeLetter(raw.correctAlternative);
  const id = `enem-${year}-${discipline}-${index}-${raw.language ?? 'pt'}`;

  const question: EnemQuestion = {
    id,
    title: raw.title || `Questão ${index} - ENEM ${year}`,
    index,
    year,
    discipline,
    language: raw.language ?? null,
    context: raw.context ?? null,
    files: Array.isArray(raw.files) ? raw.files : [],
    alternativesIntroduction: raw.alternativesIntroduction ?? null,
    correctAlternative,
    alternatives: raw.alternatives.slice(0, 5).map((alt) => ({
      letter: normalizeLetter(alt.letter),
      text: alt.text ?? null,
      file: alt.file ?? null,
      isCorrect: Boolean(alt.isCorrect) || normalizeLetter(alt.letter) === correctAlternative,
    })),
  };

  question.classification = cachedClassification ?? getBaselineClassification(question);
  question.isSniperTopic = isHighIncidenceSniperQuestion(question, question.classification);

  return question;
}
