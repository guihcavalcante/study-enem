import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  getCustomGeminiKey,
  getGeminiStatus,
  setCustomGeminiKey,
  type GeminiClientStatus,
} from '../utils/enemClient';

interface GeminiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStatusChange: (status: GeminiClientStatus) => void;
}

export function GeminiKeyModal({ isOpen, onClose, onStatusChange }: GeminiKeyModalProps) {
  const [status, setStatus] = useState<GeminiClientStatus>(() => getGeminiStatus());
  const [keyInput, setKeyInput] = useState<string>('');
  const [showKey, setShowKey] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStatus(getGeminiStatus());
    setKeyInput(getCustomGeminiKey());
    setShowKey(false);
    setFeedback(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSave = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = keyInput.trim();
    setCustomGeminiKey(trimmed);
    const updated = getGeminiStatus();
    setStatus(updated);
    onStatusChange(updated);
    setFeedback(
      trimmed
        ? 'Chave pessoal salva localmente neste navegador.'
        : updated.hasBuiltInKey
          ? 'Chave pessoal removida. Diagnóstico automático da plataforma reativado.'
          : 'Chave removida deste navegador.'
    );
  };

  const handleRestoreDefault = () => {
    setCustomGeminiKey('');
    setKeyInput('');
    const updated = getGeminiStatus();
    setStatus(updated);
    onStatusChange(updated);
    setFeedback(
      updated.hasBuiltInKey
        ? 'Chave automática da plataforma restaurada.'
        : 'Chave pessoal removida.'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs dark:bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemini-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-[#222D42] dark:bg-[#0F1522]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-[#1E2738]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="gemini-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Motor de Diagnóstico IA
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {status.active ? 'Gemini conectado e pronto para uso' : 'Chave da API opcional'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de configuração de IA"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#182133] dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Status Summary */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-[#1E2738] dark:bg-[#121A2B] dark:text-slate-300">
          {status.source === 'env' ? (
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <p>
                <strong className="text-emerald-700 dark:text-emerald-300">
                  IA sustentável ativa automaticamente.
                </strong>{' '}
                Aulas e diagnósticos já gerados são reutilizados na hora pela base compartilhada
                (zero gasto extra de IA). Para temas inéditos, usamos{' '}
                <span className="font-mono text-slate-900 dark:text-slate-200">
                  gemini-3.1-flash-lite
                </span>{' '}
                com fallback para{' '}
                <span className="font-mono text-slate-900 dark:text-slate-200">
                  gemini-3.8-flash
                </span>{' '}
                em diagnósticos e Técnica de Feynman, reservando{' '}
                <span className="font-mono text-slate-900 dark:text-slate-200">
                  gemini-4-hydrogen
                </span>{' '}
                apenas para novas trilhas completas.
              </p>
            </div>
          ) : status.source === 'custom' ? (
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
                aria-hidden="true"
              />
              <p>
                <strong className="text-sky-700 dark:text-sky-300">
                  Usando sua chave pessoal do Google AI Studio
                </strong>{' '}
                salva apenas no{' '}
                <span className="font-mono text-slate-900 dark:text-slate-200">localStorage</span>{' '}
                deste navegador.
              </p>
            </div>
          ) : (
            <div className="flex items-start gap-2.5">
              <KeyRound
                className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
                aria-hidden="true"
              />
              <p>
                Insira uma chave da API do Google AI Studio para ativar o diagnóstico cirúrgico de
                distratores e coerência TRI diretamente no navegador.
              </p>
            </div>
          )}
        </div>

        {/* Optional Visitor API Key Form */}
        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="custom-gemini-key-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Chave pessoal do Google AI Studio{' '}
              <span className="text-slate-500 font-normal">(opcional)</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="custom-gemini-key-input"
                type={showKey ? 'text' : 'password'}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                spellCheck={false}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-10 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-[#26324A] dark:bg-[#0B0F17] dark:text-white dark:placeholder:text-slate-600 dark:focus:border-sky-400 dark:focus:bg-[#0B0F17]"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              A chave fica gravada apenas neste dispositivo e pode ser removida a qualquer momento.
            </p>
          </div>

          {feedback && (
            <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {feedback}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            {status.hasCustomKey ? (
              <button
                type="button"
                onClick={handleRestoreDefault}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-[#26324A] dark:bg-[#121927] dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{status.hasBuiltInKey ? 'Usar chave automática' : 'Remover chave'}</span>
              </button>
            ) : (
              <span className="hidden sm:inline text-[11px] text-slate-500">
                Fallback automático ativo
              </span>
            )}

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <span>Salvar chave</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
