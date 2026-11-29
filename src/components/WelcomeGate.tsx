import {
  ArrowRight,
  BookMarked,
  Brain,
  Clock,
  Cloud,
  Crosshair,
  UserCheck,
} from 'lucide-react';
import type { ActiveView } from '../types/enem';

interface WelcomeGateProps {
  localAttemptsCount: number;
  localErrorsCount: number;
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
  onContinueAsGuest,
  onOpenAuthModal,
}: WelcomeGateProps) {
  const hasSavedLocal = localAttemptsCount > 0 || localErrorsCount > 0;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#E6ECF5] flex flex-col overflow-x-clip">
      {/* Minimal Single-Row Header */}
      <header className="h-16 border-b border-[#1A2334] px-4 sm:px-8 lg:px-12">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4">
          <span className="font-display text-base font-bold tracking-tight text-[#F1F5FB] whitespace-nowrap shrink-0">
            ENEM Master AI
          </span>

          <button
            type="button"
            onClick={onOpenAuthModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#253147] bg-[#121927] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/60 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <Cloud className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>Entrar na Conta</span>
          </button>
        </div>
      </header>

      {/* Main Centered Split Stage */}
      <main className="flex flex-1 items-center px-4 py-10 sm:px-8 lg:px-12 lg:py-16">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* Left Column: Conversion Copy + Clear Access Choices */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-medium text-sky-400">
                Plataforma modular de alta performance para o ENEM
              </p>

              <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12] max-w-2xl">
                Estude com precisão TRI, questões reais e diagnóstico cirúrgico.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-300">
                Treine micro-assuntos logo após a teoria, simule o ritmo real da prova e transforme
                cada distrator em evolução concreta no seu Caderno de Erros.
              </p>
            </div>

            {hasSavedLocal && (
              <div className="flex items-center gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/8 px-4 py-3 text-xs text-sky-200 max-w-xl">
                <UserCheck className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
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
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
              >
                <span>Continuar como Visitante</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="welcome-account-cta"
                onClick={onOpenAuthModal}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#28354E] bg-[#121927] px-5 py-3 text-sm font-semibold text-slate-100 transition-colors hover:border-sky-400/60 hover:bg-[#162033] hover:text-white whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              >
                <Cloud className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                <span>Entrar com Conta / Criar Conta</span>
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-400 max-w-lg">
              No <strong className="text-slate-200">Modo Rápido (Visitante)</strong>, seu histórico,
              ofensiva e Caderno de Erros ficam salvos automaticamente no navegador — e você pode
              vincular uma conta na nuvem quando quiser pelo topo da tela.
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

          {/* Right Column: Clean Editorial 3-Module Preview (clickable direct shortcuts) */}
          <div className="lg:col-span-5">
            <section
              aria-label="Módulos da plataforma"
              className="rounded-2xl border border-[#1E2738] bg-[#101624] p-6 sm:p-7"
            >
              <h2 className="text-xs font-semibold text-slate-400">
                Quatro módulos integrados para sua rotina
              </h2>

              <div className="mt-4 divide-y divide-[#1B2436]">
                {PLATFORM_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <button
                      key={mod.view}
                      type="button"
                      onClick={() => onContinueAsGuest(mod.view)}
                      className="group flex w-full items-start gap-3.5 py-4 first:pt-2 last:pb-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 rounded-lg"
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#233047] bg-[#141D2E] text-sky-400 transition-colors group-hover:border-sky-400/50 group-hover:text-sky-300">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-semibold text-white group-hover:text-sky-200 transition-colors">
                            <span className="font-mono text-xs text-sky-400/90 mr-1.5">
                              {mod.number}
                            </span>
                            {mod.title}
                          </span>
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-400"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">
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
