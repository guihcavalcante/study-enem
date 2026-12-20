import { useEffect, useState } from 'react';
import { BookOpen, Check, CheckSquare, Copy, Link2, Plus, X } from 'lucide-react';
import {
  C5_INTERVENTION_CHECKLIST,
  ESSAY_AXIS_LABELS,
  ESSAY_CONNECTORS,
  ESSAY_REPERTOIRES,
} from '../data/essayResources';
import type { EssayAxisId, EssayConnectorStage } from '../types/enem';

interface EssayArsenalDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  preferredAxis?: EssayAxisId;
  preferredStage?: EssayConnectorStage;
  canInsert?: boolean;
  onInsertText?: (snippet: string) => void;
}

type ArsenalTab = 'conectivos' | 'repertorios' | 'c5';

const CONNECTOR_STAGE_LABELS: Record<EssayConnectorStage, string> = {
  introducao: 'Introdução',
  desenvolvimento1: 'Desenv. 1',
  desenvolvimento2: 'Desenv. 2',
  conclusao: 'Conclusão',
};

export function EssayArsenalDrawer({
  isOpen,
  onClose,
  preferredAxis,
  preferredStage = 'introducao',
  canInsert = true,
  onInsertText,
}: EssayArsenalDrawerProps) {
  const [activeTab, setActiveTab] = useState<ArsenalTab>('conectivos');
  const [connectorStage, setConnectorStage] = useState<EssayConnectorStage>(preferredStage);
  const [axisFilter, setAxisFilter] = useState<EssayAxisId | 'all'>(preferredAxis ?? 'all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setConnectorStage(preferredStage);
    setAxisFilter(preferredAxis ?? 'all');
  }, [isOpen, preferredAxis, preferredStage]);

  if (!isOpen) return null;

  const handleCopy = (key: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1600);
  };

  const filteredRepertoires =
    axisFilter === 'all'
      ? ESSAY_REPERTOIRES
      : ESSAY_REPERTOIRES.filter((item) => item.axis === axisFilter);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Arsenal Nota 1000"
      data-testid="essay-arsenal-drawer"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#E7E5DF] bg-[#F8F7F4] shadow-2xl dark:border-[#1E222B] dark:bg-[#0D0F13]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E7E5DF] bg-white px-5 py-4 dark:border-[#1E222B] dark:bg-[#14171F]">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Arsenal Nota 1000
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Conectivos estratégicos, repertórios legitimados e checklist da Competência 5.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="close-arsenal-btn"
            aria-label="Fechar Arsenal Nota 1000"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main tabs */}
        <div className="flex items-center gap-1 border-b border-[#E7E5DF] bg-white px-5 py-2 dark:border-[#1E222B] dark:bg-[#14171F]">
          {[
            { id: 'conectivos' as const, label: 'Conectivos', icon: Link2 },
            { id: 'repertorios' as const, label: 'Repertórios', icon: BookOpen },
            { id: 'c5' as const, label: 'Checklist C5', icon: CheckSquare },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                data-testid={`arsenal-tab-${tab.id}`}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {activeTab === 'conectivos' && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-[#E7E5DF] bg-white p-1 dark:border-[#1E222B] dark:bg-[#14171F]">
                {(Object.keys(CONNECTOR_STAGE_LABELS) as EssayConnectorStage[]).map((stage) => {
                  const active = connectorStage === stage;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => setConnectorStage(stage)}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {CONNECTOR_STAGE_LABELS[stage]}
                    </button>
                  );
                })}
              </div>

              <div className="divide-y divide-[#E7E5DF] rounded-xl border border-[#E7E5DF] bg-white dark:divide-[#1E222B] dark:border-[#1E222B] dark:bg-[#14171F]">
                {ESSAY_CONNECTORS[connectorStage].map((item, idx) => {
                  const key = `${connectorStage}-${idx}`;
                  const copied = copiedKey === key;
                  return (
                    <div key={key} className="p-3.5">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        “{item.text}”
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {item.hint}
                      </p>
                      <div className="mt-2.5 flex items-center gap-2">
                        {canInsert && onInsertText && (
                          <button
                            type="button"
                            onClick={() => onInsertText(item.text)}
                            className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Inserir</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(key, item.text)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              <span className="text-emerald-700 dark:text-emerald-300">Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'repertorios' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setAxisFilter('all')}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    axisFilter === 'all'
                      ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                      : 'border-[#E7E5DF] bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1E222B] dark:bg-[#14171F] dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  Todos ({ESSAY_REPERTOIRES.length})
                </button>
                {(Object.keys(ESSAY_AXIS_LABELS) as EssayAxisId[]).map((axis) => {
                  const active = axisFilter === axis;
                  return (
                    <button
                      key={axis}
                      type="button"
                      onClick={() => setAxisFilter(axis)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                          : 'border-[#E7E5DF] bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1E222B] dark:bg-[#14171F] dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {ESSAY_AXIS_LABELS[axis]}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3">
                {filteredRepertoires.map((item) => {
                  const copied = copiedKey === item.id;
                  const insertSnippet = `Segundo ${item.authorOrWork}, ${item.summary.charAt(0).toLowerCase()}${item.summary.slice(1)}`;
                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-[#E7E5DF] bg-white p-4 dark:border-[#1E222B] dark:bg-[#14171F]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.authorOrWork}
                        </h3>
                        <span className="shrink-0 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                          {item.category}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.summary}
                      </p>
                      <p className="mt-2 rounded-lg bg-[#F8F7F4] px-3 py-2 text-xs text-slate-600 dark:bg-[#0D0F13] dark:text-slate-400">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          Como conectar:{' '}
                        </span>
                        {item.howToApply}
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        {canInsert && onInsertText && (
                          <button
                            type="button"
                            onClick={() => onInsertText(insertSnippet)}
                            className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Inserir referência</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(item.id, insertSnippet)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              <span className="text-emerald-700 dark:text-emerald-300">Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'c5' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#E7E5DF] bg-white p-4 dark:border-[#1E222B] dark:bg-[#14171F]">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Para garantir <strong className="font-semibold text-slate-900 dark:text-slate-100">200 pontos na Competência 5</strong>, sua conclusão precisa respeitar os direitos humanos e apresentar os{' '}
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">5 elementos obrigatórios</strong> de forma articulada em uma proposta completa:
                </p>
              </div>

              <div className="divide-y divide-[#E7E5DF] rounded-xl border border-[#E7E5DF] bg-white dark:divide-[#1E222B] dark:border-[#1E222B] dark:bg-[#14171F]">
                {C5_INTERVENTION_CHECKLIST.map((item, idx) => (
                  <div key={item.id} className="p-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        0{idx + 1}
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.label}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.question}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.example}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
