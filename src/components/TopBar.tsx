import {
  Cloud,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ActiveView } from '../types/enem';
import type { ThemeMode } from '../utils/theme';

interface TopBarProps {
  activeView: ActiveView;
  onOpenMobileSidebar: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  user: User | null;
  isSyncingCloud: boolean;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  isAiActive: boolean;
  onOpenAiModal: () => void;
}

const SECTION_PATH_MAP: Record<ActiveView, { group: string; title: string }> = {
  syllabus: { group: 'Planejamento', title: 'Edital & Mapa de Incidência' },
  schedule: { group: 'Planejamento', title: 'Rotina & Cronograma' },
  learn: { group: 'Estudar', title: 'Trilhas de Domínio' },
  topic: { group: 'Praticar', title: 'Treino por Assunto' },
  exam: { group: 'Praticar', title: 'Modo Simulado' },
  notebook: { group: 'Praticar', title: 'Caderno de Erros' },
};

export function TopBar({
  activeView,
  onOpenMobileSidebar,
  theme,
  onToggleTheme,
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

  const section = SECTION_PATH_MAP[activeView];
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-[#1E2738] dark:bg-[#0B0F17]/95">
      <div className="flex h-full items-center justify-between gap-3 px-3 sm:px-5 lg:px-8">
        {/* Left: Mobile drawer trigger + Minimalist Breadcrumb / Current Section Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            data-testid="mobile-menu-btn"
            aria-label="Abrir menu de navegação"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:border-[#232E42] dark:bg-[#121826] dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div
            data-testid="topbar-section-path"
            className="flex items-center gap-2 min-w-0 text-sm whitespace-nowrap"
          >
            <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
              {section.group}
            </span>
            <span
              className="hidden sm:inline text-slate-300 dark:text-slate-600"
              aria-hidden="true"
            >
              /
            </span>
            <span className="font-display font-semibold tracking-tight text-slate-900 dark:text-[#F1F5FB] truncate">
              {section.title}
            </span>
          </div>
        </div>

        {/* Right: Theme Toggle + IA Ativa + Cloud Auth */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            data-testid="theme-toggle"
            title={isDark ? 'Alternar para Tema Claro' : 'Alternar para Tema Escuro'}
            aria-label={isDark ? 'Alternar para Tema Claro' : 'Alternar para Tema Escuro'}
            aria-pressed={!isDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:border-[#253147] dark:bg-[#121927] dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white shrink-0"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
            )}
          </button>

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
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
              isAiActive
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100/70 dark:border-emerald-500/30 dark:bg-emerald-500/8 dark:text-emerald-200 dark:hover:border-emerald-400/55 dark:hover:text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-300 hover:text-slate-900 dark:border-[#253147] dark:bg-[#121927] dark:text-slate-300 dark:hover:border-sky-400/55 dark:hover:text-white'
            }`}
          >
            {isAiActive ? (
              <>
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span>IA Ativa</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">IA</span>
                <span className="hidden sm:inline">Chave IA</span>
              </>
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 max-w-[140px] truncate"
                title={user.email ?? firstName}
              >
                {isSyncingCloud ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-sky-600 dark:text-sky-400 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Cloud
                    className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{isSyncingCloud ? 'Sincronizando...' : firstName}</span>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sair da conta na nuvem"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 sm:px-3 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:border-[#253147] dark:bg-[#121927] dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white"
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
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 sm:px-3 text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:border-[#253147] dark:bg-[#121927] dark:text-slate-200 dark:hover:border-sky-400/60 dark:hover:text-white"
            >
              <Cloud className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Entrar</span>
              <span className="hidden sm:inline lg:hidden">Entrar na Nuvem</span>
              <span className="hidden lg:inline">Entrar / Salvar Progresso</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
