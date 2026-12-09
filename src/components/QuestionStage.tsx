import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Crosshair,
  Dice5,
  ImageOff,
  Scissors,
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
}: QuestionStageProps) {
  const timerSeverity = getTimerSeverity(elapsedSeconds);
  const contextBlocks = parseEnemContextBlocks(question.context, question.files);

  const timerStyleMap = {
    normal: {
      text: 'text-slate-900 dark:text-slate-200',
      sub: 'text-slate-500 dark:text-slate-400',
      border: 'border-slate-200 bg-white dark:border-[#232E42] dark:bg-[#111725]',
      label: 'Ritmo ideal',
    },
    warning: {
      text: 'text-amber-700 dark:text-amber-300',
      sub: 'text-amber-600 dark:text-amber-400/90',
      border: 'border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10',
      label: '+2 min · Acelere',
    },
    danger: {
      text: 'text-rose-700 dark:text-rose-300',
      sub: 'text-rose-600 dark:text-rose-400/90',
      border: 'border-rose-300 bg-rose-50 dark:border-rose-500/50 dark:bg-rose-500/12',
      label: '+3 min · Tempo crítico',
    },
  }[timerSeverity];

  const triColorClass =
    classification.nivel_tri === 'Fácil'
      ? 'text-emerald-700 dark:text-emerald-400'
      : classification.nivel_tri === 'Difícil'
      ? 'text-rose-700 dark:text-rose-400'
      : 'text-amber-700 dark:text-amber-300';

  return (
    <article aria-label={question.title} className="space-y-6">
      {/* Top Question Header: Clean unboxed metadata + Live Timer */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between dark:border-[#1E2738]">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-200">
              ENEM {question.year}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-700 dark:text-slate-300">
              {DISCIPLINE_LABELS[question.discipline]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {questionIndex + 1} de {totalQuestions}
            </span>
            {sniperMode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                  <Crosshair className="h-3 w-3" aria-hidden="true" />
                  Foco Sniper
                </span>
              </>
            )}
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            {question.title}
          </h1>

          {/* Automatic Gemini TRI & INEP Metadata — unboxed clean typography */}
          <div
            data-testid="question-metadata"
            className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs"
          >
            <span className="font-medium text-sky-700 dark:text-sky-300">
              Assunto: {classification.assunto_especifico}
            </span>
            <span className={`font-medium ${triColorClass}`}>
              TRI: {classification.nivel_tri}
            </span>
            <span className="font-mono text-slate-600 dark:text-slate-300">
              {classification.habilidade_inep}
            </span>
            {isClassifying && (
              <span className="text-slate-500 dark:text-slate-400">
                Refinando classificação com IA...
              </span>
            )}
            {!isClassifying && classificationError && (
              <span className="text-amber-700 dark:text-amber-400" title={classificationError}>
                Classificação base
              </span>
            )}
          </div>
        </div>

        {/* Per-question Timer (yellow >= 2m, red >= 3m) */}
        <div
          data-testid="question-timer"
          data-severity={timerSeverity}
          className={`flex items-center gap-3 self-start rounded-xl border px-3.5 py-2 transition-colors shrink-0 ${timerStyleMap.border}`}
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

      {/* Question Context & Stem */}
      <div className="space-y-3.5 text-[15px] sm:text-[15.5px] leading-[1.72] text-slate-800 max-w-[74ch] min-w-0 break-words [overflow-wrap:anywhere] dark:text-[#D7E0EE]">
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
                      ? 'text-xs italic text-slate-500 leading-relaxed break-words [overflow-wrap:anywhere] dark:text-slate-400'
                      : 'text-slate-800 dark:text-[#D7E0EE]'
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
                    ? 'text-xs italic text-slate-500 leading-relaxed break-words [overflow-wrap:anywhere] dark:text-slate-400'
                    : seg.kind === 'command'
                    ? 'pt-1.5 font-semibold text-slate-950 dark:text-white'
                    : 'text-slate-800 dark:text-[#D7E0EE]'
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
            'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-[#1F293B] dark:bg-[#111725] dark:hover:border-[#32435F] dark:hover:bg-[#151D2F]';
          let letterClasses =
            'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#2B374E] dark:bg-[#0B0F17] dark:text-slate-200';
          let statusLabel: string | null = null;

          if (isSubmitted) {
            if (isCorrect) {
              containerClasses =
                'border-emerald-400 bg-emerald-50 dark:border-emerald-500/60 dark:bg-emerald-500/10';
              letterClasses =
                'border-emerald-500 bg-emerald-100 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200';
              statusLabel = 'Gabarito oficial';
            } else if (isSelected && !isCorrect) {
              containerClasses =
                'border-rose-400 bg-rose-50 dark:border-rose-500/60 dark:bg-rose-500/10';
              letterClasses =
                'border-rose-500 bg-rose-100 text-rose-800 dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-200';
              statusLabel = 'Sua resposta';
            } else {
              containerClasses =
                'border-slate-200/80 bg-slate-50/70 opacity-65 dark:border-[#1A2232] dark:bg-[#0E1420]/70';
            }
          } else if (isSelected) {
            containerClasses =
              'border-sky-500 bg-sky-50 dark:border-sky-400/80 dark:bg-sky-500/12';
            letterClasses =
              'border-sky-500 bg-sky-100 text-sky-900 dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-100';
          } else if (isEliminated) {
            containerClasses =
              'border-slate-200 bg-slate-100/70 opacity-55 dark:border-[#192131] dark:bg-[#0D121D]';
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
                className="flex flex-1 min-w-0 items-start gap-2.5 sm:gap-3.5 px-3 py-3 sm:px-4 sm:py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sky-500 dark:focus-visible:outline-sky-400 rounded-l-xl disabled:cursor-default"
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-colors ${letterClasses}`}
                >
                  {alt.letter}
                </span>

                <div className="flex-1 min-w-0 break-words [overflow-wrap:anywhere]">
                  {alt.text && (
                    <span
                      className={`block text-[14.5px] sm:text-[15px] leading-relaxed ${
                        isEliminated && !isSubmitted
                          ? 'line-through decoration-slate-400 text-slate-400 dark:decoration-slate-500'
                          : 'text-slate-800 dark:text-[#E3EAF5]'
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
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:focus-visible:outline-sky-400 ${
                      isEliminated
                        ? 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-300'
                        : 'border-transparent text-slate-400 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800 dark:hover:border-[#2B374E] dark:hover:bg-[#182235] dark:hover:text-slate-100'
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
      <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E2738]">
        <div className="flex flex-wrap items-center gap-2.5">
          {!isSubmitted ? (
            <button
              type="button"
              onClick={onToggleChute}
              aria-pressed={isChute}
              className={`inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:focus-visible:outline-sky-400 ${
                isChute
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900 dark:border-[#253147] dark:bg-[#111725] dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white'
              }`}
            >
              <Dice5 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isChute ? 'Marcado como Chute' : 'Marcar como Chute'}</span>
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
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
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:border-[#253147] dark:bg-[#111725] dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white dark:focus-visible:outline-sky-400"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Anterior</span>
          </button>

          {!isSubmitted ? (
            <button
              type="button"
              onClick={onSubmitAnswer}
              disabled={!selectedLetter}
              className="inline-flex min-h-[42px] flex-1 sm:flex-none items-center justify-center rounded-lg bg-sky-600 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-500 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 dark:disabled:bg-[#1C2638] dark:disabled:text-slate-500 dark:focus-visible:outline-sky-300"
            >
              Responder
            </button>
          ) : (
            <button
              type="button"
              onClick={onNextQuestion}
              className="inline-flex min-h-[42px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 dark:focus-visible:outline-sky-300"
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
        className="hidden lg:flex items-center justify-between gap-4 border-t border-slate-200 pt-3 text-[11px] text-slate-500 dark:border-[#161F2F]"
      >
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:border-[#232E42] dark:bg-[#111725] dark:text-slate-300">
              A–E
            </kbd>
            <span>Selecionar alternativa</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:border-[#232E42] dark:bg-[#111725] dark:text-slate-300">
              Enter
            </kbd>
            <span>Confirmar resposta</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:border-[#232E42] dark:bg-[#111725] dark:text-slate-300">
              ←
            </kbd>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:border-[#232E42] dark:bg-[#111725] dark:text-slate-300">
              →
            </kbd>
            <span>Anterior / Próxima</span>
          </span>
        </div>
        <span className="text-slate-400 dark:text-slate-600">Atalhos ativos no teclado</span>
      </footer>
    </article>
  );
}
