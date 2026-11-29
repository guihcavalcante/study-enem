import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type {
  AlternativeLetter,
  DiagnosticFeedback,
  QuestionClassification,
} from '../types/enem';
import { formatDuration } from '../utils/triEngine';

interface DiagnosticPanelProps {
  isCorrect: boolean;
  selectedLetter: AlternativeLetter;
  correctAlternative: AlternativeLetter;
  isChute: boolean;
  timeSpentSeconds: number;
  classification: QuestionClassification;
  diagnostic: DiagnosticFeedback | null;
  isLoading: boolean;
  errorMessage: string | null;
  isSavedInNotebook: boolean;
  onSaveToNotebook: () => void;
  onRetryDiagnostic: () => void;
  onOpenAiModal?: () => void;
}

export function DiagnosticPanel({
  isCorrect,
  selectedLetter,
  correctAlternative,
  isChute,
  timeSpentSeconds,
  classification,
  diagnostic,
  isLoading,
  errorMessage,
  isSavedInNotebook,
  onSaveToNotebook,
  onRetryDiagnostic,
  onOpenAiModal,
}: DiagnosticPanelProps) {
  return (
    <section
      aria-label="Painel diagnóstico cirúrgico"
      data-testid="diagnostic-panel"
      className="mt-8 rounded-xl border border-[#222D42] bg-[#101624] p-4 sm:p-6"
    >
      {/* Verdict Header */}
      <div className="flex flex-col gap-4 border-b border-[#1E2738] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          {isCorrect ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
          ) : (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <h2
              className={`text-base font-semibold ${
                isCorrect ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {isCorrect ? 'Resposta correta' : 'Resposta incorreta'}
            </h2>
            <p className="mt-1 text-xs text-slate-400 tabular-nums leading-relaxed">
              Você marcou <strong className="text-slate-200">{selectedLetter}</strong> · Gabarito{' '}
              <strong className="text-slate-200">{correctAlternative}</strong> · Tempo{' '}
              <strong className="font-mono text-slate-200">{formatDuration(timeSpentSeconds)}</strong> ·
              TRI <strong className="text-slate-200">{classification.nivel_tri}</strong>
              {isChute ? ' · Marcado como Chute' : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSaveToNotebook}
          aria-pressed={isSavedInNotebook}
          className={`inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border px-4 py-2.5 sm:py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
            isSavedInNotebook
              ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-200'
              : 'border-[#2A3750] bg-[#161F31] text-slate-100 hover:border-sky-400/60 hover:text-white'
          }`}
        >
          {isSavedInNotebook ? (
            <>
              <BookmarkCheck className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Salvo no Caderno de Erros</span>
            </>
          ) : (
            <>
              <BookmarkPlus className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span>Salvar no Caderno de Erros</span>
            </>
          )}
        </button>
      </div>

      {/* Diagnostic Content */}
      <div className="pt-5 break-words [overflow-wrap:anywhere]">
        {isLoading && (
          <div className="space-y-4" role="status" aria-live="polite">
            <p className="text-xs font-medium text-sky-300">
              Gerando diagnóstico cirúrgico com Gemini...
            </p>
            <div className="space-y-3 animate-pulse">
              <div className="h-4 w-48 rounded bg-[#1C2538]" />
              <div className="h-3 w-full rounded bg-[#182032]" />
              <div className="h-3 w-5/6 rounded bg-[#182032]" />
              <div className="pt-2 h-4 w-44 rounded bg-[#1C2538]" />
              <div className="h-3 w-4/5 rounded bg-[#182032]" />
            </div>
          </div>
        )}

        {!isLoading && errorMessage && (
          <div className="flex flex-col gap-3 rounded-lg border border-[#26324A] bg-[#131B2C] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-sm text-slate-200 min-w-0">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenAiModal && (
                <button
                  type="button"
                  onClick={onOpenAiModal}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2B3954] bg-[#172136] px-3 py-2 sm:py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50 hover:text-white whitespace-nowrap"
                >
                  <KeyRound className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>Chave IA</span>
                </button>
              )}
              <button
                type="button"
                onClick={onRetryDiagnostic}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-2 sm:py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/20 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tentar novamente</span>
              </button>
            </div>
          </div>
        )}

        {!isLoading && diagnostic && (
          <div className="divide-y divide-[#1E2738]">
            {/* 1. Análise do Erro / Distrator */}
            <div className="pb-5">
              <h3 className="text-sm font-semibold text-white">
                01. Análise do Erro e Distrator
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#D0DBEB]">
                {diagnostic.analise_erro}
              </p>
            </div>

            {/* 2. Alerta de Coerência TRI */}
            <div className="py-5">
              <h3 className="text-sm font-semibold text-amber-300">
                02. Alerta de Coerência TRI
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#D0DBEB]">
                {diagnostic.alerta_tri}
              </p>
            </div>

            {/* 3. Resolução Passo a Passo */}
            <div className="py-5">
              <h3 className="text-sm font-semibold text-sky-300">
                03. Resolução Passo a Passo
              </h3>
              <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#D0DBEB]">
                {diagnostic.resolucao_passo_a_passo.map((step, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className="mt-0.5 font-mono text-xs font-semibold text-sky-400 tabular-nums shrink-0">
                      {String(index + 1).padStart(2, '0')}.
                    </span>
                    <span className="min-w-0 flex-1">
                      {step.replace(/^\s*\d+\s*[\.\)\-:]\s*/, '')}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {/* 4. Conceito-chave */}
            <div className="pt-5">
              <h3 className="text-xs font-semibold text-slate-400">Ponto de Fixação</h3>
              <p className="mt-1.5 text-sm font-medium text-white">
                {diagnostic.conceito_chave}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
