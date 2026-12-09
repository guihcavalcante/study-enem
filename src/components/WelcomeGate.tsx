import {
  ArrowRight,
  BookMarked,
  Brain,
  Clock,
  Cloud,
  Crosshair,
  Moon,
  Sun,
  UserCheck,
} from 'lucide-react';
import type { ActiveView } from '../types/enem';
import type { ThemeMode } from '../utils/theme';

interface WelcomeGateProps {
  localAttemptsCount: number;
  localErrorsCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onContinueAsGuest: (initialView?: ActiveView) => void;
  onOpenAuthModal: () => void;
}

const PLATFORM_MODULES: Array<{
  number: string;
  view: ActiveView;
  title: string;
  description: string;
  icon: typeof Crosshair;
}> = [
  {
    number: '01.',
    view: 'learn',
    title: 'Aprender & Dominar',
    description:
      'Domine qualquer assunto em 4 etapas — intuição, pilares sem decoreba, recuperação ativa e Técnica de Feynman — antes das questões oficiais.',
    icon: Brain,
  },
  {
    number: '02.',
    view: 'topic',
    title: 'Treino por Assunto',
    description:
      'Consulte o índice oficial de provas do ENEM e resolva apenas questões reais do tema estudado com diagnóstico cirúrgico.',
    icon: Crosshair,
  },
  {
    number: '03.',
    view: 'exam',
    title: 'Modo Simulado (Prova & TRI)',
    description:
      'Resolva provas oficiais com cronômetro adaptativo, eliminação de distratores, Modo Sniper e cálculo de coerência TRI.',
    icon: Clock,
  },
  {
    number: '04.',
    view: 'notebook',
    title: 'Caderno de Erros',
    description:
      'Revise questões salvas com análise de distratores e alertas de coerência para eliminar erros recorrentes.',
    icon: BookMarked,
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
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-[#E6ECF5] flex flex-col overflow-x-clip transition-colors">
      {/* Minimal Single-Row Header */}
      <header className="h-16 border-b border-slate-200 bg-white/80 backdrop-blur-xs px-4 sm:px-8 lg:px-12 dark:border-[#1A2334] dark:bg-[#0B0F17]/90">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-[#F1F5FB] whitespace-nowrap shrink-0">
            ENEM Master AI
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="welcome-theme-toggle"
              aria-label={isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
              title={isDark ? 'Alternar para Tema Claro' : 'Alternar para Tema Escuro'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-[#253147] dark:bg-[#121927] dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-sky-400 hover:text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:border-[#253147] dark:bg-[#121927] dark:text-slate-200 dark:hover:border-sky-400/60 dark:hover:text-white"
            >
              <Cloud className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span>Entrar na Conta</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Split Stage */}
      <main className="flex flex-1 items-center px-4 py-10 sm:px-8 lg:px-12 lg:py-16">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* Left Column: Conversion Copy + Clear Access Choices */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
                Plataforma modular de alta performance para o ENEM
              </p>

              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12] max-w-2xl dark:text-white">
                Estude com precisão TRI, questões reais e diagnóstico cirúrgico.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Treine micro-assuntos logo após a teoria, simule o ritmo real da prova e transforme
                cada distrator em evolução concreta no seu Caderno de Erros.
              </p>
            </div>

            {hasSavedLocal && (
              <div className="flex items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 max-w-xl dark:border-sky-500/30 dark:bg-sky-500/8 dark:text-sky-200">
                <UserCheck className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>
                  Encontramos{' '}
                  <strong>
                    {localAttemptsCount} {localAttemptsCount === 1 ? 'questão' : 'questões'}
                  </strong>{' '}
                  e{' '}
                  <strong>
                    {localErrorsCount}{' '}
                    {localErrorsCount === 1 ? 'item no Caderno' : 'itens no Caderno'}
                  </strong>{' '}
                  salvos neste navegador.
                </span>
              </div>
            )}

            {/* Two Clear Access Options */}
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <button
                type="button"
                data-testid="welcome-guest-cta"
                onClick={() => onContinueAsGuest('topic')}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 dark:focus-visible:outline-sky-300"
              >
                <span>Continuar como Visitante</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="welcome-account-cta"
                onClick={onOpenAuthModal}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:border-sky-400 hover:bg-slate-50 hover:text-slate-950 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:border-[#28354E] dark:bg-[#121927] dark:text-slate-100 dark:hover:border-sky-400/60 dark:hover:bg-[#162033] dark:hover:text-white dark:focus-visible:outline-sky-400"
              >
                <Cloud className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>Entrar com Conta / Criar Conta</span>
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 max-w-lg dark:text-slate-400">
              No <strong className="text-slate-900 dark:text-slate-200">Modo Rápido (Visitante)</strong>,
              seu histórico, ofensiva e Caderno de Erros ficam salvos automaticamente no navegador —
              e você pode vincular uma conta na nuvem quando quiser pelo topo da tela.
            </p>

            {/* Unboxed Metadata Proof Strip */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 text-xs text-slate-500">
              <span>Provas oficiais 2016–2023</span>
              <span aria-hidden="true">·</span>
              <span>Coerência TRI em tempo real</span>
              <span aria-hidden="true">·</span>
              <span>Sincronização opcional na nuvem</span>
            </div>
          </div>

          {/* Right Column: Clean Editorial 4-Module Preview (clickable direct shortcuts) */}
          <div className="lg:col-span-5">
            <section
              aria-label="Módulos da plataforma"
              className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 dark:border-[#1E2738] dark:bg-[#101624]"
            >
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Quatro módulos integrados para sua rotina
              </h2>

              <div className="mt-4 divide-y divide-slate-200 dark:divide-[#1B2436]">
                {PLATFORM_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <button
                      key={mod.view}
                      type="button"
                      onClick={() => onContinueAsGuest(mod.view)}
                      className="group flex w-full items-start gap-3.5 py-4 first:pt-2 last:pb-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:focus-visible:outline-sky-400 rounded-lg"
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-sky-600 transition-colors group-hover:border-sky-300 group-hover:bg-sky-50 group-hover:text-sky-700 dark:border-[#233047] dark:bg-[#141D2E] dark:text-sky-400 dark:group-hover:border-sky-400/50 dark:group-hover:text-sky-300">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-semibold text-slate-900 group-hover:text-sky-700 transition-colors dark:text-white dark:group-hover:text-sky-200">
                            <span className="font-mono text-xs text-sky-600 mr-1.5 dark:text-sky-400/90">
                              {mod.number}
                            </span>
                            {mod.title}
                          </span>
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600 dark:text-slate-500 dark:group-hover:text-sky-400"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {mod.description}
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
