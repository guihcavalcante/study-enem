import {
  Brain,
  Cloud,
  Loader2,
  LogOut,
  SlidersHorizontal,
  Sparkles,
  Target,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ActiveView, PracticeView } from '../types/enem';

interface TopBarProps {
  activeView: ActiveView;
  lastPracticeView: PracticeView;
  onChangeView: (view: ActiveView) => void;
  savedErrorsCount: number;
  masteredCount: number;
  onOpenMobileSidebar: () => void;
  user: User | null;
  isSyncingCloud: boolean;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  isAiActive: boolean;
  onOpenAiModal: () => void;
}

export function TopBar({
  activeView,
  lastPracticeView,
  onChangeView,
  savedErrorsCount,
  masteredCount,
  onOpenMobileSidebar,
  user,
  isSyncingCloud,
  onOpenAuthModal,
  onSignOut,
  isAiActive,
  onOpenAiModal,
}: TopBarProps) {
  const firstName =
    user?.displayName?.trim().split(/\s+/)[0] ||
    user?.email?.split('@')[0] ||
    'Conta';

  const isLearnActive = activeView === 'learn';
  const isPracticeActive = !isLearnActive;

  const practiceSubItems: Array<{
    id: PracticeView;
    label: string;
    mobileLabel: string;
    count?: number;
  }> = [
    { id: 'topic', label: 'Treino por Assunto', mobileLabel: 'Assuntos' },
    { id: 'exam', label: 'Modo Simulado', mobileLabel: 'Simulado' },
    {
      id: 'notebook',
      label: 'Caderno de Erros',
      mobileLabel: 'Caderno',
      count: savedErrorsCount,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#1E2738] bg-[#0B0F17]/95 backdrop-blur-sm">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4 lg:gap-6 lg:px-6">
        {/* Zone 1: Single-element brand wordmark */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Abrir painel lateral e filtros"
            className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#232E42] bg-[#121826] text-slate-300 transition-colors hover:border-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onChangeView('topic')}
            className="font-display text-sm sm:text-base font-bold tracking-tight text-[#F1F5FB] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 rounded"
          >
            ENEM Master AI
          </button>
        </div>

        {/* Zone 2 (Desktop & Tablet >= md): 2 Primary Navigation Tabs */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium shrink-0"
        >
          <button
            type="button"
            data-testid="nav-tab-learn"
            onClick={() => onChangeView('learn')}
            aria-current={isLearnActive ? 'page' : undefined}
            className={`relative inline-flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 rounded ${
              isLearnActive
                ? 'text-white after:absolute after:inset-x-0 after:-bottom-[17px] after:h-0.5 after:bg-sky-400'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Brain
              className={`h-4 w-4 shrink-0 ${isLearnActive ? 'text-sky-400' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <span>Aprender &amp; Dominar</span>
            {masteredCount > 0 && (
              <span className="font-mono text-xs tabular-nums text-emerald-400">
                ({masteredCount})
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="nav-tab-practice"
            onClick={() => onChangeView(isPracticeActive ? activeView : lastPracticeView)}
            aria-current={isPracticeActive ? 'page' : undefined}
            className={`relative inline-flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 rounded ${
              isPracticeActive
                ? 'text-white after:absolute after:inset-x-0 after:-bottom-[17px] after:h-0.5 after:bg-sky-400'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Target
              className={`h-4 w-4 shrink-0 ${isPracticeActive ? 'text-sky-400' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <span>Praticar &amp; Simulados</span>
            {savedErrorsCount > 0 && (
              <span className="font-mono text-xs tabular-nums text-sky-400">
                ({savedErrorsCount})
              </span>
            )}
          </button>
        </nav>

        {/* Zone 3: Discreet AI Indicator + Cloud Auth / Sync Control */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAiModal}
            data-testid="ai-status-badge"
            title={
              isAiActive
                ? 'Diagnóstico Gemini ativo — clique para opções de chave API'
                : 'Configurar chave opcional da API do Gemini'
            }
            aria-label={
              isAiActive
                ? 'IA Ativa — abrir configurações opcionais da chave API'
                : 'Configurar chave da API do Gemini'
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
              isAiActive
                ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-200 hover:border-emerald-400/55 hover:text-white'
                : 'border-[#253147] bg-[#121927] text-slate-300 hover:border-sky-400/55 hover:text-white'
            }`}
          >
            {isAiActive ? (
              <>
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span>IA Ativa</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">IA</span>
                <span className="hidden sm:inline">Chave IA</span>
              </>
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-300 max-w-[140px] truncate"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253147] bg-[#121927] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#253147] bg-[#121927] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/60 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <Cloud className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Entrar</span>
              <span className="hidden sm:inline xl:hidden">Entrar na Nuvem</span>
              <span className="hidden xl:inline">Entrar / Salvar Progresso</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Primary 2-Tab Bar (< md, keeps 360px phones 100% overflow-free) */}
      <nav
        aria-label="Navegação principal mobile"
        className="grid grid-cols-2 border-t border-[#182133] bg-[#0B0F17] md:hidden"
      >
        <button
          type="button"
          onClick={() => onChangeView('learn')}
          aria-current={isLearnActive ? 'page' : undefined}
          className={`relative flex h-10 items-center justify-center gap-1.5 px-2 text-xs font-medium transition-colors whitespace-nowrap ${
            isLearnActive
              ? 'text-white after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:bg-sky-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Brain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Aprender &amp; Dominar</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView(isPracticeActive ? activeView : lastPracticeView)}
          aria-current={isPracticeActive ? 'page' : undefined}
          className={`relative flex h-10 items-center justify-center gap-1.5 px-2 text-xs font-medium transition-colors whitespace-nowrap ${
            isPracticeActive
              ? 'text-white after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:bg-sky-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Praticar &amp; Simulados</span>
        </button>
      </nav>

      {/* Compact Sub-navigation for Praticar & Simulados on < lg (where Sidebar is collapsed) */}
      {isPracticeActive && (
        <nav
          aria-label="Modos de Praticar e Simulados"
          className="grid grid-cols-3 border-t border-[#161F30] bg-[#0D131F] lg:hidden"
        >
          {practiceSubItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-9 items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-sky-500/10 text-sky-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="sm:hidden">{item.mobileLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
                {typeof item.count === 'number' && (
                  <span className="font-mono text-[11px] tabular-nums text-sky-400">
                    ({item.count})
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}

