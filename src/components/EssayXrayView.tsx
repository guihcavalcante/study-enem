import { useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  CheckCircle2,
  Eye,
  GitBranch,
  PenLine,
  Target,
} from 'lucide-react';
import { ESSAY_XRAY_SAMPLES } from '../data/essayXraySamples';
import type { EssayXrayHighlightType, EssayXraySegment } from '../types/enem';

interface EssayXrayViewProps {
  onPracticeTheme: (theme: string) => void;
}

interface HighlightControlSpec {
  id: EssayXrayHighlightType;
  label: string;
  shortLabel: string;
  icon: typeof BookMarked;
  activeButtonClass: string;
  markClass: string;
  selectedMarkClass: string;
  dotClass: string;
  cardAccentClass: string;
}

const HIGHLIGHT_CONTROLS: HighlightControlSpec[] = [
  {
    id: 'repertorio',
    label: 'Mostrar Repertórios',
    shortLabel: 'Repertório (C2)',
    icon: BookMarked,
    activeButtonClass:
      'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400/60 dark:bg-indigo-500/15 dark:text-indigo-200',
    markClass:
      'bg-indigo-100/85 text-indigo-950 decoration-indigo-400/70 dark:bg-indigo-500/20 dark:text-indigo-100',
    selectedMarkClass: 'ring-2 ring-indigo-500/70 dark:ring-indigo-400/80',
    dotClass: 'bg-indigo-500',
    cardAccentClass: 'border-l-indigo-500',
  },
  {
    id: 'tese',
    label: 'Mostrar Tese',
    shortLabel: 'Tese & Projeto (C3)',
    icon: Target,
    activeButtonClass:
      'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-200',
    markClass:
      'bg-amber-100/90 text-amber-950 decoration-amber-400/80 dark:bg-amber-500/20 dark:text-amber-100',
    selectedMarkClass: 'ring-2 ring-amber-500/70 dark:ring-amber-400/80',
    dotClass: 'bg-amber-500',
    cardAccentClass: 'border-l-amber-500',
  },
  {
    id: 'conectivo',
    label: 'Mostrar Conectivos',
    shortLabel: 'Conectivos (C4)',
    icon: GitBranch,
    activeButtonClass:
      'border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400/60 dark:bg-sky-500/15 dark:text-sky-200',
    markClass:
      'bg-sky-100/90 text-sky-950 decoration-sky-400/80 dark:bg-sky-500/20 dark:text-sky-100',
    selectedMarkClass: 'ring-2 ring-sky-500/70 dark:ring-sky-400/80',
    dotClass: 'bg-sky-500',
    cardAccentClass: 'border-l-sky-500',
  },
  {
    id: 'c5',
    label: 'Mostrar 5 Elementos da C5',
    shortLabel: '5 Elementos da C5',
    icon: CheckCircle2,
    activeButtonClass:
      'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-400/60 dark:bg-emerald-500/15 dark:text-emerald-200',
    markClass:
      'bg-emerald-100/90 text-emerald-950 decoration-emerald-400/80 dark:bg-emerald-500/20 dark:text-emerald-100',
    selectedMarkClass: 'ring-2 ring-emerald-500/70 dark:ring-emerald-400/80',
    dotClass: 'bg-emerald-500',
    cardAccentClass: 'border-l-emerald-500',
  },
];

const CONTROL_MAP = new Map<EssayXrayHighlightType, HighlightControlSpec>(
  HIGHLIGHT_CONTROLS.map((item) => [item.id, item])
);

interface ActiveAnnotationItem {
  key: string;
  paragraphLabel: string;
  highlight: EssayXrayHighlightType;
  tag: string;
  excerpt: string;
  comment: string;
}

export function EssayXrayView({ onPracticeTheme }: EssayXrayViewProps) {
  const [selectedId, setSelectedId] = useState<string>(ESSAY_XRAY_SAMPLES[0].id);
  const [activeLayers, setActiveLayers] = useState<Record<EssayXrayHighlightType, boolean>>({
    repertorio: true,
    tese: true,
    conectivo: false,
    c5: false,
  });
  const [focusedAnnotationKey, setFocusedAnnotationKey] = useState<string | null>(null);

  const activeSample = useMemo(
    () => ESSAY_XRAY_SAMPLES.find((sample) => sample.id === selectedId) ?? ESSAY_XRAY_SAMPLES[0],
    [selectedId]
  );

  const toggleLayer = (layer: EssayXrayHighlightType) => {
    setActiveLayers((prev) => ({ ...prev, [layer]: !prev[layer] }));
  };

  const allActive = Object.values(activeLayers).every(Boolean);
  const noneActive = Object.values(activeLayers).every((v) => !v);

  const handleToggleAll = () => {
    const nextValue = !allActive;
    setActiveLayers({
      repertorio: nextValue,
      tese: nextValue,
      conectivo: nextValue,
      c5: nextValue,
    });
    setFocusedAnnotationKey(null);
  };

  const activeAnnotations = useMemo<ActiveAnnotationItem[]>(() => {
    const list: ActiveAnnotationItem[] = [];
    activeSample.paragraphs.forEach((paragraph, pIdx) => {
      paragraph.segments.forEach((seg: EssayXraySegment, sIdx: number) => {
        if (!seg.highlight || !activeLayers[seg.highlight] || !seg.comment) return;
        list.push({
          key: `${activeSample.id}_${pIdx}_${sIdx}`,
          paragraphLabel: paragraph.label,
          highlight: seg.highlight,
          tag: seg.tag ?? CONTROL_MAP.get(seg.highlight)?.shortLabel ?? '',
          excerpt: seg.text.trim(),
          comment: seg.comment,
        });
      });
    });
    return list;
  }, [activeSample, activeLayers]);

  return (
    <div className="space-y-6" data-testid="essay-xray-view">
      {/* Model Selector Strip (5 Nota 1000 Essays) */}
      <section aria-label="Escolha uma redação Nota 1000">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Biblioteca Raio-X Nota 1000
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Engenharia reversa de 5 redações padrão nota máxima do ENEM — 100% instantâneo, sem consumo de IA.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-indigo-600 dark:text-indigo-400">
            <Award className="h-3.5 w-3.5" />
            <span>5 modelos oficiais · 1000 pts</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {ESSAY_XRAY_SAMPLES.map((sample) => {
            const isSelected = sample.id === activeSample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setSelectedId(sample.id);
                  setFocusedAnnotationKey(null);
                }}
                data-testid={`xray-sample-${sample.year}`}
                className={`flex flex-col rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-indigo-600 bg-white shadow-2xs dark:border-indigo-500 dark:bg-[#14171F]'
                    : 'border-[#E7E5DF] bg-white/70 hover:border-slate-300 hover:bg-white dark:border-[#1E222B] dark:bg-[#14171F]/60 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-xs font-semibold ${
                      isSelected
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    ENEM {sample.year}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                    1000
                  </span>
                </div>
                <span className="mt-1 line-clamp-2 text-xs font-medium leading-snug text-slate-800 dark:text-slate-100">
                  {sample.theme}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Highlight Toggles Bar */}
      <section className="rounded-2xl border border-[#E7E5DF] bg-white p-4 sm:p-5 dark:border-[#1E222B] dark:bg-[#14171F]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                ENEM {activeSample.year}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeSample.axisLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{activeSample.candidateLabel}</span>
            </div>
            <h3
              className="mt-1 font-display text-lg font-semibold leading-snug text-slate-900 dark:text-slate-50"
              data-testid="xray-active-theme"
            >
              {activeSample.theme}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {activeSample.structureSummary}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onPracticeTheme(activeSample.theme)}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-[#E7E5DF] bg-[#F8F7F4] px-3.5 py-2 text-xs font-medium text-slate-800 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>Treinar este tema</span>
          </button>
        </div>

        {/* Highlight Layer Buttons */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E7E5DF] pt-4 dark:border-[#1E222B]">
          {HIGHLIGHT_CONTROLS.map((ctrl) => {
            const Icon = ctrl.icon;
            const active = activeLayers[ctrl.id];
            return (
              <button
                key={ctrl.id}
                type="button"
                aria-pressed={active}
                data-testid={`xray-toggle-${ctrl.id}`}
                onClick={() => toggleLayer(ctrl.id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? ctrl.activeButtonClass
                    : 'border-[#E7E5DF] bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-[#1E222B] dark:bg-[#0D0F13] dark:text-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${active ? ctrl.dotClass : 'bg-slate-300 dark:bg-slate-600'}`}
                  aria-hidden="true"
                />
                <Icon className="h-3.5 w-3.5" />
                <span>{ctrl.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleToggleAll}
            data-testid="xray-toggle-all"
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{allActive ? 'Limpar marcações' : 'Ativar todos'}</span>
          </button>
        </div>
      </section>

      {/* Main Split: Annotated Essay Sheet + Reverse-Engineering Comments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Annotated Essay Paper */}
        <article
          className="space-y-5 rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-7 lg:col-span-7 dark:border-[#1E222B] dark:bg-[#14171F]"
          data-testid="xray-essay-paper"
        >
          {activeSample.paragraphs.map((paragraph, pIdx) => (
            <div key={paragraph.role} className="space-y-1.5">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                0{pIdx + 1} · {paragraph.label}
              </div>
              <p className="indent-6 text-[15px] leading-8 text-slate-800 dark:text-slate-200">
                {paragraph.segments.map((seg, sIdx) => {
                  const segKey = `${activeSample.id}_${pIdx}_${sIdx}`;
                  const isHighlighted = Boolean(seg.highlight && activeLayers[seg.highlight]);
                  if (!isHighlighted || !seg.highlight) {
                    return <span key={segKey}>{seg.text}</span>;
                  }
                  const spec = CONTROL_MAP.get(seg.highlight)!;
                  const isFocused = focusedAnnotationKey === segKey;
                  return (
                    <mark
                      key={segKey}
                      role="button"
                      tabIndex={0}
                      data-xray-highlight={seg.highlight}
                      onClick={() => setFocusedAnnotationKey(isFocused ? null : segKey)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setFocusedAnnotationKey(isFocused ? null : segKey);
                        }
                      }}
                      title={seg.tag ? `${seg.tag}: ${seg.comment ?? ''}` : seg.comment}
                      className={`cursor-pointer rounded px-1 py-0.5 transition ${spec.markClass} ${
                        isFocused ? spec.selectedMarkClass : ''
                      }`}
                    >
                      {seg.text}
                    </mark>
                  );
                })}
              </p>
            </div>
          ))}
        </article>

        {/* Reverse-Engineering Comments Sidebar */}
        <aside className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-[#E7E5DF] bg-white p-5 dark:border-[#1E222B] dark:bg-[#14171F]">
            <div className="flex items-center justify-between gap-2 border-b border-[#E7E5DF] pb-3 dark:border-[#1E222B]">
              <div>
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Engenharia Reversa do Corretor
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Clique em qualquer trecho colorido no texto ou explore os comentários abaixo.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                {activeAnnotations.length}
              </span>
            </div>

            {noneActive || activeAnnotations.length === 0 ? (
              <div className="py-8 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Ative um ou mais botões acima (Repertórios, Tese, Conectivos ou 5 Elementos da C5) para ver como o candidato construiu cada engrenagem da nota 1000.
              </div>
            ) : (
              <div
                className="mt-3 max-h-[540px] space-y-2.5 overflow-y-auto pr-1"
                data-testid="xray-comments-list"
              >
                {activeAnnotations.map((item) => {
                  const spec = CONTROL_MAP.get(item.highlight)!;
                  const isFocused = focusedAnnotationKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setFocusedAnnotationKey(isFocused ? null : item.key)}
                      className={`w-full rounded-xl border border-l-[3px] p-3 text-left transition ${spec.cardAccentClass} ${
                        isFocused
                          ? 'border-indigo-300 bg-[#F8F7F4] dark:border-indigo-500/40 dark:bg-[#0D0F13]'
                          : 'border-[#E7E5DF] bg-[#F8F7F4]/50 hover:bg-[#F8F7F4] dark:border-[#1E222B] dark:bg-[#0D0F13]/50 dark:hover:bg-[#0D0F13]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {item.tag}
                        </span>
                        <span className="text-slate-400">{item.paragraphLabel}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 font-mono text-[11px] italic text-slate-500 dark:text-slate-400">
                        “{item.excerpt}”
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {item.comment}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
