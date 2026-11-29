import { useState } from 'react';
import { ArrowRight, BookMarked, RotateCcw, Trash2 } from 'lucide-react';
import type { DisciplineId, SavedErrorEntry } from '../types/enem';
import { DISCIPLINE_LABELS, formatDuration } from '../utils/triEngine';

interface ErrorNotebookViewProps {
  entries: SavedErrorEntry[];
  onReviewQuestion: (entry: SavedErrorEntry) => void;
  onRemoveEntry: (id: string) => void;
  onGoToPractice: () => void;
}

const FILTER_OPTIONS: DisciplineId[] = [
  'all',
  'linguagens',
  'ciencias-humanas',
  'ciencias-natureza',
  'matematica',
];

export function ErrorNotebookView({
  entries,
  onReviewQuestion,
  onRemoveEntry,
  onGoToPractice,
}: ErrorNotebookViewProps) {
  const [disciplineFilter, setDisciplineFilter] = useState<DisciplineId>('all');

  const filtered =
    disciplineFilter === 'all'
      ? entries
      : entries.filter((entry) => entry.question.discipline === disciplineFilter);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#1E2738] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Caderno de Erros</h1>
          <p className="mt-1 text-sm text-slate-400">
            Questões salvas localmente no navegador para revisão estratégica de distratores e TRI.
          </p>
        </div>

        <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
          {entries.length} {entries.length === 1 ? 'registro salvo' : 'registros salvos'}
        </span>
      </div>

      {entries.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filtrar caderno de erros por área"
        >
          {FILTER_OPTIONS.map((disc) => {
            const isActive = disciplineFilter === disc;
            return (
              <button
                key={disc}
                type="button"
                onClick={() => setDisciplineFilter(disc)}
                aria-pressed={isActive}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                  isActive
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                    : 'border-[#202A3C] bg-[#111725] text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                {DISCIPLINE_LABELS[disc]}
              </button>
            );
          })}
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-xl border border-[#1E2738] bg-[#101624] px-6 py-14 text-center">
          <BookMarked className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
          <h2 className="mt-4 text-base font-semibold text-white">
            Seu Caderno de Erros está vazio
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            Ao responder uma questão, clique em “Salvar no Caderno de Erros” no painel diagnóstico
            para guardar a análise do distrator e revisar depois.
          </p>
          <button
            type="button"
            onClick={onGoToPractice}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap"
          >
            <span>Resolver questões agora</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#1E2738] bg-[#101624] px-6 py-10 text-center">
          <p className="text-sm text-slate-300">
            Nenhuma questão salva nesta área do conhecimento.
          </p>
          <button
            type="button"
            onClick={() => setDisciplineFilter('all')}
            className="mt-4 rounded-lg border border-[#253147] bg-[#141C2B] px-4 py-2 text-xs font-medium text-sky-300 hover:border-sky-400"
          >
            Mostrar todas as áreas
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((entry) => (
            <article
              key={entry.id}
              className="rounded-xl border border-[#202B3F] bg-[#101624] p-4 sm:p-5 space-y-4 break-words [overflow-wrap:anywhere]"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                    <span className="font-mono text-slate-200 tabular-nums">
                      ENEM {entry.question.year}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{DISCIPLINE_LABELS[entry.question.discipline]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-300">{entry.classification.assunto_especifico}</span>
                    <span aria-hidden="true">·</span>
                    <span>TRI {entry.classification.nivel_tri}</span>
                  </div>

                  <h2 className="text-base font-semibold text-white">{entry.question.title}</h2>

                  <p className="text-xs text-slate-400 tabular-nums">
                    Marcada: <strong className="text-slate-200">{entry.selectedLetter}</strong> ·
                    Gabarito:{' '}
                    <strong className="text-emerald-300">
                      {entry.question.correctAlternative}
                    </strong>{' '}
                    · Tempo:{' '}
                    <strong className="font-mono text-slate-200">
                      {formatDuration(entry.timeSpentSeconds)}
                    </strong>
                    {entry.isChute ? ' · Chute' : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReviewQuestion(entry)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#28354E] bg-[#151F31] px-3 py-2 text-xs font-medium text-sky-200 transition-colors hover:border-sky-400/60 hover:text-white whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Refazer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveEntry(entry.id)}
                    aria-label={`Remover ${entry.question.title} do Caderno de Erros`}
                    className="inline-flex items-center justify-center rounded-lg border border-[#28354E] bg-[#151F31] p-2 text-slate-400 transition-colors hover:border-rose-500/50 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {entry.diagnostic && (
                <div className="border-t border-[#1D2638] pt-3.5 space-y-2 text-sm text-[#CFD9E9]">
                  <p>
                    <strong className="text-white">Distrator: </strong>
                    {entry.diagnostic.analise_erro}
                  </p>
                  <p>
                    <strong className="text-amber-300">Alerta TRI: </strong>
                    {entry.diagnostic.alerta_tri}
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
