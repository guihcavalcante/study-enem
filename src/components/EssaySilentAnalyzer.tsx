import { AlertTriangle, CheckCircle2, CircleDashed, Sparkles } from 'lucide-react';
import type { EssaySilentAnalysis } from '../types/enem';

interface EssaySilentAnalyzerProps {
  analysis: EssaySilentAnalysis;
  hasText: boolean;
  compact?: boolean;
  hideConnectorCheck?: boolean;
}

/**
 * Analisador Silencioso em Tempo Real (JavaScript Puro — Zero IA).
 * Exibe indicadores discretos de coesão (Competência 4):
 * 1) Alerta de palavras (> 4 letras) repetidas 3+ vezes.
 * 2) Check automático de conectivos interparágrafos em D1, D2 e Conclusão.
 */
export function EssaySilentAnalyzer({
  analysis,
  hasText,
  compact = false,
  hideConnectorCheck = false,
}: EssaySilentAnalyzerProps) {
  const { repeatedWords, connectorChecks } = analysis;
  const missingConnectors = connectorChecks.filter((c) => c.status === 'missing');

  return (
    <section
      className={`rounded-xl border border-[#E7E5DF] bg-[#F8F7F4]/80 dark:border-[#1E222B] dark:bg-[#0D0F13]/80 ${
        compact ? 'p-3.5' : 'p-4'
      }`}
      aria-label="Analisador silencioso em tempo real"
      data-testid="essay-silent-analyzer"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <Sparkles className="h-3 w-3 text-indigo-500" />
          <span>Analisador Silencioso · C4</span>
        </span>
        <span className="text-[11px] text-slate-400">Tempo real · local</span>
      </div>

      {/* Inter-paragraph Connective Check */}
      {!hideConnectorCheck && (
        <div className="mt-2.5 space-y-2">
          <div className="grid grid-cols-3 gap-1.5" data-testid="silent-connector-checks">
            {connectorChecks.map((item) => {
              const isOk = item.status === 'ok';
              const isMissing = item.status === 'missing';
              return (
                <div
                  key={item.block}
                  data-testid={`connector-check-${item.block}`}
                  data-status={item.status}
                  title={
                    isOk
                      ? `Conectivo detectado: ${item.matchedConnector}`
                      : isMissing
                      ? item.suggestion
                      : `Escreva ${item.label} para validar o conectivo inicial.`
                  }
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] ${
                    isOk
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                      : isMissing
                      ? 'border-amber-200 bg-amber-50/70 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
                      : 'border-[#E7E5DF] bg-white/70 text-slate-400 dark:border-[#1E222B] dark:bg-[#14171F]/60 dark:text-slate-500'
                  }`}
                >
                  {isOk ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : isMissing ? (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <CircleDashed className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate font-medium">{item.label}</span>
                </div>
              );
            })}
          </div>

          {missingConnectors.length > 0 && (
            <p
              className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-300"
              data-testid="silent-connector-hint"
            >
              {missingConnectors[0].suggestion}
            </p>
          )}
        </div>
      )}

      {/* Word Repetition Alert */}
      <div
        className={`${hideConnectorCheck ? 'mt-2.5' : 'mt-2.5 border-t border-[#E7E5DF] pt-2.5 dark:border-[#1E222B]'}`}
        data-testid="silent-repetition-panel"
      >
        {repeatedWords.length > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Repetição detectada (atenção à C4 — varie com sinônimos ou pronomes):
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {repeatedWords.map((item) => (
                <span
                  key={item.normalized}
                  data-testid={`repeated-word-${item.normalized}`}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50/80 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
                >
                  <span>{item.word}</span>
                  <span className="opacity-75">{item.count}×</span>
                </span>
              ))}
            </div>
          </div>
        ) : hasText ? (
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>Boa variedade lexical — nenhuma palavra significativa repetida 3+ vezes.</span>
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Detecta automaticamente palavras repetidas (3+ vezes) e conectivos de abertura enquanto você escreve.
          </p>
        )}
      </div>
    </section>
  );
}
