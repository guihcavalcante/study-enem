import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PenLine,
  Sparkles,
  Target,
} from 'lucide-react';
import { INEP_COMPETENCY_META } from '../data/essayResources';
import { getCompetencyLevelLabel, getScoreBandLabel } from '../utils/essayEngine';
import type { GradedEssayEntry, InepCompetencyScore } from '../types/enem';

interface EssayReportCardProps {
  entry: GradedEssayEntry;
  onBackToList?: () => void;
  onRewriteTheme: (entry: GradedEssayEntry) => void;
  onNewEssay: () => void;
}

function getScoreTone(score: InepCompetencyScore): {
  bar: string;
  text: string;
} {
  if (score >= 160) {
    return {
      bar: 'bg-emerald-600 dark:bg-emerald-500',
      text: 'text-emerald-700 dark:text-emerald-300',
    };
  }
  if (score >= 120) {
    return {
      bar: 'bg-indigo-600 dark:bg-indigo-500',
      text: 'text-indigo-700 dark:text-indigo-300',
    };
  }
  if (score >= 80) {
    return {
      bar: 'bg-amber-500 dark:bg-amber-400',
      text: 'text-amber-700 dark:text-amber-300',
    };
  }
  return {
    bar: 'bg-rose-600 dark:bg-rose-500',
    text: 'text-rose-700 dark:text-rose-300',
  };
}

export function EssayReportCard({
  entry,
  onBackToList,
  onRewriteTheme,
  onNewEssay,
}: EssayReportCardProps) {
  const [showOriginalEssay, setShowOriginalEssay] = useState(false);
  const { correction } = entry;
  const totalPct = Math.max(0, Math.min(100, Math.round((correction.totalScore / 1000) * 100)));
  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(entry.gradedAt));

  return (
    <div className="space-y-6" data-testid="essay-report-card">
      {/* Top Bar Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onBackToList ? (
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar para Minhas Redações</span>
          </button>
        ) : (
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Boletim Oficial INEP
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRewriteTheme(entry)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#1E222B] dark:bg-[#14171F] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>Reescrever este tema</span>
          </button>
          <button
            type="button"
            onClick={onNewEssay}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            <span>Nova redação</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Hero Score Summary */}
      <section className="rounded-2xl border border-[#E7E5DF] bg-white p-6 dark:border-[#1E222B] dark:bg-[#14171F]">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-indigo-600 dark:text-indigo-400">
                {entry.axisLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formattedDate}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                ~{entry.estimatedLines} linhas · {entry.wordCount} palavras
              </span>
            </div>
            <h2 className="font-display text-xl font-semibold leading-snug text-slate-900 dark:text-slate-100">
              {entry.theme}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {correction.generalSummary}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-6 py-4 md:min-w-[210px] md:items-end dark:border-[#1E222B] dark:bg-[#0D0F13]">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Nota Total INEP
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                className="font-display text-5xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50"
                data-testid="essay-total-score"
              >
                {correction.totalScore}
              </span>
              <span className="font-mono text-sm text-slate-400 tabular-nums">/ 1000</span>
            </div>
            <span className="mt-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {getScoreBandLabel(correction.totalScore)}
            </span>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all dark:bg-indigo-500"
                style={{ width: `${totalPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5 Competencies Breakdown */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Avaliação nas 5 Competências do INEP
          </h3>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            0 a 200 pontos por competência
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {correction.competencies.map((comp) => {
            const meta = INEP_COMPETENCY_META[comp.id];
            const tone = getScoreTone(comp.score);
            const pct = Math.round((comp.score / 200) * 100);
            return (
              <article
                key={comp.id}
                data-testid={`competency-card-${comp.id}`}
                className={`flex flex-col justify-between rounded-2xl border border-[#E7E5DF] bg-white p-5 dark:border-[#1E222B] dark:bg-[#14171F] ${
                  comp.id === 'C5' ? 'lg:col-span-2' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {comp.id}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {meta.shortLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {meta.title}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-slate-100">
                        {comp.score}
                        <span className="text-xs font-normal text-slate-400">/200</span>
                      </div>
                      <div className={`text-[11px] font-medium ${tone.text}`}>
                        {getCompetencyLevelLabel(comp.score)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${tone.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-4 space-y-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>O que você acertou</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {comp.acertos}
                      </p>
                    </div>

                    <div className="border-t border-[#E7E5DF] pt-3 dark:border-[#1E222B]">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        <Target className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {comp.score === 200
                            ? 'Como manter os 200 pontos'
                            : 'Para chegar aos 200 pontos'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {comp.comoChegar200}
                      </p>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Surgical Rewrite Suggestions */}
      {correction.rewrites.length > 0 && (
        <section
          className="space-y-3"
          data-testid="essay-surgical-rewrites"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Sugestão de Reescrita Cirúrgica
            </h3>
          </div>

          <div className="space-y-3">
            {correction.rewrites.map((item, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-[#E7E5DF] bg-white dark:border-[#1E222B] dark:bg-[#14171F]"
              >
                <div className="grid grid-cols-1 divide-y divide-[#E7E5DF] md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-[#1E222B]">
                  <div className="p-5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Trecho da sua redação
                    </span>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      “{item.trechoOriginal}”
                    </p>
                  </div>
                  <div className="bg-indigo-50/40 p-5 dark:bg-indigo-500/5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      Versão elevada · Nível 960–1000
                    </span>
                    <p className="mt-2 text-sm leading-relaxed font-medium text-slate-900 dark:text-slate-100">
                      “{item.versaoElevada}”
                    </p>
                  </div>
                </div>
                <div className="border-t border-[#E7E5DF] bg-[#F8F7F4] px-5 py-3 text-xs text-slate-600 dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-slate-400">
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    Por que ganha pontos:{' '}
                  </strong>
                  {item.motivo}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Collapsible Original Text */}
      <section className="rounded-2xl border border-[#E7E5DF] bg-white dark:border-[#1E222B] dark:bg-[#14171F]">
        <button
          type="button"
          onClick={() => setShowOriginalEssay((prev) => !prev)}
          className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-50/70 dark:text-slate-200 dark:hover:bg-slate-800/30"
        >
          <span>Texto enviado para correção</span>
          {showOriginalEssay ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showOriginalEssay && (
          <div className="border-t border-[#E7E5DF] px-5 py-5 dark:border-[#1E222B]">
            {entry.essayTitle && (
              <h4 className="mb-3 text-center font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {entry.essayTitle}
              </h4>
            )}
            <div className="space-y-3 whitespace-pre-line text-sm leading-7 text-slate-700 dark:text-slate-300">
              {entry.essayText}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
