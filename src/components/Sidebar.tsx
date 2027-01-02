import {
  Compass,
  Flame,
  KeyRound,
  Map,
  PenLine,
  Target,
  X,
} from 'lucide-react';
import type { ActiveView } from '../types/enem';
import { BrandLockup } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  savedErrorsCount: number;
  syllabusPercent: number;
  currentWeekNumber: number;
  dueReviewsCount?: number;
  bestEssayScore?: number;
  streak: number;
  totalAnswered: number;
  accuracyPercent: number;
  isAiActive: boolean;
  onOpenAiModal: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeView,
  onChangeView,
  savedErrorsCount,
  syllabusPercent,
  currentWeekNumber,
  dueReviewsCount = 0,
  bestEssayScore = 0,
  streak,
  totalAnswered,
  accuracyPercent,
  isAiActive,
  onOpenAiModal,
  isOpenMobile,
  onCloseMobile,
}: SidebarProps) {
  const isRoutineActive = activeView === 'schedule' || activeView === 'learn';
  const isPracticeActive =
    activeView === 'exam' ||
    activeView === 'notebook' ||
    activeView === 'topic' ||
    activeView === 'notes';

  const navItems: Array<{
    id: ActiveView;
    label: string;
    icon: typeof Compass;
    isActive: boolean;
    metric?: string;
    metricTone?: 'default' | 'emerald' | 'indigo';
    testId: string;
  }> = [
    {
      id: 'schedule',
      label: 'Minha Rotina',
      icon: Compass,
      isActive: isRoutineActive,
      metric: dueReviewsCount > 0 ? `${dueReviewsCount} rev` : `Sem ${currentWeekNumber}`,
      metricTone: dueReviewsCount > 0 ? 'indigo' : 'default',
      testId: 'sidebar-nav-schedule',
    },
    {
      id: 'syllabus',
      label: 'Edital Completo',
      icon: Map,
      isActive: activeView === 'syllabus',
      metric: `${syllabusPercent}%`,
      metricTone: syllabusPercent > 0 ? 'emerald' : 'default',
      testId: 'sidebar-nav-syllabus',
    },
    {
      id: 'essay',
      label: 'Redação Nota 1000',
      icon: PenLine,
      isActive: activeView === 'essay',
      metric: bestEssayScore > 0 ? String(bestEssayScore) : undefined,
      metricTone: bestEssayScore > 0 ? 'indigo' : 'default',
      testId: 'sidebar-nav-essay',
    },
    {
      id: 'exam',
      label: 'Simulados & Erros',
      icon: Target,
      isActive: isPracticeActive,
      metric: savedErrorsCount > 0 ? String(savedErrorsCount) : undefined,
      metricTone: 'default',
      testId: 'sidebar-nav-practice',
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand Header flush with TopBar h-14 */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
        <button
          type="button"
          onClick={() => {
            onChangeView('schedule');
            onCloseMobile();
          }}
          data-testid="sidebar-brand-logo"
          aria-label="ENEM Master AI — Ir para Minha Rotina"
          className="inline-flex items-center rounded-lg px-1 py-1 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <BrandLockup size="sm" />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu lateral"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#78716C] transition-colors hover:bg-[#F1EFEA] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:bg-[#1D212B] dark:hover:text-[#F4F5F7] lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* 3 Calm Primary Destinations */}
      <nav
        aria-label="Navegação principal"
        data-testid="primary-sidebar-nav"
        className="flex-1 px-3 py-3 space-y-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.testId}
              type="button"
              data-testid={item.testId}
              onClick={() => {
                onChangeView(item.id);
                onCloseMobile();
              }}
              aria-current={item.isActive ? 'page' : undefined}
              className={`group flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-left text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                item.isActive
                  ? 'bg-[#EFECE6] font-semibold text-[#18181B] dark:bg-[#1C2029] dark:text-[#F4F5F7]'
                  : 'font-medium text-[#57534E] hover:bg-[#F4F2ED] hover:text-[#18181B] dark:text-[#98A1B3] dark:hover:bg-[#171B23] dark:hover:text-[#F4F5F7]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                    item.isActive
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-[#8C867C] group-hover:text-[#57534E] dark:text-[#6E7789] dark:group-hover:text-[#A0A8B8]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>

              {item.metric && (
                <span
                  className={`font-mono text-xs tabular-nums shrink-0 ${
                    item.metricTone === 'emerald'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : item.metricTone === 'indigo'
                      ? 'font-medium text-indigo-600 dark:text-indigo-400'
                      : 'text-[#8C867C] dark:text-[#6E7789]'
                  }`}
                >
                  {item.metric}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet Footer: Unboxed Rhythm Summary + AI Key Trigger */}
      <div className="border-t border-[#E7E5DF] px-4 py-4 space-y-3 dark:border-[#1E222B]">
        <div
          data-testid="sidebar-compact-stats"
          className="flex items-center justify-between gap-2 px-1 text-xs text-[#78716C] dark:text-[#8E96A8]"
        >
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Flame
              className={`h-3.5 w-3.5 shrink-0 ${
                streak > 0
                  ? 'text-amber-500 dark:text-amber-400'
                  : 'text-[#A8A29E] dark:text-[#5A6273]'
              }`}
              aria-hidden="true"
            />
            <span
              data-testid="streak-count"
              className="font-mono font-medium text-[#18181B] dark:text-[#F4F5F7]"
            >
              {streak}
            </span>
            <span>ofensiva</span>
          </span>

          <span className="font-mono tabular-nums" data-testid="accuracy-percent">
            {totalAnswered > 0 ? `${accuracyPercent}%` : '—'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenAiModal();
            onCloseMobile();
          }}
          data-testid="ai-status-badge"
          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-[#78716C] transition-colors hover:bg-[#F1EFEA] hover:text-[#18181B] dark:text-[#8E96A8] dark:hover:bg-[#171B23] dark:hover:text-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Chave de IA</span>
          </span>
          <span className="text-[11px] text-[#8C867C] dark:text-[#6E7789] shrink-0">
            {isAiActive ? 'Ativa' : 'Configurar'}
          </span>
        </button>

        <PWAInstallButton variant="sidebar" onAfterClick={onCloseMobile} />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent calm rail */}
      <aside
        aria-label="Barra lateral de navegação"
        className="hidden lg:block w-[240px] shrink-0 border-r border-[#E7E5DF] bg-[#F4F2ED]/65 dark:border-[#1E222B] dark:bg-[#101217]"
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px] dark:bg-black/65"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Barra lateral de navegação"
            className="relative z-10 w-[264px] max-w-[82vw] border-r border-[#E7E5DF] bg-[#F8F7F4] shadow-2xl dark:border-[#1E222B] dark:bg-[#101217]"
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
