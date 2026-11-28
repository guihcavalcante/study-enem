import type {
  AttemptRecord,
  ConcreteDiscipline,
  DisciplineId,
  EnemQuestion,
  QuestionClassification,
  TriLevel,
  TriLevelFilter,
} from '../types/enem';

export const DISCIPLINE_LABELS: Record<DisciplineId, string> = {
  all: 'Todas as Áreas',
  linguagens: 'Linguagens',
  'ciencias-humanas': 'Ciências Humanas',
  'ciencias-natureza': 'Ciências da Natureza',
  matematica: 'Matemática',
};

export const DISCIPLINE_FULL_LABELS: Record<ConcreteDiscipline, string> = {
  linguagens: 'Linguagens, Códigos e suas Tecnologias',
  'ciencias-humanas': 'Ciências Humanas e suas Tecnologias',
  'ciencias-natureza': 'Ciências da Natureza e suas Tecnologias',
  matematica: 'Matemática e suas Tecnologias',
};

/**
 * Temas de altíssima incidência histórica no ENEM (Modo Sniper).
 */
export const SNIPER_KEYWORDS: readonly string[] = [
  'ecologia',
  'ambiental',
  'biodiversidade',
  'porcentagem',
  'proporção',
  'razão',
  'função',
  'probabilidade',
  'estatística',
  'geometria',
  'vargas',
  'ditadura',
  'cidadania',
  'democracia',
  'escravidão',
  'globalização',
  'urbanização',
  'interpretação',
  'variação linguística',
  'gênero textual',
  'eletrodinâmica',
  'energia',
  'ondulatória',
  'termodinâmica',
  'estequiometria',
  'orgânica',
  'genética',
  'fisiologia',
  'evolução',
  'chute',
  'potência',
  'circuito',
  'trabalhismo',
];

export type TimerSeverity = 'normal' | 'warning' | 'danger';

/**
 * Retorna o estado visual do cronômetro:
 * - normal: < 120s (< 2 min)
 * - warning (amarelo): 120s a 179s (2 a 3 min)
 * - danger (vermelho): >= 180s (>= 3 min)
 */
export function getTimerSeverity(seconds: number): TimerSeverity {
  if (seconds >= 180) return 'danger';
  if (seconds >= 120) return 'warning';
  return 'normal';
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface TriEstimateResult {
  score: number;
  coherencePercent: number;
  accuracyPercent: number;
  totalAnswered: number;
  easyAccuracy: number | null;
  mediumAccuracy: number | null;
  hardAccuracy: number | null;
  coherenceStatus: 'Excelente' | 'Regular' | 'Atenção TRI' | 'Sem dados';
}

/**
 * Estima a nota TRI em tempo real (escala 350 a 940) simulando coerência pedagógica do ENEM:
 * - Acertar fáceis constrói a base sólida da nota.
 * - Errar fáceis enquanto acerta difíceis gera penalização de coerência (efeito chute).
 * - Acertos marcados explicitamente como "Chute" em questões difíceis recebem peso reduzido.
 */
export function calculateTriEstimate(attempts: AttemptRecord[]): TriEstimateResult {
  if (attempts.length === 0) {
    return {
      score: 500,
      coherencePercent: 100,
      accuracyPercent: 0,
      totalAnswered: 0,
      easyAccuracy: null,
      mediumAccuracy: null,
      hardAccuracy: null,
      coherenceStatus: 'Sem dados',
    };
  }

  const byLevel = {
    Fácil: attempts.filter((a) => a.nivelTri === 'Fácil'),
    Médio: attempts.filter((a) => a.nivelTri === 'Médio'),
    Difícil: attempts.filter((a) => a.nivelTri === 'Difícil'),
  };

  const ratio = (list: AttemptRecord[]): number | null =>
    list.length === 0 ? null : list.filter((a) => a.isCorrect).length / list.length;

  const easyRate = ratio(byLevel.Fácil);
  const mediumRate = ratio(byLevel.Médio);
  const hardRate = ratio(byLevel.Difícil);

  const totalCorrect = attempts.filter((a) => a.isCorrect).length;
  const accuracyPercent = Math.round((totalCorrect / attempts.length) * 100);

  // Pontuação ponderada TRI com sensibilidade a chute e nível
  let earnedPoints = 0;
  let maxPoints = 0;
  let incoherentEvents = 0;

  const weights: Record<TriLevel, number> = {
    Fácil: 1.45,
    Médio: 1.15,
    Difícil: 0.85,
  };

  for (const attempt of attempts) {
    const baseWeight = weights[attempt.nivelTri];
    maxPoints += baseWeight;

    if (attempt.isCorrect) {
      // Acerto marcado como chute em questão difícil vale menos na coerência TRI
      if (attempt.isChute && attempt.nivelTri === 'Difícil') {
        earnedPoints += baseWeight * 0.45;
        incoherentEvents += 1;
      } else if (attempt.isChute && attempt.nivelTri === 'Médio') {
        earnedPoints += baseWeight * 0.72;
        incoherentEvents += 0.5;
      } else {
        earnedPoints += baseWeight;
      }
    } else if (attempt.nivelTri === 'Fácil') {
      // Errar questão fácil derruba a coerência pedagógica
      incoherentEvents += 1;
    }
  }

  // Penalidade de inversão pedagógica (acertar mais difíceis do que fáceis)
  let inversionPenalty = 0;
  if (easyRate !== null && hardRate !== null && hardRate > easyRate + 0.15) {
    inversionPenalty = (hardRate - easyRate) * 75;
    incoherentEvents += 1;
  }

  const normalizedPerformance = maxPoints > 0 ? earnedPoints / maxPoints : 0;
  const rawScore = 360 + normalizedPerformance * 560 - inversionPenalty;
  const score = Math.round(Math.max(350, Math.min(940, rawScore)));

  const coherencePenaltyRatio = Math.min(0.65, incoherentEvents / Math.max(attempts.length, 2));
  const coherencePercent = Math.round((1 - coherencePenaltyRatio) * 100);

  let coherenceStatus: TriEstimateResult['coherenceStatus'] = 'Excelente';
  if (coherencePercent < 65) {
    coherenceStatus = 'Atenção TRI';
  } else if (coherencePercent < 85) {
    coherenceStatus = 'Regular';
  }

  return {
    score,
    coherencePercent,
    accuracyPercent,
    totalAnswered: attempts.length,
    easyAccuracy: easyRate !== null ? Math.round(easyRate * 100) : null,
    mediumAccuracy: mediumRate !== null ? Math.round(mediumRate * 100) : null,
    hardAccuracy: hardRate !== null ? Math.round(hardRate * 100) : null,
    coherenceStatus,
  };
}

/**
 * Calcula a ofensiva (streak) atual de acertos consecutivos.
 */
export function calculateStreak(attempts: AttemptRecord[]): number {
  let streak = 0;
  for (let i = attempts.length - 1; i >= 0; i -= 1) {
    if (attempts[i].isCorrect) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Detecta se uma questão pertence a um dos temas de maior recorrência (Modo Sniper).
 */
export function isHighIncidenceSniperQuestion(
  question: EnemQuestion,
  classification?: QuestionClassification
): boolean {
  if (question.isSniperTopic) return true;

  const corpus = [
    classification?.assunto_especifico ?? '',
    question.context ?? '',
    question.alternativesIntroduction ?? '',
  ]
    .join(' ')
    .toLowerCase();

  return SNIPER_KEYWORDS.some((kw) => corpus.includes(kw));
}

/**
 * Filtra questões por Área do Conhecimento, Nível TRI e Modo Sniper.
 */
export function filterQuestions(
  questions: EnemQuestion[],
  classifications: Record<string, QuestionClassification>,
  options: {
    discipline: DisciplineId;
    triLevel: TriLevelFilter;
    sniperMode: boolean;
  }
): EnemQuestion[] {
  return questions.filter((q) => {
    if (options.discipline !== 'all' && q.discipline !== options.discipline) {
      return false;
    }

    const cls = classifications[q.id] ?? q.classification;
    if (options.triLevel !== 'all') {
      if (!cls || cls.nivel_tri !== options.triLevel) {
        return false;
      }
    }

    if (options.sniperMode && !isHighIncidenceSniperQuestion(q, cls)) {
      return false;
    }

    return true;
  });
}

export type ContextBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'image'; url: string; alt: string };

const BROKEN_IMAGE_MARKER = 'enem.dev/broken-image.svg';

/**
 * Converte o texto-base (Markdown simples do api.enem.dev) em blocos estruturados seguros
 * sem usar innerHTML e removendo placeholders quebrados da API externa.
 */
export function parseEnemContextBlocks(
  context: string | null,
  extraFiles: string[] = []
): ContextBlock[] {
  const blocks: ContextBlock[] = [];
  const seenUrls = new Set<string>();

  if (context) {
    const rawLines = context.split(/\n{2,}/);
    for (const chunk of rawLines) {
      const trimmed = chunk.trim();
      if (!trimmed) continue;

      const imageRegex = /!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;
      let lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = imageRegex.exec(trimmed)) !== null) {
        const beforeText = trimmed.slice(lastIndex, match.index).trim();
        if (beforeText) {
          blocks.push({ type: 'paragraph', text: beforeText });
        }

        const alt = match[1]?.trim() || 'Imagem de apoio da questão do ENEM';
        const url = match[2];
        if (url && !url.includes(BROKEN_IMAGE_MARKER) && !seenUrls.has(url)) {
          seenUrls.add(url);
          blocks.push({ type: 'image', url, alt });
        }
        lastIndex = match.index + match[0].length;
      }

      const remaining = trimmed.slice(lastIndex).trim();
      if (remaining) {
        blocks.push({ type: 'paragraph', text: remaining });
      }
    }
  }

  for (const fileUrl of extraFiles) {
    if (
      fileUrl &&
      fileUrl.startsWith('http') &&
      !fileUrl.includes(BROKEN_IMAGE_MARKER) &&
      !seenUrls.has(fileUrl)
    ) {
      seenUrls.add(fileUrl);
      blocks.push({
        type: 'image',
        url: fileUrl,
        alt: 'Material gráfico complementar da questão',
      });
    }
  }

  return blocks;
}

export interface StemSegment {
  kind: 'passage' | 'source' | 'command';
  text: string;
}

const SOURCE_LINE_REGEX = /^(dispon[ií]vel em:|adaptado de:|fonte:|acesso em:|extra[ií]do de:)/i;

/**
 * Separa blocos de enunciado em texto-base, fonte bibliográfica e comando final da questão,
 * lidando com questões do api.enem.dev que vêm com context=null e tudo em alternativesIntroduction.
 */
export function splitStemSegments(text: string, treatLastAsCommand: boolean): StemSegment[] {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];
  if (lines.length === 1) {
    if (SOURCE_LINE_REGEX.test(lines[0])) {
      return [{ kind: 'source', text: lines[0] }];
    }
    return [{ kind: treatLastAsCommand ? 'command' : 'passage', text: lines[0] }];
  }

  return lines.map((line, index) => {
    if (SOURCE_LINE_REGEX.test(line)) {
      return { kind: 'source', text: line };
    }
    if (treatLastAsCommand && index === lines.length - 1) {
      return { kind: 'command', text: line };
    }
    return { kind: 'passage', text: line };
  });
}

/**
 * Classificação inicial heurística rápida enquanto o Gemini processa silenciosamente em segundo plano.
 */
export function getBaselineClassification(question: EnemQuestion): QuestionClassification {
  if (question.classification) {
    return question.classification;
  }

  const text = `${question.context ?? ''} ${question.alternativesIntroduction ?? ''}`.toLowerCase();

  if (question.discipline === 'matematica') {
    if (text.includes('%') || text.includes('porcent') || text.includes('desconto')) {
      return {
        assunto_especifico: 'Porcentagem e Proporcionalidade',
        nivel_tri: 'Fácil',
        habilidade_inep: 'H3 - Competência 1',
        classifiedBy: 'baseline',
      };
    }
    if (text.includes('probabilidade') || text.includes('média') || text.includes('gráfico')) {
      return {
        assunto_especifico: 'Estatística e Probabilidade',
        nivel_tri: 'Médio',
        habilidade_inep: 'H28 - Competência 7',
        classifiedBy: 'baseline',
      };
    }
    return {
      assunto_especifico: 'Funções e Geometria Aplicada',
      nivel_tri: 'Difícil',
      habilidade_inep: 'H21 - Competência 5',
      classifiedBy: 'baseline',
    };
  }

  if (question.discipline === 'ciencias-natureza') {
    if (text.includes('espécie') || text.includes('ecossistema') || text.includes('ambient')) {
      return {
        assunto_especifico: 'Ecologia e Impactos Ambientais',
        nivel_tri: 'Fácil',
        habilidade_inep: 'H10 - Competência 3',
        classifiedBy: 'baseline',
      };
    }
    if (text.includes('energia') || text.includes('corrente') || text.includes('elétric')) {
      return {
        assunto_especifico: 'Eletrodinâmica e Energia',
        nivel_tri: 'Difícil',
        habilidade_inep: 'H21 - Competência 6',
        classifiedBy: 'baseline',
      };
    }
    return {
      assunto_especifico: 'Físico-Química e Biologia Celular',
      nivel_tri: 'Médio',
      habilidade_inep: 'H17 - Competência 5',
      classifiedBy: 'baseline',
    };
  }

  if (question.discipline === 'ciencias-humanas') {
    if (text.includes('vargas') || text.includes('estado') || text.includes('cidadania')) {
      return {
        assunto_especifico: 'História do Brasil e Cidadania',
        nivel_tri: 'Médio',
        habilidade_inep: 'H13 - Competência 3',
        classifiedBy: 'baseline',
      };
    }
    return {
      assunto_especifico: 'Geopolítica e Sociedade Contemporânea',
      nivel_tri: 'Fácil',
      habilidade_inep: 'H11 - Competência 3',
      classifiedBy: 'baseline',
    };
  }

  return {
    assunto_especifico: 'Interpretação de Texto e Linguagens',
    nivel_tri: 'Médio',
    habilidade_inep: 'H18 - Competência 6',
    classifiedBy: 'baseline',
  };
}
