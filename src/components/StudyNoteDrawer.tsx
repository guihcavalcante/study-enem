import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Loader2,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { explainStudyTermWithGemini } from '../utils/enemClient';
import {
  STUDY_NOTE_CATEGORIES,
  STUDY_NOTE_CATEGORY_META,
} from '../utils/studyNotesEngine';
import { DISCIPLINE_LABELS } from '../utils/triEngine';
import type {
  ConcreteDiscipline,
  StudyNoteCategory,
  StudyNoteEntry,
  StudyNoteQuestionContext,
} from '../types/enem';

interface StudyNoteDrawerProps {
  isOpen: boolean;
  questionContext: StudyNoteQuestionContext | null;
  initialTerm?: string;
  initialCategory?: StudyNoteCategory;
  editingNote?: StudyNoteEntry | null;
  questionNotes: StudyNoteEntry[];
  hasGeminiKey: boolean;
  onSaveNote: (payload: {
    id?: string;
    category: StudyNoteCategory;
    term: string;
    meaning: string;
    contextSnippet: string;
    discipline: ConcreteDiscipline;
    topic: string;
    questionId: string;
    questionTitle: string;
  }) => void;
  onToggleMastered: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onOpenAllNotes: () => void;
  onOpenAiModal: () => void;
  onClose: () => void;
}

const DISCIPLINE_OPTIONS: Array<{ value: ConcreteDiscipline; label: string }> = [
  { value: 'linguagens', label: 'Linguagens' },
  { value: 'ciencias-humanas', label: 'Ciências Humanas' },
  { value: 'ciencias-natureza', label: 'Ciências da Natureza' },
  { value: 'matematica', label: 'Matemática' },
];

export function StudyNoteDrawer({
  isOpen,
  questionContext,
  initialTerm = '',
  initialCategory = 'vocabulario',
  editingNote = null,
  questionNotes,
  hasGeminiKey,
  onSaveNote,
  onToggleMastered,
  onDeleteNote,
  onOpenAllNotes,
  onOpenAiModal,
  onClose,
}: StudyNoteDrawerProps) {
  const [activeEditId, setActiveEditId] = useState<string | null>(null);
  const [category, setCategory] = useState<StudyNoteCategory>(initialCategory);
  const [discipline, setDiscipline] = useState<ConcreteDiscipline>(
    questionContext?.discipline ?? 'linguagens'
  );
  const [topic, setTopic] = useState<string>(questionContext?.topic ?? '');
  const [term, setTerm] = useState<string>(initialTerm);
  const [meaning, setMeaning] = useState<string>('');
  const [contextSnippet, setContextSnippet] = useState<string>('');

  const [isExplaining, setIsExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const termInputRef = useRef<HTMLInputElement | null>(null);
  const meaningInputRef = useRef<HTMLTextAreaElement | null>(null);

  // Sync form fields whenever drawer opens or editing target changes
  useEffect(() => {
    if (!isOpen) return;

    setExplainError(null);
    setSavedFeedback(null);

    if (editingNote) {
      setActiveEditId(editingNote.id);
      setCategory(editingNote.category);
      setDiscipline(editingNote.discipline);
      setTopic(editingNote.topic);
      setTerm(editingNote.term);
      setMeaning(editingNote.meaning);
      setContextSnippet(editingNote.contextSnippet);
    } else {
      setActiveEditId(null);
      setCategory(initialCategory);
      setDiscipline(questionContext?.discipline ?? 'linguagens');
      setTopic(questionContext?.topic ?? '');
      setTerm(initialTerm);
      setMeaning('');
      setContextSnippet('');
    }

    const focusTimer = window.setTimeout(() => {
      if (initialTerm && !editingNote) {
        meaningInputRef.current?.focus();
      } else {
        termInputRef.current?.focus();
      }
    }, 60);

    return () => window.clearTimeout(focusTimer);
  }, [isOpen, editingNote, initialTerm, initialCategory, questionContext]);

  // Close cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const meta = STUDY_NOTE_CATEGORY_META[category];
  const trimmedTerm = term.trim();
  const trimmedMeaning = meaning.trim();
  const canSave = trimmedTerm.length >= 2 && trimmedMeaning.length >= 2;

  const handleExplainWithAi = async () => {
    if (!trimmedTerm || isExplaining) return;
    if (!hasGeminiKey) {
      onOpenAiModal();
      return;
    }

    setIsExplaining(true);
    setExplainError(null);
    try {
      const result = await explainStudyTermWithGemini({
        term: trimmedTerm,
        category,
        discipline,
        topic: topic || questionContext?.topic,
        contextSnippet: contextSnippet || undefined,
      });
      setMeaning(result.meaning);
      if (result.enemTip && !contextSnippet.trim()) {
        setContextSnippet(result.enemTip);
      }
      meaningInputRef.current?.focus();
    } catch (err: unknown) {
      setExplainError(
        err instanceof Error
          ? err.message
          : 'Não foi possível explicar este termo agora. Escreva com suas próprias palavras.'
      );
    } finally {
      setIsExplaining(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;

    onSaveNote({
      id: activeEditId ?? undefined,
      category,
      term: trimmedTerm,
      meaning: trimmedMeaning,
      contextSnippet: contextSnippet.trim(),
      discipline,
      topic: topic.trim() || questionContext?.topic || '',
      questionId: editingNote?.questionId ?? questionContext?.questionId ?? '',
      questionTitle: editingNote?.questionTitle ?? questionContext?.questionTitle ?? '',
    });

    if (editingNote) {
      onClose();
      return;
    }

    setActiveEditId(null);
    setTerm('');
    setMeaning('');
    setContextSnippet('');
    setExplainError(null);
    setSavedFeedback('Anotação salva no seu caderno de revisão ativa.');
    window.setTimeout(() => setSavedFeedback(null), 2600);
    termInputRef.current?.focus();
  };

  const handleStartEditQuestionNote = (note: StudyNoteEntry) => {
    setActiveEditId(note.id);
    setCategory(note.category);
    setDiscipline(note.discipline);
    setTopic(note.topic);
    setTerm(note.term);
    setMeaning(note.meaning);
    setContextSnippet(note.contextSnippet);
    setExplainError(null);
    termInputRef.current?.focus();
  };

  const handleCancelEdit = () => {
    setActiveEditId(null);
    setCategory('vocabulario');
    setTerm('');
    setMeaning('');
    setContextSnippet('');
    setExplainError(null);
  };

  const dicioUrl = trimmedTerm
    ? `https://www.dicio.com.br/pesquisa.php?q=${encodeURIComponent(trimmedTerm)}`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-note-drawer-title"
      data-testid="study-note-drawer"
    >
      {/* Calm backdrop */}
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px] dark:bg-black/65"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over panel */}
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#E7E5DF] bg-[#F8F7F4] shadow-2xl dark:border-[#1E222B] dark:bg-[#0D0F13]">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-[#E7E5DF] bg-white px-5 py-4 dark:border-[#1E222B] dark:bg-[#13161C]">
          <div className="min-w-0 space-y-1">
            <h2
              id="study-note-drawer-title"
              className="font-display text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]"
            >
              {activeEditId ? 'Editar anotação' : 'Anotação de Aprendizado'}
            </h2>
            {questionContext?.questionTitle ? (
              <p
                data-testid="note-drawer-question-context"
                className="text-xs text-[#78716C] dark:text-[#8E96A8] truncate"
              >
                {questionContext.questionTitle} · {DISCIPLINE_LABELS[questionContext.discipline]}
                {questionContext.topic ? ` · ${questionContext.topic}` : ''}
              </p>
            ) : (
              <p className="text-xs text-[#78716C] dark:text-[#8E96A8]">
                Registre com suas palavras para transformar dúvidas em flashcards de revisão.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="close-note-drawer-btn"
            aria-label="Fechar painel de anotações"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#78716C] transition-colors hover:bg-[#F2F0EB] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:bg-[#1D222C] dark:hover:text-[#F4F5F7]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 4 Pedagogical Note Types */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#57534E] dark:text-[#98A1B3]">
                O que você descobriu ou precisa fixar?
              </span>
              <div
                role="radiogroup"
                aria-label="Tipo de anotação"
                className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 rounded-xl border border-[#E7E5DF] bg-[#EFECE6]/70 p-1 dark:border-[#1E222B] dark:bg-[#13161C]"
              >
                {STUDY_NOTE_CATEGORIES.map((catId) => {
                  const item = STUDY_NOTE_CATEGORY_META[catId];
                  const isSelected = category === catId;
                  return (
                    <button
                      key={catId}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      data-testid={`note-category-${catId}`}
                      onClick={() => setCategory(catId)}
                      className={`rounded-lg px-2.5 py-2 text-xs font-medium transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                        isSelected
                          ? 'bg-white text-[#18181B] shadow-xs dark:bg-[#1E232E] dark:text-[#F4F5F7]'
                          : 'text-[#57534E] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]'
                      }`}
                    >
                      {item.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] leading-relaxed text-[#78716C] dark:text-[#8E96A8]">
                {meta.description}
              </p>
            </div>

            {/* Term / Concept Input + Optional Learning Helpers */}
            <div className="space-y-1.5">
              <label
                htmlFor="study-note-term"
                className="block text-xs font-medium text-[#18181B] dark:text-[#E5E8EF]"
              >
                {meta.termLabel}
              </label>
              <input
                ref={termInputRef}
                id="study-note-term"
                type="text"
                data-testid="note-term-input"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                maxLength={160}
                placeholder={meta.termPlaceholder}
                className="w-full rounded-xl border border-[#E7E5DF] bg-white px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#A8A29E] focus:border-indigo-500 focus:outline-none dark:border-[#242936] dark:bg-[#13161C] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-indigo-400"
              />

              {/* Optional on-demand learning aids (zero automatic AI spend) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="note-ai-explain-btn"
                  disabled={!trimmedTerm || isExplaining}
                  onClick={() => void handleExplainWithAi()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 transition-colors hover:text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed dark:text-indigo-400 dark:hover:text-indigo-300"
                >
                  {isExplaining ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Explicando no contexto ENEM...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Explicar termo no contexto ENEM (IA)</span>
                    </>
                  )}
                </button>

                {category === 'vocabulario' && dicioUrl && (
                  <a
                    href={dicioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#78716C] transition-colors hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:text-[#F4F5F7]"
                  >
                    <span>Ver no Dicio</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              {explainError && (
                <p
                  role="alert"
                  className="text-xs text-rose-700 dark:text-rose-400"
                >
                  {explainError}
                </p>
              )}
            </div>

            {/* Student's own explanation (Generation Effect) */}
            <div className="space-y-1.5">
              <label
                htmlFor="study-note-meaning"
                className="block text-xs font-medium text-[#18181B] dark:text-[#E5E8EF]"
              >
                {meta.meaningLabel}
              </label>
              <textarea
                ref={meaningInputRef}
                id="study-note-meaning"
                rows={4}
                data-testid="note-meaning-input"
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
                maxLength={1500}
                placeholder={meta.meaningPlaceholder}
                className="w-full rounded-xl border border-[#E7E5DF] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#18181B] placeholder:text-[#A8A29E] focus:border-indigo-500 focus:outline-none dark:border-[#242936] dark:bg-[#13161C] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-indigo-400"
              />
            </div>

            {/* Optional Context / Example */}
            <div className="space-y-1.5">
              <label
                htmlFor="study-note-context"
                className="block text-xs font-medium text-[#57534E] dark:text-[#98A1B3]"
              >
                {meta.contextLabel}
              </label>
              <input
                id="study-note-context"
                type="text"
                data-testid="note-context-input"
                value={contextSnippet}
                onChange={(e) => setContextSnippet(e.target.value)}
                maxLength={400}
                placeholder={meta.contextPlaceholder}
                className="w-full rounded-xl border border-[#E7E5DF] bg-white px-3.5 py-2 text-sm text-[#18181B] placeholder:text-[#A8A29E] focus:border-indigo-500 focus:outline-none dark:border-[#242936] dark:bg-[#13161C] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-indigo-400"
              />
            </div>

            {/* Standalone Discipline & Topic selector when not tied to an active question */}
            {!questionContext && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="study-note-discipline"
                    className="block text-xs font-medium text-[#57534E] dark:text-[#98A1B3]"
                  >
                    Área do ENEM
                  </label>
                  <select
                    id="study-note-discipline"
                    value={discipline}
                    onChange={(e) => setDiscipline(e.target.value as ConcreteDiscipline)}
                    className="h-10 w-full rounded-xl border border-[#E7E5DF] bg-white px-3 text-sm text-[#18181B] focus:border-indigo-500 focus:outline-none dark:border-[#242936] dark:bg-[#13161C] dark:text-[#F4F5F7] dark:focus:border-indigo-400"
                  >
                    {DISCIPLINE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="study-note-topic"
                    className="block text-xs font-medium text-[#57534E] dark:text-[#98A1B3]"
                  >
                    Assunto (opcional)
                  </label>
                  <input
                    id="study-note-topic"
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    maxLength={140}
                    placeholder="Ex: Ecologia, Modernismo..."
                    className="h-10 w-full rounded-xl border border-[#E7E5DF] bg-white px-3 text-sm text-[#18181B] placeholder:text-[#A8A29E] focus:border-indigo-500 focus:outline-none dark:border-[#242936] dark:bg-[#13161C] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280] dark:focus:border-indigo-400"
                  />
                </div>
              </div>
            )}

            {savedFeedback && (
              <div
                role="status"
                data-testid="note-saved-feedback"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>{savedFeedback}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              {activeEditId && !editingNote ? (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="rounded-xl border border-[#E7E5DF] bg-white px-3.5 py-2 text-xs font-medium text-[#57534E] transition-colors hover:text-[#18181B] dark:border-[#242936] dark:bg-[#13161C] dark:text-[#98A1B3] dark:hover:text-[#F4F5F7]"
                >
                  Cancelar edição
                </button>
              ) : (
                <span className="text-[11px] text-[#78716C] dark:text-[#8E96A8]">
                  Vira flashcard automático na aba Anotações
                </span>
              )}

              <button
                type="submit"
                disabled={!canSave}
                data-testid="save-study-note-btn"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:bg-[#E7E5DF] disabled:text-[#A8A29E] disabled:cursor-not-allowed dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:disabled:bg-[#1B2029] dark:disabled:text-[#5B6374]"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{activeEditId ? 'Atualizar anotação' : 'Salvar anotação'}</span>
              </button>
            </div>
          </form>

          {/* Existing Notes Linked to This Question */}
          {questionContext?.questionId && (
            <section
              aria-label="Anotações desta questão"
              className="border-t border-[#E7E5DF] pt-5 space-y-3 dark:border-[#1E222B]"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#8E96A8]">
                  Anotações desta questão ({questionNotes.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAllNotes();
                  }}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                >
                  Abrir caderno completo
                </button>
              </div>

              {questionNotes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DFDDD6] bg-white/60 px-4 py-4 text-xs leading-relaxed text-[#78716C] dark:border-[#242936] dark:bg-[#13161C]/60 dark:text-[#8E96A8]">
                  Dica de estudo: selecione qualquer palavra difícil no texto da questão ou anote
                  aqui um conceito que travou. Depois você revisa tudo em modo Flashcard.
                </div>
              ) : (
                <div
                  data-testid="drawer-question-notes-list"
                  className="divide-y divide-[#EFECE6] rounded-xl border border-[#E7E5DF] bg-white dark:divide-[#1E222B] dark:border-[#1E222B] dark:bg-[#13161C]"
                >
                  {questionNotes.map((note) => {
                    const catMeta = STUDY_NOTE_CATEGORY_META[note.category];
                    return (
                      <div key={note.id} className="p-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#78716C] dark:text-[#8E96A8]">
                              {note.category === 'pegadinha' ? (
                                <AlertTriangle className="h-3 w-3 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                              ) : note.category === 'insight' ? (
                                <Lightbulb className="h-3 w-3 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                              ) : (
                                <BookOpen className="h-3 w-3 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                              )}
                              <span className="font-medium text-[#57534E] dark:text-[#C9D0DE]">
                                {catMeta.label}
                              </span>
                              {note.mastered && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                    Dominada
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="mt-0.5 text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                              {note.term}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleMastered(note.id)}
                              title={note.mastered ? 'Voltar para revisão' : 'Marcar como dominada'}
                              aria-label={
                                note.mastered
                                  ? `Marcar ${note.term} para revisão`
                                  : `Marcar ${note.term} como dominada`
                              }
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                                note.mastered
                                  ? 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/12'
                                  : 'text-[#8C867C] hover:bg-[#F2F0EB] hover:text-[#18181B] dark:text-[#6E7789] dark:hover:bg-[#1D222C] dark:hover:text-[#F4F5F7]'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEditQuestionNote(note)}
                              title="Editar anotação"
                              aria-label={`Editar ${note.term}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#8C867C] transition-colors hover:bg-[#F2F0EB] hover:text-[#18181B] dark:text-[#6E7789] dark:hover:bg-[#1D222C] dark:hover:text-[#F4F5F7]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteNote(note.id)}
                              title="Excluir anotação"
                              aria-label={`Excluir ${note.term}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#8C867C] transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-[#6E7789] dark:hover:bg-rose-500/12 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#C9D0DE]">
                          {note.meaning}
                        </p>
                        {note.contextSnippet && (
                          <p className="text-[11px] italic text-[#78716C] dark:text-[#8E96A8]">
                            “{note.contextSnippet}”
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
