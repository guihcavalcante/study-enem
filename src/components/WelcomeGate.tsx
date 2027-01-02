import {
  ArrowRight,
  Cloud,
  Compass,
  Map,
  Moon,
  PenLine,
  Sun,
  Target,
  UserCheck,
} from 'lucide-react';
import type { ActiveView } from '../types/enem';
import type { ThemeMode } from '../utils/theme';
import { BrandLockup, BrandMark } from './BrandMark';

interface WelcomeGateProps {
  localAttemptsCount: number;
  localErrorsCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onContinueAsGuest: (initialView?: ActiveView) => void;
  onOpenAuthModal: () => void;
}

const PLATFORM_PILLARS: Array<{
  number: string;
  view: ActiveView;
  title: string;
  description: string;
  icon: typeof Compass;
}> = [
  {
    number: '01',
    view: 'schedule',
    title: 'Minha Rotina',
    description:
      'Rotina automática até o ENEM com os assuntos da semana, teoria guiada, treino intercalado e avisos de revisão.',
    icon: Compass,
  },
  {
    number: '02',
    view: 'syllabus',
    title: 'Edital Completo',
    description:
      'Todos os temas que caem na prova com destaque de Alta Incidência (80/20) e acompanhamento do que já foi estudado.',
    icon: Map,
  },
  {
    number: '03',
    view: 'essay',
    title: 'Redação Nota 1000',
    description:
      'Oficina guiada passo a passo, folha oficial, repertórios coringas e correção nas 5 competências do INEP.',
    icon: PenLine,
  },
  {
    number: '04',
    view: 'exam',
    title: 'Simulados & Erros',
    description:
      'Questões oficiais do ENEM, simulados completos e Caderno de Erros com diagnóstico cirúrgico.',
    icon: Target,
  },
];

export function WelcomeGate({
  localAttemptsCount,
  localErrorsCount,
  theme,
  onToggleTheme,
  onContinueAsGuest,
  onOpenAuthModal,
}: WelcomeGateProps) {
  const hasSavedLocal = localAttemptsCount > 0 || localErrorsCount > 0;
  const isDark = theme === 'dark';

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#18181B] dark:bg-[#0D0F13] dark:text-[#F4F5F7] flex flex-col overflow-x-clip">
      {/* Clean Minimal Top Bar */}
      <header className="h-16 border-b border-[#E7E5DF]/80 px-6 sm:px-10 dark:border-[#1E222B]">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-4">
          <BrandLockup size="sm" />

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="welcome-theme-toggle"
              aria-label={isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#18181B] dark:text-[#A0A8B8] dark:hover:bg-[#191D26] dark:hover:text-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E7E5DF] bg-white px-3.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D6D3CB] hover:bg-[#F4F2ED] whitespace-nowrap shrink-0 dark:border-[#242936] dark:bg-[#14171F] dark:text-[#E5E8EF] dark:hover:border-[#343C4B]"
            >
              <Cloud className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
              <span>Entrar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Serene Editorial Stage */}
      <main className="flex flex-1 items-center px-6 py-12 sm:px-10 lg:py-20">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-7">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <BrandMark size="lg" glow />
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
                    Estudo diário focado para o ENEM
                  </p>
                  <p className="text-xs text-[#78716C] dark:text-[#8E96A8]">
                    Rotina · Edital 80/20 · Redação Nota 1000 · Simulados
                  </p>
                </div>
              </div>

              <h1 className="font-display text-3xl font-bold tracking-tight text-[#18181B] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12] max-w-xl dark:text-[#F4F5F7]">
                Clareza para saber o que estudar hoje e dominar a prova.
              </h1>

              <p className="max-w-lg text-[15.5px] leading-relaxed text-[#57534E] dark:text-[#A0A8B8]">
                Do edital completo às questões oficiais com diagnóstico cirúrgico — um espaço
                silencioso e contínuo feito para manter seu ritmo todos os dias.
              </p>
            </div>

            {hasSavedLocal && (
              <div className="flex items-center gap-2.5 text-xs text-[#57534E] dark:text-[#A0A8B8]">
                <UserCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>
                  Seu progresso local ({localAttemptsCount}{' '}
                  {localAttemptsCount === 1 ? 'questão' : 'questões'} e {localErrorsCount}{' '}
                  {localErrorsCount === 1 ? 'item no Caderno' : 'itens no Caderno'}) está pronto.
                </span>
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                data-testid="welcome-guest-cta"
                onClick={() => onContinueAsGuest('schedule')}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                <span>Começar a estudar</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="welcome-account-cta"
                onClick={onOpenAuthModal}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#E7E5DF] bg-white px-5 py-2.5 text-sm font-medium text-[#18181B] transition-colors hover:border-[#D6D3CB] hover:bg-[#F4F2ED] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:border-[#242936] dark:bg-[#14171F] dark:text-[#E5E8EF] dark:hover:border-[#343C4B] dark:hover:bg-[#1B1F29]"
              >
                <span>Entrar na conta</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#78716C] dark:text-[#7F889B]">
              <span>2.474 questões oficiais indexadas</span>
              <span aria-hidden="true">·</span>
              <span>Modo visitante imediato</span>
              <span aria-hidden="true">·</span>
              <span>Sincronização opcional</span>
            </div>
          </div>

          {/* Right Column: Clean Editorial Journey List */}
          <div className="lg:col-span-5">
            <section
              aria-label="Jornada de estudos"
              className="rounded-2xl border border-[#E7E5DF] bg-white p-6 dark:border-[#1E222B] dark:bg-[#13161C]"
            >
              <div className="divide-y divide-[#EFECE6] dark:divide-[#1E222B]">
                {PLATFORM_PILLARS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.view}
                      type="button"
                      onClick={() => onContinueAsGuest(item.view)}
                      className="group flex w-full items-start gap-3.5 py-4 first:pt-1 last:pb-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 rounded-lg"
                    >
                      <Icon
                        className="mt-1 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-semibold text-[#18181B] group-hover:text-indigo-700 transition-colors dark:text-[#F4F5F7] dark:group-hover:text-indigo-300">
                            <span className="font-mono text-xs text-[#8C867C] mr-2 dark:text-[#6E7789]">
                              {item.number}
                            </span>
                            {item.title}
                          </span>
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-[#A8A29E] transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600 dark:text-[#5A6273] dark:group-hover:text-indigo-400"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#57534E] dark:text-[#8E96A8]">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
