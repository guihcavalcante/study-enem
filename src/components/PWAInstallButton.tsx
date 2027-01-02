import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { resolveInstallActionMode } from '../utils/pwaEngine';

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'sidebar';
  onAfterClick?: () => void;
}

export function PWAInstallButton({
  variant = 'topbar',
  onAfterClick,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, platform, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  const actionMode = resolveInstallActionMode({
    isInstalled,
    hasDeferredPrompt: isInstallable,
    platform,
    allowManualFallback: variant === 'sidebar',
  });

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowGuideModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuideModal]);

  if (actionMode === 'hidden') {
    return null;
  }

  const handleTrigger = async () => {
    if (actionMode === 'native-prompt') {
      await install();
      onAfterClick?.();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      {variant === 'topbar' ? (
        <button
          type="button"
          onClick={() => void handleTrigger()}
          data-testid="pwa-install-topbar-btn"
          aria-label="Instalar aplicativo na tela inicial"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Instalar App</span>
          <span className="sm:hidden">Instalar</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleTrigger()}
          data-testid="pwa-install-sidebar-btn"
          aria-label="Instalar aplicativo na tela inicial"
          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-[#78716C] transition-colors hover:bg-[#F1EFEA] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:bg-[#171B23] dark:hover:text-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Smartphone className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span className="truncate font-medium text-[#18181B] dark:text-[#E5E8EF]">
              Instalar App
            </span>
          </span>
          <span className="text-[11px] text-indigo-600 dark:text-indigo-400 shrink-0">
            {actionMode === 'native-prompt' ? '1 clique' : 'Tela cheia'}
          </span>
        </button>
      )}

      {showGuideModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            data-testid="pwa-install-guide-modal"
          >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px] dark:bg-black/70"
            onClick={() => setShowGuideModal(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#E7E5DF] bg-[#F8F7F4] p-6 shadow-2xl space-y-5 dark:border-[#1E222B] dark:bg-[#13161C]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="Ícone do ENEM Master AI"
                  className="h-11 w-11 rounded-xl border border-[#E7E5DF] shadow-xs shrink-0 dark:border-[#242936]"
                />
                <div className="min-w-0">
                  <h2
                    id="pwa-install-guide-title"
                    className="font-display text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7]"
                  >
                    {isIOS ? 'Instalar no iPhone ou iPad' : 'Instalar na Tela Inicial'}
                  </h2>
                  <p className="text-xs text-[#78716C] dark:text-[#8E96A8]">
                    Abre em tela cheia como um app nativo, sem barra do navegador.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Fechar instruções de instalação"
                data-testid="close-pwa-guide-btn"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#78716C] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:bg-[#1D222C] dark:hover:text-[#F4F5F7]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 rounded-xl border border-[#E7E5DF] bg-white p-4 text-sm text-[#27272A] dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-[#D4DBE8]">
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    1
                  </span>
                  <span className="leading-relaxed">
                    No Safari, toque no botão{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      Compartilhar <Share className="inline h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    </strong>{' '}
                    na barra inferior.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Role as opções e toque em{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      Adicionar à Tela de Início <PlusSquare className="inline h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    3
                  </span>
                  <span className="leading-relaxed">
                    Toque em <strong className="font-semibold text-[#18181B] dark:text-[#F4F5F7]">Adicionar</strong> no canto superior direito para fixar o app.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 rounded-xl border border-[#E7E5DF] bg-white p-4 text-sm text-[#27272A] dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-[#D4DBE8]">
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Abra o menu do navegador{' '}
                    <strong className="inline-flex items-center gap-0.5 font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      (<MoreVertical className="inline h-3.5 w-3.5" aria-hidden="true" />)
                    </strong>{' '}
                    no canto superior direito (ou use o ícone de instalação na barra de endereços).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Toque em{' '}
                    <strong className="font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      Instalar aplicativo
                    </strong>{' '}
                    ou{' '}
                    <strong className="font-semibold text-[#18181B] dark:text-[#F4F5F7]">
                      Adicionar à tela inicial
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    3
                  </span>
                  <span className="leading-relaxed">
                    Confirme em <strong className="font-semibold text-[#18181B] dark:text-[#F4F5F7]">Instalar</strong> para abrir em tela cheia e estudar até mesmo offline.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => {
                setShowGuideModal(false);
                onAfterClick?.();
              }}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              Entendi
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
