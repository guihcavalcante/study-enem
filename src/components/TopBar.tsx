import { BookMarked, SlidersHorizontal } from 'lucide-react';

export type ActiveView = 'practice' | 'notebook';

interface TopBarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  savedErrorsCount: number;
  onOpenMobileSidebar: () => void;
  onResetSession: () => void;
}

export function TopBar({
  activeView,
  onChangeView,
  savedErrorsCount,
  onOpenMobileSidebar,
  onResetSession,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#1E2738] bg-[#0B0F17]/95 backdrop-blur-sm">
      <div className="flex h-full items-center justify-between gap-3 px-3 sm:gap-6 sm:px-4 lg:gap-8 lg:px-6">
        {/* Zone 1: Single-element brand wordmark */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Abrir filtros e desempenho"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#232E42] bg-[#121826] text-slate-300 transition-colors hover:border-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onChangeView('practice')}
            className="font-display text-sm sm:text-base font-bold tracking-tight text-[#F1F5FB] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 rounded"
          >
            ENEM Master AI
          </button>
        </div>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-3.5 sm:gap-6 text-xs sm:text-sm font-medium shrink-0"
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
            <span className="font-mono text-xs tabular-nums text-sky-400">
              ({savedErrorsCount})
            </span>
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden sm:flex items-center shrink-0">
          <button
            type="button"
            onClick={onResetSession}
            className="rounded-lg border border-[#253147] bg-[#121927] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            Reiniciar Simulado
          </button>
        </div>
      </div>
    </header>
  );
}
