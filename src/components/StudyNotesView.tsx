import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Layers,
  Lightbulb,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  STUDY_NOTE_CATEGORIES,
  STUDY_NOTE_CATEGORY_META,
  buildFlashcardDeck,
  computeStudyNotesStats,
  filterStudyNotes,
  type StudyNoteStatusFilter,
} from '../utils/studyNotesEngine';
import { DISCIPLINE_LABELS } from '../utils/triEngine';
import type {
  ConcreteDiscipline,
  StudyNoteCategory,
  StudyNoteEntry,
} from '../types/enem';

interface StudyNotesViewProps {
  notes: StudyNoteEntry[];
  onCreateNewNote: () => void;
  onEditNote: (note: StudyNoteEntry) => void;
  onToggleMastered: (noteId: string) => void;
  onRecordFlashcardReview: (noteId: string, mastered: boolean) => void;
  onDeleteNote: (noteId: string) => void;
  onGoToPractice: () => void;
}

const DISCIPLINE_SHORT: Record<ConcreteDiscipline, string> = {
  linguagens: 'Linguagens',
  'ciencias-humanas': 'Humanas',
  'ciencias-natureza': 'Natureza',
  matematica: 'Matemática',
};

export function StudyNotesView({
  notes,
  onCreateNewNote,
  onEditNote,
  onToggleMastered,
  onRecordFlashcardReview,
  onDeleteNote,
  onGoToPractice,
}: StudyNotesViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<StudyNoteCategory | 'all'>('all');
  const [disciplineFilter, setDisciplineFilter] = useState<ConcreteDiscipline | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StudyNoteStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Active Recall Flashcard Mode
  const [isFlashcardMode, setIsFlashcardMode] = useState(false);
  const [deckIds, setDeckIds] = useState<string[]>([]);
  const [deckIndex, setDeckIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [sessionMasteredCount, setSessionMasteredCount] = useState(0);
  const [sessionReinforceCount, setSessionReinforceCount] = useState(0);
  const [isDeckFinished, setIsDeckFinished] = useState(false);

  const stats = useMemo(() => computeStudyNotesStats(notes), [notes]);

  const filteredNotes = useMemo(
    () =>
      filterStudyNotes(notes, {
        category: categoryFilter,
        discipline: disciplineFilter,
        status: statusFilter,
        query: searchQuery,
      }),
    [notes, categoryFilter, disciplineFilter, statusFilter, searchQuery]
  );

  const notesById = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);

  const startFlashcards = (includeMastered = false) => {
    const sourcePool = filteredNotes.length > 0 ? filteredNotes : notes;
    let built = buildFlashcardDeck(sourcePool, { includeMastered });
    if (built.length === 0 && !includeMastered) {
      built = buildFlashcardDeck(sourcePool, { includeMastered: true });
    }
    if (built.length === 0) return;

    setDeckIds(built.map((n) => n.id));
    setDeckIndex(0);
    setIsCardFlipped(false);
    setSessionMasteredCount(0);
    setSessionReinforceCount(0);
    setIsDeckFinished(false);
    setIsFlashcardMode(true);
  };

  const exitFlashcards = () => {
    setIsFlashcardMode(false);
    setIsCardFlipped(false);
    setIsDeckFinished(false);
  };

  const handleFlashcardDecision = (mastered: boolean) => {
    const currentId = deckIds[deckIndex];
    if (!currentId) return;

    onRecordFlashcardReview(currentId, mastered);
    if (mastered) {
      setSessionMasteredCount((c) => c + 1);
    } else {
      setSessionReinforceCount((c) => c + 1);
    }

    if (deckIndex + 1 >= deckIds.length) {
      setIsDeckFinished(true);
      setIsCardFlipped(false);
    } else {
      setDeckIndex((i) => i + 1);
      setIsCardFlipped(false);
    }
  };

  // --- FLASHCARD ACTIVE RECALL STAGE ---
  if (isFlashcardMode) {
    const activeCardId = deckIds[deckIndex];
    const activeCard = activeCardId ? notesById.get(activeCardId) ?? null : null;
    const totalCards = deckIds.length;
    const progressPercent =
      totalCards > 0
        ? Math.round(((isDeckFinished ? totalCards : deckIndex) / totalCards) * 100)
        : 0;

    return (
      <div
        data-testid="flashcard-review-stage"
        className="mx-auto max-w-3xl space-y-6 pb-8 animate-stage-enter"
      >
        {/* Top bar */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              data-testid="exit-flashcards-btn"
              onClick={exitFlashcards}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-white px-3 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#242936] dark:bg-[#13161C] dark:text-[#98A1B3] dark:hover:text-[#F4F5F7]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voltar ao caderno</span>
            </button>

            <span className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8]">
              {isDeckFinished
                ? `${totalCards} de ${totalCards} revisados`
                : `Card ${deckIndex + 1} de ${totalCards}`}
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7E5DF] dark:bg-[#1E222B]">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300 dark:bg-indigo-400"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {isDeckFinished || !activeCard ? (
          <section
            data-testid="flashcard-session-complete"
            className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-10 text-center space-y-4 dark:border-[#1E222B] dark:bg-[#13161C]"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/12 dark:text-emerald-400">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
                Sessão de recuperação ativa concluída
              </h2>
              <p className="mx-auto max-w-md text-sm text-[#57534E] dark:text-[#98A1B3]">
                Você revisou{' '}
                <span className="font-mono font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                  {totalCards}
                </span>{' '}
                {totalCards === 1 ? 'anotação' : 'anotações'}:{' '}
                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                  {sessionMasteredCount} dominadas
                </span>{' '}
                e{' '}
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {sessionReinforceCount} mantidas para reforço
                </span>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                data-testid="flashcards-back-to-notes-btn"
                onClick={exitFlashcards}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                <span>Voltar ao Caderno</span>
              </button>
              {stats.pendingCount > 0 && (
                <button
                  type="button"
                  onClick={() => startFlashcards(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5DF] bg-white px-4 py-2.5 text-sm font-medium text-[#18181B] transition-colors hover:bg-[#F4F2ED] dark:border-[#242936] dark:bg-[#171B23] dark:text-[#E5E8EF]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Revisar pendentes ({stats.pendingCount})</span>
                </button>
              )}
            </div>
          </section>
        ) : (
          <section
            aria-label="Flashcard de revisão ativa"
            className="rounded-2xl border border-[#E7E5DF] bg-white p-6 sm:p-8 space-y-6 dark:border-[#1E222B] dark:bg-[#13161C]"
          >
            {/* Unboxed Metadata */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#78716C] dark:text-[#8E96A8]">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {STUDY_NOTE_CATEGORY_META[activeCard.category].label}
                </span>
                <span aria-hidden="true">·</span>
                <span>{DISCIPLINE_LABELS[activeCard.discipline]}</span>
                {activeCard.topic && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeCard.topic}</span>
                  </>
                )}
              </div>

              {activeCard.questionTitle && (
                <span className="font-mono text-[11px] tabular-nums">
                  {activeCard.questionTitle}
                </span>
              )}
            </div>

            {/* Front Prompt */}
            <div className="space-y-3 py-4">
              <p className="text-xs font-medium text-[#78716C] dark:text-[#8E96A8]">
                {STUDY_NOTE_CATEGORY_META[activeCard.category].flashcardPrompt(activeCard.term)}
              </p>
              <h2
                data-testid="flashcard-front-term"
                className="font-display text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl dark:text-[#F4F5F7]"
              >
                {activeCard.term}
              </h2>
            </div>

            {/* Flip / Answer Reveal */}
            {!isCardFlipped ? (
              <div className="border-t border-[#EFECE6] pt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
                <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">
                  Tente lembrar mentalmente antes de revelar — esse esforço é o que fixa a memória.
                </span>
                <button
                  type="button"
                  data-testid="flashcard-reveal-btn"
                  onClick={() => setIsCardFlipped(true)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                >
                  <span>Mostrar resposta</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div
                data-testid="flashcard-back-answer"
                className="border-t border-[#EFECE6] pt-5 space-y-5 animate-stage-enter dark:border-[#1E222B]"
              >
                <div className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#8E96A8]">
                    Sua anotação
                  </span>
                  <p className="text-[15px] leading-relaxed text-[#18181B] whitespace-pre-line dark:text-[#E5E8EF]">
                    {activeCard.meaning}
                  </p>
                  {activeCard.contextSnippet && (
                    <p className="text-xs italic leading-relaxed text-[#78716C] dark:text-[#8E96A8]">
                      Contexto: “{activeCard.contextSnippet}”
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pt-2">
                  <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">
                    Você lembrou com facilidade?
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      data-testid="flashcard-reinforce-btn"
                      onClick={() => handleFlashcardDecision(false)}
                      className="inline-flex min-h-[42px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100/80 whitespace-nowrap dark:border-amber-500/40 dark:bg-amber-500/12 dark:text-amber-200 dark:hover:bg-amber-500/20"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ainda estou fixando</span>
                    </button>

                    <button
                      type="button"
                      data-testid="flashcard-mastered-btn"
                      onClick={() => handleFlashcardDecision(true)}
                      className="inline-flex min-h-[42px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-500"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                      <span>Já dominei</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    );
  }

  // --- MAIN ANOTAÇÕES HUB ---
  return (
    <div
      data-testid="study-notes-view"
      className="mx-auto max-w-4xl space-y-7 pb-8 animate-stage-enter"
    >
      {/* Editorial Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl dark:text-[#F4F5F7]">
            Caderno de Anotações
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
            Palavras desconhecidas, conceitos-chave e pegadinhas capturadas durante as questões —
            organizadas para virarem aprendizado real em Flashcards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {notes.length > 0 && (
            <button
              type="button"
              data-testid="start-flashcards-btn"
              onClick={() => startFlashcards(stats.pendingCount === 0)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {stats.pendingCount > 0
                  ? `Revisar em Flashcards (${stats.pendingCount})`
                  : `Revisar todas (${stats.total})`}
              </span>
            </button>
          )}

          <button
            type="button"
            data-testid="new-standalone-note-btn"
            onClick={onCreateNewNote}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E7E5DF] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D6D3CB] hover:bg-[#F4F2ED] whitespace-nowrap dark:border-[#242936] dark:bg-[#13161C] dark:text-[#E5E8EF] dark:hover:border-[#343C4B] dark:hover:bg-[#1A1F29]"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Nova anotação</span>
          </button>
        </div>
      </header>

      {/* Empty State */}
      {notes.length === 0 ? (
        <section
          data-testid="study-notes-empty-state"
          className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-12 text-center space-y-4 dark:border-[#1E222B] dark:bg-[#13161C]"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/12 dark:text-indigo-400">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F5F7]">
              Seu caderno de aprendizado está pronto
            </h2>
            <p className="mx-auto max-w-lg text-sm leading-relaxed text-[#57534E] dark:text-[#98A1B3]">
              Ao resolver qualquer questão do ENEM, clique em{' '}
              <strong className="font-semibold text-[#18181B] dark:text-[#F4F5F7]">Anotar</strong>{' '}
              (ou selecione uma palavra difícil no enunciado) para guardar o significado com suas
              próprias palavras e revisar depois em Flashcards.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onCreateNewNote}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Criar primeira anotação</span>
            </button>
            <button
              type="button"
              onClick={onGoToPractice}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-4 py-2.5 text-sm font-medium text-[#18181B] transition-colors hover:border-[#D6D3CB] dark:border-[#242936] dark:bg-[#171B23] dark:text-[#E5E8EF]"
            >
              <span>Resolver questões oficiais</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Unboxed Summary Metrics Strip */}
          <section
            aria-label="Resumo do caderno de anotações"
            className="grid grid-cols-2 gap-4 border-y border-[#E7E5DF] py-4 sm:grid-cols-4 dark:border-[#1E222B]"
          >
            <div>
              <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">Total salvo</span>
              <div
                data-testid="notes-stat-total"
                className="mt-0.5 font-display text-lg font-bold tabular-nums text-[#18181B] dark:text-[#F4F5F7]"
              >
                {stats.total}
              </div>
            </div>
            <div>
              <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">Vocabulário</span>
              <div className="mt-0.5 font-display text-lg font-bold tabular-nums text-[#18181B] dark:text-[#F4F5F7]">
                {stats.vocabCount}
              </div>
            </div>
            <div>
              <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">Em revisão</span>
              <div
                data-testid="notes-stat-pending"
                className="mt-0.5 font-display text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-400"
              >
                {stats.pendingCount}
              </div>
            </div>
            <div>
              <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">Dominadas</span>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span
                  data-testid="notes-stat-mastered"
                  className="font-display text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400"
                >
                  {stats.masteredCount}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#78716C] dark:text-[#8E96A8]">
                  ({stats.masteryPercent}%)
                </span>
              </div>
            </div>
          </section>

          {/* Filter & Search Bar */}
          <section aria-label="Filtros das anotações" className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {/* Category Segmented Control */}
              <div
                role="tablist"
                aria-label="Filtrar por tipo de anotação"
                className="flex w-full max-w-full items-center overflow-x-auto rounded-xl border border-[#E7E5DF] bg-[#F2F0EB]/90 p-1 sm:inline-flex sm:w-auto dark:border-[#1E222B] dark:bg-[#13161C]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === 'all'}
                  onClick={() => setCategoryFilter('all')}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all whitespace-nowrap sm:px-3 sm:text-xs ${
                    categoryFilter === 'all'
                      ? 'bg-white text-[#18181B] shadow-xs dark:bg-[#1E232E] dark:text-[#F4F5F7]'
                      : 'text-[#57534E] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]'
                  }`}
                >
                  Todas
                </button>
                {STUDY_NOTE_CATEGORIES.map((catId) => (
                  <button
                    key={catId}
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === catId}
                    data-testid={`notes-filter-${catId}`}
                    onClick={() => setCategoryFilter(catId)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all whitespace-nowrap sm:px-3 sm:text-xs ${
                      categoryFilter === catId
                        ? 'bg-white text-[#18181B] shadow-xs dark:bg-[#1E232E] dark:text-[#F4F5F7]'
                        : 'text-[#57534E] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    {STUDY_NOTE_CATEGORY_META[catId].shortLabel}
                  </button>
                ))}
              </div>

              {/* Status Filter */}
              <div className="inline-flex items-center gap-1 text-xs">
                {(
                  [
                    { id: 'all', label: 'Todas' },
                    { id: 'pending', label: 'Em revisão' },
                    { id: 'mastered', label: 'Dominadas' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    className={`rounded-lg px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap ${
                      statusFilter === st.id
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                        : 'text-[#78716C] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A8A29E] dark:text-[#6B7280]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="notes-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar palavra, conceito, assunto ou questão..."
                  aria-label="Buscar nas anotações"
                  className="h-10 w-full rounded-xl border border-[#E7E5DF] bg-white pl-10 pr-4 text-sm text-[#18181B] placeholder:text-[#A8A29E] focus:border-indigo-500 focus:outline-none dark:border-[#242936] dark:bg-[#13161C] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-indigo-400"
                />
              </div>

              <select
                aria-label="Filtrar por área do ENEM"
                value={disciplineFilter}
                onChange={(e) =>
                  setDisciplineFilter(e.target.value as ConcreteDiscipline | 'all')
                }
                className="h-10 rounded-xl border border-[#E7E5DF] bg-white px-3 text-xs font-medium text-[#57534E] focus:border-indigo-500 focus:outline-none dark:border-[#242936] dark:bg-[#13161C] dark:text-[#C9D0DE] dark:focus:border-indigo-400"
              >
                <option value="all">Todas as áreas</option>
                <option value="linguagens">Linguagens</option>
                <option value="ciencias-humanas">Ciências Humanas</option>
                <option value="ciencias-natureza">Ciências da Natureza</option>
                <option value="matematica">Matemática</option>
              </select>
            </div>
          </section>

          {/* Hairline Notes List */}
          {filteredNotes.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-10 text-center text-sm text-[#78716C] dark:border-[#1E222B] dark:bg-[#13161C] dark:text-[#8E96A8]">
              Nenhuma anotação corresponde aos filtros atuais.
            </div>
          ) : (
            <section
              aria-label="Lista de anotações"
              data-testid="study-notes-list"
              className="rounded-2xl border border-[#E7E5DF] bg-white divide-y divide-[#EFECE6] dark:border-[#1E222B] dark:bg-[#13161C] dark:divide-[#1E222B]"
            >
              {filteredNotes.map((note) => {
                const catMeta = STUDY_NOTE_CATEGORY_META[note.category];
                return (
                  <article
                    key={note.id}
                    data-testid={`study-note-item-${note.id}`}
                    className="p-5 space-y-2.5 transition-colors hover:bg-[#FAF9F6] dark:hover:bg-[#161A22]"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        {/* Clean unboxed metadata */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#78716C] dark:text-[#8E96A8]">
                          <span className="inline-flex items-center gap-1 font-medium text-[#57534E] dark:text-[#C9D0DE]">
                            {note.category === 'pegadinha' ? (
                              <AlertTriangle className="h-3 w-3 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                            ) : note.category === 'insight' ? (
                              <Lightbulb className="h-3 w-3 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                            ) : (
                              <BookOpen className="h-3 w-3 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                            )}
                            {catMeta.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{DISCIPLINE_SHORT[note.discipline]}</span>
                          {note.topic && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{note.topic}</span>
                            </>
                          )}
                          {note.questionTitle && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[11px] tabular-nums">
                                {note.questionTitle}
                              </span>
                            </>
                          )}
                          {note.reviewCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[11px] tabular-nums">
                                {note.reviewCount}{' '}
                                {note.reviewCount === 1 ? 'revisão' : 'revisões'}
                              </span>
                            </>
                          )}
                        </div>

                        <h2 className="font-display text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
                          {note.term}
                        </h2>
                      </div>

                      {/* Quiet Actions */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleMastered(note.id)}
                          aria-pressed={note.mastered}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            note.mastered
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/80 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-300'
                              : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-indigo-300 hover:text-indigo-700 dark:border-[#242936] dark:bg-[#13161C] dark:text-[#98A1B3] dark:hover:text-indigo-300'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{note.mastered ? 'Dominada' : 'Marcar dominada'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditNote(note)}
                          aria-label={`Editar anotação ${note.term}`}
                          title="Editar anotação"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#8C867C] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] dark:text-[#6E7789] dark:hover:bg-[#1D222C] dark:hover:text-[#F4F5F7]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          aria-label={`Excluir anotação ${note.term}`}
                          title="Excluir anotação"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#8C867C] transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-[#6E7789] dark:hover:bg-rose-500/12 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-[#27272A] whitespace-pre-line dark:text-[#D4DBE8]">
                      {note.meaning}
                    </p>

                    {note.contextSnippet && (
                      <p className="text-xs italic leading-relaxed text-[#78716C] dark:text-[#8E96A8]">
                        “{note.contextSnippet}”
                      </p>
                    )}
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}
    </div>
  );
}
