import type {
  ConcreteDiscipline,
  FeynmanEvaluation,
  IndexedTopicSummary,
  MasteredTopicEntry,
  MasteryPillar,
  MasteryRecallQuestion,
  MasteryTrail,
  RecallLetter,
  SemanticIndexItem,
} from '../types/enem';
import { normalizeDiscipline } from './enemNormalizer';
import { inferDisciplineFromTopic, normalizeText } from './topicEngine';

export const BASE_MASTERY_XP = 100;
export const FEYNMAN_BONUS_XP = 50;

export const KNOWLEDGE_AREAS_ORDER: ConcreteDiscipline[] = [
  'matematica',
  'ciencias-natureza',
  'ciencias-humanas',
  'linguagens',
];

export const AREA_SHORT_LABELS: Record<ConcreteDiscipline, string> = {
  matematica: 'Matemática',
  'ciencias-natureza': 'Ciências da Natureza',
  'ciencias-humanas': 'Ciências Humanas',
  linguagens: 'Linguagens e Códigos',
};

export const FALLBACK_HIGH_INCIDENCE_BY_AREA: Record<ConcreteDiscipline, string[]> = {
  matematica: [
    'Porcentagem e Razão',
    'Geometria Espacial',
    'Funções e Gráficos',
    'Probabilidade e Estatística',
    'Progressão Aritmética',
    'Trigonometria',
  ],
  'ciencias-natureza': [
    'Ecologia',
    'Eletrodinâmica',
    'Estequiometria',
    'Eletroquímica',
    'Genética',
    'Termodinâmica',
  ],
  'ciencias-humanas': [
    'Era Vargas',
    'Ditadura Militar',
    'Brasil Colônia',
    'Globalização e Geopolítica',
    'Filosofia Política',
    'Industrialização e Urbanização',
  ],
  linguagens: [
    'Interpretação de Texto',
    'Figuras de Linguagem',
    'Variação Linguística',
    'Modernismo no Brasil',
    'Funções da Linguagem',
    'Gêneros Textuais',
  ],
};

/**
 * Gera uma chave estável compatível com IDs de documento do Firestore (^[a-zA-Z0-9_-]{1,128}$).
 */
export function makeMasteryTopicKey(topic: string): string {
  const slug = normalizeText(topic)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  return slug.length > 0 ? slug : 'assunto_enem';
}

/**
 * Calcula XP ganho ao concluir uma trilha cognitiva (100 XP base + 50 XP bônus Feynman).
 */
export function calculateMasteryXp(recallScore: number, feynmanCompleted: boolean): number {
  const safeRecall = Math.max(0, Math.min(2, Math.floor(recallScore)));
  const recallBonus = safeRecall === 2 ? 20 : safeRecall === 1 ? 10 : 0;
  return BASE_MASTERY_XP + recallBonus + (feynmanCompleted ? FEYNMAN_BONUS_XP : 0);
}

/**
 * Soma o XP total acumulado em todos os assuntos dominados.
 */
export function calculateTotalMasteryXp(entries: readonly MasteredTopicEntry[]): number {
  return entries.reduce((sum, entry) => sum + Math.max(0, Number(entry.xpEarned) || 0), 0);
}

/**
 * Agrupa os temas reais de maior incidência de `enem-index.json` por Área do Conhecimento.
 */
export function groupHighIncidenceTopicsByArea(
  catalog: readonly IndexedTopicSummary[],
  limitPerArea = 6
): Record<ConcreteDiscipline, IndexedTopicSummary[]> {
  const grouped: Record<ConcreteDiscipline, IndexedTopicSummary[]> = {
    matematica: [],
    'ciencias-natureza': [],
    'ciencias-humanas': [],
    linguagens: [],
  };

  for (const item of catalog) {
    const list = grouped[item.area];
    if (list && list.length < limitPerArea) {
      list.push(item);
    }
  }

  // Garante sugestões úteis mesmo se o índice ainda não terminou de carregar
  for (const area of KNOWLEDGE_AREAS_ORDER) {
    if (grouped[area].length === 0) {
      grouped[area] = FALLBACK_HIGH_INCIDENCE_BY_AREA[area].slice(0, limitPerArea).map((topic) => ({
        topic,
        area,
        count: 0,
        minYear: 2017,
        maxYear: 2023,
      }));
    }
  }

  return grouped;
}

const VALID_RECALL_LETTERS: RecallLetter[] = ['A', 'B', 'C', 'D'];

function cleanStepPrefix(text: string): string {
  return text.replace(/^\s*\d+\s*[\.\)\-:]\s*/, '').trim();
}

/**
 * Valida e normaliza a resposta JSON estruturada do Gemini para uma MasteryTrail completa e segura.
 */
export function normalizeMasteryTrail(
  raw: unknown,
  fallbackTopic: string,
  disciplineHint?: ConcreteDiscipline
): MasteryTrail {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const topic =
    typeof data.topic === 'string' && data.topic.trim().length > 0
      ? data.topic.trim()
      : fallbackTopic.trim();

  const discipline =
    typeof data.discipline === 'string'
      ? normalizeDiscipline(data.discipline)
      : disciplineHint ?? inferDisciplineFromTopic(topic);

  const tagline =
    typeof data.tagline === 'string' && data.tagline.trim().length > 0
      ? data.tagline.trim()
      : `Domine ${topic} com clareza conceitual e foco na matriz do ENEM.`;

  const s1 = (data.stage1 && typeof data.stage1 === 'object'
    ? data.stage1
    : {}) as Record<string, unknown>;
  const analogy = (s1.everydayAnalogy && typeof s1.everydayAnalogy === 'object'
    ? s1.everydayAnalogy
    : {}) as Record<string, unknown>;
  const howEnem = (s1.howEnemCharges && typeof s1.howEnemCharges === 'object'
    ? s1.howEnemCharges
    : {}) as Record<string, unknown>;

  const rawNodes = Array.isArray(s1.mentalMapNodes) ? s1.mentalMapNodes : [];
  const mentalMapNodes = rawNodes
    .map((node) => {
      const n = (node && typeof node === 'object' ? node : {}) as Record<string, unknown>;
      return {
        concept: String(n.concept ?? '').trim(),
        connection: String(n.connection ?? '').trim(),
      };
    })
    .filter((n) => n.concept.length > 0 && n.connection.length > 0)
    .slice(0, 4);

  const s2 = (data.stage2 && typeof data.stage2 === 'object'
    ? data.stage2
    : {}) as Record<string, unknown>;
  const rawPillars = Array.isArray(s2.pillars) ? s2.pillars : [];
  const pillars: MasteryPillar[] = rawPillars
    .map((p) => {
      const item = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
      const rawParts = Array.isArray(item.parts) ? item.parts : [];
      const parts = rawParts
        .map((part) => {
          const pt = (part && typeof part === 'object' ? part : {}) as Record<string, unknown>;
          return {
            symbol: String(pt.symbol ?? '').trim(),
            meaning: String(pt.meaning ?? '').trim(),
          };
        })
        .filter((pt) => pt.symbol.length > 0 && pt.meaning.length > 0)
        .slice(0, 6);

      return {
        title: String(item.title ?? '').trim() || 'Pilar Conceitual',
        expression: String(item.expression ?? '').trim() || topic,
        explanation: String(item.explanation ?? '').trim(),
        parts,
      };
    })
    .filter((p) => p.explanation.length > 0)
    .slice(0, 3);

  const rawExample = (s2.workedExample && typeof s2.workedExample === 'object'
    ? s2.workedExample
    : {}) as Record<string, unknown>;
  const exampleSteps = Array.isArray(rawExample.steps)
    ? rawExample.steps
        .map((step) => cleanStepPrefix(String(step ?? '')))
        .filter((s) => s.length > 0)
        .slice(0, 5)
    : [];

  const s3 = (data.stage3 && typeof data.stage3 === 'object'
    ? data.stage3
    : {}) as Record<string, unknown>;
  const rawQuestions = Array.isArray(s3.recallQuestions) ? s3.recallQuestions : [];
  const recallQuestions: MasteryRecallQuestion[] = rawQuestions
    .map((q, idx) => {
      const item = (q && typeof q === 'object' ? q : {}) as Record<string, unknown>;
      const rawOptions = Array.isArray(item.options) ? item.options : [];
      const options = VALID_RECALL_LETTERS.map((letter, optIdx) => {
        const match = rawOptions.find((opt) => {
          const o = (opt && typeof opt === 'object' ? opt : {}) as Record<string, unknown>;
          return String(o.letter ?? '').trim().toUpperCase() === letter;
        }) ?? rawOptions[optIdx];
        const o = (match && typeof match === 'object' ? match : {}) as Record<string, unknown>;
        return {
          letter,
          text: String(o.text ?? '').trim() || `Alternativa ${letter}`,
        };
      });

      const rawCorrect = String(item.correctLetter ?? 'A').trim().toUpperCase() as RecallLetter;
      const correctLetter: RecallLetter = VALID_RECALL_LETTERS.includes(rawCorrect)
        ? rawCorrect
        : 'A';

      return {
        id: `recall-${idx + 1}`,
        question: String(item.question ?? '').trim(),
        options,
        correctLetter,
        feedbackCorrect:
          String(item.feedbackCorrect ?? '').trim() ||
          'Excelente! Você aplicou o princípio central do conceito com clareza.',
        feedbackWrong:
          String(item.feedbackWrong ?? '').trim() ||
          `Atenção ao detalhe conceitual: a alternativa correta é a ${correctLetter}.`,
      };
    })
    .filter((q) => q.question.length > 0)
    .slice(0, 2);

  return {
    topic,
    discipline,
    tagline,
    stage1: {
      intuition:
        String(s1.intuition ?? '').trim() ||
        `${topic} explica como relacionar causa, padrão e contexto para resolver situações reais cobradas no ENEM.`,
      everydayAnalogy: {
        title: String(analogy.title ?? '').trim() || 'Analogia do dia a dia',
        description:
          String(analogy.description ?? '').trim() ||
          `Pense em ${topic} como uma regra prática que aparece em situações cotidianas de decisão e interpretação.`,
      },
      mentalMapNodes:
        mentalMapNodes.length > 0
          ? mentalMapNodes
          : [
              { concept: 'Ideia Central', connection: `Compreender o mecanismo essencial de ${topic}.` },
              { concept: 'Contexto ENEM', connection: 'Identificar pistas no enunciado antes de calcular ou interpretar.' },
            ],
      howEnemCharges: {
        pattern:
          String(howEnem.pattern ?? '').trim() ||
          `O INEP costuma apresentar ${topic} em situações-problema contextualizadas que exigem leitura atenta antes da execução.`,
        classicTrap:
          String(howEnem.classicTrap ?? '').trim() ||
          'Distratores que usam dados corretos do texto, mas invertem a relação lógica ou a unidade pedida no comando.',
      },
    },
    stage2: {
      pillars:
        pillars.length > 0
          ? pillars
          : [
              {
                title: `Fundamento de ${topic}`,
                expression: topic,
                explanation: `Relacione os elementos principais de ${topic} diretamente ao comando da questão.`,
                parts: [{ symbol: 'Base', meaning: 'Conceito estruturante cobrado na prova.' }],
              },
            ],
      workedExample: {
        scenario:
          String(rawExample.scenario ?? '').trim() ||
          `Exemplo prático estilo ENEM envolvendo ${topic}.`,
        steps:
          exampleSteps.length > 0
            ? exampleSteps
            : ['Identifique os dados essenciais do enunciado.', 'Aplique o pilar conceitual correspondente.'],
        finalAnswer:
          String(rawExample.finalAnswer ?? '').trim() ||
          'Conferir se a conclusão responde exatamente à pergunta final do comando.',
      },
    },
    stage3: {
      recallQuestions,
      feynmanPrompt:
        String(s3.feynmanPrompt ?? '').trim() ||
        `Explique com suas próprias palavras, em até 2 linhas, como você identificaria e resolveria uma questão do ENEM sobre ${topic}.`,
    },
  };
}

export function normalizeFeynmanEvaluation(raw: unknown): FeynmanEvaluation {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawStatus = String(data.status ?? '').trim().toLowerCase();
  const status: FeynmanEvaluation['status'] =
    rawStatus === 'solid' || rawStatus === 'sólido' || rawStatus === 'solido'
      ? 'solid'
      : rawStatus === 'gap' || rawStatus === 'lacuna'
        ? 'gap'
        : 'partial';

  return {
    status,
    headline:
      String(data.headline ?? '').trim() ||
      (status === 'solid'
        ? 'Raciocínio sólido e claro'
        : status === 'partial'
          ? 'Bom caminho — falta um ajuste fino'
          : 'Há uma lacuna conceitual importante'),
    whatYouNailed:
      String(data.whatYouNailed ?? '').trim() ||
      'Você buscou estruturar a ideia com suas próprias palavras, ativando a memória de longo prazo.',
    gapOrRefinement:
      String(data.gapOrRefinement ?? '').trim() ||
      'Reforce a conexão direta entre o conceito-chave e o que o comando da questão pede.',
    suggestedModelAnswer:
      String(data.suggestedModelAnswer ?? '').trim() ||
      'Primeiro identifico a relação principal do tema no enunciado e depois aplico o critério central eliminando distratores.',
  };
}

const PT_MONTHS_SHORT = [
  'jan.',
  'fev.',
  'mar.',
  'abr.',
  'mai.',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'out.',
  'nov.',
  'dez.',
];

/**
 * Formata a data de conclusão de um assunto dominado para exibição limpa no Histórico de Domínio.
 */
export function formatMasteryDate(timestamp: number, now = Date.now()): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 'Concluído';

  const target = new Date(timestamp);
  const current = new Date(now);
  if (Number.isNaN(target.getTime())) return 'Concluído';

  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(current) - startOfDay(target)) / 86_400_000);

  if (diffDays === 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';

  const day = String(target.getDate()).padStart(2, '0');
  const month = PT_MONTHS_SHORT[target.getMonth()] ?? '';
  const year = target.getFullYear();
  return `${day} ${month} ${year}`;
}

const ADVANCED_TRI_RANK: Record<SemanticIndexItem['nivel_tri'], number> = {
  Difícil: 0,
  Médio: 1,
  Fácil: 2,
};

/**
 * Prioriza questões de nível Difícil e Médio para o modo "Aprofundar no Tema",
 * mantendo a ordem relativa dentro de cada faixa de dificuldade.
 */
export function prioritizeAdvancedSemanticItems(
  items: readonly SemanticIndexItem[]
): SemanticIndexItem[] {
  return [...items].sort((a, b) => {
    const rankDiff = (ADVANCED_TRI_RANK[a.nivel_tri] ?? 1) - (ADVANCED_TRI_RANK[b.nivel_tri] ?? 1);
    if (rankDiff !== 0) return rankDiff;
    return b.year - a.year;
  });
}

