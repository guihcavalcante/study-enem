import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Crosshair,
  Dice5,
  ImageOff,
  Scissors,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AlternativeLetter,
  EnemQuestion,
  QuestionClassification,
} from '../types/enem';
import {
  DISCIPLINE_LABELS,
  formatDuration,
  getTimerSeverity,
  parseEnemContextBlocks,
  splitStemSegments,
} from '../utils/triEngine';
import { extractCleanSelectionSnippet } from '../utils/studyNotesEngine';

interface QuestionStageProps {
  question: EnemQuestion;
  questionIndex: number;
  totalQuestions: number;
  classification: QuestionClassification;
  isClassifying: boolean;
  classificationError: string | null;
  elapsedSeconds: number;
  selectedLetter: AlternativeLetter | null;
  eliminatedLetters: AlternativeLetter[];
  isChute: boolean;
  isSubmitted: boolean;
  sniperMode: boolean;
  onSelectLetter: (letter: AlternativeLetter) => void;
  onToggleEliminate: (letter: AlternativeLetter) => void;
  onToggleChute: () => void;
  onSubmitAnswer: () => void;
  onNextQuestion: () => void;
  onPrevQuestion: () => void;
  nextButtonLabel?: string;
  hideTopicBeforeSubmit?: boolean;
  questionNotesCount?: number;
  onOpenNotes?: (prefillTerm?: string) => void;
}

function ResilientQuestionImage({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="my-4 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-100 px-4 py-3 text-xs text-slate-600 dark:border-[#222C3F] dark:bg-[#111725] dark:text-slate-400">
        <ImageOff className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span>Imagem original indisponível no acervo externo ({alt}).</span>
      </div>
    );
  }

  return (
    <figure className="my-4 max-w-full overflow-x-auto rounded-lg border border-slate-200 bg-white p-2.5 sm:p-3 dark:border-[#222C3F]">
      <img
        src={url}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="mx-auto max-h-[360px] max-w-full h-auto object-contain"
      />
    </figure>
  );
}

/**
 * Renderiza texto com suporte seguro a **negrito** e *itálico* sem usar dangerouslySetInnerHTML.
 */
function FormattedExamText({ text }: { text: string }) {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <>
      {tokens.map((token, idx) => {
        if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
          return (
            <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
              {token.slice(2, -2)}
            </strong>
          );
        }
        if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
          return (
            <em key={idx} className="italic text-slate-700 dark:text-slate-200">
              {token.slice(1, -1)}
            </em>
          );
        }
        return <span key={idx}>{token}</span>;
      })}
    </>
  );
}

export function QuestionStage({
  question,
  questionIndex,
  totalQuestions,
  classification,
  isClassifying,
  classificationError,
  elapsedSeconds,
  selectedLetter,
  eliminatedLetters,
  isChute,
  isSubmitted,
  sniperMode,
  onSelectLetter,
  onToggleEliminate,
  onToggleChute,
  onSubmitAnswer,
  onNextQuestion,
  onPrevQuestion,
  nextButtonLabel = 'Próxima questão',
  hideTopicBeforeSubmit = false,
  questionNotesCount = 0,
  onOpenNotes,
}: QuestionStageProps) {
  const [selectedSnippet, setSelectedSnippet] = useState<string | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setSelectedSnippet(null);
  }, [question.id]);

  const handleCaptureTextSelection = () => {
    if (!onOpenNotes || typeof window === 'undefined') return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) {
      setSelectedSnippet(null);
      return;
    }
    const anchor = selection.anchorNode;
    if (articleRef.current && anchor && !articleRef.current.contains(anchor)) {
      return;
    }
    const cleaned = extractCleanSelectionSnippet(selection.toString());
    setSelectedSnippet(cleaned);
  };

  const isBlindMode = hideTopicBeforeSubmit && !isSubmitted;
  const timerSeverity = getTimerSeverity(elapsedSeconds);
  const contextBlocks = parseEnemContextBlocks(question.context, question.files);

  const timerStyleMap = {
    normal: {
      text: 'text-[#18181B] dark:text-[#F4F5F7]',
      sub: 'text-[#78716C] dark:text-[#8E96A8]',
      border: 'border-[#E7E5DF] bg-white dark:border-[#1E222B] dark:bg-[#13161C]',
      label: 'Ritmo ideal',
    },
    warning: {
      text: 'text-amber-700 dark:text-amber-300',
      sub: 'text-amber-600 dark:text-amber-400/90',
      border: 'border-amber-300 bg-amber-50 dark:border-amber-500/35 dark:bg-amber-500/10',
      label: '+2 min · Acelere',
    },
    danger: {
      text: 'text-rose-700 dark:text-rose-300',
      sub: 'text-rose-600 dark:text-rose-400/90',
      border: 'border-rose-300 bg-rose-50 dark:border-rose-500/45 dark:bg-rose-500/12',
      label: '+3 min · Tempo crítico',
    },
  }[timerSeverity];

  const triColorClass =
    classification.nivel_tri === 'Fácil'
      ? 'text-emerald-700 dark:text-emerald-400'
      : classification.nivel_tri === 'Difícil'
      ? 'text-rose-700 dark:text-rose-400'
      : 'text-amber-700 dark:text-amber-400';

  return (
    <article
      ref={articleRef}
      onMouseUp={handleCaptureTextSelection}
      onKeyUp={handleCaptureTextSelection}
      aria-label={question.title}
      className="space-y-6"
    >
      {/* Top Question Header: Clean unboxed metadata + Anotar trigger + Live Timer */}
      <div className="flex flex-col gap-4 border-b border-[#E7E5DF] pb-5 sm:flex-row sm:items-start sm:justify-between dark:border-[#1E222B]">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#78716C] dark:text-[#8E96A8]">
            <span className="font-mono font-medium text-[#18181B] tabular-nums dark:text-[#F4F5F7]">
              ENEM {question.year}
            </span>
            {!isBlindMode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#57534E] dark:text-[#C9D0DE]">
                  {DISCIPLINE_LABELS[question.discipline]}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#78716C] dark:text-[#8E96A8]">
              {questionIndex + 1} de {totalQuestions}
            </span>
            {sniperMode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                  <Crosshair className="h-3 w-3" aria-hidden="true" />
                  Foco Sniper
                </span>
              </>
            )}
          </div>

          <h1 className="font-display text-xl font-semibold tracking-tight text-[#18181B] sm:text-2xl dark:text-[#F4F5F7]">
            {question.title}
          </h1>

          {/* Automatic Gemini TRI & INEP Metadata — hidden before submit in Interleaved Blind Mode */}
          <div
            data-testid="question-metadata"
            className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs"
          >
            {isBlindMode ? (
              <span
                data-testid="blind-topic-placeholder"
                className="font-medium text-[#78716C] dark:text-[#8E96A8]"
              >
                Assunto oculto até responder · Treino Intercalado
              </span>
            ) : (
              <>
                <span
                  data-testid="revealed-topic-label"
                  className="font-medium text-indigo-600 dark:text-indigo-400"
                >
                  Assunto: {classification.assunto_especifico}
                </span>
                <span className={`font-medium ${triColorClass}`}>
                  TRI: {classification.nivel_tri}
                </span>
                <span className="font-mono text-[#78716C] dark:text-[#98A1B3]">
                  {classification.habilidade_inep}
                </span>
                {isClassifying && (
                  <span className="text-[#78716C] dark:text-[#8E96A8]">
                    Refinando classificação com IA...
                  </span>
                )}
                {!isClassifying && classificationError && (
                  <span className="text-amber-700 dark:text-amber-400" title={classificationError}>
                    Classificação base
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right cluster: Anotar quick trigger + Per-question Timer */}
        <div className="flex items-center gap-2.5 self-start shrink-0">
          {onOpenNotes && (
            <button
              type="button"
              data-testid="question-open-notes-btn"
              onClick={() => onOpenNotes()}
              title="Anotar palavra, conceito ou pegadinha desta questão (atalho N)"
              className={`inline-flex h-[54px] items-center gap-2 rounded-xl border px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 ${
                questionNotesCount > 0
                  ? 'border-indigo-300 bg-indigo-50/80 text-indigo-800 hover:bg-indigo-100/80 dark:border-indigo-500/40 dark:bg-indigo-500/12 dark:text-indigo-200 dark:hover:bg-indigo-500/20'
                  : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-indigo-300 hover:text-[#18181B] dark:border-[#1E222B] dark:bg-[#13161C] dark:text-[#A3AAB8] dark:hover:border-indigo-400/50 dark:hover:text-[#F4F5F7]'
              }`}
            >
              <BookmarkPlus
                className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400"
                aria-hidden="true"
              />
              <span>Anotar</span>
              {questionNotesCount > 0 && (
                <span
                  data-testid="question-notes-count"
                  className="font-mono text-[11px] font-semibold tabular-nums text-indigo-700 dark:text-indigo-300"
                >
                  ({questionNotesCount})
                </span>
              )}
            </button>
          )}

          <div
            data-testid="question-timer"
            data-severity={timerSeverity}
            className={`flex items-center gap-3 rounded-xl border px-3.5 py-2 transition-colors shrink-0 ${timerStyleMap.border}`}
            aria-live="off"
          >
            {timerSeverity === 'danger' ? (
              <AlertTriangle
                className="h-4 w-4 text-rose-600 shrink-0 dark:text-rose-400"
                aria-hidden="true"
              />
            ) : (
              <Clock className={`h-4 w-4 shrink-0 ${timerStyleMap.sub}`} aria-hidden="true" />
            )}
            <div>
              <div
                className={`font-mono text-lg font-semibold leading-none tabular-nums ${timerStyleMap.text}`}
              >
                {formatDuration(elapsedSeconds)}
              </div>
              <div
                className={`mt-1 text-[11px] font-medium leading-none whitespace-nowrap ${timerStyleMap.sub}`}
              >
                {timerStyleMap.label}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 1-Click Highlight Capture Bar when student selects an unfamiliar word or phrase */}
      {onOpenNotes && selectedSnippet && (
        <div
          role="region"
          aria-label="Anotar termo selecionado"
          data-testid="selection-capture-bar"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/75 px-3.5 py-2 text-xs text-indigo-950 dark:border-indigo-500/35 dark:bg-indigo-500/12 dark:text-indigo-100 animate-stage-enter"
        >
          <span className="truncate">
            Trecho selecionado:{' '}
            <strong className="font-semibold">“{selectedSnippet}”</strong>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="selection-capture-btn"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const captured = selectedSnippet;
                setSelectedSnippet(null);
                window.getSelection()?.removeAllRanges();
                onOpenNotes(captured);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1 font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Anotar vocabulário</span>
            </button>
            <button
              type="button"
              aria-label="Dispensar trecho selecionado"
              onClick={() => setSelectedSnippet(null)}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-indigo-700 hover:bg-indigo-100 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Question Context & Stem */}
      <div className="space-y-3.5 text-[15px] sm:text-[15.5px] leading-[1.75] text-[#27272A] max-w-[72ch] min-w-0 break-words [overflow-wrap:anywhere] dark:text-[#D9DFE9]">
        {contextBlocks.map((block, idx) =>
          block.type === 'image' ? (
            <ResilientQuestionImage
              key={`${question.id}-img-${idx}`}
              url={block.url}
              alt={block.alt}
            />
          ) : (
            <div key={`${question.id}-p-${idx}`} className="space-y-2.5">
              {splitStemSegments(block.text, false).map((seg, segIdx) => (
                <p
                  key={`${question.id}-p-${idx}-${segIdx}`}
                  className={
                    seg.kind === 'source'
                      ? 'text-xs italic text-[#78716C] leading-relaxed break-words [overflow-wrap:anywhere] dark:text-[#8E96A8]'
                      : 'text-[#27272A] dark:text-[#D9DFE9]'
                  }
                >
                  <FormattedExamText text={seg.text} />
                </p>
              ))}
            </div>
          )
        )}

        {question.alternativesIntroduction && (
          <div className="space-y-3 pt-1">
            {splitStemSegments(question.alternativesIntroduction, true).map((seg, idx) => (
              <p
                key={`${question.id}-intro-${idx}`}
                className={
                  seg.kind === 'source'
                    ? 'text-xs italic text-[#78716C] leading-relaxed break-words [overflow-wrap:anywhere] dark:text-[#8E96A8]'
                    : seg.kind === 'command'
                    ? 'pt-1.5 font-semibold text-[#18181B] dark:text-[#F4F5F7]'
                    : 'text-[#27272A] dark:text-[#D9DFE9]'
                }
              >
                <FormattedExamText text={seg.text} />
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Alternatives A - E with Scissors Strike-Through */}
      <section aria-label="Alternativas da questão" className="space-y-2.5 pt-2">
        {question.alternatives.map((alt) => {
          const isSelected = selectedLetter === alt.letter;
          const isEliminated = eliminatedLetters.includes(alt.letter);
          const isCorrect = alt.letter === question.correctAlternative;

          let containerClasses =
            'border-[#E7E5DF] bg-white hover:border-[#D6D3CB] hover:bg-[#FAF9F6] dark:border-[#1E222B] dark:bg-[#13161C] dark:hover:border-[#2E3442] dark:hover:bg-[#171B23]';
          let letterClasses =
            'border-[#E7E5DF] bg-[#F8F7F4] text-[#57534E] dark:border-[#262B36] dark:bg-[#0D0F13] dark:text-[#C9D0DE]';
          let statusLabel: string | null = null;

          if (isSubmitted) {
            if (isCorrect) {
              containerClasses =
                'border-emerald-400 bg-emerald-50/90 dark:border-emerald-500/55 dark:bg-emerald-500/10';
              letterClasses =
                'border-emerald-500 bg-emerald-100 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200';
              statusLabel = 'Gabarito oficial';
            } else if (isSelected && !isCorrect) {
              containerClasses =
                'border-rose-400 bg-rose-50/90 dark:border-rose-500/55 dark:bg-rose-500/10';
              letterClasses =
                'border-rose-500 bg-rose-100 text-rose-800 dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-200';
              statusLabel = 'Sua resposta';
            } else {
              containerClasses =
                'border-[#E7E5DF]/70 bg-[#F8F7F4]/60 opacity-60 dark:border-[#181C24] dark:bg-[#101319]/60';
            }
          } else if (isSelected) {
            containerClasses =
              'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400/75 dark:bg-indigo-500/12';
            letterClasses =
              'border-indigo-500 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500 dark:text-white';
          } else if (isEliminated) {
            containerClasses =
              'border-[#E7E5DF] bg-[#F2F0EB]/60 opacity-55 dark:border-[#181C24] dark:bg-[#101319]';
          }

          return (
            <div
              key={alt.letter}
              className={`flex items-stretch gap-2 rounded-xl border transition-colors ${containerClasses}`}
            >
              <button
                type="button"
                disabled={isSubmitted}
                onClick={() => onSelectLetter(alt.letter)}
                aria-pressed={isSelected}
                aria-label={`Alternativa ${alt.letter}${isEliminated ? ' (eliminada)' : ''}`}
                className="flex flex-1 min-w-0 items-start gap-2.5 sm:gap-3.5 px-3.5 py-3 sm:px-4 sm:py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 rounded-l-xl disabled:cursor-default"
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-colors ${letterClasses}`}
                >
                  {alt.letter}
                </span>

                <div className="flex-1 min-w-0 break-words [overflow-wrap:anywhere]">
                  {alt.text && (
                    <span
                      className={`block text-[14.5px] sm:text-[15px] leading-relaxed ${
                        isEliminated && !isSubmitted
                          ? 'line-through decoration-[#A8A29E] text-[#A8A29E] dark:decoration-[#5B6374] dark:text-[#6B7280]'
                          : 'text-[#27272A] dark:text-[#E2E6EE]'
                      }`}
                    >
                      <FormattedExamText text={alt.text} />
                    </span>
                  )}

                  {alt.file && (
                    <ResilientQuestionImage
                      url={alt.file}
                      alt={`Imagem da alternativa ${alt.letter}`}
                    />
                  )}

                  {statusLabel && (
                    <span
                      className={`mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium ${
                        isCorrect
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {statusLabel}
                    </span>
                  )}
                </div>
              </button>

              {!isSubmitted && (
                <div className="flex items-center pr-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleEliminate(alt.letter)}
                    aria-pressed={isEliminated}
                    aria-label={
                      isEliminated
                        ? `Restaurar alternativa ${alt.letter}`
                        : `Eliminar alternativa ${alt.letter}`
                    }
                    title={isEliminated ? 'Restaurar alternativa' : 'Riscar/eliminar alternativa'}
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 ${
                      isEliminated
                        ? 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-300'
                        : 'border-transparent text-[#A8A29E] hover:border-[#E7E5DF] hover:bg-[#F2F0EB] hover:text-[#18181B] dark:text-[#6B7280] dark:hover:border-[#262B36] dark:hover:bg-[#1A1F29] dark:hover:text-[#F4F5F7]'
                    }`}
                  >
                    <Scissors className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Resolution Action Bar */}
      <div className="flex flex-col gap-3 border-t border-[#E7E5DF] pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
        <div className="flex flex-wrap items-center gap-2.5">
          {!isSubmitted ? (
            <button
              type="button"
              onClick={onToggleChute}
              aria-pressed={isChute}
              className={`inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 ${
                isChute
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#A3AAB8] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]'
              }`}
            >
              <Dice5 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isChute ? 'Marcado como Chute' : 'Marcar como Chute'}</span>
            </button>
          ) : (
            <span className="text-xs text-[#78716C] dark:text-[#8E96A8]">
              {isChute
                ? 'Tentativa registrada como chute para análise TRI.'
                : 'Tentativa registrada com resolução consciente.'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 justify-between sm:justify-end">
          <button
            type="button"
            onClick={onPrevQuestion}
            disabled={questionIndex === 0}
            aria-label="Questão anterior"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#E7E5DF] bg-white px-3.5 py-2 text-sm font-medium text-[#57534E] transition-colors hover:border-[#D6D3CB] hover:text-[#18181B] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-[#222731] dark:bg-[#13161C] dark:text-[#A3AAB8] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7] dark:focus-visible:outline-indigo-400"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Anterior</span>
          </button>

          {!isSubmitted ? (
            <button
              type="button"
              onClick={onSubmitAnswer}
              disabled={!selectedLetter}
              className="inline-flex min-h-[42px] flex-1 sm:flex-none items-center justify-center rounded-xl bg-indigo-600 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:bg-[#E7E5DF] disabled:text-[#A8A29E] disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-indigo-500 dark:text-white dark:hover:bg-indigo-400 dark:disabled:bg-[#1B2029] dark:disabled:text-[#5B6374] dark:focus-visible:outline-indigo-400"
            >
              Responder
            </button>
          ) : (
            <button
              type="button"
              onClick={onNextQuestion}
              className="inline-flex min-h-[42px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-indigo-500 dark:text-white dark:hover:bg-indigo-400 dark:focus-visible:outline-indigo-400"
            >
              <span>{nextButtonLabel}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Discreet Desktop Keyboard Shortcuts Hint */}
      <footer
        aria-label="Atalhos de teclado"
        data-testid="keyboard-shortcuts-hint"
        className="hidden lg:flex items-center justify-between gap-4 border-t border-[#E7E5DF]/70 pt-3 text-[11px] text-[#78716C] dark:border-[#181C24] dark:text-[#6B7280]"
      >
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-[#E7E5DF] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#57534E] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#98A1B3]">
              A–E
            </kbd>
            <span>Selecionar alternativa</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-[#E7E5DF] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#57534E] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#98A1B3]">
              Enter
            </kbd>
            <span>Confirmar resposta</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-[#E7E5DF] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#57534E] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#98A1B3]">
              ←
            </kbd>
            <kbd className="rounded border border-[#E7E5DF] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#57534E] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#98A1B3]">
              →
            </kbd>
            <span>Anterior / Próxima</span>
          </span>
          {onOpenNotes && (
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded border border-[#E7E5DF] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#57534E] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#98A1B3]">
                N
              </kbd>
              <span>Anotar</span>
            </span>
          )}
        </div>
        <span className="text-[#A8A29E] dark:text-[#5B6374]">Atalhos ativos no teclado</span>
      </footer>
    </article>
  );
}
