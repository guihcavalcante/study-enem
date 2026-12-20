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
    <div className="mx-auto max-w-4xl space-y-6 animate-stage-enter">
      <div className="flex flex-col gap-4 border-b border-[#E7E5DF] pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-[#1E222B]">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]">
            Caderno de Erros
          </h1>
          <p className="mt-1 text-sm text-[#57534E] dark:text-[#98A1B3]">
            Questões salvas para revisão estratégica de distratores e coerência TRI.
          </p>
        </div>

        <span className="font-mono text-xs text-[#78716C] tabular-nums shrink-0 dark:text-[#8E96A8]">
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
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400 ${
                  isActive
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-500/50 dark:bg-indigo-500/15 dark:text-indigo-200'
                    : 'border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#D6D3CB] hover:text-[#18181B] dark:border-[#222731] dark:bg-[#13161C] dark:text-[#A3AAB8] dark:hover:border-[#323A4A] dark:hover:text-[#F4F5F7]'
                }`}
              >
                {DISCIPLINE_LABELS[disc]}
              </button>
            );
          })}
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-14 text-center dark:border-[#1E222B] dark:bg-[#13161C]">
          <BookMarked className="mx-auto h-8 w-8 text-[#A8A29E] dark:text-[#5B6374]" aria-hidden="true" />
          <h2 className="mt-4 font-display text-base font-semibold text-[#18181B] dark:text-[#F4F5F7]">
            Seu Caderno de Erros está vazio
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#57534E] dark:text-[#98A1B3]">
            Ao responder uma questão, clique em “Salvar no Caderno de Erros” no painel diagnóstico
            para guardar a análise do distrator e revisar depois.
          </p>
          <button
            type="button"
            onClick={onGoToPractice}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            <span>Resolver questões agora</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-10 text-center dark:border-[#1E222B] dark:bg-[#13161C]">
          <p className="text-sm text-[#57534E] dark:text-[#C9D0DE]">
            Nenhuma questão salva nesta área do conhecimento.
          </p>
          <button
            type="button"
            onClick={() => setDisciplineFilter('all')}
            className="mt-4 rounded-lg border border-[#E7E5DF] bg-[#F8F7F4] px-4 py-2 text-xs font-medium text-indigo-600 hover:border-indigo-400 dark:border-[#222731] dark:bg-[#171B22] dark:text-indigo-400"
          >
            Mostrar todas as áreas
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl border border-[#E7E5DF] bg-white p-4 sm:p-5 space-y-4 break-words [overflow-wrap:anywhere] dark:border-[#1E222B] dark:bg-[#13161C]"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#78716C] dark:text-[#8E96A8]">
                    <span className="font-mono text-[#18181B] tabular-nums dark:text-[#F4F5F7]">
                      ENEM {entry.question.year}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{DISCIPLINE_LABELS[entry.question.discipline]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-indigo-600 dark:text-indigo-400">
                      {entry.classification.assunto_especifico}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>TRI {entry.classification.nivel_tri}</span>
                  </div>

                  <h2 className="font-display text-base font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                    {entry.question.title}
                  </h2>

                  <p className="text-xs text-[#78716C] tabular-nums dark:text-[#8E96A8]">
                    Marcada:{' '}
                    <strong className="text-[#18181B] dark:text-[#F4F5F7]">
                      {entry.selectedLetter}
                    </strong>{' '}
                    · Gabarito:{' '}
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      {entry.question.correctAlternative}
                    </strong>{' '}
                    · Tempo:{' '}
                    <strong className="font-mono text-[#18181B] dark:text-[#F4F5F7]">
                      {formatDuration(entry.timeSpentSeconds)}
                    </strong>
                    {entry.isChute ? ' · Chute' : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReviewQuestion(entry)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-[#F8F7F4] px-3 py-2 text-xs font-medium text-indigo-600 transition-colors hover:border-indigo-400 hover:text-indigo-800 whitespace-nowrap dark:border-[#222731] dark:bg-[#171B22] dark:text-indigo-300 dark:hover:border-indigo-400/60 dark:hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Refazer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveEntry(entry.id)}
                    aria-label={`Remover ${entry.question.title} do Caderno de Erros`}
                    className="inline-flex items-center justify-center rounded-lg border border-[#E7E5DF] bg-[#F8F7F4] p-2 text-[#78716C] transition-colors hover:border-rose-400 hover:text-rose-600 dark:border-[#222731] dark:bg-[#171B22] dark:text-[#8E96A8] dark:hover:border-rose-500/50 dark:hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {entry.diagnostic && (
                <div className="border-t border-[#F2F0EB] pt-3.5 space-y-2 text-sm text-[#57534E] dark:border-[#1C2029] dark:text-[#C9D0DE]">
                  <p>
                    <strong className="text-[#18181B] dark:text-[#F4F5F7]">Distrator: </strong>
                    {entry.diagnostic.analise_erro}
                  </p>
                  <p>
                    <strong className="text-amber-700 dark:text-amber-400">Alerta TRI: </strong>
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
