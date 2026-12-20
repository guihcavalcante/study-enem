import {
  CURATED_ESSAY_PROPOSALS,
  INEP_COMPETENCY_META,
} from '../data/essayResources';
import type {
  C5ElementId,
  EssayCorrectionResult,
  EssayProposal,
  EssaySurgicalRewrite,
  GradedEssayEntry,
  GuidedEssayDraft,
  InepCompetencyFeedback,
  InepCompetencyId,
  InepCompetencyScore,
} from '../types/enem';

export const MAX_ENEM_LINES = 30;
export const MIN_ENEM_LINES = 8;
export const MIN_ENEM_WORDS = 60;
const CHARS_PER_ENEM_LINE = 72;

const VALID_INEP_SCORES: readonly InepCompetencyScore[] = [0, 40, 80, 120, 160, 200];
const COMPETENCY_ORDER: readonly InepCompetencyId[] = ['C1', 'C2', 'C3', 'C4', 'C5'];

export function createEmptyGuidedDraft(): GuidedEssayDraft {
  return {
    intro: '',
    dev1: '',
    dev2: '',
    conclusion: '',
    c5Checklist: {
      agente: false,
      acao: false,
      meio: false,
      efeito: false,
      detalhamento: false,
    },
  };
}

export function countEssayWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function countEssayChars(text: string): number {
  return text.trim().length;
}

/**
 * Estima a quantidade de linhas manuscritas na Folha Oficial do ENEM
 * (~72 caracteres por linha, respeitando quebras de parágrafo reais).
 */
export function estimateEssayLines(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;

  const paragraphs = trimmed
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);

  if (paragraphs.length === 0) return 0;

  let totalLines = 0;
  for (const paragraph of paragraphs) {
    // Recuo de parágrafo (~4 caracteres) + extensão real dividida por 72 chars/linha
    totalLines += Math.max(1, Math.ceil((paragraph.length + 4) / CHARS_PER_ENEM_LINE));
  }
  return totalLines;
}

export type EssayLengthStatus = 'empty' | 'too-short' | 'ideal' | 'too-long';

export function getEssayLengthStatus(text: string): EssayLengthStatus {
  const lines = estimateEssayLines(text);
  if (lines === 0) return 'empty';
  if (lines < MIN_ENEM_LINES) return 'too-short';
  if (lines > MAX_ENEM_LINES) return 'too-long';
  return 'ideal';
}

export function assembleGuidedEssay(draft: Pick<GuidedEssayDraft, 'intro' | 'dev1' | 'dev2' | 'conclusion'>): string {
  return [draft.intro, draft.dev1, draft.dev2, draft.conclusion]
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .join('\n\n');
}

export function splitTextIntoGuidedBlocks(text: string): Pick<GuidedEssayDraft, 'intro' | 'dev1' | 'dev2' | 'conclusion'> {
  const paragraphs = text
    .split(/\n{2,}|\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (paragraphs.length === 0) {
    return { intro: '', dev1: '', dev2: '', conclusion: '' };
  }
  if (paragraphs.length === 1) {
    return { intro: paragraphs[0], dev1: '', dev2: '', conclusion: '' };
  }
  if (paragraphs.length === 2) {
    return { intro: paragraphs[0], dev1: paragraphs[1], dev2: '', conclusion: '' };
  }
  if (paragraphs.length === 3) {
    return { intro: paragraphs[0], dev1: paragraphs[1], dev2: '', conclusion: paragraphs[2] };
  }
  return {
    intro: paragraphs[0],
    dev1: paragraphs[1],
    dev2: paragraphs.slice(2, -1).join('\n\n'),
    conclusion: paragraphs[paragraphs.length - 1],
  };
}

export function countCheckedC5Elements(checklist: Record<C5ElementId, boolean>): number {
  return Object.values(checklist).filter(Boolean).length;
}

/**
 * Garante aderência estrita à grade oficial do INEP:
 * cada competência só pode receber 0, 40, 80, 120, 160 ou 200 pontos.
 */
export function clampInepCompetencyScore(raw: unknown): InepCompetencyScore {
  const numeric = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(numeric)) return 120;
  const bounded = Math.max(0, Math.min(200, numeric));

  let closest: InepCompetencyScore = 0;
  let minDiff = Number.POSITIVE_INFINITY;
  for (const candidate of VALID_INEP_SCORES) {
    const diff = Math.abs(bounded - candidate);
    if (diff < minDiff || (diff === minDiff && candidate > closest)) {
      minDiff = diff;
      closest = candidate;
    }
  }
  return closest;
}

function clampSafeText(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

export function normalizeEssayCorrection(
  raw: unknown,
  modelUsed?: string
): EssayCorrectionResult {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawCompetencies = Array.isArray(input.competencies) ? input.competencies : [];

  const byId = new Map<InepCompetencyId, Record<string, unknown>>();
  for (const item of rawCompetencies) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const normalizedId = String(record.id ?? '').trim().toUpperCase() as InepCompetencyId;
    if (COMPETENCY_ORDER.includes(normalizedId) && !byId.has(normalizedId)) {
      byId.set(normalizedId, record);
    }
  }

  const competencies: InepCompetencyFeedback[] = COMPETENCY_ORDER.map((id, idx) => {
    const meta = INEP_COMPETENCY_META[id];
    const matched =
      byId.get(id) ??
      (rawCompetencies[idx] && typeof rawCompetencies[idx] === 'object'
        ? (rawCompetencies[idx] as Record<string, unknown>)
        : undefined);

    return {
      id,
      title: meta.title,
      score: clampInepCompetencyScore(matched?.score),
      acertos: clampSafeText(
        matched?.acertos,
        'Boa tentativa estrutural neste critério; mantenha a clareza na progressão das ideias.',
        600
      ),
      comoChegar200: clampSafeText(
        matched?.comoChegar200,
        'Aprofunde a precisão linguística e conecte explicitamente cada argumento ao recorte temático.',
        600
      ),
    };
  });

  const totalScore = competencies.reduce((acc, item) => acc + item.score, 0);

  const rawRewrites = Array.isArray(input.rewrites) ? input.rewrites : [];
  const rewrites: EssaySurgicalRewrite[] = [];
  for (const item of rawRewrites) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const trechoOriginal = clampSafeText(rec.trechoOriginal, '', 500);
    const versaoElevada = clampSafeText(rec.versaoElevada, '', 700);
    if (!trechoOriginal || !versaoElevada) continue;
    rewrites.push({
      trechoOriginal,
      versaoElevada,
      motivo: clampSafeText(
        rec.motivo,
        'Eleva a precisão lexical, a coesão sintática e a força argumentativa exigidas pela banca INEP.',
        400
      ),
    });
    if (rewrites.length >= 2) break;
  }

  return {
    totalScore,
    generalSummary: clampSafeText(
      input.generalSummary,
      'Sua redação demonstra boa base argumentativa. Ajuste os pontos indicados nas competências abaixo para avançar rumo aos 900+.',
      800
    ),
    competencies,
    rewrites,
    modelUsed,
  };
}

export interface EssayHistoryStats {
  totalGraded: number;
  bestScore: number;
  averageScore: number;
  latestScore: number | null;
  latestDelta: number | null;
}

export function computeEssayHistoryStats(entries: readonly GradedEssayEntry[]): EssayHistoryStats {
  if (entries.length === 0) {
    return {
      totalGraded: 0,
      bestScore: 0,
      averageScore: 0,
      latestScore: null,
      latestDelta: null,
    };
  }

  const sorted = [...entries].sort((a, b) => b.gradedAt - a.gradedAt);
  let bestScore = 0;
  let sum = 0;

  for (const entry of sorted) {
    const score = entry.correction.totalScore;
    if (score > bestScore) bestScore = score;
    sum += score;
  }

  const latestScore = sorted[0].correction.totalScore;
  const previousScore = sorted.length >= 2 ? sorted[1].correction.totalScore : null;

  return {
    totalGraded: sorted.length,
    bestScore,
    averageScore: Math.round(sum / sorted.length),
    latestScore,
    latestDelta: previousScore !== null ? latestScore - previousScore : null,
  };
}

export function getScoreBandLabel(score: number): string {
  if (score >= 920) return 'Nível Nota 1000';
  if (score >= 800) return 'Excelente Desempenho';
  if (score >= 640) return 'Base Sólida';
  if (score >= 480) return 'Em Evolução';
  return 'Ponto de Partida';
}

export function getCompetencyLevelLabel(score: InepCompetencyScore): string {
  switch (score) {
    case 200:
      return 'Excelente';
    case 160:
      return 'Muito bom';
    case 120:
      return 'Mediano';
    case 80:
      return 'Insuficiente';
    case 40:
      return 'Precário';
    default:
      return 'Zerado';
  }
}

export function findCuratedProposalById(proposalId: string): EssayProposal | undefined {
  return CURATED_ESSAY_PROPOSALS.find((proposal) => proposal.id === proposalId);
}
