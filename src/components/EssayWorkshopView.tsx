import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  History,
  KeyRound,
  Layers,
  Loader2,
  PenLine,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  C5_INTERVENTION_CHECKLIST,
  CURATED_ESSAY_PROPOSALS,
} from '../data/essayResources';
import {
  MAX_ENEM_LINES,
  MIN_ENEM_LINES,
  MIN_ENEM_WORDS,
  assembleGuidedEssay,
  computeEssayHistoryStats,
  countCheckedC5Elements,
  countEssayChars,
  countEssayWords,
  createEmptyGuidedDraft,
  estimateEssayLines,
  findCuratedProposalById,
  getEssayLengthStatus,
  getScoreBandLabel,
  splitTextIntoGuidedBlocks,
} from '../utils/essayEngine';
import { gradeEssayWithGemini } from '../utils/enemClient';
import { loadEssayDraft, saveEssayDraftToStorage } from '../utils/storage';
import { EssayArsenalDrawer } from './EssayArsenalDrawer';
import { EssayReportCard } from './EssayReportCard';
import type {
  C5ElementId,
  EssayConnectorStage,
  EssayWritingMode,
  GradedEssayEntry,
  GuidedEssayDraft,
} from '../types/enem';

interface EssayWorkshopViewProps {
  gradedEssays: GradedEssayEntry[];
  onSaveGradedEssay: (entry: GradedEssayEntry) => void;
  onDeleteGradedEssay: (essayId: string) => void;
  onOpenGeminiKeyModal: () => void;
  hasGeminiKey: boolean;
}

type EssayTab = 'guided' | 'free' | 'history';
type GuidedBlockKey = 'intro' | 'dev1' | 'dev2' | 'conclusion';

interface GuidedStepSpec {
  key: GuidedBlockKey;
  number: string;
  shortTitle: string;
  title: string;
  targetLines: string;
  formula: string;
  placeholder: string;
  connectorStage: EssayConnectorStage;
}

const GUIDED_STEPS: GuidedStepSpec[] = [
  {
    key: 'intro',
    number: '01',
    shortTitle: 'Introdução',
    title: 'Introdução',
    targetLines: 'Meta: ~7 linhas',
    formula: 'Contexto (Repertório) + Tema no Brasil + Tese com Problema 1 e Problema 2',
    placeholder:
      'Ex.: A Constituição Federal de 1988 assegura a dignidade humana como pilar da cidadania. No entanto, na realidade brasileira contemporânea, [recorte do tema] revela uma lacuna preocupante, impulsionada tanto pela [Problema 1] quanto pela [Problema 2]...',
    connectorStage: 'introducao',
  },
  {
    key: 'dev1',
    number: '02',
    shortTitle: 'Desenv. 1',
    title: 'Desenvolvimento 1',
    targetLines: 'Meta: 7–8 linhas',
    formula: 'Tópico Frasal (Problema 1) + Repertório Legitimado + Argumentação + Fechamento',
    placeholder:
      'Ex.: Em primeiro plano, é imperativo destacar que [Problema 1] aprofunda o impasse. A esse respeito, [autor/obra/dado] evidencia que... Consequentemente, perpetua-se um cenário em que...',
    connectorStage: 'desenvolvimento1',
  },
  {
    key: 'dev2',
    number: '03',
    shortTitle: 'Desenv. 2',
    title: 'Desenvolvimento 2',
    targetLines: 'Meta: 7–8 linhas',
    formula: 'Conectivo Interparágrafo + Tópico Frasal (Problema 2) + Repertório + Argumentação',
    placeholder:
      'Ex.: Ademais, outro fator determinante reside em [Problema 2]. Sob essa ótica, [repertório ou exemplo concreto] demonstra como... Desse modo, evidencia-se que a manutenção dessa realidade compromete...',
    connectorStage: 'desenvolvimento2',
  },
  {
    key: 'conclusion',
    number: '04',
    shortTitle: 'Conclusão & C5',
    title: 'Conclusão & Intervenção',
    targetLines: 'Meta: 7–8 linhas',
    formula: 'Conectivo Conclusivo + Agente + Ação + Meio/Modo + Efeito + Detalhamento',
    placeholder:
      'Ex.: Portanto, medidas são necessárias para mitigar esse entrave. Logo, urge que o [Agente] — [detalhamento] — promova [Ação], por intermédio de [Meio/Modo], com o fito de [Efeito/Finalidade]. Somente assim...',
    connectorStage: 'conclusao',
  },
];

export function EssayWorkshopView({
  gradedEssays,
  onSaveGradedEssay,
  onDeleteGradedEssay,
  onOpenGeminiKeyModal,
  hasGeminiKey,
}: EssayWorkshopViewProps) {
  const initialDraft = useMemo(() => loadEssayDraft(), []);

  const [activeTab, setActiveTab] = useState<EssayTab>(
    initialDraft?.mode === 'free' ? 'free' : 'guided'
  );
  const [selectedProposalId, setSelectedProposalId] = useState<string>(
    initialDraft?.selectedProposalId ?? CURATED_ESSAY_PROPOSALS[0].id
  );
  const [customTheme, setCustomTheme] = useState<string>(initialDraft?.customTheme ?? '');
  const [essayTitle, setEssayTitle] = useState<string>(initialDraft?.essayTitle ?? '');
  const [guided, setGuided] = useState<GuidedEssayDraft>(
    initialDraft?.guided ?? createEmptyGuidedDraft()
  );
  const [freeText, setFreeText] = useState<string>(initialDraft?.freeText ?? '');
  const [activeStep, setActiveStep] = useState<GuidedBlockKey>('intro');

  // Disclosures & modals
  const [isProposalPickerOpen, setIsProposalPickerOpen] = useState(false);
  const [isMotivatingOpen, setIsMotivatingOpen] = useState(false);
  const [isArsenalOpen, setIsArsenalOpen] = useState(false);
  const [confirmClearDraft, setConfirmClearDraft] = useState(false);

  // Grading & Report state
  const [isGrading, setIsGrading] = useState(false);
  const [gradingError, setGradingError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<GradedEssayEntry | null>(null);

  const selectedProposal = useMemo(
    () => (selectedProposalId === 'custom' ? null : findCuratedProposalById(selectedProposalId) ?? CURATED_ESSAY_PROPOSALS[0]),
    [selectedProposalId]
  );

  const effectiveTheme =
    selectedProposalId === 'custom'
      ? customTheme.trim()
      : selectedProposal?.title ?? CURATED_ESSAY_PROPOSALS[0].title;

  const effectiveAxisLabel =
    selectedProposalId === 'custom'
      ? 'Tema Livre'
      : selectedProposal?.axisLabel ?? 'ENEM';

  const assembledGuidedText = useMemo(() => assembleGuidedEssay(guided), [guided]);
  const currentWritingMode: EssayWritingMode = activeTab === 'free' ? 'free' : 'guided';
  const activeEssayText = activeTab === 'free' ? freeText : assembledGuidedText;

  const estimatedLines = useMemo(() => estimateEssayLines(activeEssayText), [activeEssayText]);
  const wordCount = useMemo(() => countEssayWords(activeEssayText), [activeEssayText]);
  const charCount = useMemo(() => countEssayChars(activeEssayText), [activeEssayText]);
  const lengthStatus = useMemo(() => getEssayLengthStatus(activeEssayText), [activeEssayText]);
  const checkedC5Count = useMemo(() => countCheckedC5Elements(guided.c5Checklist), [guided.c5Checklist]);
  const historyStats = useMemo(() => computeEssayHistoryStats(gradedEssays), [gradedEssays]);

  // Persist active draft locally so students never lose their work
  useEffect(() => {
    saveEssayDraftToStorage({
      selectedProposalId,
      customTheme,
      essayTitle,
      mode: currentWritingMode,
      guided,
      freeText,
      updatedAt: Date.now(),
    });
  }, [selectedProposalId, customTheme, essayTitle, currentWritingMode, guided, freeText]);

  const handleSwitchTab = (nextTab: EssayTab) => {
    setActiveReport(null);
    setGradingError(null);

    if (nextTab === 'free' && activeTab === 'guided') {
      // Carry guided paragraphs into Free sheet if guided has content
      if (assembledGuidedText.trim().length > 0) {
        setFreeText(assembledGuidedText);
      }
    } else if (nextTab === 'guided' && activeTab === 'free') {
      // Carry free text into guided blocks if free has content and differs
      if (freeText.trim().length > 0 && freeText.trim() !== assembledGuidedText.trim()) {
        const blocks = splitTextIntoGuidedBlocks(freeText);
        setGuided((prev) => ({
          ...prev,
          ...blocks,
        }));
      }
    }
    setActiveTab(nextTab);
  };

  const handleSelectProposal = (proposalId: string) => {
    setSelectedProposalId(proposalId);
    setIsProposalPickerOpen(false);
    setGradingError(null);
  };

  const handleInsertFromArsenal = (snippet: string) => {
    const normalized = snippet.trim();
    if (!normalized) return;

    if (activeTab === 'free') {
      setFreeText((prev) => {
        const base = prev.trimEnd();
        return base ? `${base} ${normalized}` : normalized;
      });
    } else {
      setGuided((prev) => {
        const current = prev[activeStep].trimEnd();
        return {
          ...prev,
          [activeStep]: current ? `${current} ${normalized}` : normalized,
        };
      });
    }
    setIsArsenalOpen(false);
  };

  const handleToggleC5 = (id: C5ElementId) => {
    setGuided((prev) => ({
      ...prev,
      c5Checklist: {
        ...prev.c5Checklist,
        [id]: !prev.c5Checklist[id],
      },
    }));
  };

  const handleClearDraft = () => {
    setEssayTitle('');
    setGuided(createEmptyGuidedDraft());
    setFreeText('');
    setConfirmClearDraft(false);
    setGradingError(null);
  };

  const handleSubmitForGrading = async () => {
    setGradingError(null);

    if (!effectiveTheme || effectiveTheme.length < 8) {
      setGradingError('Informe o tema da redação antes de enviar para correção.');
      return;
    }

    if (wordCount < MIN_ENEM_WORDS || estimatedLines < MIN_ENEM_LINES) {
      setGradingError(
        `Sua redação precisa ter pelo menos ${MIN_ENEM_LINES} linhas (~${MIN_ENEM_WORDS} palavras) para ser avaliada na grade do INEP. Atualmente está com ~${estimatedLines} ${
          estimatedLines === 1 ? 'linha' : 'linhas'
        } (${wordCount} palavras).`
      );
      return;
    }

    setIsGrading(true);
    try {
      const motivatingSummary = selectedProposal
        ? selectedProposal.motivatingTexts.map((t) => `${t.label} (${t.source}): ${t.excerpt}`).join('\n')
        : undefined;

      const correction = await gradeEssayWithGemini({
        theme: effectiveTheme,
        essayTitle: essayTitle.trim() || undefined,
        essayText: activeEssayText,
        motivatingSummary,
      });

      const entry: GradedEssayEntry = {
        id: `essay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        proposalId: selectedProposalId,
        theme: effectiveTheme,
        essayTitle: essayTitle.trim(),
        axisLabel: effectiveAxisLabel,
        mode: currentWritingMode,
        essayText: activeEssayText,
        wordCount,
        estimatedLines,
        gradedAt: Date.now(),
        correction,
      };

      onSaveGradedEssay(entry);
      setActiveReport(entry);
    } catch (err) {
      setGradingError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir a correção agora. Tente novamente em alguns instantes.'
      );
    } finally {
      setIsGrading(false);
    }
  };

  const handleRewriteEntry = (entry: GradedEssayEntry) => {
    if (entry.proposalId === 'custom') {
      setSelectedProposalId('custom');
      setCustomTheme(entry.theme);
    } else if (findCuratedProposalById(entry.proposalId)) {
      setSelectedProposalId(entry.proposalId);
    } else {
      setSelectedProposalId('custom');
      setCustomTheme(entry.theme);
    }
    setEssayTitle(entry.essayTitle);
    const blocks = splitTextIntoGuidedBlocks(entry.essayText);
    setGuided((prev) => ({
      ...prev,
      ...blocks,
    }));
    setFreeText(entry.essayText);
    setActiveReport(null);
    setActiveTab(entry.mode === 'free' ? 'free' : 'guided');
  };

  const handleStartNewEssay = () => {
    setActiveReport(null);
    setEssayTitle('');
    setGuided(createEmptyGuidedDraft());
    setFreeText('');
    setActiveStep('intro');
    setActiveTab('guided');
  };

  const activeStepSpec = GUIDED_STEPS.find((s) => s.key === activeStep) ?? GUIDED_STEPS[0];

  const lengthToneClass =
    lengthStatus === 'too-long'
      ? 'text-rose-600 dark:text-rose-400'
      : lengthStatus === 'ideal'
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-slate-600 dark:text-slate-300';

  const lengthHintText =
    lengthStatus === 'empty'
      ? 'Comece a escrever para acompanhar a estimativa de linhas.'
      : lengthStatus === 'too-short'
      ? `Mínimo oficial: ${MIN_ENEM_LINES} linhas (ideal entre 24 e 30).`
      : lengthStatus === 'too-long'
      ? `Acima do limite de ${MAX_ENEM_LINES} linhas da folha oficial.`
      : 'Extensão dentro do padrão da folha oficial do ENEM.';

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-16" data-testid="essay-workshop-view">
      {/* Editorial Header */}
      <header className="flex flex-col gap-4 border-b border-[#E7E5DF] pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-[#1E222B]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
            Redação Nota 1000
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Escreva com estrutura guiada ou folha livre e receba correção nas 5 competências do INEP.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsArsenalOpen(true)}
          data-testid="open-arsenal-btn"
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-[#E7E5DF] bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-700 sm:self-auto dark:border-[#1E222B] dark:bg-[#14171F] dark:text-slate-100 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
        >
          <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>Arsenal Nota 1000</span>
        </button>
      </header>

      {/* Top Segmented Mode Switcher */}
      <div
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E7E5DF] bg-white p-1 dark:border-[#1E222B] dark:bg-[#14171F]"
        role="tablist"
        aria-label="Modos de redação"
      >
        {[
          { id: 'guided' as const, label: 'Oficina Guiada', icon: Layers },
          { id: 'free' as const, label: 'Folha Oficial Livre', icon: FileText },
          {
            id: 'history' as const,
            label:
              gradedEssays.length > 0
                ? `Minhas Redações (${gradedEssays.length})`
                : 'Minhas Redações',
            icon: History,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = !activeReport && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`essay-mode-${tab.id}`}
              onClick={() => handleSwitchTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
                active
                  ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Report View */}
      {activeReport ? (
        <EssayReportCard
          entry={activeReport}
          onBackToList={() => {
            setActiveReport(null);
            setActiveTab('history');
          }}
          onRewriteTheme={handleRewriteEntry}
          onNewEssay={handleStartNewEssay}
        />
      ) : activeTab === 'history' ? (
        /* History View — Minhas Redações */
        <div className="space-y-6" data-testid="essay-history-view">
          {gradedEssays.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E5DF] bg-white px-6 py-12 text-center dark:border-[#1E222B] dark:bg-[#14171F]">
              <PenLine className="mx-auto h-8 w-8 text-slate-400" />
              <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Nenhuma redação corrigida ainda
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Escolha uma das 10 propostas curadas ou escreva sobre um tema livre para receber sua primeira avaliação completa nas 5 competências do INEP.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('guided')}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
              >
                <PenLine className="h-4 w-4" />
                <span>Começar na Oficina Guiada</span>
              </button>
            </div>
          ) : (
            <>
              {/* Evolution Summary Strip */}
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#E7E5DF] bg-white p-4 dark:border-[#1E222B] dark:bg-[#14171F]">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Redações corrigidas
                  </span>
                  <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {historyStats.totalGraded}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E5DF] bg-white p-4 dark:border-[#1E222B] dark:bg-[#14171F]">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Melhor nota</span>
                  <div className="mt-1 font-mono text-2xl font-semibold text-indigo-600 tabular-nums dark:text-indigo-400">
                    {historyStats.bestScore}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E5DF] bg-white p-4 dark:border-[#1E222B] dark:bg-[#14171F]">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Média geral</span>
                  <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {historyStats.averageScore}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E5DF] bg-white p-4 dark:border-[#1E222B] dark:bg-[#14171F]">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Última variação</span>
                  <div
                    className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                      historyStats.latestDelta === null
                        ? 'text-slate-400'
                        : historyStats.latestDelta >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {historyStats.latestDelta === null
                      ? '—'
                      : `${historyStats.latestDelta >= 0 ? '+' : ''}${historyStats.latestDelta}`}
                  </div>
                </div>
              </section>

              {/* Hairline History List */}
              <section className="divide-y divide-[#E7E5DF] overflow-hidden rounded-2xl border border-[#E7E5DF] bg-white dark:divide-[#1E222B] dark:border-[#1E222B] dark:bg-[#14171F]">
                {gradedEssays.map((entry) => {
                  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  }).format(new Date(entry.gradedAt));

                  return (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-3 p-5 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-slate-800/30"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveReport(entry)}
                        data-testid={`history-essay-${entry.id}`}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-indigo-600 dark:text-indigo-400">
                            {entry.axisLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formattedDate}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            ~{entry.estimatedLines} linhas
                          </span>
                        </div>
                        <h3 className="mt-1 line-clamp-2 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                          {entry.theme}
                        </h3>
                        <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {entry.correction.competencies.map((comp) => (
                            <span key={comp.id}>
                              {comp.id}: <strong className="text-slate-700 dark:text-slate-200">{comp.score}</strong>
                            </span>
                          ))}
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                        <button
                          type="button"
                          onClick={() => setActiveReport(entry)}
                          className="text-right"
                        >
                          <div className="font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                            {entry.correction.totalScore}
                          </div>
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {getScoreBandLabel(entry.correction.totalScore)}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteGradedEssay(entry.id)}
                          aria-label="Excluir redação do histórico"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </section>
            </>
          )}
        </div>
      ) : (
        /* Writing Views: Oficina Guiada or Folha Oficial Livre */
        <div className="space-y-6">
          {/* Curated Proposal Selector & Motivating Texts Card */}
          <section className="rounded-2xl border border-[#E7E5DF] bg-white dark:border-[#1E222B] dark:bg-[#14171F]">
            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-indigo-600 dark:text-indigo-400">
                    {effectiveAxisLabel}
                  </span>
                  {selectedProposal && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {selectedProposal.originTag}
                      </span>
                    </>
                  )}
                </div>

                {selectedProposalId === 'custom' ? (
                  <div className="mt-2">
                    <label htmlFor="custom-essay-theme" className="sr-only">
                      Digite ou cole seu tema de redação
                    </label>
                    <input
                      id="custom-essay-theme"
                      type="text"
                      value={customTheme}
                      onChange={(e) => setCustomTheme(e.target.value)}
                      data-testid="custom-theme-input"
                      placeholder="Cole ou digite aqui o tema da sua redação (ex.: Desafios para a preservação...)"
                      className="w-full rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-slate-100"
                    />
                  </div>
                ) : (
                  <>
                    <h2
                      className="mt-1 font-display text-lg font-semibold leading-snug text-slate-900 dark:text-slate-100"
                      data-testid="active-proposal-title"
                    >
                      {selectedProposal?.title}
                    </h2>
                    {selectedProposal?.guidingNote && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {selectedProposal.guidingNote}
                      </p>
                    )}
                  </>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {selectedProposal && (
                  <button
                    type="button"
                    onClick={() => setIsMotivatingOpen((prev) => !prev)}
                    data-testid="toggle-motivating-texts-btn"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5DF] px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#1E222B] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>Textos motivadores</span>
                    {isMotivatingOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsProposalPickerOpen((prev) => !prev)}
                  data-testid="toggle-proposal-picker-btn"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
                >
                  <span>Trocar proposta (10 + Livre)</span>
                  {isProposalPickerOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Collapsible Motivating Texts */}
            {isMotivatingOpen && selectedProposal && (
              <div
                className="border-t border-[#E7E5DF] bg-[#F8F7F4]/70 px-5 py-4 dark:border-[#1E222B] dark:bg-[#0D0F13]/70"
                data-testid="motivating-texts-panel"
              >
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {selectedProposal.motivatingTexts.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[#E7E5DF] bg-white p-3.5 dark:border-[#1E222B] dark:bg-[#14171F]"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        <span>{item.label}</span>
                        <span className="truncate font-normal text-slate-400">{item.source}</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.excerpt}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible Proposal Picker (10 curated + Tema Livre) */}
            {isProposalPickerOpen && (
              <div
                className="border-t border-[#E7E5DF] bg-[#F8F7F4]/70 p-4 dark:border-[#1E222B] dark:bg-[#0D0F13]/70"
                data-testid="proposal-picker-list"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Banco curado (10 propostas estilo ENEM) ou tema próprio
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectProposal('custom')}
                    data-testid="select-custom-theme-btn"
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selectedProposalId === 'custom'
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-[#E7E5DF] bg-white text-slate-700 hover:border-indigo-300 dark:border-[#1E222B] dark:bg-[#14171F] dark:text-slate-200'
                    }`}
                  >
                    <PenLine className="h-3.5 w-3.5" />
                    <span>Tema Livre</span>
                  </button>
                </div>

                <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 md:grid-cols-2">
                  {CURATED_ESSAY_PROPOSALS.map((proposal, idx) => {
                    const selected = selectedProposalId === proposal.id;
                    return (
                      <button
                        key={proposal.id}
                        type="button"
                        onClick={() => handleSelectProposal(proposal.id)}
                        data-testid={`proposal-option-${proposal.id}`}
                        className={`flex flex-col rounded-xl border p-3 text-left transition ${
                          selected
                            ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-500/10'
                            : 'border-[#E7E5DF] bg-white hover:border-slate-300 dark:border-[#1E222B] dark:bg-[#14171F] dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                            {String(idx + 1).padStart(2, '0')} · {proposal.axisLabel}
                          </span>
                          <span className="text-slate-400">{proposal.originTag}</span>
                        </div>
                        <span className="mt-1 text-xs font-medium leading-snug text-slate-800 dark:text-slate-100">
                          {proposal.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Error / Key Banner */}
          {gradingError && (
            <div
              className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{gradingError}</span>
              </div>
              {!hasGeminiKey && (
                <button
                  type="button"
                  onClick={onOpenGeminiKeyModal}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800 dark:bg-rose-600"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Configurar Chave IA</span>
                </button>
              )}
            </div>
          )}

          {/* MODO 1: OFICINA GUIADA */}
          {activeTab === 'guided' ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" data-testid="guided-workshop-panel">
              {/* Left Column: 4 Progressive Writing Blocks */}
              <div className="space-y-4 lg:col-span-7">
                {/* Step Selector Strip */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {GUIDED_STEPS.map((step) => {
                    const isActive = activeStep === step.key;
                    const blockLines = estimateEssayLines(guided[step.key]);
                    const hasContent = guided[step.key].trim().length > 0;
                    return (
                      <button
                        key={step.key}
                        type="button"
                        onClick={() => setActiveStep(step.key)}
                        data-testid={`guided-step-${step.key}`}
                        className={`flex flex-col rounded-xl border p-3 text-left transition ${
                          isActive
                            ? 'border-indigo-600 bg-white shadow-2xs dark:border-indigo-500 dark:bg-[#14171F]'
                            : 'border-[#E7E5DF] bg-white/70 hover:bg-white dark:border-[#1E222B] dark:bg-[#14171F]/60 dark:hover:bg-[#14171F]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`font-mono text-xs font-semibold ${
                              isActive
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {step.number}
                          </span>
                          {hasContent ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-600 tabular-nums dark:text-emerald-400">
                              <Check className="h-3 w-3" />
                              {blockLines}L
                            </span>
                          ) : (
                            <span className="font-mono text-[11px] text-slate-400">0L</span>
                          )}
                        </div>
                        <span className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {step.shortTitle}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Step Card */}
                <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 dark:border-[#1E222B] dark:bg-[#14171F]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        Etapa {activeStepSpec.number}
                      </span>
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {activeStepSpec.title}
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {activeStepSpec.targetLines} · Atual: ~
                      {estimateEssayLines(guided[activeStep])} linhas
                    </span>
                  </div>

                  <p className="mt-2 rounded-xl bg-[#F8F7F4] px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-[#0D0F13] dark:text-slate-300">
                    <strong className="font-semibold text-slate-800 dark:text-slate-100">
                      Estrutura recomendada:{' '}
                    </strong>
                    {activeStepSpec.formula}
                  </p>

                  <div className="mt-4">
                    <label htmlFor={`guided-textarea-${activeStep}`} className="sr-only">
                      Texto da etapa {activeStepSpec.title}
                    </label>
                    <textarea
                      id={`guided-textarea-${activeStep}`}
                      rows={7}
                      value={guided[activeStep]}
                      onChange={(e) =>
                        setGuided((prev) => ({ ...prev, [activeStep]: e.target.value }))
                      }
                      data-testid={`guided-textarea-${activeStep}`}
                      placeholder={activeStepSpec.placeholder}
                      className="w-full resize-y rounded-xl border border-[#E7E5DF] bg-[#F8F7F4]/60 p-4 text-sm leading-7 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-slate-100 dark:focus:bg-[#0D0F13]"
                    />
                  </div>

                  {/* Step 4 Interactive C5 Checklist */}
                  {activeStep === 'conclusion' && (
                    <div
                      className="mt-4 rounded-xl border border-[#E7E5DF] bg-[#F8F7F4]/70 p-4 dark:border-[#1E222B] dark:bg-[#0D0F13]"
                      data-testid="c5-interactive-checklist"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Checklist da Proposta de Intervenção (C5)
                        </span>
                        <span className="font-mono text-xs font-semibold text-indigo-600 tabular-nums dark:text-indigo-400">
                          {checkedC5Count}/5 elementos
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {C5_INTERVENTION_CHECKLIST.map((item) => {
                          const checked = guided.c5Checklist[item.id];
                          return (
                            <label
                              key={item.id}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${
                                checked
                                  ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-200'
                                  : 'border-[#E7E5DF] bg-white text-slate-700 hover:border-slate-300 dark:border-[#1E222B] dark:bg-[#14171F] dark:text-slate-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleC5(item.id)}
                                data-testid={`c5-check-${item.id}`}
                                className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                              />
                              <span className="min-w-0">
                                <span className="block font-semibold">{item.label}</span>
                                <span className="block text-[11px] opacity-80">{item.question}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Footer Step Navigation */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E5DF] pt-4 dark:border-[#1E222B]">
                    <button
                      type="button"
                      onClick={() => setIsArsenalOpen(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Ver conectivos e repertórios no Arsenal</span>
                    </button>

                    <div className="flex items-center gap-2">
                      {activeStep !== 'intro' && (
                        <button
                          type="button"
                          onClick={() => {
                            const idx = GUIDED_STEPS.findIndex((s) => s.key === activeStep);
                            if (idx > 0) setActiveStep(GUIDED_STEPS[idx - 1].key);
                          }}
                          className="rounded-lg border border-[#E7E5DF] px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-[#1E222B] dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Etapa anterior
                        </button>
                      )}
                      {activeStep !== 'conclusion' && (
                        <button
                          type="button"
                          onClick={() => {
                            const idx = GUIDED_STEPS.findIndex((s) => s.key === activeStep);
                            if (idx < GUIDED_STEPS.length - 1) {
                              setActiveStep(GUIDED_STEPS[idx + 1].key);
                            }
                          }}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                        >
                          Próxima etapa
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Unified Preview + Submit */}
              <aside className="lg:col-span-5">
                <div className="sticky top-20 rounded-2xl border border-[#E7E5DF] bg-white p-5 dark:border-[#1E222B] dark:bg-[#14171F]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Prévia da Folha Oficial
                    </h3>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${lengthToneClass}`}
                      data-testid="guided-line-counter"
                    >
                      ~{estimatedLines} / {MAX_ENEM_LINES} linhas
                    </span>
                  </div>

                  {/* Live Line Progress Bar */}
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        lengthStatus === 'too-long'
                          ? 'bg-rose-500'
                          : lengthStatus === 'ideal'
                          ? 'bg-emerald-500'
                          : 'bg-indigo-500'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.round((estimatedLines / MAX_ENEM_LINES) * 100))}%`,
                      }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{lengthHintText}</span>
                    <span className="shrink-0 font-mono tabular-nums">{wordCount} palavras</span>
                  </div>

                  {/* Unified Live Essay Paper */}
                  <div
                    className="mt-4 max-h-80 min-h-[200px] overflow-y-auto rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] p-4 dark:border-[#1E222B] dark:bg-[#0D0F13]"
                    data-testid="guided-live-preview"
                  >
                    {assembledGuidedText.length === 0 ? (
                      <p className="text-xs leading-relaxed text-slate-400">
                        Conforme você escreve a Introdução, D1, D2 e Conclusão, sua redação completa aparece unificada aqui em tempo real.
                      </p>
                    ) : (
                      <div className="space-y-3 text-xs leading-6 text-slate-800 dark:text-slate-200">
                        {assembledGuidedText.split('\n\n').map((paragraph, idx) => (
                          <p key={idx} className="indent-5">
                            {paragraph}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Submit Action */}
                  <div className="mt-4 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => void handleSubmitForGrading()}
                      disabled={isGrading}
                      data-testid="submit-essay-btn"
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                    >
                      {isGrading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Banca INEP avaliando 5 competências...</span>
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          <span>Enviar para Correção INEP</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>IA acionada apenas na correção final</span>
                      {confirmClearDraft ? (
                        <span className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleClearDraft}
                            className="font-medium text-rose-600 hover:underline dark:text-rose-400"
                          >
                            Confirmar limpeza
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearDraft(false)}
                            className="hover:underline"
                          >
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        assembledGuidedText.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setConfirmClearDraft(true)}
                            className="hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            Limpar rascunho
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          ) : (
            /* MODO 2: FOLHA OFICIAL LIVRE */
            <div
              className="mx-auto max-w-4xl rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 dark:border-[#1E222B] dark:bg-[#14171F]"
              data-testid="free-sheet-panel"
            >
              {/* Top Metrics Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5DF] pb-4 dark:border-[#1E222B]">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Folha Oficial do ENEM
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{lengthHintText}</p>
                </div>

                <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                  <span className={`font-semibold ${lengthToneClass}`} data-testid="free-line-counter">
                    ~{estimatedLines} / {MAX_ENEM_LINES} linhas
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">{wordCount} palavras</span>
                  <span className="text-slate-400">{charCount} caracteres</span>
                </div>
              </div>

              {/* Optional Title */}
              <div className="mt-4">
                <label htmlFor="free-essay-title" className="sr-only">
                  Título opcional da redação
                </label>
                <input
                  id="free-essay-title"
                  type="text"
                  value={essayTitle}
                  onChange={(e) => setEssayTitle(e.target.value)}
                  placeholder="Título da redação (opcional no ENEM)"
                  className="w-full rounded-xl border border-[#E7E5DF] bg-[#F8F7F4]/60 px-4 py-2.5 text-center font-display text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-slate-100"
                />
              </div>

              {/* Main Writing Sheet */}
              <div className="mt-3">
                <label htmlFor="free-essay-textarea" className="sr-only">
                  Texto completo da redação
                </label>
                <textarea
                  id="free-essay-textarea"
                  rows={18}
                  value={freeText}
                  onChange={(e) => setFreeText(e.target.value)}
                  data-testid="free-essay-textarea"
                  placeholder="Escreva sua redação dissertativo-argumentativa em prosa aqui, separando os parágrafos com uma linha em branco (Introdução, Desenvolvimento 1, Desenvolvimento 2 e Conclusão com proposta de intervenção)..."
                  className="w-full resize-y rounded-xl border border-[#E7E5DF] bg-[#F8F7F4]/60 p-5 text-[15px] leading-8 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-slate-100 dark:focus:bg-[#0D0F13]"
                />
              </div>

              {/* Bottom Actions */}
              <div className="mt-5 flex flex-col gap-3 border-t border-[#E7E5DF] pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E222B]">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                    <span>Correção detalhada nas 5 competências + reescrita cirúrgica</span>
                  </span>
                  {freeText.trim().length > 0 && !confirmClearDraft && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearDraft(true)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      Limpar folha
                    </button>
                  )}
                  {confirmClearDraft && (
                    <span className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleClearDraft}
                        className="font-medium text-rose-600 hover:underline dark:text-rose-400"
                      >
                        Confirmar limpeza
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearDraft(false)}
                        className="hover:underline"
                      >
                        Cancelar
                      </button>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleSubmitForGrading()}
                  disabled={isGrading}
                  data-testid="submit-essay-btn"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                >
                  {isGrading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Banca INEP avaliando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Enviar para Correção INEP</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Static Arsenal Drawer */}
      <EssayArsenalDrawer
        isOpen={isArsenalOpen}
        onClose={() => setIsArsenalOpen(false)}
        preferredAxis={selectedProposal?.axis}
        preferredStage={activeStepSpec.connectorStage}
        canInsert={activeTab !== 'history' && !activeReport}
        onInsertText={handleInsertFromArsenal}
      />
    </div>
  );
}
