import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  KeyRound,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import { CURATED_ESSAY_PROPOSALS } from '../data/essayResources';
import {
  analyzeInterparagraphConnectors,
  analyzeWordRepetitions,
  countEssayWords,
  estimateEssayLines,
  getCompetencyLevelLabel,
  pickRandomEssayProposal,
} from '../utils/essayEngine';
import { gradeExpressParagraphWithGemini } from '../utils/enemClient';
import { EssaySilentAnalyzer } from './EssaySilentAnalyzer';
import type {
  EssayProposal,
  ExpressParagraphBlockType,
  ExpressParagraphFeedback,
} from '../types/enem';

interface EssayExpressTrainerProps {
  initialBlockType?: ExpressParagraphBlockType;
  hasGeminiKey: boolean;
  onOpenGeminiKeyModal: () => void;
  onOpenArsenal: () => void;
}

const TEN_MINUTES_SECONDS = 10 * 60;

interface ExpressBlockMeta {
  id: ExpressParagraphBlockType;
  label: string;
  targetLines: string;
  formula: string;
  placeholder: string;
  competenciesHint: string;
}

const EXPRESS_BLOCKS: ExpressBlockMeta[] = [
  {
    id: 'intro',
    label: 'Introdução',
    targetLines: 'Meta: 6–7 linhas',
    formula: 'Repertório / Contexto + Recorte do Tema no Brasil + Tese com 2 causas (D1 e D2)',
    placeholder:
      'Ex.: Na obra "Cidadania no Brasil", José Murilo de Carvalho analisa a lentidão na efetivação de direitos básicos. Análoga a essa perspectiva, a realidade brasileira atual revela entraves em [tema], sustentados pela [Causa 1] e pela [Causa 2]...',
    competenciesHint: 'Foco: C2 (Tema & Repertório) + C3 (Tese)',
  },
  {
    id: 'development',
    label: 'Desenvolvimento (D1/D2)',
    targetLines: 'Meta: 7–8 linhas',
    formula: 'Conectivo Interparágrafo + Tópico Frasal + Repertório + Argumentação de causa/consequência',
    placeholder:
      'Ex.: Em primeiro plano, cabe analisar como [Causa 1] aprofunda o impasse. Sob essa ótica, [autor/obra/dado] evidencia que... Consequentemente, consolida-se um cenário de vulnerabilidade que compromete...',
    competenciesHint: 'Foco: C2 + C3 (Argumentação) + C4 (Coesão)',
  },
  {
    id: 'c5',
    label: 'Proposta de Intervenção (C5)',
    targetLines: 'Meta: 7–8 linhas',
    formula: 'Conectivo Conclusivo + Agente + Ação + Meio/Modo + Efeito/Finalidade + Detalhamento',
    placeholder:
      'Ex.: Portanto, medidas urgentes são indispensáveis para mitigar esse entrave. Urge que o [Agente] — [detalhamento] — promova [Ação], por intermédio de [Meio/Modo], com o intuito de [Efeito/Finalidade]. Somente assim...',
    competenciesHint: 'Foco: C4 (Conectivo Conclusivo) + C5 (5 Elementos)',
  },
];

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function EssayExpressTrainer({
  initialBlockType = 'c5',
  hasGeminiKey,
  onOpenGeminiKeyModal,
  onOpenArsenal,
}: EssayExpressTrainerProps) {
  const [blockType, setBlockType] = useState<ExpressParagraphBlockType>(initialBlockType);
  const [proposal, setProposal] = useState<EssayProposal>(() => CURATED_ESSAY_PROPOSALS[0]);
  const [isMotivatingOpen, setIsMotivatingOpen] = useState(false);
  const [paragraphText, setParagraphText] = useState('');

  // 10-minute calm countdown timer
  const [secondsLeft, setSecondsLeft] = useState(TEN_MINUTES_SECONDS);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  // Grading state
  const [isGrading, setIsGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ExpressParagraphFeedback | null>(null);

  useEffect(() => {
    setBlockType(initialBlockType);
  }, [initialBlockType]);

  useEffect(() => {
    if (!isTimerRunning) return;
    if (secondsLeft <= 0) {
      setIsTimerRunning(false);
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isTimerRunning, secondsLeft]);

  const activeSpec =
    EXPRESS_BLOCKS.find((item) => item.id === blockType) ?? EXPRESS_BLOCKS[0];

  const lines = useMemo(() => estimateEssayLines(paragraphText), [paragraphText]);
  const words = useMemo(() => countEssayWords(paragraphText), [paragraphText]);

  const silentAnalysis = useMemo(() => {
    const repeatedWords = analyzeWordRepetitions(paragraphText);
    const connectorChecks =
      blockType === 'development'
        ? analyzeInterparagraphConnectors({
            intro: '',
            dev1: paragraphText,
            dev2: '',
            conclusion: '',
          }).filter((item) => item.block === 'dev1')
        : blockType === 'c5'
        ? analyzeInterparagraphConnectors({
            intro: '',
            dev1: '',
            dev2: '',
            conclusion: paragraphText,
          }).filter((item) => item.block === 'conclusion')
        : [];
    return { repeatedWords, connectorChecks };
  }, [paragraphText, blockType]);

  const handleDrawProposal = () => {
    const next = pickRandomEssayProposal(proposal.id);
    setProposal(next);
    setFeedback(null);
    setError(null);
    setIsMotivatingOpen(false);
  };

  const handleSelectBlock = (nextBlock: ExpressParagraphBlockType) => {
    setBlockType(nextBlock);
    setFeedback(null);
    setError(null);
  };

  const handleResetTimer = () => {
    setIsTimerRunning(false);
    setSecondsLeft(TEN_MINUTES_SECONDS);
  };

  const handleGradeParagraph = async () => {
    setError(null);
    if (words < 20) {
      setError(
        `Escreva pelo menos 20 palavras (~3 linhas) para a banca avaliar seu parágrafo com precisão. Atual: ${words} palavras.`
      );
      return;
    }

    setIsTimerRunning(false);
    setIsGrading(true);
    try {
      const motivatingSummary = proposal.motivatingTexts
        .map((t) => `${t.label} (${t.source}): ${t.excerpt}`)
        .join('\n');

      const result = await gradeExpressParagraphWithGemini({
        theme: proposal.title,
        blockType,
        paragraphText,
        motivatingSummary,
      });
      setFeedback(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível corrigir o parágrafo agora. Tente novamente.'
      );
    } finally {
      setIsGrading(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="essay-express-view">
      {/* Header + 10-Min Timer Bar */}
      <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5 dark:border-[#1E222B] dark:bg-[#14171F]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <Zap className="h-3.5 w-3.5" />
              <span>Treino Express · 10 Minutos</span>
            </div>
            <h2 className="mt-0.5 font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
              Pratique um único parágrafo com correção focada
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Ideal para dias corridos: treine exatamente o bloco onde você mais perde pontos, sem precisar escrever 30 linhas.
            </p>
          </div>

          {/* Calm 10:00 Timer */}
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-3.5 py-2 dark:border-[#1E222B] dark:bg-[#0D0F13]">
            <Clock
              className={`h-4 w-4 ${
                secondsLeft === 0
                  ? 'text-amber-500'
                  : isTimerRunning
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-400'
              }`}
            />
            <span
              className="font-mono text-base font-semibold text-slate-900 tabular-nums dark:text-slate-100"
              data-testid="express-timer-display"
            >
              {formatCountdown(secondsLeft)}
            </span>
            <button
              type="button"
              onClick={() => setIsTimerRunning((prev) => !prev)}
              data-testid="express-timer-toggle"
              aria-label={isTimerRunning ? 'Pausar cronômetro' : 'Iniciar cronômetro de 10 minutos'}
              className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white transition hover:bg-indigo-700 dark:bg-indigo-500"
            >
              {isTimerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleResetTimer}
              aria-label="Reiniciar cronômetro"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E7E5DF] bg-white text-slate-500 transition hover:text-slate-800 dark:border-[#1E222B] dark:bg-[#14171F] dark:text-slate-400 dark:hover:text-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Block Selector */}
        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-[#E7E5DF] pt-4 sm:grid-cols-3 dark:border-[#1E222B]">
          {EXPRESS_BLOCKS.map((item) => {
            const active = blockType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectBlock(item.id)}
                data-testid={`express-block-${item.id}`}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-500/10'
                    : 'border-[#E7E5DF] bg-[#F8F7F4]/60 hover:bg-white dark:border-[#1E222B] dark:bg-[#0D0F13]/60 dark:hover:bg-[#0D0F13]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      active
                        ? 'text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {item.label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{item.targetLines}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {item.competenciesHint}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Drawn Theme Card */}
      <section className="rounded-2xl border border-[#E7E5DF] bg-white dark:border-[#1E222B] dark:bg-[#14171F]">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-indigo-600 dark:text-indigo-400">
                Tema sorteado · {proposal.axisLabel}
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-slate-500 dark:text-slate-400">{proposal.originTag}</span>
            </div>
            <h3
              className="mt-1 font-display text-base font-semibold leading-snug text-slate-900 sm:text-lg dark:text-slate-100"
              data-testid="express-drawn-theme"
            >
              {proposal.title}
            </h3>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsMotivatingOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5DF] px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#1E222B] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span>Motivadores</span>
              {isMotivatingOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleDrawProposal}
              data-testid="express-draw-theme-btn"
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Sortear outro tema</span>
            </button>
          </div>
        </div>

        {isMotivatingOpen && (
          <div className="border-t border-[#E7E5DF] bg-[#F8F7F4]/70 px-5 py-4 dark:border-[#1E222B] dark:bg-[#0D0F13]/70">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {proposal.motivatingTexts.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-[#E7E5DF] bg-white p-3 dark:border-[#1E222B] dark:bg-[#14171F]"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                    <span>{item.label}</span>
                    <span className="truncate font-normal text-slate-400">{item.source}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.excerpt}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Error Banner */}
      {error && (
        <div
          className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          {!hasGeminiKey && (
            <button
              type="button"
              onClick={onOpenGeminiKeyModal}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800 dark:bg-rose-600"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Configurar Chave IA</span>
            </button>
          )}
        </div>
      )}

      {/* Writing Box + Silent Analyzer */}
      <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5 dark:border-[#1E222B] dark:bg-[#14171F]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Escreva apenas: {activeSpec.label}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              <strong className="font-semibold text-slate-700 dark:text-slate-200">Fórmula: </strong>
              {activeSpec.formula}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            ~{lines} linhas · {words} palavras
          </span>
        </div>

        <textarea
          rows={7}
          value={paragraphText}
          onChange={(e) => {
            if (!isTimerRunning && paragraphText.length === 0 && e.target.value.length > 0 && secondsLeft === TEN_MINUTES_SECONDS) {
              setIsTimerRunning(true);
            }
            setParagraphText(e.target.value);
          }}
          data-testid="express-paragraph-textarea"
          placeholder={activeSpec.placeholder}
          className="mt-4 w-full resize-y rounded-xl border border-[#E7E5DF] bg-[#F8F7F4]/60 p-4 text-[15px] leading-7 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-slate-100 dark:focus:bg-[#0D0F13]"
        />

        <div className="mt-3">
          <EssaySilentAnalyzer
            analysis={silentAnalysis}
            hasText={paragraphText.trim().length > 0}
            compact
            hideConnectorCheck={blockType === 'intro'}
          />
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-[#E7E5DF] pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
          <button
            type="button"
            onClick={onOpenArsenal}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Consultar conectivos e repertórios no Arsenal</span>
          </button>

          <button
            type="button"
            onClick={() => void handleGradeParagraph()}
            disabled={isGrading}
            data-testid="express-submit-btn"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            {isGrading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Corrigindo parágrafo...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Corrigir Parágrafo (0–200)</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Focused Feedback Card */}
      {feedback && (
        <section
          className="space-y-4 rounded-2xl border border-indigo-200/80 bg-white p-5 sm:p-6 dark:border-indigo-500/30 dark:bg-[#14171F]"
          data-testid="express-feedback-card"
        >
          <div className="flex flex-col gap-3 border-b border-[#E7E5DF] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Resultado do Treino Express · {activeSpec.label}
              </span>
              <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{feedback.summary}</p>
            </div>
            <div className="shrink-0 text-left sm:text-right">
              <div className="font-display text-3xl font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                {feedback.score}
                <span className="text-base font-medium text-slate-400">/200</span>
              </div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {getCompetencyLevelLabel(feedback.score)}
              </div>
            </div>
          </div>

          {/* Checklist */}
          {feedback.checklist.length > 0 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {feedback.checklist.map((item) => (
                <div
                  key={item.label}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                    item.present
                      ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100'
                      : 'border-amber-200 bg-amber-50/60 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100'
                  }`}
                >
                  {item.present ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold">{item.label}</div>
                    {item.detail && <p className="mt-0.5 opacity-85">{item.detail}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-[#E7E5DF] bg-[#F8F7F4]/70 p-4 dark:border-[#1E222B] dark:bg-[#0D0F13]">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Pontos fortes
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {feedback.pontosFortes}
              </p>
            </div>
            <div className="rounded-xl border border-[#E7E5DF] bg-[#F8F7F4]/70 p-4 dark:border-[#1E222B] dark:bg-[#0D0F13]">
              <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                Como chegar a 200 neste bloco
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {feedback.comoMelhorar}
              </p>
            </div>
          </div>

          {feedback.versaoNota200 && (
            <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                Reescrita elevada ao padrão Nota 200
              </div>
              <p className="mt-1.5 indent-5 text-sm leading-7 text-slate-800 dark:text-slate-200">
                {feedback.versaoNota200}
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
