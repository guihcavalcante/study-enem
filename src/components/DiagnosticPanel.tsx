import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  PlayCircle,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type {
  AlternativeLetter,
  DiagnosticFeedback,
  QuestionClassification,
} from '../types/enem';
import { formatDuration } from '../utils/triEngine';
import { buildYoutubeStudyUrl, isSustainableCacheSource } from '../utils/sharedCacheCore';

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
      className="mt-8 rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#13161C] animate-stage-enter"
    >
      {/* Verdict Header */}
      <div className="flex flex-col gap-4 border-b border-[#E7E5DF] pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
        <div className="flex items-start gap-3 min-w-0">
          {isCorrect ? (
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 animate-check-pop"
              aria-hidden="true"
            />
          ) : (
            <XCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <h2
              className={`font-display text-base font-semibold ${
                isCorrect
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {isCorrect ? 'Resposta correta' : 'Resposta incorreta'}
            </h2>
            <p className="mt-1 text-xs text-[#78716C] tabular-nums leading-relaxed dark:text-[#8E96A8]">
              Você marcou{' '}
              <strong className="text-[#18181B] dark:text-[#F4F5F7]">{selectedLetter}</strong> ·
              Gabarito{' '}
              <strong className="text-[#18181B] dark:text-[#F4F5F7]">{correctAlternative}</strong> ·
              Tempo{' '}
              <strong className="font-mono text-[#18181B] dark:text-[#F4F5F7]">
                {formatDuration(timeSpentSeconds)}
              </strong>{' '}
              · TRI{' '}
              <strong className="text-[#18181B] dark:text-[#F4F5F7]">
                {classification.nivel_tri}
              </strong>
              {isChute ? ' · Marcado como Chute' : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSaveToNotebook}
          aria-pressed={isSavedInNotebook}
          className={`inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border px-4 py-2.5 sm:py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 ${
            isSavedInNotebook
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/45 dark:bg-emerald-500/12 dark:text-emerald-200'
              : 'border-[#E7E5DF] bg-[#F8F7F4] text-[#18181B] hover:border-indigo-400 dark:border-[#222731] dark:bg-[#171B22] dark:text-[#F4F5F7] dark:hover:border-indigo-400/60'
          }`}
        >
          {isSavedInNotebook ? (
            <>
              <BookmarkCheck
                className="h-4 w-4 text-emerald-600 shrink-0 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>Salvo no Caderno de Erros</span>
            </>
          ) : (
            <>
              <BookmarkPlus
                className="h-4 w-4 text-indigo-600 shrink-0 dark:text-indigo-400"
                aria-hidden="true"
              />
              <span>Salvar no Caderno de Erros</span>
            </>
          )}
        </button>
      </div>

      {/* Diagnostic Content */}
      <div className="pt-5 break-words [overflow-wrap:anywhere]">
        {isLoading && (
          <div className="space-y-4" role="status" aria-live="polite">
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
              Gerando diagnóstico cirúrgico com Gemini...
            </p>
            <div className="space-y-3 animate-pulse">
              <div className="h-4 w-48 rounded bg-[#E7E5DF] dark:bg-[#1B2029]" />
              <div className="h-3 w-full rounded bg-[#EFECE6] dark:bg-[#181C24]" />
              <div className="h-3 w-5/6 rounded bg-[#EFECE6] dark:bg-[#181C24]" />
              <div className="pt-2 h-4 w-44 rounded bg-[#E7E5DF] dark:bg-[#1B2029]" />
              <div className="h-3 w-4/5 rounded bg-[#EFECE6] dark:bg-[#181C24]" />
            </div>
          </div>
        )}

        {!isLoading && errorMessage && (
          <div className="flex flex-col gap-3 rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#222731] dark:bg-[#101319]">
            <div className="flex items-start gap-2.5 text-sm text-[#57534E] min-w-0 dark:text-[#C9D0DE]">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenAiModal && (
                <button
                  type="button"
                  onClick={onOpenAiModal}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-white px-3 py-2 sm:py-1.5 text-xs font-medium text-[#57534E] hover:border-indigo-400 hover:text-[#18181B] whitespace-nowrap dark:border-[#222731] dark:bg-[#171B22] dark:text-[#C9D0DE] dark:hover:border-indigo-400/50 dark:hover:text-[#F4F5F7]"
                >
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>Chave IA</span>
                </button>
              )}
              <button
                type="button"
                onClick={onRetryDiagnostic}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 sm:py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 whitespace-nowrap dark:border-indigo-500/35 dark:bg-indigo-500/12 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tentar novamente</span>
              </button>
            </div>
          </div>
        )}

        {!isLoading && diagnostic && (
          <div className="divide-y divide-[#F2F0EB] dark:divide-[#1C2029]">
            {/* 1. Análise do Erro / Distrator */}
            <div className="pb-5">
              <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                01. Análise do Erro e Distrator
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#57534E] dark:text-[#C9D0DE]">
                {diagnostic.analise_erro}
              </p>
            </div>

            {/* 2. Alerta de Coerência TRI */}
            <div className="py-5">
              <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                02. Alerta de Coerência TRI
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#57534E] dark:text-[#C9D0DE]">
                {diagnostic.alerta_tri}
              </p>
            </div>

            {/* 3. Resolução Passo a Passo */}
            <div className="py-5">
              <h3 className="text-sm font-semibold text-indigo-700 dark:text-indigo-400">
                03. Resolução Passo a Passo
              </h3>
              <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#57534E] dark:text-[#C9D0DE]">
                {diagnostic.resolucao_passo_a_passo.map((step, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className="mt-0.5 font-mono text-xs font-semibold text-indigo-600 tabular-nums shrink-0 dark:text-indigo-400">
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
              <h3 className="text-xs font-semibold text-[#78716C] dark:text-[#8E96A8]">
                Ponto de Fixação
              </h3>
              <p className="mt-1.5 text-sm font-medium text-[#18181B] dark:text-[#F4F5F7]">
                {diagnostic.conceito_chave}
              </p>
            </div>
          </div>
        )}

        {/* Complemento de Vídeo-Aula no YouTube (quando o estudante erra) + Selo Sustentável */}
        {(!isCorrect || (diagnostic && isSustainableCacheSource(diagnostic.cacheSource))) && (
          <div className="mt-5 flex flex-col gap-3 border-t border-[#E7E5DF] pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
            {!isCorrect ? (
              <a
                href={buildYoutubeStudyUrl(classification.assunto_especifico)}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="youtube-diagnostic-link"
                className="inline-flex items-center justify-center sm:justify-start gap-2 rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-3.5 py-2 text-xs font-medium text-[#57534E] transition-colors hover:border-rose-300 hover:bg-rose-50/60 hover:text-[#18181B] dark:border-[#222731] dark:bg-[#171B22] dark:text-[#C9D0DE] dark:hover:border-rose-400/50 dark:hover:bg-rose-500/10 dark:hover:text-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <PlayCircle
                  className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
                <span>Buscar Vídeo-Aula no YouTube sobre este Tema</span>
                <ExternalLink
                  className="h-3.5 w-3.5 shrink-0 text-[#A8A29E] dark:text-[#6B7280]"
                  aria-hidden="true"
                />
              </a>
            ) : (
              <span />
            )}

            {diagnostic && isSustainableCacheSource(diagnostic.cacheSource) && (
              <p
                data-testid="sustainable-cache-badge"
                className="text-[11px] font-medium text-emerald-700/90 dark:text-emerald-400/85 sm:text-right"
              >
                ⚡ Carregado da base sustentável (Zero consumo extra de IA)
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
