import { makeMasteryTopicKey, normalizeMasteryTrail } from './masteryEngine';
import type {
  AlternativeLetter,
  CacheSource,
  ConcreteDiscipline,
  DiagnosticFeedback,
  MasteryTrail,
  TriLevel,
} from '../types/enem';

export const DIAGNOSES_CACHE_STORAGE_KEY = 'enem_master_ai_diagnoses_cache_v1';
export const MAX_CACHED_DIAGNOSES = 60;

export interface CachedDiagnosisRecord {
  diagnostic: DiagnosticFeedback;
  cachedAt: number;
}

export interface SharedDiagnosisMeta {
  year: number;
  questionIndex: number;
  selectedLetter: AlternativeLetter;
  correctAlternative: AlternativeLetter;
  discipline: ConcreteDiscipline;
  nivelTri: TriLevel;
  assuntoEspecifico: string;
}

export interface SharedLessonFirestoreDoc {
  createdByUid: string;
  topicKey: string;
  topic: string;
  discipline: ConcreteDiscipline;
  tagline: string;
  stage1: MasteryTrail['stage1'];
  stage2: MasteryTrail['stage2'];
  stage3: MasteryTrail['stage3'];
}

export interface SharedDiagnosisFirestoreDoc {
  createdByUid: string;
  diagKey: string;
  year: number;
  questionIndex: number;
  selectedLetter: AlternativeLetter;
  correctAlternative: AlternativeLetter;
  discipline: ConcreteDiscipline;
  nivelTri: TriLevel;
  assuntoEspecifico: string;
  analise_erro: string;
  alerta_tri: string;
  resolucao_passo_a_passo: string[];
  conceito_chave: string;
}

const VALID_LETTERS: ReadonlySet<string> = new Set(['A', 'B', 'C', 'D', 'E']);
const VALID_DISCIPLINES: ReadonlySet<string> = new Set([
  'linguagens',
  'ciencias-humanas',
  'ciencias-natureza',
  'matematica',
]);
const VALID_TRI_LEVELS: ReadonlySet<string> = new Set(['Fácil', 'Médio', 'Difícil']);

const diagnosisMemoryCache = new Map<string, DiagnosticFeedback>();

function getDefaultLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  const cleaned = String(value ?? '').trim();
  if (!cleaned) return fallback;
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

/**
 * Normaliza o tema para gerar o ID determinístico do documento em `shared_lessons/{topicKey}`.
 */
export function makeSharedLessonDocId(topic: string): string {
  const cleaned = String(topic ?? '').trim();
  if (!cleaned) return '';
  const key = makeMasteryTopicKey(cleaned);
  if (!key || key === 'tema' || key === 'assunto_enem') return '';
  return key.slice(0, 80);
}

/**
 * Gera a chave determinística de diagnóstico compartilhado no formato `{year}-{index}-{letter}`
 * (ex.: `2023-146-C`). Retorna string vazia se os metadados da questão forem inválidos.
 */
export function makeSharedDiagnosisDocId(
  year?: number | null,
  questionIndex?: number | null,
  selectedLetter?: AlternativeLetter | string | null
): string {
  if (
    typeof year !== 'number' ||
    !Number.isInteger(year) ||
    year < 2009 ||
    year > 2035
  ) {
    return '';
  }
  if (
    typeof questionIndex !== 'number' ||
    !Number.isInteger(questionIndex) ||
    questionIndex < 1 ||
    questionIndex > 200
  ) {
    return '';
  }
  const letter = String(selectedLetter ?? '')
    .trim()
    .toUpperCase();
  if (!VALID_LETTERS.has(letter)) {
    return '';
  }
  return `${year}-${questionIndex}-${letter}`;
}

/**
 * Monta a URL sustentável de busca de vídeo-aulas completas no YouTube para o tema do ENEM.
 */
export function buildYoutubeStudyUrl(rawTopic: string): string {
  const cleaned = String(rawTopic ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  const effectiveTopic = cleaned || 'Revisão Geral';
  return `https://www.youtube.com/results?search_query=ENEM+${encodeURIComponent(effectiveTopic)}+aula+completa`;
}

/**
 * Indica se o conteúdo foi servido a partir da base sustentável (Firestore compartilhado ou cache local)
 * sem disparar uma nova geração na IA.
 */
export function isSustainableCacheSource(source?: CacheSource): boolean {
  return source === 'shared-firestore' || source === 'local-cache';
}

export function readCachedDiagnosisLocal(
  diagKey: string,
  storage: Pick<Storage, 'getItem'> | null = getDefaultLocalStorage()
): DiagnosticFeedback | null {
  const cleanKey = diagKey.trim();
  if (!cleanKey) return null;

  if (storage === getDefaultLocalStorage()) {
    const mem = diagnosisMemoryCache.get(cleanKey);
    if (mem) return mem;
  }

  if (!storage) return null;
  try {
    const raw = storage.getItem(DIAGNOSES_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, CachedDiagnosisRecord | DiagnosticFeedback>;
    const entry = map[cleanKey];
    const found =
      entry && typeof entry === 'object' && 'diagnostic' in entry
        ? (entry as CachedDiagnosisRecord).diagnostic
        : (entry as DiagnosticFeedback | undefined);

    if (
      found &&
      typeof found.analise_erro === 'string' &&
      found.analise_erro.trim() &&
      Array.isArray(found.resolucao_passo_a_passo) &&
      found.resolucao_passo_a_passo.length > 0
    ) {
      const normalized: DiagnosticFeedback = {
        analise_erro: found.analise_erro,
        alerta_tri: found.alerta_tri || 'Mantenha a constância nas questões fáceis e médias.',
        resolucao_passo_a_passo: found.resolucao_passo_a_passo,
        conceito_chave:
          found.conceito_chave || 'Leia o comando antes do texto-base para filtrar distratores.',
        cacheSource: found.cacheSource === 'shared-firestore' ? 'shared-firestore' : 'local-cache',
      };
      if (storage === getDefaultLocalStorage()) {
        diagnosisMemoryCache.set(cleanKey, normalized);
      }
      return normalized;
    }
  } catch {
    // Fallback silencioso se o storage estiver indisponível ou corrompido
  }
  return null;
}

export function writeCachedDiagnosisLocal(
  diagKey: string,
  diagnostic: DiagnosticFeedback,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = getDefaultLocalStorage(),
  maxEntries: number = MAX_CACHED_DIAGNOSES
): void {
  const cleanKey = diagKey.trim();
  if (!cleanKey) return;

  const toStore: DiagnosticFeedback = {
    analise_erro: diagnostic.analise_erro,
    alerta_tri: diagnostic.alerta_tri,
    resolucao_passo_a_passo: diagnostic.resolucao_passo_a_passo,
    conceito_chave: diagnostic.conceito_chave,
    cacheSource:
      diagnostic.cacheSource === 'shared-firestore' ? 'shared-firestore' : 'local-cache',
  };

  if (storage === getDefaultLocalStorage()) {
    diagnosisMemoryCache.set(cleanKey, toStore);
  }

  if (!storage) return;
  try {
    const raw = storage.getItem(DIAGNOSES_CACHE_STORAGE_KEY);
    const parsed: Record<string, CachedDiagnosisRecord> = raw
      ? (JSON.parse(raw) as Record<string, CachedDiagnosisRecord>)
      : {};

    parsed[cleanKey] = {
      diagnostic: toStore,
      cachedAt: Date.now(),
    };

    const keys = Object.keys(parsed);
    if (keys.length > maxEntries) {
      const oldestKeys = keys
        .sort((a, b) => (parsed[a]?.cachedAt ?? 0) - (parsed[b]?.cachedAt ?? 0))
        .slice(0, keys.length - maxEntries);
      for (const oldKey of oldestKeys) {
        delete parsed[oldKey];
      }
    }

    storage.setItem(DIAGNOSES_CACHE_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignora cota cheia do localStorage
  }
}

/**
 * Monta o payload estritamente validado (Mapas e Listas nativos, respeitando limites do
 * `firebase-blueprint.json` e `firestore.rules`) para persistir uma Trilha de Domínio em `shared_lessons`.
 */
export function buildSharedLessonFirestorePayload(
  uid: string,
  topicKey: string,
  trail: MasteryTrail
): SharedLessonFirestoreDoc {
  const discipline: ConcreteDiscipline = VALID_DISCIPLINES.has(trail.discipline)
    ? trail.discipline
    : 'matematica';

  const mentalMapNodes = trail.stage1.mentalMapNodes.slice(0, 6).map((node) => ({
    concept: clampString(node.concept, 160, 'Conceito-chave'),
    connection: clampString(node.connection, 500, 'Conexão estrutural com a prova do ENEM.'),
  }));

  const pillars = trail.stage2.pillars.slice(0, 5).map((pillar) => ({
    title: clampString(pillar.title, 180, 'Pilar conceitual'),
    expression: clampString(pillar.expression, 400, 'Relação fundamental'),
    explanation: clampString(pillar.explanation, 1500, 'Explicação passo a passo.'),
    parts: pillar.parts.slice(0, 6).map((part) => ({
      symbol: clampString(part.symbol, 120, 'Termo'),
      meaning: clampString(part.meaning, 400, 'Significado no contexto.'),
    })),
  }));

  const workedSteps = trail.stage2.workedExample.steps
    .slice(0, 8)
    .map((step) => clampString(step, 1000, 'Passo da resolução.'))
    .filter(Boolean);

  const recallQuestions = trail.stage3.recallQuestions.slice(0, 4).map((q, idx) => ({
    id: clampString(q.id, 40, `recall-${idx + 1}`),
    question: clampString(q.question, 800, 'Pergunta de recuperação ativa.'),
    options: q.options.slice(0, 5).map((opt) => ({
      letter: opt.letter,
      text: clampString(opt.text, 500, 'Alternativa'),
    })),
    correctLetter: q.correctLetter,
    feedbackCorrect: clampString(q.feedbackCorrect, 800, 'Correto!'),
    feedbackWrong: clampString(q.feedbackWrong, 800, 'Revise o conceito central.'),
  }));

  return {
    createdByUid: clampString(uid, 128),
    topicKey: clampString(topicKey, 80),
    topic: clampString(trail.topic, 160, 'Tema ENEM'),
    discipline,
    tagline: clampString(trail.tagline, 400, 'Trilha de domínio ENEM'),
    stage1: {
      intuition: clampString(trail.stage1.intuition, 2500, 'Intuição fundamental do tema.'),
      everydayAnalogy: {
        title: clampString(trail.stage1.everydayAnalogy.title, 200, 'Analogia do cotidiano'),
        description: clampString(
          trail.stage1.everydayAnalogy.description,
          1200,
          'Conexão prática com o dia a dia.'
        ),
      },
      mentalMapNodes:
        mentalMapNodes.length > 0
          ? mentalMapNodes
          : [{ concept: 'Ideia central', connection: 'Base conceitual do assunto.' }],
      howEnemCharges: {
        pattern: clampString(trail.stage1.howEnemCharges.pattern, 1500, 'Contextualização INEP.'),
        classicTrap: clampString(
          trail.stage1.howEnemCharges.classicTrap,
          1500,
          'Atenção aos distratores clássicos.'
        ),
      },
    },
    stage2: {
      pillars:
        pillars.length > 0
          ? pillars
          : [
              {
                title: 'Pilar central',
                expression: 'Conceito base',
                explanation: 'Relação fundamental do tema.',
                parts: [{ symbol: 'Base', meaning: 'Elemento estruturante.' }],
              },
            ],
      workedExample: {
        scenario: clampString(trail.stage2.workedExample.scenario, 2000, 'Exemplo contextualizado.'),
        steps: workedSteps.length > 0 ? workedSteps : ['Identifique os dados e aplique o conceito.'],
        finalAnswer: clampString(trail.stage2.workedExample.finalAnswer, 1000, 'Conclusão validada.'),
      },
    },
    stage3: {
      recallQuestions:
        recallQuestions.length > 0
          ? recallQuestions
          : trail.stage3.recallQuestions.slice(0, 1),
      feynmanPrompt: clampString(
        trail.stage3.feynmanPrompt,
        600,
        'Explique este conceito em até 2 linhas com suas próprias palavras.'
      ),
    },
  };
}

/**
 * Hidrata um documento de `shared_lessons` do Firestore de volta para `MasteryTrail`,
 * marcando `cacheSource: 'shared-firestore'`.
 */
export function hydrateSharedLessonFromFirestore(
  data: Record<string, unknown> | null | undefined,
  fallbackTopic: string
): MasteryTrail | null {
  if (!data || typeof data !== 'object') return null;
  if (!data.stage1 || !data.stage2 || !data.stage3) return null;

  const disciplineHint = VALID_DISCIPLINES.has(String(data.discipline ?? ''))
    ? (data.discipline as ConcreteDiscipline)
    : undefined;
  const normalized = normalizeMasteryTrail(
    data,
    typeof data.topic === 'string' && data.topic.trim() ? data.topic : fallbackTopic,
    disciplineHint
  );
  return {
    ...normalized,
    cacheSource: 'shared-firestore',
  };
}

/**
 * Monta o payload estritamente validado para persistir um Diagnóstico em `shared_diagnoses`.
 */
export function buildSharedDiagnosisFirestorePayload(
  uid: string,
  diagKey: string,
  meta: SharedDiagnosisMeta,
  diagnostic: DiagnosticFeedback
): SharedDiagnosisFirestoreDoc {
  const discipline: ConcreteDiscipline = VALID_DISCIPLINES.has(meta.discipline)
    ? meta.discipline
    : 'matematica';
  const nivelTri: TriLevel = VALID_TRI_LEVELS.has(meta.nivelTri) ? meta.nivelTri : 'Médio';
  const steps = diagnostic.resolucao_passo_a_passo
    .slice(0, 10)
    .map((s) => clampString(s, 1500))
    .filter(Boolean);

  return {
    createdByUid: clampString(uid, 128),
    diagKey: clampString(diagKey, 32),
    year: meta.year,
    questionIndex: meta.questionIndex,
    selectedLetter: meta.selectedLetter,
    correctAlternative: meta.correctAlternative,
    discipline,
    nivelTri,
    assuntoEspecifico: clampString(meta.assuntoEspecifico, 180, 'ENEM Oficial'),
    analise_erro: clampString(diagnostic.analise_erro, 4000, 'Análise do distrator.'),
    alerta_tri: clampString(
      diagnostic.alerta_tri,
      2500,
      'Mantenha a coerência pedagógica nas questões fáceis e médias.'
    ),
    resolucao_passo_a_passo:
      steps.length > 0
        ? steps
        : ['Releia o comando central do enunciado e relacione diretamente ao texto-base.'],
    conceito_chave: clampString(
      diagnostic.conceito_chave,
      1200,
      'Leia o comando antes do texto-base para filtrar distratores.'
    ),
  };
}

/**
 * Hidrata um documento de `shared_diagnoses` do Firestore de volta para `DiagnosticFeedback`,
 * marcando `cacheSource: 'shared-firestore'`.
 */
export function hydrateSharedDiagnosisFromFirestore(
  data: Record<string, unknown> | null | undefined
): DiagnosticFeedback | null {
  if (!data || typeof data !== 'object') return null;

  const analise = typeof data.analise_erro === 'string' ? data.analise_erro.trim() : '';
  const alerta = typeof data.alerta_tri === 'string' ? data.alerta_tri.trim() : '';
  const conceito = typeof data.conceito_chave === 'string' ? data.conceito_chave.trim() : '';
  const rawSteps = Array.isArray(data.resolucao_passo_a_passo)
    ? data.resolucao_passo_a_passo.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0
      )
    : [];

  if (!analise || rawSteps.length === 0) return null;

  return {
    analise_erro: analise,
    alerta_tri: alerta || 'Mantenha a coerência pedagógica nas questões fáceis e médias.',
    resolucao_passo_a_passo: rawSteps,
    conceito_chave: conceito || 'Leia o comando antes do texto-base para filtrar distratores.',
    cacheSource: 'shared-firestore',
  };
}
