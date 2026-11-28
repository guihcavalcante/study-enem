import { BookMarked, Cloud, Loader2, LogOut, SlidersHorizontal } from 'lucide-react';
import type { User } from 'firebase/auth';

export type ActiveView = 'practice' | 'notebook';

interface TopBarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  savedErrorsCount: number;
  onOpenMobileSidebar: () => void;
  user: User | null;
  isSyncingCloud: boolean;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
}

export function TopBar({
  activeView,
  onChangeView,
  savedErrorsCount,
  onOpenMobileSidebar,
  user,
  isSyncingCloud,
  onOpenAuthModal,
  onSignOut,
}: TopBarProps) {
  const firstName =
    user?.displayName?.trim().split(/\s+/)[0] ||
    user?.email?.split('@')[0] ||
    'Conta';

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#1E2738] bg-[#0B0F17]/95 backdrop-blur-sm">
      <div className="flex h-full items-center justify-between gap-1.5 px-2.5 sm:gap-6 sm:px-4 lg:gap-8 lg:px-6">
        {/* Zone 1: Single-element brand wordmark */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Abrir filtros e desempenho"
            className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#232E42] bg-[#121826] text-slate-300 transition-colors hover:border-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onChangeView('practice')}
            className="font-display text-[13px] sm:text-base font-bold tracking-tight text-[#F1F5FB] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 rounded"
          >
            ENEM Master AI
          </button>
        </div>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-2.5 sm:gap-6 text-[11px] sm:text-sm font-medium shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeView('practice')}
            aria-current={activeView === 'practice' ? 'page' : undefined}
            className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 rounded ${
              activeView === 'practice'
                ? 'text-white after:absolute after:inset-x-0 after:-bottom-[18px] sm:after:-bottom-[17px] after:h-0.5 after:bg-sky-400'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Resolução
          </button>

          <button
            type="button"
            onClick={() => onChangeView('notebook')}
            aria-current={activeView === 'notebook' ? 'page' : undefined}
            className={`relative inline-flex items-center gap-1 sm:gap-1.5 py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 rounded ${
              activeView === 'notebook'
                ? 'text-white after:absolute after:inset-x-0 after:-bottom-[18px] sm:after:-bottom-[17px] after:h-0.5 after:bg-sky-400'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <BookMarked className="h-3.5 w-3.5 hidden sm:inline" aria-hidden="true" />
            <span className="sm:hidden">Caderno</span>
            <span className="hidden sm:inline">Caderno de Erros</span>
            <span className="font-mono text-[11px] sm:text-xs tabular-nums text-sky-400">
              ({savedErrorsCount})
            </span>
          </button>
        </nav>

        {/* Zone 3: Discreet Cloud Auth / Sync Control */}
        <div className="flex items-center shrink-0">
          {user ? (
            <div className="flex items-center gap-2">
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-300 max-w-[160px] truncate"
                title={user.email ?? firstName}
              >
                {isSyncingCloud ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400 shrink-0" aria-hidden="true" />
                ) : (
                  <Cloud className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{isSyncingCloud ? 'Sincronizando...' : firstName}</span>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sair da conta na nuvem"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253147] bg-[#121927] px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              aria-label="Entrar / Salvar Progresso na Nuvem"
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#253147] bg-[#121927] px-2 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/60 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <Cloud className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Entrar</span>
              <span className="hidden sm:inline lg:hidden">Entrar na Nuvem</span>
              <span className="hidden lg:inline">Entrar / Salvar Progresso na Nuvem</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
