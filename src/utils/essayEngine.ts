import {
  CURATED_ESSAY_PROPOSALS,
  INEP_COMPETENCY_META,
} from '../data/essayResources';
import type {
  C5ElementId,
  CompetencyAverageStat,
  EssayCompetencyEvolution,
  EssayCorrectionResult,
  EssayProposal,
  EssaySilentAnalysis,
  EssaySurgicalRewrite,
  ExpressParagraphBlockType,
  ExpressParagraphCheckItem,
  ExpressParagraphFeedback,
  GradedEssayEntry,
  GuidedEssayDraft,
  InepCompetencyFeedback,
  InepCompetencyId,
  InepCompetencyScore,
  ParagraphConnectorStatus,
  RepeatedWordAlert,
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

export function pickRandomEssayProposal(excludeId?: string): EssayProposal {
  const pool = excludeId
    ? CURATED_ESSAY_PROPOSALS.filter((proposal) => proposal.id !== excludeId)
    : CURATED_ESSAY_PROPOSALS;
  const source = pool.length > 0 ? pool : CURATED_ESSAY_PROPOSALS;
  const idx = Math.floor(Math.random() * source.length);
  return source[idx] ?? CURATED_ESSAY_PROPOSALS[0];
}

const PORTUGUESE_STOPWORDS_GT4 = new Set<string>([
  'sobre',
  'entre',
  'ainda',
  'assim',
  'porque',
  'quando',
  'tambem',
  'muito',
  'muitos',
  'muitas',
  'pelos',
  'pelas',
  'nesse',
  'nessa',
  'nesses',
  'nessas',
  'desse',
  'dessa',
  'desses',
  'dessas',
  'neste',
  'nesta',
  'nestes',
  'nestas',
  'deste',
  'desta',
  'destes',
  'destas',
  'outro',
  'outra',
  'outros',
  'outras',
  'todos',
  'todas',
  'sendo',
  'foram',
  'seria',
  'seriam',
  'podem',
  'possa',
  'possam',
  'estar',
  'estao',
  'estava',
  'tendo',
  'fazer',
  'atraves',
  'diante',
  'apenas',
  'tanto',
  'tanta',
  'mesmo',
  'mesma',
  'mesmos',
  'mesmas',
  'antes',
  'depois',
  'durante',
  'contra',
  'entao',
  'porem',
  'contudo',
  'entretanto',
  'todavia',
  'portanto',
  'ademais',
  'outrossim',
  'enquanto',
  'embora',
  'apesar',
  'quais',
  'haviam',
  'sejam',
  'devem',
  'deveria',
  'desde',
  'senao',
  'disso',
  'nisso',
  'aquilo',
  'aquele',
  'aquela',
  'aqueles',
  'aquelas',
  'esses',
  'essas',
  'estes',
  'estas',
  'forma',
  'modo',
  'maneira',
  'meio',
  'torna',
  'torna-se',
  'vezes',
  'assim',
]);

function normalizePortugueseToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Analisador Silencioso (JS puro — Zero IA):
 * Detecta palavras significativas (> 4 letras, fora das stopwords funcionais)
 * repetidas 3 ou mais vezes no texto, protegendo a Competência 4 (coesão lexical).
 */
export function analyzeWordRepetitions(text: string): RepeatedWordAlert[] {
  const matches = text.match(/[a-zA-ZÀ-ÿ]+/g);
  if (!matches || matches.length === 0) return [];

  const counts = new Map<string, { word: string; count: number }>();

  for (const rawWord of matches) {
    const normalized = normalizePortugueseToken(rawWord);
    if (normalized.length <= 4) continue;
    if (PORTUGUESE_STOPWORDS_GT4.has(normalized)) continue;

    const lowerDisplay = rawWord.toLowerCase();
    const existing = counts.get(normalized);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(normalized, { word: lowerDisplay, count: 1 });
    }
  }

  return Array.from(counts.entries())
    .filter(([, item]) => item.count >= 3)
    .map(([normalized, item]) => ({
      normalized,
      word: item.word,
      count: item.count,
    }))
    .sort((a, b) => b.count - a.count || a.normalized.localeCompare(b.normalized))
    .slice(0, 6);
}

const INTERPARAGRAPH_CONNECTOR_PATTERNS: Record<
  'dev1' | 'dev2' | 'conclusion',
  {
    label: string;
    suggestion: string;
    operators: Array<{ normalized: string; display: string }>;
  }
> = {
  dev1: {
    label: 'Desenv. 1',
    suggestion: 'Inicie o D1 com um operador como "Em primeiro plano,", "Primeiramente," ou "Diante desse cenário,".',
    operators: [
      { normalized: 'em primeiro plano', display: 'Em primeiro plano' },
      { normalized: 'em primeira analise', display: 'Em primeira análise' },
      { normalized: 'em uma primeira analise', display: 'Em uma primeira análise' },
      { normalized: 'em primeiro lugar', display: 'Em primeiro lugar' },
      { normalized: 'primeiramente', display: 'Primeiramente' },
      { normalized: 'inicialmente', display: 'Inicialmente' },
      { normalized: 'sob uma analise inicial', display: 'Sob uma análise inicial' },
      { normalized: 'a principio', display: 'A princípio' },
      { normalized: 'de inicio', display: 'De início' },
      { normalized: 'antes de tudo', display: 'Antes de tudo' },
      { normalized: 'diante desse cenario', display: 'Diante desse cenário' },
      { normalized: 'nesse contexto', display: 'Nesse contexto' },
      { normalized: 'nesse sentido', display: 'Nesse sentido' },
      { normalized: 'sob esse vies', display: 'Sob esse viés' },
      { normalized: 'sob essa otica', display: 'Sob essa ótica' },
      { normalized: 'a luz disso', display: 'À luz disso' },
      { normalized: 'acerca disso', display: 'Acerca disso' },
      { normalized: 'mormente', display: 'Mormente' },
      { normalized: 'com efeito', display: 'Com efeito' },
      { normalized: 'de fato', display: 'De fato' },
    ],
  },
  dev2: {
    label: 'Desenv. 2',
    suggestion: 'Inicie o D2 com um conectivo interparágrafo como "Ademais,", "Outrossim," ou "Além disso,".',
    operators: [
      { normalized: 'ademais', display: 'Ademais' },
      { normalized: 'outrossim', display: 'Outrossim' },
      { normalized: 'alem disso', display: 'Além disso' },
      { normalized: 'paralelamente', display: 'Paralelamente' },
      { normalized: 'em segundo plano', display: 'Em segundo plano' },
      { normalized: 'em segunda analise', display: 'Em segunda análise' },
      { normalized: 'em segundo lugar', display: 'Em segundo lugar' },
      { normalized: 'soma-se a isso', display: 'Soma-se a isso' },
      { normalized: 'somado a isso', display: 'Somado a isso' },
      { normalized: 'por outro lado', display: 'Por outro lado' },
      { normalized: 'contudo', display: 'Contudo' },
      { normalized: 'entretanto', display: 'Entretanto' },
      { normalized: 'todavia', display: 'Todavia' },
      { normalized: 'nao obstante', display: 'Não obstante' },
      { normalized: 'no entanto', display: 'No entanto' },
      { normalized: 'concomitantemente', display: 'Concomitantemente' },
      { normalized: 'em contrapartida', display: 'Em contrapartida' },
      { normalized: 'de maneira analoga', display: 'De maneira análoga' },
      { normalized: 'analogamente', display: 'Analogamente' },
      { normalized: 'ainda nesse sentido', display: 'Ainda nesse sentido' },
      { normalized: 'sob outra perspectiva', display: 'Sob outra perspectiva' },
      { normalized: 'por conseguinte', display: 'Por conseguinte' },
      { normalized: 'consequentemente', display: 'Consequentemente' },
    ],
  },
  conclusion: {
    label: 'Conclusão',
    suggestion: 'Inicie a Conclusão com um conectivo conclusivo como "Portanto,", "Logo," ou "Dessa forma,".',
    operators: [
      { normalized: 'portanto', display: 'Portanto' },
      { normalized: 'logo', display: 'Logo' },
      { normalized: 'dessa forma', display: 'Dessa forma' },
      { normalized: 'desse modo', display: 'Desse modo' },
      { normalized: 'dessa maneira', display: 'Dessa maneira' },
      { normalized: 'dessarte', display: 'Dessarte' },
      { normalized: 'destarte', display: 'Destarte' },
      { normalized: 'em suma', display: 'Em suma' },
      { normalized: 'diante do exposto', display: 'Diante do exposto' },
      { normalized: 'diante disso', display: 'Diante disso' },
      { normalized: 'assim', display: 'Assim' },
      { normalized: 'por fim', display: 'Por fim' },
      { normalized: 'infere-se', display: 'Infere-se' },
      { normalized: 'depreende-se', display: 'Depreende-se' },
      { normalized: 'conclui-se', display: 'Conclui-se' },
      { normalized: 'em conclusao', display: 'Em conclusão' },
      { normalized: 'frente a isso', display: 'Frente a isso' },
      { normalized: 'sendo assim', display: 'Sendo assim' },
      { normalized: 'posto isso', display: 'Posto isso' },
      { normalized: 'dado o exposto', display: 'Dado o exposto' },
      { normalized: 'em virtude dos fatos', display: 'Em virtude dos fatos' },
      { normalized: 'urge, portanto', display: 'Urge, portanto' },
    ],
  },
};

function matchOpeningConnector(
  paragraph: string,
  operators: Array<{ normalized: string; display: string }>
): string | null {
  const head = normalizePortugueseToken(paragraph.trim().slice(0, 80)).replace(/^[“"'\s—–-]+/, '');
  if (!head) return null;

  for (const op of operators) {
    if (head.startsWith(op.normalized)) {
      const nextChar = head.charAt(op.normalized.length);
      if (!nextChar || /[\s,;:.!?)—–-]/.test(nextChar)) {
        return op.display;
      }
    }
  }
  return null;
}

/**
 * Verifica automaticamente se D1, D2 e Conclusão iniciam com operadores
 * argumentativos interparágrafos adequados à Competência 4 do ENEM.
 */
export function analyzeInterparagraphConnectors(
  blocks: Pick<GuidedEssayDraft, 'intro' | 'dev1' | 'dev2' | 'conclusion'>
): ParagraphConnectorStatus[] {
  const targets: Array<'dev1' | 'dev2' | 'conclusion'> = ['dev1', 'dev2', 'conclusion'];

  return targets.map((blockKey) => {
    const spec = INTERPARAGRAPH_CONNECTOR_PATTERNS[blockKey];
    const text = blocks[blockKey].trim();
    if (!text) {
      return {
        block: blockKey,
        label: spec.label,
        status: 'empty',
        matchedConnector: null,
        suggestion: spec.suggestion,
      };
    }

    const matched = matchOpeningConnector(text, spec.operators);
    return {
      block: blockKey,
      label: spec.label,
      status: matched ? 'ok' : 'missing',
      matchedConnector: matched,
      suggestion: spec.suggestion,
    };
  });
}

export function analyzeEssaySilently(
  blocks: Pick<GuidedEssayDraft, 'intro' | 'dev1' | 'dev2' | 'conclusion'>
): EssaySilentAnalysis {
  const fullText = assembleGuidedEssay(blocks);
  return {
    repeatedWords: analyzeWordRepetitions(fullText),
    connectorChecks: analyzeInterparagraphConnectors(blocks),
  };
}

const COMPETENCY_SHORT_LABELS: Record<InepCompetencyId, string> = {
  C1: 'Norma Culta',
  C2: 'Tema & Repertório',
  C3: 'Projeto de Texto',
  C4: 'Coesão Textual',
  C5: 'Proposta C5',
};

/**
 * Calcula a média histórica em cada competência (C1–C5) e identifica
 * qual delas tem a menor média para direcionar o próximo treino do estudante.
 */
export function computeCompetencyEvolution(
  entries: readonly GradedEssayEntry[]
): EssayCompetencyEvolution {
  const sortedNewestFirst = [...entries].sort((a, b) => b.gradedAt - a.gradedAt);

  const stats: CompetencyAverageStat[] = COMPETENCY_ORDER.map((id) => {
    const meta = INEP_COMPETENCY_META[id];
    let sum = 0;
    let count = 0;
    let latestScore: number | null = null;

    for (const entry of sortedNewestFirst) {
      const found = entry.correction.competencies.find((comp) => comp.id === id);
      if (found) {
        if (latestScore === null) {
          latestScore = found.score;
        }
        sum += found.score;
        count += 1;
      }
    }

    return {
      id,
      shortLabel: COMPETENCY_SHORT_LABELS[id],
      title: meta.title,
      focus: meta.focus,
      average: count > 0 ? Math.round(sum / count) : 0,
      latestScore,
      sampleCount: count,
    };
  });

  const populated = stats.filter((s) => s.sampleCount > 0);
  if (populated.length === 0) {
    return {
      stats,
      weakest: null,
      strongest: null,
    };
  }

  let weakest = populated[0];
  let strongest = populated[0];

  for (const stat of populated.slice(1)) {
    if (
      stat.average < weakest.average ||
      (stat.average === weakest.average &&
        (stat.latestScore ?? 200) < (weakest.latestScore ?? 200))
    ) {
      weakest = stat;
    }
    if (
      stat.average > strongest.average ||
      (stat.average === strongest.average &&
        (stat.latestScore ?? 0) > (strongest.latestScore ?? 0))
    ) {
      strongest = stat;
    }
  }

  return {
    stats,
    weakest,
    strongest,
  };
}

export function normalizeExpressParagraphFeedback(
  raw: unknown,
  blockType: ExpressParagraphBlockType,
  modelUsed?: string
): ExpressParagraphFeedback {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawChecklist = Array.isArray(input.checklist) ? input.checklist : [];

  const checklist: ExpressParagraphCheckItem[] = [];
  for (const item of rawChecklist) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const label = clampSafeText(rec.label, '', 120);
    if (!label) continue;
    checklist.push({
      label,
      present: Boolean(rec.present),
      detail: clampSafeText(rec.detail, '', 260),
    });
    if (checklist.length >= 6) break;
  }

  return {
    blockType,
    score: clampInepCompetencyScore(input.score),
    summary: clampSafeText(
      input.summary,
      'Parágrafo analisado com foco na estrutura exigida pela banca do ENEM.',
      500
    ),
    checklist,
    pontosFortes: clampSafeText(
      input.pontosFortes,
      'Boa intenção comunicativa e aderência ao recorte temático proposto.',
      500
    ),
    comoMelhorar: clampSafeText(
      input.comoMelhorar,
      'Refine a articulação entre repertório, conectivos e tese/fechamento para alcançar 200 pontos neste bloco.',
      500
    ),
    versaoNota200: clampSafeText(input.versaoNota200, '', 1400),
    modelUsed,
  };
}
