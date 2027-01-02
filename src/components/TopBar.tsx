import { Cloud, Loader2, LogOut, Menu, Moon, Sun } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ActiveView } from '../types/enem';
import type { ThemeMode } from '../utils/theme';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  activeView: ActiveView;
  onOpenMobileSidebar: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  user: User | null;
  isSyncingCloud: boolean;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
}

const SECTION_PATH_MAP: Record<ActiveView, { group: string | null; title: string }> = {
  schedule: { group: null, title: 'Minha Rotina' },
  syllabus: { group: null, title: 'Edital Completo' },
  essay: { group: null, title: 'Redação Nota 1000' },
  learn: { group: 'Minha Rotina', title: 'Aprender Teoria' },
  exam: { group: 'Simulados & Erros', title: 'Simulado Oficial' },
  notebook: { group: 'Simulados & Erros', title: 'Caderno de Erros' },
  topic: { group: 'Simulados & Erros', title: 'Por Assunto' },
  notes: { group: 'Simulados & Erros', title: 'Anotações' },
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
}: TopBarProps) {
  const firstName =
    user?.displayName?.trim().split(/\s+/)[0] ||
    user?.email?.split('@')[0] ||
    'Conta';

  const section = SECTION_PATH_MAP[activeView];
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#E7E5DF]/80 bg-[#F8F7F4]/90 backdrop-blur-md dark:border-[#1E222B]/90 dark:bg-[#0D0F13]/90">
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-8 lg:px-10">
        {/* Left: Mobile trigger + Quiet Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            data-testid="mobile-menu-btn"
            aria-label="Abrir menu de navegação"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:text-[#A0A8B8] dark:hover:bg-[#191D26] dark:hover:text-[#F4F5F7] lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div
            data-testid="topbar-section-path"
            className="flex items-center gap-2 min-w-0 text-sm whitespace-nowrap"
          >
            <BrandMark size="xs" className="lg:hidden" />
            {section.group && (
              <>
                <span className="hidden sm:inline text-[#78716C] dark:text-[#7F889B]">
                  {section.group}
                </span>
                <span
                  className="hidden sm:inline text-[#D6D3CB] dark:text-[#303746]"
                  aria-hidden="true"
                >
                  /
                </span>
              </>
            )}
            <span className="font-display font-semibold tracking-tight text-[#18181B] dark:text-[#F4F5F7] truncate">
              {section.title}
            </span>
          </div>
        </div>

        {/* Right: Minimal Install Action + Theme Toggle + Cloud Account */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="topbar" />

          <button
            type="button"
            onClick={onToggleTheme}
            data-testid="theme-toggle"
            title={isDark ? 'Alternar para Tema Claro' : 'Alternar para Tema Escuro'}
            aria-label={isDark ? 'Alternar para Tema Claro' : 'Alternar para Tema Escuro'}
            aria-pressed={!isDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:text-[#A0A8B8] dark:hover:bg-[#191D26] dark:hover:text-[#F4F5F7] shrink-0"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#A0A8B8] max-w-[140px] truncate"
                title={user.email ?? firstName}
              >
                {isSyncingCloud ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400 shrink-0"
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
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-white px-3 text-xs font-medium text-[#57534E] transition-colors hover:border-[#D6D3CB] hover:text-[#18181B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:border-[#222731] dark:bg-[#14171F] dark:text-[#A0A8B8] dark:hover:border-[#343C4B] dark:hover:text-[#F4F5F7]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              aria-label="Entrar ou salvar progresso na nuvem"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-white px-3 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D6D3CB] hover:bg-[#F4F2ED] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:border-[#242936] dark:bg-[#14171F] dark:text-[#E5E8EF] dark:hover:border-[#343C4B] dark:hover:bg-[#1B1F29]"
            >
              <Cloud className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
              <span>Entrar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
