import type {
  ConcreteDiscipline,
  StudyNoteCategory,
  StudyNoteEntry,
} from '../types/enem';

export interface StudyNoteCategoryMeta {
  id: StudyNoteCategory;
  label: string;
  shortLabel: string;
  description: string;
  termLabel: string;
  termPlaceholder: string;
  meaningLabel: string;
  meaningPlaceholder: string;
  contextLabel: string;
  contextPlaceholder: string;
  flashcardPrompt: (term: string) => string;
}

export const STUDY_NOTE_CATEGORIES: readonly StudyNoteCategory[] = [
  'vocabulario',
  'conceito',
  'pegadinha',
  'insight',
] as const;

export const STUDY_NOTE_CATEGORY_META: Record<StudyNoteCategory, StudyNoteCategoryMeta> = {
  vocabulario: {
    id: 'vocabulario',
    label: 'Vocabulário',
    shortLabel: 'Vocabulário',
    description: 'Palavra ou termo técnico que você não sabia no enunciado ou alternativas.',
    termLabel: 'Palavra ou expressão',
    termPlaceholder: 'Ex: Hegemonia, Estequiometria, Eu lírico, Eutrofização...',
    meaningLabel: 'O que significa (com suas palavras)',
    meaningPlaceholder:
      'Explique do jeito mais simples possível para fixar de verdade...',
    contextLabel: 'Como apareceu na questão ou exemplo (opcional)',
    contextPlaceholder: 'Ex: "A hegemonia cultural na indústria fonográfica..."',
    flashcardPrompt: (term) => `O que significa "${term}" no contexto do ENEM?`,
  },
  conceito: {
    id: 'conceito',
    label: 'Conceito / Fórmula',
    shortLabel: 'Conceito',
    description: 'Ideia central, lei ou fórmula que você precisou relembrar para resolver.',
    termLabel: 'Conceito ou fórmula',
    termPlaceholder: 'Ex: 1ª Lei de Ohm, Juros Compostos, Função Sintática do "se"...',
    meaningLabel: 'Explicação direta (como explicar para um amigo)',
    meaningPlaceholder:
      'Resuma a lógica por trás do conceito em vez de apenas decorar...',
    contextLabel: 'Quando usar / detalhe decisivo (opcional)',
    contextPlaceholder: 'Ex: Atenção às unidades no SI (Watts = Joules/segundo)...',
    flashcardPrompt: (term) => `Explique com suas palavras: ${term}`,
  },
  pegadinha: {
    id: 'pegadinha',
    label: 'Pegadinha INEP',
    shortLabel: 'Pegadinha',
    description: 'Detalhe do comando ou distrator que quase fez (ou fez) você errar.',
    termLabel: 'Qual foi a pegadinha?',
    termPlaceholder: 'Ex: Pediu o valor do desconto, não o preço final',
    meaningLabel: 'Como evitar cair nisso na prova',
    meaningPlaceholder:
      'Anote o sinal de alerta ou hábito para não repetir esse erro...',
    contextLabel: 'Trecho do enunciado que entregava o comando (opcional)',
    contextPlaceholder: 'Ex: "...a diferença percentual entre o maior e o menor..."',
    flashcardPrompt: (term) => `Qual é o cuidado para evitar esta pegadinha: "${term}"?`,
  },
  insight: {
    id: 'insight',
    label: 'Conexão / Macete',
    shortLabel: 'Conexão',
    description: 'Relação entre matérias, síntese pessoal ou atalho de raciocínio.',
    termLabel: 'Título da conexão ou macete',
    termPlaceholder: 'Ex: Iluminismo conecta História, Filosofia e Redação C2',
    meaningLabel: 'Sua síntese pessoal',
    meaningPlaceholder: 'Escreva a conexão que destravou seu entendimento...',
    contextLabel: 'Onde aplicar novamente (opcional)',
    contextPlaceholder: 'Ex: Útil em questões de cidadania e redação...',
    flashcardPrompt: (term) => `Qual a ideia-chave de "${term}"?`,
  },
};

export function normalizeNoteSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitiza um trecho selecionado pelo aluno no enunciado ou alternativa.
 * Retorna null se a seleção estiver vazia, muito curta (< 2 chars) ou longa demais (> 140 chars).
 */
export function extractCleanSelectionSnippet(rawSelection: string | null | undefined): string | null {
  if (!rawSelection) return null;
  const collapsed = rawSelection
    .replace(/\s+/g, ' ')
    .replace(/^[\s"'“”‘’()[\].,;:!?-]+|[\s"'“”‘’()[\].,;:!?-]+$/g, '')
    .trim();

  if (collapsed.length < 2 || collapsed.length > 140) {
    return null;
  }
  return collapsed;
}

export interface CreateStudyNoteInput {
  id?: string;
  category: StudyNoteCategory;
  term: string;
  meaning: string;
  contextSnippet?: string;
  discipline: ConcreteDiscipline;
  topic?: string;
  questionId?: string;
  questionTitle?: string;
  now?: number;
}

export function createStudyNoteEntry(input: CreateStudyNoteInput): StudyNoteEntry {
  const now = typeof input.now === 'number' && input.now > 0 ? Math.floor(input.now) : Date.now();
  const safeTerm = input.term.trim().slice(0, 160);
  const safeMeaning = input.meaning.trim().slice(0, 1500);
  const safeContext = (input.contextSnippet ?? '').trim().slice(0, 400);
  const safeTopic = (input.topic ?? '').trim().slice(0, 140);
  const safeQuestionId = (input.questionId ?? '').trim().slice(0, 128);
  const safeQuestionTitle = (input.questionTitle ?? '').trim().slice(0, 160);
  const randomSuffix = Math.random().toString(36).slice(2, 7);

  return {
    id: input.id?.trim() || `note_${now}_${randomSuffix}`,
    category: STUDY_NOTE_CATEGORIES.includes(input.category) ? input.category : 'vocabulario',
    term: safeTerm,
    meaning: safeMeaning,
    contextSnippet: safeContext,
    discipline: input.discipline,
    topic: safeTopic,
    questionId: safeQuestionId,
    questionTitle: safeQuestionTitle,
    mastered: false,
    reviewCount: 0,
    createdAt: now,
    updatedAt: now,
    lastReviewedAt: null,
  };
}

export type StudyNoteStatusFilter = 'all' | 'pending' | 'mastered';

export interface StudyNotesFilterOptions {
  category?: StudyNoteCategory | 'all';
  discipline?: ConcreteDiscipline | 'all';
  status?: StudyNoteStatusFilter;
  query?: string;
}

export function filterStudyNotes(
  notes: readonly StudyNoteEntry[],
  options: StudyNotesFilterOptions
): StudyNoteEntry[] {
  const category = options.category ?? 'all';
  const discipline = options.discipline ?? 'all';
  const status = options.status ?? 'all';
  const normalizedQuery = normalizeNoteSearchText(options.query ?? '');

  return notes
    .filter((note) => {
      if (category !== 'all' && note.category !== category) return false;
      if (discipline !== 'all' && note.discipline !== discipline) return false;
      if (status === 'pending' && note.mastered) return false;
      if (status === 'mastered' && !note.mastered) return false;

      if (normalizedQuery) {
        const haystack = normalizeNoteSearchText(
          `${note.term} ${note.meaning} ${note.contextSnippet} ${note.topic} ${note.questionTitle}`
        );
        if (!haystack.includes(normalizedQuery)) return false;
      }

      return true;
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Monta o baralho de recuperação ativa (Flashcards) priorizando:
 * 1) Anotações ainda não dominadas
 * 2) Menor número de revisões
 * 3) Mais tempo sem revisar (ou mais antigas primeiro)
 */
export function buildFlashcardDeck(
  notes: readonly StudyNoteEntry[],
  options?: { includeMastered?: boolean }
): StudyNoteEntry[] {
  const includeMastered = Boolean(options?.includeMastered);
  const pool = includeMastered ? [...notes] : notes.filter((n) => !n.mastered);

  return pool.sort((a, b) => {
    if (a.mastered !== b.mastered) return a.mastered ? 1 : -1;
    if (a.reviewCount !== b.reviewCount) return a.reviewCount - b.reviewCount;
    const aRev = a.lastReviewedAt ?? 0;
    const bRev = b.lastReviewedAt ?? 0;
    if (aRev !== bRev) return aRev - bRev;
    return a.createdAt - b.createdAt;
  });
}

export function recordFlashcardOutcome(
  notes: readonly StudyNoteEntry[],
  noteId: string,
  mastered: boolean,
  now: number = Date.now()
): { next: StudyNoteEntry[]; updated: StudyNoteEntry | null } {
  let updated: StudyNoteEntry | null = null;
  const timestamp = Math.floor(now);

  const next = notes.map((note) => {
    if (note.id !== noteId) return note;
    updated = {
      ...note,
      mastered,
      reviewCount: note.reviewCount + 1,
      lastReviewedAt: timestamp,
      updatedAt: timestamp,
    };
    return updated;
  });

  return { next, updated };
}

export function getNotesForQuestion(
  notes: readonly StudyNoteEntry[],
  questionId: string | null | undefined
): StudyNoteEntry[] {
  if (!questionId) return [];
  return notes
    .filter((note) => note.questionId === questionId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export interface StudyNotesStats {
  total: number;
  pendingCount: number;
  masteredCount: number;
  vocabCount: number;
  conceptCount: number;
  trapCount: number;
  insightCount: number;
  masteryPercent: number;
}

export function computeStudyNotesStats(notes: readonly StudyNoteEntry[]): StudyNotesStats {
  let masteredCount = 0;
  let vocabCount = 0;
  let conceptCount = 0;
  let trapCount = 0;
  let insightCount = 0;

  for (const note of notes) {
    if (note.mastered) masteredCount += 1;
    if (note.category === 'vocabulario') vocabCount += 1;
    else if (note.category === 'conceito') conceptCount += 1;
    else if (note.category === 'pegadinha') trapCount += 1;
    else if (note.category === 'insight') insightCount += 1;
  }

  const total = notes.length;
  const pendingCount = total - masteredCount;
  const masteryPercent = total > 0 ? Math.round((masteredCount / total) * 100) : 0;

  return {
    total,
    pendingCount,
    masteredCount,
    vocabCount,
    conceptCount,
    trapCount,
    insightCount,
    masteryPercent,
  };
}
